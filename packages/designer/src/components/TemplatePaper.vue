<script setup lang="ts">
import { computed } from 'vue'
import type { FieldDef, FieldValue, PageConfig, TemplateElement } from '../model/types'
import { emptyFieldValue } from '../model/types'
import { dividerLineStyle, elementStyle } from '../utils/elementStyle'
import { getFieldWidget } from '../utils/fieldWidget'
import { normalizePageConfig } from '../utils/page'
import FieldControl from './FieldControl.vue'
import FieldPreview from './FieldPreview.vue'

const props = defineProps<{
  elements: TemplateElement[]
  fieldsDef: Record<string, FieldDef>
  page: Partial<PageConfig> & { widthMm: number; heightMm: number }
  values: Record<string, FieldValue>
  readonly?: boolean
  computedFields?: string[]
  isFieldEditable?: (fieldName: string) => boolean
  /** 书写页触发必填校验后仍为空的必填字段编码列表 */
  requiredMissing?: string[]
  paperLabel?: string
}>()

const emit = defineEmits<{
  (e: 'update-field', fieldName: string, value: FieldValue): void
  (e: 'update-bound-field', fieldName: string, value: FieldValue): void
}>()

function fieldDefFor(fieldName: string): FieldDef | undefined {
  return props.fieldsDef[fieldName]
}

function fieldValueFor(fieldName: string): FieldValue {
  const value = props.values[fieldName]
  if (value !== undefined) return value
  const def = props.fieldsDef[fieldName]
  return def ? emptyFieldValue(def) : ''
}

function isTableField(el: TemplateElement): boolean {
  if (el.type !== 'field') return false
  const def = props.fieldsDef[el.field]
  return Boolean(def && getFieldWidget(def) === 'table')
}

function canEdit(fieldName: string): boolean {
  if (props.readonly) return false
  return props.isFieldEditable ? props.isFieldEditable(fieldName) : true
}

function isComputed(fieldName: string): boolean {
  return Boolean(props.computedFields?.includes(fieldName))
}

const pageConfig = computed(() => normalizePageConfig(props.page))
</script>

<template>
  <div
    class="pf-paper"
    :style="{
      width: `${pageConfig.widthMm}mm`,
      height: `${pageConfig.heightMm}mm`,
      backgroundColor: pageConfig.background
    }"
    :aria-label="paperLabel || '表单'"
  >
    <template v-for="el in elements" :key="el.id">
      <div
        v-if="el.type === 'text'"
        class="pf-el pf-text-el"
        :class="{ 'pf-bordered': el.style?.bordered }"
        :style="elementStyle(el)"
        :data-testid="`paper-text-${el.id}`"
      >
        {{ el.text }}
      </div>
      <div
        v-else-if="el.type === 'divider'"
        class="pf-el pf-divider-el"
        :style="elementStyle(el)"
        :data-testid="`paper-divider-${el.id}`"
      >
        <span class="pf-divider-line" :style="dividerLineStyle(el.style)" />
      </div>
      <div
        v-else
        class="pf-el pf-field-el"
        :class="{ 'pf-bordered': el.style?.bordered, 'pf-table-el': isTableField(el) }"
        :style="elementStyle(el)"
        :data-testid="`paper-field-${el.field}`"
      >
        <template v-if="fieldDefFor(el.field)">
          <FieldPreview
            v-if="readonly"
            :field-name="el.field"
            :field-def="fieldDefFor(el.field)!"
            :value="fieldValueFor(el.field)"
            :element-style="el.style"
            :computed-field="isComputed(el.field)"
            :values="values"
            :fields-def="fieldsDef"
            :width-mm="el.w"
            :height-mm="el.h"
          />
          <FieldControl
            v-else
            :field-name="el.field"
            :field-def="fieldDefFor(el.field)!"
            :model-value="fieldValueFor(el.field)"
            :disabled="!canEdit(el.field)"
            :element-style="el.style"
            :computed-field="isComputed(el.field)"
            :required-missing="requiredMissing"
            :values="values"
            :fields-def="fieldsDef"
            :width-mm="el.w"
            :height-mm="el.h"
            @update:model-value="(value) => emit('update-field', el.field, value)"
            @update-bound-field="(name, value) => emit('update-bound-field', name, value)"
          />
        </template>
        <span v-else class="pf-missing-field">未知字段：{{ el.field }}</span>
      </div>
    </template>
  </div>
</template>
