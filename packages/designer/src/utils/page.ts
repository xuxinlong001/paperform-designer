import type { PageConfig, PageMargins, PageOrientation, PaperSizeKey, TemplatePage } from '../model/types'

export const PAPER_SIZE_OPTIONS: { value: PaperSizeKey; label: string; widthMm: number; heightMm: number }[] = [
  { value: 'A4', label: 'A4 (210 × 297 mm)', widthMm: 210, heightMm: 297 },
  { value: 'A3', label: 'A3 (297 × 420 mm)', widthMm: 297, heightMm: 420 },
  { value: 'A5', label: 'A5 (148 × 210 mm)', widthMm: 148, heightMm: 210 },
  { value: 'B5', label: 'B5 (176 × 250 mm)', widthMm: 176, heightMm: 250 },
  { value: 'Letter', label: 'Letter (215.9 × 279.4 mm)', widthMm: 215.9, heightMm: 279.4 },
  { value: 'Custom', label: '自定义尺寸', widthMm: 210, heightMm: 297 }
]

const DEFAULT_MARGIN = 15
const DEFAULT_BACKGROUND = '#ffffff'

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

function finitePositive(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value > 0) return round2(value)
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value)
    if (Number.isFinite(num) && num > 0) return round2(num)
  }
  return fallback
}

function nonNegative(value: unknown, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value) && value >= 0) return round2(value)
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value)
    if (Number.isFinite(num) && num >= 0) return round2(num)
  }
  return fallback
}

export function paperDimensions(paperSize: PaperSizeKey, orientation: PageOrientation): { widthMm: number; heightMm: number } {
  const preset = PAPER_SIZE_OPTIONS.find((item) => item.value === paperSize) ?? PAPER_SIZE_OPTIONS[0]!
  const short = Math.min(preset.widthMm, preset.heightMm)
  const long = Math.max(preset.widthMm, preset.heightMm)
  return orientation === 'landscape' ? { widthMm: long, heightMm: short } : { widthMm: short, heightMm: long }
}

export function detectPaperSize(widthMm: number, heightMm: number): PaperSizeKey {
  const short = Math.min(widthMm, heightMm)
  const long = Math.max(widthMm, heightMm)
  for (const preset of PAPER_SIZE_OPTIONS) {
    if (preset.value === 'Custom') continue
    if (Math.abs(preset.widthMm - short) <= 0.6 && Math.abs(preset.heightMm - long) <= 0.6) return preset.value
  }
  return 'Custom'
}

/** 将模板 page 归一化为完整页面配置（同步 marginMm 与 margins/paperSize/orientation/background） */
export function normalizePageConfig(raw: TemplatePage | null | undefined): PageConfig {
  const widthMm = finitePositive(raw?.widthMm, 210)
  const heightMm = finitePositive(raw?.heightMm, 297)
  const inferredOrientation: PageOrientation = widthMm > heightMm ? 'landscape' : 'portrait'
  const orientation: PageOrientation =
    raw?.orientation === 'landscape' || raw?.orientation === 'portrait' ? raw.orientation : inferredOrientation
  const rawPaperSize =
    raw?.paperSize === 'A4' ||
    raw?.paperSize === 'A3' ||
    raw?.paperSize === 'A5' ||
    raw?.paperSize === 'B5' ||
    raw?.paperSize === 'Letter' ||
    raw?.paperSize === 'Custom'
      ? raw.paperSize
      : detectPaperSize(widthMm, heightMm)
  const paperSize: PaperSizeKey = rawPaperSize

  const rawMargins = raw?.margins
  const rawMarginArray = Array.isArray(raw?.marginMm) ? raw.marginMm : null
  const top = nonNegative(rawMargins?.top ?? rawMarginArray?.[0], DEFAULT_MARGIN)
  const right = nonNegative(rawMargins?.right ?? rawMarginArray?.[1], DEFAULT_MARGIN)
  const bottom = nonNegative(rawMargins?.bottom ?? rawMarginArray?.[2], DEFAULT_MARGIN)
  const left = nonNegative(rawMargins?.left ?? rawMarginArray?.[3], DEFAULT_MARGIN)
  const margins: PageMargins = { top, right, bottom, left }
  const background =
    typeof raw?.background === 'string' && raw.background.trim() ? raw.background.trim() : DEFAULT_BACKGROUND

  return {
    widthMm,
    heightMm,
    paperSize,
    orientation,
    marginMm: [top, right, bottom, left],
    margins,
    background
  }
}

export function pageConfigToTemplatePage(page: PageConfig): TemplatePage {
  return {
    widthMm: page.widthMm,
    heightMm: page.heightMm,
    paperSize: page.paperSize,
    orientation: page.orientation,
    marginMm: [...page.marginMm],
    margins: { ...page.margins },
    background: page.background
  }
}

/** 切换纸张规格/方向：保持方向一致并返回实际宽高 */
export function applyPaperPreset(
  current: PageConfig,
  patch: { paperSize?: PaperSizeKey; orientation?: PageOrientation }
): PageConfig {
  const paperSize = patch.paperSize ?? current.paperSize
  const orientation = patch.orientation ?? current.orientation
  if (paperSize === 'Custom') {
    if (patch.orientation && patch.orientation !== current.orientation) {
      return { ...current, orientation, widthMm: current.heightMm, heightMm: current.widthMm }
    }
    return { ...current, orientation }
  }
  const dims = paperDimensions(paperSize, orientation)
  return { ...current, paperSize, orientation, widthMm: dims.widthMm, heightMm: dims.heightMm }
}
