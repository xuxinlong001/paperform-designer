<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { ElementStyle, FieldDef, FieldValue, TableCellMeta } from '../model/types'
import { emptyFieldValue } from '../model/types'
import FieldControl from './FieldControl.vue'
import FieldPreview from './FieldPreview.vue'
import PfIcon from './PfIcon.vue'
import {
  cellHasVisibleBorder,
  cellStyleToCss,
  cellTextAlign,
  cellVerticalAlignValue,
  mergeTableTextStyle,
  resolveCellControls,
  type ResolvedCellControl
} from '../utils/tableLayout'
import {
  computeTableCoverage,
  sumDims,
  tableCellMatrix,
  tableColWidths,
  tableDims,
  tableRowHeights
} from '../utils/fieldWidget'
import PfTip from './PfTip.vue'

const props = defineProps<{
  fieldName: string
  fieldDef: FieldDef
  modelValue: FieldValue
  disabled?: boolean
  readonly?: boolean
  values?: Record<string, FieldValue>
  fieldsDef?: Record<string, FieldDef>
  designMode?: boolean
  /** 书写页触发必填校验后仍为空的必填字段编码列表 */
  requiredMissing?: string[]
  activeCell?: { r: number; c: number } | null
  dropCell?: { r: number; c: number } | null
  widthMm?: number
  heightMm?: number
  showResizers?: boolean
  /** 表格元素整体样式（作为单元格/控件文字样式的兜底） */
  elementStyle?: ElementStyle
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void
  (e: 'update-bound-field', fieldName: string, value: FieldValue): void
  (e: 'select-cell', r: number, c: number): void
  (e: 'select-cell-field', r: number, c: number, fieldName: string): void
  (e: 'update-cell-text', r: number, c: number, text: string): void
  (e: 'resize-col-start'): void
  (e: 'resize-col', index: number, widthMm: number): void
  (e: 'resize-row-start'): void
  (e: 'resize-row', index: number, heightMm: number): void
  (e: 'select-table-start', event: PointerEvent): void
  (e: 'select-table'): void
}>()

const dims = computed(() => tableDims(props.fieldDef))
const metaMatrix = computed(() => tableCellMatrix(props.fieldDef))
const coverage = computed(() => computeTableCoverage(metaMatrix.value))
const colWidthsMm = computed(() => tableColWidths(props.fieldDef, props.widthMm))
const rowHeightsMm = computed(() => tableRowHeights(props.fieldDef, props.heightMm))
const totalColMm = computed(() => sumDims(colWidthsMm.value) || 1)
const totalRowMm = computed(() => sumDims(rowHeightsMm.value) || 1)

function cumulativePercents(sizes: number[]): number[] {
  const total = sumDims(sizes) || 1
  const result: number[] = []
  let acc = 0
  for (const size of sizes) {
    acc += size
    result.push((acc / total) * 100)
  }
  return result
}

interface ResizeSegment {
  key: string
  index: number
  pos: number
  start: number
  size: number
  testId: string
}

const anchorGrid = computed(() => {
  const { rows, cols } = dims.value
  const covered = coverage.value
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => {
      const entry = covered[r]?.[c]
      return entry ? { r: entry.anchorR, c: entry.anchorC } : { r, c }
    })
  )
})

/** 列宽拖拽热区：仅在真实单元格竖向边框处生成（合并单元格内部不生成） */
const colResizeHandles = computed<ResizeSegment[]>(() => {
  if (!designMode.value) return []
  const { rows, cols } = dims.value
  const colBounds = cumulativePercents(colWidthsMm.value)
  const rowBounds = cumulativePercents(rowHeightsMm.value)
  const grid = anchorGrid.value
  const list: ResizeSegment[] = []
  for (let c = 0; c < cols - 1; c += 1) {
    let segStart = -1
    const flush = (endRow: number) => {
      if (segStart < 0) return
      const start = segStart === 0 ? 0 : rowBounds[segStart - 1] ?? 0
      const end = rowBounds[endRow] ?? 100
      const hasBase = list.some((item) => item.key.startsWith(`col-${c}-`))
      list.push({
        key: `col-${c}-${segStart}`,
        index: c,
        pos: colBounds[c] ?? 0,
        start,
        size: Math.max(0, end - start),
        testId: hasBase
          ? `table-col-resizer-${props.fieldName}-${c}-${segStart}`
          : `table-col-resizer-${props.fieldName}-${c}`
      })
      segStart = -1
    }
    for (let r = 0; r < rows; r += 1) {
      const left = grid[r]?.[c]
      const right = grid[r]?.[c + 1]
      const hasBorder = Boolean(left && right && (left.r !== right.r || left.c !== right.c))
      if (hasBorder && segStart < 0) segStart = r
      else if (!hasBorder && segStart >= 0) flush(r - 1)
    }
    if (segStart >= 0) flush(rows - 1)
  }
  return list
})

/** 行高拖拽热区：仅在真实单元格横向边框处生成（合并单元格内部不生成） */
const rowResizeHandles = computed<ResizeSegment[]>(() => {
  if (!designMode.value) return []
  const { rows, cols } = dims.value
  const colBounds = cumulativePercents(colWidthsMm.value)
  const rowBounds = cumulativePercents(rowHeightsMm.value)
  const grid = anchorGrid.value
  const list: ResizeSegment[] = []
  for (let r = 0; r < rows - 1; r += 1) {
    let segStart = -1
    const flush = (endCol: number) => {
      if (segStart < 0) return
      const start = segStart === 0 ? 0 : colBounds[segStart - 1] ?? 0
      const end = colBounds[endCol] ?? 100
      const hasBase = list.some((item) => item.key.startsWith(`row-${r}-`))
      list.push({
        key: `row-${r}-${segStart}`,
        index: r,
        pos: rowBounds[r] ?? 0,
        start,
        size: Math.max(0, end - start),
        testId: hasBase
          ? `table-row-resizer-${props.fieldName}-${r}-${segStart}`
          : `table-row-resizer-${props.fieldName}-${r}`
      })
      segStart = -1
    }
    for (let c = 0; c < cols; c += 1) {
      const top = grid[r]?.[c]
      const bottom = grid[r + 1]?.[c]
      const hasBorder = Boolean(top && bottom && (top.r !== bottom.r || top.c !== bottom.c))
      if (hasBorder && segStart < 0) segStart = c
      else if (!hasBorder && segStart >= 0) flush(c - 1)
    }
    if (segStart >= 0) flush(cols - 1)
  }
  return list
})
const tableRootRef = ref<HTMLElement | null>(null)
const viewReadonly = computed(() => props.readonly === true || props.disabled === true)
const designMode = computed(() => props.designMode === true)

const editing = ref<{ r: number; c: number; draft: string } | null>(null)
const editInputRef = ref<HTMLInputElement | null>(null)

function setEditInputRef(el: unknown) {
  editInputRef.value = (el as HTMLInputElement | null) ?? null
}

watch(
  () => editing.value,
  (next) => {
    if (!next) return
    nextTick(() => {
      const input = editInputRef.value
      if (!input) return
      input.focus()
      input.select()
    })
  }
)

function cellTextOf(cell: unknown): string {
  if (typeof cell === 'string') return cell
  if (typeof cell === 'number' || typeof cell === 'boolean') return String(cell)
  if (cell && typeof cell === 'object') {
    const obj = cell as Record<string, unknown>
    const value = obj.text ?? obj.value ?? obj.label
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      return String(value)
    }
  }
  return ''
}

function parseRuntime(raw: FieldValue): string[][] {
  if (typeof raw !== 'string' || raw.trim() === '') return []
  let parsed: unknown
  try {
    parsed = JSON.parse(raw.trim())
  } catch {
    return []
  }
  if (!Array.isArray(parsed)) return []
  return parsed.map((row) =>
    Array.isArray(row) ? row.map((cell) => cellTextOf(cell)) : [cellTextOf(row)]
  )
}

const runtimeMatrix = computed(() => parseRuntime(props.modelValue))

function metaAt(r: number, c: number): TableCellMeta {
  return metaMatrix.value[r]?.[c] ?? {}
}

function hasRuntime(r: number, c: number): boolean {
  return r < runtimeMatrix.value.length && c < (runtimeMatrix.value[r]?.length ?? 0)
}

function runtimeTextAt(r: number, c: number): string {
  if (hasRuntime(r, c)) return runtimeMatrix.value[r][c] ?? ''
  return metaAt(r, c).text ?? ''
}

function controlsAt(r: number, c: number, cellReadonly: boolean): ResolvedCellControl[] {
  return resolveCellControls(metaAt(r, c), props.fieldsDef, cellReadonly)
}

function boundValue(ctrl: ResolvedCellControl): FieldValue {
  if (ctrl.field && props.values) {
    const value = props.values[ctrl.field]
    if (value !== undefined) return value
  }
  return emptyFieldValue(ctrl.renderDef)
}

function fieldEditAllowed(ctrl: ResolvedCellControl): boolean {
  if (viewReadonly.value || designMode.value || ctrl.readonly) return false
  if (ctrl.field && props.fieldsDef?.[ctrl.field]?.editable === false) return false
  return true
}

function cellRuntimeValue(r: number, c: number): string {
  return runtimeTextAt(r, c)
}

function writeRuntimeValue(r: number, c: number, text: string) {
  const { rows, cols } = dims.value
  const matrix: string[][] = Array.from({ length: rows }, (_, ri) =>
    Array.from({ length: cols }, (_, ci) => {
      if (ri === r && ci === c) return text
      return runtimeTextAt(ri, ci)
    })
  )
  emit('update:modelValue', JSON.stringify(matrix))
}

function onStaticCellInput(r: number, c: number, event: Event) {
  writeRuntimeValue(r, c, (event.target as HTMLInputElement | HTMLTextAreaElement).value)
}

function onControlUpdate(ctrl: ResolvedCellControl, r: number, c: number, value: FieldValue) {
  if (ctrl.field) {
    emit('update-bound-field', ctrl.field, value)
    return
  }
  writeRuntimeValue(r, c, typeof value === 'string' ? value : value ? '1' : '0')
}

function controlElementStyle(cell: TableCellMeta, ctrl: ResolvedCellControl): ElementStyle {
  return mergeTableTextStyle(props.elementStyle, cell, ctrl.control)
}

function justifyForCell(cell: TableCellMeta): string {
  const align = cellTextAlign(cell)
  if (align === 'center') return 'center'
  if (align === 'right' || align === 'end') return 'flex-end'
  return 'flex-start'
}

function itemsForCell(cell: TableCellMeta): string {
  const vertical = cellVerticalAlignValue(cell)
  if (vertical === 'top') return 'flex-start'
  if (vertical === 'bottom') return 'flex-end'
  return 'center'
}

interface RenderCell {
  r: number
  c: number
  meta: TableCellMeta
  rowSpan: number
  colSpan: number
  readonly: boolean
  controls: ResolvedCellControl[]
  style: Record<string, string>
  editable: boolean
  justify: string
  items: string
  selected: boolean
  dropTarget: boolean
  borderless: boolean
}

const renderRows = computed(() => {
  const { rows, cols } = dims.value
  const covered = coverage.value
  const result: RenderCell[][] = Array.from({ length: rows }, () => [])
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      if (covered[r]?.[c]) continue
      const meta = metaAt(r, c)
      const rawRowSpan = typeof meta.rowSpan === 'number' ? Math.max(1, Math.floor(meta.rowSpan)) : 1
      const rawColSpan = typeof meta.colSpan === 'number' ? Math.max(1, Math.floor(meta.colSpan)) : 1
      const rowSpan = Math.min(rows - r, rawRowSpan)
      const colSpan = Math.min(cols - c, rawColSpan)
      const cellReadonly =
        viewReadonly.value ||
        designMode.value ||
        meta.readonly === true
      const controls = controlsAt(r, c, cellReadonly)
      const css = cellStyleToCss(meta)
      const style: Record<string, string> = {}
      for (const [key, value] of Object.entries(css)) {
        if (value === undefined || value === null || typeof value === 'object') continue
        const kebab = key.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)
        style[kebab] = String(value)
      }
      result[r]!.push({
        r,
        c,
        meta,
        rowSpan,
        colSpan,
        readonly: cellReadonly,
        controls,
        style,
        editable: !cellReadonly,
        justify: justifyForCell(meta),
        items: itemsForCell(meta),
        selected:
          designMode.value &&
          props.activeCell?.r === r &&
          props.activeCell?.c === c,
        dropTarget:
          designMode.value &&
          props.dropCell?.r === r &&
          props.dropCell?.c === c,
        borderless: !cellHasVisibleBorder(meta)
      })
    }
  }
  return result
})

function isEditingCell(cell: RenderCell): boolean {
  return editing.value?.r === cell.r && editing.value?.c === cell.c
}

function onCellClick(cell: RenderCell) {
  if (!designMode.value) return
  emit('select-cell', cell.r, cell.c)
}

function onSelectTableEdge(event: PointerEvent) {
  if (!designMode.value || props.disabled) return
  if (event.button !== 0) return
  event.preventDefault()
  emit('select-table-start', event)
}

function onControlClick(cell: RenderCell, ctrl: ResolvedCellControl) {
  if (!designMode.value) return
  if (ctrl.field) emit('select-cell-field', cell.r, cell.c, ctrl.field)
  else onCellClick(cell)
}

function startCellEdit(cell: RenderCell) {
  if (!designMode.value || props.disabled) return
  if (editing.value?.r === cell.r && editing.value?.c === cell.c) return
  editing.value = { r: cell.r, c: cell.c, draft: cell.meta.text ?? '' }
}

function commitCellEdit() {
  const current = editing.value
  if (!current) return
  editing.value = null
  const original = metaAt(current.r, current.c).text ?? ''
  if (current.draft !== original) {
    emit('update-cell-text', current.r, current.c, current.draft)
  }
}

function cancelCellEdit() {
  editing.value = null
}

function onCellEditKeydown(event: KeyboardEvent) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    cancelCellEdit()
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    event.preventDefault()
    event.stopPropagation()
    commitCellEdit()
  }
}

function onCellEditInput(event: Event) {
  if (!editing.value) return
  editing.value = { ...editing.value, draft: (event.target as HTMLInputElement).value }
}

interface DimResizeState {
  axis: 'col' | 'row'
  index: number
  startPos: number
  startSize: number
  ratio: number
  started: boolean
}

let dimResizeState: DimResizeState | null = null
const draggingDim = ref<'col' | 'row' | null>(null)
let dimResizePrevCursor = ''

function startColumnResize(event: PointerEvent, index: number) {
  startDimResize(event, 'col', index)
}

function startRowResize(event: PointerEvent, index: number) {
  startDimResize(event, 'row', index)
}

function startDimResize(event: PointerEvent, axis: 'col' | 'row', index: number) {
  if (!designMode.value || props.disabled) return
  if (event.button !== 0) return
  const root = tableRootRef.value
  if (!root) return
  const rect = root.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return
  const isCol = axis === 'col'
  const size = isCol
    ? colWidthsMm.value[index]
    : rowHeightsMm.value[index]
  if (size == null) return
  dimResizeState = {
    axis,
    index,
    startPos: isCol ? event.clientX : event.clientY,
    startSize: size,
    ratio: isCol ? totalColMm.value / rect.width : totalRowMm.value / rect.height,
    started: false
  }
  draggingDim.value = axis
  dimResizePrevCursor = document.body.style.cursor
  document.body.style.cursor = isCol ? 'col-resize' : 'row-resize'
  window.addEventListener('pointermove', onDimResizeMove)
  window.addEventListener('pointerup', stopDimResize, { once: true })
  window.addEventListener('pointercancel', stopDimResize, { once: true })
}

function onDimResizeMove(event: PointerEvent) {
  const state = dimResizeState
  if (!state) return
  const current = state.axis === 'col' ? event.clientX : event.clientY
  const delta = (current - state.startPos) * state.ratio
  const next = Math.round((state.startSize + delta) * 100) / 100
  if (!state.started) {
    if (Math.abs(delta) < 0.05) return
    state.started = true
    if (state.axis === 'col') emit('resize-col-start')
    else emit('resize-row-start')
  }
  if (state.axis === 'col') emit('resize-col', state.index, next)
  else emit('resize-row', state.index, next)
}

function stopDimResize() {
  if (dimResizeState) {
    document.body.style.cursor = dimResizePrevCursor
    dimResizePrevCursor = ''
  }
  dimResizeState = null
  draggingDim.value = null
  window.removeEventListener('pointermove', onDimResizeMove)
  window.removeEventListener('pointerup', stopDimResize)
  window.removeEventListener('pointercancel', stopDimResize)
}

onBeforeUnmount(() => {
  stopDimResize()
})
</script>

<template>
  <div
    ref="tableRootRef"
    class="table-field"
    :class="{ 'is-design-mode': designMode }"
    :data-testid="`table-field-${fieldName}`"
  >
    <table class="table-grid">
      <colgroup>
        <col
          v-for="(width, colIndex) in colWidthsMm"
          :key="`col-${colIndex}`"
          :style="{ width: `${width}mm` }"
        />
      </colgroup>
      <tbody>
        <tr
          v-for="(cells, rowIndex) in renderRows"
          :key="`r-${rowIndex}`"
          :style="{ height: `${rowHeightsMm[rowIndex] ?? 8}mm` }"
        >
          <td
            v-for="cell in cells"
            :key="`c-${cell.r}-${cell.c}`"
            class="table-cell"
            :class="{
              'is-design-selected': cell.selected,
              'is-drop-target': cell.dropTarget,
              'is-editing': isEditingCell(cell),
              'is-cell-borderless': designMode && cell.borderless
            }"
            :rowspan="cell.rowSpan > 1 ? cell.rowSpan : undefined"
            :colspan="cell.colSpan > 1 ? cell.colSpan : undefined"
            :style="cell.style"
            :data-row="cell.r"
            :data-col="cell.c"
            @click.stop="onCellClick(cell)"
            @dblclick.stop="startCellEdit(cell)"
          >
            <template v-if="isEditingCell(cell)">
              <input
                :ref="setEditInputRef"
                class="table-cell-input design-inline-input"
                type="text"
                :value="editing?.draft ?? ''"
                :aria-label="`第${cell.r + 1}行第${cell.c + 1}列`"
                :data-testid="`designer-cell-input-${fieldName}-${cell.r}-${cell.c}`"
                @input="onCellEditInput"
                @blur="commitCellEdit"
                @keydown="onCellEditKeydown"
                @pointerdown.stop
                @click.stop
                @dblclick.stop
              />
            </template>
            <div
              v-else-if="cell.controls.length > 0"
              class="table-cell-controls"
              :class="{ 'is-multi': cell.controls.length > 1 }"
              :style="{ justifyContent: cell.justify, alignItems: cell.items }"
            >
              <span v-if="cell.meta.text" class="table-cell-label">{{ cell.meta.text }}</span>
              <div
                v-for="ctrl in cell.controls"
                :key="ctrl.key"
                class="table-cell-control"
                :class="{
                  'is-bound': Boolean(ctrl.field && ctrl.def)
                }"
                :data-testid="ctrl.field ? `designer-cell-field-${fieldName}-${cell.r}-${cell.c}-${ctrl.field}` : undefined"
                @click.stop="onControlClick(cell, ctrl)"
                @dblclick.stop="onControlClick(cell, ctrl)"
              >
                <span
                  v-if="designMode && ctrl.field && ctrl.def"
                  class="cell-bound-badge"
                  aria-label="已绑定字段"
                >
                  <PfIcon name="link" :size="10" />
                </span>
                <span
                  v-if="ctrl.label && ctrl.label !== (ctrl.def?.describe || ctrl.renderDef.describe)"
                  class="table-cell-label"
                >{{ ctrl.label }}</span>
                <FieldPreview
                  v-if="!fieldEditAllowed(ctrl)"
                  :field-name="ctrl.field || `${fieldName}-${cell.r}-${cell.c}`"
                  :field-def="ctrl.renderDef"
                  :value="ctrl.field && ctrl.def ? boundValue(ctrl) : cellRuntimeValue(cell.r, cell.c)"
                  :element-style="controlElementStyle(cell.meta, ctrl)"
                  :values="values"
                  :fields-def="fieldsDef"
                />
                <FieldControl
                  v-else
                  :field-name="ctrl.field || `${fieldName}-${cell.r}-${cell.c}`"
                  :field-def="ctrl.renderDef"
                  :model-value="ctrl.field && ctrl.def ? boundValue(ctrl) : cellRuntimeValue(cell.r, cell.c)"
                  :disabled="Boolean(disabled)"
                  :required-missing="requiredMissing"
                  :element-style="controlElementStyle(cell.meta, ctrl)"
                  :values="values"
                  :fields-def="fieldsDef"
                  @update:model-value="(value) => onControlUpdate(ctrl, cell.r, cell.c, value)"
                />
              </div>
            </div>
            <template v-else>
              <input
                v-if="cell.editable"
                class="table-cell-input"
                type="text"
                :value="cellRuntimeValue(cell.r, cell.c)"
                :aria-label="`第${cell.r + 1}行第${cell.c + 1}列`"
                :data-testid="`table-cell-${fieldName}-${cell.r}-${cell.c}`"
                @input="onStaticCellInput(cell.r, cell.c, $event)"
              />
              <span
                v-else
                class="table-cell-text"
                :data-testid="`table-cell-${fieldName}-${cell.r}-${cell.c}`"
              >{{ cellRuntimeValue(cell.r, cell.c) }}</span>
            </template>
          </td>
        </tr>
      </tbody>
    </table>
    <div v-if="designMode" class="table-select-frame" aria-hidden="true">
      <PfTip content="选中整个表格"><span class="table-select-edge is-top" @pointerdown.stop="onSelectTableEdge" @click.stop="emit('select-table')" @dblclick.stop /></PfTip>
      <PfTip content="选中整个表格"><span class="table-select-edge is-right" @pointerdown.stop="onSelectTableEdge" @click.stop="emit('select-table')" @dblclick.stop /></PfTip>
      <PfTip content="选中整个表格"><span class="table-select-edge is-bottom" @pointerdown.stop="onSelectTableEdge" @click.stop="emit('select-table')" @dblclick.stop /></PfTip>
      <PfTip content="选中整个表格"><span class="table-select-edge is-left" @pointerdown.stop="onSelectTableEdge" @click.stop="emit('select-table')" @dblclick.stop /></PfTip>
    </div>
    <div v-if="designMode && showResizers" class="table-resize-layer">
      <PfTip v-for="handle in colResizeHandles" :key="handle.key" :content="`拖拽调整第${handle.index + 1}列列宽`">
        <div
          class="table-resize-handle is-col"
          :class="{ 'is-dragging': draggingDim === 'col' }"
          role="separator"
          aria-orientation="vertical"
          :style="{ left: `${handle.pos}%`, top: `${handle.start}%`, height: `${handle.size}%` }"
          :aria-label="`调整第${handle.index + 1}列列宽`"
          :data-testid="handle.testId"
          @pointerdown.stop.prevent="startColumnResize($event, handle.index)"
          @click.stop
          @dblclick.stop
        />
      </PfTip>
      <PfTip v-for="handle in rowResizeHandles" :key="handle.key" :content="`拖拽调整第${handle.index + 1}行行高`">
        <div
          class="table-resize-handle is-row"
          :class="{ 'is-dragging': draggingDim === 'row' }"
          role="separator"
          aria-orientation="horizontal"
          :style="{ top: `${handle.pos}%`, left: `${handle.start}%`, width: `${handle.size}%` }"
          :aria-label="`调整第${handle.index + 1}行行高`"
          :data-testid="handle.testId"
          @pointerdown.stop.prevent="startRowResize($event, handle.index)"
          @click.stop
          @dblclick.stop
        />
      </PfTip>
    </div>
  </div>
</template>

<style scoped>
.table-field {
  position: relative;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  /* 折叠边框模型下外框有半个线宽画在元素盒外，不能裁剪，否则右边框/下边框会消失 */
  overflow: visible;
  display: flex;
}

.table-select-frame {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 5;
}

.table-select-edge {
  position: absolute;
  pointer-events: auto;
  cursor: pointer;
}

.table-select-edge.is-top {
  top: 0;
  left: 0;
  right: 0;
  height: 4px;
}

.table-select-edge.is-right {
  right: 0;
  top: 0;
  bottom: 0;
  width: 4px;
}

.table-select-edge.is-bottom {
  bottom: 0;
  left: 0;
  right: 0;
  height: 4px;
}

.table-select-edge.is-left {
  left: 0;
  top: 0;
  bottom: 0;
  width: 4px;
}

.table-select-edge:hover {
  background: rgba(22, 93, 255, 0.35);
}

.table-resize-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  z-index: 20;
}

.table-resize-handle {
  position: absolute;
  pointer-events: auto;
  touch-action: none;
  background: transparent;
}

.table-resize-handle.is-col {
  width: 12px;
  margin-left: -6px;
  cursor: col-resize;
}

.table-resize-handle.is-row {
  height: 12px;
  margin-top: -6px;
  cursor: row-resize;
}

.table-resize-handle::after {
  content: '';
  position: absolute;
  border-radius: 1px;
  background: transparent;
  transition: background 0.12s ease;
}

.table-resize-handle.is-col::after {
  top: 6px;
  bottom: 6px;
  left: 50%;
  width: 2px;
  margin-left: -1px;
}

.table-resize-handle.is-row::after {
  left: 6px;
  right: 6px;
  top: 50%;
  height: 2px;
  margin-top: -1px;
}

.table-resize-handle:hover,
.table-resize-handle.is-dragging {
  background: rgba(22, 93, 255, 0.14);
}

.table-resize-handle:hover::after,
.table-resize-handle.is-dragging::after {
  background: var(--pd-accent, #165dff);
}

.table-grid {
  width: 100%;
  height: 100%;
  border-collapse: collapse;
  table-layout: fixed;
  font: inherit;
  color: inherit;
}

.table-cell {
  border: 0.25mm solid #333333;
  padding: 0.2mm 1mm;
  box-sizing: border-box;
  overflow: hidden;
  vertical-align: middle;
  height: 1px;
  background: transparent;
  position: relative;
}

.table-field.is-design-mode .table-cell {
  cursor: cell;
}

.table-field.is-design-mode .table-cell:hover {
  background-color: rgba(22, 93, 255, 0.04);
}

.table-cell.is-cell-borderless {
  outline: 1px dashed rgba(22, 93, 255, 0.42);
  outline-offset: -1px;
}

.table-cell.is-design-selected {
  outline: 1.5px dashed rgba(22, 93, 255, 0.9);
  outline-offset: -1.5px;
  background-color: rgba(22, 93, 255, 0.06);
  z-index: 2;
}

.table-cell.is-drop-target {
  background-color: rgba(22, 93, 255, 0.16) !important;
  outline: 2px dashed var(--pd-accent, #165dff);
  outline-offset: -2px;
  z-index: 3;
}

.table-cell.is-editing {
  padding: 0;
}

.table-cell-controls {
  width: 100%;
  height: 100%;
  min-height: 1.2em;
  display: flex;
  align-items: center;
  gap: 0.4mm;
  overflow: hidden;
}

.table-cell-controls.is-multi {
  flex-wrap: wrap;
}

.table-cell-control {
  position: relative;
  flex: 1 1 100%;
  min-width: 0;
  min-height: 1.2em;
  height: 100%;
  display: flex;
  align-items: center;
  gap: 0.3mm;
}

.cell-bound-badge {
  position: absolute;
  top: 0;
  left: 0;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  background: #f0fdf4;
  color: #15803d;
  border: 1px solid #86efac;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 5;
}

.table-field.is-design-mode .table-cell-control.is-bound {
  cursor: pointer;
  border-radius: 1mm;
}

.table-field.is-design-mode .table-cell-control.is-bound:hover {
  background-color: rgba(22, 93, 255, 0.08);
}

.table-cell-controls.is-multi .table-cell-control {
  flex: 1 1 auto;
  min-width: 28mm;
}

.table-cell-label {
  flex: 0 0 auto;
  font-size: 0.9em;
  white-space: nowrap;
}

.table-cell-control :deep(.field-preview),
.table-cell-control :deep(.field-control) {
  flex: 1 1 auto;
  min-width: 0;
  width: auto;
  max-width: 100%;
}

.table-cell-control :deep(.field-preview) {
  overflow: visible;
}

.table-cell-input,
.table-cell-text {
  width: 100%;
  display: block;
  border: none;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: inherit;
  padding: 0;
  box-sizing: border-box;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.table-cell-text {
  min-height: 1.2em;
  white-space: normal;
  word-break: break-word;
  line-height: 1.3;
}

.table-cell-input {
  height: 100%;
  min-height: 1.2em;
}

.table-cell-input:focus {
  background: rgba(64, 158, 255, 0.1);
  box-shadow: inset 0 0 0 1px rgba(29, 125, 216, 0.7);
}

.design-inline-input {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  min-height: 0;
  padding: 0 1mm;
  background: #ffffff;
  color: inherit;
  font: inherit;
  text-align: inherit;
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: -2px;
  z-index: 4;
}
</style>
