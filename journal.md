# Journal

## [2026-12-18 10:40] #1 — Migration error after merging Elly's changes

Type: observation

`data/db.sqlite3` stopped at migration `20260111024602` (batch 4), so `20260915074956_auto-migrate.ts` ran `dropUnique('image_id')` on an `image_embedding` table that older DBs never created -> "no such index". Fixed in `45179ff` (create table when missing, guard existing-table alters, idempotent `project_member.role`). DB backup: `data/db.sqlite3.bak-20261218`. Known drift: `erd.txt` declares FK on `content_report.project_id` not present in DB, and `npm run plan` wants to drop two intentional unique indexes (`image_keypoint`, `label_conflict`) — do not apply blindly.

## [2026-12-18 10:42] #2 — Gallery missing bottom tab and navigation

Type: event

`/gallery` (`server/app/pages/gallery.tsx`) had no `ion-footer`/`appIonTabBar`; added a Gallery tab to `server/app/components/app-tab-bar.tsx` (active via `selectIonTab('gallery')`), guest back button to `/`, and guest Login/Register header actions (commit bfcdf3e). `/app/project` and `/gallery` are intentionally separate pages (`/app/project` is the per-user membership project list; `/gallery` lists public `project.is_public` projects, per `tasks/public-dataset-gallery.md`), not duplicates; `/app/home` still has its tab bar commented out intentionally (d51e4e3) and `/dataset` is a detail page with back-only nav. In `server/app/pages/app-project.tsx`, replaced the inline visibility toggle with a share popup (`#shareProjectModal`): visibility button toggles existing `project.is_public` via `/project/set-visibility` (unchanged `canManageProject` owner/admin check; error text still says owner-only — minor label mismatch), shows `/dataset?project=<id>` with Copy Link (clipboard API + execCommand fallback), and native Share button feature-detected with `typeof navigator.share === 'function'` and hidden when unsupported; card keeps Public/Private badge and solid icon share button matching sibling action buttons. Edit project still opens the existing `ion-alert` rename prompt (`/project/modify-project`).

## [2026-12-18 10:48] #3 — Landing page missing product name

Type: event

`/` and `/landing` (`server/app/pages/home.tsx`) showed only the generic tagline "Build Custom AI Models in Your Browser" and `<title>Home | Image AI Builder</title>`, with no visible product name. Added `config.site_name` ("Image AI Builder") as the landing brand line above the hero and used it as the page `<title>` (commit 14f193e), matching the brand text in `app-more.tsx`, `login.tsx`, and `register.tsx`. The same omission exists on the `landing-page` branch (its `home.tsx` differs only by the screenshot and CTA changes), not fixed there.
