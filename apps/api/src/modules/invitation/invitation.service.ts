import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInvitationDto } from './dto/invitation.dto';

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

@Injectable()
export class InvitationService {
  constructor(private readonly prisma: PrismaService) {}

  /** 公开校验：不暴露邀请人信息 */
  async check(rawCode: string) {
    const code = rawCode.trim().toUpperCase();
    const inv = await this.prisma.invitationCode.findUnique({ where: { code } });
    if (!inv) return { valid: false, reason: 'NOT_FOUND', message: '邀请码不存在' };
    if (inv.status !== 'active') return { valid: false, reason: 'REVOKED', message: '邀请码已停用' };
    if (inv.expiresAt && inv.expiresAt.getTime() < Date.now()) {
      return { valid: false, reason: 'EXPIRED', message: '邀请码已过期' };
    }
    if (inv.usedCount >= inv.maxUses) {
      return { valid: false, reason: 'EXHAUSTED', message: '邀请码已用完' };
    }
    return {
      valid: true,
      reason: null,
      message: '邀请码可用',
      channel: inv.channel,
      remaining: inv.maxUses - inv.usedCount,
    };
  }

  async create(dto: CreateInvitationDto, adminId: string) {
    const code = this.generateCode();
    const expiresAt =
      dto.expiresInDays != null ? new Date(Date.now() + dto.expiresInDays * 24 * 3600 * 1000) : null;

    return this.prisma.invitationCode.create({
      data: {
        code,
        inviterUserId: dto.inviterUserId,
        channel: dto.channel ?? 'official',
        maxUses: dto.maxUses ?? 1,
        expiresAt,
        note: dto.note,
      },
    });
  }

  async list(page: number, pageSize: number) {
    const [items, total] = await Promise.all([
      this.prisma.invitationCode.findMany({
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.invitationCode.count(),
    ]);
    return { items, total, page, pageSize };
  }

  async revoke(id: string) {
    const inv = await this.prisma.invitationCode.findUnique({ where: { id } });
    if (!inv) throw AppException.notFound('邀请码不存在');
    return this.prisma.invitationCode.update({ where: { id }, data: { status: 'revoked' } });
  }

  /**
   * 在事务中消费一次邀请码。
   * 用条件更新防并发超发（usedCount < maxUses）。
   */
  async consume(tx: Prisma.TransactionClient, rawCode: string, userId: string) {
    const code = rawCode.trim().toUpperCase();
    const inv = await tx.invitationCode.findUnique({ where: { code } });
    if (!inv) throw AppException.badRequest('邀请码不存在');
    if (inv.status !== 'active') throw AppException.badRequest('邀请码已停用');
    if (inv.expiresAt && inv.expiresAt.getTime() < Date.now()) {
      throw AppException.badRequest('邀请码已过期');
    }
    if (inv.usedCount >= inv.maxUses) throw AppException.badRequest('邀请码已用完');

    const updated = await tx.invitationCode.updateMany({
      where: { id: inv.id, status: 'active', usedCount: { lt: inv.maxUses } },
      data: { usedCount: { increment: 1 } },
    });
    if (updated.count === 0) throw AppException.conflict('邀请码已被抢完，请换一个');

    await tx.invitationUsage.create({
      data: { codeId: inv.id, userId },
    });
    return inv;
  }

  private generateCode(): string {
    let code = '';
    for (let i = 0; i < 8; i += 1) {
      code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    }
    return code;
  }
}
