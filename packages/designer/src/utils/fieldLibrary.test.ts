import { describe, expect, it } from 'vitest'
import type { FieldLibraryNode } from '../model/types'
import {
  collectTreeLeaves,
  createFieldDefFromLibraryNode,
  flattenFieldLibrary,
  matchFieldLibraryNode,
  type FieldLibraryTreeNode
} from './fieldLibrary'

describe('fieldLibrary', () => {
  it('creates a field definition from a library node', () => {
    const bound = createFieldDefFromLibraryNode({
      id: 7,
      categoryId: 1,
      parentId: null,
      code: 'age',
      name: '年龄',
      sysCode: null
    })
    expect(bound.fieldName).toBe('age')
    expect(bound.def.fieldId).toBe(7)
    expect(bound.def.sysCode).toBe('FieldID_7')
    expect(bound.def.describe).toBe('年龄')
  })

  it('keeps sysCode for system nodes in category 0', () => {
    const bound = createFieldDefFromLibraryNode({
      id: 8,
      categoryId: 0,
      parentId: null,
      code: 'sysAge',
      name: '系统年龄',
      sysCode: 'SysAge'
    })
    expect(bound.def.sysCode).toBe('SysAge')
  })

  it('matches a node by fieldId or FieldID_ sysCode', () => {
    const nodes: FieldLibraryNode[] = [
      { id: 7, categoryId: 1, parentId: null, code: 'age', name: '年龄' }
    ]
    expect(matchFieldLibraryNode('age', { name: 'age', controlType: 'text', fieldId: 7 }, nodes)?.id).toBe(7)
    expect(
      matchFieldLibraryNode('age', { name: 'age', controlType: 'text', sysCode: 'FieldID_7' }, nodes)?.id
    ).toBe(7)
  })

  it('flattens nested trees and collects all leaves', () => {
    const tree: FieldLibraryNode[] = [
      {
        id: 1,
        categoryId: 1,
        parentId: null,
        code: 'root',
        name: '根',
        isGroup: true,
        children: [
          { id: 2, categoryId: 1, parentId: 1, code: 'a', name: 'A' },
          {
            id: 3,
            categoryId: 1,
            parentId: 1,
            code: 'sub',
            name: '子组',
            isGroup: true,
            children: [{ id: 4, categoryId: 1, parentId: 3, code: 'b', name: 'B' }]
          }
        ]
      }
    ]
    const flat = flattenFieldLibrary(tree)
    expect(flat.map((n) => n.id)).toEqual([1, 2, 3, 4])
    expect(flat.find((n) => n.id === 4)?.parentId).toBe(3)

    const treeNodes: FieldLibraryTreeNode[] = [
      { node: tree[0], children: [
        { node: tree[0].children![0], children: [] },
        { node: tree[0].children![1], children: [{ node: tree[0].children![1].children![0], children: [] }] }
      ] }
    ]
    expect(collectTreeLeaves(treeNodes).map((n) => n.code)).toEqual(['a', 'b'])
  })
})
