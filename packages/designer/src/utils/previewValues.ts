import type { FieldDef, FieldValue } from '../model/types'

/** 演示/预览使用的非真实数据 */
export const DEMO_TEXT_VALUES: Record<string, string> = {
  Filler: '张示例',
  Dept: '行政部',
  FormNo: 'PF-2026-001'
}

export function createPreviewValues(
  fieldsDef: Record<string, FieldDef>
): Record<string, FieldValue> {
  const values: Record<string, FieldValue> = {}
  for (const [name, def] of Object.entries(fieldsDef)) {
    if (def.controlType === 'check') {
      values[name] = false
    } else if (def.controlType === 'checkbox' || def.widget === 'checkbox') {
      values[name] = '0'
    } else if (def.controlType === 'checkGroup' || def.controlType === 'select') {
      values[name] = ''
    } else if (def.controlType === 'number' || def.controlType === 'date') {
      values[name] = ''
    } else if (def.controlType === 'table' || def.controlType === 'image') {
      values[name] = ''
    } else if (def.controlType === 'barcode' || def.controlType === 'qrcode') {
      values[name] = def.content || (def.controlType === 'qrcode' ? 'PF-DEMO-001' : '1234567890')
    } else {
      values[name] = DEMO_TEXT_VALUES[name] ?? (def.describe ? `（${def.describe}）` : '')
    }
  }
  return values
}
