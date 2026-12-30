import { describe, expect, it } from 'vitest'
import { createDefaultLayout, getPageSize, nextElementId } from './layout'

describe('layout', () => {
  it('generates the first id for a prefix', () => {
    expect(nextElementId('text', [])).toBe('text_1')
  })

  it('falls back to A4 page size', () => {
    expect(getPageSize(undefined)).toEqual({ widthMm: 210, heightMm: 297 })
  })

  it('builds a default layout with title, subtitle and field elements', () => {
    const elements = createDefaultLayout({
      name: '测试表单',
      fields: { a: { name: 'a', describe: '字段A', controlType: 'text', widget: 'text' } },
      page: undefined,
      templateId: 5
    })
    const texts = elements.filter((el) => el.type === 'text')
    expect(texts.some((el) => el.type === 'text' && el.text === '测试表单')).toBe(true)
    expect(texts.some((el) => el.type === 'text' && el.text.includes('模板 ID：5'))).toBe(true)
    expect(elements.some((el) => el.type === 'field' && el.field === 'a')).toBe(true)
    const ids = elements.map((el) => el.id)
    expect(new Set(ids).size).toBe(ids.length)
  })
})
