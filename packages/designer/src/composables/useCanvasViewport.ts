import { computed, nextTick, onBeforeUnmount, onMounted, ref, type ComputedRef } from 'vue'
import { MM_PER_PX, PX_PER_MM } from '../utils/elementStyle'

export interface CanvasPageSize {
  widthMm: number
  heightMm: number
}

interface RulerTick {
  mm: number
  pos: number
  major: boolean
}

const ZOOM_MIN = 0.25
const ZOOM_MAX = 3
const RULER_SIZE = 22
const GRID_STEP_MM = 5
const GRID_SNAP_THRESHOLD_MM = 1

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), Math.max(min, max))
}

function buildTicks(maxMm: number, scale: number, labelStep: number): RulerTick[] {
  const ticks: RulerTick[] = []
  for (let mm = 0; mm <= maxMm; mm += 5) {
    ticks.push({ mm, pos: mm * PX_PER_MM * scale, major: mm % labelStep === 0 })
  }
  return ticks
}

/**
 * 设计器画布视口：缩放、网格/吸附、标尺刻度与画布滚动。
 * 缩放锚点保持在视口内，页边距/网格仅影响设计态定位。
 */
export function useCanvasViewport(pageSize: ComputedRef<CanvasPageSize>) {
  const canvasScrollRef = ref<HTMLElement | null>(null)
  const stageRef = ref<HTMLElement | null>(null)
  const zoom = ref(1)
  const showGrid = ref(true)
  const snapToGrid = ref(true)
  const rulerOriginX = ref(12)
  const rulerOriginY = ref(12)

  const stageWidthPx = computed(() => pageSize.value.widthMm * PX_PER_MM * zoom.value)
  const stageHeightPx = computed(() => pageSize.value.heightMm * PX_PER_MM * zoom.value)
  const zoomPercent = computed(() => Math.round(zoom.value * 100))
  const rulerLabelStep = computed(() => (10 * PX_PER_MM * zoom.value >= 20 ? 10 : 20))
  const ticksH = computed(() => buildTicks(pageSize.value.widthMm, zoom.value, rulerLabelStep.value))
  const ticksV = computed(() => buildTicks(pageSize.value.heightMm, zoom.value, rulerLabelStep.value))

  function snap(value: number): number {
    if (!snapToGrid.value) return Math.round(value * 100) / 100
    if (showGrid.value) {
      const gridLine = Math.round(value / GRID_STEP_MM) * GRID_STEP_MM
      if (Math.abs(value - gridLine) <= GRID_SNAP_THRESHOLD_MM) return gridLine
    }
    return Math.round(value * 2) / 2
  }

  function updateRulerOrigin() {
    const scroll = canvasScrollRef.value
    const stage = stageRef.value
    if (!scroll || !stage) return
    const scrollRect = scroll.getBoundingClientRect()
    const stageRect = stage.getBoundingClientRect()
    rulerOriginX.value = stageRect.left - scrollRect.left
    rulerOriginY.value = stageRect.top - scrollRect.top
  }

  function clampCanvasScroll(snapEdge = false) {
    const container = canvasScrollRef.value
    if (!container) return
    const maxX = Math.max(0, container.scrollWidth - container.clientWidth)
    const maxY = Math.max(0, container.scrollHeight - container.clientHeight)
    let left = clamp(container.scrollLeft, 0, maxX)
    let top = clamp(container.scrollTop, 0, maxY)
    if (snapEdge) {
      const threshold = 10
      if (left < threshold) left = 0
      else if (maxX - left < threshold) left = maxX
      if (top < threshold) top = 0
      else if (maxY - top < threshold) top = maxY
    }
    if (left !== container.scrollLeft) container.scrollLeft = left
    if (top !== container.scrollTop) container.scrollTop = top
    updateRulerOrigin()
  }

  function resetCanvasScroll() {
    nextTick(() => {
      const container = canvasScrollRef.value
      if (!container) return
      container.scrollLeft = 0
      container.scrollTop = 0
      clampCanvasScroll()
    })
  }

  function onCanvasScroll() {
    clampCanvasScroll(true)
    updateRulerOrigin()
  }

  function setZoom(value: number, anchor?: { clientX?: number; clientY?: number }) {
    const next = clamp(Math.round(value * 100) / 100, ZOOM_MIN, ZOOM_MAX)
    const container = canvasScrollRef.value
    const prev = zoom.value
    if (next === prev) {
      zoom.value = next
      nextTick(() => clampCanvasScroll())
      return
    }
    if (!container) {
      zoom.value = next
      return
    }
    const rect = container.getBoundingClientRect()
    const ax = anchor?.clientX != null ? anchor.clientX - rect.left : container.clientWidth / 2
    const ay = anchor?.clientY != null ? anchor.clientY - rect.top : container.clientHeight / 2
    const contentX = container.scrollLeft + ax
    const contentY = container.scrollTop + ay
    zoom.value = next
    nextTick(() => {
      const ratio = next / prev
      const maxX = Math.max(0, container.scrollWidth - container.clientWidth)
      const maxY = Math.max(0, container.scrollHeight - container.clientHeight)
      const left = clamp(contentX * ratio - ax, 0, maxX)
      const top = clamp(contentY * ratio - ay, 0, maxY)
      container.scrollLeft = left
      container.scrollTop = top
      clampCanvasScroll(true)
    })
  }

  function zoomBy(direction: 1 | -1, anchor?: { clientX?: number; clientY?: number }) {
    setZoom(zoom.value * (direction > 0 ? 1.12 : 1 / 1.12), anchor)
  }

  function fitZoom() {
    const container = canvasScrollRef.value
    if (!container) return
    const availableWidth = container.clientWidth - RULER_SIZE - 64
    const availableHeight = container.clientHeight - RULER_SIZE - 64
    const pageWidthPx = pageSize.value.widthMm * PX_PER_MM
    const pageHeightPx = pageSize.value.heightMm * PX_PER_MM
    if (pageWidthPx <= 0 || pageHeightPx <= 0) return
    const scale = Math.min(availableWidth / pageWidthPx, availableHeight / pageHeightPx)
    setZoom(clamp(scale, ZOOM_MIN, 1))
    resetCanvasScroll()
  }

  function onZoomSlider(event: Event) {
    const value = Number((event.target as HTMLInputElement).value)
    if (Number.isFinite(value)) setZoom(value / 100)
  }

  function onCanvasWheel(event: WheelEvent) {
    if (!event.ctrlKey && !event.metaKey) return
    event.preventDefault()
    zoomBy(event.deltaY < 0 ? 1 : -1, { clientX: event.clientX, clientY: event.clientY })
  }

  let resizeObserver: ResizeObserver | null = null
  onMounted(() => {
    window.addEventListener('resize', onCanvasScroll)
    if (typeof ResizeObserver !== 'undefined' && canvasScrollRef.value) {
      resizeObserver = new ResizeObserver(() => clampCanvasScroll())
      resizeObserver.observe(canvasScrollRef.value)
    }
  })
  onBeforeUnmount(() => {
    window.removeEventListener('resize', onCanvasScroll)
    resizeObserver?.disconnect()
    resizeObserver = null
  })

  return {
    ZOOM_MIN,
    ZOOM_MAX,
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
    updateRulerOrigin,
    clampCanvasScroll,
    resetCanvasScroll,
    onCanvasScroll,
    setZoom,
    zoomBy,
    fitZoom,
    onZoomSlider,
    onCanvasWheel
  }
}
