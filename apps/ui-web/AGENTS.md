# `@travelme/ui-web` — Agent Guide

Web 前端基于 **React 19 + TypeScript + Vite 6 + Tailwind CSS v4 + Lucide React**。共享业务逻辑（API、WebSocket、Hooks、格式化）已抽离至 `@travelme/client-core`；移动端 Tauri v2 壳已独立至 `apps/mobile-shell/`。

## 目录结构

- `src/App.tsx`：顶层路由/视图切换（登录页 / 行程列表 / 行程工作区）与登录态初始化。
- `src/lib/constants.ts`：前端展示常量（分类图标/文案/配色等，纯函数自 `@travelme/client-core` re-export）。
- `src/components/auth/`：登录注册与 OAuth 入口。
- `src/components/trips/`：行程列表、创建/加入弹窗、行程卡片。
- `src/components/workspace/`：行程工作区主界面、日程/费用/清单/协作 Tab、AI 抽屉与编辑弹窗。
- `src/components/ui/`：品牌图标与基础 UI 组件。
- `src/styles.css`：Tailwind CSS v4 `@import "tailwindcss"`、`@theme` 色板与字体、`@layer components` 快捷类。

## 设计系统与样式规范

**编写或修改任何 UI、组件、样式、弹窗或文案前，必须先阅读根目录 [DESIGN.md](../../DESIGN.md)（UI 工艺与「去 AI 味」规范）。**

- **以实时代码为唯一事实源**：视觉风格会随迭代演进，写样式前先查看 `src/styles.css`（Tailwind CSS v4 `@theme` 语义色板与字体、`@layer components` 快捷类、Leaflet 统一覆写），优先复用现有 Token、快捷类与 `src/components/ui/` 基础组件，不要硬编码冲突色值或另起一套平行风格。
- **避免 AI 模板味**：严禁引入背景模糊彩色光斑、低幼手写 SVG 简笔画、无意义 `Sparkles` 图标、卡片套卡片、未格式化的金额数字，以及裸露内部技术字段（如环境变量名、模型名、IANA 时区 ID）。

## 编写规范

1. **统一走 `@travelme/client-core`**：所有后端请求、WebSocket 同步、汇率与目的地照片 Hooks 集中在 `packages/client-core`，禁止在组件中裸写 `fetch('/api/...')`。
2. **类型来源于 `@travelme/shared`**：所有 DTO 与事件类型从 `@travelme/shared` 导入（使用 `import type`）。
3. **WebSocket 同步配合**：如果在后端新增了 `WsServerEvent`，必须在 `src/hooks/useTripSync.ts` 及对应工作区状态更新逻辑中处理，避免多端不同步。
4. **跨端兼容（Web + Tauri）**：
   - 接口地址依赖 `import.meta.env.VITE_API_URL`（Web 同源部署时为空字符串，Tauri 打包时指向线上域名）。
   - 注意移动端安全区与触控体验；不要假设只有桌面大屏。
   - **禁止手改 `src-tauri/gen/` 与 `src-tauri/target/`**。
5. **文案风格**：界面文案、占位符、错误提示统一使用简洁自然的简体中文。

## 验证

```bash
pnpm build:web && pnpm lint
```
