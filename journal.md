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

## [2026-12-18 11:05] #4 — Landing page design research; product rename and domain change deferred

Type: decision

Status: current

User confirmed the product will be renamed later and the domain changed at that time. Keep "Image AI Builder" and the existing `image-ai-builder.feelingss.ai` subdomain for now; build the redesigned landing with a neutral Feelings AI umbrella lockup in the header, keep the product name centralized in `config.site_name` (no hardcoded name), use modality-neutral meta/copy where it fits, and track the future rename + domain migration (redirects from old subdomain, meta/title/manifest, docs/links) as a separate checklist. Research, reference-site survey, prioritized recommendations (layout, spacing/type values in rem, screenshot treatment, real assets needed), flagged image-only wording, and the migration checklist live in `tasks/landing-page-layout-improvement.md`; no code edited in this task (see `tasks/` doc for details).

## [2026-12-18 19:30] #6 — Landing page copy: low-code → no-code

Type: event

User stated "our AI is no-code, not low-code". Reworded all user-facing occurrences in `server/app/pages/home.tsx` (hero subcopy, "No-Code End to End" feature card, route meta descriptions in en/zh-HK/zh-CN; 「低代碼」→「無代碼」, 「低代码」→「无代码」) in commit `38410f2`. No other user-facing copy or code identifiers use the wording; the historical landing-page planning doc `tasks/landing-page-layout-improvement.md` still mentions low-code (lines 66, 142, 155, 156) and was left untouched as a past task record.

## [2026-12-18 19:34] #7 — Landing page implementation: mobile-first responsive CSS in home.tsx

Type: event

Implemented the approved OpenPencil landing design in `server/app/pages/home.tsx` (commit `e02ffe3`): mobile-first base CSS for ~390px phones plus `@media (min-width: 48rem)` (2-column grid) and `@media (min-width: 64rem)` (4-column grid, 1440px-scale header/hero/CTA) on the single `/` & `/landing` route — no UA detection or separate routes. Real Feelings AI lockup asset copied from the design session to `public/feelingss-logo.webp` (207x177 transparent WebP); header shows logo | `config.site_name` plus Login and gold Get Started (desktop adds Features/Gallery nav). Sections: hero eyebrow + H1 + preserved no-code subcopy, gold primary + Browse Datasets secondary CTA, labeled CSS phone/window preview placeholder (no fake screenshot; real app screenshot still pending), 4 SVG-icon feature cards including Train in Seconds and API & MCP for AI Agents (Coming soon), capability strip, final CTA band, compact footer with `PickLanguage` and attribution/no `margin-top: auto` gap. All copy localized in en / zh-HK / zh-CN, styles converted to rem. UA detection exists in repo (`getContextIsMobile`/`getContextIsDesktop` in `server/app/context.ts`, `classifyUserAgent` in `db/user-agent.ts`) but is intentionally unused for layout; responsive CSS handles resize/tablet/proxy caches and Firefox/Safari without client hints.

## [2026-12-18 19:45] #8 — Landing page design file stored outside git (local Documents + shared Drive)

Type: decision

Status: current

`.op` design files are not kept in git. Removed the local-only commits `c17603e` (`ui: add OpenPencil landing page design source`) and `e637447` (`docs: journal landing page OpenPencil design source`) by resetting master to `b285bb1` (not pushed; preview worktree at `/home/beenotung/workspace/local/landing-page-preview` untouched on `e02ffe3`). Canonical copies of the landing page design live locally at `~/Documents/design/image-ai-builder/landing-page.op` and in the shared Google Drive folder "Feelings AI Design" (`1OQpYptPvzmSzHuJdnOkKwpSBTSbQki6h`) → `image-ai-builder/landing-page.op` (file id `13HI9AbG_g3Gx9t3ymctDOiSYpTxth-lO`, md5 `12739c2d…`); auxiliary docs/exports (IMPLEMENTATION.md, REPORT.md, PNGs, preview.html, logo assets) live in `image-ai-builder/exports/` on Drive and in `~/agent/sessions/2026-12-18-landing-page-design/` (session folder is scratch/build scripts/exports/reports only; its `.op` duplicate was trashed with `gio trash`). The native OpenPencil editor on `:3100` runs from the Documents copy. Convention and Drive layout recorded in `~/agent/memory/global/openpencil.md` ("Where `.op` design files live (not git)").

## [2026-12-18 20:16] #9 — Landing preview illustration, scroll anchor and mobile header polish

Type: event

On branch `landing-page-redesign` (worktree `/home/beenotung/workspace/local/landing-page-preview`, preview on `:8101`), implemented the latest landing feedback in commit `247f7ae`: exported the app-preview illustration from OpenPencil (`op --port 3100 export --item n34`, 2x, Phone Frame of `Landing · Mobile 390 (Primary)`; desktop `n258` is byte-identical), then cropped the annotation canvas region (504x380, no sky, no phone bezel) to `public/landing-preview-app.png`. Both mobile and desktop render that one cropped illustration inside `.landing-preview-frame` with no wrapper border/background/padding or fake browser chrome, rounded corners and `mask-image: linear-gradient(to bottom, #000 80%, transparent 100%)` fading the bottom edge into the purple gradient; desktop is 30rem wide, mobile max 21rem. Also fixed the desktop Features nav link not scrolling inside `ion-content`: `onclick="scrollToAnchor(event)"` uses `scrollIntoView({behavior:'smooth', block:'start'})` with `scroll-margin-top: 4rem`/`4.5rem` on `#features`; added localized multi-device copy (`Works on phone, tablet, and desktop — no install.` + `Phone · Tablet · Desktop` chip) and enlarged the mobile header lockup (logo 46.8x40px, product name 1rem/700, compact gaps) so it fits Login/Get Started on 390px without truncation. Verified prettier, `npm run build:server`, curl HTML/image 200, and Playwright default-window check (no resize) with a 390px iframe for mobile header/preview and a 1280px iframe for desktop preview; Features click changed ion-content scrollTop and placed `#features` at 64px under the header with no console errors.

## [2026-12-18 20:23] #10 — Landing preview uses updated phone-frame export with UI controls

Type: event

User clarified the earlier crop removed the app UI chrome/controls; the intent was only to trim excess top sky so the preview is shorter, keeping the phone frame and controls. Replaced `public/landing-preview-app.png` with the design workstream's updated 2x phone-frame export `~/agent/sessions/2026-12-18-landing-page-design/landing-preview-mobile.png` (538x1028, also in `~/Documents/design/image-ai-builder/exports/`; trimmed sky + arrow keys removed, shows status/app bar, Class Label row, Fit Image/Fit Box, canvas with boxes, and both toolbar rows). `home.tsx` renders it as the hero preview on both mobile and desktop with no wrapper border/bg/chrome, bottom fade mask `linear-gradient(to bottom, #000 95%, transparent 100%)`, rounded corners, and responsive widths 15rem mobile / 16rem desktop (2x crisp). Commit `4c52333` on `landing-page-redesign`; verified prettier, `npm run build:server`, curl 200, and Playwright default-window checks (390px and 1280px iframes: image 240x458.6 / 256x489.2, no frame chrome, mask applied, Features scroll anchor still lands at 64px, zero console errors).

## [2026-12-18 20:30] #11 — Landing preview asset refreshed with icon-only controls

Type: event

Sync `public/landing-preview-app.png` with the design workstream's newest `landing-preview-mobile.png` / `preview-mobile.png` export (2x 538x1028, 60,793 bytes, md5 `69502952d25ee592b495cc2270c6f32d`): arrow keys removed, larger icon-only bottom controls, sky trimmed ~26%, phone frame + UI kept. No `home.tsx` changes needed (width 538 × height 1028 unchanged; 15rem mobile / 16rem desktop sizing, no wrapper frame/bg, bottom fade mask unchanged). Commit `e3fb293` on `landing-page-redesign`; prettier check and `npm run build:server` passed; `http://localhost:8101/landing-preview-app.png` returns 200 with matching md5; Playwright default-window check via 390px/1280px iframes confirmed updated asset renders with fade and no frame chrome, and Features anchor still works with zero console errors.

## [2026-12-18 22:26] #12 — Landing preview shows full phone without bottom fade

Type: event

With larger icon-only controls, user asked to show the complete phone illustration. Removed the bottom fade `mask-image` and extra `border-radius` from `.landing-preview-image` in `home.tsx` (base and desktop overrides), keeping the transparent wrapper (no border/bg/chrome) and 15rem mobile / 16rem desktop sizing. Exported PNG 538x1028 has its own rounded bezel and transparent corners, which render cleanly on the purple gradient. Commit `6434d18` on `landing-page-redesign`; prettier + `npm run build:server` passed; page 200, image 200 (60,793 bytes), no `mask-image` in HTML; Playwright default-window checks via 390px/1280px iframes confirmed `mask: none`, `borderRadius: 0px`, full phone with bottom bezel/home indicator visible, Features anchor still lands at ~64px, zero console errors.

## [2026-12-18 22:31] #13 — Landing phone preview updated to 539x1029 bezel-fixed export

Type: event

Synced `public/landing-preview-app.png` with design workstream's latest phone illustration (`landing-preview-mobile.png` / `preview-mobile.png`, 539x1029, 62,346 bytes, md5 `f59acd20e04f8cbb5b82791e34d135f3`, bezel/shadow fix) and updated `img` width/height attributes in `home.tsx` from 538x1028 to 539x1029. CSS sizing (15rem mobile / 16rem desktop, height auto), full-phone display with no fade/border/bg/chrome unchanged. Commit `2ddb6de` on `landing-page-redesign`; prettier + `npm run build:server` passed; page 200 with updated attrs, served image 200 with matching md5; Playwright default-window check via 390px/1280px iframes confirmed natural 539x1029, mask none, border-radius 0, wrapper transparent, full phone visible, Features anchor at ~64px, zero console errors.

## [2026-12-18 22:45] #14 — Annotation toolbar matches landing illustration

Type: event

On branch `annotate-ui` (worktree `/home/beenotung/workspace/local/annotate-ui`, preview on `:8103`), removed the four axis-zoom chevron buttons (vertical/horizontal zoom in/out) from the first `.bbox-button-row` in `server/app/pages/annotate-bounding-box.tsx` and deleted their now-unreferenced `zoomVerticalIn/Out` and `zoomHorizontalIn/Out` script functions (commit `5c8d26b`). The remaining toolbar keeps Zoom In, Zoom Out, Rotate Left, Rotate Right, Reset in row 1 and Add Bounding Box, Delete, Undo, Submit in row 2, with a shared 2.75rem button height, 0.5rem horizontal padding and 1.5rem icons. Pre-existing prettier drift in the same file was formatted so `prettier --check` passes. Verified `npm run build:server` and build:client, plus Playwright in an isolated context (shared browser localhost cookies collide across preview ports) at default window and a 390px iframe: 5/4 buttons per row, no chevron icons, 44px height / 24px icon font, no horizontal overflow, zero console errors, and working zoom/rotate/reset hold buttons, wheel zoom, mouse-drag pan, touch-drag pan and pinch zoom.

## [2026-12-18 22:46] #15 — Remove zoom buttons from annotation toolbar

Type: event

Removed Zoom In and Zoom Out buttons from the first `.bbox-button-row` in `annotate-bounding-box.tsx` (commit `cacb371`) since mouse wheel and touch pinch/drag already zoom; row 1 now has Rotate Left, Rotate Right, Reset, row 2 unchanged (4 buttons). Deleted now-unreferenced `zoomInImage`/`zoomOutImage` and press-hold `startZoom`/`stopZoom` helpers; updated the stale comment in `client/drag-ui.ts`. Verified at 390px iframe: 3/4 buttons, no overflow, zero console errors, rotate/reset/wheel/drag/pinch still work.

## [2026-12-18 22:47] #16 — Modifier + wheel axis zoom in drag-ui

Type: event

Updated the `wheel` listener in `client/drag-ui.ts` (commit `af238d0`): plain wheel zooms width+height uniformly, Shift+wheel changes width only (x-axis), Ctrl/Meta(Cmd)+wheel changes height only (y-axis); all keep the camera view center with existing per-axis min/max clamps (`1/naturalWidth..1`, `1/naturalHeight..1`), fall back to `deltaX` when browsers report Shift+wheel as horizontal scroll, and call `preventDefault()`. Note: macOS trackpad pinch is delivered as Ctrl+wheel, so pinch there zooms y-only; Alt+wheel could be added later if needed. Verified by synthetic wheel events (plain/shift/ctrl/meta/deltaX fallback/clamps) and touch pinch/drag still working.

## [2026-12-18 22:48] #17 — Annotation header no overlap + title shortened

Type: event

Fixed iOS/narrow header overlap in `annotate-bounding-box.tsx` (commit `ec045ec`): header uses `#AnnotateBoundingBoxHeader` + `ProjectPageTitle ... short`, reserves padding for the back button, keeps title single-line with ellipsis, and hides the iOS back-button text under 480px. Later shortened the visible page/route/project title to "Mark Boxes" (zh-HK 標記框, zh-CN 标记框) while keeping route `/annotate-bounding-box` and identifiers; verified at 390px iframe with dog pose and long "Rock Paper Scissors Hand Gesture" project title: no overlap, ellipsis works, no horizontal overflow.

## [2026-12-18 22:59] #18 — Mobile annotation layout, minimap controls, tiny-box context, status toast and save colour

Type: event

Split across commits `f76ba84` (title), `989f2ea` (mobile preview + minimap show/collapse), `b7cdf78` (minimap large/default size), `2cbb2a6` (status toast), `f94a6e3` (add/save primary color), `647d966` (tiny-box context padding) on `annotate-ui`: (1) made `#editorContainer` a full-height flex column with minimap panel + flex preview so the lower zoom view fills space; (2) added minimap header bar with direct left toggle Large (40%) ↔ Default (25%) and right toggle Hide/Show (collapsed = bar only), updating icon/title/aria state and calling `resizePreviewToCamera()` after layout changes; (3) moved canvas overlays (`#bounding-box-select`, `#canvas-mode-toggle`) over the preview and moved `#debugMessage` to a floating dark auto-dismiss toast (4s) inside the editor; (4) in `fitBoundingBox` edit mode, tiny boxes (<0.3 normalized) open with 1.5× margin / 0.4 min context so the preview is not massively upscaled/blurry, while unchanged save preserves original box bounds; existing 1-pixel zoom floor kept (native-pixel clamp would prevent drawing tiny boxes); (5) removed inline green `backgroundColor` on Add/Save, keeping Ionic `color="primary"` with save icon/title. Verified at 375px default context and 390px iframe: toolbar rows 52px fit bottom, no overflow, zero console errors; direct size/collapse controls change minimap/preview heights (159.8→255.6→25.8 panel; 479.3→383.4→613.2 preview); debug toast visible inside editor and auto-dismisses; tiny box edit view padded; wheel/shift/ctrl/meta, drag pan, touch pinch/drag and rotate/reset work; no-image state toggles editor visibility.

## [2026-12-18 23:07] #19 — Rename annotation status message to user-facing toast

Type: event

Renamed the annotation page's `#debugMessage` container and hooks to `#statusMessage` (`role="status"`, `aria-live="polite"`) in commit `8d161f0`: CSS selectors, `initStatusMessageAutoDismiss`/MutationObserver logic, server `update-text` targets and clear handlers all updated; removed unused legacy `debugStartMessage`/`debugMoveMessage`/`debugEndMessage` children and wiring from this page while leaving generic drag-ui debug option names untouched. Styled the toast as a friendly notification chip with a green ✓ prefix, subtle green border and dark background, auto-dismissing after 4s. Verified 390px iframe (no overflow, toolbar fits, no `#debugMessage`, toast inside editor above toolbar) and build/prettier.

## [2026-12-18 23:08] #20 — Hide minimap size toggle when collapsed

Type: event

In commit `251684c`, when `#minimap-panel` has `.collapsed`, `#minimap-size-btn` is hidden (CSS + `updateMinimapControls` `hidden` sync) and the minimap bar centers the remaining Show button; expanding restores both controls. Verified in 390px iframe: collapsed bar centered with only Show button, expanded bar shows Large/Default left and Hide right, no overflow, size state preserved across collapse/expand.

## [2026-12-18 23:13] #21 — Minimap bar centered label, fixed toggle position, Large/Small wording and light-gray collapsed state

Type: event

Follow-up commits on `annotate-ui`: `1cceab6` centered the `Minimap` label absolutely in the bar, fixed `#minimap-toggle-btn` width (`4.25rem`) and right alignment (`margin-left:auto`) so its bounding rect is identical in expanded/collapsed states, and removed the collapsed divider line; `8b03a1e` changed the size toggle wording from Large/Default to Large/Small (en `Large`↔`Small`, zh-HK 大↔小, zh-CN 大↔小; attributes `data-label-small` / `data-title-small`, state `'small'`); `18bb8f4` removed the darker collapsed background override so hidden bar stays light gray (`rgb(248,249,251)`) matching expanded. Verified in 390px iframe: label centered (bar center 185.5), toggle rect identical before/after collapse (`299..367`, `91.41..112.19`), collapsed border none, no overflow.

## [2026-12-18 23:13] #22 — Persist minimap state across refresh

Type: event

In commit `5c3e0b4`, minimap collapse/size choices persist in `localStorage` under `annotate:minimap-collapsed` (`'true'`/`'false'`) and `annotate:minimap-size` (`'large'`/`'small'`), with try/catch guards and defaults expanded/small when unset. `restoreMinimapPreference()` runs in `initPage()` to apply classes, `updateMinimapControls()` aria/labels/icons and `resizeEditorCanvases()`. Verified in 390px iframe with reload: large+collapsed restores `collapsed size-large` and Show button; small+expanded restores default expanded with Large button/Hide; storage keys match values and no overflow.

## [2026-12-18 23:16] #23 — Keep minimap border consistent in both shown and collapsed states

Type: event

In commit `0e626aa`, removed the collapsed-only `border-bottom: none` override on `#minimap-panel.collapsed` so both shown and collapsed states keep the same `1px solid #d7dce2` border and `#f8f9fb` background. Verified at 390px iframe: expanded and collapsed both report same border top/background; label centered; Show/Collapse toggle rect identical (`314..382` width 68); preview height changes 479.25 ↔ 612.41; no overflow.

## [2026-12-18 23:19] #24 — Alt + wheel rotates the annotation view

Type: event

In commit `3cfeffd`, extended the `wheel` handler in `client/drag-ui.ts` so Alt/Option + scroll rotates the camera in 0.025-turn (1/40 turn, ~9°) steps (scroll up left, down right), updates `rotate_angle`, re-renders, leaves zoom dimensions/center unchanged, and calls `preventDefault()`. Existing mappings unchanged: plain wheel uniform zoom, Shift x-only, Ctrl/Meta y-only; rotate buttons still work. Verified via synthetic wheel events: alt wheel changes rotate `0 → 0.975 → 0.95` and back, deltaX fallback works, alt does not zoom, plain/shift/ctrl/meta still zoom, rotate button hold works, 390px iframe has no overflow/toolbar fits and zero console errors.

## [2026-12-18 23:21] #25 — Remove rotate buttons; Reset becomes floating action button

Type: event

In commit `4bb62ae`, removed Rotate Left/Right buttons and the now-empty first toolbar row from `annotate-bounding-box.tsx`; toolbar is a single row with Add Bounding Box, Delete Selected Box, Undo last submission, Submit bounding box (4 × 86.4px wide, 44px tall at 386px iframe). Removed now-unused `rotateLeft`/`rotateRight` and press-hold `startRotation`/`stopRotation`/`_rotationLoop` handlers/listeners while keeping `_editMode`/`_editingBoundingBox` initialization. Moved Reset to a 44×44px floating action button `#reset-zoom-btn` at bottom-right of `#preview-container` with warning color (`rgb(255,196,9)`) black icon, shadow, localized title/aria `Reset`/`重設`/`重置`; updated drag-ui wheel comment. Verified at 386px/390px iframe: single toolbar row fits, FAB inside preview and above toolbar, no overflow, zero console errors; zoom/pan/Alt-wheel rotate then Reset restores camera to `{x:0.5,y:0.5,width:1,height:1,rotate:0}`; Alt+wheel rotation preserved; touch two-finger pinch still supports rotation in drag-ui (no dedicated rotate buttons now).

## [2026-12-18 23:28] #26 — Frame selected box correctly when editing from dropdown

Type: event

In commit `d3e0cb3`, fixed edit-mode framing when selecting a box from `#bounding_box_select`: `enterEditMode` now switches to Fit Box mode first (`switchCanvasMode('fitBoundingBox')` with manual fallback), then computes `getEditBoxCamera(boundingBox)`, applies padded context for tiny boxes, and calls `resizePreviewToCamera()`. Root cause: when the page was in Fit Image mode, edit entry skipped Fit Box canvas sizing (`object-fit:fill` at natural image pixels, no context padding) and showed a distorted/wrong zoom compared with auto-edit from review or minimap edit. Verified actual dropdown UI clicks in Fit Image mode: box 4 → camera `{x:.656,y:.336,w:.2615,h:.4}`, preview 375×382; box 6 → `{x:.66,y:.397,w:.2345,h:.4}`, preview 353×401; box 2 → `{x:.2,y:.742,w:.4,h:.2133}`, preview 375×133; large synthetic boxes 0.5×0.5 and tall 0.05×0.6 kept exact camera (no padding), mode active button Fit Box, object-fit contain.

## [2026-12-18 23:33] #27 — Shorten image annotation page title to Mark Images

Type: event

Changed `server/app/pages/annotate-image.tsx` `pageTitle` from Annotate Image to `Mark Images` (zh-HK `標記圖片`, zh-CN `标记图片`), keeping route `/annotate-image` and IDs unchanged. Added `#AnnotateImageHeader` CSS matching the bounding-box page: title `min-width:0`, iOS `padding-inline` space for back button + ellipsis, and hidden iOS back text under 480px. Verified 390px iframe at `/annotate-image?project=2`: header `Mark Images - dog pose`, document title same, back button right 40.9 vs title content left 48 (no overlap), no ellipsis needed; with long project title header `Mark Images - Rock Paper Scissors Hand Gesture` ellipsized (403 vs 290) with no overlap/overflow; console 0 errors.

## [2026-12-18 23:46] #28 — Rename image annotation page title to Label Images

Type: event

In commit `e7ef5bc`, changed `pageTitle` in `server/app/pages/annotate-image.tsx` from `Mark Images` to `Label Images` (localized strings kept as zh-HK `標記圖片`, zh-CN `标记图片`; route `/annotate-image` and IDs unchanged). Verified 390px iframe at `/annotate-image?project=2`: document/header title `Label Images - dog pose`, back button right 40.9 vs title content left 48 (no overlap), not ellipsized, no horizontal overflow; prettier and build:server passed.

## [2026-12-19 10:31] #29 — Share project popup links to dataset page

Type: event

In commit `95441fc` (branch `share-dataset-link`, preview on `:8105`), added `#share-view-dataset-button` (outline `globe-outline` icon, localized en `View Dataset` / zh-HK `查看數據集` / zh-CN `查看数据集`) to `#shareProjectModal` in `server/app/pages/app-project.tsx`, placed beside `Copy Link` in `.share-project-actions`; `open_share_project_dataset()` navigates normally to `/dataset?project=<id>` using the modal's `dataset.project_id`. Verified in Playwright as `alice` on project 25: modal shows the button, click lands on `/dataset?project=25` with the modal gone and 0 console errors; zh-HK/zh-CN labels correct; 390px iframe fits the button (right 347.2 within 390) with no horizontal overflow. Pre-existing prettier drift elsewhere in the file was left untouched; `npm run build:server` passed.

## [2026-12-19 10:34] #30 — Private dataset view and 403/404 status on public dataset URL

Type: event

In commit `ccdb4f6` (branch `private-dataset-view`, worktree `/home/beenotung/workspace/local/private-dataset-view`, preview on `:8106`), fixed `/dataset` detail page in `server/app/pages/public-dataset.tsx`: private member/owner preview now shows localized `Private Dataset` heading (zh-HK `私人數據集`, zh-CN `私有数据集`), lock badge `Private`/`私人`/`私有`, and note `Private preview — only members can view this dataset.` (zh-HK `私人預覽 — 只有成員可以查看此數據集。`, zh-CN `私有预览 — 只有成员可以查看此数据集。`), keeping Download available to members. Guest/non-member on a private project now gets 403 Forbidden with `This dataset is private. Log in or contact the owner if you have access.` notice plus localized Login (guests only) and Browse Public Datasets links; missing project id returns 404 Dataset Not Found. Success branch explicitly resets `status: 200` because `matchRoute()` mutates the shared route object. Verified on `:8106`: alice member preview shows heading/badge/note and 23 loaded images, guest private 403 with private notice, public project 3 200 Public Dataset, missing 404; prettier and build:server passed. Screenshots in `~/agent/sessions/2026-12-19-private-dataset-view/`.

## [2026-12-19 10:32] #31 — Public read-only classifier model preview

Type: event

In commit `4d71e33` on branch `public-model-preview`, `/dataset` (public-dataset.tsx) shows a localized Try AI Model CTA to `/preview-ai?project=<id>` when any `saved_models/project-{id}/best/label-{labelId}/model.json` exists (`server/app/model-availability.ts`), while keeping the Download button; `/preview-ai` now allows anyone with `canViewProject` (guests of public projects included) and shows a localized read-only preview notice for non-editors (private guests still get the login prompt; logged-in non-members get no-access). `/saved_models` is already served unauthenticated by express.static; preview is pure client TFJS with no edit/ajax gate. Verified on isolated preview :8104 (DB copy, project 25 set public, stand-in classifier model copied for labels 10-12 + bob test user): guest dataset CTA href `/preview-ai?project=25`, model loaded and sample image produced predictions 45/45/45 with 0 console errors; bob (non-member) sees CTA/preview; private project 2 blocked for guest (login prompt) and bob (no access); public project 3 without model has no CTA; en/zh-HK/zh-CN strings verified. Screenshots in `~/agent/sessions/2026-12-19-public-model-preview/`.

## [2026-12-19 11:42] #34 — Video upload even sampling, batch labels, and import-dataset label tree

Type: event

In commit `330453d` (branch `video-even-sample`, worktree `/home/beenotung/workspace/local/video-even-sample`, isolated preview on `:8103`), extended `Upload Image` Video mode: interval default 1s/max 20 and even-count default 20 centered positions (`i+0.5` × duration/N), live-updating localized mode labels (`Every 1s · max 20`, `Evenly 20 frames`, zh-HK/zh-CN), localStorage persistence under `video-upload:{sample-mode,interval,max-frames,even-count,step}`, Mark Frame centered between Prev/Next, tap/keyboard play-pause on the preview canvas with overlay hint, Prev/Next step presets (1 frame, 0.1s, 0.3s, 0.5s, 1s, 2s, 3s, 5s, same as interval) snapping to nearest frame and clamping to bounds, and an import-style collapsible "Label all uploaded frames" Skip/Yes/No batch section with tree ordering and parent/mutually-exclusive cascade. Added `/upload-image/apply-labels` (parent cascade + conflicts server-side). Updated `/import-dataset` batch labels to parent-first tree prefixes, child indentation, wrapping, and server-side dependency/conflict handling in `/import-dataset/apply-labels`. Verified on demo `4box_cat_blood_demo_original.mp4` (7.899267s, 30fps): interval 1s/max20 -> 8 frames at 0..7s; even 20 -> 20 unique centered timestamps 0.197482..7.701785, gap 0.394963, thumbnails 200x113; project 25 Hand Gesture + Rock/Paper/Scissors cascade and batch label DB rows verified for both video uploads (`37206`, `37208`); 390px iframe no overflow for `/upload-image` and `/import-dataset`, long child labels wrap cleanly; all project 25 controls clickable with 0 console errors after fresh rebuild/restart. Screenshots in `~/agent/sessions/2026-12-19-video-even-sample/`.

## [2026-12-19 10:58] #32 — Order labels parent-first and indent children in dataset/annotation UI

Type: event

In commit `8356d5d` (branch `dataset-label-order`, worktree `/home/beenotung/workspace/local/dataset-label-order`, preview on `:8102`), added `server/app/label-order.ts` with `orderLabelsByHierarchy()` (roots by display_order, each followed by children in display_order; orphan/cycle labels kept as roots; returns depth and tree prefix) and `getLabelTreePrefixMap()`, plus `server/app/label-order.test.ts` (6 passing mocha cases). Applied to `public-dataset.tsx` (stats cards and sample groups indented with left rule; `--label-depth`), `annotate-image.tsx` and `annotate-bounding-box.tsx` (Class Label select options parent-first with `├─ ` / `└─ ` prefixes, default label parent-first, WS `update-text` retains prefix), `manage-labels.tsx` (main tree ordering and parent dropdowns use helper, dropdowns tree-prefixed), and `stats.tsx` (cards and box stats table indent children). `select_project_label` now returns `display_order`; `getContextLabel` defaults to first hierarchy-ordered label. Verified on :8102 with preview DB project 25 having Hand Gesture (display_order 3) as parent of Rock/Paper/Scissors (display_order 0-2): `/dataset?project=25` shows Hand Gesture then Rock/Paper/Scissors in both sections at 700px default and 390px iframe (indent 20px, left rule 3px, no overflow); project 2 independent labels stay stand/sit/run/lay; `/annotate-image` and `/annotate-bounding-box` select options read Hand Gesture, ├─ Rock, ├─ Paper, └─ Scissors at default + 390px iframe with 0 horizontal overflow; Ionic select alert popovers screenshot-verified for Unicode tree markers; `/stats` child cards indented 20px and `/manage-labels/add` parent select tree-prefixed. Prettier --check, `npm run build:server`, and `npx mocha dist/server/app/label-order.test.js` passed. Screenshots in `~/agent/sessions/2026-12-19-dataset-label-order/`.

## [2026-12-18 19:24] #5 — Video input feature research and plan

Type: observation

Investigated reference site `https://image-annotator.surge.sh/` (client-only annotator; video frame picker with slider/ticks, frame stepping, measured fps, "Mark frame" capturing a JPEG still, provenance via `_sources`, JSON/ZIP export; no tracking/interpolation). Image AI Builder has no video input: `/upload-image` (`server/app/pages/upload-image.tsx`) accepts only `.jpg,.png,.webp,.heic,.gif` via `createUploadForm` (`server/app/upload.ts`, `MimeTypeRegex.any_video` unused), `image` table has no video/frame fields, and only `/preview-bbox-ai` / `/preview-ai` use webcam video for inference. Proposed MVP (video upload + browser frame picker → captured frames go through the existing image pipeline with provenance) and open questions (formats, browser vs server ffmpeg extraction, storage, schema, tracking/interpolation, mobile UX, export compatibility) are documented in `tasks/video-input-support.md`; nothing implemented yet.

## [2026-12-18 19:52] #33 — Video input plan: mobile-first, content-based sampling, and source-grounded reference findings

Type: observation

Extended `tasks/video-input-support.md` on branch `video-input-support` (worktree `/home/beenotung/workspace/local/image-ai-builder-video`): mobile-first requirements (touch layout/tap targets, chunked sampling, bounded thumbnails, iOS HEVC/MOV and visibility handling), auto frame sampling with content-based target (scene-change signals, representative keyframes, motion/entropy, embedding diversity) and fixed-interval as MVP baseline, and source-grounded review of the local reference repos `/home/beenotung/workspace/github.com/beenotung/image-annotator/index.html` (picker/slider ticks/seek throttling, `requestVideoFrameCallback` fps measurement, half-frame dedupe/provenance `_sources`, localStorage restore, desktop-first CSS) and `/home/beenotung/workspace/github.com/beenotung/video-frame-extractor/index.html` (interval/count per segment, sequential seek+canvas JPEG 0.9, no width/quality/fps/max controls, opt-in RGB/HSV/two-scale scene analysis at 80px canvas with persisted thresholds, candidate cuts only added to segment boundaries, JSZip export, basic responsive CSS). Nothing implemented in the app; main master reset to `7339d1d`. (Topic renumbered #6 → #32 when rebasing `video-input-support` onto master, to avoid colliding with master's #6; renumbered #32 → #33 when rebasing `video-upload-ui` onto master, to avoid colliding with master's #32.)

## [2026-12-19 11:47] #35 — Drag-and-drop upload for images and video

Type: event

On branch `upload-drag-drop` (worktree `/home/beenotung/workspace/local/upload-drag-drop`, preview on `:8104`), added drag-and-drop to `/upload-image` in `server/app/pages/upload-image.tsx`: full-viewport dashed blue overlays (`#imageDropOverlay` "Drop images here" / `#videoDropOverlay` "Drop a video here") show on `dragenter`/`dragover` and clear on `dragleave`/`drop`; window-level `dragover`/`drop` preventDefault stops the browser opening dropped files. Image mode filters `image/*` (plus image extensions for e.g. `.heic`) and enqueues valid files through `pickImage()` (multiple files, same queue/upload path as Upload Photos), rejecting non-images with a toast (`Not an image file: …`). Video mode picks the first video file (`video/*` or video extension) and injects it into `#videoFileInput` via `DataTransfer` + `change`, reusing the existing Choose Video `loadVideo` path; invalid video drops show inline `.video-status.error` plus toast. Routing video drop through the input change listener avoids the SPA re-render's second bundle instance whose module `state` is detached from the first instance's listeners (guard `dataset.dropBound` handles rebinding). `client/video-upload.ts` unchanged. Verified in Playwright default window on `:8104` (DB copy, alice, project 25): DataTransfer dragover highlight + default prevented, two dropped images incremented count 181→183 and showed uploaded names, `notes.txt` rejected in both modes, `/home/beenotung/Downloads/4box_cat_blood_demo_original.mp4` loaded with `1280×720 · 7.9s` meta and painted canvas, 390px iframe had no horizontal overflow, 0 console errors; screenshots in `~/agent/sessions/2026-12-19-upload-drag-drop/`.

## [2026-12-19 11:54] #36 — Video drop ignored in Images mode

Type: event

Cause: drop handlers were split by panel/mode, so dropping `4box_cat_blood_demo_original.mp4` while the default Images tab was active hit `handleImageDrop`, rejected the video with `Not an image file` and never activated the Video panel. Fix in `server/app/pages/upload-image.tsx`: unified `handleUploadDrop()` for both panels and for drops outside panels (window fallback on header/blank area), detecting image vs video files by MIME or extension, auto-switching mode via `switchUploadMode()` before calling `pickImage()` or `loadDroppedVideo()` (DataTransfer → `#videoFileInput` change path); invalid files toast `Not an image or video file: …` and show inline `.video-status.error` in Video mode; both overlays now read `Drop images or video here` with the cloud-upload icon. Verified on rebuilt/restarted `:8104` with DataTransfer drops: Video-mode drop still loads `1280×720 · 7.9s` with 1024 non-black canvas samples, Images-mode drop with `video/mp4` and with empty `file.type` now auto-switches to Video and loads, header drop works, Video-mode image drop switches to Images and uploads, invalid txt rejected in both modes, SPA leave/return drop works, 390px iframe overlay card fits (53..337) with no overflow, 0 console errors; screenshot `~/agent/sessions/2026-12-19-upload-drag-drop/07-video-dropped-in-images-mode.png`.

## [2026-12-19 11:57] #37 — Drop overlay for video drags and Firefox video drop fix

Type: event

Two issues: (1) dragenter/dragover listeners were bound only to the active panel, and the Video panel is short when empty, so dragging a video outside it gave no overlay; (2) Firefox failed to load dropped video because `input.files = DataTransfer.files` + synthetic `change` does not reliably load the file there. Fix in `server/app/pages/upload-image.tsx`: window-level capture listeners for `dragenter`/`dragover`/`dragleave`/`drop`/`dragend` with depth counting and whole-page overlay in both Images and Video modes; `hasDroppedFiles()` accepts `Files`, `application/x-moz-file`, `items[kind=file]` and non-empty `files` (Firefox-quirk safe); `loadDroppedVideo()` calls shared `window.loadVideoFile(file)` directly with a safe DataTransfer input fallback only if absent. Fix in `client/video-upload.ts`: `initVideoUploadPage()` registers the active loader closure on `window.__uploadVideoFileLoader`, exported `loadVideoFile(file)` delegates to it (works across the SPA re-render's duplicate bundle instance); both file-picker change handlers and drops use `loadVideoFile(file)`. Verified with Playwright Chromium default window and real Playwright Firefox 1572 (`firefox-drop-test.cjs`): overlays visible on video/image dragover in both modes (DataTransfer `Files`, `video/mp4` and empty type), drop prevented and hidden after leave; Images-mode drop auto-switches to Video and loads `1280×720 · 7.9s` (canvas 1280x720, 1024 non-black samples, Mark Frame enabled) in both Chromium and Firefox; Video-mode drop, empty-type drop, SPA entry from `/app/home`, and image drop in Video mode all pass; 0 console/page errors. Screenshots `08-video-dragover-images-mode.png`, `09-video-dragover-video-mode.png`, `10-firefox-video-dragover-images-mode.png`, `11-firefox-video-dropped-images-mode.png` in `~/agent/sessions/2026-12-19-upload-drag-drop/`. (Topics renumbered #34 → #35, #35 → #36, #36 → #37 when rebasing `upload-drag-drop` onto master, to avoid colliding with master's #34.)

## [2026-12-19 11:30] #38 — Video batch label task and phone test notes

Type: observation

Added `tasks/video-batch-label.md` (indexed in `tasks/_index.md`, linked from `tasks/video-input-support.md` Follow-ups) on branch `video-batch-label` (worktree `/home/beenotung/workspace/local/video-batch-label`): records the user's phone test notes (video mode UI fine; photo mode fine one-by-one, multi-image via native camera then library; video mode + photo mode tested) and the TODO to batch-mark all frames of the same video with the same label/answer in one step. Scope notes: identify frames by upload provenance `original_filename` `<video>_frameNNNN_HH.MM.SS.mmm.jpg` (`client/video-upload.ts` `buildFrameFilename`, `sNNNN` when fps unknown), image-level `image_label` answers only, UX options on `/annotate-image`, `/upload-image` and `/manage-dataset`, plus undo, dependency/exclusivity, overwrite/skip and grouping-robustness open questions. No app code changed. (Topic renumbered #34 → #38 when rebasing `video-batch-label` onto master, to avoid colliding with master's #34.)
