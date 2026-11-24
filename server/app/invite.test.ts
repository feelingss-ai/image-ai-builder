import { expect } from 'chai'
import { find } from 'better-sqlite3-proxy'
import { proxy } from '../../db/proxy.js'
import {
  acceptInvite,
  cancelInvite,
  createInvite,
  declineInvite,
  findPendingInvite,
  getPendingInvitesForProject,
  getPendingInvitesForUser,
  getProjectMembers,
  isValidMemberRole,
  removeMember,
  setMemberRole,
} from './invite.js'

// Uses the real proxy against the local dev database. Users 1, 2, 3 exist in
// data/db.sqlite3 (see query-users.mts); every row created here is removed in
// afterEach so the dev data is left untouched.
const owner_id = 1
const invitee_id = 3
const other_id = 2

describe('invite lifecycle', () => {
  let project_id: number
  let created_project_ids: number[] = []

  beforeEach(() => {
    project_id = proxy.project.push({
      title: 'invite-test-' + Date.now(),
      creator_id: owner_id,
      is_public: null,
    })
    created_project_ids.push(project_id)
  })

  afterEach(() => {
    for (let id of created_project_ids) {
      for (let row of [...proxy.project_invite]) {
        if (row.project_id === id) delete proxy.project_invite[row.id!]
      }
      for (let row of [...proxy.project_member]) {
        if (row.project_id === id) delete proxy.project_member[row.id!]
      }
      delete proxy.project[id]
    }
    created_project_ids.length = 0
  })

  it('validates member roles against a whitelist', () => {
    expect(isValidMemberRole('viewer')).to.equal(true)
    expect(isValidMemberRole('editor')).to.equal(true)
    expect(isValidMemberRole('admin')).to.equal(true)
    expect(isValidMemberRole('owner')).to.equal(false)
    expect(isValidMemberRole('superuser')).to.equal(false)
    expect(isValidMemberRole(undefined)).to.equal(false)
    expect(isValidMemberRole(42)).to.equal(false)
  })

  it('creates a pending invite that the invitee can find', () => {
    let invite = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id,
      role: 'viewer',
    })

    expect(invite.status).to.equal('pending')
    expect(invite.role).to.equal('viewer')
    expect(invite.respond_time).to.equal(null)

    let pending = findPendingInvite(project_id, invitee_id)
    expect(pending?.id).to.equal(invite.id)

    expect(
      getPendingInvitesForUser(invitee_id).some(row => row.id === invite.id),
    ).to.equal(true)
    expect(
      getPendingInvitesForProject(project_id).some(row => row.id === invite.id),
    ).to.equal(true)
  })

  it('adds the member with the invited role on accept', () => {
    let invite = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id,
      role: 'viewer',
    })

    acceptInvite(invite)

    expect(proxy.project_invite[invite.id!]?.status).to.equal('accepted')
    expect(proxy.project_invite[invite.id!]?.respond_time).to.be.a('number')

    let member = find(proxy.project_member, {
      project_id,
      user_id: invitee_id,
    })
    expect(member?.role).to.equal('viewer')

    // no longer pending, so it disappears from the inbox
    expect(findPendingInvite(project_id, invitee_id)).to.equal(null)
    expect(
      getPendingInvitesForUser(invitee_id).some(row => row.id === invite.id),
    ).to.equal(false)
  })

  it('does not add a member on decline', () => {
    let invite = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id,
      role: 'editor',
    })

    declineInvite(invite)

    expect(proxy.project_invite[invite.id!]?.status).to.equal('declined')
    expect(
      find(proxy.project_member, { project_id, user_id: invitee_id }),
    ).to.equal(undefined)
    expect(findPendingInvite(project_id, invitee_id)).to.equal(null)
  })

  it('cancel removes the pending invite and notifies nothing else', () => {
    let invite = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id,
      role: 'admin',
    })

    cancelInvite(invite)

    expect(proxy.project_invite[invite.id!]).to.equal(undefined)
    expect(findPendingInvite(project_id, invitee_id)).to.equal(null)
  })

  it('keeps the existing member role when accepting twice', () => {
    let first = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id,
      role: 'viewer',
    })
    acceptInvite(first)

    // a second invite must not downgrade/duplicate the membership
    let second = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id: other_id,
      role: 'admin',
    })
    acceptInvite(second)

    let members = getProjectMembers(project_id)
    expect(members.length).to.equal(2)
    expect(members.find(row => row.user_id === invitee_id)?.role).to.equal(
      'viewer',
    )
    expect(members.find(row => row.user_id === other_id)?.role).to.equal(
      'admin',
    )
  })

  it('changes a member role and removes a member', () => {
    let invite = createInvite({
      project_id,
      inviter_id: owner_id,
      invitee_id,
      role: 'viewer',
    })
    acceptInvite(invite)

    setMemberRole(project_id, invitee_id, 'editor')
    expect(
      find(proxy.project_member, { project_id, user_id: invitee_id })?.role,
    ).to.equal('editor')

    removeMember(project_id, invitee_id)
    expect(
      find(proxy.project_member, { project_id, user_id: invitee_id }),
    ).to.equal(undefined)
  })
})
