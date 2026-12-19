# Video batch label

Created: 2026-12-19
Source: user's phone test notes after `video-upload-ui` (`f8831e2`)
Related: [Video input support](./video-input-support.md)

## Phone test notes (2026-12-19)

- Video mode: tested the UI, it is fine.
- Photo mode: fine for taking one image at a time; not convenient for multi-image capture.
- For batch photo capture, the workaround is to use the native camera app and then select the photos from the library (the image upload picker already supports selecting multiple files).
- TODO from the test: support marking all video frames with the same label, to save time.

## Idea

Video frames uploaded from `/upload-image` Video mode are ordinary `image` rows (same pipeline as photos): each kept/sampled frame is captured as JPEG and uploaded through `/upload-image/submit` with `original_filename` set to `<video>_frameNNNN_HH.MM.SS.mmm.jpg`, where `NNNN` is the measured frame index or `sNNNN` (capture id) when fps is unknown, the base video name is sanitized and truncated to 60 chars, and `HH.MM.SS.mmm` is the timestamp (`buildFrameFilename` in `client/video-upload.ts`; see also the provenance shape in `tasks/video-input-support.md`).

Labeling on `/annotate-image` currently works one image at a time (pick a label, mark yes/no, next image for that label). After extracting e.g. 20 frames from one video, marking every frame with the same label is repetitive. The user wants an action to **batch-mark all frames from the same video with the same label/answer in one step** — e.g. mark all frames of that video as yes (or the same answer/label).

## Scope

- **Grouping**: identify frames of the same video from upload provenance (`original_filename` matching `<base>_frame<digits|sNNNN>_<HH.MM.SS.mmm>.jpg`), scoped to the current project. No schema change needed for an MVP; a persisted video source id/column would be more robust later (see schema open question in `video-input-support.md`).
- **What is set**: image-level labels (`image_label`: `label_id`, `image_id`, `answer`). For example mark `answer = 1` for one selected label on all remaining frames of that video. Bounding boxes/keypoints are out of scope (each frame's boxes are frame-specific).
- **Whose frames**: only frames in the current project the user can edit; respect label parent dependency and any mutually exclusive label group rules.
- **Where**: an action reachable during/after labeling (annotate page, upload page, or dataset list — see open questions), mobile-friendly.
- **Undo**: one-step undo for the batch action (or clear indication of what changed).

## UX ideas

- **Annotate page (`/annotate-image`)**: after marking a frame, offer "Also label all N frames of this video" (toast action or checkbox/toggle "Apply to all frames of this video"). Because the next-image query already skips images annotated for the selected label, the rest of the video's frames are skipped automatically afterwards.
- **Upload page (`/upload-image` Video mode)**: optional "same label for all frames" selector during upload, or a toggle that marks all uploaded frames after sampling/upload.
- **Dataset page (`/manage-dataset`)**: batch action on the frames sharing a video source (similar to existing `batch-unlabel` / `batch-delete` handlers), e.g. "Mark all frames of this video as <label>: Yes / No", with source-video grouping or badges in the image list/modal.
- **Confirmation**: show how many frames will be affected, how many are already labeled (skip by default vs overwrite), and the label name before applying.

## Open questions

- **Identifying same-video frames**: rely on the `original_filename` provenance pattern (works today; truncated 60-char base names or two different videos with the same filename can collide), or add persisted video provenance (video id/filename/frame index) at upload time? Note `content_hash` dedupe may reuse an existing frame row.
- **One label vs all labels**: set the currently selected label's answer on all frames (yes, or yes/no), or copy the full label-answer set of the current frame to every frame of the video?
- **Which frames**: all frames of the video in the project, or only unannotated ones (protect manual corrections)? Set only `yes` (answer = 1), or also `no` (answer = 0)?
- **Which UI surface**: annotate-image (during labeling), upload-image (during/after upload), manage-dataset (batch action), or a combination?
- **Dependency / exclusivity**: how a batch set interacts with parent dependency (parent must be yes before children) and future mutually exclusive groups.
- **Undo / overwrite safety**: snapshot previous `image_label` answers for undo? Undo via toast only or persisted? Batch size cap for large videos on phones?
- **Filename edge cases**: `_frame` appearing in the original video name; pattern should anchor on the last `_frame\d+_HH.MM.SS.mmm.jpg` or `_frames\d+_...`; fps unknown uses `sNNNN` capture ids which still match the `_frame<id>_` segment.
- **Existing frames vs new uploads**: apply to frames already uploaded before this feature (derived from filename) and to future uploads?

## Status

- [ ] confirm UX surface and scope (one label answer vs full label set; all frames vs unannotated only)
- [ ] decide frame grouping source (filename provenance vs new DB columns)
- [ ] implement batch mark-all-frames-of-video action with confirmation
- [ ] undo for the batch action
- [ ] localized copy (en / zh-HK / zh-CN), mobile-friendly layout
- [ ] tests
