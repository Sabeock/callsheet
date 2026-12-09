# 03 · 数据模型

> 版本：v0.1（方案评审稿）
> 约定：主键统一 `uuid`（不可枚举）；金额统一 **整数分**（`*_cent`）；时间统一 `timestamptz`；软删除用 `deleted_at`；JSONB 仅用于**结构不稳定**的字段。

---

## 1. 领域划分

| Schema | 域 | 说明 |
|---|---|---|
| `iam` | 身份与权限 | 用户、渠道身份、角色 |
| `catalog` | 供给目录 | 摄影师、作品集、套餐、城市与类型字典 |
| `deal` | 交易线索 | 邀请、咨询单、服务单、评价 |
| `comm` | 通信 | 会话、消息、通知 |
| `gov` | 治理 | 内容安全、举报、处置 |
| `ops` | 平台运营 | 邀请码、审核日志、后台账号、配置 |
| `pay` | 资金（P3） | 支付单、退款、结算（本期只建接口，不建表） |

---

## 2. 核心 ER 图

### 2.1 身份与供给

```mermaid
erDiagram
    USERS ||--o{ USER_IDENTITIES : "拥有渠道身份"
    USERS ||--o{ USER_ROLES : "拥有角色"
    USERS ||--o| PHOTOGRAPHERS : "摄影师档案"

    PHOTOGRAPHERS ||--o{ PORTFOLIO_ALBUMS : "作品集"
    PORTFOLIO_ALBUMS ||--o{ MEDIA : "包含"
    PHOTOGRAPHERS ||--o{ SERVICE_PACKAGES : "服务套餐"
    PHOTOGRAPHERS ||--o{ FAVORITES : "被收藏"

    USERS {
        uuid id PK
        string nickname
        string avatar_url
        string phone_enc "AES 加密"
        string status "active/deleted/banned"
        timestamptz created_at
    }
    USER_IDENTITIES {
        uuid id PK
        uuid user_id FK
        string provider "wechat/douyin/alipay"
        string external_id "openid / user_id"
        string union_id
    }
    PHOTOGRAPHERS {
        uuid id PK
        uuid user_id FK,UK
        string status "pending/approved/rejected/suspended"
        string display_name
        string city_code
        jsonb styles "擅长类型 code 数组"
        int experience_years
        text bio
        bool accepting_orders
        numeric rating_avg "冗余"
        int rating_count "冗余"
        int favorite_count "冗余"
        uuid invite_code_id FK
    }
    PORTFOLIO_ALBUMS {
        uuid id PK
        uuid photographer_id FK
        string title
        uuid cover_media_id
        int sort
        string status "draft/published/hidden"
    }
    MEDIA {
        uuid id PK
        uuid owner_user_id FK
        uuid album_id FK
        string type "image/video"
        string storage_key
        int width
        int height
        int size_bytes
        string status "uploading/auditing/passed/rejected"
        jsonb audit_result
        int sort
    }
    SERVICE_PACKAGES {
        uuid id PK
        uuid photographer_id FK
        string title
        string category_code
        string city_code
        int price_min_cent
        int price_max_cent
        int duration_minutes
        jsonb deliverables
        string status
    }
```

### 2.2 交易线索与口碑

```mermaid
erDiagram
    USERS ||--o{ INQUIRIES : "作为客户发起"
    PHOTOGRAPHERS ||--o{ INQUIRIES : "接收"
    INQUIRIES ||--o| CONVERSATIONS : "对应会话"
    INQUIRIES ||--o| SERVICE_ORDERS : "转化为服务单"
    SERVICE_ORDERS ||--o| REVIEWS : "产生评价"

    INQUIRIES {
        uuid id PK
        uuid customer_id FK
        uuid photographer_id FK
        string status "submitted/accepted/converted/declined/expired"
        string category_code
        string city_code
        date preferred_date_from
        date preferred_date_to
        int budget_min_cent
        int budget_max_cent
        text description
        jsonb reference_media_ids
        string contact_phone_enc
        bool allow_contact
        timestamptz expire_at
        timestamptz responded_at
        uuid converted_order_id
    }
    INQUIRY_EVENTS {
        uuid id PK
        uuid inquiry_id FK
        uuid actor_user_id
        string event_type "submit/accept/decline/quote/convert/expire"
        jsonb payload
        timestamptz created_at
    }
    CONVERSATIONS {
        uuid id PK
        string type "inquiry/system"
        uuid inquiry_id FK
        uuid customer_id FK
        uuid photographer_id FK
        timestamptz last_message_at
        int unread_customer
        int unread_photographer
        string status "active/closed"
    }
    MESSAGES {
        uuid id PK
        uuid conversation_id FK
        uuid sender_user_id
        string sender_role "customer/photographer/system"
        string type "text/card/system"
        jsonb content
        string audit_status "pending/passed/rejected"
        timestamptz created_at
    }
    SERVICE_ORDERS {
        uuid id PK
        uuid inquiry_id FK,UK
        uuid customer_id FK
        uuid photographer_id FK
        uuid package_id
        string status "confirmed/in_service/completed/cancelled/disputed"
        date service_date
        int amount_cent "P3 预留"
        string currency "CNY"
        string payment_status "none/unpaid/paid/refunded"
        timestamptz completed_at
        string completed_by "photographer/customer/system"
    }
    REVIEWS {
        uuid id PK
        uuid order_id FK,UK
        uuid customer_id FK
        uuid photographer_id FK
        int score_overall
        int score_professional
        int score_communication
        int score_quality
        int score_delivery
        text content
        jsonb media_ids
        string status "visible/hidden"
        text reply_content
        timestamptz replied_at
    }
```

### 2.3 运营与治理

```mermaid
erDiagram
    INVITATION_CODES ||--o{ INVITATION_USAGES : "使用记录"
    INVITATION_CODES ||--o{ PHOTOGRAPHERS : "来源邀请码"
    USERS ||--o{ NOTIFICATIONS : "接收通知"
    PHOTOGRAPHERS ||--o{ PHOTOGRAPHER_AUDIT_LOGS : "审核轨迹"
    USERS ||--o{ REPORTS : "举报"
    USERS ||--o{ FAVORITES : "收藏"

    INVITATION_CODES {
        uuid id PK
        string code UK
        uuid inviter_user_id
        string channel
        int max_uses
        int used_count
        timestamptz expires_at
        string status "active/revoked/expired"
    }
    FAVORITES {
        uuid id PK
        uuid user_id FK
        uuid photographer_id FK
        timestamptz created_at
    }
    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        string type
        string title
        string body
        jsonb payload
        timestamptz read_at
    }
    REPORTS {
        uuid id PK
        uuid reporter_user_id
        string target_type
        uuid target_id
        string reason_code
        text description
        string status "pending/resolved/rejected"
        uuid handled_by
    }
    CONTENT_AUDIT_RECORDS {
        uuid id PK
        string platform "wechat/douyin/alipay"
        string target_type
        uuid target_id
        string scene
        string result "pass/review/reject"
        jsonb raw_response
    }
```

---

## 3. 关键表设计说明

### 3.1 `iam.users` / `iam.user_identities`（多端身份）

```sql
CREATE TABLE iam.users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nickname      varchar(64),
  avatar_url    text,
  phone_enc     text,                    -- AES-256-GCM，附 phone_hash 用于去重检索
  phone_hash    varchar(64),             -- 唯一索引，避免明文索引
  status        varchar(16) NOT NULL DEFAULT 'active',
  deleted_at    timestamptz,
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE iam.user_identities (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid NOT NULL REFERENCES iam.users(id),
  provider    varchar(16) NOT NULL,      -- wechat | douyin | alipay | phone
  external_id varchar(128) NOT NULL,     -- openid / user_id / 手机号 hash
  union_id    varchar(128),
  created_at  timestamptz NOT NULL DEFAULT now(),
  UNIQUE (provider, external_id)
);
CREATE INDEX ON iam.user_identities (user_id);
CREATE INDEX ON iam.user_identities (union_id) WHERE union_id IS NOT NULL;
```

**跨端合并策略**：同一自然人先在微信注册、后在抖音登录时，通过 `union_id`（同主体）或手机号 `phone_hash` 合并到同一 `user`。合并逻辑写成独立 `AccountMergeService`，只做"identity 改挂到目标 user"，不动业务数据。

### 3.2 `catalog.photographers`（冗余计数）

冗余字段 `rating_avg / rating_count / favorite_count` 由**领域事件 + 异步任务**更新，容忍秒级不一致；后台提供"重算"工具。

```sql
CREATE TABLE catalog.photographers (
  id                uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           uuid NOT NULL UNIQUE REFERENCES iam.users(id),
  status            varchar(16) NOT NULL DEFAULT 'pending',
  display_name      varchar(64) NOT NULL,
  real_name_enc     text,
  city_code         varchar(16) NOT NULL,
  styles            jsonb NOT NULL DEFAULT '[]',
  experience_years  smallint,
  bio               varchar(1000),
  equipment         varchar(500),
  accepting_orders  boolean NOT NULL DEFAULT true,
  rating_avg        numeric(2,1) NOT NULL DEFAULT 0,
  rating_count      int NOT NULL DEFAULT 0,
  favorite_count    int NOT NULL DEFAULT 0,
  invite_code_id    uuid REFERENCES ops.invitation_codes(id),
  audited_by        uuid,
  audited_at        timestamptz,
  reject_reason     varchar(500),
  created_at        timestamptz NOT NULL DEFAULT now(),
  updated_at        timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON catalog.photographers (status, city_code);
CREATE INDEX ON catalog.photographers (status, rating_avg DESC) WHERE status = 'approved';
CREATE INDEX ON catalog.photographers USING gin (display_name gin_trgm_ops); -- 搜索
```

### 3.3 `catalog.media` + 肖像权留痕

```sql
CREATE TABLE catalog.media (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_user_id uuid NOT NULL,
  album_id     uuid REFERENCES catalog.portfolio_albums(id),
  type         varchar(8) NOT NULL DEFAULT 'image',
  storage_key  text NOT NULL,            -- {env}/{owner}/{yyyyMM}/{uuid}.webp
  width        int, height int, size_bytes bigint,
  mime         varchar(64),
  status       varchar(16) NOT NULL DEFAULT 'uploading',
  audit_result jsonb,
  sort         int NOT NULL DEFAULT 0,
  created_at   timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON catalog.media (album_id, sort);
CREATE INDEX ON catalog.media (status) WHERE status IN ('uploading','auditing');

-- 肖像权声明留痕（合规证据，一次上传一条）
CREATE TABLE catalog.media_consents (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  media_id      uuid NOT NULL REFERENCES catalog.media(id),
  user_id       uuid NOT NULL,
  terms_version varchar(16) NOT NULL,    -- 条款版本，条款更新可追溯
  ip            inet,
  user_agent    text,
  created_at    timestamptz NOT NULL DEFAULT now()
);
```

### 3.4 `deal.inquiries`（核心转化表）

```sql
CREATE TABLE deal.inquiries (
  id                  uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id         uuid NOT NULL REFERENCES iam.users(id),
  photographer_id     uuid NOT NULL REFERENCES catalog.photographers(id),
  status              varchar(16) NOT NULL DEFAULT 'submitted',
  category_code       varchar(32) NOT NULL,
  city_code           varchar(16) NOT NULL,
  preferred_date_from date,
  preferred_date_to   date,
  budget_min_cent     int,
  budget_max_cent     int,
  description         varchar(500) NOT NULL,
  reference_media_ids jsonb NOT NULL DEFAULT '[]',
  contact_phone_enc   text,
  allow_contact       boolean NOT NULL DEFAULT false,
  expire_at           timestamptz NOT NULL,
  responded_at        timestamptz,
  converted_order_id  uuid,
  created_at          timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON deal.inquiries (photographer_id, status, created_at DESC);
CREATE INDEX ON deal.inquiries (customer_id, created_at DESC);
CREATE INDEX ON deal.inquiries (status, expire_at) WHERE status = 'submitted'; -- 超时扫描
```

**防刷约束**：`(customer_id, photographer_id, date_trunc('day', created_at))` 计数 ≤ 3，用 Redis 计数器实现（不落库）。

### 3.5 `deal.reviews`（防刷的关键约束）

```sql
CREATE TABLE deal.reviews (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id             uuid NOT NULL UNIQUE REFERENCES deal.service_orders(id), -- 一单一评
  customer_id          uuid NOT NULL,
  photographer_id      uuid NOT NULL,
  score_overall        smallint NOT NULL CHECK (score_overall BETWEEN 1 AND 5),
  score_professional   smallint CHECK (score_professional BETWEEN 1 AND 5),
  score_communication  smallint CHECK (score_communication BETWEEN 1 AND 5),
  score_quality        smallint CHECK (score_quality BETWEEN 1 AND 5),
  score_delivery       smallint CHECK (score_delivery BETWEEN 1 AND 5),
  content              varchar(500),
  media_ids            jsonb NOT NULL DEFAULT '[]',
  status               varchar(16) NOT NULL DEFAULT 'visible',
  reply_content        varchar(500),
  replied_at           timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON deal.reviews (photographer_id, created_at DESC);
```

> `order_id UNIQUE` 是评价体系的**最后一道防线**——即使在应用层出现并发漏洞，数据库也不会产生重复评价。

### 3.6 治理表

```sql
CREATE TABLE gov.reports (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reporter_user_id uuid NOT NULL,
  target_type     varchar(16) NOT NULL,  -- media/review/photographer/conversation/message
  target_id       uuid NOT NULL,
  reason_code     varchar(32) NOT NULL,
  description     varchar(500),
  status          varchar(16) NOT NULL DEFAULT 'pending',
  handled_by      uuid,
  handled_at      timestamptz,
  result          varchar(500),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON gov.reports (status, created_at);

CREATE TABLE gov.content_audit_records (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  platform      varchar(16) NOT NULL,
  target_type   varchar(16) NOT NULL,
  target_id     uuid NOT NULL,
  scene         varchar(32),             -- upload/text/comment
  result        varchar(16) NOT NULL,    -- pass/review/reject
  raw_response  jsonb,
  created_at    timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON gov.content_audit_records (target_type, target_id);
```

### 3.7 运营表

```sql
CREATE TABLE ops.invitation_codes (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code            varchar(32) NOT NULL UNIQUE,
  inviter_user_id uuid,
  channel         varchar(32),           -- official/photographer/campaign
  max_uses        int NOT NULL DEFAULT 1,
  used_count      int NOT NULL DEFAULT 0,
  expires_at      timestamptz,
  status          varchar(16) NOT NULL DEFAULT 'active',
  note            varchar(200),
  created_at      timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON ops.invitation_codes (status, expires_at);
```

---

## 4. 状态机

统一用配置化状态机（`common/state-machine`），转移必须声明守卫条件与副作用。

### 4.1 摄影师入驻
```mermaid
stateDiagram-v2
    [*] --> pending: 提交入驻
    pending --> approved: 运营通过
    pending --> rejected: 运营驳回（附原因）
    rejected --> pending: 修改后重提（≤3 次）
    approved --> suspended: 违规/投诉成立
    suspended --> approved: 申诉通过
```

### 4.2 咨询单
```mermaid
stateDiagram-v2
    [*] --> submitted: 客户提交
    submitted --> accepted: 摄影师接受并报价
    submitted --> declined: 摄影师婉拒
    submitted --> expired: 7 天超时
    accepted --> converted: 摄影师转为服务单
    accepted --> expired: 双方 14 天无进展
```

### 4.3 服务单
```mermaid
stateDiagram-v2
    [*] --> confirmed: 摄影师创建
    confirmed --> in_service: 到达服务日
    confirmed --> cancelled: 任一方取消（需填原因）
    in_service --> completed: 双方确认 / 7 天自动完成
    completed --> disputed: 7 天内申诉
    disputed --> completed: 申诉驳回
    disputed --> cancelled: 申诉成立
```

### 4.4 评价可见性
```
visible <--(平台隐藏)--> hidden
```
> 评价创建即 `visible`，仅平台可 `hidden`（有工单记录），**用户不可删除**。

---

## 5. 关键查询与索引策略

| 场景 | 查询 | 索引 |
|---|---|---|
| 首页推荐 | `status='approved' ORDER BY rating_avg DESC` | 部分索引 + 缓存 |
| 城市列表 | `status='approved' AND city_code=? ORDER BY created_at DESC` | `(status, city_code)` |
| 摄影师收件箱 | `photographer_id=? AND status='submitted' ORDER BY created_at DESC` | `(photographer_id, status, created_at)` |
| 会话列表 | `customer_id=? ORDER BY last_message_at DESC` | 同构索引 |
| 消息分页 | `conversation_id=? AND created_at < cursor ORDER BY created_at DESC` | `(conversation_id, created_at)` |
| 评价列表 | `photographer_id=? AND status='visible' ORDER BY created_at DESC` | 同构索引 |
| 超时扫描 | `status='submitted' AND expire_at < now()` | 部分索引 |
| 摄影师搜索 | `display_name % ?` | `gin_trgm_ops` |

**性能原则**：
- 列表一律游标分页，不用 `OFFSET`
- 首页/发现页走 Redis 缓存（TTL 60-300s），缓存击穿用互斥锁
- 计数类走异步聚合，不做实时 `COUNT(*)`

---

## 6. 数据一致性

| 场景 | 方案 |
|---|---|
| 咨询单 → 服务单 | 单事务 + `converted_order_id` 唯一约束防重复转化 |
| 服务单完成 → 可评价 | 同事务更新订单状态 + 发领域事件 |
| 评价创建 → 评分聚合 | 事件驱动异步更新 `photographers`，失败可重算 |
| 收藏 → 计数 | Redis 计数 + 定时/异步回写 DB（最终一致） |
| 消息未读数 | Redis 计数，打开会话时清零并回写 |
| 库存/档期（P2） | 引入 `photographer_slots` 表 + 乐观锁 `version` |

---

## 7. P3 交易域（预留设计，不实现）

```sql
-- 本期不建表，仅记录设计意图
pay.payment_orders   (id, service_order_id, provider, prepay_id, amount_cent, status, trade_no, paid_at)
pay.refunds          (id, payment_order_id, amount_cent, reason, status, operator_id, refunded_at)
pay.settlements      (id, photographer_id, period, gross_cent, fee_cent, net_cent, status)
pay.ledger_entries   (id, account, direction, amount_cent, biz_type, biz_id, created_at)  -- 复式记账
```

**设计原则**：
1. 所有金额整数分，所有资金变动走 `ledger_entries` 复式记账，订单表只是业务视图。
2. 支付回调必须幂等（`trade_no` 唯一）。
3. 平台抽佣比例、结算周期做成配置，不写死。
