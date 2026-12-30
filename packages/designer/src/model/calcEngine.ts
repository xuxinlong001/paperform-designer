import type { FieldDef, FieldValue } from './types'

export interface RuleCondition {
  field?: string
  op?: string
  value?: unknown
  all?: RuleCondition[]
  any?: RuleCondition[]
}

export interface RuleAction {
  action: string
  field: string
  value?: unknown
}

export interface CalcEngineResult {
  fields: Record<string, FieldValue>
  appliedRules: string[]
  computedFields: string[]
  iterations: number
}

const OPERATORS = new Set(['eq', 'neq', 'ne', 'in', 'empty', 'notEmpty', 'gt', 'gte', 'lt', 'lte'])

function normalizeCheckValue(value: unknown): '1' | '0' | null {
  if (typeof value === 'boolean') return value ? '1' : '0'
  if (value === '1') return '1'
  if (value === '0') return '0'
  return null
}

/** 有效控件类型：widget 优先，缺省回退 controlType。 */
function fieldKind(
  field: string,
  actual: unknown,
  fieldsDef?: Record<string, FieldDef>
): string | undefined {
  const def = fieldsDef?.[field]
  if (def) {
    if (def.widget) return def.widget
    if (def.controlType) return def.controlType
  }
  if (typeof actual === 'boolean') return 'check'
  return undefined
}

function valuesEqual(actual: unknown, expected: unknown, kind?: string): boolean {
  if (actual === null || actual === undefined) return expected === null || expected === undefined
  if (expected === null || expected === undefined) return false
  if (kind === 'check' || kind === 'checkbox') {
    const a = normalizeCheckValue(actual)
    const b = normalizeCheckValue(expected)
    if (a !== null && b !== null) return a === b
    return false
  }
  return actual === expected
}

function isEmpty(value: unknown): boolean {
  if (value === null || value === undefined) return true
  if (typeof value === 'string') return value.trim() === ''
  if (Array.isArray(value)) return value.length === 0
  return false
}

function parseDecimalStrict(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null
  if (typeof value !== 'string') return null
  if (value.length === 0 || value.trim().length !== value.length) return null
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(value)) return null
  const num = Number(value)
  return Number.isFinite(num) ? num : null
}

function parseIsoDate(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value)
  if (!match) return null
  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  if (month < 1 || month > 12 || day < 1 || day > 31) return null
  const date = new Date(Date.UTC(year, month - 1, day))
  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null
  }
  return value
}

/**
 * 大小比较语义：
 * number=十进制数值；date=YYYY-MM-DD 日期时序；check/checkbox=未选中<已选中；
 * 其余（text/textarea/select/checkGroup）=UTF-16 序数字典序；空值/非法值返回 null（条件为 false）。
 */
function compareFieldValues(actual: unknown, expected: unknown, kind?: string): number | null {
  if (actual === null || actual === undefined || expected === null || expected === undefined) {
    return null
  }
  if (kind === 'number') {
    const a = parseDecimalStrict(actual)
    const b = parseDecimalStrict(expected)
    if (a === null || b === null) return null
    return a < b ? -1 : a > b ? 1 : 0
  }
  if (kind === 'date') {
    const a = parseIsoDate(actual)
    const b = parseIsoDate(expected)
    if (a === null || b === null) return null
    return a < b ? -1 : a > b ? 1 : 0
  }
  if (kind === 'check' || kind === 'checkbox') {
    const a = normalizeCheckValue(actual)
    const b = normalizeCheckValue(expected)
    if (a === null || b === null) return null
    return a === b ? 0 : a === '0' ? -1 : 1
  }
  if (typeof actual !== 'string' || typeof expected !== 'string') return null
  return actual < expected ? -1 : actual > expected ? 1 : 0
}

function evaluateLeaf(
  cond: RuleCondition,
  fields: Record<string, FieldValue>,
  fieldsDef?: Record<string, FieldDef>
): boolean {
  const field = cond.field ?? ''
  const op = cond.op ?? ''
  if (!field || !OPERATORS.has(op)) return false
  const actual = fields[field]
  const expected = cond.value
  const kind = fieldKind(field, actual, fieldsDef)

  switch (op) {
    case 'eq':
      return valuesEqual(actual, expected, kind)
    case 'neq':
    case 'ne':
      return !valuesEqual(actual, expected, kind)
    case 'in':
      return Array.isArray(expected) && expected.some((item) => valuesEqual(actual, item, kind))
    case 'empty':
      return isEmpty(actual)
    case 'notEmpty':
      return !isEmpty(actual)
    case 'gt': {
      const cmp = compareFieldValues(actual, expected, kind)
      return cmp !== null && cmp > 0
    }
    case 'gte': {
      const cmp = compareFieldValues(actual, expected, kind)
      return cmp !== null && cmp >= 0
    }
    case 'lt': {
      const cmp = compareFieldValues(actual, expected, kind)
      return cmp !== null && cmp < 0
    }
    case 'lte': {
      const cmp = compareFieldValues(actual, expected, kind)
      return cmp !== null && cmp <= 0
    }
    default:
      return false
  }
}

export function evaluateWhen(
  cond: RuleCondition | undefined,
  fields: Record<string, FieldValue>,
  fieldsDef?: Record<string, FieldDef>
): boolean {
  if (!cond) return true
  if (Array.isArray(cond.all)) {
    return cond.all.length > 0 && cond.all.every((c) => evaluateWhen(c, fields, fieldsDef))
  }
  if (Array.isArray(cond.any)) return cond.any.some((c) => evaluateWhen(c, fields, fieldsDef))
  return evaluateLeaf(cond, fields, fieldsDef)
}

interface RuleLike {
  id?: string
  name?: string
  enabled?: boolean
  when?: RuleCondition
  then?: RuleAction[]
  else?: RuleAction[]
}

function isRuleEnabled(rule: RuleLike): boolean {
  return rule.enabled !== false
}

function serializeFields(fields: Record<string, FieldValue>): string {
  return JSON.stringify(
    Object.keys(fields)
      .sort()
      .map((key) => [key, fields[key]])
  )
}

/**
 * 声明式规则求值（模板规则源 logic.rules）。
 * 用于浏览器即时联动/预览。
 * 契约：enabled=false 跳过；按数组顺序求值；固定点最多 10 轮；
 * check/checkbox 规则值 "1"/"0"；checkbox 存储字符串 "1"/"0"，check 存储布尔。
 */
export function evaluateRules(
  rules: RuleLike[] | undefined,
  input: Record<string, FieldValue>,
  maxIterations = 10,
  fieldsDef?: Record<string, FieldDef>
): CalcEngineResult {
  const fields: Record<string, FieldValue> = { ...input }
  const appliedRules: string[] = []
  const computedFields: string[] = []
  let iterations = 0

  if (!rules || rules.length === 0) {
    return { fields, appliedRules, computedFields, iterations }
  }
  if (maxIterations <= 0) maxIterations = 10

  const seenStates = new Set<string>()

  for (let iteration = 1; iteration <= maxIterations; iteration++) {
    const startKey = serializeFields(fields)
    for (let index = 0; index < rules.length; index++) {
      const rule = rules[index]
      if (!isRuleEnabled(rule)) continue
      const matched = evaluateWhen(rule.when, fields, fieldsDef)
      const actions = (matched ? rule.then : rule.else) ?? []
      if (!Array.isArray(actions) || actions.length === 0) continue
      const ruleId = rule.id && rule.id.trim() ? rule.id.trim() : `rule-${index + 1}`
      for (const action of actions) {
        if (!action || action.action !== 'setValue') continue
        const field = action.field
        if (!field) continue
        const kind = fieldKind(field, fields[field], fieldsDef)
        let nextValue: FieldValue
        if (kind === 'check' || kind === 'checkbox') {
          const normalized = normalizeCheckValue(action.value)
          if (normalized === null) continue
          nextValue = kind === 'check' ? normalized === '1' : normalized
        } else {
          if (typeof action.value !== 'string') continue
          nextValue = action.value
        }
        fields[field] = nextValue
        if (!appliedRules.includes(ruleId)) appliedRules.push(ruleId)
        if (!computedFields.includes(field)) computedFields.push(field)
      }
    }

    iterations = iteration
    const endKey = serializeFields(fields)
    if (endKey === startKey) break
    if (seenStates.has(endKey)) break
    seenStates.add(startKey)
  }

  return { fields, appliedRules, computedFields, iterations }
}
