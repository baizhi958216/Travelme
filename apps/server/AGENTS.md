# `@travelme/server` — Agent Guide

后端基于 **Hono + `@hono/node-server` + `@hono/node-ws` + Drizzle ORM + PostgreSQL**，同时在生产单容器模式下通过 `PUBLIC_DIR` 托管前端静态 SPA。

## 目录结构

- `src/index.ts`：Hono 应用入口、CORS、路由挂载、`/ws/trips/:tripId` WebSocket 升级、静态资源托管、启动时调用 `ensureSchema()`。
- `src/db/schema.ts`：Drizzle 表定义。
- `src/db/index.ts`：`pg.Pool`、`db` 实例与启动幂等建表函数 `ensureSchema()`。
- `src/middleware/auth.ts`：`requireAuth`、`getTripRole`、`canEditRole`。
- `src/auth.ts` / `src/oauth.ts`：JWT 签发校验、密码哈希与 GitHub/Google/Apple OAuth。
- `src/routes/*`：模块化 REST 路由（`auth`、`trips`、`items`、`expenses`、`checklists`、`ai`）。
- `src/lib/mappers.ts`：数据库行记录 → `@travelme/shared` DTO 映射函数。
- `src/ws.ts`：`collabHub` 内存房间管理、在线状态（presence）与事件广播。
- `src/ai/*`：`client.ts`（OpenAI-compatible 请求、超时、用户限流、JSON 提取）、`prompts.ts`（提示词模板）、`services.ts`（业务编排与结果清洗）。

## 必须遵守的模式

1. **相对导入带 `.js`**：所有同包相对导入使用 `.js` 扩展名（如 `import { db } from '../db/index.js'`）。
2. **统一鉴权与角色校验**：
   - 需要登录的路由组统一挂载 `route.use('*', requireAuth)`，通过 `c.get('user')` 获取当前用户。
   - 涉及 `tripId` 的接口：读操作校验 `await getTripRole(tripId, user.id)` 非空；写操作校验 `canEditRole(role)`（`owner` 或 `editor`）。
3. **统一参数校验与错误返回**：
   - 使用 `await c.req.json().catch(() => null)` 避免非法 JSON 抛异常。
   - 使用 `@travelme/shared` 的 `Schema.safeParse(body)` 校验；失败返回 `c.json({ error: parsed.error.issues[0]?.message || '参数错误' }, 400)`。
   - 错误体统一格式：`{ error: string }`（简体中文文案），HTTP 状态码语义明确（`400`/`401`/`403`/`404`/`429`/`502`）。
4. **DTO 隔离**：禁止直接将 Drizzle 原始 row（特别是含 `passwordHash` 等字段）返回给前端，必须经由 `src/lib/mappers.ts` 转换。
5. **数据库变更双处同步**：修改 `src/db/schema.ts` 时，必须同步更新 `src/db/index.ts` 的 `ensureSchema()`，且 DDL 必须幂等（使用 `CREATE TABLE IF NOT EXISTS`、`ALTER TABLE ... ADD COLUMN IF NOT EXISTS`、`CREATE INDEX IF NOT EXISTS`）。
6. **实时协作广播**：日程项、费用、清单、行程元数据的变更必须更新 `trips.updatedAt`（视业务需要）并通过 `collabHub.broadcast(tripId, ...)` 推送对应 `WsServerEvent`。
7. **AI 接口防护**：
   - 所有 trip 级 AI 接口必须先过权限校验，再调用 `checkAiRateLimit(user.id)`（超限返回 `429`）。
   - 调用大模型统一通过 `src/ai/client.ts` 的 `callChatCompletion()`，不要直接散落 `fetch`。
   - AI 返回的结构化 JSON 必须经 `extractJson()` + Zod 或显式字段清洗后再入库，防止幻觉字段污染数据库。

## 验证

```bash
pnpm build:server && pnpm lint
```
