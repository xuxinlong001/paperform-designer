<script setup lang="ts">
import { computed } from 'vue'
import type { PageConfig } from '../model/types'
import { PAPER_SIZE_OPTIONS } from '../utils/page'
import ColorPicker from './ColorPicker.vue'
import FormDialog from './FormDialog.vue'
import PfIcon from './PfIcon.vue'

const props = defineProps<{
  pageConfig: PageConfig
  paperSizeChange: (event: Event) => void
  orientationChange: (orientation: 'portrait' | 'landscape') => void
  dimensionChange: (axis: 'widthMm' | 'heightMm', event: Event) => void
  marginChange: (side: 'top' | 'right' | 'bottom' | 'left', event: Event) => void
  backgroundColorChange: (value: string | undefined) => void
}>()

const open = defineModel<boolean>('open', { required: true })

const paperLabel = computed(() => (
  props.pageConfig.paperSize === 'Custom'
    ? '自定义尺寸'
    : props.pageConfig.paperSize
))
const orientationLabel = computed(() => (
  props.pageConfig.orientation === 'landscape' ? '横向' : '纵向'
))
const pageSummary = computed(() => `${paperLabel.value} · ${orientationLabel.value}`)
</script>

<template>
  <FormDialog
    :open="open"
    title="页面属性"
    :subtitle="pageSummary"
    :width="520"
    testid="page-props-dialog"
    @update:open="open = $event"
  >
    <div class="page-props-form">
      <section class="page-props-section" aria-labelledby="page-props-paper-title">
        <div id="page-props-paper-title" class="page-props-section-title">
          <span class="page-props-section-icon" aria-hidden="true">
            <PfIcon name="fit" :size="13" />
          </span>
          <span>纸张</span>
        </div>

        <div class="page-props-paper-row">
          <div class="pd-field">
            <label class="page-props-label" for="page-props-size">纸张尺寸</label>
            <select
              id="page-props-size"
              class="pd-select page-props-control"
              data-testid="page-props-size"
              :value="pageConfig.paperSize"
              @change="paperSizeChange"
            >
              <option v-for="opt in PAPER_SIZE_OPTIONS" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
            </select>
          </div>

          <div class="pd-field">
            <span id="page-props-orientation-label" class="page-props-label">方向</span>
            <div class="page-orient-group" role="group" aria-labelledby="page-props-orientation-label">
              <button
                type="button"
                class="page-orient-btn"
                :class="{ active: pageConfig.orientation === 'portrait' }"
                :aria-pressed="pageConfig.orientation === 'portrait'"
                data-testid="page-props-orientation-portrait"
                @click="orientationChange('portrait')"
              >
                纵向
              </button>
              <button
                type="button"
                class="page-orient-btn"
                :class="{ active: pageConfig.orientation === 'landscape' }"
                :aria-pressed="pageConfig.orientation === 'landscape'"
                data-testid="page-props-orientation-landscape"
                @click="orientationChange('landscape')"
              >
                横向
              </button>
            </div>
          </div>
        </div>

        <div class="pd-field">
          <span class="page-props-label">尺寸（mm）</span>
          <div class="page-dim-grid">
            <label>
              <span>宽</span>
              <input
                class="pd-input page-props-control"
                type="number"
                min="20"
                max="2000"
                step="0.5"
                data-testid="page-props-width"
                :value="pageConfig.widthMm"
                @change="dimensionChange('widthMm', $event)"
              />
            </label>
            <label>
              <span>高</span>
              <input
                class="pd-input page-props-control"
                type="number"
                min="20"
                max="2000"
                step="0.5"
                data-testid="page-props-height"
                :value="pageConfig.heightMm"
                @change="dimensionChange('heightMm', $event)"
              />
            </label>
          </div>
        </div>
      </section>

      <section class="page-props-section" aria-labelledby="page-props-layout-title">
        <div id="page-props-layout-title" class="page-props-section-title">
          <span class="page-props-section-icon" aria-hidden="true">
            <PfIcon name="layout" :size="13" />
          </span>
          <span>版心与底色</span>
        </div>

        <div class="pd-field">
          <span class="page-props-label">页边距（mm）</span>
          <div class="page-margin-grid">
            <label>
              <span>上</span>
              <input
                class="pd-input page-props-control"
                type="number"
                min="0"
                max="200"
                step="1"
                data-testid="page-margin-top"
                :value="pageConfig.margins.top"
                @change="marginChange('top', $event)"
              />
            </label>
            <label>
              <span>右</span>
              <input
                class="pd-input page-props-control"
                type="number"
                min="0"
                max="200"
                step="1"
                data-testid="page-margin-right"
                :value="pageConfig.margins.right"
                @change="marginChange('right', $event)"
              />
            </label>
            <label>
              <span>下</span>
              <input
                class="pd-input page-props-control"
                type="number"
                min="0"
                max="200"
                step="1"
                data-testid="page-margin-bottom"
                :value="pageConfig.margins.bottom"
                @change="marginChange('bottom', $event)"
              />
            </label>
            <label>
              <span>左</span>
              <input
                class="pd-input page-props-control"
                type="number"
                min="0"
                max="200"
                step="1"
                data-testid="page-margin-left"
                :value="pageConfig.margins.left"
                @change="marginChange('left', $event)"
              />
            </label>
          </div>
        </div>

        <div class="pd-field">
          <span class="page-props-label">页面背景色</span>
          <ColorPicker
            class="page-props-color-picker"
            :model-value="pageConfig.background"
            clearable
            title="页面背景色"
            aria-label="页面背景色"
            test-id="page-props-bg-picker"
            :panel-z-index="5100"
            @update:model-value="backgroundColorChange"
          />
        </div>
      </section>

    </div>

    <template #footer>
      <button
        type="button"
        class="adm-btn primary page-props-done"
        data-testid="page-props-close"
        @click="open = false"
      >
        <PfIcon name="check" :size="14" />
        <span>完成</span>
      </button>
    </template>
  </FormDialog>
</template>

<style>
.page-props-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.page-props-section {
  display: flex;
  flex-direction: column;
  gap: 11px;
  padding: 10px 11px 12px;
  border: 1px solid var(--pf-border-light);
  border-radius: 8px;
  background: var(--pf-surface);
}

.page-props-section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 22px;
  color: var(--pf-text-secondary);
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
}

.page-props-section-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  border-radius: 6px;
  background: var(--pf-accent-soft);
  color: var(--pf-accent);
  box-shadow: inset 0 0 0 1px rgba(22, 93, 255, 0.12);
}

.page-props-form .pd-field {
  gap: 4px;
  min-width: 0;
}

.page-props-label,
.page-dim-grid label > span,
.page-margin-grid label > span {
  color: var(--pf-text-muted);
  font-size: 11px;
  font-weight: 500;
  line-height: 1.4;
}

.page-props-paper-row {
  display: grid;
  grid-template-columns: minmax(0, 1.25fr) minmax(0, 0.75fr);
  gap: 10px;
}

.page-props-control {
  width: 100%;
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  border: 1px solid var(--pf-border);
  border-radius: 7px;
  background: var(--pf-surface);
  color: var(--pf-text);
  font-size: 12px;
  box-sizing: border-box;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

.page-props-control:focus {
  outline: none;
  border-color: var(--pf-accent);
  box-shadow: 0 0 0 2px rgba(22, 93, 255, 0.12);
}

.page-orient-group {
  display: flex;
  gap: 2px;
  width: 100%;
  height: 30px;
  padding: 2px;
  border: 1px solid var(--pf-border-light);
  border-radius: 7px;
  background: var(--pf-surface-muted);
  box-sizing: border-box;
}

.page-orient-btn {
  flex: 1 1 0;
  min-width: 0;
  height: 24px;
  padding: 0 8px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--pf-text-muted);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease, box-shadow 0.14s ease;
}

.page-orient-btn:hover {
  color: var(--pf-text);
}

.page-orient-btn.active {
  background: var(--pf-surface);
  color: var(--pf-accent);
  font-weight: 600;
  box-shadow: 0 1px 3px rgba(23, 32, 60, 0.12);
}

.page-orient-btn:focus-visible {
  outline: 2px solid var(--pf-accent);
  outline-offset: 1px;
}

.page-dim-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px;
}

.page-margin-grid {
  display: grid;
  grid-template-columns: repeat(4, minmax(0, 1fr));
  gap: 8px;
}

.page-dim-grid label,
.page-margin-grid label {
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 0;
}

.page-props-color-picker {
  display: flex;
  width: 100%;
}

.page-props-color-picker :deep(.color-trigger) {
  width: 100%;
  height: 30px;
  min-height: 30px;
  padding: 4px 8px 4px 5px;
  border-radius: 7px;
  font-size: 12px;
}

.page-props-done {
  min-width: 72px;
}

@media (max-width: 560px) {
  .page-props-paper-row {
    grid-template-columns: 1fr;
  }

  .page-margin-grid {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .page-props-control,
  .page-orient-btn {
    transition: none;
  }
}
</style>
