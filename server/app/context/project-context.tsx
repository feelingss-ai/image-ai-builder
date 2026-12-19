import { filter, find } from 'better-sqlite3-proxy'
import { db } from '../../../db/db.js'
import { Label, Project, User, proxy } from '../../../db/proxy.js'
import { DynamicContext } from '../context.js'
import { orderLabelsByHierarchy } from '../label-order.js'

// Roles are stored on project_member.role. 'owner' is never stored - it is
// derived from project.creator_id. Members created before roles existed have
// a NULL role and are treated as 'editor' so their permissions do not change.
export type ProjectRole = 'owner' | 'admin' | 'editor' | 'viewer'

export type MemberRole = Exclude<ProjectRole, 'owner'>

export let memberRoles: MemberRole[] = ['viewer', 'editor', 'admin']

// Roles that may modify dataset content (annotate / upload / train)
let editorRoles: ProjectRole[] = ['owner', 'admin', 'editor']

// Roles that may manage the project itself (invite / remove members, rename,
// change visibility). Deleting the project stays with the owner.
let managerRoles: ProjectRole[] = ['owner', 'admin']

// The viewer's role in the project, or null when they have no access.
// Single source of truth for every permission check below.
export function getProjectRole(
  user: User | null,
  project: Project,
): ProjectRole | null {
  if (!user?.id) return project.is_public ? 'viewer' : null
  // site admin can do anything in any project
  if (user.is_admin) return 'owner'
  if (project.creator_id === user.id) return 'owner'
  let member = find(proxy.project_member, {
    project_id: project.id!,
    user_id: user.id,
  })
  if (member) return normalizeMemberRole(member.role)
  return project.is_public ? 'viewer' : null
}

// NULL role -> 'editor' (members added before roles existed kept full access)
function normalizeMemberRole(role: null | string | undefined): MemberRole {
  if (role === 'viewer' || role === 'editor' || role === 'admin') return role
  return 'editor'
}

// whether the viewer can SEE the project:
// public -> anyone (including logged-out); private -> admin / creator / member
export function canViewProject(user: User | null, project: Project): boolean {
  return getProjectRole(user, project) !== null
}

// whether the viewer can MODIFY the project (annotate/upload/manage):
// owner / admin / editor — public visibility never grants write access
export function canEditProject(user: User | null, project: Project): boolean {
  let role = getProjectRole(user, project)
  return role !== null && editorRoles.includes(role)
}

// whether the viewer can manage the project (invite/remove members, rename,
// change visibility): owner / admin only
export function canManageProject(user: User | null, project: Project): boolean {
  let role = getProjectRole(user, project)
  return role !== null && managerRoles.includes(role)
}

// alias kept for readability at call sites that only deal with members
export let canManageMembers = canManageProject

// whether the viewer owns the project (only the owner may delete it)
export function isProjectOwner(user: User | null, project: Project): boolean {
  if (!user?.id) return false
  if (user.is_admin) return true
  return project.creator_id === user.id
}

// guard for ws/ajax endpoints whose project_id comes from the form body or
// query (not the url ?project= param) — throws when access is denied
export function requireViewProjectById(
  user: User | null,
  project_id: number,
): Project {
  let project = proxy.project[project_id]
  if (!project) throw 'Project not found'
  if (!canViewProject(user, project))
    throw 'You do not have access to this project'
  return project
}

// guard for ws/ajax endpoints that modify project data — throws when the
// viewer is not admin/creator/member
export function requireEditProjectById(
  user: User | null,
  project_id: number,
): Project {
  let project = proxy.project[project_id]
  if (!project) throw 'Project not found'
  if (!canEditProject(user, project))
    throw 'You do not have permission to modify this project'
  return project
}

// guard for ws/ajax endpoints that manage the project itself (invite/remove
// members, rename, change visibility) — throws when the viewer is not an
// owner or an admin of the project
export function requireManageProjectById(
  user: User | null,
  project_id: number,
): Project {
  let project = proxy.project[project_id]
  if (!project) throw 'Project not found'
  if (!canManageProject(user, project))
    throw 'You do not have permission to manage this project'
  return project
}

export function getContextProject(context: DynamicContext): Project | null {
  let params = new URLSearchParams(context.routerMatch?.search)

  let project_id = +params.get('project')!
  if (!project_id) return null

  let project = proxy.project[project_id]
  return project || null
}

export let select_project_label = db.prepare<
  { project_id: number },
  {
    id: number
    title: string
    dependency_id: null | number
    display_order: null | number
  }
>(/* sql */ `
select
  id
, title
, dependency_id
, display_order
from label
where project_id = :project_id
order by display_order asc
`)

export function getContextLabel(context: DynamicContext): Label | null {
  let params = new URLSearchParams(context.routerMatch?.search)

  let project_id = +params.get('project')!
  if (!project_id) return null

  let label_id =
    +params.get('label')! ||
    orderLabelsByHierarchy(select_project_label.all({ project_id }))[0]?.label
      .id
  if (!label_id) return null

  let label = proxy.label[label_id]
  return label || null
}

// Build a symmetric conflict map for a project: { label_id: [conflicting ids] }.
// Two sources are merged:
//   1. explicit pairs from label_conflict (unordered pair, both directions)
//   2. group semantics: a parent with mutually_exclusive set makes ALL its
//      children pairwise exclusive (only one child may be yes per image)
// Injected into annotation pages so the client can disable conflicting
// options, and used server-side for the yes→no cascade.
export function getProjectConflictMap(
  project_id: number,
): Record<number, number[]> {
  let map: Record<number, number[]> = {}
  let add = (a: number, b: number) => {
    if (!map[a]) map[a] = []
    if (!map[a].includes(b)) map[a].push(b)
  }
  for (let row of filter(proxy.label_conflict, { project_id })) {
    add(row.label_a_id, row.label_b_id)
    add(row.label_b_id, row.label_a_id)
  }
  // expand mutually-exclusive groups: every pair of children under a flagged
  // parent conflicts with each other
  let labels = filter(proxy.label, { project_id })
  for (let label of labels) {
    if (!label.dependency_id) continue
    let parent = labels.find(l => l.id === label.dependency_id)
    if (!parent?.mutually_exclusive) continue
    for (let sibling of labels) {
      if (sibling.id === label.id) continue
      if (sibling.dependency_id !== parent.id) continue
      add(label.id!, sibling.id!)
    }
  }
  return map
}
