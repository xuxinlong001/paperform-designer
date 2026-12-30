import type {
  CommonHeaderModule,
  FieldLibrary,
  FormCategory,
  TemplateListItem,
  TemplateRecord
} from '../model/types'
import { cloneJson } from '../utils/layout'
import { DesignerDataError } from './errors'
import { createLocalSeedData } from './seed'
import type { DesignerDataSource, LocalDataSourceOptions, LocalSeedData } from './types'

export const LOCAL_DATA_STORAGE_KEY = 'paperform-designer:db:v1'

interface LocalDb {
  schemaVersion: 1
  nextTemplateId: number
  categories: FormCategory[]
  fieldLibrary: Record<number, FieldLibrary>
  templates: Record<number, TemplateRecord>
  commonHeaderModule: CommonHeaderModule | null
}

function emptyDb(): LocalDb {
  return {
    schemaVersion: 1,
    nextTemplateId: 1,
    categories: [],
    fieldLibrary: {},
    templates: {},
    commonHeaderModule: null
  }
}

function dbFromSeed(seed: LocalSeedData): LocalDb {
  const templates: Record<number, TemplateRecord> = {}
  let maxId = 0
  for (const record of seed.templates ?? []) {
    templates[record.templateId] = cloneJson(record)
    if (record.templateId > maxId) maxId = record.templateId
  }
  return {
    schemaVersion: 1,
    nextTemplateId: maxId + 1,
    categories: cloneJson(seed.categories ?? []),
    fieldLibrary: cloneJson(seed.fieldLibrary ?? {}),
    templates,
    commonHeaderModule: seed.commonHeaderModule ? cloneJson(seed.commonHeaderModule) : null
  }
}

function isValidDb(value: unknown): value is LocalDb {
  if (!value || typeof value !== 'object') return false
  const db = value as Partial<LocalDb>
  if (db.schemaVersion !== 1) return false
  if (!Array.isArray(db.categories)) return false
  if (!db.templates || typeof db.templates !== 'object') return false
  if (!db.fieldLibrary || typeof db.fieldLibrary !== 'object') return false
  if (typeof db.nextTemplateId !== 'number' || !Number.isFinite(db.nextTemplateId)) return false
  return true
}

function resolveStorage(options: LocalDataSourceOptions): Storage | undefined {
  if (options.storage) return options.storage
  try {
    if (typeof localStorage !== 'undefined') return localStorage
  } catch {
    // storage unavailable
  }
  return undefined
}

export function createLocalDataSource(options: LocalDataSourceOptions = {}): DesignerDataSource {
  const storageKey = options.storageKey ?? LOCAL_DATA_STORAGE_KEY
  const storage = resolveStorage(options)
  const seedOption = options.seed

  // 最近一次与存储同步（读取或写入成功）的原始 JSON；写入失败时保持旧值，
  // 使 refreshDb 不会用旧快照覆盖尚未落盘的内存修改。
  let lastSyncedRaw: string | null = null

  const persist = (db: LocalDb) => {
    if (!storage) return
    try {
      const serialized = JSON.stringify(db)
      storage.setItem(storageKey, serialized)
      lastSyncedRaw = serialized
    } catch {
      // keep in-memory db usable when storage writes fail
    }
  }

  const loadDb = (): LocalDb => {
    if (storage) {
      try {
        const raw = storage.getItem(storageKey)
        if (raw) {
          const parsed = JSON.parse(raw) as unknown
          if (isValidDb(parsed)) {
            lastSyncedRaw = raw
            return parsed
          }
        }
      } catch {
        // corrupt or unreadable data falls through to reseeding
      }
    }
    const db =
      seedOption === false
        ? emptyDb()
        : dbFromSeed(seedOption === undefined || seedOption === true ? createLocalSeedData() : seedOption)
    persist(db)
    return db
  }

  // 每次操作前从存储刷新，避免同页多个适配器实例（如路由切换）读到旧内存副本
  let db = loadDb()

  const refreshDb = () => {
    if (!storage) return
    try {
      const raw = storage.getItem(storageKey)
      if (raw === null || raw === lastSyncedRaw) return
      const parsed = JSON.parse(raw) as unknown
      if (isValidDb(parsed)) {
        db = parsed
        lastSyncedRaw = raw
      }
    } catch {
      // 存储不可读时保持当前内存副本
    }
  }

  const findTemplate = (templateId: number): TemplateRecord => {
    const record = db.templates[templateId]
    if (!record) throw new DesignerDataError('NOT_FOUND', '模板不存在')
    return record
  }

  return {
    async listCategories(): Promise<FormCategory[]> {
      refreshDb()
      return cloneJson(db.categories)
    },

    async listTemplates(): Promise<TemplateListItem[]> {
      refreshDb()
      const categories = new Map(db.categories.map((cat) => [cat.categoryId, cat]))
      return Object.values(db.templates)
        .sort((a, b) => a.templateId - b.templateId)
        .map((record) => {
          const category = record.categoryId != null ? categories.get(record.categoryId) : undefined
          return {
            templateId: record.templateId,
            categoryId: record.categoryId,
            categoryCode: category?.code ?? null,
            categoryName: category?.name ?? null,
            name: record.name,
            templateVersion: record.templateVersion,
            updatedAt: record.updatedAt
          }
        })
    },

    async loadTemplate(templateId: number): Promise<TemplateRecord> {
      refreshDb()
      return cloneJson(findTemplate(templateId))
    },

    async saveTemplate(payload): Promise<TemplateRecord> {
      refreshDb()
      const existing = findTemplate(payload.templateId)
      if (existing.templateVersion !== payload.expectedVersion) {
        throw new DesignerDataError('VERSION_CONFLICT', '模板版本冲突，请重新加载')
      }
      const templateJson = cloneJson(payload.templateJson)
      templateJson.templateId = payload.templateId
      const next: TemplateRecord = {
        ...existing,
        categoryId: payload.categoryId !== undefined ? payload.categoryId : existing.categoryId,
        name: payload.name ?? existing.name,
        templateJson,
        templateVersion: existing.templateVersion + 1,
        updatedAt: new Date().toISOString()
      }
      if (next.categoryId != null) templateJson.categoryId = next.categoryId
      db.templates[payload.templateId] = next
      persist(db)
      return cloneJson(next)
    },

    async createTemplate(payload): Promise<TemplateRecord> {
      refreshDb()
      const name = (payload.name ?? '').trim()
      if (!name || payload.categoryId <= 0) {
        throw new DesignerDataError('INVALID_DATA', '模板名称和分类不能为空')
      }
      const templateId = db.nextTemplateId
      db.nextTemplateId += 1
      const now = new Date().toISOString()
      const record: TemplateRecord = {
        templateId,
        categoryId: payload.categoryId,
        name,
        templateVersion: 1,
        templateJson: {
          schemaVersion: 1,
          templateId,
          categoryId: payload.categoryId,
          name,
          page: {
            widthMm: 210,
            heightMm: 297,
            paperSize: 'A4',
            orientation: 'portrait'
          },
          elements: [],
          fields: {},
          logic: { rules: [] }
        },
        updatedAt: now
      }
      db.templates[templateId] = record
      persist(db)
      return cloneJson(record)
    },

    async deleteTemplate(templateId: number): Promise<void> {
      refreshDb()
      findTemplate(templateId)
      delete db.templates[templateId]
      persist(db)
    },

    async loadFieldLibrary(categoryId: number): Promise<FieldLibrary> {
      refreshDb()
      const category = db.categories.find((cat) => cat.categoryId === categoryId)
      if (!category) throw new DesignerDataError('NOT_FOUND', '字段库不存在')
      const library = db.fieldLibrary[categoryId]
      if (library) return cloneJson(library)
      return {
        categoryId,
        categoryCode: category.code,
        categoryName: category.name,
        tree: []
      }
    },

    async getCommonHeaderModule(): Promise<CommonHeaderModule | null> {
      refreshDb()
      return db.commonHeaderModule ? cloneJson(db.commonHeaderModule) : null
    },

    async saveCommonHeaderModule(module: CommonHeaderModule): Promise<CommonHeaderModule> {
      refreshDb()
      db.commonHeaderModule = cloneJson(module)
      persist(db)
      return cloneJson(db.commonHeaderModule)
    },

    async resetCommonHeaderModule(): Promise<void> {
      refreshDb()
      db.commonHeaderModule = null
      persist(db)
    }
  }
}
