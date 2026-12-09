# CALLSHEET 项目交接说明（给 AI 代理）

> 你正在接手一个「摄影服务的商拍撮合平台」开发项目。
> 用户不懂技术，**请由你主动完成所有环境搭建和操作**，不要让他执行命令。
> 遇到需要他操作的地方（如注册账号、点按钮），用最简单的话说清楚。

## ⚠️ 开工前必读

1. **本文件**（环境搭建、规则）
2. **`docs/11-decisions.md`**（产品决策记录：为什么这么做、哪些方案已被否决）

第二份尤其重要——里面列了 9 个开发过程中被用户推翻的方案。**不读它很容易把已经否决的设计重做一遍。**

---

## 一、项目是什么

CALLSHEET（中文名「通告」）是一个连接**商拍需求方**（剧宣方、艺人工作室、品牌）与**摄影团队/摄影师**的平台。

- 定位：摄影行业的「抖音星图」
- 供给侧两种：**品牌服务商（团队/MCN）** 和 **个体摄影师**
- 需求侧：剧宣、艺人写真、品牌广告
- 已上线：https://tgcallsheet.com

商业模式：团队年费 + 增值服务（不抽佣）。

---

## 二、技术栈

```
apps/api          NestJS 11 + Prisma 6 + PostgreSQL 17 + TypeScript
apps/miniprogram  uni-app（Vue3 + Vite5），H5 已验证，小程序待编译
apps/admin        Vue3 + Vite + Element Plus
包管理            pnpm 11 workspace（monorepo）
```

端口：API `3000`、H5 `5173`（dev）/ `5174`（build 预览）、后台 `5180`。

---

## 三、⚠️ 首次在 Mac 上初始化（按顺序执行）

**用户是 MacBook（Apple Silicon 或 Intel 都可能）。以下是你要自动完成的事。**

### 1. 检查并安装基础环境

```bash
# 检查已有
node -v      # 需要 v20+
pnpm -v      # 需要 9.x
psql --version  # 需要 PostgreSQL 14+

# 缺什么装什么
brew install node@20 postgresql@17
brew services start postgresql@17
corepack enable
corepack prepare pnpm@9.15.0 --activate
```

### 2. 确认项目位置

项目应位于 DSH 的工作目录（通常是 `~/Documents/deepseek-harness/default-workspace`）。
如果不在，从 GitHub 拉取：

```bash
git clone https://github.com/Sabeock/callsheet.git <工作目录>
```

### 3. 安装依赖

```bash
pnpm install
```

如果报 `ERR_PNPM_IGNORED_BUILDS`（prisma/esbuild 的 build script 被拦），检查 `pnpm-workspace.yaml` 里是否已有 `onlyBuiltDependencies`（本项目已配置），必要时执行 `pnpm rebuild`。

### 4. 建数据库

```bash
createdb callsheet
```

Mac 上 Homebrew 装的 PostgreSQL 默认用当前系统用户免密登录。

### 5. 配置环境变量

```bash
cp deploy/env.local.example apps/api/.env
```

默认配置已适配 Mac（`DATABASE_URL="postgresql://localhost:5432/callsheet?schema=public"`）。

### 6. 建表 + 灌演示数据

```bash
cd apps/api
pnpm exec prisma migrate deploy
pnpm exec ts-node --transpile-only prisma/seed.ts
cd ../..
```

seed 成功后会输出：
```
admin:  admin / admin123
demo customer deviceId: demo-customer
```

### 7. 启动三端

```bash
pnpm --filter @callsheet/api start:dev          # 终端1 → :3000
pnpm --filter @callsheet/miniprogram dev:h5     # 终端2 → :5173
pnpm --filter @callsheet/admin dev              # 终端3 → :5180
```

### 8. 验证

```bash
curl http://127.0.0.1:3000/api/v1/health
# 期望：{"code":0,"data":{"ok":true,"db":"up"}}
```

然后告诉用户可以打开 http://localhost:5173 看 H5。

---

## 四、常见问题（Mac 特有）

| 现象 | 原因 | 解决 |
|---|---|---|
| `Can't reach database server` | PostgreSQL 没起 | `brew services restart postgresql@17` |
| Prisma 报引擎错误 | Apple Silicon 架构不匹配 | `cd apps/api && pnpm exec prisma generate` |
| `pnpm install` 卡住 | 网络 | `pnpm config set registry https://registry.npmmirror.com` |
| H5 白屏 | API 没起 | 先确认 `:3000` 可访问 |
| 图片 404 | `_dev/uploads` 不存在 | 本地无需，seed 的图片 URL 指向本地 API |
| `.sh` 报 `bad interpreter` | 换行符 | 项目已配 `.gitattributes` 强制 LF，若仍出现执行 `dos2unix deploy/*.sh` |

---

## 五、当前进度（2026-12 状态）

**已完成**
- 后端：认证（手机号验证码）、摄影师、团队（Studio）、报价项、咨询、投诉、申诉、支付/发票、运营后台 API
- 小程序：登录、首页（双入口：找摄影师/找团队）、摄影师主页、团队主页、预约、工作台、团队工作台、成员管理、投诉、入驻申请
- 运营后台：摄影师 / 团队 / 投诉 / 申诉 / 支付发票 五个模块
- 部署：腾讯云 106.54.208.109，PM2 + Nginx + Let's Encrypt，域名 tgcallsheet.com 已备案

**待办**
1. 编译微信小程序（`pnpm --filter @callsheet/miniprogram build:mp-weixin`）和抖音小程序（`build:mp-toutiao`）
2. 接微信 / 抖音登录（Provider 骨架已有，缺 AppID）
3. 接短信服务商（现在是 mock，验证码固定 123456）
4. 电子签（e签宝/法大大）
5. 正式上线前关闭 `ALLOW_DEV_LOGIN` 和 `SMS_MOCK`

---

## 六、设计规范（改 UI 时必须遵守）

设计系统在 `docs/08-brand-and-design.md`，核心规则：

```
底色 $ground #F5F4F1   墨色 $ink #111111   强调 $accent #D93A2B
- 不用渐变、阴影、1px 发丝线装饰
- 不用 01/02/03 编号、不用 emoji、不用胶囊标签
- 数字用 tabular-nums
- 750rpx 设计宽度
- 彩色像素占比 ≤3%
- 价格不能放一级导航（摄影师不愿意把价格放最显眼处）
```

改任何页面前先读这份文档。

---

## 七、业务规则（改逻辑时必须遵守）

1. **团队没有统一档期和统一报价**：档期和报价都挂在成员身上
2. **报价项名称自定义**：团队/摄影师自己定（手机片、相机片、日常、商业……），不预设枚举
3. **报价规则**（批量折扣/急单/群像）挂在团队，有三条独立展示开关
4. **一人只能属于一个团队**（`StudioMember.photographerId` 唯一约束）
5. **向团队成员预约，咨询自动归团队**（后端自动补 `studioId`），团队接单后派给成员
6. **投诉对摄影师不可见**，平台裁定后才发通知
7. **等级是身份不是排名**：摄影师 首席/认证/新锐/入驻；团队 品牌服务商/认证服务商/入驻团队
8. **价格透明**：默认公开报价，摄影师可自己关闭；单体摄影师调价限一个月一次

---

## 八、部署信息

```
服务器    Ubuntu 22.04 / 2核4G / 106.54.208.109
代码目录  /opt/callsheet
静态目录  /var/www/callsheet/{h5,admin,uploads}
进程      PM2（callsheet-api）
域名      tgcallsheet.com / m. / api. / admin.
HTTPS     Let's Encrypt，自动续期
```

部署文档在 `deploy/README.md`。**不要在没有明确要求时动生产服务器。**

---

## 九、协作方式

- 代码在 GitHub：https://github.com/Sabeock/callsheet
- Windows 和 Mac 两台机器协作，**每次开始工作前先 `git pull`**
- 用户不懂技术：所有操作你来执行，用中文解释结果
- 用户会用产品经理/老板的视角提需求，注意反驳不合理的部分

---

## 十、DSH 环境注意

- macOS 上编辑器打开的文件可能有 `FS_STALE_VERSION`，遇到就重新读文件再改
- 项目里 `scripts/` 下有一批 CDP 截图脚本（Windows 用的），Mac 上需要重新写（Edge 路径不同）
- 不要执行 `uni build` 前忘记删 `dist`（uni-app 不清 dist 会混入旧产物）
