# 04 · API 契约（v1）

> Base URL：`http://127.0.0.1:3000/api/v1`（本地）
> Swagger：`http://127.0.0.1:3000/api/docs`
> 前端类型可由 Swagger JSON 生成：`pnpm dlx openapi-typescript http://127.0.0.1:3000/api/docs-json -o src/api/schema.d.ts`

---

## 1. 通用约定

### 响应体
```json
{ "code": 0, "message": "ok", "data": { } }
```
错误时 `code != 0`，HTTP 状态码同时返回。

### 认证
```
Authorization: Bearer <token>
```
- 小程序：`POST /auth/login { provider: "wechat", code }`（需配置 WECHAT_APPID）
- 开发调试：`POST /auth/dev-login { deviceId }`
- 后台：`POST /admin/auth/login { username, password }`

### 分页
列表统一游标分页：
```
?cursor=<上一页最后一条的 createdAt ISO>&limit=20
```
返回 `{ items, hasMore, nextCursor }`。

### 错误码
| code | 含义 |
|---|---|
| 0 | 成功 |
| 1001 | 参数错误 |
| 1002 | 未登录 / 登录过期 |
| 1003 | 无权限 |
| 1004 | 资源不存在 |
| 1005 | 冲突（重复提交） |
| 1000 | 服务器错误 |

---

## 2. 认证

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| POST | `/auth/login` | 小程序 code 登录 | 公开 |
| POST | `/auth/dev-login` | 开发登录（`deviceId`） | 公开 |
| GET | `/auth/me` | 当前用户（含 roles / photographer 状态） | 登录 |

`dev-login` 返回：
```json
{ "token": "...", "isNew": false, "user": {
  "id": "...", "nickname": "小鹿", "roles": ["customer"], "photographer": null
}}
```

---

## 3. 邀请与入驻

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/invitations/:code` | 校验邀请码 → `{ valid, reason, remaining }` |
| POST | `/photographers/apply` | 提交入驻：`{ inviteCode, displayName, cityCode, styles[], douyinProfile, experienceYears?, bio?, equipment? }` |
| POST | `/photographers/me/resubmit` | 被驳回后修改重提 |
| GET | `/photographers/me` | 我的档案（含草稿作品集） |
| PATCH | `/photographers/me` | 更新资料 / 接单开关 / 抖音链接 |
| GET | `/photographers/me/availability?from=&to=` | 我的档期（摄影师） |
| PUT | `/photographers/me/availability` | 批量维护档期 `{ items: [{ date, status, halfDay?, note? }] }` |
| GET | `/photographers/:id` | 公开主页（仅 approved） |

`douyinProfile` 必填，格式为抖音主页完整链接（`https://www.douyin.com/user/MS4w...`），后端会解析出 `sec_uid` 并落库，用于主页跳转与入驻核验。

**公开主页返回结构**（B 端采购需要的信息都在这里）：

```json
{
  "id": "...", "displayName": "林深影像", "level": "S",
  "cityCode": "330100", "styles": ["film","fashion","studio"],
  "ratingAvg": 5, "ratingCount": 2, "favoriteCount": 0,
  "douyin": { "secUid": "...", "uniqueId": "linshen_img", "homepageUrl": "...", "verified": true },
  "packages": [
    { "title": "艺人写真 · 2小时", "categoryCode": "artist_portrait",
      "priceCent": 300000, "durationHours": 2,
      "deliverables": { "photos": 20, "retouch": 8 } }
  ],
  "availability": [
    { "date": "2026-10-20", "status": "available", "halfDay": "full" }
  ],
  "cases": [
    { "title": "某一线女演员年度写真", "clientType": "artist",
      "clientName": null, "clientVisible": false, "year": 2026 }
  ],
  "albums": [ { "id", "title", "media": [ { "id", "url", "width", "height" } ] } ]
}
```

> `packages[].priceCent` 是**一口价（单位：分）**，客户不需要再问价。
> `availability[].status`：`available` 可约 / `booked` 已满 / `tentative` 预占 / `unavailable` 不接。
> `cases[].clientName` 在 `clientVisible=false` 时返回 `null`（合作方要求匿名的场景）。

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| GET | `/admin/photographers?status=pending` | 入驻审核列表 | admin |
| POST | `/admin/photographers/:id/approve` | 通过 | admin |
| POST | `/admin/photographers/:id/reject` | 驳回 `{ reason }` | admin |

---

## 4. 作品集

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/portfolio/albums` | 我的作品集 |
| POST | `/portfolio/albums` | 新建 `{ title }` |
| PATCH | `/portfolio/albums/:id` | 改名 / 排序 / 发布 `{ status: "published" }` |
| DELETE | `/portfolio/albums/:id` | 删除 |
| POST | `/portfolio/media` | 上传图片（`multipart/form-data`，字段 `file`，可选 `albumId`） |
| DELETE | `/portfolio/media/:id` | 删除图片 |

上传返回：`{ id, url, status }`，`status` 为 `passed | auditing | rejected`。

> 上传即记录肖像权声明（`media_consents`），发布作品集要求至少一张 `passed` 图片。

---

## 5. 发现

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/discovery/home` | 首页：`{ banners, categories, cities, photographers[], albums[] }` |
| GET | `/discovery/categories` | 拍摄类型（艺人写真/剧宣跟拍/品牌广告/达人内容…） |
| GET | `/discovery/cities` | 城市 |
| GET | `/discovery/photographers` | 摄影师列表，支持多条件组合（见下） |
| GET | `/discovery/albums?photographerId=&cursor=` | 作品集流 |

**摄影师列表参数**（B 端核心查询）：

| 参数 | 说明 |
|---|---|
| `cityCode` | 城市 |
| `categoryCode` | 服务品类（匹配摄影师是否有该品类 SKU） |
| `style` | 风格标签（film/japanese/fashion/studio…） |
| `level` | 认证等级（S/A/B） |
| **`availableDate`** | **档期反搜：该日期有空的摄影师**（YYYY-MM-DD） |
| `keyword` | 名称搜索 |
| `cursor` / `limit` | 游标分页 |

示例：
```
GET /discovery/photographers?cityCode=330100&categoryCode=artist_portrait&availableDate=2026-10-20
→ "我要在杭州、拍艺人写真、10月20日有空" 的摄影师
```

摄影师卡片：
```json
{ "id", "displayName", "cityCode", "level": "S", "styles": ["film","fashion"],
  "ratingAvg", "ratingCount", "favoriteCount", "acceptingOrders",
  "douyin": { "uniqueId": "linshen_img", "verified": true },
  "avatarUrl", "coverUrl" }
```

---

## 6. 收藏

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/favorites` | 我的收藏 |
| POST | `/favorites/:photographerId` | 收藏（幂等） |
| DELETE | `/favorites/:photographerId` | 取消 |
| GET | `/favorites/:photographerId/status` | 是否已收藏 |

---

## 7. 咨询（核心转化）

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| POST | `/inquiries` | 发起咨询 | 客户 |
| GET | `/inquiries?role=customer\|photographer&status=` | 列表 | 登录 |
| GET | `/inquiries/:id` | 详情（含事件流） | 双方 |
| POST | `/inquiries/:id/accept` | 摄影师报价 `{ amountMinCent, amountMaxCent, note? }` | 摄影师 |
| POST | `/inquiries/:id/decline` | 婉拒 `{ reason? }` | 摄影师 |
| POST | `/inquiries/:id/convert` | 转服务单 `{ serviceDate? }` | 摄影师 |

创建咨询：
```json
{
  "photographerId": "uuid",
  "categoryCode": "portrait",
  "cityCode": "330100",
  "preferredDateFrom": "2026-11-01",
  "preferredDateTo": "2026-11-10",
  "budgetMinCent": 50000,
  "budgetMaxCent": 80000,
  "description": "想拍一组情侣写真，秋天，西湖边",
  "contactPhone": "13800000000",
  "allowContact": true
}
```
规则：同一客户对同一摄影师 24h 内最多 3 条；7 天未响应自动过期。

---

## 8. 消息

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/conversations` | 会话列表（含对端、未读数、最后一条消息） |
| GET | `/conversations/unread-count` | 未读总数 |
| GET | `/conversations/:id/messages?cursor=` | 消息分页 |
| POST | `/conversations/:id/messages` | 发送 `{ text }`（≤500 字，走内容安全） |
| POST | `/conversations/:id/read` | 标记已读 |

消息类型：`text` / `card` / `system`。卡片 `content.kind`：`inquiry` / `quote` / `order`。

> 会话只有在存在咨询单或服务单关系时才会创建，禁止陌生人私信。

---

## 9. 服务单与评价

| 方法 | 路径 | 说明 | 权限 |
|---|---|---|---|
| GET | `/service-orders?role=customer\|photographer` | 我的服务单 | 双方 |
| POST | `/service-orders/:id/complete` | 确认完成（完成才可评价） | 双方 |
| POST | `/service-orders/:id/cancel` | 取消 `{ reason? }` | 双方 |
| POST | `/reviews` | 评价 `{ orderId, scoreOverall, ... }` | 服务单客户 |
| POST | `/reviews/:id/reply` | 摄影师回复 `{ content }` | 摄影师 |
| GET | `/photographers/:id/reviews?cursor=` | 评价列表 | 公开 |
| GET | `/photographers/:id/reviews/stats` | 均分与分布 | 公开 |

评价创建规则（三重保障）：
1. 服务单必须 `completed`
2. 当前用户必须是该单客户
3. `order_id` 数据库唯一约束（一单一评）

评价字段：
```json
{
  "orderId": "uuid",
  "scoreOverall": 5,
  "scoreProfessional": 5,
  "scoreCommunication": 5,
  "scoreQuality": 5,
  "scoreDelivery": 4,
  "content": "很满意，会再来",
  "mediaIds": []
}
```

---

## 10. 通知

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/notifications?cursor=` | 通知列表 |
| GET | `/notifications/unread-count` | 未读数 |
| POST | `/notifications/:id/read` | 单条已读 |
| POST | `/notifications/read-all` | 全部已读 |

通知类型：`inquiry_new` / `inquiry_quoted` / `inquiry_declined` / `order_created` / `order_completed` / `order_cancelled` / `review_new` / `message_new`。

---

## 11. 运营后台

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/admin/auth/login` | 后台登录 |
| GET | `/admin/auth/me` | 当前管理员 |
| POST | `/admin/invitations` | 生成邀请码 `{ channel?, maxUses?, expiresInDays?, note? }` |
| GET | `/admin/invitations` | 邀请码列表 |
| POST | `/admin/invitations/:id/revoke` | 作废 |
| GET | `/admin/photographers?status=` | 入驻审核列表 |
| POST | `/admin/photographers/:id/approve` | 通过 |
| POST | `/admin/photographers/:id/reject` | 驳回 |

---

## 12. 联调准备数据（seed）

| 项 | 值 |
|---|---|
| 管理员 | `admin` / `admin123` |
| 邀请码 | `SHIGUANG`（100 次，一年有效） |
| 客户登录 | `POST /auth/dev-login { "deviceId": "demo-customer" }` |
| 摄影师登录 | `POST /auth/dev-login { "deviceId": "seed:22222222-2222-4222-8222-000000000001" }` |
| 摄影师 2/3 | `seed:22222222-2222-4222-8222-000000000002` / `...0003` |
| 摄影师 ID | `33333333-3333-4333-8333-00000000000{1,2,3}` |
| 城市 | 杭州 `330100` |

---

## 13. 交易（合同 / 支付 / 发票 / 结算）

> B 端客户要的不只是"在线支付"，而是**合同 + 发票 + 对公转账**。这套接口同时支持两类客户。

### 13.1 合同（服务确认单）

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/service-orders/:id/contract` | 生成确认单 `{ title?, amountCent? }` |
| GET | `/service-orders/:id/contract` | 查看确认单 |
| POST | `/contracts/:id/sign` | 双方各签一次 `{ name }`，都签完才 `signed` |

合同编号格式：`SG{yyyyMMdd}{6位随机}`，签约后 `snapshot` 冻结不可改。

### 13.2 支付

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/service-orders/:id/payments` | 发起付款 / 登记转账凭证 |
| GET | `/service-orders/:id/payments` | 支付记录 |
| POST | `/admin/payments/:id/confirm` | 运营确认到账（admin） |

两种模式：

| method | 适用 | 流程 |
|---|---|---|
| `escrow` | 个人 / 达人客户 | 在线支付 → 平台托管（`escrowStatus=held`）→ 服务完成结算 |
| `offline_transfer` | 公司 / 剧宣方 | 客户上传转账凭证 → 运营核对 → 确认到账 |

`channel`：`wechat` / `douyin` / `alipay` / `bank_transfer`。

> 真实在线支付通道（微信/抖音支付）需商户号与分账资质，当前为**登记 + 运营确认**模式，接口已就位。

### 13.3 发票

| 方法 | 路径 | 说明 |
|---|---|---|
| POST | `/service-orders/:id/invoices` | 申请开票（需已付款） |
| GET | `/service-orders/:id/invoices` | 发票记录 |
| POST | `/admin/invoices/:id/issue` | 开具发票（admin） |
| POST | `/admin/invoices/:id/reject` | 驳回（admin） |

开票参数：
```json
{
  "invoiceType": "special",        // normal 普票 / special 专票
  "titleType": "company",          // company / personal
  "title": "杭州某某影视文化有限公司",
  "taxNo": "91330100MA2XXXXXX",
  "bankName": "招商银行杭州分行",
  "bankAccount": "571900000000000",
  "address": "杭州市西湖区",
  "phone": "0571-88888888"
}
```
> 专票必须填 `taxNo`。金额默认取订单金额。

### 13.4 结算

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/settlements` | 摄影师的结算单 |
| POST | `/settlements/:id/settled` | 标记已结算（admin） |

订单 `completed` 后**自动生成**结算单：
```
net = amountCent - feeCent
feeCent = round(amountCent * PLATFORM_FEE_RATE)   // 环境变量，默认 0（早期免佣）
```

### 13.5 收款账户

| 方法 | 路径 | 说明 |
|---|---|---|
| GET | `/photographers/me/settlement-account` | 查看（卡号脱敏返回） |
| PUT | `/photographers/me/settlement-account` | 保存 `{ accountType, accountName, bankName, accountNo }` |

> 卡号 AES 加密落库，接口只返回脱敏结果（`6222 **** **** 1234`）。
