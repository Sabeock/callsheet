import { Injectable, Inject } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { encryptField } from '../../common/crypto';
import { PrismaService } from '../../prisma/prisma.service';
import { STORAGE_PROVIDER } from '../../providers/storage/storage-provider.interface';
import type { StorageProvider } from '../../providers/storage/storage-provider.interface';
import {
  ApplyStudioDto,
  MemberRateItemDto,
  SetStudioLevelDto,
  StudioAvailabilityBatchDto,
  StudioAvailabilityDto,
  UpdateStudioDto,
  UpdateStudioRulesDto,
} from './dto/studio.dto';

const LEVEL_RANK: Record<string, number> = { brand: 1, certified: 2, onboarding: 3 };
const PUBLIC_STATUSES = ['approved', 'suspended'];

function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

@Injectable()
export class StudioService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  /** 团队入驻申请（开放申请，人工审核） */
  async apply(userId: string, dto: ApplyStudioDto) {
    const existing = await this.prisma.studio.findFirst({ where: { ownerUserId: userId } });
    if (existing) {
      throw AppException.conflict('你已提交过团队入驻申请，请在工作台查看进度');
    }

    const city = await this.prisma.city.findUnique({ where: { code: dto.cityCode } });
    if (!city) throw AppException.badRequest('城市不存在');

    const slug = await this.generateSlug(dto.nameEn, dto.name);

    const studio = await this.prisma.studio.create({
      data: {
        slug,
        name: dto.name,
        nameEn: dto.nameEn,
        cityCode: dto.cityCode,
        foundedYear: dto.foundedYear,
        tagline: dto.tagline,
        intro: dto.intro,
        headcount: dto.headcount,
        businessCount: dto.businessCount,
        executionCount: dto.executionCount,
        photographerCount: dto.photographerCount,
        postCount: dto.postCount,
        categories: dto.categories,
        styles: dto.styles,
        serviceCities: dto.serviceCities,
        acceptsTravel: dto.acceptsTravel ?? true,
        legalName: dto.legalName,
        licenseNo: dto.licenseNo,
        licenseImageUrl: dto.licenseImageUrl,
        invoiceTypes: dto.invoiceTypes,
        bankName: dto.bankName,
        bankAccountEnc: encryptField(dto.bankAccount),
        bankAccountName: dto.bankAccountName,
        partners: dto.partners ?? [],
        ownerUserId: userId,
        status: 'pending',
      },
    });

    await this.prisma.userRole.upsert({
      where: { userId_role: { userId, role: 'studio_owner' } },
      create: { userId, role: 'studio_owner' },
      update: {},
    });

    return { id: studio.id, slug: studio.slug, status: studio.status };
  }

  async me(userId: string) {
    const studio = await this.prisma.studio.findFirst({
      where: { ownerUserId: userId },
      include: {
        members: { orderBy: { joinedAt: 'asc' } },
        packages: { where: { status: 'active' }, orderBy: { createdAt: 'asc' } },
        availability: {
          where: { date: { gte: startOfTodayUtc() } },
          orderBy: { date: 'asc' },
          take: 60,
        },
      },
    });
    if (!studio) return null;

    const memberIds = studio.members.map((m) => m.photographerId);
    const photographers = await this.prisma.photographer.findMany({
      where: { id: { in: memberIds } },
      select: {
        id: true,
        displayName: true,
        level: true,
        status: true,
        userId: true,
        user: { select: { avatarUrl: true } },
      },
    });
    const map = new Map(photographers.map((p) => [p.id, p]));

    return {
      ...this.serializeStudio(studio, true),
      members: studio.members.map((m) => ({
        photographerId: m.photographerId,
        role: m.role,
        isPublic: m.isPublic,
        joinedAt: m.joinedAt,
        photographer: map.get(m.photographerId) ?? null,
      })),
    };
  }

  async updateMe(userId: string, dto: UpdateStudioDto) {
    const studio = await this.requireOwner(userId);
    return this.prisma.studio.update({
      where: { id: studio.id },
      data: {
        name: dto.name,
        tagline: dto.tagline,
        intro: dto.intro,
        cityCode: dto.cityCode,
        styles: dto.styles,
        partners: dto.partners,
        pricePublic: dto.pricePublic,
        acceptsTravel: dto.acceptsTravel,
      },
    });
  }

  /** 客户端看到的团队主页 */
  async publicDetail(idOrSlug: string) {
    const studio = await this.prisma.studio.findFirst({
      where: {
        OR: [{ id: this.isUuid(idOrSlug) ? idOrSlug : undefined }, { slug: idOrSlug }],
      },
      include: {
        members: {
          where: { isPublic: true },
          orderBy: { joinedAt: 'asc' },
        },
        packages: { where: { status: 'active' }, orderBy: { createdAt: 'asc' } },
        availability: {
          where: { date: { gte: startOfTodayUtc() } },
          orderBy: { date: 'asc' },
          take: 60,
        },
      },
    });
    if (!studio || !PUBLIC_STATUSES.includes(studio.status)) {
      throw AppException.notFound('团队不存在或尚未通过审核');
    }

    // 成员详情单独查（StudioMember 没有 photographer 关系，避免 schema 耦合）
    const memberIds = studio.members.map((m) => m.photographerId);
    const photographers = await this.prisma.photographer.findMany({
      where: { id: { in: memberIds } },
      select: {
        id: true,
        displayName: true,
        level: true,
        styles: true,
        ratingAvg: true,
        ratingCount: true,
        status: true,
        pricePublic: true,
        user: { select: { avatarUrl: true } },
        packages: {
          where: { status: 'active' },
          orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
        },
        albums: {
          where: { status: 'published' },
          include: { media: { where: { status: 'passed' }, take: 1, orderBy: { sort: 'asc' } } },
          take: 1,
          orderBy: { sort: 'asc' },
        },
      },
    });
    const memberMap = new Map(photographers.map((p) => [p.id, p]));

    return {
      ...this.serializeStudio(studio, false),
      members: studio.members
        .map((m) => {
          const p = memberMap.get(m.photographerId);
          if (!p) return null;
          return {
            photographerId: p.id,
            role: m.role,
            displayName: p.displayName,
            level: p.level,
            styles: p.styles,
            ratingAvg: Number(p.ratingAvg),
            ratingCount: p.ratingCount,
            status: p.status,
            avatarUrl: p.user?.avatarUrl ?? null,
            coverUrl: p.albums?.[0]?.media?.[0]
              ? this.storage.url(p.albums[0].media[0].storageKey)
              : null,
            // 每个成员自己的报价项（团队没有统一报价）
            rates: p.pricePublic
              ? p.packages.map((pkg) => ({
                  title: pkg.title,
                  priceCent: pkg.priceCent ?? pkg.priceMinCent,
                }))
              : [],
          };
        })
        .filter(Boolean),
    };
  }

  // ================= 档期 =================

  async listAvailability(userId: string, from?: string, to?: string) {
    const studio = await this.requireOwner(userId);
    const fromDate = from ? new Date(`${from}T00:00:00.000Z`) : startOfTodayUtc();
    const toDate = to ? new Date(`${to}T00:00:00.000Z`) : new Date(fromDate.getTime() + 60 * 86400000);
    const rows = await this.prisma.studioAvailability.findMany({
      where: { studioId: studio.id, date: { gte: fromDate, lte: toDate } },
      orderBy: { date: 'asc' },
    });
    return rows.map((r) => ({
      date: r.date.toISOString().slice(0, 10),
      status: r.status,
      note: r.note,
    }));
  }

  async upsertAvailability(userId: string, items: StudioAvailabilityBatchDto['items']) {
    const studio = await this.requireOwner(userId);
    if (items.length > 120) throw AppException.badRequest('一次最多保存 120 天');

    await this.prisma.$transaction(
      items.map((item) => {
        const date = new Date(`${item.date}T00:00:00.000Z`);
        return this.prisma.studioAvailability.upsert({
          where: { studioId_date: { studioId: studio.id, date } },
          create: { studioId: studio.id, date, status: item.status, note: item.note },
          update: { status: item.status, note: item.note },
        });
      }),
    );
    return { saved: items.length };
  }

  // ================= 成员 =================

  async listMembers(userId: string) {
    const studio = await this.requireOwner(userId);
    const members = await this.prisma.studioMember.findMany({
      where: { studioId: studio.id },
      orderBy: { joinedAt: 'asc' },
    });
    const ids = members.map((m) => m.photographerId);
    const photographers = await this.prisma.photographer.findMany({
      where: { id: { in: ids } },
      select: { id: true, displayName: true, level: true, status: true, userId: true },
    });
    const map = new Map(photographers.map((p) => [p.id, p]));
    return members.map((m) => ({
      ...m,
      photographer: map.get(m.photographerId) ?? null,
    }));
  }

  /** 把摄影师加入团队；一人只能属于一个团队 */
  async addMember(userId: string, photographerId: string, role = 'photographer') {
    const studio = await this.requireOwner(userId);
    const photographer = await this.prisma.photographer.findUnique({ where: { id: photographerId } });
    if (!photographer) throw AppException.notFound('摄影师不存在');

    const occupied = await this.prisma.studioMember.findUnique({ where: { photographerId } });
    if (occupied) throw AppException.conflict('该摄影师已属于其他团队');

    return this.prisma.$transaction(async (tx) => {
      const member = await tx.studioMember.create({
        data: { studioId: studio.id, photographerId, role },
      });
      await tx.photographer.update({ where: { id: photographerId }, data: { studioId: studio.id } });
      return member;
    });
  }

  async removeMember(userId: string, photographerId: string) {
    const studio = await this.requireOwner(userId);
    const member = await this.prisma.studioMember.findUnique({ where: { photographerId } });
    if (!member || member.studioId !== studio.id) throw AppException.notFound('该成员不在你的团队');
    return this.prisma.$transaction(async (tx) => {
      await tx.studioMember.delete({ where: { photographerId } });
      await tx.photographer.update({ where: { id: photographerId }, data: { studioId: null } });
      return { removed: true };
    });
  }

  /** 成员详情：档期 + 报价（团队负责人可改） */
  async memberDetail(userId: string, photographerId: string) {
    const studio = await this.requireOwner(userId);
    await this.requireMember(studio.id, photographerId);

    const [photographer, availability, packages] = await Promise.all([
      this.prisma.photographer.findUnique({
        where: { id: photographerId },
        select: {
          id: true,
          displayName: true,
          level: true,
          status: true,
          pricePublic: true,
          user: { select: { avatarUrl: true } },
        },
      }),
      this.prisma.photographerAvailability.findMany({
        where: { photographerId, date: { gte: startOfTodayUtc() } },
        orderBy: { date: 'asc' },
        take: 60,
      }),
      this.prisma.servicePackage.findMany({
        where: { photographerId, status: 'active' },
        orderBy: [{ sort: 'asc' }, { createdAt: 'asc' }],
      }),
    ]);

    return {
      photographer,
      availability: availability.map((a) => ({
        date: a.date.toISOString().slice(0, 10),
        status: a.status,
      })),
      rates: packages.map((p) => ({
        id: p.id,
        title: p.title,
        priceCent: p.priceCent,
        sort: p.sort,
      })),
    };
  }

  /** 团队改成员档期（成员档期才是客户真正看到的） */
  async updateMemberAvailability(
    userId: string,
    photographerId: string,
    items: StudioAvailabilityDto[],
  ) {
    const studio = await this.requireOwner(userId);
    await this.requireMember(studio.id, photographerId);
    if (items.length > 120) throw AppException.badRequest('一次最多保存 120 天');

    await this.prisma.$transaction(
      items.map((item) => {
        const date = new Date(`${item.date}T00:00:00.000Z`);
        return this.prisma.photographerAvailability.upsert({
          where: { photographerId_date: { photographerId, date } },
          create: { photographerId, date, status: item.status, halfDay: 'full', note: item.note },
          update: { status: item.status, note: item.note },
        });
      }),
    );
    return { saved: items.length };
  }

  /** 团队自定义报价规则（套餐折扣 / 急单 / 群像） */
  async updateRules(userId: string, dto: UpdateStudioRulesDto) {
    const studio = await this.requireOwner(userId);
    return this.prisma.studio.update({
      where: { id: studio.id },
      data: {
        bulkMinPieces: dto.bulkMinPieces,
        bulkDiscountRate: dto.bulkDiscountRate,
        rushSurchargeRate: dto.rushSurchargeRate,
        groupMinPersons: dto.groupMinPersons,
        groupSurchargeRate: dto.groupSurchargeRate,
        showBulkDiscount: dto.showBulkDiscount,
        showRushSurcharge: dto.showRushSurcharge,
        showGroupSurcharge: dto.showGroupSurcharge,
      },
    });
  }

  /** 团队给成员定价：报价项由团队自由定义（名称 + 价格） */
  async setMemberRates(userId: string, photographerId: string, rates: MemberRateItemDto[]) {
    const studio = await this.requireOwner(userId);
    await this.requireMember(studio.id, photographerId);
    if (rates.length > 20) throw AppException.badRequest('报价项最多 20 个');

    return this.prisma.$transaction(async (tx) => {
      await tx.servicePackage.deleteMany({ where: { photographerId } });
      for (let i = 0; i < rates.length; i += 1) {
        const r = rates[i];
        await tx.servicePackage.create({
          data: {
            photographerId,
            title: r.title,
            categoryCode: 'rate_item',
            cityCode: studio.cityCode,
            priceMinCent: r.priceCent ?? 0,
            priceMaxCent: r.priceCent ?? 0,
            priceCent: r.priceCent ?? null,
            sort: i,
            status: 'active',
          },
        });
      }
      return { saved: rates.length };
    });
  }

  // ================= 团队咨询 =================

  /** 团队收到的咨询（客户约的是团队） */
  async listInquiries(userId: string, status?: string) {
    const studio = await this.requireOwner(userId);
    const rows = await this.prisma.inquiry.findMany({
      where: { studioId: studio.id, ...(status ? { status } : {}) },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        customer: { select: { id: true, nickname: true, avatarUrl: true } },
        photographer: { select: { id: true, displayName: true } },
      },
    });
    return rows.map((r) => ({
      id: r.id,
      status: r.status,
      categoryCode: r.categoryCode,
      cityCode: r.cityCode,
      preferredDateFrom: r.preferredDateFrom?.toISOString().slice(0, 10) ?? null,
      preferredDateTo: r.preferredDateTo?.toISOString().slice(0, 10) ?? null,
      budgetMinCent: r.budgetMinCent,
      budgetMaxCent: r.budgetMaxCent,
      description: r.description,
      createdAt: r.createdAt,
      customer: r.customer,
      photographer: r.photographer,
      preferredPhotographerId: r.preferredPhotographerId,
    }));
  }

  /** 团队接单 / 婉拒 */
  async respondInquiry(
    userId: string,
    inquiryId: string,
    action: 'accept' | 'decline',
    reason?: string,
  ) {
    const studio = await this.requireOwner(userId);
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id: inquiryId } });
    if (!inquiry || inquiry.studioId !== studio.id) throw AppException.notFound('咨询不存在');
    if (inquiry.status !== 'submitted') throw AppException.badRequest('该咨询已处理');

    const next = action === 'accept' ? 'accepted' : 'declined';
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.inquiry.update({
        where: { id: inquiryId },
        data: { status: next, respondedAt: new Date() },
      });
      await tx.inquiryEvent.create({
        data: {
          inquiryId,
          actorUserId: userId,
          eventType: action,
          payload: reason ? { reason } : {},
        },
      });
      await tx.notification.create({
        data: {
          userId: inquiry.customerId,
          type: action === 'accept' ? 'inquiry_accepted' : 'inquiry_declined',
          title: action === 'accept' ? '团队已接受咨询' : '团队暂时无法承接',
          body:
            action === 'accept'
              ? `${studio.name} 已接受你的咨询，建议尽快沟通细节`
              : `${studio.name} 暂时无法承接：${reason ?? '档期不合适'}`,
          payload: { inquiryId },
        },
      });
      return updated;
    });
  }

  /** 团队接单后派给具体成员 */
  async assignInquiry(userId: string, inquiryId: string, photographerId: string) {
    const studio = await this.requireOwner(userId);
    const inquiry = await this.prisma.inquiry.findUnique({ where: { id: inquiryId } });
    if (!inquiry || inquiry.studioId !== studio.id) throw AppException.notFound('咨询不存在');
    if (inquiry.status !== 'accepted') {
      throw AppException.badRequest('先接单才能派给成员');
    }
    await this.requireMember(studio.id, photographerId);

    const photographer = await this.prisma.photographer.findUnique({
      where: { id: photographerId },
      select: { userId: true, displayName: true },
    });

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.inquiry.update({
        where: { id: inquiryId },
        data: { photographerId, preferredPhotographerId: photographerId },
      });
      await tx.inquiryEvent.create({
        data: {
          inquiryId,
          actorUserId: userId,
          eventType: 'assign',
          payload: { photographerId },
        },
      });
      if (photographer) {
        await tx.notification.create({
          data: {
            userId: photographer.userId,
            type: 'inquiry_assigned',
            title: '你被指派了一个单',
            body: `${studio.name} 把一条客户咨询指派给你，请尽快联系客户`,
            payload: { inquiryId },
          },
        });
      }
      return updated;
    });
  }

  // ================= 发现 =================

  async discoveryList(query: {
    cityCode?: string;
    categoryCode?: string;
    style?: string;
    availableDate?: string;
    keyword?: string;
    limit?: number;
  }) {
    const take = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
    const where: any = {
      status: { in: PUBLIC_STATUSES },
      ...(query.cityCode ? { cityCode: query.cityCode } : {}),
      ...(query.categoryCode ? { categories: { array_contains: query.categoryCode } } : {}),
      ...(query.style ? { styles: { array_contains: query.style } } : {}),
      ...(query.keyword ? { name: { contains: query.keyword, mode: 'insensitive' } } : {}),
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
    };

    const rows = await this.prisma.studio.findMany({
      where,
      orderBy: [{ levelRank: 'asc' }, { ratingAvg: 'desc' }],
      take,
    });

    // 团队没有统一报价：列表上的"起价"取旗下成员报价项的最低价
    const ids = rows.map((s) => s.id);
    const members = ids.length
      ? await this.prisma.studioMember.findMany({
          where: { studioId: { in: ids } },
          select: { studioId: true, photographerId: true },
        })
      : [];
    const memberIds = members.map((m) => m.photographerId);
    const packages = memberIds.length
      ? await this.prisma.servicePackage.findMany({
          where: { photographerId: { in: memberIds }, status: 'active', priceMinCent: { gt: 0 } },
          select: { photographerId: true, title: true, priceMinCent: true },
          orderBy: { priceMinCent: 'asc' },
        })
      : [];
    const pkgByPhotographer = new Map<string, { title: string; price: number }>();
    for (const p of packages) {
      if (!p.photographerId) continue;
      if (!pkgByPhotographer.has(p.photographerId)) {
        pkgByPhotographer.set(p.photographerId, { title: p.title, price: p.priceMinCent });
      }
    }
    const teamMin = new Map<string, { title: string; price: number }>();
    for (const m of members) {
      const pkg = pkgByPhotographer.get(m.photographerId);
      if (!pkg) continue;
      const cur = teamMin.get(m.studioId);
      if (!cur || pkg.price < cur.price) teamMin.set(m.studioId, pkg);
    }

    return rows.map((s) => ({
      id: s.id,
      slug: s.slug,
      name: s.name,
      logoUrl: s.logoUrl,
      coverUrl: s.coverUrl,
      cityCode: s.cityCode,
      tagline: s.tagline,
      level: s.level,
      headcount: s.headcount,
      businessCount: s.businessCount,
      executionCount: s.executionCount,
      photographerCount: s.photographerCount,
      postCount: s.postCount,
      categories: s.categories,
      styles: s.styles,
      partners: s.partners,
      ratingAvg: Number(s.ratingAvg),
      ratingCount: s.ratingCount,
      pricePublic: s.pricePublic,
      minPriceCent: s.pricePublic ? (teamMin.get(s.id)?.price ?? null) : null,
      priceTitle: teamMin.get(s.id)?.title ?? null,
    }));
  }

  // ================= 运营后台 =================

  async adminList(status?: string) {
    return this.prisma.studio.findMany({
      where: status ? { status } : {},
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { members: true },
    });
  }

  async adminDetail(id: string) {
    const studio = await this.prisma.studio.findUnique({
      where: { id },
      include: { members: true, packages: true, availability: true },
    });
    if (!studio) throw AppException.notFound('团队不存在');
    return studio;
  }

  async approve(id: string, adminId: string, level?: string) {
    const studio = await this.prisma.studio.findUnique({ where: { id } });
    if (!studio) throw AppException.notFound('团队不存在');
    if (studio.status !== 'pending') throw AppException.badRequest('该团队不在待审核状态');
    const finalLevel = level ?? 'onboarding';
    return this.prisma.studio.update({
      where: { id },
      data: {
        status: 'approved',
        level: finalLevel,
        levelRank: LEVEL_RANK[finalLevel] ?? 3,
        ...(level === 'brand' ? {} : {}),
      },
    });
  }

  async reject(id: string, reason: string) {
    const studio = await this.prisma.studio.findUnique({ where: { id } });
    if (!studio) throw AppException.notFound('团队不存在');
    if (studio.status !== 'pending') throw AppException.badRequest('该团队不在待审核状态');
    return this.prisma.studio.update({
      where: { id },
      data: { status: 'rejected' },
    });
  }

  async setLevel(id: string, level: SetStudioLevelDto['level']) {
    if (!LEVEL_RANK[level]) throw AppException.badRequest('等级不合法');
    return this.prisma.studio.update({
      where: { id },
      data: { level, levelRank: LEVEL_RANK[level] },
    });
  }

  async moderate(id: string, action: 'suspend' | 'resume' | 'hide' | 'unhide' | 'ban' | 'unban') {
    const studio = await this.prisma.studio.findUnique({ where: { id } });
    if (!studio) throw AppException.notFound('团队不存在');
    const map: Record<string, string> = {
      suspend: 'suspended',
      resume: 'approved',
      hide: 'hidden',
      unhide: 'approved',
      ban: 'banned',
      unban: 'approved',
    };
    return this.prisma.studio.update({ where: { id }, data: { status: map[action] } });
  }

  // ================= helpers =================

  private isUuid(v: string) {
    return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
  }

  private async requireOwner(userId: string) {
    const studio = await this.prisma.studio.findFirst({ where: { ownerUserId: userId } });
    if (!studio) throw AppException.forbidden('你还没有团队，请先提交入驻申请');
    return studio;
  }

  private async requireMember(studioId: string, photographerId: string) {
    const member = await this.prisma.studioMember.findUnique({ where: { photographerId } });
    if (!member || member.studioId !== studioId) {
      throw AppException.forbidden('该摄影师不在你的团队');
    }
    return member;
  }

  private async generateSlug(nameEn?: string, name?: string): Promise<string> {
    let base = (nameEn || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 32);
    if (!base) base = 'studio';
    let slug = base;
    let i = 0;
    while (await this.prisma.studio.findUnique({ where: { slug } })) {
      i += 1;
      slug = `${base}-${i}`;
    }
    return slug;
  }

  private serializeStudio(s: any, ownerView: boolean) {
    return {
      id: s.id,
      slug: s.slug,
      name: s.name,
      nameEn: s.nameEn,
      logoUrl: s.logoUrl,
      coverUrl: s.coverUrl,
      cityCode: s.cityCode,
      foundedYear: s.foundedYear,
      tagline: s.tagline,
      intro: s.intro,
      headcount: s.headcount,
      businessCount: s.businessCount,
      executionCount: s.executionCount,
      photographerCount: s.photographerCount,
      postCount: s.postCount,
      categories: s.categories,
      styles: s.styles,
      serviceCities: s.serviceCities,
      acceptsTravel: s.acceptsTravel,
      partners: s.partners,
      // 团队报价规则（旗下成员共用）
      bulkMinPieces: s.bulkMinPieces,
      bulkDiscountRate: s.bulkDiscountRate != null ? Number(s.bulkDiscountRate) : null,
      rushSurchargeRate: s.rushSurchargeRate != null ? Number(s.rushSurchargeRate) : null,
      groupMinPersons: s.groupMinPersons,
      groupSurchargeRate: s.groupSurchargeRate != null ? Number(s.groupSurchargeRate) : null,
      showBulkDiscount: s.showBulkDiscount,
      showRushSurcharge: s.showRushSurcharge,
      showGroupSurcharge: s.showGroupSurcharge,
      level: s.level,
      status: s.status,
      pricePublic: s.pricePublic,
      ratingAvg: Number(s.ratingAvg),
      ratingCount: s.ratingCount,
      favoriteCount: s.favoriteCount,
      members: ownerView ? undefined : [],
      packages: (s.packages ?? []).map((p: any) => ({
        id: p.id,
        title: p.title,
        categoryCode: p.categoryCode,
        cityCode: p.cityCode,
        priceCent: s.pricePublic ? (p.priceCent ?? p.priceMinCent) : null,
        durationHours: p.durationHours,
        deliverables: p.deliverables,
      })),
      availability: (s.availability ?? []).map((a: any) => ({
        date: a.date.toISOString().slice(0, 10),
        status: a.status,
      })),
    };
  }
}
