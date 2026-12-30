import { describe, expect, it } from 'vitest'
import { createLocalSeedData } from './seed'

describe('createLocalSeedData', () => {
  const seed = createLocalSeedData()

  it('defines three categories', () => {
    expect(seed.categories).toEqual([
      { categoryId: 1, code: 'HR', name: '人事行政' },
      { categoryId: 2, code: 'EQUIP', name: '设备管理' },
      { categoryId: 3, code: 'CS', name: '客户服务' }
    ])
  })

  it('defines three templates mapped to categories', () => {
    expect(seed.templates.map((t) => [t.templateId, t.name, t.categoryId])).toEqual([
      [1, '员工入职登记表', 1],
      [2, '设备巡检记录表', 2],
      [3, '客户回访记录单', 3]
    ])
  })

  it('keeps template elements consistent with fields', () => {
    for (const record of seed.templates) {
      const template = record.templateJson
      expect(template.elements.length).toBeGreaterThan(0)
      const ids = template.elements.map((el) => el.id)
      expect(new Set(ids).size).toBe(ids.length)
      for (const el of template.elements) {
        if (el.type === 'field') {
          expect(template.fields[el.field], `${record.name}: ${el.field}`).toBeDefined()
        }
      }
    }
  })

  it('includes table field and rules in the onboarding template', () => {
    const template = seed.templates[0].templateJson
    expect(Object.values(template.fields).some((def) => def.widget === 'table')).toBe(true)
    expect(template.logic?.rules?.length ?? 0).toBeGreaterThanOrEqual(1)
  })

  it('includes barcode, qrcode and abnormalRule in the inspection template', () => {
    const template = seed.templates[1].templateJson
    const defs = Object.values(template.fields)
    expect(defs.some((def) => def.widget === 'barcode' && def.content === '1234567890')).toBe(true)
    expect(defs.some((def) => def.widget === 'qrcode' && def.content === 'EQUIP-DEMO-001')).toBe(true)
    expect(template.logic?.rules?.some((rule) => rule.id === 'abnormalRule')).toBe(true)
  })

  it('includes check field and rules in the follow-up template', () => {
    const template = seed.templates[2].templateJson
    expect(Object.values(template.fields).some((def) => def.controlType === 'check')).toBe(true)
    expect(template.logic?.rules?.length ?? 0).toBeGreaterThan(0)
  })
})
