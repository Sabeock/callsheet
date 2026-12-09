import { Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';
import { CONTENT_SECURITY_PROVIDER } from '../../providers/content-security/content-security.interface';
import type { ContentSecurityProvider } from '../../providers/content-security/content-security.interface';
import { SendMessageDto } from './dto/conversation.dto';

@Injectable()
export class ConversationService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(CONTENT_SECURITY_PROVIDER) private readonly contentSecurity: ContentSecurityProvider,
  ) {}

  async list(userId: string) {
    const photographer = await this.prisma.photographer.findUnique({
      where: { userId },
      select: { id: true },
    });

    const rows = await this.prisma.conversation.findMany({
      where: {
        OR: [{ customerId: userId }, ...(photographer ? [{ photographerId: photographer.id }] : [])],
      },
      orderBy: { lastMessageAt: 'desc' },
      take: 50,
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
    });

    const photographerIds = [...new Set(rows.map((r) => r.photographerId))];
    const customerIds = [...new Set(rows.map((r) => r.customerId))];
    const [photographers, customers] = await Promise.all([
      this.prisma.photographer.findMany({
        where: { id: { in: photographerIds } },
        select: { id: true, displayName: true, user: { select: { avatarUrl: true } } },
      }),
      this.prisma.user.findMany({
        where: { id: { in: customerIds } },
        select: { id: true, nickname: true, avatarUrl: true },
      }),
    ]);
    const photographerMap = new Map(photographers.map((p) => [p.id, p]));
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    return rows.map((r) => {
      const isCustomerSide = r.customerId === userId;
      const p = photographerMap.get(r.photographerId);
      const c = customerMap.get(r.customerId);
      return {
        id: r.id,
        type: r.type,
        inquiryId: r.inquiryId,
        lastMessageAt: r.lastMessageAt,
        unread: isCustomerSide ? r.unreadCustomer : r.unreadPhotographer,
        peer: isCustomerSide
          ? { kind: 'photographer', id: r.photographerId, name: p?.displayName ?? '摄影师', avatarUrl: p?.user?.avatarUrl ?? null }
          : { kind: 'customer', id: r.customerId, name: c?.nickname ?? '客户', avatarUrl: c?.avatarUrl ?? null },
        lastMessage: r.messages[0]
          ? { type: r.messages[0].type, content: r.messages[0].content, createdAt: r.messages[0].createdAt }
          : null,
      };
    });
  }

  async messages(userId: string, conversationId: string, cursor?: string) {
    const conv = await this.authorize(userId, conversationId);
    const cursorDate = cursor ? new Date(cursor) : undefined;

    const rows = await this.prisma.message.findMany({
      where: {
        conversationId: conv.id,
        auditStatus: 'passed',
        ...(cursorDate && !Number.isNaN(cursorDate.getTime())
          ? { createdAt: { lt: cursorDate } }
          : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 31,
    });

    const hasMore = rows.length > 30;
    const items = (hasMore ? rows.slice(0, 30) : rows).reverse();
    return {
      items: items.map((m) => ({
        id: m.id,
        senderRole: m.senderRole,
        mine: m.senderUserId === userId,
        type: m.type,
        content: m.content,
        createdAt: m.createdAt,
      })),
      hasMore,
      nextCursor: hasMore && items.length > 0 ? items[0]!.createdAt.toISOString() : null,
    };
  }

  async send(userId: string, conversationId: string, dto: SendMessageDto) {
    const conv = await this.authorize(userId, conversationId);
    const isCustomer = conv.customerId === userId;

    const text = dto.text.trim();
    if (!text) throw AppException.badRequest('消息不能为空');
    if (text.length > 500) throw AppException.badRequest('单条消息不能超过 500 字');

    const verdict = await this.contentSecurity.checkText(text, 'message');
    if (verdict === 'reject') throw AppException.badRequest('消息包含敏感内容，请修改后再发');

    const message = await this.prisma.message.create({
      data: {
        conversationId: conv.id,
        senderUserId: userId,
        senderRole: isCustomer ? 'customer' : 'photographer',
        type: 'text',
        content: { text },
        auditStatus: verdict === 'pass' ? 'passed' : 'pending',
      },
    });

    await this.prisma.conversation.update({
      where: { id: conv.id },
      data: {
        lastMessageAt: new Date(),
        ...(isCustomer
          ? { unreadPhotographer: { increment: 1 }, unreadCustomer: 0 }
          : { unreadCustomer: { increment: 1 }, unreadPhotographer: 0 }),
      },
    });

    // 通知对方
    const peerUserId = isCustomer
      ? (await this.prisma.photographer.findUnique({ where: { id: conv.photographerId }, select: { userId: true } }))?.userId
      : conv.customerId;
    if (peerUserId) {
      await this.prisma.notification.create({
        data: {
          userId: peerUserId,
          type: 'message_new',
          title: '收到新消息',
          body: text.slice(0, 40),
          payload: { conversationId: conv.id },
        },
      });
    }

    return { id: message.id, type: message.type, content: message.content, createdAt: message.createdAt };
  }

  async read(userId: string, conversationId: string) {
    const conv = await this.authorize(userId, conversationId);
    const isCustomer = conv.customerId === userId;
    await this.prisma.conversation.update({
      where: { id: conv.id },
      data: isCustomer ? { unreadCustomer: 0 } : { unreadPhotographer: 0 },
    });
    return { read: true };
  }

  async unreadCount(userId: string) {
    const photographer = await this.prisma.photographer.findUnique({
      where: { userId },
      select: { id: true },
    });
    const [asCustomer, asPhotographer] = await Promise.all([
      this.prisma.conversation.aggregate({ where: { customerId: userId }, _sum: { unreadCustomer: true } }),
      photographer
        ? this.prisma.conversation.aggregate({
            where: { photographerId: photographer.id },
            _sum: { unreadPhotographer: true },
          })
        : Promise.resolve({ _sum: { unreadPhotographer: 0 } as { unreadPhotographer: number | null } }),
    ]);
    return {
      total: (asCustomer._sum.unreadCustomer ?? 0) + (asPhotographer._sum.unreadPhotographer ?? 0),
    };
  }

  private async authorize(userId: string, conversationId: string) {
    const conv = await this.prisma.conversation.findUnique({ where: { id: conversationId } });
    if (!conv) throw AppException.notFound('会话不存在');
    const photographer = await this.prisma.photographer.findUnique({
      where: { userId },
      select: { id: true },
    });
    const isCustomer = conv.customerId === userId;
    const isPhotographer = photographer?.id === conv.photographerId;
    if (!isCustomer && !isPhotographer) throw AppException.forbidden('无权访问该会话');
    return conv;
  }
}
