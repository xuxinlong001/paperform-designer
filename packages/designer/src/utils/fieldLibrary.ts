import type { FieldDef, FieldLibraryNode } from '../model/types'
import { getFieldWidget, isPlainControlWidget } from './fieldWidget'

function fieldLibraryIdFromSysCode(sysCode?: string | null): number | null {
  if (!sysCode) return null
  const match = /^FieldID_(\d+)$/.exec(sysCode.trim())
  return match ? Number(match[1]) : null
}

/** 模板字段 → 已绑定来源项：仅认显式绑定（fieldId 或 sysCode=FieldID_xxx），拖动绑定/解除绑定以此为准 */
export function matchFieldLibraryNode(
  _fieldName: string,
  def: FieldDef | undefined,
  nodes: FieldLibraryNode[]
): FieldLibraryNode | undefined {
  if (def?.fieldId != null) {
    const byId = nodes.find((el) => el.id === def.fieldId)
    if (byId) return byId
  }
  const sysId = fieldLibraryIdFromSysCode(def?.sysCode)
  if (sysId != null) {
    const bySys = nodes.find((el) => el.id === sysId)
    if (bySys) return bySys
  }
  return undefined
}

export interface BoundField {
  fieldName: string
  def: FieldDef
}

/** 来源字段 → 模板字段（已存在）匹配：ID/SysCode 优先于编码，避免误绑同名不同 ID 的字段。 */
export function findFieldForLibraryNode(
  node: FieldLibraryNode,
  fieldsDef: Record<string, FieldDef>
): BoundField | null {
  for (const [fieldName, def] of Object.entries(fieldsDef)) {
    if (isPlainControlWidget(getFieldWidget(def))) continue
    if (def.fieldId === node.id) return { fieldName, def }
    if (fieldLibraryIdFromSysCode(def.sysCode) === node.id) return { fieldName, def }
  }
  const byCode = fieldsDef[node.code]
  return byCode && !isPlainControlWidget(getFieldWidget(byCode))
    ? { fieldName: node.code, def: byCode }
    : null
}

export function createFieldDefFromLibraryNode(node: FieldLibraryNode): BoundField {
  const fieldName = node.code
  const def: FieldDef = {
    name: fieldName,
    fieldId: node.id,
    describe: (node.name ?? '').trim() || fieldName,
    controlType: 'text',
    widget: 'text',
    editable: true,
    required: false,
    sysCode:
      node.categoryId === 0
        ? node.sysCode?.trim() || undefined
        : node.sysCode?.trim() || `FieldID_${node.id}`
  }
  return { fieldName, def }
}

/** 将字段库树拍平为带 parentId 的列表 */
export function flattenFieldLibrary(nodes: FieldLibraryNode[]): FieldLibraryNode[] {
  const result: FieldLibraryNode[] = []
  const walk = (item: FieldLibraryNode, parentId: number | null) => {
    const { children, ...rest } = item
    const normalized: FieldLibraryNode = {
      ...rest,
      parentId: rest.parentId ?? parentId
    }
    result.push(normalized)
    if (Array.isArray(children)) {
      for (const child of children) walk(child, item.id)
    }
  }
  for (const item of nodes) walk(item, null)
  return result
}

export interface FieldLibraryTreeNode {
  node: FieldLibraryNode
  children: FieldLibraryTreeNode[]
}

export function collectTreeLeaves(nodes: FieldLibraryTreeNode[]): FieldLibraryNode[] {
  const leaves: FieldLibraryNode[] = []
  const walk = (node: FieldLibraryTreeNode) => {
    if (node.children.length === 0) {
      if (node.node.code?.trim()) leaves.push(node.node)
      return
    }
    node.children.forEach(walk)
  }
  nodes.forEach(walk)
  return leaves
}
