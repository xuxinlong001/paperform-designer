import { describe, expect, it } from 'vitest'
import type { FieldDef } from '../model/types'
import { createPreviewValues } from './previewValues'

const fields: Record<string, FieldDef> = {
  name: { name: 'name', describe: '姓名', controlType: 'text', widget: 'text' },
  Filler: { name: 'Filler', describe: '填写人', controlType: 'text', widget: 'text' },
  agree: { name: 'agree', controlType: 'checkbox' },
  confirmed: { name: 'confirmed', controlType: 'check' },
  code: { name: 'code', controlType: 'barcode' },
  qr: { name: 'qr', controlType: 'qrcode' }
}

describe('createPreviewValues', () => {
  it('provides demo values per control type', () => {
    const values = createPreviewValues(fields)
    expect(values.name).toBe('（姓名）')
    expect(values.Filler).toBe('张示例')
    expect(values.agree).toBe('0')
    expect(values.confirmed).toBe(false)
    expect(values.code).toBe('1234567890')
    expect(values.qr).toBe('PF-DEMO-001')
  })
})
