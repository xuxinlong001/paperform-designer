import type { CSSProperties } from 'vue'
import type { ElementStyle, TemplateElement } from '../model/types'

export const PX_PER_MM = 96 / 25.4
export const MM_PER_PX = 25.4 / 96

const FONT_FAMILIES: Record<string, string> = {
  宋体: "'宋体', SimSun, 'Songti SC', 'Noto Serif CJK SC', serif",
  楷体: "'楷体', KaiTi, STKaiti, 'Kaiti SC', serif",
  微软雅黑: "'微软雅黑', 'Microsoft YaHei', 'PingFang SC', sans-serif",
  Arial: 'Arial, Helvetica, sans-serif'
}

export function cssFontFamily(font?: string): string {
  if (!font) return FONT_FAMILIES['宋体']
  return FONT_FAMILIES[font] ?? `${font}, '宋体', SimSun, serif`
}

export function alignToJustify(align?: ElementStyle['textAlign']): CSSProperties['justifyContent'] {
  if (align === 'center') return 'center'
  if (align === 'right') return 'flex-end'
  return 'flex-start'
}

export function geometryStyle(el: Pick<TemplateElement, 'x' | 'y' | 'w' | 'h'>): CSSProperties {
  return {
    left: `${el.x}mm`,
    top: `${el.y}mm`,
    width: `${el.w}mm`,
    height: `${el.h}mm`
  }
}

/** 字体/字号/颜色等文字样式（用于文本标签与字段内层控件） */
export function fontStyle(style?: ElementStyle): CSSProperties {
  const s = style ?? {}
  return {
    fontFamily: cssFontFamily(s.fontFamily),
    fontSize: `${s.fontSizePt ?? 10.5}pt`,
    fontWeight: s.fontWeight ?? 'normal',
    fontStyle: s.italic ? 'italic' : 'normal',
    textDecoration: s.underline ? 'underline' : undefined,
    color: s.color ?? '#303133',
    lineHeight: s.lineHeight ? String(s.lineHeight) : 1.25
  }
}

function borderCss(widthMm: number, lineStyle: string, color: string): string {
  return `${Math.max(0, widthMm)}mm ${lineStyle} ${color}`
}

function unifiedBorder(style: ElementStyle): string | undefined {
  const color = style.borderColor || '#333333'
  if (style.borderStyle === 'none') return undefined
  if (typeof style.borderWidthMm === 'number') {
    if (style.borderWidthMm <= 0) return undefined
    return borderCss(style.borderWidthMm, style.borderStyle || 'solid', color)
  }
  if (style.borderStyle) {
    return borderCss(0.2, style.borderStyle, color)
  }
  if (style.bordered) return borderCss(0.2, 'solid', color)
  return undefined
}

function alignToItems(align?: ElementStyle['verticalAlign']): CSSProperties['alignItems'] {
  if (align === 'top') return 'flex-start'
  if (align === 'bottom') return 'flex-end'
  return 'center'
}

function paddingMm(value: number | string | undefined): string | undefined {
  if (value === undefined || value === null || value === '') return undefined
  const num = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(num) || num < 0) return undefined
  return `${num}mm`
}

/** 画布/预览/运行时元素的外层绝对定位样式 */
export function elementStyle(el: TemplateElement): CSSProperties {
  const style = el.style ?? {}
  const css: CSSProperties = {
    ...geometryStyle(el),
    ...fontStyle(style),
    textAlign: style.textAlign ?? 'left',
    justifyContent: alignToJustify(style.textAlign),
    alignItems: alignToItems(style.verticalAlign),
    backgroundColor: style.backgroundColor || undefined,
    border: unifiedBorder(style),
    borderColor: style.borderColor || undefined,
    paddingTop: paddingMm(style.paddingTopMm),
    paddingRight: paddingMm(style.paddingRightMm),
    paddingBottom: paddingMm(style.paddingBottomMm),
    paddingLeft: paddingMm(style.paddingLeftMm)
  }
  if (typeof style.zIndex === 'number' && Number.isFinite(style.zIndex)) {
    css.zIndex = Math.round(style.zIndex)
  }
  const sides = style.borderSides
  if (sides) {
    for (const side of ['top', 'right', 'bottom', 'left'] as const) {
      const sideStyle = sides[side]
      if (!sideStyle) continue
      const cssKey = `border${side.charAt(0).toUpperCase()}${side.slice(1)}` as
        | 'borderTop'
        | 'borderRight'
        | 'borderBottom'
        | 'borderLeft'
      const width = sideStyle.widthMm
      if (sideStyle.style === 'none' || (typeof width === 'number' && width <= 0)) {
        css[cssKey] = 'none'
        continue
      }
      css[cssKey] = borderCss(
        typeof width === 'number' && width > 0 ? width : style.borderWidthMm && style.borderWidthMm > 0 ? style.borderWidthMm : 0.2,
        sideStyle.style || (style.borderStyle && style.borderStyle !== 'none' ? style.borderStyle : 'solid'),
        sideStyle.color || style.borderColor || '#333333'
      )
    }
  }
  return css
}

/** 字段控件内部对齐（内边距统一由外层元素盒处理） */
export function fieldControlStyle(style?: ElementStyle): CSSProperties {
  const s = style ?? {}
  return {
    ...fontStyle(s),
    justifyContent: alignToJustify(s.textAlign),
    alignItems: alignToItems(s.verticalAlign)
  }
}

/** 分隔线元素样式 */
export function dividerLineStyle(style?: ElementStyle): CSSProperties {
  const width = style?.lineWidthMm && style.lineWidthMm > 0 ? style.lineWidthMm : 0.4
  return {
    borderTopWidth: `${width}mm`,
    borderTopStyle: style?.lineStyle || 'solid',
    borderTopColor: style?.lineColor || style?.borderColor || '#333333'
  }
}
