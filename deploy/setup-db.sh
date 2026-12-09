#!/bin/bash
set -e
DB_PASS="Cs_wO03W4MokRxShsJVuDfC"

sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE USER callsheet WITH PASSWORD '${DB_PASS}';"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "CREATE DATABASE callsheet OWNER callsheet;"
sudo -u postgres psql -v ON_ERROR_STOP=1 -c "GRANT ALL PRIVILEGES ON DATABASE callsheet TO callsheet;"

echo "=== 数据库列表 ==="
sudo -u postgres psql -c '\l' | grep -E "callsheet|Name"
echo "=== 连接测试 ==="
PGPASSWORD="${DB_PASS}" psql -h 127.0.0.1 -U callsheet -d callsheet -c "select current_database(), current_user;" 2>&1
