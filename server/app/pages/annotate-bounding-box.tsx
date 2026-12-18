import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import Style from '../components/style.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { mapArray } from '../components/fragment.js'
import { proxy } from '../../../db/proxy.js'
import {
  Locale,
  makeThrows,
  ProjectPageTitle,
  Title,
} from '../components/locale.js'
import {
  DynamicContext,
  ExpressContext,
  getContextFormBody,
  WsContext,
} from '../context.js'
import { db } from '../../../db/db.js'
import { getAuthUser, getAuthUserId } from '../auth/user.js'
import { IonButton } from '../components/ion-button.js'
import { EarlyTerminate } from '../../exception.js'
import { showError } from '../components/error.js'
import { id, number, object, optional, string, values } from 'cast.ts'
import { Script } from '../components/script.js'
import { loadClientPlugin } from '../../client-plugin.js'
import {
  canEditProject,
  canViewProject,
  getContextProject,
  getProjectConflictMap,
} from '../context/project-context.js'
import { ProjectPageBackButton } from '../components/project-page-back-button.js'
import { NoProjectMessage } from '../components/no-project-message.js'
import { NoAccessMessage } from '../components/no-access-message.js'
import { ReadOnlyNotice } from '../components/read-only-notice.js'
import { filter } from 'better-sqlite3-proxy'

let dragUIPlugin = loadClientPlugin({
  entryFile: 'dist/client/drag-ui.js',
})

let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

let pageTitle = <Locale en="Mark Boxes" zh_hk="標記框" zh_cn="标记框" />

let style = Style(/* css */ `
#AnnotateBoundingBox .bounding-box-area {
}

/* conflicting labels are disabled and struck through in the label select */
ion-select-option.conflicting-label {
  opacity: 0.5;
  text-decoration: line-through;
}

/* Header: leave room for the back button and keep the title single-line,
   ellipsizing it instead of overlapping the back button on narrow screens. */
#AnnotateBoundingBoxHeader ion-title {
  min-width: 0;
}

#AnnotateBoundingBoxHeader ion-title.ios {
  padding-inline: 6.5rem;
}

@media (max-width: 480px) {
  #AnnotateBoundingBoxHeader ion-title.ios {
    padding-inline: 3rem;
  }
  #AnnotateBoundingBoxHeader ion-button.ios-only span {
    display: none;
  }
}

#bounding_box_canvas {
  width: calc(100% - 1rem);
  height: 400px;
  outline: 1px solid red;
  margin: 0.5rem;
  background: #f8f8f8;
}

#gesture_info {
  white-space: pre-wrap;
  font-family: monospace;
}

#editorContainer {
  position: relative;
  display: flex;
  flex-direction: column;
  height: 100%;
  min-height: 0;
  background: #eef1f5;
}
#minimap-panel {
  flex: 0 0 25%;
  min-height: 0;
  display: flex;
  flex-direction: column;
  background: #f8f9fb;
  border-bottom: 1px solid #d7dce2;
}
#minimap-panel.size-large {
  flex-basis: 40%;
}
#minimap-panel.collapsed {
  flex: 0 0 auto;
  border-bottom: none;
}
#minimap-panel.collapsed #minimap-size-btn {
  display: none;
}
#minimap-bar {
  position: relative;
  flex: 0 0 auto;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.25rem;
  height: 1.6rem;
  box-sizing: border-box;
  padding: 0 0.25rem;
}
#minimap-label {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
  font-size: 0.7rem;
  line-height: 1rem;
  font-weight: 600;
  color: #555;
  white-space: nowrap;
  pointer-events: none;
}
#minimap-toggle-btn {
  flex: 0 0 auto;
  width: 4.25rem;
  justify-content: center;
  margin-left: auto;
}
.minimap-bar-btn {
  display: inline-flex;
  align-items: center;
  gap: 0.2rem;
  border: none;
  background: transparent;
  color: #555;
  font-size: 0.7rem;
  line-height: 1rem;
  padding: 0.15rem 0.4rem;
  border-radius: 0.25rem;
  cursor: pointer;
}
.minimap-bar-btn ion-icon {
  font-size: 0.85rem;
}
#minimap-body {
  flex: 1;
  min-height: 0;
  overflow: hidden;
}
#minimap-panel.collapsed #minimap-body {
  display: none;
}
#minimapCanvas {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  cursor: pointer;
}
#preview-container {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
  background: #eef1f5;
}
#previewCanvas {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: fill;
}
#statusMessage {
  position: absolute;
  left: 50%;
  bottom: 0.5rem;
  transform: translateX(-50%);
  z-index: 30;
  max-width: calc(100% - 1rem);
  padding: 0.45rem 0.85rem;
  border-radius: 0.6rem;
  background: rgba(28, 36, 31, 0.92);
  border: 1px solid rgba(123, 241, 168, 0.55);
  color: #fff;
  font-size: 0.85rem;
  line-height: 1.3;
  text-align: center;
  box-shadow: 0 2px 10px rgba(0, 0, 0, 0.25);
  pointer-events: none;
  display: none;
}
#statusMessage.visible {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
}
#statusMessage::before {
  content: '✓';
  color: #7bf1a8;
  font-weight: 700;
}
#bounding-box-select {
  position: absolute;
  top: 8px;
  left: 8px;
  z-index: 10;
  background: rgba(255, 255, 255, 0.6);
  border-radius: 8px;
  padding: 5px;
  max-height: 30px;
  min-width: 100px;
  max-width: 280px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

/* Override Ionic's default ion-select styles */
#bounding-box-select ion-select {
  height: 20px !important;
  min-height: 20px !important;
  max-height: 20px !important;
  padding: 0 !important;
  font-size: 12px !important;
  --min-width: 200px;
  --max-width: 280px;
}

/* Ensure popover options have enough width */
ion-popover.select-popover {
  --min-width: 260px !important;
  --max-width: 420px !important;
}

ion-popover.select-popover ion-radio-group ion-item {
  --min-height: 32px;
  font-size: 12px;
  overflow: visible !important;
}

ion-popover.select-popover ion-radio-group ion-item ion-label {
  white-space: nowrap;
  overflow: visible !important;
  text-overflow: ellipsis;
}

#bounding-box-select ion-select.select-expanded,
#bounding-box-select ion-select.select-label-placement-start,
#bounding-box-select ion-select.has-placeholder,
#bounding-box-select ion-select.ion-focusable,
#bounding-box-select ion-select.select-ltr {
  height: 20px !important;
  min-height: 20px !important;
  max-height: 20px !important;
  line-height: 20px !important;
}

#cancel-edit-button {
  position: absolute;
  top: 2.75rem;
  right: 8px;
  z-index: 10;
  width: 25px;
  height: 25px;
  background: #dc3545;
  border: none;
  border-radius: 50%;
  color: white;
  cursor: pointer;
  display: none;
  align-items: center;
  justify-content: center;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.3);
  transition: all 0.2s ease;
}

#cancel-edit-button:hover {
  background: #c82333;
  transform: scale(1.1);
}

#cancel-edit-button:active {
  transform: scale(0.95);
}

#cancel-edit-button ion-icon {
  font-size: 18px;
}

#canvas-mode-toggle {
  position: absolute;
  top: 8px;
  right: 8px;
  z-index: 10;
  display: flex;
  background: rgba(255, 255, 255, 0.6);
  border-radius: 8px;
  padding: 3px;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

#canvas-mode-toggle button {
  border: none;
  background: transparent;
  color: #333;
  font-size: 12px;
  padding: 4px 10px;
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}

#canvas-mode-toggle button.active {
  background: #3880ff;
  color: #fff;
}

/* In fit-bounding-box mode, the canvas pixel size matches the camera view's
   aspect ratio. Use object-fit:contain so the canvas is displayed without
   distortion, preserving the correct proportions of the bounding box. */
#editorContainer.fit-bounding-box #previewCanvas {
  width: 100%;
  height: 100%;
  object-fit: contain;
}

/* Disable browser-native touch gestures (page scroll / pinch-zoom of the
   page) on the preview canvas so two-finger pinch is always handled by the
   drag-ui touch handlers instead of being hijacked by the browser. */
#previewCanvas {
  touch-action: none;
}

@media (max-width: 480px) {
  #AnnotateBoundingBox ion-item {
    --min-height: 2.25rem;
    --padding-start: 0.5rem;
    --padding-end: 0.5rem;
  }
}

/* Button rows: use a smaller gap on small screens so all buttons stay visible */
.bbox-button-row {
  display: flex;
  justify-content: space-between;
  gap: 1rem;
}

.bbox-button-row ion-button {
  height: 2.75rem;
  --padding-start: 0.5rem;
  --padding-end: 0.5rem;
}

.bbox-button-row ion-button ion-icon {
  font-size: 1.5rem;
}

@media (max-width: 480px) {
  .bbox-button-row {
    gap: 0.2rem;
  }
  .bbox-button-row ion-button {
    --padding-start: 4px;
    --padding-end: 4px;
    font-size: 12px;
  }
}

`)

let script = Script(/* js */ `
// Create a thumbnail canvas for a bounding box cropped from the original image.
// box: { x, y, width, height } in normalized [0,1] units (center-based).
// scale: pixels per original image pixel (uniform for all boxes in the popover).
function createBoundingBoxThumbnail(box, scale) {
  try {
    const img = document.getElementById('label_image')
    if (!img || !img.naturalWidth || !img.naturalHeight) return null

    // Convert normalized center-based box into pixel-based source rect
    const imgW = img.naturalWidth
    const imgH = img.naturalHeight
    const srcW = Math.max(1, Math.round(box.width * imgW))
    const srcH = Math.max(1, Math.round(box.height * imgH))
    const srcX = Math.round(box.x * imgW - srcW / 2)
    const srcY = Math.round(box.y * imgH - srcH / 2)

    // Clamp source rect within image bounds
    const clampedSrcX = Math.max(0, Math.min(srcX, imgW - 1))
    const clampedSrcY = Math.max(0, Math.min(srcY, imgH - 1))
    const clampedSrcW = Math.max(1, Math.min(srcW, imgW - clampedSrcX))
    const clampedSrcH = Math.max(1, Math.min(srcH, imgH - clampedSrcY))

    // Destination (thumbnail) size using uniform scale (preserves relative sizes across boxes)
    const dstW = Math.max(1, Math.round(clampedSrcW * scale))
    const dstH = Math.max(1, Math.round(clampedSrcH * scale))

    const canvas = document.createElement('canvas')
    canvas.width = dstW
    canvas.height = dstH
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    ctx.imageSmoothingEnabled = true
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(
      img,
      clampedSrcX,
      clampedSrcY,
      clampedSrcW,
      clampedSrcH,
      0,
      0,
      dstW,
      dstH,
    )

    return canvas
  } catch (e) {
    console.error('createBoundingBoxThumbnail error:', e)
    return null
  }
}

// Helper function to wait for WebSocket to be ready.
// NOTE: checking typeof emit === 'function' is not enough — emit is defined
// as soon as the client bundle loads, but the socket may still be CONNECTING,
// and ws.send() throws InvalidStateError in that state. Also wait for the
// socket to be OPEN.
async function waitForWebSocket(maxAttempts = 50) {
  let attempts = 0
  function isReady() {
    if (typeof emit !== 'function') return false
    let ws = window.__ws
    // when the socket handle is not exposed, fall back to emit-only check
    if (!ws) return true
    return ws.readyState === 1 // WebSocket.OPEN
  }
  while (!isReady() && attempts < maxAttempts) {
    await new Promise(resolve => setTimeout(resolve, 100))
    attempts++
  }
  if (!isReady()) {
    console.error('WebSocket not ready after timeout')
    return false
  }
  return true
}

// Displays the next image for annotation based on selected label
async function showImage() {
  const labelId = label_select.value
  if (!labelId) {
    console.error('No label_id selected')
    return
  }
  const projectId = getProjectId()
  const params = new URLSearchParams(window.location.search)
  const imageId = params.get('image')
  console.log('showImage called with label_id:', labelId, 'project_id:', projectId, 'image_id:', imageId)
  
  // Wait for WebSocket to be ready
  if (!(await waitForWebSocket())) {
    console.error('showImage: WebSocket not ready')
    return
  }
  
  let payload = {
    label_id: labelId,
    project_id: projectId,
  }
  if (imageId) {
    payload.image_id = parseInt(imageId)
  }
  emit('/annotate-bounding-box/showImage', payload)
}

// Function to fetch bounding boxes from server
async function fetchBoundingBoxes(image_id, label_id) {
  try {
    console.log('fetchBoundingBoxes: Fetching for image_id:', image_id, 'label_id:', label_id)
    
    // Clear previous data to ensure fresh fetch
    window.boundingBoxesData = null
    
    // Wait for WebSocket to be ready
    if (!(await waitForWebSocket())) {
      console.error('fetchBoundingBoxes: WebSocket not ready')
      return []
    }
    
    // Send request via WebSocket
    emit('/annotate-bounding-box/getBoundingBoxes', { image_id, label_id, project_id: getProjectId() })
    
    // Wait for response (poll for data)
    let attempts = 0
    const maxAttempts = 50 // 5 seconds max wait
    while (!window.boundingBoxesData && attempts < maxAttempts) {
      await new Promise(resolve => setTimeout(resolve, 100))
      attempts++
    }
    
    if (window.boundingBoxesData) {
      console.log('fetchBoundingBoxes: Received', window.boundingBoxesData.length, 'boxes')
      return window.boundingBoxesData
    } else {
      console.error('fetchBoundingBoxes: Timeout waiting for response')
      return []
    }
  } catch (error) {
    console.error('fetchBoundingBoxes: Error:', error)
    return []
  }
}

// Submits an image annotation and updates the UI with new count
async function addBoundingBox() {
  let image = document.getElementById('label_image')
  let image_id = image.dataset.imageId
  let label_id = document.getElementById('label_select').value
  
  console.log('addBoundingBox: image_id =', image_id, 'type:', typeof image_id)
  console.log('addBoundingBox: label_id =', label_id, 'type:', typeof label_id)
  console.log('addBoundingBox: camera =', window.camera)
  console.log('addBoundingBox: editMode =', window._editMode)
  
  // Validate data before sending
  if (!image_id || image_id === 'undefined' || image_id === 'null') {
    console.error('addBoundingBox: Invalid image_id:', image_id)
    return
  }
  
  if (!label_id || label_id === 'undefined' || label_id === 'null') {
    console.error('addBoundingBox: Invalid label_id:', label_id)
    return
  }
  
  // Convert to numbers
  image_id = parseInt(image_id)
  label_id = parseInt(label_id)
  
  console.log('addBoundingBox: Converted image_id =', image_id, 'type:', typeof image_id)
  console.log('addBoundingBox: Converted label_id =', label_id, 'type:', typeof label_id)
  
  // Get current camera position from drag-ui
  if (typeof window.camera !== 'undefined') {
    // Debug: Check if this is the same camera object
    console.log('addBoundingBox: Window camera reference:', window.camera)
    
    // Try to get the actual camera state from the drag-ui module
    let currentCamera = window.camera
    
    // If we have access to the drag-ui's internal camera, use that instead
    if (typeof setupDragUI === 'function' && window._dragUICamera) {
      currentCamera = window._dragUICamera
      console.log('addBoundingBox: Using drag-ui internal camera:', currentCamera)
    }
    
    // Try to get the most up-to-date camera state using the getCurrentCamera function
    if (typeof getCurrentCamera === 'function') {
      currentCamera = getCurrentCamera()
      console.log('addBoundingBox: Using getCurrentCamera():', currentCamera)
    }
    
    // Force a render to ensure camera state is up to date
    if (typeof render === 'function') {
      render()
    }
    
    // Get the most up-to-date camera values by directly accessing the camera object
    // that's being used by the drag-ui module
    let data = {
      image_id: image_id,
      label_id: label_id,
      project_id: getProjectId(),
      x: currentCamera.x,
      y: currentCamera.y,
      width: currentCamera.width,
      height: currentCamera.height,
      rotate: currentCamera.rotate
    }
    
    console.log('addBoundingBox: Camera object:', currentCamera)
    console.log('addBoundingBox: Sending data:', data)
    
    // Wait for WebSocket to be ready
    if (!(await waitForWebSocket())) {
      console.error('addBoundingBox: WebSocket not ready')
      return
    }
    
    // Check if we're in edit mode
    if (window._editMode && window._editingBoundingBox) {
      // Update existing bounding box
      data.box_id = window._editingBoundingBox.id
      // If the view was only opened (including context padding for tiny
      // boxes) and not panned/zoomed, keep the original box bounds.
      let initial = window._editInitialCamera
      if (
        initial &&
        Math.abs(currentCamera.x - initial.x) < 1e-6 &&
        Math.abs(currentCamera.y - initial.y) < 1e-6 &&
        Math.abs(currentCamera.width - initial.width) < 1e-6 &&
        Math.abs(currentCamera.height - initial.height) < 1e-6
      ) {
        data.x = window._editingBoundingBox.x
        data.y = window._editingBoundingBox.y
        data.width = window._editingBoundingBox.width
        data.height = window._editingBoundingBox.height
      }
      console.log('addBoundingBox: Updating existing box with ID:', data.box_id)
      emit('/annotate-bounding-box/updateBoundingBox', data)
      
      // Exit edit mode after saving
      exitEditMode()
    } else {
      // Add new bounding box
      console.log('addBoundingBox: Adding new bounding box')
      emit('/annotate-bounding-box/addBoundingBox', data)
    }
  } else {
    console.error('Camera not initialized')
  }
}

function draw_image() {
  let width = viewport.width * label_image.naturalWidth
  let height = viewport.height * label_image.naturalHeight
  let x = viewport.x * label_image.naturalWidth
  let y = viewport.y * label_image.naturalHeight
  let left = x - width / 2
  let top = y - height / 2
  context.drawImage(
    label_image,
    /* source */
    left,
    top,
    width,
    height,
    /* destination */
    0, 0, canvas.width, canvas.height,
  )
}
// Check if last_time is already declared to prevent re-declaration errors
if (typeof window.last_time === 'undefined') {
  window.last_time = 0
}
async function setupEditorUI() {
  console.log('setupEditorUI called')
  
  // Get DOM elements
  let label_image = document.getElementById('label_image')
  let minimapCanvas = document.getElementById('minimapCanvas')
  let previewCanvas = document.getElementById('previewCanvas')
  
  // Clear any existing touch listeners to prevent conflicts
  if (previewCanvas._dragUiListenersAttached) {
    console.log('setupEditorUI: Removing existing listeners before re-initializing')
    // Remove existing listeners by cloning the element
    let newCanvas = previewCanvas.cloneNode(true)
    previewCanvas.parentNode.replaceChild(newCanvas, previewCanvas)
    // Update reference to the new canvas
    previewCanvas = document.getElementById('previewCanvas')
  }
  
  // Clear selected bounding box when re-initializing
  window.selectedBoundingBoxId = undefined
  if (typeof window.updateDeleteButton === 'function') {
    window.updateDeleteButton()
  }
  
  // Initialize cancel edit button visibility
  if (typeof window.updateCancelEditButtonVisibility === 'function') {
    window.updateCancelEditButtonVisibility()
  }
  
  // Get bounding boxes from database
  let image_id = parseInt(label_image.dataset.imageId)
  let label_id = parseInt(document.getElementById('label_select').value)
  let bounding_boxes = []
  
  if (image_id && label_id) {
    console.log('setupEditorUI: Fetching bounding boxes for image_id:', image_id, 'label_id:', label_id)
    // Fetch existing bounding boxes from database using client-side function
    bounding_boxes = await fetchBoundingBoxes(image_id, label_id)
    console.log('setupEditorUI: Found', bounding_boxes.length, 'bounding boxes')
    
    // Check if currently selected bounding box still exists
    if (window.selectedBoundingBoxId != null) {
      const selectedExists = bounding_boxes.find(box => box.id === window.selectedBoundingBoxId)
      if (!selectedExists) {
        console.log('setupEditorUI: Selected bounding box no longer exists, clearing selection')
        window.selectedBoundingBoxId = undefined
        if (typeof window.updateDeleteButton === 'function') {
          window.updateDeleteButton()
        }
      }
    }
  }

  // Detect whether the image (or label) changed since the last setup. Only
  // reset the camera when switching to a different image/label; when
  // refreshing the same image (e.g. after adding/updating/deleting a
  // bounding box) the current camera view is preserved below, so the user
  // is not jumped back to the first bounding box after every add.
  let setup_key = image_id + ':' + label_id
  let imageChanged = window._lastSetupKey !== setup_key
  window._lastSetupKey = setup_key

  // Preserve the current camera when refreshing the same image so the user
  // keeps their zoom/pan position (e.g. while adding multiple boxes).
  let savedCamera = !imageChanged && window.camera ? { ...window.camera } : null

  setupDragUI({
    image: label_image,
    minimap_canvas: minimapCanvas,
    preview_canvas: previewCanvas,

    bounding_boxes: bounding_boxes,
    resetCamera: imageChanged,
  })

  if (savedCamera) {
    // Restore the camera in-place: Object.assign keeps the same object
    // identity that drag-ui's event listeners captured in their closure.
    Object.assign(window.camera, savedCamera)
    window.selectedBoundingBoxId = undefined
    // Recompute the preview canvas from the restored camera without locking
    // back onto a bounding box (resizeCanvas defaults to lockToBox: true,
    // which would snap the camera to the first box again).
    if (typeof window.resizePreviewToCamera === 'function') {
      window.resizePreviewToCamera()
    } else if (typeof window.render === 'function') {
      window.render()
    }
  }

  // Camera reset only happens when the image/label changed
  // (resetCamera: imageChanged); same-image refreshes restore the saved
  // camera above instead.
  console.log('setupEditorUI: setupDragUI done, imageChanged:', imageChanged)
  
  // Set up periodic update of delete button state
  if (!window._deleteButtonUpdateInterval) {
    window._deleteButtonUpdateInterval = setInterval(updateDeleteButton, 500)
  }
  
  // When navigating from the review page, automatically enter edit mode
  // for the first (top) bounding box so the user can start editing immediately.
  // Reset the auto-edit trigger when the image changes so it fires for
  // every new image navigated from the review page (SPA navigation does
  // not reload the page, so window._autoEditTriggered would otherwise
  // stay true from a previous visit and skip auto-edit).
  let current_image_id = label_image.dataset.imageId
  if (current_image_id && window._autoEditImageId !== current_image_id) {
    window._autoEditImageId = current_image_id
    window._autoEditTriggered = false
  }
  if (isFromReview() && bounding_boxes.length > 0 && !window._autoEditTriggered) {
    window._autoEditTriggered = true
    let firstBox = bounding_boxes[0]
    console.log('setupEditorUI: from review, auto-entering edit mode for first box:', firstBox)
    // Use setTimeout to ensure the drag UI and render are fully initialized
    setTimeout(() => {
      if (typeof window.enterEditMode === 'function') {
        window.enterEditMode(firstBox)
      }
    }, 100)
  }
  
  // Update bounding box select options
  updateBoundingBoxSelect(bounding_boxes)

  // Set initial canvas mode toggle active state
  const currentMode = window._canvasMode || 'fitBoundingBox'
  document.querySelectorAll('#canvas-mode-toggle button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === currentMode)
  })

  // Apply the initial fit-bounding-box display class
  const container = document.getElementById('editorContainer')
  if (container) {
    container.classList.toggle(
      'fit-bounding-box',
      currentMode === 'fitBoundingBox',
    )
  }
}

// Function to update bounding box select dropdown options
function updateBoundingBoxSelect(boundingBoxes) {
  console.log('updateBoundingBoxSelect: Updating with', boundingBoxes.length, 'bounding boxes')
  
  let select = document.getElementById('bounding_box_select')
  if (!select) {
    console.error('updateBoundingBoxSelect: bounding_box_select not found')
    return
  }
  
  // Clear existing options
  select.innerHTML = ''
  
  if (boundingBoxes.length === 0) {
    // Add placeholder option when no bounding boxes
    let option = document.createElement('ion-select-option')
    option.value = ''
    option.disabled = true
    option.textContent = 'No bounding boxes'
    select.appendChild(option)
  } else {
    // Add option for each bounding box with coordinates
    boundingBoxes.forEach((box, index) => {
      let option = document.createElement('ion-select-option')
      option.value = box.id
      
      // Format coordinates to show position only
      let coords = ''
      if (box.x !== undefined && box.y !== undefined) {
        // Round coordinates to 2 decimal places for better readability
        let x = Math.round(box.x * 100) / 100
        let y = Math.round(box.y * 100) / 100
        coords = ' (' + x + ',' + y + ')'
      }
      
      // Add sequence number before ID
      let sequenceNumber = index + 1
      option.textContent = sequenceNumber + '. ID:' + box.id + coords
      select.appendChild(option)
    })
  }
  
  // Force ion-select to update
  if (select.forceUpdate) {
    select.forceUpdate()
  }
}

// Function to update the bounding box select value to match the selected box
function updateBoundingBoxSelectValue(boxId) {
  console.log('updateBoundingBoxSelectValue: Setting select value to:', boxId)
  
  let select = document.getElementById('bounding_box_select')
  if (!select) {
    console.error('updateBoundingBoxSelectValue: bounding_box_select not found')
    return
  }
  
  // Set the value of the ion-select
  // Suppress change handling while setting programmatically to avoid recursion
  window._suppressBoundingBoxSelectChange = true
  select.value = boxId
  
  // Trigger a manual update to ensure the UI reflects the change
  if (select.forceUpdate) {
    select.forceUpdate()
  }
  
  // Re-enable change handling on next tick
  setTimeout(() => { window._suppressBoundingBoxSelectChange = false }, 0)
  
}

// Function to handle bounding box selection
function selectBoundingBox(event) {
  console.log('selectBoundingBox called with event:', event);
  
  let selectedBoxId = parseInt(event.detail.value)
  console.log('selectBoundingBox: Selected box ID:', selectedBoxId, 'type:', typeof selectedBoxId)
  
  if (!selectedBoxId || !window.boundingBoxesData) {
    console.log('selectBoundingBox: No valid selection or no bounding box data')
    console.log('- selectedBoxId:', selectedBoxId)
    console.log('- window.boundingBoxesData:', window.boundingBoxesData)
    return
  }
  
  console.log('selectBoundingBox: Available bounding boxes:', window.boundingBoxesData)
  
  // Find the selected bounding box
  let selectedBox = window.boundingBoxesData.find(box => box.id === selectedBoxId)
  if (!selectedBox) {
    console.error('selectBoundingBox: Selected box not found in data')
    console.error('- Looking for ID:', selectedBoxId)
    console.error('- Available IDs:', window.boundingBoxesData.map(box => box.id))
    return
  }
  
  console.log('selectBoundingBox: Found box:', selectedBox)
  
  // Enter edit mode immediately for the selected bounding box
  if (typeof window.enterEditMode === 'function') {
    console.log('selectBoundingBox: Entering edit mode for selected box')
    window.enterEditMode(selectedBox)
  } else {
    console.error('selectBoundingBox: enterEditMode function not available')
    
    // Fallback: manually set the state
    window._editMode = true
    window._editingBoundingBox = { ...selectedBox }
    window.selectedBoundingBoxId = selectedBoxId
    
    console.log('selectBoundingBox: Manually set edit mode state')
    
    // Update camera position to focus on the selected bounding box
    if (window.camera) {
      console.log('selectBoundingBox: Updating camera from:', window.camera)
      window.camera.x = selectedBox.x
      window.camera.y = selectedBox.y
      window.camera.width = selectedBox.width
      window.camera.height = selectedBox.height
      window.camera.rotate = selectedBox.rotate
      window.camera.rotate_angle = selectedBox.rotate_angle || (selectedBox.rotate * 2 * Math.PI)
      
      console.log('selectBoundingBox: Updated camera to:', window.camera)
      
      // Force render to show the camera change
      if (typeof window.render === 'function') {
        console.log('selectBoundingBox: Calling render function')
        window.render()
      } else {
        console.error('selectBoundingBox: render function not available')
      }
    } else {
      console.error('selectBoundingBox: window.camera not available')
    }
    
    // Update add button to show save mode
    if (typeof window.updateAddButton === 'function') {
      window.updateAddButton()
    }
  }
  
  // Update delete button state
  if (typeof window.updateDeleteButton === 'function') {
    window.updateDeleteButton()
  }
}

function updateSelectOptionText(selector, text) {
  let option = document.querySelector(selector)
  if (option) {
    console.log('Updating option text:', selector, text)
    option.textContent = text
    let ionSelect = document.querySelector('ion-select#label_select')
    if (ionSelect) {
      ionSelect.forceUpdate?.()
      console.log('Triggered ion-select update and ionChange event')
    } else {
      console.error('ion-select#label_select not found')
    }
  } else {
    console.error('Option not found:', selector)
  }
}

// Add event listener for ion-select changes
// Only add the event listener once to prevent duplicates
if (!window._ionChangeListenerAdded) {
  document.addEventListener('ionChange', async function(event) {
    if (event.target.id !== 'label_select') {
      return;
    }
    const label_id = parseInt(event.target.value);
    if (!label_id) {
      console.error('No label_id selected');
      return;
    }
    
    // Immediately clear data-image-id when switching labels
    let image = document.getElementById('label_image')
    if (image) {
      image.dataset.imageId = ''
    }
    
    // Clear previous bounding box data when switching labels
    window.boundingBoxesData = null
    console.log('Cleared bounding box data for new label')
    
    // Wait for WebSocket to be ready
    if (!(await waitForWebSocket())) {
      console.error('ionChange: WebSocket not ready')
      return
    }
    
    emit('/annotate-bounding-box/showImage', { label_id, project_id: getProjectId() });
  });
  window._ionChangeListenerAdded = true;
}

// Marks conflicting label options as disabled so the user can see which labels
// cannot be combined with the current one. window.labelConflicts is injected by
// the server as { label_id: [conflicting ids] }.
function applyLabelConflicts() {
  var conflicts = window.labelConflicts || {}
  var select = document.getElementById('label_select')
  if (!select) return
  var current = select.value
  var conflicting = conflicts[current] || []
  var options = select.querySelectorAll('ion-select-option')
  for (var i = 0; i < options.length; i++) {
    var option = options[i]
    var isConflicting = conflicting.indexOf(option.value) !== -1
    option.disabled = isConflicting
    option.classList.toggle('conflicting-label', isConflicting)
  }
}

// Re-applies conflict marks whenever the label select is (re)rendered
function initLabelConflicts() {
  applyLabelConflicts()
  var select = document.getElementById('label_select')
  if (select && !select.__conflictBound) {
    select.__conflictBound = true
    select.addEventListener('ionChange', applyLabelConflicts)
  }
}

// Add event listener for bounding box select changes
if (!window._boundingBoxSelectListenerAdded) {
  document.addEventListener('ionChange', function(event) {
    if (event.target.id === 'bounding_box_select') {
      if (window._suppressBoundingBoxSelectChange) {
        console.log('Bounding box select change suppressed (programmatic set).')
        return
      }
      console.log('Bounding box select changed:', event.detail.value);
      selectBoundingBox(event);
    }
  });
  window._boundingBoxSelectListenerAdded = true;
}

// Enhance the ion-select popover by injecting thumbnails next to each option
function enhanceBoundingBoxPopoverWithThumbnails() {
  try {
    const popover = document.querySelector('ion-popover.select-popover')
    if (!popover) {
      // Not our select popover
      return
    }

    // Locate list items within the popover
    const items = popover.querySelectorAll('ion-radio-group ion-item')
    if (!items || items.length === 0) {
      console.log('enhancePopover: no items found')
      return
    }

    // Use current bounding boxes data for thumbnails
    const boxes = Array.isArray(window.boundingBoxesData) ? window.boundingBoxesData : []
    if (boxes.length === 0) {
      console.log('enhancePopover: no boundingBoxesData to render thumbnails')
    }

    // Compute a uniform scale so thumbnails fit within both height and width caps
    const imgEl = document.getElementById('label_image')
    const imgW = imgEl?.naturalWidth || 0
    const imgH = imgEl?.naturalHeight || 0
    let maxBoxPixelHeight = 0
    let maxBoxPixelWidth = 0
    for (const b of boxes) {
      if (b && typeof b.height === 'number' && typeof b.width === 'number') {
        const h = Math.abs(b.height * imgH)
        const w = Math.abs(b.width * imgW)
        if (h > maxBoxPixelHeight) maxBoxPixelHeight = h
        if (w > maxBoxPixelWidth) maxBoxPixelWidth = w
      }
    }
  // 50% larger thumbnails
  const targetMaxThumbHeight = 48 // px (was 32)
  const targetMaxThumbWidth = 210 // px (was 140), to avoid clipping in popover
    const heightScale = maxBoxPixelHeight > 0 ? (targetMaxThumbHeight / maxBoxPixelHeight) : Infinity
    const widthScale = maxBoxPixelWidth > 0 ? (targetMaxThumbWidth / maxBoxPixelWidth) : Infinity
    let scale = Math.min(heightScale, widthScale)
    if (!isFinite(scale) || scale <= 0) scale = 0.03

    // For safety, only render up to the min count
    const count = Math.min(items.length, boxes.length)
    for (let i = 0; i < count; i++) {
      const item = items[i]
      const box = boxes[i]

      // Skip if already enhanced
      if (item.getAttribute('data-has-thumb') === '1') continue

      const label = item.querySelector('ion-label')
      // Generate thumbnail
      const thumbCanvas = (box && box.width != null && box.height != null) ? createBoundingBoxThumbnail(box, scale) : null
      if (!thumbCanvas) {
        item.setAttribute('data-has-thumb', '1')
        continue
      }

      // Convert to image
      const img = new Image()
      img.src = thumbCanvas.toDataURL('image/png')
  img.style.cssText = 'height:auto;width:auto;max-width:240px;margin-left:8px;vertical-align:middle;border:1px solid #ccc;border-radius:2px;display:inline-block;image-rendering:auto;'

      // Append image next to the label content
      // Prefer to append inside label; fallback to item if label not found
      if (label) {
        // Use a container span to keep text + image on one line
        // Preserve existing text but arrange with a small gap to the thumbnail
        const wrapper = document.createElement('span')
        wrapper.style.display = 'inline-flex'
        wrapper.style.alignItems = 'center'
        wrapper.style.gap = '8px'

        const textNode = document.createElement('span')
        textNode.textContent = label.textContent || ''
        wrapper.appendChild(textNode)
        wrapper.appendChild(img)

        // Replace label content
        label.innerHTML = ''
        label.appendChild(wrapper)
      } else {
        item.appendChild(img)
      }

      item.setAttribute('data-has-thumb', '1')
    }

    console.log('enhancePopover: injected thumbnails into', count, 'items')
  } catch (err) {
    console.error('enhancePopover error:', err)
  }
}

// Listen for popover presentation to enhance options with thumbnails
if (!window._popoverEnhancerAdded) {
  window.addEventListener('ionPopoverDidPresent', () => {
    // Defer slightly to ensure DOM is ready
    setTimeout(() => enhanceBoundingBoxPopoverWithThumbnails(), 10)
  })
  window._popoverEnhancerAdded = true
}

// Function to update delete button state based on selection
function updateDeleteButton() {
  const deleteBtn = document.getElementById('delete-bounding-box-btn')
  const hasSelection = window.selectedBoundingBoxId != null

  // Double check: if we have a selected ID, verify it exists in current data
  if (hasSelection && window.boundingBoxesData) {
    const selectedExists = window.boundingBoxesData.find(box => box.id === window.selectedBoundingBoxId)
    if (!selectedExists) {
      console.log('updateDeleteButton: Selected box does not exist in current data, clearing selection')
      window.selectedBoundingBoxId = undefined
      // Re-call this function with corrected state
      updateDeleteButton()
      return
    }
  }
  
  if (deleteBtn) {
    const actualHasSelection = window.selectedBoundingBoxId != null
    deleteBtn.disabled = !actualHasSelection
    if (actualHasSelection) {
      deleteBtn.style.opacity = '1'
      deleteBtn.style.cursor = 'pointer'
    } else {
      deleteBtn.style.opacity = '0.5'
      deleteBtn.style.cursor = 'not-allowed'
    }
  }
}

// Function to delete the selected bounding box
async function deleteBoundingBox() {
  console.log('deleteBoundingBox called, selectedBoundingBoxId =', window.selectedBoundingBoxId)
  
  if (!window.selectedBoundingBoxId) {
    console.error('No bounding box selected for deletion')
    alert('Please select a bounding box first by clicking on it')
    return
  }
  
  let image = document.getElementById('label_image')
  let image_id = image.dataset.imageId
  let label_id = document.getElementById('label_select').value
  
  console.log('deleteBoundingBox: box_id =', window.selectedBoundingBoxId)
  console.log('deleteBoundingBox: image_id =', image_id, 'label_id =', label_id)
  
  // Validate data before sending
  if (!image_id || image_id === 'undefined' || image_id === 'null') {
    console.error('deleteBoundingBox: Invalid image_id:', image_id)
    return
  }
  
  if (!label_id || label_id === 'undefined' || label_id === 'null') {
    console.error('deleteBoundingBox: Invalid label_id:', label_id)
    return
  }
  
  // Convert to numbers
  image_id = parseInt(image_id)
  label_id = parseInt(label_id)
  
  let data = {
    box_id: window.selectedBoundingBoxId,
    image_id: image_id,
    label_id: label_id,
    project_id: getProjectId()
  }
  
  console.log('deleteBoundingBox: Sending data:', data)
  
  // Clear selection immediately before sending request
  window.selectedBoundingBoxId = undefined
  
  // Exit edit mode since the selected bounding box is being deleted
  if (typeof window.exitEditMode === 'function') {
    window.exitEditMode()
  }
  
  if (typeof window.updateDeleteButton === 'function') {
    window.updateDeleteButton()
  }
  
  // Wait for WebSocket to be ready
  if (!(await waitForWebSocket())) {
    console.error('deleteBoundingBox: WebSocket not ready')
    return
  }
  
  emit('/annotate-bounding-box/deleteBoundingBox', data)
}

// Function to submit all bounding boxes for current image
async function submitBoundingBoxes() {
  let image = document.getElementById('label_image')
  let image_id = image.dataset.imageId
  let label_id = document.getElementById('label_select').value
  
  console.log('submitBoundingBoxes: image_id =', image_id, 'label_id =', label_id)
  
  // Validate data
  if (!image_id || image_id === 'undefined' || image_id === 'null') {
    console.error('submitBoundingBoxes: Invalid image_id:', image_id)
    return
  }
  
  if (!label_id || label_id === 'undefined' || label_id === 'null') {
    console.error('submitBoundingBoxes: Invalid label_id:', label_id)
    return
  }
  
  // Get current bounding boxes count
  const currentBoundingBoxes = window.boundingBoxesData || []
  const totalBoxes = currentBoundingBoxes.length
  
  // Show confirmation dialog using showConfirm
  let message = 
    (totalBoxes > 0
      ? 'Are you sure you want to submit {count} bounding box(es) for this image?'
      : 'Are you sure you want to submit this image without any bounding boxes?')
    .replace('{count}', totalBoxes)
  
  let ans = await showConfirm({
    title: message,
    confirmButtonText: 'Yes, Submit',
    cancelButtonText: 'Cancel',
  })
  
  if (!ans) {
    console.log('submitBoundingBoxes: User cancelled submission')
    return
  }
  
  // Wait for WebSocket to be ready
  if (!(await waitForWebSocket())) {
    console.error('submitBoundingBoxes: WebSocket not ready')
    return
  }
  
  const data = {
    image_id: parseInt(image_id),
    label_id: parseInt(label_id),
    project_id: getProjectId()
  }
  if (isFromReview()) {
    data.from = 'review'
  }
  
  console.log('submitBoundingBoxes: Submitting data:', data)
  emit('/annotate-bounding-box/submitBoundingBox', data)
}

function undoBoundingBoxSubmission() {
  let label_id = document.getElementById('label_select').value
  if (!label_id) return
  emit('/annotate-bounding-box/undoSubmission', {
    label_id,
    project_id: getProjectId(),
  })
}

// Camera used when entering edit mode. In fitBoundingBox mode the camera is
// the box itself; for a tiny box, show some surrounding context so the
// preview is not a massively upscaled blurry crop. Large boxes stay exact.
function getEditBoxCamera(boundingBox) {
  let camera = {
    x: boundingBox.x,
    y: boundingBox.y,
    width: boundingBox.width,
    height: boundingBox.height,
    rotate: boundingBox.rotate,
    rotate_angle: boundingBox.rotate_angle || boundingBox.rotate * 2 * Math.PI,
  }
  if (window._canvasMode !== 'fitBoundingBox') return camera
  let maxSize = Math.max(camera.width, camera.height)
  let minTinySize = 0.3
  if (maxSize < minTinySize) {
    let minContextSize = 0.4
    let marginFactor = 1.5
    let scale = Math.max(marginFactor, minContextSize / maxSize)
    camera.width = Math.min(1, camera.width * scale)
    camera.height = Math.min(1, camera.height * scale)
    camera.x = Math.min(1 - camera.width / 2, Math.max(camera.width / 2, camera.x))
    camera.y = Math.min(1 - camera.height / 2, Math.max(camera.height / 2, camera.y))
  }
  return camera
}

// Function to enter edit mode for a bounding box
function enterEditMode(boundingBox) {
  console.log('Entering edit mode for bounding box:', boundingBox)
  window._editMode = true
  window._editingBoundingBox = { ...boundingBox } // Copy the bounding box data
  window.selectedBoundingBoxId = boundingBox.id
  
  // Set camera to the bounding box position for editing
  if (window.camera) {
    let view = getEditBoxCamera(boundingBox)
    window.camera.x = view.x
    window.camera.y = view.y
    window.camera.width = view.width
    window.camera.height = view.height
    window.camera.rotate = view.rotate
    window.camera.rotate_angle = view.rotate_angle
    window._editInitialCamera = {
      x: window.camera.x,
      y: window.camera.y,
      width: window.camera.width,
      height: window.camera.height,
      rotate: window.camera.rotate,
    }
  }

  // In fitBoundingBox mode, resize canvas to the selected box view
  // (lockToBox:false keeps the optional context padding around tiny boxes)
  if (window._canvasMode === 'fitBoundingBox') {
    if (typeof window.resizePreviewToCamera === 'function') {
      window.resizePreviewToCamera()
    } else if (typeof window.resizeCanvas === 'function') {
      window.resizeCanvas({ lockToBox: false })
    }
  }
  
  // Update the bounding box select dropdown to match the selected box
  if (typeof window.updateBoundingBoxSelectValue === 'function' && boundingBox.id) {
    window.updateBoundingBoxSelectValue(boundingBox.id)
  }
  
  // Show cancel edit button
  updateCancelEditButtonVisibility()
  
  updateAddButton()
  if (typeof window.render === 'function') {
    window.render()
  }
}

// Function to exit edit mode
function exitEditMode() {
  console.log('Exiting edit mode')
  window._editMode = false
  window._editingBoundingBox = null
  window._editInitialCamera = null
  window.selectedBoundingBoxId = undefined
  
  // Clear the bounding box select value when exiting edit mode
  if (typeof window.updateBoundingBoxSelectValue === 'function') {
    window.updateBoundingBoxSelectValue('')
  }
  
  // Hide cancel edit button
  updateCancelEditButtonVisibility()
  
  updateAddButton()
  if (typeof window.updateDeleteButton === 'function') {
    window.updateDeleteButton()
  }
}

// Function to cancel edit mode (same as exitEditMode but for UI clarity)
function cancelEdit() {
  console.log('Canceling edit mode')
  
  // Reset camera to show full image
  if (window.camera) {
    window.camera.x = 0.5
    window.camera.y = 0.5
    window.camera.width = 1.0
    window.camera.height = 1.0
    window.camera.rotate = 0
    window.camera.rotate_angle = 0
    
    console.log('cancelEdit: Reset camera to full view')
    
    // Force render to show the camera change
    if (typeof window.render === 'function') {
      window.render()
    }
  }
  
  // Exit edit mode
  exitEditMode()
  
  // Restore minimap bounding box state by refreshing the UI
  console.log('cancelEdit: Refreshing bounding boxes to restore minimap state')
  if (typeof window.setupEditorUI === 'function') {
    window.setupEditorUI()
  }
}

// Function to update cancel edit button visibility based on edit mode
function updateCancelEditButtonVisibility() {
  const cancelBtn = document.getElementById('cancel-edit-button')
  if (cancelBtn) {
    if (window._editMode) {
      cancelBtn.style.display = 'flex'
      // console.log('Showing cancel edit button')
    } else {
      cancelBtn.style.display = 'none'
      // console.log('Hiding cancel edit button')
    }
  }
}

// Function to update add button text based on mode
function updateAddButton() {
  const addBtn = document.getElementById('add-bounding-box-btn')
  if (addBtn) {
    if (window._editMode) {
      addBtn.querySelector('ion-icon').setAttribute('name', 'save')
      addBtn.setAttribute('title', 'Save Changes')
    } else {
      addBtn.querySelector('ion-icon').setAttribute('name', 'add')
      addBtn.setAttribute('title', 'Add Bounding Box')
    }
  }
}

// Function to reset zoom to original size
function resetZoom() {
  console.log('resetZoom called')
  
  if (!window.camera) {
    console.error('Camera not initialized')
    return
  }
  
  // Get current camera state
  let camera = window.camera
  console.log('resetZoom: Current camera state:', camera)
  
  // Reset to original size and center position
  camera.width = 1.0
  camera.height = 1.0
  camera.x = 0.5
  camera.y = 0.5
  camera.rotate = 0
  camera.rotate_angle = 0
  
  console.log('resetZoom: Reset camera state:', camera)
  
  // Force immediate re-render (resize preview to follow the zoom in fitBoundingBox mode)
  if (typeof window.resizePreviewToCamera === 'function') {
    window.resizePreviewToCamera()
  } else if (typeof window.render === 'function') {
    window.render()
    console.log('resetZoom: Render function called')
  } else {
    console.error('resetZoom: Render function not available')
  }
  
  // Log the reset operation
  console.log('resetZoom: Image zoom and position reset to original state')
}

function rotateLeft() {
  console.log('rotateLeft called')
  if (!window.camera) {
    console.error('Camera not initialized')
    return
  }
  let camera = window.camera
  camera.rotate = (camera.rotate - 0.05) % 1
  camera.rotate_angle = camera.rotate * 2 * Math.PI
  if (typeof window.render === 'function') {
    window.render()
    console.log('rotateLeft: Render function called')
  }
}

function rotateRight() {
  console.log('rotateRight called')
  if (!window.camera) {
    console.error('Camera not initialized')
    return
  }
  let camera = window.camera
  camera.rotate = (camera.rotate + 0.05) % 1
  camera.rotate_angle = camera.rotate * 2 * Math.PI
  if (typeof window.render === 'function') {
    window.render()
    console.log('rotateRight: Render function called')
  }
}

// --- Continuous rotation (press & hold) ---
// Check if variables are already declared to prevent re-declaration errors
if (typeof window._isRotating === 'undefined') {
  window._isRotating = false
  window._rotateDir = 0 // -1 (left) or +1 (right)
  window._lastRotateTs = 0
  window._rotationSpeedTurnsPerSecond = 0.25 // 0.25 turn = 90° per second
  window._editMode = false // Track if we're in edit mode
  window._editingBoundingBox = null // Store the bounding box being edited
}

function _rotationLoop(ts) {
  if (!window._isRotating) return
  if (!window._lastRotateTs) window._lastRotateTs = ts
  const dt = (ts - window._lastRotateTs) / 1000
  window._lastRotateTs = ts
  if (window.camera) {
    const cam = window.camera
    cam.rotate = (cam.rotate + _rotateDir * _rotationSpeedTurnsPerSecond * dt + 1) % 1
    cam.rotate_angle = cam.rotate * 2 * Math.PI
    if (typeof window.render === 'function') window.render()
  }
  requestAnimationFrame(_rotationLoop)
}

function startRotation(dir) {
  if (!window._isRotating) {
    window._isRotating = true
    window._rotateDir = dir
    window._lastRotateTs = 0
    requestAnimationFrame(_rotationLoop)
  } else {
    window._rotateDir = dir // allow switching direction while holding different button
  }
}

function stopRotation() {
  window._isRotating = false
  window._rotateDir = 0
  window._lastRotateTs = 0
}

// Safety: stop rotation if pointer released outside button or window loses focus
// Only add event listeners once
if (!window._rotationListenersAdded) {
  window.addEventListener('pointerup', stopRotation)
  window.addEventListener('pointercancel', stopRotation)
  window.addEventListener('blur', stopRotation)
  window.addEventListener('visibilitychange', () => { if (document.hidden) stopRotation() })
  window._rotationListenersAdded = true
}

// Function to switch between fit-image and fit-bounding-box canvas modes
function switchCanvasMode(mode) {
  console.log('switchCanvasMode called with mode:', mode)

  if (typeof window.setCanvasMode === 'function') {
    window.setCanvasMode(mode)
  } else {
    console.error('switchCanvasMode: drag-ui setCanvasMode not available')
    return
  }

  // Update toggle button active state
  document.querySelectorAll('#canvas-mode-toggle button').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.mode === mode)
  })

  // Toggle the fit-bounding-box display class on the editor container
  const container = document.getElementById('editorContainer')
  if (container) {
    container.classList.toggle('fit-bounding-box', mode === 'fitBoundingBox')
  }
}

function resizeEditorCanvases() {
  let resize = () => {
    if (typeof window.resizePreviewToCamera === 'function') {
      window.resizePreviewToCamera()
    } else if (typeof window.resizeCanvas === 'function') {
      window.resizeCanvas({ lockToBox: false })
    }
  }
  if (typeof requestAnimationFrame === 'function') {
    requestAnimationFrame(resize)
  } else {
    setTimeout(resize, 0)
  }
}

function updateMinimapControls() {
  let panel = document.getElementById('minimap-panel')
  if (!panel) return
  let sizeBtn = document.getElementById('minimap-size-btn')
  if (sizeBtn) {
    let large = panel.classList.contains('size-large')
    let state = large ? 'large' : 'small'
    let label = sizeBtn.getAttribute('data-label-' + state) || ''
    let title = sizeBtn.getAttribute('data-title-' + state) || label
    sizeBtn.hidden = panel.classList.contains('collapsed')
    sizeBtn.setAttribute('aria-pressed', String(large))
    sizeBtn.setAttribute('aria-label', title)
    sizeBtn.setAttribute('title', title)
    let span = sizeBtn.querySelector('span')
    if (span) span.textContent = label
    let icon = sizeBtn.querySelector('ion-icon')
    if (icon) icon.setAttribute('name', large ? 'contract' : 'expand')
  }
  let toggleBtn = document.getElementById('minimap-toggle-btn')
  if (toggleBtn) {
    let collapsed = panel.classList.contains('collapsed')
    let state = collapsed ? 'collapsed' : 'open'
    let label = toggleBtn.getAttribute('data-label-' + state) || ''
    let title = toggleBtn.getAttribute('data-title-' + state) || label
    toggleBtn.setAttribute('aria-expanded', String(!collapsed))
    toggleBtn.setAttribute('aria-label', title)
    toggleBtn.setAttribute('title', title)
    let span = toggleBtn.querySelector('span')
    if (span) span.textContent = label
    let icon = toggleBtn.querySelector('ion-icon')
    if (icon) icon.setAttribute('name', collapsed ? 'chevron-down' : 'chevron-up')
  }
}

function saveMinimapPreference(panel) {
  try {
    localStorage.setItem(
      'annotate:minimap-collapsed',
      panel.classList.contains('collapsed') ? 'true' : 'false',
    )
    localStorage.setItem(
      'annotate:minimap-size',
      panel.classList.contains('size-large') ? 'large' : 'small',
    )
  } catch (error) {}
}

function restoreMinimapPreference() {
  let panel = document.getElementById('minimap-panel')
  if (!panel) return
  let collapsed = false
  let large = false
  try {
    collapsed = localStorage.getItem('annotate:minimap-collapsed') === 'true'
    large = localStorage.getItem('annotate:minimap-size') === 'large'
  } catch (error) {}
  panel.classList.toggle('collapsed', collapsed)
  panel.classList.toggle('size-large', large)
  updateMinimapControls()
  resizeEditorCanvases()
}

// Left control: toggle the overview minimap between small and large.
function toggleMinimapSize() {
  let panel = document.getElementById('minimap-panel')
  if (!panel) return
  panel.classList.toggle('size-large')
  updateMinimapControls()
  saveMinimapPreference(panel)
  resizeEditorCanvases()
}

// Right control: show/hide the overview minimap body.
function toggleMinimap() {
  let panel = document.getElementById('minimap-panel')
  if (!panel) return
  panel.classList.toggle('collapsed')
  updateMinimapControls()
  saveMinimapPreference(panel)
  resizeEditorCanvases()
}

// Show the user-facing status message as a floating toast and auto-dismiss it.
function initStatusMessageAutoDismiss() {
  let statusMsg = document.getElementById('statusMessage')
  if (!statusMsg || statusMsg._statusObserver) return
  let timer = null
  let refresh = () => {
    let text = statusMsg.textContent.trim()
    statusMsg.classList.toggle('visible', !!text)
    if (timer) {
      clearTimeout(timer)
      timer = null
    }
    if (text) {
      timer = setTimeout(() => {
        statusMsg.innerHTML = ''
        statusMsg.classList.remove('visible')
      }, 4000)
    }
  }
  let observer = new MutationObserver(refresh)
  observer.observe(statusMsg, { childList: true, subtree: true, characterData: true })
  statusMsg._statusObserver = observer
  refresh()
}

window.setupEditorUI = setupEditorUI
window.updateDeleteButton = updateDeleteButton
window.updateBoundingBoxSelect = updateBoundingBoxSelect
window.updateBoundingBoxSelectValue = updateBoundingBoxSelectValue
window.selectBoundingBox = selectBoundingBox
window.cancelEdit = cancelEdit
window.updateCancelEditButtonVisibility = updateCancelEditButtonVisibility
window.switchCanvasMode = switchCanvasMode
window.toggleMinimap = toggleMinimap
window.toggleMinimapSize = toggleMinimapSize
window.initStatusMessageAutoDismiss = initStatusMessageAutoDismiss

// Helper function to get project_id from URL params
function getProjectId() {
  const params = new URLSearchParams(window.location.search)
  return parseInt(params.get('project') || '1')
}

// Helper function to get image_id from URL params (when navigating from review page)
function getImageIdFromUrl() {
  const params = new URLSearchParams(window.location.search)
  const imageId = params.get('image')
  return imageId ? parseInt(imageId) : null
}

// Helper function to check if we came from review page
function isFromReview() {
  const params = new URLSearchParams(window.location.search)
  return params.get('from') === 'review'
}

// Initialize the page with the default label when DOM is ready.
// Use a readyState check so this also runs on SPA navigation (where
// DOMContentLoaded has already fired and won't fire again).
function initPage() {
  console.log('Page loaded, initializing with default label');
  initLabelConflicts();
  restoreMinimapPreference();
  initStatusMessageAutoDismiss();
  // If navigated from review page, update submit button tooltip
  if (isFromReview()) {
    const submitBtn = document.querySelector('ion-button[onclick="submitBoundingBoxes()"]');
    if (submitBtn) {
      submitBtn.title = 'Save & Back';
    }
    // When from review, the server already rendered the selected image ("cut in line").
    // The <img onLoad> will trigger setupEditorUI -> fetchBoundingBoxes automatically.
    // Skip the showImage() call to avoid a redundant WS round-trip that could cause a flicker.
    return;
  }
  // Small delay to ensure WebSocket is ready
  setTimeout(() => {
    const label_select = document.getElementById('label_select');
    if (label_select && label_select.value) {
      console.log('Calling showImage for initial label:', label_select.value);
      showImage();
    }
  }, 500);
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPage);
} else {
  initPage();
}

`)

let count_label_images = db
  .prepare<{ label_id: number; project_id: number }, number>(
    /* sql */ `
select count(distinct image_id)
from image_label
inner join image on image.id = image_label.image_id
where image_label.label_id = :label_id
and image_label.answer = 1
and image.project_id = :project_id
`,
  )
  .pluck()

let count_confirmed_bounding_box_images = db
  .prepare<{ label_id: number; user_id: number; project_id: number }, number>(
    /* sql */ `
select count(distinct image_bounding_box_confirmation.image_id)
from image_bounding_box_confirmation
inner join image on image.id = image_bounding_box_confirmation.image_id
where image_bounding_box_confirmation.label_id = :label_id
and image_bounding_box_confirmation.user_id = :user_id
and image.project_id = :project_id
`,
  )
  .pluck()

let select_next_image = db.prepare<
  { label_id: number; project_id: number },
  { id: number; filename: string; rotation: number | null }
>(/* sql */ `
  select image.id, image.filename, image.rotation
  from image_label
  inner join image on image.id = image_label.image_id
  where answer = 1
    and image_label.label_id = :label_id
    and image.project_id = :project_id
    and image_id not in (
      select image_id
      from image_bounding_box_confirmation
      where label_id = :label_id
    )
`)

let insert_bounding_box = db.prepare<
  {
    image_id: number
    user_id: number
    label_id: number
    x: number
    y: number
    width: number
    height: number
    rotate: number
  },
  { id: number }
>(/* sql */ `
  INSERT INTO image_bounding_box (image_id, user_id, label_id, x, y, width, height, rotate)
  VALUES (:image_id, :user_id, :label_id, :x, :y, :width, :height, :rotate)
  RETURNING id
`)

let delete_bounding_box = db.prepare<
  {
    box_id: number
    user_id: number
    image_id: number
    label_id: number
  },
  { changes: number }
>(/* sql */ `
  DELETE FROM image_bounding_box 
  WHERE id = :box_id 
    AND user_id = :user_id 
    AND image_id = :image_id 
    AND label_id = :label_id
`)

let check_image_label = db.prepare<
  {
    image_id: number
    user_id: number
    label_id: number
  },
  { id: number } | null
>(/* sql */ `
  SELECT id FROM image_label 
  WHERE image_id = :image_id AND user_id = :user_id AND label_id = :label_id
  LIMIT 1
`)

let ensure_image_label = db.prepare<
  {
    image_id: number
    user_id: number
    label_id: number
  },
  { id: number }
>(/* sql */ `
  INSERT INTO image_label (image_id, user_id, label_id, answer)
  VALUES (:image_id, :user_id, :label_id, 1)
  RETURNING id
`)

// Get only the current user's bounding boxes for an image+label
// (used in annotate page so users only edit their own boxes)
let get_my_bounding_boxes = db.prepare<
  { image_id: number; label_id: number; user_id: number },
  {
    id: number
    image_id: number
    x: number
    y: number
    width: number
    height: number
    rotate: number
    label_id: number
  }
>(/* sql */ `
  SELECT id, image_id, x, y, width, height, rotate, label_id
  FROM image_bounding_box
  WHERE image_id = :image_id AND label_id = :label_id AND user_id = :user_id
  ORDER BY id
`)

let update_bounding_box = db.prepare<
  {
    box_id: number
    user_id: number
    image_id: number
    label_id: number
    x: number
    y: number
    width: number
    height: number
    rotate: number
  },
  { changes: number }
>(/* sql */ `
  UPDATE image_bounding_box
  SET x = :x, y = :y, width = :width, height = :height, rotate = :rotate
  WHERE id = :box_id AND user_id = :user_id AND image_id = :image_id AND label_id = :label_id
`)

let submit_bounding_box_confirmation = db.prepare<
  {
    image_id: number
    user_id: number
    label_id: number
  },
  { id: number }
>(/* sql */ `
  INSERT INTO image_bounding_box_confirmation (image_id, user_id, label_id)
  VALUES (:image_id, :user_id, :label_id)
  RETURNING id
`)

let check_bounding_box_confirmation = db.prepare<
  {
    image_id: number
    user_id: number
    label_id: number
  },
  { id: number } | null
>(/* sql */ `
  SELECT id FROM image_bounding_box_confirmation 
  WHERE image_id = :image_id AND user_id = :user_id AND label_id = :label_id
  LIMIT 1
`)

let select_previous_bounding_box_confirmation = db.prepare<
  { user_id: number; label_id: number; project_id: number },
  { id: number; image_id: number } | null
>(/* sql */ `
  SELECT ibc.id, ibc.image_id
  FROM image_bounding_box_confirmation ibc
  INNER JOIN image i ON i.id = ibc.image_id
  WHERE ibc.user_id = :user_id
    AND ibc.label_id = :label_id
    AND i.project_id = :project_id
  ORDER BY ibc.id DESC
  LIMIT 1
`)

// Revoke confirmation when bounding boxes are edited (add/update/delete)
// so the user must re-confirm after changes
let delete_bounding_box_confirmation = db.prepare<
  {
    image_id: number
    user_id: number
    label_id: number
  },
  { changes: number }
>(/* sql */ `
  DELETE FROM image_bounding_box_confirmation
  WHERE image_id = :image_id AND user_id = :user_id AND label_id = :label_id
`)

let select_next_unconfirmed_image = db.prepare<
  { label_id: number; user_id: number; project_id: number },
  {
    id: number
    filename: string
    rotation: number | null
  } | null
>(/* sql */ `
  SELECT i.id, i.filename, i.rotation
  FROM image i
  INNER JOIN image_label il ON il.image_id = i.id
  WHERE il.label_id = :label_id 
    AND il.answer = 1
    AND i.project_id = :project_id
    AND i.id NOT IN (
      SELECT ibc.image_id 
      FROM image_bounding_box_confirmation ibc 
      WHERE ibc.label_id = :label_id AND ibc.user_id = :user_id
    )
  ORDER BY i.id
  LIMIT 1
`)

// Load a specific image by id (used when navigating from review page to edit)
// Does not filter by confirmation status, so already-confirmed images can be edited
let select_image_by_id = db.prepare<
  { image_id: number; label_id: number; project_id: number },
  {
    id: number
    filename: string
    rotation: number | null
  } | null
>(/* sql */ `
  SELECT i.id, i.filename, i.rotation
  FROM image i
  INNER JOIN image_label il ON il.image_id = i.id
  WHERE i.id = :image_id
    AND il.label_id = :label_id
    AND il.answer = 1
    AND i.project_id = :project_id
  LIMIT 1
`)

function Main(
  attrs: { project_id: string; label_id: string; image_id: string },
  context: DynamicContext,
) {
  let user = getAuthUser(context)
  if (!user) {
    return (
      <>
        <div style="margin: auto; width: fit-content; text-align: center;">
          <p class="ion-padding ion-margin error">
            <Locale
              en="You must be logged in to annotate bounding boxes"
              zh_hk="您必須登入才能標註邊界框"
              zh_cn="您必须登录才能标注边界框"
            />
          </p>
          <IonButton url="/login" color="primary">
            <Locale en="Login" zh_hk="登入" zh_cn="登录" />
          </IonButton>
        </div>
      </>
    )
  }

  let project = getContextProject(context)
  if (!project) return <NoProjectMessage />
  if (!canViewProject(user, project)) return <NoAccessMessage />
  if (!canEditProject(user, project)) return <ReadOnlyNotice />
  let project_id = project.id!

  // Get labels for this project only
  let labels = filter(proxy.label, { project_id })
  let sortedLabels = [...labels].sort(
    (a, b) => (a.display_order ?? 999999) - (b.display_order ?? 999999),
  )

  // Use label_id from URL if provided (e.g. from review page), else default to first label
  let url_label_id = attrs.label_id ? +attrs.label_id : null
  let label_id =
    (url_label_id && sortedLabels.find(l => l.id === url_label_id)?.id) ||
    sortedLabels[0]?.id ||
    1
  // If image_id is provided (from review page), load that specific image ("cut in line");
  // otherwise get the next unconfirmed image from the normal annotation queue
  let url_image_id = attrs.image_id ? +attrs.image_id : null
  let image = url_image_id
    ? select_image_by_id.get({
        image_id: url_image_id,
        label_id: label_id,
        project_id: project_id,
      })
    : select_next_unconfirmed_image.get({
        label_id: label_id,
        user_id: user.id!,
        project_id: project_id,
      })

  let has_undo = !!select_previous_bounding_box_confirmation.get({
    label_id,
    user_id: user.id!,
    project_id,
  })

  return (
    <>
      <script>
        {'window.labelConflicts = ' +
          JSON.stringify(getProjectConflictMap(project_id))}
      </script>
      <div style="height: 100%; display: flex; flex-direction: column; text-align: center">
        <ion-item>
          <ion-select
            value={label_id}
            label={Locale(
              { en: 'Class Label', zh_hk: '類別標籤', zh_cn: '类别标签' },
              context,
            )}
            id="label_select"
          >
            {mapArray(sortedLabels, label => {
              let label_images = count_label_images.get({
                label_id: label.id!,
                project_id: project_id,
              })
              let confirmed_images = count_confirmed_bounding_box_images.get({
                label_id: label.id!,
                user_id: user.id!,
                project_id: project_id,
              })
              return (
                <ion-select-option value={label.id}>
                  {label.title} ({confirmed_images}/{label_images})
                </ion-select-option>
              )
            })}
          </ion-select>
        </ion-item>
        <div style="flex-grow: 1; min-height: 0; overflow: hidden">
          <div id="editorContainer">
            <div id="minimap-panel">
              <div id="minimap-bar">
                <button
                  id="minimap-size-btn"
                  type="button"
                  class="minimap-bar-btn"
                  onclick="toggleMinimapSize()"
                  aria-pressed="false"
                  aria-label={Locale(
                    {
                      en: 'Switch Minimap to Large',
                      zh_hk: '將縮略圖切換為大',
                      zh_cn: '将缩略图切换为大',
                    },
                    context,
                  )}
                  title={Locale(
                    {
                      en: 'Switch Minimap to Large',
                      zh_hk: '將縮略圖切換為大',
                      zh_cn: '将缩略图切换为大',
                    },
                    context,
                  )}
                  data-label-small={Locale(
                    {
                      en: 'Large',
                      zh_hk: '大',
                      zh_cn: '大',
                    },
                    context,
                  )}
                  data-label-large={Locale(
                    {
                      en: 'Small',
                      zh_hk: '小',
                      zh_cn: '小',
                    },
                    context,
                  )}
                  data-title-small={Locale(
                    {
                      en: 'Switch Minimap to Large',
                      zh_hk: '將縮略圖切換為大',
                      zh_cn: '将缩略图切换为大',
                    },
                    context,
                  )}
                  data-title-large={Locale(
                    {
                      en: 'Switch Minimap to Small',
                      zh_hk: '將縮略圖切換為小',
                      zh_cn: '将缩略图切换为小',
                    },
                    context,
                  )}
                >
                  <ion-icon name="expand"></ion-icon>
                  <span>
                    <Locale en="Large" zh_hk="大" zh_cn="大" />
                  </span>
                </button>
                <span id="minimap-label">
                  <Locale en="Minimap" zh_hk="縮略圖" zh_cn="缩略图" />
                </span>
                <button
                  id="minimap-toggle-btn"
                  type="button"
                  class="minimap-bar-btn"
                  onclick="toggleMinimap()"
                  aria-expanded="true"
                  aria-label={Locale(
                    {
                      en: 'Collapse Minimap',
                      zh_hk: '收起縮略圖',
                      zh_cn: '收起缩略图',
                    },
                    context,
                  )}
                  title={Locale(
                    {
                      en: 'Collapse Minimap',
                      zh_hk: '收起縮略圖',
                      zh_cn: '收起缩略图',
                    },
                    context,
                  )}
                  data-label-open={Locale(
                    {
                      en: 'Hide',
                      zh_hk: '隱藏',
                      zh_cn: '隐藏',
                    },
                    context,
                  )}
                  data-label-collapsed={Locale(
                    {
                      en: 'Show',
                      zh_hk: '顯示',
                      zh_cn: '显示',
                    },
                    context,
                  )}
                  data-title-open={Locale(
                    {
                      en: 'Collapse Minimap',
                      zh_hk: '收起縮略圖',
                      zh_cn: '收起缩略图',
                    },
                    context,
                  )}
                  data-title-collapsed={Locale(
                    {
                      en: 'Show Minimap',
                      zh_hk: '顯示縮略圖',
                      zh_cn: '显示缩略图',
                    },
                    context,
                  )}
                >
                  <ion-icon name="chevron-up"></ion-icon>
                  <span>
                    <Locale en="Hide" zh_hk="隱藏" zh_cn="隐藏" />
                  </span>
                </button>
              </div>
              <div id="minimap-body">
                <canvas id="minimapCanvas"></canvas>
              </div>
            </div>
            <div id="preview-container">
              <canvas id="previewCanvas"></canvas>
              <div id="bounding-box-select">
                <ion-select
                  id="bounding_box_select"
                  placeholder={Locale(
                    {
                      en: 'Check Bounding Box',
                      zh_hk: '檢查邊界框',
                      zh_cn: '检查边界框',
                    },
                    context,
                  )}
                  interface="popover"
                >
                  {/* Options will be populated dynamically */}
                </ion-select>
              </div>
              <div id="canvas-mode-toggle">
                <button
                  type="button"
                  data-mode="fitImage"
                  onclick="switchCanvasMode('fitImage')"
                >
                  <Locale en="Fit Image" zh_hk="全圖" zh_cn="全图" />
                </button>
                <button
                  type="button"
                  data-mode="fitBoundingBox"
                  onclick="switchCanvasMode('fitBoundingBox')"
                >
                  <Locale en="Fit Box" zh_hk="邊界框" zh_cn="边界框" />
                </button>
              </div>
              <button
                id="cancel-edit-button"
                onclick="cancelEdit()"
                title={Locale(
                  { en: 'Cancel Edit', zh_hk: '取消編輯', zh_cn: '取消编辑' },
                  context,
                )}
              >
                <ion-icon name="close"></ion-icon>
              </button>
            </div>
            <div id="statusMessage" role="status" aria-live="polite"></div>
          </div>
          <img
            data-image-id={image?.id}
            data-rotation={image?.rotation || 0}
            id="label_image"
            src={`/uploads/${image?.filename}`}
            alt={
              <Locale
                en="Loading image..."
                zh_hk="載入圖片中..."
                zh_cn="加载图像中..."
              />
            }
            style="position: absolute; left: -9999px; top: -9999px; width: 1px; height: 1px; opacity: 0; pointer-events: none;"
            onLoad="setTimeout(() => { if (typeof setupEditorUI === 'function') setupEditorUI(); }, 100);"
          />
          <div
            id="no-image-message"
            style="display: flex; align-items: center; justify-content: center; height: 100%; text-align: center; padding: 2rem;"
            hidden
          >
            <div>
              <ion-icon
                name="checkmark-circle"
                style="font-size: 4rem; color: var(--ion-color-success);"
              ></ion-icon>
              <h2>
                <Locale
                  en="All images annotated!"
                  zh_hk="所有圖片已標註完成！"
                  zh_cn="所有图像已注释完成！"
                />
              </h2>
              <p>
                <Locale
                  en="You have completed annotating all images for this label."
                  zh_hk="您已完成此標籤的所有圖片標註。"
                  zh_cn="您已完成此标签的所有图像注释。"
                />
              </p>
              <p>
                <Locale
                  en="Please select another label to continue."
                  zh_hk="請選擇另一個標籤繼續。"
                  zh_cn="请选择另一个标签继续。"
                />
              </p>
            </div>
          </div>
        </div>
        <div style="display: flex; flex-direction: column; gap: 0.5rem;">
          <div class="bbox-button-row">
            <ion-button
              color="medium"
              style="flex: 1;"
              onmousedown="startRotation(-1)"
              onmouseup="stopRotation()"
              onmouseleave="stopRotation()"
              ontouchstart="startRotation(-1)"
              ontouchend="stopRotation()"
              ontouchcancel="stopRotation()"
              title={
                <Locale en="Rotate Left" zh_hk="向左旋轉" zh_cn="向左旋转" />
              }
            >
              <ion-icon
                name="refresh-circle"
                style="transform: scaleX(-1);"
                slot="icon-only"
              ></ion-icon>
            </ion-button>
            <ion-button
              color="medium"
              style="flex: 1;"
              onmousedown="startRotation(1)"
              onmouseup="stopRotation()"
              onmouseleave="stopRotation()"
              ontouchstart="startRotation(1)"
              ontouchend="stopRotation()"
              ontouchcancel="stopRotation()"
              title={
                <Locale en="Rotate Right" zh_hk="向右旋轉" zh_cn="向右旋转" />
              }
            >
              <ion-icon name="refresh-circle" slot="icon-only"></ion-icon>
            </ion-button>
            <ion-button
              color="warning"
              style="flex: 1;"
              onclick="resetZoom()"
              title={<Locale en="Reset" zh_hk="重設" zh_cn="重置" />}
            >
              <ion-icon name="refresh" slot="icon-only"></ion-icon>
            </ion-button>
          </div>
          <div class="bbox-button-row">
            <ion-button
              color="primary"
              style="flex: 1;"
              id="add-bounding-box-btn"
              onclick="addBoundingBox()"
              title={
                <Locale
                  en="Add Bounding Box"
                  zh_hk="新增標註框"
                  zh_cn="新增标注框"
                />
              }
            >
              <ion-icon name="camera-outline" slot="icon-only"></ion-icon>
            </ion-button>
            <ion-button
              color="danger"
              style="flex: 1;"
              onclick="deleteBoundingBox()"
              id="delete-bounding-box-btn"
              title={
                <Locale
                  en="Delete Selected Box"
                  zh_hk="刪除選中標註框"
                  zh_cn="删除选中标注框"
                />
              }
            >
              <ion-icon name="trash" slot="icon-only"></ion-icon>
            </ion-button>
            <ion-button
              id="btn_undo_bounding_box"
              color="medium"
              style="flex: 1;"
              disabled={!has_undo}
              onclick="undoBoundingBoxSubmission()"
              title={
                <Locale
                  en="Undo last submission"
                  zh_hk="還原上次提交"
                  zh_cn="撤銷上次提交"
                />
              }
            >
              <ion-icon name="arrow-undo" slot="icon-only"></ion-icon>
            </ion-button>
            <ion-button
              color="success"
              style="flex: 1;"
              onclick="submitBoundingBoxes()"
              title={
                <Locale
                  en="Submit bounding box"
                  zh_hk="提交標註"
                  zh_cn="提交标注"
                />
              }
            >
              <ion-icon name="cloud-upload-outline" slot="icon-only"></ion-icon>
            </ion-button>
          </div>
        </div>
      </div>
    </>
  )
}

let showImageParser = object({
  label_id: id(),
  project_id: id(),
  image_id: optional(id()),
})

let addBoundingBoxParser = object({
  image_id: id(),
  label_id: id(),
  project_id: id(),
  x: number(),
  y: number(),
  width: number(),
  height: number(),
  rotate: number(),
})

let deleteBoundingBoxParser = object({
  box_id: id(),
  image_id: id(),
  label_id: id(),
  project_id: id(),
})

let getBoundingBoxesParser = object({
  image_id: id(),
  label_id: id(),
  project_id: id(),
})

let updateBoundingBoxParser = object({
  box_id: id(),
  image_id: id(),
  label_id: id(),
  project_id: id(),
  x: number(),
  y: number(),
  width: number(),
  height: number(),
  rotate: number(),
})

let submitBoundingBoxParser = object({
  image_id: id(),
  label_id: id(),
  project_id: id(),
  from: optional(string()),
})

// Displays the next image for annotation based on the selected label
function ShowImage(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to show image',
        zh_hk: '您必須登入才能顯示圖片',
        zh_cn: '您必须登录才能显示图片',
      })

    let body = getContextFormBody(context)
    let input = showImageParser.parse(body)
    let label_id = input.label_id
    let project_id = input.project_id
    let image_id = input.image_id
    console.log(
      'label_id',
      label_id,
      'project_id',
      project_id,
      'image_id',
      image_id,
    )
    console.log(
      `ShowImage: Processing label_id=${label_id}, user_id=${user_id}, project_id=${project_id}, image_id=${image_id}`,
    )

    // If image_id is provided (e.g. from review page), load that specific image
    // regardless of confirmation status; otherwise get next unconfirmed image
    let next_image = image_id
      ? select_image_by_id.get({
          image_id: image_id,
          label_id: label_id,
          project_id: project_id,
        })
      : select_next_unconfirmed_image.get({
          label_id: label_id,
          user_id: user_id,
          project_id: project_id,
        })
    console.log(
      `ShowImage: next_image for label_id=${label_id}, user_id=${user_id}:`,
      next_image,
    )

    if (next_image) {
      // Update image attributes and trigger setupEditorUI after load
      context.ws.send([
        'update-attrs',
        '#label_image',
        {
          'src': `/uploads/${next_image.filename}`,
          'data-image-id': next_image.id,
          'data-rotation': next_image.rotation || 0,
        },
      ])

      // Ensure UI elements are visible when we have an image
      context.ws.send([
        'eval',
        `
        console.log('ShowImage: Found image, ensuring UI elements are visible');
        
        // Show canvases
        document.getElementById('editorContainer').style.display = '';
        document.getElementById('minimapCanvas').style.display = 'block';
        document.getElementById('previewCanvas').style.display = 'block';
        
        // Hide the no-image message
        document.getElementById('no-image-message').hidden = true;
        // Don't clear innerHTML to preserve the content for future use
        
        // Clear any edit mode from previous label
        if (typeof window.exitEditMode === 'function') {
          window.exitEditMode();
        }
        
        // Clear selected bounding box from previous label
        window.selectedBoundingBoxId = undefined;
        
        // Clear cached data to force fresh fetch
        window.boundingBoxesData = null;
        
        // Clear bounding box select options
        if (typeof window.updateBoundingBoxSelect === 'function') {
          window.updateBoundingBoxSelect([]);
        }
        `,
      ])

      // NOTE: Do not trigger setupEditorUI here; the <img onLoad> already calls it
      // to avoid double-registration of touch listeners
    } else {
      // No image found - show empty state and clear all UI elements
      context.ws.send([
        'update-attrs',
        '#label_image',
        {
          'src': '',
          'data-image-id': '',
          'data-rotation': 0,
        },
      ])

      // Clear all UI states and show empty page
      context.ws.send([
        'eval',
        `
        console.log('ShowImage: No more images for this label, showing empty state');
        
        // Clear any edit mode
        if (typeof window.exitEditMode === 'function') {
          window.exitEditMode();
        }
        
        // Clear selected bounding box
        window.selectedBoundingBoxId = undefined;
        
        // Clear cached data
        window.boundingBoxesData = null;
        
        // Clear bounding box select options
        if (typeof window.updateBoundingBoxSelect === 'function') {
          window.updateBoundingBoxSelect([]);
        }
        
        // Hide canvases
        document.getElementById('editorContainer').style.display = 'none';
        document.getElementById('minimapCanvas').style.display = 'none';
        document.getElementById('previewCanvas').style.display = 'none';
        
        // Clear status message
        let statusMsgEl2 = document.getElementById('statusMessage');
        if (statusMsgEl2) statusMsgEl2.innerHTML = '';
        
        // Show completion message (already rendered in Main function)
        document.getElementById('no-image-message').hidden = false;
        
        // Update delete button state
        if (typeof window.updateDeleteButton === 'function') {
          window.updateDeleteButton();
        }
        `,
      ])
    }

    // Terminate execution to prevent further processing
    throw EarlyTerminate
  } catch (error) {
    // Handle non-termination errors by logging and sending error message to client
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    // Ensure termination of the function
    throw EarlyTerminate
  }
}

function AddBoundingBox(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to add bounding box',
        zh_hk: '您必須登入才能添加邊界框',
        zh_cn: '您必须登录才能添加边界框',
      })

    let body = getContextFormBody(context)
    let input = addBoundingBoxParser.parse(body)

    console.log('AddBoundingBox: Processing input:', input)
    console.log(`AddBoundingBox: user_id=${user_id}`)

    // Debug: Check database state
    console.log('AddBoundingBox: Database state check:')
    console.log('- Total labels:', proxy.label.length)
    console.log('- Total images:', proxy.image.length)
    console.log('- Total users:', proxy.user.length)
    console.log('- Total image_labels:', proxy.image_label.length)

    // Debug: Check for undefined entries
    console.log('AddBoundingBox: Checking for undefined entries:')
    console.log(
      '- Labels with undefined id:',
      proxy.label.filter(l => !l || l.id === undefined).length,
    )
    console.log(
      '- Images with undefined id:',
      proxy.image.filter(i => !i || i.id === undefined).length,
    )
    console.log(
      '- Users with undefined id:',
      proxy.user.filter(u => !u || u.id === undefined).length,
    )

    // Check if image_label record exists, create if not
    let existing_image_label = check_image_label.get({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
    })

    if (!existing_image_label) {
      // Create new image_label record
      let image_label_result = ensure_image_label.get({
        image_id: input.image_id,
        user_id: user_id,
        label_id: input.label_id,
      })

      if (!image_label_result) {
        throws({
          en: 'Failed to create image label record',
          zh_hk: '創建圖片標籤記錄失敗',
          zh_cn: '创建图片标签记录失败',
        })
      }
    }

    // Verify that the label exists
    let label = proxy.label[input.label_id]
    if (!label) {
      console.log(
        'AddBoundingBox: Available labels:',
        proxy.label
          .filter(l => l && l.id !== undefined)
          .map(l => ({ id: l.id, title: l.title })),
      )
      throws({
        en: 'Label not found',
        zh_hk: '找不到標籤',
        zh_cn: '找不到标签',
      })
    }

    // Verify that the image exists
    let image = proxy.image[input.image_id]
    if (!image) {
      console.log(
        'AddBoundingBox: Available images:',
        proxy.image
          .filter(i => i && i.id !== undefined)
          .map(i => ({ id: i.id, filename: i.filename })),
      )
      throws({
        en: 'Image not found',
        zh_hk: '找不到圖片',
        zh_cn: '找不到图片',
      })
    }

    // Verify that the user exists
    let user_record = proxy.user[user_id]
    if (!user_record) {
      console.log(
        'AddBoundingBox: Available users:',
        proxy.user
          .filter(u => u && u.id !== undefined)
          .map(u => ({ id: u.id, username: u.username })),
        { user_id },
      )
      throws({
        en: 'User not found',
        zh_hk: '找不到用戶',
        zh_cn: '找不到用户',
      })
    }
    // Insert bounding box into database
    let result = insert_bounding_box.get({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
      x: input.x,
      y: input.y,
      width: input.width,
      height: input.height,
      rotate: input.rotate,
    })

    if (!result) {
      throws({
        en: 'Failed to insert bounding box',
        zh_hk: '插入邊界框失敗',
        zh_cn: '插入边界框失败',
      })
    }

    // Revoke any existing confirmation since boxes have changed
    delete_bounding_box_confirmation.run({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
    })

    // Send success message to client
    context.ws.send([
      'update-text',
      '#statusMessage',
      `Bounding box added successfully! ID: ${result!.id}`,
    ])

    // Trigger re-render to show the new bounding box on minimap
    context.ws.send([
      'eval',
      'if (typeof setupEditorUI === "function") setupEditorUI();',
    ])

    // Terminate execution to prevent further processing
    throw EarlyTerminate
  } catch (error) {
    // Handle non-termination errors by logging and sending error message to client
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    // Ensure termination of the function
    throw EarlyTerminate
  }
}

function DeleteBoundingBox(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to delete bounding box',
        zh_hk: '您必須登入才能刪除邊界框',
        zh_cn: '您必须登录才能删除边界框',
      })

    let body = getContextFormBody(context)
    let input = deleteBoundingBoxParser.parse(body)

    console.log('DeleteBoundingBox: Processing input:', input)
    console.log(`DeleteBoundingBox: user_id=${user_id}`)

    // Delete bounding box from database
    let result = delete_bounding_box.run({
      box_id: input.box_id,
      user_id: user_id,
      image_id: input.image_id,
      label_id: input.label_id,
    })

    if (result.changes === 0) {
      throws({
        en: 'Bounding box not found or permission denied',
        zh_hk: '找不到邊界框或權限不足',
        zh_cn: '找不到边界框或权限不足',
      })
    }

    console.log(`DeleteBoundingBox: Deleted ${result.changes} bounding box(es)`)

    // Revoke any existing confirmation since boxes have changed
    delete_bounding_box_confirmation.run({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
    })

    // Send success message first
    context.ws.send([
      'update-text',
      '#statusMessage',
      `Bounding box deleted successfully!`,
    ])

    // Clear selected bounding box immediately and refresh the entire UI
    context.ws.send([
      'eval',
      `
      console.log('Server: Clearing selectedBoundingBoxId, was:', window.selectedBoundingBoxId);
      window.selectedBoundingBoxId = undefined; 
      console.log('Server: selectedBoundingBoxId now:', window.selectedBoundingBoxId);
      
      // Exit edit mode since the bounding box is deleted
      if (typeof window.exitEditMode === 'function') {
        console.log('Server: Exiting edit mode after deletion');
        window.exitEditMode();
      }
      
      // Update delete button immediately
      if (typeof window.updateDeleteButton === 'function') {
        window.updateDeleteButton();
      }
      
      // Clear any cached bounding box data to force fresh fetch
      window.boundingBoxesData = null;
      
      // Force complete refresh of bounding boxes by re-running setupEditorUI
      if (typeof setupEditorUI === 'function') {
        console.log('Server: Calling setupEditorUI to refresh bounding boxes');
        setupEditorUI();
      }
      `,
    ])

    // Terminate execution to prevent further processing
    throw EarlyTerminate
  } catch (error) {
    // Handle non-termination errors by logging and sending error message to client
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    // Ensure termination of the function
    throw EarlyTerminate
  }
}

// Get bounding boxes for a specific image and label
function GetBoundingBoxes(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to get bounding boxes',
        zh_hk: '您必須登入才能獲取邊界框',
        zh_cn: '您必须登录才能获取边界框',
      })

    let body = getContextFormBody(context)
    let input = getBoundingBoxesParser.parse(body)

    console.log('GetBoundingBoxes: Processing input:', input)

    // Get only the current user's bounding boxes from database
    // (users only edit their own boxes)
    let boxes = get_my_bounding_boxes.all({
      image_id: input.image_id,
      label_id: input.label_id,
      user_id: user_id,
    })

    console.log('GetBoundingBoxes: Found', boxes.length, 'boxes')

    // Send bounding boxes data to client
    context.ws.send([
      'eval',
      `window.boundingBoxesData = ${JSON.stringify(
        boxes.map(box => ({
          image_id: box.image_id,
          x: box.x,
          y: box.y,
          width: box.width,
          height: box.height,
          rotate: box.rotate,
          rotate_angle: box.rotate * 2 * Math.PI,
          id: box.id,
          label_id: box.label_id,
        })),
      )};`,
    ])

    // Terminate execution to prevent further processing
    throw EarlyTerminate
  } catch (error) {
    // Handle non-termination errors by logging and sending error message to client
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    // Ensure termination of the function
    throw EarlyTerminate
  }
}

// Update an existing bounding box
function UpdateBoundingBox(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to update bounding box',
        zh_hk: '您必須登入才能更新邊界框',
        zh_cn: '您必须登录才能更新边界框',
      })

    let body = getContextFormBody(context)
    let input = updateBoundingBoxParser.parse(body)

    console.log('UpdateBoundingBox: Processing input:', input)
    console.log(`UpdateBoundingBox: user_id=${user_id}`)

    // Verify that the label exists
    let label = proxy.label[input.label_id]
    if (!label) {
      throws({
        en: 'Label not found',
        zh_hk: '找不到標籤',
        zh_cn: '找不到标签',
      })
    }

    // Verify that the image exists
    let image = proxy.image[input.image_id]
    if (!image) {
      throws({
        en: 'Image not found',
        zh_hk: '找不到圖片',
        zh_cn: '找不到图片',
      })
    }

    // Update bounding box in database
    let result = update_bounding_box.run({
      box_id: input.box_id,
      user_id: user_id,
      image_id: input.image_id,
      label_id: input.label_id,
      x: input.x,
      y: input.y,
      width: input.width,
      height: input.height,
      rotate: input.rotate,
    })

    if (result.changes === 0) {
      throws({
        en: 'Bounding box not found or permission denied',
        zh_hk: '找不到邊界框或權限不足',
        zh_cn: '找不到边界框或权限不足',
      })
    }

    console.log(`UpdateBoundingBox: Updated ${result.changes} bounding box(es)`)

    // Revoke any existing confirmation since boxes have changed
    delete_bounding_box_confirmation.run({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
    })

    // Send success message
    context.ws.send([
      'update-text',
      '#statusMessage',
      `Bounding box updated successfully!`,
    ])

    // Clear cached bounding box data and refresh UI
    context.ws.send([
      'eval',
      `
      console.log('Server: Bounding box updated, refreshing data');
      
      // Clear cached data to force fresh fetch
      window.boundingBoxesData = null;
      
      // Force complete refresh of bounding boxes
      if (typeof setupEditorUI === 'function') {
        console.log('Server: Calling setupEditorUI to refresh bounding boxes');
        setupEditorUI();
      }
      `,
    ])

    // Terminate execution to prevent further processing
    throw EarlyTerminate
  } catch (error) {
    // Handle non-termination errors by logging and sending error message to client
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    // Ensure termination of the function
    throw EarlyTerminate
  }
}

// Submit bounding box confirmation and move to next image
function SubmitBoundingBox(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to submit bounding box',
        zh_hk: '您必須登入才能提交邊界框',
        zh_cn: '您必须登录才能提交边界框',
      })

    let body = getContextFormBody(context)
    let input = submitBoundingBoxParser.parse(body)

    console.log('SubmitBoundingBox: Processing input:', input)
    console.log(`SubmitBoundingBox: user_id=${user_id}`)

    // Check if already confirmed
    let existing_confirmation = check_bounding_box_confirmation.get({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
    })

    if (existing_confirmation) {
      // When editing from the review page, the image may already be confirmed.
      // Allow re-confirmation by deleting the old record and inserting a new one.
      if (input.from === 'review') {
        console.log(
          'SubmitBoundingBox: from=review, re-confirming already confirmed image',
        )
        delete_bounding_box_confirmation.run({
          image_id: input.image_id,
          user_id: user_id,
          label_id: input.label_id,
        })
      } else {
        throws({
          en: 'This image has already been confirmed',
          zh_hk: '此圖片已經確認過了',
          zh_cn: '此图片已经确认过了',
        })
      }
    }

    // Insert confirmation record
    let result = submit_bounding_box_confirmation.get({
      image_id: input.image_id,
      user_id: user_id,
      label_id: input.label_id,
    })

    console.log('SubmitBoundingBox: Created confirmation with ID:', result?.id)

    // Calculate updated counts for the current label
    let updated_confirmed = count_confirmed_bounding_box_images.get({
      label_id: input.label_id,
      user_id: user_id,
      project_id: input.project_id,
    })
    let total_images = count_label_images.get({
      label_id: input.label_id,
      project_id: input.project_id,
    })

    // Send success message and update label count
    context.ws.send([
      'eval',
      `
      console.log('Bounding boxes submitted successfully!');
      // Show brief success message
      let statusMsgEl = document.getElementById('statusMessage');
      if (statusMsgEl) {
        statusMsgEl.textContent = 'Submitted successfully!';
        setTimeout(() => {
          statusMsgEl.textContent = '';
        }, 3000);
      }
      
      // Update the label option text with new count
      const labelOption = document.querySelector('ion-select-option[value="${input.label_id}"]');
      if (labelOption) {
        const labelTitle = labelOption.textContent.split(' (')[0]; // Get title without count
        labelOption.textContent = labelTitle + ' (${updated_confirmed}/${total_images})';
        console.log('Updated label count: ${updated_confirmed}/${total_images}');
      }
      `,
    ])

    // If navigated from review page, redirect back to review after saving
    if (input.from === 'review') {
      context.ws.send([
        'eval',
        `
        console.log('SubmitBoundingBox: from=review, redirecting back to review page');
        goto('/review-bounding-box?project=${input.project_id}&label=${input.label_id}');
        `,
      ])
      throw EarlyTerminate
    }

    // Find next unconfirmed image
    let next_image = select_next_unconfirmed_image.get({
      label_id: input.label_id,
      user_id: user_id,
      project_id: input.project_id,
    })

    if (next_image) {
      // Load next image
      context.ws.send([
        'update-attrs',
        '#label_image',
        {
          'src': `/uploads/${next_image.filename}`,
          'data-image-id': next_image.id,
          'data-rotation': next_image.rotation || 0,
        },
      ])

      // Clear cached bounding box data and refresh UI
      context.ws.send([
        'eval',
        `
        console.log('Server: Loading next image after submission');
        
        // Hide the no-image message when we have a next image
        document.getElementById('no-image-message').hidden = true;
        
        // Show canvases for the next image
        document.getElementById('editorContainer').style.display = '';
        document.getElementById('minimapCanvas').style.display = 'block';
        document.getElementById('previewCanvas').style.display = 'block';
        
        // Clear any edit mode
        if (typeof window.exitEditMode === 'function') {
          window.exitEditMode();
        }
        
        // Clear selected bounding box
        window.selectedBoundingBoxId = undefined;
        
        // Clear cached data to force fresh fetch
        window.boundingBoxesData = null;
        
        // Clear bounding box select options for consistency with ShowImage
        if (typeof window.updateBoundingBoxSelect === 'function') {
          window.updateBoundingBoxSelect([]);
        }
        `,
      ])
    } else {
      // No more images to confirm - show empty page
      context.ws.send([
        'eval',
        `
        console.log('All images completed for this label');
        
        // Hide the image (off-screen element, use display:none)
        document.getElementById('label_image').style.display = 'none';
        document.getElementById('label_image').src = '';
        document.getElementById('label_image').dataset.imageId = '';
        
        // Hide canvases
        document.getElementById('editorContainer').style.display = 'none';
        document.getElementById('minimapCanvas').style.display = 'none';
        document.getElementById('previewCanvas').style.display = 'none';
        
        // Clear status message
        let statusMsgEl3 = document.getElementById('statusMessage');
        if (statusMsgEl3) statusMsgEl3.innerHTML = '';
        
        // Show completion message (already rendered in Main function)
        document.getElementById('no-image-message').hidden = false;
        
        // Clear any selected bounding box
        window.selectedBoundingBoxId = undefined;
        window.boundingBoxesData = null;
        
        // Update delete button state
        if (typeof window.updateDeleteButton === 'function') {
          window.updateDeleteButton();
        }
        `,
      ])
    }

    // Terminate execution to prevent further processing
    throw EarlyTerminate
  } catch (error) {
    // Handle non-termination errors by logging and sending error message to client
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    // Ensure termination of the function
    throw EarlyTerminate
  }
}

let undoBoundingBoxSubmissionParser = object({
  label_id: id(),
  project_id: id(),
})

function UndoBoundingBoxSubmission(attrs: {}, context: WsContext) {
  try {
    let throws = makeThrows(context)
    let user_id = getAuthUserId(context)!
    if (!user_id)
      throws({
        en: 'You must be logged in to undo a submission',
        zh_hk: '您必須登入才能還原提交',
        zh_cn: '您必须登录才能撤销提交',
      })

    let input = undoBoundingBoxSubmissionParser.parse(
      getContextFormBody(context),
    )
    let previous = select_previous_bounding_box_confirmation.get({
      user_id,
      label_id: input.label_id,
      project_id: input.project_id,
    })
    if (!previous) {
      context.ws.send([
        'update-attrs',
        '#btn_undo_bounding_box',
        { disabled: true },
      ])
      throws({
        en: 'No bounding box submission to undo',
        zh_hk: '沒有可還原的邊界框提交',
        zh_cn: '沒有可撤銷的邊界框提交',
      })
    }

    delete_bounding_box_confirmation.run({
      image_id: previous!.image_id,
      user_id,
      label_id: input.label_id,
    })
    context.ws.send([
      'update-attrs',
      '#btn_undo_bounding_box',
      {
        disabled: !select_previous_bounding_box_confirmation.get({
          user_id,
          label_id: input.label_id,
          project_id: input.project_id,
        }),
      },
    ])
    let image = select_image_by_id.get({
      image_id: previous!.image_id,
      label_id: input.label_id,
      project_id: input.project_id,
    })
    if (!image) throw 'Previously submitted image is no longer available'

    let confirmed = count_confirmed_bounding_box_images.get({
      label_id: input.label_id,
      user_id,
      project_id: input.project_id,
    })
    let total = count_label_images.get({
      label_id: input.label_id,
      project_id: input.project_id,
    })
    let label = proxy.label[input.label_id]
    if (label) {
      context.ws.send([
        'update-text',
        `#label_select ion-select-option[value="${input.label_id}"]`,
        `${label.title} (${confirmed}/${total})`,
      ])
    }
    context.ws.send([
      'update-attrs',
      '#label_image',
      {
        'src': `/uploads/${image.filename}`,
        'data-image-id': image.id,
        'data-rotation': image.rotation || 0,
      },
    ])
    context.ws.send([
      'eval',
      `
      document.getElementById('label_image').style.display = '';
      document.getElementById('no-image-message').hidden = true;
      document.getElementById('editorContainer').style.display = '';
      document.getElementById('minimapCanvas').style.display = 'block';
      document.getElementById('previewCanvas').style.display = 'block';
      window.boundingBoxesData = null;
      `,
    ])
    throw EarlyTerminate
  } catch (error) {
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    throw EarlyTerminate
  }
}

let routes = {
  '/annotate-bounding-box': {
    resolve(context) {
      let params = new URLSearchParams(context.routerMatch?.search)
      let project_id = params.get('project') ?? '1'
      let label_id = params.get('label') ?? ''
      let image_id = params.get('image') ?? ''
      return {
        title: <ProjectPageTitle t={pageTitle} />,
        description: 'Annotate bounding boxes on images',
        node: (
          <>
            {style}
            <ion-header id="AnnotateBoundingBoxHeader">
              <ion-toolbar>
                <ProjectPageBackButton />
                <ion-title role="heading" aria-level="1">
                  <ProjectPageTitle t={pageTitle} short />
                </ion-title>
              </ion-toolbar>
            </ion-header>
            <ion-content id="AnnotateBoundingBox" class="ion-no-padding">
              {dragUIPlugin.node}
              {sweetAlertPlugin.node}
              {script}
              <Main
                project_id={project_id}
                label_id={label_id}
                image_id={image_id}
              />
            </ion-content>
          </>
        ),
      }
    },
  },
  '/annotate-bounding-box/showImage': {
    title: <Title t={pageTitle} />,
    description: 'Annotate bounding boxes on images',
    node: <ShowImage />,
  },
  '/annotate-bounding-box/addBoundingBox': {
    title: <Title t={pageTitle} />,
    description: 'Annotate bounding boxes on images',
    node: <AddBoundingBox />,
  },
  '/annotate-bounding-box/deleteBoundingBox': {
    title: <Title t={pageTitle} />,
    description: 'Delete bounding box',
    node: <DeleteBoundingBox />,
  },
  '/annotate-bounding-box/getBoundingBoxes': {
    title: <Title t={pageTitle} />,
    description: 'Get bounding boxes for image and label',
    node: <GetBoundingBoxes />,
  },
  '/annotate-bounding-box/updateBoundingBox': {
    title: <Title t={pageTitle} />,
    description: 'Update bounding box',
    node: <UpdateBoundingBox />,
  },
  '/annotate-bounding-box/submitBoundingBox': {
    title: <Title t={pageTitle} />,
    description: 'Submit bounding box confirmation',
    node: <SubmitBoundingBox />,
  },
  '/annotate-bounding-box/undoSubmission': {
    title: <Title t={pageTitle} />,
    description: 'Undo last bounding box submission',
    node: <UndoBoundingBoxSubmission />,
  },
} satisfies Routes

export default { routes }
