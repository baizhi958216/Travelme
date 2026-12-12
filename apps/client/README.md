# `@travelme/client`

TravelMe 的前端与跨端客户端，基于 **React 19 + Vite 6 + UnoCSS + Ant Design v6**，并通过 **Tauri v2** 支持桌面端与 iOS / Android 打包。

> 返回主项目：[README](../../README.md)

## 本地开发

请先在仓库根目录完成 `pnpm install`、`pnpm build:shared`，并启动后端服务（默认 `:3001`）：

```bash
# 仓库根目录
pnpm dev:client

# 或当前目录
pnpm dev
```

开发服务器默认运行在 <http://localhost:5173>，自动将 `/api` 与 `/ws` 代理至 `http://localhost:3001`。

## 环境变量

直接读取仓库根目录的 `.env`：

| 变量名 | 说明 |
| --- | --- |
| `VITE_API_URL` | 后端接口地址。Web 同源部署或本地开发留空即可；Tauri 打包时需指向线上域名。 |
| `VITE_GOOGLE_MAPS_API_KEY` | 可选。配置后启用 Google Maps 与 Places 地点联想，留空自动回退至 Leaflet + OpenStreetMap。 |

## 构建与打包

```bash
# Web 生产构建（输出至 dist/）
pnpm build:client

# Tauri 桌面端开发 / 打包
pnpm --filter @travelme/client tauri dev
pnpm --filter @travelme/client tauri build

# Tauri 移动端打包（需配置对应平台工具链）
pnpm build:ios
pnpm build:android
```
