<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue'
import { useDesignerStore } from '../stores/designer'
import type { ElementStyle, FieldDef, FieldWidget, TemplateElement } from '../model/types'
import type { DesignerTableEditing } from '../composables/useDesignerTableEditing'
import type { DesignerStyleTools } from '../composables/useDesignerStyleTools'
import type { useDesignerFields } from '../composables/useDesignerFields'
import { elementTypeLabel } from '../composables/useDesignerLayers'
import { BORDER_STYLE_OPTIONS, FONT_OPTIONS, PADDING_FIELDS } from '../utils/designerOptions'
import ColorPicker from './ColorPicker.vue'
import FieldPicker from './FieldPicker.vue'
import FieldPropsPanel from './FieldPropsPanel.vue'
import RulesPanel from './RulesPanel.vue'
import PfIcon from './PfIcon.vue'
import PfTip from './PfTip.vue'

const props = defineProps<{
  table: DesignerTableEditing
  styleTools: DesignerStyleTools
  fields: ReturnType<typeof useDesignerFields>
  selected: TemplateElement | null
  selectedFieldName: string
  selectedFieldDef: FieldDef | null
  selectedWidget: FieldWidget
  selectedIsCommonHeader: boolean
  geometryInput: (key: 'x' | 'y' | 'w' | 'h', event: Event) => void
  textChange: (value: string) => void
  fieldDefChange: (patch: Partial<FieldDef>) => void
  saveCommonHeader: () => void
  resetCommonHeader: () => void
  bindSelectChange: (event: Event) => void
  unbindSelectedField: () => void
}>()

const collapsed = defineModel<boolean>('collapsed', { required: true })
const activeTab = defineModel<'props' | 'style' | 'rules'>('tab', { required: true })

const store = useDesignerStore()
const table = reactive(props.table)
const style = reactive(props.styleTools)
const fields = reactive(props.fields)
const selectedStyle = computed<ElementStyle>(() => props.selected?.style ?? {})
const fontOptions = FONT_OPTIONS
const borderStyleOptions = BORDER_STYLE_OPTIONS
const paddingFields = PADDING_FIELDS

const propTabs = [
  { key: 'props' as const, label: '属性', short: '属性', icon: 'props', testid: 'prop-tab-props' },
  { key: 'style' as const, label: '样式', short: '样式', icon: 'style', testid: 'prop-tab-style' },
  { key: 'rules' as const, label: '触发事件', short: '事件', icon: 'rules', testid: 'prop-tab-rules' }
]

function openPropTab(tab: 'props' | 'style' | 'rules') {
  activeTab.value = tab
  moreOpen.value = false
  collapsed.value = false
}

const moreOpen = ref(false)
const moreWrapRef = ref<HTMLElement | null>(null)

function toggleMoreMenu() {
  moreOpen.value = !moreOpen.value
}

function handleRemoveSelected() {
  moreOpen.value = false
  store.removeSelected()
}

function handleMoreDocMousedown(event: MouseEvent) {
  if (!moreOpen.value) return
  const target = event.target as Node | null
  if (target && moreWrapRef.value?.contains(target)) return
  moreOpen.value = false
}

function handleMoreKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || !moreOpen.value) return
  event.stopPropagation()
  moreOpen.value = false
}

watch(
  () => props.selected?.id ?? null,
  () => {
    moreOpen.value = false
  }
)

onMounted(() => {
  document.addEventListener('mousedown', handleMoreDocMousedown)
  document.addEventListener('keydown', handleMoreKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleMoreDocMousedown)
  document.removeEventListener('keydown', handleMoreKeydown)
})
</script>

<template>
      <aside class="right-panel" :class="{ collapsed: collapsed }" aria-label="属性台">
        <template v-if="collapsed">
          <PfTip content="展开属性台">
            <button type="button" class="rail-btn" aria-label="展开属性台" data-testid="toggle-property-panel" @click="collapsed = false">
              <PfIcon name="chevronsLeft" :size="15" />
            </button>
          </PfTip>
          <div class="rail-list" role="tablist" aria-label="属性台快捷入口" aria-orientation="vertical">
            <PfTip v-for="tab in propTabs" :key="tab.key" :content="tab.label">
              <button
                type="button"
                class="rail-tab"
                role="tab"
                :aria-selected="activeTab === tab.key"
                :class="{ on: activeTab === tab.key }"
                :aria-label="`打开${tab.label}页签`"
                :data-testid="`rail-prop-${tab.key}`"
                @click="openPropTab(tab.key)"
              >
                <PfIcon :name="tab.icon" :size="16" />
                <span class="rail-tab-label">{{ tab.short }}</span>
              </button>
            </PfTip>
          </div>
        </template>
        <template v-else>
          <div class="panel-header">
            <span class="panel-title">属性台</span>
            <div class="panel-header-actions">
              <div v-if="selected" ref="moreWrapRef" class="prop-more">
                <PfTip content="更多操作">
                  <button
                    type="button"
                    class="icon-btn small"
                    :class="{ active: moreOpen }"
                    aria-label="更多操作"
                    aria-haspopup="menu"
                    :aria-expanded="moreOpen"
                    data-testid="prop-more-actions"
                    @click.stop="toggleMoreMenu"
                  >
                    <PfIcon name="more" :size="14" />
                  </button>
                </PfTip>
                <div v-if="moreOpen" class="prop-more-menu" role="menu" aria-label="元素操作" @click.stop>
                  <PfTip content="删除元素（Delete）">
                    <button
                      type="button"
                      class="prop-more-item is-danger"
                      role="menuitem"
                      aria-label="删除元素"
                      data-testid="remove-selected-element"
                      @click="handleRemoveSelected"
                    >
                      <PfIcon name="trash" :size="14" />
                      <span>删除元素</span>
                      <span class="prop-more-shortcut" aria-hidden="true">Delete</span>
                    </button>
                  </PfTip>
                </div>
              </div>
              <PfTip content="收起属性台">
                <button type="button" class="icon-btn small" aria-label="收起属性台" data-testid="toggle-property-panel" @click="collapsed = true">
                  <PfIcon name="chevronsRight" :size="14" />
                </button>
              </PfTip>
            </div>
          </div>

          <div class="pd-tabs prop-tabs">
            <div class="pd-tab-bar" role="tablist" aria-label="属性台页签">
              <button
                v-for="tab in propTabs"
                :key="tab.key"
                type="button"
                class="pd-tab"
                role="tab"
                :aria-selected="activeTab === tab.key"
                :class="{ active: activeTab === tab.key }"
                :data-testid="tab.testid"
                @click="openPropTab(tab.key)"
              >
                {{ tab.label }}
              </button>
            </div>

            <div class="pd-tab-pane prop-pane">
              <!-- 属性 -->
              <template v-if="activeTab === 'props'">
                <template v-if="selected">
                  <span class="sr-only" data-testid="selected-element-id">{{ selected.id }}</span>
                  <div class="pd-form">
                    <section v-if="!table.activeCellMeta" class="prop-section">
                      <div class="prop-section-title">
                        <span class="prop-section-icon" aria-hidden="true"><PfIcon name="fit" :size="13" /></span>
                        <span>基础</span>
                        <span class="prop-kind">{{ elementTypeLabel(selected, store.fieldsDef) }}</span>
                      </div>
                      <div class="pd-field">
                        <span class="pd-label">位置与尺寸（mm）</span>
                        <div class="geometry-grid">
                          <label>X<input class="pd-input" type="number" step="0.5" data-testid="geom-x" :value="selected.x" @change="geometryInput('x', $event)" /></label>
                          <label>Y<input class="pd-input" type="number" step="0.5" data-testid="geom-y" :value="selected.y" @change="geometryInput('y', $event)" /></label>
                          <label>宽<input class="pd-input" type="number" step="0.5" min="2" data-testid="geom-w" :value="selected.w" @change="geometryInput('w', $event)" /></label>
                          <label>高<input class="pd-input" type="number" step="0.5" min="2" data-testid="geom-h" :value="selected.h" @change="geometryInput('h', $event)" /></label>
                        </div>
                      </div>
                      <template v-if="selected.type === 'text'">
                        <div class="pd-field">
                          <label class="pd-label" for="prop-text-content">文本</label>
                          <textarea id="prop-text-content" class="pd-input prop-textarea" rows="2" data-testid="prop-text-content" :value="selected.text" @input="textChange(($event.target as HTMLTextAreaElement).value)" />
                        </div>
                      </template>
                    </section>

                    <section v-if="table.activeCellMeta" class="prop-section" data-testid="cell-base-section">
                      <div class="prop-section-title">
                        <span class="prop-section-icon" aria-hidden="true"><PfIcon name="fit" :size="13" /></span>
                        <span>基础</span>
                        <span class="prop-kind" data-testid="cell-type-tag">{{ table.cellTypeTag }}</span>
                      </div>
                      <div v-if="table.selectedCell" class="table-cell-inspector" data-testid="table-cell-inspector">
                        <div class="cell-inspector-head">
                          <span class="pd-label">单元格 R{{ table.selectedCell.r + 1 }}C{{ table.selectedCell.c + 1 }}<template v-if="table.selectedCellSpan.rowSpan > 1 || table.selectedCellSpan.colSpan > 1"> · {{ table.selectedCellSpan.rowSpan }}×{{ table.selectedCellSpan.colSpan }}</template></span>
                        </div>
                        <div class="cell-dim-grid">
                          <div class="pd-field">
                            <label class="pd-label" :for="`prop-table-cell-col-width-${table.selectedCell.r}-${table.selectedCell.c}`">列宽（mm）</label>
                            <input
                              :id="`prop-table-cell-col-width-${table.selectedCell.r}-${table.selectedCell.c}`"
                              class="pd-input"
                              type="number"
                              :min="table.cellDimBounds('col').min"
                              :max="table.cellDimBounds('col').max"
                              step="0.5"
                              data-testid="prop-table-cell-col-width"
                              :value="table.selectedCellColWidth"
                              @input="table.onCellDimInput('col', $event)"
                              @change="table.onCellDimChange('col', $event)"
                              @blur="table.resetCellDimHistory"
                            />
                          </div>
                          <div class="pd-field">
                            <label class="pd-label" :for="`prop-table-cell-row-height-${table.selectedCell.r}-${table.selectedCell.c}`">行高（mm）</label>
                            <input
                              :id="`prop-table-cell-row-height-${table.selectedCell.r}-${table.selectedCell.c}`"
                              class="pd-input"
                              type="number"
                              :min="table.cellDimBounds('row').min"
                              :max="table.cellDimBounds('row').max"
                              step="0.5"
                              data-testid="prop-table-cell-row-height"
                              :value="table.selectedCellRowHeight"
                              @input="table.onCellDimInput('row', $event)"
                              @change="table.onCellDimChange('row', $event)"
                              @blur="table.resetCellDimHistory"
                            />
                          </div>
                        </div>
                        <div class="pd-field">
                          <label class="pd-label" :for="`prop-table-cell-text-${table.selectedCell.r}-${table.selectedCell.c}`">文本</label>
                          <input
                            :id="`prop-table-cell-text-${table.selectedCell.r}-${table.selectedCell.c}`"
                            class="pd-input"
                            type="text"
                            data-testid="prop-table-cell-text"
                            :value="table.selectedCellMetaComputed?.text ?? ''"
                            @input="table.updateTableCellText(table.selectedCell.r, table.selectedCell.c, ($event.target as HTMLInputElement).value)"
                          />
                        </div>
                        <div class="pd-field">
                          <span class="pd-label">绑定字段</span>
                          <div class="bind-row">
                            <FieldPicker
                              :model-value="table.selectedCellFieldNodeId"
                              :tree="fields.fieldLibraryTree"
                              placeholder="选择字段"
                              aria-label="绑定字段"
                              trigger-test-id="prop-table-cell-bind"
                              @update:model-value="table.onTableCellNodeChange"
                            />
                            <PfTip v-if="table.selectedCellPrimaryField" content="解除单元格绑定">
                              <button
                                type="button"
                                class="icon-btn small"
                                aria-label="解除单元格绑定"
                                data-testid="prop-table-cell-unbind"
                                @click="table.unbindSelectedTableCell"
                              >
                                <PfIcon name="unlink" :size="14" />
                              </button>
                            </PfTip>
                          </div>
                        </div>
                      </div>
                    </section>

                    <template v-if="selected.type === 'field'">
                      <template v-if="selectedFieldDef">
                        <template v-if="table.cellFieldMode && table.activeCellField">
                          <div v-if="table.cellBoundFields.length > 1" class="cell-field-tabs" role="tablist" aria-label="单元格内字段">
                            <PfTip v-for="code in table.cellBoundFields" :key="code" :content="store.fieldsDef[code]?.describe || code"><button type="button" class="cell-field-tab" :class="{ active: table.activeCellField === code }" :data-testid="`cell-field-tab-${code}`" @click="table.selectCellField(code)">{{ store.fieldsDef[code]?.describe || code }}</button></PfTip>
                          </div>
                          <FieldPropsPanel :field-name="table.activeCellField" />
                        </template>
                        <FieldPropsPanel
                          v-else-if="!table.cellFieldMode && !(selectedWidget === 'table' && table.selectedCell)"
                          :field-name="selectedFieldName"
                        />

                        <section v-if="selectedWidget === 'table' && !table.activeCellMeta" class="prop-section" data-testid="table-control-section">
                          <div class="prop-section-title">
                            <span class="prop-section-icon" aria-hidden="true"><PfIcon name="controls" :size="13" /></span>
                            <span>控件</span>
                          </div>
                          <div class="pd-field">
                            <label class="pd-label" :for="`prop-table-name-${selectedFieldName}`">名称</label>
                            <input :id="`prop-table-name-${selectedFieldName}`" class="pd-input" type="text" data-testid="prop-table-name" :value="selectedFieldDef?.describe || ''" @input="fieldDefChange({ describe: ($event.target as HTMLInputElement).value })" />
                          </div>
                          <div v-if="selectedIsCommonHeader" class="common-header-actions" role="group" aria-label="基础表头">
                            <PfTip content="将当前基础表头内容保存为通用控件，供后续插入使用">
                              <button
                                type="button"
                                class="table-op-btn common-header-save"
                                aria-label="保存为基础表头"
                                data-testid="save-common-header"
                                @click="saveCommonHeader"
                              >
                                <PfIcon name="save" :size="13" />
                                <span>保存为基础表头</span>
                              </button>
                            </PfTip>
                            <PfTip :content="store.commonHeaderModule ? '恢复默认基础表头' : '当前已是默认基础表头'" :trigger-disabled="!store.commonHeaderModule">
                              <button
                                type="button"
                                class="icon-btn small"
                                :disabled="!store.commonHeaderModule"
                                aria-label="恢复默认基础表头"
                                data-testid="reset-common-header"
                                @click="resetCommonHeader"
                              >
                                <PfIcon name="reset" :size="14" />
                              </button>
                            </PfTip>
                          </div>
                          <div class="table-ops table-ops-unified" role="group" aria-label="表格行列与单元格操作">
                            <PfTip content="插入行"><button type="button" class="table-op-btn is-icon-only" aria-label="插入行" data-testid="table-add-row" @click="table.onTableAddRow"><PfIcon name="rowAdd" :size="15" /></button></PfTip>
                            <PfTip content="删除行"><button type="button" class="table-op-btn is-icon-only is-destructive" aria-label="删除行" data-testid="table-del-row" @click="table.onTableRemoveRow"><PfIcon name="rowDel" :size="15" /></button></PfTip>
                            <PfTip content="插入列"><button type="button" class="table-op-btn is-icon-only" aria-label="插入列" data-testid="table-add-col" @click="table.onTableAddCol"><PfIcon name="colAdd" :size="15" /></button></PfTip>
                            <PfTip content="删除列"><button type="button" class="table-op-btn is-icon-only is-destructive" aria-label="删除列" data-testid="table-del-col" @click="table.onTableRemoveCol"><PfIcon name="colDel" :size="15" /></button></PfTip>
                            <span class="table-ops-sep" aria-hidden="true" />
                            <PfTip content="向右合并单元格"><button type="button" class="table-op-btn is-icon-only" aria-label="向右合并单元格" data-testid="table-merge-right" @click="table.onTableMerge('col')"><PfIcon name="mergeRight" :size="15" /></button></PfTip>
                            <PfTip content="向下合并单元格"><button type="button" class="table-op-btn is-icon-only" aria-label="向下合并单元格" data-testid="table-merge-down" @click="table.onTableMerge('row')"><PfIcon name="mergeDown" :size="15" /></button></PfTip>
                            <PfTip content="拆分单元格"><button type="button" class="table-op-btn is-icon-only" aria-label="拆分单元格" data-testid="table-split" @click="table.onTableSplit"><PfIcon name="split" :size="15" /></button></PfTip>
                          </div>
                        </section>
                        <section v-if="fields.isBindableFieldElement(selected)" class="prop-section">
                          <div class="prop-section-title">
                            <span class="prop-section-icon" aria-hidden="true"><PfIcon name="link" :size="13" /></span>
                            <span>绑定</span>
                          </div>
                          <div class="pd-field">
                            <span class="pd-label">绑定字段</span>
                            <div class="bind-row">
                              <select class="pd-select" aria-label="绑定字段" data-testid="field-library-bind" :value="fields.selectedFieldBoundId" @change="bindSelectChange">
                                <option value="">未绑定</option>
                                <option v-for="qe in fields.fieldLibraryLeaves" :key="qe.id" :value="qe.id">{{ qe.code }} · {{ qe.name || qe.code }}</option>
                              </select>
                              <PfTip v-if="fields.selectedFieldBoundId" content="解除绑定">
                                <button type="button" class="icon-btn small" aria-label="解除绑定" data-testid="field-library-unbind" @click="unbindSelectedField">
                                  <PfIcon name="unlink" :size="14" />
                                </button>
                              </PfTip>
                            </div>
                          </div>
                        </section>
                      </template>
                      <div v-else class="panel-state is-error">缺少字段定义 {{ selectedFieldName }}</div>
                    </template>
                  </div>
                </template>
                <div v-else class="prop-empty">
                  <div class="prop-empty-card">
                    <span class="prop-empty-icon" aria-hidden="true"><PfIcon name="props" :size="20" /></span>
                    <strong class="prop-empty-title">未选中元素</strong>
                    <span class="prop-empty-desc">在画布或图层中选择一个元素</span>
                  </div>
                </div>
              </template>

              <!-- 触发事件 -->
              <template v-else-if="activeTab === 'rules'">
                <RulesPanel />
              </template>

              <!-- 样式 -->
              <template v-else>
                <template v-if="selected">
                  <section class="prop-section" :data-testid="table.activeCellMeta ? 'cell-style-section' : 'element-style-section'">
                    <div class="prop-section-title">
                      <span class="prop-section-icon" aria-hidden="true"><PfIcon name="text" :size="13" /></span>
                      <span>文字样式</span>
                    </div>
                    <div class="pd-form">
                      <div class="style-two-col">
                        <div class="pd-field">
                          <span class="pd-label">字体</span>
                          <select class="pd-select" :aria-label="table.activeCellMeta ? '单元格字体' : '字体'" :data-testid="table.activeCellMeta ? 'prop-cell-style-font-family' : 'prop-style-font-family'" :value="style.targetFontFamily" @change="style.onFontFamilyChange">
                            <option v-for="f in fontOptions" :key="f" :value="f">{{ f }}</option>
                          </select>
                        </div>
                        <div class="pd-field">
                          <span class="pd-label">字号（pt）</span>
                          <input class="pd-input" type="number" min="6" max="48" step="0.5" :aria-label="table.activeCellMeta ? '单元格字号' : '字号'" :data-testid="table.activeCellMeta ? 'prop-cell-style-font-size' : 'prop-style-font-size'" :value="style.targetFontSize" @change="style.onFontSizeChange" />
                        </div>
                      </div>
                      <div class="cell-style-row">
                        <div class="format-group" role="group" aria-label="文字修饰">
                          <PfTip content="加粗"><button type="button" class="format-btn" :class="{ active: style.targetBold }" :aria-label="table.activeCellMeta ? '单元格加粗' : '加粗'" :data-testid="table.activeCellMeta ? 'prop-cell-style-bold' : 'prop-style-bold'" @click="style.toggleBold"><PfIcon name="bold" :size="14" /></button></PfTip>
                          <PfTip content="斜体"><button type="button" class="format-btn" :class="{ active: style.targetItalic }" :aria-label="table.activeCellMeta ? '单元格斜体' : '斜体'" :data-testid="table.activeCellMeta ? 'prop-cell-style-italic' : 'prop-style-italic'" @click="style.toggleItalic"><PfIcon name="italic" :size="14" /></button></PfTip>
                          <PfTip content="下划线"><button type="button" class="format-btn" :class="{ active: style.targetUnderline }" :aria-label="table.activeCellMeta ? '单元格下划线' : '下划线'" :data-testid="table.activeCellMeta ? 'prop-cell-style-underline' : 'prop-style-underline'" @click="style.toggleUnderline"><PfIcon name="underline" :size="14" /></button></PfTip>
                        </div>
                        <div class="cell-align-group" role="group" :aria-label="table.activeCellMeta ? '单元格水平对齐' : '水平对齐'">
                          <PfTip content="左对齐"><button type="button" class="format-btn" :class="{ active: style.targetAlign === 'left' }" :aria-label="table.activeCellMeta ? '单元格左对齐' : '左对齐'" :data-testid="table.activeCellMeta ? 'prop-cell-style-align-left' : 'prop-style-align-left'" @click="style.setAlign('left')"><PfIcon name="alignLeft" :size="14" /></button></PfTip>
                          <PfTip content="居中"><button type="button" class="format-btn" :class="{ active: style.targetAlign === 'center' }" :aria-label="table.activeCellMeta ? '单元格居中对齐' : '居中'" :data-testid="table.activeCellMeta ? 'prop-cell-style-align-center' : 'prop-style-align-center'" @click="style.setAlign('center')"><PfIcon name="alignCenter" :size="14" /></button></PfTip>
                          <PfTip content="右对齐"><button type="button" class="format-btn" :class="{ active: style.targetAlign === 'right' }" :aria-label="table.activeCellMeta ? '单元格右对齐' : '右对齐'" :data-testid="table.activeCellMeta ? 'prop-cell-style-align-right' : 'prop-style-align-right'" @click="style.setAlign('right')"><PfIcon name="alignRight" :size="14" /></button></PfTip>
                        </div>
                      </div>
                      <div class="style-two-col">
                        <div class="pd-field">
                          <span class="pd-label">垂直对齐</span>
                          <select class="pd-select" :aria-label="table.activeCellMeta ? '单元格垂直对齐' : '垂直对齐'" :data-testid="table.activeCellMeta ? 'prop-cell-style-valign' : 'prop-style-vertical-align'" :value="style.targetVerticalAlign" @change="style.onStyleVerticalChange">
                            <option value="top">顶部</option>
                            <option value="middle">居中</option>
                            <option value="bottom">底部</option>
                          </select>
                        </div>
                        <div class="pd-field">
                          <span class="pd-label">行高</span>
                          <input class="pd-input" type="number" min="1" max="3" step="0.05" :aria-label="table.activeCellMeta ? '单元格行高' : '行高'" :data-testid="table.activeCellMeta ? 'prop-cell-style-line-height' : 'prop-style-line-height'" :value="style.targetLineHeight" @change="style.onStyleLineHeightChange" />
                        </div>
                        <div class="pd-field style-field-span">
                          <span class="pd-label">文字颜色</span>
                          <ColorPicker
                            :model-value="style.targetTextColor"
                            clearable
                            :title="table.activeCellMeta ? '单元格文字颜色' : '文字颜色'"
                            :aria-label="table.activeCellMeta ? '单元格文字颜色' : '文字颜色'"
                            :test-id="table.activeCellMeta ? 'prop-cell-style-text-color' : 'prop-text-color'"
                            @update:model-value="style.onTextColorChange"
                          />
                        </div>
                      </div>
                      <div class="style-two-col style-padding-grid">
                        <div v-for="pad in paddingFields" :key="pad.key" class="pd-field">
                          <span class="pd-label">{{ pad.label }}（mm）</span>
                          <input
                            class="pd-input"
                            type="number"
                            min="0"
                            step="0.5"
                            placeholder="默认"
                            :aria-label="table.activeCellMeta ? `单元格${pad.label}` : pad.label"
                            :data-testid="table.activeCellMeta ? `prop-cell-style-padding-${pad.suffix}` : `prop-style-padding-${pad.suffix}`"
                            :value="table.activeCellMeta ? style.selectedCellPaddingValue(pad.key) : style.selectedElementPaddingValue(pad.key)"
                            @change="style.onStylePaddingChange(pad.key, $event)"
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  <section class="prop-section" :data-testid="table.activeCellMeta ? 'cell-bg-border-section' : 'element-bg-border-section'">
                    <div class="prop-section-title">
                      <span class="prop-section-icon" aria-hidden="true"><PfIcon name="style" :size="13" /></span>
                      <span>背景与边框</span>
                    </div>
                    <div class="pd-form">
                      <div class="pd-field">
                        <span class="pd-label">背景色</span>
                        <ColorPicker
                          :model-value="style.targetBackgroundColor"
                          clearable
                          :title="table.activeCellMeta ? '单元格背景色' : '背景色'"
                          :aria-label="table.activeCellMeta ? '单元格背景色' : '背景色'"
                          :test-id="table.activeCellMeta ? 'prop-cell-style-bg-color' : 'prop-bg-color'"
                          @update:model-value="style.onBackgroundColorChange"
                        />
                      </div>
                      <div class="style-two-col">
                        <div class="pd-field">
                          <span class="pd-label">边框线型</span>
                          <select class="pd-select" :aria-label="table.activeCellMeta ? '单元格边框线型' : '边框线型'" :data-testid="table.activeCellMeta ? 'prop-cell-style-border-style' : 'prop-border-style'" :value="style.targetBorderStyle" @change="style.onBorderStyleChange">
                            <option value="none">无</option>
                            <option v-for="opt in borderStyleOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                          </select>
                        </div>
                        <div class="pd-field">
                          <span class="pd-label">线宽（mm）</span>
                          <input class="pd-input" type="number" min="0" max="5" step="0.1" :aria-label="table.activeCellMeta ? '单元格边框宽度' : '边框宽度'" :data-testid="table.activeCellMeta ? 'prop-cell-style-border-width' : 'prop-border-width'" :value="style.targetBorderWidth" @change="style.onBorderWidthChange" />
                        </div>
                      </div>
                      <div class="pd-field">
                        <span class="pd-label">边框颜色</span>
                        <ColorPicker
                          :model-value="style.targetBorderColor"
                          clearable
                          :title="table.activeCellMeta ? '单元格边框颜色' : '边框颜色'"
                          :aria-label="table.activeCellMeta ? '单元格边框颜色' : '边框颜色'"
                          :test-id="table.activeCellMeta ? 'prop-cell-style-border-color' : 'prop-border-color'"
                          @update:model-value="style.onBorderColorChange"
                        />
                      </div>
                      <label class="prop-switch-row">
                        <span>分边设置</span>
                        <input type="checkbox" class="pd-switch" aria-label="分边设置" data-testid="prop-border-per-side" :checked="style.hasPerSide" @change="style.setPerSide(($event.target as HTMLInputElement).checked)" />
                      </label>
                      <div v-if="style.hasPerSide" class="border-side-grid">
                        <div v-for="side in (['top', 'right', 'bottom', 'left'] as const)" :key="side" class="border-side-row">
                          <span class="border-side-label">{{ side === 'top' ? '上' : side === 'right' ? '右' : side === 'bottom' ? '下' : '左' }}</span>
                          <select class="pd-select border-side-style" :aria-label="`${side} 线型`" :data-testid="`prop-border-${side}-style`" :value="style.borderSideValue(side).style" @change="style.onBorderSideStyleChange(side, $event)">
                            <option value="none">无</option>
                            <option v-for="opt in borderStyleOptions" :key="opt.value" :value="opt.value">{{ opt.label }}</option>
                          </select>
                          <input class="pd-input border-side-width" type="number" min="0" max="5" step="0.1" :aria-label="`${side} 宽度`" :data-testid="`prop-border-${side}-width`" :value="style.borderSideValue(side).widthMm" @change="style.onBorderSideWidthChange(side, $event)" />
                          <ColorPicker
                            :model-value="style.borderSideValue(side).color"
                            compact
                            :show-hex="false"
                            clearable
                            :title="`${side} 颜色`"
                            :aria-label="`${side} 颜色`"
                            :test-id="`prop-border-${side}-color`"
                            @update:model-value="style.onBorderSideColorUpdate(side, $event)"
                          />
                        </div>
                      </div>
                    </div>
                  </section>

                  <section v-if="!table.activeCellMeta" class="prop-section">
                    <div class="prop-section-title">
                      <span class="prop-section-icon" aria-hidden="true"><PfIcon name="layers" :size="13" /></span>
                      <span>层级</span>
                    </div>
                    <div class="pd-form">
                      <div class="pd-field">
                        <label class="pd-label" for="prop-z-index">层级值</label>
                        <input id="prop-z-index" class="pd-input" type="number" step="1" placeholder="自动" aria-label="层级值" data-testid="prop-z-index" :value="selectedStyle.zIndex ?? ''" @change="style.onZIndexChange" />
                      </div>
                    </div>
                  </section>

                  <section v-if="!table.activeCellMeta && selected.type === 'divider'" class="prop-section">
                    <div class="prop-section-title">
                      <span class="prop-section-icon" aria-hidden="true"><PfIcon name="divider" :size="13" /></span>
                      <span>分割线</span>
                    </div>
                    <div class="pd-form">
                      <div class="pd-field">
                        <span class="pd-label">线条颜色</span>
                        <ColorPicker
                          :model-value="selected.style?.lineColor || '#333333'"
                          clearable
                          title="线条颜色"
                          aria-label="线条颜色"
                          test-id="prop-divider-color"
                          @update:model-value="style.onDividerColorChange"
                        />
                      </div>
                      <div class="style-two-col">
                        <div class="pd-field">
                          <span class="pd-label">粗细（mm）</span>
                          <input class="pd-input" type="number" min="0.1" max="3" step="0.1" aria-label="线条粗细" data-testid="prop-divider-thickness" :value="selected.style?.lineWidthMm ?? 0.4" @change="style.onStyleChange({ lineWidthMm: Math.min(3, Math.max(0.1, Number(($event.target as HTMLInputElement).value) || 0.4)) })" />
                        </div>
                        <div class="pd-field">
                          <span class="pd-label">线型</span>
                          <select class="pd-select" aria-label="线型" data-testid="prop-divider-style" :value="selected.style?.lineStyle || 'solid'" @change="style.onStyleChange({ lineStyle: ($event.target as HTMLSelectElement).value as ElementStyle['lineStyle'] })">
                            <option value="solid">实线</option>
                            <option value="dashed">虚线</option>
                            <option value="dotted">点线</option>
                          </select>
                        </div>
                      </div>
                    </div>
                  </section>
                </template>
                <div v-else class="prop-empty">
                  <div class="prop-empty-card">
                    <span class="prop-empty-icon" aria-hidden="true"><PfIcon name="style" :size="20" /></span>
                    <strong class="prop-empty-title">未选中元素</strong>
                    <span class="prop-empty-desc">在画布或图层中选择一个元素</span>
                  </div>
                </div>
              </template>
            </div>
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

.icon-btn.active {
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  color: var(--pd-accent, #165dff);
}

.prop-more {
  position: relative;
  display: inline-flex;
}

.prop-more-menu {
  position: absolute;
  top: 30px;
  right: 0;
  z-index: 30;
  width: 172px;
  padding: 4px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 8px;
  background: var(--pd-surface, #fff);
  box-shadow: 0 14px 34px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.06);
}

.prop-more-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 32px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--pf-text);
  font: inherit;
  font-size: 12.5px;
  text-align: left;
  cursor: pointer;
}

.prop-more-item.is-danger {
  color: #b42318;
}

.prop-more-item.is-danger:hover {
  background: rgba(229, 62, 62, 0.08);
}

.prop-more-shortcut {
  margin-left: auto;
  color: #9aa3b2;
  font-family: Consolas, monospace;
  font-size: 10.5px;
}

.prop-more-item:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: -2px;
}

.format-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 26px;
  height: 26px;
  padding: 0 4px;
  border: 1px solid transparent;
  border-radius: 6px;
  background: transparent;
  color: var(--pd-text, #2a2e37);
  font: inherit;
  font-size: 12px;
  cursor: pointer;
}

.format-dd-btn {
  gap: 3px;
  padding: 0 7px;
}

.format-btn-text {
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
}

.format-dd-arrow {
  opacity: 0.6;
  transition: transform 0.14s ease;
}

.format-dd-arrow.up {
  transform: rotate(180deg);
}

.format-btn:hover:not(:disabled) {
  background: var(--pd-sidebar-hover, #f0f3f9);
}

.format-btn.active {
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  border-color: rgba(22, 93, 255, 0.35);
  color: var(--pd-accent, #165dff);
}

.format-btn:disabled {
  opacity: 0.42;
  cursor: not-allowed;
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
  padding: 8px 8px 28px;
}

.prop-pane .pd-field {
  gap: 4px;
}

.prop-pane .pd-label {
  font-size: 11px;
  line-height: 1.4;
  color: var(--pf-text-muted);
}

.prop-pane .pd-input,
.prop-pane .pd-select {
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: 7px;
  font-size: 12px;
}

.prop-pane textarea.pd-input {
  height: auto;
  min-height: 52px;
  padding: 7px 8px;
  line-height: 1.5;
}

.prop-pane .pd-form {
  gap: 10px;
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
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 9px 10px 11px;
  margin-bottom: 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: var(--pd-surface, #ffffff);
  box-sizing: border-box;
}

.prop-section:last-of-type {
  margin-bottom: 0;
}

.prop-section-title {
  display: flex;
  align-items: center;
  gap: 7px;
  min-height: 22px;
  margin-bottom: 0;
  font-size: 11px;
  font-weight: 600;
  line-height: 1.4;
  color: var(--pf-text-secondary);
}

.prop-section-icon {
  width: 22px;
  height: 22px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  color: var(--pd-accent, #165dff);
  box-shadow: inset 0 0 0 1px rgba(22, 93, 255, 0.12);
}

.prop-kind {
  margin-left: auto;
  padding: 1px 5px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 4px;
  background: #f5f7fa;
  color: var(--pf-text-muted);
  font-size: 10.5px;
  font-weight: 500;
  line-height: 1.45;
}

.prop-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 100%;
  padding-bottom: 40px;
  box-sizing: border-box;
}

.prop-empty-card {
  width: 100%;
  padding: 30px 18px 26px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  border: 1px dashed #dbe2ee;
  border-radius: 8px;
  background: #fbfcfe;
  text-align: center;
}

.prop-empty-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 3px;
  border-radius: 10px;
  background: rgba(22, 93, 255, 0.08);
  color: var(--pd-accent, #165dff);
  box-shadow: inset 0 0 0 1px rgba(22, 93, 255, 0.12);
}

.prop-empty-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--pf-text);
}

.prop-empty-desc {
  font-size: 11.5px;
  line-height: 1.6;
  color: #7c8a9e;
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
  height: 30px;
  display: flex;
  align-items: center;
  padding: 0 8px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: #f7f9fc;
}

.field-code-row .icon-btn.small,
.bind-row .icon-btn.small {
  width: 30px;
  height: 30px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: var(--pd-surface, #ffffff);
  color: var(--pf-text-muted);
}

.field-code-row .icon-btn.small:hover:not(:disabled),
.bind-row .icon-btn.small:hover:not(:disabled) {
  border-color: rgba(22, 93, 255, 0.45);
  background: var(--pd-hover-tint, #ecf5ff);
  color: var(--pd-accent, #165dff);
}

.prop-switch-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 6px 12px;
}

.prop-switch-row {
  display: inline-flex;
  align-items: center;
  justify-content: flex-start;
  gap: 8px;
  width: fit-content;
  max-width: 100%;
  min-height: 24px;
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
  gap: 6px 8px;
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
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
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

.table-ops {
  display: flex;
  align-items: center;
  gap: 2px;
  margin-bottom: 0;
  padding: 4px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: #fafbfd;
  flex-wrap: nowrap;
}

.table-ops .table-op-btn {
  flex: 1 1 0;
}

.table-op-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 3px;
  min-width: 0;
  height: 28px;
  padding: 0 4px;
  border: 1px solid var(--pd-border-soft, #dfe4ee);
  border-radius: 6px;
  background: var(--pd-surface, #fff);
  color: var(--pd-text, #2a2e37);
  font: inherit;
  font-size: 11.5px;
  white-space: nowrap;
  cursor: pointer;
  transition: background 0.14s ease, border-color 0.14s ease, color 0.14s ease;
}

.table-op-btn.is-icon-only {
  width: 28px;
  min-width: 28px;
  padding: 0;
}

.table-ops .table-op-btn {
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--pf-text-secondary);
}

.table-ops .table-op-btn.is-icon-only {
  width: auto;
  min-width: 0;
  padding: 0;
}

.table-ops-sep {
  flex: 0 0 auto;
  width: 1px;
  height: 16px;
  margin: 0 1px;
  background: #e3e8f0;
}

.common-header-actions {
  display: flex;
  align-items: center;
  gap: 5px;
  margin-bottom: 8px;
}

.common-header-actions .common-header-save {
  flex: 1 1 auto;
  height: 28px;
}













.table-op-btn:hover:not(:disabled) {
  border-color: rgba(22, 93, 255, 0.4);
  background: var(--pd-hover-tint, #ecf5ff);
  color: var(--pd-accent, #165dff);
}

.table-ops .table-op-btn:hover:not(:disabled) {
  border-color: transparent;
  background: #ecf5ff;
  color: var(--pd-accent, #165dff);
}

.table-ops .table-op-btn.is-destructive:hover:not(:disabled) {
  background: rgba(229, 62, 62, 0.08);
  color: #b42318;
}

.table-op-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}

.table-op-btn:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}

.table-op-btn span {
  overflow: hidden;
  text-overflow: ellipsis;
}

.tool-sep {
  width: 1px;
  height: 16px;
  background: var(--pd-border-soft, #ebeef5);
  margin: 0 2px;
}








.cell-inspector-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.cell-dim-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}

.cell-dim-grid .pd-input {
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  font-size: 12px;
}

.cell-field-tabs {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.cell-field-tab {
  border: 1px solid var(--pd-border-soft, #dfe4ee);
  border-radius: 4px;
  padding: 2px 6px;
  background: var(--pd-surface, #fff);
  color: var(--pf-text-secondary);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
}

.cell-field-tab.active {
  border-color: var(--pd-accent, #165dff);
  background: #f0f5ff;
  color: var(--pd-accent, #165dff);
}

.table-cell-inspector {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 9px;
  border: 1px solid #dbe5f5;
  border-radius: 7px;
  background: #f7faff;
  margin-bottom: 0;
}

.cell-style-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
}

.cell-style-row > .pd-label {
  flex: 0 0 auto;
}

.format-group,
.cell-align-group {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 2px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: #fafbfd;
  flex: 0 0 auto;
}

.prop-pane .cell-valign {
  flex: 1;
  min-width: 0;
  height: 28px;
  min-height: 28px;
  font-size: 11.5px;
}

.cell-font-row {
  gap: 5px;
}

.prop-pane .cell-font-family {
  flex: 1;
  min-width: 0;
  height: 28px;
  min-height: 28px;
  padding: 3px 5px;
  font-size: 11.5px;
}

.prop-pane .cell-style-row .format-btn {
  flex: 0 0 auto;
  min-width: 28px;
  width: 28px;
  height: 26px;
  border: 0;
  border-radius: 5px;
  background: transparent;
  color: var(--pf-text-secondary);
}

.prop-pane .cell-style-row .format-btn:hover:not(:disabled) {
  background: #ecf5ff;
  color: var(--pd-accent, #165dff);
}

.prop-pane .cell-style-row .format-btn.active {
  border-color: transparent;
  background: rgba(22, 93, 255, 0.12);
  color: var(--pd-accent, #165dff);
}

.prop-pane .cell-font-size {
  width: 48px;
  flex: 0 0 48px;
  height: 28px;
  min-height: 28px;
  padding: 3px 5px;
  font-size: 11.5px;
}

.border-side-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 4px;
}

.border-side-row {
  display: flex;
  align-items: center;
  gap: 4px;
  min-width: 0;
}

.border-side-label {
  width: 16px;
  font-size: 11px;
  color: var(--pf-text-muted);
  flex: 0 0 16px;
}

.prop-pane .border-side-style {
  flex: 1;
  min-width: 0;
  height: 28px;
  min-height: 28px;
  font-size: 11.5px;
}

.prop-pane .border-side-width {
  width: 48px;
  flex: 0 0 48px;
  height: 28px;
  min-height: 28px;
  padding: 3px 5px;
  font-size: 11.5px;
}

.image-prop-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.image-thumb {
  width: 44px;
  height: 44px;
  object-fit: contain;
  border: 1px solid var(--pd-border-soft, #ebeef5);
  border-radius: 4px;
  background: #fafafa;
}

.upload-btn {
  position: relative;
  overflow: hidden;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 26px;
  padding: 0 10px;
  cursor: pointer;
}

.icon-btn:focus-visible,
.format-btn:focus-visible,
.rail-btn:focus-visible,
.rail-tab:focus-visible,
.pd-tab:focus-visible,
.pd-button:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}
</style>
