import type { RuleCondition, RuleAction } from './calcEngine'

export type FieldControlType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'checkGroup'
  | 'check'
  | 'checkbox'
  | 'table'
  | 'image'
  | 'barcode'
  | 'qrcode'

/** 控件外观；与控件类型契约对齐 */
export type FieldWidget = FieldControlType

export type BorderLineStyle = 'solid' | 'dashed' | 'dotted' | 'double'
export type BorderSideLineStyle = BorderLineStyle | 'none'

export interface BorderSideStyle {
  style?: BorderSideLineStyle
  widthMm?: number
  color?: string
}

export type BorderSide = 'top' | 'right' | 'bottom' | 'left'

export type TableCellAlign = 'left' | 'center' | 'right' | 'justify' | 'start' | 'end'

/** 单元格样式元数据（与 ElementStyle 同名） */
export interface TableCellStyle {
  fontFamily?: string
  fontSizePt?: number | string
  fontWeight?: string | number
  italic?: boolean
  underline?: boolean
  textAlign?: TableCellAlign
  verticalAlign?: 'top' | 'middle' | 'bottom'
  color?: string
  backgroundColor?: string
  bordered?: boolean
  borderStyle?: BorderLineStyle | 'none'
  borderWidthMm?: number | string
  borderColor?: string
  borderSides?: Partial<Record<BorderSide, BorderSideStyle>>
  paddingLeftMm?: number | string
  paddingRightMm?: number | string
  paddingTopMm?: number | string
  paddingBottomMm?: number | string
  lineHeight?: number | string
  [key: string]: unknown
}

/** 单元格内绑定的字段控件（单元格 controls 数组元素） */
export interface TableCellControlMeta extends TableCellStyle {
  field?: string
  widget?: FieldWidget
  controlType?: FieldControlType
  label?: string
  text?: string
  placeholder?: string
  format?: string
  content?: string
  bindLabel?: string
  checkedChar?: string
  uncheckedChar?: string
  dateFormat?: string
  describe?: string
  textAlign?: TableCellAlign
  required?: boolean
  checkMultiple?: boolean
  options?: unknown[]
  codes?: string[]
  [key: string]: unknown
}

/** 表格单元格元数据（合并、样式、字段绑定） */
export interface TableCellMeta extends TableCellStyle {
  row?: number
  col?: number
  rowSpan?: number
  colSpan?: number
  text?: string
  field?: string
  controls?: TableCellControlMeta[]
  readonly?: boolean
  required?: boolean
}

export interface TableCellBinding {
  row: number
  col: number
  field: string
  code?: string
  rowSpan?: number
  colSpan?: number
  [key: string]: unknown
}

export interface FieldDef {
  name: string
  /** 字段库节点显式绑定 */
  fieldId?: number
  describe?: string
  controlType: FieldControlType
  /** 控件外观：单行/多行/数值/日期/下拉/选项组/复选框；缺省时按 controlType 回退 */
  widget?: FieldWidget
  editable?: boolean
  required?: boolean
  sysCode?: string
  placeholder?: string
  bindLabel?: string
  codes?: string[]
  checkGroupNumber?: number
  dateFormat?: string
  numberPrecision?: number
  numberMin?: number | string
  numberMax?: number | string
  rows?: number
  maxLength?: number
  /** 选项组是否多选（默认 false=单选互斥） */
  checkMultiple?: boolean
  checkedChar?: string
  uncheckedChar?: string
  /** image 元数据（契约 canonical） */
  src?: string
  fit?: string
  alt?: string
  /** barcode / qrcode 元数据（契约 canonical） */
  content?: string
  format?: string
  showText?: boolean
  errorCorrection?: string
  /** table 元数据（契约 canonical） */
  cols?: number
  cells?: TableCellMeta[]
  bindings?: TableCellBinding[]
  /** 表格总宽 / 总高（mm）与列宽 / 行高（mm 数值数组，长度分别等于 cols / rows） */
  tableWidthMm?: number
  tableHeightMm?: number
  colWidths?: number[]
  rowHeights?: number[]
}

export interface ElementStyle {
  fontFamily?: string
  fontSizePt?: number
  fontWeight?: 'normal' | 'bold'
  italic?: boolean
  underline?: boolean
  textAlign?: 'left' | 'center' | 'right'
  verticalAlign?: 'top' | 'middle' | 'bottom'
  color?: string
  backgroundColor?: string
  /** 表单单元格/标签边框 */
  bordered?: boolean
  borderColor?: string
  borderStyle?: BorderLineStyle | 'none'
  borderWidthMm?: number
  borderSides?: Partial<Record<BorderSide, BorderSideStyle>>
  paddingLeftMm?: number
  paddingRightMm?: number
  paddingTopMm?: number
  paddingBottomMm?: number
  lineHeight?: number
  /** 层级（数值越大越靠上） */
  zIndex?: number
  /** 分割线样式（纯展示布局） */
  lineColor?: string
  lineWidthMm?: number
  lineStyle?: 'solid' | 'dashed' | 'dotted'
}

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

export interface BaseElement {
  id: string
  x: number
  y: number
  w: number
  h: number
  style?: ElementStyle
  locked?: boolean
}

export interface TextElement extends BaseElement {
  type: 'text'
  text: string
  /** 静态文本/标题/分组标题预设（可选元数据） */
  variant?: 'text' | 'title' | 'section'
}

export interface FieldElement extends BaseElement {
  type: 'field'
  field: string
  fieldType?: FieldControlType
}

export interface DividerElement extends BaseElement {
  type: 'divider'
}

export type TemplateElement = TextElement | FieldElement | DividerElement

export interface CalcRule {
  id?: string
  name?: string
  enabled?: boolean
  triggerType?: number
  fieldNames?: string[]
  when?: RuleCondition
  then?: RuleAction[]
  else?: RuleAction[]
}

export interface TemplateLogic {
  conditions?: unknown[]
  calcMethods?: unknown[]
  rules?: CalcRule[]
}

export type PaperSizeKey = 'A4' | 'A3' | 'A5' | 'B5' | 'Letter' | 'Custom'
export type PageOrientation = 'portrait' | 'landscape'

export interface PageMargins {
  top: number
  right: number
  bottom: number
  left: number
}

export interface TemplatePage {
  widthMm: number
  heightMm: number
  paperSize?: PaperSizeKey
  orientation?: PageOrientation
  marginMm?: number[]
  margins?: PageMargins
  background?: string
}

export interface PageConfig {
  widthMm: number
  heightMm: number
  paperSize: PaperSizeKey
  orientation: PageOrientation
  marginMm: [number, number, number, number]
  margins: PageMargins
  background: string
}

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

/** 基础表头持久化结构：与模板 JSON 同构（elements + fields），可包含保存版本/时间元数据 */
export interface CommonHeaderModule {
  schemaVersion?: number
  name?: string
  elements: TemplateElement[]
  fields?: Record<string, FieldDef>
  version?: number
  updatedAt?: string
  [key: string]: unknown
}

export interface TemplateRecord {
  templateId: number
  categoryId: number | null
  name: string
  templateVersion: number
  templateJson: FormTemplate
  updatedAt: string | null
}

export interface FormCategory {
  categoryId: number
  code: string
  name: string
}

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

export interface TemplateNewPayload {
  name: string
  categoryId: number
}

export type FieldValue = string | boolean

/** 字段无值时的空值（不提供默认值设置） */
export function emptyFieldValue(field: Pick<FieldDef, 'controlType' | 'widget'>): FieldValue {
  if (field.controlType === 'check') return false
  if (field.controlType === 'checkbox' || field.widget === 'checkbox') return '0'
  return ''
}
