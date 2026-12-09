# TravelMe — Agent Task Playbooks

本文件沉淀本仓库最高频的四类开发任务标准流程（SOP），确保跨包改动不遗漏环节。

---

## Playbook A：新增或修改全栈业务字段 / 实体

按从底层契约到上层 UI 的顺序推进：

1. **共享契约（`packages/shared`）**
   - 在 `src/schemas.ts` 更新对应的 `CreateXxxSchema`、`UpdateXxxSchema`、`XxxDTO` 及（如涉及新事件）`WsServerEvent`。
   - 执行 `pnpm build:shared`。
2. **数据库层（`apps/server/src/db/`）**
   - 在 `schema.ts` 添加/修改 Drizzle 列定义。
   - 在 `index.ts` 的 `ensureSchema()` 同步建表 SQL，并为存量库追加幂等迁移语句，例如：
     ```sql
     ALTER TABLE itinerary_items ADD COLUMN IF NOT EXISTS my_field TEXT NOT NULL DEFAULT '';
     ```
3. **映射与路由（`apps/server/src/`）**
   - 在 `lib/mappers.ts` 中将新字段映射到 DTO。
   - 在 `routes/*.ts` 中完成权限校验（`getTripRole` / `canEditRole`）、Zod 校验、写库与 `collabHub.broadcast()`。
4. **前端接口与同步（`apps/client/src/`）**
   - 在 `lib/api.ts` 更新请求参数与返回类型。
   - 如新增了 WS 事件，在 `hooks/useTripSync.ts` 与工作区状态更新逻辑中接入。
5. **前端 UI**
   - 先对照 `DESIGN.md`，在 `components/workspace/*` 或 `components/trips/*` 中更新表单弹窗与列表展示，复用 `uno.config.ts` 的实时主题 Token 与快捷类。
6. **文档同步**
   - 如新增/修改了数据表字段、REST 路由、WS 事件或环境变量，同步更新 `docs/agent/architecture.md`（以及涉及的 `AGENTS.md` / `DESIGN.md`）。
7. **全量验证**
   - 运行 `pnpm verify`（`pnpm build && pnpm lint`）。

---

## Playbook B：新增或修改 AI 能力

1. **契约定义**：在 `packages/shared/src/ai.ts` 添加请求/响应 Zod Schema 与 DTO，确保通过 `packages/shared/src/index.ts` 导出，并运行 `pnpm build:shared`。
2. **Prompt 与服务编排**：
   - 在 `apps/server/src/ai/prompts.ts` 编写清晰的系统提示词与输出 JSON 格式约束。
   - 在 `apps/server/src/ai/services.ts` 调用 `callChatCompletion()`（来自 `client.ts`），对结构化结果执行 `extractJson()` 并做字段清洗与默认值兜底。
3. **路由接入**：
   - 在 `apps/server/src/routes/ai.ts` 挂载接口。
   - 必须按顺序执行：角色权限校验 → `checkAiRateLimit(user.id)`（429）→ Zod 校验（400）→ 业务调用（失败返回 502 + 中文错误信息）。
   - 如果 AI 会写入行程数据，写入后同样要更新 `trips.updatedAt` 并广播 `collabHub.broadcast(tripId, ...)`（`actorName` 标注 `${user.name} (AI)`）。
4. **前端入口**：对照 `DESIGN.md`，在 `apps/client/src/lib/api.ts` 添加方法，并在 `apps/client/src/components/workspace/AiDrawer.tsx`（或相关组件）中接入加载态与自然的用户态错误提示。
5. **文档同步**：如新增 AI 路由或环境变量，同步更新 `docs/agent/architecture.md`、`.env.example` 与 `docker-compose.yml`。
6. **全量验证**：运行 `pnpm verify`。

---

## Playbook C：安全修改数据库结构

本项目未引入独立的 Drizzle Kit 迁移历史表，而是依靠服务启动时的 `ensureSchema()` 维护结构，因此必须遵守以下安全原则：

- **禁止破坏性 DDL**：不要在 `ensureSchema()` 中直接 `DROP TABLE`、`DROP COLUMN` 或无条件修改已有列类型为不兼容类型。
- **始终幂等**：所有语句必须可重复执行不报错（`IF NOT EXISTS`）。
- **兼容旧数据**：新增 `NOT NULL` 列时必须提供合理的 `DEFAULT` 值，避免存量行导致启动失败。
- **双处一致**：`apps/server/src/db/schema.ts` 的列名（snake_case）、类型、默认值与 `apps/server/src/db/index.ts` 完全对齐。

---

## Playbook D：交付前排查与验证

当改动完成或遇到构建/Lint 报错时：

1. 先检查是否改过 `packages/shared` 但忘了运行 `pnpm build:shared`。
2. 检查 `apps/server` 或 `packages/shared` 中新增的相对 `import` 是否遗漏 `.js` 扩展名。
3. 检查本次改动是否影响了架构、路由、表结构、命令、目录或视觉体系；如有，**同步更新 `docs/agent/*`、`AGENTS.md`（含子包）与 `DESIGN.md`**。
4. 运行 `pnpm lint:fix` 自动修复单引号、分号、导入排序、UnoCSS 类名排序等风格问题。
5. 运行最终闸门：
   ```bash
   pnpm verify
   ```
   确认构建与 Lint 均以退出码 `0` 通过。
