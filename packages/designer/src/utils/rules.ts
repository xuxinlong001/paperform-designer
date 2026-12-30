import type { FieldDef, FieldValue } from '../model/types'
import type { RuleCondition } from '../model/calcEngine'
import { getCheckGroupOptions } from './checkGroup'

export interface RuleDraftCondition {
  field: string
  op: string
  value: FieldValue
}

export interface RuleDraft {
  id: string
  name: string
  enabled: boolean
  triggerType: number
  triggerFields: string[]
  mode: 'all' | 'any'
  conditions: RuleDraftCondition[]
  targetField: string
  targetValue: FieldValue
  elseEnabled: boolean
  elseValue: FieldValue
}

export interface ValueOption {
  value: FieldValue
  label: string
}

export const RULE_OPERATORS: { value: string; label: string }[] = [
  { value: 'eq', label: '等于' },
  { value: 'neq', label: '不等于' },
  { value: 'gt', label: '大于' },
  { value: 'gte', label: '大于等于' },
  { value: 'lt', label: '小于' },
  { value: 'lte', label: '小于等于' }
]

const COMPARISON_OPERATORS = ['eq', 'neq', 'gt', 'gte', 'lt', 'lte']

/** 按字段类型展示可用条件运算符（与计算引擎支持集合/比较语义对齐） */
export function operatorsForField(fieldDef: FieldDef | undefined): { value: string; label: string }[] {
  const widget = fieldDef?.widget ?? fieldDef?.controlType
  let allowed: string[]
  if (widget === 'number' || widget === 'date' || widget === 'text' || widget === 'textarea') {
    allowed = COMPARISON_OPERATORS
  } else {
    allowed = ['eq', 'neq']
  }
  return allowed.map((value) => RULE_OPERATORS.find((item) => item.value === value)!).filter(Boolean)
}

function isCheckLike(def: FieldDef | undefined): boolean {
  return def?.controlType === 'check' || def?.controlType === 'checkbox' || def?.widget === 'checkbox'
}

function isOptionLike(def: FieldDef | undefined): boolean {
  return def?.controlType === 'checkGroup' || def?.controlType === 'select' || def?.widget === 'select'
}

export function defaultFieldConditionValue(fieldDef: FieldDef, fieldName: string): FieldValue {
  if (isCheckLike(fieldDef)) return '1'
  if (isOptionLike(fieldDef)) {
    const options = getCheckGroupOptions(fieldDef, fieldName)
    return options[0]?.code ?? ''
  }
  return ''
}

export function defaultFieldActionValue(fieldDef: FieldDef, fieldName: string): FieldValue {
  if (isCheckLike(fieldDef)) return '1'
  if (isOptionLike(fieldDef)) {
    const options = getCheckGroupOptions(fieldDef, fieldName)
    return options[0]?.code ?? ''
  }
  return ''
}

/** 按字段类型给出值选项：复选框为布尔（界面显示已选中=1/未选中=0），选项组按 BindLabel/CheckGroupCode。 */
export function getValueOptions(fieldDef: FieldDef | undefined, fieldName: string): ValueOption[] | null {
  if (!fieldDef) return []
  if (isCheckLike(fieldDef)) {
    return [
      { value: '1', label: '已选中（1）' },
      { value: '0', label: '未选中（0）' }
    ]
  }
  if (isOptionLike(fieldDef)) {
    return getCheckGroupOptions(fieldDef, fieldName).map((option) => ({
      value: option.code,
      label: `${option.label}（${option.code}）`
    }))
  }
  return null
}

export function normalizeFieldValue(
  fieldDef: FieldDef | undefined,
  _fieldName: string,
  value: unknown
): FieldValue {
  if (!fieldDef) return typeof value === 'boolean' ? value : String(value ?? '')
  if (isCheckLike(fieldDef)) {
    // 规则里的 check/checkbox 值规范为 "1"/"0"
    const text = value == null ? '' : String(value).trim()
    return text === '1' ? '1' : '0'
  }
  return value == null ? '' : String(value)
}

function normalizeConditionValue(
  fieldsDef: Record<string, FieldDef>,
  field: string,
  op: string,
  value: unknown
): FieldValue {
  if (op === 'empty' || op === 'notEmpty') return ''
  return normalizeFieldValue(fieldsDef[field], field, value)
}

function collectLeafConditions(when: unknown, fieldsDef: Record<string, FieldDef>): RuleDraftCondition[] {
  if (!when || typeof when !== 'object') return []
  const obj = when as Record<string, unknown>
  if (Array.isArray(obj.all)) return obj.all.flatMap((item) => collectLeafConditions(item, fieldsDef))
  if (Array.isArray(obj.any)) return obj.any.flatMap((item) => collectLeafConditions(item, fieldsDef))
  const field = typeof obj.field === 'string' ? obj.field : ''
  if (!field) return []
  const op = typeof obj.op === 'string' && obj.op ? obj.op : 'eq'
  return [
    {
      field,
      op,
      value: normalizeConditionValue(fieldsDef, field, op, obj.value)
    }
  ]
}

function detectMode(when: unknown): 'all' | 'any' {
  if (when && !Array.isArray(when) && typeof when === 'object') {
    const obj = when as Record<string, unknown>
    if (Array.isArray(obj.any) && !Array.isArray(obj.all)) return 'any'
  }
  return 'all'
}

export function parseRuleToDraft(
  rule: Record<string, unknown>,
  fieldsDef: Record<string, FieldDef>
): RuleDraft {
  const conditions = collectLeafConditions(rule.when, fieldsDef)
  const declaredFields = Array.isArray(rule.fieldNames)
    ? rule.fieldNames.filter((item): item is string => typeof item === 'string' && item in fieldsDef)
    : []
  const triggerFields = declaredFields.length
    ? declaredFields
    : Array.from(new Set(conditions.map((item) => item.field)))
  for (const field of triggerFields) {
    if (!conditions.some((item) => item.field === field)) {
      conditions.push({
        field,
        op: 'eq',
        value: defaultFieldConditionValue(fieldsDef[field], field)
      })
    }
  }
  const thenActions = Array.isArray(rule.then) ? rule.then : []
  const firstAction = thenActions[0] as Record<string, unknown> | undefined
  const targetField = typeof firstAction?.field === 'string' ? firstAction.field : ''
  const targetValue = targetField
    ? normalizeFieldValue(fieldsDef[targetField], targetField, firstAction?.value)
    : ''
  const elseActions = Array.isArray(rule.else) ? rule.else : []
  const firstElse = elseActions[0] as Record<string, unknown> | undefined
  const elseEnabled = elseActions.length > 0 && Boolean(firstElse?.field)
  const elseSourceField =
    typeof firstElse?.field === 'string' && firstElse.field ? firstElse.field : targetField
  const elseValue = elseSourceField
    ? normalizeFieldValue(fieldsDef[elseSourceField], elseSourceField, firstElse?.value)
    : ''
  return {
    id: typeof rule.id === 'string' && rule.id ? rule.id : '',
    name: typeof rule.name === 'string' && rule.name ? rule.name : typeof rule.id === 'string' ? rule.id : '',
    enabled: rule.enabled !== false,
    triggerType: typeof rule.triggerType === 'number' ? rule.triggerType : 1,
    triggerFields,
    mode: detectMode(rule.when),
    conditions,
    targetField,
    targetValue,
    elseEnabled,
    elseValue
  }
}

export function buildRuleFromDraft(
  draft: RuleDraft,
  fieldsDef: Record<string, FieldDef>,
  existing?: Record<string, unknown>
): Record<string, unknown> {
  const orderedFields = draft.triggerFields.filter((field) => field in fieldsDef)
  const leafConditions: RuleCondition[] = []
  for (const field of orderedFields) {
    const condition = draft.conditions.find((item) => item.field === field) ?? {
      field,
      op: 'eq',
      value: defaultFieldConditionValue(fieldsDef[field], field)
    }
    const op = condition.op || 'eq'
    const leaf: RuleCondition = { field, op }
    if (op !== 'empty' && op !== 'notEmpty') {
      leaf.value = normalizeFieldValue(fieldsDef[field], field, condition.value)
    }
    leafConditions.push(leaf)
  }
  const when =
    draft.mode === 'any' ? { any: leafConditions } : { all: leafConditions }
  const targetDef = fieldsDef[draft.targetField]
  const id = draft.id.trim()
  const name = draft.name.trim() || id || '规则'
  const rule: Record<string, unknown> = {
    ...(existing ?? {}),
    name: name.slice(0, 100),
    enabled: draft.enabled,
    triggerType: draft.triggerType || 1,
    fieldNames: orderedFields,
    when,
    then: [
      {
        action: 'setValue',
        field: draft.targetField,
        value: normalizeFieldValue(targetDef, draft.targetField, draft.targetValue)
      }
    ]
  }
  if (id) rule.id = id.slice(0, 64)
  else delete rule.id
  if (draft.elseEnabled && draft.targetField) {
    rule.else = [
      {
        action: 'setValue',
        field: draft.targetField,
        value: normalizeFieldValue(targetDef, draft.targetField, draft.elseValue)
      }
    ]
  } else {
    delete rule.else
  }
  return rule
}

export function nextRuleId(rules: { id?: string }[]): string {
  const used = new Set(rules.map((rule) => rule.id ?? ''))
  let index = rules.length + 1
  while (used.has(`rule_${index}`)) index += 1
  return `rule_${index}`
}

export function fieldLabel(fieldsDef: Record<string, FieldDef>, fieldName: string): string {
  const def = fieldsDef[fieldName]
  if (!def) return fieldName
  return def.describe ? `${def.describe}（${fieldName}）` : fieldName
}

export function describeValue(
  fieldsDef: Record<string, FieldDef>,
  fieldName: string,
  value: unknown
): string {
  const def = fieldsDef[fieldName]
  const normalized = normalizeFieldValue(def, fieldName, value)
  if (!def) return String(normalized)
  if (isCheckLike(def)) return normalized === '1' ? '已选中' : '未选中'
  if (isOptionLike(def)) {
    if (normalized === '') return '未选'
    const options = getCheckGroupOptions(def, fieldName)
    const codeText = String(normalized)
    return codeText
      .split('|')
      .map((code) => {
        const hit = options.find((option) => option.code === code)
        return hit ? `${hit.label}（${code}）` : code
      })
      .join('、')
  }
  return normalized === '' ? '空' : `“${String(normalized)}”`
}

