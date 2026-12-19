import { existsSync } from 'node:fs'
import { join } from 'node:path'

export function hasTrainedClassificationModel(
  project_id: number,
  labelIds: number[],
): boolean {
  return labelIds.some(label_id =>
    existsSync(
      join(
        'saved_models',
        `project-${project_id}`,
        'best',
        `label-${label_id}`,
        'model.json',
      ),
    ),
  )
}
