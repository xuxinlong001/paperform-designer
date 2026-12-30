<script setup lang="ts">
/**
 * 颜色选择器：移植 worm-print-platform plugin-kit color-picker.ts 的交互与
 * core designer.css 的 .preset-color-* 与 .picker-* 样式（MIT，来源记录见 THIRD_PARTY_NOTICES.md）。
 * 预设色板复用本地依赖 @worm-print-platform/core 导出的 PRESET_COLORS，不引入外部资源。
 */
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { PRESET_COLORS } from '@worm-print-platform/core/designer'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'
import { pushOverlay } from '../utils/overlayStack'

const props = withDefaults(
  defineProps<{
    modelValue?: string | null
    clearable?: boolean
    disabled?: boolean
    title?: string
    ariaLabel?: string
    testId?: string
    compact?: boolean
    showHex?: boolean
    panelZIndex?: number
    triggerVariant?: 'swatch' | 'font' | 'fill'
  }>(),
  {
    modelValue: '',
    clearable: true,
    disabled: false,
    title: '',
    ariaLabel: '选择颜色',
    testId: '',
    compact: false,
    showHex: true,
    panelZIndex: 3000,
    triggerVariant: 'swatch'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: string | undefined): void
}>()

function parseHex(color: string): { r: number; g: number; b: number } | null {
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim())
  if (!match) return null
  const raw = match[1]!
  const hex =
    raw.length === 3
      ? raw
          .split('')
          .map((ch) => ch + ch)
          .join('')
      : raw
  return {
    r: Number.parseInt(hex.slice(0, 2), 16),
    g: Number.parseInt(hex.slice(2, 4), 16),
    b: Number.parseInt(hex.slice(4, 6), 16)
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, Number.isFinite(value) ? value : 0))
}

function rgbToHex({ r, g, b }: { r: number; g: number; b: number }): string {
  return `#${[r, g, b]
    .map((part) =>
      Math.round(clamp01(part / 255) * 255)
        .toString(16)
        .padStart(2, '0')
    )
    .join('')}`
}

function normalizeHex(color: string): string {
  const rgb = parseHex(color)
  return rgb ? rgbToHex(rgb) : '#000000'
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const red = r / 255
  const green = g / 255
  const blue = b / 255
  const max = Math.max(red, green, blue)
  const min = Math.min(red, green, blue)
  const delta = max - min
  let h = 0
  if (delta !== 0) {
    if (max === red) h = ((green - blue) / delta) % 6
    else if (max === green) h = (blue - red) / delta + 2
    else h = (red - green) / delta + 4
    h *= 60
    if (h < 0) h += 360
  }
  return { h, s: max === 0 ? 0 : delta / max, v: max }
}

function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const c = v * s
  const hh = ((((h % 360) + 360) % 360) / 60)
  const x = c * (1 - Math.abs((hh % 2) - 1))
  const [r1, g1, b1] =
    hh < 1
      ? [c, x, 0]
      : hh < 2
        ? [x, c, 0]
        : hh < 3
          ? [0, c, x]
          : hh < 4
            ? [0, x, c]
            : hh < 5
              ? [x, 0, c]
              : [c, 0, x]
  const m = v - c
  return { r: (r1! + m) * 255, g: (g1! + m) * 255, b: (b1! + m) * 255 }
}

const triggerRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const hexInputRef = ref<HTMLInputElement | null>(null)
const open = ref(false)
const panelStyle = ref<Record<string, string>>({ left: '0px', top: '0px' })
const hue = ref(210)
const saturation = ref(0.7)
const value = ref(0.85)
const hexText = ref('')
const dragging = ref(false)
let unregisterOverlay: (() => void) | null = null

const hasValue = computed(() => Boolean(props.modelValue && parseHex(props.modelValue)))
const normalized = computed(() => (hasValue.value ? normalizeHex(props.modelValue as string) : ''))
const activeColor = computed(() =>
  rgbToHex(hsvToRgb(hue.value, saturation.value, value.value))
)
const triggerTitle = computed(() => props.title || props.ariaLabel || '选择颜色')
const swatchStyle = computed(() =>
  hasValue.value ? { background: normalized.value } : { background: 'transparent' }
)
const toolBarStyle = computed(() =>
  hasValue.value ? { background: normalized.value } : undefined
)
const displayHex = computed(() => normalized.value.toUpperCase())

function syncFromColor(color: string | null | undefined): boolean {
  if (!color) return false
  const rgb = parseHex(color)
  if (!rgb) return false
  const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b)
  hue.value = hsv.h
  saturation.value = hsv.s
  value.value = hsv.v
  return true
}

function syncFromModel() {
  if (syncFromColor(props.modelValue)) {
    hexText.value = normalized.value.toUpperCase()
  } else {
    hexText.value = ''
  }
}

syncFromModel()
watch(
  () => props.modelValue,
  () => {
    if (!dragging.value) syncFromModel()
  }
)

function commit(color: string | undefined) {
  emit('update:modelValue', color)
}

function positionPanel() {
  const trigger = triggerRef.value
  const panel = panelRef.value
  if (!trigger || !panel) return
  const rect = trigger.getBoundingClientRect()
  const panelWidth = panel.offsetWidth || 190
  const panelHeight = panel.offsetHeight || 246
  const margin = 8
  const left = Math.max(margin, Math.min(rect.left, window.innerWidth - panelWidth - margin))
  const below = rect.bottom + 6
  const top =
    below + panelHeight > window.innerHeight - margin
      ? Math.max(margin, rect.top - panelHeight - 6)
      : below
  panelStyle.value = { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }
}

function openPanel() {
  if (props.disabled) return
  syncFromModel()
  open.value = true
  nextTick(() => {
    positionPanel()
    hexInputRef.value?.focus()
  })
}

function closePanel() {
  if (!open.value) return
  open.value = false
  dragging.value = false
  removeGlobalListeners()
}

function togglePanel() {
  if (open.value) closePanel()
  else openPanel()
}

function onGlobalPointerDown(event: Event) {
  const path = typeof (event as PointerEvent).composedPath === 'function'
    ? (event as PointerEvent).composedPath()
    : []
  const target = event.target as Node | null
  if (
    (triggerRef.value && (path.includes(triggerRef.value) || triggerRef.value.contains(target))) ||
    (panelRef.value && (path.includes(panelRef.value) || panelRef.value.contains(target)))
  ) {
    return
  }
  closePanel()
}

function onViewportChange() {
  closePanel()
}

function addGlobalListeners() {
  document.addEventListener('pointerdown', onGlobalPointerDown, true)
  unregisterOverlay = pushOverlay(() => {
    closePanel()
    triggerRef.value?.focus()
  })
  window.addEventListener('scroll', onViewportChange, true)
  window.addEventListener('resize', onViewportChange)
}

function removeGlobalListeners() {
  document.removeEventListener('pointerdown', onGlobalPointerDown, true)
  unregisterOverlay?.()
  unregisterOverlay = null
  window.removeEventListener('scroll', onViewportChange, true)
  window.removeEventListener('resize', onViewportChange)
}

watch(open, (isOpen) => {
  if (isOpen) addGlobalListeners()
  else removeGlobalListeners()
})

onBeforeUnmount(removeGlobalListeners)

function applyHsv(h: number, s: number, v: number, commitValue: boolean) {
  hue.value = ((Number.isFinite(h) ? h : 0) % 360 + 360) % 360
  saturation.value = clamp01(s)
  value.value = clamp01(v)
  const color = activeColor.value
  hexText.value = color.toUpperCase()
  if (commitValue) commit(color)
}

function setAreaFromEvent(event: PointerEvent) {
  const area = event.currentTarget as HTMLElement
  const rect = area.getBoundingClientRect()
  if (!rect.width || !rect.height) return
  const s = clamp01((event.clientX - rect.left) / rect.width)
  const v = clamp01(1 - (event.clientY - rect.top) / rect.height)
  hue.value = hue.value
  saturation.value = s
  value.value = v
  hexText.value = activeColor.value.toUpperCase()
}

function onAreaPointerDown(event: PointerEvent) {
  if (props.disabled) return
  event.preventDefault()
  dragging.value = true
  const area = event.currentTarget as HTMLElement
  setAreaFromEvent(event)
  const onMove = (ev: PointerEvent) => {
    const rect = area.getBoundingClientRect()
    if (!rect.width || !rect.height) return
    saturation.value = clamp01((ev.clientX - rect.left) / rect.width)
    value.value = clamp01(1 - (ev.clientY - rect.top) / rect.height)
    hexText.value = activeColor.value.toUpperCase()
  }
  const onUp = () => {
    if (!dragging.value) return
    dragging.value = false
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
    window.removeEventListener('pointercancel', onUp)
    commit(activeColor.value)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp, { once: true })
  window.addEventListener('pointercancel', onUp, { once: true })
}

function onAreaKeydown(event: KeyboardEvent) {
  const step = event.shiftKey ? 0.1 : 0.02
  let handled = true
  if (event.key === 'ArrowLeft') applyHsv(hue.value, saturation.value - step, value.value, true)
  else if (event.key === 'ArrowRight') applyHsv(hue.value, saturation.value + step, value.value, true)
  else if (event.key === 'ArrowUp') applyHsv(hue.value, saturation.value, value.value + step, true)
  else if (event.key === 'ArrowDown') applyHsv(hue.value, saturation.value, value.value - step, true)
  else handled = false
  if (handled) event.preventDefault()
}

function onHueInput(event: Event) {
  const degree = Number((event.target as HTMLInputElement).value)
  if (!Number.isFinite(degree)) return
  hue.value = degree
  hexText.value = activeColor.value.toUpperCase()
}

function onHueChange() {
  commit(activeColor.value)
}

function onHexInput(event: Event) {
  const raw = (event.target as HTMLInputElement).value
  hexText.value = raw
  const color = raw.trim()
  if (!color) return
  if (!parseHex(color)) return
  syncFromColor(color)
  const next = normalizeHex(color)
  if (next !== normalized.value) commit(next)
}

function onHexBlur() {
  hexText.value = normalized.value.toUpperCase()
}

function selectPreset(color: string) {
  syncFromColor(color)
  hexText.value = normalizeHex(color).toUpperCase()
  commit(color)
  closePanel()
  triggerRef.value?.focus()
}

function clearColor() {
  if (!hasValue.value) return
  commit(undefined)
  hexText.value = ''
  closePanel()
  triggerRef.value?.focus()
}

function isPresetActive(color: string): boolean {
  return hasValue.value && color.toLowerCase() === normalized.value.toLowerCase()
}
</script>

<template>
  <div class="color-picker" :class="{ 'is-compact': compact, 'is-tool': triggerVariant !== 'swatch' }">
    <PfTip block :content="triggerTitle" :trigger-disabled="disabled">
      <button
        ref="triggerRef"
        type="button"
        class="preset-color-trigger color-trigger"
        :class="{ compact, 'is-tool': triggerVariant !== 'swatch', 'is-empty': !hasValue }"
        aria-haspopup="dialog"
        :aria-expanded="open"
        :aria-label="ariaLabel"
        :disabled="disabled"
        :data-testid="testId || undefined"
        @click="togglePanel"
      >
        <template v-if="triggerVariant === 'swatch'">
          <span class="preset-color-swatch color-trigger-swatch" :style="swatchStyle" aria-hidden="true" />
          <span v-if="showHex && !compact" class="color-trigger-hex">{{ hasValue ? displayHex : '未设置' }}</span>
        </template>
        <template v-else-if="triggerVariant === 'font'">
          <span class="color-tool-glyph" aria-hidden="true">A</span>
          <span class="color-tool-bar" :class="{ 'is-empty': !hasValue }" :style="toolBarStyle" aria-hidden="true" />
        </template>
        <template v-else>
          <span class="color-tool-icon" aria-hidden="true"><PfIcon name="paintBucket" :size="15" /></span>
          <span class="color-tool-bar" :class="{ 'is-empty': !hasValue }" :style="toolBarStyle" aria-hidden="true" />
        </template>
      </button>
    </PfTip>

    <Teleport to="body">
      <div
        v-if="open"
        ref="panelRef"
        class="preset-color-panel color-picker-panel"
        role="dialog"
        aria-label="选择颜色"
        data-testid="color-picker-panel"
        :style="{ ...panelStyle, zIndex: panelZIndex }"
        @pointerdown.stop
      >
        <div class="picker-preview">
          <span
            class="picker-current"
            :class="{ 'is-empty': !hasValue }"
            :style="hasValue ? { background: normalized } : undefined"
          />
          <input
            ref="hexInputRef"
            class="picker-hex"
            type="text"
            maxlength="7"
            spellcheck="false"
            aria-label="十六进制颜色值"
            placeholder="未设置"
            data-testid="color-picker-hex"
            :value="hexText"
            @input="onHexInput"
            @blur="onHexBlur"
          />
        </div>

        <div
          class="picker-area"
          role="slider"
          tabindex="0"
          aria-label="自定义颜色区域"
          data-testid="color-picker-area"
          :aria-valuetext="activeColor"
          :style="{ '--picker-hue': `${Math.round(hue)}deg` }"
          @pointerdown="onAreaPointerDown"
          @keydown="onAreaKeydown"
        >
          <span
            class="picker-handle"
            :style="{
              left: `${saturation * 100}%`,
              top: `${(1 - value) * 100}%`,
              background: activeColor
            }"
          />
        </div>

        <input
          class="picker-hue"
          type="range"
          min="0"
          max="360"
          step="1"
          aria-label="色相"
          data-testid="color-picker-hue"
          :value="Math.round(hue)"
          @input="onHueInput"
          @change="onHueChange"
        />

        <div class="picker-heading">
          <span>常用颜色</span>
          <PfTip v-if="clearable" content="清除颜色" :trigger-disabled="!hasValue">
            <button
              type="button"
              class="picker-clear"
              aria-label="清除颜色"
              data-testid="color-picker-clear"
              :disabled="!hasValue"
              @click="clearColor"
            >
              <PfIcon name="close" :size="12" />
              <span>清除</span>
            </button>
          </PfTip>
        </div>

        <div class="preset-color-grid">
          <PfTip v-for="(color, index) in PRESET_COLORS" :key="color" :content="color">
            <button
              type="button"
              class="preset-color-item"
              :class="{ active: isPresetActive(color) }"
              :style="{ background: color }"
              :aria-label="color"
              :data-testid="`color-picker-preset-${index}`"
              @click="selectPreset(color)"
            />
          </PfTip>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.color-picker {
  display: inline-flex;
  min-width: 0;
  max-width: 100%;
}

.color-picker.is-compact {
  width: 26px;
  flex: 0 0 26px;
}

.color-picker.is-compact.is-tool {
  width: 30px;
  flex: 0 0 30px;
}

.color-trigger {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  min-width: 0;
  min-height: 26px;
  height: 26px;
  padding: 2px 6px 2px 3px;
  border: 1px solid var(--pd-border, #d9dde6);
  border-radius: 6px;
  background: var(--pd-surface, #fff);
  color: var(--pf-text, #2a2e37);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  box-sizing: border-box;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

.color-trigger:hover:not(:disabled),
.color-trigger[aria-expanded='true'] {
  border-color: var(--pd-accent, #165dff);
}

.color-trigger:focus-visible {
  outline: none;
  border-color: var(--pd-accent, #165dff);
  box-shadow: 0 0 0 2px rgba(22, 93, 255, 0.12);
}

.color-trigger:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.color-trigger.compact {
  width: 26px;
  padding: 2px;
  justify-content: center;
}

.color-trigger.compact.is-tool {
  width: 30px;
  height: 28px;
  min-height: 28px;
  padding: 2px 4px;
  flex-direction: column;
  gap: 1px;
  justify-content: center;
  border-color: transparent;
  background: transparent;
}

.color-trigger.compact.is-tool:hover:not(:disabled),
.color-trigger.compact.is-tool[aria-expanded='true'] {
  background: var(--pd-sidebar-hover, #f0f3f9);
  border-color: transparent;
}

.color-trigger.compact.is-tool:disabled {
  opacity: 0.42;
}

.color-tool-glyph {
  font-family: Georgia, 'Times New Roman', serif;
  font-size: 14px;
  font-weight: 700;
  line-height: 1;
  color: var(--pd-text, #2a2e37);
}

.color-tool-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  height: 15px;
  color: var(--pd-text, #2a2e37);
}

.color-tool-bar {
  display: block;
  width: 18px;
  height: 3px;
  border-radius: 1px;
  border: 1px solid rgba(23, 32, 60, 0.14);
  box-sizing: border-box;
  background: #303133;
}

.color-tool-bar.is-empty {
  background: repeating-linear-gradient(45deg, #ffffff 0 3px, #cfd5df 3px 5px);
}

.color-trigger-swatch {
  flex: 0 0 auto;
  width: 18px;
  height: 18px;
  border-radius: 4px;
  border: 1px solid rgba(23, 32, 60, 0.16);
  box-sizing: border-box;
}

.color-trigger.compact .color-trigger-swatch {
  width: 16px;
  height: 16px;
}

.color-trigger.is-empty .color-trigger-swatch {
  position: relative;
  background-color: #fff !important;
  background-image: linear-gradient(
    to top right,
    transparent calc(50% - 0.7px),
    #e53e3e calc(50% - 0.7px),
    #e53e3e calc(50% + 0.7px),
    transparent calc(50% + 0.7px)
  );
}

.color-trigger-hex {
  flex: 1 1 auto;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: Consolas, monospace;
  font-size: 11px;
  letter-spacing: 0.2px;
}
</style>
