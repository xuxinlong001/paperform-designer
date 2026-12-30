import { describe, expect, it } from 'vitest'
import type { FieldDef, FieldLibraryNode, TableCellMeta } from '../model/types'
import { computeTableCoverage, tableCellMatrix, tableDims } from '../utils/fieldWidget'
import { createLocalSeedData } from './seed'

function flattenNodes(nodes: FieldLibraryNode[]): FieldLibraryNode[] {
  const result: FieldLibraryNode[] = []
  const walk = (node: FieldLibraryNode) => {
    result.push(node)
    node.children?.forEach(walk)
  }
  nodes.forEach(walk)
  return result
}

function tableFields(fields: Record<string, FieldDef>): Array<[string, FieldDef]> {
  return Object.entries(fields).filter(([, def]) => def.controlType === 'table')
}

function anchorCells(cells: TableCellMeta[], rows: number, cols: number): TableCellMeta[] {
  const matrix = tableCellMatrix({ name: 'test', controlType: 'table', widget: 'table', rows, cols, cells })
  const covered = computeTableCoverage(matrix)
  const anchors: TableCellMeta[] = []
  matrix.forEach((row, r) =>
    row.forEach((cell, c) => {
      if (!covered[r]?.[c] && Object.keys(cell).length > 0) anchors.push(cell)
    })
  )
  return anchors
}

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
      [2, '设备日常巡检记录表', 2],
      [3, '客户跟进回访登记表', 3]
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

  it('binds every data field to a leaf of its category field library', () => {
    for (const record of seed.templates) {
      const library = seed.fieldLibrary[record.categoryId!]
      expect(library, record.name).toBeDefined()
      const leaves = flattenNodes(library.tree).filter((node) => !node.isGroup && node.code)
      for (const [name, def] of Object.entries(record.templateJson.fields)) {
        if (def.controlType === 'table') continue
        expect(def.fieldId, `${record.name}: ${name}`).toBeDefined()
        expect(
          leaves.some((node) => node.id === def.fieldId),
          `${record.name}: ${name} → ${def.fieldId}`
        ).toBe(true)
      }
    }
  })

  it('keeps table dimensions, sizes and cell bindings valid in every template', () => {
    for (const record of seed.templates) {
      const template = record.templateJson
      for (const [name, def] of tableFields(template.fields)) {
        const { rows, cols } = tableDims(def)
        expect(def.rows, `${record.name}: ${name}.rows`).toBe(rows)
        expect(def.cols, `${record.name}: ${name}.cols`).toBe(cols)
        expect(def.colWidths?.length, `${record.name}: ${name}.colWidths`).toBe(cols)
        expect(def.rowHeights?.length, `${record.name}: ${name}.rowHeights`).toBe(rows)
        expect((def.colWidths ?? []).reduce((sum, value) => sum + value, 0)).toBeCloseTo(180, 2)
        expect((def.rowHeights ?? []).reduce((sum, value) => sum + value, 0)).toBeLessThanOrEqual(256)
        for (const binding of def.bindings ?? []) {
          expect(template.fields[binding.field], `${record.name}: ${name} → ${binding.field}`).toBeDefined()
        }
        for (const cell of anchorCells(def.cells ?? [], rows, cols)) {
          for (const control of cell.controls ?? []) {
            if (control.field) {
              expect(template.fields[control.field], `${record.name}: ${name} → ${control.field}`).toBeDefined()
            }
          }
        }
      }
    }
  })

  it('lays out the onboarding form as one merged table with bound fields and a rule', () => {
    const template = seed.templates[0].templateJson
    const tables = tableFields(template.fields)
    expect(tables.map(([name]) => name)).toEqual(['onboardingForm'])
    const def = tables[0][1]!
    const anchors = anchorCells(def.cells ?? [], def.rows ?? 0, def.cols ?? 0)
    const texts = anchors.map((cell) => cell.text).filter(Boolean)
    for (const label of ['姓名', '性别', '民族', '贴照片', '工作经历', '家庭成员', '进入本公司渠道', '入职日期', '人力资源部：']) {
      expect(texts).toContain(label)
    }
    const boundFields = anchors.flatMap((cell) => (cell.controls ?? []).map((control) => control.field))
    expect(boundFields).toEqual(
      expect.arrayContaining(['employeeName', 'gender', 'languages', 'relativeInCompany', 'channel', 'hireDate'])
    )
    // 贴照片单元格跨 4 行；工作经历 / 家庭成员竖排单元格跨 5 / 4 行
    const photo = anchors.find((cell) => cell.text === '贴照片')
    expect(photo?.rowSpan).toBe(4)
    expect(anchors.find((cell) => cell.text === '工作经历')?.rowSpan).toBe(5)
    expect(anchors.find((cell) => cell.text === '家庭成员')?.rowSpan).toBe(4)
    expect(template.fields.languages?.controlType).toBe('checkGroup')
    expect(template.fields.languages?.checkMultiple).toBe(true)
    expect(template.fields.hireDate?.controlType).toBe('date')
    expect(template.logic?.rules?.length ?? 0).toBeGreaterThanOrEqual(1)
    expect(template.logic?.rules?.[0]?.id).toBe('referralRule')
  })

  it('lays out the inspection form with grouped rows and header fields', () => {
    const template = seed.templates[1].templateJson
    const tables = tableFields(template.fields)
    expect(tables.map(([name]) => name)).toEqual(['inspectionForm'])
    const def = tables[0][1]!
    const anchors = anchorCells(def.cells ?? [], def.rows ?? 0, def.cols ?? 0)
    const texts = anchors.map((cell) => cell.text).filter(Boolean)
    expect(texts).toEqual(
      expect.arrayContaining(['单位', '巡检日期', '巡检人', '储油罐', '运转设备', '压力管道', '巡检结果', '检查问题', '处理措施'])
    )
    // 巡检结果 / 检查问题 / 处理措施：可填写的空单元格
    const editableEmpty = anchors.filter((cell) => !cell.text && !cell.readonly && (cell.controls ?? []).length === 0)
    expect(editableEmpty.length).toBe(16 * 3)
    expect(anchors.find((cell) => cell.text === '储油罐')?.rowSpan).toBe(4)
    expect(anchors.find((cell) => cell.text === '运转设备')?.rowSpan).toBe(7)
    expect(anchors.find((cell) => cell.text === '压力管道')?.rowSpan).toBe(5)
    const boundFields = anchors.flatMap((cell) => (cell.controls ?? []).map((control) => control.field))
    expect(boundFields).toEqual(['unit', 'inspectDate', 'inspector'])
    // 所有静态文字单元格必须 readonly，避免书写模式被渲染成可输入单元格
    for (const cell of anchors) {
      if (cell.text && !(cell.controls ?? []).length) expect(cell.readonly, cell.text).toBe(true)
    }
  })

  it('lays out the follow-up form with follow records and evaluation fields', () => {
    const template = seed.templates[2].templateJson
    const tables = tableFields(template.fields)
    expect(tables.map(([name]) => name)).toEqual(['followUpForm'])
    const def = tables[0][1]!
    const anchors = anchorCells(def.cells ?? [], def.rows ?? 0, def.cols ?? 0)
    const texts = anchors.map((cell) => cell.text).filter(Boolean)
    expect(texts).toEqual(
      expect.arrayContaining([
        '初次接触时间',
        '二次跟进时间',
        '三次跟进时间',
        '洽谈内容',
        '跟进情况结果',
        '销售顾问评估意见',
        '销售经理评估意见'
      ])
    )
    // 三个「洽谈内容」均跨 3 行
    const records = anchors.filter((cell) => cell.text === '洽谈内容')
    expect(records).toHaveLength(3)
    expect(records.every((cell) => cell.rowSpan === 3)).toBe(true)
    const boundFields = anchors.flatMap((cell) => (cell.controls ?? []).map((control) => control.field))
    expect(boundFields).toEqual(
      expect.arrayContaining([
        'customerName',
        'contactDate1',
        'contactWay2',
        'followRecord3',
        'followResult',
        'consultantOpinion',
        'managerOpinion'
      ])
    )
    expect(template.fields.followRecord1?.controlType).toBe('textarea')
    expect(template.fields.contactWay1?.controlType).toBe('select')
    for (const cell of anchors) {
      if (cell.text && !(cell.controls ?? []).length) expect(cell.readonly, cell.text).toBe(true)
    }
  })
})
