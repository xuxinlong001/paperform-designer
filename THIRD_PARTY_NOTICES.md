# 第三方组件与许可说明（Third-Party Notices）

本仓库直接依赖以下第三方软件包，均通过 npm / pnpm 本地安装与打包，**不引入外部 CDN、在线字体、在线图片或统计埋点**；产品打包或再分发时请保留相应许可声明。版本号以各 `package.json` 与 `pnpm-lock.yaml` 为准，完整许可文本随对应 npm 包分发。

| 组件 | 用途 | 使用范围 | 许可 |
|---|---|---|---|
| Vue 3 (`vue` ^3.5.13，锁定 3.5.48) | 前端框架 | 库 + Demo（peer 依赖） | MIT |
| Vue Router (`vue-router` ^4.4.5，锁定 4.6.5) | Demo 路由（hash 模式） | 仅 Demo | MIT |
| Pinia (`pinia` ^2.2.6) | 设计器状态管理 | 库 + Demo（peer 依赖） | MIT |
| Element Plus (`element-plus` ^2.8.8) | 基础 UI 组件与样式 | 库 + Demo（peer 依赖） | MIT |
| `@worm-print-platform/core` (1.7.0) | 设计令牌与基础样式（本地打包复用；未使用其在线服务） | 仅库 | MIT |
| `jsbarcode` (3.12.3) | 一维条码本地 SVG 渲染 | 仅库 | MIT |
| `qrcode` (1.5.4) | 二维码本地渲染 | 仅库 | MIT |
| Vite / `@vitejs/plugin-vue` / TypeScript / `vue-tsc` | 开发与构建工具链 | 仅开发依赖 | MIT / Apache-2.0 |
| Vitest (`vitest` ^3.0.0，锁定 3.2.7) | 单元测试运行器 | 仅开发依赖 | MIT |

说明：

- 本清单覆盖仓库直接依赖；完整许可文本随对应 npm 包分发。
- 打印功能使用浏览器本地打印窗口（`window.open` + `window.print()`），不请求任何在线打印服务。
- Demo 示例数据为合成数据，保存在浏览器 `localStorage`，不连接外部后端。
- 若后续新增或替换依赖，请同步更新本文件与 `README.md`。
