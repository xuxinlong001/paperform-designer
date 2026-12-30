<script setup lang="ts">
import { computed } from 'vue'
import type { ElementStyle, FieldDef, FieldValue } from '../model/types'
import { fieldControlStyle } from '../utils/elementStyle'
import { formatFieldDisplay, getFieldWidget } from '../utils/fieldWidget'
import CodeField from './CodeField.vue'
import TableField from './TableField.vue'
import {
  getCheckGroupOptions,
  isCheckGroupMultiple,
  visibleCheckGroupCodes
} from '../utils/checkGroup'

const props = defineProps<{
  fieldName: string
  fieldDef: FieldDef
  value: FieldValue
  elementStyle?: ElementStyle
  computedField?: boolean
  /** 仅设计画布使用：显示“单选/多选”组语义标记，避免被误读为独立复选框 */
  showGroupMode?: boolean
  values?: Record<string, FieldValue>
  fieldsDef?: Record<string, FieldDef>
  widthMm?: number
  heightMm?: number
}>()

const widget = computed(() => getFieldWidget(props.fieldDef))
const controlStyle = computed(() => fieldControlStyle(props.elementStyle))
const checked = computed(() =>
  widget.value === 'checkbox' ? props.value === '1' : props.value === true
)
const charChecked = computed(() => props.fieldDef.checkedChar || '☑')
const charUnchecked = computed(() => props.fieldDef.uncheckedChar || '☐')
const displayText = computed(() => {
  if (widget.value === 'text' || widget.value === 'textarea') {
    return typeof props.value === 'string' ? props.value : ''
  }
  return formatFieldDisplay(props.fieldDef, props.fieldName, props.value)
})
const accessibleName = computed(() => props.fieldDef.describe || props.fieldName)
const imageSrc = computed(() => {
  const raw = typeof props.value === 'string' ? props.value.trim() : ''
  return raw || props.fieldDef.src || ''
})
const imageStyle = computed<Record<string, string>>(() => ({
  objectFit: ['contain', 'cover', 'fill'].includes(props.fieldDef.fit || '') ? (props.fieldDef.fit as string) : 'contain'
}))

const options = computed(() => getCheckGroupOptions(props.fieldDef, props.fieldName))
const isMultiple = computed(() => isCheckGroupMultiple(props.fieldDef))
const selectedTokens = computed(() =>
  visibleCheckGroupCodes(props.fieldDef, typeof props.value === 'string' ? props.value : '')
)
</script>

<template>
  <div
    class="field-preview"
    :class="[{ 'is-computed': computedField }, `widget-${widget}`]"
    :style="controlStyle"
    :data-testid="`preview-field-${fieldName}`"
    :data-widget="widget"
  >
    <template v-if="widget === 'text' || widget === 'textarea'">
      <span class="preview-text" :class="{ 'is-multiline': widget === 'textarea' }">{{
        displayText
      }}</span>
    </template>

    <template v-else-if="widget === 'number' || widget === 'date' || widget === 'select'">
      <span class="preview-text">{{ displayText }}</span>
    </template>

    <template v-else-if="widget === 'table'">
      <TableField
        :field-name="fieldName"
        :field-def="fieldDef"
        :model-value="value"
        :values="values"
        :fields-def="fieldsDef"
        :width-mm="widthMm"
        :height-mm="heightMm"
        :element-style="elementStyle"
        readonly
      />
    </template>

    <template v-else-if="widget === 'image'">
      <img
        v-if="imageSrc"
        class="preview-image"
        :src="imageSrc"
        :alt="accessibleName"
        :style="imageStyle"
        draggable="false"
      />
      <svg v-else class="preview-image-placeholder" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <rect x="3" y="5" width="18" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.2" />
        <circle cx="8.5" cy="10" r="1.5" fill="currentColor" />
        <path d="M4 17l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.2" />
      </svg>
    </template>

    <template v-else-if="widget === 'barcode' || widget === 'qrcode'">
      <CodeField
        :kind="widget"
        :field-def="fieldDef"
        :field-name="fieldName"
        :value="typeof value === 'string' ? value : ''"
        :test-id="`preview-code-${fieldName}`"
      />
    </template>

    <template v-else-if="widget === 'check' || widget === 'checkbox'">
      <span class="preview-check" :aria-label="accessibleName">
        <span class="preview-char">{{ checked ? charChecked : charUnchecked }}</span>
        <span class="preview-check-text">{{ accessibleName }}</span>
      </span>
    </template>

    <template v-else>
      <span
        class="preview-group"
        :class="{ 'is-multiple': isMultiple }"
        role="group"
        :aria-label="`${accessibleName}（${isMultiple ? '多选' : '单选'}）`"
        :data-check-mode="isMultiple ? 'multiple' : 'single'"
      >
        <span v-if="showGroupMode" class="preview-group-mode">{{ isMultiple ? '多选' : '单选' }}</span>
        <span v-for="option in options" :key="option.code" class="preview-option">
          <span class="preview-char">{{
            selectedTokens.includes(option.code) ? charChecked : charUnchecked
          }}</span>
          <span>{{ option.label }}</span>
        </span>
      </span>
    </template>
  </div>
</template>

<style scoped>
.field-preview {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  min-width: 0;
  color: inherit;
  font: inherit;
  line-height: 1.25;
}

.field-preview.is-computed {
  background: #fffbe6;
}

.preview-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  width: 100%;
}

.preview-image {
  display: block;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
}

.preview-image-placeholder {
  display: block;
  margin: auto;
  color: #b3bac6;
}

.preview-text.is-multiline {
  white-space: pre-wrap;
  word-break: break-word;
  align-self: flex-start;
  line-height: 1.35;
  max-height: 100%;
  overflow: auto;
}

.preview-check,
.preview-option {
  display: inline-flex;
  align-items: center;
  gap: 0.35mm;
  white-space: nowrap;
}

.preview-group {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 1.6mm;
  overflow: hidden;
}

.preview-group-mode {
  flex: 0 0 auto;
  font-size: 8px;
  line-height: 1.2;
  padding: 0 2px;
  border-radius: 2px;
  color: #165dff;
  background: rgba(22, 93, 255, 0.1);
  white-space: nowrap;
}

.preview-group-mode + .preview-option {
  margin-left: -1mm;
}

.preview-char {
  line-height: 1;
  font-family: 'Segoe UI Symbol', 'Microsoft YaHei', SimSun, sans-serif;
}

.preview-check-text {
  overflow: hidden;
  text-overflow: ellipsis;
}
</style>
