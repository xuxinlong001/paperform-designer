import { computed, ref, type ComputedRef, type Ref } from 'vue'
import { ElMessage } from 'element-plus'
import type {
  FieldDef,
  FieldWidget,
  TableCellMeta,
  TemplateElement
} from '../model/types'
import type { useDesignerStore } from '../stores/designer'
import {
  buildTableBindingsFromMatrix,
  cellSpans,
  cloneCellMeta,
  collectCellFieldCodes,
  computeTableCoverage,
  distributeDims,
  flattenTableCells,
  getFieldWidget,
  sumDims,
  tableCellMatrix,
  tableColWidths as resolveTableColWidths,
  tableDims,
  tableRowHeights as resolveTableRowHeights,
  TABLE_MAX_DIM_MM,
  TABLE_MIN_COL_MM,
  TABLE_MIN_ROW_MM,
  widgetTypeLabel
} from '../utils/fieldWidget'
import { matchFieldLibraryNode } from '../utils/fieldLibrary'

interface Deps {
  store: ReturnType<typeof useDesignerStore>
  selected: ComputedRef<TemplateElement | null>
  selectedFieldName: Ref<string>
  selectedFieldDef: ComputedRef<FieldDef | null>
  selectedWidget: ComputedRef<FieldWidget>
  pageSize: ComputedRef<{ widthMm: number; heightMm: number }>
  propTab: Ref<'props' | 'style' | 'rules'>
  propCollapsed: Ref<boolean>
}

/**
 * 设计器表格编辑：表格矩阵操作（增删行列/单元格、合并拆分、列宽行高）、
 * 单元格选中与绑定状态、单元格属性 patch。
 */
export function useDesignerTableEditing(deps: Deps) {
  const { store, selected, selectedFieldName, selectedFieldDef, selectedWidget, pageSize, propTab, propCollapsed } = deps

  const selectedCell = ref<{ r: number; c: number } | null>(null)
  const selectedCellField = ref<string | null>(null)

  const tableDef = computed<FieldDef | null>(() =>
    selectedFieldDef.value && selectedWidget.value === 'table' ? selectedFieldDef.value : null
  )
  const tableMatrix = computed<TableCellMeta[][]>(() =>
    tableDef.value ? tableCellMatrix(tableDef.value) : []
  )
  const tableColWidths = computed<number[]>(() =>
    tableDef.value ? resolveTableColWidths(tableDef.value, selected.value?.w) : []
  )
  const tableRowHeights = computed<number[]>(() =>
    tableDef.value ? resolveTableRowHeights(tableDef.value, selected.value?.h) : []
  )

  function currentTableCellsClone(): TableCellMeta[][] {
    return tableMatrix.value.map((row) => row.map((cell) => cloneCellMeta(cell)))
  }

  function clampMatrixSpans(matrix: TableCellMeta[][]): TableCellMeta[][] {
    const rows = matrix.length
    const cols = matrix[0]?.length ?? 0
    matrix.forEach((row, r) => {
      row.forEach((cell, c) => {
        if (!cell) return
        if (cell.rowSpan != null) {
          const span = Math.min(cellSpans(cell).rowSpan, rows - r)
          if (span > 1) cell.rowSpan = span
          else delete cell.rowSpan
        }
        if (cell.colSpan != null) {
          const span = Math.min(cellSpans(cell).colSpan, cols - c)
          if (span > 1) cell.colSpan = span
          else delete cell.colSpan
        }
      })
    })
    return matrix
  }

  function applyTableMatrix(
    matrix: TableCellMeta[][],
    cols: number,
    options?: {
      colWidths?: number[]
      rowHeights?: number[]
      elementSize?: { w?: number; h?: number }
    }
  ) {
    clampMatrixSpans(matrix)
    const cells = flattenTableCells(matrix)
    const patch: Partial<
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
    > = {
      rows: matrix.length,
      cols,
      cells,
      bindings: buildTableBindingsFromMatrix(matrix)
    }
    if (options?.colWidths) patch.colWidths = options.colWidths.map((v) => Math.round(v * 100) / 100)
    if (options?.rowHeights) patch.rowHeights = options.rowHeights.map((v) => Math.round(v * 100) / 100)
    if (selectedFieldName.value) {
      store.updateTableLayout(selectedFieldName.value, patch, options?.elementSize)
    }
  }

  function anchorForCell(matrix: TableCellMeta[][], r: number, c: number): { r: number; c: number } {
    const covered = computeTableCoverage(matrix)
    const entry = covered[r]?.[c]
    return entry ? { r: entry.anchorR, c: entry.anchorC } : { r, c }
  }

  function fitTableDims(axis: 'col' | 'row', values: number[]): number[] {
    const el = selected.value
    if (!el) return values
    const minDim = axis === 'col' ? TABLE_MIN_COL_MM : TABLE_MIN_ROW_MM
    const available = axis === 'col' ? pageSize.value.widthMm - el.x : pageSize.value.heightMm - el.y
    const minTotal = values.length * minDim
    const maxTotal = Math.max(minTotal, available)
    if (sumDims(values) <= maxTotal + 0.01) return values
    return distributeDims(maxTotal, values.length, values, minDim, 500)
  }

  function onTableAddRow() {
    if (!tableDef.value) return
    const { cols } = tableDims(tableDef.value)
    const next = currentTableCellsClone()
    next.push(Array.from({ length: cols }, () => ({ text: '' })))
    const heights = tableRowHeights.value.slice()
    const nextHeight = heights.length > 0 ? heights[heights.length - 1]! : 8
    heights.push(nextHeight)
    const fitted = fitTableDims('row', heights)
    applyTableMatrix(next, cols, {
      rowHeights: fitted,
      elementSize: { h: sumDims(fitted) }
    })
  }

  function onTableRemoveRow() {
    if (!tableDef.value || tableMatrix.value.length <= 1) return
    const { cols } = tableDims(tableDef.value)
    const next = currentTableCellsClone()
    next.pop()
    if (selectedCell.value && selectedCell.value.r >= next.length) {
      selectedCell.value = null
      selectedCellField.value = null
    }
    const heights = tableRowHeights.value.slice(0, Math.max(0, next.length))
    applyTableMatrix(next, cols, {
      rowHeights: heights,
      elementSize: { h: sumDims(heights) }
    })
  }

  function onTableAddCol() {
    if (!tableDef.value) return
    const next = currentTableCellsClone()
    const cols = (next[0]?.length ?? 0) + 1
    for (const row of next) row.push({ text: '' })
    const widths = tableColWidths.value.slice()
    const nextWidth = widths.length > 0 ? widths[widths.length - 1]! : 12
    widths.push(nextWidth)
    const fitted = fitTableDims('col', widths)
    applyTableMatrix(next, cols, {
      colWidths: fitted,
      elementSize: { w: sumDims(fitted) }
    })
  }

  function onTableRemoveCol() {
    if (!tableDef.value) return
    const next = currentTableCellsClone()
    const cols = (next[0]?.length ?? 0) - 1
    if (cols < 1) return
    for (const row of next) row.length = cols
    if (selectedCell.value && selectedCell.value.c >= cols) {
      selectedCell.value = null
      selectedCellField.value = null
    }
    const widths = tableColWidths.value.slice(0, cols)
    applyTableMatrix(next, cols, {
      colWidths: widths,
      elementSize: { w: sumDims(widths) }
    })
  }

  function onTableResizeStart() {
    if (!selected.value || selected.value.locked) return
    store.recordHistory()
  }

  function onTableColumnResize(index: number, widthMm: number) {
    if (!selectedFieldName.value || !selected.value || selected.value.locked) return
    store.setTableColumnWidth(selectedFieldName.value, index, widthMm, false)
  }

  function onTableRowResize(index: number, heightMm: number) {
    if (!selectedFieldName.value || !selected.value || selected.value.locked) return
    store.setTableRowHeight(selectedFieldName.value, index, heightMm, false)
  }

  let cellDimHistoryKey: string | null = null
  function resetCellDimHistory() {
    cellDimHistoryKey = null
  }

  function cellDimBounds(axis: 'col' | 'row'): { min: number; max: number } {
    const el = selected.value
    const cell = selectedCell.value
    const min = axis === 'col' ? TABLE_MIN_COL_MM : TABLE_MIN_ROW_MM
    if (!el || !cell) return { min, max: TABLE_MAX_DIM_MM }
    const dims = axis === 'col' ? tableColWidths.value : tableRowHeights.value
    const index = axis === 'col' ? cell.c : cell.r
    const others = sumDims(dims.filter((_, i) => i !== index))
    const available = axis === 'col' ? pageSize.value.widthMm - el.x : pageSize.value.heightMm - el.y
    const max = Math.max(min, Math.min(TABLE_MAX_DIM_MM, Math.max(min, available) - others))
    return { min, max }
  }

  function applyCellDim(axis: 'col' | 'row', index: number, raw: number) {
    if (!selectedFieldName.value || !selected.value || selected.value.locked) return
    if (!Number.isFinite(raw)) return
    const key = `${axis}:${index}`
    if (cellDimHistoryKey !== key) {
      store.recordHistory()
      cellDimHistoryKey = key
    }
    if (axis === 'col') store.setTableColumnWidth(selectedFieldName.value, index, raw, false)
    else store.setTableRowHeight(selectedFieldName.value, index, raw, false)
  }

  function onCellDimInput(axis: 'col' | 'row', event: Event) {
    const cell = selectedCell.value
    if (!cell) return
    const raw = (event.target as HTMLInputElement).value.trim()
    if (raw === '') return
    const value = Number(raw)
    if (!Number.isFinite(value)) return
    applyCellDim(axis, axis === 'col' ? cell.c : cell.r, value)
  }

  function onCellDimChange(axis: 'col' | 'row', event: Event) {
    const input = event.target as HTMLInputElement
    const cell = selectedCell.value
    if (!cell) return
    const raw = input.value.trim()
    if (raw !== '') {
      const value = Number(raw)
      if (Number.isFinite(value)) applyCellDim(axis, axis === 'col' ? cell.c : cell.r, value)
    }
    resetCellDimHistory()
    const actual = axis === 'col' ? tableColWidths.value[cell.c] : tableRowHeights.value[cell.r]
    if (actual != null) input.value = String(actual)
  }

  const selectedCellMetaComputed = computed<TableCellMeta | null>(() => {
    const cell = selectedCell.value
    if (!cell) return null
    return currentTableCellsClone()[cell.r]?.[cell.c] ?? null
  })

  function canTableMerge(direction: 'col' | 'row'): boolean {
    if (!tableDef.value || !selectedCell.value || tableMatrix.value.length === 0) return false
    const matrix = currentTableCellsClone()
    const rows = matrix.length
    const cols = matrix[0]?.length ?? 0
    const covered = computeTableCoverage(matrix)
    const start = anchorForCell(matrix, selectedCell.value.r, selectedCell.value.c)
    const anchor = matrix[start.r]?.[start.c]
    if (!anchor) return false
    const { rowSpan, colSpan } = cellSpans(anchor)
    if (direction === 'col') {
      const targetCol = start.c + colSpan
      if (targetCol >= cols) return false
      for (let rr = start.r; rr < start.r + rowSpan; rr += 1) {
        if (covered[rr]?.[targetCol]) return false
        const target = matrix[rr]?.[targetCol]
        if (!target) return false
        const targetSpan = cellSpans(target)
        if (targetSpan.colSpan > 1 || targetSpan.rowSpan > 1) return false
      }
      return true
    }
    const targetRow = start.r + rowSpan
    if (targetRow >= rows) return false
    for (let cc = start.c; cc < start.c + colSpan; cc += 1) {
      if (covered[targetRow]?.[cc]) return false
      const target = matrix[targetRow]?.[cc]
      if (!target) return false
      const targetSpan = cellSpans(target)
      if (targetSpan.colSpan > 1 || targetSpan.rowSpan > 1) return false
    }
    return true
  }

  function canTableSplit(): boolean {
    const meta = selectedCellMetaComputed.value
    if (!tableDef.value || !selectedCell.value || !meta) return false
    const span = cellSpans(meta)
    return span.rowSpan > 1 || span.colSpan > 1
  }

  function onTableMerge(direction: 'col' | 'row') {
    if (!tableDef.value || !selectedCell.value || tableMatrix.value.length === 0) return
    if (!canTableMerge(direction)) return
    const next = currentTableCellsClone()
    const rows = next.length
    const cols = next[0]?.length ?? 0
    const covered = computeTableCoverage(next)
    const start = anchorForCell(next, selectedCell.value.r, selectedCell.value.c)
    const anchor = next[start.r]?.[start.c]
    if (!anchor) return
    const { rowSpan, colSpan } = cellSpans(anchor)
    if (direction === 'col') {
      const targetCol = start.c + colSpan
      if (targetCol >= cols) return
      for (let rr = start.r; rr < start.r + rowSpan; rr += 1) {
        if (covered[rr]?.[targetCol]) return
        const target = next[rr]?.[targetCol]
        if (!target) return
        const targetSpan = cellSpans(target)
        if (targetSpan.colSpan > 1 || targetSpan.rowSpan > 1) return
      }
      for (let rr = start.r; rr < start.r + rowSpan; rr += 1) {
        next[rr]![targetCol] = { row: rr, col: targetCol }
      }
      anchor.colSpan = colSpan + 1
    } else {
      const targetRow = start.r + rowSpan
      if (targetRow >= rows) return
      for (let cc = start.c; cc < start.c + colSpan; cc += 1) {
        if (covered[targetRow]?.[cc]) return
        const target = next[targetRow]?.[cc]
        if (!target) return
        const targetSpan = cellSpans(target)
        if (targetSpan.colSpan > 1 || targetSpan.rowSpan > 1) return
      }
      for (let cc = start.c; cc < start.c + colSpan; cc += 1) {
        next[targetRow]![cc] = { row: targetRow, col: cc }
      }
      anchor.rowSpan = rowSpan + 1
    }
    next[start.r]![start.c] = anchor
    applyTableMatrix(next, cols)
    selectTableCell(start.r, start.c)
  }

  function onTableSplit() {
    if (!tableDef.value || !selectedCell.value) return
    const next = currentTableCellsClone()
    const start = anchorForCell(next, selectedCell.value.r, selectedCell.value.c)
    const anchor = next[start.r]?.[start.c]
    if (!anchor) return
    delete anchor.rowSpan
    delete anchor.colSpan
    next[start.r]![start.c] = anchor
    applyTableMatrix(next, next[0]?.length ?? 0)
    selectTableCell(start.r, start.c)
  }

  function onTableInsertCell() {
    if (!tableDef.value || !selectedCell.value) return
    const next = currentTableCellsClone()
    const cols = next[0]?.length ?? 0
    if (cols < 1) return
    const start = anchorForCell(next, selectedCell.value.r, selectedCell.value.c)
    const row = next[start.r]
    if (!row) return
    row.splice(start.c, 0, { row: start.r, col: start.c })
    row.length = cols
    applyTableMatrix(next, cols)
    selectTableCell(start.r, start.c)
  }

  function onTableDeleteCell() {
    if (!tableDef.value || !selectedCell.value) return
    const next = currentTableCellsClone()
    const cols = next[0]?.length ?? 0
    if (cols <= 1) return
    const start = anchorForCell(next, selectedCell.value.r, selectedCell.value.c)
    const row = next[start.r]
    if (!row) return
    row.splice(start.c, 1)
    row.push({ row: start.r, col: cols - 1 })
    applyTableMatrix(next, cols)
    selectedCell.value = { r: start.r, c: Math.min(start.c, cols - 1) }
    selectedCellField.value = null
    resetCellDimHistory()
  }

  function updateTableCellText(r: number, c: number, text: string) {
    const next = currentTableCellsClone()
    if (!next[r]?.[c]) return
    const start = anchorForCell(next, r, c)
    next[start.r]![start.c] = { ...next[start.r]![start.c], text }
    applyTableMatrix(next, next[0]?.length ?? 0)
  }

  function selectTableCell(r: number, c: number) {
    const start = anchorForCell(tableMatrix.value, r, c)
    selectedCell.value = start
    selectedCellField.value = null
    resetCellDimHistory()
  }

  function selectCellField(fieldName: string) {
    if (!selectedCell.value) return
    if (!collectCellFieldCodes(selectedCellMetaComputed.value ?? undefined).includes(fieldName)) return
    selectedCellField.value = fieldName
  }

  function selectLayerField(elementId: string, fieldName: string) {
    const el = store.elements.find((item) => item.id === elementId)
    if (!el || el.type !== 'field') return
    store.selectElement(el.id)
    propTab.value = 'props'
    propCollapsed.value = false
    const def = store.fieldsDef[el.field]
    if (!def || getFieldWidget(def) !== 'table') return
    const matrix = tableCellMatrix(def)
    const covered = computeTableCoverage(matrix)
    for (let r = 0; r < matrix.length; r += 1) {
      for (let c = 0; c < (matrix[r]?.length ?? 0); c += 1) {
        if (covered[r]?.[c]) continue
        if (!collectCellFieldCodes(matrix[r][c]).includes(fieldName)) continue
        selectedCell.value = anchorForCell(matrix, r, c)
        selectedCellField.value = fieldName
        return
      }
    }
  }

  function cellStyleRawValue(cell: TableCellMeta, key: string): unknown {
    return (cell as unknown as Record<string, unknown>)[key]
  }

  function cellHasOwnStyle(cell: TableCellMeta, key: string): boolean {
    return cellStyleRawValue(cell, key) !== undefined
  }

  function patchSelectedCell(patch: Record<string, unknown>) {
    if (!selectedCell.value) return
    const next = currentTableCellsClone()
    const start = anchorForCell(next, selectedCell.value.r, selectedCell.value.c)
    const current = next[start.r]?.[start.c]
    if (!current) return
    const meta: TableCellMeta = { ...current }
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined) delete (meta as Record<string, unknown>)[key]
      else (meta as Record<string, unknown>)[key] = value
    }
    next[start.r]![start.c] = meta
    applyTableMatrix(next, next[0]?.length ?? 0)
  }

  const selectedCellSpan = computed(() => cellSpans(selectedCellMetaComputed.value ?? undefined))
  const selectedCellPrimaryField = computed(() => {
    const codes = collectCellFieldCodes(selectedCellMetaComputed.value ?? undefined)
    return codes[0] ?? ''
  })
  const activeCellMeta = computed<TableCellMeta | null>(() => {
    if (selected.value?.type !== 'field' || selectedWidget.value !== 'table' || !selectedCell.value) return null
    return selectedCellMetaComputed.value
  })
  const cellBoundFields = computed<string[]>(() => {
    const cell = selectedCellMetaComputed.value
    if (!cell) return []
    return collectCellFieldCodes(cell).filter((code) => Boolean(store.fieldsDef[code]))
  })
  const activeCellField = computed<string | null>(() => {
    const codes = cellBoundFields.value
    if (selectedCellField.value && codes.includes(selectedCellField.value)) return selectedCellField.value
    return codes[0] ?? null
  })
  const cellFieldMode = computed(() => Boolean(activeCellField.value && store.fieldsDef[activeCellField.value]))
  const cellTypeTag = computed(() => {
    if (!cellFieldMode.value) return '静态文本'
    const name = activeCellField.value
    const def = name ? store.fieldsDef[name] : null
    return def ? widgetTypeLabel(getFieldWidget(def), def) : '字段'
  })
  const selectedCellColWidth = computed(() => {
    const cell = selectedCell.value
    if (!cell) return ''
    return tableColWidths.value[cell.c] ?? ''
  })
  const selectedCellRowHeight = computed(() => {
    const cell = selectedCell.value
    if (!cell) return ''
    return tableRowHeights.value[cell.r] ?? ''
  })
  const selectedCellFieldNodeId = computed<number | ''>(() => {
    const name = selectedCellPrimaryField.value
    if (!name) return ''
    return matchFieldLibraryNode(name, store.fieldsDef[name], store.fieldLibraryNodes)?.id ?? ''
  })

  function onTableCellNodeChange(nodeId: number | '') {
    if (!selectedCell.value || !selectedFieldName.value) return
    const tableFieldName = selectedFieldName.value
    const cell = selectedCell.value
    if (nodeId === '') {
      store.setTableCellField(tableFieldName, cell.r, cell.c, null)
      selectedCellField.value = null
      return
    }
    const qe = store.fieldLibraryNodes.find((item) => item.id === nodeId)
    if (!qe) return
    const boundField = store.bindLibraryFieldToTableCell(tableFieldName, cell.r, cell.c, qe)
    if (boundField) selectedCellField.value = boundField
    ElMessage.success(store.notice || '已绑定字段')
  }

  function unbindSelectedTableCell() {
    if (!selectedFieldName.value || !selectedCell.value) return
    store.removeFieldFromTableCell(selectedFieldName.value, selectedCell.value.r, selectedCell.value.c)
    selectedCellField.value = null
    ElMessage.success(store.notice || '已解除单元格绑定')
  }

  return {
    selectedCell,
    selectedCellField,
    tableDef,
    tableMatrix,
    tableColWidths,
    tableRowHeights,
    selectedCellMetaComputed,
    selectedCellSpan,
    selectedCellPrimaryField,
    activeCellMeta,
    cellBoundFields,
    activeCellField,
    cellFieldMode,
    cellTypeTag,
    selectedCellColWidth,
    selectedCellRowHeight,
    selectedCellFieldNodeId,
    cellStyleRawValue,
    cellHasOwnStyle,
    anchorForCell,
    applyTableMatrix,
    onTableAddRow,
    onTableRemoveRow,
    onTableAddCol,
    onTableRemoveCol,
    onTableResizeStart,
    onTableColumnResize,
    onTableRowResize,
    resetCellDimHistory,
    cellDimBounds,
    onCellDimInput,
    onCellDimChange,
    canTableMerge,
    canTableSplit,
    onTableMerge,
    onTableSplit,
    onTableInsertCell,
    onTableDeleteCell,
    updateTableCellText,
    selectTableCell,
    selectCellField,
    selectLayerField,
    patchSelectedCell,
    onTableCellNodeChange,
    unbindSelectedTableCell
  }
}

export type DesignerTableEditing = ReturnType<typeof useDesignerTableEditing>
