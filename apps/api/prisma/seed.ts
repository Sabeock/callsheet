/* eslint-disable no-console */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcryptjs';
import { encryptField } from '../src/common/crypto';

const prisma = new PrismaClient();

/** 固定 UUID：方便重复执行 seed，也方便前端调试 */
const U = {
  c1: '11111111-1111-4111-8111-000000000001',
  c2: '11111111-1111-4111-8111-000000000002',
  p1u: '22222222-2222-4222-8222-000000000001',
  p2u: '22222222-2222-4222-8222-000000000002',
  p3u: '22222222-2222-4222-8222-000000000003',
  p1: '33333333-3333-4333-8333-000000000001',
  p2: '33333333-3333-4333-8333-000000000002',
  p3: '33333333-3333-4333-8333-000000000003',
};

const INVITE_CODE = 'SHIGUANG';
const DAY = 24 * 3600 * 1000;
/** 演示图片的访问前缀：本地开发用 127.0.0.1，服务器上通过环境变量覆盖 */
const ASSET_BASE = process.env.SEED_ASSET_BASE ?? 'http://127.0.0.1:3000';

/** 演示团队 */
const STUDIO = {
  ownerId: '44444444-4444-4444-8444-000000000001',
  id: '55555555-5555-4555-8555-000000000001',
  slug: 'qingxing',
};

async function cleanup() {
  const mockIdentities = await prisma.userIdentity.findMany({
    where: { provider: 'mock' },
    select: { userId: true },
  });
  const users = [
    ...new Set([U.c1, U.c2, U.p1u, U.p2u, U.p3u, ...mockIdentities.map((i) => i.userId)]),
  ];
  const photographerRows = await prisma.photographer.findMany({
    where: { userId: { in: users } },
    select: { id: true },
  });
  const photogs = photographerRows.map((p) => p.id);

  await prisma.message.deleteMany({
    where: { conversation: { OR: [{ photographerId: { in: photogs } }, { customerId: { in: users } }] } },
  });
  await prisma.conversation.deleteMany({
    where: { OR: [{ photographerId: { in: photogs } }, { customerId: { in: users } }] },
  });
  // 团队先清
  await prisma.studioMember.deleteMany({ where: { studioId: STUDIO.id } });
  await prisma.studioAvailability.deleteMany({ where: { studioId: STUDIO.id } });
  await prisma.servicePackage.deleteMany({ where: { studioId: STUDIO.id } });
  await prisma.studio.deleteMany({ where: { id: STUDIO.id } });
  await prisma.userRole.deleteMany({ where: { userId: STUDIO.ownerId } });
  await prisma.userIdentity.deleteMany({ where: { userId: STUDIO.ownerId } });
  await prisma.user.deleteMany({ where: { id: STUDIO.ownerId } });
  await prisma.review.deleteMany({ where: { photographerId: { in: photogs } } });

  // 交易域：先清子表（合同/支付/发票/结算），再删订单
  const orderRows = await prisma.serviceOrder.findMany({
    where: { photographerId: { in: photogs } },
    select: { id: true },
  });
  const orderIds = orderRows.map((o) => o.id);
  if (orderIds.length > 0) {
    await prisma.contract.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.payment.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.invoice.deleteMany({ where: { orderId: { in: orderIds } } });
    await prisma.settlement.deleteMany({ where: { orderId: { in: orderIds } } });
  }

  await prisma.serviceOrder.deleteMany({ where: { photographerId: { in: photogs } } });
  await prisma.inquiry.deleteMany({
    where: { OR: [{ photographerId: { in: photogs } }, { customerId: { in: users } }] },
  });
  await prisma.favorite.deleteMany({ where: { userId: { in: users } } });
  await prisma.notification.deleteMany({ where: { userId: { in: users } } });
  await prisma.photographerAvailability.deleteMany({ where: { photographerId: { in: photogs } } });
  await prisma.photographerCase.deleteMany({ where: { photographerId: { in: photogs } } });
  await prisma.mediaConsent.deleteMany({ where: { media: { ownerUserId: { in: users } } } });
  await prisma.media.deleteMany({ where: { ownerUserId: { in: users } } });
  await prisma.portfolioAlbum.deleteMany({ where: { photographerId: { in: photogs } } });
  await prisma.servicePackage.deleteMany({ where: { photographerId: { in: photogs } } });
  await prisma.photographerAuditLog.deleteMany({ where: { photographerId: { in: photogs } } });
  await prisma.photographer.deleteMany({ where: { id: { in: photogs } } });
  await prisma.userRole.deleteMany({ where: { userId: { in: users } } });
  await prisma.userIdentity.deleteMany({ where: { userId: { in: users } } });
  await prisma.user.deleteMany({ where: { id: { in: users } } });
  await prisma.invitationUsage.deleteMany({ where: { code: { code: INVITE_CODE } } });
  await prisma.invitationCode.deleteMany({ where: { code: INVITE_CODE } });
}

async function seedDicts() {
  const cities = [
    { code: '330100', name: '杭州', parentCode: '330000', isHot: true, sort: 1 },
    { code: '310100', name: '上海', parentCode: '310000', isHot: true, sort: 2 },
    { code: '110100', name: '北京', parentCode: '110000', isHot: true, sort: 3 },
    { code: '440300', name: '深圳', parentCode: '440000', isHot: false, sort: 4 },
    { code: '510100', name: '成都', parentCode: '510000', isHot: false, sort: 5 },
    { code: '440100', name: '广州', parentCode: '440000', isHot: false, sort: 6 },
    { code: '320500', name: '苏州', parentCode: '320000', isHot: false, sort: 7 },
  ];
  for (const c of cities) {
    await prisma.city.upsert({ where: { code: c.code }, create: c, update: c });
  }

  const categories = [
    { code: 'artist_portrait', name: '艺人写真', sort: 1 },
    { code: 'drama_still', name: '剧宣跟拍', sort: 2 },
    { code: 'brand_ad', name: '品牌广告', sort: 3 },
    { code: 'influencer_content', name: '达人内容', sort: 4 },
    { code: 'event_record', name: '活动记录', sort: 5 },
    { code: 'product', name: '产品图', sort: 6 },
    { code: 'poster', name: '海报拍摄', sort: 7 },
  ];
  for (const c of categories) {
    await prisma.category.upsert({
      where: { code: c.code },
      create: { ...c, status: 'active' },
      update: { name: c.name, sort: c.sort, status: 'active' },
    });
  }
  // 清掉旧版（C 端）品类，避免默认筛选命中不存在摄影师的品类
  await prisma.category.deleteMany({
    where: { code: { notIn: categories.map((c) => c.code) } },
  });

  const styleTags = [
    { code: 'film', name: '胶片感', group: 'visual', sort: 1 },
    { code: 'japanese', name: '日系', group: 'visual', sort: 2 },
    { code: 'korean', name: '韩系', group: 'visual', sort: 3 },
    { code: 'fashion', name: '时尚大片', group: 'visual', sort: 4 },
    { code: 'emotion', name: '情绪', group: 'visual', sort: 5 },
    { code: 'documentary', name: '纪实', group: 'visual', sort: 6 },
    { code: 'retro', name: '复古', group: 'visual', sort: 7 },
    { code: 'y2k', name: 'Y2K', group: 'visual', sort: 8 },
    { code: 'guofeng', name: '古风', group: 'visual', sort: 9 },
    { code: 'studio', name: '棚拍', group: 'scene', sort: 1 },
    { code: 'outdoor', name: '外景', group: 'scene', sort: 2 },
    { code: 'street', name: '街拍', group: 'scene', sort: 3 },
    { code: 'travel', name: '旅拍', group: 'scene', sort: 4 },
    { code: 'on_location', name: '活动现场', group: 'scene', sort: 5 },
    { code: 'bts', name: '探班花絮', group: 'scene', sort: 6 },
  ];
  for (const t of styleTags) {
    await prisma.styleTag.upsert({ where: { code: t.code }, create: t, update: t });
  }
}

async function seedAdmin() {
  const passwordHash = bcrypt.hashSync('admin123', 10);
  await prisma.adminUser.upsert({
    where: { username: 'admin' },
    create: { username: 'admin', passwordHash, name: '平台运营', role: 'super' },
    update: { passwordHash },
  });
}

async function seedInvitation() {
  return prisma.invitationCode.create({
    data: {
      code: INVITE_CODE,
      channel: 'official',
      maxUses: 100,
      expiresAt: new Date(Date.now() + 365 * DAY),
      note: '演示邀请码',
    },
  });
}

interface SeedPackage {
  title: string;
  categoryCode: string;
  projectType?: 'daily' | 'commercial' | 'ad';
  priceCent: number;
  durationHours: number;
  durationMinutes: number;
  deliverables: Record<string, number>;
}

interface SeedCase {
  title: string;
  clientType: string;
  clientName: string;
  clientVisible: boolean;
  year: number;
}

interface SeedPhotographer {
  userId: string;
  photographerId: string;
  nickname: string;
  displayName: string;
  cityCode: string;
  level: string;
  styles: string[];
  douyin: { secUid: string; uniqueId: string; followers: number };
  experienceYears: number;
  bio: string;
  equipment: string;
  albums: { title: string; files: string[] }[];
  packages: SeedPackage[];
  cases: SeedCase[];
}

const LEVEL_RANK: Record<string, number> = { S: 1, A: 2, B: 3, C: 4 };

const PHOTOGRAPHERS: SeedPhotographer[] = [
  {
    userId: U.p1u,
    photographerId: U.p1,
    nickname: '林深',
    displayName: '林深影像',
    cityCode: '330100',
    level: 'S',
    styles: ['film', 'fashion', 'studio', 'emotion'],
    douyin: { secUid: 'MS4wLjABAAAAdemo000000000000001', uniqueId: 'linshen_img', followers: 128000 },
    experienceYears: 9,
    bio: '商业人像与艺人写真摄影师，常驻杭州、上海。合作过多个一线艺人与美妆品牌。擅长自然光与情绪引导，出片稳定，交付快。',
    equipment: 'Sony A7M4 / 35mm F1.4 / 85mm F1.4 / Profoto B10',
    albums: [
      { title: '艺人写真 · 2026', files: ['p1-1.jpg', 'p1-2.jpg'] },
      { title: '品牌大片', files: ['p1-3.jpg'] },
    ],
    packages: [
      {
        title: '手机片',
        categoryCode: 'rate_item',
        priceCent: 1500000,
        durationHours: 4,
        durationMinutes: 240,
        deliverables: { photos: 20, retouch: 6 },
      },
      {
        title: '相机片',
        categoryCode: 'rate_item',
        priceCent: 3500000,
        durationHours: 8,
        durationMinutes: 480,
        deliverables: { photos: 40, retouch: 12 },
      },
      {
        title: '商业单条（剧宣等）',
        categoryCode: 'rate_item',
        priceCent: 4000000,
        durationHours: 8,
        durationMinutes: 480,
        deliverables: { photos: 60, retouch: 20 },
      },
    ],
    cases: [
      {
        title: '某一线女演员年度写真',
        clientType: 'artist',
        clientName: '某一线女演员工作室',
        clientVisible: false,
        year: 2026,
      },
      { title: '古装剧《长安月》剧照', clientType: 'production', clientName: '某影视公司', clientVisible: false, year: 2025 },
      { title: '国货美妆品牌年度视觉', clientType: 'brand', clientName: '某美妆品牌', clientVisible: true, year: 2025 },
    ],
  },
  {
    userId: U.p2u,
    photographerId: U.p2,
    nickname: '阿哲',
    displayName: '阿哲商业影像',
    cityCode: '330100',
    level: 'A',
    styles: ['documentary', 'on_location', 'bts', 'retro'],
    douyin: { secUid: 'MS4wLjABAAAAdemo000000000000002', uniqueId: 'azhe_film', followers: 56000 },
    experienceYears: 8,
    bio: '剧宣跟拍与活动记录摄影师。擅长在不打扰拍摄的前提下抓现场，探班、发布会、首映礼都跟过。',
    equipment: 'Canon R5 / 24-70 / 70-200 / 35mm F1.4',
    albums: [
      { title: '剧组探班', files: ['p2-1.jpg', 'p2-2.jpg'] },
      { title: '首映礼现场', files: ['p2-3.jpg'] },
    ],
    packages: [
      {
        title: '手机片',
        categoryCode: 'rate_item',
        priceCent: 800000,
        durationHours: 4,
        durationMinutes: 240,
        deliverables: { photos: 20, retouch: 6 },
      },
      {
        title: '相机片',
        categoryCode: 'rate_item',
        priceCent: 2000000,
        durationHours: 8,
        durationMinutes: 480,
        deliverables: { photos: 40, retouch: 12 },
      },
      {
        title: '商业单条（剧宣等）',
        categoryCode: 'rate_item',
        priceCent: 2500000,
        durationHours: 8,
        durationMinutes: 480,
        deliverables: { photos: 60, retouch: 20 },
      },
    ],
    cases: [
      { title: '某古装剧全程跟组', clientType: 'production', clientName: '某影视制作公司', clientVisible: true, year: 2025 },
      { title: '某综艺发布会', clientType: 'platform', clientName: '某视频平台', clientVisible: true, year: 2026 },
      { title: '电影首映礼红毯', clientType: 'production', clientName: '发行方', clientVisible: false, year: 2026 },
    ],
  },
  {
    userId: U.p3u,
    photographerId: U.p3,
    nickname: '小满',
    displayName: '小满视觉',
    cityCode: '330100',
    level: 'B',
    styles: ['japanese', 'outdoor', 'street', 'y2k'],
    douyin: { secUid: 'MS4wLjABAAAAdemo000000000000003', uniqueId: 'xiaoman_visual', followers: 23400 },
    experienceYears: 4,
    bio: '达人内容与街拍摄影师。日系、Y2K 风格，出片快，适合需要高频内容的达人。',
    equipment: 'Fujifilm XT5 / 23mm F1.4 / 56mm F1.2',
    albums: [
      { title: '街头日系', files: ['p3-1.jpg', 'p3-2.jpg'] },
      { title: 'Y2K 企划', files: ['p3-3.jpg'] },
    ],
    packages: [
      {
        title: '手机片',
        categoryCode: 'rate_item',
        priceCent: 600000,
        durationHours: 4,
        durationMinutes: 240,
        deliverables: { photos: 20, retouch: 6 },
      },
      {
        title: '相机片',
        categoryCode: 'rate_item',
        priceCent: 1500000,
        durationHours: 8,
        durationMinutes: 480,
        deliverables: { photos: 40, retouch: 12 },
      },
    ],
    cases: [
      { title: '某百万粉达人月度内容', clientType: 'artist', clientName: '某颜值达人', clientVisible: true, year: 2026 },
      { title: '新锐服饰品牌 Lookbook', clientType: 'brand', clientName: '某服饰品牌', clientVisible: true, year: 2025 },
    ],
  },
];

/** 生成未来 30 天档期：用 UTC 零点，避免时区导致日期偏移 */
async function seedAvailability(photographerId: string) {
  const now = new Date();
  const today = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  const rows: { photographerId: string; date: Date; halfDay: string; status: string }[] = [];
  for (let i = 1; i <= 30; i += 1) {
    const date = new Date(today.getTime() + i * DAY);
    let status = 'available';
    if (i % 7 === 0) status = 'booked';
    else if (i % 5 === 0) status = 'unavailable';
    else if (i % 11 === 0) status = 'tentative';
    rows.push({ photographerId, date, halfDay: 'full', status });
  }
  await prisma.photographerAvailability.createMany({ data: rows });
}

async function seedPhotographers(invitationId: string) {
  for (const [idx, spec] of PHOTOGRAPHERS.entries()) {
    await prisma.user.create({
      data: {
        id: spec.userId,
        nickname: spec.nickname,
        avatarUrl: null,
        identities: { create: { provider: 'mock', externalId: `mock:seed:${spec.userId}` } },
        roles: { create: [{ role: 'customer' }, { role: 'photographer' }] },
      },
    });

    await prisma.photographer.create({
      data: {
        id: spec.photographerId,
        userId: spec.userId,
        status: 'approved',
        displayName: spec.displayName,
        cityCode: spec.cityCode,
        styles: spec.styles,
        level: spec.level,
        levelRank: LEVEL_RANK[spec.level] ?? 9,
        levelUpdatedAt: new Date(Date.now() - 20 * DAY),
        // 价格透明是平台信任的基础：默认公开，摄影师可在工作台自己关闭
        pricePublic: true,
        experienceYears: spec.experienceYears,
        bio: spec.bio,
        equipment: spec.equipment,
        acceptingOrders: true,
        inviteCodeId: invitationId,
        auditedAt: new Date(Date.now() - 30 * DAY),
        douyinSecUid: spec.douyin.secUid,
        douyinUniqueId: spec.douyin.uniqueId,
        douyinHomepageUrl: `https://www.douyin.com/user/${spec.douyin.secUid}`,
        douyinFollowers: spec.douyin.followers,
        douyinVerifiedAt: new Date(Date.now() - 30 * DAY),
      },
    });

    await prisma.photographerAuditLog.create({
      data: {
        photographerId: spec.photographerId,
        action: 'approve',
        snapshot: { seeded: true, index: idx, level: spec.level },
      },
    });

    for (const [albumIdx, album] of spec.albums.entries()) {
      const created = await prisma.portfolioAlbum.create({
        data: { photographerId: spec.photographerId, title: album.title, sort: albumIdx, status: 'published' },
      });

      for (const [fileIdx, file] of album.files.entries()) {
        const storageKey = `media/seed/${file}`;
        const media = await prisma.media.create({
          data: {
            ownerUserId: spec.userId,
            albumId: created.id,
            type: 'image',
            storageKey,
            width: 1200,
            height: 900,
            sizeBytes: 21000,
            mime: 'image/jpeg',
            status: 'passed',
            sort: fileIdx,
          },
        });
        await prisma.mediaConsent.create({
          data: { mediaId: media.id, userId: spec.userId, termsVersion: 'v1' },
        });
        if (fileIdx === 0) {
          await prisma.portfolioAlbum.update({ where: { id: created.id }, data: { coverMediaId: media.id } });
        }
      }
    }

    for (const pkg of spec.packages) {
      await prisma.servicePackage.create({
        data: {
          photographerId: spec.photographerId,
          title: pkg.title,
          categoryCode: pkg.categoryCode,
          projectType: pkg.projectType,
          sort: spec.packages.indexOf(pkg),
          cityCode: spec.cityCode,
          priceMinCent: pkg.priceCent,
          priceMaxCent: pkg.priceCent,
          priceCent: pkg.priceCent,
          durationHours: pkg.durationHours,
          durationMinutes: pkg.durationMinutes,
          deliverables: pkg.deliverables,
          status: 'active',
        },
      });
    }

    for (const [caseIdx, c] of spec.cases.entries()) {
      await prisma.photographerCase.create({
        data: {
          photographerId: spec.photographerId,
          title: c.title,
          clientType: c.clientType,
          clientName: c.clientName,
          clientVisible: c.clientVisible,
          year: c.year,
          sort: caseIdx,
        },
      });
    }

    await seedAvailability(spec.photographerId);
  }
}

async function seedStudios() {
  await prisma.user.create({
    data: {
      id: STUDIO.ownerId,
      nickname: '清醒摇滚 · 主理人',
      identities: { create: { provider: 'mock', externalId: 'mock:studio-owner-1' } },
      roles: { create: [{ role: 'customer' }, { role: 'studio_owner' }] },
    },
  });

  await prisma.studio.create({
    data: {
      id: STUDIO.id,
      slug: STUDIO.slug,
      name: '清醒摇滚',
      nameEn: 'Qingxing',
      logoUrl: `${ASSET_BASE}/static/media/seed/p1-2.jpg`,
      coverUrl: `${ASSET_BASE}/static/media/seed/p2-1.jpg`,
      cityCode: '330100',
      foundedYear: 2019,
      tagline: '抖音生态头部商拍团队，服务字节跳动、优酷',
      intro:
        '清醒摇滚是一支专注影视与艺人商业影像的团队，常驻杭州，服务北京、上海。团队配置完整：商务对接、现场执行、摄影、后期各司其职。长期服务抖音集团、优酷及多家艺人工作室。',
      headcount: 12,
      businessCount: 3,
      executionCount: 2,
      photographerCount: 5,
      postCount: 2,
      categories: ['artist_portrait', 'drama_still', 'brand_ad'],
      styles: ['film', 'fashion', 'documentary', 'studio'],
      serviceCities: ['330100', '310100', '110100'],
      acceptsTravel: true,
      legalName: '杭州清醒摇滚文化传播有限公司',
      licenseNo: '91330100MA2DEMO001',
      invoiceTypes: ['normal', 'special'],
      bankName: '招商银行杭州分行',
      bankAccountEnc: encryptField('5719000000000001'),
      bankAccountName: '杭州清醒摇滚文化传播有限公司',
      partners: ['字节跳动', '优酷', '某一线女演员工作室'],
      // 团队报价规则（旗下摄影师共用）
      bulkMinPieces: 3,
      bulkDiscountRate: 0.9,
      rushSurchargeRate: 0.1,
      groupMinPersons: 3,
      groupSurchargeRate: 0.1,
      level: 'brand',
      levelRank: 1,
      status: 'approved',
      ownerUserId: STUDIO.ownerId,
      ratingAvg: 4.9,
      ratingCount: 18,
    },
  });

  // 团队成员：林深 + 阿哲
  for (const pid of [U.p1, U.p2]) {
    await prisma.studioMember.create({
      data: { studioId: STUDIO.id, photographerId: pid, role: 'photographer' },
    });
    await prisma.photographer.update({ where: { id: pid }, data: { studioId: STUDIO.id } });
  }

  // 团队没有统一报价：报价挂在每个成员身上（见 seedPhotographers）
  // 团队档期也不再使用：档期挂在成员身上

  // 团队没有统一报价、也没有团队档期：两者都挂在成员身上
}

async function seedCustomers() {
  await prisma.user.create({
    data: {
      id: U.c1,
      nickname: '制片人 · 老王',
      identities: { create: { provider: 'mock', externalId: 'mock:demo-customer' } },
      roles: { create: { role: 'customer' } },
    },
  });
  await prisma.user.create({
    data: {
      id: U.c2,
      nickname: '经纪人 · Amy',
      identities: { create: { provider: 'mock', externalId: 'mock:demo-customer-2' } },
      roles: { create: { role: 'customer' } },
    },
  });
}

interface SeedReview {
  customerId: string;
  photographerId: string;
  categoryCode: string;
  scores: [number, number, number, number, number];
  content: string;
  daysAgo: number;
}

const REVIEWS: SeedReview[] = [
  {
    customerId: U.c1,
    photographerId: U.p1,
    categoryCode: 'artist_portrait',
    scores: [5, 5, 5, 5, 4],
    content: '沟通很顺，现场不拖沓，艺人状态也被照顾到了。成片交付比约定早一天。',
    daysAgo: 12,
  },
  {
    customerId: U.c2,
    photographerId: U.p1,
    categoryCode: 'artist_portrait',
    scores: [5, 5, 4, 5, 5],
    content: '风格很稳，老师本人很好沟通，后续宣传物料直接能用的比例很高。',
    daysAgo: 40,
  },
  {
    customerId: U.c1,
    photographerId: U.p2,
    categoryCode: 'drama_still',
    scores: [5, 5, 5, 5, 5],
    content: '跟组三天，没有一次打扰拍摄。抓到的现场情绪比摆拍好太多。',
    daysAgo: 20,
  },
  {
    customerId: U.c2,
    photographerId: U.p2,
    categoryCode: 'drama_still',
    scores: [4, 5, 4, 5, 4],
    content: '整体专业，就是精修交付比约好的晚了两天，需要提前锁时间。',
    daysAgo: 55,
  },
  {
    customerId: U.c1,
    photographerId: U.p3,
    categoryCode: 'influencer_content',
    scores: [5, 5, 5, 5, 5],
    content: '一次拍完一个月的量，出片快，风格也统一，达人很满意。',
    daysAgo: 8,
  },
];

async function seedOrdersAndReviews() {
  const scores = new Map<string, number[]>([
    [U.p1, []],
    [U.p2, []],
    [U.p3, []],
  ]);

  for (const r of REVIEWS) {
    const createdAt = new Date(Date.now() - r.daysAgo * DAY);
    const inquiry = await prisma.inquiry.create({
      data: {
        customerId: r.customerId,
        photographerId: r.photographerId,
        status: 'converted',
        categoryCode: r.categoryCode,
        cityCode: '330100',
        description: '（演示数据）需要一组商拍物料，档期比较紧，希望尽快确认。',
        expireAt: new Date(createdAt.getTime() + 7 * DAY),
        respondedAt: createdAt,
        createdAt,
      },
    });

    const order = await prisma.serviceOrder.create({
      data: {
        inquiryId: inquiry.id,
        customerId: r.customerId,
        photographerId: r.photographerId,
        status: 'completed',
        serviceDate: new Date(createdAt.getTime() + 2 * DAY),
        amountCent: 550000,
        paymentStatus: 'paid',
        completedAt: new Date(createdAt.getTime() + 4 * DAY),
        completedBy: 'customer',
        createdAt,
      },
    });

    await prisma.inquiry.update({ where: { id: inquiry.id }, data: { convertedOrderId: order.id } });

    const [overall, professional, communication, quality, delivery] = r.scores;
    await prisma.review.create({
      data: {
        orderId: order.id,
        customerId: r.customerId,
        photographerId: r.photographerId,
        scoreOverall: overall,
        scoreProfessional: professional,
        scoreCommunication: communication,
        scoreQuality: quality,
        scoreDelivery: delivery,
        content: r.content,
        createdAt: new Date(createdAt.getTime() + 4 * DAY),
      },
    });

    scores.get(r.photographerId)!.push(overall);
  }

  for (const [photographerId, list] of scores) {
    if (list.length === 0) continue;
    const avg = list.reduce((a, b) => a + b, 0) / list.length;
    await prisma.photographer.update({
      where: { id: photographerId },
      data: { ratingAvg: Math.round(avg * 10) / 10, ratingCount: list.length },
    });
  }
}

async function seedConversation() {
  const inquiry = await prisma.inquiry.create({
    data: {
      customerId: U.c1,
      photographerId: U.p1,
      status: 'accepted',
      categoryCode: 'artist_portrait',
      cityCode: '330100',
      description: '下周三想拍一组艺人写真，棚拍，需要 8 张精修，当天能先出一版选片吗？',
      budgetMinCent: 500000,
      budgetMaxCent: 800000,
      preferredDateFrom: new Date(Date.now() + 7 * DAY),
      preferredDateTo: new Date(Date.now() + 8 * DAY),
      expireAt: new Date(Date.now() + 7 * DAY),
      respondedAt: new Date(Date.now() - 2 * 3600 * 1000),
    },
  });

  const conv = await prisma.conversation.create({
    data: {
      type: 'inquiry',
      inquiryId: inquiry.id,
      customerId: U.c1,
      photographerId: U.p1,
      lastMessageAt: new Date(Date.now() - 1800 * 1000),
      unreadPhotographer: 1,
    },
  });

  await prisma.message.createMany({
    data: [
      {
        conversationId: conv.id,
        senderUserId: U.c1,
        senderRole: 'customer',
        type: 'card',
        content: { kind: 'inquiry', title: '预约咨询', status: '已提交' },
        createdAt: new Date(Date.now() - 2 * 3600 * 1000),
      },
      {
        conversationId: conv.id,
        senderUserId: U.p1u,
        senderRole: 'photographer',
        type: 'card',
        content: { kind: 'quote', amountMinCent: 550000, amountMaxCent: 550000, note: '半天，含 20 张精修' },
        createdAt: new Date(Date.now() - 3600 * 1000),
      },
      {
        conversationId: conv.id,
        senderUserId: U.c1,
        senderRole: 'customer',
        type: 'text',
        content: { text: '好的，档期先帮我们留着，明天给你准信。' },
        createdAt: new Date(Date.now() - 1800 * 1000),
      },
    ],
  });

  // 一条待处理咨询：让摄影师工作台有真实待办
  await prisma.inquiry.create({
    data: {
      customerId: U.c2,
      photographerId: U.p1,
      status: 'submitted',
      categoryCode: 'artist_portrait',
      cityCode: '330100',
      preferredDateFrom: new Date(Date.now() + 20 * DAY),
      budgetMinCent: 500000,
      budgetMaxCent: 800000,
      description: '下个月 5 号想拍一组艺人宣传照，棚拍，需要 10 张精修，当天能出选片吗？',
      expireAt: new Date(Date.now() + 7 * DAY),
    },
  });
}

async function main() {
  console.log('cleaning up previous seed ...');
  await cleanup();
  console.log('seeding dictionaries ...');
  await seedDicts();
  await seedAdmin();
  const invitation = await seedInvitation();
  console.log('seeding customers / photographers ...');
  await seedCustomers();
  await seedPhotographers(invitation.id);
  console.log('seeding studio ...');
  await seedStudios();
  console.log('seeding orders / reviews / conversation ...');
  await seedOrdersAndReviews();
  await seedConversation();

  console.log('\n seed done');
  console.log('   admin:  admin / admin123');
  console.log(`   invite: ${INVITE_CODE}`);
  console.log('   demo customer deviceId: demo-customer');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
