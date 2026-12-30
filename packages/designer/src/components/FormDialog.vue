<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue'
import PfIcon from './PfIcon.vue'
import { pushOverlay } from '../utils/overlayStack'
import PfTip from './PfTip.vue'

const props = withDefaults(
  defineProps<{
    open: boolean
    title: string
    subtitle?: string
    width?: number | string
    busy?: boolean
    testid?: string
  }>(),
  { width: 520, busy: false }
)
const emit = defineEmits<{ (e: 'update:open', value: boolean): void; (e: 'close'): void }>()

function requestClose() {
  if (props.busy) return
  emit('update:open', false)
  emit('close')
}

let unregister: (() => void) | null = null
watch(
  () => props.open,
  (open) => {
    if (open) {
      if (!unregister) unregister = pushOverlay(() => requestClose())
    } else if (unregister) {
      unregister()
      unregister = null
    }
  },
  { immediate: true }
)
onBeforeUnmount(() => {
  unregister?.()
  unregister = null
})
</script>

<template>
  <Teleport to="body">
    <div v-if="open" class="dlg-mask" :data-testid="testid" @mousedown.self="requestClose">
      <div
        class="dlg-card"
        role="dialog"
        aria-modal="true"
        :aria-label="title"
        :style="{ width: typeof width === 'number' ? `${width}px` : width }"
      >
        <header class="dlg-head">
          <div class="dlg-titles">
            <strong>{{ title }}</strong>
            <span v-if="subtitle" class="dlg-sub">{{ subtitle }}</span>
          </div>
          <PfTip content="关闭" :trigger-disabled="busy">
            <button type="button" class="adm-btn icon" aria-label="关闭" :disabled="busy" @click="requestClose">
              <PfIcon name="close" :size="14" />
            </button>
          </PfTip>
        </header>
        <div class="dlg-body adm-scroll">
          <slot />
        </div>
        <footer v-if="$slots.footer" class="dlg-foot">
          <slot name="footer" />
        </footer>
      </div>
    </div>
  </Teleport>
</template>

<style scoped>
.dlg-mask {
  position: fixed;
  inset: 0;
  z-index: 4900;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 20px;
  background: rgba(15, 23, 42, 0.4);
}
.dlg-card {
  display: flex;
  flex-direction: column;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 40px);
  border-radius: 10px;
  background: #ffffff;
  box-shadow: var(--adm-shadow-pop);
  overflow: hidden;
}
.dlg-head {
  flex: 0 0 auto;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 11px 12px 10px 16px;
  border-bottom: 1px solid var(--pf-border-light);
}
.dlg-head :deep(.adm-btn.icon) {
  width: 26px;
  height: 26px;
}
.dlg-titles {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.dlg-titles strong {
  color: var(--pf-text);
  font-size: 14px;
  font-weight: 600;
}
.dlg-sub {
  color: var(--pf-text-muted);
  font-size: 11.5px;
}
.dlg-body {
  flex: 1;
  min-height: 80px;
  overflow: auto;
  padding: 14px 16px;
}
.dlg-foot {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
  padding: 10px 16px;
  border-top: 1px solid var(--pf-border-light);
  background: var(--pf-surface, #ffffff);
}
</style>
