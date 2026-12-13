<div align="center">

<img src="./logo.png" alt="TravelMe" width="88" height="88" />

# TravelMe

**多人实时协作旅行规划应用，支持 Web、桌面端与 iOS / Android**

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Hono](https://img.shields.io/badge/Hono-4-E36002?logo=hono&logoColor=white)](https://hono.dev/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)](https://www.postgresql.org/)
[![Tauri](https://img.shields.io/badge/Tauri-v2-24C8D8?logo=tauri&logoColor=white)](https://v2.tauri.app/)

[功能亮点](#功能亮点) · [Docker 部署](#docker-部署) · [本地开发](#本地开发) · [配置说明](#配置说明)

</div>

---

## 功能亮点

- **多人实时协作**：邀请码加入行程，支持 `owner` / `editor` / `viewer` 角色权限，WebSocket 实时同步改动与在线成员状态。
- **多日日程与地图**：按天规划与拖拽排序；支持 Google Maps / Places，未配置 Key 时自动回退到 OpenStreetMap + OSRM。
- **多币种记账与 AA 结算**：支持多币种记录与实时汇率换算，自动计算最少转账次数的结算方案。
- **行前清单**：按分类管理准备事项，支持指派负责人与实时勾选。
- **AI 旅行助手**：兼容任意 OpenAI 格式接口（DeepSeek / OpenAI / Gemini / Qwen / Ollama 等），支持生成行程、解析预订文本与旅行问答。
- **跨端与离线支持**：支持邮箱密码及 GitHub / Google / Apple 登录；内置本地缓存离线查看，可通过 Tauri v2 打包为桌面与移动端应用。

## Docker 部署

推荐直接使用 Docker Compose 一键部署（单容器同时托管后端 API 与前端页面）：

```bash
git clone git@github.com:baizhi958216/Travelme.git
cd Travelme

# 复制并编辑环境变量（生产环境务必修改 POSTGRES_PASSWORD 与 JWT_SECRET）
cp .env.example .env

# 构建并启动（默认访问 http://localhost:3001）
docker compose up -d --build
```

如需公网 HTTPS 访问，支持两种内置 Profile：

```bash
# 方式 A：Cloudflare Tunnel（仅生产服务器使用，免开公网端口，需配置 CLOUDFLARE_TUNNEL_TOKEN）
docker compose -f docker-compose.yml -f docker-compose.prod.yml --profile tunnel up -d --no-build

# 方式 B：Caddy 自动 HTTPS（需配置 Caddyfile 与域名解析）
docker compose --profile caddy up -d --build
```

## 本地开发

环境要求：**Node.js >= 22**、**pnpm >= 9**、**PostgreSQL 16**。

```bash
# 1. 安装依赖并准备环境变量
pnpm install
cp .env.example .env

# 2. 启动数据库（或使用本地 PostgreSQL）
docker compose up -d postgres

# 3. 首次运行先构建共享包
pnpm build:shared

# 4. 分别启动后端 (:3001) 与前端 (:5173)
pnpm dev:server
pnpm dev:client
```

启动后访问 <http://localhost:5173>（前端开发服务器会自动代理 `/api` 与 `/ws`）。

### 常用命令

```bash
pnpm build          # 全量构建
pnpm verify         # 构建 + ESLint 检查
pnpm build:ios      # Tauri iOS 打包
pnpm build:android  # Tauri Android 打包
```

## 配置说明

完整配置项与默认值见 [.env.example](./.env.example)。除数据库与 `JWT_SECRET` 外，其余集成均为可选，留空即可运行：

| 配置项 | 说明 |
| --- | --- |
| `POSTGRES_*` / `DATABASE_URL` | PostgreSQL 数据库连接 |
| `JWT_SECRET` / `APP_PUBLIC_URL` | 鉴权密钥与公网访问域名 |
| `GITHUB_*` / `GOOGLE_*` / `APPLE_*` | 第三方 OAuth 登录（可选） |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | OpenAI 兼容 AI 服务（可选） |
| `VITE_GOOGLE_MAPS_API_KEY` | Google 地图与地点联想（可选，默认使用 OSM） |
| `UNSPLASH_ACCESS_KEY` | 目的地封面图（可选，默认使用 Wikimedia） |
