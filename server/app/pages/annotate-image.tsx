import { o } from '../jsx/jsx.js'
import { ajaxRoute } from '../api-route.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle } from '../../config.js'
import Style from '../components/style.js'
import { seedRow } from 'better-sqlite3-proxy'
import {
  DynamicContext,
  ExpressContext,
  getContextFormBody,
  WsContext,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { id, number, object, values } from 'cast.ts'
import { showError } from '../components/error.js'
import { getAuthUser, getAuthUserId } from '../auth/user.js'
import { Locale, makeThrows, ProjectPageTitle } from '../components/locale.js'
import { filter } from 'better-sqlite3-proxy'
import { proxy } from '../../../db/proxy.js'
import { db } from '../../../db/db.js'
import { Script } from '../components/script.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { EarlyTerminate } from '../../exception.js'
import { IonButton } from '../components/ion-button.js'
import { ProjectPageBackButton } from '../components/project-page-back-button.js'
import {
  canEditProject,
  canViewProject,
  getContextLabel,
  getContextProject,
  getProjectConflictMap,
  select_project_label,
} from '../context/project-context.js'
import {
  getLabelTreePrefixMap,
  orderLabelsByHierarchy,
} from '../label-order.js'
import { NoProjectMessage } from '../components/no-project-message.js'
import { NoAccessMessage } from '../components/no-access-message.js'
import { ReadOnlyNotice } from '../components/read-only-notice.js'
import { existsSync } from 'fs'
import { join } from 'path'
import { env } from '../../env.js'
import { baseModel, getBestClassifierModel } from '../model.js'
import * as tf from '@tensorflow/tfjs'

let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})
let imagePlugin = loadClientPlugin({
  entryFile: 'dist/client/image.js',
})

let pageTitle = <Locale en="Label Images" zh_hk="標記圖片" zh_cn="标记图片" />

let style = Style(/* css */ `
/* Header: leave room for the back button and ellipsize the project title. */
#AnnotateImageHeader ion-title {
  min-width: 0;
}
#AnnotateImageHeader ion-title.ios {
  padding-inline: 6.5rem;
}
@media (max-width: 480px) {
  #AnnotateImageHeader ion-title.ios {
    padding-inline: 3rem;
  }
  #AnnotateImageHeader ion-button.ios-only span {
    display: none;
  }
}
#AnnotateImage .control-buttons ion-button {
  flex-grow: 1;
  margin: 0;
  height: 4rem;
}
/* conflicting labels are disabled and struck through in the label select */
ion-select-option.conflicting-label {
  opacity: 0.5;
  text-decoration: line-through;
}
/* AI suggestion: inline badge over the image + colored border */
#image_wrapper {
  position: relative;
  display: inline-block;
  max-width: 100%;
}
#ai_suggest_badge {
  display: none;
  position: absolute;
  top: 0.5rem;
  right: 0.5rem;
  z-index: 10;
  align-items: center;
  gap: 0.4rem;
  padding: 0.35rem 0.5rem;
  background: rgba(0, 0, 0, 0.75);
  border-radius: 0.5rem;
  color: #fff;
  font-size: 0.9rem;
  white-space: nowrap;
}
#ai_suggest_badge.show {
  display: flex;
}
#ai_suggest_badge.suggest-yes {
  box-shadow: inset 3px 0 0 #28a745;
}
#ai_suggest_badge.suggest-no {
  box-shadow: inset 3px 0 0 #dc3545;
}
#ai_suggest_badge button {
  border: none;
  border-radius: 0.3rem;
  padding: 0.15rem 0.6rem;
  font-size: 0.85rem;
  cursor: pointer;
  background: #6e7881;
  color: #fff;
}
#ai_suggest_badge.suggest-yes button.yes {
  background: #28a745;
}
#ai_suggest_badge.suggest-no button.no {
  background: #dc3545;
}
#label_image.ai-border-yes {
  outline: 4px solid #28a745;
  outline-offset: 2px;
}
#label_image.ai-border-no {
  outline: 4px solid #dc3545;
  outline-offset: 2px;
}
`)

let script = Script(/* js */ `
// Displays the next image for annotation based on selected label
function showImage(){
  const labelId = label_select.value;
  if (!labelId) {
    console.error('No label_id selected');
    return;
  }
  const projectId = getProjectId();
  console.log('showImage called with label_id:', labelId, 'project_id:', projectId);
  emit('/annotate-image/showImage', {
    label_id: labelId,
    project_id: projectId,
  })
}

// AI Assist: asks the trained AI model how well the current image matches the
// selected label, then shows an inline badge over the image with the match
// percentage and a suggested answer (YES/NO). Skipped silently when the label
// has no trained model yet.
// NOTE: use var (not let/const) for top-level bindings — the framework
// re-executes page scripts on every ws update (mount / SPA navigation),
// and re-declaring let/const in the global scope throws
// "Identifier ... has already been declared", aborting the whole script.
var lastAskedKey = null
var aiSuggestYes = null // true = suggest YES, false = suggest NO, null = none
var predictSeq = 0 // increments per request; discards stale predict responses

function isAIAssistEnabled() {
  return localStorage.getItem('ai_assist_enabled') !== '0'
}

async function askAISuggestion() {
  if (!isAIAssistEnabled()) return
  let image = document.getElementById('label_image')
  let image_id = image.dataset.imageId
  let label_id = document.getElementById('label_select').value
  // avoid asking repeatedly for the same image & label (e.g. rotation reloads
  // the image via dataURL and fires onload again) — keep the current badge
  let askedKey = label_id + ':' + image_id
  if (askedKey === lastAskedKey) return

  // new image -> clear the previous suggestion badge & border
  // (clearAISuggestion resets lastAskedKey so the same image can be
  // re-asked later, e.g. when undo returns to a suggested image —
  // so set the dedup key AFTER the clear, not before)
  clearAISuggestion()
  lastAskedKey = askedKey
  if (!image_id || !label_id) return

  let seq = ++predictSeq
  let res = await fetch_json(
    '/annotate-image/predict?label=' + label_id +
    '&image=' + image_id +
    '&project=' + getProjectId(),
    { title: 'askAISuggestion' }
  )
  if (!res || res.probability == null) return // no trained model yet
  // a newer image/label is showing (quick submit/undo while predicting)
  if (seq !== predictSeq) return
  let current = document.getElementById('label_image')
  if (!current || current.dataset.imageId !== image_id) return

  let percent = Math.round(res.probability * 100)
  showAISuggestion(percent, percent >= 50)
}

// Shows the AI suggestion badge over the image and colors the image border
function showAISuggestion(percent, suggest_yes) {
  let badge = document.getElementById('ai_suggest_badge')
  let text = document.getElementById('ai_suggest_text')
  let image = document.getElementById('label_image')
  if (!badge || !text || !image) return
  let texts = window.aiTexts || {}
  aiSuggestYes = suggest_yes
  text.textContent =
    (texts.badge || 'AI {percent}%').replace('{percent}', percent) +
    ' · ' +
    (suggest_yes ? texts.suggest_yes : texts.suggest_no)
  badge.classList.add('show')
  badge.classList.toggle('suggest-yes', suggest_yes)
  badge.classList.toggle('suggest-no', !suggest_yes)
  image.classList.remove('ai-border-yes', 'ai-border-no')
  image.classList.add(suggest_yes ? 'ai-border-yes' : 'ai-border-no')
}

// Hides the AI suggestion badge and removes the image border color
function clearAISuggestion() {
  aiSuggestYes = null
  // reset the dedup key so the same image can be re-asked later
  // (e.g. undo returns to an image that already had a suggestion)
  lastAskedKey = null
  let badge = document.getElementById('ai_suggest_badge')
  if (badge) {
    badge.classList.remove('show', 'suggest-yes', 'suggest-no')
  }
  let text = document.getElementById('ai_suggest_text')
  if (text) {
    text.textContent = ''
  }
  let image = document.getElementById('label_image')
  if (image) {
    image.classList.remove('ai-border-yes', 'ai-border-no')
  }
}

// Submits an image annotation and updates the UI with new count
function submitAnnotation(answer) {
  clearAISuggestion()
  let image = document.getElementById('label_image')
  let image_id = image.dataset.imageId
  let rotation = image.dataset.rotation || 0
  emit('/annotate-image/submit', {
    label: document.getElementById('label_select').value,
    image: image_id,
    answer,
    rotation,
    project_id: getProjectId(),
  });
}

function toggleAIAssist(event) {
  let enabled = event.target.checked
  localStorage.setItem('ai_assist_enabled', enabled ? '1' : '0')
  if (!enabled) {
    clearAISuggestion()
  }
  // blur so keyboard shortcuts (e.g. ArrowDown) work right after clicking
  event.target.blur()
}

// Syncs the AI assist toggle UI with the stored state
function initAIAssistToggle() {
  let toggle = document.getElementById('ai_assist_toggle')
  if (!toggle) return
  toggle.checked = isAIAssistEnabled()
}

// NOTE: the label_select ionChange handler is registered ONCE via event
// delegation on document (see the guarded block below). Do NOT attach it to
// the element itself — SPA navigation re-creates #label_select, and an
// element-level listener would be lost with the old element, breaking label
// switching after navigating away and back.

// Sends undo annotation request
function undoAnnotation() {
  let label_id = document.getElementById('label_select').value;
  emit('/annotate-image/undo', { label_id, project_id: getProjectId() })
}

function rotateAnnotationImage(image) {
  // NOTE: dataset values are always strings — must convert with unary +,
  // otherwise (degree + 90) does string concatenation ("90" + 90 = "9090")
  // and the rotation value gets stuck at 90 after the first click
  let degree = +image.dataset.rotation || 0
  degree = (degree + 90) % 360
  image.dataset.rotation = degree
  rotateImageInline(image)
}

function initAnnotationImage(image) {
  let degree = +image.dataset.rotation || 0
  function check() {
    if (!degree) {
      image.onload = null
      return
    }
    degree -= 90
    rotateImageInline(image)
    image.onload = check
  }
  check()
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

window.onServerMessage = window.onServerMessage || function(message) {
  console.log('Received server message:', message);
  if (message[0] === 'update-props' && message[1].includes('ion-select-option')) {
    console.log('Received update-props for select option:', message);
    updateSelectOptionText(message[1], message[2].text);
  }
  if (message[0] === 'update-text' && message[1].includes('ion-select-option')) {
    console.log('Received update-text for select option:', message);
    updateSelectOptionText(message[1], message[2]);
  }
  if (message[0] === 'update-attrs' && message[1] === '#label_image') {
    console.log('Updating label_image:', message[2]);
  }
}

// Init on first load AND after SPA navigation: DOMContentLoaded does not
// fire again on SPA navigation, so check readyState instead
// (same pattern as annotate-bounding-box.tsx initPage).
function initPage() {
  initAIAssistToggle()
  initLabelConflicts()
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initPage)
} else {
  initPage()
}

// Label switch via event delegation on document: the listener survives DOM
// replacement (SPA navigation re-creates #label_select). The guard prevents
// double registration in case the script re-executes.
if (!window.__annotateImageBound) {
  window.__annotateImageBound = true
  document.addEventListener('ionChange', function(event) {
    let target = event.target
    if (!target || target.id !== 'label_select') return
    let labelId = target.value
    console.log('label_select changed ', labelId)
    if (!labelId) {
      console.error('No label_id selected')
      return
    }
    emit('/annotate-image/showImage', {
      label_id: labelId,
      project_id: getProjectId(),
    })
    // blur so keyboard shortcuts (e.g. ArrowDown) work right after selecting
    target.blur?.()
  })
}

// Helper function to get project_id from URL params
function getProjectId() {
  const params = new URLSearchParams(window.location.search)
  return parseInt(params.get('project') || '1')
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
    var id = option.value
    var isConflicting = conflicting.indexOf(id) !== -1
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

// Keyboard shortcuts for annotating images:
//   ArrowDown  -> accept the AI suggestion (annotate as suggested)
//   ArrowLeft  -> annotate as NO  (reject)
//   ArrowRight -> annotate as YES (agree)
//   ArrowUp    -> undo last annotation
//   Esc        -> dismiss the AI suggestion (no annotation)
//   Space      -> rotate the image 90° (same as clicking the image)
// ArrowDown never opens the label select (it conflicts with the shortcut
// above) — open the select with a mouse click or Enter instead.
// When the label select overlay (alert/popover) is open, the image shortcuts
// above are disabled — the arrow keys control the label options instead
// (Ionic's built-in keyboard navigation), Space/Enter picks, Esc closes.
// Long-press detection: a single press fires once immediately.
// If the key is held for 1 second, it starts repeating continuously.
// var (not const) — see the note above about script re-execution
var LONG_PRESS_MS = 1000
var keyPressStart = {}

// Guard: the page script re-executes on every ws update (mount / SPA
// navigation); without this guard each execution would register another
// keydown listener and every shortcut would fire multiple times.
if (!window.__annotateImageKeysBound) {
  window.__annotateImageKeysBound = true
document.addEventListener('keydown', function(event) {
  const target = event.target
  const tag = target && target.tagName ? target.tagName.toLowerCase() : ''
  const key = event.key

  // While the label select overlay is open, skip the image annotation
  // shortcuts (undo/yes/no) so the arrow keys control the label options
  // via Ionic's own keyboard navigation instead.
  if (
    document.querySelector(
      'ion-alert, ion-popover, ion-modal, ion-action-sheet, ion-select-popover',
    )
  ) {
    return
  }

  // ArrowDown accepts the AI suggestion (when one is showing). Text inputs
  // still use ArrowDown to move the cursor normally.
  if (key === 'ArrowDown') {
    const isTextEntry =
      tag === 'input' ||
      tag === 'textarea' ||
      (target && target.isContentEditable)
    if (!isTextEntry) {
      event.preventDefault()
      if (!event.repeat && aiSuggestYes !== null) {
        submitAnnotation(aiSuggestYes ? 1 : 0)
      }
      return
    }
  }

  // Ignore shortcuts when typing in an input/select/textarea or contentEditable
  const isEditable =
    tag === 'input' ||
    tag === 'textarea' ||
    tag === 'select' ||
    tag === 'ion-select' ||
    (target && target.isContentEditable)
  if (isEditable) return

  // Space rotates the image 90° (same as clicking the image).
  // Must come after the isEditable check so text inputs still insert spaces.
  if (key === ' ' || event.code === 'Space') {
    // don't hijack Space when a button is focused — Space should activate it
    const isButton =
      tag === 'button' || (target.closest && target.closest('ion-button'))
    if (!isButton) {
      event.preventDefault() // avoid page scrolling
      if (!event.repeat) {
        const image = document.getElementById('label_image')
        if (image && !image.hidden) rotateAnnotationImage(image)
      }
    }
    return
  }

  // Esc dismisses the AI suggestion without annotating
  if (key === 'Escape' && aiSuggestYes !== null) {
    clearAISuggestion()
    return
  }

  const isArrow = key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp'
  if (!isArrow) return

  // Record the first press time (only on the initial keydown, not auto-repeat)
  if (!event.repeat) {
    keyPressStart[key] = Date.now()
  }

  // On auto-repeat, only fire if the key has been held for at least 1 second
  if (event.repeat && Date.now() - (keyPressStart[key] || 0) < LONG_PRESS_MS) {
    return
  }

  if (key === 'ArrowLeft') {
    const btn = document.getElementById('btn_submit_reject')
    if (btn && !btn.disabled) {
      event.preventDefault()
      submitAnnotation(0)
    }
  } else if (key === 'ArrowRight') {
    const btn = document.getElementById('btn_submit_agree')
    if (btn && !btn.disabled) {
      event.preventDefault()
      submitAnnotation(1)
    }
  } else if (key === 'ArrowUp') {
    const btn = document.getElementById('btn_undo')
    if (btn && !btn.disabled) {
      event.preventDefault()
      undoAnnotation()
    }
  }
})

// Clear the press time when the key is released
document.addEventListener('keyup', function(event) {
  delete keyPressStart[event.key]
})
}
`)

let page = (
  <>
    {style}
    <ion-header id="AnnotateImageHeader">
      <ion-toolbar>
        <ProjectPageBackButton />
        <ion-title role="heading" aria-level="1">
          <ProjectPageTitle t={pageTitle} short />
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="AnnotateImage" class="ion-no-padding">
      <Main />
    </ion-content>
    {imagePlugin.node}
    {sweetAlertPlugin.node}
    <AIScript />
    {script}
  </>
)

// Injects localized texts for the AI suggestion badge (used by the client
// script below, which is a static string and cannot use Locale directly)
function AIScript(attrs: {}, context: DynamicContext) {
  let texts = {
    badge: Locale(
      { en: 'AI {percent}%', zh_hk: 'AI {percent}%', zh_cn: 'AI {percent}%' },
      context,
    ),
    suggest_yes: Locale(
      { en: 'Suggest: YES', zh_hk: '建議：是', zh_cn: '建议：是' },
      context,
    ),
    suggest_no: Locale(
      { en: 'Suggest: NO', zh_hk: '建議：否', zh_cn: '建议：否' },
      context,
    ),
  }
  return <script>aiTexts = {JSON.stringify(texts)}</script>
}

let count_annotated_images = db
  .prepare<{ label_id: number; project_id: number }, number>(
    /* sql */ `
select count(distinct image_id)
from image_label
inner join image on image.id = image_label.image_id
where label_id = :label_id
and image.project_id = :project_id
`,
  )
  .pluck()

// Total images eligible for a label: for a child label (dependency_id set),
// only images whose parent label is annotated positive (answer = 1) count —
// images marked negative or not yet annotated for the parent are excluded,
// so the child's denominator matches its actual annotation queue.
let count_eligible_images = db
  .prepare<
    { label_id: number; dependency_id: null | number; project_id: number },
    number
  >(
    /* sql */ `
select count(*)
from image
where image.project_id = :project_id
and (
  :dependency_id is null
  or id in (
    select image_id from image_label
    where label_id = :dependency_id and answer = 1
  )
)
`,
  )
  .pluck()

// Renders the main UI for image annotation, including label selection and image display
function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  if (!user) {
    return (
      <>
        <div style="margin: auto; width: fit-content; text-align: center;">
          <p class="ion-padding ion-margin error">
            <Locale
              en="You must be logged in to annotate images"
              zh_hk="您必須登入才能標註圖片"
              zh_cn="您必须登录才能标注图像"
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

  let label = getContextLabel(context)
  let label_id = label?.id! || null
  let image = label ? getNextImageForLabel(label.id!, project_id) : null
  let total_images = filter(proxy.image, { project_id }).length
  let has_undo =
    label &&
    !!select_previous_image_label.get({
      user_id: user.id!,
      label_id: label.id!,
      project_id: project_id,
    })
  let labels = select_project_label.all({ project_id })
  let orderedLabels = orderLabelsByHierarchy(labels)
  let conflictMap = getProjectConflictMap(project_id)

  return (
    <>
      <script>
        {'window.labelConflicts = ' + JSON.stringify(conflictMap)}
      </script>
      <div style="height: 100%; display: flex; flex-direction: column; text-align: center">
        <ion-item>
          <ion-select
            value={label_id}
            label={Locale(
              { en: 'Class Label', zh_hk: '類別標籤', zh_cn: '类別标签' },
              context,
            )}
            id="label_select"
          >
            {mapArray(orderedLabels, ({ label, treePrefix }) => {
              let annotated_images = count_annotated_images.get({
                label_id: label.id!,
                project_id: project_id,
              })
              // child labels only count images whose parent is annotated yes
              let eligible_images = count_eligible_images.get({
                label_id: label.id!,
                dependency_id: proxy.label[label.id!]?.dependency_id ?? null,
                project_id: project_id,
              })
              return (
                <ion-select-option value={label.id}>
                  {treePrefix + label.title} ({annotated_images}/
                  {eligible_images})
                </ion-select-option>
              )
            })}
          </ion-select>
        </ion-item>
        <ion-item lines="none">
          <ion-toggle
            id="ai_assist_toggle"
            checked
            onclick="toggleAIAssist(event)"
          >
            <Locale en="AI Assist" zh_hk="AI 協助" zh_cn="AI 协助" />
          </ion-toggle>
        </ion-item>
        {/* padding gives room for the AI suggestion outline (6px) around the
            image, otherwise overflow:hidden clips it (e.g. behind the toggle) */}
        <div style="flex-grow: 1; overflow: hidden; padding: 0.5rem">
          <span
            id="image_wrapper"
            style="position: relative; display: inline-block; max-width: 100%;"
          >
            <img
              data-image-id={image?.id}
              data-rotation={image?.rotation || 0}
              id="label_image"
              src={image ? `/uploads/${image.filename}` : ''}
              alt={
                <Locale
                  en="Loading image..."
                  zh_hk="載入圖片中..."
                  zh_cn="加载图像中..."
                />
              }
              style="max-height: 60vh; max-width: 100%; width: auto; height: auto; object-fit: contain;"
              onclick="rotateAnnotationImage(this)"
              onload="initAnnotationImage(this); if (window.askAISuggestion) askAISuggestion()"
              hidden={!image}
            />
            <div id="ai_suggest_badge">
              <span id="ai_suggest_text"></span>
              <button type="button" class="yes" onclick="submitAnnotation(1)">
                <Locale en="Yes" zh_hk="是" zh_cn="是" />
              </button>
              <button type="button" class="no" onclick="submitAnnotation(0)">
                <Locale en="No" zh_hk="否" zh_cn="否" />
              </button>
            </div>
          </span>
          <div
            id="no-image-message"
            style="display: flex; align-items: center; justify-content: center; height: 100%; text-align: center; padding: 2rem;"
            hidden={!!image}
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
        <div style="display: flex;" class="control-buttons">
          <ion-button
            id="btn_submit_reject"
            size="large"
            color="danger"
            onclick="submitAnnotation(0)"
            title={
              <Locale
                en="Annotate as not having the label"
                zh_hk="標註為沒有標籤"
                zh_cn="标注为没有标签"
              />
            }
            disabled={!image}
          >
            <ion-icon name="close" slot="icon-only"></ion-icon>
          </ion-button>
          <ion-button
            id="btn_undo"
            size="large"
            color="warning"
            onclick="undoAnnotation()"
            title={<Locale en="Undo" zh_hk="還原" zh_cn="还原" />}
            disabled={!has_undo}
          >
            <ion-icon name="arrow-undo" slot="icon-only"></ion-icon>
          </ion-button>
          <ion-button
            id="btn_submit_agree"
            size="large"
            color="success"
            onclick="submitAnnotation(1)"
            title={
              <Locale
                en="Annotate as having the label"
                zh_hk="標註為有標籤"
                zh_cn="标注为有标签"
              />
            }
            disabled={!image}
          >
            <ion-icon name="checkmark" slot="icon-only"></ion-icon>
          </ion-button>
        </div>
      </div>
    </>
  )
}

// Next image for a label. If dependency_id is set, only show images where the
// dependency (parent label) is already annotated as positive (answer = 1) —
// images marked negative or not yet annotated for the parent are skipped.
let select_next_image = db.prepare<
  { label_id: number; dependency_id: null | number; project_id: number },
  { id: number; filename: string; rotation: number | null }
>(/* sql */ `
select image.id, image.filename, image.rotation
from image
where image.project_id = :project_id
and id not in (
  select image_id from image_label
  where label_id = :label_id
)
and (
  :dependency_id is null
  or id in (
    select image_id from image_label
    where label_id = :dependency_id and answer = 1
  )
)
`)

function getNextImageForLabel(label_id: number, project_id: number) {
  let label = proxy.label[label_id]
  let dependency_id = label?.dependency_id ?? null
  return select_next_image.get({ label_id, dependency_id, project_id })
}

// Fetches the next unannotated image for a given label and user
async function getNextImage(context: ExpressContext) {
  let { req } = context
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to annotate image'
    let label_id = +req.query.label!
    let project_id = +req.query.project! || 1
    if (!label_id) throw 'missing label'
    let image = getNextImageForLabel(label_id, project_id)
    return { image }
  } catch (error) {
    return { error: String(error) }
  }
}

// Predicts how well the current image matches the selected label with the
// trained AI model (best checkpoint). Returns null probability when the
// label has no trained model yet, so the client can skip the suggestion.
async function predictImage(context: ExpressContext) {
  let { req } = context
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to annotate image'
    let label_id = +req.query.label!
    let image_id = +req.query.image!
    let project_id = +req.query.project! || 1
    if (!label_id) throw 'missing label'
    if (!image_id) throw 'missing image'

    // Only suggest when a trained model exists (best checkpoint). Without
    // this check getBestClassifierModel would return a fresh untrained model.
    let modelDir = `saved_models/project-${project_id}/best/label-${label_id}`
    if (!existsSync(join(modelDir, 'model.json'))) {
      return { probability: null }
    }

    let label = proxy.label[label_id]
    let image = proxy.image[image_id]
    if (!label) throw 'label not found'
    if (!image) throw 'image not found'

    let model = await getBestClassifierModel(label, project_id)
    let embedding = await baseModel.imageFileToEmbedding(
      join(env.UPLOAD_DIR, image.filename!),
    )
    let prediction = model.classifierModel.predict(embedding) as tf.Tensor
    // Apply softmax since the output layer uses 'linear' activation
    let softmax = tf.softmax(prediction)
    let probabilities = (await softmax.array()) as number[][]
    prediction.dispose()
    softmax.dispose()
    embedding.dispose()
    return { probability: probabilities[0][1] } // probability of 'yes'
  } catch (error) {
    return { error: String(error) }
  }
}

// Selects the last image_label for the current user (for undo)
let select_previous_image_label = db.prepare<
  { user_id: number; label_id: number; project_id: number },
  { id: number; image_id: number }
>(/* sql */ `
select image_label.id, image_label.image_id
from image_label
inner join image on image.id = image_label.image_id
where image_label.user_id = :user_id
and image_label.label_id = :label_id
and image.project_id = :project_id
order by image_label.created_at desc
limit 1
`)

let showImageParser = object({
  label_id: id(),
  project_id: id(),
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
    console.log(
      `ShowImage: Processing label_id=${label_id}, user_id=${user_id}, project_id=${project_id}`,
    )

    // clear current image
    context.ws.send([
      'update-attrs',
      '#label_image',
      {
        'src': '',
        'data-image-id': '',
        'data-rotation': 0,
        'hidden': true,
      },
    ])

    // check if label exists (skip images already marked negative for dependency)
    let next_image = getNextImageForLabel(label_id, project_id)
    console.log(`ShowImage: next_image for label_id=${label_id}:`, next_image)

    // if no image found, return error
    if (!next_image) {
      // if no image found, disable submit AGREE & REJECT button
      context.ws.send(['update-attrs', '#btn_submit_agree', { disabled: true }])
      context.ws.send([
        'update-attrs',
        '#btn_submit_reject',
        { disabled: true },
      ])
      context.ws.send(['update-attrs', '#no-image-message', { hidden: false }])
    } else {
      // if image found, enable submit AGREE & REJECT button
      context.ws.send([
        'update-attrs',
        '#btn_submit_agree',
        { disabled: false },
      ])
      context.ws.send([
        'update-attrs',
        '#btn_submit_reject',
        { disabled: false },
      ])
      context.ws.send(['update-attrs', '#no-image-message', { hidden: true }])
    }

    // if found previous image on current label & user > enable undo button
    let last_annotation = select_previous_image_label.get({
      user_id,
      label_id,
      project_id,
    })
    context.ws.send([
      'update-attrs',
      '#btn_undo',
      { disabled: !last_annotation },
    ])

    context.ws.send([
      'update-attrs',
      '#label_image',
      {
        'src': next_image ? `/uploads/${next_image.filename}` : '',
        'data-image-id': next_image ? next_image.id : '',
        'data-rotation': next_image ? next_image.rotation || 0 : 0,
        'hidden': !next_image,
      },
    ])

    // enable undo button
    if (next_image) {
      context.ws.send([
        'eval',
        `label_image.onload = () => { initAnnotationImage(label_image); askAISuggestion() }
         // the load event may have fired before this eval ran (cached image)
         // or the src may be unchanged (same next image for the new label) —
         // trigger the AI suggestion now so the badge matches the new label
         if (label_image.complete && label_image.naturalWidth) askAISuggestion()`,
      ])
    }

    throw EarlyTerminate
  } catch (error) {
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send(showError(error))
    }
    throw EarlyTerminate
  }
}

let undoAnnotationParser = object({
  label_id: id(),
  project_id: id(),
})

// Reverts the last annotation for a label and updates the UI
function UndoAnnotation(attrs: {}, context: WsContext) {
  try {
    // Initialize error handling utility for throwing localized errors
    let throws = makeThrows(context)
    // Retrieve authenticated user ID from WebSocket context
    let user_id = getAuthUserId(context)!
    // Check if user is logged in; throw error if not
    if (!user_id)
      throws({
        en: 'You must be logged in to undo annotation',
        zh_hk: '您必須登入才能還原標註',
        zh_cn: '您必须登录才能还原标注',
      })

    // Extract request body from WebSocket context
    let body = getContextFormBody(context)
    // Parse and validate input to extract label_id
    let input = undoAnnotationParser.parse(body)
    let label_id = input.label_id
    let project_id = input.project_id

    // Query the database for the most recent annotation for the label and user
    let last_annotation = select_previous_image_label.get({
      user_id,
      label_id,
      project_id,
    })
    // Throw error if no previous annotation exists
    if (!last_annotation) {
      // if no previous image > disable undo button
      context.ws.send(['update-attrs', '#btn_undo', { disabled: true }])
      throws({
        en: 'No previous annotation to undo',
        zh_hk: '沒有之前的標註可以還原',
        zh_cn: '没有之前的标注可以还原',
      })
    }

    // Retrieve the image associated with the last annotation
    let image = proxy.image[last_annotation!.image_id]
    // Delete the last annotation from the database
    delete proxy.image_label[last_annotation!.id]
    // Log the deletion of the annotation
    console.log(`UndoAnnotation: Deleted image_label id=${last_annotation!.id}`)

    // Calculate the updated count of annotated images
    let new_count = count_annotated_images.get({ label_id, project_id })
    // Log the new count for debugging
    console.log(`UndoAnnotation: new_count=${new_count}, label_id=${label_id}`)
    // Retrieve label details
    let label = proxy.label[label_id]
    // Throw error if label is not found
    if (!label) throw 'Label not found'
    // Eligible total for this label (child labels only count images whose
    // parent is annotated yes)
    let eligible_images = count_eligible_images.get({
      label_id,
      dependency_id: label.dependency_id ?? null,
      project_id,
    })
    // Construct new text for the label select option
    let allLabels = select_project_label.all({ project_id })
    let prefixById = getLabelTreePrefixMap(allLabels)
    let newText = `${prefixById.get(label_id) ?? ''}${label.title} (${new_count}/${eligible_images})`
    // Update the select option text via WebSocket
    context.ws.send([
      'update-text',
      `#label_select ion-select-option[value="${label_id}"]`,
      newText,
    ])
    // Refresh every other label's count: undoing a parent's yes shrinks its
    // children's eligible totals, and undoing a conflict's answer changes the
    // other side's annotated count — a full refresh keeps all options correct.
    for (let other of allLabels) {
      if (other.id === label_id) continue
      let otherLabel = proxy.label[other.id!]
      if (!otherLabel) continue
      let otherCount = count_annotated_images.get({
        label_id: other.id!,
        project_id,
      })
      let otherEligible = count_eligible_images.get({
        label_id: other.id!,
        dependency_id: otherLabel.dependency_id ?? null,
        project_id,
      })
      context.ws.send([
        'update-text',
        `#label_select ion-select-option[value="${other.id}"]`,
        `${prefixById.get(other.id!) ?? ''}${otherLabel.title} (${otherCount}/${otherEligible})`,
      ])
    }
    // Trigger UI refresh for the ion-select component
    context.ws.send([
      'eval',
      `let ionSelect = document.querySelector('ion-select#label_select');
       if (ionSelect) {
         ionSelect.forceUpdate?.()
       }`,
    ])

    // Send batch WebSocket messages to update UI elements
    context.ws.send([
      'batch',
      [
        // Update image element attributes to show the previously annotated image
        [
          'update-attrs',
          '#label_image',
          {
            'src': `/uploads/${image.filename}`,
            'data-image-id': image.id,
            'data-rotation': image.rotation || 0,
            'hidden': false,
          },
        ],
        // Hide the "no image" message
        ['update-attrs', '#no-image-message', { hidden: true }],
        // Enable the "agree" button
        ['update-attrs', '#btn_submit_agree', { disabled: false }],
        // Enable the "reject" button
        ['update-attrs', '#btn_submit_reject', { disabled: false }],
      ],
    ])

    // Check if there are remaining annotations for the undo button state
    let new_last_annotation = select_previous_image_label.get({
      user_id,
      label_id,
      project_id,
    })
    // Update the "undo" button's disabled state
    context.ws.send([
      'update-attrs',
      '#btn_undo',
      { disabled: !new_last_annotation },
    ])

    // Set up client-side image rotation on load
    context.ws.send([
      'eval',
      `label_image.onload = () => { initAnnotationImage(label_image); askAISuggestion() }
       // the load event may have fired before this eval ran (cached image)
       // or the src may be unchanged (same next image for the new label) —
       // trigger the AI suggestion now so the badge matches the new label
       if (label_image.complete && label_image.naturalWidth) askAISuggestion()`,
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

let submitAnnotationParser = object({
  args: object({
    0: object({
      label: id(),
      image: id(),
      answer: values([0, 1]),
      rotation: number(),
      project_id: id(),
    }),
  }),
})

// Submits an image annotation and updates the UI with the new count
function SubmitAnnotation(attrs: {}, context: WsContext) {
  try {
    // Retrieve authenticated user from WebSocket context
    let user = getAuthUser(context)
    // Throw error if user is not logged in
    if (!user) throw 'You must be logged in to annotate image'

    // Parse and validate input to extract annotation details
    let {
      args: { 0: input },
    } = submitAnnotationParser.parse(context)
    // Retrieve label and image from database proxy
    let label = proxy.label[input.label]
    let image = proxy.image[input.image]

    // Throw errors if label or image is not found
    if (!label) throw 'label not found'
    if (!image) throw 'image not found'

    // Update image rotation if changed
    if (image.rotation !== input.rotation) {
      image.rotation = input.rotation
    }

    // Insert new annotation record into the database
    seedRow(
      proxy.image_label,
      {
        label_id: label.id!,
        image_id: image.id!,
        user_id: user.id!,
      },
      {
        answer: +input.answer,
      },
    )

    // If marking as positive and this label has a dependency, also mark dependency as positive (precondition)
    if (+input.answer === 1 && label.dependency_id) {
      seedRow(
        proxy.image_label,
        {
          label_id: label.dependency_id,
          image_id: image.id!,
          user_id: user.id!,
        },
        { answer: 1 },
      )
    }

    // Conflict rule: marking YES forces conflicting labels to NO (they cannot
    // also be positive). Marking NO does NOT touch conflicting labels — the
    // user may still mark them yes/no freely.
    if (+input.answer === 1) {
      let conflictMap = getProjectConflictMap(image.project_id!)
      for (let conflictId of conflictMap[label.id!] || []) {
        seedRow(
          proxy.image_label,
          {
            label_id: conflictId,
            image_id: image.id!,
            user_id: user.id!,
          },
          { answer: 0 },
        )
      }
    }

    // Calculate the updated count of annotated images
    let project_id = image.project_id!
    let new_count = count_annotated_images.get({
      label_id: input.label,
      project_id: project_id!,
    })
    // Log the new count for debugging
    console.log(
      `SubmitAnnotation: new_count=${new_count}, label_id=${input.label}`,
    )
    // Eligible total for this label (child labels only count images whose
    // parent is annotated yes)
    let eligible_images = count_eligible_images.get({
      label_id: input.label,
      dependency_id: label.dependency_id ?? null,
      project_id: project_id!,
    })
    // Construct new text for the label select option
    let allLabels = select_project_label.all({ project_id: project_id! })
    let prefixById = getLabelTreePrefixMap(allLabels)
    let newText = `${prefixById.get(input.label) ?? ''}${label.title} (${new_count}/${eligible_images})`
    // Update the select option text via WebSocket
    context.ws.send([
      'update-text',
      `#label_select ion-select-option[value="${input.label}"]`,
      newText,
    ])
    // Refresh every other label's count: the conflict cascade and the
    // parent-yes cascade both change OTHER labels' annotated counts and
    // eligible totals (e.g. marking a parent yes grows its children's
    // denominators), so a full refresh keeps all options consistent.
    for (let other of allLabels) {
      if (other.id === input.label) continue
      let otherLabel = proxy.label[other.id!]
      if (!otherLabel) continue
      let otherCount = count_annotated_images.get({
        label_id: other.id!,
        project_id: project_id!,
      })
      let otherEligible = count_eligible_images.get({
        label_id: other.id!,
        dependency_id: otherLabel.dependency_id ?? null,
        project_id: project_id!,
      })
      context.ws.send([
        'update-text',
        `#label_select ion-select-option[value="${other.id}"]`,
        `${prefixById.get(other.id!) ?? ''}${otherLabel.title} (${otherCount}/${otherEligible})`,
      ])
    }
    // Trigger UI refresh for the ion-select component
    context.ws.send([
      'eval',
      `let ionSelect = document.querySelector('ion-select#label_select')
       if (ionSelect) {
         ionSelect.forceUpdate?.()
         console.log('Triggered ion-select update and ionChange event')
       }`,
    ])

    // Query the database for the next unannotated image (respecting dependency)
    let next_image = getNextImageForLabel(input.label, project_id!)
    // Send batch WebSocket messages to update UI elements
    context.ws.send([
      'batch',
      [
        // Update image element attributes to show the next image
        [
          'update-attrs',
          '#label_image',
          {
            'src': next_image ? `/uploads/${next_image.filename}` : '',
            'data-image-id': next_image ? next_image.id : '',
            'data-rotation': next_image ? next_image.rotation || 0 : 0,
            'hidden': !next_image,
          },
        ],
        // Show or hide "no image" message based on image availability
        ['update-attrs', '#no-image-message', { hidden: !!next_image }],
        // Enable or disable "agree" button based on image availability
        ['update-attrs', '#btn_submit_agree', { disabled: !next_image }],
        // Enable or disable "reject" button based on image availability
        ['update-attrs', '#btn_submit_reject', { disabled: !next_image }],
        // Enable the "undo" button after annotation
        ['update-attrs', '#btn_undo', { disabled: false }],
      ],
    ])

    // Set up client-side image rotation on load if an image is available
    if (next_image) {
      context.ws.send([
        'eval',
        `label_image.onload = () => { initAnnotationImage(label_image); askAISuggestion() }
         // the load event may have fired before this eval ran (cached image)
         // or the src may be unchanged (same next image for the new label) —
         // trigger the AI suggestion now so the badge matches the new label
         if (label_image.complete && label_image.naturalWidth) askAISuggestion()`,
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

// Defines routes for the image annotation application
let routes = {
  // Route for rendering the main annotation page
  '/annotate-image': {
    title: <ProjectPageTitle t={pageTitle} />,
    description:
      'Annotate images with yes/no answers for a selected class label',
    node: page,
  },
  // Route for fetching the next image to annotate via AJAX
  '/annotate-image/image': ajaxRoute({
    description: 'get next image to be annotated',
    api: getNextImage,
  }),
  // Route for AI prediction of the current image via AJAX
  '/annotate-image/predict': ajaxRoute({
    description: 'predict how well the image matches the label with trained AI',
    api: predictImage,
  }),
  // Route for submitting an image annotation via WebSocket
  '/annotate-image/submit': {
    title: apiEndpointTitle,
    description: 'submit image annotation',
    node: <SubmitAnnotation />,
  },
  // Route for undoing the last image annotation via WebSocket
  '/annotate-image/undo': {
    title: apiEndpointTitle,
    description: 'undo image annotation',
    node: <UndoAnnotation />,
  },
  // Route for displaying an image for the selected label via WebSocket
  '/annotate-image/showImage': {
    title: apiEndpointTitle,
    description: 'show image for selected label',
    node: <ShowImage />,
  },
} satisfies Routes

// Export the routes configuration
export default { routes }
