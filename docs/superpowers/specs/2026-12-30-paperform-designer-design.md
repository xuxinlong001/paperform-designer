# PaperForm Designer 设计文档

- 日期：2026-12-30
- 状态：待批准
- 来源：`D:/Projects/QcFormWeb` 设计器模块
- 目标仓库：`D:/Projects/PaperFormDesigner`（GitHub 仓库名 `paperform-designer`，公开，MIT）
- npm 包名：`paperform-designer`

## 1. 意图与背景

把 `QcFormWeb` 中能力最通用、完成度最高的**表单设计器模块**（纸张画布、拖拽控件、字段库绑定、表格编辑、规则联动、图层、撤销重做、条码/二维码、缩放/标尺/网格/吸附、页面属性、JSON 查看、打印预览）抽取成一个独立开源项目，供其他开发者直接引用：

- 作为 **Vue 3 组件库**（`PaperFormDesigner`）通过 npm / 源码引入到自己的项目；
- 作为**独立 Demo 应用**在线体验（GitHub Pages），README 提供截图与演示链接；
- 不依赖任何后端：数据层抽象为 `DesignerDataSource` 适配器，默认实现把数据存到浏览器 `localStorage`，宿主也可以传入自己的 HTTP 实现。

定位为**通用纸张式表单设计器**，不绑定医疗/质控业务：把原项目里的“质控类型 / QCElement 字段树 / 基础表头”抽象为“表单分类 / 字段库 / 基础表头（公共表头模块）”。

## 2. 目标 / 非目标 / 反目标

### 目标

1. **双形态 pnpm workspace**：`packages/designer`（可发布组件库）+ `apps/demo`（独立演示应用）。
2. **库产物可消费**：ESM + `.d.ts` + 打包 CSS；`npm pack` 产物可被其他 Vue 3 项目安装并渲染出设计器。
3. **零后端**：设计器与 Demo 的全部数据走 `DesignerDataSource`；库内置 `createLocalDataSource()`（localStorage，首次自动播种示例数据），无需任何网络请求即可完成加载、编辑、保存、新建、切换模板。
4. **领域通用化**：去除登录/RBAC/权限判断/医疗质控文案与字段命名，保留完整设计器能力与现有交互/视觉（图标优先、简短 tooltip、拖拽插入、单一入口）。**预览支持“只读 / 书写”模式切换**：书写模式下可在预览中试填字段、触发规则联动与必填高亮（仅预览态，不修改模板）。
5. **Demo 可演示**：模板列表、新建模板、打开设计器、JSON 导入/导出、删除模板、重置演示数据；内置 3 个示例模板与 3 套示例字段库。
6. **开源交付物**：README（含在线演示链接 + 实拍截图 + 快速开始 + 接入/适配器文档）、MIT LICENSE、THIRD_PARTY_NOTICES.md、GitHub Actions 自动部署 GitHub Pages、代码推送到 GitHub。
7. **可验证**：`pnpm -r typecheck`、`pnpm -r build` 通过；无头 Edge 跑通 Demo 冒烟（打开模板、拖入控件、保存、预览、规则页签、刷新后数据仍在）并产出 README 截图。

### 非目标

- 不提取运行时书写页（`RuntimeView`）、独立打印页（`PrintView`）、登录/RBAC、质控定义后台、医疗质控工作台、批量/多维/AI。
- 不提供服务端、不做服务端规则重算（设计器内保留本地试算 `calcEngine`）。
- 不兼容旧模板 JSON / 旧字段别名 / 旧控件结构。
- 不修改 `D:/Projects/QcFormWeb` 现有代码与功能（只读取复制源码）。
- 不实际发布 npm registry（保证 `npm pack` 可用，发布由维护者后续执行）。

### 反目标

- 不把 `stores/auth.ts`、`utils/permissions.ts`、`api/*`、`components/admin/*`（除 `FormDialog` 必要样式）、`components/workbench/*`、`stores/runtime.ts` 带进新仓库。
- 新仓库不保留 `Qc*`/`qcelement`/“质控/患者/医院/住院/文书/医疗”等命名与文案（`@worm-print-platform` 的 `--pd-*`/`pd-*` 上游样式名除外）。
- 不引入外链 CDN、在线字体、统计埋点；不引入新的 UI 框架或重写设计器交互。
- Demo 与 README 截图不使用任何真实患者/业务数据。

## 3. 约束

- 技术栈沿用：Vue 3.5、TypeScript 5.6、Vite 6、Pinia 2、Element Plus 2.8、`@worm-print-platform/core@1.7.0`（MIT）、`jsbarcode@3.12.3`、`qrcode@1.5.4`。
- 工具链：pnpm 10.28（已安装）、Node 24/20+、`gh` CLI（已安装）、本机 Edge 可用于无头截图/冒烟。
- 视觉与交互保持原设计器一致（`--pf-*` 令牌由 `--pd-*` 回退，沿用 worm 控件样式与 `worm-controls.css`）。
- 模板 JSON 结构保持 `{ name, page, elements, fields, logic: { rules } }`；字段绑定仅做通用化重命名（见 §5.4）。
- 打印预览改为**浏览器本地打印**（`window.print()` / 打印窗口，可另存 PDF），不调用服务端 PDF 接口。
- 库的 peer 依赖为 `vue`、`pinia`、`element-plus`；第三方渲染依赖作为普通 dependencies。
- 仓库语言：界面与 README 中文；代码标识符英文。

## 4. 方案与选择

| 方案 | 说明 | 取舍 |
|---|---|---|
| **A. pnpm workspace 双包（已选）** | `packages/designer` 库 + `apps/demo` 演示应用，数据层适配器注入，库内置 localStorage 适配器 | 边界清晰、符合“直接引用”、可发布 npm；拆分与配置工作量最大 |
| B. 单包 + demo 目录 | 同一 `package.json`，`src/` 即库源码、`demo/` 为演示入口 | 迁移快，但库/demo 依赖、tsconfig、构建耦合，发布需维护 files 白名单 |
| C. 复制精简版应用 | 拷整个 QcFormWeb 删登录/后台/工作台再补导出 | 最快出 demo，但残留耦合多，与通用开源库目标冲突 |

已选 **方案 A**；命名与定位已确认为 **PaperForm Designer**（通用纸张式表单设计器）。

## 5. 总体设计

### 5.1 仓库结构

```
paperform-designer/
├─ package.json                    # private root；scripts: dev / build / typecheck / screenshots
├─ pnpm-workspace.yaml             # packages: packages/*, apps/*
├─ tsconfig.base.json
├─ .gitignore
├─ LICENSE                         # MIT
├─ THIRD_PARTY_NOTICES.md
├─ README.md                       # 简介/在线演示/截图/快速开始/接入/适配器/目录/许可
├─ docs/
│  ├─ superpowers/specs/2026-12-30-paperform-designer-design.md
│  └─ screenshots/                 # README 截图（实拍）
├─ scripts/
│  ├─ screenshots.mjs              # 无头 Edge + CDP 实拍截图
│  └─ smoke.mjs                    # 无头 Edge + CDP 冒烟验证
├─ .github/workflows/deploy-demo.yml
├─ packages/designer/
│  ├─ package.json                 # name: paperform-designer
│  ├─ vite.config.ts               # library mode（ESM + CSS + external）
│  ├─ tsconfig.json / tsconfig.build.json
│  └─ src/
│     ├─ index.ts                  # 库导出入口（含样式副作用导入）
│     ├─ PaperFormDesigner.vue     # 由 DesignerView.vue 迁移改造
│     ├─ components/               # Designer*/ColorPicker/Field*/PfIcon/PfTip/PrintPreviewPanel/
│     │                            # RulesPanel/TableField/TemplatePaper/TruncateTip/CodeField/FormDialog
│     ├─ composables/              # useCanvasViewport/useDesignerFields/useDesignerLayers/
│     │                            # useDesignerStyleTools/useDesignerTableEditing
│     ├─ stores/designer.ts        # store id: 'paperform-designer'
│     ├─ model/                    # types.ts, calcEngine.ts
│     ├─ utils/                    # checkGroup/checkPresets/commonHeader/designerOptions/elementStyle/
│     │                            # fieldWidget/jsonCode/layout/overlayStack/page/previewValues/rules/
│     │                            # tableLayout/fieldLibrary.ts/print.ts
│     ├─ data/                     # types.ts, errors.ts, local.ts, seed.ts
│     └─ styles/                   # index.css（聚合）, paper.css, worm-controls.css, admin-base.css
└─ apps/demo/
   ├─ package.json                 # private, name: paperform-designer-demo, deps: paperform-designer workspace:*
   ├─ index.html
   ├─ vite.config.ts               # base 可配（GitHub Pages 子路径）；alias 指向库源码
   ├─ tsconfig.json
   └─ src/
      ├─ main.ts                   # createApp + Pinia + router + paperform-designer/style.css
      ├─ App.vue                   # 顶栏（品牌/返回列表/重置演示数据）+ router-view
      ├─ router.ts                 # createWebHashHistory: '/' 列表, '/designer/:templateId' 设计器
      ├─ dataSource.ts             # 共享 createLocalDataSource() 单例
      ├─ views/TemplateListView.vue
      ├─ views/DesignerPage.vue
      └─ styles/demo.css
```

### 5.2 库包与组件 API

`packages/designer/package.json`：

```json
{
  "name": "paperform-designer",
  "version": "0.1.0",
  "type": "module",
  "sideEffects": ["*.css"],
  "files": ["dist"],
  "main": "./dist/paperform-designer.js",
  "module": "./dist/paperform-designer.js",
  "types": "./dist/types/index.d.ts",
  "exports": {
    ".": { "types": "./dist/types/index.d.ts", "import": "./dist/paperform-designer.js" },
    "./style.css": "./dist/paperform-designer.css"
  },
  "peerDependencies": { "vue": "^3.5.0", "pinia": "^2.2.0", "element-plus": "^2.8.0" },
  "dependencies": {
    "@worm-print-platform/core": "1.7.0",
    "jsbarcode": "3.12.3",
    "qrcode": "1.5.4"
  }
}
```

构建脚本：`vue-tsc -p tsconfig.build.json --noEmit && vite build && vue-tsc -p tsconfig.build.json --declaration --emitDeclarationOnly --outDir dist/types`。Vite library mode：`entry: src/index.ts`、`formats: ['es']`、`fileName: 'paperform-designer'`、`cssFileName: 'paperform-designer'`；external 包含 `vue`、`pinia`、`element-plus`（及子路径）、`@worm-print-platform/core`（及子路径）、`jsbarcode`、`qrcode`。

`index.ts` 导出：

- 组件：`PaperFormDesigner`（默认导出同名 + 具名导出均可）。
- 数据层：`createLocalDataSource`、`createLocalSeedData`、`LOCAL_DATA_STORAGE_KEY`、`DesignerDataError`、`DesignerDataSource`、`LocalDataSourceOptions` 及相关数据/模板类型。
- 模型与工具：`FormTemplate`、`TemplateRecord`、`TemplateElement`、`FieldDef`、`FieldLibraryNode`、`FieldLibrary`、`FormCategory`、`TemplateListItem`、`TemplateSavePayload`、`TemplateNewPayload`、`CommonHeaderModule`、`evaluateRules`、`createDefaultLayout` 等。
- 样式副作用：`import './styles/index.css'`，由 Vite 抽出为 `dist/paperform-designer.css`。`styles/index.css` 聚合：`element-plus/dist/index.css` → `@worm-print-platform/core/styles/theme.css` → `./worm-controls.css` → `./admin-base.css` → `./paper.css`。宿主只需 `import 'paperform-designer/style.css'`。

`PaperFormDesigner` 组件：

```ts
interface Props {
  templateId: number
  dataSource?: DesignerDataSource   // 缺省 createLocalDataSource()
  readonly?: boolean               // 禁用保存/修改入口（默认 false）
  showHeader?: boolean             // 默认 true
  height?: string | number         // 默认 '100%'（宿主容器需有高度）
}
// emits: loaded(template: TemplateRecord), saved(template: TemplateRecord), error(message: string)
```

- 去掉 `useRoute`/`vue-router`、`useAuthStore`、`PERM` 判断：`templateId` 通过 prop 传入并 `watch`，变化时重新加载；`readonly` 取代 `canSave` 权限判断。
- 根节点 `.paperform-designer` 高度由 `height` 控制（原 `DesignerView.vue` 的 `height: calc(100vh - 46px)` 改为 `100%`），宿主/Demo 自行给容器高度。
- **Pinia 兼容**：挂载时若 `getActivePinia()` 为空，库内部 `createPinia()` + `setActivePinia()`；宿主已安装 Pinia 则复用。store id 改为 `'paperform-designer'`，避免与宿主 store 冲突。
- **Element Plus 兼容**：组件内显式引入用到的 `ElAlert`/`ElEmpty`/`ElButton`/`ElTooltip`/`ElLoading.directive`（模板中 `v-loading` 使用本地指令变量）与 `ElMessage`，宿主无需 `app.use(ElementPlus)`；样式已包含在 `style.css` 中。
- 数据源接入：组件在 `onMounted` / `templateId` 变化时调用 `store.configureDataSource(props.dataSource ?? defaultLocal)` 再 `store.load(templateId)`；事件透传 `store.notice`/`store.error`。

### 5.3 数据层（DesignerDataSource）

`packages/designer/src/data/types.ts`：

```ts
export interface DesignerDataSource {
  listCategories(): Promise<FormCategory[]>
  listTemplates(): Promise<TemplateListItem[]>
  loadTemplate(templateId: number): Promise<TemplateRecord>
  saveTemplate(payload: TemplateSavePayload): Promise<TemplateRecord>
  createTemplate(payload: TemplateNewPayload): Promise<TemplateRecord>
  deleteTemplate?(templateId: number): Promise<void>
  loadFieldLibrary(categoryId: number): Promise<FieldLibrary>
  getCommonHeaderModule(): Promise<CommonHeaderModule | null>
  saveCommonHeaderModule(module: CommonHeaderModule): Promise<CommonHeaderModule>
  resetCommonHeaderModule(): Promise<void>
}
```

- 错误：`DesignerDataError extends Error { code: string }`，约定错误码 `NOT_FOUND`、`VERSION_CONFLICT`、`INVALID_DATA`、`STORAGE_UNAVAILABLE`。
- store 改造：`stores/designer.ts` 不再 import `api/qcFormWeb`；新增 `dataSource: DesignerDataSource | null` 状态与 `configureDataSource(ds)` action；`load()` 调 `loadTemplate` + `loadFieldLibrary(template.categoryId)` + `getCommonHeaderModule()`；`save()` 调 `saveTemplate`（带 `expectedVersion: template.templateVersion`），成功后用返回记录刷新 `templateVersion`；`saveSelectedCommonHeader()` / `resetCommonHeaderModule()` 调对应适配器方法。
- `createLocalDataSource(options?: { storageKey?: string; storage?: Storage; seed?: boolean | LocalSeedData })`：
  - 默认 `storageKey = 'paperform-designer:db:v1'`；存储结构 `{ schemaVersion: 1, nextTemplateId, categories, fieldLibrary: Record<categoryId, FieldLibrary>, templates: Record<templateId, TemplateRecord>, commonHeaderModule: CommonHeaderModule | null }`。
  - 首次为空时写入 `seed.ts` 的示例数据（`seed: false` 可禁用；传入对象可自定义种子）。
  - 所有读写做深拷贝，避免外部修改内部状态；每次写入 `JSON.stringify` 落 localStorage；`localStorage` 不可用或写入异常时回退内存副本并继续工作（不抛错阻断演示）。
  - `saveTemplate` 校验 `expectedVersion`，不一致抛 `DesignerDataError('VERSION_CONFLICT', ...)`；成功则 `templateVersion + 1`、更新 `updatedAt`、写回 `templates`。
  - `createTemplate`：`templateId = nextTemplateId++`、`templateVersion = 1`、`templateJson = { name, categoryId, page: A4 默认, elements: [], fields: {}, logic: { rules: [] } }`（空 elements 让设计器加载时自动生成默认布局）。
  - `loadTemplate` / `loadFieldLibrary` 找不到时抛 `DesignerDataError('NOT_FOUND', ...)`；分类存在但字段库为空返回空树。
  - `deleteTemplate` 删除记录；`get/save/resetCommonHeaderModule` 读写 `commonHeaderModule`（reset 置 `null`，回退内置默认基础表头）。

### 5.4 领域通用化与重命名映射

| 原（QcFormWeb） | 新（PaperForm Designer） |
|---|---|
| `QcTypeOptionDto` / `qcTypeId` / `qcTypeCode` / `qcTypeName` | `FormCategory` / `categoryId` / `categoryCode` / `categoryName`；UI“质控类型”→“表单分类” |
| `QcElementDto` / `qcelementId` / `qcTypeId` / `QcElementListDto` | `FieldLibraryNode` / `id` / `categoryId` / `FieldLibrary`（`{ categoryId, categoryCode, categoryName, tree }`）；UI“字段来源”→“字段库” |
| `utils/qcelement.ts` | `utils/fieldLibrary.ts`：`matchFieldLibraryNode`、`findFieldForLibraryNode`、`createFieldDefFromLibraryNode`、`flattenFieldLibrary`、`collectTreeLeaves`、`QcElementTreeNode`→`FieldLibraryTreeNode` |
| `FieldDef.qcelementId`、`sysCode: QCElementID_<id>` | `FieldDef.fieldId`、`sysCode: FieldID_<id>` |
| `QcTemplate` / `TemplateDto` / `TemplateListItemDto` | `FormTemplate` / `TemplateRecord`（`{ templateId, categoryId, name, templateVersion, templateJson, updatedAt }`，去掉 `scriptJson`/`logicJson`/`checkFlag`）/ `TemplateListItem`（`{ templateId, categoryId, name, categoryCode, categoryName, templateVersion, updatedAt }`） |
| `TemplateSavePayload` / `TemplateNewPayload` | `{ templateId, categoryId, name, expectedVersion, templateJson, reason? }` / `{ name, categoryId }` |
| `QcWebApiError` / `api/http.ts` / `api/qcFormWeb.ts` | 删除；由 `DesignerDataError` 与 `DesignerDataSource` 替代 |
| `CommonHeaderModule` / “基础表头” | 保留概念与中文名；默认槽位通用化：标题行“表单名称/表单标题”，信息行槽位改为 填报人 `Filler`、部门 `Dept`、日期 `FillDate`、编号 `FormNo`（去掉 `NKPI_*`、患者/医院/住院等）；文档头分组识别保留 `isHeader`/`isCommon`/`code === 'Header'` |
| `QcIcon` / `QcTip` | `PfIcon` / `PfTip`（文件重命名） |
| CSS `qc-*` / `--qc-*` | `pf-*` / `--pf-*`（`--pf-*` 仍以 `var(--pd-*, fallback)` 定义）；`--pd-*`/`pd-*` 上游 worm 样式名保留 |
| store id `'designer'` | `'paperform-designer'` |
| 文案“质控表单/模板/患者/医院/住院/文书/医疗” | 通用化：“表单/表单模板/字段库/基础表头”；保存原因 `'设计器保存'` |

移除的代码：`stores/auth.ts`、`utils/authSession.ts`、`utils/permissions.ts`、`api/*`、`utils/print.ts` 的服务端 PDF 逻辑、`DesignerView.vue` 内 3 处权限判断、`DesignerHeader.vue` 权限判断、`PrintPreviewPanel.vue` 权限/服务端打印、`App.vue` 外壳/模板弹窗（由 Demo 重写）。

### 5.5 组件与样式迁移清单

从 `D:/Projects/QcFormWeb/src` 复制并改造：

- `views/DesignerView.vue` → `PaperFormDesigner.vue`
- `components/`：`DesignerHeader`、`DesignerFormatBar`、`DesignerMaterialPanel`、`DesignerPropPanel`、`DesignerPageDialog`、`DesignerPreviewDialog`、`DesignerJsonDialog`、`ColorPicker`、`FieldControl`、`FieldPicker`、`FieldPreview`、`FieldPropsPanel`、`PrintPreviewPanel`、`RulesPanel`、`TableField`、`TemplatePaper`、`TruncateTip`、`CodeField`、`QcIcon`→`PfIcon`、`QcTip`→`PfTip`、`admin/FormDialog.vue`→`FormDialog.vue`
- `composables/`：`useCanvasViewport`、`useDesignerFields`、`useDesignerLayers`、`useDesignerStyleTools`、`useDesignerTableEditing`
- `stores/designer.ts`、`model/types.ts`、`model/calcEngine.ts`
- `utils/`：`checkGroup`、`checkPresets`、`commonHeader`、`designerOptions`、`elementStyle`、`fieldWidget`、`jsonCode`、`layout`、`overlayStack`、`page`、`previewValues`、`rules`、`tableLayout`、`qcelement`→`fieldLibrary`、`print`（重写）
- 样式：`style.css` 中设计器相关部分（tokens、`.pf-paper`、元素、打印预览、JSON 弹窗、tooltip、`@media print`）→ `styles/paper.css`；`styles/worm-controls.css` 原样复制；从 `styles/admin.css` 摘取 `FormDialog` 所需的 `--adm-*` 变量、`.adm-btn`、`.adm-scroll` → `styles/admin-base.css`（变量引用改 `--pf-*`）。

不复制：`App.vue`、`router.ts`、`main.ts`、其他 `views/*`、`api/*`、`components/admin/*`（除 FormDialog）、`components/workbench/*`、`stores/auth.ts`、`stores/runtime.ts`、`utils/authSession.ts`、`utils/permissions.ts`、`utils/codeTables.ts`、`utils/workbench.ts`、`utils/workbenchConfig.ts`、`assets/*`、`public/*`。

### 5.6 打印/预览改造（本地打印）

- `utils/print.ts` 只保留本地打印：`printPaper(paperEl: Element, page: { widthMm; heightMm }, title: string): void`
  - 打开同源空白窗口，写入 `<!doctype html>` + 收集的当前文档样式（`document.styleSheets` 同源规则）+ `@page { size: <w>mm <h>mm; margin: 0 }` + 克隆的 `.pf-paper` DOM，加载后调用 `win.focus(); win.print()`；
  - 弹窗被拦截时回退 `window.print()`（现有 `@media print` 规则隐藏非纸张元素与 `.no-print`）。
- `PrintPreviewPanel.vue`：去掉 `useAuthStore`/`PERM`/`QcWebApiError`/`openServerPrintPdf`；按钮文案“打印 / 导出 PDF”→“打印”；保留 `loading`/`error`/`printDisabled`/`secondaryLabel`/testid 等 props 与结构。

#### 5.6.1 预览的只读 / 书写模式切换

参考运行时书写页（`RuntimeView` 的 `.segmented` + `.seg-btn`、`TemplatePaper` 的 `readonly` / `update-field` / `update-bound-field`）实现：

- `PrintPreviewPanel.vue` 增加可选 props/emit：`mode?: 'readonly' | 'edit'`、`update:mode`。传入 `mode` 时在头部操作区渲染“只读 / 书写”分段切换（`PfIcon` 的 `eye` / `write`，`aria-pressed`，testid `preview-mode-readonly` / `preview-mode-edit`）；未传 `mode` 时保持纯只读面板。`TemplatePaper` 的 `readonly` 取 `props.readonly && mode !== 'edit'`。
- `DesignerPreviewDialog.vue` 自包含预览状态（移除 `PaperFormDesigner.vue` 传入的 `previewValues` prop）：
  - `mode = ref<'readonly' | 'edit'>('readonly')`，每次打开预览时重置为只读并重新初始化预览值；`values = ref<Record<string, FieldValue>>({})`、`computedFields = ref<string[]>([])`。
  - 初始化：`createPreviewValues(store.fieldsDef, store.doc)` 作为基础值，有规则时执行 `evaluateRules(rules, base, 10, store.fieldsDef)`，取 `result.fields` 与 `Object.keys(result.computedFields)`。
  - 书写模式：`TemplatePaper` 传 `:readonly="mode === 'readonly'"`、`:values="values"`、`:computed-fields="computedFields"`、`:is-field-editable="(name) => store.fieldsDef[name]?.editable !== false"`，监听 `update-field` / `update-bound-field`：仅在 `mode === 'edit'` 且字段 `editable !== false` 时写入 `values[fieldName]`，随后重跑 `evaluateRules` 更新 `values` 与 `computedFields`（与运行时 `setFieldValue` + `recalcLocal` 一致）。表格单元格内字段编辑经 `TableField` 的 `update-bound-field` 同样生效。
  - 只读模式：`TemplatePaper` 走 `FieldPreview`，与现状一致。
  - 书写模式下在预览头部提供“重置预览值”按钮（恢复初始化演示值并重新计算规则）；tooltip 说明“仅预览试填，不修改模板”。
  - 关闭预览丢弃试填值，不写入 `store.doc`，不标脏、不影响保存；打印输出当前 `values`（两种模式均可打印）。
- 可选：书写模式下可复用运行时必填高亮（`requiredMissing` 在试填为空时高亮必填项；非必须，按实现成本决定，不改变上述数据流）。

### 5.7 Demo 应用

- 路由（`createWebHashHistory`，避免 GitHub Pages 深链 404）：`/` → `TemplateListView`；`/designer/:templateId` → `DesignerPage`。
- 共享 `dataSource.ts`：模块级 `createLocalDataSource()` 单例，列表页与设计器页共用。
- `App.vue` 顶栏：品牌“PaperForm Designer”、返回模板列表（设计器页时）、GitHub 链接（占位为仓库地址，可后补）、`重置演示数据`（清 localStorage key 并 reload）。
- `TemplateListView.vue`：
  - 模板卡片/表格：名称、表单分类、版本 `vN`、更新时间；操作：打开设计器、导出 JSON（下载 `template.json`）、删除（二次确认，适配器支持 `deleteTemplate` 时可用）。
  - 新建模板：弹层（名称 + 表单分类下拉，分类来自 `listCategories()`）→ `createTemplate` → 跳转 `/designer/:id`。
  - 导入 JSON：选择 `.json` 文件，解析 `TemplateRecord.templateJson` 或裸 `FormTemplate`（校验 `elements` 数组、`fields` 对象、`page` 对象），经 `createTemplate` + `saveTemplate` 导入为新模板。
  - 重置演示数据：清除 `LOCAL_DATA_STORAGE_KEY` 并刷新。
- `DesignerPage.vue`：读取路由参数，渲染 `<PaperFormDesigner :template-id="id" :data-source="dataSource" />`，容器高度 `calc(100vh - 48px)`；模板不存在时显示错误与返回按钮。
- Demo Vite：`base: process.env.DEMO_BASE ?? '/'`；`resolve.alias` 把 `paperform-designer` 指向 `../../packages/designer/src/index.ts`、`paperform-designer/style.css` 指向 `../../packages/designer/src/styles/index.css`，使 dev/构建无需先构建库；同时库自身 `pnpm --filter paperform-designer build` 验证发布产物。

### 5.8 种子数据（合成）

`data/seed.ts`：

- 分类：`人事行政 (HR)`、`设备管理 (EQUIP)`、`客户服务 (CS)`（`categoryId: 1/2/3`）。
- 字段库（每分类 2–3 个分组 + 若干叶子字段，含 `isHeader`/`isCommon` 文档头字段如 `Filler` 填报人、`Dept` 部门、`FillDate` 日期、`FormNo` 编号；共享字段 `categoryId: 0` 或 `isCommon: true`）。
- 示例模板 3 个（A4 纵向，覆盖静态文本/标题/分组标题/分割线/字段控件/表格/图片/条码/二维码/复选框与规则）：
  1. `员工入职登记表`（分类 人事行政）：基础表头、文本/日期/下拉/选项组/多行文本、表格绑定、复选。
  2. `设备巡检记录表`（分类 设备管理）：表格为主 + 条码/二维码 + 规则联动（如“是否异常=是”时高亮/勾选）。
  3. `客户回访记录单`（分类 客户服务）：单选/多选/日期/文本 + 规则联动。
- 默认 `commonHeaderModule: null`（使用内置通用默认基础表头）。

### 5.9 GitHub Pages 与仓库发布

- `.github/workflows/deploy-demo.yml`：`push` 到 `main` 与 `workflow_dispatch`；`actions/checkout`、`actions/setup-node`（20）、`corepack enable`、`pnpm install --frozen-lockfile`、`pnpm --filter paperform-designer-demo build`（`DEMO_BASE=/<repo>/`）、`actions/upload-pages-artifact`（`apps/demo/dist`）、`actions/deploy-pages`；权限 `contents: read`、`pages: write`、`id-token: write`。
- 创建 GitHub 公开仓库 `paperform-designer` 并推送 `main`；如 `gh` 有权限则启用 Pages（GitHub Actions 源）。README 写入实际演示地址 `https://<owner>.github.io/paperform-designer/`。
- 分支：在新仓库使用 `main`；提交历史从初始提交开始（不复制原仓库 `.git`）。

### 5.10 README 与截图

README 结构：

1. 标题 + 一句话简介 + 徽章（License MIT、Vue 3、在线演示链接）
2. 截图（2–3 张：设计器主界面、规则/属性面板、打印预览）+ 在线演示链接
3. 功能特性（画布/纸张、控件与字段库、表格、规则、图层、撤销重做、条码/二维码、页面属性、JSON、打印）
4. 快速开始（安装、样式引入、最小示例、Demo 本地运行 `pnpm install && pnpm dev`）
5. 接入指南（`PaperFormDesigner` props/emits、高度要求、Pinia/Element Plus 说明）
6. 数据适配器（`DesignerDataSource` 接口表、默认 `createLocalDataSource`、自定义 HTTP 适配器示例、错误码）
7. 模板 JSON 结构简述
8. 目录结构
9. 开发与构建（typecheck/build/screenshots/smoke）
10. 已知限制（打印走浏览器、无服务端规则校验、单模板编辑、Demo 数据存 localStorage）
11. 许可与第三方声明（MIT；指向 `THIRD_PARTY_NOTICES.md`）

截图方案：`scripts/screenshots.mjs` 启动/连接无头 Edge（`--headless=new --remote-debugging-port`），用 Node 24 内置 `fetch` + `WebSocket` 走 CDP：打开 Demo → 截 `docs/screenshots/01-template-list.png` → 打开示例模板 → 截 `02-designer.png` → 切到规则页签 → 截 `03-rules.png` → 打开预览弹层 → 截 `04-preview.png`。Edge 路径可用 `EDGE_PATH` 覆盖，默认探测常见安装路径。

## 6. 验证计划

1. `pnpm install`、`pnpm -r typecheck`、`pnpm -r build` 全部通过。
2. `pnpm --filter paperform-designer pack` 检查产物（`dist/paperform-designer.js`、`dist/paperform-designer.css`、`dist/types/index.d.ts`、`dist` 内无 `api/`、`auth` 残留）；检查库源码无 `vue-router`、`@/api`、`useAuthStore`、`PERM`、`QcWebApiError`、`fetch(`（打印/数据源均无网络请求）。
3. Demo 无头 Edge 冒烟（`scripts/smoke.mjs`）：控制台 0 异常；模板列表显示 3 个示例；打开设计器后画布渲染元素；拖入控件/修改后保存版本递增；刷新后修改仍在；规则页签可打开；预览弹层可打开并切换“只读 / 书写”模式（书写模式可编辑字段并触发规则联动，关闭后模板未被修改）；新建模板、删除、JSON 导出/导入、重置演示数据可用。
4. 截图产出 4 张并嵌入 README。
5. `git status` 干净、无密钥/真实数据；推送 GitHub 后确认 Actions 部署成功、演示链接可访问（若环境无法访问外网 Pages，如实记录未验证项）。

## 7. 留给实施者的决定

- 具体重命名/替换用脚本批量完成后，以 `vue-tsc` 报错和 `grep` 残留清单兜底；`qc-`/`--qc-`/`QcIcon`/`QcTip`/`QCElementID_`/`qcelement` 在库内必须清零。
- `DesignerMaterialPanel`、`FieldPropsPanel`、`RulesPanel` 等组件中的业务文案（约 177 处匹配）逐条通用化，不改交互与结构。
- `FormDialog` 从 `admin/` 移出并自包含所需样式，避免引入整个 `admin.css`。
- 库内 `utils/rules.ts`、`model/calcEngine.ts` 若引用 `QcElement` 类型，同步改为 `FieldLibraryNode`。
- Demo 的视觉（顶栏、列表页）按现有 `--pf-*` 令牌实现，保持简洁；不引入新 UI 依赖。
- README 中 GitHub 仓库地址/Pages 地址在创建仓库后回填。
- 若 `gh` 未登录或无权限创建仓库，实施时停下来向用户确认 GitHub 账号/仓库归属后再推送。
