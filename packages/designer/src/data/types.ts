import type {
  CommonHeaderModule,
  FieldLibrary,
  FormCategory,
  TemplateListItem,
  TemplateNewPayload,
  TemplateRecord,
  TemplateSavePayload
} from '../model/types'

export interface LocalSeedData {
  categories: FormCategory[]
  fieldLibrary: Record<number, FieldLibrary>
  templates: TemplateRecord[]
  commonHeaderModule?: CommonHeaderModule | null
}

export interface DesignerDataSource {
  listCategories(): Promise<FormCategory[]>
  listTemplates(): Promise<TemplateListItem[]>
  loadTemplate(templateId: number): Promise<TemplateRecord>
  saveTemplate(payload: TemplateSavePayload): Promise<TemplateRecord>
  createTemplate(payload: TemplateNewPayload): Promise<TemplateRecord>
  deleteTemplate?(templateId: number): Promise<void>
  loadFieldLibrary(categoryId: number): Promise<FieldLibrary>
  getCommonHeaderModule(): Promise<CommonHeaderModule | null>
  saveCommonHeaderModule(module: CommonHeaderModule): Promise<CommonHeaderModule>
  resetCommonHeaderModule(): Promise<void>
}

export interface LocalDataSourceOptions {
  storageKey?: string
  storage?: Storage
  seed?: boolean | LocalSeedData
}
