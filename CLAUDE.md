# CLAUDE.md

请遵循根目录 [AGENTS.md](./AGENTS.md) 中的全部开发规范、架构约定与交付自检流程。

修改具体子包时，同时阅读对应子包的 `AGENTS.md`：
- `packages/shared/AGENTS.md`
- `apps/server/AGENTS.md`
- `apps/client/AGENTS.md`

编写或修改任何前端页面、组件、样式或 UI 文案前，**必须先阅读根目录 [DESIGN.md](./DESIGN.md)**（UI 工艺与「去 AI 味」规范）。

**文档同步原则**：若你的改动影响了架构、路由、表结构、开发命令、子包目录或视觉设计体系，**必须在本次任务内同步更新 `docs/agent/*`、`AGENTS.md`（含子包）与 `DESIGN.md`**，保持文档与代码实时一致。
