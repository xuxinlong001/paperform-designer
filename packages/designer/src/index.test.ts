import { describe, expect, it } from 'vitest'
import { PAPERFORM_DESIGNER_VERSION } from './index'

describe('paperform-designer entry', () => {
  it('exposes the package version', () => {
    expect(PAPERFORM_DESIGNER_VERSION).toBe('0.1.0')
  })
})
