# TravelMe — 消费级旅行美学与 UI/UX 设计指南 (`DESIGN.md`)

> **AI Agent 必读**：在编写或修改任何前端页面、弹窗、组件、样式、空状态或文案前，**必须先阅读本文件**。
>
> **活文档约定（Living Document）**：本文件定义了 TravelMe 的**消费级旅行美学方向**与**不可妥协的工程/体验底线**。具体的颜色、字体、圆角与快捷类以 `apps/client/uno.config.ts` 和 `apps/client/src/styles.css` 为唯一事实源。

---

## 一、设计理念：拒绝“廉价模板”，但拥抱“高级消费级美感”

好的设计不是为了“去 AI 味”而把界面做成冷冰冰的 B2B 表单后台。旅行产品天然需要**憧憬感、温度、呼吸感与精致的触觉层次**。我们要避免的是廉价堆砌，而不是放弃美感：

- **我们要拒绝的（廉价工程/模板味）**：
  - 脏乱失控的霓虹配色、满屏无层次的杂色块、廉价手绘简笔画；
  - 卡片套卡片的视觉套娃、把文字/按钮杂乱糊在低高度图片上导致遮挡；
  - 把 IANA 时区 ID、模型名、环境变量等工程师内部字段直接暴露给用户；
  - 数字不格式化不对齐、移动端挤压断行或底部安全区裁切。
- **我们要拥抱的（高级消费级旅行美学）**：
  - **现代极简无衬线排版**：全局统一采用现代无衬线字体（`Plus Jakarta Sans` + `Inter` + 苹方 / 思源黑体系统回退），通过字重对比（`font-bold` / `font-semibold` 与正文 `font-normal`）、标题收紧字距（`-0.015em` 到 `-0.03em`）以及 `tabular-nums` 数据对齐建立高级消费级质感，避免宋体/衬线混搭与超大中文字体加载闪烁。
  - **大圆角与空气感投影**：用有节奏的大圆角（卡片 `24px–28px`、行程行 `20px`、按钮与标签 `rounded-full` 胶囊、圆形图标钮）和**柔和低透明度的空气投影**取代满屏僵硬的 `8px` 方框与死板 `1px` 灰线。
  - **摄影即主角（Photo-First）**：大画幅实景摄影、优雅弧面/叠层过渡、不对称画廊拼贴、照片上克制的微玻璃态控件（`backdrop-blur-md`），让用户一打开就想去旅行。
  - **轻盈的悬浮导航与 AI 体验**：移动端采用深炭黑**悬浮胶囊 Dock**；AI 行程助手不是冰冷的工单按钮，而是带极淡晴空微光描边的**自然对话式 AI 入口条**与嵌入行程流的克制建议卡。

---

## 二、六大核心设计原则

### 1. 色彩与光影层次（Airy Canvas + Elevated White）
- **画布与表面**：清透极浅灰白画布（`#F5F6F8`）配顶部极淡晴空空气氛围，纯白卡片（`#FFFFFF`）借细腻柔和投影浮于画布之上。
- **主次对比**：深炭黑（`#141518`）承担主操作按钮、激活态胶囊与悬浮 Dock；晴空蓝（`#0EA5E9` / 浅蓝微光描边）克制地用于 AI 交互入口与关键引导；语义色仅用于真实状态。
- **危险操作克制**：删除、移除、退出等默认保持低调，仅在悬停或二次确认时显露警示色。

### 2. 圆角与空间韵律（Generous Radii & Breathing Room）
- 保持明确的圆角层级：外层画廊大卡 `rounded-[24px]` / `rounded-[28px]` → 内嵌卡片/日程条 `rounded-[18px]`–`rounded-[20px]` → 主操作按钮、筛选 Chip、图标按钮统一 `rounded-full`。
- 留白优先于分割线；同类高频明细（账单流水、清单项）在单个优雅大圆角白卡内用柔和间距与极淡细线分隔，避免厚重套娃。

### 3. 旅行领域隐喻（Editorial Travel Craft）
- **登录与开屏**：沉浸式目的地大画幅 + 优雅弧面过渡 + 紧凑粗体无衬线大标题 + 全圆角主次按钮，建立品牌第一印象。
- **行程列表**：画廊感大图卡片（大圆角摄影封面、目的地徽章、出发倒计时玻璃标签、同行人叠头像）+ 顶部轻盈胶囊筛选与搜索。
- **行程路书与地图**：舒展的画廊式头部 + 像独立白条日程卡一样清晰可读的每日目录与时间轴 + 带质感标号/缩略图感的地图视图。
- **账本与清单**：大字号 `tabular-nums` 总览卡 + 一目了然的 AA 结算流向 + 轻盈直观的勾选体验。

### 4. 排版性格与数字工艺（Typography & Data Formatting）
- 全局统一现代无衬线 `font-sans`（`Plus Jakarta Sans` / `Inter` + 系统中文黑体），靠字号、字重与负字距（`tracking-[-0.02em]` / `tracking-[-0.03em]`）拉开层次。
- 所有金额、时间、天数、人数、统计指标**必须启用 `tabular-nums`**。
- 金额统一按币种规则格式化（千分位、尊重日元/韩元 0 位小数、避免符号与代码重复）。

### 5. 人话文案（Human Copywriting）
- 面向用户的文案、占位符、空状态与报错统一使用自然有温度的简体中文。
- 严禁向用户裸露 `Asia/Tokyo`、`deepseek-chat`、`AI_API_KEY` 等内部技术字段。

### 6. 移动端真实可用与交互完整度（Responsive & Tactile Craft）
- 兼顾 Web 桌面端与 Tauri 移动端（`390px` 视口），严格适配 `.safe-top` / `.safe-bottom`，给悬浮底部 Dock 留出充足底部滚动内边距（`pb-28`），避免遮挡最后一条内容。
- 所有可点击元素有明确反馈（悬停微抬升、按压微缩放、下拉箭头、加载态与禁用态）。

---

## 三、交付前自检清单

- [ ] **视觉呼吸感**：大圆角与柔和投影层级统一，没有退回满屏 `8px` 硬框。
- [ ] **排版层次**：大标题、卡片标题与核心数据使用紧字距现代无衬线与清晰字重对比，所有数字启用 `tabular-nums`。
- [ ] **摄影可读性**：叠在图片上的文字与玻璃态标签均有清晰暗角/渐变遮罩，不遮挡打架。
- [ ] **无技术字段裸奔**：无环境变量名、模型名、IANA 时区 ID 暴露。
- [ ] **移动端安全区**：`390px` 窄屏下无横向溢出、无文字挤压，悬浮 Dock 不遮挡正文。
- [ ] **文档同步**：视觉 Token 或规范有大调整时，同步更新本文件与 `uno.config.ts` / `styles.css`。

---

## 四、当前视觉方向快照（动态维护区）

- **当前基调**：融合现代消费级旅行 App 美学（清透画布 `#F5F6F8` + 极淡晴空顶部氛围 + 纯白悬浮大圆角卡片 `#FFFFFF` + 细腻空气投影 + 深炭黑主操作与悬浮胶囊 Dock `#141518` + 晴空微光 AI 入口条）。
- **核心 Token 来源**：`apps/client/uno.config.ts`（`canvas` / `surface` / `soft` / `border` / `ink` / `muted` / `subtle` / `obsidian` / `skyaccent`，以及 `d-card`、`d-row`、`d-btn-black`、`d-btn-white`、`d-icon-btn`、`d-glass-btn`、`d-pill-*`、`d-ai-bar`、`d-dock`）。
- **iOS 液态玻璃材质层**：由 `apps/client/src/lib/platform.ts` 识别 iOS/iPadOS（Web 及 Tauri WKWebView）并在 `<html>` 上注入 `tm-ios` 类；`apps/client/src/styles.css` 中 `html.tm-ios` 作用域下的零依赖 60fps CSS 液态玻璃体系会为输入框、按钮、筛选胶囊、分段切换、悬浮 Dock（亮色磨砂玻璃）、AI 入口条、弹窗/抽屉与下拉菜单启用高饱和背景虚化、高光内描边与弹性按压反馈，并自动保障输入框 `16px` 字号以防 iOS 聚焦放大。
- **字体与图标体系**：全局统一 `Plus Jakarta Sans` + `Inter` + 系统中文无衬线（`PingFang SC` / `Hiragino Sans GB` / `Noto Sans SC` / `Microsoft YaHei`），开启抗锯齿与 `optimizeLegibility`，数据全面开启 `.tabular-nums`，图标统一使用 Lucide React。
- **组件与地图体系**：UnoCSS + Lucide React + 轻量本地基础组件（`src/components/ui/Controls.tsx`、`Drawer.tsx`、`Popover.tsx`、`Feedback.tsx`、`SheetModal.tsx`，零重型第三方 UI 框架依赖）+ Leaflet / Google Maps。
