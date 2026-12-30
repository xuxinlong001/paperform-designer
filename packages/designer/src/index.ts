import './styles/index.css'

export const PAPERFORM_DESIGNER_VERSION = '0.1.0'

export { default, default as PaperFormDesigner } from './PaperFormDesigner.vue'

export { createLocalDataSource, LOCAL_DATA_STORAGE_KEY } from './data/local'
export { createLocalSeedData } from './data/seed'
export { DesignerDataError } from './data/errors'
export type { DesignerDataSource, LocalDataSourceOptions, LocalSeedData } from './data/types'

export type {
  FormTemplate,
  TemplateRecord,
  FormCategory,
  TemplateListItem,
  TemplateSavePayload,
  TemplateNewPayload,
  FieldLibraryNode,
  FieldLibrary,
  CommonHeaderModule,
  TemplatePage,
  TemplateElement,
  FieldDef,
  FieldValue,
  CalcRule,
  PageConfig
} from './model/types'

export { evaluateRules } from './model/calcEngine'
export { createDefaultLayout } from './utils/layout'
export { createPreviewValues } from './utils/previewValues'
export { printPaper } from './utils/print'
