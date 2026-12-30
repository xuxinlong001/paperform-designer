<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useDesignerStore } from '../stores/designer'
import type { CalcRule, FieldValue } from '../model/types'
import { getFieldWidget, isPlainControlWidget } from '../utils/fieldWidget'
import PfIcon from './PfIcon.vue'
import {
  RULE_OPERATORS,
  operatorsForField,
  buildRuleFromDraft,
  defaultFieldActionValue,
  defaultFieldConditionValue,
  describeValue,
  fieldLabel,
  getValueOptions,
  nextRuleId,
  parseRuleToDraft,
  type RuleDraft,
  type RuleDraftCondition,
  type ValueOption
} from '../utils/rules'
import PfTip from './PfTip.vue'

const store = useDesignerStore()
const draft = ref<RuleDraft | null>(null)
const editingIndex = ref<number | null>(null)
const adding = ref(false)
const formError = ref('')
const menuIndex = ref<number | null>(null)

function closeRuleMenu() {
  menuIndex.value = null
}

function toggleRuleMenu(index: number) {
  menuIndex.value = menuIndex.value === index ? null : index
}

function handleRuleMenuMousedown(event: MouseEvent) {
  if (menuIndex.value == null) return
  const target = event.target as Element | null
  if (target?.closest('.rule-menu') || target?.closest('[data-testid^="rule-more-"]')) return
  menuIndex.value = null
}

function handleRuleMenuKeydown(event: KeyboardEvent) {
  if (event.key !== 'Escape' || menuIndex.value == null) return
  event.stopPropagation()
  menuIndex.value = null
}

onMounted(() => {
  document.addEventListener('mousedown', handleRuleMenuMousedown)
  document.addEventListener('keydown', handleRuleMenuKeydown)
})

onBeforeUnmount(() => {
  document.removeEventListener('mousedown', handleRuleMenuMousedown)
  document.removeEventListener('keydown', handleRuleMenuKeydown)
})

const rules = computed<CalcRule[]>(() => store.rules)
const fieldEntries = computed(() =>
  Object.entries(store.fieldsDef).filter(([, def]) => !isPlainControlWidget(getFieldWidget(def)))
)

const targetEntries = computed(() => {
  const triggerFields = draft.value?.triggerFields ?? []
  return fieldEntries.value.filter(
    ([name]) => !triggerFields.includes(name) || name === draft.value?.targetField
  )
})

const targetValueOptions = computed<ValueOption[] | null>(() => {
  const fieldName = draft.value?.targetField ?? ''
  const def = store.fieldsDef[fieldName]
  if (!def) return null
  const options = getValueOptions(def, fieldName)
  if (!options) return null
  const widget = getFieldWidget(def)
  const list =
    widget === 'checkGroup' || widget === 'select'
      ? [{ value: '', label: '未选（空）' }, ...options]
      : options
  const current = String(draft.value?.targetValue ?? '')
  if (!list.some((opt) => valueToRaw(opt.value) === current)) {
    list.push({ value: draft.value?.targetValue ?? '', label: describeValue(store.fieldsDef, fieldName, draft.value?.targetValue) })
  }
  return list
})

watch(
  () => store.template?.templateVersion,
  () => {
    cancelEdit()
  }
)

function valueToRaw(value: FieldValue): string {
  return typeof value === 'boolean' ? (value ? 'true' : 'false') : value
}

function rawToValue(_fieldName: string, raw: string): FieldValue {
  return raw
}

function ruleDisplayName(rule: CalcRule, index: number): string {
  return rule.name || rule.id || `规则 ${index + 1}`
}

interface RuleFlowItem {
  fieldLabel: string
  fieldCode: string
  opLabel: string
  valueLabel: string
}

interface RuleFlowAction {
  fieldLabel: string
  fieldCode: string
  valueLabel: string
}

const OP_TEXT: Record<string, string> = {
  eq: '等于',
  neq: '不等于',
  ne: '不等于',
  gt: '大于',
  gte: '大于等于',
  lt: '小于',
  lte: '小于等于',
  in: '属于',
  empty: '为空',
  notEmpty: '不为空'
}

function conditionItems(rule: CalcRule): { items: RuleFlowItem[]; logic: string } {
  const items: RuleFlowItem[] = []
  let logic = '且'
  const walk = (node: unknown) => {
    if (!node || typeof node !== 'object') return
    const obj = node as Record<string, unknown>
    if (Array.isArray(obj.any)) {
      logic = '或'
      obj.any.forEach(walk)
      return
    }
    if (Array.isArray(obj.all)) {
      if (!Array.isArray((rule.when as Record<string, unknown> | undefined)?.all)) logic = '且'
      obj.all.forEach(walk)
      return
    }
    const field = typeof obj.field === 'string' ? obj.field : ''
    if (!field) return
    const op = typeof obj.op === 'string' && obj.op ? obj.op : 'eq'
    const def = store.fieldsDef[field]
    items.push({
      fieldLabel: def?.describe || field,
      fieldCode: field,
      opLabel: OP_TEXT[op] || op,
      valueLabel: op === 'empty' || op === 'notEmpty' ? '' : describeValue(store.fieldsDef, field, obj.value)
    })
  }
  walk(rule.when)
  return { items, logic }
}

function actionItem(actions: unknown): RuleFlowAction | null {
  if (!Array.isArray(actions)) return null
  for (const raw of actions) {
    if (!raw || typeof raw !== 'object') continue
    const action = raw as Record<string, unknown>
    const field = typeof action.field === 'string' ? action.field : ''
    if (!field) continue
    const def = store.fieldsDef[field]
    return {
      fieldLabel: def?.describe || field,
      fieldCode: field,
      valueLabel: describeValue(store.fieldsDef, field, action.value)
    }
  }
  return null
}

function ruleThenItem(rule: CalcRule): RuleFlowAction | null {
  return actionItem(rule.then)
}

function ruleElseItem(rule: CalcRule): RuleFlowAction | null {
  return actionItem(rule.else)
}

function isEnabled(rule: CalcRule): boolean {
  if (rule.enabled === false) return false
  if (rule.enabled === true) return true
  const status = (rule as unknown as Record<string, unknown>).status
  return status !== false && status !== '0' && status !== 0
}

function startAdd() {
  closeRuleMenu()
  draft.value = {
    id: nextRuleId(rules.value),
    name: `联动规则 ${rules.value.length + 1}`,
    enabled: true,
    triggerType: 1,
    triggerFields: [],
    mode: 'all',
    conditions: [],
    targetField: '',
    targetValue: '',
    elseEnabled: false,
    elseValue: ''
  }
  editingIndex.value = null
  adding.value = true
  formError.value = ''
}

function startEdit(index: number) {
  const rule = rules.value[index]
  if (!rule) return
  closeRuleMenu()
  draft.value = parseRuleToDraft(rule as unknown as Record<string, unknown>, store.fieldsDef)
  editingIndex.value = index
  adding.value = false
  formError.value = ''
}

function cancelEdit() {
  closeRuleMenu()
  draft.value = null
  editingIndex.value = null
  adding.value = false
  formError.value = ''
}

function onToggleEnabled(index: number, event: Event) {
  store.toggleRuleEnabled(index, (event.target as HTMLInputElement).checked)
}

function onDraftEnabledChange(event: Event) {
  if (!draft.value) return
  draft.value.enabled = (event.target as HTMLInputElement).checked
}

function onModeChange(mode: 'all' | 'any') {
  if (!draft.value) return
  draft.value.mode = mode
}

function onNameInput(event: Event) {
  if (!draft.value) return
  draft.value.name = (event.target as HTMLInputElement).value
}

function toggleTrigger(fieldName: string) {
  if (!draft.value) return
  const index = draft.value.triggerFields.indexOf(fieldName)
  if (index >= 0) {
    draft.value.triggerFields.splice(index, 1)
    draft.value.conditions = draft.value.conditions.filter((item) => item.field !== fieldName)
    if (draft.value.targetField === fieldName) {
      draft.value.targetField = ''
      draft.value.targetValue = ''
      draft.value.elseValue = ''
    }
    return
  }
  draft.value.triggerFields.push(fieldName)
  const def = store.fieldsDef[fieldName]
  draft.value.conditions.push({
    field: fieldName,
    op: 'eq',
    value: defaultFieldConditionValue(def, fieldName)
  })
}

function findCondition(fieldName: string): RuleDraftCondition | undefined {
  return draft.value?.conditions.find((item) => item.field === fieldName)
}

function conditionOp(fieldName: string): string {
  return findCondition(fieldName)?.op ?? 'eq'
}

function isNoValueOp(op: string): boolean {
  return op === 'empty' || op === 'notEmpty'
}

function valueOptionsFor(fieldName: string): ValueOption[] | null {
  return getValueOptions(store.fieldsDef[fieldName], fieldName)
}

function inputTypeForField(fieldName: string): 'text' | 'number' | 'date' {
  const widget = getFieldWidget(store.fieldsDef[fieldName])
  if (widget === 'number') return 'number'
  if (widget === 'date') return 'date'
  return 'text'
}

function operatorLabel(op: string): string {
  const hit = RULE_OPERATORS.find((item) => item.value === op)
  if (hit) return hit.label
  if (op === 'empty') return '为空'
  if (op === 'notEmpty') return '不为空'
  if (op === 'ne') return '不等于'
  if (op === 'in') return '属于'
  return op
}

function conditionValueRaw(fieldName: string): string {
  const condition = findCondition(fieldName)
  return valueToRaw(condition?.value ?? '')
}

function onConditionOpChange(fieldName: string, event: Event) {
  const condition = findCondition(fieldName)
  if (!condition) return
  const op = (event.target as HTMLSelectElement).value
  condition.op = op
  if (!isNoValueOp(op) && (condition.value === '' || condition.value === undefined)) {
    condition.value = defaultFieldConditionValue(store.fieldsDef[fieldName], fieldName)
  }
}

function onConditionValueChange(fieldName: string, event: Event) {
  const condition = findCondition(fieldName)
  if (!condition) return
  const raw = (event.target as HTMLInputElement | HTMLSelectElement).value
  condition.value = rawToValue(fieldName, raw)
}

function onTargetFieldChange(event: Event) {
  if (!draft.value) return
  const fieldName = (event.target as HTMLSelectElement).value
  const def = store.fieldsDef[fieldName]
  draft.value.targetField = fieldName
  draft.value.targetValue = defaultFieldActionValue(def, fieldName)
  draft.value.elseValue = defaultFieldActionValue(def, fieldName)
}

function targetValueRaw(kind: 'then' | 'else'): string {
  if (!draft.value) return ''
  return valueToRaw(kind === 'else' ? draft.value.elseValue : draft.value.targetValue)
}

function onTargetValueChange(kind: 'then' | 'else', event: Event) {
  if (!draft.value) return
  const raw = (event.target as HTMLInputElement | HTMLSelectElement).value
  const value = rawToValue(draft.value.targetField, raw)
  if (kind === 'else') draft.value.elseValue = value
  else draft.value.targetValue = value
}

function onElseEnabledChange(event: Event) {
  if (!draft.value) return
  draft.value.elseEnabled = (event.target as HTMLInputElement).checked
  if (draft.value.elseEnabled && !draft.value.elseValue && draft.value.targetField) {
    draft.value.elseValue = defaultFieldActionValue(
      store.fieldsDef[draft.value.targetField],
      draft.value.targetField
    )
  }
}

function saveDraft() {
  if (!draft.value) return
  closeRuleMenu()
  const current = draft.value
  if (current.triggerFields.length === 0) {
    formError.value = '请至少选择一个触发字段'
    return
  }
  if (!current.targetField) {
    formError.value = '请选择要改变的目标字段'
    return
  }
  if (current.triggerFields.includes(current.targetField)) {
    formError.value = '目标字段不能与触发字段相同（避免自身触发死循环）'
    return
  }
  if (current.id.trim()) {
    const duplicate = rules.value.some(
      (rule, index) => index !== editingIndex.value && rule.id === current.id.trim()
    )
    if (duplicate) {
      formError.value = `规则标识 ${current.id} 已存在，请修改名称或取消后重试`
      return
    }
  }
  const existing =
    editingIndex.value != null
      ? (rules.value[editingIndex.value] as unknown as Record<string, unknown>)
      : undefined
  const built = buildRuleFromDraft(current, store.fieldsDef, existing) as unknown as CalcRule
  if (editingIndex.value != null) {
    store.setRule(editingIndex.value, built)
    ElMessage.success(`已更新规则：${ruleDisplayName(built, editingIndex.value)}`)
  } else {
    store.addRule(built)
    ElMessage.success(`已新增规则：${ruleDisplayName(built, rules.value.length - 1)}`)
  }
  cancelEdit()
}

function removeRule(index: number) {
  closeRuleMenu()
  store.removeRule(index)
  if (editingIndex.value === index) cancelEdit()
  else if (editingIndex.value != null && editingIndex.value > index) editingIndex.value -= 1
  ElMessage.success('已删除规则（保存模板后生效）')
}
</script>

<template>
  <section class="rules-panel" data-testid="rules-panel">
    <div class="rules-head">
      <span class="prop-section-icon" aria-hidden="true"><PfIcon name="rules" :size="13" /></span>
      <div class="rules-title">触发事件</div>
      <PfTip v-if="!draft" content="新增触发事件规则">
        <button
          type="button"
          class="pd-button rules-add-btn"
          aria-label="新增触发事件规则"
          data-testid="rule-add"
          @click="startAdd"
        >
          <PfIcon name="plus" :size="13" />
          <span>新增</span>
        </button>
      </PfTip>
    </div>

    <div v-if="rules.length === 0 && !draft" class="rules-empty" data-testid="rules-empty">
      <span class="rules-empty-icon" aria-hidden="true"><PfIcon name="rules" :size="20" /></span>
      <strong class="rules-empty-title">暂无触发事件</strong>
      <span>点击上方「新增」创建规则</span>
    </div>

    <div v-else class="rule-list" data-testid="rule-list">
      <div
        v-for="(rule, index) in rules"
        :key="rule.id || index"
        class="rule-card"
        :class="{ disabled: !isEnabled(rule), editing: editingIndex === index }"
        :data-testid="`rule-card-${index}`"
      >
        <div class="rule-card-head">
          <PfTip :content="isEnabled(rule) ? '已启用' : '已停用'">
            <label class="rule-enabled-switch">
              <input
                type="checkbox"
                class="pd-switch"
                :checked="isEnabled(rule)"
                :aria-label="`${isEnabled(rule) ? '停用' : '启用'}规则 ${ruleDisplayName(rule, index)}`"
                :data-testid="`rule-enabled-${index}`"
                @change="onToggleEnabled(index, $event)"
              />
            </label>
          </PfTip>
          <PfTip :content="ruleDisplayName(rule, index)">
            <strong class="rule-name" :data-testid="`rule-name-${index}`">
              {{ ruleDisplayName(rule, index) }}
            </strong>
          </PfTip>
          <div class="rule-card-actions">
            <PfTip content="编辑规则" :trigger-disabled="editingIndex === index">
              <button
                type="button"
                class="icon-btn"
                aria-label="编辑规则"
                :disabled="editingIndex === index"
                :data-testid="`rule-edit-${index}`"
                @click="startEdit(index)"
              >
                <PfIcon name="edit" :size="14" />
              </button>
            </PfTip>
            <PfTip content="更多操作">
              <button
                type="button"
                class="icon-btn"
                :class="{ active: menuIndex === index }"
                aria-label="更多操作"
                aria-haspopup="menu"
                :aria-expanded="menuIndex === index"
                :data-testid="`rule-more-${index}`"
                @click.stop="toggleRuleMenu(index)"
              >
                <PfIcon name="more" :size="14" />
              </button>
            </PfTip>
            <div v-if="menuIndex === index" class="rule-menu" role="menu" aria-label="规则操作" @click.stop>
              <PfTip content="删除规则">
                <button
                  type="button"
                  class="rule-menu-item"
                  role="menuitem"
                  aria-label="删除规则"
                  :data-testid="`rule-delete-${index}`"
                  @click="removeRule(index)"
                >
                  <PfIcon name="trash" :size="14" />
                  <span>删除规则</span>
                </button>
              </PfTip>
            </div>
          </div>
        </div>
        <div class="rule-flow" :data-testid="`rule-summary-${index}`">
          <div v-if="conditionItems(rule).items.length" class="rule-flow-row">
            <span class="rule-flow-tag">条件</span>
            <template v-for="(item, ci) in conditionItems(rule).items" :key="`${item.fieldCode}-${ci}`">
              <span v-if="ci > 0" class="rule-logic-token">{{ conditionItems(rule).logic }}</span>
              <PfTip :content="item.fieldCode"><span class="rule-token field">{{ item.fieldLabel }}</span></PfTip>
              <span class="rule-token op">{{ item.opLabel }}</span>
              <span v-if="item.valueLabel" class="rule-token value">{{ item.valueLabel }}</span>
            </template>
          </div>
          <div v-if="ruleThenItem(rule)" class="rule-flow-row">
            <span class="rule-flow-tag">目标</span>
            <PfTip :content="ruleThenItem(rule)!.fieldCode"><span class="rule-token field">{{ ruleThenItem(rule)!.fieldLabel }}</span></PfTip>
            <PfIcon name="chevronRight" :size="11" />
            <span class="rule-token value">{{ ruleThenItem(rule)!.valueLabel }}</span>
          </div>
          <div v-if="ruleElseItem(rule)" class="rule-flow-row">
            <span class="rule-flow-tag">否则</span>
            <PfTip :content="ruleElseItem(rule)!.fieldCode"><span class="rule-token field">{{ ruleElseItem(rule)!.fieldLabel }}</span></PfTip>
            <PfIcon name="chevronRight" :size="11" />
            <span class="rule-token value">{{ ruleElseItem(rule)!.valueLabel }}</span>
          </div>
        </div>
      </div>
    </div>

    <div v-if="draft" class="rule-editor" data-testid="rule-editor">
      <div class="rule-editor-head">
        <span class="prop-section-icon" aria-hidden="true"><PfIcon name="edit" :size="13" /></span>
        <span class="rule-editor-title">{{ adding ? '新增规则' : '编辑规则' }}</span>
      </div>

      <div class="pd-field">
        <label class="pd-label" for="rule-name-input">规则名称</label>
        <input
          id="rule-name-input"
          class="pd-input"
          type="text"
          maxlength="100"
          data-testid="rule-name"
          :value="draft.name"
          @input="onNameInput"
        />
      </div>

      <label class="rule-check-row">
        <span>启用规则</span>
        <input
          type="checkbox"
          class="pd-switch"
          aria-label="启用规则"
          :checked="draft.enabled"
          data-testid="rule-enabled-input"
          @change="onDraftEnabledChange"
        />
      </label>

      <div class="pd-field">
        <span class="pd-label">触发字段</span>
        <div class="rule-field-picker" data-testid="rule-trigger-picker">
          <PfTip v-for="[name, def] in fieldEntries" :key="name" :content="`${def.describe || name}（${name}）`">
            <label
              class="rule-chip"
              :class="{ active: draft.triggerFields.includes(name) }"
            >
              <input
                type="checkbox"
                :checked="draft.triggerFields.includes(name)"
                :data-testid="`rule-trigger-${name}`"
                @change="toggleTrigger(name)"
              />
              <span class="rule-chip-label">{{ def.describe || name }}</span>
            </label>
          </PfTip>
        </div>
      </div>

      <template v-if="draft.triggerFields.length > 0">
        <div class="pd-field">
          <span class="pd-label">匹配方式</span>
          <div class="rule-mode-row">
            <label class="rule-radio">
              <input
                type="radio"
                name="rule-mode"
                value="all"
                :checked="draft.mode === 'all'"
                data-testid="rule-mode-all"
                @change="onModeChange('all')"
              />
              <span>全部满足</span>
            </label>
            <label class="rule-radio">
              <input
                type="radio"
                name="rule-mode"
                value="any"
                :checked="draft.mode === 'any'"
                data-testid="rule-mode-any"
                @change="onModeChange('any')"
              />
              <span>任一满足</span>
            </label>
          </div>
        </div>

        <div class="pd-field">
          <span class="pd-label">条件设置</span>
          <div class="rule-cond-list">
            <div
              v-for="fieldName in draft.triggerFields"
              :key="`cond-${fieldName}`"
              class="rule-cond-row"
              :data-testid="`rule-cond-${fieldName}`"
            >
              <PfTip :content="fieldLabel(store.fieldsDef, fieldName)">
                <div class="rule-cond-field">
                  {{ store.fieldsDef[fieldName]?.describe || fieldName }}
                  <small>{{ fieldName }}</small>
                </div>
              </PfTip>
              <div class="rule-cond-controls">
                <select
                  class="pd-select"
                  :aria-label="`${fieldName} 条件操作符`"
                  :data-testid="`rule-op-${fieldName}`"
                  :value="conditionOp(fieldName)"
                  @change="onConditionOpChange(fieldName, $event)"
                >
                  <option
                    v-for="op in operatorsForField(store.fieldsDef[fieldName])"
                    :key="op.value"
                    :value="op.value"
                  >
                    {{ op.label }}
                  </option>
                  <option
                    v-if="!operatorsForField(store.fieldsDef[fieldName]).some((item) => item.value === conditionOp(fieldName))"
                    :value="conditionOp(fieldName)"
                  >
                    {{ operatorLabel(conditionOp(fieldName)) }}
                  </option>
                </select>
                <template v-if="!isNoValueOp(conditionOp(fieldName))">
                  <select
                    v-if="valueOptionsFor(fieldName)"
                    class="pd-select"
                    :aria-label="`${fieldName} 条件值`"
                    :data-testid="`rule-value-${fieldName}`"
                    :value="conditionValueRaw(fieldName)"
                    @change="onConditionValueChange(fieldName, $event)"
                  >
                    <option
                      v-for="opt in valueOptionsFor(fieldName) || []"
                      :key="valueToRaw(opt.value)"
                      :value="valueToRaw(opt.value)"
                    >
                      {{ opt.label }}
                    </option>
                  </select>
                  <input
                    v-else
                    class="pd-input"
                    :type="inputTypeForField(fieldName)"
                    :step="inputTypeForField(fieldName) === 'number' ? 'any' : undefined"
                    :aria-label="`${fieldName} 条件值`"
                    :data-testid="`rule-value-${fieldName}`"
                    :value="conditionValueRaw(fieldName)"
                    @input="onConditionValueChange(fieldName, $event)"
                  />
                </template>
              </div>
            </div>
          </div>
        </div>
      </template>

      <div class="pd-field">
        <span class="pd-label">目标字段</span>
        <select
          class="pd-select"
          aria-label="目标字段"
          data-testid="rule-target"
          :value="draft.targetField"
          @change="onTargetFieldChange"
        >
          <option value="">请选择目标字段</option>
          <option v-for="[name, def] in targetEntries" :key="name" :value="name">
            {{ def.describe || name }}（{{ name }}）
          </option>
        </select>
      </div>

      <div v-if="draft.targetField" class="pd-field">
        <span class="pd-label">目标值设为</span>
        <select
          v-if="targetValueOptions"
          class="pd-select"
          aria-label="目标值"
          data-testid="rule-target-value"
          :value="targetValueRaw('then')"
          @change="onTargetValueChange('then', $event)"
        >
          <option
            v-for="opt in targetValueOptions"
            :key="valueToRaw(opt.value)"
            :value="valueToRaw(opt.value)"
          >
            {{ opt.label }}
          </option>
        </select>
        <input
          v-else
          class="pd-input"
          :type="inputTypeForField(draft.targetField)"
          :step="inputTypeForField(draft.targetField) === 'number' ? 'any' : undefined"
          aria-label="目标值"
          data-testid="rule-target-value"
          placeholder="输入目标值"
          :value="targetValueRaw('then')"
          @input="onTargetValueChange('then', $event)"
        />
      </div>

      <div v-if="draft.targetField" class="rule-else-block">
        <label class="rule-check-row">
          <span>否则（未满足时）</span>
          <input
            type="checkbox"
            class="pd-switch"
            aria-label="否则执行"
            :checked="draft.elseEnabled"
            data-testid="rule-else-enabled"
            @change="onElseEnabledChange"
          />
        </label>
        <div v-if="draft.elseEnabled" class="pd-field rule-else-value-field">
          <span class="pd-label">否则设为</span>
          <select
            v-if="targetValueOptions"
            class="pd-select"
            aria-label="否则目标值"
            data-testid="rule-else-value"
            :value="targetValueRaw('else')"
            @change="onTargetValueChange('else', $event)"
          >
            <option
              v-for="opt in targetValueOptions"
              :key="valueToRaw(opt.value)"
              :value="valueToRaw(opt.value)"
            >
              {{ opt.label }}
            </option>
          </select>
          <input
            v-else
            class="pd-input"
            :type="inputTypeForField(draft.targetField)"
            :step="inputTypeForField(draft.targetField) === 'number' ? 'any' : undefined"
            aria-label="否则目标值"
            data-testid="rule-else-value"
            :value="targetValueRaw('else')"
            @input="onTargetValueChange('else', $event)"
          />
        </div>
      </div>

      <div v-if="formError" class="rule-error" data-testid="rule-error">{{ formError }}</div>

      <div class="rule-editor-actions">
        <button
          type="button"
          class="pd-button primary"
          data-testid="rule-save"
          @click="saveDraft"
        >
          {{ adding ? '添加规则' : '保存修改' }}
        </button>
        <button type="button" class="pd-button" data-testid="rule-cancel" @click="cancelEdit">
          取消
        </button>
      </div>
    </div>
  </section>
</template>

<style scoped>
.rules-panel {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding-bottom: 0;
}

.rules-head {
  display: flex;
  align-items: center;
  gap: 7px;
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

.rules-title {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11px;
  font-weight: 600;
  color: var(--pf-text-secondary);
}

.rules-add-btn {
  margin-left: auto;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  min-height: 28px;
  padding: 0 9px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: var(--pd-surface, #ffffff);
  color: var(--pf-text-secondary);
  font: inherit;
  font-size: 11.5px;
  cursor: pointer;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}

.rules-add-btn:hover {
  border-color: rgba(22, 93, 255, 0.45);
  background: var(--pd-hover-tint, #ecf5ff);
  color: var(--pd-accent, #165dff);
}

.rules-add-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}

.rules-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 28px 16px 24px;
  border: 1px dashed #dbe2ee;
  border-radius: 8px;
  background: #fbfcfe;
  color: var(--pf-text-muted);
  font-size: 11.5px;
  line-height: 1.6;
  text-align: center;
}

.rules-empty-icon {
  width: 44px;
  height: 44px;
  flex: 0 0 auto;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  margin-bottom: 2px;
  border-radius: 10px;
  background: rgba(22, 93, 255, 0.08);
  color: var(--pd-accent, #165dff);
  box-shadow: inset 0 0 0 1px rgba(22, 93, 255, 0.12);
}

.rules-empty-title {
  font-size: 12.5px;
  font-weight: 500;
  color: var(--pf-text);
}

.rule-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.rule-card {
  position: relative;
  padding: 8px 9px 9px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: var(--pd-surface, #ffffff);
  box-sizing: border-box;
}

.rule-card.editing {
  border-color: rgba(22, 93, 255, 0.55);
  background: rgba(22, 93, 255, 0.04);
}

.rule-card.disabled .rule-name,
.rule-card.disabled .rule-flow {
  opacity: 0.68;
}

.rule-card-head {
  display: flex;
  align-items: center;
  gap: 6px;
  margin-bottom: 7px;
}

.rule-enabled-switch {
  display: inline-flex;
  align-items: center;
  flex: 0 0 auto;
  cursor: pointer;
}

.rule-name {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  font-weight: 500;
  color: var(--pf-text);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rule-card-actions {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 2px;
  flex: 0 0 auto;
}

.icon-btn {
  width: 24px;
  height: 24px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #7c8a9e;
  cursor: pointer;
  transition: background 0.14s ease, color 0.14s ease;
}

.icon-btn:hover:not(:disabled) {
  background: #f0f3f9;
  color: var(--pf-text);
}

.icon-btn.active {
  background: var(--pd-accent-soft, rgba(22, 93, 255, 0.09));
  color: var(--pd-accent, #165dff);
}

.icon-btn:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}

.icon-btn:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: 1px;
}

.rule-menu {
  position: absolute;
  top: 28px;
  right: 0;
  z-index: 20;
  width: 132px;
  padding: 4px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 8px;
  background: var(--pd-surface, #ffffff);
  box-shadow: 0 12px 28px rgba(15, 23, 42, 0.16), 0 2px 6px rgba(15, 23, 42, 0.06);
}

.rule-menu-item {
  display: flex;
  align-items: center;
  gap: 8px;
  width: 100%;
  height: 30px;
  padding: 0 8px;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: #b42318;
  font: inherit;
  font-size: 12px;
  text-align: left;
  cursor: pointer;
}

.rule-menu-item:hover {
  background: rgba(229, 62, 62, 0.08);
}

.rule-menu-item:focus-visible {
  outline: 2px solid var(--pd-accent, #165dff);
  outline-offset: -2px;
}

.rule-flow {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rule-flow-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
  row-gap: 4px;
  line-height: 1.4;
}

.rule-flow-row > .pf-icon {
  color: #9aa3b2;
}

.rule-flow-tag {
  flex: 0 0 auto;
  min-width: 26px;
  height: 18px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 0 4px;
  border-radius: 4px;
  background: #f5f7fa;
  color: #7c8a9e;
  font-size: 10.5px;
  line-height: 1;
}

.rule-token {
  display: inline-flex;
  align-items: center;
  height: 20px;
  max-width: 100%;
  padding: 0 6px;
  border-radius: 5px;
  font-size: 11px;
  line-height: 1;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  box-sizing: border-box;
}

.rule-token.field {
  color: #1d4ed8;
  background: #f3f7ff;
  border: 1px solid rgba(22, 93, 255, 0.16);
}

.rule-token.op {
  color: var(--pf-text-muted);
  background: #f5f7fa;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
}

.rule-token.value {
  color: #15803d;
  background: rgba(21, 128, 61, 0.07);
  border: 1px solid rgba(21, 128, 61, 0.18);
}

.rule-logic-token {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 4px;
  border-radius: 999px;
  border: 1px dashed var(--pd-border, #d9dde6);
  color: #7c8a9e;
  font-size: 10.5px;
}

.rule-editor {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 10px;
  border: 1px solid rgba(22, 93, 255, 0.45);
  border-radius: 7px;
  background: #fbfdff;
}

.rule-editor-head {
  display: flex;
  align-items: center;
  gap: 7px;
}

.rule-editor-head .prop-section-icon {
  background: var(--pd-accent, #165dff);
  color: #ffffff;
  box-shadow: none;
}

.rule-editor-title {
  font-size: 11px;
  font-weight: 600;
  color: var(--pd-accent, #165dff);
}

.rule-editor .pd-field {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.rule-editor .pd-label {
  font-size: 11px;
  color: var(--pf-text-muted);
}

.rule-editor .pd-input,
.rule-editor .pd-select {
  height: 30px;
  min-height: 30px;
  padding: 4px 8px;
  border-radius: 7px;
  font-size: 12px;
  width: 100%;
  box-sizing: border-box;
}

.rule-check-row {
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

.rule-check-row input.pd-switch {
  flex: 0 0 auto;
  margin-left: 0;
}

.rule-field-picker {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  max-height: 190px;
  overflow: auto;
  padding: 0;
  border: 0;
  background: transparent;
}

.rule-chip {
  display: flex;
  align-items: center;
  gap: 5px;
  height: 28px;
  min-width: 0;
  padding: 0 7px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 6px;
  background: var(--pd-surface, #ffffff);
  font-size: 11px;
  color: var(--pf-text-muted);
  cursor: pointer;
  overflow: hidden;
  transition: border-color 0.14s ease, background 0.14s ease, color 0.14s ease;
}

.rule-chip:hover {
  border-color: rgba(22, 93, 255, 0.35);
  background: #f7faff;
}

.rule-chip.active {
  border-color: rgba(22, 93, 255, 0.35);
  background: rgba(22, 93, 255, 0.07);
  color: var(--pd-accent, #165dff);
  font-weight: 500;
}

.rule-chip input[type='checkbox'] {
  appearance: none;
  width: 12px;
  height: 12px;
  margin: 0;
  flex: 0 0 auto;
  border: 1px solid #cfd6e2;
  border-radius: 3px;
  background: #ffffff;
  position: relative;
  cursor: pointer;
}

.rule-chip input[type='checkbox']:checked {
  border-color: var(--pd-accent, #165dff);
  background: var(--pd-accent, #165dff);
}

.rule-chip input[type='checkbox']:checked::after {
  content: '';
  position: absolute;
  left: 3px;
  top: 0.5px;
  width: 4px;
  height: 7px;
  border: solid #ffffff;
  border-width: 0 1.5px 1.5px 0;
  transform: rotate(45deg);
}

.rule-chip-label {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rule-mode-row {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
  padding: 3px;
  border: 1px solid var(--pd-border-soft, #e9ecf2);
  border-radius: 7px;
  background: #fafbfd;
}

.rule-radio {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 5px;
  height: 26px;
  border-radius: 5px;
  font-size: 11px;
  color: var(--pf-text-muted);
  cursor: pointer;
}

.rule-radio:has(input:checked) {
  background: #ffffff;
  color: var(--pd-accent, #165dff);
  font-weight: 500;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08), inset 0 0 0 1px rgba(22, 93, 255, 0.2);
}

.rule-radio input {
  appearance: none;
  width: 11px;
  height: 11px;
  margin: 0;
  flex: 0 0 auto;
  border: 1px solid #b8c3d4;
  border-radius: 50%;
  background: #ffffff;
  position: relative;
  cursor: pointer;
}

.rule-radio input:checked {
  border-color: var(--pd-accent, #165dff);
}

.rule-radio input:checked::after {
  content: '';
  position: absolute;
  inset: 2px;
  border-radius: 50%;
  background: var(--pd-accent, #165dff);
}

.rule-cond-list {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.rule-cond-row {
  padding: 6px;
  border: 1px solid #dfe8f6;
  border-radius: 6px;
  background: #f7faff;
}

.rule-cond-field {
  font-size: 11px;
  font-weight: 500;
  color: var(--pf-text);
  margin-bottom: 5px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.rule-cond-field small {
  font-size: 10.5px;
  font-family: Consolas, monospace;
  color: var(--pf-text-muted);
  margin-left: 4px;
}

.rule-cond-controls {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 5px;
}

.rule-cond-controls .pd-select,
.rule-cond-controls .pd-input {
  height: 28px;
  min-height: 28px;
  padding: 3px 6px;
  border-radius: 6px;
  font-size: 11.5px;
  width: 100%;
  box-sizing: border-box;
}

.rule-else-block {
  padding: 7px 8px;
  border: 1px dashed var(--pd-border, #d9dde6);
  border-radius: 6px;
  background: #f7f9fc;
}

.rule-else-value-field {
  margin-top: 6px;
}

.rule-error {
  padding: 5px 8px;
  border-radius: 5px;
  background: #fef0f0;
  color: #b42318;
  font-size: 11px;
  line-height: 1.5;
}

.rule-editor-actions {
  display: flex;
  gap: 6px;
}

.rule-editor-actions .pd-button {
  flex: 1;
  min-height: 30px;
  height: 30px;
  border-radius: 7px;
  font-size: 12px;
}
</style>
