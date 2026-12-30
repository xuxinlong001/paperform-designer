# PaperForm Designer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 把 `D:/Projects/QcFormWeb` 的设计器模块抽取为独立开源项目 `paperform-designer`（Vue 3 组件库 + 独立 Demo），数据层改为适配器（默认 localStorage），发布到 GitHub 并提供 README 截图与 GitHub Pages 演示页。

**Architecture:** pnpm workspace 双包：`packages/designer`（可发布组件库，ESM + d.ts + 单份 CSS，内置 `createLocalDataSource()` 与种子数据）与 `apps/demo`（hash 路由演示应用，GitHub Actions 部署 Pages）。设计器 store 通过 `DesignerDataSource` 适配器读写模板/分类/字段库/基础表头；领域概念通用化为表单分类、字段库、基础表头；预览支持只读/书写切换；打印改为浏览器本地打印。

**Tech Stack:** Vue 3.5、TypeScript 5.6、Vite 6（library mode）、Pinia 2、Element Plus 2.8、`@worm-print-platform/core@1.7.0`、jsbarcode 3.12.3、qrcode 1.5.4、Vitest 3、pnpm 10、无头 Edge + CDP（Node 24 内置 fetch/WebSocket）。

**Spec:** `docs/superpowers/specs/2026-12-30-paperform-designer-design.md`

**Source repo (read-only):** `D:/Projects/QcFormWeb/src`

## Global Constraints

- 仓库根目录：`D:/Projects/PaperFormDesigner`，GitHub 公开仓库 `paperform-designer`（`gh` 账号 `xuxinlong001`），分支 `main`，MIT License（Copyright (c) 2026 PaperForm Designer contributors）。
- 库包名 `paperform-designer`，版本 `0.1.0`，`type: module`，`files: ["dist"]`，exports：`.` → `dist/paperform-designer.js` + `dist/types/index.d.ts`；`./style.css` → `dist/paperform-designer.css`。
- peerDependencies：`vue ^3.5.0`、`pinia ^2.2.0`、`element-plus ^2.8.0`；dependencies：`@worm-print-platform/core 1.7.0`、`jsbarcode 3.12.3`、`qrcode 1.5.4`。
- 依赖版本沿用 QcFormWeb：vue `^3.5.13`、pinia `^2.2.6`、element-plus `^2.8.8`、@vitejs/plugin-vue `^5.2.1`、typescript `~5.6.3`、vite `^6.0.7`、vue-tsc `^2.2.0`；新增 devDependency `vitest ^3.0.0`。
- 不修改 `D:/Projects/QcFormWeb`；不复制其 `.git`、`dist`、`node_modules`、`.workbuddy*`、旧 README。
- 新仓库库代码内不得出现：`vue-router`、`api/qcFormWeb`、`api/http`、`stores/auth`、`utils/authSession`、`utils/permissions`、`QcWebApiError`、`useAuthStore`、`PERM`、`fetch(`、`QcElement`、`qcelement`、`QCElementID_`、`qcType`、`qc-`、`--qc-`、`QcIcon`、`QcTip`、文案“质控/患者/医院/住院/文书/医疗”（`@worm-print-platform` 的 `--pd-*`/`pd-*` 除外）。
- 重命名映射：`QcTemplate`→`FormTemplate`；`QcElementDto`→`FieldLibraryNode`；`QcElementListDto`→`FieldLibrary`；`TemplateDto`→`TemplateRecord`；`TemplateListItemDto`→`TemplateListItem`；`QcTypeOptionDto`→`FormCategory`；`QcElementTreeNode`→`FieldLibraryTreeNode`；`FieldDef.qcelementId`→`fieldId`；`FieldLibraryNode.qcelementId`→`id`；`qcTypeId`→`categoryId`；`qcTypeCode/qcTypeName`→`categoryCode/categoryName`；`QCElementID_`→`FieldID_`；`QcIcon`→`PfIcon`；`QcTip`→`PfTip`；CSS `qc-`→`pf-`、`--qc-`→`--pf-`；store id `'designer'`→`'paperform-designer'`。
- 设计器行为与视觉保持不变（拖拽插入、图标优先、简短 tooltip、`data-testid` 保留）；模板 JSON 结构保持 `{ schemaVersion, templateId?, categoryId?, name?, page?, elements, fields, logic }`。
- 预览支持“只读 / 书写”切换：默认只读；书写模式仅预览试填、重跑 `evaluateRules`，关闭即丢弃，不写 `store.doc`、不标脏。
- 打印为浏览器本地打印（打印窗口 + `window.print()`），无服务端 PDF、无网络请求。
- Demo 与截图只用合成数据；不引入外链 CDN/在线字体/统计埋点。
- 每个任务结束前运行该任务验证命令并 `git commit`；提交信息用 `feat:/fix:/chore:/docs:` 前缀。

## Review Focus

1. **localStorage 不可用/内容损坏/配额异常**：`createLocalDataSource` 应重新播种或回退内存副本继续工作，不抛未捕获异常、不白屏。→ Task 4 测试（损坏 JSON、`setItem` 抛错）。
2. **模板版本冲突**：`expectedVersion` 过期时 `saveTemplate` 必须抛 `DesignerDataError('VERSION_CONFLICT')`，不覆盖已存版本；store 保留编辑内容并暴露错误。→ Task 4、Task 5 测试。
3. **缺失/空数据**：模板或分类不存在抛 `NOT_FOUND`；分类存在但字段库为空返回空树；模板 `elements` 为空时加载生成默认布局并标脏。→ Task 4、Task 5 测试。
4. **预览书写模式的边界**：`editable: false` 字段的修改被忽略；表格单元格绑定字段经 `update-bound-field` 同样生效；关闭预览不污染模板。→ Task 7 测试（composable）+ Task 9 冒烟。
5. **宿主直接引用**：宿主未先安装 Pinia / 未 `app.use(ElementPlus)` 时组件仍能工作（库自动激活 Pinia、局部引入 Element Plus 组件），且容器高度由 `height` 控制并在 README 说明。→ Task 7 导出/构建检查 + Task 10 README。

---

### Task 1: 初始化 workspace、库工具链与首个提交

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `LICENSE`, `THIRD_PARTY_NOTICES.md`
- Create: `packages/designer/package.json`, `packages/designer/tsconfig.json`, `packages/designer/tsconfig.build.json`, `packages/designer/vite.config.ts`, `packages/designer/vitest.config.ts`
- Create: `packages/designer/src/index.ts`, `packages/designer/src/index.test.ts`

**Interfaces:**
- Produces: 根 scripts `dev` / `build` / `typecheck` / `test` / `screenshots` / `smoke`；库包 `paperform-designer` 的 `build` / `typecheck` / `test` 脚本；`PAPERFORM_DESIGNER_VERSION = '0.1.0'`。

- [ ] **Step 1: 创建根配置**

`package.json`：

```json
{
  "name": "paperform-designer-workspace",
  "private": true,
  "version": "0.1.0",
  "packageManager": "pnpm@10.28.2",
  "scripts": {
    "dev": "pnpm --filter paperform-designer-demo dev",
    "build": "pnpm -r build",
    "typecheck": "pnpm -r typecheck",
    "test": "pnpm -r test",
    "screenshots": "node scripts/screenshots.mjs",
    "smoke": "node scripts/smoke.mjs"
  }
}
```

`pnpm-workspace.yaml`：

```yaml
packages:
  - packages/*
  - apps/*
```

`tsconfig.base.json`：复制 `D:/Projects/QcFormWeb/tsconfig.json` 的 `compilerOptions`（target ES2022、useDefineForClassFields true、module ESNext、moduleResolution Bundler、lib ES2022/DOM/DOM.Iterable、skipLibCheck true、resolveJsonModule true、isolatedModules true、noEmit true、jsx preserve、strict true、noUnusedLocals false、noUnusedParameters false、noFallthroughCasesInSwitch true），去掉 `types` 与 `include`。

`.gitignore`：`node_modules/`、`dist/`、`*.tsbuildinfo`、`*.tgz`、`.DS_Store`、`.vite/`、`coverage/`、`.env*`、`*.local`、`apps/demo/dist/`、`scripts/.tmp/`。

`LICENSE`：MIT 文本，`Copyright (c) 2026 PaperForm Designer contributors`。

`THIRD_PARTY_NOTICES.md`：表格列出 Vue/Pinia/Element Plus/@worm-print-platform/core/jsbarcode/qrcode（MIT）、Vite/@vitejs/plugin-vue/TypeScript/vue-tsc/Vitest（MIT / Apache-2.0），说明均为本地 npm 依赖、无 CDN/在线资源。

- [ ] **Step 2: 创建库包配置**

`packages/designer/package.json`：

```json
{
  "name": "paperform-designer",
  "version": "0.1.0",
  "description": "Paper-like form designer component for Vue 3",
  "type": "module",
  "license": "MIT",
  "sideEffects": ["*.css"],
  "files": ["dist"],
  "main": "./dist/paperform-designer.js",
  "module": "./dist/paperform-designer.js",
  "types": "./dist/types/index.d.ts",
  "exports": {
    ".": { "types": "./dist/types/index.d.ts", "import": "./dist/paperform-designer.js" },
    "./style.css": "./dist/paperform-designer.css"
  },
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc -p tsconfig.build.json --noEmit && vite build && vue-tsc -p tsconfig.build.json --declaration --emitDeclarationOnly --outDir dist/types",
    "typecheck": "vue-tsc -p tsconfig.json --noEmit",
    "test": "vitest run"
  },
  "dependencies": {
    "@worm-print-platform/core": "1.7.0",
    "jsbarcode": "3.12.3",
    "qrcode": "1.5.4"
  },
  "peerDependencies": {
    "vue": "^3.5.0",
    "pinia": "^2.2.0",
    "element-plus": "^2.8.0"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^5.2.1",
    "element-plus": "^2.8.8",
    "pinia": "^2.2.6",
    "typescript": "~5.6.3",
    "vite": "^6.0.7",
    "vitest": "^3.0.0",
    "vue": "^3.5.13",
    "vue-tsc": "^2.2.0"
  }
}
```

`packages/designer/tsconfig.json`：

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": ["vite/client"] },
  "include": ["src/**/*.ts", "src/**/*.d.ts", "src/**/*.vue"]
}
```

`packages/designer/tsconfig.build.json`：

```json
{
  "extends": "./tsconfig.json",
  "compilerOptions": {
    "noEmit": false,
    "declaration": true,
    "emitDeclarationOnly": true,
    "outDir": "dist/types",
    "rootDir": "src"
  },
  "exclude": ["src/**/*.test.ts"]
}
```

`packages/designer/vite.config.ts`：`defineConfig`（from `vite`）+ `vue()`；`build.lib = { entry: src/index.ts（fileURLToPath）, formats: ['es'], fileName: 'paperform-designer', cssFileName: 'paperform-designer' }`；`rollupOptions.external` 函数：id 命中 `['vue','pinia','element-plus','jsbarcode','qrcode','@worm-print-platform/core','@worm-print-platform/core/designer']` 或 `id.startsWith('element-plus/')` 时返回 true。

`packages/designer/vitest.config.ts`：`defineConfig`（from `vitest/config`），`test: { environment: 'node', include: ['src/**/*.test.ts'] }`。

- [ ] **Step 3: 最小入口与冒烟测试**

`packages/designer/src/index.ts`：

```ts
export const PAPERFORM_DESIGNER_VERSION = '0.1.0'
```

`packages/designer/src/index.test.ts`：

```ts
import { describe, expect, it } from 'vitest'
import { PAPERFORM_DESIGNER_VERSION } from './index'

describe('paperform-designer entry', () => {
  it('exposes the package version', () => {
    expect(PAPERFORM_DESIGNER_VERSION).toBe('0.1.0')
  })
})
```

- [ ] **Step 4: 安装依赖并验证工具链**

Run:
```bash
cd /d/Projects/PaperFormDesigner
pnpm install
pnpm --filter paperform-designer test
pnpm --filter paperform-designer build
ls packages/designer/dist
```
Expected：test 1 passed；build 成功；`dist` 含 `paperform-designer.js` 与 `dist/types/index.d.ts`。

- [ ] **Step 5: 初始化 git 并提交**

```bash
cd /d/Projects/PaperFormDesigner
git init -b main
git add -A
git commit -m "chore: scaffold pnpm workspace for paperform-designer"
```

---

### Task 2: 迁移模型与核心工具（通用化重命名）

**Files:**
- Create: `packages/designer/src/model/types.ts`, `model/calcEngine.ts`, `model/calcEngine.test.ts`
- Create: `packages/designer/src/utils/{checkGroup,checkPresets,designerOptions,elementStyle,fieldWidget,jsonCode,layout,overlayStack,page,previewValues,rules,tableLayout}.ts`
- Test: `packages/designer/src/utils/layout.test.ts`, `utils/previewValues.test.ts`

**Interfaces:**
- Produces（`model/types.ts` 关键类型，Task 3–7 依赖）：

```ts
export interface FormTemplate {
  schemaVersion: number
  templateId?: number
  categoryId?: number
  name?: string
  page?: TemplatePage
  elements: TemplateElement[]
  fields: Record<string, FieldDef>
  logic?: TemplateLogic
}
export interface TemplateRecord {
  templateId: number
  categoryId: number | null
  name: string
  templateVersion: number
  templateJson: FormTemplate
  updatedAt: string | null
}
export interface FormCategory { categoryId: number; code: string; name: string }
export interface TemplateListItem {
  templateId: number
  categoryId: number | null
  categoryCode: string | null
  categoryName: string | null
  name: string
  templateVersion: number
  updatedAt: string | null
}
export interface TemplateSavePayload {
  templateId: number
  categoryId?: number | null
  name?: string | null
  expectedVersion: number
  templateJson: FormTemplate
  reason?: string
}
export interface TemplateNewPayload { name: string; categoryId: number }
export interface FieldLibraryNode {
  id: number
  categoryId: number
  parentId: number | null
  code: string
  name: string | null
  sysCode?: string | null
  isGroup?: boolean
  isHeader?: boolean
  isCommon?: boolean
  children?: FieldLibraryNode[]
}
export interface FieldLibrary {
  categoryId: number
  categoryCode: string | null
  categoryName: string | null
  tree: FieldLibraryNode[]
}
```

- `FieldDef.qcelementId` → `fieldId?: number`。
- `utils/layout.ts` 导出：`elementIdPrefix`、`nextElementId`、`cloneJson`、`getPageSize(template: Pick<FormTemplate,'page'> | null | undefined)`、`createDefaultLayout(template: Pick<FormTemplate,'name'|'fields'|'page'|'templateId'>): TemplateElement[]`。
- `utils/previewValues.ts` 导出：`DEMO_TEXT_VALUES`、`createPreviewValues(fieldsDef: Record<string, FieldDef>): Record<string, FieldValue>`。
- `model/calcEngine.ts`：`evaluateRules(rules, input, maxIterations = 10, fieldsDef?)` 返回 `{ fields, appliedRules, computedFields, iterations }`（从 QcFormWeb 原样复制，仅类型引用 `FormTemplate` 等不受影响）。

- [ ] **Step 1: 复制文件并批量重命名**

从 `D:/Projects/QcFormWeb/src` 复制上述文件到 `packages/designer/src/` 对应路径，然后在这些文件中应用重命名：`QcTemplate`→`FormTemplate`、`QcElementDto`→`FieldLibraryNode`、`QcElementListDto`→`FieldLibrary`、`qcTypeId`→`categoryId`、`QCElementID_`→`FieldID_`、`qcelementId`→`fieldId`（仅 `FieldDef` 属性；若这些文件出现节点属性则删除/改写，见下）。

- [ ] **Step 2: 重写 `model/types.ts` 模板/字段库部分**

- 删除 `DocViewDto`、`DocSavePayload`、`DocSaveResultDto`、`DocLoadQuery`、`ApiEnvelope`。
- 用上面的接口定义替换 `QcTemplate`、`TemplateDto`、`TemplateSavePayload`、`TemplateNewPayload`、`QcTypeOptionDto`、`TemplateListItemDto`、`QcElementDto`、`QcElementListDto`。
- `FieldDef` 中 `qcelementId?: number` 改为 `fieldId?: number`。
- 其余（`FieldControlType`、`FieldWidget`、`Border*`、`TableCell*`、`ElementStyle`、`TemplateElement`、`CalcRule`、`TemplateLogic`、`PageConfig`、`CommonHeaderModule`、`FieldValue`、`emptyFieldValue`）保持不变。

- [ ] **Step 3: 精简 `utils/layout.ts` 与 `utils/previewValues.ts`**

- `layout.ts`：删除 `isInpMedQcTemplate`、`createInpMedQcLayout`、`ensureElements`、`normalizeFields`、`createRequestId`；把 `createGenericLayout` 改名为 `createDefaultLayout` 并删除 `createInpMedQcTemplate` 分支；标题回退文案 `'表单模板'`，副标题 `` `模板 ID：${template.templateId ?? '—'} · 表单模板` ``；保留末尾 `nextElementId` 循环。
- `previewValues.ts`：`DEMO_TEXT_VALUES = { Filler: '张示例', Dept: '行政部', FormNo: 'PF-2026-001' }`；`createPreviewValues(fieldsDef)` 去掉 `template` 参数与 `QCType` 分支；barcode 默认 `'1234567890'`，qrcode 默认 `'PF-DEMO-001'`，其余逻辑同原实现（`check→false`、`checkbox→'0'`、`checkGroup/select→''`、`number/date→''`、`table/image→''`、文本 `DEMO_TEXT_VALUES[name] ?? (def.describe ? `（${def.describe}）` : '')`）。

- [ ] **Step 4: 写测试并运行**

`model/calcEngine.test.ts`：

```ts
import { describe, expect, it } from 'vitest'
import { evaluateRules } from './calcEngine'
import type { FieldDef } from './types'

const fields: Record<string, FieldDef> = {
  a: { name: 'a', controlType: 'text', widget: 'text' },
  b: { name: 'b', controlType: 'text', widget: 'text' }
}

describe('evaluateRules', () => {
  it('applies then/else setValue and reports computed fields', () => {
    const rules = [{
      id: 'r1', name: 'r1', enabled: true,
      when: { field: 'a', op: 'eq', value: '1' },
      then: [{ action: 'setValue', field: 'b', value: '已触发' }],
      else: [{ action: 'setValue', field: 'b', value: '未触发' }]
    }]
    const hit = evaluateRules(rules, { a: '1', b: '' }, 10, fields)
    expect(hit.fields.b).toBe('已触发')
    expect(hit.appliedRules).toContain('r1')
    expect(hit.computedFields).toContain('b')
    const miss = evaluateRules(rules, { a: '0', b: '' }, 10, fields)
    expect(miss.fields.b).toBe('未触发')
  })
})
```

`utils/layout.test.ts`：断言 `nextElementId('text', []) === 'text_1'`；`getPageSize(undefined)` 为 `{ widthMm: 210, heightMm: 297 }`；`createDefaultLayout({ name: '测试表单', fields: { a: { name: 'a', describe: '字段A', controlType: 'text', widget: 'text' } }, page: undefined, templateId: 5 })` 含文本元素 `text === '测试表单'`、副标题含 `模板 ID：5`、含 `field === 'a'` 的字段元素，且元素 id 唯一。

`utils/previewValues.test.ts`：`createPreviewValues` 对 text（describe '姓名'）得 `（姓名）`、`Filler` 得 `张示例`、checkbox 得 `'0'`、check 得 `false`、barcode 默认 `'1234567890'`、qrcode 默认 `'PF-DEMO-001'`。

Run: `pnpm --filter paperform-designer test` → 全部 PASS；`pnpm --filter paperform-designer typecheck` → PASS。

- [ ] **Step 5: 提交**

```bash
git add packages/designer/src
git commit -m "feat: migrate core model and utilities with generic naming"
```

---

### Task 3: 迁移字段库与基础表头模块

**Files:**
- Create: `packages/designer/src/utils/fieldLibrary.ts`, `utils/fieldLibrary.test.ts`
- Create: `packages/designer/src/utils/commonHeader.ts`, `utils/commonHeader.test.ts`

**Interfaces:**
- `fieldLibrary.ts`：
  - `matchFieldLibraryNode(fieldName: string, def: FieldDef | undefined, nodes: FieldLibraryNode[]): FieldLibraryNode | undefined`（按 `def.fieldId` 或 `sysCode === FieldID_<id>` 匹配）
  - `findFieldForLibraryNode(node: FieldLibraryNode, fieldsDef: Record<string, FieldDef>): BoundField | null`
  - `createFieldDefFromLibraryNode(node: FieldLibraryNode): BoundField`（`fieldName = node.code`；`def.fieldId = node.id`；`sysCode = node.categoryId === 0 ? node.sysCode?.trim() || undefined : node.sysCode?.trim() || `FieldID_${node.id}``；`describe = node.name?.trim() || node.code`；`controlType/widget = 'text'`）
  - `flattenFieldLibrary(nodes: FieldLibraryNode[]): FieldLibraryNode[]`
  - `FieldLibraryTreeNode { node: FieldLibraryNode; children: FieldLibraryTreeNode[] }`、`collectTreeLeaves(nodes: FieldLibraryTreeNode[]): FieldLibraryNode[]`
- `commonHeader.ts`（保留原导出名）：
  - `COMMON_HEADER_FIELD_NAME = 'CommonHeader'`、`COMMON_HEADER_DESCRIBE = '基础表头'`
  - `CommonHeaderSlotKey = 'filler' | 'dept' | 'fillDate' | 'formNo'`
  - `collectDocumentHeaderElements(elements: FieldLibraryNode[]): FieldLibraryNode[]`
  - `buildCommonHeaderCells(boundFields?)`、`buildCommonHeaderFieldDef(name?, boundFields?)`
  - `buildCommonHeaderModuleFromSelection(doc: FormTemplate, element: TemplateElement, fieldDef: FieldDef, name?): CommonHeaderModule`
  - `createCommonHeaderInsertion(doc: FormTemplate, position?: { x: number; y: number }, fieldLibraryNodes?: FieldLibraryNode[], module?: CommonHeaderModule | null): CommonHeaderInsertion`
  - `isCommonHeaderField(fieldName: string, def?: FieldDef | null): boolean`

- [ ] **Step 1: 复制并重写 `utils/fieldLibrary.ts`**

从 `src/utils/qcelement.ts` 复制为 `fieldLibrary.ts`，按上面签名重命名/改写：`qcelementIdFromSysCode` 匹配 `/^FieldID_(\d+)$/`；`matchQcElementForField`→`matchFieldLibraryNode`；`findFieldForQcElement`→`findFieldForLibraryNode`；`createFieldDefFromQcElement`→`createFieldDefFromLibraryNode`；`flattenQcElements`→`flattenFieldLibrary`；节点属性 `qcelementId`→`id`、`qcTypeId`→`categoryId`；`QcElementTreeNode`→`FieldLibraryTreeNode`（字段 `qe`→`node`）。

- [ ] **Step 2: 复制并通用化 `utils/commonHeader.ts`**

- 类型/属性重命名同上；`doc: FormTemplate`；`fieldLibraryNodes`。
- `HEADER_INFO_SLOTS` 改为：`filler`（label `'填报人：'`，code `'Filler'`，names `['填报人','填写人']`）、`dept`（`'部门：'`，`'Dept'`，`['部门','科室']`）、`fillDate`（`'日期：'`，`'FillDate'`，`['日期','填报日期']`）、`formNo`（`'编号：'`，`'FormNo'`，`['编号','表单编号']`）；`sysCodes: []`。
- `buildCommonHeaderCells` 默认文本：row0 `'表单名称'`、row1 `'表单标题'`。
- `collectDocumentHeaderElements`：头分组条件 `el.isGroup === true && (el.isHeader === true || el.isCommon === true || el.code?.trim() === 'Header' || (el.name ?? '').trim() === '表头')`；`markedHeader = el.isHeader === true || el.isCommon === true || el.categoryId === 0`。
- `ensureHeaderFieldBinding` 中 `QCElementID_` 正则改 `/^FieldID_\d+$/`，回退 `` `FieldID_${node.id}` ``；`def.fieldId = node.id`。
- `findMatchingQcElement`→`findMatchingFieldLibraryNode`（按 `def.fieldId`、`sysCode`、`name`、`describe` 匹配）。

- [ ] **Step 3: 写测试**

`utils/fieldLibrary.test.ts`：`createFieldDefFromLibraryNode({ id: 7, categoryId: 1, parentId: null, code: 'age', name: '年龄', sysCode: null })` 返回 `fieldName === 'age'`、`def.fieldId === 7`、`def.sysCode === 'FieldID_7'`、`def.describe === '年龄'`；`categoryId: 0, sysCode: 'SysAge'` 时保留 `'SysAge'`；`matchFieldLibraryNode` 命中 `fieldId` 与 `sysCode: 'FieldID_7'`；`flattenFieldLibrary` + `collectTreeLeaves` 展平嵌套树得到全部叶子。

`utils/commonHeader.test.ts`：
- `buildCommonHeaderFieldDef()`：`rows === 3`、`cols === 10`；cells 中存在 `text === '表单名称'`、`text === '表单标题'` 与 `text` 为 `'填报人：'`/`'部门：'`/`'日期：'`/`'编号：'`。
- `createCommonHeaderInsertion(doc, undefined, nodes, null)`（`nodes` 含 `code: 'Header'` 的 `isHeader` 组及叶子 `Filler(id 104, sysCode 'SysFiller')` 等）：返回 `fieldName === 'CommonHeader'`，`doc.fields.CommonHeader` 为 table，且其单元格 `controls` 含 `field: 'Filler'`；`doc.fields.Filler.fieldId === 104`、`sysCode === 'SysFiller'`；再次插入返回 `fieldName === 'CommonHeader_2'`。
- `createCommonHeaderInsertion(doc, undefined, [], null)` 仍返回默认表头且无绑定字段。
- `isCommonHeaderField('CommonHeader_2') === true`、`isCommonHeaderField('Filler') === false`。

Run: `pnpm --filter paperform-designer test` → PASS；`typecheck` → PASS。

- [ ] **Step 4: 提交**

```bash
git add packages/designer/src/utils
git commit -m "feat: add generic field library and common header helpers"
```

---

### Task 4: 数据层（DesignerDataSource、localStorage 适配器、种子数据）

**Files:**
- Create: `packages/designer/src/data/types.ts`, `data/errors.ts`, `data/local.ts`, `data/seed.ts`
- Test: `packages/designer/src/data/local.test.ts`, `data/seed.test.ts`

**Interfaces:**
- `data/errors.ts`：`class DesignerDataError extends Error { code: string; constructor(code: string, message: string) }`，`this.name = 'DesignerDataError'`。
- `data/types.ts`：

```ts
export interface LocalSeedData {
  categories: FormCategory[]
  fieldLibrary: Record<number, FieldLibrary>
  templates: TemplateRecord[]
  commonHeaderModule?: CommonHeaderModule | null
}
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
export interface LocalDataSourceOptions {
  storageKey?: string
  storage?: Storage
  seed?: boolean | LocalSeedData
}
```

- `data/seed.ts`：`export function createLocalSeedData(): LocalSeedData`。
- `data/local.ts`：`export const LOCAL_DATA_STORAGE_KEY = 'paperform-designer:db:v1'`；`export function createLocalDataSource(options?: LocalDataSourceOptions): DesignerDataSource`。

- [ ] **Step 1: 写数据层测试（先失败）**

`data/local.test.ts`：用内存 `Storage` 工厂（`getItem/setItem/removeItem/clear/key/length`）测试：
1. 默认种子：`listCategories()` 3 项（人事行政/设备管理/客户服务）；`listTemplates()` 3 项（员工入职登记表/设备巡检记录表/客户回访记录单）；`loadTemplate(1).templateJson.elements.length > 0`；`loadFieldLibrary(1).tree.length > 0`；`getCommonHeaderModule() === null`。
2. 新建/保存版本：`createTemplate({ name: '测试模板', categoryId: 1 })` → `templateId === 4`、`templateVersion === 1`；`saveTemplate({ templateId: 4, categoryId: 1, name: '测试模板2', expectedVersion: 1, templateJson })` → `templateVersion === 2`、`name === '测试模板2'`、`updatedAt` 为字符串；`loadTemplate(4)` 读到 v2。
3. 版本冲突：再次 `saveTemplate` 用 `expectedVersion: 1` → rejects `DesignerDataError` 且 `code === 'VERSION_CONFLICT'`；已存版本仍为 2。
4. 不存在：`loadTemplate(999)`、`deleteTemplate(999)`、`loadFieldLibrary(999)` 均 rejects `code === 'NOT_FOUND'`。
5. 持久化：同一 `storage` 新建第二个适配器，能看到第一个创建的模板与保存的基础表头模块。
6. 删除：`createTemplate` 后 `deleteTemplate`，再 `loadTemplate` rejects `NOT_FOUND`。
7. 基础表头模块：`saveCommonHeaderModule({ name: '基础表头', elements: [], fields: {} })` 后 `getCommonHeaderModule()` 相等；`resetCommonHeaderModule()` 后为 `null`。
8. `seed: false`：`listCategories()` 为 `[]`、`listTemplates()` 为 `[]`。
9. 损坏数据：`storage.setItem(LOCAL_DATA_STORAGE_KEY, '{bad')` 后创建适配器不抛错，自动重新播种（3 个分类）。
10. 存储不可用：`setItem` 抛 `QuotaExceededError` 时，`createTemplate` + `loadTemplate` 仍在内存中成功。
11. 深拷贝隔离：修改 `loadTemplate(1)` 返回对象的 `templateJson.name`，再次 `loadTemplate(1)` 不受影响。

`data/seed.test.ts`：分类/模板名称与 `categoryId` 如上；每个模板：元素 id 唯一、所有 `type === 'field'` 元素引用的字段在 `fields` 中存在、`elements.length > 0`；模板 1 存在 `widget === 'table'` 的字段且 `logic.rules.length >= 1`；模板 2 存在 `widget === 'barcode'`（`content: '1234567890'`）与 `widget === 'qrcode'`（`content: 'EQUIP-DEMO-001'`）字段，且含规则 `abnormalRule`；模板 3 含 `controlType === 'check'` 字段与规则。

Run: `pnpm --filter paperform-designer test` → 预期 FAIL（模块不存在）。

- [ ] **Step 2: 实现 `data/errors.ts`、`data/types.ts`**

按上面接口实现；`DesignerDataSource` 与 `LocalSeedData` 放 `data/types.ts`，错误类放 `data/errors.ts`。

- [ ] **Step 3: 实现 `data/seed.ts`**

按设计文档 §5.8 构造种子（全部合成数据）：
- 分类：`{1,'HR','人事行政'}`、`{2,'EQUIP','设备管理'}`、`{3,'CS','客户服务'}`。
- 字段库（每分类一棵树，id 唯一）：HR 用 100–118、EQUIP 用 200–219、CS 用 300–317；每棵树含根分组、`code: 'Header', name: '表头', isHeader: true` 的文档头分组（4 个叶子 `Filler/Dept/FillDate/FormNo`，`isHeader: true`，`sysCode` 分别 `SysFiller/SysDept/SysFillDate/SysFormNo`）和业务分组：
  - HR：`employeeName 员工姓名`、`idNumber 证件号码`、`hireDate 入职日期`、`department 所属部门`、`position 岗位`、`education 学历`、`hasInsurance 是否缴纳社保`、`remark 备注`。
  - EQUIP：`deviceName 设备名称`、`deviceNo 设备编号`、`inspectDate 巡检日期`、`inspector 巡检人`、`isAbnormal 是否异常`、`inspectResult 巡检结论`、`abnormalNote 异常说明`、`inspectBarcode 设备条码`、`inspectQr 设备二维码`。
  - CS：`customerName 客户姓名`、`contactDate 回访日期`、`followUpMethod 回访方式`、`satisfaction 满意度`、`isResolved 是否解决`、`feedback 回访记录`、`remark 备注`。
- 模板（A4 纵向 210×297，`schemaVersion: 1`，`categoryId` 1/2/3，`templateVersion: 1`）：每个模板的 `elements` 都必须包含 `type: 'field', field: 'CommonHeader'` 的元素（Task 5 的 `saveSelectedCommonHeader` 测试依赖它）。
  1. `员工入职登记表`：标题文本、`CommonHeader` 表格字段（用 `buildCommonHeaderFieldDef('CommonHeader', { filler: 'Filler', dept: 'Dept', fillDate: 'FillDate', formNo: 'FormNo' })` 生成并写入 `fields`）、上述 HR 字段（`fieldId` 对应字段库 id，`hasInsurance` 为 checkbox，`remark` 为 textarea）、`workHistory` 表格字段（`rows: 3, cols: 3`）、规则 `educationRule`（when `education eq '本科'` then setValue `remark = '需提供学位证'`）。
  2. `设备巡检记录表`：标题、`CommonHeader`、EQUIP 字段（`isAbnormal` 为 checkGroup 或 checkbox；`inspectBarcode` `widget: 'barcode', content: '1234567890'`；`inspectQr` `widget: 'qrcode', content: 'EQUIP-DEMO-001'`）、`inspectTable` 表格字段（`rows: 3, cols: 3`）、规则 `abnormalRule`（when `isAbnormal eq '1'` then `inspectResult = '异常'` else `inspectResult = '正常'`）。
  3. `客户回访记录单`：标题、`CommonHeader`、CS 字段（`followUpMethod` 为 select 带 `codes/bindLabel`，`satisfaction` 为 checkGroup，`isResolved` 为 `controlType: 'check'`，`feedback` 为 textarea）、规则 `satisfiedRule`（when `satisfaction eq '满意'` then `isResolved = '1'` else `isResolved = '0'`）。
  - 每个字段元素 `type: 'field', field: <name>, fieldType: <controlType>, x/y/w/h` 放在 A4 内，元素 id 用 `text_1`/`field_1`/`table_1` 风格且模板内唯一；`commonHeaderModule: null`。

- [ ] **Step 4: 实现 `data/local.ts`**

- 内部 DB：`{ schemaVersion: 1, nextTemplateId: number, categories: FormCategory[], fieldLibrary: Record<number, FieldLibrary>, templates: Record<number, TemplateRecord>, commonHeaderModule: CommonHeaderModule | null }`。
- 读取：`storage.getItem(key)` → JSON.parse 且校验 `schemaVersion === 1` 与对象结构；失败/缺失时：`seed === false` → 空 DB；否则取 `seed === true || seed === undefined ? createLocalSeedData() : seed` 构建 DB（`templates` 数组转 record，`nextTemplateId = max(templateId) + 1`），并尝试写回。
- 写入：`storage.setItem(key, JSON.stringify(db))`，任何异常吞掉（保持内存 db 可用）。
- 所有返回值 `cloneJson` 深拷贝；`loadTemplate`/`deleteTemplate` 不存在抛 `DesignerDataError('NOT_FOUND', '模板不存在')`；`loadFieldLibrary` 分类不存在抛 `DesignerDataError('NOT_FOUND', '字段库不存在')`，分类存在但无库返回 `{ categoryId, categoryCode: cat.code, categoryName: cat.name, tree: [] }`。
- `createTemplate`：名称去空格为空或 `categoryId <= 0` 抛 `DesignerDataError('INVALID_DATA', '模板名称和分类不能为空')`；生成 `templateJson = { schemaVersion: 1, templateId: id, categoryId, name, page: { widthMm: 210, heightMm: 297, paperSize: 'A4', orientation: 'portrait' }, elements: [], fields: {}, logic: { rules: [] } }`；`templateVersion: 1`，`updatedAt: new Date().toISOString()`。
- `saveTemplate`：记录不存在抛 `NOT_FOUND`；`existing.templateVersion !== payload.expectedVersion` 抛 `DesignerDataError('VERSION_CONFLICT', '模板版本冲突，请重新加载')`；更新 `name`/`categoryId`/`templateJson`，`templateVersion + 1`，刷新 `updatedAt`，写回并返回副本。
- `listTemplates` 按 `templateId` 升序映射 `TemplateListItem`（分类信息从 `categories` 查）。
- `get/save/resetCommonHeaderModule` 读写 `commonHeaderModule`（reset 置 `null`）。

Run: `pnpm --filter paperform-designer test` → PASS；`typecheck` → PASS。

- [ ] **Step 5: 提交**

```bash
git add packages/designer/src/data
git commit -m "feat: add data source adapter with localStorage and seed data"
```

---

### Task 5: 迁移 designer store 到数据源

**Files:**
- Create: `packages/designer/src/stores/designer.ts`, `stores/designer.test.ts`

**Interfaces:**
- `useDesignerStore`（id `'paperform-designer'`）：
  - state 新增 `dataSource: DesignerDataSource | null`；重命名 `qcelements→fieldLibraryNodes`、`qcelementTree→fieldLibraryTree`、`qcElementsLoading→fieldLibraryLoading`、`qcElementsError→fieldLibraryError`。
  - action 新增 `configureDataSource(dataSource: DesignerDataSource): void`。
  - action 重命名：`loadQcElements→loadFieldLibrary`、`ensureQcElementField→ensureLibraryField`、`dropQcElementOnCanvas→dropLibraryFieldOnCanvas`、`dropQcElementOnTableCell→dropLibraryFieldOnTableCell`、`bindQcElementToTableCell→bindLibraryFieldToTableCell`、`bindFieldToQcElement→bindFieldToLibraryNode`、`bindSelectedFieldToQcElement→bindSelectedFieldToLibraryNode`、`clearQcBindingIfUnused→clearLibraryBindingIfUnused`。
  - `load(templateId?)`：未配置 `dataSource` 抛 `DesignerDataError('INVALID_DATA', '未配置数据源')`；`loadTemplate` 成功且 `elements` 为空时生成默认布局并 `dirty = true`、`notice = '已生成默认布局，请保存模板'`；并行 `loadFieldLibrary()` 与 `loadCommonHeaderModule()`；失败设置 `error = err instanceof Error ? err.message : '模板加载失败'` 并抛出。
  - `save()`：`dataSource.saveTemplate({ templateId, categoryId, name: template.name ?? doc.name, expectedVersion: template.templateVersion, templateJson: cloneJson(doc), reason: '设计器保存' })`；成功后 `template = dto`、`doc = cloneJson(dto.templateJson)`、清空选择/历史、`dirty = false`、`notice = `已保存，模板版本 v${dto.templateVersion}``；失败设置 `error = err instanceof Error ? err.message : '模板保存失败'` 并抛出。

- [ ] **Step 1: 写 store 测试（先失败）**

`stores/designer.test.ts`（`beforeEach` 用 `setActivePinia(createPinia())`；用 `createLocalDataSource({ storage: memoryStorage() })`）：

```ts
it('loads template, field library and header module from data source', async () => {
  const ds = createLocalDataSource({ storage: memoryStorage() })
  const store = useDesignerStore()
  store.configureDataSource(ds)
  await store.load(1)
  expect(store.template?.templateId).toBe(1)
  expect(store.doc?.elements.length).toBeGreaterThan(0)
  expect(store.fieldLibraryTree.length).toBeGreaterThan(0)
  expect(store.fieldLibraryError).toBe('')
})

it('saves and increments template version', async () => {
  const ds = createLocalDataSource({ storage: memoryStorage() })
  const store = useDesignerStore()
  store.configureDataSource(ds)
  await store.load(1)
  await store.save()
  expect(store.template?.templateVersion).toBe(2)
  expect(store.dirty).toBe(false)
  expect(store.notice).toContain('v2')
})

it('surfaces version conflict without losing edits', async () => {
  const ds = createLocalDataSource({ storage: memoryStorage() })
  const store = useDesignerStore()
  store.configureDataSource(ds)
  await store.load(1)
  const current = await ds.loadTemplate(1)
  await ds.saveTemplate({ templateId: 1, expectedVersion: current.templateVersion, templateJson: current.templateJson })
  store.doc!.name = '本地修改'
  await expect(store.save()).rejects.toMatchObject({ code: 'VERSION_CONFLICT' })
  expect(store.doc?.name).toBe('本地修改')
  expect(store.error).toContain('冲突')
})

it('generates default layout for empty template and marks dirty', async () => {
  const ds = createLocalDataSource({ storage: memoryStorage() })
  const created = await ds.createTemplate({ name: '空模板', categoryId: 1 })
  const store = useDesignerStore()
  store.configureDataSource(ds)
  await store.load(created.templateId)
  expect(store.doc?.elements.length).toBeGreaterThan(0)
  expect(store.dirty).toBe(true)
})

it('throws and records error for missing template', async () => {
  const ds = createLocalDataSource({ storage: memoryStorage() })
  const store = useDesignerStore()
  store.configureDataSource(ds)
  await expect(store.load(999)).rejects.toMatchObject({ code: 'NOT_FOUND' })
  expect(store.doc).toBeNull()
  expect(store.error).not.toBe('')
})

it('persists and resets common header module through the data source', async () => {
  const ds = createLocalDataSource({ storage: memoryStorage() })
  const store = useDesignerStore()
  store.configureDataSource(ds)
  await store.load(1)
  store.selectElement(store.doc!.elements.find((el) => el.type === 'field' && el.field === 'CommonHeader')!.id)
  await store.saveSelectedCommonHeader()
  expect(await ds.getCommonHeaderModule()).not.toBeNull()
  await store.resetCommonHeaderModule()
  expect(await ds.getCommonHeaderModule()).toBeNull()
})
```

- [ ] **Step 2: 运行确认失败**

Run: `pnpm --filter paperform-designer test` → FAIL（store 不存在 / API 不匹配）。

- [ ] **Step 3: 迁移并改造 `stores/designer.ts`**

从 `D:/Projects/QcFormWeb/src/stores/designer.ts` 复制，按上面 Interfaces 改造：
- 删除 `api/qcFormWeb` 导入与 `getTemplate/saveTemplate/getQcElements/getHeaderModule/saveHeaderModule/resetHeaderModule` 调用，改为 `this.dataSource`。
- 类型与工具重命名：`QcTemplate→FormTemplate`、`TemplateDto→TemplateRecord`、`QcElementDto→FieldLibraryNode`、`qcelementId→fieldId`（FieldDef）/`id`（节点）、`qcTypeId→categoryId`、`QCElementID_→FieldID_`；`../utils/qcelement`→`../utils/fieldLibrary`；`matchQcElementForField→matchFieldLibraryNode`、`findFieldForQcElement→findFieldForLibraryNode`、`createFieldDefFromQcElement→createFieldDefFromLibraryNode`、`flattenQcElements→flattenFieldLibrary`；store id 改为 `'paperform-designer'`。
- 所有注释中的 qcelement/QCElement/质控 文案改为字段库/表单。
- `bindSelectedFieldToLibraryNode(nodeId: number | null)` 内部用 `this.fieldLibraryNodes.find((item) => item.id === nodeId)`。

Run: `pnpm --filter paperform-designer test` → PASS；`typecheck` → PASS。

- [ ] **Step 4: 提交**

```bash
git add packages/designer/src/stores
git commit -m "feat: wire designer store to pluggable data source"
```

---

### Task 6: 迁移设计器组件、composables 与样式

**Files:**
- Create（从 `D:/Projects/QcFormWeb/src` 复制并改造）:
  - `packages/designer/src/components/`：`DesignerHeader.vue`、`DesignerFormatBar.vue`、`DesignerMaterialPanel.vue`、`DesignerPropPanel.vue`、`DesignerPageDialog.vue`、`DesignerPreviewDialog.vue`（Task 7 再改模式）、`DesignerJsonDialog.vue`、`ColorPicker.vue`、`FieldControl.vue`、`FieldPicker.vue`、`FieldPreview.vue`、`FieldPropsPanel.vue`、`PrintPreviewPanel.vue`、`RulesPanel.vue`、`TableField.vue`、`TemplatePaper.vue`、`TruncateTip.vue`、`CodeField.vue`、`PfIcon.vue`（原 `QcIcon.vue`）、`PfTip.vue`（原 `QcTip.vue`）、`FormDialog.vue`（原 `admin/FormDialog.vue`）
  - `packages/designer/src/composables/`：`useCanvasViewport.ts`、`useDesignerFields.ts`、`useDesignerLayers.ts`、`useDesignerStyleTools.ts`、`useDesignerTableEditing.ts`
  - `packages/designer/src/utils/print.ts`（重写为本地打印）
  - `packages/designer/src/styles/`：`paper.css`、`worm-controls.css`、`admin-base.css`、`index.css`（聚合）
  - `packages/designer/src/PaperFormDesigner.vue`（Task 7 完成 props/emit 改造，本任务先完成组件依赖与类型迁移）

**Interfaces:**
- `utils/print.ts`：`export function printPaper(paperEl: Element, page: { widthMm: number; heightMm: number }, title: string): void`。
- `PrintPreviewPanel.vue` props 新增可选：`mode?: 'readonly' | 'edit'`、`computedFields?: string[]`、`isFieldEditable?: (fieldName: string) => boolean`、`canReset?: boolean`；emits 新增 `update:mode`、`reset`；`TemplatePaper` 绑定新增 `:computed-fields="computedFields"`、`:is-field-editable="isFieldEditable"`。
- `DesignerHeader.vue` 新增 prop `readonly?: boolean`（默认 false），移除 auth/permission 依赖，保存按钮禁用条件含 `readonly`。
- `PaperFormDesigner.vue`：从 `views/DesignerView.vue` 复制，移除 `useRoute`/`useAuthStore`/`PERM`/`QcWebApiError`/权限判断；本任务完成 props/emits、dataSource 配置、Pinia/Element Plus 本地引入与高度改造（接口见 Task 7 Interfaces，实现细节见本任务 Step 2）。

- [ ] **Step 1: 复制组件与 composables 并批量重命名**

从 `D:/Projects/QcFormWeb/src` 复制上述文件到 `packages/designer/src/` 对应路径（`admin/FormDialog.vue` 放 `components/FormDialog.vue`，`QcIcon.vue`/`QcTip.vue` 重命名为 `PfIcon.vue`/`PfTip.vue`，`views/DesignerView.vue` 复制为 `src/PaperFormDesigner.vue`）。

对复制文件批量应用：
- `QcIcon`→`PfIcon`、`QcTip`→`PfTip`；`qc-`→`pf-`；`--qc-`→`--pf-`。
- 类型/函数/store 字段重命名（同 Task 5 清单 + `matchQcElementForField`→`matchFieldLibraryNode`、`findFieldForQcElement`→`findFieldForLibraryNode`、`createFieldDefFromQcElement`→`createFieldDefFromLibraryNode`、`flattenQcElements`→`flattenFieldLibrary`、`QcElementTreeNode`→`FieldLibraryTreeNode`、`FieldSourceEntry.qe` 可保留但类型为 `FieldLibraryNode`、`qcelementId`→`id`/`fieldId`、`qcTypeId`→`categoryId`）。
- 组件内 `store.qcelements`→`store.fieldLibraryNodes`、`store.qcelementTree`→`store.fieldLibraryTree`、`store.qcElementsLoading`→`store.fieldLibraryLoading`、`store.qcElementsError`→`store.fieldLibraryError`、`store.loadQcElements`→`store.loadFieldLibrary`、store 方法重命名同 Task 5。
- `FieldPropsPanel.vue` / `DesignerPropPanel.vue` 的 testid `field-qcelement-bind`→`field-library-bind`、`field-qcelement-unbind`→`field-library-unbind`。
- `DesignerMaterialPanel.vue` / `FieldPicker.vue` / `PaperFormDesigner.vue` 的拖拽 payload：`kind: 'qcelement'`→`kind: 'library'`，`qcelementId`→`nodeId`，变量 `qe`→`node`；`FieldPicker.vue` 类型 `QcElementDto`→`FieldLibraryNode`、`QcElementTreeNode`→`FieldLibraryTreeNode`、`node.qe.qcelementId`→`node.node.id`（`FieldLibraryTreeNode.node`）；testid `field-group-${row.nodeId}`、`cell-field-group-${row.nodeId}` 随之更新。
- `useDesignerFields.ts`：`useDesignerFields(store, materialKeyword, selectedFieldName)` 返回结构保持；`store.fieldLibraryTree`、`store.fieldLibraryNodes`、`matchFieldLibraryNode`；共享判断 `qe.qcTypeId === 0`→`node.categoryId === 0 || node.isCommon === true`。

- [ ] **Step 2: 移除权限/API 依赖并改造头部与打印面板**

- `DesignerHeader.vue`：删除 `useAuthStore`/`PERM`；`defineProps<{ readonly?: boolean }>()`；`canSave = computed(() => !props.readonly)`；只读时 tooltip `'只读模式'`；版本标签加 `data-testid="header-version"`，未保存标签加 `data-testid="header-dirty"`；默认标题 `'表单模板'`。
- `PrintPreviewPanel.vue`：删除 `useAuthStore`/`PERM`/`QcWebApiError`/`openServerPrintPdf`；默认 `paperLabel`/`printName` 为 `'表单'`；`handlePrint` 改为同步调用 `printPaper(paper, props.page, props.printName || '表单')` 并 `ElMessage.success('已打开打印窗口')`（无权限判断、无 async PDF）；`props.readonly` 与 `mode` 合并：`readonly = props.readonly && props.mode !== 'edit'` 传给 `TemplatePaper`；在 `.pf-preview-actions` 中：`v-if="mode"` 渲染“只读 / 书写”分段按钮（`PfTip` + `button.pf-preview-seg-btn`，图标 `eye`/`write`，`aria-pressed`，`data-testid="preview-mode-readonly"` / `preview-mode-edit`，点击 `emit('update:mode', ...)`），`v-if="mode === 'edit' && canReset"` 渲染重置按钮（`data-testid="preview-reset"`，`@click="emit('reset')"`，tooltip `'重置预览值'`）；按钮文案“打印 / 导出 PDF”→“打印”。
- `utils/print.ts`：重写为 `printPaper`：收集 `document.styleSheets` 同源 `cssRules`，克隆 `paperEl`，`window.open('', '_blank')` 写完整 HTML（`<title>` + `<style>` 收集样式 + `@page { size: ${page.widthMm}mm ${page.heightMm}mm; margin: 0 } body{margin:0;background:#fff} .pf-paper{box-shadow:none;margin:0}` + 克隆 DOM），加载后 `win.focus(); win.print()`；弹窗被拦截或异常时回退 `window.print()`；不发起任何网络请求。
- `PaperFormDesigner.vue`：
  - 删除 `useRoute`/`useAuthStore`/`PERM`/`QcWebApiError`；`errorText(err)` 改为 `err instanceof Error ? err.message : '请求失败'`。
  - 顶部：`import { getActivePinia, setActivePinia, createPinia } from 'pinia'`；setup 首行 `if (!getActivePinia()) setActivePinia(createPinia())`；`import { ElAlert, ElButton, ElEmpty, ElLoading } from 'element-plus'`，`const vLoading = ElLoading.directive`；`import { createLocalDataSource } from './data/local'`。
  - props/emits 按 Task 7 Interfaces 定义（`templateId`、`dataSource?`、`readonly?`、`showHeader?` 默认 true、`height?` 默认 `'100%'`；emits `loaded`/`saved`/`error`）；`const defaultLocal = createLocalDataSource()`；`const dataSource = computed(() => props.dataSource ?? defaultLocal)`；`const rootStyle = computed(() => ({ height: typeof props.height === 'number' ? `${props.height}px` : props.height }))`。
  - `loadTemplate(showError = true)`：`await store.load(props.templateId)` → 清空 `selectedCell`/`selectedCellField` → `await nextTick()` → `fitZoom()` → `emit('loaded', store.template)`；失败 `emit('error', message)` 且按 `showError` 调 `ElMessage.error`。
  - 挂载与切换：`onMounted(() => { store.configureDataSource(dataSource.value); loadTemplate(); window.addEventListener('keydown', onKeyDown); window.addEventListener('mousedown', onGlobalMousedown) })`；`watch(() => props.templateId, (next, prev) => { if (next !== prev) loadTemplate(false) })`；`watch(dataSource, (ds) => { store.configureDataSource(ds); loadTemplate(false) })`。
  - `handleSave`：`if (props.readonly) { ElMessage.warning('只读模式，无法保存'); return }` → `await store.save()` → `emit('saved', store.template!)`；`handleSaveCommonHeader` / `handleResetCommonHeader` 用 `props.readonly` 替代权限判断。
  - 模板：根 `<div class="designer-page" :style="rootStyle">`；`<DesignerHeader v-if="showHeader" :readonly="props.readonly" ... />`；`DesignerPreviewDialog` 暂保留 `:preview-values="previewValues"`（Task 7 移除）；画布内 `previewValues` 计算改为 `createPreviewValues(store.fieldsDef)`（去掉第二参数）。
  - 样式：`.designer-page` 的 `height: calc(100vh - 46px)` 改为 `height: 100%`（保留 `min-height: 0`）。
- 文案通用化：对 `packages/designer/src` 执行 `grep -rn "质控\|患者\|医院\|住院\|文书\|医疗\|QCElement\|qcelement\|qcType\|QCType\|QcWebApiError\|useAuthStore\|PERM"`，逐条替换为通用文案（如“质控表单”→“表单”，“字段来源”→“字段库”，“模板 2 基线”相关注释删除或改写）；保留功能性标签。

- [ ] **Step 3: 迁移样式**

- `styles/paper.css`：从 `D:/Projects/QcFormWeb/src/style.css` 复制设计器相关部分（`:root` tokens 改 `--pf-*`，值仍 `var(--pd-*, fallback)`；`.pf-paper`、`.pf-el`、`.pf-text-el`、`.pf-field-el`、`.pf-divider-el`、`.pf-divider-line`、`.pf-bordered`、`.pf-missing-field`、`@media print`（去掉 `.app-shell`/`.topbar` 选择器，保留 `.no-print`/`.el-message`/`.pf-paper`）、`.pf-preview-*`、`.pf-json-*`、`.pf-tooltip`、`.pf-tip-anchor`）；新增 `.pf-preview-segmented` 与 `.pf-preview-seg-btn`（参考 `RuntimeView.vue` 的 `.segmented`/`.seg-btn`，`active` 用 `--pf-accent`）。
- `styles/worm-controls.css`：从 `D:/Projects/QcFormWeb/src/styles/worm-controls.css` 原样复制。
- `styles/admin-base.css`：从 `D:/Projects/QcFormWeb/src/styles/admin.css` 摘取 `:root` 中 `--adm-*` 变量（`--adm-shadow-pop`、`--adm-surface-hover`、`--adm-control-h`、`--adm-font-base`、`--adm-font-sm` 等 FormDialog/DesignerPageDialog 用到的）、`.adm-btn` 及其 `primary/ghost/danger/sm/icon` 变体、`.adm-scroll`；其中 `--qc-*` 引用改为 `--pf-*`。
- `styles/index.css`：按顺序 `@import 'element-plus/dist/index.css'; @import '@worm-print-platform/core/styles/theme.css'; @import './worm-controls.css'; @import './admin-base.css'; @import './paper.css';`（若 Vite 对 CSS `@import` 裸模块解析有问题，则在 `src/index.ts` 中按相同顺序 `import` 各 CSS 文件，二选一，保证最终抽出单份 CSS）。

- [ ] **Step 4: 验证编译与残留检查**

Run:
```bash
pnpm --filter paperform-designer typecheck
grep -rn "vue-router\|api/qcFormWeb\|stores/auth\|utils/permissions\|QcWebApiError\|useAuthStore\|PERM\|fetch(\|qcelement\|QCElementID_\|qcType\|QcIcon\|QcTip\|质控\|患者\|医院\|住院\|文书\|医疗" packages/designer/src --include=*.ts --include=*.vue
```
Expected：typecheck PASS；grep 无匹配（`packages/designer/src/styles` 中 `--pd-*` 除外）。

- [ ] **Step 5: 提交**

```bash
git add packages/designer/src
git commit -m "feat: migrate designer components, composables and styles"
```

---

### Task 7: PaperFormDesigner 组件、库导出与预览模式

**Files:**
- Create: `packages/designer/src/composables/useDesignerPreview.ts`, `composables/useDesignerPreview.test.ts`
- Modify: `packages/designer/src/components/DesignerPreviewDialog.vue`, `PaperFormDesigner.vue`（仅移除 `previewValues` 传参与模板绑定）
- Modify: `packages/designer/src/index.ts`, `index.test.ts`

**Interfaces:**
- `useDesignerPreview(store: ReturnType<typeof useDesignerStore>)` 返回：
  - `mode: Ref<'readonly' | 'edit'>`
  - `values: Ref<Record<string, FieldValue>>`
  - `computedFields: Ref<string[]>`
  - `appliedRules: Ref<string[]>`
  - `setMode(next: 'readonly' | 'edit'): void`
  - `updateField(fieldName: string, value: FieldValue): void`（仅 `mode === 'edit'` 且 `store.fieldsDef[fieldName]?.editable !== false` 时更新并重跑 `evaluateRules`）
  - `resetValues(): void`（保留当前 mode，重新 `createPreviewValues` + 规则计算）
  - `resetAll(): void`（mode 置 `'readonly'` + `resetValues()`）
- `PaperFormDesigner` props：`templateId: number`、`dataSource?: DesignerDataSource`、`readonly?: boolean`、`showHeader?: boolean`（默认 true）、`height?: string | number`（默认 `'100%'`）；emits：`loaded(template: TemplateRecord)`、`saved(template: TemplateRecord)`、`error(message: string)`。
- `index.ts` 导出：`default` 与具名 `PaperFormDesigner`；`createLocalDataSource`、`createLocalSeedData`、`LOCAL_DATA_STORAGE_KEY`、`DesignerDataError`；类型 `DesignerDataSource`、`LocalDataSourceOptions`、`LocalSeedData`、`FormTemplate`、`TemplateRecord`、`FormCategory`、`TemplateListItem`、`TemplateSavePayload`、`TemplateNewPayload`、`FieldLibraryNode`、`FieldLibrary`、`CommonHeaderModule`、`TemplateElement`、`FieldDef`、`FieldValue`、`CalcRule`、`PageConfig`；函数 `evaluateRules`、`createDefaultLayout`、`createPreviewValues`、`printPaper`；`PAPERFORM_DESIGNER_VERSION`。

- [ ] **Step 1: 写 `useDesignerPreview` 测试（先失败）**

`composables/useDesignerPreview.test.ts`：

```ts
import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDesignerStore } from '../stores/designer'
import { useDesignerPreview } from './useDesignerPreview'
import type { FormTemplate } from '../model/types'

function seedDoc(store: ReturnType<typeof useDesignerStore>) {
  const doc: FormTemplate = {
    schemaVersion: 1, name: '预览测试',
    elements: [],
    fields: {
      a: { name: 'a', describe: '字段A', controlType: 'text', widget: 'text', editable: true },
      b: { name: 'b', describe: '字段B', controlType: 'text', widget: 'text', editable: false }
    },
    logic: { rules: [{ id: 'r1', name: '联动', enabled: true, when: { field: 'a', op: 'eq', value: '1' }, then: [{ action: 'setValue', field: 'b', value: '已联动' }] }] }
  }
  store.doc = doc
}

describe('useDesignerPreview', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('starts readonly and ignores edits in readonly mode', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll()
    expect(preview.mode.value).toBe('readonly')
    preview.updateField('a', '1')
    expect(preview.values.value.a).not.toBe('1')
  })

  it('applies rules when editing in edit mode', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll()
    preview.setMode('edit')
    preview.updateField('a', '1')
    expect(preview.values.value.a).toBe('1')
    expect(preview.values.value.b).toBe('已联动')
    expect(preview.computedFields.value).toContain('b')
  })

  it('ignores edits to non-editable fields', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll(); preview.setMode('edit')
    const before = preview.values.value.b
    preview.updateField('b', '改')
    expect(preview.values.value.b).toBe(before)
  })

  it('resetValues keeps mode and restores initial values', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll(); preview.setMode('edit')
    preview.updateField('a', '1')
    preview.resetValues()
    expect(preview.mode.value).toBe('edit')
    expect(preview.values.value.a).not.toBe('1')
    preview.resetAll()
    expect(preview.mode.value).toBe('readonly')
  })

  it('does not mutate the template document', () => {
    const store = useDesignerStore(); seedDoc(store)
    const snapshot = JSON.stringify(store.doc)
    const preview = useDesignerPreview(store)
    preview.resetAll(); preview.setMode('edit')
    preview.updateField('a', '1')
    expect(JSON.stringify(store.doc)).toBe(snapshot)
  })
})
```

Run: `pnpm --filter paperform-designer test` → FAIL（模块不存在）。

- [ ] **Step 2: 实现 `composables/useDesignerPreview.ts`**

`resetValues()`：`const base = createPreviewValues(store.fieldsDef)`；有规则时 `evaluateRules(rules, base, 10, store.fieldsDef)` 写 `values/computedFields/appliedRules`，无规则时 `values = base`、`computedFields = []`、`appliedRules = []`。`updateField`：检查 `mode === 'edit'` 与 `def.editable !== false`，用 `{ ...values.value, [fieldName]: value }` 调 `evaluateRules` 更新状态。`resetAll()`：`mode.value = 'readonly'; resetValues()`。

- [ ] **Step 3: 改造 `DesignerPreviewDialog.vue` 与 `PaperFormDesigner.vue`**

- `DesignerPreviewDialog.vue`：props 仅保留 `pageConfig: PageConfig`（删除 `previewValues`）；`const preview = useDesignerPreview(store)`；`watch(open, (v) => { if (v) preview.resetAll() }, { immediate: true })`；`PrintPreviewPanel` 传 `:mode="preview.mode"`、`:values="preview.values"`、`:computed-fields="preview.computedFields"`、`:is-field-editable="(name) => store.fieldsDef[name]?.editable !== false"`、`:can-reset="true"`、`:readonly="true"`，监听 `@update:mode="preview.setMode"`、`@reset="preview.resetValues"`、`@update-field="preview.updateField"`、`@update-bound-field="preview.updateField"`；`paper-label="模板预览"`、`secondary-label="关闭"`、testid 保留（`preview-panel`、`preview-mask`、`preview-close`、`preview-body`）。
- `PaperFormDesigner.vue`：模板中 `<DesignerPreviewDialog v-model:open="previewOpen" :page-config="pageConfig" />` 移除 `:preview-values`；保留画布用的 `previewValues` 计算。

- [ ] **Step 4: 完善 `index.ts` 导出并更新入口测试**

`index.ts` 按 Interfaces 导出（`import './styles/index.css'` 或按 Task 6 选择的 CSS 导入方式；`export { default, default as PaperFormDesigner } from './PaperFormDesigner.vue'`）。`index.test.ts` 改为断言导出存在：`expect(typeof PaperFormDesigner).toBe('object')`（SFC 默认导出为组件对象）、`expect(typeof createLocalDataSource).toBe('function')`、`expect(typeof evaluateRules).toBe('function')`、`expect(LOCAL_DATA_STORAGE_KEY).toBe('paperform-designer:db:v1')`。

Run:
```bash
pnpm --filter paperform-designer test
pnpm --filter paperform-designer typecheck
pnpm --filter paperform-designer build
ls packages/designer/dist packages/designer/dist/types
```
Expected：测试全 PASS；build 产出 `dist/paperform-designer.js`、`dist/paperform-designer.css`、`dist/types/index.d.ts`；`grep -c "createLocalDataSource" packages/designer/dist/paperform-designer.js` > 0；`grep -n "fetch(\|/api/\|QcWebApiError\|useAuthStore\|qcelement" packages/designer/dist/paperform-designer.js` 无匹配。

- [ ] **Step 5: 提交**

```bash
git add packages/designer
git commit -m "feat: export PaperFormDesigner library with preview mode toggle"
```

---

### Task 8: Demo 应用（列表、新建、导入导出、删除、重置、设计器页）

**Files:**
- Create: `apps/demo/package.json`, `apps/demo/tsconfig.json`, `apps/demo/vite.config.ts`, `apps/demo/index.html`
- Create: `apps/demo/src/main.ts`, `App.vue`, `router.ts`, `dataSource.ts`, `styles/demo.css`, `views/TemplateListView.vue`, `views/DesignerPage.vue`

**Interfaces:**
- `apps/demo/src/dataSource.ts`：`export const dataSource = createLocalDataSource()`。
- 路由（`createWebHashHistory`）：`/` → `TemplateListView`，`/designer/:templateId` → `DesignerPage`。
- 关键 testid：`template-card`、`template-open-${id}`、`template-export-${id}`、`template-delete-${id}`、`new-template`、`new-template-name`、`new-template-category`、`new-template-submit`、`template-import-input`、`reset-demo`。

- [ ] **Step 1: 创建 Demo 包配置**

`apps/demo/package.json`：

```json
{
  "name": "paperform-designer-demo",
  "private": true,
  "version": "0.1.0",
  "type": "module",
  "scripts": {
    "dev": "vite",
    "build": "vue-tsc -p tsconfig.json --noEmit && vite build",
    "preview": "vite preview --host 127.0.0.1 --port 4173 --strictPort",
    "typecheck": "vue-tsc -p tsconfig.json --noEmit"
  },
  "dependencies": {
    "element-plus": "^2.8.8",
    "paperform-designer": "workspace:*",
    "pinia": "^2.2.6",
    "vue": "^3.5.13",
    "vue-router": "^4.4.5"
  },
  "devDependencies": {
    "@vitejs/plugin-vue": "^5.2.1",
    "typescript": "~5.6.3",
    "vite": "^6.0.7",
    "vue-tsc": "^2.2.0"
  }
}
```

`apps/demo/tsconfig.json`：extends `../../tsconfig.base.json`，`compilerOptions: { "types": ["vite/client"] }`，include `src/**/*.ts`、`src/**/*.d.ts`、`src/**/*.vue`。

`apps/demo/vite.config.ts`：`base: process.env.DEMO_BASE ?? '/'`；`server: { host: '127.0.0.1', port: 5173, strictPort: true }`；`resolve.alias` 数组顺序：`/^paperform-designer\/style\.css$/` → `../../packages/designer/src/styles/index.css`，`/^paperform-designer$/` → `../../packages/designer/src/index.ts`（用 `fileURLToPath(new URL(..., import.meta.url))`）。

`apps/demo/index.html`：`lang="zh-CN"`，title `PaperForm Designer · 表单设计器演示`，`<div id="app">`，`<script type="module" src="/src/main.ts">`。

- [ ] **Step 2: 实现入口、外壳与路由**

- `main.ts`：`createApp(App).use(createPinia()).use(router).mount('#app')`；`import 'paperform-designer/style.css'`、`import './styles/demo.css'`。
- `App.vue`：顶栏（高 48px，固定）：品牌 `PaperForm Designer`、链接“模板列表”（`router-link to="/"`）、GitHub 链接 `https://github.com/xuxinlong001/paperform-designer`（`target="_blank" rel="noreferrer"`）；`<router-view />`。
- `router.ts`：`createWebHashHistory()`，路由标题 `afterEach` 设置 `document.title`。
- `styles/demo.css`：顶栏/列表页/新建弹层/按钮样式，使用 `--pf-*` 令牌与系统字体；列表卡片网格自适应（`repeat(auto-fill, minmax(280px, 1fr))`），不引入外部字体/图片。

- [ ] **Step 3: 实现 `TemplateListView.vue`**

- 挂载加载 `dataSource.listCategories()` 与 `dataSource.listTemplates()`；分类映射为名称显示。
- 顶部：标题“模板列表” + 操作按钮：`新建模板`（`data-testid="new-template"`）、`导入 JSON`（触发隐藏 `<input type="file" accept=".json,application/json" data-testid="template-import-input">`）、`重置演示数据`（`data-testid="reset-demo"`：`window.confirm` 后 `localStorage.removeItem(LOCAL_DATA_STORAGE_KEY); location.reload()`）。
- 卡片（`data-testid="template-card"`）：名称、分类名、`v{templateVersion}`、更新时间；按钮：`打开设计器`（`data-testid="template-open-${id}"` → `router.push('/designer/' + id)`）、`导出 JSON`（`data-testid="template-export-${id}"`：`Blob` 下载 `templateJson` 为 `${name}.json`）、`删除`（`data-testid="template-delete-${id}"`：`window.confirm` 后 `dataSource.deleteTemplate?.(id)` 并刷新列表）。
- 新建弹层：名称输入 `data-testid="new-template-name"`、分类下拉 `data-testid="new-template-category"`（来自 `listCategories()`）、提交 `data-testid="new-template-submit"`：校验名称非空 → `dataSource.createTemplate({ name, categoryId })` → 跳转 `/designer/:id`；错误用 `ElMessage.error` 或弹层内文本。
- 导入：读取文件文本 → `JSON.parse`；若对象含 `templateJson` 对象取之，否则若含 `elements` 数组与 `fields` 对象取自身；校验 `page` 为对象（缺省时补 A4 默认 page）；`name = templateJson.name || parsed.name || '导入模板'`；`categoryId` 取 `templateJson.categoryId` 若存在于分类列表否则第一个分类；`created = await dataSource.createTemplate({ name, categoryId })` → `await dataSource.saveTemplate({ templateId: created.templateId, categoryId, name, expectedVersion: created.templateVersion, templateJson })` → 刷新列表并跳转设计器；解析失败 `ElMessage.error('JSON 格式无效')`。

- [ ] **Step 4: 实现 `DesignerPage.vue`**

- 读取 `route.params.templateId` 转数字；无效时显示错误与返回链接。
- 渲染 `<PaperFormDesigner :template-id="id" :data-source="dataSource" height="calc(100vh - 48px)" @error="onError" />`；`onError` 用 `ElMessage.error` 提示。

- [ ] **Step 5: 安装并验证 Demo**

Run:
```bash
cd /d/Projects/PaperFormDesigner
pnpm install
pnpm --filter paperform-designer-demo typecheck
pnpm --filter paperform-designer-demo build
ls apps/demo/dist
```
Expected：typecheck PASS；build 成功；`apps/demo/dist/index.html` 存在。

- [ ] **Step 6: 提交**

```bash
git add apps/demo pnpm-lock.yaml
git commit -m "feat: add demo app with template list and local persistence"
```

---

### Task 9: 无头 Edge 冒烟与截图脚本

**Files:**
- Create: `scripts/cdp.mjs`（CDP 辅助：启动/关闭 Edge、连接 WS、`send`、`evaluate`、`waitFor`、`screenshot`、`click`、收集 console 错误）
- Create: `scripts/screenshots.mjs`
- Create: `scripts/smoke.mjs`
- Create: `docs/screenshots/01-template-list.png`、`02-designer.png`、`03-rules.png`、`04-preview.png`

**Interfaces:**
- `scripts/cdp.mjs` 导出 `launchEdge()`, `openPage(cdp, url)`, `waitFor(cdp, expression, timeoutMs)`, `evaluate(cdp, expression)`, `click(cdp, selector)`, `screenshot(cdp, filePath)`, `consoleErrors(cdp)`, `close(cdp)`。
- Edge 路径：`process.env.EDGE_PATH` 或依次探测 `C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`、`C:/Program Files/Microsoft/Edge/Application/msedge.exe`、`C:/Program Files/Google/Chrome/Application/chrome.exe`；启动参数：`--headless=new --disable-gpu --no-first-run --no-default-browser-check --remote-debugging-port=<port> --user-data-dir=<mkdtemp> --window-size=1440,900 about:blank`；端口取 9222，占用则 +1 重试。
- 脚本读取 `DEMO_URL`（默认 `http://127.0.0.1:4173`）；运行前需先启动 `pnpm --filter paperform-designer-demo preview`。

- [ ] **Step 1: 写 `scripts/cdp.mjs`**

实现最小 CDP 客户端：Node 24 全局 `fetch`/`WebSocket`；`spawn` Edge；轮询 `http://127.0.0.1:<port>/json/version` 后 `PUT http://127.0.0.1:<port>/json/new?url=about:blank`（非 200 则取 `/json/list` 的 page 目标）；`Page.enable`、`Runtime.enable`、`Log.enable`；`Emulation.setDeviceMetricsOverride({ width: 1440, height: 900, deviceScaleFactor: 1, mobile: false })`；消息按 `id` 匹配 Promise；收集 `Runtime.exceptionThrown` 与 `Log.entryAdded`（level error）及 `Runtime.consoleAPICalled`（type error）；`close()` 关闭 WS、kill 子进程、删除临时目录。

- [ ] **Step 2: 写并运行 `scripts/smoke.mjs`**

依次断言（任一失败打印原因并以非 0 退出）：
1. `/#/` 等待 `[data-testid="template-card"]` 数量为 3。
2. 点击 `[data-testid="template-open-1"]`，等待 `.pf-paper` 与 `[data-testid^="paper-"]` 数量 > 0；记录标题含 `员工入职登记表`。
3. 点击 `[data-testid="header-save"]`，等待 `[data-testid="header-version"]` 文本为 `v2`；`Page.reload` 后等待 `.pf-paper` 并确认版本仍为 `v2`。
4. 点击 `[data-testid="prop-tab-rules"]`，等待 `[data-testid="rules-panel"]`。
5. 点击 `[data-testid="header-preview"]`，等待 `[data-testid="preview-panel"]`；点击 `[data-testid="preview-mode-edit"]`；等待 `[data-testid="preview-body"] input` 存在；对第一个可见文本输入设值 `smoke-edit` 并派发 `input` 事件，断言值已变；点击 `[data-testid="preview-reset"]`，断言值不再是 `smoke-edit`；点击 `[data-testid="preview-close"]`，断言 `preview-panel` 消失且 `[data-testid="header-dirty"]` 不存在。
6. 返回 `#/`，点击 `[data-testid="new-template"]`，填 `new-template-name = '冒烟模板'`、选 `new-template-category = '1'`，点击 `new-template-submit`，等待 `.pf-paper` 且标题含 `冒烟模板`。
7. 返回 `#/`，断言卡片数为 4；`window.confirm = () => true` 后点击 `[data-testid="template-delete-4"]`，等待卡片数回到 3。
8. 导出：`Page.setDownloadBehavior({ behavior: 'allow', downloadPath: scripts/.tmp/downloads })`（或 `Browser.setDownloadBehavior`），点击 `[data-testid="template-export-1"]`，轮询下载目录出现 `.json` 文件且可解析出 `elements` 数组。
9. 导入：写临时文件 `scripts/.tmp/import.json`（内容 `{ "name": "导入模板", "page": {...A4}, "elements": [], "fields": {}, "logic": { "rules": [] } }`），通过 `DOM.getDocument` + `DOM.querySelector` 找到 `input[data-testid="template-import-input"]`，`DOM.setFileInputFiles` 设置文件；等待卡片数变为 4 且出现“导入模板”。
10. 重置：`window.confirm = () => true`，点击 `[data-testid="reset-demo"]`，等待页面重载后卡片数为 3。
11. 断言 `consoleErrors` 为空。

Run（两个终端或后台进程）：
```bash
cd /d/Projects/PaperFormDesigner
pnpm --filter paperform-designer-demo preview   # 终端 A，保持运行
node scripts/smoke.mjs                           # 终端 B
```
Expected：全部 PASS，退出码 0。

- [ ] **Step 3: 写并运行 `scripts/screenshots.mjs`**

流程：`/#/` 等待卡片 → 截 `docs/screenshots/01-template-list.png`；打开模板 1 → 等待 `.pf-paper` 与元素渲染、等待字体/布局稳定 500ms → 截 `02-designer.png`；点击 `[data-testid="prop-tab-rules"]` 等待 `rules-panel` → 截 `03-rules.png`；点击 `[data-testid="header-preview"]` 等待 `preview-panel`，点击 `preview-mode-edit` 并等待 300ms → 截 `04-preview.png`。

Run: `node scripts/screenshots.mjs` → 生成 4 张 PNG；用 Read 查看每张图确认内容正确（非空白、非报错弹层、无真实数据）。

- [ ] **Step 4: 提交**

```bash
git add scripts docs/screenshots
git commit -m "test: add headless Edge smoke and screenshot scripts"
```

---

### Task 10: README、第三方声明与最终验证

**Files:**
- Modify: `README.md`（新建）、`THIRD_PARTY_NOTICES.md`
- Create: `.github/workflows/deploy-demo.yml`

**Interfaces:**
- README 必须包含：标题与徽章、在线演示链接占位 `https://xuxinlong001.github.io/paperform-designer/`、4 张截图引用 `docs/screenshots/01-template-list.png` 等、功能特性、快速开始、接入指南（props/emits/高度/Pinia/Element Plus 说明）、`DesignerDataSource` 接口表与自定义 HTTP 适配器示例、模板 JSON 结构、目录结构、开发与构建命令、已知限制、许可。

- [ ] **Step 1: 编写 README.md**

按设计文档 §5.10 的 11 节结构编写（中文）；截图使用相对路径 `docs/screenshots/*.png`；快速开始给出：
```bash
pnpm add paperform-designer vue pinia element-plus
```
（注明当前未发布 npm 时可用 `pnpm add ../PaperFormDesigner/packages/designer` 或复制源码）；最小示例：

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

适配器文档列出 9 个方法签名与错误码 `NOT_FOUND` / `VERSION_CONFLICT` / `INVALID_DATA` / `STORAGE_UNAVAILABLE`；给出自定义 HTTP 适配器最小骨架（`fetch` 实现示例）。

- [ ] **Step 2: 更新 THIRD_PARTY_NOTICES.md**

补充 Demo 使用的 `vue-router`（MIT）与开发工具 `Vitest`（MIT），版本以 `pnpm-lock.yaml`/各 package.json 为准；说明无外链 CDN/在线资源。

- [ ] **Step 3: 添加 GitHub Pages workflow**

`.github/workflows/deploy-demo.yml`：

```yaml
name: Deploy Demo

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read
  pages: write
  id-token: write

concurrency:
  group: pages
  cancel-in-progress: true

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 10
      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: pnpm
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter paperform-designer-demo build
        env:
          DEMO_BASE: /paperform-designer/
      - uses: actions/upload-pages-artifact@v3
        with:
          path: apps/demo/dist

  deploy:
    needs: build
    runs-on: ubuntu-latest
    environment:
      name: github-pages
      url: ${{ steps.deployment.outputs.page_url }}
    steps:
      - id: deployment
        uses: actions/deploy-pages@v4
```

- [ ] **Step 4: 最终验证**

Run:
```bash
cd /d/Projects/PaperFormDesigner
pnpm -r typecheck
pnpm -r build
pnpm -r test
grep -rn "vue-router\|api/qcFormWeb\|stores/auth\|utils/permissions\|QcWebApiError\|useAuthStore\|PERM\|fetch(\|qcelement\|QCElementID_\|qcType\|QcIcon\|QcTip\|质控\|患者\|医院\|住院\|文书\|医疗" packages/designer/src --include=*.ts --include=*.vue
grep -rn "qc-\|--qc-\|QcIcon\|QcTip" packages/designer/src
git status --short
```
Expected：全部命令成功；grep 无匹配；无未提交的临时文件/密钥/真实数据。

- [ ] **Step 5: 提交**

```bash
git add README.md THIRD_PARTY_NOTICES.md .github
git commit -m "docs: add README, notices and GitHub Pages workflow"
```

---

### Task 11: 创建 GitHub 仓库、推送并启用 Pages

**Files:**
- Modify: `README.md`（回填实际演示链接/仓库链接）、`apps/demo/src/App.vue`（如 GitHub 用户名/仓库名有变）

**Interfaces:**
- GitHub 仓库 `https://github.com/xuxinlong001/paperform-designer`（公开）；演示页 `https://xuxinlong001.github.io/paperform-designer/`。

- [ ] **Step 1: 确认 gh 登录与工作区干净**

Run: `gh auth status`、`git status --short`、`git log --oneline -3`
Expected：已登录 `xuxinlong001`（有 `repo`/`workflow` 权限）；工作区干净；分支 `main`。

- [ ] **Step 2: 创建公开仓库并推送**

```bash
cd /d/Projects/PaperFormDesigner
gh repo create paperform-designer --public --source=. --remote=origin --push
```

- [ ] **Step 3: 启用 GitHub Pages（Actions 源）并等待部署**

```bash
gh api -X POST repos/xuxinlong001/paperform-designer/pages -f build_type=workflow
gh run list --repo xuxinlong001/paperform-designer --limit 3
gh run watch --repo xuxinlong001/paperform-designer
```
Expected：workflow `Deploy Demo` 成功；`gh api repos/xuxinlong001/paperform-designer/pages` 返回 `html_url` 为 `https://xuxinlong001.github.io/paperform-designer/`。若 `gh api` 创建 Pages 失败，记录错误并停下来请用户在 GitHub Settings → Pages 选择 GitHub Actions 后再继续。

- [ ] **Step 4: 验证演示页可访问并回填 README**

Run:
```bash
curl -s -o /dev/null -w "%{http_code}\n" https://xuxinlong001.github.io/paperform-designer/
```
Expected：200（若环境网络受限则如实记录未验证，并用 `gh run view` 的部署成功作为证据）。将实际演示链接与仓库链接写入 `README.md`（如与占位一致则确认），提交并推送：

```bash
git add README.md apps/demo/src/App.vue
git commit -m "docs: fill GitHub repository and demo links"
git push
```

- [ ] **Step 5: 报告结果**

向用户汇报：仓库地址、演示地址、截图位置、测试/构建/冒烟结果、任何未验证项（如 Pages 外网访问受限）。

---

## Self-Review Notes

- 覆盖检查：设计文档 §5.1 结构→Task 1/8；§5.2 库 API→Task 1/7；§5.3 数据层→Task 4/5；§5.4 重命名→Task 2/3/5/6；§5.5 组件迁移→Task 6；§5.6 本地打印→Task 6；§5.6.1 预览模式→Task 7；§5.7 Demo→Task 8；§5.8 种子→Task 4；§5.9 Pages/仓库→Task 10/11；§5.10 README/截图→Task 9/10；§6 验证→Task 4/5/7/9/10/11。
- 类型一致性：`FormTemplate`/`TemplateRecord`/`FieldLibraryNode`/`FieldLibrary`/`DesignerDataSource` 在 Task 2/4 定义，Task 5/6/7/8 按同名使用；`useDesignerPreview` 的 `setMode/updateField/resetValues/resetAll` 在 Task 7 测试与 `DesignerPreviewDialog` 中一致；store 方法重命名在 Task 5 定义、Task 6 组件调用处同步。
- Review Focus 对应测试：1→Task 4 测试 9/10；2→Task 4 测试 3、Task 5 冲突测试；3→Task 4 测试 4/8、Task 5 空模板/NOT_FOUND 测试；4→Task 7 测试 + Task 9 冒烟第 5 步；5→Task 7 导出/构建检查 + Task 10 README。
