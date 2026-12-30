<script setup lang="ts">
import { computed } from 'vue'
import { useDesignerStore } from '../stores/designer'
import type { BorderLineStyle } from '../model/types'
import { BORDER_STYLE_OPTIONS, FONT_OPTIONS } from '../utils/designerOptions'
import ColorPicker from './ColorPicker.vue'
import PfIcon from './PfIcon.vue'
import type { BorderTargetSide } from '../composables/useDesignerStyleTools'
import PfTip from './PfTip.vue'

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

defineProps<{
  selected: boolean
  zoom: number
  zoomPercent: number
  showGrid: boolean
  snapToGrid: boolean
  targetFontFamily: string
  targetFontSize: number
  targetBold: boolean
  targetItalic: boolean
  targetUnderline: boolean
  targetAlign: string
  targetTextColor: string
  targetBackgroundColor: string
  borderPopoverOpen: boolean
  borderPopoverPos: { left: number; top: number }
  borderSelection: BorderSelectionState
  allBorderSidesOn: boolean
  fontFamilyChange: (event: Event) => void
  fontSizeChange: (event: Event) => void
  toggleBold: () => void
  toggleItalic: () => void
  toggleUnderline: () => void
  setAlign: (align: 'left' | 'center' | 'right') => void
  textColorChange: (value: string | undefined) => void
  backgroundColorChange: (value: string | undefined) => void
  toggleBorderPopover: (event: MouseEvent) => void
  applyBorderPreset: (preset: 'none' | 'all' | 'outer') => void
  toggleBorderSide: (side: BorderTargetSide) => void
  applyBorderToolbarStyle: (style: BorderLineStyle) => void
  stepBorderToolbarWidth: (delta: number) => void
  borderToolbarWidthChange: (event: Event) => void
  applyBorderToolbarColor: (value: string | undefined) => void
  zoomBy: (direction: 1 | -1, anchor?: { clientX?: number; clientY?: number }) => void
  zoomSlider: (event: Event) => void
  fitZoom: () => void
  toggleGrid: () => void
  toggleSnap: () => void
}>()

const ZOOM_MIN = 0.25
const ZOOM_MAX = 3
const BORDER_WIDTH_STEP = 0.25
const fontOptions = FONT_OPTIONS
const borderStyleOptions = BORDER_STYLE_OPTIONS
const store = useDesignerStore()
const canUndo = computed(() => store.historyPast.length > 0)
const canRedo = computed(() => store.historyFuture.length > 0)
</script>

<template>
    <div class="format-bar no-print" role="toolbar" aria-label="编辑工具条">
      <div class="format-group" role="group" aria-label="撤销重做">
        <PfTip content="撤销 (Ctrl+Z)" :trigger-disabled="!canUndo">
          <button type="button" class="format-btn" :disabled="!canUndo" aria-label="撤销" data-testid="toolbar-undo" @click="store.undo()">
            <PfIcon name="undo" :size="14" />
          </button>
        </PfTip>
        <PfTip content="重做 (Ctrl+Y)" :trigger-disabled="!canRedo">
          <button type="button" class="format-btn" :disabled="!canRedo" aria-label="重做" data-testid="toolbar-redo" @click="store.redo()">
            <PfIcon name="redo" :size="14" />
          </button>
        </PfTip>
      </div>
      <span class="format-sep" aria-hidden="true" />
      <div class="format-group">
        <select
          class="pd-select format-font"
          aria-label="字体"
          data-testid="toolbar-font-family"
          :disabled="!selected"
          :value="targetFontFamily"
          @change="fontFamilyChange"
        >
          <option v-for="f in fontOptions" :key="f" :value="f">{{ f }}</option>
        </select>
        <PfTip content="字号（pt）" :trigger-disabled="!selected">
          <input
            type="number"
            class="pd-input format-size"
            aria-label="字号"
            data-testid="toolbar-font-size"
            :disabled="!selected"
            :value="targetFontSize"
            min="6"
            max="48"
            step="0.5"
            @change="fontSizeChange"
          />
        </PfTip>
        <PfTip content="加粗" :trigger-disabled="!selected">
          <button type="button" class="format-btn" :class="{ active: targetBold }" :disabled="!selected" aria-label="加粗" data-testid="toolbar-bold" @click="toggleBold">
            <PfIcon name="bold" :size="14" />
          </button>
        </PfTip>
        <PfTip content="斜体" :trigger-disabled="!selected">
          <button type="button" class="format-btn" :class="{ active: targetItalic }" :disabled="!selected" aria-label="斜体" data-testid="toolbar-italic" @click="toggleItalic">
            <PfIcon name="italic" :size="14" />
          </button>
        </PfTip>
        <PfTip content="下划线" :trigger-disabled="!selected">
          <button type="button" class="format-btn" :class="{ active: targetUnderline }" :disabled="!selected" aria-label="下划线" data-testid="toolbar-underline" @click="toggleUnderline">
            <PfIcon name="underline" :size="14" />
          </button>
        </PfTip>
      </div>
      <span class="format-sep" aria-hidden="true" />
      <div class="format-group" role="group" aria-label="对齐方式">
        <PfTip content="左对齐" :trigger-disabled="!selected">
          <button type="button" class="format-btn" :class="{ active: targetAlign === 'left' }" :disabled="!selected" aria-label="左对齐" data-testid="toolbar-align-left" @click="setAlign('left')">
            <PfIcon name="alignLeft" :size="14" />
          </button>
        </PfTip>
        <PfTip content="居中" :trigger-disabled="!selected">
          <button type="button" class="format-btn" :class="{ active: targetAlign === 'center' }" :disabled="!selected" aria-label="居中" data-testid="toolbar-align-center" @click="setAlign('center')">
            <PfIcon name="alignCenter" :size="14" />
          </button>
        </PfTip>
        <PfTip content="右对齐" :trigger-disabled="!selected">
          <button type="button" class="format-btn" :class="{ active: targetAlign === 'right' }" :disabled="!selected" aria-label="右对齐" data-testid="toolbar-align-right" @click="setAlign('right')">
            <PfIcon name="alignRight" :size="14" />
          </button>
        </PfTip>
      </div>
      <span class="format-sep" aria-hidden="true" />
      <div class="format-group" role="group" aria-label="颜色与边框">
        <ColorPicker
          :model-value="targetTextColor"
          compact
          trigger-variant="font"
          :show-hex="false"
          clearable
          title="字体颜色"
          aria-label="字体颜色"
          test-id="toolbar-color"
          :disabled="!selected"
          @update:model-value="textColorChange"
        />
        <ColorPicker
          :model-value="targetBackgroundColor"
          compact
          trigger-variant="fill"
          :show-hex="false"
          clearable
          title="背景颜色"
          aria-label="背景颜色"
          test-id="toolbar-bg-color"
          :disabled="!selected"
          @update:model-value="backgroundColorChange"
        />
        <PfTip content="边框" :trigger-disabled="!selected">
          <button
            type="button"
            class="format-btn format-dd-btn"
            :class="{ active: borderPopoverOpen || borderSelection.anyOn }"
            :disabled="!selected"
            aria-label="边框"
            aria-haspopup="dialog"
            :aria-expanded="borderPopoverOpen"
            data-testid="toolbar-border"
            @click.stop="toggleBorderPopover"
          >
            <PfIcon name="borderAll" :size="14" />
            <span class="format-btn-text">边框</span>
            <PfIcon name="chevronDown" :size="12" class="format-dd-arrow" :class="{ up: borderPopoverOpen }" />
          </button>
        </PfTip>
      </div>
      <div class="format-spacer" />
      <div class="format-group zoom-group">
        <PfTip content="缩小" :trigger-disabled="zoom <= ZOOM_MIN">
          <button type="button" class="format-btn" :disabled="zoom <= ZOOM_MIN" aria-label="缩小" data-testid="zoom-out" @click="zoomBy(-1)">
            <PfIcon name="zoomOut" :size="14" />
          </button>
        </PfTip>
        <PfTip content="缩放">
          <input
            type="range"
            class="zoom-slider"
            :min="Math.round(ZOOM_MIN * 100)"
            :max="Math.round(ZOOM_MAX * 100)"
            step="5"
            :value="zoomPercent"
            aria-label="缩放"
            data-testid="zoom-slider"
            @input="zoomSlider"
          />
        </PfTip>
        <span class="zoom-value" data-testid="zoom-value">{{ zoomPercent }}%</span>
        <PfTip content="放大" :trigger-disabled="zoom >= ZOOM_MAX">
          <button type="button" class="format-btn" :disabled="zoom >= ZOOM_MAX" aria-label="放大" data-testid="zoom-in" @click="zoomBy(1)">
            <PfIcon name="zoomIn" :size="14" />
          </button>
        </PfTip>
        <PfTip content="适应窗口 (Ctrl+0)">
          <button type="button" class="format-btn" aria-label="适应窗口" data-testid="zoom-fit" @click="fitZoom">
            <PfIcon name="fit" :size="14" />
          </button>
        </PfTip>
        <PfTip content="网格（5mm）">
          <button type="button" class="format-btn" :class="{ active: showGrid }" aria-label="网格（5mm）" data-testid="toolbar-grid" @click="toggleGrid">
            <PfIcon name="grid" :size="14" />
          </button>
        </PfTip>
        <PfTip content="吸附 0.5mm（靠近网格自动吸附 5mm）">
          <button type="button" class="format-btn" :class="{ active: snapToGrid }" aria-label="吸附 0.5mm（靠近网格自动吸附 5mm）" data-testid="toolbar-snap" @click="toggleSnap">
            <PfIcon name="snap" :size="14" />
          </button>
        </PfTip>
      </div>
    </div>

    <Teleport to="body">
      <div
        v-if="borderPopoverOpen"
        class="border-popover"
        role="dialog"
        aria-label="边框设置"
        data-testid="border-popover"
        :style="{ left: `${borderPopoverPos.left}px`, top: `${borderPopoverPos.top}px` }"
        @mousedown.stop
        @click.stop
      >
        <div class="border-preset-grid">
          <PfTip content="无边框">
            <button type="button" class="border-cell-btn" aria-label="无边框" data-testid="border-preset-none" @click="applyBorderPreset('none')">
              <PfIcon name="borderNone" :size="18" />
            </button>
          </PfTip>
          <PfTip content="全部边框">
            <button type="button" class="border-cell-btn" :class="{ on: allBorderSidesOn }" aria-label="全部边框" data-testid="border-preset-all" @click="applyBorderPreset('all')">
              <PfIcon name="borderAll" :size="18" />
            </button>
          </PfTip>
          <PfTip content="外框">
            <button type="button" class="border-cell-btn" :class="{ on: allBorderSidesOn }" aria-label="外框" data-testid="border-preset-outer" @click="applyBorderPreset('outer')">
              <PfIcon name="borderOuter" :size="18" />
            </button>
          </PfTip>
          <PfTip content="内框（不适用）" trigger-disabled>
            <button type="button" class="border-cell-btn" disabled aria-label="内框">
              <PfIcon name="borderInner" :size="18" />
            </button>
          </PfTip>
          <PfTip content="上边框">
            <button type="button" class="border-cell-btn" :class="{ on: borderSelection.sides.top.on }" aria-label="上边框" :aria-pressed="borderSelection.sides.top.on" data-testid="border-edge-top" @click="toggleBorderSide('top')">
              <PfIcon name="borderTop" :size="18" />
            </button>
          </PfTip>
          <PfTip content="下边框">
            <button type="button" class="border-cell-btn" :class="{ on: borderSelection.sides.bottom.on }" aria-label="下边框" :aria-pressed="borderSelection.sides.bottom.on" data-testid="border-edge-bottom" @click="toggleBorderSide('bottom')">
              <PfIcon name="borderBottom" :size="18" />
            </button>
          </PfTip>
          <PfTip content="左边框">
            <button type="button" class="border-cell-btn" :class="{ on: borderSelection.sides.left.on }" aria-label="左边框" :aria-pressed="borderSelection.sides.left.on" data-testid="border-edge-left" @click="toggleBorderSide('left')">
              <PfIcon name="borderLeft" :size="18" />
            </button>
          </PfTip>
          <PfTip content="右边框">
            <button type="button" class="border-cell-btn" :class="{ on: borderSelection.sides.right.on }" aria-label="右边框" :aria-pressed="borderSelection.sides.right.on" data-testid="border-edge-right" @click="toggleBorderSide('right')">
              <PfIcon name="borderRight" :size="18" />
            </button>
          </PfTip>
        </div>
        <div class="border-style-row" role="group" aria-label="边框线型">
          <PfTip v-for="opt in borderStyleOptions" :key="opt.value" :content="opt.label">
            <button
              type="button"
              class="border-style-btn"
              :class="{ on: borderSelection.style === opt.value }"
              :aria-label="opt.label"
              :aria-pressed="borderSelection.style === opt.value"
              :data-testid="`border-style-${opt.value}`"
              @click="applyBorderToolbarStyle(opt.value)"
            >
              <span class="border-style-line" :class="`is-${opt.value}`" aria-hidden="true" />
            </button>
          </PfTip>
        </div>
        <div class="border-setting-row">
          <span class="border-setting-label">粗细</span>
          <div class="border-stepper">
            <PfTip content="减小粗细">
              <button type="button" aria-label="减小粗细" data-testid="border-width-dec" @click="stepBorderToolbarWidth(-BORDER_WIDTH_STEP)">
                <PfIcon name="minus" :size="13" />
              </button>
            </PfTip>
            <PfTip content="边框粗细（mm）">
              <input
                class="border-width-input"
                type="number"
                min="0.25"
                max="5"
                step="0.25"
                aria-label="边框粗细（mm）"
                data-testid="border-width-input"
                :value="borderSelection.width"
                @change="borderToolbarWidthChange"
              />
            </PfTip>
            <PfTip content="增大粗细">
              <button type="button" aria-label="增大粗细" data-testid="border-width-inc" @click="stepBorderToolbarWidth(BORDER_WIDTH_STEP)">
                <PfIcon name="plus" :size="13" />
              </button>
            </PfTip>
          </div>
        </div>
        <div class="border-setting-row">
          <span class="border-setting-label">颜色</span>
          <ColorPicker
            :model-value="borderSelection.color"
            :clearable="false"
            :show-hex="false"
            title="边框颜色"
            aria-label="边框颜色"
            test-id="toolbar-border-color"
            @update:model-value="applyBorderToolbarColor"
          />
        </div>
      </div>
    </Teleport>
</template>

<style scoped>
.format-bar {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 32px;
  padding: 3px 12px;
  background: var(--pd-surface, #fff);
  border-bottom: 1px solid var(--pd-border-soft, #ebeef5);
  overflow-x: auto;
  box-sizing: border-box;
}

.format-group {
  display: flex;
  align-items: center;
  gap: 4px;
  flex: 0 0 auto;
}

.format-sep {
  flex: 0 0 auto;
  width: 1px;
  height: 16px;
  background: var(--pd-border-soft, #ebeef5);
}

.format-spacer {
  flex: 1 1 auto;
  min-width: 8px;
}

.format-font {
  width: 86px;
  height: 26px;
  padding: 2px 6px;
  font-size: 12px;
}

.format-size {
  width: 52px;
  height: 26px;
  padding: 2px 6px;
  font-size: 12px;
  text-align: center;
}

.format-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--pd-text, #2a2e37);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.format-dd-btn {
  gap: 3px;
  padding: 0 7px;
}

.format-btn-text {
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}

.format-dd-arrow {
  opacity: 0.6;
  transition: transform 0.14s ease;
}

.format-dd-arrow.up {
  transform: rotate(180deg);
}

.format-btn:hover:not(:disabled) {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.format-btn.active {
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  border-color: rgba(22, 93, 255, 0.35);
  color: var(--pd-accent, #165dff);
}

.format-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.border-popover {
  position: fixed;
  z-index: 2900;
  width: 292px;
  padding: 12px;
  border: 1px solid var(--pd-border, #d9dde6);
  border-radius: 10px;
  background: var(--pd-surface, #fff);
  box-shadow: 0 10px 30px rgba(23, 32, 60, 0.18);
  box-sizing: border-box;
}

.border-preset-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
}

.border-cell-btn {
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--pd-text, #2a2e37);
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.border-cell-btn:hover:not(:disabled) {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.border-cell-btn.on {
  color: var(--pd-accent, #165dff);
  background: rgba(22, 93, 255, 0.08);
  border-color: rgba(22, 93, 255, 0.35);
}

.border-cell-btn:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.border-style-row {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 6px;
  margin-top: 10px;
}

.border-style-btn {
  height: 34px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 8px;
  background: transparent;
  color: var(--pd-text, #2a2e37);
  cursor: pointer;
}

.border-style-btn:hover {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.border-style-btn.on {
  color: var(--pd-accent, #165dff);
  background: rgba(22, 93, 255, 0.08);
  border-color: rgba(22, 93, 255, 0.35);
}

.border-style-line {
  display: block;
  width: 38px;
  height: 0;
  border-top: 2px solid currentColor;
}

.border-style-line.is-dashed {
  border-top-style: dashed;
}

.border-style-line.is-dotted {
  border-top-style: dotted;
}

.border-style-line.is-double {
  border-top: 4px double currentColor;
}

.border-setting-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 10px;
}

.border-setting-label {
  flex: 0 0 34px;
  width: 34px;
  font-size: 12px;
  color: var(--pf-text-secondary);
}

.border-stepper {
  display: inline-flex;
  align-items: center;
  border: 1px solid var(--pd-border, #d9dde6);
  border-radius: 6px;
  background: #fff;
  overflow: hidden;
}

.border-stepper button {
  width: 30px;
  height: 30px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--pd-text, #2a2e37);
  cursor: pointer;
}

.border-stepper button:hover {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.border-width-input {
  width: 54px;
  height: 30px;
  padding: 0 4px;
  border: none;
  border-left: 1px solid var(--pd-border-soft, #ebeef5);
  border-right: 1px solid var(--pd-border-soft, #ebeef5);
  outline: none;
  background: #fff;
  color: inherit;
  font: inherit;
  font-size: 12.5px;
  text-align: center;
  box-sizing: border-box;
  -moz-appearance: textfield;
}

.border-width-input::-webkit-outer-spin-button,
.border-width-input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.border-setting-row .color-picker {
  flex: 1 1 auto;
  min-width: 0;
}

.border-setting-row :deep(.color-trigger) {
  width: 100%;
}

.format-color-label {
  display: inline-flex;
  align-items: center;
  cursor: pointer;
}

.zoom-slider {
  width: 80px;
  accent-color: var(--pd-accent, #165dff);
}

.zoom-value {
  min-width: 38px;
  text-align: center;
  font-size: 12px;
  color: var(--pf-text-secondary);
  font-family: Consolas, monospace;
}

.format-btn:focus-visible,
.border-cell-btn:focus-visible,
.border-style-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}
</style>
