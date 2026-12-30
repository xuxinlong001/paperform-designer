<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { ElMessage } from 'element-plus'
import { highlightJson } from '../utils/jsonCode'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'

const props = defineProps<{ templateJsonText: string }>()
const open = defineModel<boolean>('open', { required: true })
const jsonCopied = ref(false)
let jsonCopyTimer: number | undefined
const highlightedTemplateJson = computed(() => highlightJson(props.templateJsonText))

async function copyTemplateJson() {
  try {
    if (!navigator.clipboard) throw new Error('clipboard unavailable')
    await navigator.clipboard.writeText(props.templateJsonText)
    jsonCopied.value = true
    if (jsonCopyTimer) window.clearTimeout(jsonCopyTimer)
    jsonCopyTimer = window.setTimeout(() => {
      jsonCopied.value = false
    }, 1600)
  } catch {
    ElMessage.warning('复制失败，请手动选择 JSON 文本')
  }
}

onBeforeUnmount(() => {
  if (jsonCopyTimer) window.clearTimeout(jsonCopyTimer)
})
</script>

<template>
    <Teleport to="body">
      <div v-if="open" class="pf-json-mask" data-testid="json-dialog-mask" @click.self="open = false">
        <div class="pf-json-dialog" role="dialog" aria-modal="true" aria-label="模板 JSON" data-testid="json-dialog">
          <div class="pf-json-head">
            <span class="pf-json-title"><PfIcon name="code" :size="15" /><span>模板 JSON</span></span>
            <div class="pf-json-actions">
              <button type="button" class="pf-json-copy" data-testid="json-copy" @click="copyTemplateJson">{{ jsonCopied ? '已复制' : '复制 JSON' }}</button>
              <PfTip content="关闭">
                <button type="button" class="icon-btn small" aria-label="关闭" data-testid="json-close" @click="open = false">
                  <PfIcon name="close" :size="14" />
                </button>
              </PfTip>
            </div>
          </div>
          <div class="pf-json-body">
            <pre class="pf-json-code" data-testid="json-code" v-html="highlightedTemplateJson" />
          </div>
        </div>
      </div>
    </Teleport>
</template>

<style scoped>
.icon-btn {
  width: 28px;
  height: 28px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--pd-text, #2a2e37);
  cursor: pointer;
}

.icon-btn.small {
  width: 24px;
  height: 24px;
}

.icon-btn:hover:not(:disabled) {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.icon-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}
</style>
