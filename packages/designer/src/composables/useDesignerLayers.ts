import { computed } from 'vue'
import type { FieldDef, TemplateElement } from '../model/types'
import type { useDesignerStore } from '../stores/designer'
import {
  collectCellFieldCodes,
  computeTableCoverage,
  getFieldWidget,
  isPlainControlWidget,
  tableCellMatrix,
  widgetTypeLabel
} from '../utils/fieldWidget'
import { matchFieldLibraryNode } from '../utils/fieldLibrary'

export interface LayerFieldChild {
  fieldName: string
  label: string
  bound: boolean
}

export interface LayerRow {
  id: string
  icon: string
  label: string
  kindLabel: string
  fieldName?: string
  bindable: boolean
  bound: boolean
  boundLabel?: string
  selected: boolean
  type: TemplateElement['type']
  children: LayerFieldChild[]
}

export function elementTypeLabel(
  el: TemplateElement,
  fieldsDef: Record<string, FieldDef>
): string {
  if (el.type === 'text') {
    return el.variant === 'title' ? '标题' : el.variant === 'section' ? '分组标题' : '静态文本'
  }
  if (el.type === 'divider') return '分割线'
  const def = fieldsDef[el.field]
  return def ? widgetTypeLabel(getFieldWidget(def), def) : '字段'
}

/** 图层 tab：当前模板已放置元素按画布可见布局顺序（从上到下、从左到右）排列，表格附显示绑定字段 */
export function useDesignerLayers(store: ReturnType<typeof useDesignerStore>) {
  const layerRows = computed<LayerRow[]>(() => {
    const rows: LayerRow[] = []
    const ordered = store.elements
      .map((el, index) => ({ el, index }))
      .sort((a, b) => a.el.y - b.el.y || a.el.x - b.el.x || a.index - b.index)
    for (const { el } of ordered) {
      if (el.type === 'field') {
        const def = store.fieldsDef[el.field]
        const qe = matchFieldLibraryNode(el.field, def, store.fieldLibraryNodes)
        const widget = def ? getFieldWidget(def) : 'text'
        const children: LayerFieldChild[] = []
        if (widget === 'table' && def) {
          const seen = new Set<string>()
          const matrix = tableCellMatrix(def)
          const covered = computeTableCoverage(matrix)
          matrix.forEach((row, r) => {
            row.forEach((cell, c) => {
              if (covered[r]?.[c]) return
              for (const code of collectCellFieldCodes(cell)) {
                if (seen.has(code)) continue
                seen.add(code)
                const childDef = store.fieldsDef[code]
                const childQe = matchFieldLibraryNode(code, childDef, store.fieldLibraryNodes)
                children.push({
                  fieldName: code,
                  label: childDef?.describe || code,
                  bound: Boolean(childQe)
                })
              }
            })
          })
        }
        const bindable = Boolean(def) && !isPlainControlWidget(widget)
        const childBoundCount = children.filter((child) => child.bound).length
        rows.push({
          id: el.id,
          icon: def?.widget && def.widget !== 'text' ? def.widget : 'text',
          label: def?.describe || el.field,
          kindLabel: widgetTypeLabel(widget, def),
          fieldName: el.field,
          bindable,
          bound: bindable ? (children.length > 0 ? childBoundCount > 0 : Boolean(qe)) : false,
          boundLabel:
            children.length > 0
              ? `${childBoundCount}/${children.length} 个字段已绑定`
              : qe
                ? qe.code
                : undefined,
          selected: store.selectedId === el.id,
          type: el.type,
          children
        })
      } else if (el.type === 'text') {
        rows.push({
          id: el.id,
          icon:
            el.variant === 'title' ? 'title' : el.variant === 'section' ? 'sectionTitle' : 'staticText',
          label: el.text?.trim() || '空文本',
          kindLabel: elementTypeLabel(el, store.fieldsDef),
          selected: store.selectedId === el.id,
          type: el.type,
          bindable: false,
          bound: false,
          children: []
        })
      } else {
        rows.push({
          id: el.id,
          icon: 'divider',
          label: '分割线',
          kindLabel: '分割线',
          selected: store.selectedId === el.id,
          type: el.type,
          bindable: false,
          bound: false,
          children: []
        })
      }
    }
    return rows
  })

  return { layerRows }
}
