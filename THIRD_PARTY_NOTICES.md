# 第三方组件与许可说明（Third-Party Notices）

本仓库直接依赖以下第三方软件包，均通过 npm 本地安装，不引入外部 CDN 或在线资源；产品打包或再分发时请保留相应许可声明。具体版本以 `package.json` 与 `pnpm-lock.yaml` 为准，完整许可文本随对应 npm 包分发。

| 组件 | 用途 | 许可 |
|---|---|---|
| Vue 3 / Vue Router / Pinia | 前端框架、路由与状态管理 | MIT |
| Element Plus | 基础 UI 组件 | MIT |
| `@worm-print-platform/core` | 设计令牌与基础样式（本地打包复用；未使用其在线服务） | MIT |
| `jsbarcode` | 一维条码本地 SVG 渲染 | MIT |
| `qrcode` | 二维码本地渲染 | MIT |
| Vite / `@vitejs/plugin-vue` / TypeScript / `vue-tsc` | 开发与构建工具链（仅开发依赖） | MIT / Apache-2.0 |
| Vitest | 单元测试运行器（仅开发依赖） | MIT |

说明：

- 本清单覆盖仓库直接依赖；完整许可文本随对应 npm 包分发。
- 若后续新增或替换依赖，请同步更新本文件与 `README.md`。
