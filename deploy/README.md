# 部署指南（腾讯云轻量服务器）

> 目标：把 API + PostgreSQL + H5 + 运营后台部署到一台 4GB 服务器上。
> 域名备案下来前，用 IP 直接访问；备案后切 HTTPS。

---

## 0. 前置条件（人工操作）

| 事项 | 在哪做 | 状态 |
|---|---|---|
| 开安全组 22 / 80 / 443 | 腾讯云控制台 → 轻量应用服务器 → 防火墙 | 待办 |
| 域名 callsheet.cn 实名 | 腾讯云 → 域名管理 | 待办 |
| ICP 备案 | 腾讯云 → 备案 | 待办（15-20 工作日） |

> **22 用 SSH，80/443 给网站。3000 端口不要对外开放**，只走 Nginx 反代。

---

## 1. 服务器初始化

SSH 登录后执行：

```bash
# 更新系统
apt update && apt upgrade -y

# 基础工具
apt install -y curl git nginx postgresql postgresql-contrib ufw

# Node 20（用 NodeSource）
curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
apt install -y nodejs

# pnpm
corepack enable
corepack prepare pnpm@latest --activate

# 防火墙（服务器内层）
ufw allow 22
ufw allow 80
ufw allow 443
ufw --force enable
```

确认版本：

```bash
node -v    # v20.x
pnpm -v    # 9.x / 10.x
psql --version
nginx -v
```

---

## 2. PostgreSQL

```bash
sudo -u postgres psql

CREATE USER callsheet WITH PASSWORD '换成强密码';
CREATE DATABASE callsheet OWNER callsheet;
\q
```

连接测试：

```bash
psql "postgresql://callsheet:密码@127.0.0.1:5432/callsheet" -c "select 1;"
```

---

## 3. 部署代码

```bash
mkdir -p /opt/callsheet
cd /opt/callsheet

# 方式一：git（推荐）
git clone <你的仓库地址> .

# 方式二：本地打包上传
# 本地执行：rsync -avz --exclude node_modules --exclude dist ./ root@106.54.208.109:/opt/callsheet/
```

安装依赖并构建：

```bash
cd /opt/callsheet
pnpm install --frozen-lockfile
pnpm --filter @callsheet/api exec prisma generate
pnpm --filter @callsheet/api build
pnpm --filter @callsheet/miniprogram build:h5
pnpm --filter @callsheet/admin build
```

---

## 4. 环境变量

```bash
cp deploy/env.production.example apps/api/.env
nano apps/api/.env
```

必改项：

```bash
DATABASE_URL="postgresql://callsheet:密码@127.0.0.1:5432/callsheet?schema=public"
JWT_SECRET="$(openssl rand -hex 32)"
FIELD_ENCRYPT_KEY="$(openssl rand -hex 32)"
ALLOW_DEV_LOGIN="false"        # 生产必须关掉开发登录
NODE_ENV="production"
PORT=3000
```

---

## 5. 数据库迁移

```bash
cd /opt/callsheet/apps/api
pnpm exec prisma migrate deploy

# 首次可以灌演示数据（正式上线前务必清掉）
# pnpm exec ts-node --transpile-only prisma/seed.ts
```

---

## 6. PM2 守护进程

```bash
npm install -g pm2

cd /opt/callsheet
pm2 start deploy/ecosystem.config.cjs
pm2 save
pm2 startup systemd -u root --hp /root
```

常用命令：

```bash
pm2 status
pm2 logs callsheet-api
pm2 restart callsheet-api
```

---

## 7. Nginx

```bash
cp deploy/nginx/callsheet.conf /etc/nginx/sites-available/callsheet
ln -sf /etc/nginx/sites-available/callsheet /etc/nginx/sites-enabled/
rm -f /etc/nginx/sites-enabled/default

nginx -t
systemctl reload nginx
```

静态文件目录：

```bash
mkdir -p /var/www/callsheet/{h5,admin,uploads}
cp -r /opt/callsheet/apps/miniprogram/dist/build/h5/* /var/www/callsheet/h5/
cp -r /opt/callsheet/apps/admin/dist/* /var/www/callsheet/admin/
chown -R www-data:www-data /var/www/callsheet
```

---

## 8. HTTPS（备案通过后）

```bash
apt install -y certbot python3-certbot-nginx
certbot --nginx -d callsheet.cn -d www.callsheet.cn -d api.callsheet.cn -d m.callsheet.cn -d admin.callsheet.cn
```

certbot 会自动改 Nginx 配置并配置续期。

---

## 9. 验证

```bash
# API 健康检查
curl http://127.0.0.1:3000/api/v1/health

# 外网
curl http://106.54.208.109/api/v1/health
```

---

## 10. 上线前检查清单

- [ ] `ALLOW_DEV_LOGIN=false`
- [ ] `JWT_SECRET` / `FIELD_ENCRYPT_KEY` 是随机值，不是默认值
- [ ] 数据库密码强密码
- [ ] 3000 端口不对外
- [ ] 备份策略（`pg_dump` 每日 cron）
- [ ] 演示数据已清理

---

## 备份脚本（建议加到 cron）

```bash
# /opt/callsheet/deploy/backup.sh
#!/bin/bash
set -e
DATE=$(date +%Y%m%d_%H%M)
BACKUP_DIR=/opt/backups
mkdir -p $BACKUP_DIR
pg_dump "postgresql://callsheet:密码@127.0.0.1:5432/callsheet" | gzip > $BACKUP_DIR/db_$DATE.sql.gz
# 保留最近 14 天
find $BACKUP_DIR -name "db_*.sql.gz" -mtime +14 -delete
```

```bash
chmod +x deploy/backup.sh
# crontab -e
0 3 * * * /opt/callsheet/deploy/backup.sh >> /var/log/callsheet-backup.log 2>&1
```
