import { Inject, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { STORAGE_PROVIDER } from '../../providers/storage/storage-provider.interface';
import type { StorageProvider } from '../../providers/storage/storage-provider.interface';
import { CursorPageQuery, toPage } from '../../common/dto/pagination.dto';

@Injectable()
export class DiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  async home() {
    const [categories, cities, photographers, albums] = await Promise.all([
      this.prisma.category.findMany({ where: { status: 'active' }, orderBy: { sort: 'asc' } }),
      this.prisma.city.findMany({ where: { isHot: true }, orderBy: { sort: 'asc' } }),
      this.prisma.photographer.findMany({
        where: { status: { in: ['approved', 'suspended'] } },
        include: {
          user: { select: { avatarUrl: true } },
          albums: {
            where: { status: 'published' },
            include: { media: { where: { status: 'passed' }, take: 1, orderBy: { sort: 'asc' } } },
            take: 1,
            orderBy: { sort: 'asc' },
          },
          packages: {
            where: { status: 'active' },
            select: { title: true, priceCent: true, priceMinCent: true, durationHours: true },
            orderBy: { priceMinCent: 'asc' },
            take: 3,
          },
          cases: {
            orderBy: { sort: 'asc' },
            take: 3,
            select: { title: true, clientType: true, clientName: true, clientVisible: true },
          },
          availability: {
            where: {
              date: {
                gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())),
              },
            },
            orderBy: { date: 'asc' },
            take: 14,
            select: { date: true, status: true },
          },
        },
        orderBy: [{ levelRank: 'asc' }, { ratingAvg: 'desc' }, { favoriteCount: 'desc' }],
        take: 8,
      }),
      this.prisma.portfolioAlbum.findMany({
        where: { status: 'published', photographer: { status: 'approved' } },
        include: {
          photographer: { select: { id: true, displayName: true, cityCode: true } },
          media: { where: { status: 'passed' }, take: 4, orderBy: { sort: 'asc' } },
        },
        orderBy: { updatedAt: 'desc' },
        take: 12,
      }),
    ]);

    return {
      banners: [],
      categories,
      cities,
      photographers: photographers.map((p) => this.serializePhotographer(p)),
      albums: albums
        .filter((a) => a.media.length > 0)
        .map((a) => ({
          id: a.id,
          title: a.title,
          photographerId: a.photographer.id,
          photographerName: a.photographer.displayName,
          cityCode: a.photographer.cityCode,
          coverUrl: this.storage.url(a.media[0]!.storageKey),
          mediaCount: a.media.length,
        })),
    };
  }

  async listPhotographers(
    query: CursorPageQuery & {
      cityCode?: string;
      categoryCode?: string;
      style?: string;
      level?: string;
      availableDate?: string;
      keyword?: string;
    },
  ) {
    const take = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
    const cursorDate = query.cursor ? new Date(query.cursor) : undefined;

    const where: any = {
      // suspended 仍展示（标记暂停接单），hidden/banned 不展示
      status: { in: ['approved', 'suspended'] },
      ...(query.cityCode ? { cityCode: query.cityCode } : {}),
      // 服务品类：看摄影师有没有对应 SKU
      ...(query.categoryCode
        ? { packages: { some: { categoryCode: query.categoryCode, status: 'active' } } }
        : {}),
      // 视觉/场景风格标签
      ...(query.style ? { styles: { array_contains: query.style } } : {}),
      ...(query.level ? { level: query.level } : {}),
      // 档期反搜：指定日期有空的摄影师（这是抖音做不到的）
      ...(query.availableDate
        ? {
            availability: {
              some: {
                date: new Date(`${query.availableDate}T00:00:00.000Z`),
                status: 'available',
              },
            },
          }
        : {}),
      ...(query.keyword ? { displayName: { contains: query.keyword, mode: 'insensitive' } } : {}),
      ...(cursorDate ? { createdAt: { lt: cursorDate } } : {}),
    };

    const rows = await this.prisma.photographer.findMany({
      where,
      include: {
        user: { select: { avatarUrl: true } },
        albums: {
          where: { status: 'published' },
          include: { media: { where: { status: 'passed' }, take: 1, orderBy: { sort: 'asc' } } },
          take: 1,
          orderBy: { sort: 'asc' },
        },
        // 卡片上直接露出最低报价（客户不需要问价）
        packages: {
          where: { status: 'active' },
          select: { title: true, priceCent: true, priceMinCent: true, durationHours: true },
          orderBy: { priceMinCent: 'asc' },
          take: 3,
        },
        // 合作背书：首页卡片显示"合作过谁"，比价格更能建立信任
        cases: {
          orderBy: { sort: 'asc' },
          take: 3,
          select: { title: true, clientType: true, clientName: true, clientVisible: true },
        },
        // 卡片上直接露出档期条（未来 14 天）
        availability: {
          where: {
            date: {
              gte: new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate())),
            },
          },
          orderBy: { date: 'asc' },
          take: 14,
          select: { date: true, status: true },
        },
      },
      // 排序：等级优先，其次评分与收藏；价格永远不参与排序
      orderBy: [{ levelRank: 'asc' }, { ratingAvg: 'desc' }, { favoriteCount: 'desc' }],
      take: take + 1,
    });

    const page = toPage(rows, take);
    return {
      ...page,
      items: page.items.map((p) => this.serializePhotographer(p)),
    };
  }

  async listAlbums(query: CursorPageQuery & { photographerId?: string }) {
    const take = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
    const cursorDate = query.cursor ? new Date(query.cursor) : undefined;
    const rows = await this.prisma.portfolioAlbum.findMany({
      where: {
        status: 'published',
        photographer: { status: { in: ['approved', 'suspended'] } },
        ...(query.photographerId ? { photographerId: query.photographerId } : {}),
        ...(cursorDate ? { createdAt: { lt: cursorDate } } : {}),
      },
      include: {
        photographer: { select: { id: true, displayName: true, cityCode: true } },
        media: { where: { status: 'passed' }, take: 4, orderBy: { sort: 'asc' } },
      },
      orderBy: { createdAt: 'desc' },
      take: take + 1,
    });

    const page = toPage(rows, take);
    return {
      ...page,
      items: page.items
        .filter((a) => a.media.length > 0)
        .map((a) => ({
          id: a.id,
          title: a.title,
          photographerId: a.photographer.id,
          photographerName: a.photographer.displayName,
          cityCode: a.photographer.cityCode,
          coverUrl: this.storage.url(a.media[0]!.storageKey),
          mediaCount: a.media.length,
        })),
    };
  }

  categories() {
    return this.prisma.category.findMany({ where: { status: 'active' }, orderBy: { sort: 'asc' } });
  }

  /** 风格标签字典：入驻表单和筛选都用它 */
  styles() {
    return this.prisma.styleTag.findMany({ orderBy: [{ group: 'asc' }, { sort: 'asc' }] });
  }

  cities() {
    return this.prisma.city.findMany({ orderBy: [{ isHot: 'desc' }, { sort: 'asc' }] });
  }

  private serializePhotographer(p: any) {
    const cover = p.albums?.[0]?.media?.[0];

    // 最低报价：客户不用点进去就知道价位
    const prices = (p.packages ?? [])
      .map((x: any) => x.priceCent ?? x.priceMinCent)
      .filter((n: number | null) => typeof n === 'number' && n > 0);
    const minPriceCent = prices.length ? Math.min(...prices) : null;

    // 档期条：未来 14 天的状态，缺省为 unknown（未维护）
    const now = new Date();
    const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
    const availMap = new Map<string, string>(
      (p.availability ?? []).map((a: any) => [a.date.toISOString().slice(0, 10), a.status]),
    );
    const slots: string[] = [];
    for (let i = 0; i < 14; i += 1) {
      const key = new Date(start.getTime() + i * 86400000).toISOString().slice(0, 10);
      slots.push(availMap.get(key) ?? 'unknown');
    }

    return {
      id: p.id,
      displayName: p.displayName,
      cityCode: p.cityCode,
      level: p.level,
      styles: p.styles,
      experienceYears: p.experienceYears,
      bio: p.bio,
      acceptingOrders: p.acceptingOrders,
      ratingAvg: Number(p.ratingAvg),
      ratingCount: p.ratingCount,
      favoriteCount: p.favoriteCount,
      avatarUrl: p.user?.avatarUrl ?? null,
      coverUrl: cover ? this.storage.url(cover.storageKey) : null,
      douyin: p.douyinUniqueId
        ? { uniqueId: p.douyinUniqueId, verified: Boolean(p.douyinVerifiedAt) }
        : null,
      minPriceCent: p.pricePublic ? minPriceCent : null,
      pricePublic: p.pricePublic,
      priceTitle: p.pricePublic ? p.packages?.[0]?.title ?? null : null,
      // 合作背书标签：不可公开的合作方只展示项目名
      caseTags: (p.cases ?? [])
        .map((c: any) => (c.clientVisible && c.clientName ? c.clientName : c.title))
        .filter(Boolean)
        .slice(0, 3),
      slots,
    };
  }
}
