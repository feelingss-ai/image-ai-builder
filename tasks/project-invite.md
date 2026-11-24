# Invite collaborators to a dataset (with accept / decline + roles)

Created: 2026-11-24

## Idea

Invite another user to collaborate on a dataset (a project), with an explicit
accept/decline step and per-member roles.

Before this change, `project_member` existed and the Manage Member page added
a user by username **immediately**, with no consent and no notification.

## Scope (confirmed with the requester)

- Invite target: a collaborator on a specific project/dataset
- Needs consent: invitee must accept or decline
- Invitation by: username of an already-registered user (no email/token links)
- Notification: live WebSocket push + a persistent inbox
- Roles: `viewer` / `editor` / `admin`

## Data model

- `project_member.role text NULL` — `viewer` | `editor` | `admin`.
  **NULL is treated as `editor`** so members added before roles existed keep
  their old permissions. `owner` is never stored: it is derived from
  `project.creator_id`.
- `project_invite` — new table: `project_id`, `inviter_id`, `invitee_id`,
  `role`, `status` (`pending` | `accepted` | `declined`), `message`,
  `respond_time`.
- Migration: `db/migrations/20261124064950_project-invite-and-member-role.ts`
  (hand-written to stay focused; `npm run plan` also picked up unrelated
  `content_report` FK drift which was dropped).

## Permission model

Single source of truth: `getProjectRole(user, project)` in
`server/app/context/project-context.tsx`.

| Role           | Source                    | View | Annotate / upload / train | Invite / remove members, rename, visibility | Delete project |
| -------------- | ------------------------- | ---- | ------------------------- | ------------------------------------------- | -------------- |
| `owner`        | `project.creator_id`      | yes  | yes                       | yes                                         | yes            |
| `admin`        | `role = 'admin'`          | yes  | yes                       | yes                                         | no             |
| `editor`       | `role = 'editor'` or NULL | yes  | yes                       | no                                          | no             |
| `viewer`       | `role = 'viewer'`         | yes  | no                        | no                                          | no             |
| public visitor | `is_public`               | yes  | no                        | no                                          | no             |
| site admin     | `user.is_admin`           | yes  | yes                       | yes                                         | yes            |

Helpers: `canViewProject` (view), `canEditProject` (content),
`canManageProject` / `canManageMembers` (members + project settings),
`isProjectOwner` (delete), and the guards `requireManageProjectById`.

## Implementation

- `server/app/invite.ts` — invite lifecycle shared by all callers:
  `createInvite`, `acceptInvite`, `declineInvite`, `cancelInvite`,
  `findPendingInvite`, `getPendingInvitesForUser/Project`, `setMemberRole`,
  `removeMember`, `isValidMemberRole` (whitelist).
- `server/app/push.ts` — `sendToUser`, `sendToUsers`, `broadcastToUrls`
  (extracted from the private helpers that lived in `app-project.tsx`).
- `server/app/pages/app-project.tsx` — endpoints:
  `/project/invite`, `/project/invite/cancel`, `/project/invite/accept`,
  `/project/invite/decline`, `/project/member/role`. `/project/add-member`
  is kept as an alias of `/project/invite`.
- `server/app/pages/app-notice.tsx` — the Notice tab is now the invite inbox
  (accept / decline, live refresh via `refresh_notice`).
- Manage Member page — invite form (username + role select), pending invite
  list with cancel, member list with role dropdown (owner shown as Owner and
  not editable).
- Project list — role badge, owner/admin-only action buttons, delete button
  only for the owner, and a "you have N pending invitations" link.
- `server/app/components/read-only-notice.tsx` — shown on every edit-only page
  when the viewer can see the project but not edit it (annotate / upload /
  import / review / manage labels, keypoints, dataset / train / preview /
  import-export model / similar images / app-home).

## Security fixes included

- **`/app/project/manage-member` had no permission check** — any logged-in
  user who knew a `project_id` could list that project's members. Now gated by
  `canManageMembers`, and it resolves `project_id` from `?project=` too so a
  refresh/直接開啟 no longer throws `missing "project_id"`.
- Accept/decline verify `invite.invitee_id === user.id` (no IDOR).
- Cannot invite yourself, the owner, an existing member, or re-invite while a
  pending invite exists.
- `role` is validated against the `viewer|editor|admin` whitelist; `owner` is
  rejected.
- The owner cannot be removed from their own project.
- Deleting a project also deletes its invites.

## Tests

- `server/app/invite-permission.test.ts` — role resolution matrix (owner,
  site admin, public visitor, non-member, viewer cannot edit).
- `server/app/invite.test.ts` — invite lifecycle against the dev DB with
  full cleanup: create → pending, accept → member with invited role,
  decline → no member, cancel, double-accept, role change, remove member.

Verified manually over a real WebSocket session: invite (owner sees pending
card, invitee gets a live toast), accept (project appears instantly with the
`Viewer` badge), viewer blocked from the annotation canvas, editor restored
after a role change, IDOR attempt rejected, viewer attempt to invite
rejected, duplicate/self/owner/unknown-user/already-member guards, cancel,
and decline.

## Notes

- `db/proxy.ts` is generated; change `erd.txt` and re-run `npm run update`.
- Invites are username-only by design. Adding email invites would need a
  token-based accept path and is intentionally out of scope.
