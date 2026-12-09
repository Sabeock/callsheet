import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';
import { PhotographerService } from '../photographer/photographer.service';
import {
  CreateAppealDto,
  CreateComplaintDto,
  HandleAppealDto,
  HandleComplaintDto,
} from './dto/governance.dto';

const COMPLAINT_LABELS: Record<string, string> = {
  quality: '成片质量问题',
  no_show: '未按约到场',
  delay: '交付延迟',
  attitude: '沟通态度问题',
  copyright: '版权/盗图问题',
  fraud: '虚假信息',
  other: '其他',
};

@Injectable()
export class GovernanceService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly photographers: PhotographerService,
  ) {}

  // ================= 投诉（客户 → 摄影师，摄影师侧默认不可见） =================

  async createComplaint(userId: string, dto: CreateComplaintDto) {
    const photographer = await this.prisma.photographer.findUnique({ where: { id: dto.targetId } });
    if (!photographer) throw AppException.notFound('摄影师不存在');
    if (photographer.userId === userId) throw AppException.badRequest('不能投诉自己');

    const recent = await this.prisma.report.count({
      where: {
        reporterUserId: userId,
        targetType: 'photographer',
        targetId: dto.targetId,
        createdAt: { gte: new Date(Date.now() - 24 * 3600 * 1000) },
      },
    });
    if (recent >= 3) throw AppException.badRequest('24 小时内对同一摄影师的投诉次数已达上限');

    return this.prisma.report.create({
      data: {
        reporterUserId: userId,
        targetType: 'photographer',
        targetId: dto.targetId,
        reasonCode: dto.reasonCode,
        description: dto.description,
        status: 'pending',
      },
    });
  }

  async listComplaints(status?: string) {
    const rows = await this.prisma.report.findMany({
      where: { targetType: 'photographer', ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });

    const reporterIds = [...new Set(rows.map((r) => r.reporterUserId))];
    const targetIds = [...new Set(rows.map((r) => r.targetId))];
    const [reporters, photographers] = await Promise.all([
      this.prisma.user.findMany({ where: { id: { in: reporterIds } }, select: { id: true, nickname: true } }),
      this.prisma.photographer.findMany({
        where: { id: { in: targetIds } },
        select: { id: true, displayName: true, level: true, status: true, userId: true },
      }),
    ]);
    const reporterMap = new Map(reporters.map((r) => [r.id, r]));
    const photoMap = new Map(photographers.map((p) => [p.id, p]));

    return rows.map((r) => ({
      id: r.id,
      reasonCode: r.reasonCode,
      reasonLabel: COMPLAINT_LABELS[r.reasonCode] ?? r.reasonCode,
      description: r.description,
      status: r.status,
      handledAction: r.handledAction,
      result: r.result,
      createdAt: r.createdAt,
      reporter: reporterMap.get(r.reporterUserId) ?? null,
      photographer: photoMap.get(r.targetId) ?? null,
    }));
  }

  /** 平台裁定：可以不影响摄影师（驳回），也可以同时执行处置 */
  async handleComplaint(adminId: string, reportId: string, dto: HandleComplaintDto) {
    const report = await this.prisma.report.findUnique({ where: { id: reportId } });
    if (!report) throw AppException.notFound('投诉不存在');
    if (report.status !== 'pending') throw AppException.badRequest('该投诉已处理');

    const photographer = await this.prisma.photographer.findUnique({ where: { id: report.targetId } });
    if (!photographer) throw AppException.notFound('摄影师不存在');

    // 执行处置（moderate 内部会通知摄影师；警告单独通知）
    if (dto.action === 'suspend' || dto.action === 'hide' || dto.action === 'ban') {
      await this.photographers.moderate(report.targetId, adminId, dto.action, `投诉处理：${dto.reason}`);
    } else if (dto.action === 'warn') {
      await this.notifyPhotographer(photographer.userId, 'warn', '收到一条客户投诉', dto.reason);
    }

    // 驳回但选择告知（温和反馈，帮助摄影师改进）
    if (dto.action === 'dismiss' && dto.notify) {
      await this.notifyPhotographer(
        photographer.userId,
        'complaint_dismissed',
        '收到一条客户反馈',
        dto.reason,
      );
    }

    return this.prisma.report.update({
      where: { id: reportId },
      data: {
        status: dto.action === 'dismiss' ? 'dismissed' : 'resolved',
        handledBy: adminId,
        handledAt: new Date(),
        handledAction: dto.action,
        notifyTarget: Boolean(dto.notify) || ['warn', 'suspend', 'hide', 'ban'].includes(dto.action),
        result: dto.reason,
      },
    });
  }

  // ================= 申诉（摄影师 → 平台） =================

  async createAppeal(userId: string, dto: CreateAppealDto) {
    const photographer = await this.prisma.photographer.findUnique({ where: { userId } });
    if (!photographer) throw AppException.forbidden('你还不是摄影师');
    if (!['suspended', 'hidden', 'banned'].includes(photographer.status)) {
      throw AppException.badRequest('当前账号状态无需申诉');
    }
    const pending = await this.prisma.appeal.findFirst({
      where: { photographerId: photographer.id, status: 'pending' },
    });
    if (pending) throw AppException.conflict('已有待处理的申诉，请等待平台回复');

    return this.prisma.appeal.create({
      data: {
        photographerId: photographer.id,
        userId,
        targetStatus: photographer.status,
        reason: dto.reason,
      },
    });
  }

  async listMyAppeals(userId: string) {
    const photographer = await this.prisma.photographer.findUnique({ where: { userId }, select: { id: true } });
    if (!photographer) return [];
    return this.prisma.appeal.findMany({
      where: { photographerId: photographer.id },
      orderBy: { createdAt: 'desc' },
      take: 20,
    });
  }

  async listAppeals(status?: string) {
    const rows = await this.prisma.appeal.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
    const photographerIds = [...new Set(rows.map((r) => r.photographerId))];
    const photographers = await this.prisma.photographer.findMany({
      where: { id: { in: photographerIds } },
      select: { id: true, displayName: true, level: true, status: true },
    });
    const map = new Map(photographers.map((p) => [p.id, p]));
    return rows.map((r) => ({
      ...r,
      photographer: map.get(r.photographerId) ?? null,
    }));
  }

  async handleAppeal(adminId: string, appealId: string, dto: HandleAppealDto) {
    const appeal = await this.prisma.appeal.findUnique({ where: { id: appealId } });
    if (!appeal) throw AppException.notFound('申诉不存在');
    if (appeal.status !== 'pending') throw AppException.badRequest('该申诉已处理');

    if (dto.approved) {
      const photographer = await this.prisma.photographer.findUnique({ where: { id: appeal.photographerId } });
      const event =
        photographer?.status === 'banned'
          ? 'unban'
          : photographer?.status === 'hidden'
            ? 'unhide'
            : photographer?.status === 'suspended'
              ? 'resume'
              : null;
      if (event) {
        await this.photographers.moderate(
          appeal.photographerId,
          adminId,
          event as 'unban' | 'unhide' | 'resume',
          `申诉通过：${dto.reason}`,
        );
      }
    }

    await this.prisma.notification.create({
      data: {
        userId: appeal.userId,
        type: dto.approved ? 'appeal_approved' : 'appeal_rejected',
        title: dto.approved ? '申诉已通过' : '申诉未通过',
        body: dto.reason,
        payload: { appealId },
      },
    });

    return this.prisma.appeal.update({
      where: { id: appealId },
      data: {
        status: dto.approved ? 'approved' : 'rejected',
        handledBy: adminId,
        handleReason: dto.reason,
        handledAt: new Date(),
      },
    });
  }

  // ================= 待办汇总（后台首页用） =================

  async pendingSummary() {
    const [complaints, appeals, payments, invoices, photographers, pendingPhotographers, pendingStudios] =
      await Promise.all([
        this.prisma.report.count({ where: { targetType: 'photographer', status: 'pending' } }),
        this.prisma.appeal.count({ where: { status: 'pending' } }),
        this.prisma.payment.count({ where: { status: 'pending' } }),
        this.prisma.invoice.count({ where: { status: 'requested' } }),
        this.prisma.photographer.count({ where: { status: { in: ['approved', 'suspended'] } } }),
        this.prisma.photographer.count({ where: { status: 'pending' } }),
        this.prisma.studio.count({ where: { status: 'pending' } }),
      ]);
    return { complaints, appeals, payments, invoices, photographers, pendingPhotographers, pendingStudios };
  }

  private async notifyPhotographer(userId: string, type: string, title: string, body: string) {
    await this.prisma.notification.create({
      data: { userId, type, title, body: body.slice(0, 500), payload: {} },
    });
  }
}
