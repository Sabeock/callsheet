#!/bin/bash
set -e
cd /opt/callsheet
export NODE_OPTIONS=--max-old-space-size=2048
export CI=1

echo ">>> pnpm install"
pnpm install --frozen-lockfile 2>&1 | tail -5

echo ">>> prisma generate"
pnpm --filter @callsheet/api exec prisma generate 2>&1 | tail -3

echo ">>> build api"
pnpm --filter @callsheet/api build 2>&1 | tail -5

echo ">>> build h5"
pnpm --filter @callsheet/miniprogram build:h5 2>&1 | tail -3

echo ">>> build admin"
pnpm --filter @callsheet/admin build 2>&1 | tail -3

echo "=== 产物 ==="
ls apps/api/dist/main.js
du -sh apps/miniprogram/dist/build/h5 apps/admin/dist
