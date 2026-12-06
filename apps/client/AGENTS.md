# `@travelme/client` — Agent Guide

前端基于 **React 19 + TypeScript + Vite 6 + UnoCSS + Lucide React**，并可通过 **Tauri v2**（`src-tauri/`）打包为桌面与 iOS / Android 应用。

## 目录结构

- `src/App.tsx`：顶层路由/视图切换（登录页 / 行程列表 / 行程工作区）与登录态初始化。
- `src/lib/api.ts`：统一 HTTP 请求封装、Token 读写、OAuth/WS URL 构造与 `localStorage` 离线缓存回退。
- `src/lib/constants.ts`：前端展示常量（分类图标/文案/配色等）。
- `src/hooks/useTripSync.ts`：行程 WebSocket 连接、心跳重连、在线成员（presence）与增量事件同步。
- `src/components/auth/`：登录注册与 OAuth 入口。
- `src/components/trips/`：行程列表、创建/加入弹窗、行程卡片。
- `src/components/workspace/`：行程工作区主界面、日程/费用/清单/协作 Tab、AI 抽屉与编辑弹窗。
- `src/components/ui/`：品牌图标与插画组件。
- `uno.config.ts`：UnoCSS 主题色板与快捷类定义。
- `src-tauri/`：Tauri v2 原生壳配置（Rust 代码在 `src-tauri/src/`）。

## 设计系统与样式规范

TravelMe 采用温暖柔和的纸感插画风（奶油底色 + 圆角卡片 + 莫兰迪自然色系）。编写 UI 时优先复用 `uno.config.ts` 中已定义的语义 Token 与快捷类，避免随意引入刺眼色值或原生未样式化控件：

- **背景与文字色**：`bg-canvas` (`#FAF8F5`)、`bg-surface` (`#FFFFFF`)、`bg-cream` (`#F4EFE7`)、`border-border` (`#EAE3D8`)、`text-ink` (`#2D2A26`)、`text-muted` (`#7B746A`)。
- **主题强调色**（均含 `DEFAULT` / `soft` / `dark`）：`sage`（主操作绿）、`sky`、`apricot`、`sakura`、`lavender`。
- **内置快捷类**：`card-soft`、`btn-primary`、`btn-secondary`、`input-soft`。

## 编写规范

1. **统一走 `api.ts`**：所有后端请求集中在 `src/lib/api.ts` 定义，禁止在组件中裸写 `fetch('/api/...')`；保持离线缓存读写逻辑一致。
2. **类型来源于 `@travelme/shared`**：所有 DTO 与事件类型从 `@travelme/shared` 导入（使用 `import type`）。
3. **WebSocket 同步配合**：如果在后端新增了 `WsServerEvent`，必须在 `src/hooks/useTripSync.ts` 及对应工作区状态更新逻辑中处理，避免多端不同步。
4. **跨端兼容（Web + Tauri）**：
   - 接口地址依赖 `import.meta.env.VITE_API_URL`（Web 同源部署时为空字符串，Tauri 打包时指向线上域名）。
   - 注意移动端安全区与触控体验；不要假设只有桌面大屏。
   - **禁止手改 `src-tauri/gen/` 与 `src-tauri/target/`**。
5. **文案风格**：界面文案、占位符、错误提示统一使用简洁自然的简体中文。

## 验证

```bash
pnpm build:client && pnpm lint
```
