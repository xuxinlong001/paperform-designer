import { computed, onScopeDispose, ref, watch, type Ref } from 'vue'
import type { ElementStyle, FieldLibraryNode, TemplateElement } from '../model/types'
import type { useDesignerStore } from '../stores/designer'
import { getFieldWidget, isPlainControlWidget } from '../utils/fieldWidget'
import {
  collectTreeLeaves,
  matchFieldLibraryNode,
  type FieldLibraryTreeNode
} from '../utils/fieldLibrary'

export interface FieldSourceEntry {
  qe: FieldLibraryNode
  name: string
  code: string
  bound: boolean
  boundFieldName?: string
  isShared: boolean
}

export interface FieldTreeRow {
  kind: 'group' | 'leaf'
  key: string
  depth: number
  name: string
  code?: string
  nodeId: number
  shared?: boolean
  bound?: boolean
  boundFieldName?: string
  icon?: string
}

export interface FieldHitSegment {
  text: string
  hit: boolean
}

interface FieldSubtreeStats {
  total: number
  bound: number
}

function normalizeTreeNodes(nodes: FieldLibraryNode[]): FieldLibraryTreeNode[] {
  return nodes.map((node) => {
    const { children, ...rest } = node
    return {
      node: rest as FieldLibraryNode,
      children: Array.isArray(children) ? normalizeTreeNodes(children) : []
    }
  })
}

function fieldMatchesKeyword(entry: FieldSourceEntry, kw: string): boolean {
  if (!kw) return true
  return entry.code.toLowerCase().includes(kw) || entry.name.toLowerCase().includes(kw)
}

function groupHasShared(node: FieldLibraryTreeNode): boolean {
  if (node.node.isHeader === true || node.node.isCommon === true || node.node.categoryId === 0) return true
  return node.children.some(groupHasShared)
}

/**
 * 设计器字段库（字段库树）：字段搜索、绑定状态、树行与画布绑定判定。
 * 只展示当前分类 + 通用字段（categoryId=0 或 isCommon）的叶子字段。
 */
export function useDesignerFields(
  store: ReturnType<typeof useDesignerStore>,
  materialKeyword: Ref<string>,
  selectedFieldName: Ref<string>
) {
  const materialNeedle = computed(() => materialKeyword.value.trim().toLowerCase())
  const fieldLibraryTree = computed<FieldLibraryTreeNode[]>(() => normalizeTreeNodes(store.fieldLibraryTree))
  const fieldLibraryLeaves = computed<FieldLibraryNode[]>(() => collectTreeLeaves(fieldLibraryTree.value))

  /** 已绑定的字段库节点 → 模板字段名（显式绑定：fieldId / sysCode=FieldID_xxx） */
  const fieldLibraryBindingMap = computed(() => {
    const map = new Map<number, string>()
    for (const [name, def] of Object.entries(store.fieldsDef)) {
      if (isPlainControlWidget(getFieldWidget(def))) continue
      const node = matchFieldLibraryNode(name, def, store.fieldLibraryNodes)
      if (node && !map.has(node.id)) map.set(node.id, name)
    }
    return map
  })

  function makeFieldEntry(node: FieldLibraryNode): FieldSourceEntry {
    const boundFieldName = fieldLibraryBindingMap.value.get(node.id)
    return {
      qe: node,
      name: (node.name ?? '').trim() || node.code,
      code: node.code,
      bound: Boolean(boundFieldName),
      boundFieldName,
      isShared: node.categoryId === 0 || node.isCommon === true
    }
  }

  /** 已绑定字段按其绑定控件类型显示对应图标；未绑定字段使用通用字段图标 */
  function boundFieldIcon(fieldName: string): string {
    const def = store.fieldsDef[fieldName]
    if (!def) return 'fields'
    const widget = getFieldWidget(def)
    if (widget === 'checkGroup') return def.checkMultiple === true ? 'checkGroupMultiple' : 'checkGroupSingle'
    if (widget === 'check' || widget === 'checkbox') return 'checkbox'
    if (widget === 'text' || widget === 'textarea' || widget === 'number' || widget === 'date' || widget === 'select') {
      return widget
    }
    return 'fields'
  }

  function fieldSubtreeStats(node: FieldLibraryTreeNode, kw: string): FieldSubtreeStats {
    if (node.children.length === 0) {
      const code = node.node.code?.trim()
      if (!code) return { total: 0, bound: 0 }
      const entry = makeFieldEntry(node.node)
      if (!fieldMatchesKeyword(entry, kw)) return { total: 0, bound: 0 }
      return { total: 1, bound: entry.bound ? 1 : 0 }
    }
    let total = 0
    let bound = 0
    for (const child of node.children) {
      const stats = fieldSubtreeStats(child, kw)
      total += stats.total
      bound += stats.bound
    }
    return { total, bound }
  }

  const fieldTreeRows = computed<FieldTreeRow[]>(() => {
    const kw = materialNeedle.value
    const rows: FieldTreeRow[] = []
    const visit = (node: FieldLibraryTreeNode, depth: number) => {
      if (node.children.length === 0) {
        const code = node.node.code?.trim()
        if (!code) return
        const entry = makeFieldEntry(node.node)
        if (!fieldMatchesKeyword(entry, kw)) return
        rows.push({
          kind: 'leaf',
          key: `leaf-${node.node.id}`,
          depth,
          name: entry.name,
          code: entry.code,
          nodeId: node.node.id,
          shared: entry.isShared,
          bound: entry.bound,
          boundFieldName: entry.boundFieldName,
          icon: entry.bound && entry.boundFieldName ? boundFieldIcon(entry.boundFieldName) : 'fields'
        })
        return
      }
      const groupId = node.node.id
      const stats = fieldSubtreeStats(node, kw)
      if (kw && stats.total === 0) return
      rows.push({
        kind: 'group',
        key: `group-${groupId}`,
        depth,
        name: (node.node.name ?? '').trim() || node.node.code || '分组',
        code: node.node.code,
        nodeId: groupId,
        shared: groupHasShared(node)
      })
      for (const child of node.children) visit(child, depth + 1)
    }
    for (const root of fieldLibraryTree.value) visit(root, 0)
    return rows
  })

  function splitFieldHit(text: string): FieldHitSegment[] {
    const raw = text ?? ''
    const needle = materialNeedle.value
    if (!needle || !raw) return [{ text: raw, hit: false }]
    const lower = raw.toLowerCase()
    const segments: FieldHitSegment[] = []
    let from = 0
    let index = lower.indexOf(needle, from)
    if (index < 0) return [{ text: raw, hit: false }]
    while (index >= 0) {
      if (index > from) segments.push({ text: raw.slice(from, index), hit: false })
      segments.push({ text: raw.slice(index, index + needle.length), hit: true })
      from = index + needle.length
      index = lower.indexOf(needle, from)
    }
    if (from < raw.length) segments.push({ text: raw.slice(from), hit: false })
    return segments
  }

  const fieldMatchCount = computed(() =>
    fieldLibraryTree.value.reduce(
      (sum, root) => sum + fieldSubtreeStats(root, materialNeedle.value).total,
      0
    )
  )

  const fieldLiveText = ref('')
  let fieldLiveTimer: number | undefined
  watch(
    [materialNeedle, fieldMatchCount, () => store.fieldLibraryLoading, () => store.fieldLibraryError],
    () => {
      if (fieldLiveTimer !== undefined) {
        window.clearTimeout(fieldLiveTimer)
        fieldLiveTimer = undefined
      }
      if (store.fieldLibraryLoading || store.fieldLibraryError) {
        fieldLiveText.value = ''
        return
      }
      const kw = materialNeedle.value
      const count = fieldMatchCount.value
      fieldLiveTimer = window.setTimeout(() => {
        fieldLiveTimer = undefined
        if (kw) fieldLiveText.value = count > 0 ? '找到匹配字段' : '没有匹配字段'
        else fieldLiveText.value = '字段列表'
      }, 350)
    }
  )
  onScopeDispose(() => {
    if (fieldLiveTimer !== undefined) window.clearTimeout(fieldLiveTimer)
  })

  function fieldEntryForRow(row: FieldTreeRow): FieldSourceEntry | null {
    if (row.kind !== 'leaf') return null
    const node = store.fieldLibraryNodes.find((item) => item.id === row.nodeId)
    return node ? makeFieldEntry(node) : null
  }

  function isBindableFieldElement(el: TemplateElement | null | undefined): boolean {
    if (!el || el.type !== 'field') return false
    const def = store.fieldsDef[el.field]
    if (!def) return false
    return !isPlainControlWidget(getFieldWidget(def))
  }

  function isFieldElementBound(el: TemplateElement | null | undefined): boolean {
    if (!el || el.type !== 'field') return false
    return Boolean(matchFieldLibraryNode(el.field, store.fieldsDef[el.field], store.fieldLibraryNodes))
  }

  function fieldBoundTitle(el: TemplateElement): string {
    if (el.type !== 'field') return '已绑定字段'
    return `已绑定字段：${store.fieldsDef[el.field]?.describe || el.field}`
  }

  function hasCanvasBorder(style?: ElementStyle): boolean {
    if (!style) return false
    if (style.bordered === true) return true
    if (style.borderStyle && style.borderStyle !== 'none') return true
    if (typeof style.borderWidthMm === 'number' && style.borderWidthMm > 0) return true
    const sides = style.borderSides
    if (sides) {
      return Object.values(sides).some(
        (side) => side && side.style !== 'none' && (side.widthMm == null || side.widthMm > 0)
      )
    }
    return false
  }

  /** 无边框控件（字段控件、静态文本、表格等）设计画布常驻虚线轮廓（仅设计态 DOM/CSS，不保存不打印） */
  function isBorderlessCanvasElement(el: TemplateElement): boolean {
    if (el.type === 'divider') return false
    return !hasCanvasBorder(el.style)
  }

  const selectedFieldBoundId = computed<number | ''>(() => {
    const name = selectedFieldName.value
    if (!name) return ''
    return matchFieldLibraryNode(name, store.fieldsDef[name], store.fieldLibraryNodes)?.id ?? ''
  })

  return {
    materialNeedle,
    fieldLibraryTree,
    fieldLibraryLeaves,
    fieldLibraryBindingMap,
    makeFieldEntry,
    fieldTreeRows,
    splitFieldHit,
    fieldLiveText,
    fieldEntryForRow,
    isBindableFieldElement,
    isFieldElementBound,
    fieldBoundTitle,
    isBorderlessCanvasElement,
    selectedFieldBoundId
  }
}
