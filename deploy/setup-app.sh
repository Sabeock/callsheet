#!/bin/bash
set -e
cd /opt/callsheet

DB_PASS="Cs_wO03W4MokRxShsJVuDfC"
JWT=$(openssl rand -hex 32)
FIELD=$(openssl rand -hex 32)

echo ">>> 写入 .env"
cat > apps/api/.env <<EOF
NODE_ENV=production
PORT=3000
DATABASE_URL="postgresql://callsheet:${DB_PASS}@127.0.0.1:5432/callsheet?schema=public"
JWT_SECRET=${JWT}
FIELD_ENCRYPT_KEY=${FIELD}
ALLOW_DEV_LOGIN=true
SMS_MOCK=true
STORAGE_LOCAL_DIR=/var/www/callsheet/uploads
STORAGE_PUBLIC_BASE=http://106.54.208.109/static
EOF
chmod 600 apps/api/.env

echo ">>> 创建目录"
sudo mkdir -p /var/www/callsheet/uploads /var/www/callsheet/h5 /var/www/callsheet/admin
sudo chown -R ubuntu:ubuntu /var/www/callsheet

echo ">>> 数据库迁移"
cd /opt/callsheet/apps/api
pnpm exec prisma migrate deploy 2>&1 | tail -8

echo ">>> 安装 PM2"
sudo npm install -g pm2 2>&1 | tail -1

echo ">>> 启动服务"
cd /opt/callsheet
pm2 delete callsheet-api 2>/dev/null || true
pm2 start deploy/ecosystem.config.cjs
pm2 save
sudo env PATH=$PATH:/usr/bin pm2 startup systemd -u ubuntu --hp /home/ubuntu 2>&1 | tail -2

echo ">>> 等待启动"
sleep 8
pm2 status
echo "=== 健康检查 ==="
curl -s http://127.0.0.1:3000/api/v1/health || echo "API 未响应"
