# 10 · Mac 开发环境搭建

> 从 Windows 迁移到 MacBook 继续开发时的完整步骤。
> 项目包：`callsheet-dev.tar.gz`（约 0.9 MB，不含 node_modules）

---

## 0. 前置：安装基础环境

```bash
# Homebrew（如果还没装）
/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)"

# Node 20
brew install node@20
brew link --overwrite node@20

# pnpm（用 corepack，版本跟项目一致）
corepack enable
corepack prepare pnpm@9.15.0 --activate

# PostgreSQL 17
brew install postgresql@17
brew services start postgresql@17
```

验证：

```bash
node -v      # v20.x
pnpm -v      # 9.x
psql --version
```

---

## 1. 把项目放进 DSH workspace

**方式 A：AirDrop（最快）**
把 `callsheet-dev.tar.gz` AirDrop 到 Mac → 双击解压 → 移到 DSH workspace

**方式 B：微信文件传输助手**
发给自己 → Mac 微信下载 → 解压

**方式 C：命令行 scp（如果两台机器同网络）**
```bash
# 在 Mac 上执行
scp 用户名@Windows-IP:~/callsheet-dev.tar.gz ~/
```

放到 DSH 的工作目录（通常是 `~/Documents/deepseek-harness/default-workspace`）：

```bash
mkdir -p ~/Documents/deepseek-harness/default-workspace
cd ~/Documents/deepseek-harness/default-workspace
tar -xzf ~/callsheet-dev.tar.gz
ls
# 应该看到: apps docs scripts deploy skills package.json ...
```

---

## 2. 建数据库

```bash
createdb callsheet

# 验证
psql callsheet -c "select current_database();"
```

> Mac 上用 Homebrew 装的 PostgreSQL，默认当前系统用户免密登录。
> 如果 `createdb` 报错，先执行 `psql postgres -c "select 1;"` 看服务起没起。

---

## 3. 装依赖

```bash
cd ~/Documents/deepseek-harness/default-workspace
pnpm install
```

如果遇到 pnpm 的 build script 警告（prisma、esbuild），执行：

```bash
pnpm approve-builds
# 或直接在 pnpm-workspace.yaml 里配置 onlyBuiltDependencies（项目已配好）
```

---

## 4. 配置环境变量

```bash
cp deploy/env.local.example apps/api/.env
```

默认配置已经适配 Mac（`DATABASE_URL="postgresql://localhost:5432/callsheet"`）。

---

## 5. 初始化数据库

```bash
cd apps/api
pnpm exec prisma migrate deploy      # 建表
pnpm exec ts-node --transpile-only prisma/seed.ts   # 灌演示数据
```

seed 完成后会输出：

```
admin:  admin / admin123
demo customer deviceId: demo-customer
```

---

## 6. 启动

开三个终端窗口（或后台运行）：

```bash
# 终端 1：API
pnpm --filter @callsheet/api start:dev

# 终端 2：H5
pnpm --filter @callsheet/miniprogram dev:h5

# 终端 3：运营后台
pnpm --filter @callsheet/admin dev
```

访问：

```
H5:    http://localhost:5173
后台:  http://localhost:5180
API:   http://localhost:3000/api/v1/health
```

---

## 7. 接上远程数据库（可选）

如果你想直接用线上数据（**注意：会改到生产数据，谨慎**）：

```bash
# 从服务器导出
ssh ubuntu@106.54.208.109 "pg_dump 'postgresql://callsheet:密码@127.0.0.1:5432/callsheet'" > backup.sql

# 导入本地
dropdb callsheet && createdb callsheet
psql callsheet < backup.sql
```

---

## 8. 部署到服务器（从 Mac）

```bash
# 打包源码
tar -czf /tmp/callsheet-src.tar.gz \
  --exclude="node_modules" --exclude="dist" \
  apps package.json pnpm-lock.yaml pnpm-workspace.yaml

# 上传
scp /tmp/callsheet-src.tar.gz ubuntu@106.54.208.109:/tmp/

# 远程构建 + 重启
ssh ubuntu@106.54.208.109 "
  cd /opt/callsheet && tar -xzf /tmp/callsheet-src.tar.gz &&
  pnpm install --frozen-lockfile &&
  pnpm --filter @callsheet/api build &&
  pm2 restart callsheet-api
"
```

---

## 常见问题

**Q: `pnpm install` 卡住 / 报网络错误**
A: 换淘宝源
```bash
pnpm config set registry https://registry.npmmirror.com
```

**Q: Prisma 报 `Can't reach database server`**
A: PostgreSQL 没起来
```bash
brew services list | grep postgres
brew services restart postgresql@17
```

**Q: H5 打开白屏**
A: 检查 API 是否起来（`curl localhost:3000/api/v1/health`），以及 `apps/api/.env` 是否存在

**Q: 上传的图片显示不出来**
A: 检查 `_dev/uploads` 目录是否存在，`STORAGE_LOCAL_DIR` 路径是否正确

**Q: Apple Silicon 上 prisma 报引擎错误**
A: 重新生成
```bash
cd apps/api && pnpm exec prisma generate
```
