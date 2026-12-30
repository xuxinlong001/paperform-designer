import { ref } from 'vue'
import type { FieldValue } from '../model/types'
import { evaluateRules } from '../model/calcEngine'
import { createPreviewValues } from '../utils/previewValues'
import type { useDesignerStore } from '../stores/designer'

export type PreviewMode = 'readonly' | 'edit'

export function useDesignerPreview(store: ReturnType<typeof useDesignerStore>) {
  const mode = ref<PreviewMode>('readonly')
  const values = ref<Record<string, FieldValue>>({})
  const computedFields = ref<string[]>([])
  const appliedRules = ref<string[]>([])

  function applyValues(base: Record<string, FieldValue>) {
    const rules = store.doc?.logic?.rules
    if (!rules || rules.length === 0) {
      values.value = base
      computedFields.value = []
      appliedRules.value = []
      return
    }
    const result = evaluateRules(rules, base, 10, store.fieldsDef)
    values.value = result.fields
    computedFields.value = result.computedFields
    appliedRules.value = result.appliedRules
  }

  function setMode(next: PreviewMode) {
    mode.value = next
  }

  function updateField(fieldName: string, value: FieldValue) {
    if (mode.value !== 'edit') return
    const def = store.fieldsDef[fieldName]
    if (!def || def.editable === false) return
    applyValues({ ...values.value, [fieldName]: value })
  }

  function resetValues() {
    applyValues(createPreviewValues(store.fieldsDef))
  }

  function resetAll() {
    mode.value = 'readonly'
    resetValues()
  }

  return {
    mode,
    values,
    computedFields,
    appliedRules,
    setMode,
    updateField,
    resetValues,
    resetAll
  }
}
