import { computed, ref, type ComputedRef } from 'vue'
import type {
  BorderLineStyle,
  BorderSide,
  BorderSideStyle,
  ElementStyle,
  TableCellMeta
} from '../model/types'
import type { useDesignerStore } from '../stores/designer'
import {
  cellBackground,
  cellBold,
  cellFontFamilyValue,
  cellFontSizePt,
  cellForeground,
  cellItalicFlag,
  cellLineHeightValue,
  cellTextAlign,
  cellUnderlineFlag,
  cellVerticalAlignValue
} from '../utils/tableLayout'
import type { PaddingKey } from '../utils/designerOptions'
import type { DesignerTableEditing } from './useDesignerTableEditing'

interface Deps {
  store: ReturnType<typeof useDesignerStore>
  selected: ComputedRef<{ style?: ElementStyle } | null>
  selectedStyle: ComputedRef<ElementStyle>
  table: DesignerTableEditing
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

export type BorderTargetSide = 'top' | 'right' | 'bottom' | 'left'
const BORDER_TARGET_SIDES: BorderTargetSide[] = ['top', 'right', 'bottom', 'left']
const BORDER_TOOLBAR_DEFAULT_WIDTH = 0.75
export const BORDER_WIDTH_STEP = 0.25

interface BorderSideState {
  on: boolean
  style: BorderLineStyle
  width: number
  color: string
}

interface BorderSelectionState {
  isCell: boolean
  sides: Record<BorderTargetSide, BorderSideState>
  anyOn: boolean
  style: BorderLineStyle
  width: number
  color: string
}

function numberOrUndefined(value: unknown): number | undefined {
  if (typeof value === 'number' && Number.isFinite(value)) return value
  if (typeof value === 'string' && value.trim() !== '') {
    const num = Number(value)
    if (Number.isFinite(num)) return num
  }
  return undefined
}

function normalizeBorderLineStyle(value: unknown): BorderLineStyle {
  return value === 'dashed' || value === 'dotted' || value === 'double' ? value : 'solid'
}

/** 设计器样式工具：元素/单元格文字样式、背景边框、分边、边框工具栏弹层。 */
export function useDesignerStyleTools(deps: Deps) {
  const { store, selected, selectedStyle, table } = deps
  const { activeCellMeta, selectedCellMetaComputed, patchSelectedCell, cellStyleRawValue, cellHasOwnStyle } = table

  const borderPopoverOpen = ref(false)
  const borderPopoverPos = ref({ left: 0, top: 0 })

  function onStyleChange(patch: Partial<ElementStyle>) {
    if (!selected.value) return
    store.updateElementStyle(patch)
  }

  function cellBorderSideMap(cell: TableCellMeta): Partial<Record<BorderSide, BorderSideStyle>> {
    const map = cellStyleRawValue(cell, 'borderSides')
    return map && typeof map === 'object' ? (map as Partial<Record<BorderSide, BorderSideStyle>>) : {}
  }

  const hasPerSide = computed(() => {
    const cell = activeCellMeta.value
    if (cell) {
      const map = cellStyleRawValue(cell, 'borderSides') as Record<string, unknown> | undefined
      return Boolean(map && Object.keys(map).length > 0)
    }
    return Object.keys(selectedStyle.value.borderSides ?? {}).length > 0
  })

  const effectiveBorderWidth = computed(() => {
    const s = selectedStyle.value
    if (typeof s.borderWidthMm === 'number') return s.borderWidthMm
    return s.bordered ? 0.2 : 0
  })
  const effectiveBorderStyle = computed(() => selectedStyle.value.borderStyle || 'solid')

  const selectedCellVertical = computed(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return 'middle'
    return cellVerticalAlignValue(cell) ?? selectedStyle.value.verticalAlign ?? 'middle'
  })
  const selectedCellBold = computed(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return false
    if (!cellHasOwnStyle(cell, 'fontWeight')) return selectedStyle.value.fontWeight === 'bold'
    return cellBold(cell)
  })
  const selectedCellItalic = computed(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return false
    if (!cellHasOwnStyle(cell, 'italic')) return selectedStyle.value.italic === true
    return cellItalicFlag(cell)
  })
  const selectedCellUnderline = computed(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return false
    if (!cellHasOwnStyle(cell, 'underline')) return selectedStyle.value.underline === true
    return cellUnderlineFlag(cell)
  })
  const selectedCellLineHeight = computed(() => {
    const cell = selectedCellMetaComputed.value
    return cell ? cellLineHeightValue(cell) ?? selectedStyle.value.lineHeight ?? 1.25 : 1.25
  })
  function selectedCellPaddingValue(key: PaddingKey): number | '' {
    const cell = selectedCellMetaComputed.value
    if (!cell) return ''
    const raw = cellStyleRawValue(cell, key)
    if (raw === undefined || raw === null || raw === '') return ''
    const num = typeof raw === 'number' ? raw : Number(raw)
    return Number.isFinite(num) ? num : ''
  }
  function selectedElementPaddingValue(key: PaddingKey): number | string {
    const raw = selectedStyle.value[key]
    if (typeof raw === 'number' || typeof raw === 'string') return raw
    return ''
  }
  const selectedCellBorderStyle = computed(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return 'solid'
    const raw = cellStyleRawValue(cell, 'borderStyle')
    const bordered = cellStyleRawValue(cell, 'bordered')
    if (raw === 'none' || bordered === false) return 'none'
    return typeof raw === 'string' ? raw : 'solid'
  })
  const selectedCellBorderWidth = computed(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return 0.2
    const raw = cellStyleRawValue(cell, 'borderWidthMm')
    const num = typeof raw === 'number' ? raw : Number(raw)
    return Number.isFinite(num) ? num : 0.2
  })
  const selectedCellBorderColor = computed(() => {
    const cell = selectedCellMetaComputed.value
    const raw = cell ? cellStyleRawValue(cell, 'borderColor') : undefined
    return typeof raw === 'string' && raw ? raw : '#333333'
  })

  const targetFontFamily = computed(() => {
    const cell = activeCellMeta.value
    if (cell) return cellFontFamilyValue(cell) || selectedStyle.value.fontFamily || '宋体'
    return selectedStyle.value.fontFamily || '宋体'
  })
  const targetFontSize = computed(() => {
    const cell = activeCellMeta.value
    if (cell) return cellFontSizePt(cell) ?? selectedStyle.value.fontSizePt ?? 10.5
    return selectedStyle.value.fontSizePt ?? 10.5
  })
  const targetBold = computed(() =>
    activeCellMeta.value ? selectedCellBold.value : selectedStyle.value.fontWeight === 'bold'
  )
  const targetItalic = computed(() =>
    activeCellMeta.value ? selectedCellItalic.value : selectedStyle.value.italic === true
  )
  const targetUnderline = computed(() =>
    activeCellMeta.value ? selectedCellUnderline.value : selectedStyle.value.underline === true
  )
  const targetAlign = computed(() => {
    const cell = activeCellMeta.value
    if (cell) return cellTextAlign(cell) ?? selectedStyle.value.textAlign ?? 'left'
    return selectedStyle.value.textAlign || 'left'
  })
  const targetTextColor = computed(() => {
    const cell = activeCellMeta.value
    if (cell) return cellForeground(cell) || selectedStyle.value.color || '#303133'
    return selectedStyle.value.color || '#303133'
  })
  const targetBackgroundColor = computed(() => {
    const cell = activeCellMeta.value
    if (cell) return cellBackground(cell) || selectedStyle.value.backgroundColor || ''
    return selectedStyle.value.backgroundColor || ''
  })
  const targetVerticalAlign = computed(() =>
    activeCellMeta.value ? selectedCellVertical.value : selectedStyle.value.verticalAlign || 'middle'
  )
  const targetLineHeight = computed(() =>
    activeCellMeta.value ? selectedCellLineHeight.value : selectedStyle.value.lineHeight ?? 1.25
  )
  const targetBorderStyle = computed(() => {
    if (activeCellMeta.value) return selectedCellBorderStyle.value
    return effectiveBorderWidth.value > 0 ? effectiveBorderStyle.value : 'none'
  })
  const targetBorderWidth = computed(() => {
    if (activeCellMeta.value) {
      return selectedCellBorderStyle.value === 'none' ? 0 : selectedCellBorderWidth.value
    }
    return effectiveBorderWidth.value
  })
  const targetBorderColor = computed(() =>
    activeCellMeta.value ? selectedCellBorderColor.value : selectedStyle.value.borderColor || '#333333'
  )

  function cellBorderBaseState(meta: TableCellMeta): BorderSideState {
    const rawStyle = cellStyleRawValue(meta, 'borderStyle')
    const rawWidth = numberOrUndefined(cellStyleRawValue(meta, 'borderWidthMm'))
    const bordered = cellStyleRawValue(meta, 'bordered')
    const off = bordered === false || rawStyle === 'none' || rawWidth === 0
    const width = rawWidth != null && rawWidth > 0 ? rawWidth : off ? 0 : 0.25
    const rawColor = cellStyleRawValue(meta, 'borderColor')
    return {
      on: !off,
      style: rawStyle && rawStyle !== 'none' ? normalizeBorderLineStyle(rawStyle) : 'solid',
      width: width > 0 ? width : 0.25,
      color: typeof rawColor === 'string' && rawColor ? rawColor : '#333333'
    }
  }

  function elementBorderBaseState(style: ElementStyle): BorderSideState {
    const rawStyle = style.borderStyle
    const rawWidth = typeof style.borderWidthMm === 'number' ? style.borderWidthMm : undefined
    const off = style.bordered === false || rawStyle === 'none' || rawWidth === 0
    const hasBorder = style.bordered === true || rawWidth != null || rawStyle != null
    const width = rawWidth != null && rawWidth > 0 ? rawWidth : 0.2
    return {
      on: !off && hasBorder,
      style: rawStyle && rawStyle !== 'none' ? normalizeBorderLineStyle(rawStyle) : 'solid',
      width: width > 0 ? width : 0.2,
      color: style.borderColor || '#333333'
    }
  }

  function borderSideFromMeta(
    base: BorderSideState,
    sideMeta: BorderSideStyle | undefined
  ): BorderSideState {
    if (!sideMeta) return base
    const width = numberOrUndefined(sideMeta.widthMm)
    const off = sideMeta.style === 'none' || width === 0
    const baseWidth = base.width > 0 ? base.width : BORDER_TOOLBAR_DEFAULT_WIDTH
    return {
      on: !off,
      style:
        sideMeta.style && sideMeta.style !== 'none' ? normalizeBorderLineStyle(sideMeta.style) : base.style,
      width: width != null && width > 0 ? width : baseWidth,
      color: sideMeta.color || base.color
    }
  }

  const borderSelection = computed<BorderSelectionState>(() => {
    const cell = activeCellMeta.value
    if (cell) {
      const base = cellBorderBaseState(cell)
      const sideMap = cellBorderSideMap(cell)
      const sides = {} as Record<BorderTargetSide, BorderSideState>
      for (const side of BORDER_TARGET_SIDES) sides[side] = borderSideFromMeta(base, sideMap?.[side])
      const firstOn = BORDER_TARGET_SIDES.map((side) => sides[side]).find((item) => item.on)
      return {
        isCell: true,
        sides,
        anyOn: Boolean(firstOn),
        style: firstOn?.style ?? base.style,
        width: firstOn?.width ?? BORDER_TOOLBAR_DEFAULT_WIDTH,
        color: firstOn?.color ?? base.color
      }
    }
    const style = selectedStyle.value
    const base = elementBorderBaseState(style)
    const sideMap = style.borderSides
    const sides = {} as Record<BorderTargetSide, BorderSideState>
    for (const side of BORDER_TARGET_SIDES) sides[side] = borderSideFromMeta(base, sideMap?.[side])
    const firstOn = BORDER_TARGET_SIDES.map((side) => sides[side]).find((item) => item.on)
    return {
      isCell: false,
      sides,
      anyOn: Boolean(firstOn),
      style: firstOn?.style ?? base.style,
      width: firstOn?.width ?? BORDER_TOOLBAR_DEFAULT_WIDTH,
      color: firstOn?.color ?? base.color
    }
  })

  const allBorderSidesOn = computed(() =>
    BORDER_TARGET_SIDES.every((side) => borderSelection.value.sides[side].on)
  )

  function buildBorderSidesPatch(sides: Record<BorderTargetSide, BorderSideState>) {
    const result: Record<BorderTargetSide, BorderSideStyle> = {} as Record<
      BorderTargetSide,
      BorderSideStyle
    >
    for (const side of BORDER_TARGET_SIDES) {
      const state = sides[side]
      result[side] = state.on
        ? { style: state.style, widthMm: state.width, color: state.color }
        : { style: 'none', widthMm: 0, color: state.color }
    }
    return result
  }

  function applyBorderSides(next: Record<BorderTargetSide, BorderSideState>) {
    if (!selected.value) return
    const allOn = BORDER_TARGET_SIDES.every((side) => next[side].on)
    const firstOnSide = BORDER_TARGET_SIDES.find((side) => next[side].on)
    const firstOn = firstOnSide ? next[firstOnSide] : null
    const uniform =
      allOn &&
      Boolean(firstOn) &&
      BORDER_TARGET_SIDES.every(
        (side) =>
          next[side].style === firstOn!.style &&
          next[side].width === firstOn!.width &&
          next[side].color === firstOn!.color
      )
    if (activeCellMeta.value) {
      if (uniform && firstOn) {
        patchSelectedCell({
          bordered: true,
          borderStyle: firstOn.style,
          borderWidthMm: firstOn.width,
          borderColor: firstOn.color,
          borderSides: undefined
        })
      } else if (!firstOn) {
        patchSelectedCell({
          bordered: false,
          borderStyle: 'none',
          borderWidthMm: 0,
          borderSides: undefined
        })
      } else {
        patchSelectedCell({
          bordered: true,
          borderStyle: firstOn.style,
          borderWidthMm: firstOn.width,
          borderColor: firstOn.color,
          borderSides: buildBorderSidesPatch(next)
        })
      }
      return
    }
    if (uniform && firstOn) {
      onStyleChange({
        bordered: true,
        borderStyle: firstOn.style,
        borderWidthMm: firstOn.width,
        borderColor: firstOn.color,
        borderSides: undefined
      })
    } else if (!firstOn) {
      onStyleChange({
        bordered: false,
        borderStyle: undefined,
        borderWidthMm: 0,
        borderSides: undefined
      })
    } else {
      onStyleChange({
        bordered: true,
        borderStyle: firstOn.style,
        borderWidthMm: firstOn.width,
        borderColor: firstOn.color,
        borderSides: buildBorderSidesPatch(next)
      })
    }
  }

  function toggleBorderSide(side: BorderTargetSide) {
    if (!selected.value) return
    const state = borderSelection.value
    const next = { ...state.sides }
    const current = state.sides[side]
    next[side] = current.on
      ? { ...current, on: false }
      : { on: true, style: state.style, width: state.width, color: state.color }
    applyBorderSides(next)
  }

  function applyBorderPreset(preset: 'none' | 'all' | 'outer') {
    if (!selected.value) return
    const state = borderSelection.value
    const on = preset !== 'none'
    const next = {} as Record<BorderTargetSide, BorderSideState>
    for (const side of BORDER_TARGET_SIDES) {
      next[side] = {
        on,
        style: state.style,
        width: state.width,
        color: state.color
      }
    }
    applyBorderSides(next)
  }

  function applyBorderToolbarStyle(style: BorderLineStyle) {
    if (!selected.value) return
    const state = borderSelection.value
    const anyOn = BORDER_TARGET_SIDES.some((side) => state.sides[side].on)
    const next = {} as Record<BorderTargetSide, BorderSideState>
    for (const side of BORDER_TARGET_SIDES) {
      const current = state.sides[side]
      next[side] = anyOn
        ? { ...current, style }
        : { on: true, style, width: state.width, color: state.color }
    }
    applyBorderSides(next)
  }

  function applyBorderToolbarWidth(rawWidth: number) {
    if (!selected.value) return
    const width = clamp(Math.round(rawWidth * 100) / 100, 0.25, 5)
    const state = borderSelection.value
    const anyOn = BORDER_TARGET_SIDES.some((side) => state.sides[side].on)
    const next = {} as Record<BorderTargetSide, BorderSideState>
    for (const side of BORDER_TARGET_SIDES) {
      const current = state.sides[side]
      next[side] = anyOn
        ? { ...current, width }
        : { on: true, style: state.style, width, color: state.color }
    }
    applyBorderSides(next)
  }

  function onBorderToolbarWidthChange(event: Event) {
    const raw = Number((event.target as HTMLInputElement).value)
    if (!Number.isFinite(raw)) return
    applyBorderToolbarWidth(raw)
  }

  function stepBorderToolbarWidth(delta: number) {
    applyBorderToolbarWidth(borderSelection.value.width + delta)
  }

  function applyBorderToolbarColor(value: string | undefined) {
    if (!selected.value) return
    const color = value || '#333333'
    const state = borderSelection.value
    const anyOn = BORDER_TARGET_SIDES.some((side) => state.sides[side].on)
    const next = {} as Record<BorderTargetSide, BorderSideState>
    for (const side of BORDER_TARGET_SIDES) {
      const current = state.sides[side]
      next[side] = anyOn
        ? { ...current, color }
        : { on: true, style: state.style, width: state.width, color }
    }
    applyBorderSides(next)
  }

  function toggleBorderPopover(event: MouseEvent) {
    if (!selected.value) return
    if (borderPopoverOpen.value) {
      borderPopoverOpen.value = false
      return
    }
    const target = event.currentTarget as HTMLElement | null
    const rect = target?.getBoundingClientRect()
    const width = 292
    const left = rect
      ? Math.min(Math.max(8, rect.left + rect.width / 2 - width / 2), Math.max(8, window.innerWidth - width - 8))
      : 8
    const top = rect ? Math.min(rect.bottom + 6, Math.max(8, window.innerHeight - 320)) : 80
    borderPopoverPos.value = { left, top }
    borderPopoverOpen.value = true
  }

  function onFontFamilyChange(event: Event) {
    const value = (event.target as HTMLSelectElement).value
    if (activeCellMeta.value) patchSelectedCell({ fontFamily: value })
    else onStyleChange({ fontFamily: value })
  }

  function onFontSizeChange(event: Event) {
    const raw = Number((event.target as HTMLInputElement).value)
    if (!Number.isFinite(raw)) return
    const value = clamp(Math.round(raw * 2) / 2, 6, 48)
    if (activeCellMeta.value) patchSelectedCell({ fontSizePt: value })
    else onStyleChange({ fontSizePt: value })
  }

  function onTextColorChange(value: string | undefined) {
    if (activeCellMeta.value) patchSelectedCell({ color: value || undefined })
    else onStyleChange({ color: value || undefined })
  }

  function onBackgroundColorChange(value: string | undefined) {
    if (activeCellMeta.value) patchSelectedCell({ backgroundColor: value || undefined })
    else onStyleChange({ backgroundColor: value || undefined })
  }

  function onBorderColorChange(value: string | undefined) {
    if (activeCellMeta.value) {
      patchSelectedCell({ borderColor: value || undefined, borderSides: undefined })
      return
    }
    onStyleChange({ borderColor: value || undefined, borderSides: undefined })
  }

  function onDividerColorChange(value: string | undefined) {
    onStyleChange({ lineColor: value || undefined })
  }

  function onBorderStyleChange(event: Event) {
    const raw = (event.target as HTMLSelectElement).value
    if (activeCellMeta.value) {
      if (raw === 'none') {
        patchSelectedCell({ bordered: false, borderStyle: 'none', borderWidthMm: 0, borderSides: undefined })
        return
      }
      patchSelectedCell({
        bordered: true,
        borderStyle: raw as BorderLineStyle,
        borderWidthMm: targetBorderWidth.value > 0 ? targetBorderWidth.value : 0.2,
        borderColor: targetBorderColor.value,
        borderSides: undefined
      })
      return
    }
    if (raw === 'none') {
      onStyleChange({ bordered: false, borderWidthMm: 0, borderStyle: undefined, borderSides: undefined })
      return
    }
    const width = effectiveBorderWidth.value > 0 ? effectiveBorderWidth.value : 0.2
    onStyleChange({
      bordered: true,
      borderStyle: raw as BorderLineStyle,
      borderWidthMm: width,
      borderColor: selectedStyle.value.borderColor || '#333333',
      borderSides: undefined
    })
  }

  function onBorderWidthChange(event: Event) {
    const raw = Number((event.target as HTMLInputElement).value)
    if (!Number.isFinite(raw)) return
    const width = clamp(raw, 0, 5)
    if (activeCellMeta.value) {
      const style =
        width > 0
          ? targetBorderStyle.value === 'none'
            ? 'solid'
            : (targetBorderStyle.value as BorderLineStyle)
          : undefined
      patchSelectedCell({
        borderWidthMm: width,
        bordered: width > 0,
        ...(style ? { borderStyle: style } : { borderStyle: 'none' }),
        borderSides: undefined
      })
      return
    }
    onStyleChange({
      borderWidthMm: width,
      bordered: width > 0,
      borderStyle: width > 0 ? effectiveBorderStyle.value : undefined,
      borderSides: undefined
    })
  }

  function onStyleVerticalChange(event: Event) {
    const raw = (event.target as HTMLSelectElement).value
    if (raw !== 'top' && raw !== 'middle' && raw !== 'bottom') return
    if (activeCellMeta.value) patchSelectedCell({ verticalAlign: raw })
    else onStyleChange({ verticalAlign: raw })
  }

  function onStyleLineHeightChange(event: Event) {
    const raw = Number((event.target as HTMLInputElement).value)
    if (!Number.isFinite(raw)) return
    const value = clamp(raw, 1, 3)
    if (activeCellMeta.value) patchSelectedCell({ lineHeight: value })
    else onStyleChange({ lineHeight: value })
  }

  function onStylePaddingChange(key: PaddingKey, event: Event) {
    const raw = (event.target as HTMLInputElement).value.trim()
    const value = raw === '' ? undefined : Math.max(0, Math.round(Number(raw) * 100) / 100)
    if (value !== undefined && !Number.isFinite(value)) return
    if (activeCellMeta.value) {
      patchSelectedCell({ [key]: value })
      return
    }
    onStyleChange({ [key]: value })
  }

  function borderSideValue(side: BorderSide): BorderSideStyle {
    const cell = activeCellMeta.value
    const base = cell ? cellBorderBaseState(cell) : elementBorderBaseState(selectedStyle.value)
    const sideMap = cell ? cellBorderSideMap(cell) : selectedStyle.value.borderSides
    const state = borderSideFromMeta(base, sideMap?.[side])
    return {
      style: state.on ? state.style : 'none',
      widthMm: state.on ? state.width : 0,
      color: state.color
    }
  }

  function setPerSide(enabled: boolean) {
    if (!selected.value) return
    const cell = activeCellMeta.value
    if (!enabled) {
      if (cell) patchSelectedCell({ borderSides: undefined })
      else onStyleChange({ borderSides: undefined })
      return
    }
    const base = cell ? cellBorderBaseState(cell) : elementBorderBaseState(selectedStyle.value)
    const width = base.width > 0 ? base.width : 0.2
    const color = base.color || '#333333'
    const side = { style: base.style, widthMm: width, color }
    const patch = {
      bordered: true,
      borderStyle: base.style,
      borderWidthMm: width,
      borderColor: color,
      borderSides: {
        top: { ...side },
        right: { ...side },
        bottom: { ...side },
        left: { ...side }
      }
    }
    if (cell) patchSelectedCell(patch)
    else onStyleChange(patch)
  }

  function updateBorderSide(side: BorderSide, patch: Partial<BorderSideStyle>) {
    if (!selected.value) return
    const cell = activeCellMeta.value
    const current = cell ? cellBorderSideMap(cell) : (selectedStyle.value.borderSides ?? {})
    const merged = { ...borderSideValue(side), ...patch }
    const nextSide: BorderSideStyle = {}
    if (merged.style) nextSide.style = merged.style
    if (typeof merged.widthMm === 'number') nextSide.widthMm = merged.widthMm
    if (merged.color) nextSide.color = merged.color
    const nextMap = { ...current, [side]: nextSide }
    if (cell) patchSelectedCell({ borderSides: nextMap })
    else onStyleChange({ borderSides: nextMap })
  }

  function onBorderSideStyleChange(side: BorderSide, event: Event) {
    const value = (event.target as HTMLSelectElement).value
    if (value === 'none') {
      updateBorderSide(side, { style: 'none', widthMm: 0 })
      return
    }
    const current = borderSideValue(side)
    updateBorderSide(side, {
      style: value as BorderLineStyle,
      widthMm: current.widthMm && current.widthMm > 0 ? current.widthMm : 0.2
    })
  }

  function onBorderSideWidthChange(side: BorderSide, event: Event) {
    const raw = Number((event.target as HTMLInputElement).value)
    if (!Number.isFinite(raw)) return
    const width = clamp(raw, 0, 5)
    const current = borderSideValue(side)
    updateBorderSide(side, {
      widthMm: width,
      ...(width > 0 && current.style === 'none' ? { style: 'solid' as BorderLineStyle } : {})
    })
  }

  function onBorderSideColorUpdate(side: BorderSide, value: string | undefined) {
    updateBorderSide(side, { color: value || undefined })
  }

  function onZIndexChange(event: Event) {
    const raw = (event.target as HTMLInputElement).value.trim()
    if (raw === '') {
      onStyleChange({ zIndex: undefined })
      return
    }
    const value = Number(raw)
    if (!Number.isFinite(value)) return
    onStyleChange({ zIndex: Math.round(value) })
  }

  function toggleBold() {
    if (!selected.value) return
    if (activeCellMeta.value) {
      patchSelectedCell({ fontWeight: selectedCellBold.value ? 'normal' : 'bold' })
      return
    }
    onStyleChange({ fontWeight: selectedStyle.value.fontWeight === 'bold' ? 'normal' : 'bold' })
  }

  function toggleItalic() {
    if (!selected.value) return
    if (activeCellMeta.value) {
      patchSelectedCell({ italic: !selectedCellItalic.value })
      return
    }
    onStyleChange({ italic: !selectedStyle.value.italic })
  }

  function toggleUnderline() {
    if (!selected.value) return
    if (activeCellMeta.value) {
      patchSelectedCell({ underline: !selectedCellUnderline.value })
      return
    }
    onStyleChange({ underline: !selectedStyle.value.underline })
  }

  function setAlign(align: ElementStyle['textAlign']) {
    if (!selected.value) return
    if (activeCellMeta.value) {
      patchSelectedCell({ textAlign: align })
      return
    }
    onStyleChange({ textAlign: align })
  }

  return {
    BORDER_WIDTH_STEP,
    borderPopoverOpen,
    borderPopoverPos,
    hasPerSide,
    effectiveBorderWidth,
    effectiveBorderStyle,
    selectedCellVertical,
    selectedCellBold,
    selectedCellItalic,
    selectedCellUnderline,
    selectedCellLineHeight,
    selectedCellPaddingValue,
    selectedElementPaddingValue,
    selectedCellBorderStyle,
    selectedCellBorderWidth,
    selectedCellBorderColor,
    targetFontFamily,
    targetFontSize,
    targetBold,
    targetItalic,
    targetUnderline,
    targetAlign,
    targetTextColor,
    targetBackgroundColor,
    targetVerticalAlign,
    targetLineHeight,
    targetBorderStyle,
    targetBorderWidth,
    targetBorderColor,
    borderSelection,
    allBorderSidesOn,
    borderSideValue,
    toggleBorderSide,
    applyBorderPreset,
    applyBorderToolbarStyle,
    onBorderToolbarWidthChange,
    stepBorderToolbarWidth,
    applyBorderToolbarColor,
    toggleBorderPopover,
    onStyleChange,
    onFontFamilyChange,
    onFontSizeChange,
    onTextColorChange,
    onBackgroundColorChange,
    onBorderColorChange,
    onDividerColorChange,
    onBorderStyleChange,
    onBorderWidthChange,
    onStyleVerticalChange,
    onStyleLineHeightChange,
    onStylePaddingChange,
    setPerSide,
    onBorderSideStyleChange,
    onBorderSideWidthChange,
    onBorderSideColorUpdate,
    onZIndexChange,
    toggleBold,
    toggleItalic,
    toggleUnderline,
    setAlign
  }
}

export type DesignerStyleTools = ReturnType<typeof useDesignerStyleTools>
