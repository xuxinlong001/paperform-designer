export type PaddingKey = 'paddingLeftMm' | 'paddingRightMm' | 'paddingTopMm' | 'paddingBottomMm'

export const FONT_OPTIONS = ['宋体', '楷体', '微软雅黑', 'Arial']

export const BORDER_STYLE_OPTIONS = [
  { value: 'solid', label: '实线' },
  { value: 'dashed', label: '虚线' },
  { value: 'dotted', label: '点线' },
  { value: 'double', label: '双线' }
] as const

export const PADDING_FIELDS: {
  key: PaddingKey
  suffix: 'left' | 'right' | 'top' | 'bottom'
  label: string
}[] = [
  { key: 'paddingLeftMm', suffix: 'left', label: '左内边距' },
  { key: 'paddingRightMm', suffix: 'right', label: '右内边距' },
  { key: 'paddingTopMm', suffix: 'top', label: '上内边距' },
  { key: 'paddingBottomMm', suffix: 'bottom', label: '下内边距' }
]
