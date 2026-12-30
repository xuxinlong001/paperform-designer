import type { FieldDef } from '../model/types'

export interface CheckGroupOption {
  code: string
  label: string
}

/**
 * 选项组选项解析（对齐原客户端 CheckGroupField 契约）：
 * - CheckGroupCode 以 `|` 分隔（字段定义中为 codes 数组）；
 * - 码个数与 CheckGroupNumber 不一致时，按位置 1..N 兜底；
 * - BindLabel 以 `|` 分隔，空项退回编码/字段名。
 */
export function getCheckGroupOptions(fieldDef: FieldDef, fieldName?: string): CheckGroupOption[] {
  const rawLabels = (fieldDef.bindLabel ?? '').split('|')
  const configuredCodes = (fieldDef.codes ?? []).filter((code) => code !== undefined && code !== null)
  const configuredNumber =
    typeof fieldDef.checkGroupNumber === 'number' && fieldDef.checkGroupNumber > 0
      ? Math.floor(fieldDef.checkGroupNumber)
      : 0
  const count = Math.max(
    configuredCodes.length,
    configuredNumber,
    rawLabels.length,
    1
  )
  const codes =
    configuredCodes.length > 0 && (configuredNumber === 0 || configuredCodes.length === configuredNumber)
      ? configuredCodes
      : Array.from({ length: count }, (_, index) =>
          configuredCodes.length === count
            ? configuredCodes[index]
            : String(index + 1)
        )
  return codes.map((code, index) => ({
    code,
    label: rawLabels[index]?.trim() ? rawLabels[index].trim() : code || fieldName || `选项${index + 1}`
  }))
}

export function isCheckGroupMultiple(fieldDef: FieldDef): boolean {
  return fieldDef.checkMultiple === true
}

/**
 * 选项组当前值拆成选中码数组；未选/空串返回空数组（保留 `"0"` 为合法码，不当假值）。
 */
export function splitCheckGroupValue(value: string): string[] {
  if (!value) return []
  return value.split('|').filter((token) => token !== '')
}

/**
 * 页面展示用选中码：
 * - CheckMultiple=true：全部选中码；
 * - CheckMultiple=false（默认单选）：最多展示一个，避免历史多值数据同时显示两个选中项。
 */
export function visibleCheckGroupCodes(fieldDef: FieldDef, value: string): string[] {
  const tokens = splitCheckGroupValue(value)
  return isCheckGroupMultiple(fieldDef) ? tokens : tokens.slice(0, 1)
}

/**
 * 点击某个选项后的新值：
 * - 单选（默认）：点击已选项 → 取消自己，整组回 `""`；点击未选项 → 仅该码，取消同组其他项；
 * - 多选（CheckMultiple=true）：切换该码，多个码用 `|` 连接；
 * - 不改写 `"0"` 语义：`"0"` 是“否”的合法选中码，与 `""`（未选）严格区分。
 */
export function toggleCheckGroupValue(fieldDef: FieldDef, currentValue: string, clickedCode: string): string {
  if (clickedCode === '') return currentValue
  if (isCheckGroupMultiple(fieldDef)) {
    const tokens = splitCheckGroupValue(currentValue)
    const index = tokens.indexOf(clickedCode)
    if (index >= 0) tokens.splice(index, 1)
    else tokens.push(clickedCode)
    return tokens.join('|')
  }
  const current = visibleCheckGroupCodes(fieldDef, currentValue)
  return current.length === 1 && current[0] === clickedCode ? '' : clickedCode
}
