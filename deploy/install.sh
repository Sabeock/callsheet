#!/bin/bash
set -e
export DEBIAN_FRONTEND=noninteractive

echo ">>> apt update"
sudo apt-get update -qq

echo ">>> 安装 nginx / postgresql / 构建工具"
sudo apt-get install -y -qq nginx postgresql postgresql-contrib build-essential

echo ">>> 安装 Node 20"
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash - > /dev/null 2>&1
sudo apt-get install -y -qq nodejs

echo ">>> 启用 pnpm"
sudo corepack enable 2>/dev/null || true
sudo corepack prepare pnpm@9.15.0 --activate 2>/dev/null || true

echo "=== 版本确认 ==="
node -v
npm -v
pnpm -v 2>/dev/null || echo "pnpm missing"
nginx -v 2>&1
psql --version
systemctl is-active nginx postgresql
