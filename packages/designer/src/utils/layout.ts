import type {
  ElementStyle,
  FieldDef,
  FieldElement,
  FormTemplate,
  TemplateElement,
  TextElement
} from '../model/types'
import { getFieldWidget } from './fieldWidget'

export const DEFAULT_PAGE_WIDTH_MM = 210
export const DEFAULT_PAGE_HEIGHT_MM = 297

const FONT_SONG = '宋体'
const CELL_BORDER_COLOR = '#333333'

/** 元素 id 生成前缀：文本/分割线按元素类型，字段控件按有效控件类型（如 table、checkGroup） */
export function elementIdPrefix(
  el: Pick<TemplateElement, 'type'> & { field?: string },
  fieldsDef: Record<string, FieldDef>
): string {
  if (el.type === 'text') return 'text'
  if (el.type === 'divider') return 'divider'
  const def = el.field ? fieldsDef[el.field] : undefined
  return def ? getFieldWidget(def) : 'text'
}

/** 模板内唯一短 id：`{prefix}_{序号}`，同前缀从 1 递增，跳过已占用编号 */
export function nextElementId(
  prefix: string,
  existing: Iterable<Pick<TemplateElement, 'id'> | string>
): string {
  const used = new Set<string>()
  for (const item of existing) used.add(typeof item === 'string' ? item : item.id)
  let index = 1
  while (used.has(`${prefix}_${index}`)) index += 1
  return `${prefix}_${index}`
}

export function cloneJson<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

export function getPageSize(template: Pick<FormTemplate, 'page'> | null | undefined): {
  widthMm: number
  heightMm: number
} {
  return {
    widthMm: template?.page?.widthMm && template.page.widthMm > 0 ? template.page.widthMm : DEFAULT_PAGE_WIDTH_MM,
    heightMm: template?.page?.heightMm && template.page.heightMm > 0 ? template.page.heightMm : DEFAULT_PAGE_HEIGHT_MM
  }
}

function textElement(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  text: string,
  style: ElementStyle
): TextElement {
  return { id, type: 'text', x, y, w, h, text, style }
}

function fieldElement(
  id: string,
  field: string,
  fieldType: FieldDef['controlType'] | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  style?: ElementStyle
): FieldElement {
  return {
    id,
    type: 'field',
    field,
    ...(fieldType ? { fieldType } : {}),
    x,
    y,
    w,
    h,
    ...(style ? { style } : {})
  }
}

/** 模板尚无版式时生成默认单列排版 */
export function createDefaultLayout(
  template: Pick<FormTemplate, 'name' | 'fields' | 'page' | 'templateId'>
): TemplateElement[] {
  const elements: TemplateElement[] = []
  const { widthMm, heightMm } = getPageSize(template)
  const margin = 15
  const contentW = Math.max(40, widthMm - margin * 2)
  const title = template.name || '表单模板'
  elements.push(
    textElement('text-title', margin, 12, contentW, 9, title, {
      fontFamily: FONT_SONG,
      fontSizePt: 16,
      fontWeight: 'bold',
      textAlign: 'center'
    }),
    textElement(
      'text-subtitle',
      margin,
      22.5,
      contentW,
      5,
      `模板 ID：${template.templateId ?? '—'} · 表单模板`,
      { fontFamily: FONT_SONG, fontSizePt: 9, textAlign: 'center', color: '#666666' }
    )
  )

  const fields = Object.values(template.fields ?? {})
  const rowStartY = 32
  const rowH = 7.2
  const rowGap = 2.4
  const labelW = Math.min(55, contentW * 0.34)
  const controlX = margin + labelW
  const controlW = Math.min(110, widthMm - margin - controlX)

  fields.forEach((field, index) => {
    const rowY = rowStartY + index * (rowH + rowGap)
    if (rowY + rowH > heightMm - margin) return
    elements.push(
      textElement(`text-label-${field.name}`, margin, rowY, labelW, rowH, field.describe || field.name, {
        fontFamily: FONT_SONG,
        fontSizePt: 10,
        textAlign: 'center',
        bordered: true,
        borderColor: CELL_BORDER_COLOR
      }),
      fieldElement(`field-${field.name}`, field.name, field.controlType, controlX, rowY, controlW, rowH, {
        fontFamily: FONT_SONG,
        fontSizePt: 10,
        paddingLeftMm: 3
      })
    )
  })

  const fieldsDef = template.fields ?? {}
  const allocated: Pick<TemplateElement, 'id'>[] = []
  for (const el of elements) {
    el.id = nextElementId(elementIdPrefix(el, fieldsDef), allocated)
    allocated.push(el)
  }
  return elements
}
