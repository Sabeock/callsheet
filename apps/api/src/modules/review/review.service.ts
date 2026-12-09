import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { StateMachine } from '../../common/state-machine/state-machine';
import { PrismaService } from '../../prisma/prisma.service';
import { TransactionService } from '../transaction/transaction.service';
import { CancelOrderDto, CreateReviewDto, ReplyReviewDto } from './dto/review.dto';

type OrderStatus = 'confirmed' | 'in_service' | 'completed' | 'cancelled' | 'disputed';
type OrderEventName = 'start' | 'complete' | 'cancel' | 'dispute';

const orderMachine = new StateMachine<OrderStatus, OrderEventName>([
  { from: 'confirmed', event: 'start', to: 'in_service' },
  { from: 'confirmed', event: 'complete', to: 'completed' },
  { from: 'in_service', event: 'complete', to: 'completed' },
  { from: 'confirmed', event: 'cancel', to: 'cancelled' },
  { from: 'in_service', event: 'cancel', to: 'cancelled' },
]);

@Injectable()
export class ReviewService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly transactions: TransactionService,
  ) {}

  // ============ 服务单 ============

  async completeOrder(userId: string, orderId: string) {
    const { order, isCustomer } = await this.authorizeOrder(userId, orderId);
    const next = this.moveOrder(order.status as OrderStatus, 'complete');

    const updated = await this.prisma.serviceOrder.update({
      where: { id: order.id },
      data: {
        status: next,
        completedAt: new Date(),
        completedBy: isCustomer ? 'customer' : 'photographer',
      },
    });

    const peerUserId = isCustomer ? order.photographerUserId : order.customerId;
    await this.prisma.notification.create({
      data: {
        userId: peerUserId,
        type: 'order_completed',
        title: '服务已完成',
        body: isCustomer ? '客户已确认服务完成，可以等待评价' : '摄影师已标记服务完成，去评价一下吧',
        payload: { orderId: order.id },
      },
    });

    // 服务完成 → 生成待结算单（平台按费率抽佣后结算给摄影师）
    await this.transactions.createSettlementForOrder(order.id);

    return { id: updated.id, status: updated.status, completedAt: updated.completedAt };
  }

  async cancelOrder(userId: string, orderId: string, dto: CancelOrderDto) {
    const { order, isCustomer } = await this.authorizeOrder(userId, orderId);
    const next = this.moveOrder(order.status as OrderStatus, 'cancel');

    const updated = await this.prisma.serviceOrder.update({
      where: { id: order.id },
      data: { status: next, cancelReason: dto.reason },
    });

    const peerUserId = isCustomer ? order.photographerUserId : order.customerId;
    await this.prisma.notification.create({
      data: {
        userId: peerUserId,
        type: 'order_cancelled',
        title: '服务单已取消',
        body: dto.reason ?? '对方取消了这次服务',
        payload: { orderId: order.id },
      },
    });

    return { id: updated.id, status: updated.status };
  }

  async myOrders(userId: string, role: 'customer' | 'photographer') {
    let where: any;
    if (role === 'photographer') {
      const p = await this.prisma.photographer.findUnique({ where: { userId }, select: { id: true } });
      if (!p) throw AppException.forbidden('你还不是摄影师');
      where = { photographerId: p.id };
    } else {
      where = { customerId: userId };
    }
    const rows = await this.prisma.serviceOrder.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        inquiry: { select: { categoryCode: true, cityCode: true, description: true } },
        review: { select: { id: true, scoreOverall: true } },
      },
    });
    return rows;
  }

  // ============ 评价 ============

  /** 只有「已完成服务单」的客户可以评价，一单一评（数据库唯一约束兜底） */
  async createReview(userId: string, dto: CreateReviewDto) {
    const order = await this.prisma.serviceOrder.findUnique({
      where: { id: dto.orderId },
      include: { review: true },
    });
    if (!order) throw AppException.notFound('服务单不存在');
    if (order.customerId !== userId) throw AppException.forbidden('只有客户可以评价');
    if (order.status !== 'completed') throw AppException.badRequest('服务完成后才能评价');
    if (order.review) throw AppException.conflict('该服务已评价过');

    const review = await this.prisma.review.create({
      data: {
        orderId: order.id,
        customerId: userId,
        photographerId: order.photographerId,
        scoreOverall: dto.scoreOverall,
        scoreProfessional: dto.scoreProfessional,
        scoreCommunication: dto.scoreCommunication,
        scoreQuality: dto.scoreQuality,
        scoreDelivery: dto.scoreDelivery,
        content: dto.content,
        mediaIds: dto.mediaIds ?? [],
      },
    });

    await this.recomputeRating(order.photographerId);

    const photographer = await this.prisma.photographer.findUnique({
      where: { id: order.photographerId },
      select: { userId: true },
    });
    if (photographer) {
      await this.prisma.notification.create({
        data: {
          userId: photographer.userId,
          type: 'review_new',
          title: '收到新的评价',
          body: `客户给了 ${dto.scoreOverall} 星`,
          payload: { reviewId: review.id },
        },
      });
    }

    return review;
  }

  async listByPhotographer(photographerId: string, cursor?: string) {
    const cursorDate = cursor ? new Date(cursor) : undefined;
    const rows = await this.prisma.review.findMany({
      where: {
        photographerId,
        status: 'visible',
        ...(cursorDate && !Number.isNaN(cursorDate.getTime()) ? { createdAt: { lt: cursorDate } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 21,
      include: { order: { select: { inquiry: { select: { categoryCode: true } } } } },
    });

    const hasMore = rows.length > 20;
    const items = hasMore ? rows.slice(0, 20) : rows;
    const customerIds = [...new Set(items.map((r) => r.customerId))];
    const customers = await this.prisma.user.findMany({
      where: { id: { in: customerIds } },
      select: { id: true, nickname: true, avatarUrl: true },
    });
    const customerMap = new Map(customers.map((c) => [c.id, c]));

    return {
      items: items.map((r) => ({
        id: r.id,
        scoreOverall: r.scoreOverall,
        scores: {
          professional: r.scoreProfessional,
          communication: r.scoreCommunication,
          quality: r.scoreQuality,
          delivery: r.scoreDelivery,
        },
        content: r.content,
        mediaIds: r.mediaIds,
        replyContent: r.replyContent,
        repliedAt: r.repliedAt,
        createdAt: r.createdAt,
        customer: {
          nickname: customerMap.get(r.customerId)?.nickname ?? '匿名客户',
          avatarUrl: customerMap.get(r.customerId)?.avatarUrl ?? null,
        },
        categoryCode: r.order?.inquiry?.categoryCode ?? null,
      })),
      hasMore,
      nextCursor: hasMore && items.length > 0 ? items[items.length - 1]!.createdAt.toISOString() : null,
    };
  }

  async reply(userId: string, reviewId: string, dto: ReplyReviewDto) {
    const photographer = await this.prisma.photographer.findUnique({ where: { userId }, select: { id: true } });
    if (!photographer) throw AppException.forbidden('你还不是摄影师');
    const review = await this.prisma.review.findUnique({ where: { id: reviewId } });
    if (!review) throw AppException.notFound('评价不存在');
    if (review.photographerId !== photographer.id) throw AppException.forbidden();
    if (review.repliedAt) throw AppException.badRequest('已经回复过了');

    return this.prisma.review.update({
      where: { id: review.id },
      data: { replyContent: dto.content, repliedAt: new Date() },
    });
  }

  async stats(photographerId: string) {
    const agg = await this.prisma.review.aggregate({
      where: { photographerId, status: 'visible' },
      _avg: {
        scoreOverall: true,
        scoreProfessional: true,
        scoreCommunication: true,
        scoreQuality: true,
        scoreDelivery: true,
      },
      _count: true,
    });
    const dist = await this.prisma.review.groupBy({
      by: ['scoreOverall'],
      where: { photographerId, status: 'visible' },
      _count: true,
    });
    return {
      count: agg._count,
      avg: {
        overall: Number((agg._avg.scoreOverall ?? 0).toFixed(2)),
        professional: Number((agg._avg.scoreProfessional ?? 0).toFixed(2)),
        communication: Number((agg._avg.scoreCommunication ?? 0).toFixed(2)),
        quality: Number((agg._avg.scoreQuality ?? 0).toFixed(2)),
        delivery: Number((agg._avg.scoreDelivery ?? 0).toFixed(2)),
      },
      distribution: [5, 4, 3, 2, 1].map((star) => ({
        star,
        count: dist.find((d) => d.scoreOverall === star)?._count ?? 0,
      })),
    };
  }

  // ================= helpers =================

  private async recomputeRating(photographerId: string) {
    const agg = await this.prisma.review.aggregate({
      where: { photographerId, status: 'visible' },
      _avg: { scoreOverall: true },
      _count: true,
    });
    const avg = Math.round(((agg._avg.scoreOverall ?? 0) as number) * 10) / 10;
    await this.prisma.photographer.update({
      where: { id: photographerId },
      data: { ratingAvg: avg, ratingCount: agg._count },
    });
  }

  private moveOrder(from: OrderStatus, event: OrderEventName): OrderStatus {
    if (!orderMachine.can(from, event)) {
      throw AppException.badRequest('当前服务单状态不支持该操作');
    }
    return orderMachine.transition(from, event);
  }

  private async authorizeOrder(userId: string, orderId: string) {
    const order = await this.prisma.serviceOrder.findUnique({
      where: { id: orderId },
      include: { inquiry: { include: { photographer: { select: { userId: true } } } } },
    });
    if (!order) throw AppException.notFound('服务单不存在');
    const photographerUserId = order.inquiry.photographer.userId;
    const isCustomer = order.customerId === userId;
    const isPhotographer = photographerUserId === userId;
    if (!isCustomer && !isPhotographer) throw AppException.forbidden();
    return { order: { ...order, photographerUserId }, isCustomer };
  }
}
