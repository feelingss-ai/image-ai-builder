import { o } from '../jsx/jsx.js'
import { filter, find, seedRow } from 'better-sqlite3-proxy'
import { ajaxRoute } from '../api-route.js'
import { Routes } from '../routes.js'
import { title } from '../../config.js'
import Style from '../components/style.js'
import {
  DynamicContext,
  ExpressContext,
  getContextFormBody,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { Link } from '../components/router.js'
import { renderError } from '../components/error.js'
import { getAuthUser, getAuthUserId } from '../auth/user.js'
import { Locale, ProjectPageTitle } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { Script } from '../components/script.js'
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
import { array, id, object, string, values } from 'cast.ts'
import { orderLabelsByHierarchy } from '../label-order.js'

let pageTitle = (
  <Locale en="Import Dataset" zh_hk="匯入數據集" zh_cn="导入数据集" />
)

let style = Style(/* css */ `
#ImportDataset .batch-labels {
  margin-top: 1.5rem;
}
#ImportDataset [hidden] {
  display: none !important;
}
#ImportDataset .label-row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.35rem 0.5rem;
  margin-bottom: 0.5rem;
  min-width: 0;
  box-sizing: border-box;
}
#ImportDataset .label-row--child {
  margin-inline-start: min(
    calc(0.5rem + var(--label-depth, 1) * 0.75rem),
    2.5rem
  );
  padding-inline-start: 0.5rem;
  border-inline-start: 0.1875rem solid #2563eb;
}
#ImportDataset .label-row--title {
  flex: 1 1 8rem;
  min-width: 0;
  font-size: 0.85rem;
  line-height: 1.35;
  color: #344054;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
#ImportDataset .batch-label-segment {
  display: inline-grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 0.125rem;
  padding: 0.125rem;
  border-radius: 0.375rem;
  background: #eef1f5;
  flex: 0 0 auto;
}
#ImportDataset .batch-label-option {
  min-width: 2.75rem;
  min-height: 2.25rem;
  padding: 0.25rem 0.5rem;
  border: 0;
  border-radius: 0.25rem;
  background: transparent;
  color: #475467;
  font-size: 0.8rem;
  font-weight: 600;
  cursor: pointer;
  touch-action: manipulation;
}
#ImportDataset .batch-label-option.active {
  background: #ffffff;
  color: #2563eb;
  box-shadow: 0 0.0625rem 0.1875rem rgba(0, 0, 0, 0.15);
}
#ImportDataset .batch-label-option:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
`)

let imagePlugin = loadClientPlugin({
  entryFile: 'dist/client/image.js',
})
let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

let script = Script(/* js */ `
var importedImageIds = [];

window.batchLabelDeps = window.batchLabelDeps || {};
function getBatchDependentsMap() {
  var deps = window.batchLabelDeps;
  var map = {};
  for (var lid in deps) {
    var dep = deps[lid];
    if (dep != null) {
      var d = typeof dep === 'number' ? dep : parseInt(dep, 10);
      if (!map[d]) map[d] = [];
      map[d].push(typeof lid === 'number' ? lid : parseInt(lid, 10));
    }
  }
  return map;
}
function getAncestors(labelId) {
  var deps = window.batchLabelDeps;
  var out = [];
  var visited = {};
  var cur = deps[labelId] != null ? (typeof deps[labelId] === 'number' ? deps[labelId] : parseInt(deps[labelId], 10)) : null;
  while (cur && !visited[cur]) {
    visited[cur] = true;
    out.push(cur);
    cur = deps[cur] != null ? (typeof deps[cur] === 'number' ? deps[cur] : parseInt(deps[cur], 10)) : null;
  }
  return out;
}
function getDescendants(labelId, map) {
  var children = map[labelId] || [];
  var out = [].concat(children);
  for (var i = 0; i < children.length; i++) {
    out = out.concat(getDescendants(children[i], map));
  }
  return out;
}
function setBatchLabelRowValue(row, value) {
  row.dataset.value = value;
  var buttons = row.querySelectorAll('.batch-label-option');
  for (var i = 0; i < buttons.length; i++) {
    var button = buttons[i];
    var active = (button.dataset.value || '') === value;
    button.classList.toggle('active', active);
    button.setAttribute('aria-checked', active ? 'true' : 'false');
  }
}
function updateBatchChildVisibility() {
  document.querySelectorAll('.batch-label-row').forEach(function(row) {
    var labelIdStr = row.dataset.labelId;
    if (!labelIdStr) return;
    var ancestors = getAncestors(labelIdStr);
    var hiddenByParentNo = false;
    for (var i = 0; i < ancestors.length; i++) {
      var parentRow = document.querySelector('.batch-label-row[data-label-id="' + ancestors[i] + '"]');
      if (parentRow && parentRow.dataset.value === 'no') {
        hiddenByParentNo = true;
        break;
      }
    }
    if (hiddenByParentNo) {
      row.hidden = true;
      if ((row.dataset.value || '') !== '') setBatchLabelRowValue(row, '');
    } else {
      row.hidden = false;
    }
  });
}
function setupBatchLabelDepsCascade() {
  var dependentsMap = getBatchDependentsMap();
  updateBatchChildVisibility();
  document.addEventListener('click', function(e) {
    var button = e.target && e.target.closest ? e.target.closest('.batch-label-option') : null;
    if (!button || button.disabled) return;
    var row = button.closest('.batch-label-row');
    if (!row) return;
    var labelIdStr = row.dataset.labelId;
    if (!labelIdStr) return;
    var labelId = parseInt(labelIdStr, 10);
    var value = button.dataset.value || '';
    if (value === 'yes') {
      var ancestors = getAncestors(labelIdStr);
      for (var i = 0; i < ancestors.length; i++) {
        var row2 = document.querySelector('.batch-label-row[data-label-id="' + ancestors[i] + '"]');
        if (row2) setBatchLabelRowValue(row2, 'yes');
      }
      // conflicting labels cannot also be yes — force them to no
      var conflicts = (window.labelConflicts || {})[labelIdStr] || [];
      for (var k = 0; k < conflicts.length; k++) {
        var rowC = document.querySelector('.batch-label-row[data-label-id="' + conflicts[k] + '"]');
        if (rowC) setBatchLabelRowValue(rowC, 'no');
      }
    } else if (value === 'no') {
      var descendants = getDescendants(labelId, dependentsMap);
      for (var j = 0; j < descendants.length; j++) {
        var row3 = document.querySelector('.batch-label-row[data-label-id="' + descendants[j] + '"]');
        if (row3) setBatchLabelRowValue(row3, '');
      }
    }
    setBatchLabelRowValue(row, value);
    updateBatchChildVisibility();
  });
}
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupBatchLabelDepsCascade);
} else {
  setupBatchLabelDepsCascade();
}

function reportError(err) {
  var msg = err && (err.message || String(err))
  if (typeof showError === 'function') showError(msg); else alert(msg)
}

async function pickAndUpload(event) {
  var btn = event.target.closest('ion-button')
  var form = event.target.closest('form')
  var project_id = form && form.dataset.projectId
  if (!project_id) {
    reportError('Missing project')
    return
  }
  if (typeof selectImage !== 'function') {
    reportError('Image upload not ready – please refresh the page')
    return
  }
  try {
    if (btn) btn.disabled = true
    var files = await selectImage({
      accept: '.jpg,.png,.webp,.heic,.gif',
      multiple: true,
    })
    files = Array.from(files || [])
    if (files.length === 0) {
      if (btn) btn.disabled = false
      return
    }
    for (var i = 0; i < files.length; i++) {
      var _file = files[i]
      var formData = new FormData()
      formData.append('image', _file)
      var res = await fetch('/upload-image/submit?project=' + project_id, {
        method: 'POST',
        body: formData,
      })
      var json = await res.json()
      if (json.error) {
        reportError(json.error)
        break
      }
      if (json.image_id) {
        if (json.duplicate) {
          if (typeof showToast === 'function') showToast('Duplicate image skipped', 'info')
          if (importedImageIds.indexOf(json.image_id) === -1) importedImageIds.push(json.image_id)
        } else {
          importedImageIds.push(json.image_id)
        }
      }
    }
    var el = document.getElementById('importedCount')
    if (el) el.textContent = importedImageIds.length
    if (files.length > 0 && typeof showToast === 'function') {
      showToast('Uploaded ' + importedImageIds.length + ' image(s)', 'success')
    }
  } catch (error) {
    reportError(error)
  } finally {
    if (btn) btn.disabled = false
  }
}

function getBatchLabelValues() {
  let labels = []
  document.querySelectorAll('.batch-label-row').forEach(row => {
    let labelId = row.dataset.labelId
    let value = row.dataset.value || ''
    if (value === 'yes' || value === 'no') {
      labels.push({ label_id: parseInt(labelId, 10), answer: value === 'yes' ? 1 : 0 })
    }
  })
  return labels
}

async function applyLabels(event) {
  var form = event.target.closest('form')
  var project_id = form && form.dataset.projectId
  if (!project_id) { reportError('Missing project'); return }
  if (importedImageIds.length === 0) {
    reportError('No images uploaded yet')
    return
  }
  var labels = getBatchLabelValues()
  if (labels.length === 0) {
    reportError('Select at least one label (Yes or No)')
    return
  }
  var res = await fetch('/import-dataset/apply-labels?project=' + project_id, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ image_ids: importedImageIds, labels }),
  })
  var json = await res.json()
  if (json.error) {
    reportError(json.error)
    return
  }
  if (typeof showToast === 'function') {
    showToast('Labels applied to ' + importedImageIds.length + ' images', 'success')
  }
  importedImageIds = []
  var el = document.getElementById('importedCount')
  if (el) el.textContent = '0'
}
`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar>
        <ProjectPageBackButton />
        <ion-title role="heading" aria-level="1">
          <ProjectPageTitle t={pageTitle} short />
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="ImportDataset" class="ion-padding">
      <Main />
    </ion-content>
    {imagePlugin.node}
    {sweetAlertPlugin.node}
    {script}
  </>
)

function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  let project = getContextProject(context)
  if (!project) {
    return <NoProjectMessage />
  }
  if (!canViewProject(user, project)) return <NoAccessMessage />
  if (!canEditProject(user, project)) return <ReadOnlyNotice />
  let project_id = project.id!
  if (!user) {
    return (
      <p>
        <Locale en="You must be " zh_hk="您必須" zh_cn="您必须" />
        <Link href="/login">logged in</Link>
        <Locale
          en=" to import dataset."
          zh_hk=" 登入才能匯入數據集。"
          zh_cn=" 登录才能导入数据集。"
        />
      </p>
    )
  }
  let labels = filter(proxy.label, { project_id })
  let orderedLabels = orderLabelsByHierarchy(labels)
  let labelDeps: Record<string, number | null> = {}
  for (let { label } of orderedLabels) {
    if (label.id != null)
      labelDeps[String(label.id)] = label.dependency_id ?? null
  }
  return (
    <>
      {orderedLabels.length > 0 && (
        <script>
          {'window.batchLabelDeps = ' + JSON.stringify(labelDeps)}
        </script>
      )}
      {orderedLabels.length > 0 && (
        <script>
          {'window.labelConflicts = ' +
            JSON.stringify(getProjectConflictMap(project_id))}
        </script>
      )}
      <p class="ion-text-secondary">
        <Locale
          en="Upload multiple images, then set Yes/No for each label to apply to all of them at once."
          zh_hk="上傳多張圖片後，為每個標籤設定「是」或「否」，一次套用到全部圖片。"
          zh_cn="上传多张图片后，为每个标签设置「是」或「否」，一次应用到全部图片。"
        />
      </p>
      <form data-project-id={project_id}>
        <ion-button type="button" onclick="pickAndUpload(event)">
          <ion-icon name="cloud-upload" slot="start"></ion-icon>
          <Locale
            en="Select &amp; upload images"
            zh_hk="選擇並上傳圖片"
            zh_cn="选择并上传图片"
          />
        </ion-button>
        <p>
          <Locale
            en="Uploaded this batch: "
            zh_hk="本批已上傳： "
            zh_cn="本批已上传： "
          />
          <strong id="importedCount">0</strong>
          <Locale en=" images" zh_hk=" 張圖片" zh_cn=" 张图片" />
        </p>
        <div class="batch-labels">
          <h3>
            <Locale
              en="For each label, choose Yes or No (applies to all images in this batch)"
              zh_hk="為每個標籤選擇「是」或「否」（套用至本批全部圖片）"
              zh_cn="为每个标签选择「是」或「否」（应用于本批全部图片）"
            />
          </h3>
          {orderedLabels.length === 0 ? (
            <p class="ion-text-secondary">
              <Locale
                en="No labels yet. Add labels in Manage Labels first."
                zh_hk="尚無標籤。請先在「管理標籤」新增標籤。"
                zh_cn="尚无标签。请先在「管理标签」中添加标签。"
              />
            </p>
          ) : (
            mapArray(orderedLabels, ({ label, depth }) => (
              <div
                class={
                  depth > 0
                    ? 'label-row batch-label-row label-row--child'
                    : 'label-row batch-label-row'
                }
                data-label-id={label.id}
                data-value=""
                style={depth > 0 ? `--label-depth: ${depth}` : undefined}
              >
                <span class="label-row--title">{label.title}</span>
                <div
                  class="batch-label-segment"
                  role="radiogroup"
                  aria-label={label.title}
                >
                  <button
                    type="button"
                    class="batch-label-option active"
                    data-value=""
                    role="radio"
                    aria-checked="true"
                  >
                    <Locale en="Skip" zh_hk="略過" zh_cn="跳过" />
                  </button>
                  <button
                    type="button"
                    class="batch-label-option"
                    data-value="yes"
                    role="radio"
                    aria-checked="false"
                  >
                    <Locale en="Yes" zh_hk="是" zh_cn="是" />
                  </button>
                  <button
                    type="button"
                    class="batch-label-option"
                    data-value="no"
                    role="radio"
                    aria-checked="false"
                  >
                    <Locale en="No" zh_hk="否" zh_cn="否" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
        <div id="applyLabelsSection" class="batch-labels">
          <ion-button
            type="button"
            color="primary"
            onclick="applyLabels(event)"
          >
            <Locale
              en="Apply labels to uploaded images"
              zh_hk="套用標籤至已上傳圖片"
              zh_cn="应用标签到已上传图片"
            />
          </ion-button>
        </div>
      </form>
    </>
  )
}

let applyLabelsParser = object({
  image_ids: array(id()),
  labels: array(
    object({
      label_id: id(),
      answer: values([0, 1] as const),
    }),
  ),
})

function applyLabelAnswer(options: {
  image_id: number
  label_id: number
  answer: number
  user_id: number
  project_id: number
  conflictMap: Record<number, number[]>
  visited?: Set<number>
}) {
  let { image_id, label_id, answer, user_id, project_id, conflictMap } = options
  let visited = options.visited || new Set<number>()
  if (visited.has(label_id)) return
  visited.add(label_id)
  let label = proxy.label[label_id]
  if (!label || label.project_id !== project_id) {
    throw new Error('label not found')
  }
  seedRow(proxy.image_label, { image_id, label_id, user_id }, { answer })
  if (answer === 1) {
    if (label.dependency_id) {
      applyLabelAnswer({ ...options, label_id: label.dependency_id, visited })
    }
    for (let conflictId of conflictMap[label_id] || []) {
      seedRow(
        proxy.image_label,
        { image_id, label_id: conflictId, user_id },
        { answer: 0 },
      )
    }
  }
}

async function ApplyLabels(context: ExpressContext) {
  let { res } = context
  try {
    let user_id = getAuthUserId(context)
    if (!user_id) throw new Error('not login')
    let project = getContextProject(context)
    if (!project) throw new Error('missing project id in url')
    let project_id = project.id!
    let body = getContextFormBody(context)
    let input = applyLabelsParser.parse(body)
    let conflictMap = getProjectConflictMap(project_id)
    let answerByLabel = new Map(
      input.labels.map(item => [item.label_id, item.answer]),
    )
    let hasParentNo = (labelId: number): boolean => {
      let visited = new Set<number>()
      let current = proxy.label[labelId]?.dependency_id
      while (current != null && !visited.has(current)) {
        visited.add(current)
        if (answerByLabel.get(current) === 0) return true
        current = proxy.label[current]?.dependency_id
      }
      return false
    }
    for (let image_id of input.image_ids) {
      let image = proxy.image[image_id]
      if (!image || image.project_id !== project_id)
        throw new Error('image not found')
      for (let { label_id, answer } of input.labels) {
        if (hasParentNo(label_id)) continue
        applyLabelAnswer({
          image_id,
          label_id,
          answer,
          user_id,
          project_id,
          conflictMap,
        })
      }
    }
    res.json({ ok: true })
  } catch (error) {
    res.json({ error: String(error) })
  }
}

let routes = {
  '/import-dataset': {
    title: <ProjectPageTitle t={pageTitle} />,
    description: 'Upload images and set labels for the batch',
    node: page,
  },
  '/import-dataset/apply-labels': ajaxRoute({
    description: 'apply batch labels to uploaded images',
    api: ApplyLabels,
  }),
} satisfies Routes

export default { routes }
