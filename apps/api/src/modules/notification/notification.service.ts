import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';

@Injectable()
export class NotificationService {
  constructor(private readonly prisma: PrismaService) {}

  async list(userId: string, cursor?: string) {
    const cursorDate = cursor ? new Date(cursor) : undefined;
    const rows = await this.prisma.notification.findMany({
      where: {
        userId,
        ...(cursorDate && !Number.isNaN(cursorDate.getTime()) ? { createdAt: { lt: cursorDate } } : {}),
      },
      orderBy: { createdAt: 'desc' },
      take: 21,
    });
    const hasMore = rows.length > 20;
    const items = hasMore ? rows.slice(0, 20) : rows;
    return {
      items,
      hasMore,
      nextCursor: hasMore && items.length > 0 ? items[items.length - 1]!.createdAt.toISOString() : null,
    };
  }

  async unreadCount(userId: string) {
    const count = await this.prisma.notification.count({ where: { userId, readAt: null } });
    return { count };
  }

  async read(userId: string, id: string) {
    const n = await this.prisma.notification.findUnique({ where: { id } });
    if (!n || n.userId !== userId) throw AppException.notFound('通知不存在');
    await this.prisma.notification.update({ where: { id }, data: { readAt: new Date() } });
    return { read: true };
  }

  async readAll(userId: string) {
    await this.prisma.notification.updateMany({
      where: { userId, readAt: null },
      data: { readAt: new Date() },
    });
    return { read: true };
  }
}
