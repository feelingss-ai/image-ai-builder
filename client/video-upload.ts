type KeptFrame = {
  id: number
  blob: Blob
  thumbUrl: string
  time: number
  frame: number | null
  fps: number | null
  width: number
  height: number
  uploaded: boolean
  duplicate: boolean
}

type SampleMode = 'interval' | 'even'

type VideoUploadState = {
  generation: number
  file: File | null
  objectUrl: string | null
  loaded: boolean
  duration: number
  width: number
  height: number
  fps: number
  kept: KeptFrame[]
  nextId: number
  sampleMode: SampleMode
  extracting: boolean
  cancelExtract: boolean
  uploading: boolean
  capturing: boolean
  seekTarget: number | null
  seekShown: number | null
  seekQueued: boolean
  playbackFrame: number
  scrubbing: boolean
  scrubTimer: number
}

type VideoElements = {
  panel: HTMLElement
  fileInput: HTMLInputElement
  captureInput: HTMLInputElement
  fileName: HTMLElement
  status: HTMLElement
  workspace: HTMLElement
  video: HTMLVideoElement
  canvas: HTMLCanvasElement
  playOverlay: HTMLElement
  playOverlayIcon: HTMLElement
  time: HTMLElement
  frame: HTMLElement
  fps: HTMLElement
  meta: HTMLElement
  slider: HTMLInputElement
  ticks: HTMLElement
  stepSelect: HTMLSelectElement
  stepIntervalOption: HTMLOptionElement
  prevBtn: HTMLButtonElement
  nextBtn: HTMLButtonElement
  markBtn: HTMLButtonElement
  intervalInput: HTMLInputElement
  maxFramesInput: HTMLInputElement
  modeIntervalBtn: HTMLButtonElement
  modeEvenBtn: HTMLButtonElement
  evenCountInput: HTMLInputElement
  intervalField: HTMLElement
  maxFramesField: HTMLElement
  evenCountField: HTMLElement
  sampleFields: HTMLElement
  extractBtn: HTMLButtonElement
  cancelBtn: HTMLButtonElement
  progress: HTMLElement
  keptCount: HTMLElement
  clearBtn: HTMLButtonElement
  grid: HTMLElement
  emptyHint: HTMLElement
  uploadBtn: HTMLButtonElement
  uploadStatus: HTMLElement
  uploadedList: HTMLElement
  labelList: HTMLElement
  labelSummary: HTMLElement
}

type VideoWithFrameCallback = HTMLVideoElement & {
  requestVideoFrameCallback?: (
    callback: (now: number, metadata: { mediaTime: number }) => void,
  ) => number
  cancelVideoFrameCallback?: (handle: number) => void
}

let MAX_CAPTURE_EDGE = 1280
let JPEG_QUALITY = 0.9
let THUMB_EDGE = 200
let MAX_KEPT_FRAMES = 100
let VIDEO_SETTINGS_PREFIX = 'video-upload:'

let state: VideoUploadState | null = null

function createState(): VideoUploadState {
  return {
    generation: 0,
    file: null,
    objectUrl: null,
    loaded: false,
    duration: 0,
    width: 0,
    height: 0,
    fps: 0,
    kept: [],
    nextId: 1,
    sampleMode: 'interval',
    extracting: false,
    cancelExtract: false,
    uploading: false,
    capturing: false,
    seekTarget: null,
    seekShown: null,
    seekQueued: false,
    playbackFrame: 0,
    scrubbing: false,
    scrubTimer: 0,
  }
}

function elementById<T extends HTMLElement>(id: string): T {
  let element = document.getElementById(id)
  if (!element) throw new Error('Missing element #' + id)
  return element as T
}

function queryVideoElements(): VideoElements {
  return {
    panel: elementById<HTMLElement>('uploadVideoPanel'),
    fileInput: elementById<HTMLInputElement>('videoFileInput'),
    captureInput: elementById<HTMLInputElement>('videoCaptureInput'),
    fileName: elementById<HTMLElement>('videoFileName'),
    status: elementById<HTMLElement>('videoStatus'),
    workspace: elementById<HTMLElement>('videoWorkspace'),
    video: elementById<HTMLVideoElement>('videoPreview'),
    canvas: elementById<HTMLCanvasElement>('videoCanvas'),
    playOverlay: elementById<HTMLElement>('videoPlayOverlay'),
    playOverlayIcon: elementById<HTMLElement>('videoPlayOverlayIcon'),
    time: elementById<HTMLElement>('videoTime'),
    frame: elementById<HTMLElement>('videoFrame'),
    fps: elementById<HTMLElement>('videoFps'),
    meta: elementById<HTMLElement>('videoMeta'),
    slider: elementById<HTMLInputElement>('videoSlider'),
    ticks: elementById<HTMLElement>('videoTicks'),
    stepSelect: elementById<HTMLSelectElement>('videoStepSelect'),
    stepIntervalOption: elementById<HTMLOptionElement>(
      'videoStepIntervalOption',
    ),
    prevBtn: elementById<HTMLButtonElement>('videoPrevBtn'),
    nextBtn: elementById<HTMLButtonElement>('videoNextBtn'),
    markBtn: elementById<HTMLButtonElement>('videoMarkBtn'),
    intervalInput: elementById<HTMLInputElement>('videoIntervalInput'),
    maxFramesInput: elementById<HTMLInputElement>('videoMaxFramesInput'),
    modeIntervalBtn: elementById<HTMLButtonElement>('videoModeIntervalBtn'),
    modeEvenBtn: elementById<HTMLButtonElement>('videoModeEvenBtn'),
    evenCountInput: elementById<HTMLInputElement>('videoEvenCountInput'),
    intervalField: elementById<HTMLElement>('videoIntervalField'),
    maxFramesField: elementById<HTMLElement>('videoMaxFramesField'),
    evenCountField: elementById<HTMLElement>('videoEvenCountField'),
    sampleFields: elementById<HTMLElement>('videoSampleFields'),
    extractBtn: elementById<HTMLButtonElement>('videoExtractBtn'),
    cancelBtn: elementById<HTMLButtonElement>('videoCancelBtn'),
    progress: elementById<HTMLElement>('videoProgress'),
    keptCount: elementById<HTMLElement>('videoKeptCount'),
    clearBtn: elementById<HTMLButtonElement>('videoClearBtn'),
    grid: elementById<HTMLElement>('videoFrameGrid'),
    emptyHint: elementById<HTMLElement>('videoEmptyHint'),
    uploadBtn: elementById<HTMLButtonElement>('videoUploadBtn'),
    uploadStatus: elementById<HTMLElement>('videoUploadStatus'),
    uploadedList: elementById<HTMLElement>('videoUploadedList'),
    labelList: elementById<HTMLElement>('videoLabelList'),
    labelSummary: elementById<HTMLElement>('videoLabelSummary'),
  }
}

export function switchUploadMode(mode: string) {
  let imagesPanel = document.getElementById('uploadImagesPanel')
  let videoPanel = document.getElementById('uploadVideoPanel')
  if (!imagesPanel || !videoPanel) return
  let target = mode === 'video' ? 'video' : 'images'
  imagesPanel.hidden = target !== 'images'
  videoPanel.hidden = target !== 'video'
  document.querySelectorAll('.mode-tab').forEach(tab => {
    let isActive = (tab as HTMLElement).dataset.mode === target
    tab.classList.toggle('active', isActive)
    tab.setAttribute('aria-selected', isActive ? 'true' : 'false')
  })
  if (target === 'images') {
    if (typeof (window as any).__vsRefresh === 'function') {
      ;(window as any).__vsRefresh()
    }
  } else {
    let video = document.getElementById(
      'videoPreview',
    ) as HTMLVideoElement | null
    if (video) video.pause()
  }
}

function attachVideoEvents(elements: VideoElements) {
  let video = elements.video

  ;[elements.fileInput, elements.captureInput].forEach(input => {
    input.addEventListener('change', () => {
      let file = input.files && input.files[0]
      input.value = ''
      if (file) loadVideoFile(file)
    })
  })

  video.addEventListener('loadedmetadata', () => {
    if (!state || !state.file) return
    let session = state
    session.loaded = true
    session.duration = Number.isFinite(video.duration) ? video.duration : 0
    session.width = video.videoWidth
    session.height = video.videoHeight
    elements.workspace.hidden = false
    elements.meta.textContent =
      session.width +
      '×' +
      session.height +
      ' · ' +
      formatDuration(session.duration)
    elements.slider.max = String(
      Math.max(1, Math.round(session.duration * 1000)),
    )
    elements.slider.value = '0'
    updateSliderStep(elements)
    setStatus(elements, '')
    paintCurrentFrame(elements)
    updateVideoUi(elements)
    let objectUrl = session.objectUrl
    if (!objectUrl) return
    measureFps(objectUrl).then(fps => {
      if (!state || state !== session || state.objectUrl !== objectUrl) return
      if (!fps) return
      session.fps = fps
      updateSliderStep(elements)
      updateVideoUi(elements)
      renderTicks(elements)
    })
  })

  video.addEventListener('loadeddata', () => {
    if (!state || !state.loaded) return
    if (
      video.currentTime === 0 &&
      video.readyState >= 2 &&
      state.duration > 0
    ) {
      try {
        video.currentTime = Math.min(0.001, state.duration / 2)
      } catch {
        paintCurrentFrame(elements)
      }
    } else {
      paintCurrentFrame(elements)
    }
    updateVideoUi(elements)
  })

  video.addEventListener('seeked', () => {
    if (!state) return
    state.seekShown = null
    paintCurrentFrame(elements)
    updateVideoUi(elements)
    if (state.seekTarget !== null) {
      pumpSeek(elements)
    }
  })

  video.addEventListener('timeupdate', () => {
    if (!state) return
    updateReadout(elements)
  })

  video.addEventListener('play', () => {
    updatePlayHint(elements)
    startPlaybackLoop(elements)
  })

  video.addEventListener('pause', () => {
    updatePlayHint(elements)
    stopPlaybackLoop()
    paintCurrentFrame(elements)
    updateReadout(elements)
  })

  video.addEventListener('error', () => {
    if (!state || !state.file) return
    clearVideo(elements, { keepFileName: true })
    setStatus(
      elements,
      'This browser cannot decode that video (codec not supported).',
      true,
    )
  })
}

function attachUiEvents(elements: VideoElements) {
  elements.slider.addEventListener('input', () => {
    if (!state || !state.loaded) return
    state.scrubbing = true
    window.clearTimeout(state.scrubTimer)
    state.scrubTimer = window.setTimeout(() => {
      if (state) state.scrubbing = false
    }, 400)
    elements.video.pause()
    seekVideo(elements, Number(elements.slider.value) / 1000)
  })
  elements.slider.addEventListener('change', () => {
    if (state) state.scrubbing = false
  })

  elements.prevBtn.addEventListener('click', () => stepFrame(elements, -1))
  elements.nextBtn.addEventListener('click', () => stepFrame(elements, 1))
  elements.canvas.addEventListener('click', () => togglePlay(elements))
  elements.canvas.addEventListener('keydown', event => {
    if (event.key !== ' ' && event.key !== 'Enter') return
    event.preventDefault()
    togglePlay(elements)
  })
  elements.markBtn.addEventListener('click', () => markFrame(elements))
  elements.modeIntervalBtn.addEventListener('click', () =>
    setSampleMode(elements, 'interval'),
  )
  elements.modeEvenBtn.addEventListener('click', () =>
    setSampleMode(elements, 'even'),
  )
  elements.intervalInput.addEventListener('input', () => {
    updateSampleModeLabels(elements)
    persistVideoSettings(elements)
  })
  elements.maxFramesInput.addEventListener('input', () => {
    updateSampleModeLabels(elements)
    persistVideoSettings(elements)
  })
  elements.evenCountInput.addEventListener('input', () => {
    updateSampleModeLabels(elements)
    persistVideoSettings(elements)
  })
  elements.stepSelect.addEventListener('change', () =>
    persistVideoSettings(elements),
  )
  elements.extractBtn.addEventListener('click', () => extractFrames(elements))
  elements.cancelBtn.addEventListener('click', () => {
    if (!state || !state.extracting) return
    state.cancelExtract = true
    elements.cancelBtn.disabled = true
    setStatus(elements, 'Cancelling…')
  })
  elements.clearBtn.addEventListener('click', () => clearKeptFrames(elements))
  elements.uploadBtn.addEventListener('click', () => uploadKeptFrames(elements))
  elements.labelList.addEventListener('click', event => {
    let target = event.target as HTMLElement | null
    let button = target?.closest(
      '.video-batch-option',
    ) as HTMLButtonElement | null
    if (!button || button.disabled) return
    let row = button.closest('.video-batch-label-row') as HTMLElement | null
    if (!row || !row.dataset.labelId) return
    let labelId = Number(row.dataset.labelId)
    if (!Number.isFinite(labelId)) return
    let value = button.dataset.value || ''
    applyVideoLabelValue(elements, labelId, value)
  })
}

function getSelectedVideoLabels(
  elements: VideoElements,
): { label_id: number; answer: number }[] {
  let selected: { label_id: number; answer: number }[] = []
  elements.labelList
    .querySelectorAll<HTMLElement>('.video-batch-label-row')
    .forEach(row => {
      let value = row.dataset.value || ''
      let labelId = Number(row.dataset.labelId)
      if (!labelId || (value !== 'yes' && value !== 'no')) return
      selected.push({ label_id: labelId, answer: value === 'yes' ? 1 : 0 })
    })
  return selected
}

function updateVideoLabelSummary(elements: VideoElements) {
  let count = getSelectedVideoLabels(elements).length
  let noneTemplate = elements.labelSummary.dataset.noneTemplate || 'All skipped'
  let selectedTemplate =
    elements.labelSummary.dataset.selectedTemplate || '{count} selected'
  elements.labelSummary.textContent =
    count > 0
      ? selectedTemplate.replace('{count}', count.toLocaleString())
      : noneTemplate
}

function setVideoLabelRowValue(row: HTMLElement, value: string) {
  row.dataset.value = value
  row
    .querySelectorAll<HTMLButtonElement>('.video-batch-option')
    .forEach(button => {
      let active = (button.dataset.value || '') === value
      button.classList.toggle('active', active)
      button.setAttribute('aria-checked', String(active))
    })
}

function applyVideoLabelValue(
  elements: VideoElements,
  labelId: number,
  value: string,
) {
  let deps: Record<string, number | null> = {}
  let conflicts: Record<string, number[]> = {}
  try {
    deps = JSON.parse(elements.labelList.dataset.labelDeps || '{}')
  } catch {}
  try {
    conflicts = JSON.parse(elements.labelList.dataset.labelConflicts || '{}')
  } catch {}
  let targets = new Map<number, string>()
  if (value === 'yes') {
    let visited = new Set<number>()
    let current: number | null | undefined = labelId
    while (
      current != null &&
      Number.isFinite(current) &&
      !visited.has(current)
    ) {
      visited.add(current)
      targets.set(current, 'yes')
      let parent = deps[String(current)]
      current = parent == null ? null : Number(parent)
    }
    for (let conflictId of conflicts[String(labelId)] || []) {
      if (conflictId !== labelId) targets.set(conflictId, 'no')
    }
  } else {
    targets.set(labelId, value)
  }
  for (let [id, rowValue] of targets) {
    let row = elements.labelList.querySelector<HTMLElement>(
      '.video-batch-label-row[data-label-id="' + id + '"]',
    )
    if (row) setVideoLabelRowValue(row, rowValue)
  }
  updateVideoLabelState(elements)
}

function updateVideoLabelState(elements: VideoElements) {
  let deps: Record<string, number | null> = {}
  try {
    deps = JSON.parse(elements.labelList.dataset.labelDeps || '{}')
  } catch {}
  let busy = !!state && (state.extracting || state.uploading)
  elements.labelList
    .querySelectorAll<HTMLElement>('.video-batch-label-row')
    .forEach(row => {
      let labelId = row.dataset.labelId
      if (!labelId) return
      let disabledByParentNo = false
      let visited = new Set<string>()
      let parent = deps[labelId]
      while (parent != null && !visited.has(String(parent))) {
        visited.add(String(parent))
        let parentRow = elements.labelList.querySelector<HTMLElement>(
          '.video-batch-label-row[data-label-id="' + parent + '"]',
        )
        if (parentRow && parentRow.dataset.value === 'no') {
          disabledByParentNo = true
          break
        }
        parent = deps[String(parent)]
      }
      row.hidden = false
      row.classList.toggle(
        'video-batch-label-row--disabled',
        disabledByParentNo,
      )
      if (disabledByParentNo) {
        row.setAttribute('aria-disabled', 'true')
        if ((row.dataset.value || '') !== '') {
          setVideoLabelRowValue(row, '')
        }
      } else {
        row.removeAttribute('aria-disabled')
      }
      row
        .querySelectorAll<HTMLButtonElement>('.video-batch-option')
        .forEach(button => {
          button.disabled = busy || disabledByParentNo
        })
    })
  updateVideoLabelSummary(elements)
}

function updateSampleModeLabels(elements: VideoElements) {
  let intervalRaw = elements.intervalInput.value.trim()
  let intervalText = intervalRaw !== '' ? intervalRaw : '1'
  let maxRaw = elements.maxFramesInput.value.trim()
  let maxCount = Math.floor(Number(maxRaw))
  let hasMax = maxRaw !== '' && Number.isFinite(maxCount) && maxCount >= 1
  let intervalTemplate = hasMax
    ? elements.modeIntervalBtn.dataset.templateWithMax ||
      elements.modeIntervalBtn.dataset.template ||
      'Every {interval}s · max {max}'
    : elements.modeIntervalBtn.dataset.template || 'Every {interval}s'
  elements.modeIntervalBtn.textContent = intervalTemplate
    .replace('{interval}', intervalText)
    .replace('{max}', hasMax ? maxCount.toLocaleString() : '')
  let countRaw = elements.evenCountInput.value.trim()
  let count = Math.floor(Number(countRaw))
  let countText =
    countRaw !== '' && Number.isFinite(count) && count >= 1
      ? count.toLocaleString()
      : 'N'
  let evenTemplate =
    elements.modeEvenBtn.dataset.template || 'Evenly {count} frames'
  elements.modeEvenBtn.textContent = evenTemplate.replace('{count}', countText)
  let stepIntervalTemplate =
    elements.stepIntervalOption.dataset.template ||
    'Same as interval ({interval}s)'
  elements.stepIntervalOption.textContent = stepIntervalTemplate.replace(
    '{interval}',
    intervalText,
  )
}

function updateSampleModeUi(elements: VideoElements, mode: SampleMode) {
  let isEven = mode === 'even'
  elements.modeIntervalBtn.classList.toggle('active', !isEven)
  elements.modeIntervalBtn.setAttribute('aria-checked', String(!isEven))
  elements.modeEvenBtn.classList.toggle('active', isEven)
  elements.modeEvenBtn.setAttribute('aria-checked', String(isEven))
  elements.intervalField.hidden = isEven
  elements.maxFramesField.hidden = isEven
  elements.evenCountField.hidden = !isEven
  elements.sampleFields.dataset.mode = mode
  updateSampleModeLabels(elements)
}

function readStoredSetting(key: string): string | null {
  try {
    return window.localStorage.getItem(VIDEO_SETTINGS_PREFIX + key)
  } catch {
    return null
  }
}

function writeStoredSetting(key: string, value: string) {
  try {
    window.localStorage.setItem(VIDEO_SETTINGS_PREFIX + key, value)
  } catch {}
}

function restoreVideoSettings(elements: VideoElements) {
  let mode = readStoredSetting('sample-mode')
  if (state && (mode === 'interval' || mode === 'even')) {
    state.sampleMode = mode
  }
  let interval = readStoredSetting('interval')
  if (interval !== null && interval.trim() !== '') {
    elements.intervalInput.value = interval
  }
  let maxFrames = readStoredSetting('max-frames')
  if (maxFrames !== null) {
    elements.maxFramesInput.value = maxFrames
  }
  let evenCount = readStoredSetting('even-count')
  if (evenCount !== null && evenCount.trim() !== '') {
    elements.evenCountInput.value = evenCount
  }
  let step = readStoredSetting('step')
  if (
    step !== null &&
    Array.from(elements.stepSelect.options).some(
      option => option.value === step,
    )
  ) {
    elements.stepSelect.value = step
  }
}

function persistVideoSettings(elements: VideoElements) {
  if (!state) return
  writeStoredSetting('sample-mode', state.sampleMode)
  writeStoredSetting('interval', elements.intervalInput.value)
  writeStoredSetting('max-frames', elements.maxFramesInput.value)
  writeStoredSetting('even-count', elements.evenCountInput.value)
  writeStoredSetting('step', elements.stepSelect.value)
}

function setSampleMode(elements: VideoElements, mode: SampleMode) {
  if (!state || state.extracting || state.uploading) return
  state.sampleMode = mode
  updateSampleModeUi(elements, mode)
  persistVideoSettings(elements)
}

function loadVideo(file: File, elements: VideoElements) {
  if (!state) state = createState()
  clearVideo(elements)
  state.file = file
  elements.fileName.textContent = file.name
  let url = URL.createObjectURL(file)
  state.objectUrl = url
  setStatus(elements, 'Loading video…')
  elements.video.src = url
  elements.video.load()
}

function clearVideo(
  elements: VideoElements,
  options?: { keepFileName?: boolean },
) {
  if (!state) return
  state.generation++
  let video = elements.video
  video.pause()
  stopPlaybackLoop()
  if (state.objectUrl) {
    URL.revokeObjectURL(state.objectUrl)
    state.objectUrl = null
  }
  state.file = null
  state.loaded = false
  state.duration = 0
  state.width = 0
  state.height = 0
  state.fps = 0
  state.kept = []
  state.nextId = 1
  state.extracting = false
  state.cancelExtract = false
  state.uploading = false
  state.capturing = false
  state.seekTarget = null
  state.seekShown = null
  state.seekQueued = false
  state.scrubbing = false
  window.clearTimeout(state.scrubTimer)
  video.removeAttribute('src')
  video.load()
  if (!options?.keepFileName) elements.fileName.textContent = ''
  elements.workspace.hidden = true
  let context = elements.canvas.getContext('2d')
  if (context)
    context.clearRect(0, 0, elements.canvas.width, elements.canvas.height)
  elements.ticks.innerHTML = ''
  elements.uploadedList.innerHTML = ''
  elements.uploadStatus.textContent = ''
  elements.progress.hidden = true
  elements.progress.textContent = ''
  elements.slider.value = '0'
  elements.slider.max = '1'
  elements.meta.textContent = ''
  renderGrid(elements)
  updateVideoUi(elements)
}

function updateSliderStep(elements: VideoElements) {
  if (!state) return
  elements.slider.step =
    state.fps > 0 ? String(Math.round((1000 / state.fps) * 10) / 10) : '1'
}

function getDisplayTime(elements: VideoElements): number {
  if (!state) return 0
  if (state.seekShown !== null) return state.seekShown
  let currentTime = elements.video.currentTime
  return Number.isFinite(currentTime) ? currentTime : 0
}

function updateReadout(elements: VideoElements) {
  if (!state) return
  let time = getDisplayTime(elements)
  elements.time.textContent = formatClock(time)
  let frame = state.fps > 0 ? Math.round(time * state.fps) : null
  elements.frame.textContent =
    frame === null ? 'frame –' : 'frame ' + frame.toLocaleString()
  elements.fps.textContent =
    state.fps > 0 ? 'fps ' + state.fps.toFixed(2) : 'fps –'
  if (!state.scrubbing) {
    let sliderValue = String(Math.round(time * 1000))
    if (elements.slider.value !== sliderValue) {
      elements.slider.value = sliderValue
    }
  }
  updateTickHighlight(elements)
}

function updatePlayHint(elements: VideoElements) {
  let paused = elements.video.paused
  elements.canvas.setAttribute(
    'aria-label',
    paused ? 'Play video' : 'Pause video',
  )
  elements.playOverlay.classList.toggle('playing', !paused)
  elements.playOverlayIcon.setAttribute('name', paused ? 'play' : 'pause')
}

function updateControls(elements: VideoElements) {
  if (!state) return
  let loaded = state.loaded && !!state.file
  let busy = state.extracting || state.uploading
  elements.prevBtn.disabled = !loaded || busy
  elements.nextBtn.disabled = !loaded || busy
  elements.markBtn.disabled = !loaded || busy || state.capturing
  elements.slider.disabled = !loaded || busy
  elements.extractBtn.disabled = !loaded || busy
  elements.modeIntervalBtn.disabled = busy
  elements.modeEvenBtn.disabled = busy
  elements.cancelBtn.hidden = !state.extracting
  elements.cancelBtn.disabled = !state.extracting || state.cancelExtract
  elements.clearBtn.disabled = busy || state.kept.length === 0
  updateVideoLabelState(elements)
  let pendingUploads = state.kept.filter(frame => !frame.uploaded).length
  elements.uploadBtn.disabled = busy || pendingUploads === 0
  elements.uploadBtn.textContent = state.uploading
    ? 'Uploading…'
    : pendingUploads > 0
      ? 'Upload Kept Frames (' + pendingUploads.toLocaleString() + ')'
      : 'Upload Kept Frames'
  elements.markBtn.textContent = state.capturing ? 'Capturing…' : 'Mark Frame'
  elements.keptCount.textContent = state.kept.length.toLocaleString()
  updatePlayHint(elements)
}

function updateVideoUi(elements: VideoElements) {
  updateReadout(elements)
  updateControls(elements)
}

function setStatus(
  elements: VideoElements,
  message: string,
  isError?: boolean,
) {
  elements.status.hidden = !message
  elements.status.textContent = message
  elements.status.classList.toggle('error', !!isError)
}

function paintCurrentFrame(elements: VideoElements) {
  let video = elements.video
  if (!video.videoWidth || !video.videoHeight || video.readyState < 2) return
  let canvas = elements.canvas
  if (
    canvas.width !== video.videoWidth ||
    canvas.height !== video.videoHeight
  ) {
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
  }
  let context = canvas.getContext('2d')
  if (!context) return
  context.drawImage(video, 0, 0, canvas.width, canvas.height)
}

function startPlaybackLoop(elements: VideoElements) {
  if (!state || state.playbackFrame) return
  let tick = () => {
    if (!state) return
    state.playbackFrame = 0
    if (elements.video.paused) {
      paintCurrentFrame(elements)
      updateReadout(elements)
      return
    }
    paintCurrentFrame(elements)
    updateReadout(elements)
    state.playbackFrame = requestAnimationFrame(tick)
  }
  state.playbackFrame = requestAnimationFrame(tick)
}

function stopPlaybackLoop() {
  if (!state || !state.playbackFrame) return
  cancelAnimationFrame(state.playbackFrame)
  state.playbackFrame = 0
}

function seekVideo(elements: VideoElements, seconds: number) {
  if (!state || !state.loaded) return
  let limit = Math.max(0, state.duration - 0.001)
  let target = Math.min(Math.max(0, seconds), limit)
  state.seekTarget = target
  state.seekShown = target
  pumpSeek(elements)
  updateVideoUi(elements)
}

function pumpSeek(elements: VideoElements) {
  if (!state || state.seekQueued) return
  state.seekQueued = true
  requestAnimationFrame(() => {
    if (!state) return
    state.seekQueued = false
    let video = elements.video
    if (state.seekTarget === null) return
    if (video.readyState < 1) {
      window.setTimeout(() => pumpSeek(elements), 150)
      return
    }
    if (video.seeking) return
    let target = state.seekTarget
    state.seekTarget = null
    let tolerance = state.fps > 0 ? 0.5 / state.fps : 0.005
    if (Math.abs(video.currentTime - target) <= tolerance) {
      state.seekShown = null
      updateVideoUi(elements)
      return
    }
    video.currentTime = target
    updateReadout(elements)
  })
}

async function stepFrame(elements: VideoElements, direction: number) {
  if (!state || !state.loaded || state.extracting || state.uploading) return
  let session = state
  let generation = session.generation
  elements.video.pause()
  if (!session.fps && session.objectUrl) {
    let fps = await measureFps(session.objectUrl)
    if (state !== session || session.generation !== generation) return
    if (fps) {
      session.fps = fps
      updateSliderStep(elements)
      renderTicks(elements)
    }
  }
  let fps = session.fps > 0 ? session.fps : 30
  let base =
    session.seekTarget !== null
      ? session.seekTarget
      : session.seekShown !== null
        ? session.seekShown
        : elements.video.currentTime
  let step = elements.stepSelect.value
  let target: number
  if (step === 'frame') {
    target = base + direction / fps
  } else {
    let stepSeconds =
      step === 'interval'
        ? Number(elements.intervalInput.value.trim())
        : parseFloat(step)
    if (!Number.isFinite(stepSeconds) || stepSeconds <= 0) {
      setStatus(elements, 'Interval must be a positive number.', true)
      return
    }
    target = Math.round((base + direction * stepSeconds) * fps) / fps
  }
  seekVideo(elements, target)
}

function togglePlay(elements: VideoElements) {
  if (!state || !state.loaded || state.extracting || state.uploading) return
  let video = elements.video
  if (video.paused) {
    video.play().catch(error => {
      setStatus(elements, 'Cannot play video: ' + String(error), true)
    })
  } else {
    video.pause()
  }
}

function onceEvent(
  target: EventTarget,
  eventName: string,
  timeoutMs: number,
): Promise<boolean> {
  return new Promise(resolve => {
    let settled = false
    let timer = window.setTimeout(() => finish(false), timeoutMs)
    function onEvent() {
      finish(true)
    }
    function finish(value: boolean) {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      target.removeEventListener(eventName, onEvent)
      resolve(value)
    }
    target.addEventListener(eventName, onEvent, { once: true })
  })
}

function waitForAnyEvent(
  target: EventTarget,
  eventNames: string[],
  timeoutMs: number,
): Promise<string | null> {
  return new Promise(resolve => {
    let settled = false
    let timer = window.setTimeout(() => finish(null), timeoutMs)
    function handlers() {
      return eventNames.map(name => ({
        name,
        handler: () => finish(name),
      }))
    }
    let listeners = handlers()
    function finish(value: string | null) {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      for (let listener of listeners) {
        target.removeEventListener(listener.name, listener.handler)
      }
      resolve(value)
    }
    for (let listener of listeners) {
      target.addEventListener(listener.name, listener.handler, { once: true })
    }
  })
}

function waitForReady(
  video: HTMLVideoElement,
  minReadyState: number,
  timeoutMs: number,
): Promise<boolean> {
  if (video.readyState >= minReadyState) return Promise.resolve(true)
  return new Promise(resolve => {
    let settled = false
    let events = ['loadedmetadata', 'loadeddata', 'canplay', 'seeked']
    let timer = window.setTimeout(() => finish(false), timeoutMs)
    function onReady() {
      if (video.readyState >= minReadyState) finish(true)
    }
    function finish(value: boolean) {
      if (settled) return
      settled = true
      window.clearTimeout(timer)
      for (let name of events) {
        video.removeEventListener(name, onReady)
      }
      resolve(value)
    }
    for (let name of events) {
      video.addEventListener(name, onReady)
    }
  })
}

async function seekTo(
  video: HTMLVideoElement,
  seconds: number,
): Promise<boolean> {
  let limit = Math.max(0, (video.duration || 0) - 0.001)
  let target = Math.min(Math.max(0, seconds), limit)
  if (Math.abs(video.currentTime - target) <= 0.0005 && !video.seeking) {
    if (video.readyState >= 2) return true
    return await waitForReady(video, 2, 3000)
  }
  let seeked = onceEvent(video, 'seeked', 6000)
  try {
    video.currentTime = target
  } catch {
    return false
  }
  if (!(await seeked)) return false
  return await waitForReady(video, 2, 5000)
}

function snapFps(raw: number): number | null {
  if (!Number.isFinite(raw) || raw <= 0) return null
  let commonRates = [23.976, 24, 25, 29.97, 30, 48, 50, 59.94, 60, 120]
  let best: number | null = null
  for (let rate of commonRates) {
    if (
      Math.abs(rate - raw) / rate < 0.02 &&
      (best === null || Math.abs(rate - raw) < Math.abs(best - raw))
    ) {
      best = rate
    }
  }
  return best !== null ? best : Math.round(raw * 100) / 100
}

async function measureFps(url: string): Promise<number> {
  let probe = document.createElement('video') as VideoWithFrameCallback
  probe.muted = true
  probe.playsInline = true
  probe.preload = 'auto'
  probe.loop = true
  probe.style.cssText =
    'position:fixed;left:-2px;top:-2px;width:2px;height:2px;opacity:0;pointer-events:none'
  probe.src = url
  document.body.appendChild(probe)
  try {
    let readyEvent = await waitForAnyEvent(
      probe,
      ['loadedmetadata', 'error'],
      4000,
    )
    if (readyEvent !== 'loadedmetadata') return 0
    if (typeof probe.requestVideoFrameCallback === 'function') {
      let times: number[] = []
      let handle = 0
      let onFrame = (_now: number, metadata: { mediaTime: number }) => {
        times.push(metadata.mediaTime)
        if (times.length < 14) {
          handle = probe.requestVideoFrameCallback!(onFrame)
        }
      }
      handle = probe.requestVideoFrameCallback(onFrame)
      try {
        await probe.play()
        let started = Date.now()
        while (times.length < 12 && Date.now() - started < 1800) {
          await new Promise(resolve => window.setTimeout(resolve, 40))
        }
      } finally {
        if (handle && probe.cancelVideoFrameCallback) {
          probe.cancelVideoFrameCallback(handle)
        }
      }
      let deltas: number[] = []
      for (let index = 1; index < times.length; index++) {
        let delta = times[index] - times[index - 1]
        if (delta > 0) deltas.push(delta)
      }
      if (deltas.length >= 2) {
        deltas.sort((a, b) => a - b)
        let median = deltas[Math.floor(deltas.length / 2)]
        if (median > 0) return snapFps(1 / median) || 0
      }
    }
    return await measureFpsFallback(probe)
  } catch {
    return 0
  } finally {
    probe.pause()
    probe.removeAttribute('src')
    probe.load()
    probe.remove()
  }
}

async function measureFpsFallback(probe: HTMLVideoElement): Promise<number> {
  try {
    await probe.play()
  } catch {
    return 0
  }
  if (typeof probe.getVideoPlaybackQuality === 'function') {
    let startQuality = probe.getVideoPlaybackQuality()
    let started = performance.now()
    await new Promise(resolve => window.setTimeout(resolve, 900))
    let endQuality = probe.getVideoPlaybackQuality()
    let elapsed = (performance.now() - started) / 1000
    let frames = endQuality.totalVideoFrames - startQuality.totalVideoFrames
    if (elapsed > 0 && frames >= 2) {
      let fps = snapFps(frames / elapsed)
      if (fps) return fps
    }
  }
  let times: number[] = []
  let started = performance.now()
  await new Promise<void>(resolve => {
    let sample = () => {
      times.push(probe.currentTime)
      if (performance.now() - started < 900) {
        requestAnimationFrame(sample)
      } else {
        resolve()
      }
    }
    requestAnimationFrame(sample)
  })
  let deltas: number[] = []
  for (let index = 1; index < times.length; index++) {
    let delta = times[index] - times[index - 1]
    if (delta > 0) deltas.push(delta)
  }
  if (deltas.length < 2) return 0
  deltas.sort((a, b) => a - b)
  let median = deltas[Math.floor(deltas.length / 2)]
  if (!median) return 0
  return snapFps(1 / median) || 0
}

async function captureVideoFrame(video: HTMLVideoElement) {
  let sourceWidth = video.videoWidth
  let sourceHeight = video.videoHeight
  if (!sourceWidth || !sourceHeight) return null
  let scale = Math.min(
    1,
    MAX_CAPTURE_EDGE / Math.max(sourceWidth, sourceHeight),
  )
  let width = Math.max(1, Math.round(sourceWidth * scale))
  let height = Math.max(1, Math.round(sourceHeight * scale))
  let canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  let context = canvas.getContext('2d')
  if (!context) return null
  context.drawImage(video, 0, 0, width, height)
  let blob = await new Promise<Blob | null>(resolve =>
    canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY),
  )
  if (!blob) return null
  let thumbCanvas = document.createElement('canvas')
  let thumbScale = Math.min(1, THUMB_EDGE / Math.max(width, height))
  thumbCanvas.width = Math.max(1, Math.round(width * thumbScale))
  thumbCanvas.height = Math.max(1, Math.round(height * thumbScale))
  let thumbContext = thumbCanvas.getContext('2d')
  let thumbUrl: string
  if (thumbContext) {
    thumbContext.drawImage(canvas, 0, 0, thumbCanvas.width, thumbCanvas.height)
    thumbUrl = thumbCanvas.toDataURL('image/jpeg', 0.6)
  } else {
    thumbUrl = canvas.toDataURL('image/jpeg', 0.6)
  }
  return { blob, thumbUrl, width, height }
}

function getFrameTolerance(): number {
  if (!state) return 0.02
  return state.fps > 0 ? 0.5 / state.fps : 0.02
}

function findKeptFrameByTime(time: number): KeptFrame | undefined {
  if (!state) return undefined
  let tolerance = getFrameTolerance()
  return state.kept.find(frame => Math.abs(frame.time - time) <= tolerance)
}

function addKeptFrame(
  elements: VideoElements,
  options: {
    blob: Blob
    thumbUrl: string
    time: number
    width: number
    height: number
  },
) {
  if (!state) return
  let frame = state.fps > 0 ? Math.round(options.time * state.fps) : null
  let keptFrame: KeptFrame = {
    id: state.nextId++,
    blob: options.blob,
    thumbUrl: options.thumbUrl,
    time: Number(options.time.toFixed(6)),
    frame,
    fps: state.fps > 0 ? state.fps : null,
    width: options.width,
    height: options.height,
    uploaded: false,
    duplicate: false,
  }
  state.kept.push(keptFrame)
  setStatus(elements, 'Kept frame at ' + formatClock(keptFrame.time))
}

async function markFrame(elements: VideoElements) {
  if (
    !state ||
    !state.loaded ||
    state.extracting ||
    state.uploading ||
    state.capturing
  ) {
    return
  }
  let session = state
  let generation = session.generation
  let video = elements.video
  session.capturing = true
  updateControls(elements)
  try {
    video.pause()
    let target =
      session.seekTarget !== null
        ? session.seekTarget
        : session.seekShown !== null
          ? session.seekShown
          : video.currentTime
    session.seekTarget = null
    session.seekShown = null
    let ready = await waitForReady(video, 2, 5000)
    if (state !== session || session.generation !== generation) return
    if (!ready) {
      setStatus(elements, 'Video is still loading.', true)
      return
    }
    if (video.seeking) await onceEvent(video, 'seeked', 5000)
    if (state !== session || session.generation !== generation) return
    if (Math.abs(video.currentTime - target) > 0.0005) {
      let seeked = await seekTo(video, target)
      if (state !== session || session.generation !== generation) return
      if (!seeked) {
        setStatus(elements, 'Cannot seek to this frame.', true)
        return
      }
    }
    if (!(await waitForReady(video, 2, 3000))) {
      if (state === session && session.generation === generation) {
        setStatus(elements, 'Video is still loading.', true)
      }
      return
    }
    if (state !== session || session.generation !== generation) return
    if (!session.fps && session.objectUrl) {
      let measured = await measureFps(session.objectUrl)
      if (state !== session || session.generation !== generation) return
      if (measured) {
        session.fps = measured
        updateSliderStep(elements)
      }
    }
    let time = video.currentTime
    let existing = findKeptFrameByTime(time)
    if (existing) {
      setStatus(
        elements,
        'That frame is already kept at ' + formatClock(existing.time),
      )
      updateVideoUi(elements)
      return
    }
    if (session.kept.length >= MAX_KEPT_FRAMES) {
      setStatus(
        elements,
        'Maximum ' + MAX_KEPT_FRAMES.toLocaleString() + ' kept frames reached.',
        true,
      )
      return
    }
    let captured = await captureVideoFrame(video)
    if (state !== session || session.generation !== generation) return
    if (!captured) {
      setStatus(elements, 'Cannot capture this frame.', true)
      return
    }
    addKeptFrame(elements, {
      blob: captured.blob,
      thumbUrl: captured.thumbUrl,
      time,
      width: captured.width,
      height: captured.height,
    })
    renderTicks(elements)
    renderGrid(elements)
    updateVideoUi(elements)
  } finally {
    if (state === session && session.generation === generation) {
      session.capturing = false
      updateControls(elements)
    }
  }
}

async function extractFrames(elements: VideoElements) {
  if (!state || !state.loaded || state.extracting || state.uploading) return
  let session = state
  let generation = session.generation
  let video = elements.video
  let mode = session.sampleMode
  let interval = 0
  let maxFrames = 0
  let evenCount = 0
  if (mode === 'even') {
    let countInput = elements.evenCountInput.value.trim()
    evenCount = Math.floor(Number(countInput))
    if (countInput === '' || !Number.isFinite(evenCount) || evenCount < 1) {
      setStatus(elements, 'Frame count must be a positive whole number.', true)
      return
    }
    if (evenCount > MAX_KEPT_FRAMES) {
      setStatus(
        elements,
        'Frame count cannot exceed ' + MAX_KEPT_FRAMES.toLocaleString() + '.',
        true,
      )
      return
    }
  } else {
    interval = Number(elements.intervalInput.value)
    if (!Number.isFinite(interval) || interval < 0.05) {
      setStatus(elements, 'Interval must be at least 0.05 seconds.', true)
      return
    }
    let maxInput = elements.maxFramesInput.value.trim()
    if (maxInput !== '') {
      maxFrames = Math.floor(Number(maxInput))
      if (!Number.isFinite(maxFrames) || maxFrames < 1) {
        setStatus(elements, 'Max frames must be a positive whole number.', true)
        return
      }
    }
  }
  if (!session.duration || !Number.isFinite(session.duration)) {
    setStatus(elements, 'Video duration is not available.', true)
    return
  }
  let room = MAX_KEPT_FRAMES - session.kept.length
  if (room <= 0) {
    setStatus(
      elements,
      'Maximum ' + MAX_KEPT_FRAMES.toLocaleString() + ' kept frames reached.',
      true,
    )
    return
  }
  let tolerance = getFrameTolerance()
  let targetTimes: number[] = []
  let addTargetTime = (time: number) => {
    if (time < 0 || time >= session.duration - 0.0005) return
    let alreadyKept = session.kept.some(
      frame => Math.abs(frame.time - time) <= tolerance,
    )
    if (alreadyKept) return
    let duplicateTarget = targetTimes.some(
      existing => Math.abs(existing - time) <= tolerance,
    )
    if (duplicateTarget) return
    targetTimes.push(time)
  }
  if (mode === 'even') {
    for (let index = 0; index < evenCount; index++) {
      // Centered positions stay strictly inside (0, duration), evenly spaced
      // and clear of the duration end.
      let time = ((index + 0.5) * session.duration) / evenCount
      addTargetTime(Number(time.toFixed(6)))
      if (targetTimes.length >= room) break
    }
  } else {
    let limit = maxFrames > 0 ? Math.min(maxFrames, room) : room
    for (let time = 0; time < session.duration - 0.0005; time += interval) {
      addTargetTime(Number(time.toFixed(6)))
      if (targetTimes.length >= limit) break
    }
  }
  if (targetTimes.length > room) targetTimes = targetTimes.slice(0, room)
  if (targetTimes.length === 0) {
    setStatus(elements, 'No new frames to extract with the current settings.')
    return
  }
  let total = targetTimes.length
  let startTime = video.currentTime || 0
  let extracted = 0
  let cancelled = false
  video.pause()
  session.extracting = true
  session.cancelExtract = false
  elements.progress.hidden = false
  elements.progress.textContent = 'Extracting 0/' + total.toLocaleString()
  renderGrid(elements)
  updateControls(elements)
  try {
    for (let index = 0; index < targetTimes.length; index++) {
      if (state !== session || session.generation !== generation) return
      if (session.cancelExtract) {
        cancelled = true
        break
      }
      let time = targetTimes[index]
      elements.progress.textContent =
        'Extracting ' +
        (index + 1).toLocaleString() +
        '/' +
        total.toLocaleString()
      let seeked = await seekTo(video, time)
      if (state !== session || session.generation !== generation) return
      if (session.cancelExtract) {
        cancelled = true
        break
      }
      if (!seeked) {
        setStatus(
          elements,
          'Failed to seek to ' + formatClock(time) + '.',
          true,
        )
        break
      }
      let actualTime = video.currentTime
      let duplicate = session.kept.some(
        frame => Math.abs(frame.time - actualTime) <= tolerance,
      )
      if (!duplicate && session.kept.length < MAX_KEPT_FRAMES) {
        let captured = await captureVideoFrame(video)
        if (state !== session || session.generation !== generation) return
        if (captured) {
          addKeptFrame(elements, {
            blob: captured.blob,
            thumbUrl: captured.thumbUrl,
            time: actualTime,
            width: captured.width,
            height: captured.height,
          })
          extracted++
          renderTicks(elements)
          renderGrid(elements)
        }
      }
      await new Promise(resolve => window.setTimeout(resolve, 0))
    }
    if (state !== session || session.generation !== generation) return
    if (cancelled) {
      setStatus(
        elements,
        'Extraction cancelled — extracted ' +
          extracted.toLocaleString() +
          ' frame(s).',
      )
    } else {
      setStatus(
        elements,
        'Extracted ' + extracted.toLocaleString() + ' frame(s).',
      )
    }
    video.pause()
    await seekTo(video, startTime)
    if (state !== session || session.generation !== generation) return
    paintCurrentFrame(elements)
    updateVideoUi(elements)
  } finally {
    if (state === session && session.generation === generation) {
      session.extracting = false
      session.cancelExtract = false
      elements.progress.hidden = true
      elements.progress.textContent = ''
      renderGrid(elements)
      updateVideoUi(elements)
    }
  }
}

function renderTicks(elements: VideoElements) {
  if (!state) return
  let container = elements.ticks
  container.innerHTML = ''
  if (!state.duration) return
  let frames = state.kept.slice().sort((a, b) => a.time - b.time)
  for (let frame of frames) {
    let tick = document.createElement('button')
    tick.type = 'button'
    tick.className = 'video-tick'
    tick.dataset.time = String(frame.time)
    tick.style.left =
      String(Math.min(100, Math.max(0, (frame.time / state.duration) * 100))) +
      '%'
    tick.title =
      formatClock(frame.time) +
      (frame.frame === null ? '' : ' · frame ' + frame.frame.toLocaleString())
    tick.setAttribute('aria-label', 'Jump to ' + formatClock(frame.time))
    tick.addEventListener('click', event => {
      event.stopPropagation()
      if (!state) return
      elements.video.pause()
      seekVideo(elements, frame.time)
    })
    container.appendChild(tick)
  }
  updateTickHighlight(elements)
}

function updateTickHighlight(elements: VideoElements) {
  if (!state) return
  let time = getDisplayTime(elements)
  let tolerance = getFrameTolerance()
  elements.ticks.querySelectorAll('.video-tick').forEach(tick => {
    let tickTime = Number((tick as HTMLElement).dataset.time)
    tick.classList.toggle('current', Math.abs(tickTime - time) <= tolerance)
  })
}

function renderGrid(elements: VideoElements) {
  if (!state) return
  let grid = elements.grid
  grid.innerHTML = ''
  elements.emptyHint.hidden = state.kept.length > 0
  for (let frame of state.kept) {
    let card = document.createElement('div')
    card.className = 'video-frame-card'
    let image = document.createElement('img')
    image.src = frame.thumbUrl
    image.alt = 'Frame at ' + formatClock(frame.time)
    image.title = 'Tap to preview ' + formatClock(frame.time)
    image.addEventListener('click', () => {
      if (!state) return
      elements.video.pause()
      seekVideo(elements, frame.time)
    })
    let caption = document.createElement('div')
    caption.className = 'video-frame-caption'
    let timeText = document.createElement('span')
    timeText.textContent =
      formatClock(frame.time) +
      (frame.frame === null ? '' : ' · f' + frame.frame.toLocaleString())
    caption.appendChild(timeText)
    if (frame.uploaded) {
      let badge = document.createElement('span')
      badge.className = 'video-frame-badge'
      badge.textContent = frame.duplicate ? 'Duplicate' : 'Uploaded'
      caption.appendChild(badge)
    }
    let removeButton = document.createElement('button')
    removeButton.type = 'button'
    removeButton.className = 'video-frame-remove'
    removeButton.textContent = 'Remove'
    removeButton.disabled = state.uploading || state.extracting
    removeButton.setAttribute(
      'aria-label',
      'Remove frame at ' + formatClock(frame.time),
    )
    removeButton.addEventListener('click', () =>
      removeKeptFrame(elements, frame.id),
    )
    card.appendChild(image)
    card.appendChild(caption)
    card.appendChild(removeButton)
    grid.appendChild(card)
  }
  elements.keptCount.textContent = state.kept.length.toLocaleString()
  updateControls(elements)
}

function removeKeptFrame(elements: VideoElements, id: number) {
  if (!state || state.extracting || state.uploading) return
  state.kept = state.kept.filter(frame => frame.id !== id)
  renderGrid(elements)
  renderTicks(elements)
  updateVideoUi(elements)
}

function clearKeptFrames(elements: VideoElements) {
  if (!state || state.extracting || state.uploading) return
  state.kept = []
  elements.uploadedList.innerHTML = ''
  elements.uploadStatus.textContent = ''
  setStatus(elements, 'Cleared kept frames.')
  renderGrid(elements)
  renderTicks(elements)
  updateVideoUi(elements)
}

function formatClock(seconds: number): string {
  let totalMs = Math.max(0, Math.round(seconds * 1000))
  let hours = Math.floor(totalMs / 3600000)
  let minutes = Math.floor((totalMs % 3600000) / 60000)
  let secs = Math.floor((totalMs % 60000) / 1000)
  let millis = totalMs % 1000
  let minutesText =
    hours > 0 ? String(minutes).padStart(2, '0') : String(minutes)
  let base =
    minutesText +
    ':' +
    String(secs).padStart(2, '0') +
    '.' +
    String(millis).padStart(3, '0')
  return hours > 0 ? String(hours) + ':' + base : base
}

function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0.0s'
  if (seconds >= 60) return formatClock(seconds)
  return seconds.toFixed(1) + 's'
}

function formatTimeTag(seconds: number): string {
  let totalMs = Math.max(0, Math.round(seconds * 1000))
  let hours = Math.floor(totalMs / 3600000)
  let minutes = Math.floor((totalMs % 3600000) / 60000)
  let secs = Math.floor((totalMs % 60000) / 1000)
  let millis = totalMs % 1000
  return (
    String(hours).padStart(2, '0') +
    '.' +
    String(minutes).padStart(2, '0') +
    '.' +
    String(secs).padStart(2, '0') +
    '.' +
    String(millis).padStart(3, '0')
  )
}

function buildFrameFilename(videoName: string, frame: KeptFrame): string {
  let base = videoName
    .replace(/\.[^.]+$/, '')
    .replace(/[/\\?%*:|"<>]/g, '_')
    .trim()
  if (base.length > 60) base = base.slice(0, 60)
  if (!base) base = 'video'
  let frameLabel =
    frame.frame === null
      ? 's' + String(frame.id).padStart(4, '0')
      : String(frame.frame).padStart(4, '0')
  return base + '_frame' + frameLabel + '_' + formatTimeTag(frame.time) + '.jpg'
}

function uploadSingleFrame(options: {
  file: File
  projectId: string
  onProgress: (percent: number) => void
}): Promise<any> {
  return new Promise((resolve, reject) => {
    let formData = new FormData()
    formData.append('image', options.file)
    let xhr = new XMLHttpRequest()
    xhr.open(
      'POST',
      '/upload-image/submit?project=' + encodeURIComponent(options.projectId),
    )
    xhr.upload.onprogress = event => {
      if (event.lengthComputable && event.total > 0) {
        options.onProgress(Math.round((event.loaded / event.total) * 100))
      }
    }
    xhr.onload = () => {
      try {
        resolve(JSON.parse(xhr.responseText))
      } catch (error) {
        reject(error)
      }
    }
    xhr.onerror = () => reject(new Error('Upload failed'))
    xhr.send(formData)
  })
}

function renderUploadedItem(elements: VideoElements, frame: KeptFrame) {
  let item = document.createElement('div')
  item.className = 'video-uploaded-item'
  let image = document.createElement('img')
  image.src = frame.thumbUrl
  image.alt = 'Uploaded frame at ' + formatClock(frame.time)
  let caption = document.createElement('div')
  caption.textContent =
    (frame.duplicate ? 'Duplicate · ' : 'Uploaded · ') + formatClock(frame.time)
  item.appendChild(image)
  item.appendChild(caption)
  elements.uploadedList.appendChild(item)
  while (elements.uploadedList.childElementCount > 12) {
    let first = elements.uploadedList.firstElementChild
    if (!first) break
    first.remove()
  }
}

async function uploadKeptFrames(elements: VideoElements) {
  if (!state || !state.loaded || state.uploading || state.extracting) return
  let session = state
  let generation = session.generation
  let projectId = elements.panel.dataset.projectId || ''
  if (!projectId) {
    setStatus(elements, 'Missing project id.', true)
    return
  }
  let pending = session.kept.filter(frame => !frame.uploaded)
  if (pending.length === 0) return
  let total = pending.length
  let uploadedCount = 0
  let duplicateCount = 0
  let uploadedImageIds: number[] = []
  let selectedLabels = getSelectedVideoLabels(elements)
  session.uploading = true
  elements.uploadStatus.textContent = 'Uploading 0/' + total.toLocaleString()
  renderGrid(elements)
  updateControls(elements)
  try {
    for (let index = 0; index < pending.length; index++) {
      if (state !== session || session.generation !== generation) return
      let frame = pending[index]
      if (frame.uploaded) continue
      let fileName = buildFrameFilename(
        session.file ? session.file.name : 'video',
        frame,
      )
      let file = new File([frame.blob], fileName, { type: 'image/jpeg' })
      elements.uploadStatus.textContent =
        'Uploading ' +
        (index + 1).toLocaleString() +
        '/' +
        total.toLocaleString() +
        ' — ' +
        formatClock(frame.time)
      let json = await uploadSingleFrame({
        file,
        projectId,
        onProgress: percent => {
          if (state !== session || session.generation !== generation) return
          elements.uploadStatus.textContent =
            'Uploading ' +
            (index + 1).toLocaleString() +
            '/' +
            total.toLocaleString() +
            ' — ' +
            percent +
            '%'
        },
      })
      if (state !== session || session.generation !== generation) return
      if (json.error) {
        setStatus(elements, 'Upload failed: ' + json.error, true)
        elements.uploadStatus.textContent = ''
        return
      }
      frame.uploaded = true
      frame.duplicate = !!json.duplicate
      uploadedCount++
      if (frame.duplicate) duplicateCount++
      if (
        typeof json.image_id === 'number' &&
        !uploadedImageIds.includes(json.image_id)
      ) {
        uploadedImageIds.push(json.image_id)
      }
      if (typeof json.count === 'number') {
        let countElement = document.getElementById('imageCount')
        if (countElement) {
          countElement.textContent = json.count.toLocaleString()
        }
      }
      renderUploadedItem(elements, frame)
      renderGrid(elements)
      await new Promise(resolve => window.setTimeout(resolve, 0))
    }
    if (state !== session || session.generation !== generation) return
    let labelSuffix = ''
    if (selectedLabels.length > 0 && uploadedImageIds.length > 0) {
      let response = await fetch(
        '/upload-image/apply-labels?project=' + encodeURIComponent(projectId),
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            image_ids: uploadedImageIds,
            labels: selectedLabels,
          }),
        },
      )
      let labelJson = await response.json()
      if (state !== session || session.generation !== generation) return
      if (labelJson.error) {
        let message =
          'Uploaded ' +
          uploadedCount.toLocaleString() +
          ' frame(s), but failed to apply label: ' +
          labelJson.error
        setStatus(elements, message, true)
        elements.uploadStatus.textContent = message
        return
      }
      labelSuffix =
        ' Labeled ' +
        uploadedImageIds.length.toLocaleString() +
        ' frame(s) with ' +
        selectedLabels.length.toLocaleString() +
        ' label(s).'
    }
    let message =
      'Uploaded ' + uploadedCount.toLocaleString() + ' frame(s).' + labelSuffix
    if (duplicateCount > 0) {
      message +=
        ' ' + duplicateCount.toLocaleString() + ' duplicate(s) skipped.'
    }
    setStatus(elements, message)
    elements.uploadStatus.textContent = message
    if (typeof (window as any).__vsRefresh === 'function') {
      ;(window as any).__vsRefresh()
    }
  } catch (error) {
    if (state === session && session.generation === generation) {
      elements.uploadStatus.textContent = ''
      setStatus(elements, 'Upload failed: ' + String(error), true)
    }
  } finally {
    if (state === session && session.generation === generation) {
      session.uploading = false
      renderGrid(elements)
      updateControls(elements)
    }
  }
}

export function initVideoUploadPage() {
  let panel = document.getElementById('uploadVideoPanel')
  if (!panel || panel.dataset.videoInitialized === '1') return
  panel.dataset.videoInitialized = '1'
  if (state && state.objectUrl) {
    URL.revokeObjectURL(state.objectUrl)
  }
  state = createState()
  let elements = queryVideoElements()
  restoreVideoSettings(elements)
  attachVideoEvents(elements)
  attachUiEvents(elements)
  updateSampleModeUi(elements, state.sampleMode)
  renderGrid(elements)
  updateVideoUi(elements)
  ;(window as any).__uploadVideoFileLoader = (file: File) =>
    loadVideo(file, elements)
}

export function loadVideoFile(file: File) {
  let loader = (window as any).__uploadVideoFileLoader as
    ((file: File) => void) | undefined
  if (!loader) {
    if (!document.getElementById('uploadVideoPanel')) return
    initVideoUploadPage()
    loader = (window as any).__uploadVideoFileLoader as
      ((file: File) => void) | undefined
  }
  if (loader) loader(file)
}

Object.assign(window, { initVideoUploadPage, switchUploadMode, loadVideoFile })

let observerFlag = '__videoUploadObserver'
if (typeof document !== 'undefined' && !(window as any)[observerFlag]) {
  ;(window as any)[observerFlag] = true
  let tryInit = () => {
    if (document.getElementById('uploadVideoPanel')) initVideoUploadPage()
  }
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', tryInit, { once: true })
  } else {
    tryInit()
  }
  if (typeof MutationObserver === 'function' && document.body) {
    let observer = new MutationObserver(() => {
      if (document.getElementById('uploadVideoPanel')) initVideoUploadPage()
    })
    observer.observe(document.body, { childList: true, subtree: true })
  }
}
