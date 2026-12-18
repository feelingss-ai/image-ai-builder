# Journal

## [2026-12-18 10:40] #1 — Migration error after merging Elly's changes

Type: observation

`data/db.sqlite3` stopped at migration `20260111024602` (batch 4), so `20260915074956_auto-migrate.ts` ran `dropUnique('image_id')` on an `image_embedding` table that older DBs never created -> "no such index". Fixed in `45179ff` (create table when missing, guard existing-table alters, idempotent `project_member.role`). DB backup: `data/db.sqlite3.bak-20261218`. Known drift: `erd.txt` declares FK on `content_report.project_id` not present in DB, and `npm run plan` wants to drop two intentional unique indexes (`image_keypoint`, `label_conflict`) — do not apply blindly.
