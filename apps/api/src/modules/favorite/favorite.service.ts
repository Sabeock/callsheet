import { Inject, Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { AppException } from '../../common/app-exception';
import { PrismaService } from '../../prisma/prisma.service';
import { STORAGE_PROVIDER } from '../../providers/storage/storage-provider.interface';
import type { StorageProvider } from '../../providers/storage/storage-provider.interface';

@Injectable()
export class FavoriteService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  async add(userId: string, photographerId: string) {
    const p = await this.prisma.photographer.findUnique({ where: { id: photographerId } });
    if (!p || p.status !== 'approved') throw AppException.notFound('摄影师不存在');

    try {
      await this.prisma.$transaction([
        this.prisma.favorite.create({ data: { userId, photographerId } }),
        this.prisma.photographer.update({
          where: { id: photographerId },
          data: { favoriteCount: { increment: 1 } },
        }),
      ]);
    } catch (err) {
      // 重复收藏：幂等返回
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        return { favorited: true, duplicate: true };
      }
      throw err;
    }
    return { favorited: true };
  }

  async remove(userId: string, photographerId: string) {
    const deleted = await this.prisma.favorite.deleteMany({ where: { userId, photographerId } });
    if (deleted.count > 0) {
      await this.prisma.photographer.update({
        where: { id: photographerId },
        data: { favoriteCount: { decrement: 1 } },
      });
    }
    return { favorited: false };
  }

  async list(userId: string) {
    const rows = await this.prisma.favorite.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
      include: {
        photographer: {
          include: {
            user: { select: { avatarUrl: true } },
            albums: {
              where: { status: 'published' },
              include: { media: { where: { status: 'passed' }, take: 1, orderBy: { sort: 'asc' } } },
              take: 1,
              orderBy: { sort: 'asc' },
            },
          },
        },
      },
    });

    return rows.map((f) => {
      const p = f.photographer;
      const cover = p.albums[0]?.media[0];
      return {
        favoritedAt: f.createdAt,
        id: p.id,
        displayName: p.displayName,
        cityCode: p.cityCode,
        styles: p.styles,
        ratingAvg: Number(p.ratingAvg),
        ratingCount: p.ratingCount,
        favoriteCount: p.favoriteCount,
        acceptingOrders: p.acceptingOrders,
        avatarUrl: p.user?.avatarUrl ?? null,
        coverUrl: cover ? this.storage.url(cover.storageKey) : null,
      };
    });
  }

  async isFavorited(userId: string, photographerId: string) {
    const count = await this.prisma.favorite.count({ where: { userId, photographerId } });
    return { favorited: count > 0 };
  }
}
