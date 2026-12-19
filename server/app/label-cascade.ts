export type BatchLabelInfo = {
  id: number
  dependency_id: null | number
}

export type BatchLabelRequest = {
  label_id: number
  answer: number
}

export function planBatchLabelAnswers(options: {
  labels: BatchLabelInfo[]
  conflictMap: Record<number, number[]>
  requests: BatchLabelRequest[]
}): BatchLabelRequest[] {
  let { labels, conflictMap, requests } = options
  let labelById = new Map<number, BatchLabelInfo>()
  for (let label of labels) {
    labelById.set(label.id, label)
  }
  for (let request of requests) {
    if (!labelById.has(request.label_id)) {
      throw new Error('label not found')
    }
  }

  // Keep the last answer per requested label.
  let requested = new Map<number, number>()
  for (let request of requests) {
    requested.set(request.label_id, request.answer)
  }

  let getAncestors = (labelId: number): number[] => {
    let ancestors: number[] = []
    let visited = new Set<number>()
    let current = labelById.get(labelId)?.dependency_id
    while (current != null && !visited.has(current)) {
      visited.add(current)
      ancestors.push(current)
      current = labelById.get(current)?.dependency_id
    }
    return ancestors
  }

  let effective = new Map<number, number>()

  // A child is skipped whenever an ancestor is explicitly marked No (or was
  // forced No by a conflict cascade before this request).
  let isBlockedByParentNo = (labelId: number): boolean =>
    getAncestors(labelId).some(
      id => requested.get(id) === 0 || effective.get(id) === 0,
    )

  let forceConflictsNo = (labelId: number) => {
    for (let conflictId of conflictMap[labelId] || []) {
      if (conflictId !== labelId) {
        effective.set(conflictId, 0)
      }
    }
  }
  for (let request of requests) {
    if (isBlockedByParentNo(request.label_id)) continue
    effective.set(request.label_id, request.answer)
    if (request.answer !== 1) continue
    forceConflictsNo(request.label_id)
    for (let ancestorId of getAncestors(request.label_id)) {
      effective.set(ancestorId, 1)
      forceConflictsNo(ancestorId)
    }
  }

  return Array.from(effective.entries()).map(([label_id, answer]) => ({
    label_id,
    answer,
  }))
}

export function planLabelAnswer(options: {
  labels: BatchLabelInfo[]
  conflictMap: Record<number, number[]>
  label_id: number
  answer: number
}): BatchLabelRequest[] {
  let { labels, conflictMap, label_id, answer } = options
  return planBatchLabelAnswers({
    labels,
    conflictMap,
    requests: [{ label_id, answer }],
  })
}
