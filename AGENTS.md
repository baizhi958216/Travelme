# TravelMe — AI Agent Coding Guide

TravelMe 是一个面向多人协作旅行规划的全栈应用（Web + Tauri v2 桌面/移动端），采用 pnpm monorepo 架构。本文件是所有 AI Coding Agent 进入本仓库后的首要工作手册。

## 1. 仓库结构与子包指引

修改特定子包前，先阅读对应目录的 `AGENTS.md`：

```text
travelme/
├── DESIGN.md          # UI / UX 设计工艺与「去 AI 味」指南（写前端/UI 前必读）
├── packages/shared/       # @travelme/shared：Zod Schema、DTO 类型、旅行领域工具（汇率/AA 结算/预设）
│   └── AGENTS.md
├── packages/client-core/  # @travelme/client-core：零 UI 依赖的共享前端逻辑（API、WS、Hooks、格式化）
├── apps/server/           # @travelme/server：Hono API + Drizzle/PostgreSQL + WebSocket 协作 + AI 服务
│   └── AGENTS.md
├── apps/ui-web/           # @travelme/ui-web：React 19 + Vite + Tailwind CSS v4 Web 客户端
│   └── AGENTS.md
├── apps/ui-ios/           # @travelme/ui-ios：React 19 + Vite + Tailwind CSS v4 + Liquid Glass UI
├── apps/ui-android/       # @travelme/ui-android：React 19 + Vite + Tailwind CSS v4 + Material 3 Expressive
├── apps/mobile-shell/     # @travelme/mobile-shell：Tauri v2 移动端壳（分平台指向 ui-ios / ui-android）
└── docs/agent/            # 架构速查表与高频任务 Playbook
    ├── architecture.md
    └── playbooks.md
```

## 2. 常用命令

| 目的 | 命令 | 说明 |
| --- | --- | --- |
| 全量校验（交付前必跑） | `pnpm verify` | 依次执行 `pnpm build && pnpm lint` |
| 仅构建（按依赖顺序） | `pnpm build` | `shared` → `client-core` → `server` → `ui-web` |
| 仅构建共享包 | `pnpm build:shared` | **修改 `packages/shared` 后必须先运行** |
| 仅构建前端核心包 | `pnpm build:client-core` | **修改 `packages/client-core` 后必须先运行** |
| Lint 检查 / 自动修复 | `pnpm lint` / `pnpm lint:fix` | 使用 `@antfu/eslint-config`（ESLint 9） |
| 本地开发（后端） | `pnpm dev:server` | `tsx watch src/index.ts`（默认端口 `3001`） |
| 本地开发（前端） | `pnpm dev:web`（别名 `pnpm dev:client`） | Vite 开发服务器（端口 `5173`，代理 `/api` 与 `/ws` 到 `3001`） |
| Docker 本地启动 | `pnpm docker:up` / `pnpm docker:down` | 启动 PostgreSQL + 单容器应用 |
| 移动端打包 | `pnpm build:ios` / `pnpm build:android` | Tauri v2 打包，注入线上 `VITE_API_URL` |

## 3. 核心架构与数据流

- **契约先行（Schema-first）**：所有请求体 Zod Schema、DTO 类型、WebSocket 事件类型统一定义在 `packages/shared`。禁止在 `server` 或 `client` 中各自重复声明接口类型。
- **后端分层**：`Hono` 路由（`apps/server/src/routes/*`）→ 认证与权限中间件（`requireAuth` / `getTripRole` / `canEditRole`）→ `Drizzle ORM` + `PostgreSQL` → `lib/mappers.ts` 转 DTO → `collabHub.broadcast()` 实时广播。
- **前端分层**：`packages/client-core` 统一封装 `api.ts`（`fetch`、Token 注入、离线缓存）、`useTripSync.ts`（WebSocket 实时同步）、汇率/目的地照片 Hooks 与纯格式化函数；`apps/ui-web` 专注 Web UI 渲染，样式统一使用 **Tailwind CSS v4**（`src/styles.css` `@theme` 与 `@layer components`），并**严格遵循 [DESIGN.md](DESIGN.md) 的设计工艺规范**。
- **详细表结构、路由清单、WS 事件与环境变量**：见 [docs/agent/architecture.md](docs/agent/architecture.md)。
- **跨端改字段 / 新增 AI 能力 / 改表结构 SOP**：见 [docs/agent/playbooks.md](docs/agent/playbooks.md)。

## 4. 代码风格与规范

- **格式化与 Lint**：严格遵循根目录 `eslint.config.mjs`（`@antfu/eslint-config`，开启 `react`、`unocss`、`typescript`）：
  - 单引号、无分号、2 空格缩进、尾随逗号。
  - ESLint 已忽略 `**/*.md`、`**/dist/**`、`**/target/**`、`**/gen/**`、`apps/mobile-shell/**`。
- **TypeScript 严格模式**：全部子包均启用 `"strict": true`。禁止新增 `any`、`@ts-ignore`、`@ts-expect-error`（除非有充分注释说明）。
- **ESM 导入路径**：
  - `packages/shared`、`packages/client-core` 与 `apps/server` 使用原生 ESM 构建，**相对导入必须带 `.js` 后缀**（如 `import { db } from '../db/index.js'`）。
  - `apps/ui-web` 由 Vite 打包，按现有风格导入即可。
- **语言规范**：代码标识符与注释使用英文（或清晰简洁的中英文）；**所有面向用户的 UI 文案、Zod 校验报错、API `{ error }` 提示统一使用简体中文**。

## 5. 硬性红线（Do Not Violate）

1. **严禁提交或泄露敏感信息**：不要修改、读取打印或提交 `.env` 中的真实密钥；新增环境变量必须同步更新 `.env.example` 和 `docker-compose.yml`。
2. **严禁手改生成目录**：不要手动编辑 `**/dist/**`、`apps/mobile-shell/gen/**`、`apps/mobile-shell/target/**`。
3. **改 `packages/shared` 必须重新构建**：`server` 和 `client` 消费的是 `packages/shared/dist`，改完 shared 后若不运行 `pnpm build:shared`，类型与运行时都会滞后。
4. **数据库表结构双处同步**：本项目使用 `apps/server/src/db/schema.ts`（Drizzle 定义）+ `apps/server/src/db/index.ts` 中的 `ensureSchema()`（启动时幂等 DDL）。修改表结构时**必须两处同步更新**，且 SQL 必须幂等（`IF NOT EXISTS` / `ADD COLUMN IF NOT EXISTS`）。
5. **行程接口必须校验成员权限**：所有 `/api/trips/:id/...` 路由必须先校验 `getTripRole(tripId, user.id)`；写操作必须校验 `canEditRole(role)`。
6. **行程数据变更必须广播 WS 事件**：对行程、日程项、费用、清单的增删改操作，除落库外必须调用 `collabHub.broadcast(tripId, ...)` 通知同房间在线成员。
7. **控制改动范围**：只做与当前任务直接相关的修改；不要顺手重构无关文件或升级依赖版本。
8. **文档随代码同步更新（Keep Docs in Sync）**：凡改动涉及架构、接口、表结构、命令、目录、环境变量或视觉体系，**必须在同一次任务中及时更新对应文档**，避免过时文档误导后续 Agent：
   - `docs/agent/architecture.md`：表结构、REST 路由、WS 协议、环境变量或运行时拓扑变更时同步更新。
   - `docs/agent/playbooks.md`：高频开发流程、跨端 SOP 或排查步骤变更时同步更新。
   - 根目录 `AGENTS.md` 及对应子包 `AGENTS.md`：目录结构、常用命令、核心约定或硬性规范变更时同步更新。
   - `DESIGN.md`：视觉方向改版、核心 Token/字体/组件体系调整，或沉淀新的「去 AI 味」准则时同步更新。

## 6. 任务交付前自检清单

在向用户报告完成之前，必须确认：

- [ ] 如修改了 `packages/shared`，已执行 `pnpm build:shared`。
- [ ] 已运行 `pnpm verify`（即 `pnpm build && pnpm lint`）且退出码为 `0`；如有格式问题可运行 `pnpm lint:fix` 后复检。
- [ ] 如新增了环境变量，已同步更新 `.env.example` 与 `docker-compose.yml`。
- [ ] 如修改了数据库表结构，已确认 `schema.ts` 与 `ensureSchema()` 一致且对已有数据库幂等。
- [ ] 如修改了前端 UI/样式/文案，已对照 [DESIGN.md](DESIGN.md) 完成「去 AI 味」自检。
- [ ] 如改动影响了架构、路由、表结构、命令、目录或视觉体系，已同步更新 `docs/agent/*`、`AGENTS.md`（含子包）与 `DESIGN.md`。
- [ ] 在最终回复中清晰列出：修改的文件、验证命令及结果、以及任何未覆盖或需要用户手动操作的步骤（如重启 Docker / 配置密钥）。
