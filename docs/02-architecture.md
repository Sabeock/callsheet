# 02 · 技术架构与扩展性设计

> 版本：v0.1（方案评审稿）
> 关键约束：**一套后端，多端前端；架构多端化，发布单端化。**

---

## 1. 先说结论：三个关键决策

### D1. 别上微信云开发，用独立后端

你的硬需求是"多端 + 扩展性"，云开发在这两条上都是减分项：

| | 微信云开发 | 独立后端（NestJS） |
|---|---|---|
| 抖音/支付宝复用 | ❌ 云函数/数据库绑定微信 | ✅ 一套 HTTP API 全端复用 |
| 运营后台 | 需另行开发，难复用 | ✅ 与小程序共用 API |
| 数据资产 | 绑定平台，迁移成本高 | ✅ 自有数据库 |
| 交易/分账 | 能力受限 | ✅ 自由对接 |
| 起步成本 | 极低 | 中（需服务器+域名备案） |

结论：**独立后端**。多花约 1-2 周基建，换来的是后期不用重构。

### D2. 前端选跨端框架，但第 1 版只发微信

- **架构多端化**：所有 UI 层代码用跨端框架写，所有差异收敛到"适配层"。
- **发布单端化**：第 1 版只发微信小程序。抖音/支付宝各自有独立审核、类目资质、运营要求，同时发三端 = 三倍审核和三倍运营成本，且会导致 MVP 拖期。
- 抖音端建议放在 P2：摄影/旅拍内容天然适合抖音的推荐流，是获客性价比最高的一端；支付宝端适合低频高信任场景，放 P3。

### D3. 后端用"模块化单体"，不要微服务

团队规模 < 5 人时微服务是纯负担。按业务域切模块、模块间只通过 service 接口/领域事件通信，未来要拆再拆。

---

## 2. 技术选型

### 2.1 前端（多端）

| 方案 | 微信 | 抖音 | 支付宝 | H5 | 评价 |
|---|---|---|---|---|---|
| **uni-app (Vue3+TS)** | ✅ | ✅ | ✅ | ✅ | 国内多端生态最全，插件市场大，编译产物体积控制成熟 |
| Taro 4 (React+TS) | ✅ | ✅ | ✅ | ✅ | React 生态、TS 体验好，可与 Web 组件复用 |
| 微信原生 | ✅ | ❌ | ❌ | ❌ | 性能最好，但多端重写 |

**推荐：uni-app + Vue3 + TypeScript + Pinia + UnoCSS**（若你团队是 React 背景则换 Taro，二者架构层设计完全一致）。

选 uni-app 的核心理由：H5 端对"作品集分享落地页"是刚需（朋友圈/外部传播无法直接打开小程序），uni-app 的 H5 产物最省心。

**运营后台**：Vue3 + Vite + Element Plus（独立 Web 应用，复用同一套 API）。

### 2.2 后端

| 层 | 选型 | 理由 |
|---|---|---|
| 语言/框架 | **NestJS + TypeScript** | 模块化天然契合领域划分，DI 利于 Provider 抽象与测试；与前端 TS 统一 |
| 数据库 | **PostgreSQL 15+** | JSONB 存弹性字段、全文检索、强约束、事务 |
| 缓存/限频 | **Redis 7** | 会话、验证码、限频、热点缓存、队列 |
| 队列 | **BullMQ**（Redis） | 内容安全异步检测、缩略图、通知推送、计数回填 |
| 对象存储 | **腾讯云 COS**（可换 OSS/S3） | 通过 `StorageProvider` 抽象，不绑死 |
| CDN | 云厂商 CDN + 签名 URL | 图片加速 + 防盗链 |
| 图片处理 | sharp（服务端）/ 云厂商图片处理 | 三档压缩、WebP |
| API 契约 | OpenAPI 3.0 + `openapi-typescript` | 前端类型自动生成，契约先行 |
| 部署 | Docker Compose（起步）→ 云托管/K8s | 单机足够撑到万级 DAU |
| 监控 | Sentry（前端+后端）+ Prometheus/Grafana（P2） | |

### 2.3 为什么不用 BaaS/Supabase 之类
多端下"内容安全"和"订阅消息"必须按平台走官方开放接口，BaaS 帮不上；且交易阶段需要资金合规与自有账务，BaaS 会成为阻碍。

---

## 3. 总体架构

```mermaid
flowchart TB
    subgraph Client["客户端（多端，一套代码多端编译）"]
        WX["微信小程序"]
        DY["抖音小程序 (P2)"]
        ALI["支付宝小程序 (P3)"]
        H5["H5 分享页 / 落地页"]
        ADMIN["运营后台 Web"]
    end

    Client -->|"HTTPS /api/v1"| GW

    subgraph Edge["接入层"]
        GW["Nginx<br/>TLS · 限流 · 路由 · 静态资源"]
    end

    GW --> API

    subgraph API["NestJS 模块化单体"]
        direction TB
        AUTH["auth / identity<br/>多端登录 · 会话 · 权限"]
        DOMAIN["业务域模块<br/>photographer · portfolio · discovery<br/>favorite · inquiry · conversation<br/>service-order · review"]
        ADAPTER["适配层 Providers<br/>Auth / Share / ContentSec<br/>SubscribeMsg / Payment(预留)"]
        ADMINMOD["admin<br/>审核 · 举报 · 邀请码 · 看板"]
    end

    API --> PG[("PostgreSQL<br/>主数据")]
    API --> RD[("Redis<br/>缓存 · 限频 · 队列")]
    API --> OSS[("对象存储 + CDN<br/>作品图/评价图")]
    RD --> WORKER["异步 Worker<br/>内容安全检测 · 缩略图<br/>通知推送 · 计数回填"]
    WORKER --> PG
    WORKER --> OSS
    WORKER --> ADAPTER

    ADAPTER -.->|"开放平台 API"| PLAT["微信 / 抖音 / 支付宝"]
```

**分层原则**：
1. **端只做展示与交互**，业务规则全部在后端 —— 保证多端行为一致，改规则不用发版三端。
2. **平台差异只在 `Providers` 层**，业务代码只依赖接口。
3. **写操作幂等**（咨询单、评价、订单用业务唯一键防重）。

---

## 4. 模块划分（后端）

```
apps/api/src/
├── modules/
│   ├── auth/            # 多端登录、token、权限守卫
│   ├── user/            # 用户、身份、注销
│   ├── invitation/      # 邀请码
│   ├── photographer/    # 入驻、审核、主页
│   ├── portfolio/       # 作品集、媒体、上传
│   ├── discovery/       # 首页、筛选、搜索、城市/类型字典
│   ├── favorite/        # 收藏
│   ├── inquiry/         # 咨询单（状态机）
│   ├── conversation/    # 会话与消息
│   ├── service-order/   # 服务单（状态机）
│   ├── review/          # 评价
│   ├── moderation/      # 内容安全、举报
│   ├── notification/    # 站内通知 + 订阅消息
│   ├── admin/           # 后台接口
│   └── payment/         # P3 预留（先只放接口与事件定义）
├── providers/           # 平台适配：auth / share / content-security / subscribe-msg / payment
├── common/              # 状态机、幂等、分页、异常、日志、限频
└── infra/               # prisma/repository、storage、redis、queue
```

模块间规则：**跨模块只调用对方 `XxxService` 的公开方法，或发布领域事件**；禁止跨模块直接读写对方表。

---

## 5. 扩展性设计（重点）

你明确要求"为以后扩展功能做准备"，以下是具体的 9 条设计，每条都对应一个未来功能。

### 5.1 多渠道身份抽象（多端的地基）
```ts
// 业务层永远只认 platformUserId
interface AuthProvider {
  verify(code: string): Promise<{ externalId: string; unionId?: string; raw: unknown }>;
  getPhone?(code: string): Promise<string>;
}
// providers/auth/wechat.provider.ts / douyin.provider.ts / alipay.provider.ts
```
数据库：`user`（平台用户）+ `user_identity(provider, external_id, union_id)`。
→ 未来加"手机号登录、Apple 登录、企业微信、H5 扫码"只需新增一个 provider。

### 5.2 平台能力适配层（一次写好，多端复用）
| 能力 | 微信 | 抖音 | 支付宝 | 抽象接口 |
|---|---|---|---|---|
| 登录 | `code2session` | `code2session` | `alipay.system.oauth.token` | `AuthProvider` |
| 内容安全 | `msgSecCheck` / `mediaCheckAsync` | 抖音内容检测 | 支付宝内容安全 | `ContentSecurityProvider` |
| 订阅消息 | 订阅消息 | 订阅消息 | 模板消息 | `SubscribeMessageProvider` |
| 分享 | `onShareAppMessage` | 分享 | 分享 | `ShareProvider` |
| 支付 | 微信支付 | 抖音支付（P2） | 支付宝支付 | `PaymentProvider`（P3） |

### 5.3 领域事件总线（解耦 + 未来接 IM/短信/Webhook）
```ts
// 业务代码只发事件，不关心谁消费
eventBus.emit('inquiry.created', { inquiryId, customerId, photographerId });
```
P1 消费者：站内通知、订阅消息、运营告警。
未来消费者：短信、企业微信、IM 推送、数据仓库、Webhook —— **业务代码零改动**。

### 5.4 统一状态机
咨询单 / 服务单 / 入驻审核 / 评价状态全部用同一套轻量状态机定义（状态 + 事件 + 守卫 + 副作用），禁止散落 `if (status === ...) update`。
→ 未来加"争议处理""取消退款"只需加状态和转移，不用改流程代码。

### 5.5 交易域预留（现在不做，但接口先定）
```ts
interface PaymentProvider {
  createOrder(input: CreateOrderInput): Promise<{ prepayId: string }>;
  refund(input: RefundInput): Promise<void>;
  verifyNotify(headers: any, body: any): Promise<PaymentResult>;
}
```
- `service_order` 预留 `amount_cent / currency / payment_status / paid_at`
- 金额一律 **整数分**，禁止浮点；币种字段现在就有
→ P3 接支付时只实现 provider + 加支付单表，不改订单主流程。

### 5.6 媒体存储抽象
`StorageProvider.put(key) / signUrl(key) / delete(key)`，key 规范：
`{env}/{ownerType}/{ownerId}/{yyyyMM}/{uuid}.{ext}`
→ 未来换云厂商/加私有化部署/迁移 CDN 不动业务代码。

### 5.7 Feature Flag（按端 + 按用户灰度）
`feature_flags(key, enabled, platforms[], user_whitelist[])`
→ 第 1 版可以"消息功能仅微信端开放""报价卡仅灰度 10% 摄影师"，新功能无需发版即可回滚。

### 5.8 API 版本化 + 契约先行
- 路径 `/api/v1/...`，破坏性变更升 v2
- OpenAPI 自动生成 → 前端 `openapi-typescript` 生成类型
→ 多端并行开发时，后端契约是唯一真相，减少联调扯皮。

### 5.9 可拆分性
- 数据库 schema 按域命名（`auth`、`catalog`、`deal`、`content`），表前缀清晰
- 模块内不 join 其他域的表，跨域走 service/事件
→ 未来哪个域成为瓶颈，可独立拆库/拆服务。

### 5.10 其他预留
- **城市字典** `city(code, name, parent_code, hot)`：现在单城，未来城市站零改造
- **分类字典** `category(code, name, icon)`：拍摄类型由运营配置，不写死
- **文案集中管理**：便于未来国际化（现在不写 i18n 框架，但禁止硬编码散落）
- **多租户（暂不做）**：若未来做"摄影工作室"多门店，`studio` 层可插在 photographer 之上

---

## 6. 安全设计

| 威胁 | 对策 |
|---|---|
| 越权访问 | 统一 `@Owns(resource)` 守卫 + 服务层二次校验归属；ID 用不可枚举的 UUID |
| 刷接口 | 按用户/IP/设备三维限频（Redis 滑动窗口）；登录、咨询、评价、上传分别配置 |
| 内容风险 | 上传即检测（异步），文本发布同步检测；命中即不可见 |
| 跳单 | 会话内联系方式检测；不展示摄影师手机号；报价卡内不出现微信号 |
| 数据泄露 | 手机号/实名 AES 加密存储；日志脱敏；数据库不直连公网 |
| 垃圾注册 | 邀请制天然限制供给端；客户端设备指纹 + 行为限频 |
| 盗图 | 对象存储签名 URL + 防盗链 + 图片水印（P1） |

---

## 7. 部署形态

### P1（单机即可）
```
云服务器 4C8G
├── docker: nginx
├── docker: api (NestJS)
├── docker: admin (静态站点)
├── docker: postgres (或云数据库)
├── docker: redis
└── docker: worker
+ 对象存储 + CDN（云服务）
```
> **域名与小程序的坑**：小程序要求后端域名已备案且配置在"服务器域名"白名单，且必须 HTTPS。**备案需 1-2 周，务必第 1 周就启动**。开发期可用 IP/内网调试，但真机预览会受限。

### P2+
- API 水平扩容（无状态 + Redis 共享会话）
- PostgreSQL 读写分离
- CDN 全量图片
- 监控告警接入

---

## 8. 工程规范

- Monorepo（pnpm workspace）：`apps/miniprogram`、`apps/admin`、`apps/api`、`packages/shared`（类型、常量、校验 schema）
- 代码规范：ESLint + Prettier + husky + lint-staged
- 提交：Conventional Commits
- 分支：`main`（可发布）← `develop` ← `feat/*`
- 测试：核心业务规则单测（状态机、评价资格、邀请码），接口 e2e 冒烟
- CI：lint + typecheck + test + build（GitHub Actions 或阿里云效）

---

## 9. 选型总表

| 领域 | 选择 | 备选 |
|---|---|---|
| 小程序框架 | uni-app (Vue3+TS) | Taro (React+TS) |
| 状态管理 | Pinia | — |
| UI 库 | uni-ui + 自建组件 | uview-plus |
| 后端 | NestJS + TS | Fastify 裸写 |
| ORM | Prisma | Drizzle |
| 数据库 | PostgreSQL | MySQL 8 |
| 缓存/队列 | Redis + BullMQ | — |
| 存储 | 腾讯云 COS | 阿里云 OSS / S3 |
| 后台 | Vue3 + Element Plus | React + Ant Design |
| 部署 | Docker Compose | 云托管 / K8s |
| 监控 | Sentry | 阿里云 ARMS |
