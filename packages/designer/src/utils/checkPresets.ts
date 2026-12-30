import type { FieldDef } from '../model/types'

export interface CheckSymbolPreset {
  key: string
  label: string
  checkedChar: string
  uncheckedChar: string
}

export const CHECK_SYMBOL_PRESETS: CheckSymbolPreset[] = [
  { key: 'box-check', label: '☑ / ☐', checkedChar: '☑', uncheckedChar: '☐' },
  { key: 'box-check-square', label: '☑ / □', checkedChar: '☑', uncheckedChar: '□' },
  { key: 'check-square', label: '✓ / □', checkedChar: '✓', uncheckedChar: '□' },
  { key: 'root-square', label: '√ / □', checkedChar: '√', uncheckedChar: '□' },
  { key: 'solid-square', label: '■ / □', checkedChar: '■', uncheckedChar: '□' },
  { key: 'circle-dot', label: '● / ○', checkedChar: '●', uncheckedChar: '○' }
]

export interface CheckOptionPreset extends CheckSymbolPreset {
  bindLabel: string
  codes: string[]
}

export const CHECK_OPTION_PRESETS: CheckOptionPreset[] = [
  {
    key: 'yes-no-box',
    label: '是 / 否（☑/☐，值 1/0）',
    bindLabel: '是|否',
    codes: ['1', '0'],
    checkedChar: '☑',
    uncheckedChar: '☐'
  },
  {
    key: 'yes-no-square',
    label: '□是 □否（☑/□，值 1/0）',
    bindLabel: '是|否',
    codes: ['1', '0'],
    checkedChar: '☑',
    uncheckedChar: '□'
  },
  {
    key: 'yes-no-root',
    label: '是 / 否（√/□，值 1/0）',
    bindLabel: '是|否',
    codes: ['1', '0'],
    checkedChar: '√',
    uncheckedChar: '□'
  },
  {
    key: 'done-undone',
    label: '已选中 / 未选中（☑/☐，值 1/0）',
    bindLabel: '已选中|未选中',
    codes: ['1', '0'],
    checkedChar: '☑',
    uncheckedChar: '☐'
  },
  {
    key: 'yes-no-code-labels',
    label: '是 / 否（值 Y/N）',
    bindLabel: '是|否',
    codes: ['Y', 'N'],
    checkedChar: '☑',
    uncheckedChar: '☐'
  }
]

export function effectiveCheckChars(def: Pick<FieldDef, 'checkedChar' | 'uncheckedChar'>): {
  checkedChar: string
  uncheckedChar: string
} {
  return {
    checkedChar: def.checkedChar || '☑',
    uncheckedChar: def.uncheckedChar || '☐'
  }
}

export function matchCheckSymbolPresetKey(
  def: Pick<FieldDef, 'checkedChar' | 'uncheckedChar'>
): string {
  const chars = effectiveCheckChars(def)
  return (
    CHECK_SYMBOL_PRESETS.find(
      (preset) => preset.checkedChar === chars.checkedChar && preset.uncheckedChar === chars.uncheckedChar
    )?.key ?? ''
  )
}

export function matchCheckOptionPresetKey(
  def: Pick<FieldDef, 'bindLabel' | 'codes' | 'checkedChar' | 'uncheckedChar'>
): string {
  const labels = (def.bindLabel ?? '')
    .split('|')
    .map((label) => label.trim())
    .join('|')
  const codes = (def.codes ?? []).map((code) => String(code)).join('|')
  const chars = effectiveCheckChars(def)
  return (
    CHECK_OPTION_PRESETS.find(
      (preset) =>
        preset.bindLabel === labels &&
        preset.codes.join('|') === codes &&
        preset.checkedChar === chars.checkedChar &&
        preset.uncheckedChar === chars.uncheckedChar
    )?.key ?? ''
  )
}
