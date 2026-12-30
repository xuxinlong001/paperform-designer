<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { createPinia, getActivePinia, setActivePinia } from 'pinia'
import { ElAlert, ElButton, ElEmpty, ElLoading, ElMessage } from 'element-plus'
import { useDesignerStore } from './stores/designer'
import type { DesignerDataSource } from './data/types'
import { createLocalDataSource } from './data/local'
import type {
  ElementStyle,
  FieldDef,
  FieldValue,
  FieldWidget,
  PageConfig,
  PageMargins,
  PaperSizeKey,
  TemplateElement,
  TemplateRecord,
  TextElement
} from './model/types'
import { emptyFieldValue } from './model/types'
import DesignerHeader from './components/DesignerHeader.vue'
import DesignerFormatBar from './components/DesignerFormatBar.vue'
import DesignerMaterialPanel from './components/DesignerMaterialPanel.vue'
import DesignerPropPanel from './components/DesignerPropPanel.vue'
import DesignerPageDialog from './components/DesignerPageDialog.vue'
import DesignerPreviewDialog from './components/DesignerPreviewDialog.vue'
import DesignerJsonDialog from './components/DesignerJsonDialog.vue'
import FieldPreview from './components/FieldPreview.vue'
import TableField from './components/TableField.vue'
import PfIcon from './components/PfIcon.vue'
import { evaluateRules } from './model/calcEngine'
import { dividerLineStyle, elementStyle } from './utils/elementStyle'
import { cloneJson } from './utils/layout'
import { applyPaperPreset, detectPaperSize, normalizePageConfig } from './utils/page'
import {
  collectCellFieldCodes,
  computeTableCoverage,
  getFieldWidget,
  tableCellMatrix,
  type FieldControlPresetKind
} from './utils/fieldWidget'
import { isCommonHeaderField } from './utils/commonHeader'
import { createPreviewValues } from './utils/previewValues'
import { useCanvasViewport } from './composables/useCanvasViewport'
import { useDesignerFields, type FieldSourceEntry, type FieldTreeRow } from './composables/useDesignerFields'
import { useDesignerLayers } from './composables/useDesignerLayers'
import { useDesignerTableEditing } from './composables/useDesignerTableEditing'
import { useDesignerStyleTools } from './composables/useDesignerStyleTools'
import PfTip from './components/PfTip.vue'

if (!getActivePinia()) setActivePinia(createPinia())

const vLoading = ElLoading.directive

const props = withDefaults(
  defineProps<{
    templateId: number
    dataSource?: DesignerDataSource
    readonly?: boolean
    showHeader?: boolean
    height?: string | number
  }>(),
  {
    readonly: false,
    showHeader: true,
    height: '100%'
  }
)

const emit = defineEmits<{
  (e: 'loaded', template: TemplateRecord): void
  (e: 'saved', template: TemplateRecord): void
  (e: 'error', message: string): void
}>()

const defaultLocal = createLocalDataSource()
const dataSource = computed(() => props.dataSource ?? defaultLocal)
const rootStyle = computed(() => ({
  height: typeof props.height === 'number' ? `${props.height}px` : props.height
}))

const store = useDesignerStore()

const previewOpen = ref(false)
const jsonOpen = ref(false)
const propTab = ref<'props' | 'style' | 'rules'>('props')
const materialTab = ref<'controls' | 'fields' | 'layers'>('controls')
const materialCollapsed = ref(false)
const propCollapsed = ref(false)
const materialKeyword = ref('')
const dragOver = ref(false)
const activeDrag = ref<MaterialPayload | null>(null)
const bindTargetId = ref<string | null>(null)
const contextMenuRef = ref<HTMLElement | null>(null)
const paperRef = ref<HTMLElement | null>(null)
const tableDropCell = ref<{ elId: string; r: number; c: number } | null>(null)
const editingTextId = ref<string | null>(null)
const textDraft = ref('')
const textEditRef = ref<HTMLTextAreaElement | null>(null)

interface MaterialPayload {
  kind: 'text' | 'library' | 'control' | 'divider' | 'module'
  field?: string
  nodeId?: number
  controlKind?: FieldControlPresetKind
  variant?: 'text' | 'title' | 'section'
  module?: 'commonHeader'
}

interface ContextMenuState {
  visible: boolean
  x: number
  y: number
  targetId: string | null
}

interface ClipboardData {
  element: TemplateElement
  fieldDef?: FieldDef
}

let fallbackDragPayload: MaterialPayload | null = null
let pastePositionMm: { x: number; y: number } | undefined

const pageConfig = computed<PageConfig>(() => normalizePageConfig(store.doc?.page))
const pageSize = computed(() => pageConfig.value)
const pageDialogOpen = ref(false)
const selected = computed<TemplateElement | null>(() => store.selectedElement)
const selectedFieldName = computed(() => store.selectedFieldName)
const selectedFieldDef = computed<FieldDef | null>(() => store.selectedFieldDef)
const selectedStyle = computed<ElementStyle>(() => selected.value?.style ?? {})

const previewValues = computed<Record<string, FieldValue>>(() => {
  const base = createPreviewValues(store.fieldsDef)
  const rules = store.doc?.logic?.rules
  if (!rules || rules.length === 0) return base
  return evaluateRules(rules, base, 10, store.fieldsDef).fields
})

const templateJsonText = computed(() => JSON.stringify(store.doc ?? {}, null, 2))
const selectedWidget = computed<FieldWidget>(() => getFieldWidget(selectedFieldDef.value))

const viewport = useCanvasViewport(pageSize)
const {
  MM_PER_PX,
  canvasScrollRef,
  stageRef,
  zoom,
  showGrid,
  snapToGrid,
  rulerOriginX,
  rulerOriginY,
  stageWidthPx,
  stageHeightPx,
  zoomPercent,
  ticksH,
  ticksV,
  snap,
  clampCanvasScroll,
  resetCanvasScroll,
  onCanvasScroll,
  setZoom,
  zoomBy,
  fitZoom,
  onZoomSlider,
  onCanvasWheel
} = viewport

const tableOps = useDesignerTableEditing({
  store,
  selected,
  selectedFieldName,
  selectedFieldDef,
  selectedWidget,
  pageSize,
  propTab,
  propCollapsed
})
const {
  selectedCell,
  selectedCellField,
  tableDef,
  tableMatrix,
  selectedCellMetaComputed,
  canTableMerge,
  canTableSplit,
  selectTableCell,
  onTableAddRow,
  onTableRemoveRow,
  onTableAddCol,
  onTableRemoveCol,
  onTableResizeStart,
  onTableColumnResize,
  onTableRowResize,
  onTableMerge,
  onTableSplit,
  onTableInsertCell,
  onTableDeleteCell
} = tableOps

const styleTools = useDesignerStyleTools({ store, selected, selectedStyle, table: tableOps })
const {
  borderPopoverOpen,
  borderPopoverPos,
  borderSelection,
  allBorderSidesOn,
  targetFontFamily,
  targetFontSize,
  targetBold,
  targetItalic,
  targetUnderline,
  targetAlign,
  targetTextColor,
  targetBackgroundColor
} = styleTools

const fieldTools = useDesignerFields(store, materialKeyword, selectedFieldName)
const {
  fieldTreeRows,
  fieldLiveText,
  fieldEntryForRow,
  isBindableFieldElement,
  isFieldElementBound,
  fieldBoundTitle,
  isBorderlessCanvasElement
} = fieldTools

const { layerRows } = useDesignerLayers(store)
const isFieldDrag = computed(() => activeDrag.value?.kind === 'library')

const contextMenu = ref<ContextMenuState>({ visible: false, x: 0, y: 0, targetId: null })
const clipboard = ref<ClipboardData | null>(null)

const contextTarget = computed<TemplateElement | null>(() => {
  const id = contextMenu.value.targetId
  if (!id) return null
  return store.elements.find((el) => el.id === id) ?? null
})
const contextTargetIsTable = computed(
  () => contextTarget.value?.type === 'field' && fieldElementWidget(contextTarget.value) === 'table'
)

const selectedIsCommonHeader = computed(() => {
  const el = selected.value
  if (!el || el.type !== 'field') return false
  return isCommonHeaderField(el.field, selectedFieldDef.value ?? undefined)
})

watch(
  () => store.selectedId,
  () => {
    selectedCell.value = null
    selectedCellField.value = null
    contextMenu.value.visible = false
    borderPopoverOpen.value = false
  },
  { flush: 'sync' }
)

watch([materialCollapsed, propCollapsed], () => {
  nextTick(() => clampCanvasScroll())
})

function toggleGrid() {
  showGrid.value = !showGrid.value
}

function toggleSnap() {
  snapToGrid.value = !snapToGrid.value
}

function errorText(err: unknown): string {
  return err instanceof Error ? err.message : '请求失败'
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

async function loadTemplate(showError = true) {
  try {
    await store.load(props.templateId)
    selectedCell.value = null
    selectedCellField.value = null
    await nextTick()
    fitZoom()
    if (store.template) emit('loaded', store.template)
  } catch (err) {
    const message = errorText(err)
    emit('error', message)
    if (showError) ElMessage.error(message)
  }
}

watch(
  () => props.templateId,
  (nextId, prevId) => {
    if (nextId !== prevId) loadTemplate(false)
  }
)

watch(dataSource, (ds) => {
  store.configureDataSource(ds)
  loadTemplate(false)
})

onMounted(() => {
  store.configureDataSource(dataSource.value)
  loadTemplate()
  window.addEventListener('keydown', onKeyDown)
  window.addEventListener('mousedown', onGlobalMousedown)
})

async function handleReload() {
  if (store.dirty && !window.confirm('当前有未保存修改，确定放弃并重新加载？')) return
  await loadTemplate(false)
  if (!store.error) ElMessage.success('已重新加载')
  else ElMessage.error(store.error)
}

async function handleSave() {
  if (props.readonly) {
    ElMessage.warning('只读模式，无法保存')
    return
  }
  try {
    await store.save()
    ElMessage.success(store.notice)
    if (store.template) emit('saved', store.template)
  } catch (err) {
    const message = errorText(err)
    emit('error', message)
    ElMessage.error(message)
  }
}

function fieldPreviewValue(fieldName: string): FieldValue {
  const value = previewValues.value[fieldName]
  if (value !== undefined) return value
  const def = store.fieldsDef[fieldName]
  return def ? emptyFieldValue(def) : ''
}

function clearSelection() {
  if (suppressCanvasClick) return
  store.selectElement(null)
  contextMenu.value.visible = false
}

function selectCanvasElement(el: TemplateElement) {
  if (suppressCanvasClick) return
  selectedCell.value = null
  selectedCellField.value = null
  store.selectElement(el.id)
}

function selectWholeTable(el: TemplateElement) {
  if (el.type !== 'field') return
  selectedCell.value = null
  selectedCellField.value = null
  store.selectElement(el.id)
}

function onTableSelectStart(event: PointerEvent, el: TemplateElement) {
  if (el.type !== 'field' || el.locked) return
  selectedCell.value = null
  selectedCellField.value = null
  beginPointer(event, el, 'move')
}

function unbindSelectedField() {
  if (!selectedFieldName.value) return
  store.bindFieldToLibraryNode(selectedFieldName.value, null)
  ElMessage.success(store.notice || '已解除绑定')
}

function selectLayer(id: string) {
  selectedCell.value = null
  selectedCellField.value = null
  store.selectElement(id)
}

function openJsonDialog() {
  jsonOpen.value = true
}

/* ---------- 页面属性 ---------- */
function openPageDialog() {
  if (props.readonly) return
  contextMenu.value.visible = false
  pageDialogOpen.value = true
}

function onPagePaperSizeChange(event: Event) {
  if (props.readonly) return
  const paperSize = (event.target as HTMLSelectElement).value as PaperSizeKey
  if (paperSize === 'Custom') {
    store.updatePageConfig({ paperSize: 'Custom' })
    return
  }
  store.updatePageConfig(applyPaperPreset(pageConfig.value, { paperSize }))
}

function onPageOrientationChange(orientation: 'portrait' | 'landscape') {
  if (props.readonly) return
  if (pageConfig.value.orientation === orientation) return
  store.updatePageConfig(applyPaperPreset(pageConfig.value, { orientation }))
}

function onPageDimensionChange(axis: 'widthMm' | 'heightMm', event: Event) {
  if (props.readonly) return
  const raw = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(raw)) return
  const value = clamp(Math.round(raw * 100) / 100, 20, 2000)
  const widthMm = axis === 'widthMm' ? value : pageConfig.value.widthMm
  const heightMm = axis === 'heightMm' ? value : pageConfig.value.heightMm
  store.updatePageConfig({
    widthMm,
    heightMm,
    paperSize: detectPaperSize(widthMm, heightMm),
    orientation: widthMm > heightMm ? 'landscape' : 'portrait'
  })
  ;(event.target as HTMLInputElement).value = String(value)
}

function onPageMarginChange(side: keyof PageMargins, event: Event) {
  if (props.readonly) return
  const raw = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(raw)) return
  const value = clamp(Math.round(raw * 100) / 100, 0, 200)
  store.updatePageConfig({ margins: { ...pageConfig.value.margins, [side]: value } })
  ;(event.target as HTMLInputElement).value = String(value)
}

function onPageBackgroundChange(value: string | undefined) {
  if (props.readonly) return
  const raw = value?.trim() ?? ''
  // 清除颜色时恢复默认白色，保证页面背景始终有效
  const color = /^#[0-9a-fA-F]{6}$/.test(raw) || /^#[0-9a-fA-F]{3}$/.test(raw) ? raw : '#ffffff'
  store.updatePageConfig({ background: color })
}

/* ---------- 素材台 / 拖拽放置与绑定 ---------- */
function setDragPayload(event: DragEvent, payload: MaterialPayload) {
  if (props.readonly) return
  activeDrag.value = payload
  fallbackDragPayload = payload
  if (event.dataTransfer) {
    event.dataTransfer.effectAllowed = payload.kind === 'library' ? 'link' : 'copy'
    event.dataTransfer.setData('application/x-pf-material', JSON.stringify(payload))
    event.dataTransfer.setData(
      'text/plain',
      payload.field ?? payload.module ?? String(payload.nodeId ?? payload.kind)
    )
  }
  if (payload.kind !== 'library') bindTargetId.value = null
}

function clearDragState() {
  activeDrag.value = null
  fallbackDragPayload = null
  dragOver.value = false
  bindTargetId.value = null
  tableDropCell.value = null
}

function onMaterialDragEnd() {
  clearDragState()
}

function onTextDragStart(event: DragEvent, variant: 'text' | 'title' | 'section' = 'text') {
  setDragPayload(event, { kind: 'text', variant })
}

function onControlDragStart(event: DragEvent, controlKind: FieldControlPresetKind) {
  setDragPayload(event, { kind: 'control', controlKind })
}

function onDividerDragStart(event: DragEvent) {
  setDragPayload(event, { kind: 'divider' })
}

function onModuleDragStart(event: DragEvent) {
  setDragPayload(event, { kind: 'module', module: 'commonHeader' })
}

function onFieldEntryDragStart(event: DragEvent, entry: FieldSourceEntry) {
  setDragPayload(event, {
    kind: 'library',
    nodeId: entry.qe.id,
    field: entry.code
  })
}

function onFieldEntryClick(entry: FieldSourceEntry) {
  if (entry.bound && entry.boundFieldName) {
    const el = store.elements.find(
      (item): item is Extract<TemplateElement, { type: 'field' }> =>
        item.type === 'field' && item.field === entry.boundFieldName
    )
    if (el) {
      store.selectElement(el.id)
      return
    }
    for (const item of store.elements) {
      if (item.type !== 'field') continue
      const def = store.fieldsDef[item.field]
      if (!def || getFieldWidget(def) !== 'table') continue
      const matrix = tableCellMatrix(def)
      const covered = computeTableCoverage(matrix)
      for (let r = 0; r < matrix.length; r += 1) {
        for (let c = 0; c < (matrix[r]?.length ?? 0); c += 1) {
          if (covered[r]?.[c]) continue
          if (collectCellFieldCodes(matrix[r][c]).includes(entry.boundFieldName)) {
            store.selectElement(item.id)
            selectTableCell(r, c)
            return
          }
        }
      }
    }
  }
  ElMessage.info('将字段拖到画布控件或表格单元格上即可绑定')
}

function onFieldTreeDragStart(event: DragEvent, row: FieldTreeRow) {
  const entry = fieldEntryForRow(row)
  if (entry) onFieldEntryDragStart(event, entry)
}

function onFieldTreeClick(row: FieldTreeRow) {
  const entry = fieldEntryForRow(row)
  if (entry) onFieldEntryClick(entry)
}

function onFieldTreeKeydown(event: KeyboardEvent, row: FieldTreeRow) {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    onFieldTreeClick(row)
  }
}

function readDragPayload(event: DragEvent): MaterialPayload | null {
  const raw = event.dataTransfer?.getData('application/x-pf-material')
  if (raw) {
    try {
      return JSON.parse(raw) as MaterialPayload
    } catch {
      /* 回退到内存载荷 */
    }
  }
  return activeDrag.value ?? fallbackDragPayload
}

function onCanvasDragOver(event: DragEvent) {
  if (isFieldDrag.value) {
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'link'
    return
  }
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'copy'
  dragOver.value = true
}

function onCanvasDragLeave(event: DragEvent) {
  const current = event.currentTarget as HTMLElement | null
  const related = event.relatedTarget as Node | null
  if (current && related && current.contains(related)) return
  dragOver.value = false
}

function fieldElementWidget(el: TemplateElement): FieldWidget | null {
  if (el.type !== 'field') return null
  const def = store.fieldsDef[el.field]
  return def ? getFieldWidget(def) : null
}

function tableCellFromEvent(event: DragEvent, el: TemplateElement): { r: number; c: number } | null {
  if (fieldElementWidget(el) !== 'table') return null
  const current = event.currentTarget as HTMLElement | null
  const target = event.target as HTMLElement | null
  const td = target?.closest?.('td[data-row][data-col]') as HTMLElement | null
  if (!td || !current || !current.contains(td)) return null
  const r = Number(td.dataset.row)
  const c = Number(td.dataset.col)
  if (!Number.isFinite(r) || !Number.isFinite(c)) return null
  return { r, c }
}

function onElementDragOver(event: DragEvent, el: TemplateElement) {
  if (!isFieldDrag.value || el.type !== 'field') return
  if (fieldElementWidget(el) === 'table') {
    const cell = tableCellFromEvent(event, el)
    if (!cell) return
    event.preventDefault()
    event.stopPropagation()
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'link'
    bindTargetId.value = el.id
    tableDropCell.value = { elId: el.id, r: cell.r, c: cell.c }
    return
  }
  if (!isBindableFieldElement(el)) return
  event.preventDefault()
  event.stopPropagation()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'link'
  bindTargetId.value = el.id
}

function onElementDragLeave(event: DragEvent, el: TemplateElement) {
  const current = event.currentTarget as HTMLElement | null
  const related = event.relatedTarget as Node | null
  if (current && related && current.contains(related)) return
  if (bindTargetId.value === el.id) bindTargetId.value = null
  if (tableDropCell.value?.elId === el.id) tableDropCell.value = null
}

function onElementDrop(event: DragEvent, el: TemplateElement) {
  if (!isFieldDrag.value || el.type !== 'field') return
  if (fieldElementWidget(el) === 'table') {
    event.preventDefault()
    event.stopPropagation()
    const payload = readDragPayload(event)
    const nodeId = payload?.nodeId
    if (nodeId != null) {
      const qe = store.fieldLibraryNodes.find((item) => item.id === nodeId)
      const cell = qe ? tableCellFromEvent(event, el) : null
      if (qe && cell) {
        store.dropLibraryFieldOnTableCell(el.field, cell.r, cell.c, qe)
        ElMessage.success(store.notice || '已绑定字段')
      }
    }
    clearDragState()
    return
  }
  if (!isBindableFieldElement(el)) return
  event.preventDefault()
  event.stopPropagation()
  const payload = readDragPayload(event)
  const nodeId = payload?.nodeId
  if (nodeId != null) {
    const qe = store.fieldLibraryNodes.find((item) => item.id === nodeId)
    if (qe) {
      store.bindFieldToLibraryNode(el.field, qe.id)
      ElMessage.success(store.notice || '已绑定字段')
    }
  }
  clearDragState()
}

function dropPositionMm(event: { clientX: number; clientY: number }): { x: number; y: number } | null {
  const paper = paperRef.value
  if (!paper) return null
  const rect = paper.getBoundingClientRect()
  if (rect.width <= 0 || rect.height <= 0) return null
  const x = ((event.clientX - rect.left) * pageSize.value.widthMm) / rect.width
  const y = ((event.clientY - rect.top) * pageSize.value.heightMm) / rect.height
  return { x: snap(x), y: snap(y) }
}

function onCanvasDrop(event: DragEvent) {
  dragOver.value = false
  if (props.readonly) {
    clearDragState()
    return
  }
  const payload = readDragPayload(event)
  if (!payload) {
    clearDragState()
    return
  }
  const pos = dropPositionMm(event) ?? undefined
  if (payload.kind === 'text') {
    store.addLabel(pos, payload.variant ?? 'text')
  } else if (payload.kind === 'control' && payload.controlKind) {
    store.addControlField(payload.controlKind, pos)
  } else if (payload.kind === 'divider') {
    store.addDivider(pos)
  } else if (payload.kind === 'module' && payload.module === 'commonHeader') {
    store.addCommonHeaderModule(pos)
    ElMessage.success(store.notice || '已插入基础表头')
  } else if (payload.kind === 'library') {
    const qe = store.fieldLibraryNodes.find((item) => item.id === payload.nodeId)
    if (qe) {
      store.dropLibraryFieldOnCanvas(qe, pos)
      ElMessage.success(store.notice || '已放置字段')
    }
  }
  clearDragState()
}

/* ---------- 画布拖动 / 缩放 ---------- */
type ResizeEdge = 'n' | 'e' | 's' | 'w' | 'se' | 'ne' | 'sw' | 'nw'
const CORNER_RESIZE_EDGES: ResizeEdge[] = ['nw', 'ne', 'sw']
const SIDE_RESIZE_EDGES: ResizeEdge[] = ['n', 'e', 's', 'w']
interface PointerState {
  mode: 'move' | 'resize'
  edge?: ResizeEdge
  id: string
  startClientX: number
  startClientY: number
  originX: number
  originY: number
  originW: number
  originH: number
  moved: boolean
  historyRecorded: boolean
}

let pointerState: PointerState | null = null
let pendingTableCellPointer: { elId: string; r: number; c: number; tableWasSelected: boolean } | null = null
let suppressTableCellClick = false
let suppressCanvasClick = false
let pointerPrevCursor = ''

function suppressCanvasClickOnce() {
  suppressCanvasClick = true
  window.setTimeout(() => {
    suppressCanvasClick = false
  }, 0)
}

function beginPointer(event: PointerEvent, el: TemplateElement, mode: 'move' | 'resize', edge: ResizeEdge = 'se') {
  if (event.button !== 0 || props.readonly) return
  event.preventDefault()
  if (mode === 'move' && el.type === 'field' && fieldElementWidget(el) === 'table') {
    selectedCell.value = null
    selectedCellField.value = null
  }
  store.selectElement(el.id)
  if (el.locked) return
  pointerState = {
    mode,
    edge: mode === 'resize' ? edge : undefined,
    id: el.id,
    startClientX: event.clientX,
    startClientY: event.clientY,
    originX: el.x,
    originY: el.y,
    originW: el.w,
    originH: el.h,
    moved: mode === 'resize',
    historyRecorded: false
  }
  if (mode === 'resize') {
    pointerPrevCursor = document.body.style.cursor
    document.body.style.cursor = resizeEdgeCursor(edge)
  }
  window.addEventListener('pointermove', onPointerMove)
  window.addEventListener('pointerup', onPointerUp, { once: true })
  window.addEventListener('pointercancel', onPointerUp, { once: true })
}

function resizeEdgeCursor(edge: ResizeEdge): string {
  if (edge === 'e' || edge === 'w') return 'ew-resize'
  if (edge === 'n' || edge === 's') return 'ns-resize'
  if (edge === 'ne' || edge === 'sw') return 'nesw-resize'
  if (edge === 'nw' || edge === 'se') return 'nwse-resize'
  return 'default'
}

function resizeEdgeTip(el: TemplateElement, edge: ResizeEdge): string {
  const target = fieldElementWidget(el) === 'table' ? '表格' : ''
  const dim = edge === 'e' || edge === 'w' ? '宽度' : '高度'
  return `拖拽调整${target}${dim}`
}

function onElementPointerDown(event: PointerEvent, el: TemplateElement) {
  if (el.type === 'field' && fieldElementWidget(el) === 'table') {
    const td = (event.target as HTMLElement | null)?.closest?.('td[data-row][data-col]') as HTMLElement | null
    if (td) {
      const r = Number(td.dataset.row)
      const c = Number(td.dataset.col)
      if (Number.isFinite(r) && Number.isFinite(c)) {
        const tableWasSelected = store.selectedId === el.id && !selectedCell.value
        if (store.selectedId !== el.id || tableWasSelected) {
          pendingTableCellPointer = { elId: el.id, r, c, tableWasSelected }
          beginPointer(event, el, 'move')
        }
        return
      }
    }
  }
  beginPointer(event, el, 'move')
}

function onResizePointerDown(event: PointerEvent, el: TemplateElement, edge: ResizeEdge = 'se') {
  event.stopPropagation()
  beginPointer(event, el, 'resize', edge)
}

function onResizeKeydown(event: KeyboardEvent, el: TemplateElement) {
  if (el.locked) return
  const step = event.shiftKey ? 5 : 0.5
  let patch: Partial<Pick<TemplateElement, 'w' | 'h'>> | null = null
  if (event.key === 'ArrowLeft') patch = { w: Math.max(4, el.w - step) }
  else if (event.key === 'ArrowRight') patch = { w: Math.min(pageSize.value.widthMm - el.x, el.w + step) }
  else if (event.key === 'ArrowUp') patch = { h: Math.max(4, el.h - step) }
  else if (event.key === 'ArrowDown') patch = { h: Math.min(pageSize.value.heightMm - el.y, el.h + step) }
  if (!patch) return
  event.preventDefault()
  event.stopPropagation()
  store.updateElementGeometry(patch)
}

function onPointerMove(event: PointerEvent) {
  if (!pointerState) return
  const el = store.elements.find((item) => item.id === pointerState!.id)
  if (!el) return
  if (
    !pointerState.moved &&
    Math.hypot(event.clientX - pointerState.startClientX, event.clientY - pointerState.startClientY) < 3
  ) {
    return
  }
  pointerState.moved = true
  if (!pointerState.historyRecorded) {
    store.recordHistory()
    pointerState.historyRecorded = true
  }
  const mmPerPx = MM_PER_PX / zoom.value
  const dx = (event.clientX - pointerState.startClientX) * mmPerPx
  const dy = (event.clientY - pointerState.startClientY) * mmPerPx
  if (pointerState.mode === 'move') {
    const x = clamp(snap(pointerState.originX + dx), 0, Math.max(0, pageSize.value.widthMm - el.w))
    const y = clamp(snap(pointerState.originY + dy), 0, Math.max(0, pageSize.value.heightMm - el.h))
    store.updateElementGeometry({ x, y }, false)
  } else {
    const edge = pointerState.edge ?? 'se'
    const minSize = 4
    let x = pointerState.originX
    let y = pointerState.originY
    let w = pointerState.originW
    let h = pointerState.originH
    if (edge.includes('e')) {
      w = clamp(snap(pointerState.originW + dx), minSize, Math.max(minSize, pageSize.value.widthMm - x))
    }
    if (edge.includes('s')) {
      h = clamp(snap(pointerState.originH + dy), minSize, Math.max(minSize, pageSize.value.heightMm - y))
    }
    if (edge.includes('w')) {
      const right = pointerState.originX + pointerState.originW
      x = clamp(snap(pointerState.originX + dx), 0, Math.max(0, right - minSize))
      w = Math.max(minSize, right - x)
    }
    if (edge.includes('n')) {
      const bottom = pointerState.originY + pointerState.originH
      y = clamp(snap(pointerState.originY + dy), 0, Math.max(0, bottom - minSize))
      h = Math.max(minSize, bottom - y)
    }
    store.updateElementGeometry({ x, y, w, h }, false, pointerState.edge ?? 'se')
  }
}

function onPointerUp() {
  const state = pointerState
  const pending = pendingTableCellPointer
  pointerState = null
  pendingTableCellPointer = null
  if (state?.mode === 'resize') {
    document.body.style.cursor = pointerPrevCursor
    pointerPrevCursor = ''
    if (state.moved) suppressCanvasClickOnce()
  }
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
  if (!state || !pending || pending.elId !== state.id) return
  if (state.moved) {
    suppressTableCellClick = true
    window.setTimeout(() => {
      suppressTableCellClick = false
    }, 0)
    return
  }
  if (state.mode !== 'move') return
  if (pending.tableWasSelected) {
    const el = store.elements.find((item) => item.id === pending.elId)
    if (el && store.selectedId === el.id && el.type === 'field') {
      store.selectElement(el.id)
      selectTableCell(pending.r, pending.c)
    }
    return
  }
  // First click on an unselected table: keep whole-table selection and swallow follow-up click
  suppressTableCellClick = true
  window.setTimeout(() => {
    suppressTableCellClick = false
  }, 0)
}

onBeforeUnmount(() => {
  window.removeEventListener('pointermove', onPointerMove)
  window.removeEventListener('pointerup', onPointerUp)
  window.removeEventListener('pointercancel', onPointerUp)
  window.removeEventListener('keydown', onKeyDown)
  window.removeEventListener('mousedown', onGlobalMousedown)
  if (pointerState?.mode === 'resize') {
    document.body.style.cursor = pointerPrevCursor
    pointerPrevCursor = ''
  }
})

/* ---------- 右键菜单与快捷键 ---------- */
function showContextMenu(event: MouseEvent, targetId: string | null) {
  if (props.readonly) return
  const menuW = 204
  const menuH = targetId ? 580 : 170
  contextMenu.value = {
    visible: true,
    x: Math.max(4, Math.min(event.clientX, window.innerWidth - menuW)),
    y: Math.max(4, Math.min(event.clientY, window.innerHeight - menuH)),
    targetId
  }
  nextTick(() => {
    const first = contextMenuRef.value?.querySelector<HTMLButtonElement>(
      '.context-menu-item:not(:disabled)'
    )
    first?.focus()
  })
}

function onContextMenuKeydown(event: KeyboardEvent) {
  const menu = contextMenuRef.value
  if (!menu) return
  if (event.key === 'Escape') {
    event.preventDefault()
    closeContextMenu()
    return
  }
  if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return
  event.preventDefault()
  const items = Array.from(
    menu.querySelectorAll<HTMLButtonElement>('.context-menu-item:not(:disabled)')
  )
  if (items.length === 0) return
  const current = document.activeElement as HTMLElement | null
  const index = current ? items.indexOf(current as HTMLButtonElement) : -1
  let next = 0
  if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = items.length - 1
  else if (event.key === 'ArrowDown') next = index < 0 ? 0 : (index + 1) % items.length
  else next = index <= 0 ? items.length - 1 : index - 1
  items[next]?.focus()
}

function onElementContextMenu(event: MouseEvent, el: TemplateElement) {
  event.preventDefault()
  event.stopPropagation()
  if (el.type === 'field' && fieldElementWidget(el) === 'table') {
    const td = (event.target as HTMLElement | null)?.closest?.('td[data-row][data-col]') as HTMLElement | null
    if (td) {
      const r = Number(td.dataset.row)
      const c = Number(td.dataset.col)
      if (Number.isFinite(r) && Number.isFinite(c)) {
        store.selectElement(el.id)
        selectTableCell(r, c)
        showContextMenu(event, el.id)
        return
      }
    }
    if (store.selectedId !== el.id) {
      selectedCell.value = null
      selectedCellField.value = null
    }
    store.selectElement(el.id)
  } else {
    store.selectElement(el.id)
  }
  showContextMenu(event, el.id)
}

function onCanvasContextMenu(event: MouseEvent) {
  event.preventDefault()
  event.stopPropagation()
  pastePositionMm = dropPositionMm(event) ?? undefined
  showContextMenu(event, null)
}

function onCanvasScrollContext(event: MouseEvent) {
  event.preventDefault()
  pastePositionMm = undefined
  showContextMenu(event, null)
}

function onGlobalMousedown(event: MouseEvent) {
  if (contextMenu.value.visible) contextMenu.value.visible = false
  if (borderPopoverOpen.value) {
    const target = event.target as Element | null
    if (
      !target?.closest('.border-popover') &&
      !target?.closest('.color-picker-panel') &&
      !target?.closest('.preset-color-panel') &&
      !target?.closest('[data-testid="toolbar-border"]')
    ) {
      borderPopoverOpen.value = false
    }
  }
}

function closeContextMenu() {
  contextMenu.value.visible = false
  pastePositionMm = undefined
}

function copySelected() {
  const el = store.selectedElement
  if (!el) return
  const fieldDef = el.type === 'field' ? store.fieldsDef[el.field] : undefined
  clipboard.value = { element: cloneJson(el), fieldDef: fieldDef ? cloneJson(fieldDef) : undefined }
  contextMenu.value.visible = false
}

function cutSelected() {
  const el = store.selectedElement
  if (!el) return
  if (el.locked) {
    closeContextMenu()
    return
  }
  copySelected()
  store.removeSelected()
}

function pasteClipboard(position?: { x: number; y: number }) {
  const data = clipboard.value
  if (!data) {
    closeContextMenu()
    return
  }
  store.pasteElement(data.element, data.fieldDef, position)
  closeContextMenu()
}

function duplicateSelected() {
  const el = store.selectedElement
  if (!el || el.locked) {
    closeContextMenu()
    return
  }
  store.duplicateElement(el.id)
  closeContextMenu()
}

function runContextAction(action: string) {
  const targetId = contextMenu.value.targetId
  const target = targetId ? store.elements.find((item) => item.id === targetId) : null
  switch (action) {
    case 'copy':
      copySelected()
      break
    case 'cut':
      cutSelected()
      break
    case 'paste':
      pasteClipboard(pastePositionMm)
      break
    case 'delete':
      store.selectElement(targetId)
      store.removeSelected()
      closeContextMenu()
      break
    case 'page-props':
      openPageDialog()
      break
    case 'table-add-row':
      onTableAddRow()
      closeContextMenu()
      break
    case 'table-del-row':
      onTableRemoveRow()
      closeContextMenu()
      break
    case 'table-add-col':
      onTableAddCol()
      closeContextMenu()
      break
    case 'table-del-col':
      onTableRemoveCol()
      closeContextMenu()
      break
    case 'table-insert-cell':
      onTableInsertCell()
      closeContextMenu()
      break
    case 'table-delete-cell':
      onTableDeleteCell()
      closeContextMenu()
      break
    case 'table-merge-right':
      onTableMerge('col')
      closeContextMenu()
      break
    case 'table-merge-down':
      onTableMerge('row')
      closeContextMenu()
      break
    case 'table-split':
      onTableSplit()
      closeContextMenu()
      break
    case 'unbind':
      if (target && target.type === 'field') {
        store.bindFieldToLibraryNode(target.field, null)
        ElMessage.success(store.notice || '已解除绑定')
      }
      closeContextMenu()
      break
    case 'deselect':
      clearSelection()
      break
  }
}

function isTypingTarget(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null
  if (!el) return false
  const tag = el.tagName?.toLowerCase()
  return tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable === true
}

function onKeyDown(event: KeyboardEvent) {
  if (previewOpen.value || jsonOpen.value) {
    if (event.key === 'Escape') {
      previewOpen.value = false
      jsonOpen.value = false
    }
    return
  }
  if (props.readonly) {
    if (event.key === 'Escape') clearSelection()
    return
  }
  if (isTypingTarget(event.target)) return
  const mod = event.ctrlKey || event.metaKey
  const key = event.key.toLowerCase()

  if (mod) {
    if (key === '0') {
      event.preventDefault()
      fitZoom()
      return
    }
    if (key === '1') {
      event.preventDefault()
      setZoom(1)
      resetCanvasScroll()
      return
    }
    if (key === '=' || key === '+') {
      event.preventDefault()
      zoomBy(1)
      return
    }
    if (key === '-') {
      event.preventDefault()
      zoomBy(-1)
      return
    }
    if (key === 's') {
      event.preventDefault()
      handleSave()
      return
    }
    if (key === 'c') {
      event.preventDefault()
      copySelected()
      return
    }
    if (key === 'x') {
      event.preventDefault()
      cutSelected()
      return
    }
    if (key === 'v') {
      event.preventDefault()
      pasteClipboard()
      return
    }
    if (key === 'z') {
      event.preventDefault()
      if (event.shiftKey) store.redo()
      else store.undo()
      return
    }
    if (key === 'y') {
      event.preventDefault()
      store.redo()
      return
    }
    if (key === 'd') {
      event.preventDefault()
      duplicateSelected()
      return
    }
  }

  if (event.key === 'Escape') {
    if (borderPopoverOpen.value) {
      borderPopoverOpen.value = false
      return
    }
    if (contextMenu.value.visible) {
      closeContextMenu()
      return
    }
    if (selectedCell.value) {
      selectedCell.value = null
      selectedCellField.value = null
      return
    }
    clearSelection()
    return
  }

  const el = selected.value
  if (!el) return
  if (event.key === 'Delete' || event.key === 'Backspace') {
    event.preventDefault()
    store.removeSelected()
    return
  }
  if (el.locked) return
  const step = event.shiftKey ? 5 : snapToGrid.value ? 0.5 : 0.1
  let dx = 0
  let dy = 0
  if (event.key === 'ArrowLeft') dx = -step
  else if (event.key === 'ArrowRight') dx = step
  else if (event.key === 'ArrowUp') dy = -step
  else if (event.key === 'ArrowDown') dy = step
  if (dx === 0 && dy === 0) return
  event.preventDefault()
  store.updateElementGeometry({
    x: clamp(el.x + dx, 0, Math.max(0, pageSize.value.widthMm - el.w)),
    y: clamp(el.y + dy, 0, Math.max(0, pageSize.value.heightMm - el.h))
  })
}

/* ---------- 属性台与工具条 ---------- */
function onGeometryChange(key: 'x' | 'y' | 'w' | 'h', value: number | undefined) {
  if (!selected.value) return
  store.updateElementGeometry({ [key]: value ?? 0 }, true, 'all')
}

function onGeometryInput(key: 'x' | 'y' | 'w' | 'h', event: Event) {
  const value = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(value)) return
  onGeometryChange(key, value)
}

function onTextChange(value: string) {
  const el = selected.value
  if (!el || el.type !== 'text') return
  store.updateTextElement({ text: value })
}

function onCanvasElementDblClick(el: TemplateElement) {
  if (el.type === 'text') startTextEdit(el)
}

function setTextEditRef(el: unknown) {
  textEditRef.value = (el as HTMLTextAreaElement | null) ?? null
}

function startTextEdit(el: TextElement) {
  if (props.readonly || el.locked) return
  store.selectElement(el.id)
  editingTextId.value = el.id
  textDraft.value = el.text ?? ''
  nextTick(() => {
    const input = textEditRef.value
    if (!input) return
    input.focus()
    input.setSelectionRange(input.value.length, input.value.length)
  })
}

function commitTextEdit() {
  const id = editingTextId.value
  if (!id) return
  editingTextId.value = null
  store.updateTextElementById(id, textDraft.value)
}

function cancelTextEdit() {
  editingTextId.value = null
}

function onTextEditKeydown(event: KeyboardEvent, el: TextElement) {
  if (event.key === 'Escape') {
    event.preventDefault()
    event.stopPropagation()
    cancelTextEdit()
    return
  }
  if (event.key === 'Enter' && !event.shiftKey) {
    if (el.variant === 'title' || el.variant === 'section') {
      event.preventDefault()
      event.stopPropagation()
      commitTextEdit()
      return
    }
    if (event.ctrlKey || event.metaKey) {
      event.preventDefault()
      event.stopPropagation()
      commitTextEdit()
    }
  }
}

function onDesignTableCellSelect(el: TemplateElement, r: number, c: number) {
  if (el.type !== 'field' || el.locked) return
  if (suppressTableCellClick || suppressCanvasClick) return
  if (store.selectedId !== el.id) {
    selectedCell.value = null
    selectedCellField.value = null
    store.selectElement(el.id)
    return
  }
  store.selectElement(el.id)
  selectTableCell(r, c)
}

function onDesignTableCellTextCommit(el: TemplateElement, r: number, c: number, text: string) {
  if (el.type !== 'field') return
  store.updateTableCellTextAt(el.field, r, c, text)
}

function onFieldDefChange(patch: Partial<FieldDef>) {
  if (!selectedFieldName.value) return
  store.updateFieldDef(selectedFieldName.value, patch)
}

function onBindSelectChange(event: Event) {
  const raw = (event.target as HTMLSelectElement).value
  store.bindSelectedFieldToLibraryNode(raw ? Number(raw) : null)
}

/* ---------- 表格 / 图片 / 条码 / 二维码属性 ---------- */
async function handleSaveCommonHeader() {
  if (props.readonly) {
    ElMessage.warning('只读模式，无法保存')
    return
  }
  try {
    await store.saveSelectedCommonHeader()
    ElMessage.success(store.notice || '已保存为基础表头')
  } catch (err) {
    const message = errorText(err)
    emit('error', message)
    ElMessage.error(message)
  }
}

async function handleResetCommonHeader() {
  if (props.readonly) {
    ElMessage.warning('只读模式，无法保存')
    return
  }
  try {
    await store.resetCommonHeaderModule()
    ElMessage.success(store.notice || '已恢复默认基础表头')
  } catch (err) {
    const message = errorText(err)
    emit('error', message)
    ElMessage.error(message)
  }
}

function onDesignTableCellFieldSelect(el: TemplateElement, r: number, c: number, fieldName: string) {
  if (el.type !== 'field' || el.locked) return
  if (suppressTableCellClick || suppressCanvasClick) return
  if (store.selectedId !== el.id) {
    selectedCell.value = null
    selectedCellField.value = null
    store.selectElement(el.id)
    return
  }
  store.selectElement(el.id)
  selectTableCell(r, c)
  if (collectCellFieldCodes(selectedCellMetaComputed.value ?? undefined).includes(fieldName)) {
    selectedCellField.value = fieldName
  }
  propCollapsed.value = false
}
</script>

<template>
  <div class="designer-page" :class="{ 'is-readonly': props.readonly }" :style="rootStyle">
    <DesignerHeader
      v-if="showHeader"
      :readonly="props.readonly"
      @json="openJsonDialog"
      @preview="previewOpen = true"
      @save="handleSave"
      @reload="handleReload"
      @page-props="openPageDialog"
    />

    <DesignerFormatBar
      :selected="Boolean(selected)"
      :zoom="zoom"
      :zoom-percent="zoomPercent"
      :show-grid="showGrid"
      :snap-to-grid="snapToGrid"
      :target-font-family="targetFontFamily"
      :target-font-size="targetFontSize"
      :target-bold="targetBold"
      :target-italic="targetItalic"
      :target-underline="targetUnderline"
      :target-align="targetAlign"
      :target-text-color="targetTextColor"
      :target-background-color="targetBackgroundColor"
      :border-popover-open="borderPopoverOpen"
      :border-popover-pos="borderPopoverPos"
      :border-selection="borderSelection"
      :all-border-sides-on="allBorderSidesOn"
      :font-family-change="styleTools.onFontFamilyChange"
      :font-size-change="styleTools.onFontSizeChange"
      :toggle-bold="styleTools.toggleBold"
      :toggle-italic="styleTools.toggleItalic"
      :toggle-underline="styleTools.toggleUnderline"
      :set-align="styleTools.setAlign"
      :text-color-change="styleTools.onTextColorChange"
      :background-color-change="styleTools.onBackgroundColorChange"
      :toggle-border-popover="styleTools.toggleBorderPopover"
      :apply-border-preset="styleTools.applyBorderPreset"
      :toggle-border-side="styleTools.toggleBorderSide"
      :apply-border-toolbar-style="styleTools.applyBorderToolbarStyle"
      :step-border-toolbar-width="styleTools.stepBorderToolbarWidth"
      :border-toolbar-width-change="styleTools.onBorderToolbarWidthChange"
      :apply-border-toolbar-color="styleTools.applyBorderToolbarColor"
      :zoom-by="zoomBy"
      :zoom-slider="onZoomSlider"
      :fit-zoom="fitZoom"
      :toggle-grid="toggleGrid"
      :toggle-snap="toggleSnap"
    />

    <el-alert v-if="store.error" :title="store.error" type="error" :closable="false" class="notice-bar" />

    <div v-if="!store.doc && !store.loading" class="empty-state">
      <el-empty description="暂未加载到模板">
        <el-button type="primary" @click="loadTemplate()">重新加载</el-button>
      </el-empty>
    </div>

    <div v-else class="designer-body" v-loading="store.loading">
      <DesignerMaterialPanel
        v-model:collapsed="materialCollapsed"
        v-model:tab="materialTab"
        v-model:keyword="materialKeyword"
        :field-tree-rows="fieldTreeRows"
        :layer-rows="layerRows"
        :field-live-text="fieldLiveText"
        :active-drag="activeDrag"
        :selected-cell-field="selectedCellField"
        :module-drag-start="onModuleDragStart"
        :control-drag-start="onControlDragStart"
        :divider-drag-start="onDividerDragStart"
        :text-drag-start="onTextDragStart"
        :material-drag-end="onMaterialDragEnd"
        :field-tree-drag-start="onFieldTreeDragStart"
        :field-tree-click="onFieldTreeClick"
        :field-tree-keydown="onFieldTreeKeydown"
        :select-layer="selectLayer"
        :select-layer-field="tableOps.selectLayerField"
      />

      <main class="canvas-area" aria-label="模板设计画布">
        <div class="ruler-corner" aria-hidden="true" />
        <div class="ruler-h-view" aria-hidden="true">
          <span
            v-for="t in ticksH"
            :key="`h-${t.mm}`"
            class="ruler-tick"
            :class="{ major: t.major }"
            :style="{ left: `${rulerOriginX + t.pos}px` }"
          >
            <em v-if="t.major">{{ t.mm }}</em>
          </span>
        </div>
        <div class="ruler-v-view" aria-hidden="true">
          <span
            v-for="t in ticksV"
            :key="`v-${t.mm}`"
            class="ruler-tick"
            :class="{ major: t.major }"
            :style="{ top: `${rulerOriginY + t.pos}px` }"
          >
            <em v-if="t.major">{{ t.mm }}</em>
          </span>
        </div>
        <div ref="canvasScrollRef" class="canvas-scroll" @click="clearSelection" @scroll.passive="onCanvasScroll" @wheel="onCanvasWheel" @contextmenu.prevent="onCanvasScrollContext">
          <div class="canvas-content">
            <div ref="stageRef" class="paper-stage" :style="{ width: `${stageWidthPx}px`, height: `${stageHeightPx}px` }">
              <div
                ref="paperRef"
                class="paper"
                :class="{ 'is-drop-target': dragOver, 'is-field-drag': isFieldDrag }"
                :style="{
                  width: `${pageSize.widthMm}mm`,
                  height: `${pageSize.heightMm}mm`,
                  backgroundColor: pageConfig.background,
                  transform: `scale(${zoom})`
                }"
                @dragover.prevent="onCanvasDragOver"
                @dragleave="onCanvasDragLeave"
                @drop.prevent.stop="onCanvasDrop"
                @contextmenu.prevent.stop="onCanvasContextMenu"
              >
                <div v-if="showGrid" class="paper-grid" aria-hidden="true" />
                <div
                  class="paper-margin-guide"
                  aria-hidden="true"
                  :style="{
                    top: `${pageConfig.margins.top}mm`,
                    right: `${pageConfig.margins.right}mm`,
                    bottom: `${pageConfig.margins.bottom}mm`,
                    left: `${pageConfig.margins.left}mm`
                  }"
                />
                <div
                  v-for="el in store.elements"
                  :key="el.id"
                  class="pf-el canvas-element"
                  :class="[
                    el.type === 'text' ? 'pf-text-el' : el.type === 'divider' ? 'pf-divider-el' : 'pf-field-el',
                    {
                      'pf-bordered': el.style?.bordered,
                      selected: store.selectedId === el.id,
                      locked: el.locked,
                      'is-design-outline': isBorderlessCanvasElement(el),
                      'is-table-el': el.type === 'field' && fieldElementWidget(el) === 'table',
                      'is-unbound': isBindableFieldElement(el) && !isFieldElementBound(el),
                      'is-bindable': isBindableFieldElement(el) && isFieldDrag,
                      'is-bind-target': bindTargetId === el.id
                    }
                  ]"
                  :style="elementStyle(el)"
                  :data-testid="`designer-el-${el.id}`"
                  :data-bound="isBindableFieldElement(el) ? (isFieldElementBound(el) ? 'true' : 'false') : undefined"
                  @pointerdown="onElementPointerDown($event, el)"
                  @click.stop="selectCanvasElement(el)"
                  @dblclick.stop="onCanvasElementDblClick(el)"
                  @contextmenu="onElementContextMenu($event, el)"
                  @dragover="onElementDragOver($event, el)"
                  @dragleave="onElementDragLeave($event, el)"
                  @drop="onElementDrop($event, el)"
                >
                  <template v-if="el.type === 'text'">
                    <textarea
                      v-if="editingTextId === el.id"
                      :ref="setTextEditRef"
                      class="canvas-inline-text"
                      :value="textDraft"
                      :aria-label="`编辑文本 ${el.id}`"
                      :data-testid="`designer-text-input-${el.id}`"
                      @input="textDraft = ($event.target as HTMLTextAreaElement).value"
                      @blur="commitTextEdit"
                      @keydown="onTextEditKeydown($event, el)"
                      @pointerdown.stop
                      @click.stop
                      @dblclick.stop
                    />
                    <template v-else>{{ el.text || '（空文本）' }}</template>
                  </template>
                  <template v-else-if="el.type === 'divider'">
                    <span class="pf-divider-line" :style="dividerLineStyle(el.style)" />
                  </template>
                  <template v-else>
                    <TableField
                      v-if="store.fieldsDef[el.field] && getFieldWidget(store.fieldsDef[el.field]) === 'table'"
                      :field-name="el.field"
                      :field-def="store.fieldsDef[el.field]"
                      :model-value="fieldPreviewValue(el.field)"
                      :values="previewValues"
                      :fields-def="store.fieldsDef"
                      :width-mm="el.w"
                      :height-mm="el.h"
                      :element-style="el.style"
                      :disabled="el.locked === true"
                      :show-resizers="store.selectedId === el.id && !el.locked"
                      design-mode
                      :active-cell="store.selectedId === el.id ? selectedCell : null"
                      :drop-cell="tableDropCell && tableDropCell.elId === el.id ? { r: tableDropCell.r, c: tableDropCell.c } : null"
                      @select-cell="(r, c) => onDesignTableCellSelect(el, r, c)"
                      @select-cell-field="(r, c, field) => onDesignTableCellFieldSelect(el, r, c, field)"
                      @update-cell-text="(r, c, text) => onDesignTableCellTextCommit(el, r, c, text)"
                      @resize-col-start="onTableResizeStart"
                      @resize-col="(index, width) => onTableColumnResize(index, width)"
                      @resize-row-start="onTableResizeStart"
                      @resize-row="(index, height) => onTableRowResize(index, height)"
                      @select-table-start="(event) => onTableSelectStart(event, el)"
                      @select-table="selectWholeTable(el)"
                    />
                    <FieldPreview
                      v-else-if="store.fieldsDef[el.field]"
                      :field-name="el.field"
                      :field-def="store.fieldsDef[el.field]"
                      :value="fieldPreviewValue(el.field)"
                      :element-style="el.style"
                      :show-group-mode="true"
                      :values="previewValues"
                      :fields-def="store.fieldsDef"
                    />
                    <span v-else class="pf-missing-field">{{ el.field }}</span>
                  </template>
                  <PfTip v-if="isBindableFieldElement(el) && !isFieldElementBound(el)" content="未绑定字段">
                    <span class="unbound-badge" aria-label="未绑定字段">
                      <PfIcon name="unlink" :size="10" />
                    </span>
                  </PfTip>
                  <PfTip v-if="isBindableFieldElement(el) && isFieldElementBound(el)" :content="fieldBoundTitle(el)">
                    <span class="bound-badge" aria-label="已绑定字段">
                      <PfIcon name="link" :size="10" />
                    </span>
                  </PfTip>
                  <span v-if="bindTargetId === el.id" class="bind-hint" aria-hidden="true">松手绑定</span>
                  <PfTip v-if="el.locked" content="已锁定">
                    <span class="lock-badge" aria-hidden="true">
                      <PfIcon name="lock" :size="10" />
                    </span>
                  </PfTip>
                  <span v-if="store.selectedId === el.id && !el.locked" class="element-size-tag">
                    X:{{ el.x }} Y:{{ el.y }} {{ el.w }} × {{ el.h }} mm
                  </span>
                  <PfTip v-if="store.selectedId === el.id && !el.locked" :content="fieldElementWidget(el) === 'table' ? '拖拽调整表格宽高（方向键调整宽高，Shift 5mm）' : '调整大小（方向键调整宽高，Shift 5mm）'">
                    <span
                      class="resize-handle"
                      :class="{ 'is-table-handle': fieldElementWidget(el) === 'table' }"
                      role="button"
                      tabindex="0"
                      :aria-label="fieldElementWidget(el) === 'table' ? '调整表格宽高（方向键调整宽高）' : '调整元素大小（方向键调整宽高）'"
                      data-testid="resize-handle"
                      @pointerdown="onResizePointerDown($event, el)"
                      @click.stop
                      @dblclick.stop
                      @keydown="onResizeKeydown($event, el)"
                    />
                  </PfTip>
                  <template v-if="store.selectedId === el.id && !el.locked">
                    <PfTip v-for="corner in CORNER_RESIZE_EDGES" :key="corner" :content="fieldElementWidget(el) === 'table' ? '拖拽调整表格宽高' : '拖拽调整宽高'">
                      <span
                        class="table-resize-corner"
                        :class="`is-${corner}`"
                        role="separator"
                        :aria-label="fieldElementWidget(el) === 'table' ? '拖拽调整表格宽高' : '拖拽调整宽高'"
                        :data-testid="fieldElementWidget(el) === 'table' ? `table-resize-${corner}` : `resize-corner-${corner}`"
                        @pointerdown.stop="onResizePointerDown($event, el, corner)"
                        @click.stop
                        @dblclick.stop
                      />
                    </PfTip>
                    <PfTip
                      v-for="edge in SIDE_RESIZE_EDGES"
                      :key="edge"
                      :content="resizeEdgeTip(el, edge)"
                    >
                      <span
                        class="table-resize-edge"
                        :class="`is-${edge}`"
                        role="separator"
                        :aria-orientation="edge === 'e' || edge === 'w' ? 'vertical' : 'horizontal'"
                        :aria-label="resizeEdgeTip(el, edge)"
                        :data-testid="fieldElementWidget(el) === 'table' ? `table-resize-${edge}` : `resize-edge-${edge}`"
                        @pointerdown.stop="onResizePointerDown($event, el, edge)"
                        @click.stop
                        @dblclick.stop
                      />
                    </PfTip>
                  </template>
                </div>
              </div>
            </div>
          </div>
        </div>
        <div class="canvas-footer">
          <span>{{ pageSize.widthMm }} × {{ pageSize.heightMm }} mm · {{ store.elements.length }} 元素</span>
          <span class="canvas-drag-tip">{{ isFieldDrag ? '拖到控件或表格单元格松手绑定' : '' }}</span>
        </div>
      </main>

      <DesignerPropPanel
        v-model:collapsed="propCollapsed"
        v-model:tab="propTab"
        :table="tableOps"
        :style-tools="styleTools"
        :fields="fieldTools"
        :selected="selected"
        :selected-field-name="selectedFieldName"
        :selected-field-def="selectedFieldDef"
        :selected-widget="selectedWidget"
        :selected-is-common-header="selectedIsCommonHeader"
        :geometry-input="onGeometryInput"
        :text-change="onTextChange"
        :field-def-change="onFieldDefChange"
        :save-common-header="handleSaveCommonHeader"
        :reset-common-header="handleResetCommonHeader"
        :bind-select-change="onBindSelectChange"
        :unbind-selected-field="unbindSelectedField"
      />
    </div>

    <!-- 右键菜单 -->
    <div
      v-if="contextMenu.visible"
      ref="contextMenuRef"
      class="context-menu"
      role="menu"
      data-testid="context-menu"
      :style="{ left: `${contextMenu.x}px`, top: `${contextMenu.y}px` }"
      @mousedown.stop
      @contextmenu.prevent
      @keydown="onContextMenuKeydown"
    >
      <template v-if="contextTarget">
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-copy" @click="runContextAction('copy')"><PfIcon name="copy" :size="14" /><span class="ctx-label">复制</span><span class="ctx-shortcut">Ctrl+C</span></button>
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-cut" :disabled="contextTarget.locked" @click="runContextAction('cut')"><PfIcon name="cut" :size="14" /><span class="ctx-label">剪切</span><span class="ctx-shortcut">Ctrl+X</span></button>
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-paste" :disabled="!clipboard" @click="runContextAction('paste')"><PfIcon name="paste" :size="14" /><span class="ctx-label">粘贴</span><span class="ctx-shortcut">Ctrl+V</span></button>
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-delete" :disabled="contextTarget.locked" @click="runContextAction('delete')"><PfIcon name="trash" :size="14" /><span class="ctx-label">删除</span><span class="ctx-shortcut">Del</span></button>
        <template v-if="contextTargetIsTable">
          <div class="context-menu-sep" />
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-add-row" :disabled="!tableDef" @click="runContextAction('table-add-row')"><PfIcon name="rowAdd" :size="14" /><span class="ctx-label">插入行</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-del-row" :disabled="!tableDef || tableMatrix.length <= 1" @click="runContextAction('table-del-row')"><PfIcon name="rowDel" :size="14" /><span class="ctx-label">删除行</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-add-col" :disabled="!tableDef" @click="runContextAction('table-add-col')"><PfIcon name="colAdd" :size="14" /><span class="ctx-label">插入列</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-del-col" :disabled="!tableDef || (tableMatrix[0]?.length ?? 0) <= 1" @click="runContextAction('table-del-col')"><PfIcon name="colDel" :size="14" /><span class="ctx-label">删除列</span></button>
          <div class="context-menu-sep" />
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-insert-cell" :disabled="!selectedCell" @click="runContextAction('table-insert-cell')"><PfIcon name="plus" :size="14" /><span class="ctx-label">插入单元格</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-delete-cell" :disabled="!selectedCell || (tableMatrix[0]?.length ?? 0) <= 1" @click="runContextAction('table-delete-cell')"><PfIcon name="minus" :size="14" /><span class="ctx-label">删除单元格</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-merge-right" :disabled="!canTableMerge('col')" @click="runContextAction('table-merge-right')"><PfIcon name="mergeRight" :size="14" /><span class="ctx-label">向右合并</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-merge-down" :disabled="!canTableMerge('row')" @click="runContextAction('table-merge-down')"><PfIcon name="mergeDown" :size="14" /><span class="ctx-label">向下合并</span></button>
          <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-table-split" :disabled="!canTableSplit()" @click="runContextAction('table-split')"><PfIcon name="split" :size="14" /><span class="ctx-label">拆分单元格</span></button>
        </template>
        <button v-if="isBindableFieldElement(contextTarget)" type="button" class="context-menu-item" role="menuitem" data-testid="ctx-unbind" :disabled="!isFieldElementBound(contextTarget)" @click="runContextAction('unbind')"><PfIcon name="unlink" :size="14" /><span class="ctx-label">解除绑定</span></button>
      </template>
      <template v-else>
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-paste" :disabled="!clipboard" @click="runContextAction('paste')"><PfIcon name="paste" :size="14" /><span class="ctx-label">粘贴</span><span class="ctx-shortcut">Ctrl+V</span></button>
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-page-props" @click="runContextAction('page-props')"><PfIcon name="props" :size="14" /><span class="ctx-label">页面属性</span></button>
        <div class="context-menu-sep" />
        <button type="button" class="context-menu-item" role="menuitem" data-testid="ctx-deselect" @click="runContextAction('deselect')"><PfIcon name="close" :size="14" /><span class="ctx-label">取消选择</span></button>
      </template>
    </div>

    <DesignerPageDialog
      v-model:open="pageDialogOpen"
      :page-config="pageConfig"
      :paper-size-change="onPagePaperSizeChange"
      :orientation-change="onPageOrientationChange"
      :dimension-change="onPageDimensionChange"
      :margin-change="onPageMarginChange"
      :background-color-change="onPageBackgroundChange"
    />

    <DesignerPreviewDialog v-model:open="previewOpen" :page-config="pageConfig" />

    <DesignerJsonDialog v-model:open="jsonOpen" :template-json-text="templateJsonText" />
  </div>
</template>
<style scoped>
.designer-page {
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: var(--pd-bg, #f3f5f9);
}

.notice-bar {
  margin: 8px 12px 0;
}

.empty-state {
  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;
}

.designer-page.is-readonly .canvas-element,
.designer-page.is-readonly .material-panel,
.designer-page.is-readonly .right-panel {
  pointer-events: none;
}

.designer-body {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: 8px;
  padding: 8px;
  box-sizing: border-box;
  overflow: hidden;
}

.material-panel,
.right-panel {
  background: var(--pd-surface, #fff);
  border: 1px solid var(--pd-border-soft, #e6e9f0);
  border-radius: 8px;
  box-sizing: border-box;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  min-height: 0;
  transition: width 0.16s ease, flex-basis 0.16s ease;
}

.material-panel {
  width: 264px;
  flex: 0 0 264px;
}

.right-panel {
  width: 312px;
  flex: 0 0 312px;
}

.material-panel.collapsed,
.right-panel.collapsed {
  width: 38px;
  flex: 0 0 38px;
  align-items: stretch;
}

.canvas-area {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  grid-template-rows: 22px minmax(0, 1fr) auto;
  background: var(--pd-canvas-bg, #e6e9f0);
  border: 1px solid var(--pd-border-soft, #e6e9f0);
  border-radius: 8px;
  overflow: hidden;
}

.canvas-scroll {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  box-sizing: border-box;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.canvas-content {
  width: max-content;
  margin: 0 auto;
  padding: 12px;
}

.ruler-corner {
  grid-column: 1;
  grid-row: 1;
  background: var(--pd-ruler-bg, #f8f9fc);
  border-right: 1px solid var(--pd-border-soft, #e6e9f0);
  border-bottom: 1px solid var(--pd-border-soft, #e6e9f0);
  box-sizing: border-box;
}

.ruler-h-view,
.ruler-v-view {
  position: relative;
  overflow: hidden;
  background: var(--pd-ruler-bg, #f8f9fc);
  box-sizing: border-box;
  user-select: none;
  z-index: 4;
}

.ruler-h-view {
  grid-column: 2;
  grid-row: 1;
  border-bottom: 1px solid var(--pd-border-soft, #e6e9f0);
}

.ruler-v-view {
  grid-column: 1;
  grid-row: 2;
  border-right: 1px solid var(--pd-border-soft, #e6e9f0);
}

.ruler-tick {
  position: absolute;
  display: block;
  color: var(--pf-text-muted);
}

.ruler-h-view .ruler-tick {
  top: 0;
  height: 5px;
  border-left: 1px solid #9aa1af;
}

.ruler-h-view .ruler-tick.major {
  height: 10px;
  border-left-color: var(--pf-text-secondary);
}

.ruler-h-view .ruler-tick em {
  position: absolute;
  top: 9px;
  left: 2px;
  font-style: normal;
  font-size: 9px;
  line-height: 10px;
  white-space: nowrap;
  transform: scale(0.9);
  transform-origin: left top;
}

.ruler-v-view .ruler-tick {
  left: 0;
  width: 5px;
  border-top: 1px solid #9aa1af;
}

.ruler-v-view .ruler-tick.major {
  width: 10px;
  border-top-color: var(--pf-text-secondary);
}

.ruler-v-view .ruler-tick em {
  position: absolute;
  left: 11px;
  top: 1px;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  transform-origin: center;
  font-style: normal;
  font-size: 9px;
  line-height: 1;
  white-space: nowrap;
  letter-spacing: 0;
}

.paper-stage {
  position: relative;
  overflow: visible;
}

.paper {
  position: absolute;
  left: 0;
  top: 0;
  background: var(--pd-paper, #ffffff);
  box-shadow: var(--pd-shadow-paper, 0 2px 12px rgba(0, 0, 0, 0.16));
  transform-origin: top left;
  overflow: hidden;
  box-sizing: border-box;
}

.paper.is-drop-target {
  outline: 2px dashed var(--pd-accent, #165dff);
  outline-offset: 3px;
  box-shadow: 0 0 0 4px rgba(22, 93, 255, 0.12), var(--pd-shadow-paper, 0 2px 12px rgba(0, 0, 0, 0.16));
}

.paper.is-field-drag {
  outline: 1px dashed rgba(22, 93, 255, 0.45);
  outline-offset: 3px;
}

.paper-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(120, 130, 145, 0.2) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(120, 130, 145, 0.2) 1px, transparent 1px);
  background-size: 5mm 5mm;
}

.paper-margin-guide {
  position: absolute;
  pointer-events: none;
  border: 1px dashed rgba(148, 163, 184, 0.55);
  box-sizing: border-box;
  z-index: 0;
}

.canvas-element {
  cursor: move;
  user-select: none;
  z-index: 1;
}

.canvas-element.is-table-el {
  overflow: visible;
}

.canvas-element:hover {
  outline: 1px dashed #a0cfff;
  outline-offset: 0;
}

.canvas-element.is-design-outline {
  outline: 1px dashed rgba(22, 93, 255, 0.42);
  outline-offset: 0;
}

.canvas-element.is-design-outline:hover {
  outline-color: rgba(22, 93, 255, 0.72);
}

.canvas-element.selected,
.canvas-element.is-design-outline.selected {
  outline: 1.5px solid var(--pf-accent);
  outline-offset: 0;
  z-index: 3;
}

/* 选中态放开裁剪，四角拖拽手柄可完整显示在元素盒外侧 */
.canvas-element.selected:not(.locked) {
  overflow: visible;
}

.canvas-element.locked {
  cursor: default;
}

.canvas-element.is-bindable {
  outline: 1px dashed rgba(22, 93, 255, 0.65);
  outline-offset: 0;
}

.canvas-element.is-bind-target {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 0;
  background-color: rgba(22, 93, 255, 0.09);
  box-shadow: 0 0 0 3px rgba(22, 93, 255, 0.16);
  z-index: 6;
}

.canvas-inline-text {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: none;
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: -2px;
  background: #ffffff;
  color: inherit;
  font: inherit;
  text-align: inherit;
  line-height: inherit;
  resize: none;
  overflow: hidden;
  z-index: 8;
}

.unbound-badge,
.bound-badge {
  position: absolute;
  top: 1px;
  left: 1px;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  background: #fff7ed;
  color: #b45309;
  border: 1px solid #fdba74;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 5;
}

.bound-badge {
  background: #f0fdf4;
  color: #15803d;
  border-color: #86efac;
}

.bind-hint {
  position: absolute;
  left: 2px;
  top: 2px;
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--pd-accent, #165dff);
  color: #fff;
  font-size: 11px;
  line-height: 17px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 7;
}

.lock-badge {
  position: absolute;
  right: 2px;
  top: 2px;
  width: 15px;
  height: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  background: rgba(22, 93, 255, 0.85);
  color: #fff;
  pointer-events: none;
  z-index: 5;
}

.element-size-tag {
  position: absolute;
  left: 0;
  top: -17px;
  font-family: 'Microsoft YaHei', 'PingFang SC', Arial, sans-serif;
  font-size: 9px;
  font-weight: 400;
  font-style: normal;
  color: #ffffff;
  background: rgba(22, 93, 255, 0.85);
  padding: 0 2px;
  border-radius: 2px;
  pointer-events: none;
  white-space: nowrap;
  line-height: 1.4;
  letter-spacing: 0;
  text-decoration: none;
  text-transform: none;
  z-index: 8;
}

.resize-handle {
  position: absolute;
  right: -6px;
  bottom: -6px;
  width: 12px;
  height: 12px;
  border: none;
  border-radius: 0;
  background: transparent;
  cursor: nwse-resize;
  z-index: 30;
  box-sizing: border-box;
  touch-action: none;
}

.resize-handle::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border: 1px solid #ffffff;
  border-radius: 2px;
  background: var(--pd-handle, #165dff);
  box-sizing: border-box;
}

.resize-handle:hover::after {
  background: #0f4fd8;
}

.table-resize-edge,
.table-resize-corner {
  position: absolute;
  width: 12px;
  height: 12px;
  z-index: 30;
  touch-action: none;
  background: transparent;
  box-sizing: border-box;
}

.table-resize-edge::after,
.table-resize-corner::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 6px;
  height: 6px;
  margin: -3px 0 0 -3px;
  border: 1px solid #ffffff;
  border-radius: 2px;
  background: var(--pd-handle, #165dff);
  box-sizing: border-box;
}

.table-resize-edge.is-n {
  top: -6px;
  left: 50%;
  margin-left: -6px;
  cursor: ns-resize;
}

.table-resize-edge.is-s {
  bottom: -6px;
  left: 50%;
  margin-left: -6px;
  cursor: ns-resize;
}

.table-resize-edge.is-e {
  right: -6px;
  top: 50%;
  margin-top: -6px;
  cursor: ew-resize;
}

.table-resize-edge.is-w {
  left: -6px;
  top: 50%;
  margin-top: -6px;
  cursor: ew-resize;
}

.table-resize-corner.is-nw {
  top: -6px;
  left: -6px;
  cursor: nwse-resize;
}

.table-resize-corner.is-ne {
  top: -6px;
  right: -6px;
  cursor: nesw-resize;
}

.table-resize-corner.is-sw {
  bottom: -6px;
  left: -6px;
  cursor: nesw-resize;
}

.table-resize-edge:hover::after,
.table-resize-corner:hover::after {
  background: #0f4fd8;
}

.resize-handle:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 2px;
}

.canvas-footer {
  grid-column: 1 / -1;
  grid-row: 3;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 10px;
  background: var(--pd-surface, #fff);
  border-top: 1px solid var(--pd-border-soft, #ebeef5);
  font-size: 11px;
  color: var(--pf-text-muted);
}

.canvas-drag-tip {
  color: var(--pd-accent, #165dff);
  font-weight: 500;
}

.context-menu {
  position: fixed;
  z-index: 2000;
  min-width: 184px;
  max-height: calc(100vh - 8px);
  overflow-y: auto;
  padding: 4px;
  border: 1px solid var(--pd-border, #d9dde6);
  border-radius: 7px;
  background: var(--pd-surface, #fff);
  box-shadow: 0 8px 24px rgba(23, 32, 60, 0.16);
  box-sizing: border-box;
}

.context-menu-item {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  padding: 6px 8px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--pf-text);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  text-align: left;
}

.context-menu-item > .pf-icon {
  flex: 0 0 auto;
}

.context-menu-item span {
  font-size: 11px;
  color: var(--pf-text-muted);
  font-family: Consolas, monospace;
}

.context-menu-item .ctx-label {
  flex: 1;
  min-width: 0;
  font: inherit;
  font-size: 12px;
  color: inherit;
  white-space: nowrap;
}

.context-menu-item .ctx-shortcut {
  margin-left: auto;
  flex: 0 0 auto;
}

.context-menu-item:hover:not(:disabled) {
  background: var(--pd-hover-tint, #ecf5ff);
  color: var(--pd-accent, #165dff);
}

.context-menu-item:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.context-menu-sep {
  height: 1px;
  margin: 4px 2px;
  background: var(--pd-border-soft, #ebeef5);
}

@media (max-width: 1180px) {
  .designer-body {
    overflow-x: auto;
  }

  .canvas-area {
    min-width: 460px;
  }
}
.canvas-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.canvas-scroll::-webkit-scrollbar-thumb {
  background: #c3c9d4;
  border-radius: 4px;
}

.canvas-scroll::-webkit-scrollbar-thumb:hover {
  background: #9aa1af;
}

.canvas-scroll::-webkit-scrollbar-track {
  background: transparent;
}
</style>
