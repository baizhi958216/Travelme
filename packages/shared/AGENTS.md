# `@travelme/shared` — Agent Guide

本包是前后端共享的单一事实来源（Single Source of Truth），仅依赖 `zod`，不引入任何 Node 专属或浏览器专属 API。

## 文件职责

- `src/schemas.ts`：核心业务 Zod 校验 Schema、枚举类型、DTO 接口、`WsServerEvent` 联合类型。
- `src/ai.ts`：AI 相关请求/响应 Zod Schema 与 DTO（如 `AiStatusDTO`、`AiGenerateItinerarySchema`、`AiParseBookingSchema`、`AiChatSchema`）。
- `src/travel.ts`：纯函数旅行领域工具（`CURRENCIES`、汇率换算 `getExchangeRate`、AA 最少转账结算 `calculateSettlements`、`DESTINATION_PRESETS`、日期工具等）。
- `src/index.ts`：统一聚合导出。

## 编写规范

1. **ESM 后缀**：`src/index.ts` 及包内相对导入必须带 `.js` 扩展名（例如 `export * from './schemas.js'`）。
2. **命名约定**：
   - Zod 请求校验器：`CreateXxxSchema` / `UpdateXxxSchema` / `AiXxxSchema`
   - 返回给前端的数据结构：`XxxDTO`（日期时间字段统一为 ISO 字符串 `string`，而非 `Date`）
   - 实时事件：统一追加到 `WsServerEvent` 判别联合类型中（含 `type` 字段）
3. **错误提示**：Zod 的自定义校验文案使用简体中文（供后端直接透传 `parsed.error.issues[0]?.message` 给前端）。
4. **纯函数与零副作用**：`src/travel.ts` 中的计算逻辑保持纯函数、无全局可变状态，便于前后端共用。

## 修改后必做

```bash
pnpm build:shared
```

`apps/server` 与 `apps/client` 通过 `exports` 读取 `./dist/index.js` 和 `./dist/index.d.ts`。未重新构建前，下游看不到最新类型和 Schema。
