import { describe, expect, it } from 'vitest'
import { evaluateRules } from './calcEngine'
import type { FieldDef } from './types'

const fields: Record<string, FieldDef> = {
  a: { name: 'a', controlType: 'text', widget: 'text' },
  b: { name: 'b', controlType: 'text', widget: 'text' }
}

describe('evaluateRules', () => {
  it('applies then/else setValue and reports computed fields', () => {
    const rules = [{
      id: 'r1', name: 'r1', enabled: true,
      when: { field: 'a', op: 'eq', value: '1' },
      then: [{ action: 'setValue', field: 'b', value: '已触发' }],
      else: [{ action: 'setValue', field: 'b', value: '未触发' }]
    }]
    const hit = evaluateRules(rules, { a: '1', b: '' }, 10, fields)
    expect(hit.fields.b).toBe('已触发')
    expect(hit.appliedRules).toContain('r1')
    expect(hit.computedFields).toContain('b')
    const miss = evaluateRules(rules, { a: '0', b: '' }, 10, fields)
    expect(miss.fields.b).toBe('未触发')
  })
})
