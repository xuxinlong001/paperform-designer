import { describe, expect, it } from 'vitest'
import {
  LOCAL_DATA_STORAGE_KEY,
  PAPERFORM_DESIGNER_VERSION,
  PaperFormDesigner,
  createLocalDataSource,
  evaluateRules
} from './index'

describe('paperform-designer entry', () => {
  it('exposes the package version', () => {
    expect(PAPERFORM_DESIGNER_VERSION).toBe('0.1.0')
  })

  it('exports the designer component and core helpers', () => {
    expect(typeof PaperFormDesigner).toBe('object')
    expect(typeof createLocalDataSource).toBe('function')
    expect(typeof evaluateRules).toBe('function')
    expect(LOCAL_DATA_STORAGE_KEY).toBe('paperform-designer:db:v1')
  })
})
