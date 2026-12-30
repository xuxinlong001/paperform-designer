<script setup lang="ts">
import { computed } from 'vue'
import PfIcon from './PfIcon.vue'
import { useDesignerStore } from '../stores/designer'
import PfTip from './PfTip.vue'

defineEmits<{
  (e: 'json'): void
  (e: 'preview'): void
  (e: 'save'): void
  (e: 'reload'): void
  (e: 'page-props'): void
}>()

const props = withDefaults(defineProps<{ readonly?: boolean }>(), { readonly: false })

const store = useDesignerStore()
const canSave = computed(() => !props.readonly)
</script>

<template>
    <header class="designer-header no-print">
      <div class="header-left">
        <span class="toolbar-name">{{ store.doc?.name || store.template?.name || '表单模板' }}</span>
        <div class="header-tags">
          <span v-if="store.template" class="meta-tag version" data-testid="header-version">v{{ store.template.templateVersion }}</span>
          <span v-if="store.dirty" class="meta-tag dirty" data-testid="header-dirty">未保存</span>
        </div>
      </div>
      <div class="header-right">
        <div class="header-group">
          <PfTip content="放弃修改并重新加载模板" :trigger-disabled="store.loading">
            <button
              type="button"
              class="icon-btn"
              aria-label="重新加载模板"
              :disabled="store.loading"
              data-testid="header-reload"
              @click="$emit('reload')"
            >
              <PfIcon name="reload" :size="15" />
            </button>
          </PfTip>
          <PfTip content="查看模板 JSON">
            <button
              type="button"
              class="icon-btn"
              aria-label="查看模板 JSON"
              data-testid="header-json"
              @click="$emit('json')"
            >
              <PfIcon name="code" :size="15" />
            </button>
          </PfTip>
          <PfTip content="页面设置">
            <button
              type="button"
              class="icon-btn"
              aria-label="页面设置"
              data-testid="header-page-props"
              @click="$emit('page-props')"
            >
              <PfIcon name="props" :size="15" />
            </button>
          </PfTip>
        </div>
        <span class="header-sep" aria-hidden="true" />
        <div class="header-actions">
          <PfTip content="预览">
            <button
              type="button"
              class="preview-btn"
              aria-label="预览"
              data-testid="header-preview"
              @click="$emit('preview')"
            >
              <PfIcon name="preview" :size="14" />
              <span>预览</span>
            </button>
          </PfTip>
          <PfTip :content="canSave ? '保存模板' : '只读模式'" :trigger-disabled="store.loading || store.saving || !canSave">
            <button
              type="button"
              class="save-btn"
              aria-label="保存模板"
              :disabled="store.loading || store.saving || !canSave"
              data-testid="header-save"
              @click="$emit('save')"
            >
              <PfIcon name="save" :size="15" />
              <span>保存</span>
            </button>
          </PfTip>
        </div>
      </div>
    </header>
</template>

<style scoped>
.designer-header {
  flex: 0 0 auto;
  min-height: 38px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 4px 12px;
  background: var(--pd-surface, #fff);
  border-bottom: 1px solid var(--pd-border-soft, #ebeef5);
  box-sizing: border-box;
}

.header-left,
.header-right {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.header-tags {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  flex-wrap: nowrap;
}

.meta-tag {
  display: inline-flex;
  align-items: center;
  height: 18px;
  padding: 0 6px;
  border-radius: 4px;
  font-size: 11px;
  line-height: 18px;
  white-space: nowrap;
  border: 1px solid transparent;
}

.meta-tag.version {
  color: #166534;
  background: #ecfdf3;
  border-color: #a7f3c0;
}

.meta-tag.dirty {
  color: #7c4a03;
  background: #fffaeb;
  border-color: #fde68a;
}

.meta-tag.audit {
  color: #b42318;
  background: #fef3f2;
  border-color: #fecdca;
}

.toolbar-name {
  font-size: 13px;
  font-weight: 600;
  color: var(--pf-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 42vw;
}

.header-group {
  display: inline-flex;
  align-items: center;
  gap: 2px;
}

.header-sep {
  width: 1px;
  height: 18px;
  background: var(--pd-border-soft, #ebeef5);
  margin: 0 4px;
}

.icon-btn,
.icon-link {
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
  text-decoration: none;
  position: relative;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.icon-btn:hover:not(:disabled),
.icon-link:hover {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.icon-btn.small {
  width: 24px;
  height: 24px;
}

.icon-btn.primary {
  background: var(--pd-accent, #165dff);
  color: #fff;
}

.icon-btn.primary:hover:not(:disabled) {
  background: #2f6fe6;
}

.icon-btn.danger:hover:not(:disabled) {
  color: var(--pf-danger);
  background: rgba(229, 62, 62, 0.08);
}

.icon-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
}

.header-actions {
  display: inline-flex;
  align-items: center;
  gap: 5px;
}

.preview-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: 1px solid var(--pd-border, #d9dde6);
  border-radius: 6px;
  background: var(--pd-field-bg, #f4f6fa);
  color: var(--pd-text-muted, #5f6673);
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.preview-btn:hover:not(:disabled) {
  border-color: var(--pd-accent, #165dff);
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.06));
  color: var(--pd-accent, #165dff);
}

.preview-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.save-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 28px;
  padding: 0 11px;
  border: 1px solid var(--pd-accent, #165dff);
  border-radius: 6px;
  background: var(--pd-accent, #165dff);
  color: #ffffff;
  font: inherit;
  font-size: 12px;
  font-weight: 600;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.14s ease, border-color 0.14s ease;
}

.save-btn:hover:not(:disabled) {
  background: #2f6fe6;
  border-color: #2f6fe6;
}

.save-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}

.icon-btn:focus-visible,
.save-btn:focus-visible,
.preview-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}
</style>
