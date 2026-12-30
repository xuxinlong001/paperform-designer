import type { FieldControlType, FieldDef, FieldWidget, FieldValue, TableCellBinding, TableCellMeta } from '../model/types'
import { getCheckGroupOptions } from './checkGroup'

export type FieldControlPresetKind =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'checkGroupSingle'
  | 'checkGroupMultiple'
  | 'check'
  | 'table'
  | 'image'
  | 'barcode'
  | 'qrcode'

export interface FieldControlPreset {
  kind: FieldControlPresetKind
  label: string
  short: string
  desc: string
  icon: string
  controlType: FieldControlType
  widget: FieldWidget
  prefix: string
  widthMm: number
  heightMm: number
  extra: Partial<FieldDef>
}

/** 普通控件：作为普通控件放置，不可关联/绑定字段（表格单元格内绑定字段不受影响） */
export function isPlainControlWidget(widget: FieldWidget | string | null | undefined): boolean {
  return widget === 'table' || widget === 'image' || widget === 'barcode' || widget === 'qrcode'
}

export function isBindableFieldWidget(
  widget: FieldWidget | string | null | undefined
): widget is FieldWidget {
  return isFieldWidget(String(widget ?? '')) && !isPlainControlWidget(widget as FieldWidget)
}

/** 素材台全部控件预设（均映射到可保存的 controlType + 扩展 widget 元数据） */
export const ALL_CONTROL_PRESETS: FieldControlPreset[] = [
  {
    kind: 'text',
    label: '单行文本',
    short: '单行',
    desc: '单行输入框，值为字符串',
    icon: 'text',
    controlType: 'text',
    widget: 'text',
    prefix: 'Text',
    widthMm: 95,
    heightMm: 7.2,
    extra: { placeholder: '请输入', maxLength: 50 }
  },
  {
    kind: 'textarea',
    label: '多行文本',
    short: '多行',
    desc: '多行输入框，值为字符串',
    icon: 'textarea',
    controlType: 'textarea',
    widget: 'textarea',
    prefix: 'Multiline',
    widthMm: 110,
    heightMm: 18,
    extra: { placeholder: '请输入', rows: 3, maxLength: 200 }
  },
  {
    kind: 'number',
    label: '数值',
    short: '数值',
    desc: '数值输入，支持精度/范围',
    icon: 'number',
    controlType: 'number',
    widget: 'number',
    prefix: 'Number',
    widthMm: 60,
    heightMm: 7.2,
    extra: { placeholder: '请输入数值', numberPrecision: 2 }
  },
  {
    kind: 'date',
    label: '日期',
    short: '日期',
    desc: '日期选择，支持日期格式',
    icon: 'date',
    controlType: 'date',
    widget: 'date',
    prefix: 'Date',
    widthMm: 60,
    heightMm: 7.2,
    extra: { dateFormat: 'YYYY-MM-DD' }
  },
  {
    kind: 'checkGroupSingle',
    label: '选项组（单选）',
    short: '选项',
    desc: '',
    icon: 'checkGroupSingle',
    controlType: 'checkGroup',
    widget: 'checkGroup',
    prefix: 'CheckGroup',
    widthMm: 95,
    heightMm: 7.2,
    extra: {
      bindLabel: '是|否',
      codes: ['1', '0'],
      checkGroupNumber: 2,
      checkMultiple: false,
      checkedChar: '☑',
      uncheckedChar: '☐'
    }
  },
  {
    kind: 'checkGroupMultiple',
    label: '选项组（多选）',
    short: '多选',
    desc: '',
    icon: 'checkGroupMultiple',
    controlType: 'checkGroup',
    widget: 'checkGroup',
    prefix: 'CheckGroup',
    widthMm: 105,
    heightMm: 7.2,
    extra: {
      bindLabel: '选项一|选项二|选项三',
      codes: ['1', '2', '3'],
      checkGroupNumber: 3,
      checkMultiple: true,
      checkedChar: '☑',
      uncheckedChar: '☐'
    }
  },
  {
    kind: 'select',
    label: '下拉选择',
    short: '下拉',
    desc: '单选下拉，值存选项编码',
    icon: 'select',
    controlType: 'select',
    widget: 'select',
    prefix: 'Select',
    widthMm: 80,
    heightMm: 7.2,
    extra: { bindLabel: '选项一|选项二|选项三', codes: ['1', '2', '3'], checkGroupNumber: 3 }
  },
  {
    kind: 'check',
    label: '复选框',
    short: '复选框',
    desc: '单个复选框',
    icon: 'checkbox',
    controlType: 'checkbox',
    widget: 'checkbox',
    prefix: 'Checkbox',
    widthMm: 70,
    heightMm: 7.2,
    extra: { checkedChar: '☑', uncheckedChar: '☐' }
  },
  {
    kind: 'table',
    label: '表格',
    short: '表格',
    desc: '可增删行列、编辑单元格并绑定字段，运行时可填写',
    icon: 'table',
    controlType: 'table',
    widget: 'table',
    prefix: 'Table',
    widthMm: 120,
    heightMm: 32,
    extra: {
      rows: 3,
      cols: 3,
      cells: [
        { row: 0, col: 0, text: '列1', readonly: true },
        { row: 0, col: 1, text: '列2', readonly: true },
        { row: 0, col: 2, text: '列3', readonly: true },
        { row: 1, col: 0, text: '' },
        { row: 1, col: 1, text: '' },
        { row: 1, col: 2, text: '' },
        { row: 2, col: 0, text: '' },
        { row: 2, col: 1, text: '' },
        { row: 2, col: 2, text: '' }
      ],
      bindings: []
    }
  },
  {
    kind: 'image',
    label: '图片',
    short: '图片',
    desc: '本地上传或路径，自托管显示',
    icon: 'image',
    controlType: 'image',
    widget: 'image',
    prefix: 'Image',
    widthMm: 60,
    heightMm: 32,
    extra: { src: '', fit: 'contain' }
  },
  {
    kind: 'barcode',
    label: '条码',
    short: '条码',
    desc: '本地生成一维码，可输入内容',
    icon: 'barcode',
    controlType: 'barcode',
    widget: 'barcode',
    prefix: 'Barcode',
    widthMm: 70,
    heightMm: 18,
    extra: { content: '1234567890', format: 'CODE128', showText: true }
  },
  {
    kind: 'qrcode',
    label: '二维码',
    short: '二维码',
    desc: '本地生成二维码，可输入内容',
    icon: 'qrcode',
    controlType: 'qrcode',
    widget: 'qrcode',
    prefix: 'Qrcode',
    widthMm: 28,
    heightMm: 28,
    extra: { content: 'PF-DEMO-001', format: 'QR', errorCorrection: 'M' }
  }
]

/** 素材台「字段控件」分组：可关联字段的控件 */
export const FIELD_CONTROL_PRESETS: FieldControlPreset[] = ALL_CONTROL_PRESETS.filter(
  (preset) => !isPlainControlWidget(preset.widget)
)

/** 素材台「普通控件」分组：表格、图片、条码、二维码 */
export const PLAIN_CONTROL_PRESETS: FieldControlPreset[] = ALL_CONTROL_PRESETS.filter((preset) =>
  isPlainControlWidget(preset.widget)
)

export function tableDims(def: FieldDef | null | undefined): { rows: number; cols: number } {
  const rawRows = def?.rows
  const rawCols = def?.cols
  const rows =
    typeof rawRows === 'number' && Number.isFinite(rawRows) && rawRows > 0
      ? Math.min(200, Math.floor(rawRows))
      : 3
  const cols =
    typeof rawCols === 'number' && Number.isFinite(rawCols) && rawCols > 0
      ? Math.min(200, Math.floor(rawCols))
      : 3
  return { rows, cols }
}

/** 读取表格单元格矩阵（canonical cells 平铺对象，按 row/col 定位） */
export function tableCellMatrix(def: FieldDef | null | undefined): TableCellMeta[][] {
  const { rows, cols } = tableDims(def)
  const matrix: TableCellMeta[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => ({}))
  )
  const source = def?.cells
  if (!Array.isArray(source)) return matrix
  for (const raw of source) {
    if (!raw || typeof raw !== 'object') continue
    const r = raw.row
    const c = raw.col
    if (typeof r === 'number' && r >= 0 && r < rows && typeof c === 'number' && c >= 0 && c < cols) {
      matrix[r][c] = { ...raw, row: r, col: c }
    }
  }
  return matrix
}

export function cloneCellMeta(cell: TableCellMeta | undefined): TableCellMeta {
  if (!cell) return {}
  const copy = JSON.parse(JSON.stringify(cell)) as TableCellMeta
  delete copy.row
  delete copy.col
  return copy
}

export function flattenTableCells(matrix: TableCellMeta[][]): TableCellMeta[] {
  const cells: TableCellMeta[] = []
  matrix.forEach((row, r) => {
    row.forEach((cell, c) => {
      const next = cloneCellMeta(cell)
      next.row = r
      next.col = c
      cells.push(next)
    })
  })
  return cells
}

export function cellSpanValue(value: unknown): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const n = Math.floor(value)
    return n >= 1 ? Math.min(200, n) : 1
  }
  if (typeof value === 'string' && value.trim() !== '') {
    const n = Number(value)
    if (Number.isFinite(n) && n >= 1) return Math.min(200, Math.floor(n))
  }
  return 1
}

export function cellSpans(cell: TableCellMeta | undefined): { rowSpan: number; colSpan: number } {
  return {
    rowSpan: cellSpanValue(cell?.rowSpan),
    colSpan: cellSpanValue(cell?.colSpan)
  }
}

export interface TableCoverageCell {
  anchorR: number
  anchorC: number
}

/** 计算合并单元格覆盖关系：covered[r][c] 非空表示该坐标被其他单元格合并覆盖 */
export function computeTableCoverage(matrix: TableCellMeta[][]): (TableCoverageCell | null)[][] {
  const rows = matrix.length
  const cols = matrix[0]?.length ?? 0
  const covered: (TableCoverageCell | null)[][] = Array.from({ length: rows }, () =>
    Array.from({ length: cols }, () => null)
  )
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (covered[r][c]) continue
      const { rowSpan, colSpan } = cellSpans(matrix[r]?.[c])
      const maxR = Math.min(rows, r + rowSpan)
      const maxC = Math.min(cols, c + colSpan)
      for (let rr = r; rr < maxR; rr += 1) {
        for (let cc = c; cc < maxC; cc += 1) {
          if (rr === r && cc === c) continue
          if (!covered[rr][cc]) covered[rr][cc] = { anchorR: r, anchorC: c }
        }
      }
    }
  }
  return covered
}

/** 读取单元格上的字段绑定（单元格 field 字符串或 controls 数组中的 field） */
export function collectCellFieldCodes(cell: TableCellMeta | undefined): string[] {
  if (!cell) return []
  const codes: string[] = []
  if (typeof cell.field === 'string' && cell.field.trim()) codes.push(cell.field.trim())
  if (Array.isArray(cell.controls)) {
    for (const control of cell.controls) {
      if (typeof control?.field === 'string' && control.field.trim()) codes.push(control.field.trim())
    }
  }
  return Array.from(new Set(codes))
}

export function buildTableBindings(cells: TableCellMeta[]): TableCellBinding[] {
  const bindings: TableCellBinding[] = []
  const seen = new Set<string>()
  for (const cell of cells) {
    if (typeof cell.row !== 'number' || typeof cell.col !== 'number') continue
    const fields = collectCellFieldCodes(cell)
    for (const field of fields) {
      const key = `${cell.row}:${cell.col}:${field}`
      if (seen.has(key)) continue
      seen.add(key)
      const binding: TableCellBinding = { row: cell.row, col: cell.col, field, code: field }
      if (cell.rowSpan != null && cellSpanValue(cell.rowSpan) > 1) binding.rowSpan = cellSpanValue(cell.rowSpan)
      if (cell.colSpan != null && cellSpanValue(cell.colSpan) > 1) binding.colSpan = cellSpanValue(cell.colSpan)
      bindings.push(binding)
    }
  }
  return bindings
}

/** 按矩阵锚点生成 bindings（忽略被合并覆盖的坐标） */
export function buildTableBindingsFromMatrix(matrix: TableCellMeta[][]): TableCellBinding[] {
  const covered = computeTableCoverage(matrix)
  const cells: TableCellMeta[] = []
  matrix.forEach((row, r) => {
    row.forEach((cell, c) => {
      if (covered[r]?.[c]) return
      cells.push({ ...cell, row: r, col: c })
    })
  })
  return buildTableBindings(cells)
}

export function presetForKind(kind: FieldControlPresetKind): FieldControlPreset {
  return ALL_CONTROL_PRESETS.find((item) => item.kind === kind) ?? ALL_CONTROL_PRESETS[0]
}

export function getFieldWidget(def: FieldDef | null | undefined): FieldWidget {
  if (!def) return 'text'
  if (def.widget) return def.widget
  const controlType = def.controlType
  if (controlType === 'check') return 'check'
  if (controlType === 'checkbox') return 'checkbox'
  if (controlType === 'checkGroup') return 'checkGroup'
  if (
    controlType === 'textarea' ||
    controlType === 'number' ||
    controlType === 'date' ||
    controlType === 'select' ||
    controlType === 'table' ||
    controlType === 'image' ||
    controlType === 'barcode' ||
    controlType === 'qrcode'
  ) {
    return controlType
  }
  return 'text'
}

/** 控件类型的完整名称（属性台、图层等类型标签统一口径） */
export function widgetTypeLabel(
  widget: FieldWidget,
  def?: Pick<FieldDef, 'checkMultiple'> | null
): string {
  switch (widget) {
    case 'text':
      return '单行文本'
    case 'textarea':
      return '多行文本'
    case 'number':
      return '数值'
    case 'date':
      return '日期'
    case 'select':
      return '下拉选择'
    case 'checkGroup':
      return def?.checkMultiple === true ? '选项组（多选）' : '选项组（单选）'
    case 'check':
    case 'checkbox':
      return '复选框'
    case 'table':
      return '表格'
    case 'image':
      return '图片'
    case 'barcode':
      return '条码'
    case 'qrcode':
      return '二维码'
    default:
      return '单行文本'
  }
}

export const TABLE_MIN_COL_MM = 0.5
export const TABLE_MIN_ROW_MM = 0.5
export const TABLE_MAX_DIM_MM = 500

function roundDim(value: number): number {
  return Math.round(value * 100) / 100
}

export function sumDims(values: number[]): number {
  return roundDim(values.reduce((sum, value) => sum + value, 0))
}

function validDimArray(raw: unknown, count: number): number[] | null {
  if (!Array.isArray(raw) || raw.length !== count || count <= 0) return null
  const values: number[] = []
  for (const item of raw) {
    const num = typeof item === 'number' ? item : typeof item === 'string' ? Number(item) : NaN
    if (!Number.isFinite(num) || num <= 0) return null
    values.push(num)
  }
  return values
}

/** 按权重将总尺寸分配到 count 项，保证每项在 [min, max] 且总和等于目标总值（两位小数） */
export function distributeDims(
  total: number,
  count: number,
  weights?: number[],
  min = TABLE_MIN_COL_MM,
  max = TABLE_MAX_DIM_MM
): number[] {
  const n = Math.max(1, count)
  const safeTotal = Math.min(Math.max(total, min * n), max * n)
  const rawWeights =
    weights && weights.length === n && weights.every((value) => Number.isFinite(value) && value > 0)
      ? weights.slice()
      : Array.from({ length: n }, () => 1)
  const out = Array.from({ length: n }, () => 0)
  const active = new Set<number>(Array.from({ length: n }, (_, i) => i))
  let remaining = safeTotal
  let guard = 0
  while (active.size > 0 && guard < n * 2 + 2) {
    guard += 1
    const weightSum = Array.from(active).reduce((sum, i) => sum + rawWeights[i]!, 0) || active.size
    let changed = false
    for (const i of Array.from(active)) {
      const share = remaining * (rawWeights[i]! / weightSum)
      if (share <= min) {
        out[i] = min
        remaining -= min
        active.delete(i)
        changed = true
      } else if (share >= max) {
        out[i] = max
        remaining -= max
        active.delete(i)
        changed = true
      }
    }
    if (active.size > 0 && !changed) {
      const finalWeightSum =
        Array.from(active).reduce((sum, i) => sum + rawWeights[i]!, 0) || active.size
      for (const i of active) out[i] = (remaining * rawWeights[i]!) / finalWeightSum
      break
    }
  }
  const rounded = out.map((value) => roundDim(Math.min(max, Math.max(min, value))))
  let diff = roundDim(safeTotal - sumDims(rounded))
  if (Math.abs(diff) >= 0.01) {
    for (let step = 0; step < n * 4 && Math.abs(diff) >= 0.01; step += 1) {
      const index = step % n
      const delta = Math.abs(diff) >= 0.01 ? Math.sign(diff) * 0.01 : diff
      const next = roundDim(rounded[index]! + delta)
      if (next < min || next > max) continue
      rounded[index] = next
      diff = roundDim(diff - delta)
    }
  }
  return rounded
}

/** 读取表格列宽（mm）；无有效 colWidths 时按总宽等分 */
export function tableColWidths(def: FieldDef | null | undefined, totalWidth?: number): number[] {
  const { cols } = tableDims(def)
  const valid = validDimArray(def?.colWidths, cols)
  if (valid) {
    const currentTotal = sumDims(valid)
    if (totalWidth != null && Number.isFinite(totalWidth) && totalWidth > 0 && Math.abs(totalWidth - currentTotal) >= 0.01) {
      return distributeDims(totalWidth, cols, valid, TABLE_MIN_COL_MM, TABLE_MAX_DIM_MM)
    }
    return valid
  }
  const total =
    totalWidth != null && Number.isFinite(totalWidth) && totalWidth > 0
      ? totalWidth
      : cols * 12
  return distributeDims(total, cols, undefined, TABLE_MIN_COL_MM, TABLE_MAX_DIM_MM)
}

/** 读取表格行高（mm）；无有效 rowHeights 时按总高等分 */
export function tableRowHeights(def: FieldDef | null | undefined, totalHeight?: number): number[] {
  const { rows } = tableDims(def)
  const valid = validDimArray(def?.rowHeights, rows)
  if (valid) {
    const currentTotal = sumDims(valid)
    if (totalHeight != null && Number.isFinite(totalHeight) && totalHeight > 0 && Math.abs(totalHeight - currentTotal) >= 0.01) {
      return distributeDims(totalHeight, rows, valid, TABLE_MIN_ROW_MM, TABLE_MAX_DIM_MM)
    }
    return valid
  }
  const total =
    totalHeight != null && Number.isFinite(totalHeight) && totalHeight > 0
      ? totalHeight
      : rows * 8
  return distributeDims(total, rows, undefined, TABLE_MIN_ROW_MM, TABLE_MAX_DIM_MM)
}

/** 多选能力：选项组 CheckMultiple=true，或下拉选择也可用多选？当前下拉为单选。 */
function formatDateValue(value: unknown, format = 'YYYY-MM-DD'): string {
  const text = value == null ? '' : String(value).trim()
  if (!text) return ''
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text)
  if (!match) return text
  const year = match[1]
  const month = match[2].padStart(2, '0')
  const day = match[3].padStart(2, '0')
  switch (format) {
    case 'YYYY/MM/DD':
      return `${year}/${month}/${day}`
    case 'YYYY年MM月DD日':
      return `${year}年${month}月${day}日`
    case 'MM/DD/YYYY':
      return `${month}/${day}/${year}`
    case 'DD/MM/YYYY':
      return `${day}/${month}/${year}`
    default:
      return `${year}-${month}-${day}`
  }
}

export function toDateInputValue(value: unknown): string {
  const text = value == null ? '' : String(value).trim()
  if (!text) return ''
  const match = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/.exec(text)
  if (!match) return ''
  return `${match[1]}-${match[2].padStart(2, '0')}-${match[3].padStart(2, '0')}`
}

export function formatFieldDisplay(
  def: FieldDef | undefined,
  fieldName: string,
  value: FieldValue
): string {
  if (!def) return typeof value === 'string' ? value : ''
  const widget = getFieldWidget(def)
  if (widget === 'check' || widget === 'checkbox') {
    const checked = widget === 'checkbox' ? value === '1' : value === true
    return checked ? def.checkedChar || '☑' : def.uncheckedChar || '☐'
  }
  if (widget === 'select') {
    const text = typeof value === 'string' ? value : ''
    if (!text) return ''
    const options = getCheckGroupOptions(def, fieldName)
    return text
      .split('|')
      .map((code) => options.find((option) => option.code === code)?.label ?? code)
      .join('、')
  }
  if (widget === 'date') return formatDateValue(value, def.dateFormat || 'YYYY-MM-DD')
  if (widget === 'table' || widget === 'image' || widget === 'barcode' || widget === 'qrcode') {
    return typeof value === 'string' ? value : ''
  }
  if (widget === 'number') {
    const text = typeof value === 'string' ? value : ''
    if (text === '') return ''
    const num = Number(text)
    if (!Number.isFinite(num)) return text
    const precision =
      typeof def.numberPrecision === 'number' && Number.isFinite(def.numberPrecision)
        ? Math.min(6, Math.max(0, Math.round(def.numberPrecision)))
        : null
    if (precision == null) return text
    return num.toFixed(precision)
  }
  return typeof value === 'string' ? value : ''
}

export function isFieldWidget(value: string): value is FieldWidget {
  return [
    'text',
    'textarea',
    'number',
    'date',
    'select',
    'checkGroup',
    'check',
    'checkbox',
    'table',
    'image',
    'barcode',
    'qrcode'
  ].includes(value)
}

export function codeContent(def: FieldDef | undefined, fieldName: string, value?: FieldValue): string {
  const raw = typeof value === 'string' ? value.trim() : ''
  if (raw) return raw
  const fallback = (def?.content ?? '').trim()
  if (fallback) return fallback
  return def?.controlType === 'qrcode' ? fieldName || 'PF-DEMO-001' : '1234567890'
}

/** 字段值是否为空（用于书写页必填校验）：布尔未勾选、复选框 '0'、空白字符串均视为未填 */
export function isFieldValueEmpty(def: FieldDef, value: FieldValue | undefined): boolean {
  const widget = getFieldWidget(def)
  if (widget === 'check') return value !== true
  if (widget === 'checkbox') return value !== '1'
  if (value === undefined || value === null) return true
  return String(value).trim() === ''
}
