# PaperForm Designer

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](./LICENSE)
[![Vue 3](https://img.shields.io/badge/Vue-3.5-42b883.svg)](https://vuejs.org/)
[![在线演示](https://img.shields.io/badge/demo-在线体验-165dff.svg)](https://xuxinlong001.github.io/paperform-designer/)

基于 Vue 3 的通用纸张式表单设计器组件：以毫米（mm）为单位在 A4/A3 等纸张上拖拽排版，支持字段库绑定、表格、声明式联动规则、图层、撤销重做、条码/二维码与本地打印。可单独嵌入业务系统，也可通过内置 Demo 直接体验。

- **在线演示**：https://xuxinlong001.github.io/paperform-designer/
- **仓库地址**：https://github.com/xuxinlong001/paperform-designer
- 内置本地数据源（localStorage）与合成示例数据，开箱即用，无任何外部网络请求。

## 截图

模板列表（本地演示数据）：

![模板列表](docs/screenshots/01-template-list.png)

设计器主界面（画布、素材台、属性台）：

![设计器](docs/screenshots/02-designer.png)

规则 / 触发事件面板：

![规则面板](docs/screenshots/03-rules.png)

预览弹层（只读 / 书写模式切换）：

![预览中的书写模式](docs/screenshots/04-preview.png)

## 功能特性

- **纸张画布**：mm 标尺、网格与吸附、缩放/适应窗口、页面边距参考线、元素拖动与八向缩放、键盘微调。
- **控件与字段库**：单行文本、多行文本、数值、日期、选项组（单选/多选）、下拉选择、复选框、静态文本/标题/分组标题、分割线、表格、图片、条码、二维码；字段库分组树与拖拽绑定，基础表头模块可保存/重置。
- **表格**：行列增删、列宽/行高拖拽、单元格合并与拆分、单元格插入/删除、单元格绑定字段。
- **声明式规则**：`when`（eq/neq/in/empty/notEmpty/gt/gte/lt/lte、all/any）与 `then`/`else` 的 `setValue` 动作，固定点最多 10 轮。
- **预览模式**：弹层内可在“只读”与“书写”间切换；书写模式可试填字段并实时联动规则、重置预览值，关闭后丢弃试填，不污染模板；打印输出当前预览值。
- **编辑体验**：图层、撤销重做、复制/剪切/粘贴/再制、右键菜单、快捷键、JSON 查看、页面属性（纸张尺寸/方向/边距/背景）。
- **打印**：本地 `window.print()` 打印窗口，无服务端依赖。

## 快速开始

安装（`vue`、`pinia`、`element-plus` 为 peer 依赖）：

```bash
pnpm add https://github.com/xuxinlong001/paperform-designer/releases/download/v0.1.0/paperform-designer-0.1.0.tgz vue pinia element-plus
```

> 当前未发布到 npm，通过 GitHub Release 附带的 tgz 安装；升级时把 URL 中的版本号替换为新版本即可。也可以使用本地路径引用：`pnpm add ../PaperFormDesigner/packages/designer`。

最小示例：

```vue
<script setup lang="ts">
import PaperFormDesigner, { createLocalDataSource } from 'paperform-designer'
import 'paperform-designer/style.css'

const dataSource = createLocalDataSource()
</script>

<template>
  <div style="height: 100vh">
    <PaperFormDesigner :template-id="1" :data-source="dataSource" />
  </div>
</template>
```

本地运行 Demo：

```bash
pnpm install
pnpm dev
# 打开 http://127.0.0.1:5173/
```

## 接入指南

### `PaperFormDesigner` Props

| Prop | 类型 | 默认值 | 说明 |
|---|---|---|---|
| `templateId` | `number` | 必填 | 要加载/编辑的模板 ID |
| `dataSource` | `DesignerDataSource` | `createLocalDataSource()` | 数据源；默认读写浏览器 localStorage |
| `readonly` | `boolean` | `false` | 只读模式：禁止画布/素材台/属性台编辑与保存（仍可预览、查看 JSON、重新加载） |
| `showHeader` | `boolean` | `true` | 是否渲染顶部标题栏与保存/预览等按钮 |
| `height` | `string \| number` | `'100%'` | 组件高度（数字按 px 处理），需给定高度才能撑开画布 |

### Emits

| 事件 | 参数 | 说明 |
|---|---|---|
| `loaded` | `template: TemplateRecord` | 模板加载完成 |
| `saved` | `template: TemplateRecord` | 保存成功（版本递增） |
| `error` | `message: string` | 加载/保存等错误消息 |

### 高度、Pinia 与 Element Plus

- 组件根节点样式为 `height: 100%`，请为其父容器指定高度（如 `100vh`、`calc(100vh - 48px)` 或直接传 `height`）。
- 必须安装 `pinia`（store id 为 `paperform-designer`）。若应用尚未激活 Pinia，组件挂载时会自动创建并激活一个；多设计器实例请注入各自独立的 Pinia。
- 必须安装 `element-plus`。组件按需局部引入所用组件（`ElAlert`/`ElButton`/`ElEmpty`/`ElTooltip`/`ElMessage`/`ElLoading`），无需在业务侧全局注册；`paperform-designer/style.css` 已包含 Element Plus 基础样式与主题变量。
- 内置条码/二维码使用 `jsbarcode` 与 `qrcode` 本地渲染，不依赖网络。

## 数据适配器

所有数据读写均经由 `DesignerDataSource` 接口，默认实现 `createLocalDataSource()` 将数据保存在浏览器 `localStorage`（键名 `paperform-designer:db:v1`，导出常量 `LOCAL_DATA_STORAGE_KEY`），首次使用自动写入合成示例数据（3 个分类、3 个模板：员工入职登记表、设备日常巡检记录表、客户跟进回访登记表）。

| 方法 | 签名 | 说明 |
|---|---|---|
| `listCategories` | `() => Promise<FormCategory[]>` | 表单分类列表 |
| `listTemplates` | `() => Promise<TemplateListItem[]>` | 模板列表摘要 |
| `loadTemplate` | `(templateId: number) => Promise<TemplateRecord>` | 加载模板（含 `templateJson` 与 `templateVersion`） |
| `saveTemplate` | `(payload: TemplateSavePayload) => Promise<TemplateRecord>` | 保存模板；需带 `expectedVersion` 做乐观锁 |
| `createTemplate` | `(payload: TemplateNewPayload) => Promise<TemplateRecord>` | 新建空模板（`name` + `categoryId`） |
| `deleteTemplate?` | `(templateId: number) => Promise<void>` | 删除模板（可选实现） |
| `loadFieldLibrary` | `(categoryId: number) => Promise<FieldLibrary>` | 加载分类字段库树 |
| `getCommonHeaderModule` | `() => Promise<CommonHeaderModule \| null>` | 读取已保存的基础表头模块 |
| `saveCommonHeaderModule` | `(module: CommonHeaderModule) => Promise<CommonHeaderModule>` | 保存基础表头模块 |
| `resetCommonHeaderModule` | `() => Promise<void>` | 重置基础表头模块 |

错误码（`DesignerDataError.code`，界面直接展示 `message`）：

| 错误码 | 场景 |
|---|---|
| `NOT_FOUND` | 模板 / 字段库不存在 |
| `VERSION_CONFLICT` | `expectedVersion` 与当前版本不一致（并发修改） |
| `INVALID_DATA` | 参数无效（空名称、分类无效、未配置数据源等） |
| `STORAGE_UNAVAILABLE` | 预留：自定义适配器本地存储不可用时使用 |

自定义 HTTP 适配器最小骨架：

```ts
import { DesignerDataError, type DesignerDataSource, type TemplateSavePayload } from 'paperform-designer'

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, { ...init, headers: { 'Content-Type': 'application/json' } })
  if (!res.ok) {
    const body = await res.json().catch(() => ({}))
    const code = body?.code ?? (res.status === 404 ? 'NOT_FOUND' : 'INVALID_DATA')
    throw new DesignerDataError(code, body?.message ?? `请求失败（${res.status}）`)
  }
  return res.json() as Promise<T>
}

export const httpDataSource: DesignerDataSource = {
  listCategories: () => request('/api/form-categories'),
  listTemplates: () => request('/api/form-templates'),
  loadTemplate: (templateId) => request(`/api/form-templates/${templateId}`),
  saveTemplate: (payload: TemplateSavePayload) =>
    request(`/api/form-templates/${payload.templateId}`, {
      method: 'PUT',
      body: JSON.stringify(payload)
    }),
  createTemplate: (payload) =>
    request('/api/form-templates', { method: 'POST', body: JSON.stringify(payload) }),
  deleteTemplate: (templateId) =>
    request<void>(`/api/form-templates/${templateId}`, { method: 'DELETE' }),
  loadFieldLibrary: (categoryId) => request(`/api/field-libraries/${categoryId}`),
  getCommonHeaderModule: () => request('/api/common-header'),
  saveCommonHeaderModule: (module) =>
    request('/api/common-header', { method: 'PUT', body: JSON.stringify(module) }),
  resetCommonHeaderModule: () =>
    request<void>('/api/common-header', { method: 'DELETE' })
}
```

> 注：组件本身不发起任何网络请求；如需服务端持久化，由你提供的适配器自行处理鉴权与接口路径。

## 模板 JSON 结构

```jsonc
{
  "schemaVersion": 1,
  "templateId": 1,             // 可选，保存时由数据源回填
  "categoryId": 1,             // 可选，表单分类 ID
  "name": "员工入职登记表",
  "page": {
    "widthMm": 210, "heightMm": 297,
    "paperSize": "A4", "orientation": "portrait",
    "margins": { "top": 15, "right": 15, "bottom": 15, "left": 15 },
    "background": "#ffffff"
  },
  "elements": [                // 画布元素，坐标与宽高单位均为 mm
    {
      "id": "text_title", "type": "text", "x": 15, "y": 13, "w": 180, "h": 11,
      "text": "员工入职登记表",
      "style": { "fontFamily": "宋体", "fontSizePt": 18, "fontWeight": "bold", "textAlign": "center" }
    },
    {
      "id": "table_form", "type": "field", "field": "onboardingForm", "fieldType": "table",
      "x": 15, "y": 26, "w": 180, "h": 256,
      "style": { "fontFamily": "宋体", "fontSizePt": 10.5 }
    }
  ],
  "fields": {                  // 字段定义，键为字段名
    "onboardingForm": {        // 整张表单布局：12 列 × 20 行，单元格可合并、绑定字段或留作填写区
      "name": "onboardingForm", "describe": "员工入职登记表",
      "controlType": "table", "widget": "table", "editable": true,
      "rows": 20, "cols": 12,
      "colWidths": [15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15, 15],
      "rowHeights": [12, 12, 12, 12, 12, 12, 12, 12, 12.5, 12.5, 12.5, 12.5, 12, 12.5, 12.5, 12.5, 13, 13, 13, 21.5],
      "cells": [
        { "row": 0, "col": 0, "text": "姓名", "readonly": true, "textAlign": "center", "verticalAlign": "middle" },
        {
          "row": 0, "col": 1, "colSpan": 3,
          "controls": [{ "field": "employeeName", "widget": "text", "controlType": "text" }]
        },
        { "row": 0, "col": 10, "rowSpan": 4, "colSpan": 2, "text": "贴照片", "readonly": true, "textAlign": "center", "verticalAlign": "middle" }
      ],
      "bindings": [{ "row": 0, "col": 1, "colSpan": 3, "field": "employeeName", "code": "employeeName" }]
    },
    "employeeName": {
      "name": "employeeName", "fieldId": 110, "describe": "姓名",
      "controlType": "text", "widget": "text", "editable": true, "required": true
    },
    "languages": {
      "name": "languages", "fieldId": 125, "describe": "语言能力",
      "controlType": "checkGroup", "widget": "checkGroup",
      "bindLabel": "国语|英语|日语|粤语|其它", "codes": ["mandarin", "english", "japanese", "cantonese", "other"],
      "checkGroupNumber": 5, "checkMultiple": true, "editable": true
    }
  },
  "logic": {
    "rules": [
      {
        "id": "referralRule", "name": "经人介绍渠道提示", "enabled": true,
        "when": { "field": "channel", "op": "eq", "value": "referral" },
        "then": [{ "action": "setValue", "field": "referrer", "value": "请填写介绍人" }]
      }
    ]
  }
}
```

- `elements[].type`：`text`（静态文本/标题/分组标题）、`field`（绑定 `fields` 中的字段）、`divider`（分割线）。
- 控件类型 `field.controlType`：`text`、`textarea`、`number`、`date`、`select`、`check`、`checkbox`、`checkGroup`、`table`、`image`、`barcode`、`qrcode`；`widget` 描述外观（如单行/多行/下拉）。
- 表格字段通过 `cols`/`cells`/`bindings`/`colWidths`/`rowHeights` 描述结构并可在单元格内绑定其他字段；内置 3 个示例模板均以整表表格还原纸质表单（合并单元格 + 单元格绑定字段）。
- 单元格 `readonly: true` 表示静态文字；不设 `controls` 且非只读的单元格在书写模式下作为可填写的空白单元格（如工作经历、巡检结果等手写区域）。

## 目录结构

```text
PaperFormDesigner/
├─ packages/designer/            # 库源码与发布产物
│  ├─ src/
│  │  ├─ PaperFormDesigner.vue   # 对外主组件
│  │  ├─ index.ts                # 库入口（组件、数据源、类型与工具导出）
│  │  ├─ model/                  # 模板类型与规则计算引擎
│  │  ├─ data/                   # DesignerDataSource 接口、本地数据源与种子数据
│  │  ├─ stores/                 # Pinia store（paperform-designer）
│  │  ├─ composables/            # 画布、字段、图层、表格、预览等组合式逻辑
│  │  ├─ components/             # 头部、工具条、素材台、属性台、纸张、预览弹层等
│  │  ├─ utils/                  # 打印、页面、布局、字段库、基础表头等工具
│  │  └─ styles/                 # 样式入口与设计令牌
│  └─ dist/                      # 构建产物（ESM + CSS + d.ts）
├─ apps/demo/                    # 体验 Demo（模板列表 + 设计器页，hash 路由）
├─ docs/screenshots/             # README 截图
├─ scripts/                      # 无头 Edge 冒烟与截图脚本（CDP）
└─ .github/workflows/            # GitHub Pages 自动部署
```

## 开发与构建

```bash
pnpm install            # 安装依赖
pnpm dev                # 启动 Demo 开发服务（127.0.0.1:5173）
pnpm typecheck          # 全量类型检查
pnpm build              # 全量构建（库 + Demo）
pnpm test               # 单元测试（Vitest）
pnpm --filter paperform-designer build   # 仅构建库，产出 dist/paperform-designer.js / .css / types
```

无头浏览器验证（需要本机 Edge 或 Chrome，可用 `EDGE_PATH` 指定可执行文件）：

```bash
pnpm --filter paperform-designer-demo preview   # 终端 A：启动预览（127.0.0.1:4173）
pnpm smoke                                      # 终端 B：冒烟测试
pnpm screenshots                                # 终端 B：重新生成 docs/screenshots/*.png
```

## 已知限制

- 打印依赖浏览器打印窗口（`window.open` + `window.print()`），不同浏览器/打印机的页边距与分页行为可能有差异；弹窗被拦截时回退 `window.print()`。
- 规则引擎仅在浏览器端即时计算，用于预览联动；不提供服务端规则校验或权限控制。
- 当前一次只编辑一个模板；预览弹层中的书写试填仅用于演示与规则验证，关闭后丢弃，不保存为业务数据。
- Demo 的模板与字段库数据保存在浏览器 localStorage，清空站点数据或点击“重置演示数据”会恢复为内置合成示例数据。
- `paperform-designer` 尚未发布到 npm，需通过本地路径或源码方式引用。
- 仅面向现代浏览器（ES2022 + ESM），未适配 IE。

## 许可

本项目基于 [MIT License](./LICENSE) 开源。

仓库不引入外部 CDN、在线字体或统计埋点。
