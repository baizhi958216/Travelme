# `@travelme/server`

TravelMe 的后端服务，基于 **Hono + Drizzle ORM + PostgreSQL 16 + WebSocket**，提供 REST API、多人实时协作房间、OAuth 登录与 AI 旅行助手，并支持在生产环境直接托管前端静态资源。

> 返回主项目：[README](../../README.md)

## 本地开发

请先在仓库根目录完成 `pnpm install`、`pnpm build:shared`，并确保 PostgreSQL 已启动且配置好根目录 `.env`：

```bash
# 仓库根目录
pnpm dev:server

# 或当前目录
pnpm dev
```

服务默认监听 `http://localhost:3001`，首次启动会自动初始化数据库表结构。健康检查：

```bash
curl http://localhost:3001/api/health
```

## 环境变量

完整示例见根目录 [.env.example](../../.env.example)：

| 变量名 | 说明 |
| --- | --- |
| `PORT` | 监听端口，默认 `3001` |
| `DATABASE_URL` | PostgreSQL 连接串 |
| `JWT_SECRET` | JWT 签名密钥 |
| `APP_PUBLIC_URL` | 公网访问地址，用于 OAuth 回调 |
| `PUBLIC_DIR` | 可选。设置后自动托管该目录下的前端 SPA（Docker 中为 `/app/public`） |
| `GITHUB_*` / `GOOGLE_*` / `APPLE_*` | 可选。第三方 OAuth 登录配置 |
| `AI_BASE_URL` / `AI_API_KEY` / `AI_MODEL` | 可选。OpenAI 兼容接口配置，留空时关闭 AI 功能 |
| `UNSPLASH_ACCESS_KEY` | 可选。目的地封面图，留空自动回退至 Wikimedia |

## 接口概览

| 端点 | 说明 |
| --- | --- |
| `GET /api/health` | 健康检查 |
| `/api/auth/*` | 注册、登录、`/me` 与 OAuth 回调 |
| `/api/trips/*` | 行程管理、邀请码加入与成员权限 |
| `/api/trips/:id/items/*` | 日程项增删改与排序 |
| `/api/trips/:id/expenses/*` | 多币种费用与 AA 分摊 |
| `/api/trips/:id/checklists/*` | 行前清单管理 |
| `/api/trips/:id/ai/*` | AI 行程生成、预订解析与对话 |
| `/api/map/*` | 地点搜索、路径规划、汇率与目的地配图 |
| `WS /ws/trips/:tripId?token=<JWT>` | 行程实时同步与在线成员状态 |

## 生产构建与运行

```bash
pnpm build:shared && pnpm build:server
pnpm --filter @travelme/server start
```
