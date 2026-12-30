<script setup lang="ts">
import { computed, watch } from 'vue'
import { useDesignerStore } from '../stores/designer'
import type { PageConfig } from '../model/types'
import { useDesignerPreview } from '../composables/useDesignerPreview'
import PrintPreviewPanel from './PrintPreviewPanel.vue'

const props = defineProps<{
  pageConfig: PageConfig
}>()

const open = defineModel<boolean>('open', { required: true })
const store = useDesignerStore()
const { mode, values, computedFields, setMode, updateField, resetValues, resetAll } =
  useDesignerPreview(store)

watch(
  open,
  (v) => {
    if (v) resetAll()
  },
  { immediate: true }
)

const subtitle = computed(
  () => `${props.pageConfig.widthMm} × ${props.pageConfig.heightMm} mm · ${store.doc?.name || '模板预览'}`
)
const printName = computed(() => store.doc?.name || store.template?.name || '表单')
const isFieldEditable = (name: string) => store.fieldsDef[name]?.editable !== false
</script>

<template>
    <Teleport to="body">
      <div v-if="open" class="pf-preview-mask" data-testid="preview-mask">
        <PrintPreviewPanel
          :elements="store.elements"
          :fields-def="store.fieldsDef"
          :page="pageConfig"
          :values="values"
          :subtitle="subtitle"
          :print-name="printName"
          :print-disabled="!store.doc"
          :mode="mode"
          :computed-fields="computedFields"
          :is-field-editable="isFieldEditable"
          :can-reset="true"
          :readonly="true"
          paper-label="模板预览"
          secondary-label="关闭"
          print-test-id="preview-print"
          secondary-test-id="preview-close"
          body-test-id="preview-body"
          role="dialog"
          aria-modal="true"
          aria-label="打印预览"
          data-testid="preview-panel"
          @secondary="open = false"
          @update:mode="setMode"
          @reset="resetValues"
          @update-field="updateField"
          @update-bound-field="updateField"
        />
      </div>
    </Teleport>
</template>
