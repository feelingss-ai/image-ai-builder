import { filter, seedRow } from 'better-sqlite3-proxy'
import { db } from '../../db/db.js'
import { proxy } from '../../db/proxy.js'
import { getProjectConflictMap } from './context/project-context.js'
import {
  planBatchLabelAnswers,
  planLabelAnswer,
  type BatchLabelInfo,
  type BatchLabelRequest,
} from './label-cascade.js'

export type LabelCascadeInfo = {
  labels: BatchLabelInfo[]
  conflictMap: Record<number, number[]>
}

export function getProjectLabelCascadeInfo(
  project_id: number,
): LabelCascadeInfo {
  let labels = filter(proxy.label, { project_id })
    .filter(label => label.id != null)
    .map(label => ({
      id: label.id!,
      dependency_id: label.dependency_id ?? null,
    }))
  return {
    labels,
    conflictMap: getProjectConflictMap(project_id),
  }
}

export function planProjectLabelAnswer(options: {
  project_id: number
  label_id: number
  answer: number
  cascade?: LabelCascadeInfo
}): BatchLabelRequest[] {
  let { labels, conflictMap } =
    options.cascade ?? getProjectLabelCascadeInfo(options.project_id)
  return planLabelAnswer({
    labels,
    conflictMap,
    label_id: options.label_id,
    answer: options.answer,
  })
}

// Writes an image_label answer with the shared cascade rules: a Yes answer
// marks every ancestor label Yes and conflicting labels No.
export function applyImageLabelAnswer(options: {
  image_id: number
  label_id: number
  answer: number
  user_id: number
  project_id: number
  cascade?: LabelCascadeInfo
}): BatchLabelRequest[] {
  let planned = planProjectLabelAnswer(options)
  for (let { label_id, answer } of planned) {
    seedRow(
      proxy.image_label,
      { image_id: options.image_id, label_id, user_id: options.user_id },
      { answer },
    )
  }
  return planned
}

export function applyImageLabelAnswersToImages(options: {
  image_ids: number[]
  label_id: number
  answer: number
  user_id: number
  project_id: number
  cascade?: LabelCascadeInfo
}): BatchLabelRequest[] {
  let planned = planProjectLabelAnswer(options)
  for (let image_id of options.image_ids) {
    for (let { label_id, answer } of planned) {
      seedRow(
        proxy.image_label,
        { image_id, label_id, user_id: options.user_id },
        { answer },
      )
    }
  }
  return planned
}

let select_latest_project_answers = db.prepare<
  { project_id: number },
  { image_id: number; label_id: number; answer: number }
>(/* sql */ `
select il.image_id, il.label_id, il.answer
from image_label il
inner join image on image.id = il.image_id
where image.project_id = :project_id
  and il.id = (
    select max(il2.id) from image_label il2
    where il2.image_id = il.image_id and il2.label_id = il.label_id
  )
`)

let insert_image_label_answer = db.prepare<{
  image_id: number
  label_id: number
  answer: number
  user_id: number
}>(/* sql */ `
insert into image_label (image_id, label_id, answer, user_id)
values (:image_id, :label_id, :answer, :user_id)
`)

export type SyncParentAnswersResult = {
  updated: number
  already_yes: number
  parent_labels: number
}

// Backfills parent labels that have child labels already marked Yes.
// Additive only: parent labels are marked Yes where any child (including
// children synced earlier in this pass) has a latest answer of Yes.
export function syncParentLabelAnswers(options: {
  project_id: number
  user_id: number
}): SyncParentAnswersResult {
  let { project_id, user_id } = options
  let labels = filter(proxy.label, { project_id }).filter(
    label => label.id != null,
  )
  let labelById = new Map<
    number,
    { dependency_id: null | number; title: string }
  >()
  let childrenByParent = new Map<number, number[]>()
  for (let label of labels) {
    let id = label.id!
    let dependency_id = label.dependency_id ?? null
    labelById.set(id, { dependency_id, title: label.title })
    if (dependency_id == null) continue
    let children = childrenByParent.get(dependency_id) || []
    children.push(id)
    childrenByParent.set(dependency_id, children)
  }
  let parentIds = Array.from(childrenByParent.keys()).filter(id =>
    labelById.has(id),
  )
  if (parentIds.length === 0) {
    return { updated: 0, already_yes: 0, parent_labels: 0 }
  }

  let getDepth = (labelId: number): number => {
    let depth = 0
    let visited = new Set<number>()
    let current = labelById.get(labelId)?.dependency_id ?? null
    while (current != null && !visited.has(current)) {
      visited.add(current)
      depth++
      current = labelById.get(current)?.dependency_id ?? null
    }
    return depth
  }
  parentIds.sort((a, b) => getDepth(b) - getDepth(a))

  let answersByImage = new Map<number, Map<number, number>>()
  for (let row of select_latest_project_answers.all({ project_id })) {
    let answers = answersByImage.get(row.image_id)
    if (!answers) {
      answers = new Map()
      answersByImage.set(row.image_id, answers)
    }
    answers.set(row.label_id, row.answer)
  }

  let updated = 0
  let already_yes = 0
  db.transaction(() => {
    for (let parentId of parentIds) {
      let childIds = childrenByParent.get(parentId) || []
      for (let [image_id, answers] of answersByImage) {
        let hasChildYes = childIds.some(childId => answers.get(childId) === 1)
        if (!hasChildYes) continue
        if (answers.get(parentId) === 1) {
          already_yes++
          continue
        }
        insert_image_label_answer.run({
          image_id,
          label_id: parentId,
          answer: 1,
          user_id,
        })
        answers.set(parentId, 1)
        updated++
      }
    }
  })()

  return { updated, already_yes, parent_labels: parentIds.length }
}

export function restoreImageLabelsWithCascade(options: {
  items: Array<{
    imageId: number
    labels: Array<{ label_title: string; answer: number }>
  }>
  labelTitleToId: Map<string, number>
  project_id: number
  user_id: number
}): number {
  let { items, labelTitleToId, project_id, user_id } = options
  let cascade = getProjectLabelCascadeInfo(project_id)
  let imported_labels = 0
  for (let item of items) {
    let yesLabelIds: number[] = []
    for (let il of item.labels) {
      let labelId = labelTitleToId.get(il.label_title)
      if (labelId == null) continue
      seedRow(
        proxy.image_label,
        { image_id: item.imageId, label_id: labelId, user_id },
        { answer: il.answer },
      )
      imported_labels++
      if (il.answer === 1) {
        yesLabelIds.push(labelId)
      }
    }
    for (let label_id of yesLabelIds) {
      let planned = planBatchLabelAnswers({
        labels: cascade.labels,
        conflictMap: cascade.conflictMap,
        requests: [{ label_id, answer: 1 }],
      })
      for (let { label_id, answer } of planned) {
        seedRow(
          proxy.image_label,
          { image_id: item.imageId, label_id, user_id },
          { answer },
        )
      }
    }
  }
  return imported_labels
}
