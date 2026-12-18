# Video input support

Created: 2026-12-18

Status: research + plan only, **not implemented** (no app source changed)

Reference site: <https://image-annotator.surge.sh/>

## Goal

Let users feed video into Image AI Builder the way the reference Image Annotator does: pick a video, step through frames, keep selected frames into the dataset, and annotate them with the existing image annotation + training pipeline.

## Reference site: Image Annotator

What it is: a single-page, client-only annotation tool (dark/light theme) with no backend or accounts. Everything (filenames, labels, annotations, frame provenance) lives in `localStorage`; exports are generated in the browser. Inspected from the served HTML/CSS/JS via plain fetch (no browser tab opened).

Observed features:

- **Import**: "Add images / ZIP…", "Add video…", "Add folder…" (recursive), drag-and-drop anywhere, and "Import annotations JSON…". A ZIP from an external frame extractor is accepted as a batch of images; timestamp tags look like `00.04.160`.
- **Annotation modes**: Keypoints, Boxes, Classes (label chips with optional multi-label); shared label set, per-mode stores and JSON.
- **Canvas UX**: pan/zoom/fit, undo/redo (up to 200 steps; "keep frame" steps capped at 40), keyboard shortcuts (arrow-key nudge, `1…9` labels, `Del`, `Esc`, `↑/↓` image navigation, `F` fit, `U`/`R` undo/redo).
- **Video input**:
  - Accepts `video/*` plus `.mp4/.m4v/.mov/.webm/.ogv/.mkv/.avi`; probes duration/width/height with a hidden `<video>` and rejects undecodable codecs with a toast.
  - A **video frame picker panel** above the stage: duration slider with tick markers for kept frames, prev/next frame buttons, play/pause, current time, frame index, fps readout, step size in **frames or seconds** (configurable, default 1 frame; arrow keys step, `Shift` ×10).
  - The stage shows the decoded frame on canvas while scrubbing; the hidden `<video>` element is only the decoder. Scrubbing is throttled (one seek in flight) to avoid decoder thrash.
  - **Frame stepping is time-seek based**, not frame-exact until fps is known. fps is measured on demand via `requestVideoFrameCallback` (median delta of ~26 presented frames, snapped to common rates 23.976–120 fps); frame index is displayed only after fps is measured.
  - **Keep frame**: `M`, the "Mark frame" button, or clicking/drawing on the video preview captures the current frame as a full-resolution JPEG (quality 0.9) into the dataset. Filename: `<video>_frame<idx>_<HH.MM.SS.mmm>.jpg`; duplicate capture within half a frame reuses the existing entry. Capture pauses playback.
  - **Provenance** per captured frame: `{ kind: 'video-frame', video, videoKey (name|size|mtime), videoSize, videoMtime, t, frame, fps, fpsSource, w, h, frameSource: 'seek' }` stored under `_sources` in the JSON export and in `localStorage`.
  - Re-adding the same video **restores** previously annotated frames by seeking back to each stored timestamp and recapturing the JPEG, so existing annotations re-attach by filename.
  - **No tracking, no tracks, no keyframes, no interpolation, no automatic full-video extraction**: each kept frame is simply an independent still image added to the dataset. The "frame extractor" mentioned in the UI is a separate external tool that produces a ZIP of frames.
- **Export**: per-mode JSON (`_meta` version 2, `coord: 'source-pixels'`, keyed by filename → box/keypoint/class arrays), plus "Download ZIP" containing annotated images, `annotations-{keypoints,boxes,classes}.json`, and `_manifest.json` (image list + `sources` provenance). JSON import merges annotations and `_sources`.

## Current state of Image AI Builder

Search confirms **no video input support**:

- `server/app/upload.ts` declares `MimeTypeRegex.any_video`, but the default filter is `any_image` and no route passes `any_video`.
- Upload path is `/upload-image` (`server/app/pages/upload-image.tsx`):
  - Client `pickImage()` uses `selectImage({ accept: '.jpg,.png,.webp,.heic,.gif', multiple: true })` and uploads each file to `POST /upload-image/submit?project=<id>` with XHR progress.
  - Server `UploadImage()` calls `createUploadForm({ maxFileSize: 20 * MB })` with default `any_image`, stores files under `env.UPLOAD_DIR` as `<uuid>.<ext>`, dedupes within the project by SHA-256 `content_hash`, inserts one `proxy.image` row, and eagerly computes an embedding (`getImageEmbedding`). `client/client-config.ts` caps client-side images at 10 MB.
- Data model (`db/proxy.ts`, `db/erd.txt`): `image` has only `id, original_filename, filename, user_id, rotation, project_id, content_hash` — no video/frame/source fields. Annotations hang off `image` via `image_label`, `image_bounding_box` (+ confirmation), `image_keypoint` (+ confirmation), and `image_embedding`.
- Image annotation pages: `/annotate-image` (label classification), `/annotate-bounding-box` (boxes + keypoints), `/annotate-keypoint`; `/manage-dataset` handles browsing, review, batch actions, dataset export/import (`/manage-dataset/export-dataset`, `/import-dataset`), `/train-ai` and `/train-bbox-ai` read files from `env.UPLOAD_DIR` and train per-label models.
- `/preview-ai` and `/preview-bbox-ai` can run a trained model on a live webcam `<video>` / `<img>`, but that is live inference only, not video-file input.
- No ffmpeg/transcoding dependency in `package.json`.

## Proposed scope

### MVP — "frames from video as images" (matches the reference)

1. **Video upload + persistence**: a video upload entry (likely on `/upload-image` or a dedicated section/page) accepting common browser-decodable videos (e.g. MP4/H.264, WebM). Store the source video server-side (new `video` table or project-scoped records: filename, original_filename, project_id, user_id, duration, width, height, fps, size, content_hash) under `uploads/` with auth, so frames/provenance survive reloads and other devices.
2. **Frame picker UI**: video player plus slider with tick markers for kept frames, prev/next frame stepping (configurable in frames or seconds, `Shift` ×10), play/pause, current time + frame index + measured fps, "Mark frame" button and click-to-keep. Browser-side capture of the current frame to a full-resolution JPEG (as the reference does) avoids needing a server ffmpeg dependency for MVP. Dedupe within half a frame. Throttle seeking so scrubbing stays responsive.
3. **Feed kept frames into the existing image pipeline**: upload the captured JPEG through the existing image upload path (dedupe by `content_hash` still applies), store provenance (`video_id`/`videoKey`, `t`, `frame`, `fps`, `w`, `h`) on the `image` or a `video_frame` join row. Kept frames then behave like normal images in `/annotate-image`, `/annotate-bounding-box`, `/annotate-keypoint`, `/manage-dataset`, `/train-ai`, `/train-bbox-ai`.
4. **Dataset UX**: show a video-source badge/filter on frame images in dataset/list views, and allow jumping from a frame back to its timestamp in the source video. Add a "restore marked frames" flow if re-uploading the same video (optional in MVP depending on persisted `video` row).
5. **Export/import**: include video provenance in the existing dataset export/import (or at least keep it attached to exported images), and optionally offer a reference-compatible annotations ZIP/JSON export of kept frames.

### Later (not in MVP)

- Server-side extraction with ffmpeg (bulk extract at interval, range, or every N frames; avoids re-seek and works offline from the browser) with CPU/memory caps.
- Automatic interval frame extraction / suggested keyframes, frame-quality or motion-based sampling.
- **Tracking and interpolation**: track IDs per object, copy/auto-propagate boxes or keypoints across adjacent frames (IoU / optical flow / model-assisted), keyframes with linear interpolation, timeline/track editing. The reference has none of this; it is the main natural extension beyond it.
- Video-aware training/eval: group train/val split by source video to avoid near-duplicate frame leakage; batch auto-label/embedding cost controls per frame.
- Model overlay playback on video, mobile-optimized frame stepping and drawing, resumable/large upload handling.

## Open questions

- **Formats/codecs**: which containers/codecs to guarantee (MP4/H.264 + WebM/VP9 only, or also MOV/HEVC from iPhones)? Browser `<video>` decode support varies by device; server decoding would be needed for unsupported codecs.
- **Extraction location**: browser capture (zero server deps, matches reference, but user must scrub and re-open the video) vs server ffmpeg (deterministic, bulk extraction, needs ffmpeg installed + CPU limits) vs hybrid (upload/persist video server-side, capture frames in browser, optionally server-extract later).
- **Storage**: preserve original video files? Size cap (10 MB client image cap is far too small for video; maybe 200 MB–1 GB), disk usage/quotas, cleanup on project/image deletion, auth on `/uploads` static serving, resumable uploads for large files.
- **Schema**: new `video` table plus nullable columns on `image` (`video_id`, `frame_time`, `frame_index`) vs a `video_frame` join table; how `content_hash` dedupe interacts with frames across videos; delete-all-images / batch-delete cleanup.
- **Frame timing accuracy**: variable frame rate and missing metadata; `requestVideoFrameCallback` measurement vs `ffprobe` on server; how to display frame index honestly when fps is unknown (per UI-honesty rule, show `–`/omit rather than inventing).
- **Tracking/interpolation in scope**: is simple "copy previous frame's boxes/keypoints" enough for the first version, or is full tracking needed? How much correction UX is required?
- **Mobile UX**: scrubbing a video and drawing boxes/keypoints on a phone screen; touch target sizes for frame stepping; upload size/failure handling on mobile networks.
- **Export/import compatibility**: keep the existing dataset export schema unchanged and add provenance fields, or also support the reference annotator's JSON/ZIP format (`_meta` v2, `_sources`)? How does provenance surface in public dataset downloads?
- **Training impact**: grouping train/val splits by video, max frames per video, dataset size and storage growth, embedding/auto-label cost per extracted frame.
- **Limits and naming**: max frames per video, how kept frame filenames are generated and referenced, behavior when the source video is deleted.

## Not implemented

Confirmed: no video upload route or page, no video schema/migrations, no frame picker UI, no tracking/interpolation, no tests. The only existing traces are the unused `MimeTypeRegex.any_video` constant in `server/app/upload.ts` and live webcam inference on `/preview-bbox-ai` and `/preview-ai`. No application source files were modified for this task.

## Status checklist

- [ ] Decide extraction approach (browser capture vs server ffmpeg)
- [ ] Add video upload, storage, and schema
- [ ] Build frame picker UI (slider, ticks, frame stepping, fps measure, keep frame)
- [ ] Store kept frames through the existing image pipeline with provenance
- [ ] Show video-source indicators and export/import provenance
- [ ] (Later) auto-extract, tracking/interpolation, video-grouped train/val split
