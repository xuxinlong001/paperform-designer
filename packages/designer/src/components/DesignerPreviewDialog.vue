<script setup lang="ts">
import { computed } from 'vue'
import { useDesignerStore } from '../stores/designer'
import type { FieldValue, PageConfig } from '../model/types'
import PrintPreviewPanel from './PrintPreviewPanel.vue'

const props = defineProps<{
  pageConfig: PageConfig
  previewValues: Record<string, FieldValue>
}>()

const open = defineModel<boolean>('open', { required: true })
const store = useDesignerStore()

const subtitle = computed(
  () => `${props.pageConfig.widthMm} × ${props.pageConfig.heightMm} mm · ${store.doc?.name || '模板预览'}`
)
const printName = computed(() => store.doc?.name || store.template?.name || '表单')
</script>

<template>
    <Teleport to="body">
      <div v-if="open" class="pf-preview-mask" data-testid="preview-mask">
        <PrintPreviewPanel
          :elements="store.elements"
          :fields-def="store.fieldsDef"
          :page="pageConfig"
          :values="previewValues"
          :subtitle="subtitle"
          :print-name="printName"
          :print-disabled="!store.doc"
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
        />
      </div>
    </Teleport>
</template>
