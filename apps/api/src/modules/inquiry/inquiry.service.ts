import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { decryptField, encryptField } from '../../common/crypto';
import { StateMachine } from '../../common/state-machine/state-machine';
import { PrismaService } from '../../prisma/prisma.service';
import { CreateInquiryDto, DeclineDto, QuoteDto } from './dto/inquiry.dto';

type InquiryStatus = 'submitted' | 'accepted' | 'declined' | 'expired' | 'converted';
type InquiryEventName = 'accept' | 'decline' | 'expire' | 'convert';

const inquiryMachine = new StateMachine<InquiryStatus, InquiryEventName>([
  { from: 'submitted', event: 'accept', to: 'accepted' },
  { from: 'submitted', event: 'decline', to: 'declined' },
  { from: 'submitted', event: 'expire', to: 'expired' },
  { from: 'accepted', event: 'convert', to: 'converted' },
  { from: 'accepted', event: 'expire', to: 'expired' },
]);

const EXPIRE_DAYS = 7;
const DAILY_LIMIT = 3;

@Injectable()
export class InquiryService {
  constructor(private readonly prisma: PrismaService) {}

  /** 客户发起咨询：这是平台最核心的转化动作 */
  async create(userId: string, dto: CreateInquiryDto) {
    // 团队单：客户约的是团队，可能指定了某位成员
    let targetPhotographerId = dto.photographerId;
    let studioId: string | null = dto.studioId ?? null;

    if (studioId) {
      const studio = await this.prisma.studio.findUnique({ where: { id: studioId } });
      if (!studio || studio.status !== 'approved') {
        throw AppException.notFound('团队不存在或尚未通过审核');
      }
      const preferred = dto.preferredPhotographerId ?? dto.photographerId;
      if (preferred) {
        const member = await this.prisma.studioMember.findUnique({
          where: { photographerId: preferred },
        });
        if (!member || member.studioId !== studioId) {
          throw AppException.badRequest('该摄影师不属于此团队');
        }
        targetPhotographerId = preferred;
      } else {
        const first = await this.prisma.studioMember.findFirst({
          where: { studioId },
          orderBy: { joinedAt: 'asc' },
        });
        if (!first) throw AppException.badRequest('该团队暂无可用摄影师');
        targetPhotographerId = first.photographerId;
      }
    }

    if (!targetPhotographerId) {
      throw AppException.badRequest('请选择摄影师或团队');
    }

    // 品牌服务商旗下摄影师：预约直接归团队，团队后台要能看到并接手
    if (!studioId) {
      const owned = await this.prisma.photographer.findUnique({
        where: { id: targetPhotographerId },
        select: { studioId: true },
      });
      if (owned?.studioId) studioId = owned.studioId;
    }

    const photographer = await this.prisma.photographer.findUnique({
      where: { id: targetPhotographerId },
    });
    if (!photographer || photographer.status !== 'approved') {
      throw AppException.notFound('摄影师不存在或未通过审核');
    }
    if (!photographer.acceptingOrders) throw AppException.badRequest('该摄影师当前暂停接单');
    if (photographer.userId === userId) throw AppException.badRequest('不能给自己发咨询');

    const dayAgo = new Date(Date.now() - 24 * 3600 * 1000);
    const recentCount = await this.prisma.inquiry.count({
      where: {
        customerId: userId,
        photographerId: targetPhotographerId,
        createdAt: { gte: dayAgo },
      },
    });
    if (recentCount >= DAILY_LIMIT) {
      throw AppException.badRequest('今天已经给这位摄影师发过 3 次咨询了，先等对方回复吧');
    }

    const expireAt = new Date(Date.now() + EXPIRE_DAYS * 24 * 3600 * 1000);

    return this.prisma.$transaction(async (tx) => {
      const inquiry = await tx.inquiry.create({
        data: {
          customerId: userId,
          photographerId: targetPhotographerId,
          studioId,
          preferredPhotographerId: dto.preferredPhotographerId ?? dto.photographerId ?? null,
          status: 'submitted',
          categoryCode: dto.categoryCode,
          cityCode: dto.cityCode,
          preferredDateFrom: dto.preferredDateFrom ? new Date(dto.preferredDateFrom) : null,
          preferredDateTo: dto.preferredDateTo ? new Date(dto.preferredDateTo) : null,
          budgetMinCent: dto.budgetMinCent,
          budgetMaxCent: dto.budgetMaxCent,
          description: dto.description,
          referenceMediaIds: dto.referenceMediaIds ?? [],
          contactPhoneEnc: dto.contactPhone ? encryptField(dto.contactPhone) : null,
          allowContact: dto.allowContact ?? false,
          expireAt,
        },
      });

      await tx.inquiryEvent.create({
        data: { inquiryId: inquiry.id, actorUserId: userId, eventType: 'submit' },
      });

      const conversation = await tx.conversation.create({
        data: {
          type: 'inquiry',
          inquiryId: inquiry.id,
          customerId: userId,
          photographerId: targetPhotographerId,
          lastMessageAt: new Date(),
          unreadPhotographer: 1,
        },
      });

      await tx.message.create({
        data: {
          conversationId: conversation.id,
          senderUserId: userId,
          senderRole: 'customer',
          type: 'card',
          content: {
            kind: 'inquiry',
            inquiryId: inquiry.id,
            title: '预约咨询',
            categoryCode: dto.categoryCode,
            cityCode: dto.cityCode,
            summary: dto.description.slice(0, 60),
          },
        },
      });

      await tx.notification.create({
        data: {
          userId: photographer.userId,
          type: 'inquiry_new',
          title: studioId ? '收到新的团队咨询' : '收到新的咨询',
          body: studioId
            ? '有客户向你的团队发起拍摄咨询，建议尽快回复'
            : '有客户向你发起了拍摄咨询，建议尽快回复',
          payload: { inquiryId: inquiry.id, conversationId: conversation.id },
        },
      });

      // 团队负责人也要收到通知
      if (studioId) {
        const studio = await tx.studio.findUnique({ where: { id: studioId } });
        if (studio) {
          await tx.notification.create({
            data: {
              userId: studio.ownerUserId,
              type: 'inquiry_new',
              title: '团队收到新的咨询',
              body: '有客户向你的团队发起拍摄咨询，建议尽快回复',
              payload: { inquiryId: inquiry.id, conversationId: conversation.id },
            },
          });
        }
      }

      return inquiry;
    });
  }

  async list(userId: string, role: 'customer' | 'photographer', status?: string) {
    let where: any;
    if (role === 'photographer') {
      const p = await this.prisma.photographer.findUnique({ where: { userId } });
      if (!p) throw AppException.forbidden('你还不是摄影师');
      where = { photographerId: p.id };
    } else {
      where = { customerId: userId };
    }
    if (status) where.status = status;

    const rows = await this.prisma.inquiry.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        photographer: { select: { id: true, displayName: true, cityCode: true } },
        customer: { select: { id: true, nickname: true, avatarUrl: true } },
      },
    });
    return rows.map((r) => this.serialize(r));
  }

  async detail(userId: string, inquiryId: string) {
    const inquiry = await this.loadAndAuthorize(userId, inquiryId);
    return this.serialize(inquiry);
  }

  /** 摄影师接受并报价 */
  async accept(userId: string, inquiryId: string, dto: QuoteDto) {
    if (dto.amountMinCent > dto.amountMaxCent) {
      throw AppException.badRequest('报价区间下限不能大于上限');
    }
    const photographer = await this.requirePhotographer(userId);
    const inquiry = await this.prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: { conversation: true },
    });
    if (!inquiry) throw AppException.notFound('咨询不存在');
    if (inquiry.photographerId !== photographer.id) throw AppException.forbidden();

    const next = this.move(inquiry.status as InquiryStatus, 'accept');

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.inquiry.update({
        where: { id: inquiry.id },
        data: { status: next, respondedAt: new Date() },
      });
      await tx.inquiryEvent.create({
        data: {
          inquiryId: inquiry.id,
          actorUserId: userId,
          eventType: 'quote',
          payload: { ...dto },
        },
      });
      if (inquiry.conversation) {
        await tx.message.create({
          data: {
            conversationId: inquiry.conversation.id,
            senderUserId: userId,
            senderRole: 'photographer',
            type: 'card',
            content: { kind: 'quote', ...dto },
          },
        });
        await tx.conversation.update({
          where: { id: inquiry.conversation.id },
          data: { lastMessageAt: new Date(), unreadCustomer: { increment: 1 } },
        });
      }
      await tx.notification.create({
        data: {
          userId: inquiry.customerId,
          type: 'inquiry_quoted',
          title: '摄影师已回复你的咨询',
          body: '对方给出了报价，去看看吧',
          payload: { inquiryId: inquiry.id },
        },
      });
      return updated;
    });
  }

  async decline(userId: string, inquiryId: string, dto: DeclineDto) {
    const photographer = await this.requirePhotographer(userId);
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id: inquiryId } });
    if (!inquiry) throw AppException.notFound('咨询不存在');
    if (inquiry.photographerId !== photographer.id) throw AppException.forbidden();

    const next = this.move(inquiry.status as InquiryStatus, 'decline');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.inquiry.update({
        where: { id: inquiry.id },
        data: { status: next, respondedAt: new Date() },
      });
      await tx.inquiryEvent.create({
        data: { inquiryId: inquiry.id, actorUserId: userId, eventType: 'decline', payload: { ...dto } },
      });
      await tx.notification.create({
        data: {
          userId: inquiry.customerId,
          type: 'inquiry_declined',
          title: '摄影师暂时无法接单',
          body: dto.reason ?? '可以看看其他摄影师哦',
          payload: { inquiryId: inquiry.id },
        },
      });
      return updated;
    });
  }

  /** 咨询转为服务单（评价的前置条件） */
  async convert(userId: string, inquiryId: string, serviceDate?: string) {
    const photographer = await this.requirePhotographer(userId);
    const inquiry = await this.prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: { order: true },
    });
    if (!inquiry) throw AppException.notFound('咨询不存在');
    if (inquiry.photographerId !== photographer.id) throw AppException.forbidden();
    if (inquiry.order) throw AppException.conflict('该咨询已生成服务单');

    const next = this.move(inquiry.status as InquiryStatus, 'convert');

    return this.prisma.$transaction(async (tx) => {
      const order = await tx.serviceOrder.create({
        data: {
          inquiryId: inquiry.id,
          customerId: inquiry.customerId,
          photographerId: inquiry.photographerId,
          status: 'confirmed',
          serviceDate: serviceDate ? new Date(serviceDate) : null,
        },
      });
      await tx.inquiry.update({
        where: { id: inquiry.id },
        data: { status: next, convertedOrderId: order.id },
      });
      await tx.inquiryEvent.create({
        data: { inquiryId: inquiry.id, actorUserId: userId, eventType: 'convert', payload: { orderId: order.id } },
      });
      await tx.notification.create({
        data: {
          userId: inquiry.customerId,
          type: 'order_created',
          title: '已确认服务',
          body: '摄影师已为你创建服务单，服务完成后可以评价',
          payload: { orderId: order.id },
        },
      });
      return order;
    });
  }

  // ================= helpers =================

  private move(from: InquiryStatus, event: InquiryEventName): InquiryStatus {
    if (!inquiryMachine.can(from, event)) {
      throw AppException.badRequest(`当前状态（${this.statusText(from)}）不能执行该操作`);
    }
    return inquiryMachine.transition(from, event);
  }

  private statusText(status: InquiryStatus): string {
    const map: Record<InquiryStatus, string> = {
      submitted: '待回复',
      accepted: '已报价',
      declined: '已婉拒',
      expired: '已过期',
      converted: '已转服务单',
    };
    return map[status] ?? status;
  }

  private async requirePhotographer(userId: string) {
    const p = await this.prisma.photographer.findUnique({ where: { userId } });
    if (!p || p.status !== 'approved') throw AppException.forbidden('你还不是已入驻的摄影师');
    return p;
  }

  private async loadAndAuthorize(userId: string, inquiryId: string) {
    const inquiry = await this.prisma.inquiry.findUnique({
      where: { id: inquiryId },
      include: {
        photographer: { select: { id: true, displayName: true, cityCode: true, userId: true } },
        customer: { select: { id: true, nickname: true, avatarUrl: true } },
        events: { orderBy: { createdAt: 'asc' } },
        order: true,
      },
    });
    if (!inquiry) throw AppException.notFound('咨询不存在');
    const isCustomer = inquiry.customerId === userId;
    const isPhotographer = inquiry.photographer.userId === userId;
    if (!isCustomer && !isPhotographer) throw AppException.forbidden();
    return inquiry;
  }

  private serialize(inquiry: any) {
    return {
      id: inquiry.id,
      status: inquiry.status,
      categoryCode: inquiry.categoryCode,
      cityCode: inquiry.cityCode,
      preferredDateFrom: inquiry.preferredDateFrom,
      preferredDateTo: inquiry.preferredDateTo,
      budgetMinCent: inquiry.budgetMinCent,
      budgetMaxCent: inquiry.budgetMaxCent,
      description: inquiry.description,
      referenceMediaIds: inquiry.referenceMediaIds,
      allowContact: inquiry.allowContact,
      contactPhone: inquiry.contactPhoneEnc ? decryptField(inquiry.contactPhoneEnc) : null,
      expireAt: inquiry.expireAt,
      createdAt: inquiry.createdAt,
      photographer: inquiry.photographer
        ? {
            id: inquiry.photographer.id,
            displayName: inquiry.photographer.displayName,
            cityCode: inquiry.photographer.cityCode,
          }
        : undefined,
      customer: inquiry.customer
        ? {
            id: inquiry.customer.id,
            nickname: inquiry.customer.nickname,
            avatarUrl: inquiry.customer.avatarUrl,
          }
        : undefined,
      order: inquiry.order ? { id: inquiry.order.id, status: inquiry.order.status } : null,
      events: inquiry.events?.map((e: any) => ({
        eventType: e.eventType,
        payload: e.payload,
        createdAt: e.createdAt,
      })),
    };
  }
}
