<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { useDesignerStore } from '../stores/designer'
import type { FieldControlPresetKind } from '../utils/fieldWidget'
import type { FieldTreeRow, FieldHitSegment } from '../composables/useDesignerFields'
import type { LayerRow } from '../composables/useDesignerLayers'
import {
  FIELD_CONTROL_PRESETS,
  PLAIN_CONTROL_PRESETS
} from '../utils/fieldWidget'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'
import TruncateTip from './TruncateTip.vue'

interface MaterialPayload {
  kind: 'text' | 'library' | 'control' | 'divider' | 'module'
  field?: string
  nodeId?: number
  controlKind?: FieldControlPresetKind
  variant?: 'text' | 'title' | 'section'
  module?: 'commonHeader'
}

defineProps<{
  fieldTreeRows: FieldTreeRow[]
  layerRows: LayerRow[]
  fieldLiveText: string
  activeDrag: MaterialPayload | null
  selectedCellField: string | null
  moduleDragStart: (event: DragEvent) => void
  controlDragStart: (event: DragEvent, kind: FieldControlPresetKind) => void
  dividerDragStart: (event: DragEvent) => void
  textDragStart: (event: DragEvent, variant: 'text' | 'title' | 'section') => void
  materialDragEnd: () => void
  fieldTreeDragStart: (event: DragEvent, row: FieldTreeRow) => void
  fieldTreeClick: (row: FieldTreeRow) => void
  fieldTreeKeydown: (event: KeyboardEvent, row: FieldTreeRow) => void
  selectLayer: (id: string) => void
  selectLayerField: (elementId: string, fieldName: string) => void
}>()

const collapsed = defineModel<boolean>('collapsed', { required: true })
const activeTab = defineModel<'controls' | 'fields' | 'layers'>('tab', { required: true })
const keyword = defineModel<string>('keyword', { required: true })
const store = useDesignerStore()
const materialSearchRef = ref<HTMLInputElement | null>(null)

const materialTabs = [
  { key: 'controls' as const, label: '控件', short: '控件', icon: 'controls', testid: 'material-tab-controls' },
  { key: 'fields' as const, label: '字段', short: '字段', icon: 'fields', testid: 'material-tab-fields' },
  { key: 'layers' as const, label: '图层', short: '图层', icon: 'layers', testid: 'material-tab-layers' }
]

const layoutMaterials = [
  { key: 'text', testid: 'material-text-label', label: '静态文本', icon: 'staticText' },
  { key: 'title', testid: 'material-text-title', label: '标题', icon: 'title' },
  { key: 'section', testid: 'material-text-section', label: '分组标题', icon: 'sectionTitle' },
  { key: 'divider', testid: 'material-control-divider', label: '分割线', icon: 'divider' }
] as const

const materialNeedle = computed(() => keyword.value.trim().toLowerCase())

function openMaterialTab(tab: 'controls' | 'fields' | 'layers') {
  activeTab.value = tab
  collapsed.value = false
}

function clearMaterialSearch() {
  keyword.value = ''
  nextTick(() => materialSearchRef.value?.focus())
}

function splitFieldHit(text: string): FieldHitSegment[] {
  const raw = text ?? ''
  const needle = materialNeedle.value
  if (!needle || !raw) return [{ text: raw, hit: false }]
  const lower = raw.toLowerCase()
  const segments: FieldHitSegment[] = []
  let from = 0
  let index = lower.indexOf(needle, from)
  if (index < 0) return [{ text: raw, hit: false }]
  while (index >= 0) {
    if (index > from) segments.push({ text: raw.slice(from, index), hit: false })
    segments.push({ text: raw.slice(index, index + needle.length), hit: true })
    from = index + needle.length
    index = lower.indexOf(needle, from)
  }
  if (from < raw.length) segments.push({ text: raw.slice(from), hit: false })
  return segments
}

function layerSubtitle(row: LayerRow): string {
  return `${row.kindLabel}${row.fieldName && row.fieldName !== row.label ? ` · ${row.fieldName}` : ''}`
}
</script>

<template>
      <aside class="material-panel" :class="{ collapsed: collapsed }" aria-label="素材台">
        <template v-if="collapsed">
          <PfTip content="展开素材台">
            <button type="button" class="rail-btn" aria-label="展开素材台" data-testid="toggle-material-panel" @click="collapsed = false">
              <PfIcon name="chevronsRight" :size="15" />
            </button>
          </PfTip>
          <div class="rail-list" role="tablist" aria-label="素材台快捷入口" aria-orientation="vertical">
            <PfTip v-for="tab in materialTabs" :key="tab.key" :content="tab.label">
              <button
                type="button"
                class="rail-tab"
                role="tab"
                :aria-selected="activeTab === tab.key"
                :class="{ on: activeTab === tab.key }"
                :aria-label="`打开${tab.label}页签`"
                :data-testid="`rail-material-${tab.key}`"
                @click="openMaterialTab(tab.key)"
              >
                <PfIcon :name="tab.icon" :size="16" />
                <span class="rail-tab-label">{{ tab.short }}</span>
              </button>
            </PfTip>
          </div>
        </template>
        <template v-else>
          <div class="panel-header">
            <span class="panel-title">素材台</span>
            <PfTip content="收起素材台">
              <button type="button" class="icon-btn small" aria-label="收起素材台" data-testid="toggle-material-panel" @click="collapsed = true">
                <PfIcon name="chevronsLeft" :size="14" />
              </button>
            </PfTip>
          </div>
          <div class="pd-tab-bar material-tabs" role="tablist" aria-label="素材台页签">
            <button
              v-for="tab in materialTabs"
              :key="tab.key"
              type="button"
              class="pd-tab"
              role="tab"
              :aria-selected="activeTab === tab.key"
              :class="{ active: activeTab === tab.key }"
              :data-testid="tab.testid"
              @click="activeTab = tab.key"
            >
              {{ tab.label }}
            </button>
          </div>
          <div class="material-scroll">
            <template v-if="activeTab === 'controls'">
              <div class="material-group">
                <div class="material-group-head" data-testid="material-group-common">
                  <span>通用控件</span>
                </div>
                <div class="material-control-grid" data-testid="material-modules">
                  <div
                    class="material-card material-control-card material-module-card"
                    role="button"
                    tabindex="0"
                    draggable="true"
                    :aria-label="store.commonHeaderModule ? '基础表头（已保存版本），拖到画布插入' : '基础表头（内置默认），拖到画布插入'"
                    :data-module-source="store.commonHeaderModule ? 'saved' : 'default'"
                    data-testid="material-module-common-header"
                    :class="{ 'is-dragging': activeDrag?.kind === 'module' }"
                    @dragstart="moduleDragStart"
                    @dragend="materialDragEnd"
                  >
                    <span class="material-icon" aria-hidden="true"><PfIcon name="module" :size="16" /></span>
                    <span class="material-card-body"><strong>基础表头</strong></span>
                  </div>
                </div>
              </div>
              <div class="material-group">
                <div class="material-group-head" data-testid="material-group-bindable">
                  <span>字段控件</span>
                </div>
                <div id="material-group-bindable-panel" class="material-control-grid" data-testid="material-controls">
                  <div
                    v-for="preset in FIELD_CONTROL_PRESETS"
                    :key="preset.kind"
                    class="material-card material-control-card"
                    role="button"
                    tabindex="0"
                    draggable="true"
                    :class="{ 'is-dragging': activeDrag?.kind === 'control' && activeDrag?.controlKind === preset.kind }"
                    :data-testid="`material-control-${preset.kind}`"
                    :aria-label="`${preset.label}（拖到画布放置）`"
                    @dragstart="controlDragStart($event, preset.kind)"
                    @dragend="materialDragEnd"
                  >
                    <span class="material-icon" aria-hidden="true"><PfIcon :name="preset.icon" :size="16" /></span>
                    <span class="material-card-body"><strong>{{ preset.label }}</strong></span>
                  </div>
                </div>
              </div>
              <div class="material-group">
                <div class="material-group-head" data-testid="material-group-display">
                  <span>普通控件</span>
                </div>
                <div id="material-group-display-panel" class="material-control-grid" data-testid="material-layout-controls">
                  <div
                    v-for="item in layoutMaterials"
                    :key="item.key"
                    class="material-card material-control-card"
                    role="button"
                    tabindex="0"
                    draggable="true"
                    :class="{ 'is-dragging': activeDrag?.kind === (item.key === 'divider' ? 'divider' : 'text') && (item.key === 'divider' || activeDrag?.variant === item.key) }"
                    :data-testid="item.testid"
                    :aria-label="`${item.label}（拖到画布放置）`"
                    @dragstart="item.key === 'divider' ? dividerDragStart($event) : textDragStart($event, item.key)"
                    @dragend="materialDragEnd"
                  >
                    <span class="material-icon" aria-hidden="true"><PfIcon :name="item.icon" :size="16" /></span>
                    <span class="material-card-body"><strong>{{ item.label }}</strong></span>
                  </div>
                  <div
                    v-for="preset in PLAIN_CONTROL_PRESETS"
                    :key="preset.kind"
                    class="material-card material-control-card"
                    role="button"
                    tabindex="0"
                    draggable="true"
                    :class="{ 'is-dragging': activeDrag?.kind === 'control' && activeDrag?.controlKind === preset.kind }"
                    :data-testid="`material-control-${preset.kind}`"
                    :aria-label="`${preset.label}（拖到画布放置）`"
                    @dragstart="controlDragStart($event, preset.kind)"
                    @dragend="materialDragEnd"
                  >
                    <span class="material-icon" aria-hidden="true"><PfIcon :name="preset.icon" :size="16" /></span>
                    <span class="material-card-body"><strong>{{ preset.label }}</strong></span>
                  </div>
                </div>
              </div>
            </template>

            <template v-else-if="activeTab === 'fields'">
              <div class="field-pane">
                <div class="material-search">
                  <PfIcon class="material-search-icon" name="search" :size="13" aria-hidden="true" />
                  <input
                    ref="materialSearchRef"
                    v-model="keyword"
                    class="pd-input material-search-input"
                    type="search"
                    placeholder="搜索字段"
                    aria-label="搜索字段"
                    aria-controls="material-field-list"
                    data-testid="material-search"
                  />
                  <PfTip v-if="keyword" content="清空搜索">
                    <button
                      type="button"
                      class="material-search-clear"
                      aria-label="清空搜索"
                      @click="clearMaterialSearch"
                    >
                      <PfIcon name="close" :size="12" />
                    </button>
                  </PfTip>
                </div>
                <div
                  id="material-field-list"
                  class="material-field-list"
                  data-testid="material-fields"
                  :aria-busy="store.fieldLibraryLoading ? 'true' : undefined"
                >
                  <template v-if="store.fieldLibraryLoading">
                    <div
                      v-for="n in 3"
                      :key="`field-skeleton-${n}`"
                      class="field-skeleton-row"
                      aria-hidden="true"
                    >
                      <span class="field-skeleton-line field-skeleton-line-main"></span>
                      <span class="field-skeleton-line field-skeleton-line-sub"></span>
                    </div>
                  </template>
                  <template v-else>
                    <template v-for="row in fieldTreeRows" :key="row.key">
                      <div
                        v-if="row.kind === 'group'"
                        class="field-tree-group"
                        :class="{ 'is-shared': row.shared }"
                        :style="{ paddingLeft: `${2 + Math.min(row.depth, 3) * 10}px` }"
                        :data-testid="`field-group-${row.nodeId}`"
                      >
                        <TruncateTip :content="row.name">
                          <span class="field-tree-group-name">{{ row.name }}</span>
                        </TruncateTip>
                      </div>
                      <div
                        v-else
                        class="material-field-card"
                        :class="[
                          row.bound ? 'is-bound' : 'is-unbound',
                          {
                            'is-dragging':
                              activeDrag?.kind === 'library' && activeDrag?.nodeId === row.nodeId
                          }
                        ]"
                        :style="{ marginLeft: `${Math.min(row.depth, 3) * 10}px` }"
                        role="button"
                        tabindex="0"
                        draggable="true"
                        :data-testid="`material-field-${row.code}`"
                        :data-bound="row.bound ? 'true' : 'false'"
                        :aria-label="`${row.name}（${row.code}），${row.bound ? '已绑定' : '未绑定'}`"
                        @dragstart="fieldTreeDragStart($event, row)"
                        @dragend="materialDragEnd"
                        @click="fieldTreeClick(row)"
                        @keydown="fieldTreeKeydown($event, row)"
                      >
                        <span class="material-icon" aria-hidden="true">
                          <PfIcon :name="row.icon || 'fields'" :size="16" />
                        </span>
                        <span class="material-field-info">
                          <TruncateTip :content="row.name">
                            <strong
                              ><template v-for="(seg, segIndex) in splitFieldHit(row.name)" :key="`name-${segIndex}`"
                                ><span v-if="seg.hit" class="is-hit">{{ seg.text }}</span
                                ><template v-else>{{ seg.text }}</template></template
                              ></strong
                            >
                          </TruncateTip>
                          <TruncateTip :content="row.code">
                            <small
                              ><template
                                v-for="(seg, segIndex) in splitFieldHit(row.code || '')"
                                :key="`code-${segIndex}`"
                                ><span v-if="seg.hit" class="is-hit">{{ seg.text }}</span
                                ><template v-else>{{ seg.text }}</template></template
                              ></small
                            >
                          </TruncateTip>
                        </span>
                        <span
                          class="field-state"
                          :class="row.bound ? 'is-bound' : 'is-unbound'"
                          aria-hidden="true"
                        >
                          <PfIcon :name="row.bound ? 'link' : 'unlink'" :size="12" />
                          <span class="field-bind-badge">{{ row.bound ? '已绑定' : '未绑定' }}</span>
                        </span>
                      </div>
                    </template>
                    <div v-if="fieldTreeRows.length === 0 && !store.fieldLibraryError" class="field-empty">
                      <template v-if="materialNeedle"
                        >没有匹配「{{ keyword.trim() }}」的字段<button
                          type="button"
                          class="link-btn"
                          @click="clearMaterialSearch"
                        >
                          清空搜索
                        </button></template
                      ><template v-else>暂无可用字段</template>
                    </div>
                  </template>
                </div>
                <div
                  v-if="store.fieldLibraryError"
                  class="field-error panel-state is-error"
                  role="alert"
                >
                  <TruncateTip :content="store.fieldLibraryError">
                    <span class="field-error-text">{{ store.fieldLibraryError }}</span>
                  </TruncateTip>
                  <button type="button" class="link-btn" @click="store.loadFieldLibrary()">重试</button>
                </div>
                <div class="sr-only" role="status" aria-live="polite">{{ fieldLiveText }}</div>
              </div>
            </template>

            <template v-else>
              <div class="layer-list" data-testid="material-layers">
                <div
                  v-for="row in layerRows"
                  :key="row.id"
                  class="layer-card"
                  :class="{ selected: row.selected }"
                  :data-testid="`layer-row-${row.id}`"
                  :data-bindable="row.bindable ? 'true' : 'false'"
                >
                  <div class="layer-main">
                    <button
                      type="button"
                      class="layer-select"
                      :aria-label="`选择 ${row.label}`"
                      @click="selectLayer(row.id)"
                    >
                      <span class="material-icon" aria-hidden="true"><PfIcon :name="row.icon" :size="16" /></span>
                      <span class="layer-text">
                        <TruncateTip :content="row.label">
                          <strong>{{ row.label }}</strong>
                        </TruncateTip>
                        <TruncateTip :content="layerSubtitle(row)">
                          <small>{{ layerSubtitle(row) }}</small>
                        </TruncateTip>
                      </span>
                    </button>
                    <span
                      v-if="row.bindable"
                      class="layer-bound"
                      :class="row.bound ? 'is-bound' : 'is-unbound'"
                    >
                      <PfIcon :name="row.bound ? 'link' : 'unlink'" :size="12" />
                    </span>
                  </div>
                  <div v-if="row.children.length" class="layer-children">
                    <button
                      v-for="child in row.children"
                      :key="child.fieldName"
                      type="button"
                      class="layer-child"
                      :class="[
                        child.bound ? 'is-bound' : 'is-unbound',
                        { selected: store.selectedId === row.id && selectedCellField === child.fieldName }
                      ]"
                      :aria-label="`编辑字段 ${child.label}（${child.fieldName}）`"
                      :data-testid="`layer-child-${row.id}-${child.fieldName}`"
                      @click.stop="selectLayerField(row.id, child.fieldName)"
                    >
                      <span class="child-link" aria-hidden="true">
                        <PfIcon :name="child.bound ? 'link' : 'unlink'" :size="11" />
                      </span>
                      <TruncateTip :content="child.label">
                        <span class="layer-child-label">{{ child.label }}</span>
                      </TruncateTip>
                      <small>{{ child.fieldName }}</small>
                    </button>
                  </div>
                </div>
                <div v-if="layerRows.length === 0" class="panel-state">画布暂无元素</div>
              </div>
            </template>
          </div>
        </template>
      </aside>
</template>

<style scoped>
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

.icon-btn.has-rules {
  color: var(--pd-text, #2a2e37);
}

.canvas-area {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: grid;
  grid-template-columns: 22px minmax(0, 1fr);
  grid-template-rows: 22px minmax(0, 1fr) auto;
  background: var(--pd-canvas-bg, #e6e9f0);
  border: 1px solid var(--pd-border-soft, #e6e9f0);
  border-radius: 8px;
  overflow: hidden;
}

.canvas-scroll {
  grid-column: 2;
  grid-row: 2;
  min-width: 0;
  min-height: 0;
  overflow: auto;
  box-sizing: border-box;
  overscroll-behavior: contain;
  scrollbar-gutter: stable;
}

.canvas-content {
  width: max-content;
  margin: 0 auto;
  padding: 12px;
}

.ruler-corner {
  grid-column: 1;
  grid-row: 1;
  background: var(--pd-ruler-bg, #f8f9fc);
  border-right: 1px solid var(--pd-border-soft, #e6e9f0);
  border-bottom: 1px solid var(--pd-border-soft, #e6e9f0);
  box-sizing: border-box;
}

.ruler-h-view,
.ruler-v-view {
  position: relative;
  overflow: hidden;
  background: var(--pd-ruler-bg, #f8f9fc);
  box-sizing: border-box;
  user-select: none;
  z-index: 4;
}

.ruler-h-view {
  grid-column: 2;
  grid-row: 1;
  border-bottom: 1px solid var(--pd-border-soft, #e6e9f0);
}

.ruler-v-view {
  grid-column: 1;
  grid-row: 2;
  border-right: 1px solid var(--pd-border-soft, #e6e9f0);
}

.ruler-tick {
  position: absolute;
  display: block;
  color: var(--pf-text-muted);
}

.ruler-h-view .ruler-tick {
  top: 0;
  height: 5px;
  border-left: 1px solid #9aa1af;
}

.ruler-h-view .ruler-tick.major {
  height: 10px;
  border-left-color: var(--pf-text-secondary);
}

.ruler-h-view .ruler-tick em {
  position: absolute;
  top: 9px;
  left: 2px;
  font-style: normal;
  font-size: 9px;
  line-height: 10px;
  white-space: nowrap;
  transform: scale(0.9);
  transform-origin: left top;
}

.ruler-v-view .ruler-tick {
  left: 0;
  width: 5px;
  border-top: 1px solid #9aa1af;
}

.ruler-v-view .ruler-tick.major {
  width: 10px;
  border-top-color: var(--pf-text-secondary);
}

.ruler-v-view .ruler-tick em {
  position: absolute;
  left: 11px;
  top: 1px;
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  transform-origin: center;
  font-style: normal;
  font-size: 9px;
  line-height: 1;
  white-space: nowrap;
  letter-spacing: 0;
}

.paper-stage {
  position: relative;
  overflow: visible;
}

.paper {
  position: absolute;
  left: 0;
  top: 0;
  background: var(--pd-paper, #ffffff);
  box-shadow: var(--pd-shadow-paper, 0 2px 12px rgba(0, 0, 0, 0.16));
  transform-origin: top left;
  overflow: hidden;
  box-sizing: border-box;
}

.paper.is-drop-target {
  outline: 2px dashed var(--pd-accent, #165dff);
  outline-offset: 3px;
  box-shadow: 0 0 0 4px rgba(22, 93, 255, 0.12), var(--pd-shadow-paper, 0 2px 12px rgba(0, 0, 0, 0.16));
}

.paper.is-field-drag {
  outline: 1px dashed rgba(22, 93, 255, 0.45);
  outline-offset: 3px;
}

.paper-grid {
  position: absolute;
  inset: 0;
  pointer-events: none;
  background-image:
    linear-gradient(to right, rgba(120, 130, 145, 0.2) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(120, 130, 145, 0.2) 1px, transparent 1px);
  background-size: 5mm 5mm;
}

.paper-margin-guide {
  position: absolute;
  pointer-events: none;
  border: 1px dashed rgba(148, 163, 184, 0.55);
  box-sizing: border-box;
  z-index: 0;
}

.canvas-element {
  cursor: move;
  user-select: none;
  z-index: 1;
}

.canvas-element.is-table-el {
  overflow: visible;
}

.canvas-element:hover {
  outline: 1px dashed #a0cfff;
  outline-offset: 0;
}

.canvas-element.is-design-outline {
  outline: 1px dashed rgba(22, 93, 255, 0.42);
  outline-offset: 0;
}

.canvas-element.is-design-outline:hover {
  outline-color: rgba(22, 93, 255, 0.72);
}

.canvas-element.selected,
.canvas-element.is-design-outline.selected {
  outline: 1.5px solid var(--pf-accent);
  outline-offset: 0;
  z-index: 3;
}

/* 选中态放开裁剪，四角拖拽手柄可完整显示在元素盒外侧 */
.canvas-element.selected:not(.locked) {
  overflow: visible;
}

.canvas-element.locked {
  cursor: default;
}

.canvas-element.is-bindable {
  outline: 1px dashed rgba(22, 93, 255, 0.65);
  outline-offset: 0;
}

.canvas-element.is-bind-target {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 0;
  background-color: rgba(22, 93, 255, 0.09);
  box-shadow: 0 0 0 3px rgba(22, 93, 255, 0.16);
  z-index: 6;
}

.canvas-inline-text {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  margin: 0;
  padding: 0;
  border: none;
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: -2px;
  background: #ffffff;
  color: inherit;
  font: inherit;
  text-align: inherit;
  line-height: inherit;
  resize: none;
  overflow: hidden;
  z-index: 8;
}

.unbound-badge,
.bound-badge {
  position: absolute;
  top: 1px;
  left: 1px;
  width: 14px;
  height: 14px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  background: #fff7ed;
  color: #b45309;
  border: 1px solid #fdba74;
  box-sizing: border-box;
  pointer-events: none;
  z-index: 5;
}

.bound-badge {
  background: #f0fdf4;
  color: #15803d;
  border-color: #86efac;
}

.bind-hint {
  position: absolute;
  left: 2px;
  top: 2px;
  padding: 1px 5px;
  border-radius: 3px;
  background: var(--pd-accent, #165dff);
  color: #fff;
  font-size: 11px;
  line-height: 17px;
  white-space: nowrap;
  pointer-events: none;
  z-index: 7;
}

.lock-badge {
  position: absolute;
  right: 2px;
  top: 2px;
  width: 15px;
  height: 15px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 3px;
  background: rgba(22, 93, 255, 0.85);
  color: #fff;
  pointer-events: none;
  z-index: 5;
}

.table-select-chip {
  position: absolute;
  left: 0;
  top: -17px;
  z-index: 8;
  display: inline-flex;
  align-items: center;
  height: 16px;
  max-width: 100%;
  padding: 0 6px;
  border: 1px solid rgba(22, 93, 255, 0.35);
  border-radius: 3px 3px 0 0;
  background: #f0f6ff;
  color: var(--pd-accent, #165dff);
  font-size: 10px;
  font-weight: 600;
  line-height: 14px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  cursor: pointer;
  user-select: none;
  box-sizing: border-box;
}

.table-select-chip:hover,
.table-select-chip.active {
  background: var(--pd-accent, #165dff);
  border-color: var(--pd-accent, #165dff);
  color: #fff;
}

.element-size-tag {
  position: absolute;
  right: 2px;
  bottom: 1px;
  font-size: 9px;
  color: #ffffff;
  background: rgba(22, 93, 255, 0.85);
  padding: 0 2px;
  border-radius: 2px;
  pointer-events: none;
  white-space: nowrap;
  line-height: 1.4;
}

.resize-handle {
  position: absolute;
  right: -7px;
  bottom: -7px;
  width: 14px;
  height: 14px;
  border: none;
  border-radius: 0;
  background: transparent;
  cursor: nwse-resize;
  z-index: 30;
  box-sizing: border-box;
  touch-action: none;
}

.resize-handle::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  border: 1px solid #ffffff;
  border-radius: 2px;
  background: var(--pd-handle, #165dff);
  box-sizing: border-box;
}

.resize-handle:hover::after {
  background: #0f4fd8;
}

.table-resize-edge,
.table-resize-corner {
  position: absolute;
  z-index: 30;
  touch-action: none;
  background: transparent;
}

.table-resize-edge.is-e {
  top: 8px;
  bottom: 8px;
  right: -6px;
  width: 12px;
  cursor: ew-resize;
}

.table-resize-edge.is-s {
  left: 8px;
  right: 8px;
  bottom: -6px;
  height: 12px;
  cursor: ns-resize;
}

.table-resize-edge::after {
  content: '';
  position: absolute;
  border-radius: 1px;
  background: transparent;
  transition: background 0.12s ease;
}

.table-resize-edge.is-e::after {
  left: 5px;
  top: 2px;
  bottom: 2px;
  width: 2px;
}

.table-resize-edge.is-s::after {
  top: 5px;
  left: 2px;
  right: 2px;
  height: 2px;
}

.table-resize-edge:hover::after {
  background: var(--pd-accent, #165dff);
}

.table-resize-corner {
  width: 14px;
  height: 14px;
}

.table-resize-corner::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 8px;
  height: 8px;
  margin: -4px 0 0 -4px;
  border: 1px solid #ffffff;
  border-radius: 2px;
  background: var(--pd-handle, #165dff);
  box-sizing: border-box;
}

.table-resize-corner.is-nw {
  top: -7px;
  left: -7px;
  cursor: nwse-resize;
}

.table-resize-corner.is-ne {
  top: -7px;
  right: -7px;
  cursor: nesw-resize;
}

.table-resize-corner.is-sw {
  bottom: -7px;
  left: -7px;
  cursor: nesw-resize;
}

.table-resize-corner:hover::after {
  background: #0f4fd8;
}

.resize-handle:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 2px;
}

.canvas-footer {
  grid-column: 1 / -1;
  grid-row: 3;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 4px 10px;
  background: var(--pd-surface, #fff);
  border-top: 1px solid var(--pd-border-soft, #ebeef5);
  font-size: 11px;
  color: var(--pf-text-muted);
}

.canvas-drag-tip {
  color: var(--pd-accent, #165dff);
  font-weight: 500;
}

.prop-tabs {
  flex: 1;
  min-height: 0;
  position: relative;
}

.prop-tabs::after {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  bottom: 0;
  height: 16px;
  background: linear-gradient(to top, var(--pd-surface, #fff) 15%, transparent);
  pointer-events: none;
  z-index: 2;
}

.prop-pane {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-gutter: stable;
  padding: 12px 12px 36px;
}

.prop-pane .pd-field {
  gap: 6px;
}

.prop-pane .pd-label {
  font-size: 12px;
  line-height: 1.4;
}

.prop-pane .pd-input,
.prop-pane .pd-select {
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  font-size: 12.5px;
}

.prop-pane textarea.pd-input {
  height: auto;
  min-height: 52px;
  padding: 6px 8px;
}

.prop-pane .pd-form {
  gap: 12px;
}

.prop-pane::-webkit-scrollbar,
.material-scroll::-webkit-scrollbar,
.canvas-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.prop-pane::-webkit-scrollbar-thumb,
.material-scroll::-webkit-scrollbar-thumb,
.canvas-scroll::-webkit-scrollbar-thumb {
  background: #c3c9d4;
  border-radius: 4px;
}

.prop-pane::-webkit-scrollbar-thumb:hover,
.material-scroll::-webkit-scrollbar-thumb:hover,
.canvas-scroll::-webkit-scrollbar-thumb:hover {
  background: #9aa1af;
}

.prop-pane::-webkit-scrollbar-track,
.material-scroll::-webkit-scrollbar-track,
.canvas-scroll::-webkit-scrollbar-track {
  background: transparent;
}

.prop-section {
  padding-bottom: 14px;
  margin-bottom: 14px;
  border-bottom: 1px solid var(--pd-border-soft, #ebeef5);
}

.prop-section > * + * {
  margin-top: 12px;
}

.prop-section:last-of-type {
  border-bottom: none;
  margin-bottom: 0;
}

.prop-section-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  font-size: 12px;
  font-weight: 600;
  color: var(--pf-text-secondary);
  margin-bottom: 10px;
}

.prop-kind {
  font-size: 11px;
  font-weight: 500;
  color: var(--pf-text-muted);
  padding: 0 5px;
  line-height: 17px;
  border-radius: 3px;
  background: var(--pd-bg, #f4f6fa);
}

.sr-only {
  position: absolute;
  width: 1px;
  height: 1px;
  padding: 0;
  margin: -1px;
  overflow: hidden;
  clip: rect(0, 0, 0, 0);
  white-space: nowrap;
  border: 0;
}

.prop-textarea {
  height: auto;
  min-height: 56px;
  padding: 7px 8px;
  line-height: 1.5;
  resize: vertical;
}

.field-code-row {
  display: flex;
  align-items: center;
  gap: 6px;
}

.field-code-value {
  flex: 1;
  min-width: 0;
  padding: 6px 8px;
  border: 1px solid var(--pd-border-soft, #ebeef5);
  border-radius: 6px;
  background: var(--pd-bg, #f4f6fa);
}

.prop-switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 10px 16px;
}

.prop-switch-row {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: fit-content;
  max-width: 100%;
  min-height: 28px;
  font-size: 12px;
  color: var(--pf-text-secondary);
  cursor: pointer;
  padding: 2px 0;
  user-select: none;
}

.prop-switch-row input.pd-switch {
  flex: 0 0 auto;
  margin-left: 0;
}

.geometry-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.geometry-grid label {
  font-size: 11px;
  color: var(--pf-text-muted);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.prop-pane .geometry-grid .pd-input,
.prop-pane .style-two-col .pd-input,
.prop-pane .check-group-2col .pd-input,
.prop-pane .char-inputs .pd-input {
  height: 28px;
  min-height: 28px;
  padding: 3px 6px;
  font-size: 12px;
}

.char-inputs {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.style-two-col,
.check-group-2col {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.style-field-span {
  grid-column: 1 / -1;
}

.style-inline-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.pd-field > .color-picker:not(.is-compact) {
  width: 100%;
}

.pd-field > .color-picker:not(.is-compact) .color-trigger {
  width: 100%;
}

.bind-row {
  display: flex;
  align-items: center;
  gap: 5px;
}

.bind-row .pd-select {
  flex: 1;
  min-width: 0;
}

.bind-status {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 11px;
  line-height: 1.4;
  margin-top: 1px;
}

.bind-status.is-bound {
  color: #166534;
}

.bind-status.is-unbound {
  color: #1d4ed8;
}

.mono {
  font-family: Consolas, monospace;
  font-size: 11px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.panel-state {
  font-size: 12px;
  color: var(--pf-text-muted);
  line-height: 1.6;
  padding: 4px 0;
}

.panel-state.is-error {
  color: var(--pf-danger);
}

.link-btn {
  border: none;
  background: transparent;
  color: var(--pd-accent, #165dff);
  cursor: pointer;
  padding: 0 2px;
  font: inherit;
}

.rail-btn {
  flex: 0 0 auto;
  height: 34px;
  border: none;
  background: transparent;
  color: var(--pf-text-secondary);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
}

.rail-btn:hover {
  background: var(--pd-sidebar-hover, #f0f3f9);
  color: var(--pd-accent, #165dff);
}

.rail-list {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 6px 0 12px;
}

.rail-tab {
  width: 28px;
  min-height: 28px;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  justify-content: flex-start;
  gap: 3px;
  padding: 4px 0;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--pf-text-muted);
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}

.rail-tab:hover {
  color: var(--pf-text);
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.rail-tab.on {
  color: var(--pd-accent, #165dff);
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
}

.rail-tab-label {
  writing-mode: vertical-rl;
  font-size: 11px;
  line-height: 1;
  letter-spacing: 1px;
}

.panel-header {
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  padding: 6px 8px 4px 12px;
  min-height: 34px;
  box-sizing: border-box;
}

.panel-header-actions {
  display: flex;
  align-items: center;
  gap: 2px;
}

.panel-title {
  font-weight: 600;
  font-size: 13px;
  color: var(--pf-text);
}

.material-tabs,
.prop-tabs .pd-tab-bar {
  flex: 0 0 auto;
  padding: 0 8px;
  gap: 2px;
  border-bottom: 1px solid var(--pd-border-soft, #ebeef5);
}

.material-tabs .pd-tab,
.prop-tabs .pd-tab {
  flex: 1;
  justify-content: center;
  min-height: 30px;
  padding: 4px 6px;
  font-size: 12px;
  gap: 4px;
}


.material-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  padding: 8px;
}

.material-scroll > .material-group:first-child {
  margin-top: 0;
}

.material-group {
  margin-top: 10px;
}

.material-group-head {
  width: 100%;
  display: flex;
  align-items: center;
  padding: 3px 2px;
  margin-bottom: 5px;
  color: var(--pf-text-secondary);
  font-size: 11px;
  font-weight: 600;
  text-align: left;
}

.material-control-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px;
}

/* 分组内只剩一个控件时自动撑满两列 */
.material-control-grid > .material-card:only-child {
  grid-column: 1 / -1;
}

.material-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 9px;
  padding: 7px 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: transparent;
  cursor: grab;
  user-select: none;
  min-width: 0;
  box-sizing: border-box;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}

.material-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 2px;
  height: 0;
  border-radius: 2px;
  background: var(--pd-accent, #165dff);
  transform: translateY(-50%);
  transition: height 0.16s ease;
}

.material-card:hover {
  background: var(--pd-hover-tint, #ecf5ff);
  border-color: #165dff73;
  transform: translateX(2px);
}

.material-card:hover::before {
  height: 56%;
}

.material-card:active {
  cursor: grabbing;
  transform: translateX(2px) scale(0.985);
}

.material-card.is-dragging {
  opacity: 0.5;
}

.material-icon {
  width: 30px;
  height: 30px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: 0;
  border-radius: 7px;
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  color: var(--pd-accent, #165dff);
  box-shadow: inset 0 0 0 1px rgba(22, 93, 255, 0.12);
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease;
}

.material-icon .pf-icon {
  width: 18px;
  height: 18px;
}

.material-card:hover .material-icon {
  background: var(--pd-accent, #165dff);
  color: #fff;
  box-shadow: 0 2px 6px rgba(22, 93, 255, 0.28);
}

.material-card:active .material-icon {
  transform: scale(0.92);
}

.material-card-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  text-align: left;
}

.material-card-body strong {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--pf-text);
  line-height: 1.3;
  overflow-wrap: anywhere;
  transition: color 0.16s ease;
}

.material-card:hover .material-card-body strong {
  color: var(--pd-accent, #165dff);
}

.field-pane {
  --fd-text: #2a2e37;
  --fd-text-sub: #5f6673;
  --fd-text-weak: #636c7b;
  --fd-bound: #15803d;
  --fd-ring: #165dff;
  --fd-hairline: #ebeef5;
}

.field-pane .material-search {
  position: sticky;
  top: -8px;
  z-index: 2;
  margin: -8px -8px 6px;
  padding: 8px 8px 6px;
  background: var(--pd-surface, #fff);
  border-bottom: 1px solid var(--fd-hairline);
}

.field-pane .material-search-icon {
  position: absolute;
  left: 18px;
  top: 50%;
  transform: translateY(-50%);
  color: var(--fd-text-weak);
  pointer-events: none;
}

.field-pane .material-search .pd-input {
  width: 100%;
  height: 30px;
  min-height: 30px;
  padding: 0 28px 0 28px;
  border: 1px solid #d9dde6;
  border-radius: 7px;
  background: #fff;
  color: var(--fd-text);
  font-size: 12px;
  line-height: 16px;
  outline: none;
  transition: border-color 0.14s ease, box-shadow 0.14s ease;
}

.field-pane .material-search .pd-input::placeholder {
  color: #636c7b;
}

.field-pane .material-search .pd-input:hover {
  border-color: #c3cad6;
}

.field-pane .material-search .pd-input:focus {
  outline: none;
  border-color: var(--fd-ring);
  box-shadow: 0 0 0 2px rgba(22, 93, 255, 0.12);
}

.field-pane .material-search .pd-input::-webkit-search-cancel-button {
  display: none;
}

.field-pane .material-search-clear {
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  width: 24px;
  height: 24px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--fd-text-weak);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
}

.field-pane .material-search-clear:hover {
  background: #eef2f8;
  color: var(--fd-ring);
}

.field-pane .material-search-clear:focus-visible {
  outline: 2px solid var(--fd-ring);
  outline-offset: 1px;
}

.field-pane .material-field-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.field-pane .field-tree-group {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  min-height: 26px;
  margin: 8px 0 5px;
  padding: 3px 2px;
  border: 0;
  background: transparent;
  color: var(--pf-text-secondary);
  font: inherit;
  font-size: 11px;
  font-weight: 600;
  line-height: 14px;
  text-align: left;
  box-sizing: border-box;
}

.field-pane .field-tree-group:first-child {
  margin-top: 0;
}

.field-pane .field-tree-group-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field-pane .material-field-card {
  position: relative;
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 46px;
  padding: 7px 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: transparent;
  cursor: grab;
  user-select: none;
  box-sizing: border-box;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}

.field-pane .material-field-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 2px;
  height: 0;
  border-radius: 2px;
  background: var(--fd-ring);
  transform: translateY(-50%);
  transition: height 0.16s ease;
}

.field-pane .material-field-card:hover {
  background: #ecf5ff;
  border-color: rgba(22, 93, 255, 0.45);
  transform: translateX(2px);
}

.field-pane .material-field-card:hover::before {
  height: 56%;
}

.field-pane .material-field-card:active {
  cursor: grabbing;
  transform: translateX(2px) scale(0.985);
}

.field-pane .material-field-card.is-dragging {
  opacity: 0.5;
  cursor: grabbing;
}

.field-pane .material-field-card:focus-visible {
  outline: 2px solid var(--fd-ring);
  outline-offset: 1px;
}

.field-pane .material-field-card:hover .material-icon,
.field-pane .material-field-card:focus-visible .material-icon {
  background: var(--fd-ring);
  color: #fff;
  box-shadow: 0 2px 6px rgba(22, 93, 255, 0.28);
}

.field-pane .material-field-card:active .material-icon {
  transform: scale(0.92);
}

.field-pane .material-field-card .material-icon {
  transition: background 0.16s ease, color 0.16s ease, box-shadow 0.16s ease, transform 0.16s ease,
    opacity 0.16s ease;
}

.field-pane .material-field-card.is-unbound .material-icon,
.field-pane .material-field-card.is-unbound .material-field-info,
.field-pane .material-field-card.is-unbound .field-state {
  opacity: 0.68;
}

.field-pane .material-field-card.is-unbound:hover .material-icon,
.field-pane .material-field-card.is-unbound:focus-visible .material-icon,
.field-pane .material-field-card.is-unbound:active .material-icon,
.field-pane .material-field-card.is-unbound.is-dragging .material-icon,
.field-pane .material-field-card.is-unbound:hover .material-field-info,
.field-pane .material-field-card.is-unbound:focus-visible .material-field-info,
.field-pane .material-field-card.is-unbound:active .material-field-info,
.field-pane .material-field-card.is-unbound.is-dragging .material-field-info,
.field-pane .material-field-card.is-unbound:hover .field-state,
.field-pane .material-field-card.is-unbound:focus-visible .field-state,
.field-pane .material-field-card.is-unbound:active .field-state,
.field-pane .material-field-card.is-unbound.is-dragging .field-state {
  opacity: 1;
}

.field-pane .material-field-info {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 0;
  transition: opacity 0.16s ease;
}

.field-pane .material-field-info strong {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 15px;
  color: var(--fd-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.16s ease;
}

.field-pane .material-field-info small {
  font-size: 11px;
  font-weight: 400;
  line-height: 13px;
  color: var(--fd-text-sub);
  font-family: Consolas, monospace;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.field-pane .material-field-card:hover .material-field-info strong {
  color: var(--fd-ring);
}

.field-pane .material-field-info .is-hit {
  color: var(--fd-ring);
}

.field-pane .field-state {
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: flex-end;
  gap: 4px;
  min-width: 44px;
  font-size: 11px;
  font-weight: 500;
  line-height: 14px;
  white-space: nowrap;
  transition: opacity 0.16s ease;
}

.field-pane .field-state.is-bound {
  color: var(--fd-bound);
}

.field-pane .field-state.is-unbound {
  color: var(--fd-text-weak);
}

.field-pane .field-state .pf-icon {
  flex: 0 0 auto;
}

.field-pane .field-bind-badge {
  padding: 0;
  border: 0;
  border-radius: 0;
  background: none;
  color: inherit;
  font-size: inherit;
  font-weight: inherit;
  line-height: inherit;
  white-space: nowrap;
}

.field-pane .field-skeleton-row {
  display: flex;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  height: 46px;
  padding: 0 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: transparent;
  box-sizing: border-box;
}

.field-pane .field-skeleton-line {
  display: block;
  height: 8px;
  border-radius: 3px;
  background: #e9edf4;
}

.field-pane .field-skeleton-line-main {
  width: 60%;
}

.field-pane .field-skeleton-line-sub {
  width: 36%;
  height: 6px;
}

.field-pane .field-empty {
  padding: 24px 8px;
  text-align: center;
  font-size: 12px;
  line-height: 1.6;
  color: var(--fd-text-weak);
}

.field-pane .field-empty .link-btn {
  margin-left: 4px;
  font-size: 12px;
}

.field-pane .field-error {
  display: flex;
  align-items: flex-start;
  gap: 8px;
  padding: 8px 2px;
  font-size: 12px;
  line-height: 1.5;
}

.field-pane .field-error-text {
  flex: 1;
  min-width: 0;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.field-pane .field-error .link-btn {
  flex: 0 0 auto;
  white-space: nowrap;
  font-size: 12px;
}

.field-pane .link-btn:focus-visible {
  outline: 2px solid var(--fd-ring);
  outline-offset: 1px;
  border-radius: 3px;
}

.layer-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.layer-card {
  position: relative;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: transparent;
  transition: background 0.16s ease, border-color 0.16s ease, transform 0.16s ease, box-shadow 0.16s ease;
}

.layer-card::before {
  content: '';
  position: absolute;
  left: 0;
  top: 9px;
  width: 2px;
  height: 0;
  border-radius: 2px;
  background: var(--pd-accent, #165dff);
  transition: height 0.16s ease;
}

.layer-card:hover {
  background: #ecf5ff;
  border-color: rgba(22, 93, 255, 0.45);
  transform: translateX(2px);
}

.layer-card:hover::before {
  height: 28px;
}

.layer-card.selected {
  border-color: rgba(22, 93, 255, 0.55);
  background: rgba(22, 93, 255, 0.06);
}

.layer-card.selected::before {
  height: 28px;
}

.layer-card:active {
  transform: translateX(2px) scale(0.985);
}

.layer-card:hover .material-icon,
.layer-card.selected .material-icon {
  background: var(--pd-accent, #165dff);
  color: #fff;
  box-shadow: 0 2px 6px rgba(22, 93, 255, 0.28);
}

.layer-card:hover .layer-text strong,
.layer-card.selected .layer-text strong {
  color: var(--pd-accent, #165dff);
}

.layer-main {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 7px 8px;
}

.layer-select {
  flex: 1;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0;
  border: none;
  background: transparent;
  color: var(--pf-text);
  font: inherit;
  text-align: left;
  cursor: pointer;
}

.layer-text {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.layer-text strong {
  font-size: 12.5px;
  font-weight: 500;
  line-height: 15px;
  color: var(--pf-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  transition: color 0.16s ease;
}

.layer-text small {
  font-size: 11px;
  line-height: 13px;
  color: var(--pf-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.layer-bound {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 5px;
}

.layer-bound.is-bound {
  color: #15803d;
  background: rgba(21, 128, 61, 0.08);
}

.layer-bound.is-unbound {
  color: #8a93a3;
  background: rgba(95, 102, 115, 0.07);
}

.layer-children {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0 6px 6px 46px;
  padding-top: 4px;
  border-top: 1px dashed var(--pd-border-soft, #e6eaf2);
}

.layer-child {
  display: flex;
  align-items: center;
  gap: 4px;
  width: 100%;
  padding: 3px 6px;
  border: none;
  border-radius: 5px;
  background: transparent;
  color: var(--pf-text-secondary);
  font: inherit;
  font-size: 11px;
  line-height: 1.5;
  text-align: left;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}

.layer-child .child-link {
  display: inline-flex;
  flex: 0 0 auto;
}

.layer-child.is-bound .child-link {
  color: #15803d;
}

.layer-child.is-unbound .child-link {
  color: #8a93a3;
}

.layer-child-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.layer-child small {
  margin-left: auto;
  flex: 0 0 auto;
  font-family: Consolas, monospace;
  font-size: 10.5px;
  color: var(--pf-text-muted);
}

.layer-child:hover {
  background: rgba(22, 93, 255, 0.07);
  color: var(--pd-accent, #165dff);
}

.layer-child.selected {
  background: rgba(22, 93, 255, 0.1);
  color: var(--pd-accent, #165dff);
  box-shadow: inset 2px 0 0 var(--pd-accent, #165dff);
}

.layer-child.selected small {
  color: var(--pd-accent, #165dff);
}

.layer-child:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: -2px;
}

.icon-btn:focus-visible,
.rail-btn:focus-visible,
.rail-tab:focus-visible,
.pd-tab:focus-visible,
.material-card:focus-visible,
.material-field-card:focus-visible,
.layer-select:focus-visible,
.layer-child:focus-visible,
.link-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}
.material-scroll::-webkit-scrollbar {
  width: 8px;
  height: 8px;
}

.material-scroll::-webkit-scrollbar-thumb {
  background: #c3c9d4;
  border-radius: 4px;
}

.material-scroll::-webkit-scrollbar-thumb:hover {
  background: #9aa1af;
}

.material-scroll::-webkit-scrollbar-track {
  background: transparent;
}
</style>
