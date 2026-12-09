# Local dev PostgreSQL: extract portable build -> initdb -> start -> create role/db
# Idempotent: safe to run repeatedly
$ErrorActionPreference = 'Stop'

$WS    = 'C:\Users\Administrator\Documents\deepseek-harness\default-workspace'
$dev   = Join-Path $WS '_dev'
$zip   = Join-Path $dev 'pg.zip'
$pgRoot  = Join-Path $dev 'pgsql'
$data  = Join-Path $dev 'pgdata'
$port  = 55432
$pgbin = Join-Path $pgRoot 'bin'

if (-not (Test-Path (Join-Path $pgbin 'pg_ctl.exe'))) {
  Write-Host "[1/4] extracting $zip ..."
  Push-Location $dev
  tar -xf $zip
  Pop-Location
  if (-not (Test-Path (Join-Path $pgbin 'pg_ctl.exe'))) { throw "pg_ctl.exe not found under $pgbin" }
} else {
  Write-Host "[1/4] postgres binaries already present"
}

if (-not (Test-Path (Join-Path $data 'PG_VERSION'))) {
  Write-Host "[2/4] initdb ..."
  & (Join-Path $pgbin 'initdb.exe') -D $data -U postgres -A trust --encoding=UTF8 --locale=C | Out-Null
  Add-Content -Path (Join-Path $data 'postgresql.conf') -Value "`n# --- shiguang dev ---`nport = $port`nlisten_addresses = '127.0.0.1'`n"
} else {
  Write-Host "[2/4] data dir already initialized"
}

$running = $false
& (Join-Path $pgbin 'pg_ctl.exe') -D $data status 2>&1 | Out-Null
if ($LASTEXITCODE -eq 0) { $running = $true }

if (-not $running) {
  Write-Host "[3/4] starting postgres on 127.0.0.1:$port ..."
  & (Join-Path $pgbin 'pg_ctl.exe') -D $data -l (Join-Path $dev 'pg.log') -o "-p $port" start
  Start-Sleep -Seconds 3
} else {
  Write-Host "[3/4] postgres already running"
}

Write-Host "[4/4] ensuring role and database ..."
$psql = Join-Path $pgbin 'psql.exe'
$roleExists = (& $psql -h 127.0.0.1 -p $port -U postgres -d postgres -tAc "SELECT 1 FROM pg_roles WHERE rolname='shiguang'").Trim()
if ($roleExists -ne '1') {
  & $psql -h 127.0.0.1 -p $port -U postgres -d postgres -c "CREATE ROLE shiguang LOGIN PASSWORD 'shiguang' SUPERUSER"
}
$dbExists = (& $psql -h 127.0.0.1 -p $port -U postgres -d postgres -tAc "SELECT 1 FROM pg_database WHERE datname='shiguang'").Trim()
if ($dbExists -ne '1') {
  & $psql -h 127.0.0.1 -p $port -U postgres -d postgres -c "CREATE DATABASE shiguang OWNER shiguang"
}

Write-Host "done."
& $psql -h 127.0.0.1 -p $port -U shiguang -d shiguang -c "SELECT version()" | Select-Object -First 3
