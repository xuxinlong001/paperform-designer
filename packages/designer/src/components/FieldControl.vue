<script setup lang="ts">
import { computed, ref } from 'vue'
import type { ElementStyle, FieldDef, FieldValue } from '../model/types'
import { fieldControlStyle } from '../utils/elementStyle'
import { getFieldWidget, isPlainControlWidget, toDateInputValue } from '../utils/fieldWidget'
import {
  getCheckGroupOptions,
  isCheckGroupMultiple,
  toggleCheckGroupValue,
  visibleCheckGroupCodes
} from '../utils/checkGroup'
import CodeField from './CodeField.vue'
import TableField from './TableField.vue'
import PfTip from './PfTip.vue'

const props = defineProps<{
  fieldName: string
  fieldDef: FieldDef
  modelValue: FieldValue
  disabled: boolean
  computedField?: boolean
  /** 书写页触发必填校验后仍为空的必填字段编码列表 */
  requiredMissing?: string[]
  elementStyle?: ElementStyle
  values?: Record<string, FieldValue>
  fieldsDef?: Record<string, FieldDef>
  widthMm?: number
  heightMm?: number
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: FieldValue): void
  (e: 'update-bound-field', fieldName: string, value: FieldValue): void
}>()

const composing = ref(false)

const widget = computed(() => getFieldWidget(props.fieldDef))
const isPlainControl = computed(() => isPlainControlWidget(widget.value))
const controlStyle = computed(() => fieldControlStyle(props.elementStyle))
const inputAlign = computed(() => props.elementStyle?.textAlign ?? 'left')
const stringValue = computed(() => (typeof props.modelValue === 'string' ? props.modelValue : ''))
const checked = computed(() =>
  widget.value === 'checkbox' ? props.modelValue === '1' : props.modelValue === true
)
const charChecked = computed(() => props.fieldDef.checkedChar || '☑')
const charUnchecked = computed(() => props.fieldDef.uncheckedChar || '☐')

const options = computed(() => getCheckGroupOptions(props.fieldDef, props.fieldName))
const isMultiple = computed(() => isCheckGroupMultiple(props.fieldDef))
const selectedTokens = computed(() =>
  visibleCheckGroupCodes(props.fieldDef, typeof props.modelValue === 'string' ? props.modelValue : '')
)
const accessibleName = computed(() => props.fieldDef.describe || props.fieldName)
const groupAriaLabel = computed(
  () => `${accessibleName.value}（${isMultiple.value ? '多选' : '单选'}）`
)
const isRequired = computed(() => props.fieldDef.required === true && !isPlainControl.value)
const isRequiredMissing = computed(
  () => isRequired.value && !props.disabled && (props.requiredMissing?.includes(props.fieldName) ?? false)
)
const requiredAria = computed(() => (isRequired.value ? 'true' : undefined))
const placeholder = computed(() => (props.disabled ? '' : props.fieldDef.placeholder || ''))
const dateInputValue = computed(() => toDateInputValue(stringValue.value))
const imageSrc = computed(() => stringValue.value.trim() || props.fieldDef.src || '')
const imageStyle = computed<Record<string, string>>(() => ({
  objectFit: ['contain', 'cover', 'fill'].includes(props.fieldDef.fit || '') ? (props.fieldDef.fit as string) : 'contain'
}))
const numberStep = computed(() => {
  const precision =
    typeof props.fieldDef.numberPrecision === 'number' && Number.isFinite(props.fieldDef.numberPrecision)
      ? Math.min(6, Math.max(0, Math.round(props.fieldDef.numberPrecision)))
      : 0
  return precision > 0 ? String(Number((1 / 10 ** precision).toFixed(precision))) : '1'
})

function onTextInput(event: Event) {
  if (composing.value) return
  const target = event.target as HTMLInputElement | HTMLTextAreaElement
  emit('update:modelValue', target.value)
}

function onCompositionStart() {
  composing.value = true
}

function onCompositionEnd(event: CompositionEvent) {
  composing.value = false
  const target = event.target as HTMLInputElement | HTMLTextAreaElement
  emit('update:modelValue', target.value)
}

function onCheckChange(event: Event) {
  const target = event.target as HTMLInputElement
  emit('update:modelValue', widget.value === 'checkbox' ? (target.checked ? '1' : '0') : target.checked)
}

function onNumberInput(event: Event) {
  if (composing.value) return
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

function onNumberBlur(event: Event) {
  const target = event.target as HTMLInputElement
  const raw = target.value.trim()
  if (raw === '') return
  let value = Number(raw)
  if (!Number.isFinite(value)) return
  const min = Number(props.fieldDef.numberMin)
  const max = Number(props.fieldDef.numberMax)
  if (props.fieldDef.numberMin !== '' && props.fieldDef.numberMin != null && Number.isFinite(min)) {
    value = Math.max(min, value)
  }
  if (props.fieldDef.numberMax !== '' && props.fieldDef.numberMax != null && Number.isFinite(max)) {
    value = Math.min(max, value)
  }
  const precision =
    typeof props.fieldDef.numberPrecision === 'number' && Number.isFinite(props.fieldDef.numberPrecision)
      ? Math.min(6, Math.max(0, Math.round(props.fieldDef.numberPrecision)))
      : null
  const next = precision != null ? value.toFixed(precision) : String(value)
  target.value = next
  emit('update:modelValue', next)
}

function onDateChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

function onSelectChange(event: Event) {
  emit('update:modelValue', (event.target as HTMLSelectElement).value)
}

function toggleGroup(code: string) {
  if (props.disabled) return
  const current = typeof props.modelValue === 'string' ? props.modelValue : ''
  emit('update:modelValue', toggleCheckGroupValue(props.fieldDef, current, code))
}

function onCodeInput(event: Event) {
  if (composing.value) return
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}

function onCodeCompositionEnd(event: CompositionEvent) {
  composing.value = false
  emit('update:modelValue', (event.target as HTMLInputElement).value)
}
</script>

<template>
  <PfTip :content="computedField ? '该字段由触发事件规则自动更新' : fieldName">
    <div
      class="field-control"
      :class="[
        { 'is-disabled': disabled, 'is-computed': computedField, 'is-required': isRequired, 'is-required-missing': isRequiredMissing },
        `widget-${widget}`
      ]"
      :style="controlStyle"
      :data-testid="`field-${fieldName}`"
      :data-widget="widget"
      :data-required="isRequired ? 'true' : undefined"
    >
      <span v-if="isRequired" class="field-required-mark" aria-hidden="true">*</span>
      <template v-if="widget === 'text'">
        <input
          class="field-input"
          type="text"
          :value="stringValue"
          :disabled="disabled"
          :maxlength="fieldDef.maxLength"
          :aria-label="accessibleName"
            :aria-required="requiredAria"
          :placeholder="placeholder"
          :style="{ textAlign: inputAlign }"
          @input="onTextInput"
          @compositionstart="onCompositionStart"
          @compositionend="onCompositionEnd"
        />
      </template>

      <template v-else-if="widget === 'textarea'">
        <textarea
          class="field-input field-textarea"
          :value="stringValue"
          :disabled="disabled"
          :rows="fieldDef.rows || 3"
          :maxlength="fieldDef.maxLength"
          :aria-label="accessibleName"
            :aria-required="requiredAria"
          :placeholder="placeholder"
          :style="{ textAlign: inputAlign }"
          @input="onTextInput"
          @compositionstart="onCompositionStart"
          @compositionend="onCompositionEnd"
        />
      </template>

      <template v-else-if="widget === 'number'">
        <input
          class="field-input field-number"
          type="number"
          inputmode="decimal"
          :value="stringValue"
          :disabled="disabled"
          :min="fieldDef.numberMin === '' ? undefined : fieldDef.numberMin"
          :max="fieldDef.numberMax === '' ? undefined : fieldDef.numberMax"
          :step="numberStep"
          :aria-label="accessibleName"
            :aria-required="requiredAria"
          :placeholder="placeholder"
          :style="{ textAlign: inputAlign }"
          @input="onNumberInput"
          @blur="onNumberBlur"
        />
      </template>

      <template v-else-if="widget === 'date'">
        <PfTip block :content="fieldDef.dateFormat ? `日期格式：${fieldDef.dateFormat}` : undefined" :trigger-disabled="disabled">
          <input
            class="field-input field-date"
            type="date"
            :value="dateInputValue"
            :disabled="disabled"
            :aria-label="accessibleName"
            :aria-required="requiredAria"
            @input="onDateChange"
            @change="onDateChange"
          />
        </PfTip>
      </template>

      <template v-else-if="widget === 'select'">
        <select
          class="field-select"
          :value="stringValue"
          :disabled="disabled"
          :aria-label="accessibleName"
            :aria-required="requiredAria"
          @change="onSelectChange"
        >
          <option value="">{{ fieldDef.placeholder || '请选择' }}</option>
          <option v-for="option in options" :key="option.code" :value="option.code">
            {{ option.label }}
          </option>
        </select>
      </template>

      <template v-else-if="widget === 'table'">
        <TableField
          :field-name="fieldName"
          :field-def="fieldDef"
          :model-value="modelValue"
          :disabled="disabled"
          :required-missing="requiredMissing"
          :values="values"
          :fields-def="fieldsDef"
          :width-mm="widthMm"
          :height-mm="heightMm"
          :element-style="elementStyle"
          @update:model-value="(value) => emit('update:modelValue', value)"
          @update-bound-field="(name, value) => emit('update-bound-field', name, value)"
        />
      </template>

      <template v-else-if="widget === 'image'">
        <img
          v-if="imageSrc"
          class="field-image"
          :src="imageSrc"
          :alt="accessibleName"
          :style="imageStyle"
          draggable="false"
        />
        <svg v-else class="field-image-placeholder" viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
          <rect x="3" y="5" width="18" height="14" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.2" />
          <circle cx="8.5" cy="10" r="1.5" fill="currentColor" />
          <path d="M4 17l5-5 4 4 3-3 4 4" fill="none" stroke="currentColor" stroke-width="1.2" />
        </svg>
      </template>

      <template v-else-if="widget === 'barcode' || widget === 'qrcode'">
        <div class="code-control">
          <CodeField
            :kind="widget"
            :field-def="fieldDef"
            :field-name="fieldName"
            :value="stringValue"
            :test-id="`code-${fieldName}`"
          />
          <input
            v-if="!disabled && !isPlainControl"
            class="field-input code-input"
            type="text"
            :value="stringValue"
            :aria-label="accessibleName"
            :aria-required="requiredAria"
            :placeholder="fieldDef.placeholder || (widget === 'barcode' ? '码值' : '二维码内容')"
            @input="onCodeInput"
            @compositionstart="onCompositionStart"
            @compositionend="onCodeCompositionEnd"
          />
        </div>
      </template>

      <template v-else-if="widget === 'check' || widget === 'checkbox'">
        <label class="check-control" :class="{ disabled }">
          <input
            type="checkbox"
            :checked="checked"
            :disabled="disabled"
            :aria-label="accessibleName"
            :aria-required="requiredAria"
            @change="onCheckChange"
          />
          <span class="check-char">{{ checked ? charChecked : charUnchecked }}</span>
          <span class="check-text">{{ accessibleName }}</span>
        </label>
      </template>

      <template v-else>
        <div
          class="check-group"
          :class="{ 'is-multiple': isMultiple }"
          :role="isMultiple ? 'group' : 'radiogroup'"
          :aria-label="groupAriaLabel"
            :aria-required="requiredAria"
          :data-check-mode="isMultiple ? 'multiple' : 'single'"
        >
          <button
            v-for="option in options"
            :key="option.code"
            type="button"
            class="check-group-option"
            :class="{ selected: selectedTokens.includes(option.code), disabled }"
            :disabled="disabled"
            :role="isMultiple ? 'checkbox' : 'radio'"
            :aria-checked="selectedTokens.includes(option.code)"
            :aria-pressed="selectedTokens.includes(option.code)"
            :aria-label="`${accessibleName}：${option.label}`"
            :data-testid="`${fieldName}-option-${option.code}`"
            @click="toggleGroup(option.code)"
          >
            <span class="check-char">{{
              selectedTokens.includes(option.code) ? charChecked : charUnchecked
            }}</span>
            <span>{{ option.label }}</span>
          </button>
        </div>
      </template>
    </div>
  </PfTip>
</template>

<style scoped>
.field-control {
  position: relative;
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  min-width: 0;
  border: 1px solid transparent;
  border-radius: 2px;
  box-sizing: border-box;
  color: inherit;
  font: inherit;
}

.field-control.is-computed {
  background: transparent;
  border-color: transparent;
}

.field-control.is-disabled {
  cursor: not-allowed;
}

.field-control :deep(.pf-tip-anchor) {
  width: 100%;
  height: 100%;
}

.field-required-mark {
  position: absolute;
  top: -1px;
  right: 1px;
  z-index: 2;
  color: #f53f3f;
  font-size: 10px;
  line-height: 1;
  pointer-events: none;
}

.field-control.is-required-missing {
  border-color: #f53f3f !important;
  background: rgba(245, 63, 63, 0.06);
}

.field-image {
  display: block;
  width: 100%;
  height: 100%;
  max-width: 100%;
  max-height: 100%;
}

.field-image-placeholder {
  display: block;
  margin: auto;
  color: #b3bac6;
}

.code-control {
  width: 100%;
  height: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: stretch;
  justify-content: center;
  gap: 1px;
}

.code-control .code-field {
  flex: 1 1 auto;
  min-height: 0;
}

.code-control .code-input {
  flex: 0 0 auto;
  height: auto;
  font-size: 8pt;
  line-height: 1.2;
  text-align: center;
  border-bottom: 1px solid rgba(0, 0, 0, 0.18);
}

.field-input {
  width: 100%;
  height: 100%;
  min-width: 0;
  border: none;
  border-bottom: 0.25mm solid transparent;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  padding: 0;
  box-sizing: border-box;
}

.field-textarea {
  resize: none;
  padding: 2px 3px;
  line-height: 1.35;
  overflow: auto;
}

.field-number,
.field-date {
  font-variant-numeric: tabular-nums;
}

.field-select {
  width: 100%;
  height: 100%;
  min-width: 0;
  border: none;
  border-bottom: 0.25mm solid transparent;
  outline: none;
  background: transparent;
  color: inherit;
  font: inherit;
  padding: 0 2px;
  box-sizing: border-box;
  cursor: pointer;
}

.field-select:disabled {
  cursor: not-allowed;
  opacity: 1;
  -webkit-text-fill-color: currentColor;
}

.field-input:hover:not(:disabled),
.field-select:hover:not(:disabled) {
  border-bottom-color: #b3d8ff;
  background: rgba(64, 158, 255, 0.04);
}

.field-input:focus,
.field-select:focus {
  background: var(--pf-accent-soft);
  border-bottom-color: #1d7dd8;
}

.field-input:disabled {
  color: inherit;
  border-bottom-color: transparent;
  background: transparent;
  cursor: default;
  -webkit-text-fill-color: currentColor;
  opacity: 1;
}

.field-input::placeholder {
  color: #6b7280;
  opacity: 1;
}

.check-control {
  display: inline-flex;
  align-items: center;
  gap: 0.35mm;
  cursor: pointer;
  user-select: none;
  color: inherit;
  font: inherit;
  white-space: nowrap;
  max-width: 100%;
}

.check-control input[type='checkbox'] {
  position: absolute;
  opacity: 0;
  width: 1px;
  height: 1px;
  margin: 0;
}

.check-control:focus-within .check-char {
  outline: 2px solid var(--pf-accent);
  outline-offset: 1px;
}

.check-control.disabled {
  cursor: not-allowed;
}

.check-char {
  line-height: 1;
  color: inherit;
  flex: 0 0 auto;
  font-family: 'Segoe UI Symbol', 'Microsoft YaHei', SimSun, sans-serif;
}

.check-text {
  color: inherit;
  overflow: hidden;
  text-overflow: ellipsis;
}

.check-group {
  display: flex;
  flex-wrap: nowrap;
  align-items: center;
  gap: 1.6mm;
  height: 100%;
  overflow: hidden;
  color: inherit;
  font: inherit;
}

.check-group-option {
  display: inline-flex;
  align-items: center;
  gap: 0.35mm;
  padding: 0.1mm 0.2mm;
  border: 1px solid transparent;
  border-radius: 3px;
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
  white-space: nowrap;
  line-height: 1;
}

.check-group-option:hover:not(:disabled) {
  background: var(--pf-accent-soft);
  border-color: #b3d8ff;
}

.check-group-option.selected {
  color: inherit;
}

.check-group-option:focus-visible {
  outline: 2px solid var(--pf-accent);
  outline-offset: 1px;
}

.check-group-option.disabled {
  cursor: not-allowed;
  color: inherit;
}
</style>
