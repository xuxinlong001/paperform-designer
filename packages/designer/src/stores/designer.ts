import { defineStore } from 'pinia'
import { DesignerDataError } from '../data/errors'
import type { DesignerDataSource } from '../data/types'
import type {
  CalcRule,
  CommonHeaderModule,
  DividerElement,
  ElementStyle,
  FieldDef,
  FieldWidget,
  FieldLibraryNode,
  FormTemplate,
  PageConfig,
  TableCellControlMeta,
  TableCellMeta,
  TemplateRecord,
  TemplateElement,
  TextElement
} from '../model/types'
import {
  cloneJson,
  createDefaultLayout,
  elementIdPrefix,
  getPageSize,
  nextElementId
} from '../utils/layout'
import { normalizePageConfig, pageConfigToTemplatePage } from '../utils/page'
import {
  buildTableBindingsFromMatrix,
  cloneCellMeta,
  distributeDims,
  collectCellFieldCodes,
  computeTableCoverage,
  flattenTableCells,
  getFieldWidget,
  presetForKind,
  sumDims,
  tableCellMatrix,
  tableColWidths,
  tableDims,
  tableRowHeights,
  TABLE_MAX_DIM_MM,
  TABLE_MIN_COL_MM,
  TABLE_MIN_ROW_MM,
  type FieldControlPresetKind
} from '../utils/fieldWidget'
import {
  createFieldDefFromLibraryNode,
  findFieldForLibraryNode,
  flattenFieldLibrary
} from '../utils/fieldLibrary'
import {
  buildCommonHeaderModuleFromSelection,
  createCommonHeaderInsertion,
  isCommonHeaderField
} from '../utils/commonHeader'

interface DesignerState {
  templateId: number
  template: TemplateRecord | null
  doc: FormTemplate | null
  selectedId: string | null
  dataSource: DesignerDataSource | null
  fieldLibraryNodes: FieldLibraryNode[]
  fieldLibraryTree: FieldLibraryNode[]
  historyPast: string[]
  historyFuture: string[]
  fieldLibraryLoading: boolean
  fieldLibraryError: string
  commonHeaderModule: CommonHeaderModule | null
  loading: boolean
  saving: boolean
  dirty: boolean
  notice: string
  error: string
}

export const useDesignerStore = defineStore('paperform-designer', {
  state: (): DesignerState => ({
    templateId: 2,
    template: null,
    doc: null,
    selectedId: null,
    dataSource: null,
    fieldLibraryNodes: [],
    fieldLibraryTree: [],
    historyPast: [],
    historyFuture: [],
    fieldLibraryLoading: false,
    fieldLibraryError: '',
    commonHeaderModule: null,
    loading: false,
    saving: false,
    dirty: false,
    notice: '',
    error: ''
  }),
  getters: {
    elements(state): TemplateElement[] {
      return state.doc?.elements ?? []
    },
    fieldsDef(state): Record<string, FieldDef> {
      return state.doc?.fields ?? {}
    },
    rules(state): CalcRule[] {
      return (state.doc?.logic?.rules ?? []) as CalcRule[]
    },
    selectedElement(state): TemplateElement | null {
      if (!state.doc || !state.selectedId) return null
      return state.doc.elements.find((el) => el.id === state.selectedId) ?? null
    },
    selectedFieldName(): string {
      const el = this.selectedElement
      return el && el.type === 'field' ? el.field : ''
    },
    selectedFieldDef(): FieldDef | null {
      const name = this.selectedFieldName
      return name ? this.fieldsDef[name] ?? null : null
    },
  },
  actions: {
    configureDataSource(dataSource: DesignerDataSource) {
      this.dataSource = dataSource
    },

    async load(templateId?: number) {
      if (!this.dataSource) {
        const err = new DesignerDataError('INVALID_DATA', '未配置数据源')
        this.error = err.message
        throw err
      }
      const targetId = templateId ?? this.templateId
      this.loading = true
      this.error = ''
      this.notice = ''
      this.fieldLibraryError = ''
      try {
        this.templateId = targetId
        const dto = await this.dataSource.loadTemplate(targetId)
        this.template = dto
        const doc = cloneJson(dto.templateJson)
        if (!doc.fields) doc.fields = {}
        if (!doc.elements) doc.elements = []
        if (doc.elements.length === 0) {
          doc.elements = createDefaultLayout({ ...doc, templateId: doc.templateId ?? targetId })
          this.dirty = true
          this.notice = '已生成默认布局，请保存模板'
        } else {
          this.dirty = false
        }
        this.doc = doc
        this.selectedId = null
        this.historyPast = []
        this.historyFuture = []
        await Promise.all([this.loadFieldLibrary(), this.loadCommonHeaderModule()])
      } catch (err) {
        this.doc = null
        this.template = null
        this.fieldLibraryNodes = []
        this.fieldLibraryTree = []
        this.error = err instanceof Error ? err.message : '模板加载失败'
        throw err
      } finally {
        this.loading = false
      }
    },

    async loadFieldLibrary() {
      const categoryId = this.template?.categoryId
      if (!categoryId || categoryId <= 0 || !this.dataSource) {
        this.fieldLibraryNodes = []
        this.fieldLibraryTree = []
        this.fieldLibraryError = ''
        return
      }
      this.fieldLibraryLoading = true
      this.fieldLibraryError = ''
      try {
        const library = await this.dataSource.loadFieldLibrary(categoryId)
        const tree = library.tree ?? []
        this.fieldLibraryNodes = flattenFieldLibrary(tree)
        this.fieldLibraryTree = tree
      } catch (err) {
        this.fieldLibraryNodes = []
        this.fieldLibraryTree = []
        this.fieldLibraryError = err instanceof Error ? err.message : '字段库加载失败'
      } finally {
        this.fieldLibraryLoading = false
      }
    },

    async loadCommonHeaderModule() {
      if (!this.dataSource) {
        this.commonHeaderModule = null
        return
      }
      try {
        this.commonHeaderModule = await this.dataSource.getCommonHeaderModule()
      } catch {
        this.commonHeaderModule = null
      }
    },

    async saveSelectedCommonHeader() {
      if (!this.doc) throw new Error('模板尚未加载')
      if (!this.dataSource) throw new DesignerDataError('INVALID_DATA', '未配置数据源')
      const el = this.selectedElement
      const fieldName = el && el.type === 'field' ? el.field : ''
      const def = fieldName ? this.fieldsDef[fieldName] : undefined
      if (!el || !def || !isCommonHeaderField(fieldName, def)) {
        throw new Error('请先选中基础表头')
      }
      const payload = buildCommonHeaderModuleFromSelection(this.doc, el, def)
      const saved = await this.dataSource.saveCommonHeaderModule(payload)
      this.commonHeaderModule = saved ?? payload
      this.notice = '已保存为基础表头'
      return this.commonHeaderModule
    },

    async resetCommonHeaderModule() {
      if (!this.dataSource) throw new DesignerDataError('INVALID_DATA', '未配置数据源')
      await this.dataSource.resetCommonHeaderModule()
      this.commonHeaderModule = null
      this.notice = '已恢复默认基础表头'
    },

    selectElement(id: string | null) {
      this.selectedId = id
    },

    recordHistory() {
      if (!this.doc) return
      this.historyPast.push(JSON.stringify(this.doc))
      if (this.historyPast.length > 60) this.historyPast.shift()
      this.historyFuture = []
    },

    restoreDocFromSnapshot(raw: string) {
      const doc = JSON.parse(raw) as FormTemplate
      if (!doc.fields) doc.fields = {}
      if (!doc.elements) doc.elements = []
      this.doc = doc
      if (this.selectedId && !doc.elements.some((el) => el.id === this.selectedId)) {
        this.selectedId = null
      }
      this.dirty = true
    },

    undo() {
      if (!this.doc || this.historyPast.length === 0) return
      const previous = this.historyPast.pop() as string
      this.historyFuture.push(JSON.stringify(this.doc))
      this.restoreDocFromSnapshot(previous)
    },

    redo() {
      if (!this.doc || this.historyFuture.length === 0) return
      const next = this.historyFuture.pop() as string
      this.historyPast.push(JSON.stringify(this.doc))
      this.restoreDocFromSnapshot(next)
    },

    addLabel(position?: { x: number; y: number }, variant: 'text' | 'title' | 'section' = 'text') {
      if (!this.doc) return
      this.recordHistory()
      const count = this.doc.elements.filter((el) => el.type === 'text').length
      const page = getPageSize(this.doc)
      const isTitle = variant === 'title'
      const isSection = variant === 'section'
      const w = isTitle ? 120 : isSection ? 130 : 80
      const h = isTitle ? 10 : 7
      const x =
        position != null
          ? clampNumber(round2(position.x), 0, page.widthMm - w)
          : Math.min(20 + (count % 4) * 6, Math.max(0, page.widthMm - 60))
      const y =
        position != null
          ? clampNumber(round2(position.y), 0, page.heightMm - h)
          : Math.min(30 + (count % 8) * 8, Math.max(0, page.heightMm - 10))
      const el: TextElement = {
        id: nextElementId('text', this.doc.elements),
        type: 'text',
        x,
        y,
        w,
        h,
        text: isTitle ? '新标题' : isSection ? '新分组标题' : '新标签文本',
        ...(variant !== 'text' ? { variant } : {}),
        style: {
          fontFamily: '宋体',
          fontSizePt: isTitle ? 14 : isSection ? 11 : 10.5,
          fontWeight: isTitle || isSection ? 'bold' : undefined,
          textAlign: 'left'
        }
      }
      this.doc.elements.push(el)
      this.selectElement(el.id)
      this.dirty = true
    },

    addControlField(kind: FieldControlPresetKind, position?: { x: number; y: number }) {
      if (!this.doc) return
      this.recordHistory()
      const preset = presetForKind(kind)
      let index = 1
      let fieldName = `${preset.prefix}_${index}`
      while (this.doc.fields[fieldName]) {
        index += 1
        fieldName = `${preset.prefix}_${index}`
      }
      const extra = cloneJson(preset.extra)
      const inputWidget = ['text', 'textarea', 'number', 'date', 'select'].includes(preset.widget)
      const def: FieldDef = {
        ...extra,
        name: fieldName,
        describe: preset.label,
        controlType: preset.controlType,
        widget: preset.widget,
        editable: true,
        required: false,
        ...(inputWidget ? { placeholder: extra.placeholder ?? `请输入${preset.label}` } : {})
      }
      this.doc.fields[fieldName] = def
      this.addField(fieldName, position, false)
      this.notice = `已添加${preset.label}`
    },

    addDivider(position?: { x: number; y: number }) {
      if (!this.doc) return
      this.recordHistory()
      const page = getPageSize(this.doc)
      const maxBottom = this.doc.elements.reduce((max, el) => Math.max(max, el.y + el.h), 32)
      const w = Math.min(160, Math.max(40, page.widthMm - 40))
      const h = 3
      const x =
        position != null
          ? clampNumber(round2(position.x), 0, page.widthMm - w)
          : 20
      const y =
        position != null
          ? clampNumber(round2(position.y), 0, page.heightMm - h)
          : Math.min(maxBottom + 2, Math.max(0, page.heightMm - 10))
      const el: DividerElement = {
        id: nextElementId('divider', this.doc.elements),
        type: 'divider',
        x,
        y,
        w,
        h,
        style: { lineColor: '#333333', lineWidthMm: 0.4, lineStyle: 'solid' }
      }
      this.doc.elements.push(el)
      this.selectElement(el.id)
      this.dirty = true
      this.notice = '已添加分割线'
    },

    addField(fieldName: string, position?: { x: number; y: number }, record = true) {
      if (!this.doc) return
      const def = this.doc.fields[fieldName]
      if (!def) return
      const existing = this.doc.elements.find(
        (el): el is TemplateElement & { type: 'field'; field: string } =>
          el.type === 'field' && el.field === fieldName
      )
      if (existing) {
        this.selectElement(existing.id)
        return
      }
      if (record) this.recordHistory()
      const page = getPageSize(this.doc)
      const maxBottom = this.doc.elements.reduce((max, el) => Math.max(max, el.y + el.h), 32)
      const widget = getFieldWidget(def)
      const dims: Record<FieldWidget, [number, number]> = {
        text: [95, 7.2],
        textarea: [110, 18],
        number: [60, 7.2],
        date: [60, 7.2],
        select: [80, 7.2],
        checkGroup: [95, 7.2],
        check: [70, 7.2],
        checkbox: [70, 7.2],
        table: [120, 32],
        image: [60, 32],
        barcode: [70, 18],
        qrcode: [28, 28]
      }
      const [w, h] = dims[widget] ?? [95, 7.2]
      const isCheck = widget === 'check' || widget === 'checkbox'
      const x =
        position != null
          ? clampNumber(round2(position.x), 0, page.widthMm - w)
          : isCheck
            ? 25
            : 95
      const y =
        position != null
          ? clampNumber(round2(position.y), 0, page.heightMm - h)
          : Math.min(Math.max(32, maxBottom + 2), Math.max(0, page.heightMm - 8))
      const el: TemplateElement = {
        id: nextElementId(widget, this.doc.elements),
        type: 'field',
        x,
        y,
        w,
        h,
        field: fieldName,
        fieldType: def.controlType,
        style: {
          fontFamily: '宋体',
          fontSizePt: 10.5,
          paddingLeftMm: def.controlType === 'checkGroup' ? 3 : 0
        }
      }
      this.doc.elements.push(el)
      this.selectElement(el.id)
      this.dirty = true
    },

    /** 内部辅助：按字段库节点定位或创建模板字段并写入显式绑定（不记录历史） */
    ensureLibraryField(element: FieldLibraryNode): { fieldName: string; def: FieldDef } {
      if (!this.doc) throw new Error('模板尚未加载')
      const existing = findFieldForLibraryNode(element, this.fieldsDef)
      let fieldName = element.code
      let def: FieldDef
      if (existing) {
        fieldName = existing.fieldName
        def = existing.def
        if (def.fieldId !== element.id) {
          const nodeSysCode = element.sysCode?.trim() || `FieldID_${element.id}`
          def.fieldId = element.id
          if (!def.sysCode || /^FieldID_\d+$/.test(def.sysCode)) def.sysCode = nodeSysCode
          this.dirty = true
        }
      } else {
        const created = createFieldDefFromLibraryNode(element)
        fieldName = created.fieldName
        def = created.def
        if (this.doc.fields[fieldName]) {
          fieldName = `${element.code}_${element.id}`
          def = { ...def, name: fieldName }
        }
        if (!def.describe || def.describe === fieldName) {
          def.describe = (element.name ?? '').trim() || fieldName
        }
        this.doc.fields[fieldName] = def
        this.dirty = true
      }
      return { fieldName, def }
    },

    /** 画布空白处松手放置字段库字段：创建/复用字段并放置控件元素 */
    dropLibraryFieldOnCanvas(element: FieldLibraryNode, position?: { x: number; y: number }) {
      if (!this.doc) return
      this.recordHistory()
      const { fieldName } = this.ensureLibraryField(element)
      this.addField(fieldName, position, false)
      this.notice = `已放置字段 ${fieldName}`
    },

    applyTableMatrixToField(tableFieldName: string, matrix: TableCellMeta[][]) {
      if (!this.doc) return
      const def = this.doc.fields[tableFieldName]
      if (!def) return
      const cols = matrix[0]?.length ?? 0
      def.rows = matrix.length
      def.cols = cols
      def.cells = flattenTableCells(matrix)
      def.bindings = buildTableBindingsFromMatrix(matrix)
      this.dirty = true
    },

    /** 属性台下拉：设置单元格主绑定字段（null 表示解除该单元格全部绑定） */
    setTableCellField(tableFieldName: string, r: number, c: number, fieldName: string | null) {
      if (!this.doc) return
      const def = this.doc.fields[tableFieldName]
      if (!def) return
      const matrix = tableCellMatrix(def).map((row) => row.map((cell) => cloneCellMeta(cell)))
      const covered = computeTableCoverage(matrix)
      const anchor = covered[r]?.[c] ? covered[r][c]! : { anchorR: r, anchorC: c }
      const current = matrix[anchor.anchorR]?.[anchor.anchorC] ?? {}
      if (fieldName == null || fieldName === '') {
        this.removeFieldFromTableCell(tableFieldName, r, c)
        return
      }
      const fieldDef = this.doc.fields[fieldName]
      if (!fieldDef) return
      const controls = extractCellControls(current)
      const widget = getFieldWidget(fieldDef)
      const nextControl: TableCellControlMeta = { field: fieldName, widget, controlType: widget }
      const removedCodes = controls
        .map((ctrl) => controlFieldCode(ctrl))
        .filter((code): code is string => Boolean(code) && code !== fieldName)
      this.recordHistory()
      if (controls.length > 0) controls[0] = nextControl
      else controls.push(nextControl)
      const nextCell: TableCellMeta = { ...current, controls }
      delete nextCell.field
      matrix[anchor.anchorR]![anchor.anchorC] = nextCell
      this.applyTableMatrixToField(tableFieldName, matrix)
      for (const code of removedCodes) this.clearLibraryBindingIfUnused(code)
    },

    /** 解除表格单元格内的字段控件绑定（不传 fieldName 时清除该单元格全部绑定） */
    removeFieldFromTableCell(tableFieldName: string, r: number, c: number, fieldName?: string) {
      if (!this.doc) return
      const def = this.doc.fields[tableFieldName]
      if (!def) return
      const matrix = tableCellMatrix(def).map((row) => row.map((cell) => cloneCellMeta(cell)))
      const covered = computeTableCoverage(matrix)
      const anchor = covered[r]?.[c] ? covered[r][c]! : { anchorR: r, anchorC: c }
      const current = matrix[anchor.anchorR]?.[anchor.anchorC]
      if (!current) return
      const before = extractCellControls(current)
      const remaining = fieldName
        ? before.filter((ctrl) => controlFieldCode(ctrl) !== fieldName)
        : []
      if (before.length === remaining.length) return
      this.recordHistory()
      const nextCell: TableCellMeta = { ...current }
      if (remaining.length > 0) nextCell.controls = remaining
      else delete nextCell.controls
      delete nextCell.field
      matrix[anchor.anchorR]![anchor.anchorC] = nextCell
      this.applyTableMatrixToField(tableFieldName, matrix)
      const remainingCodes = new Set(
        remaining.map((ctrl) => controlFieldCode(ctrl)).filter((code): code is string => Boolean(code))
      )
      for (const ctrl of before) {
        const code = controlFieldCode(ctrl)
        if (code && !remainingCodes.has(code)) this.clearLibraryBindingIfUnused(code)
      }
      this.notice = fieldName ? `已解除字段 ${fieldName} 的绑定` : '已解除单元格绑定'
    },

    /** 字段在画布元素或其他表格单元格中不再被引用时，解除其字段库绑定使字段页状态同步 */
    clearLibraryBindingIfUnused(fieldName: string) {
      if (!this.doc) return
      const def = this.doc.fields[fieldName]
      if (!def) return
      if (def.fieldId == null && !/^FieldID_\d+$/.test(def.sysCode ?? '')) return
      let referenced = false
      for (const el of this.doc.elements) {
        if (el.type !== 'field') continue
        if (el.field === fieldName) {
          referenced = true
          break
        }
        const elDef = this.doc.fields[el.field]
        if (!elDef || getFieldWidget(elDef) !== 'table') continue
        const matrix = tableCellMatrix(elDef)
        const covered = computeTableCoverage(matrix)
        for (let r = 0; r < matrix.length && !referenced; r += 1) {
          for (let c = 0; c < matrix[r].length; c += 1) {
            if (covered[r]?.[c]) continue
            if (collectCellFieldCodes(matrix[r][c]).includes(fieldName)) {
              referenced = true
              break
            }
          }
        }
        if (referenced) break
      }
      if (referenced) return
      delete def.fieldId
      if (/^FieldID_\d+$/.test(def.sysCode ?? '')) delete def.sysCode
    },

    /** 从字段库拖字段到表格单元格：确保字段存在并生成/绑定单元格控件 */
    dropLibraryFieldOnTableCell(
      tableFieldName: string,
      r: number,
      c: number,
      element: FieldLibraryNode
    ) {
      if (!this.doc) return
      if (!this.doc.fields[tableFieldName]) return
      const existing = findFieldForLibraryNode(element, this.fieldsDef)
      const { fieldName } = this.ensureLibraryField(element)
      const def = this.doc.fields[tableFieldName]!
      const matrix = tableCellMatrix(def).map((row) => row.map((cell) => cloneCellMeta(cell)))
      const covered = computeTableCoverage(matrix)
      const anchor = covered[r]?.[c] ? covered[r][c]! : { anchorR: r, anchorC: c }
      const current = matrix[anchor.anchorR]?.[anchor.anchorC] ?? {}
      const controls = extractCellControls(current)
      if (!controls.some((ctrl) => controlFieldCode(ctrl) === fieldName)) {
        this.recordHistory()
        const fieldDef = this.doc.fields[fieldName]!
        const widget = getFieldWidget(fieldDef)
        controls.push({ field: fieldName, widget, controlType: widget })
        const nextCell: TableCellMeta = { ...current, controls }
        delete nextCell.field
        matrix[anchor.anchorR]![anchor.anchorC] = nextCell
        this.applyTableMatrixToField(tableFieldName, matrix)
        this.notice = `已绑定字段 ${fieldName} 到表格单元格`
      } else if (!existing) {
        this.recordHistory()
      }
    },

    /** 从字段库拖选/选择器绑定到表格单元格：仅接受字段库字段，替换该单元格现有绑定 */
    bindLibraryFieldToTableCell(
      tableFieldName: string,
      r: number,
      c: number,
      element: FieldLibraryNode
    ): string {
      if (!this.doc) return ''
      if (!this.doc.fields[tableFieldName]) return ''
      const beforeExisting = findFieldForLibraryNode(element, this.fieldsDef)
      const { fieldName, def } = this.ensureLibraryField(element)
      const fieldDef = this.doc.fields[fieldName] ?? def
      const widget = getFieldWidget(fieldDef)
      const tableDef = this.doc.fields[tableFieldName]!
      const matrix = tableCellMatrix(tableDef).map((row) => row.map((cell) => cloneCellMeta(cell)))
      const covered = computeTableCoverage(matrix)
      const anchor = covered[r]?.[c] ? covered[r][c]! : { anchorR: r, anchorC: c }
      const current = matrix[anchor.anchorR]?.[anchor.anchorC] ?? {}
      const currentCodes = collectCellFieldCodes(current)
      if (currentCodes.length === 1 && currentCodes[0] === fieldName) {
        if (!beforeExisting) this.dirty = true
        return fieldName
      }
      const removedCodes = extractCellControls(current)
        .map((ctrl) => controlFieldCode(ctrl))
        .filter((code): code is string => Boolean(code) && code !== fieldName)
      this.recordHistory()
      const nextCell: TableCellMeta = {
        ...current,
        controls: [{ field: fieldName, widget, controlType: widget }]
      }
      delete nextCell.field
      matrix[anchor.anchorR]![anchor.anchorC] = nextCell
      this.applyTableMatrixToField(tableFieldName, matrix)
      for (const code of removedCodes) this.clearLibraryBindingIfUnused(code)
      this.notice = `已绑定字段 ${fieldName}`
      return fieldName
    },

    /** 在设计器内原地修改表格单元格静态文字（一次提交记一次历史） */
    updateTableCellTextAt(tableFieldName: string, r: number, c: number, text: string) {
      if (!this.doc) return
      const def = this.doc.fields[tableFieldName]
      if (!def) return
      const matrix = tableCellMatrix(def).map((row) => row.map((cell) => cloneCellMeta(cell)))
      const covered = computeTableCoverage(matrix)
      const anchor = covered[r]?.[c] ? covered[r][c]! : { anchorR: r, anchorC: c }
      const current = matrix[anchor.anchorR]?.[anchor.anchorC]
      if (!current || (current.text ?? '') === text) return
      this.recordHistory()
      matrix[anchor.anchorR]![anchor.anchorC] = { ...current, text }
      this.applyTableMatrixToField(tableFieldName, matrix)
    },

    /** 将指定模板字段绑定到字段库节点（显式写入 fieldId；sysCode 仅补空或覆盖 FieldID_ 形式）。 */
    bindFieldToLibraryNode(fieldName: string, nodeId: number | null) {
      if (!this.doc) return
      const def = this.doc.fields[fieldName]
      if (!def) return
      if (nodeId == null) {
        const hadExplicit = def.fieldId != null || /^FieldID_\d+$/.test(def.sysCode ?? '')
        if (!hadExplicit) return
        this.recordHistory()
        delete def.fieldId
        if (/^FieldID_\d+$/.test(def.sysCode ?? '')) delete def.sysCode
        this.dirty = true
        this.notice = `已解除字段 ${fieldName} 的绑定`
        return
      }
      const node = this.fieldLibraryNodes.find((item) => item.id === nodeId)
      if (!node) return
      if (def.fieldId === node.id) return
      this.recordHistory()
      def.fieldId = node.id
      if (!def.sysCode || /^FieldID_\d+$/.test(def.sysCode)) {
        def.sysCode = node.sysCode?.trim() || `FieldID_${node.id}`
      }
      if (!def.describe || def.describe === fieldName) {
        def.describe = (node.name ?? '').trim() || def.describe
      }
      this.dirty = true
      this.notice = `已绑定字段 ${fieldName} → ${node.code}`
    },

    /** 将当前选中的字段绑定到指定字段库节点。 */
    bindSelectedFieldToLibraryNode(nodeId: number | null) {
      const fieldName = this.selectedFieldName
      if (!fieldName) return
      this.bindFieldToLibraryNode(fieldName, nodeId)
    },

    /** 插入基础表头（静态页眉 + 默认绑定表头字段）。 */
    addCommonHeaderModule(position?: { x: number; y: number }) {
      if (!this.doc) return
      this.recordHistory()
      const insertion = createCommonHeaderInsertion(
        this.doc,
        position,
        this.fieldLibraryNodes,
        this.commonHeaderModule
      )
      this.doc.elements.push(insertion.element)
      this.selectElement(insertion.element.id)
      this.dirty = true
      const boundCount = (insertion.fieldDef.cells ?? []).reduce(
        (count, cell) => count + collectCellFieldCodes(cell).length,
        0
      )
      this.notice = boundCount > 0 ? `已插入基础表头，已绑定 ${boundCount} 个表头字段` : '已插入基础表头'
    },

    removeSelected(force = false) {
      if (!this.doc || !this.selectedId) return
      const el = this.doc.elements.find((item) => item.id === this.selectedId)
      if (!el) return
      if (el.locked && !force) {
        this.notice = '元素已锁定，请先解锁'
        return
      }
      this.recordHistory()
      this.doc.elements = this.doc.elements.filter((item) => item.id !== this.selectedId)
      this.selectedId = null
      this.dirty = true
    },

    toggleLocked(id?: string | null) {
      const targetId = id ?? this.selectedId
      if (!this.doc || !targetId) return
      const el = this.doc.elements.find((item) => item.id === targetId)
      if (!el) return
      this.recordHistory()
      el.locked = !el.locked
      this.dirty = true
    },

    duplicateElement(id: string, offset = 3) {
      if (!this.doc) return
      const source = this.doc.elements.find((item) => item.id === id)
      if (!source) return
      this.recordHistory()
      const copy = cloneJson(source)
      copy.id = nextElementId(elementIdPrefix(copy, this.doc.fields), this.doc.elements)
      copy.x = clampNumber(round2(copy.x + offset), 0, 2000)
      copy.y = clampNumber(round2(copy.y + offset), 0, 2000)
      copy.locked = false
      this.doc.elements.push(copy)
      this.selectedId = copy.id
      this.dirty = true
    },

    pasteElement(snapshot: TemplateElement, fieldDef?: FieldDef, position?: { x: number; y: number }) {
      if (!this.doc) return
      this.recordHistory()
      const copy = cloneJson(snapshot)
      copy.id = nextElementId(elementIdPrefix(copy, this.doc.fields), this.doc.elements)
      copy.locked = false
      if (position) {
        copy.x = Math.max(0, round2(position.x))
        copy.y = Math.max(0, round2(position.y))
      } else {
        copy.x = round2(copy.x + 2)
        copy.y = round2(copy.y + 2)
      }
      if (copy.type === 'field' && !this.doc.fields[copy.field] && fieldDef) {
        this.doc.fields[copy.field] = cloneJson(fieldDef)
      }
      this.doc.elements.push(copy)
      this.selectedId = copy.id
      this.dirty = true
    },

    updateElementGeometry(
      patch: Partial<Pick<TemplateElement, 'x' | 'y' | 'w' | 'h'>>,
      record = true,
      edge: 'n' | 'e' | 's' | 'w' | 'se' | 'ne' | 'sw' | 'nw' | 'all' = 'se'
    ) {
      const el = this.selectedElement
      if (!el) return
      if (record) this.recordHistory()
      const prevX = el.x
      const prevY = el.y
      const prevW = el.w
      const prevH = el.h
      if (typeof patch.x === 'number' && Number.isFinite(patch.x)) el.x = Math.max(0, round2(patch.x))
      if (typeof patch.y === 'number' && Number.isFinite(patch.y)) el.y = Math.max(0, round2(patch.y))
      if (typeof patch.w === 'number' && Number.isFinite(patch.w)) el.w = Math.max(2, round2(patch.w))
      if (typeof patch.h === 'number' && Number.isFinite(patch.h)) el.h = Math.max(2, round2(patch.h))
      if (el.type === 'field' && this.doc && (el.w !== prevW || el.h !== prevH)) {
        const def = this.doc.fields[el.field]
        if (def && getFieldWidget(def) === 'table') {
          if (el.w !== prevW) {
            if (edge === 'all') {
              const nextCols = distributeDims(
                el.w,
                tableDims(def).cols,
                tableColWidths(def, prevW),
                TABLE_MIN_COL_MM,
                TABLE_MAX_DIM_MM
              )
              def.colWidths = nextCols
              el.w = sumDims(nextCols)
              def.tableWidthMm = el.w
            } else {
              const widths = tableColWidths(def, prevW)
              const colIndex = edge.includes('w') ? 0 : widths.length - 1
              const nextWidth = clampNumber(
                round2((widths[colIndex] ?? 0) + (el.w - prevW)),
                TABLE_MIN_COL_MM,
                TABLE_MAX_DIM_MM
              )
              widths[colIndex] = nextWidth
              def.colWidths = widths
              el.w = sumDims(widths)
              def.tableWidthMm = el.w
              if (edge.includes('w')) el.x = Math.max(0, round2(prevX + prevW - el.w))
            }
          }
          if (el.h !== prevH) {
            if (edge === 'all') {
              const nextRows = distributeDims(
                el.h,
                tableDims(def).rows,
                tableRowHeights(def, prevH),
                TABLE_MIN_ROW_MM,
                TABLE_MAX_DIM_MM
              )
              def.rowHeights = nextRows
              el.h = sumDims(nextRows)
              def.tableHeightMm = el.h
            } else {
              const heights = tableRowHeights(def, prevH)
              const rowIndex = edge.includes('n') ? 0 : heights.length - 1
              const nextHeight = clampNumber(
                round2((heights[rowIndex] ?? 0) + (el.h - prevH)),
                TABLE_MIN_ROW_MM,
                TABLE_MAX_DIM_MM
              )
              heights[rowIndex] = nextHeight
              def.rowHeights = heights
              el.h = sumDims(heights)
              def.tableHeightMm = el.h
              if (edge.includes('n')) el.y = Math.max(0, round2(prevY + prevH - el.h))
            }
          }
        }
      }
      this.dirty = true
    },

    /** 一次性更新表格元数据（行列/单元格/列宽行高）与表格元素尺寸，只记录一次历史 */
    updateTableLayout(
      fieldName: string,
      patch: Partial<
        Pick<
          FieldDef,
          | 'rows'
          | 'cols'
          | 'cells'
          | 'bindings'
          | 'colWidths'
          | 'rowHeights'
          | 'tableWidthMm'
          | 'tableHeightMm'
        >
      >,
      elementSize?: { w?: number; h?: number },
      record = true
    ) {
      if (!this.doc) return
      const def = this.doc.fields[fieldName]
      if (!def) return
      if (record) this.recordHistory()
      Object.assign(def, patch)
      if (elementSize) {
        const el = this.doc.elements.find(
          (item): item is TemplateElement & { type: 'field'; field: string } =>
            item.type === 'field' && item.field === fieldName
        )
        if (el) {
          if (typeof elementSize.w === 'number' && Number.isFinite(elementSize.w)) {
            el.w = Math.max(2, round2(elementSize.w))
            def.tableWidthMm = el.w
          }
          if (typeof elementSize.h === 'number' && Number.isFinite(elementSize.h)) {
            el.h = Math.max(2, round2(elementSize.h))
            def.tableHeightMm = el.h
          }
        }
      }
      this.dirty = true
    },

    setTableColumnWidth(fieldName: string, index: number, width: number, record = true) {
      if (!this.doc || !Number.isFinite(width)) return
      const def = this.doc.fields[fieldName]
      const el = this.doc.elements.find(
        (item): item is TemplateElement & { type: 'field'; field: string } =>
          item.type === 'field' && item.field === fieldName
      )
      if (!def || !el) return
      const { cols } = tableDims(def)
      if (index < 0 || index >= cols) return
      const current = tableColWidths(def, el.w)
      const page = getPageSize(this.doc)
      const maxTotal = Math.max(
        cols * TABLE_MIN_COL_MM,
        Math.min(TABLE_MAX_DIM_MM * cols, Math.max(cols * TABLE_MIN_COL_MM, page.widthMm - el.x))
      )
      const others = sumDims(current.filter((_, i) => i !== index))
      const maxForCol = Math.max(TABLE_MIN_COL_MM, Math.min(TABLE_MAX_DIM_MM, maxTotal - others))
      const next = clampNumber(round2(width), TABLE_MIN_COL_MM, maxForCol)
      if (Math.abs(current[index]! - next) < 0.005) return
      current[index] = next
      if (record) this.recordHistory()
      def.colWidths = current
      el.w = sumDims(current)
      def.tableWidthMm = el.w
      this.dirty = true
    },

    setTableRowHeight(fieldName: string, index: number, height: number, record = true) {
      if (!this.doc || !Number.isFinite(height)) return
      const def = this.doc.fields[fieldName]
      const el = this.doc.elements.find(
        (item): item is TemplateElement & { type: 'field'; field: string } =>
          item.type === 'field' && item.field === fieldName
      )
      if (!def || !el) return
      const { rows } = tableDims(def)
      if (index < 0 || index >= rows) return
      const current = tableRowHeights(def, el.h)
      const page = getPageSize(this.doc)
      const maxTotal = Math.max(
        rows * TABLE_MIN_ROW_MM,
        Math.min(TABLE_MAX_DIM_MM * rows, Math.max(rows * TABLE_MIN_ROW_MM, page.heightMm - el.y))
      )
      const others = sumDims(current.filter((_, i) => i !== index))
      const maxForRow = Math.max(TABLE_MIN_ROW_MM, Math.min(TABLE_MAX_DIM_MM, maxTotal - others))
      const next = clampNumber(round2(height), TABLE_MIN_ROW_MM, maxForRow)
      if (Math.abs(current[index]! - next) < 0.005) return
      current[index] = next
      if (record) this.recordHistory()
      def.rowHeights = current
      el.h = sumDims(current)
      def.tableHeightMm = el.h
      this.dirty = true
    },

    updateElementStyle(patch: Partial<ElementStyle>, record = true) {
      const el = this.selectedElement
      if (!el) return
      if (record) this.recordHistory()
      const next = { ...(el.style ?? {}), ...patch }
      for (const key of Object.keys(next) as (keyof ElementStyle)[]) {
        if (next[key] === undefined) delete next[key]
      }
      el.style = next
      this.dirty = true
    },

    /** 更新页面级属性（纸张尺寸/方向/页边距/背景色），立即写入模板 page 并参与历史 */
    updatePageConfig(patch: Partial<PageConfig>, record = true) {
      if (!this.doc) return
      if (record) this.recordHistory()
      const current = normalizePageConfig(this.doc.page)
      const merged = normalizePageConfig({
        ...pageConfigToTemplatePage(current),
        ...patch,
        margins: patch.margins ? { ...current.margins, ...patch.margins } : current.margins,
        marginMm: patch.marginMm ?? current.marginMm
      })
      this.doc.page = pageConfigToTemplatePage(merged)
      this.dirty = true
    },

    updateTextElement(patch: Partial<Pick<TextElement, 'text'>>, record = true) {
      const el = this.selectedElement
      if (!el || el.type !== 'text') return
      if (record) this.recordHistory()
      if (typeof patch.text === 'string') el.text = patch.text
      this.dirty = true
    },

    updateTextElementById(id: string, text: string, record = true) {
      if (!this.doc) return
      const el = this.doc.elements.find((item) => item.id === id)
      if (!el || el.type !== 'text') return
      if (el.text === text) return
      if (record) this.recordHistory()
      el.text = text
      this.dirty = true
    },

    updateFieldDef(
      fieldName: string,
      patch: Partial<
        Pick<
          FieldDef,
          | 'describe'
          | 'editable'
          | 'required'
          | 'controlType'
          | 'widget'
          | 'bindLabel'
          | 'codes'
          | 'checkGroupNumber'
          | 'checkMultiple'
          | 'checkedChar'
          | 'uncheckedChar'
          | 'placeholder'
          | 'dateFormat'
          | 'numberPrecision'
          | 'numberMin'
          | 'numberMax'
          | 'rows'
          | 'maxLength'
          | 'src'
          | 'fit'
          | 'alt'
          | 'content'
          | 'format'
          | 'showText'
          | 'errorCorrection'
          | 'rows'
          | 'cols'
          | 'cells'
          | 'bindings'
          | 'colWidths'
          | 'rowHeights'
          | 'tableWidthMm'
          | 'tableHeightMm'
        >
      >
    ) {
      if (!this.doc) return
      const def = this.doc.fields[fieldName]
      if (!def) return
      this.recordHistory()
      const previousWidget = getFieldWidget(def)
      const nextWidget = patch.widget
      const nextControlType = nextWidget ?? patch.controlType ?? def.controlType
      const typeChanged =
        nextControlType !== def.controlType || (nextWidget != null && nextWidget !== previousWidget)
      if (nextWidget) {
        def.widget = nextWidget
        if (nextWidget === 'checkGroup') {
          def.bindLabel = def.bindLabel || '是|否'
          def.codes = def.codes?.length ? def.codes : ['1', '0']
          def.checkGroupNumber = def.codes.length
          def.checkMultiple = def.checkMultiple === true
          def.checkedChar = def.checkedChar || '☑'
          def.uncheckedChar = def.uncheckedChar || '☐'
        } else if (nextWidget === 'select') {
          if (!def.codes?.length) def.codes = ['1', '2', '3']
          if (!def.bindLabel) def.bindLabel = '选项一|选项二|选项三'
          def.checkGroupNumber = def.codes.length
        } else if (nextWidget === 'check' || nextWidget === 'checkbox') {
          def.checkedChar = def.checkedChar || '☑'
          def.uncheckedChar = def.uncheckedChar || '☐'
        } else if (nextWidget === 'table') {
          const tableRows = typeof def.rows === 'number' && def.rows > 0 ? def.rows : 3
          const tableCols = typeof def.cols === 'number' && def.cols > 0 ? def.cols : 3
          def.rows = tableRows
          def.cols = tableCols
          if (!Array.isArray(def.cells) || def.cells.length === 0) {
            def.cells = Array.from({ length: tableRows * tableCols }, (_, i) => ({
              row: Math.floor(i / tableCols),
              col: i % tableCols,
              text: Math.floor(i / tableCols) === 0 ? `列${(i % tableCols) + 1}` : '',
              ...(Math.floor(i / tableCols) === 0 ? { readonly: true } : {})
            }))
          }
          def.bindings = def.bindings ?? []
        } else if (nextWidget === 'barcode') {
          def.content = def.content || '1234567890'
          def.format = def.format || 'CODE128'
          def.showText = def.showText !== false
        } else if (nextWidget === 'qrcode') {
          def.content = def.content || 'PF-DEMO-001'
          def.format = def.format || 'QR'
          def.errorCorrection = def.errorCorrection || 'M'
        } else if (nextWidget === 'image') {
          def.src = def.src || ''
          def.fit = def.fit || 'contain'
        }
      }
      if (nextControlType !== def.controlType) def.controlType = nextControlType
      const { controlType: _controlType, widget: _widget, ...rest } = patch
      Object.assign(def, rest)
      if (patch.codes) {
        def.codes = [...patch.codes]
        def.checkGroupNumber = patch.codes.length || def.checkGroupNumber
      }
      if (typeChanged) {
        const nextWidgetValue = getFieldWidget(def)
        for (const el of this.doc.elements) {
          if (el.type !== 'field') continue
          if (el.field === fieldName) el.fieldType = def.controlType
          const tableDef = this.doc.fields[el.field]
          if (!tableDef || getFieldWidget(tableDef) !== 'table') continue
          const matrix = tableCellMatrix(tableDef).map((row) => row.map((cell) => cloneCellMeta(cell)))
          let matrixChanged = false
          matrix.forEach((row, r) => {
            row.forEach((cell, c) => {
              const controls = extractCellControls(cell)
              if (controls.length === 0) return
              let changed = false
              const nextControls = controls.map((ctrl) => {
                if (controlFieldCode(ctrl) !== fieldName) return ctrl
                if (ctrl.widget === nextWidgetValue && ctrl.controlType === nextWidgetValue) return ctrl
                changed = true
                return { ...ctrl, widget: nextWidgetValue, controlType: nextWidgetValue }
              })
              if (changed) {
                matrix[r]![c] = { ...cell, controls: nextControls }
                matrixChanged = true
              }
            })
          })
          if (matrixChanged) {
            const cols = matrix[0]?.length ?? 0
            tableDef.rows = matrix.length
            tableDef.cols = cols
            tableDef.cells = flattenTableCells(matrix)
            tableDef.bindings = buildTableBindingsFromMatrix(matrix)
          }
        }
      }
      this.dirty = true
    },

    regenerateDefaultLayout() {
      if (!this.doc) return
      this.recordHistory()
      this.doc.elements = createDefaultLayout({ ...this.doc, templateId: this.doc.templateId ?? this.templateId })
      this.selectedId = null
      this.dirty = true
      this.notice = '已生成默认布局'
    },

    ensureRules(): CalcRule[] {
      if (!this.doc) return []
      if (!this.doc.logic) this.doc.logic = {}
      if (!Array.isArray(this.doc.logic.rules)) this.doc.logic.rules = []
      return this.doc.logic.rules as CalcRule[]
    },

    addRule(rule: CalcRule) {
      this.recordHistory()
      const rules = this.ensureRules()
      rules.push(rule)
      this.dirty = true
      this.notice = `已新增联动规则：${rule.name || rule.id || ''}（保存模板后生效）`
    },

    setRule(index: number, rule: CalcRule) {
      const rules = this.ensureRules()
      if (index < 0 || index >= rules.length) return
      this.recordHistory()
      rules[index] = rule
      this.dirty = true
      this.notice = `已更新联动规则：${rule.name || rule.id || ''}（保存模板后生效）`
    },

    removeRule(index: number) {
      const rules = this.ensureRules()
      if (index < 0 || index >= rules.length) return
      this.recordHistory()
      const [removed] = rules.splice(index, 1)
      this.dirty = true
      this.notice = `已删除联动规则：${removed?.name || removed?.id || ''}（保存模板后生效）`
    },

    toggleRuleEnabled(index: number, enabled: boolean) {
      const rules = this.ensureRules()
      const rule = rules[index]
      if (!rule) return
      this.recordHistory()
      rule.enabled = enabled
      this.dirty = true
      this.notice = `规则 ${rule.name || rule.id || ''} 已${enabled ? '启用' : '停用'}（保存模板后生效）`
    },

    async save() {
      if (!this.doc || !this.template || this.saving) return
      if (!this.dataSource) {
        const err = new DesignerDataError('INVALID_DATA', '未配置数据源')
        this.error = err.message
        throw err
      }
      this.saving = true
      this.error = ''
      try {
        const dto = await this.dataSource.saveTemplate({
          templateId: this.template.templateId,
          categoryId: this.template.categoryId,
          name: this.template.name ?? this.doc.name,
          expectedVersion: this.template.templateVersion,
          templateJson: cloneJson(this.doc),
          reason: '设计器保存'
        })
        this.template = dto
        const doc = cloneJson(dto.templateJson)
        if (!doc.fields) doc.fields = {}
        if (!doc.elements) doc.elements = []
        this.doc = doc
        this.selectedId = null
        this.dirty = false
        this.historyPast = []
        this.historyFuture = []
        this.notice = `已保存，模板版本 v${dto.templateVersion}`
      } catch (err) {
        this.error = err instanceof Error ? err.message : '模板保存失败'
        throw err
      } finally {
        this.saving = false
      }
    }
  }
})

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function controlFieldCode(control: TableCellControlMeta): string | undefined {
  const value = control.field
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function extractCellControls(cell: TableCellMeta): TableCellControlMeta[] {
  const list: TableCellControlMeta[] = []
  if (Array.isArray(cell.controls)) {
    for (const raw of cell.controls) {
      if (raw && typeof raw === 'object' && !Array.isArray(raw)) list.push({ ...raw })
    }
  }
  if (typeof cell.field === 'string' && cell.field.trim()) {
    const code = cell.field.trim()
    if (!list.some((ctrl) => controlFieldCode(ctrl) === code)) list.push({ field: code })
  }
  const seen = new Set<string>()
  return list.filter((ctrl) => {
    const code = controlFieldCode(ctrl)
    const key = code ?? `__ctrl_${list.indexOf(ctrl)}`
    if (seen.has(key)) return false
    seen.add(key)
    return true
  })
}
