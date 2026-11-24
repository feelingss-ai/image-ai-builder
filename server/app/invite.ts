import { filter, find } from 'better-sqlite3-proxy'
import { ProjectInvite, User, proxy } from '../../db/proxy.js'
import { MemberRole, memberRoles } from './context/project-context.js'

// Invite lifecycle kept out of the page modules so the project page, the
// member manager and the notice inbox all share one implementation.
//
// status: 'pending' -> 'accepted' | 'declined'. A declined invite stays in
// the row for history; the owner can send a new invite afterwards.

export type InviteStatus = 'pending' | 'accepted' | 'declined'

export function isValidMemberRole(role: unknown): role is MemberRole {
  return typeof role === 'string' && memberRoles.includes(role as MemberRole)
}

// a pending invite for this user/project pair, if any
export function findPendingInvite(
  project_id: number,
  invitee_id: number,
): ProjectInvite | null {
  return (
    find(proxy.project_invite, {
      project_id,
      invitee_id,
      status: 'pending',
    }) || null
  )
}

// pending invites addressed to one user, newest first
export function getPendingInvitesForUser(user_id: number): ProjectInvite[] {
  return filter(proxy.project_invite, {
    invitee_id: user_id,
    status: 'pending',
  })
    .filter(invite => invite.project)
    .sort((a, b) => b.id! - a.id!)
}

export function countPendingInvites(user_id: number): number {
  return getPendingInvitesForUser(user_id).length
}

// pending invites sent for one project (shown on the manage-member page)
export function getPendingInvitesForProject(
  project_id: number,
): ProjectInvite[] {
  return filter(proxy.project_invite, { project_id, status: 'pending' }).sort(
    (a, b) => b.id! - a.id!,
  )
}

export function createInvite(attrs: {
  project_id: number
  inviter_id: number
  invitee_id: number
  role: MemberRole
  message?: null | string
}): ProjectInvite {
  let id = proxy.project_invite.push({
    project_id: attrs.project_id,
    inviter_id: attrs.inviter_id,
    invitee_id: attrs.invitee_id,
    role: attrs.role,
    status: 'pending',
    message: attrs.message || null,
    respond_time: null,
  })
  return proxy.project_invite[id]!
}

// move the invite to 'accepted' and add the member with the invited role.
// Guarded by the caller (invite must be pending and addressed to the user).
export function acceptInvite(invite: ProjectInvite): void {
  let invite_id = invite.id!
  let project_id = invite.project_id
  let user_id = invite.invitee_id

  let already_member = find(proxy.project_member, { project_id, user_id })
  if (!already_member) {
    proxy.project_member.push({
      project_id,
      user_id,
      role: invite.role,
    })
  }

  proxy.project_invite[invite_id]!.status = 'accepted'
  proxy.project_invite[invite_id]!.respond_time = Date.now()
}

export function declineInvite(invite: ProjectInvite): void {
  let invite_id = invite.id!
  proxy.project_invite[invite_id]!.status = 'declined'
  proxy.project_invite[invite_id]!.respond_time = Date.now()
}

export function cancelInvite(invite: ProjectInvite): void {
  let id = invite.id!
  delete proxy.project_invite[id]
}

export function setMemberRole(
  project_id: number,
  user_id: number,
  role: MemberRole,
): void {
  let member = find(proxy.project_member, { project_id, user_id })
  if (!member) throw 'Member not found'
  member.role = role
}

export function removeMember(project_id: number, user_id: number): void {
  let member = find(proxy.project_member, { project_id, user_id })
  if (member) delete proxy.project_member[member.id!]
}

// Members of a project (excludes the owner, who comes from creator_id).
export function getProjectMembers(project_id: number) {
  return filter(proxy.project_member, { project_id })
    .filter(member => member.user)
    .sort((a, b) => a.id! - b.id!)
}

// Display name of an inviter/member without importing the profile page.
export function getUserDisplayName(user: User | undefined): string {
  if (!user) return '-'
  return user.nickname || user.username || user.email || `user-${user.id}`
}
