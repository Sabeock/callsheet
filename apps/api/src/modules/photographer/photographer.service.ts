import { Inject, Injectable } from '@nestjs/common';
import { AppException } from '../../common/app-exception';
import { parseDouyinProfile } from '../../common/douyin';
import { StateMachine } from '../../common/state-machine/state-machine';
import { PrismaService } from '../../prisma/prisma.service';
import { STORAGE_PROVIDER } from '../../providers/storage/storage-provider.interface';
import type { StorageProvider } from '../../providers/storage/storage-provider.interface';
import { InvitationService } from '../invitation/invitation.service';
import { ApplyPhotographerDto, UpdatePhotographerDto, UpsertAvailabilityDto } from './dto/photographer.dto';

const DAY_MS = 24 * 3600 * 1000;

/** 与 PostgreSQL date 字段比较时统一用 UTC 零点 */
function startOfTodayUtc(): Date {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function toDateKey(d: Date): string {
  return d.toISOString().slice(0, 10);
}

type PhotographerStatus = 'pending' | 'approved' | 'rejected' | 'suspended' | 'hidden' | 'banned';
type PhotographerEvent =
  | 'approve'
  | 'reject'
  | 'resubmit'
  | 'suspend'
  | 'resume'
  | 'hide'
  | 'unhide'
  | 'ban'
  | 'unban';

const photographerMachine = new StateMachine<PhotographerStatus, PhotographerEvent>([
  { from: 'pending', event: 'approve', to: 'approved' },
  { from: 'pending', event: 'reject', to: 'rejected' },
  { from: 'rejected', event: 'resubmit', to: 'pending' },

  // 接单控制
  { from: 'approved', event: 'suspend', to: 'suspended' },
  { from: 'suspended', event: 'resume', to: 'approved' },

  // 主页下架（内容整改，账号仍可登录）
  { from: 'approved', event: 'hide', to: 'hidden' },
  { from: 'suspended', event: 'hide', to: 'hidden' },
  { from: 'hidden', event: 'unhide', to: 'approved' },
  { from: 'hidden', event: 'resume', to: 'suspended' },

  // 封禁
  { from: 'approved', event: 'ban', to: 'banned' },
  { from: 'suspended', event: 'ban', to: 'banned' },
  { from: 'hidden', event: 'ban', to: 'banned' },
  { from: 'banned', event: 'unban', to: 'approved' },
]);

const LEVEL_RANK: Record<string, number> = { S: 1, A: 2, B: 3, C: 4 };

/** 各状态是否对客户可见 */
const PUBLIC_STATUSES = ['approved', 'suspended'];

@Injectable()
export class PhotographerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly invitations: InvitationService,
    @Inject(STORAGE_PROVIDER) private readonly storage: StorageProvider,
  ) {}

  /** 邀请制入驻申请 */
  async apply(userId: string, dto: ApplyPhotographerDto) {
    const existing = await this.prisma.photographer.findUnique({ where: { userId } });
    if (existing) {
      if (existing.status === 'rejected') {
        throw AppException.badRequest('此前申请已被驳回，请使用"重新提交"修改资料');
      }
      throw AppException.conflict('你已提交过入驻申请');
    }

    // 邀请码选填：不再作为准入门槛，改为人工审核控供给
    if (dto.inviteCode) {
      const check = await this.invitations.check(dto.inviteCode);
      if (!check.valid) throw AppException.badRequest(check.message ?? '邀请码不可用');
    }

    const city = await this.prisma.city.findUnique({ where: { code: dto.cityCode } });
    if (!city) throw AppException.badRequest('城市不存在');

    const douyin = parseDouyinProfile(dto.douyinProfile);
    if (!douyin) {
      throw AppException.badRequest(
        '抖音主页链接格式不正确，请从抖音 App「分享 → 复制链接」里粘贴完整主页链接（形如 douyin.com/user/MS4w...）',
      );
    }

    return this.prisma.$transaction(async (tx) => {
      const inv = dto.inviteCode
        ? await this.invitations.consume(tx, dto.inviteCode, userId)
        : null;

      const photographer = await tx.photographer.create({
        data: {
          userId,
          status: 'pending',
          displayName: dto.displayName,
          cityCode: dto.cityCode,
          styles: dto.styles,
          experienceYears: dto.experienceYears,
          bio: dto.bio,
          equipment: dto.equipment,
          inviteCodeId: inv?.id,
          douyinSecUid: douyin.secUid,
          douyinUniqueId: douyin.uniqueId,
          douyinHomepageUrl: douyin.homepageUrl,
        },
      });

      await tx.userRole.upsert({
        where: { userId_role: { userId, role: 'photographer' } },
        create: { userId, role: 'photographer' },
        update: {},
      });

      await tx.photographerAuditLog.create({
        data: {
          photographerId: photographer.id,
          action: 'submit',
          operatorId: userId,
          snapshot: {
            displayName: dto.displayName,
            cityCode: dto.cityCode,
            styles: dto.styles,
            experienceYears: dto.experienceYears,
            inviteCode: inv?.code,
            douyinProfile: douyin.homepageUrl ?? douyin.uniqueId,
          },
        },
      });

      return photographer;
    });
  }

  /** 被驳回后修改并重新提交 */
  async resubmit(userId: string, dto: UpdatePhotographerDto) {
    const p = await this.requireOwn(userId);
    if (!photographerMachine.can(p.status as PhotographerStatus, 'resubmit')) {
      throw AppException.badRequest('当前状态不能重新提交');
    }
    const next = photographerMachine.transition(p.status as PhotographerStatus, 'resubmit');

    const douyin = dto.douyinProfile ? parseDouyinProfile(dto.douyinProfile) : null;
    if (dto.douyinProfile && !douyin) {
      throw AppException.badRequest('抖音主页链接格式不正确，请粘贴完整主页链接');
    }

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.photographer.update({
        where: { id: p.id },
        data: {
          status: next,
          rejectReason: null,
          displayName: dto.displayName ?? p.displayName,
          cityCode: dto.cityCode ?? p.cityCode,
          styles: dto.styles ?? (p.styles as string[]),
          experienceYears: dto.experienceYears ?? p.experienceYears,
          bio: dto.bio ?? p.bio,
          equipment: dto.equipment ?? p.equipment,
          ...(douyin
            ? {
                douyinSecUid: douyin.secUid,
                douyinUniqueId: douyin.uniqueId,
                douyinHomepageUrl: douyin.homepageUrl,
              }
            : {}),
        },
      });
      await tx.photographerAuditLog.create({
        data: { photographerId: p.id, action: 'resubmit', operatorId: userId },
      });
      return updated;
    });
  }

  async me(userId: string) {
    const p = await this.prisma.photographer.findUnique({
      where: { userId },
      include: {
        albums: { orderBy: { sort: 'asc' }, include: { media: { orderBy: { sort: 'asc' } } } },
        packages: { orderBy: { createdAt: 'asc' } },
      },
    });
    if (!p) return null;
    return this.serializeDetail(p);
  }

  async updateMe(userId: string, dto: UpdatePhotographerDto) {
    const p = await this.requireOwn(userId);
    if (dto.cityCode) {
      const city = await this.prisma.city.findUnique({ where: { code: dto.cityCode } });
      if (!city) throw AppException.badRequest('城市不存在');
    }

    const douyin = dto.douyinProfile ? parseDouyinProfile(dto.douyinProfile) : null;
    if (dto.douyinProfile && !douyin) {
      throw AppException.badRequest('抖音主页链接格式不正确，请粘贴完整主页链接');
    }

    return this.prisma.photographer.update({
      where: { id: p.id },
      data: {
        displayName: dto.displayName,
        cityCode: dto.cityCode,
        styles: dto.styles,
        experienceYears: dto.experienceYears,
        bio: dto.bio,
        equipment: dto.equipment,
        acceptingOrders: dto.acceptingOrders,
        pricePublic: dto.pricePublic,
        ...(douyin
          ? {
              douyinSecUid: douyin.secUid,
              douyinUniqueId: douyin.uniqueId,
              douyinHomepageUrl: douyin.homepageUrl,
            }
          : {}),
      },
    });
  }

  /** 客户端看到的摄影师主页 */
  async publicDetail(photographerId: string) {
    const p = await this.prisma.photographer.findUnique({
      where: { id: photographerId },
      include: {
        user: { select: { avatarUrl: true } },
        albums: {
          where: { status: 'published' },
          orderBy: { sort: 'asc' },
          include: {
            media: { where: { status: 'passed' }, orderBy: { sort: 'asc' } },
          },
        },
        packages: { where: { status: 'active' }, orderBy: { createdAt: 'asc' } },
        cases: { orderBy: { sort: 'asc' } },
        availability: {
          where: { date: { gte: startOfTodayUtc() } },
          orderBy: { date: 'asc' },
          take: 60,
        },
      },
    });
    if (!p || !PUBLIC_STATUSES.includes(p.status)) {
      throw AppException.notFound('摄影师不存在或尚未通过审核');
    }

    // 品牌服务商旗下摄影师：主页要显示品牌标签与出拍团队配置
    const studio = p.studioId
      ? await this.prisma.studio.findUnique({
          where: { id: p.studioId },
          select: {
            id: true,
            name: true,
            slug: true,
            level: true,
            headcount: true,
            businessCount: true,
            executionCount: true,
            photographerCount: true,
            postCount: true,
            partners: true,
          },
        })
      : null;

    return { ...this.serializeDetail(p), studio };
  }

  // ================= 运营后台 =================

  async adminList(status: string | undefined, page: number, pageSize: number, keyword?: string) {
    const where: any = {
      ...(status ? { status } : {}),
      ...(keyword ? { displayName: { contains: keyword, mode: 'insensitive' } } : {}),
    };
    const [items, total] = await Promise.all([
      this.prisma.photographer.findMany({
        where,
        include: { user: { select: { avatarUrl: true, nickname: true } }, _count: { select: { inquiries: true } } },
        orderBy: [{ createdAt: 'desc' }],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.prisma.photographer.count({ where }),
    ]);
    return { items, total, page, pageSize };
  }

  /** 运营视角详情：含抖音链接、联系方式等非公开信息 */
  async adminDetail(photographerId: string) {
    const p = await this.prisma.photographer.findUnique({
      where: { id: photographerId },
      include: {
        user: { select: { id: true, nickname: true, avatarUrl: true, createdAt: true } },
        albums: { orderBy: { sort: 'asc' }, include: { media: { orderBy: { sort: 'asc' } } } },
        packages: { orderBy: { createdAt: 'asc' } },
        cases: { orderBy: { sort: 'asc' } },
        availability: {
          where: { date: { gte: startOfTodayUtc() } },
          orderBy: { date: 'asc' },
          take: 30,
        },
      },
    });
    if (!p) throw AppException.notFound('摄影师不存在');
    return {
      ...this.serializeDetail(p),
      userId: p.userId,
      user: p.user,
      douyinRaw: {
        secUid: p.douyinSecUid,
        uniqueId: p.douyinUniqueId,
        homepageUrl: p.douyinHomepageUrl,
        followers: p.douyinFollowers,
        verifiedAt: p.douyinVerifiedAt,
      },
      auditedAt: p.auditedAt,
      createdAt: p.createdAt,
    };
  }

  async approve(photographerId: string, adminId: string, level?: string) {
    const p = await this.requireById(photographerId);
    if (!photographerMachine.can(p.status as PhotographerStatus, 'approve')) {
      throw AppException.badRequest(`当前状态（${p.status}）不能审核通过`);
    }
    const next = photographerMachine.transition(p.status as PhotographerStatus, 'approve');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.photographer.update({
        where: { id: p.id },
        data: {
          status: next,
          auditedBy: adminId,
          auditedAt: new Date(),
          rejectReason: null,
          // 审核通过 = 已人工核对抖音主页与作品集一致
          douyinVerifiedAt: p.douyinSecUid ? new Date() : p.douyinVerifiedAt,
          ...(level
            ? { level, levelRank: LEVEL_RANK[level] ?? 9, levelUpdatedAt: new Date() }
            : {}),
        },
      });
      await tx.photographerAuditLog.create({
        data: { photographerId: p.id, action: 'approve', operatorId: adminId, reason: level ? `定级 ${level}` : undefined },
      });
      await this.writeGovernanceLog(tx, 'photographer', p.id, 'approve', adminId, level ? `审核通过并定级 ${level}` : '审核通过');
      return updated;
    });
  }

  /** 统一的状态干预（暂停/下架/封禁/恢复） */
  async moderate(
    photographerId: string,
    adminId: string,
    action: 'suspend' | 'resume' | 'hide' | 'unhide' | 'ban' | 'unban',
    reason: string,
  ) {
    const p = await this.requireById(photographerId);
    if (!photographerMachine.can(p.status as PhotographerStatus, action)) {
      throw AppException.badRequest(`当前状态（${p.status}）不支持该操作`);
    }
    const next = photographerMachine.transition(p.status as PhotographerStatus, action);
    const isBlocking = ['suspend', 'hide', 'ban'].includes(action);

    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.photographer.update({
        where: { id: p.id },
        data: {
          status: next,
          // 暂停/封禁强制关闭接单
          ...(action === 'suspend' || action === 'ban' ? { acceptingOrders: false } : {}),
        },
      });
      await tx.photographerAuditLog.create({
        data: { photographerId: p.id, action, operatorId: adminId, reason },
      });
      await this.writeGovernanceLog(tx, 'photographer', p.id, action, adminId, `${isBlocking ? '限制' : '恢复'}：${reason}`);
      await tx.notification.create({
        data: {
          userId: p.userId,
          type: 'moderation',
          title: this.moderationTitle(action),
          body: reason,
          payload: { action, status: next },
        },
      });
      return updated;
    });
  }

  /** 调级（平台认证等级） */
  async setLevel(photographerId: string, adminId: string, level: string, reason: string) {
    if (!LEVEL_RANK[level]) throw AppException.badRequest('等级只能是 S / A / B / C');
    const p = await this.requireById(photographerId);
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.photographer.update({
        where: { id: p.id },
        data: { level, levelRank: LEVEL_RANK[level], levelUpdatedAt: new Date() },
      });
      await tx.photographerAuditLog.create({
        data: { photographerId: p.id, action: 'set_level', operatorId: adminId, reason: `${p.level} → ${level}：${reason}` },
      });
      await this.writeGovernanceLog(tx, 'photographer', p.id, 'set_level', adminId, `${p.level} → ${level}：${reason}`);
      return updated;
    });
  }

  /** 运营视角：某摄影师的全部操作留痕 */
  async adminLogs(photographerId: string) {
    const [audits, actions] = await Promise.all([
      this.prisma.photographerAuditLog.findMany({
        where: { photographerId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
      this.prisma.moderationAction.findMany({
        where: { targetType: 'photographer', targetId: photographerId },
        orderBy: { createdAt: 'desc' },
        take: 50,
      }),
    ]);
    return { audits, actions };
  }

  private moderationTitle(action: string): string {
    const map: Record<string, string> = {
      suspend: '接单已暂停',
      resume: '接单已恢复',
      hide: '主页已下架',
      unhide: '主页已恢复',
      ban: '账号已被封禁',
      unban: '账号已解封',
    };
    return map[action] ?? '账号状态变更';
  }

  private async writeGovernanceLog(
    tx: any,
    targetType: string,
    targetId: string,
    action: string,
    operatorId: string,
    reason: string,
  ) {
    await tx.moderationAction.create({
      data: { targetType, targetId, action, operatorId, reason },
    });
  }

  async reject(photographerId: string, adminId: string, reason: string) {
    const p = await this.requireById(photographerId);
    if (!photographerMachine.can(p.status as PhotographerStatus, 'reject')) {
      throw AppException.badRequest(`当前状态（${p.status}）不能驳回`);
    }
    const next = photographerMachine.transition(p.status as PhotographerStatus, 'reject');
    return this.prisma.$transaction(async (tx) => {
      const updated = await tx.photographer.update({
        where: { id: p.id },
        data: { status: next, auditedBy: adminId, auditedAt: new Date(), rejectReason: reason },
      });
      await tx.photographerAuditLog.create({
        data: { photographerId: p.id, action: 'reject', operatorId: adminId, reason },
      });
      return updated;
    });
  }

  // ================= 档期 =================

  async listAvailability(userId: string, from?: string, to?: string) {
    const p = await this.requireOwn(userId);
    const fromDate = from ? new Date(`${from}T00:00:00.000Z`) : startOfTodayUtc();
    const toDate = to ? new Date(`${to}T00:00:00.000Z`) : new Date(fromDate.getTime() + 60 * DAY_MS);

    const rows = await this.prisma.photographerAvailability.findMany({
      where: { photographerId: p.id, date: { gte: fromDate, lte: toDate } },
      orderBy: { date: 'asc' },
    });
    return rows.map((r) => ({
      date: toDateKey(r.date),
      status: r.status,
      halfDay: r.halfDay,
      note: r.note,
    }));
  }

  /** 批量维护档期（摄影师月历） */
  async upsertAvailability(userId: string, items: UpsertAvailabilityDto[]) {
    const p = await this.requireOwn(userId);
    if (items.length === 0) return { saved: 0 };
    if (items.length > 120) throw AppException.badRequest('一次最多保存 120 天');

    await this.prisma.$transaction(
      items.map((item) => {
        const date = new Date(`${item.date}T00:00:00.000Z`);
        return this.prisma.photographerAvailability.upsert({
          where: { photographerId_date: { photographerId: p.id, date } },
          create: {
            photographerId: p.id,
            date,
            status: item.status,
            halfDay: item.halfDay ?? 'full',
            note: item.note,
          },
          update: {
            status: item.status,
            halfDay: item.halfDay ?? 'full',
            note: item.note,
          },
        });
      }),
    );
    return { saved: items.length };
  }

  // ================= helpers =================

  async requireOwn(userId: string) {
    const p = await this.prisma.photographer.findUnique({ where: { userId } });
    if (!p) throw AppException.forbidden('你还不是摄影师，请先完成入驻');
    return p;
  }

  private async requireById(id: string) {
    const p = await this.prisma.photographer.findUnique({ where: { id } });
    if (!p) throw AppException.notFound('摄影师不存在');
    return p;
  }

  private serializeDetail(p: any) {
    return {
      id: p.id,
      status: p.status,
      displayName: p.displayName,
      cityCode: p.cityCode,
      styles: p.styles,
      experienceYears: p.experienceYears,
      bio: p.bio,
      equipment: p.equipment,
      acceptingOrders: p.acceptingOrders,
      ratingAvg: Number(p.ratingAvg),
      ratingCount: p.ratingCount,
      favoriteCount: p.favoriteCount,
      level: p.level,
      levelUpdatedAt: p.levelUpdatedAt,
      // 档期：客户最关心的问题之一
      availability: (p.availability ?? []).map((a: any) => ({
        date: toDateKey(a.date),
        status: a.status,
        halfDay: a.halfDay,
      })),
      // 合作案例：B 端信任背书（不可公开的合作只展示类型与年份）
      cases: (p.cases ?? []).map((c: any) => ({
        id: c.id,
        title: c.title,
        clientType: c.clientType,
        clientName: c.clientVisible ? c.clientName : null,
        clientVisible: c.clientVisible,
        year: c.year,
        description: c.description,
      })),
      rejectReason: p.rejectReason,
      avatarUrl: p.user?.avatarUrl ?? null,
      // 抖音联动：抖音端可用 secUid 调 tt.openAwemeUserProfile 直接跳转
      douyin:
        p.douyinSecUid || p.douyinUniqueId
          ? {
              secUid: p.douyinSecUid,
              uniqueId: p.douyinUniqueId,
              homepageUrl: p.douyinHomepageUrl,
              verified: Boolean(p.douyinVerifiedAt),
              verifiedAt: p.douyinVerifiedAt,
            }
          : null,
      albums: (p.albums ?? []).map((a: any) => ({
        id: a.id,
        title: a.title,
        status: a.status,
        sort: a.sort,
        media: (a.media ?? []).map((m: any) => ({
          id: m.id,
          url: this.storage.url(m.storageKey),
          width: m.width,
          height: m.height,
          sort: m.sort,
        })),
      })),
      packages: (p.packages ?? []).map((s: any) => ({
        id: s.id,
        title: s.title,
        categoryCode: s.categoryCode,
        cityCode: s.cityCode,
        // 报价不公开时只给 null，前端显示"面议"（连数字都不下发，防止抓取）
        priceCent: p.pricePublic ? s.priceCent ?? s.priceMinCent : null,
        priceMinCent: s.priceMinCent,
        priceMaxCent: s.priceMaxCent,
        durationHours: s.durationHours,
        durationMinutes: s.durationMinutes,
        deliverables: s.deliverables,
      })),
      pricePublic: p.pricePublic,
    };
  }
}
