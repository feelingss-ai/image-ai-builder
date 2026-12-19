import { expect } from 'chai'
import { getLabelTreePrefixMap, orderLabelsByHierarchy } from './label-order.js'

type TestLabel = {
  id: number
  title: string
  dependency_id: null | number
  display_order: null | number
}

function orderTitles(labels: TestLabel[]) {
  return orderLabelsByHierarchy(labels).map(({ label, depth, treePrefix }) => ({
    title: label.title,
    depth,
    treePrefix,
  }))
}

describe('orderLabelsByHierarchy', () => {
  it('places a parent before its children even when its display_order is later', () => {
    let labels: TestLabel[] = [
      { id: 10, title: 'Rock', dependency_id: 13, display_order: 0 },
      { id: 11, title: 'Paper', dependency_id: 13, display_order: 1 },
      { id: 12, title: 'Scissors', dependency_id: 13, display_order: 2 },
      { id: 13, title: 'Hand Gesture', dependency_id: null, display_order: 3 },
    ]
    expect(orderTitles(labels)).to.deep.equal([
      { title: 'Hand Gesture', depth: 0, treePrefix: '' },
      { title: 'Rock', depth: 1, treePrefix: '├─ ' },
      { title: 'Paper', depth: 1, treePrefix: '├─ ' },
      { title: 'Scissors', depth: 1, treePrefix: '└─ ' },
    ])
  })

  it('keeps independent labels in display_order', () => {
    let labels: TestLabel[] = [
      { id: 2, title: 'Sit', dependency_id: null, display_order: 2 },
      { id: 3, title: 'Run', dependency_id: null, display_order: 3 },
      { id: 1, title: 'Stand', dependency_id: null, display_order: 1 },
    ]
    expect(orderTitles(labels)).to.deep.equal([
      { title: 'Stand', depth: 0, treePrefix: '' },
      { title: 'Sit', depth: 0, treePrefix: '' },
      { title: 'Run', depth: 0, treePrefix: '' },
    ])
  })

  it('groups children under multiple parents in display_order', () => {
    let labels: TestLabel[] = [
      { id: 1, title: 'Parent B', dependency_id: null, display_order: 5 },
      { id: 2, title: 'B1', dependency_id: 1, display_order: 2 },
      { id: 3, title: 'Parent A', dependency_id: null, display_order: 1 },
      { id: 4, title: 'B2', dependency_id: 1, display_order: 1 },
      { id: 5, title: 'A1', dependency_id: 3, display_order: 4 },
    ]
    expect(orderTitles(labels)).to.deep.equal([
      { title: 'Parent A', depth: 0, treePrefix: '' },
      { title: 'A1', depth: 1, treePrefix: '└─ ' },
      { title: 'Parent B', depth: 0, treePrefix: '' },
      { title: 'B2', depth: 1, treePrefix: '├─ ' },
      { title: 'B1', depth: 1, treePrefix: '└─ ' },
    ])
  })

  it('builds tree prefixes for nested children', () => {
    let labels: TestLabel[] = [
      { id: 1, title: 'Root', dependency_id: null, display_order: 0 },
      { id: 2, title: 'Child A', dependency_id: 1, display_order: 1 },
      { id: 3, title: 'Child B', dependency_id: 1, display_order: 2 },
      { id: 4, title: 'Grandchild A1', dependency_id: 2, display_order: 1 },
      { id: 5, title: 'Grandchild B1', dependency_id: 3, display_order: 1 },
    ]
    expect(orderTitles(labels)).to.deep.equal([
      { title: 'Root', depth: 0, treePrefix: '' },
      { title: 'Child A', depth: 1, treePrefix: '├─ ' },
      { title: 'Grandchild A1', depth: 2, treePrefix: '│  └─ ' },
      { title: 'Child B', depth: 1, treePrefix: '└─ ' },
      { title: 'Grandchild B1', depth: 2, treePrefix: '   └─ ' },
    ])
  })

  it('treats an orphan and a dependency cycle as roots instead of dropping labels', () => {
    let labels: TestLabel[] = [
      { id: 1, title: 'Orphan', dependency_id: 99, display_order: 2 },
      { id: 2, title: 'Cycle A', dependency_id: 3, display_order: 1 },
      { id: 3, title: 'Cycle B', dependency_id: 2, display_order: 3 },
    ]
    let ordered = orderLabelsByHierarchy(labels)
    expect(ordered.map(({ label }) => label.title)).to.deep.equal([
      'Orphan',
      'Cycle A',
      'Cycle B',
    ])
    expect(ordered.map(({ depth }) => depth)).to.deep.equal([0, 0, 1])
  })

  it('maps each label id to its tree prefix for select option updates', () => {
    let labels: TestLabel[] = [
      { id: 10, title: 'Rock', dependency_id: 13, display_order: 0 },
      { id: 11, title: 'Paper', dependency_id: 13, display_order: 1 },
      { id: 13, title: 'Hand Gesture', dependency_id: null, display_order: 3 },
    ]
    let prefixes = getLabelTreePrefixMap(labels)
    expect(prefixes.get(13)).to.equal('')
    expect(prefixes.get(10)).to.equal('├─ ')
    expect(prefixes.get(11)).to.equal('└─ ')
  })
})
