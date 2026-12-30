import type {
  CommonHeaderModule,
  FieldDef,
  FieldElement,
  FieldLibraryNode,
  FormTemplate,
  TableCellMeta,
  TemplateElement
} from '../model/types'
import { cloneJson, getPageSize, nextElementId } from './layout'
import {
  buildTableBindingsFromMatrix,
  collectCellFieldCodes,
  flattenTableCells,
  getFieldWidget,
  isPlainControlWidget,
  tableCellMatrix,
  tableDims
} from './fieldWidget'
import { createFieldDefFromLibraryNode } from './fieldLibrary'

export const COMMON_HEADER_FIELD_NAME = 'CommonHeader'
export const COMMON_HEADER_DESCRIBE = '基础表头'
const HEADER_COLS = 10
const HEADER_ROWS = 3
const HEADER_HEIGHT_MM = 23
const HEADER_FONT = '宋体'

export type CommonHeaderSlotKey = 'filler' | 'dept' | 'fillDate' | 'formNo'

interface CommonHeaderSlot {
  key: CommonHeaderSlotKey
  label: string
  code: string
  sysCodes: string[]
  names: string[]
}

const HEADER_INFO_SLOTS: CommonHeaderSlot[] = [
  {
    key: 'filler',
    label: '填报人：',
    code: 'Filler',
    sysCodes: [],
    names: ['填报人', '填写人']
  },
  {
    key: 'dept',
    label: '部门：',
    code: 'Dept',
    sysCodes: [],
    names: ['部门', '科室']
  },
  {
    key: 'fillDate',
    label: '日期：',
    code: 'FillDate',
    sysCodes: [],
    names: ['日期', '填报日期']
  },
  {
    key: 'formNo',
    label: '编号：',
    code: 'FormNo',
    sysCodes: [],
    names: ['编号', '表单编号']
  }
]

function clampNumber(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function headerCellBase() {
  return {
    readonly: true,
    verticalAlign: 'middle' as const,
    bordered: false,
    fontFamily: HEADER_FONT
  }
}

/** 从字段库树的表头分组中取叶子字段（优先 Header 组与 isHeader 标记） */
export function collectDocumentHeaderElements(elements: FieldLibraryNode[]): FieldLibraryNode[] {
  if (elements.length === 0) return []
  const groupIds = new Set<number>()
  for (const el of elements) {
    const isHeaderGroup =
      el.isGroup === true &&
      (el.isHeader === true ||
        el.isCommon === true ||
        el.code?.trim() === 'Header' ||
        (el.name ?? '').trim() === '表头')
    if (isHeaderGroup) groupIds.add(el.id)
  }
  const descendantIds = new Set<number>()
  if (groupIds.size > 0) {
    let expanded = true
    while (expanded) {
      expanded = false
      for (const el of elements) {
        if (el.parentId == null) continue
        if (!groupIds.has(el.parentId) && !descendantIds.has(el.parentId)) continue
        if (descendantIds.has(el.id)) continue
        descendantIds.add(el.id)
        expanded = true
      }
    }
  }
  const seen = new Set<number>()
  const result: FieldLibraryNode[] = []
  for (const el of elements) {
    if (el.isGroup === true) continue
    if (!el.code?.trim()) continue
    const inHeaderGroup = groupIds.has(el.id) || descendantIds.has(el.id)
    const markedHeader = el.isHeader === true || el.isCommon === true || el.categoryId === 0
    if (!inHeaderGroup && !markedHeader) continue
    if (seen.has(el.id)) continue
    seen.add(el.id)
    result.push(el)
  }
  return result
}

function matchHeaderSlot(
  slot: CommonHeaderSlot,
  candidates: FieldLibraryNode[],
  used: Set<number>
): FieldLibraryNode | undefined {
  const available = candidates.filter((el) => !used.has(el.id))
  const code = slot.code.toLowerCase()
  const byCode = available.find((el) => el.code.trim().toLowerCase() === code)
  if (byCode) return byCode
  const sysCodes = new Set(slot.sysCodes.map((value) => value.toLowerCase()))
  const bySys = available.find((el) => sysCodes.has((el.sysCode ?? '').trim().toLowerCase()))
  if (bySys) return bySys
  const names = new Set(slot.names)
  const byName = available.find((el) => names.has((el.name ?? '').trim()))
  if (byName) return byName
  return available.find((el) =>
    slot.names.some((name) => (el.name ?? '').trim().includes(name))
  )
}

function findExistingFieldForHeader(
  doc: FormTemplate,
  node: FieldLibraryNode
): { fieldName: string; def: FieldDef } | null {
  const fields = doc.fields ?? {}
  for (const [fieldName, def] of Object.entries(fields)) {
    if (isPlainControlWidget(getFieldWidget(def))) continue
    if (def.fieldId === node.id) return { fieldName, def }
  }
  const nodeSys = (node.sysCode ?? '').trim().toLowerCase()
  if (nodeSys) {
    for (const [fieldName, def] of Object.entries(fields)) {
      if (isPlainControlWidget(getFieldWidget(def))) continue
      if ((def.sysCode ?? '').trim().toLowerCase() !== nodeSys) continue
      if (def.fieldId != null && def.fieldId !== node.id) continue
      return { fieldName, def }
    }
  }
  const byCode = fields[node.code]
  if (
    byCode &&
    !isPlainControlWidget(getFieldWidget(byCode)) &&
    (byCode.fieldId == null || byCode.fieldId === node.id)
  ) {
    return { fieldName: node.code, def: byCode }
  }
  return null
}

function ensureHeaderFieldBinding(
  doc: FormTemplate,
  node: FieldLibraryNode
): { fieldName: string; def: FieldDef; created: boolean } {
  if (!doc.fields) doc.fields = {}
  const existing = findExistingFieldForHeader(doc, node)
  if (existing) {
    const { fieldName, def } = existing
    def.fieldId = node.id
    const nodeSysCode = node.sysCode?.trim()
    const currentSys = def.sysCode?.trim() ?? ''
    if (nodeSysCode && (!currentSys || /^FieldID_\d+$/.test(currentSys))) {
      def.sysCode = nodeSysCode
    } else if (!currentSys) {
      def.sysCode = nodeSysCode || `FieldID_${node.id}`
    }
    if (!def.describe || def.describe === fieldName) {
      def.describe = (node.name ?? '').trim() || fieldName
    }
    if (!def.controlType) def.controlType = 'text'
    if (!def.widget) def.widget = 'text'
    return { fieldName, def, created: false }
  }
  const created = createFieldDefFromLibraryNode(node)
  let fieldName = created.fieldName
  let def = created.def
  if (doc.fields[fieldName]) {
    fieldName = `${node.code}_${node.id}`
    def = { ...def, name: fieldName }
  }
  if (!def.describe || def.describe === fieldName) {
    def.describe = (node.name ?? '').trim() || fieldName
  }
  doc.fields[fieldName] = def
  return { fieldName, def, created: true }
}

/** 基础表头静态页眉 + 信息行：默认把匹配到的表头字段绑定为单元格内字段控件 */
export function buildCommonHeaderCells(
  boundFields: Partial<Record<CommonHeaderSlotKey, string>> = {}
): TableCellMeta[] {
  const base = headerCellBase()
  const cells: TableCellMeta[] = [
    {
      ...base,
      row: 0,
      col: 0,
      colSpan: HEADER_COLS,
      text: '表单名称',
      textAlign: 'center',
      fontSizePt: 10.5,
      color: '#4a4a4a'
    },
    {
      ...base,
      row: 1,
      col: 0,
      colSpan: HEADER_COLS,
      text: '表单标题',
      textAlign: 'center',
      fontSizePt: 15,
      color: '#1f1f1f'
    }
  ]
  HEADER_INFO_SLOTS.forEach((slot, index) => {
    const labelCol = index * 2
    cells.push({
      ...base,
      row: 2,
      col: labelCol,
      text: slot.label,
      textAlign: 'left',
      fontSizePt: 9.5,
      color: '#666666',
      paddingLeftMm: labelCol === 0 ? 0 : 0.4
    })
    const fieldName = boundFields[slot.key]
    const valueCell: TableCellMeta = {
      ...base,
      readonly: false,
      row: 2,
      col: labelCol + 1,
      textAlign: 'left',
      fontSizePt: 9.5,
      color: '#1f1f1f',
      paddingLeftMm: 0.4
    }
    if (fieldName) {
      valueCell.controls = [{ field: fieldName, widget: 'text', controlType: 'text' }]
    } else {
      valueCell.text = ''
    }
    cells.push(valueCell)
  })
  return cells
}

export function buildCommonHeaderFieldDef(
  name = COMMON_HEADER_FIELD_NAME,
  boundFields: Partial<Record<CommonHeaderSlotKey, string>> = {}
): FieldDef {
  const cells = buildCommonHeaderCells(boundFields)
  const matrix = tableCellMatrix({
    name,
    describe: COMMON_HEADER_DESCRIBE,
    controlType: 'table',
    widget: 'table',
    rows: HEADER_ROWS,
    cols: HEADER_COLS,
    cells
  })
  return {
    name,
    describe: COMMON_HEADER_DESCRIBE,
    controlType: 'table',
    widget: 'table',
    editable: true,
    required: false,
    rows: HEADER_ROWS,
    cols: HEADER_COLS,
    cells,
    bindings: buildTableBindingsFromMatrix(matrix)
  }
}

function uniqueHeaderFieldName(fields: Record<string, FieldDef>): string {
  if (!fields[COMMON_HEADER_FIELD_NAME]) return COMMON_HEADER_FIELD_NAME
  let index = 2
  while (fields[`${COMMON_HEADER_FIELD_NAME}_${index}`]) index += 1
  return `${COMMON_HEADER_FIELD_NAME}_${index}`
}

export interface CommonHeaderInsertion {
  fieldName: string
  fieldDef: FieldDef
  element: FieldElement
  affectedFields: string[]
}

/** 判断模板字段是否为基础表头字段（规范名 CommonHeader / 去重后缀 / 描述基础表头） */
export function isCommonHeaderField(fieldName: string, def?: FieldDef | null): boolean {
  if (!fieldName) return false
  if (/^CommonHeader(_\d+)?$/.test(fieldName)) return true
  return (def?.describe ?? '').trim() === COMMON_HEADER_DESCRIBE
}

/** 从画布选中的基础表头元素构建可保存的模块 JSON（表格字段定义 + 被引用字段元数据） */
export function buildCommonHeaderModuleFromSelection(
  doc: FormTemplate,
  element: TemplateElement,
  fieldDef: FieldDef,
  name = COMMON_HEADER_DESCRIBE
): CommonHeaderModule {
  const matrix = tableCellMatrix(fieldDef)
  const referenced = new Set<string>()
  matrix.forEach((row) =>
    row.forEach((cell) => collectCellFieldCodes(cell).forEach((code) => referenced.add(code)))
  )
  const headerDef = cloneJson(fieldDef)
  headerDef.name = COMMON_HEADER_FIELD_NAME
  headerDef.describe = COMMON_HEADER_DESCRIBE
  const fields: Record<string, FieldDef> = { [COMMON_HEADER_FIELD_NAME]: headerDef }
  for (const code of referenced) {
    if (code === COMMON_HEADER_FIELD_NAME) continue
    const def = doc.fields?.[code]
    if (def) fields[code] = cloneJson(def)
  }
  const headerElement: FieldElement = {
    id: nextElementId('table', []),
    type: 'field',
    field: COMMON_HEADER_FIELD_NAME,
    fieldType: 'table',
    x: element.x,
    y: element.y,
    w: element.w,
    h: element.h,
    ...(element.style ? { style: cloneJson(element.style) } : {})
  }
  return { name, elements: [headerElement], fields }
}

function findSavedHeaderField(
  module: CommonHeaderModule
): { fieldName: string; def: FieldDef; element?: TemplateElement } | null {
  const fields = module.fields && typeof module.fields === 'object' ? module.fields : {}
  const elements = Array.isArray(module.elements) ? module.elements : []
  const element = elements.find(
    (item): item is FieldElement =>
      Boolean(item) && item.type === 'field' && typeof item.field === 'string' && item.field.trim() !== ''
  )
  let fieldName = element?.field ?? ''
  let def = fieldName ? fields[fieldName] : undefined
  if (!def) {
    for (const [key, value] of Object.entries(fields)) {
      if (!value || typeof value !== 'object') continue
      if (getFieldWidget(value) === 'table') {
        fieldName = key
        def = value
        break
      }
    }
  }
  if (!def || getFieldWidget(def) !== 'table') return null
  return { fieldName: fieldName || COMMON_HEADER_FIELD_NAME, def, element }
}

function findMatchingFieldLibraryNode(
  def: FieldDef,
  nodes: FieldLibraryNode[]
): FieldLibraryNode | undefined {
  if (def.fieldId != null) {
    const byId = nodes.find((el) => el.id === def.fieldId)
    if (byId) return byId
  }
  const sysCode = (def.sysCode ?? '').trim().toLowerCase()
  if (sysCode) {
    const bySys = nodes.find((el) => (el.sysCode ?? '').trim().toLowerCase() === sysCode)
    if (bySys) return bySys
  }
  const code = (def.name ?? '').trim().toLowerCase()
  if (code) {
    const byCode = nodes.find((el) => (el.code ?? '').trim().toLowerCase() === code)
    if (byCode) return byCode
  }
  const describe = (def.describe ?? '').trim()
  if (describe) {
    const byName = nodes.find((el) => (el.name ?? '').trim() === describe)
    if (byName) return byName
  }
  return undefined
}

function buildSavedCommonHeaderInsertion(
  doc: FormTemplate,
  position: { x: number; y: number } | undefined,
  fieldLibraryNodes: FieldLibraryNode[],
  module: CommonHeaderModule | null | undefined
): CommonHeaderInsertion | null {
  if (!module) return null
  const saved = findSavedHeaderField(module)
  if (!saved) return null
  const savedFields =
    module.fields && typeof module.fields === 'object' ? module.fields : ({} as Record<string, FieldDef>)
  const page = getPageSize(doc)
  const matrixSource = tableCellMatrix(saved.def)
  const hasContent = matrixSource.some((row) =>
    row.some((cell) => Object.keys(cell).length > 0)
  )
  if (!hasContent) return null
  const nextMatrix = matrixSource.map((row) => row.map((cell) => cloneJson(cell)))
  const { rows, cols } = tableDims(saved.def)
  const cells = flattenTableCells(nextMatrix)
  if (!doc.fields) doc.fields = {}
  const affectedFields: string[] = []
  const referenced = new Set<string>()
  nextMatrix.forEach((row) =>
    row.forEach((cell) => collectCellFieldCodes(cell).forEach((code) => referenced.add(code)))
  )
  for (const code of referenced) {
    if (doc.fields[code]) continue
    const savedDef = savedFields[code]
    if (savedDef && typeof savedDef === 'object') {
      const created = cloneJson(savedDef)
      created.name = code
      const node = findMatchingFieldLibraryNode(created, fieldLibraryNodes)
      if (node) {
        created.fieldId = node.id
        const sys = node.sysCode?.trim()
        if (sys) created.sysCode = sys
        if (!created.describe || created.describe === code) {
          created.describe = (node.name ?? '').trim() || created.describe
        }
      }
      doc.fields[code] = created
      affectedFields.push(code)
      continue
    }
    const node = fieldLibraryNodes.find((el) => (el.code ?? '').trim() === code)
    if (node) {
      const binding = ensureHeaderFieldBinding(doc, node)
      if (!affectedFields.includes(binding.fieldName)) affectedFields.push(binding.fieldName)
    } else {
      doc.fields[code] = {
        name: code,
        describe: code,
        controlType: 'text',
        widget: 'text',
        editable: true,
        required: false
      }
      affectedFields.push(code)
    }
  }
  const fieldName = uniqueHeaderFieldName(doc.fields)
  const def: FieldDef = {
    ...cloneJson(saved.def),
    name: fieldName,
    describe: (saved.def.describe ?? '').trim() || COMMON_HEADER_DESCRIBE,
    controlType: 'table',
    widget: 'table',
    editable: saved.def.editable !== false,
    required: saved.def.required === true,
    rows,
    cols,
    cells,
    bindings: buildTableBindingsFromMatrix(nextMatrix)
  }
  if (Array.isArray(saved.def.colWidths) && saved.def.colWidths.length === cols) {
    def.colWidths = saved.def.colWidths.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)
    if (def.colWidths.length !== cols) delete def.colWidths
  } else {
    delete def.colWidths
  }
  if (Array.isArray(saved.def.rowHeights) && saved.def.rowHeights.length === rows) {
    def.rowHeights = saved.def.rowHeights.map((v) => Number(v)).filter((v) => Number.isFinite(v) && v > 0)
    if (def.rowHeights.length !== rows) delete def.rowHeights
  } else {
    delete def.rowHeights
  }
  doc.fields[fieldName] = def
  if (!affectedFields.includes(fieldName)) affectedFields.push(fieldName)
  const sourceElement = saved.element
  const width = clampNumber(
    typeof sourceElement?.w === 'number' && sourceElement.w > 0 ? sourceElement.w : page.widthMm - 30,
    20,
    Math.max(20, page.widthMm)
  )
  const height = clampNumber(
    typeof sourceElement?.h === 'number' && sourceElement.h > 0 ? sourceElement.h : HEADER_HEIGHT_MM,
    8,
    Math.max(8, page.heightMm)
  )
  const x = position
    ? clampNumber(Math.round(position.x * 100) / 100, 0, Math.max(0, page.widthMm - width))
    : 15
  const y = position
    ? clampNumber(Math.round(position.y * 100) / 100, 0, Math.max(0, page.heightMm - height))
    : 8
  const element: FieldElement = {
    id: nextElementId('table', doc.elements),
    type: 'field',
    field: fieldName,
    fieldType: 'table',
    x,
    y,
    w: width,
    h: height,
    style: cloneJson(sourceElement?.style ?? {
      fontFamily: HEADER_FONT,
      fontSizePt: 9.5,
      textAlign: 'left'
    })
  }
  return { fieldName, fieldDef: def, element, affectedFields }
}

/**
 * 生成可复用的基础表头（表格控件）：优先使用已保存的版本；
 * 无保存值时回退内置默认（居中表单名称/标题静态文本 + 信息行），
 * 默认绑定表头字段（填报人/部门/日期/编号，按编码/系统编码/名称匹配），
 * 绑定字段自动写入模板字段定义，插入后仍可改字/解绑/重绑。
 */
export function createCommonHeaderInsertion(
  doc: FormTemplate,
  position?: { x: number; y: number },
  fieldLibraryNodes: FieldLibraryNode[] = [],
  module?: CommonHeaderModule | null
): CommonHeaderInsertion {
  const savedInsertion = buildSavedCommonHeaderInsertion(doc, position, fieldLibraryNodes, module)
  if (savedInsertion) return savedInsertion
  if (!doc.fields) doc.fields = {}
  const headerElements = collectDocumentHeaderElements(fieldLibraryNodes)
  const used = new Set<number>()
  const boundFields: Partial<Record<CommonHeaderSlotKey, string>> = {}
  const affectedFields: string[] = []
  for (const slot of HEADER_INFO_SLOTS) {
    const matched = matchHeaderSlot(slot, headerElements, used)
    if (!matched) continue
    used.add(matched.id)
    const { fieldName } = ensureHeaderFieldBinding(doc, matched)
    boundFields[slot.key] = fieldName
    if (!affectedFields.includes(fieldName)) affectedFields.push(fieldName)
  }

  const fieldName = uniqueHeaderFieldName(doc.fields)
  const fieldDef = buildCommonHeaderFieldDef(fieldName, boundFields)
  doc.fields[fieldName] = fieldDef
  if (!affectedFields.includes(fieldName)) affectedFields.push(fieldName)

  const page = getPageSize(doc)
  const width = Math.max(100, Math.min(200, page.widthMm - 30))
  const height = HEADER_HEIGHT_MM
  const x = position
    ? Math.min(Math.max(0, Math.round(position.x * 100) / 100), Math.max(0, page.widthMm - width))
    : 15
  const y = position
    ? Math.min(Math.max(0, Math.round(position.y * 100) / 100), Math.max(0, page.heightMm - height))
    : 8
  const element: FieldElement = {
    id: nextElementId('table', doc.elements),
    type: 'field',
    field: fieldName,
    fieldType: 'table',
    x,
    y,
    w: width,
    h: height,
    style: {
      fontFamily: HEADER_FONT,
      fontSizePt: 9.5,
      textAlign: 'left'
    }
  }
  return { fieldName, fieldDef, element, affectedFields }
}
