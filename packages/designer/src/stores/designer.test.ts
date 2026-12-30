import { beforeEach, describe, expect, it } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { createLocalDataSource } from '../data/local'
import { createLocalSeedData } from '../data/seed'
import { buildCommonHeaderFieldDef } from '../utils/commonHeader'
import { useDesignerStore } from './designer'

function memoryStorage(): Storage {
  const data = new Map<string, string>()
  return {
    get length() {
      return data.size
    },
    clear() {
      data.clear()
    },
    getItem(key: string) {
      return data.has(key) ? data.get(key)! : null
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null
    },
    removeItem(key: string) {
      data.delete(key)
    },
    setItem(key: string, value: string) {
      data.set(key, String(value))
    }
  }
}

describe('useDesignerStore', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
  })

  it('loads template, field library and header module from data source', async () => {
    const ds = createLocalDataSource({ storage: memoryStorage() })
    const store = useDesignerStore()
    store.configureDataSource(ds)
    await store.load(1)
    expect(store.template?.templateId).toBe(1)
    expect(store.doc?.elements.length).toBeGreaterThan(0)
    expect(store.fieldLibraryTree.length).toBeGreaterThan(0)
    expect(store.fieldLibraryError).toBe('')
  })

  it('saves and increments template version', async () => {
    const ds = createLocalDataSource({ storage: memoryStorage() })
    const store = useDesignerStore()
    store.configureDataSource(ds)
    await store.load(1)
    await store.save()
    expect(store.template?.templateVersion).toBe(2)
    expect(store.dirty).toBe(false)
    expect(store.notice).toContain('v2')
  })

  it('surfaces version conflict without losing edits', async () => {
    const ds = createLocalDataSource({ storage: memoryStorage() })
    const store = useDesignerStore()
    store.configureDataSource(ds)
    await store.load(1)
    const current = await ds.loadTemplate(1)
    await ds.saveTemplate({ templateId: 1, expectedVersion: current.templateVersion, templateJson: current.templateJson })
    store.doc!.name = '本地修改'
    await expect(store.save()).rejects.toMatchObject({ code: 'VERSION_CONFLICT' })
    expect(store.doc?.name).toBe('本地修改')
    expect(store.error).toContain('冲突')
  })

  it('generates default layout for empty template and marks dirty', async () => {
    const ds = createLocalDataSource({ storage: memoryStorage() })
    const created = await ds.createTemplate({ name: '空模板', categoryId: 1 })
    const store = useDesignerStore()
    store.configureDataSource(ds)
    await store.load(created.templateId)
    expect(store.doc?.elements.length).toBeGreaterThan(0)
    expect(store.dirty).toBe(true)
  })

  it('throws and records error for missing template', async () => {
    const ds = createLocalDataSource({ storage: memoryStorage() })
    const store = useDesignerStore()
    store.configureDataSource(ds)
    await expect(store.load(999)).rejects.toMatchObject({ code: 'NOT_FOUND' })
    expect(store.doc).toBeNull()
    expect(store.error).not.toBe('')
  })

  it('persists and resets common header module through the data source', async () => {
    const seed = createLocalSeedData()
    const template = seed.templates[0].templateJson
    const headerDef = buildCommonHeaderFieldDef()
    template.fields.CommonHeader = headerDef
    template.elements.push({
      id: 'table_header',
      type: 'field',
      field: 'CommonHeader',
      fieldType: 'table',
      x: 15,
      y: 8,
      w: 180,
      h: 23
    })
    const ds = createLocalDataSource({ storage: memoryStorage(), seed })
    const store = useDesignerStore()
    store.configureDataSource(ds)
    await store.load(1)
    store.selectElement(store.doc!.elements.find((el) => el.type === 'field' && el.field === 'CommonHeader')!.id)
    await store.saveSelectedCommonHeader()
    expect(await ds.getCommonHeaderModule()).not.toBeNull()
    await store.resetCommonHeaderModule()
    expect(await ds.getCommonHeaderModule()).toBeNull()
  })
})
