import { describe, expect, it } from 'vitest'
import type { FormTemplate } from '../model/types'
import { DesignerDataError } from './errors'
import { createLocalDataSource, LOCAL_DATA_STORAGE_KEY } from './local'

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

const emptyTemplate = (): FormTemplate => ({ schemaVersion: 1, elements: [], fields: {} })

async function expectDataError(promise: Promise<unknown>, code: string) {
  await expect(promise).rejects.toBeInstanceOf(DesignerDataError)
  await expect(promise).rejects.toMatchObject({ code })
}

describe('createLocalDataSource', () => {
  it('seeds default categories, templates, field library and empty common header', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    const categories = await source.listCategories()
    expect(categories.map((c) => c.name)).toEqual(['人事行政', '设备管理', '客户服务'])
    const templates = await source.listTemplates()
    expect(templates.map((t) => t.name)).toEqual(['员工入职登记表', '设备日常巡检记录表', '客户跟进回访登记表'])
    const template = await source.loadTemplate(1)
    expect(template.templateJson.elements.length).toBeGreaterThan(0)
    const library = await source.loadFieldLibrary(1)
    expect(library.tree.length).toBeGreaterThan(0)
    expect(await source.getCommonHeaderModule()).toBeNull()
  })

  it('creates and saves template versions', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    const created = await source.createTemplate({ name: '测试模板', categoryId: 1 })
    expect(created.templateId).toBe(4)
    expect(created.templateVersion).toBe(1)
    const saved = await source.saveTemplate({
      templateId: 4,
      categoryId: 1,
      name: '测试模板2',
      expectedVersion: 1,
      templateJson: emptyTemplate()
    })
    expect(saved.templateVersion).toBe(2)
    expect(saved.name).toBe('测试模板2')
    expect(typeof saved.updatedAt).toBe('string')
    const loaded = await source.loadTemplate(4)
    expect(loaded.templateVersion).toBe(2)
    expect(loaded.name).toBe('测试模板2')
  })

  it('rejects stale expectedVersion with VERSION_CONFLICT', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    await source.createTemplate({ name: '测试模板', categoryId: 1 })
    await source.saveTemplate({
      templateId: 4,
      categoryId: 1,
      name: 'v2',
      expectedVersion: 1,
      templateJson: emptyTemplate()
    })
    await expectDataError(
      source.saveTemplate({
        templateId: 4,
        categoryId: 1,
        name: 'stale',
        expectedVersion: 1,
        templateJson: emptyTemplate()
      }),
      'VERSION_CONFLICT'
    )
    expect((await source.loadTemplate(4)).templateVersion).toBe(2)
  })

  it('rejects missing resources with NOT_FOUND', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    await expectDataError(source.loadTemplate(999), 'NOT_FOUND')
    await expectDataError(source.deleteTemplate!(999), 'NOT_FOUND')
    await expectDataError(source.loadFieldLibrary(999), 'NOT_FOUND')
  })

  it('persists data across adapters sharing storage', async () => {
    const storage = memoryStorage()
    const first = createLocalDataSource({ storage })
    await first.createTemplate({ name: '持久化模板', categoryId: 2 })
    const module = { name: '基础表头', elements: [], fields: {} }
    await first.saveCommonHeaderModule(module)
    const second = createLocalDataSource({ storage })
    expect((await second.loadTemplate(4)).name).toBe('持久化模板')
    expect(await second.getCommonHeaderModule()).toEqual(module)
  })

  it('deletes templates', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    await source.createTemplate({ name: '待删除', categoryId: 1 })
    await source.deleteTemplate!(4)
    await expectDataError(source.loadTemplate(4), 'NOT_FOUND')
  })

  it('saves and resets the common header module', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    const module = { name: '基础表头', elements: [], fields: {} }
    await source.saveCommonHeaderModule(module)
    expect(await source.getCommonHeaderModule()).toEqual(module)
    await source.resetCommonHeaderModule()
    expect(await source.getCommonHeaderModule()).toBeNull()
  })

  it('supports seed: false', async () => {
    const source = createLocalDataSource({ storage: memoryStorage(), seed: false })
    expect(await source.listCategories()).toEqual([])
    expect(await source.listTemplates()).toEqual([])
  })

  it('reseeds when stored data is corrupt', async () => {
    const storage = memoryStorage()
    storage.setItem(LOCAL_DATA_STORAGE_KEY, '{bad')
    const source = createLocalDataSource({ storage })
    expect((await source.listCategories()).length).toBe(3)
  })

  it('keeps working in memory when storage writes fail', async () => {
    const storage = memoryStorage()
    storage.setItem = () => {
      const error = new Error('quota')
      error.name = 'QuotaExceededError'
      throw error
    }
    const source = createLocalDataSource({ storage })
    const created = await source.createTemplate({ name: '内存模板', categoryId: 1 })
    expect((await source.loadTemplate(created.templateId)).name).toBe('内存模板')
  })

  it('keeps in-memory changes when storage writes fail after seeding', async () => {
    const storage = memoryStorage()
    const source = createLocalDataSource({ storage })
    // 首次读取后存储中已有合法种子数据
    await source.listTemplates()
    storage.setItem = () => {
      const error = new Error('quota')
      error.name = 'QuotaExceededError'
      throw error
    }
    const created = await source.createTemplate({ name: '写失败模板', categoryId: 1 })
    const list = await source.listTemplates()
    expect(list.some((item) => item.templateId === created.templateId)).toBe(true)
    expect((await source.loadTemplate(created.templateId)).name).toBe('写失败模板')
    const saved = await source.saveTemplate({
      templateId: created.templateId,
      expectedVersion: created.templateVersion,
      templateJson: created.templateJson
    })
    expect(saved.templateVersion).toBe(2)
  })

  it('returns deep copies isolated from stored data', async () => {
    const source = createLocalDataSource({ storage: memoryStorage() })
    const first = await source.loadTemplate(1)
    const originalName = first.templateJson.name
    first.templateJson.name = '被篡改'
    const second = await source.loadTemplate(1)
    expect(second.templateJson.name).toBe(originalName)
  })

  it('reloads templates created by another adapter over the same storage', async () => {
    const storage = memoryStorage()
    const writer = createLocalDataSource({ storage })
    const reader = createLocalDataSource({ storage })
    const created = await writer.createTemplate({ name: '跨适配器模板', categoryId: 1 })
    expect((await reader.loadTemplate(created.templateId)).name).toBe('跨适配器模板')
  })
})
