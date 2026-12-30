import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useDesignerStore } from '../stores/designer'
import { useDesignerPreview } from './useDesignerPreview'
import type { FormTemplate } from '../model/types'

function seedDoc(store: ReturnType<typeof useDesignerStore>) {
  const doc: FormTemplate = {
    schemaVersion: 1, name: '预览测试',
    elements: [],
    fields: {
      a: { name: 'a', describe: '字段A', controlType: 'text', widget: 'text', editable: true },
      b: { name: 'b', describe: '字段B', controlType: 'text', widget: 'text', editable: false }
    },
    logic: { rules: [{ id: 'r1', name: '联动', enabled: true, when: { field: 'a', op: 'eq', value: '1' }, then: [{ action: 'setValue', field: 'b', value: '已联动' }] }] }
  }
  store.doc = doc
}

describe('useDesignerPreview', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('starts readonly and ignores edits in readonly mode', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll()
    expect(preview.mode.value).toBe('readonly')
    preview.updateField('a', '1')
    expect(preview.values.value.a).not.toBe('1')
  })

  it('applies rules when editing in edit mode', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll()
    preview.setMode('edit')
    preview.updateField('a', '1')
    expect(preview.values.value.a).toBe('1')
    expect(preview.values.value.b).toBe('已联动')
    expect(preview.computedFields.value).toContain('b')
  })

  it('ignores edits to non-editable fields', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll(); preview.setMode('edit')
    const before = preview.values.value.b
    preview.updateField('b', '改')
    expect(preview.values.value.b).toBe(before)
  })

  it('resetValues keeps mode and restores initial values', () => {
    const store = useDesignerStore(); seedDoc(store)
    const preview = useDesignerPreview(store)
    preview.resetAll(); preview.setMode('edit')
    preview.updateField('a', '1')
    preview.resetValues()
    expect(preview.mode.value).toBe('edit')
    expect(preview.values.value.a).not.toBe('1')
    preview.resetAll()
    expect(preview.mode.value).toBe('readonly')
  })

  it('does not mutate the template document', () => {
    const store = useDesignerStore(); seedDoc(store)
    const snapshot = JSON.stringify(store.doc)
    const preview = useDesignerPreview(store)
    preview.resetAll(); preview.setMode('edit')
    preview.updateField('a', '1')
    expect(JSON.stringify(store.doc)).toBe(snapshot)
  })
})
