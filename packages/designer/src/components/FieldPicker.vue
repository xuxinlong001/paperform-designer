<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import type { FieldLibraryNode } from '../model/types'
import type { FieldLibraryTreeNode } from '../utils/fieldLibrary'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'

const props = withDefaults(
  defineProps<{
    modelValue?: number | ''
    tree: FieldLibraryTreeNode[]
    placeholder?: string
    ariaLabel?: string
    title?: string
    triggerTestId?: string
    panelTestId?: string
  }>(),
  {
    modelValue: '',
    placeholder: '选择字段',
    ariaLabel: '选择字段',
    title: '',
    triggerTestId: 'cell-field-picker',
    panelTestId: 'cell-field-picker-panel'
  }
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: number | ''): void
}>()

interface PickerRow {
  kind: 'group' | 'leaf'
  key: string
  depth: number
  nodeId: number
  name: string
  code?: string
  qe?: FieldLibraryNode
}

const triggerRef = ref<HTMLButtonElement | null>(null)
const panelRef = ref<HTMLElement | null>(null)
const searchRef = ref<HTMLInputElement | null>(null)
const open = ref(false)
const keyword = ref('')
const panelStyle = ref<Record<string, string>>({ left: '0px', top: '0px' })

const needle = computed(() => keyword.value.trim().toLowerCase())

const selectedLeaf = computed<FieldLibraryNode | null>(() => {
  if (props.modelValue === '' || props.modelValue == null) return null
  let found: FieldLibraryNode | null = null
  const walk = (nodes: FieldLibraryTreeNode[]) => {
    for (const node of nodes) {
      if (node.node.id === props.modelValue && node.children.length === 0) {
        found = node.node
        return
      }
      if (node.children.length > 0) walk(node.children)
      if (found) return
    }
  }
  walk(props.tree)
  return found
})

const triggerLabel = computed(() => {
  const leaf = selectedLeaf.value
  if (!leaf) return ''
  return `${(leaf.name ?? '').trim() || leaf.code}（${leaf.code}）`
})

const rows = computed<PickerRow[]>(() => {
  const list: PickerRow[] = []
  const kw = needle.value
  const visit = (node: FieldLibraryTreeNode, depth: number) => {
    if (node.children.length === 0) {
      const code = (node.node.code ?? '').trim()
      if (!code) return
      const name = (node.node.name ?? '').trim() || code
      if (kw && !name.toLowerCase().includes(kw) && !code.toLowerCase().includes(kw)) return
      list.push({
        kind: 'leaf',
        key: `leaf-${node.node.id}`,
        depth,
        nodeId: node.node.id,
        name,
        code,
        qe: node.node
      })
      return
    }
    const start = list.length
    const groupName = (node.node.name ?? '').trim() || (node.node.code ?? '').trim() || '分组'
    list.push({
      kind: 'group',
      key: `group-${node.node.id}`,
      depth,
      nodeId: node.node.id,
      name: groupName,
      code: (node.node.code ?? '').trim() || undefined
    })
    for (const child of node.children) visit(child, depth + 1)
    if (kw && list.length === start + 1) {
      list.splice(start, 1)
    }
  }
  for (const root of props.tree) visit(root, 0)
  return list
})

function positionPanel() {
  const trigger = triggerRef.value
  const panel = panelRef.value
  if (!trigger || !panel) return
  const rect = trigger.getBoundingClientRect()
  const panelWidth = panel.offsetWidth || 280
  const panelHeight = panel.offsetHeight || 320
  const margin = 8
  const left = Math.max(margin, Math.min(rect.left, window.innerWidth - panelWidth - margin))
  const below = rect.bottom + 4
  const top =
    below + panelHeight > window.innerHeight - margin
      ? Math.max(margin, rect.top - panelHeight - 4)
      : below
  panelStyle.value = { left: `${Math.round(left)}px`, top: `${Math.round(top)}px` }
}

function openPanel() {
  keyword.value = ''
  open.value = true
  nextTick(() => {
    positionPanel()
    searchRef.value?.focus()
  })
}

function closePanel() {
  if (!open.value) return
  open.value = false
  removeGlobalListeners()
}

function togglePanel() {
  if (open.value) closePanel()
  else openPanel()
}

function selectLeaf(qe: FieldLibraryNode) {
  emit('update:modelValue', qe.id)
  closePanel()
  triggerRef.value?.focus()
}

function onGlobalPointerDown(event: Event) {
  const path = typeof (event as PointerEvent).composedPath === 'function'
    ? (event as PointerEvent).composedPath()
    : []
  const target = event.target as Node | null
  if (
    (triggerRef.value && (path.includes(triggerRef.value) || triggerRef.value.contains(target))) ||
    (panelRef.value && (path.includes(panelRef.value) || panelRef.value.contains(target)))
  ) {
    return
  }
  closePanel()
}

function onGlobalKeyDown(event: KeyboardEvent) {
  if (event.key === 'Escape' && open.value) {
    event.stopPropagation()
    closePanel()
    triggerRef.value?.focus()
  }
}

function onScroll(event: Event) {
  const target = event.target
  if (panelRef.value && target instanceof Node && panelRef.value.contains(target)) return
  closePanel()
}

function addGlobalListeners() {
  document.addEventListener('pointerdown', onGlobalPointerDown, true)
  document.addEventListener('keydown', onGlobalKeyDown)
  window.addEventListener('scroll', onScroll, true)
  window.addEventListener('resize', closePanel)
}

function removeGlobalListeners() {
  document.removeEventListener('pointerdown', onGlobalPointerDown, true)
  document.removeEventListener('keydown', onGlobalKeyDown)
  window.removeEventListener('scroll', onScroll, true)
  window.removeEventListener('resize', closePanel)
}

watch(open, (value) => {
  if (value) addGlobalListeners()
  else removeGlobalListeners()
})

onBeforeUnmount(removeGlobalListeners)
</script>

<template>
  <div class="cell-field-picker">
    <PfTip :content="title || triggerLabel || placeholder">
      <button
        ref="triggerRef"
        type="button"
        class="pd-select picker-trigger"
        :class="{ 'is-placeholder': !triggerLabel }"
        role="combobox"
        aria-haspopup="listbox"
        :aria-expanded="open"
        :aria-label="ariaLabel"
        :data-testid="triggerTestId"
        @click="togglePanel"
      >
        <span class="picker-trigger-text">{{ triggerLabel || placeholder }}</span>
        <PfIcon :name="open ? 'chevronDown' : 'chevronRight'" :size="12" />
      </button>
    </PfTip>

    <Teleport to="body">
      <div
        v-if="open"
        ref="panelRef"
        class="cell-field-panel"
        role="dialog"
        aria-label="选择字段"
        :data-testid="panelTestId"
        :style="panelStyle"
        @pointerdown.stop
      >
        <div class="cell-field-search">
          <PfIcon name="search" :size="13" aria-hidden="true" />
          <input
            ref="searchRef"
            v-model="keyword"
            type="search"
            class="cell-field-search-input"
            placeholder="搜索字段名称或编码"
            aria-label="搜索字段"
            data-testid="cell-field-search"
          />
          <PfTip v-if="keyword" content="清空搜索">
            <button
              type="button"
              class="cell-field-clear"
              aria-label="清空搜索"
              @click="keyword = ''"
            >
              <PfIcon name="close" :size="12" />
            </button>
          </PfTip>
        </div>
        <div class="cell-field-list" role="listbox" aria-label="字段列表">
          <template v-for="row in rows" :key="row.key">
            <PfTip v-if="row.kind === 'group'" :content="row.name">
              <div
                class="cell-field-group"
                :style="{ paddingLeft: `${8 + row.depth * 10}px` }"
                :data-testid="`cell-field-group-${row.nodeId}`"
              >
                <span class="cell-field-group-name">{{ row.name }}</span>
              </div>
            </PfTip>
            <PfTip v-else :content="`${row.name}（${row.code}）`">
              <button
                type="button"
                class="cell-field-option"
                :class="{ 'is-selected': row.nodeId === modelValue }"
                :style="{ paddingLeft: `${12 + row.depth * 12}px` }"
                role="option"
                :aria-selected="row.nodeId === modelValue"
                :data-testid="`cell-field-option-${row.code}`"
                @click="row.qe && selectLeaf(row.qe)"
              >
                <span class="cell-field-option-name">{{ row.name }}</span>
                <small class="cell-field-option-code">{{ row.code }}</small>
                <PfIcon v-if="row.nodeId === modelValue" name="check" :size="12" />
              </button>
            </PfTip>
          </template>
          <div v-if="rows.length === 0" class="cell-field-empty">没有匹配的字段</div>
        </div>
      </div>
    </Teleport>
  </div>
</template>

<style scoped>
.cell-field-picker {
  position: relative;
  flex: 1;
  min-width: 0;
}

.picker-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  text-align: left;
  cursor: pointer;
}

.picker-trigger.is-placeholder .picker-trigger-text {
  color: var(--pf-text-muted, #8a94a6);
}

.picker-trigger-text {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-field-panel {
  position: fixed;
  z-index: 3000;
  width: 280px;
  max-height: 340px;
  display: flex;
  flex-direction: column;
  padding: 6px;
  border: 1px solid var(--pd-border, #d9dde6);
  border-radius: 8px;
  background: var(--pd-surface, #fff);
  box-shadow: 0 10px 28px rgba(23, 32, 60, 0.18);
  box-sizing: border-box;
}

.cell-field-search {
  display: flex;
  align-items: center;
  gap: 5px;
  padding: 4px 6px;
  border: 1px solid var(--pd-border-soft, #ebeef5);
  border-radius: 5px;
  color: var(--pf-text-muted, #8a94a6);
  flex: 0 0 auto;
}

.cell-field-search-input {
  flex: 1;
  min-width: 0;
  height: 22px;
  border: none;
  outline: none;
  background: transparent;
  color: var(--pf-text-primary, #303133);
  font-size: 12px;
}

.cell-field-clear {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 18px;
  height: 18px;
  padding: 0;
  border: none;
  border-radius: 3px;
  background: transparent;
  color: var(--pf-text-muted, #8a94a6);
  cursor: pointer;
}

.cell-field-clear:hover {
  background: var(--pd-bg, #f4f6fa);
}

.cell-field-list {
  margin-top: 5px;
  overflow-y: auto;
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.cell-field-group {
  display: flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border: none;
  border-radius: 4px;
  background: transparent;
  color: var(--pf-text-secondary, #606266);
  font-size: 11.5px;
  font-weight: 600;
  text-align: left;
  flex: 0 0 auto;
}

.cell-field-group-name {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-field-option {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 28px;
  padding: 2px 8px;
  border: 1px solid transparent;
  border-radius: 4px;
  background: transparent;
  color: var(--pf-text-primary, #303133);
  font-size: 12px;
  text-align: left;
  cursor: pointer;
  flex: 0 0 auto;
}

.cell-field-option:hover {
  background: #f0f5ff;
}

.cell-field-option.is-selected {
  border-color: var(--pd-accent, #165dff);
  background: #f0f5ff;
  color: var(--pd-accent, #165dff);
}

.cell-field-option-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.cell-field-option-code {
  flex: 0 0 auto;
  font-family: Consolas, monospace;
  font-size: 10.5px;
  color: var(--pf-text-muted, #8a94a6);
}

.cell-field-empty {
  padding: 14px 8px;
  text-align: center;
  font-size: 12px;
  color: var(--pf-text-muted, #8a94a6);
}
</style>
