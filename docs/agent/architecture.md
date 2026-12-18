# TravelMe Architecture Reference (For AI Agents)

本文件提供 TravelMe 的高密度架构速查，帮助 Agent 快速定位代码而不必全仓盲搜。

## 1. 运行时拓扑

```text
[Web Browser / Tauri Desktop & Mobile]
        │  HTTP (Bearer JWT) + WebSocket (/ws/trips/:tripId?token=...)
        ▼
[Hono Server (Node 22, :3001)] ──► [OpenAI-compatible LLM API]
   │  ├── Static SPA (PUBLIC_DIR=/app/public in Docker)
   │  └── In-memory CollaborationHub (room per tripId)
   ▼
[PostgreSQL 16]
```

本地开发时，Vite（`:5173`）自动将 `/api` 和 `/ws` 反向代理至 `http://localhost:3001`。
生产环境支持单容器部署（`Dockerfile` 将 `apps/client/dist` 拷贝到 `/app/public`），外部可通过 `docker-compose.prod.yml` 的 `--profile tunnel`（Cloudflare Tunnel，仅生产服务器启用）或 `--profile caddy`（Caddy 自动 HTTPS）暴露。
CI/CD 使用 GitHub Actions（`.github/workflows/ci.yml` 校验 PR，`.github/workflows/deploy.yml` 在推送/合并到 `main` 后校验、构建并推送 GHCR 镜像，通过 SSH 配合 `docker-compose.prod.yml` 与 `--profile tunnel` 部署到服务器）。

## 2. 数据库表结构（PostgreSQL / Drizzle）

定义位置：`apps/server/src/db/schema.ts` 与 `apps/server/src/db/index.ts` (`ensureSchema`)。

| 表名 | 关键字段与用途 |
| --- | --- |
| `users` | `id`, `email`(unique), `name`, `password_hash`, `avatar_color`, `avatar_url`, `created_at` |
| `media` | `id`, `owner_id` → `users.id`, `mime_type`, `data`(BYTEA), `size`, `created_at`（存储裁剪上传的头像与行程封面图） |
| `oauth_accounts` | 联合主键 `(provider, provider_user_id)` → `user_id`（支持 GitHub / Google / Apple） |
| `trips` | `id`, `title`, `destination`, `country_code`, `scope`, `start_date`, `end_date`, `base_currency`, `timezone`, `cover_theme`, `cover_url`, `invite_code`(unique), `notes`（对外简介/邀请预览）, `memo`（仅成员可见的行前备忘与住宿）, `created_by` |
| `trip_members` | 联合主键 `(trip_id, user_id)`，`role` (`owner` / `editor` / `viewer`) |
| `itinerary_items` | `id`, `trip_id`, `day_index`, `sort_order`, `title`, `category`, `start_time`, `end_time`, `timezone`, `location_name`, `address`, `lat`, `lng`, `booking_ref`, `cost_estimate`, `currency`, `notes`, `updated_by` |
| `expenses` | `id`, `trip_id`, `title`, `amount`, `currency`, `exchange_rate`, `base_amount`, `category`, `paid_by_user_id`, `split_user_ids`(JSONB), `spent_at`, `notes` |
| `checklists` | `id`, `trip_id`, `title`, `category`, `assignee_user_id`, `is_done`, `updated_at` |

## 3. REST API 路由总览

挂载入口：`apps/server/src/index.ts`

| 路径前缀 | 源码文件 | 认证要求 | 说明 |
| --- | --- | --- | --- |
| `GET /api/health` | `src/index.ts` | 公开 | 健康检查 |
| `/api/auth/*` | `src/routes/auth.ts` | 部分公开 | 注册、登录、`GET/PATCH /me`（资料查询与修改）、OAuth providers 与回调 |
| `/api/ai/status` | `src/routes/ai.ts` (`aiPublicRoutes`) | 公开 | 返回 AI 是否启用及当前模型名 |
| `/api/map/*` | `src/routes/map.ts` | `requireAuth` | 地点搜索（Nominatim + Photon）、OSRM 路线规划、实时汇率 (`/rates`)、动态目的地元数据 (`/destination-meta`) 与动态风景封面图 (`/destination-photo`) |
| `/api/media/*` | `src/routes/media.ts` | `POST` 需鉴权 / `GET` 公开 | 上传裁剪后图片（base64 JPG/PNG/WebP，≤2MB，落库 `media` 表）并返回不可变缓存地址 `/api/media/:id` |
| `/api/trips/*` | `src/routes/trips.ts` | 部分公开 / `requireAuth` | `GET /invite/:code` 公开返回邀请预览（供扫码/链接弹窗展示，可选鉴权计算 `isMember`）；其余为行程 CRUD（列表含真实 `memberPreviews` 预览）、通过邀请码加入、成员管理 |
| `/api/trips/:id/items/*` | `src/routes/items.ts` | `requireAuth` + 角色 | 日程项 CRUD、`/reorder` 批量重排 |
| `/api/trips/:id/expenses/*` | `src/routes/expenses.ts` | `requireAuth` + 角色 | 费用 CRUD（含汇率换算与 AA 分摊） |
| `/api/trips/:id/checklists/*` | `src/routes/checklists.ts` | `requireAuth` + 角色 | 清单 CRUD 与勾选状态切换 |
| `/api/trips/:id/ai/*` | `src/routes/ai.ts` (`tripAiRoutes`) | `requireAuth` + 角色 + 限流 | `generate-itinerary`、`parse-booking`、`chat` |

## 4. WebSocket 实时协作协议

- **连接端点**：`/ws/trips/:tripId?token=<JWT>`
- **鉴权**：连接建立时校验 Token 与 `getTripRole(tripId, user.id)`，不通过则 `ws.close(1008, 'Unauthorized')`。
- **客户端上行消息**：
  - `{ type: 'ping' }` → 服务端回复 `{ type: 'pong' }`
  - `{ type: 'tab', tab: string }` → 更新该成员当前所在 Tab 并广播 `presence`
- **服务端下行事件**：统一定义在 `packages/shared/src/schemas.ts` 的 `WsServerEvent` 中（包含 `presence` 以及各类资源 `*_created` / `*_updated` / `*_deleted` / `items_reordered` 等事件）。

## 5. 环境变量速查

完整模板见根目录 `.env.example`：

- **基础**：`DATABASE_URL`、`PORT`（默认 `3001`）、`JWT_SECRET`、`APP_PUBLIC_URL`、`PUBLIC_DIR`
- **客户端**：`VITE_API_URL`（Web 同源可留空，Tauri 移动端/桌面端需指向线上 API 域名）
- **OAuth**：`GITHUB_CLIENT_ID/SECRET`、`GOOGLE_CLIENT_ID/SECRET`、`APPLE_CLIENT_ID/TEAM_ID/KEY_ID/PRIVATE_KEY`
- **AI**：`AI_BASE_URL`（OpenAI-compatible）、`AI_API_KEY`、`AI_MODEL`
- **地图与配图（可选）**：`VITE_GOOGLE_MAPS_API_KEY`、`UNSPLASH_ACCESS_KEY`（未配置时自动使用 OSM/Wikimedia 免费接口）
- **部署**：`CLOUDFLARE_TUNNEL_TOKEN`、`POSTGRES_USER/PASSWORD/DB`
