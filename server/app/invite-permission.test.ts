import { expect } from 'chai'
import {
  canEditProject,
  canManageProject,
  canViewProject,
  getProjectRole,
  isProjectOwner,
} from './context/project-context.js'
import { Project, User } from '../../db/proxy.js'

// Minimal stand-ins: getProjectRole only reads id / is_admin from the user and
// id / creator_id / is_public from the project, and looks members up via the
// real proxy, so these tests focus on the branches that do not need DB rows.
function fakeUser(attrs: Partial<User>): User {
  return { id: 1, ...attrs } as User
}

function fakeProject(attrs: Partial<Project>): Project {
  return { id: 999_999, creator_id: 1, title: 'test', ...attrs } as Project
}

describe('getProjectRole', () => {
  it('returns owner for the project creator', () => {
    let user = fakeUser({ id: 7 })
    let project = fakeProject({ creator_id: 7 })
    expect(getProjectRole(user, project)).to.equal('owner')
    expect(canEditProject(user, project)).to.equal(true)
    expect(canManageProject(user, project)).to.equal(true)
    expect(isProjectOwner(user, project)).to.equal(true)
  })

  it('returns owner for a site admin on any project', () => {
    let user = fakeUser({ id: 8, is_admin: true })
    let project = fakeProject({ creator_id: 7 })
    expect(getProjectRole(user, project)).to.equal('owner')
    expect(canManageProject(user, project)).to.equal(true)
  })

  it('returns viewer for a logged-out visitor of a public project', () => {
    let project = fakeProject({ creator_id: 7, is_public: true })
    expect(getProjectRole(null, project)).to.equal('viewer')
    expect(canViewProject(null, project)).to.equal(true)
    // public visibility never grants write access
    expect(canEditProject(null, project)).to.equal(false)
    expect(canManageProject(null, project)).to.equal(false)
  })

  it('returns null for a logged-out visitor of a private project', () => {
    let project = fakeProject({ creator_id: 7, is_public: null })
    expect(getProjectRole(null, project)).to.equal(null)
    expect(canViewProject(null, project)).to.equal(false)
  })

  it('returns null for a non-member of a private project', () => {
    let user = fakeUser({ id: 8 })
    let project = fakeProject({ creator_id: 7, is_public: null })
    expect(getProjectRole(user, project)).to.equal(null)
    expect(canEditProject(user, project)).to.equal(false)
    expect(canManageProject(user, project)).to.equal(false)
  })

  it('shows a public project to a non-member but does not let them edit', () => {
    let user = fakeUser({ id: 8 })
    let project = fakeProject({ creator_id: 7, is_public: true })
    expect(getProjectRole(user, project)).to.equal('viewer')
    expect(canViewProject(user, project)).to.equal(true)
    expect(canEditProject(user, project)).to.equal(false)
  })
})
