# 一键启动本地开发环境（Windows PowerShell）
# 用法：. .\scripts\dev.ps1   或   powershell -ExecutionPolicy Bypass -File scripts\dev.ps1

$ErrorActionPreference = 'Stop'
$WS = 'C:\Users\Administrator\Documents\deepseek-harness\default-workspace'

# 1. 把打包的 node / pnpm 加入 PATH
$env:PATH = "$WS\_dev\bin;C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin;" + $env:PATH
$env:PRISMA_ENGINES_MIRROR = 'https://registry.npmmirror.com/-/binary/prisma'

# 2. 数据库连接（与 apps/api/.env 一致）
$env:DATABASE_URL = 'postgresql://shiguang:shiguang@127.0.0.1:55432/shiguang?schema=public'

# 3. 确保 PostgreSQL 已启动
$pg = Join-Path $WS '_dev\pgsql\bin\pg_ctl.exe'
$data = Join-Path $WS '_dev\pgdata'
if (Test-Path $pg) {
  & $pg -D $data status 2>&1 | Out-Null
  if ($LASTEXITCODE -ne 0) {
    Write-Host '[db] starting postgres ...'
    & $pg -D $data -l (Join-Path $WS '_dev\pg.log') -o '-p 55432' start
    Start-Sleep -Seconds 3
  } else {
    Write-Host '[db] postgres already running'
  }
} else {
  Write-Host '[db] postgres 未安装，请先执行 .\scripts\setup-pg.ps1'
}

Set-Location $WS
Write-Host ''
Write-Host '可用命令：'
Write-Host '  pnpm --filter @shiguang/api start:dev    启动 API（热更新）'
Write-Host '  pnpm --filter @shiguang/api db:seed      重置演示数据'
Write-Host '  pnpm --filter @shiguang/api db:studio    打开数据库可视化'
Write-Host '  pnpm --filter @shiguang/admin dev        启动运营后台'
Write-Host '  pnpm --filter @shiguang/miniprogram dev:h5  启动小程序 H5 预览'
Write-Host ''
Write-Host 'API:     http://127.0.0.1:3000/api/v1'
Write-Host 'Swagger: http://127.0.0.1:3000/api/docs'
