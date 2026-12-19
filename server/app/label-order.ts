export type HierarchicalLabel = {
  id?: null | number
  dependency_id?: null | number
  display_order?: null | number
}

export type OrderedLabel<T> = {
  label: T
  depth: number
  treePrefix: string
}

// Order labels as a tree: each root (no dependency_id, or an orphan whose
// parent is missing) comes before its children, and siblings keep their
// display_order. Remaining labels (e.g. a dependency cycle) are appended in
// display_order so none are dropped.
export function orderLabelsByHierarchy<T extends HierarchicalLabel>(
  labels: T[],
): OrderedLabel<T>[] {
  let sortedLabels = [...labels].sort(
    (a, b) => (a.display_order ?? 999999) - (b.display_order ?? 999999),
  )
  let knownIds = new Set<number>()
  for (let label of sortedLabels) {
    if (label.id != null) knownIds.add(label.id)
  }
  let roots: T[] = []
  let childrenByParent = new Map<number, T[]>()
  for (let label of sortedLabels) {
    let parentId = label.dependency_id
    if (parentId != null && parentId !== label.id && knownIds.has(parentId)) {
      let children = childrenByParent.get(parentId)
      if (children) children.push(label)
      else childrenByParent.set(parentId, [label])
    } else {
      roots.push(label)
    }
  }
  let ordered: OrderedLabel<T>[] = []
  let visited = new Set<number>()
  function visit(
    label: T,
    depth: number,
    ancestorGuides: string[],
    isLast: boolean,
  ) {
    if (label.id != null) {
      if (visited.has(label.id)) return
      visited.add(label.id)
    }
    let treePrefix =
      depth === 0 ? '' : ancestorGuides.join('') + (isLast ? '└─ ' : '├─ ')
    ordered.push({ label, depth, treePrefix })
    if (label.id == null) return
    let children = (childrenByParent.get(label.id) || []).filter(
      child => child.id == null || !visited.has(child.id),
    )
    let childGuides =
      depth === 0 ? [] : [...ancestorGuides, isLast ? '   ' : '│  ']
    children.forEach((child, index) => {
      visit(child, depth + 1, childGuides, index === children.length - 1)
    })
  }
  for (let root of roots) visit(root, 0, [], true)
  for (let label of sortedLabels) visit(label, 0, [], true)
  return ordered
}

export function getLabelTreePrefixMap<T extends HierarchicalLabel>(
  labels: T[],
): Map<number, string> {
  let prefixes = new Map<number, string>()
  for (let { label, treePrefix } of orderLabelsByHierarchy(labels)) {
    if (label.id != null) prefixes.set(label.id, treePrefix)
  }
  return prefixes
}
