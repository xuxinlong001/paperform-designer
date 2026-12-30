import type { CSSProperties } from 'vue'
import type {
  ElementStyle,
  FieldControlType,
  FieldDef,
  FieldWidget,
  TableCellControlMeta,
  TableCellMeta
} from '../model/types'
import { cssFontFamily } from './elementStyle'
import { getFieldWidget, isFieldWidget } from './fieldWidget'

function toNumber(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value)
    if (Number.isFinite(num)) return num
  }
  return undefined
}

export function cellTextAlign(cell: TableCellMeta | TableCellControlMeta): string | undefined {
  const value = cell.textAlign
  return typeof value === 'string' ? value : undefined
}

export function cellBackground(cell: TableCellMeta | TableCellControlMeta): string | undefined {
  const value = cell.backgroundColor
  return typeof value === 'string' && value ? value : undefined
}

export function cellForeground(cell: TableCellMeta | TableCellControlMeta): string | undefined {
  const value = cell.color
  return typeof value === 'string' && value ? value : undefined
}

export function cellFontSizePt(cell: TableCellMeta | TableCellControlMeta): number | undefined {
  return toNumber(cell.fontSizePt)
}

export function cellFontFamilyValue(cell: TableCellMeta | TableCellControlMeta): string | undefined {
  const value = cell.fontFamily
  return typeof value === 'string' && value ? value : undefined
}

export function cellVerticalAlignValue(cell: TableCellMeta | TableCellControlMeta): string | undefined {
  const value = cell.verticalAlign
  return typeof value === 'string' && value ? value : undefined
}

export function cellItalicFlag(cell: TableCellMeta | TableCellControlMeta): boolean {
  return cell.italic === true
}

export function cellUnderlineFlag(cell: TableCellMeta | TableCellControlMeta): boolean {
  return cell.underline === true
}

export function cellLineHeightValue(cell: TableCellMeta | TableCellControlMeta): number | undefined {
  return toNumber(cell.lineHeight)
}

export function cellBold(cell: TableCellMeta | TableCellControlMeta): boolean {
  const weight = cell.fontWeight
  if (typeof weight === 'number') return weight >= 600
  if (typeof weight === 'string') {
    const normalized = weight.trim().toLowerCase()
    if (normalized === 'bold' || normalized === 'bolder') return true
    if (normalized === 'normal' || normalized === 'lighter') return false
    const num = Number(normalized)
    if (Number.isFinite(num)) return num >= 600
  }
  return false
}

function unitMm(value: number): string {
  return `${Math.max(0, value)}mm`
}

/** 单元格边框 CSS（直接样式键与分边 borderSides） */
export function cellStyleToCss(cell: TableCellMeta | TableCellControlMeta): CSSProperties {
  const css: CSSProperties = {}
  const fontFamily = cellFontFamilyValue(cell)
  if (fontFamily) css.fontFamily = cssFontFamily(fontFamily)
  const fontSize = cellFontSizePt(cell)
  if (fontSize != null) css.fontSize = `${Math.max(1, Math.min(200, fontSize))}pt`
  if (cell.fontWeight !== undefined) css.fontWeight = cell.fontWeight as CSSProperties['fontWeight']
  if (cell.italic === true) css.fontStyle = 'italic'
  if (cell.underline === true) css.textDecoration = 'underline'
  const align = cellTextAlign(cell)
  if (align) css.textAlign = align as CSSProperties['textAlign']
  const verticalAlign = cellVerticalAlignValue(cell)
  if (verticalAlign) css.verticalAlign = verticalAlign as CSSProperties['verticalAlign']
  const color = cellForeground(cell)
  if (color) css.color = color
  const background = cellBackground(cell)
  if (background) css.backgroundColor = background
  const lineHeight = cellLineHeightValue(cell)
  if (lineHeight != null && lineHeight > 0) css.lineHeight = lineHeight

  const paddingLeft = toNumber(cell.paddingLeftMm)
  if (paddingLeft != null) css.paddingLeft = unitMm(paddingLeft)
  const paddingRight = toNumber(cell.paddingRightMm)
  if (paddingRight != null) css.paddingRight = unitMm(paddingRight)
  const paddingTop = toNumber(cell.paddingTopMm)
  if (paddingTop != null) css.paddingTop = unitMm(paddingTop)
  const paddingBottom = toNumber(cell.paddingBottomMm)
  if (paddingBottom != null) css.paddingBottom = unitMm(paddingBottom)

  const bordered = cell.bordered
  const borderStyle = cell.borderStyle
  const borderWidth = toNumber(cell.borderWidthMm)
  const borderColor = cell.borderColor
  if (bordered === false || borderStyle === 'none' || borderWidth === 0) {
    css.borderStyle = 'none'
  } else if (borderStyle !== undefined || borderWidth != null || borderColor !== undefined) {
    const width = borderWidth != null ? Math.max(0, Math.min(50, borderWidth)) : 0.2
    const style = typeof borderStyle === 'string' ? borderStyle : 'solid'
    const color = typeof borderColor === 'string' && borderColor ? borderColor : '#333333'
    css.border = width > 0 ? `${width}mm ${style} ${color}` : 'none'
  }

  const sides = cell.borderSides
  if (sides) {
    for (const sideKey of ['top', 'right', 'bottom', 'left'] as const) {
      const side = sides[sideKey]
      if (!side) continue
      const cssKey = `border${sideKey.charAt(0).toUpperCase()}${sideKey.slice(1)}` as
        | 'borderTop'
        | 'borderRight'
        | 'borderBottom'
        | 'borderLeft'
      const widthMm = typeof side.widthMm === 'number' && Number.isFinite(side.widthMm) ? side.widthMm : undefined
      if (side.style === 'none' || widthMm === 0) {
        css[cssKey] = 'none'
        continue
      }
      const width = widthMm != null ? widthMm : 0.2
      if (width < 0) continue
      const style = side.style ?? (typeof borderStyle === 'string' && borderStyle !== 'none' ? borderStyle : 'solid')
      const color = side.color ?? (typeof borderColor === 'string' && borderColor ? borderColor : '#333333')
      css[cssKey] = `${Math.min(50, width)}mm ${style} ${color}`
    }
  }
  return css
}

/** 单元格是否存在可见边框（默认表格边框视为有边框；显式无边框/四边 none 时返回 false） */
export function cellHasVisibleBorder(cell: TableCellMeta): boolean {
  const css = cellStyleToCss(cell) as Record<string, unknown>
  const sideValues = (['borderTop', 'borderRight', 'borderBottom', 'borderLeft'] as const)
    .map((key) => css[key])
    .filter((value): value is string => typeof value === 'string')
  const visible = (value: string) => value !== 'none' && value !== '0' && !/^0(?:\.0+)?(?:mm|px)?\s/.test(value)
  if (sideValues.some(visible)) return true
  if (sideValues.length === 4) return false
  const base = css.border
  if (typeof base === 'string') return visible(base)
  if (css.borderStyle === 'none') return false
  return true
}

function applyMetaTextStyle(
  target: ElementStyle,
  meta: TableCellMeta | TableCellControlMeta
): void {
  const fontFamily = cellFontFamilyValue(meta)
  if (fontFamily) target.fontFamily = fontFamily
  const fontSize = cellFontSizePt(meta)
  if (fontSize != null) target.fontSizePt = Math.max(1, Math.min(200, fontSize))
  if (meta.fontWeight !== undefined) {
    target.fontWeight = cellBold(meta) ? 'bold' : 'normal'
  }
  if (meta.italic !== undefined) target.italic = meta.italic === true
  if (meta.underline !== undefined) target.underline = meta.underline === true
  const align = cellTextAlign(meta)
  if (align === 'left' || align === 'center' || align === 'right') target.textAlign = align
  else if (align === 'start') target.textAlign = 'left'
  else if (align === 'end') target.textAlign = 'right'
  const verticalAlign = cellVerticalAlignValue(meta)
  if (verticalAlign === 'top' || verticalAlign === 'middle' || verticalAlign === 'bottom') {
    target.verticalAlign = verticalAlign
  }
  const color = cellForeground(meta)
  if (color) target.color = color
  const lineHeight = cellLineHeightValue(meta)
  if (lineHeight != null && lineHeight > 0) target.lineHeight = lineHeight
}

/**
 * 单元格内控件的文字样式优先级：控件自身 > 单元格 > 表格元素整体样式。
 * 未显式设置的项逐级回退，最终由 fieldControlStyle 补默认值。
 */
export function mergeTableTextStyle(
  tableStyle: ElementStyle | undefined,
  cell: TableCellMeta,
  control?: TableCellControlMeta
): ElementStyle {
  const merged: ElementStyle = tableStyle ? { ...tableStyle } : {}
  applyMetaTextStyle(merged, cell)
  if (control) applyMetaTextStyle(merged, control)
  return merged
}

export interface ResolvedCellControl {
  key: string
  field?: string
  def?: FieldDef
  renderDef: FieldDef
  control: TableCellControlMeta
  widget: FieldWidget
  label?: string
  placeholder?: string
  readonly: boolean
  style: CSSProperties
}

function syntheticFieldDef(
  control: TableCellControlMeta,
  cell: TableCellMeta,
  widget: FieldWidget
): FieldDef {
  const source = { ...cell, ...control }
  const record = source as unknown as Record<string, unknown>
  const def: FieldDef = {
    name: control.field || 'cell-control',
    describe: control.describe || control.label || control.text || '',
    controlType: widget as FieldControlType,
    widget,
    editable: control.readonly !== true && cell.readonly !== true,
    required: control.required === true,
    placeholder: typeof record.placeholder === 'string' ? record.placeholder : undefined
  }
  if (typeof record.bindLabel === 'string') def.bindLabel = record.bindLabel
  if (Array.isArray(record.codes)) def.codes = record.codes.filter((c): c is string => typeof c === 'string')
  if (Array.isArray(record.options)) {
    const labels: string[] = []
    const codes: string[] = []
    for (const option of record.options) {
      if (typeof option === 'string') {
        labels.push(option)
        codes.push(String(codes.length + 1))
      } else if (option && typeof option === 'object') {
        const obj = option as Record<string, unknown>
        const code = obj.value ?? obj.code ?? codes.length + 1
        const label = obj.label ?? obj.text ?? obj.name ?? code
        codes.push(String(code))
        labels.push(String(label))
      }
    }
    if (!def.bindLabel) def.bindLabel = labels.join('|')
    if (!def.codes?.length) def.codes = codes
    def.checkGroupNumber = def.codes?.length || def.checkGroupNumber
  }
  if (control.checkMultiple === true) def.checkMultiple = true
  if (typeof record.checkedChar === 'string') def.checkedChar = record.checkedChar
  if (typeof record.uncheckedChar === 'string') def.uncheckedChar = record.uncheckedChar
  if (typeof record.dateFormat === 'string') def.dateFormat = record.dateFormat
  if (typeof record.format === 'string') def.format = record.format
  if (typeof record.content === 'string') def.content = record.content
  return def
}

/**
 * 解析单元格绑定的字段控件：单元格 controls 数组优先，其次单元格 field 字符串。
 * 字段定义从模板 fields 读取；无定义时按控件元数据合成只读展示定义。
 */
export function resolveCellControls(
  cell: TableCellMeta,
  fieldsDef?: Record<string, FieldDef>,
  cellReadonly = false
): ResolvedCellControl[] {
  const raws: TableCellControlMeta[] = []
  if (Array.isArray(cell.controls)) {
    for (const control of cell.controls) {
      if (control && typeof control === 'object') raws.push(control)
    }
  }
  if (typeof cell.field === 'string' && cell.field.trim()) {
    const code = cell.field.trim()
    if (!raws.some((control) => control.field === code)) raws.push({ field: code })
  }
  const resolved: ResolvedCellControl[] = []
  const seen = new Set<string>()
  for (const control of raws) {
    const field = typeof control.field === 'string' && control.field.trim() ? control.field.trim() : undefined
    const def = field && fieldsDef ? fieldsDef[field] : undefined
    const declaredWidget = control.widget ?? control.controlType
    const widget: FieldWidget = def
      ? declaredWidget && isFieldWidget(String(declaredWidget))
        ? (declaredWidget as FieldWidget)
        : getFieldWidget(def)
      : declaredWidget && isFieldWidget(String(declaredWidget))
        ? (declaredWidget as FieldWidget)
        : 'text'
    if (field && seen.has(`${field}:${widget}`)) continue
    if (field) seen.add(`${field}:${widget}`)
    const readonly =
      control.readonly === true ||
      (def ? def.editable === false : false) ||
      cellReadonly
    const style: CSSProperties = {
      ...cellStyleToCss(cell),
      ...cellStyleToCss(control)
    }
    resolved.push({
      key: `${field ?? ''}:${widget}:${resolved.length}`,
      field,
      def,
      renderDef: def ?? syntheticFieldDef(control, cell, widget),
      control,
      widget,
      label: typeof control.label === 'string' ? control.label : undefined,
      placeholder: typeof control.placeholder === 'string' ? control.placeholder : undefined,
      readonly,
      style
    })
  }
  return resolved
}
