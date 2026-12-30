<script setup lang="ts">
import { computed, ref } from 'vue'
import { ElMessage } from 'element-plus'
import type { FieldDef, FieldValue, PageConfig, TemplateElement } from '../model/types'
import { printPaper } from '../utils/print'
import TemplatePaper from './TemplatePaper.vue'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'

const props = withDefaults(
  defineProps<{
    elements: TemplateElement[]
    fieldsDef: Record<string, FieldDef>
    page: PageConfig
    values: Record<string, FieldValue>
    subtitle: string
    paperLabel?: string
    printName?: string
    readonly?: boolean
    loading?: boolean
    error?: string
    printDisabled?: boolean
    secondaryLabel: string
    printTestId: string
    secondaryTestId: string
    bodyTestId: string
    mode?: 'readonly' | 'edit'
    computedFields?: string[]
    isFieldEditable?: (fieldName: string) => boolean
    canReset?: boolean
  }>(),
  {
    paperLabel: '表单',
    printName: '表单',
    readonly: true,
    loading: false,
    error: '',
    printDisabled: false
  }
)

const emit = defineEmits<{
  (e: 'secondary'): void
  (e: 'update-field', fieldName: string, value: FieldValue): void
  (e: 'update-bound-field', fieldName: string, value: FieldValue): void
  (e: 'update:mode', mode: 'readonly' | 'edit'): void
  (e: 'reset'): void
}>()

const bodyRef = ref<HTMLElement | null>(null)
const effectiveReadonly = computed(() => props.readonly && props.mode !== 'edit')

function handlePrint() {
  if (props.loading || props.error || props.printDisabled) {
    ElMessage.warning('暂无可打印的预览内容')
    return
  }
  const paper = bodyRef.value?.querySelector('.pf-paper')
  if (!paper) {
    ElMessage.warning('暂无可打印的预览内容')
    return
  }
  printPaper(paper, props.page, props.printName || '表单')
  ElMessage.success('已打开打印窗口')
}

defineExpose({ print: handlePrint })
</script>

<template>
  <div class="pf-preview-panel">
    <div class="pf-preview-head">
      <span class="pf-preview-title">打印预览</span>
      <span class="pf-preview-subtitle" data-testid="print-subtitle">{{ subtitle }}</span>
      <div class="pf-preview-actions">
        <div v-if="mode" class="pf-preview-segmented" role="group" aria-label="预览模式">
          <PfTip content="只读模式：仅查看">
            <button
              type="button"
              class="pf-preview-seg-btn"
              :class="{ active: mode === 'readonly' }"
              :aria-pressed="mode === 'readonly'"
              data-testid="preview-mode-readonly"
              @click="emit('update:mode', 'readonly')"
            >
              <PfIcon name="eye" :size="13" />
              <span>只读</span>
            </button>
          </PfTip>
          <PfTip content="书写模式：试填并运行规则，关闭后不保存">
            <button
              type="button"
              class="pf-preview-seg-btn"
              :class="{ active: mode === 'edit' }"
              :aria-pressed="mode === 'edit'"
              data-testid="preview-mode-edit"
              @click="emit('update:mode', 'edit')"
            >
              <PfIcon name="write" :size="13" />
              <span>书写</span>
            </button>
          </PfTip>
        </div>
        <button
          v-if="mode === 'edit' && canReset"
          type="button"
          class="pf-preview-btn ghost"
          data-testid="preview-reset"
          @click="emit('reset')"
        >
          重置
        </button>
        <button
          type="button"
          class="pf-preview-btn"
          :data-testid="printTestId"
          :disabled="printDisabled || loading || Boolean(error)"
          @click="handlePrint"
        >
          打印
        </button>
        <button
          type="button"
          class="pf-preview-btn ghost"
          :data-testid="secondaryTestId"
          @click="emit('secondary')"
        >
          {{ secondaryLabel }}
        </button>
      </div>
    </div>

    <div v-if="error" class="print-state is-error" data-testid="print-error">
      {{ error }}
    </div>
    <div v-else-if="loading" class="print-state" data-testid="print-loading">
      加载中…
    </div>
    <div v-else ref="bodyRef" class="pf-preview-body" :data-testid="bodyTestId">
      <TemplatePaper
        :elements="elements"
        :fields-def="fieldsDef"
        :page="page"
        :values="values"
        :readonly="effectiveReadonly"
        :computed-fields="computedFields"
        :is-field-editable="isFieldEditable"
        :paper-label="paperLabel"
        @update-field="(name, value) => emit('update-field', name, value)"
        @update-bound-field="(name, value) => emit('update-bound-field', name, value)"
      />
    </div>
  </div>
</template>

<style scoped>
.print-state {
  flex: 0 0 auto;
  padding: 24px 16px;
  text-align: center;
  font-size: 13px;
  color: #606266;
}

.print-state.is-error {
  color: #e53e3e;
}
</style>
