import { describe, expect, it } from 'vitest'
import type { FieldLibraryNode, FormTemplate } from '../model/types'
import {
  buildCommonHeaderFieldDef,
  createCommonHeaderInsertion,
  isCommonHeaderField
} from './commonHeader'

function emptyDoc(): FormTemplate {
  return { schemaVersion: 1, templateId: 1, name: '测试', elements: [], fields: {} }
}

const headerNodes: FieldLibraryNode[] = [
  {
    id: 100,
    categoryId: 1,
    parentId: null,
    code: 'Header',
    name: '表头',
    isGroup: true,
    isHeader: true
  },
  { id: 104, categoryId: 1, parentId: 100, code: 'Filler', name: '填报人', sysCode: 'SysFiller' },
  { id: 105, categoryId: 1, parentId: 100, code: 'Dept', name: '部门', sysCode: 'SysDept' },
  { id: 106, categoryId: 1, parentId: 100, code: 'FillDate', name: '日期', sysCode: 'SysFillDate' },
  { id: 107, categoryId: 1, parentId: 100, code: 'FormNo', name: '编号', sysCode: 'SysFormNo' }
]

describe('commonHeader', () => {
  it('builds default header cells with generic labels', () => {
    const def = buildCommonHeaderFieldDef()
    expect(def.rows).toBe(3)
    expect(def.cols).toBe(10)
    const texts = (def.cells ?? []).map((cell) => cell.text)
    expect(texts).toContain('表单名称')
    expect(texts).toContain('表单标题')
    expect(texts).toContain('填报人：')
    expect(texts).toContain('部门：')
    expect(texts).toContain('日期：')
    expect(texts).toContain('编号：')
  })

  it('inserts a header bound to library header fields and dedupes names', () => {
    const doc = emptyDoc()
    const first = createCommonHeaderInsertion(doc, undefined, headerNodes, null)
    expect(first.fieldName).toBe('CommonHeader')
    const headerDef = doc.fields.CommonHeader
    expect(headerDef?.controlType).toBe('table')
    const controls = (headerDef?.cells ?? []).flatMap((cell) => cell.controls ?? [])
    expect(controls.some((control) => control.field === 'Filler')).toBe(true)
    expect(doc.fields.Filler?.fieldId).toBe(104)
    expect(doc.fields.Filler?.sysCode).toBe('SysFiller')
    const second = createCommonHeaderInsertion(doc, undefined, headerNodes, null)
    expect(second.fieldName).toBe('CommonHeader_2')
  })

  it('falls back to default header without bound fields', () => {
    const doc = emptyDoc()
    const result = createCommonHeaderInsertion(doc, undefined, [], null)
    expect(result.fieldName).toBe('CommonHeader')
    const controls = (doc.fields.CommonHeader?.cells ?? []).flatMap((cell) => cell.controls ?? [])
    expect(controls).toHaveLength(0)
  })

  it('recognises common header field names', () => {
    expect(isCommonHeaderField('CommonHeader_2')).toBe(true)
    expect(isCommonHeaderField('Filler')).toBe(false)
  })
})
