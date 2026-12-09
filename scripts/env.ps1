# 开发环境变量（dot-source 使用：. .\scripts\env.ps1）
# 作用：把打包的 node/pnpm 加进 PATH，并设定本地开发数据库连接。

$NODE_BIN = "C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\node\bin"
$PNPM_MJS = "C:\Users\Administrator\.dsh\dsh-runtimes\dsh-primary-runtime\dependencies\pnpm\bin\pnpm.mjs"
$WS = Split-Path -Parent $PSScriptRoot

# 1) node 与 pnpm 包装器
$env:PATH = "$WS\_dev\bin;$NODE_BIN;" + $env:PATH

# 2) Prisma 引擎走国内镜像，避免下载超时
$env:PRISMA_ENGINES_MIRROR = "https://registry.npmmirror.com/-/binary/prisma"

# 3) 本地 PostgreSQL（便携版，非 5432 端口避免冲突）
$env:PG_HOME = "$WS\_dev\postgres"
$env:PGDATA = "$WS\_dev\pgdata"
$env:PGPORT = "55432"
$env:PGUSER = "shiguang"
$env:PGPASSWORD = "shiguang"
$env:PGDATABASE = "shiguang"

$env:DATABASE_URL = "postgresql://shiguang:shiguang@127.0.0.1:55432/shiguang?schema=public"

# 4) 应用配置
$env:NODE_ENV = "development"
$env:API_PORT = "3000"
$env:API_PREFIX = "/api/v1"
$env:JWT_SECRET = "dev-only-secret-change-me"
$env:STORAGE_DRIVER = "local"          # local | cos
$env:STORAGE_LOCAL_DIR = "$WS\_dev\uploads"
$env:STORAGE_PUBLIC_BASE = "http://127.0.0.1:3000/static"
$env:CONTENT_SECURITY_DRIVER = "mock"  # mock | wechat | douyin
$env:ALLOW_DEV_LOGIN = "true"          # 无微信 AppID 时用的开发登录
