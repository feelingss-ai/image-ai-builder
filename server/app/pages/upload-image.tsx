import { count, filter } from 'better-sqlite3-proxy'
import { o } from '../jsx/jsx.js'
import { ajaxRoute } from '../api-route.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  ExpressContext,
  getContextFormBody,
  throwIfInAPI,
} from '../context.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { IonButton } from '../components/ion-button.js'
import { object, string } from 'cast.ts'
import { Link, Redirect } from '../components/router.js'
import { renderError } from '../components/error.js'
import { getAuthUser, getAuthUserId } from '../auth/user.js'
import { Locale, ProjectPageTitle } from '../components/locale.js'
import { proxy, User } from '../../../db/proxy.js'
import { db } from '../../../db/db.js'
import { loadClientPlugin } from '../../client-plugin.js'
import { Script } from '../components/script.js'
import { createUploadForm } from '../upload.js'
import { del, find } from 'better-sqlite3-proxy'
import { createHash } from 'crypto'
import { readFileSync } from 'fs'
import { rm } from 'fs/promises'
import { join } from 'path'
import { env } from '../../env.js'
import { MB } from '@beenotung/tslib/size.js'
import { dataURItoFile } from '@beenotung/tslib/image.js'
import { writeFileSync } from 'fs'
import { randomUUID } from 'crypto'
import {
  canEditProject,
  canViewProject,
  getContextProject,
  requireEditProjectById,
  requireViewProjectById,
} from '../context/project-context.js'
import { NoProjectMessage } from '../components/no-project-message.js'
import { NoAccessMessage } from '../components/no-access-message.js'
import { ReadOnlyNotice } from '../components/read-only-notice.js'
import { ProjectPageBackButton } from '../components/project-page-back-button.js'
import {
  getImageEmbedding,
  invalidateProjectVectorCache,
} from '../embedding.js'
import { render } from '@ionic/core/dist/types/stencil-public-runtime.js'

let pageTitle = <Locale en="Upload Image" zh_hk="上傳圖片" zh_cn="上传图片" />
let addPageTitle = (
  <Locale
    en="Add Upload Image"
    zh_hk="添加Upload Image"
    zh_cn="添加Upload Image"
  />
)

let style = Style(/* css */ `
#UploadImage #imageList {
  position: relative;
  min-height: 400px;
}
#UploadImage #imageList .image-item {
  text-align: center;
  position: absolute;
  width: 260px;
  height: 310px;
  box-sizing: border-box;
  background-color: white;
  padding: 0.5rem;
  border-radius: 0.5rem;
  z-index: 1;
  visibility: visible;
}
#UploadImage #imageList.single-column .image-item {
  width: 100%;
}
#UploadImage #imageList .image-item img {
  max-width: 250px;
  max-height: 250px;
  width: 250px;
  height: 250px;
  object-fit: contain;
}
#UploadImage #imageList .image-item--buttons {
  position: absolute;
  top: 0;
  right: 0
}
#UploadImage #imageList .image-item--filename {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
#UploadImage #imageList .image-item--template {
  display: none;
}
#UploadImage #imageList .vs-spacer {
  display: block;
  width: 100%;
  pointer-events: none;
}
#UploadImage #uploadQueueList,
#UploadImage #uploadedList {
  display: flex;
  justify-content: center;
  gap: 0.25rem;
  margin-top: 0.5rem;
  min-height: 60px;
}
#UploadImage #uploadQueueList {
  flex-wrap: wrap;
}
#UploadImage #uploadedList {
  flex-direction: row-reverse;
  flex-wrap: wrap-reverse;
}
#UploadImage #uploadQueueList .image-item,
#UploadImage #uploadedList .image-item {
  text-align: center;
  width: 60px;
  height: 60px;
  box-sizing: border-box;
  background-color: white;
  padding: 0.1rem;
  border-radius: 0.25rem;
  border: 1px solid #eee;
  overflow: hidden;
}
#UploadImage #uploadQueueList .image-item img,
#UploadImage #uploadedList .image-item img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
#UploadImage #uploadQueueList .image-item--filename,
#UploadImage #uploadedList .image-item--filename {
  display: none;
}
#UploadImage #uploadQueueList .image-item--buttons,
#UploadImage #uploadedList .image-item--buttons {
  display: none;
}
#UploadImage #uploadQueueList .image-item {
  position: relative;
}
#UploadImage #uploadQueueList .image-item--upload-progress {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  background: rgba(0, 0, 0, 0.4);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 2;
}
#UploadImage #uploadQueueList .image-item--upload-progress-bar {
  width: 80%;
  height: 6px;
  background: rgba(255, 255, 255, 0.3);
  border-radius: 3px;
  overflow: hidden;
}
#UploadImage #uploadQueueList .image-item--upload-progress-bar::after {
  content: "";
  display: block;
  height: 100%;
  width: 0%;
  background: #4caf50;
  transition: width 0.1s linear;
}
#UploadImage #uploadQueueList .image-item--upload-progress.done {
  display: none;
}
`)

let imagePlugin = loadClientPlugin({
  entryFile: 'dist/client/image.js',
})
let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})
let virtualScrollPlugin = loadClientPlugin({
  entryFile: 'dist/client/virtual-scroll.js',
})

let script = Script(/* js */ `
var imageItemTemplate = document.querySelector('#imageList .image-item')
if (imageItemTemplate && !imageItemTemplate.classList.contains('image-item--template')) {
  imageItemTemplate.classList.add('image-item--template')
}

async function pickImage(event) {
  try {
  let form = event.target.closest('form')
  let project_id = form.dataset.projectId
  let files = await selectImage({
    accept: '.jpg,.png,.webp,.heic,.gif',
    multiple: true,
  })

  // Previews render in separate containers that virtual scroll does not
  // manage, so they never collide with the virtual-scroll items or its spacer.
  // Two lists: an upload queue (pending files) and a newly-uploaded list.
  // Each is capped so the DOM stays bounded even for huge batches.
  let queueListEl = document.getElementById('uploadQueueList')
  let uploadedListEl = document.getElementById('uploadedList')
  let queueStatusEl = document.getElementById('uploadQueueStatus')
  let queueSectionEl = document.getElementById('uploadQueueSection')
  let uploadedSectionEl = document.getElementById('uploadedSection')
  let MAX_PREVIEWS = 10
  if (queueSectionEl) queueSectionEl.hidden = false
  if (uploadedSectionEl) uploadedSectionEl.hidden = false
  var queueItems = []
  var queueCount_ = Math.min(MAX_PREVIEWS, files.length)
  for (let p = 0; p < queueCount_; p++) {
    var _file = files[p]
    var imageItem = imageItemTemplate.cloneNode(true)
    imageItem.classList.remove('image-item--template')
    var image = imageItem.querySelector('img')
    image.src = URL.createObjectURL(_file)
    image.file = _file
    imageItem.querySelector('.image-item--filename').textContent = _file.name

    var uploadButton = imageItem.querySelector('.image-item--upload')
    uploadButton.setAttribute('color', 'primary')
    uploadButton.removeAttribute('disabled')

    queueListEl.appendChild(imageItem)
    queueItems[p] = imageItem
  }
  if (queueStatusEl) {
    queueStatusEl.hidden = false
    queueStatusEl.textContent = '0/' + files.length
  }
  // Next file index to add to the queue as earlier ones finish uploading.
  var nextQueueIndex = queueCount_
  for (let i = 0; i < files.length; i++) {
    var file = files[i]
    var queueItem = queueItems[i]
    var formData = new FormData()
    formData.append('image', file)
    // Use XMLHttpRequest so we can show per-image upload progress.
    var json = await new Promise(function (resolve, reject) {
      var xhr = new XMLHttpRequest()
      xhr.open('POST', '/upload-image/submit?project=' + project_id)
      xhr.upload.onprogress = function (e) {
        if (queueItem && e.lengthComputable) {
          var pct = Math.round((e.loaded / e.total) * 100)
          var bar = queueItem.querySelector('.image-item--upload-progress-bar')
          if (bar) bar.style.width = pct + '%'
        }
      }
      xhr.onload = function () {
        try { resolve(JSON.parse(xhr.responseText)) } catch (err) { reject(err) }
      }
      xhr.onerror = function () { reject(new Error('upload failed')) }
      xhr.send(formData)
    })
    if (json.error) {
      showError(json.error)
      return
    }
    // Revoke the queue preview blob URL now that the upload is done.
    if (queueItem) {
      var img = queueItem.querySelector('img')
      var blobUrl = img.getAttribute('src')
      if (blobUrl && blobUrl.startsWith('blob:')) {
        URL.revokeObjectURL(blobUrl)
      }
      var prog = queueItem.querySelector('.image-item--upload-progress')
      if (prog) prog.classList.add('done')
      queueItem.remove()
    }
    // Roll the queue: add the next pending file to keep it full.
    if (nextQueueIndex < files.length) {
      var nextFile = files[nextQueueIndex]
      var nextItem = imageItemTemplate.cloneNode(true)
      nextItem.classList.remove('image-item--template')
      var nimg = nextItem.querySelector('img')
      nimg.src = URL.createObjectURL(nextFile)
      nextItem.querySelector('.image-item--filename').textContent = nextFile.name
      queueListEl.appendChild(nextItem)
      queueItems[nextQueueIndex] = nextItem
      nextQueueIndex++
    }
    if (json.duplicate) {
      if (typeof showToast === 'function') showToast('Duplicate image skipped', 'info')
    } else {
      // Move this file into the newly-uploaded list (capped).
      var doneItem = imageItemTemplate.cloneNode(true)
      doneItem.classList.remove('image-item--template')
      var dimg = doneItem.querySelector('img')
      // Clear the template's placeholder src first so the real image doesn't
      // flash the placeholder before it loads.
      dimg.removeAttribute('src')
      dimg.src = json.url
      doneItem.querySelector('.image-item--filename').textContent = file.name
      uploadedListEl.appendChild(doneItem)
      while (uploadedListEl.childElementCount > MAX_PREVIEWS) {
        uploadedListEl.firstElementChild.remove()
      }
    }
    imageCount.textContent = json.count.toLocaleString()
    if (queueStatusEl) {
      queueStatusEl.textContent = (i + 1) + '/' + files.length
    }
  }

  // Remove any remaining queue items and refresh the virtual-scroll list
  var queueEls = queueListEl.querySelectorAll('.image-item')
  queueEls.forEach(function(el) { el.remove() })
  if (queueStatusEl) queueStatusEl.hidden = true
  if (queueSectionEl) queueSectionEl.hidden = true
  if (uploadedSectionEl) uploadedSectionEl.hidden = true
  if (typeof window.__vsRefresh === 'function') {
    window.__vsRefresh()
  }
  } catch (error) {
    showError(error)
  }
}

async function removeImage(button) {
  if (button.disabled) return
  button.disabled = true
  let form = button.closest('form')
  let project_id = form.dataset.projectId
  let imageItem = button.closest('.image-item')
  let image = imageItem.querySelector('img')
  let url = image.getAttribute('src')
  if (url.startsWith('/uploads/')) {
    let filename = url.slice('/uploads/'.length)
    let params = new URLSearchParams({ filename, project: project_id })
    let json = await fetch_json('/upload-image/remove?' + params)
    if (json.error) {
      button.disabled = false
      return
    }
    imageCount.textContent = json.count.toLocaleString()
  }
  imageItem.remove()
  // Refresh the virtual-scroll list so remaining images shift forward
  if (typeof window.__vsRefresh === 'function') {
    window.__vsRefresh()
  }
}

async function removeAllImages(event) {
  if (event.target.disabled) return
  let form = event.target.closest('form')
  let project_id = (form && form.dataset.projectId) || new URLSearchParams(window.location.search).get('project')
  if (!project_id) { showError('Missing project'); return }
  let isConfirmed
  if (typeof showConfirm === 'function') {
    isConfirmed = await showConfirm({
      title: 'Delete all images?',
      text: 'This cannot be undone. All images and their labels will be removed.',
      icon: 'warning',
      confirmButtonText: 'Delete all',
      cancelButtonText: 'Cancel',
    })
  } else {
    isConfirmed = confirm('Delete all images? This cannot be undone. All images and their labels will be removed.')
  }
  if (!isConfirmed) return
  event.target.disabled = true
  let json = await fetch_json('/upload-image/remove-all?project=' + project_id)
  if (json.error) {
    showError(json.error)
    event.target.disabled = false
    return
  }
  if (typeof showToast === 'function') showToast('All images deleted', 'success')
  location.reload()
}

function toggleLayout() {
  let params = new URLSearchParams(window.location.search)
  let currentLayout = params.get('layout')
  if (currentLayout === 'single') {
    params.delete('layout')
  } else {
    params.set('layout', 'single')
  }
  let newUrl = window.location.pathname + (params.toString() ? '?' + params.toString() : '')
  window.location.href = newUrl
}

// initVirtualScroll() is now auto-called by the virtual-scroll plugin
// after ion-content is upgraded (see client/virtual-scroll.ts)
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
    <ion-content id="UploadImage" class="ion-padding">
      <Main />
    </ion-content>
    {imagePlugin.node}
    {sweetAlertPlugin.node}
    {virtualScrollPlugin.node}
    {script}
  </>
)

let items = [
  { title: 'Android', slug: 'md' },
  { title: 'iOS', slug: 'ios' },
]

function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  let project = getContextProject(context)
  if (!project) return <NoProjectMessage />
  if (!canViewProject(user, project)) return <NoAccessMessage />
  if (!canEditProject(user, project)) return <ReadOnlyNotice />
  let project_id = project.id!
  let allImages = filter(proxy.image, { project_id })
  let totalImages = allImages.length

  let params = new URLSearchParams(context.routerMatch?.search || '')
  let layout = params.get('layout') === 'single' ? 'single' : 'multi'

  return (
    <>
      <div style="margin-bottom: 0.5rem; text-align: center">
        Showing <span id="imageCount">{totalImages}</span> images
        <ion-button
          onclick="toggleLayout()"
          size="small"
          fill="clear"
          style="margin-inline-start: 0.5rem"
        >
          <ion-icon
            name={layout === 'multi' ? 'grid' : 'list'}
            slot="icon-only"
          ></ion-icon>
        </ion-button>
      </div>
      <form style="text-align: center" data-project-id={project_id}>
        <ion-button onclick="pickImage(event)" disabled={!user}>
          <ion-icon name="cloud-upload" slot="start"></ion-icon> Upload Photos
        </ion-button>
        {!user ? (
          <IonButton url="/login">
            <ion-icon name="log-in-outline" slot="start"></ion-icon> Login
          </IonButton>
        ) : null}
        {totalImages > 0 && user ? (
          <div style="display: block; margin-top: 0.5rem">
            <ion-button
              color="danger"
              fill="outline"
              onclick="removeAllImages(event)"
            >
              <ion-icon name="trash" slot="start"></ion-icon>
              <Locale
                en="Delete all images"
                zh_hk="刪除全部圖片"
                zh_cn="删除全部图片"
              />
            </ion-button>
          </div>
        ) : null}
        <div
          id="uploadQueueStatus"
          hidden
          style="margin-top: 0.5rem; font-weight: 600;"
        ></div>
        <div id="uploadQueueSection" hidden>
          <div style="font-size: 0.75rem; color: #666; margin-top: 0.5rem;">
            <Locale en="Upload Queue" zh_hk="上傳佇列" zh_cn="上传队列" />
          </div>
          <div id="uploadQueueList"></div>
        </div>
        <div id="uploadedSection" hidden>
          <div style="font-size: 0.75rem; color: #666; margin-top: 0.5rem;">
            <Locale en="Newly Uploaded" zh_hk="新上傳" zh_cn="新上传" />
          </div>
          <div id="uploadedList"></div>
        </div>
        <div
          id="imageList"
          class={layout === 'single' ? 'single-column' : ''}
          data-project-id={project_id}
          data-layout={layout}
          data-total={totalImages}
        >
          <ImageItem
            image_url="https://picsum.photos/seed/1/200/300"
            filename="filename.jpg"
            user={user}
          />
        </div>
      </form>
    </>
  )
}

function ImageItem(attrs: {
  image_url: string
  filename: string
  user: User | null
}) {
  return (
    <div class="image-item">
      <div class="image-item--buttons">
        <ion-button color="success" disabled class="image-item--upload">
          <ion-icon name="cloud-upload-outline" slot="icon-only"></ion-icon>
        </ion-button>
        {attrs.user ? (
          <ion-button color="danger" onclick="removeImage(this)">
            <ion-icon name="trash" slot="icon-only"></ion-icon>
          </ion-button>
        ) : (
          <IonButton color="danger" url="/login">
            <ion-icon name="trash" slot="icon-only"></ion-icon>
          </IonButton>
        )}
      </div>
      <img src={attrs.image_url} />
      <div class="image-item--upload-progress">
        <div class="image-item--upload-progress-bar"></div>
      </div>
      <div class="image-item--filename">{attrs.filename}</div>
    </div>
  )
}

let addPageStyle = Style(/* css */ `
#AddUploadImage .hint {
  margin-inline-start: 1rem;
  margin-block: 0.25rem;
}
`)

function AddPage(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  if (!user) return <Redirect href="/login" />
  return (
    <>
      {addPageStyle}
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/upload-image" backText={pageTitle} />
          <ion-title role="heading" aria-level="1">
            {addPageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddUploadImage" class="ion-padding">
        <form
          method="POST"
          action="/upload-image/add/submit?project=${project_id}"
          onsubmit="emitForm(event)"
        >
          <ion-list>
            <ion-item>
              <ion-input
                name="title"
                label="Title*:"
                label-placement="floating"
                required
                minlength="3"
                maxlength="50"
              />
            </ion-item>
            <p class="hint">(3-50 characters)</p>
            <ion-item>
              <ion-input
                name="slug"
                label="Slug*: (unique url)"
                label-placement="floating"
                required
                pattern="(\w|-|\.){1,32}"
              />
            </ion-item>
            <p class="hint">
              (1-32 characters of: <code>a-z A-Z 0-9 - _ .</code>)
            </p>
          </ion-list>
          <div style="margin-inline-start: 1rem">
            <ion-button type="submit">Submit</ion-button>
          </div>
          <p>
            Remark:
            <br />
            *: mandatory fields
          </p>
          <p id="add-message"></p>
        </form>
      </ion-content>
    </>
  )
}

let submitParser = object({
  title: string({ minLength: 3, maxLength: 50 }),
  slug: string({ match: /^[\w-]{1,32}$/ }),
})

function Submit(attrs: {}, context: DynamicContext) {
  try {
    let user = getAuthUser(context)
    if (!user) throw 'You must be logged in to submit ' + pageTitle
    let body = getContextFormBody(context)
    let input = submitParser.parse(body)
    let id = items.push({
      title: input.title,
      slug: input.slug,
    })
    return <Redirect href={`/upload-image/result?id=${id}`} />
  } catch (error) {
    throwIfInAPI(error, '#add-message', context)
    return (
      <Redirect
        href={
          '/upload-image/result?' +
          new URLSearchParams({ error: String(error) })
        }
      />
    )
  }
}

function SubmitResult(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let error = params.get('error')
  let id = params.get('id')
  return (
    <>
      <ion-header>
        <ion-toolbar>
          <IonBackButton href="/upload-image/add" backText="Form" />
          <ion-title role="heading" aria-level="1">
            Submitted {pageTitle}
          </ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content id="AddUploadImage" class="ion-padding">
        {error ? (
          renderError(error, context)
        ) : (
          <>
            <p>Your submission is received (#{id}).</p>
            <Link href="/upload-image" tagName="ion-button">
              Back to {pageTitle}
            </Link>
          </>
        )}
      </ion-content>
    </>
  )
}

async function UploadImage(context: ExpressContext) {
  let { req } = context
  try {
    let user_id = getAuthUserId(context)
    if (!user_id) throw 'not login'

    let params = new URLSearchParams(context.routerMatch?.search)
    let project_id = +params.get('project')!
    if (!project_id) throw 'missing project id in url'

    requireEditProjectById(getAuthUser(context), project_id)

    let form = createUploadForm({ maxFileSize: 20 * MB })
    let [fields, files] = await form.parse(req)
    let uploadDir = env.UPLOAD_DIR
    for (let file of files.image || []) {
      let filePath = join(uploadDir, file.newFilename)
      let contentHash: string
      try {
        let buf = readFileSync(filePath)
        contentHash = createHash('sha256').update(buf).digest('hex')
      } catch {
        contentHash = ''
      }
      let existing =
        contentHash &&
        filter(proxy.image, { project_id, content_hash: contentHash })[0]
      if (existing) {
        await rm(filePath, { force: true })
        let new_count = count(proxy.image, { project_id })
        return {
          url: '/uploads/' + existing.filename,
          count: new_count,
          image_id: existing.id,
          duplicate: true,
        }
      }
      let image_id = proxy.image.push({
        original_filename: file.originalFilename || null,
        filename: file.newFilename,
        user_id,
        rotation: null,
        project_id,
        content_hash: contentHash || null,
      }) as number
      // compute and cache the embedding for find-similar (single image,
      // fast enough to await; failure must not block the upload)
      try {
        await getImageEmbedding(image_id)
      } catch (error) {
        console.error('failed to compute embedding for image', image_id, error)
      }
      let new_count = count(proxy.image, { project_id })
      let url = '/uploads/' + file.newFilename
      return { url, count: new_count, image_id }
    }
    return {}
  } catch (error) {
    return { error: String(error) }
  }
}

async function RemoveImage(context: ExpressContext) {
  let { req } = context
  try {
    let user_id = getAuthUserId(context)
    if (!user_id) throw 'not login'

    let filename = req.query.filename
    if (typeof filename !== 'string') throw 'filename is required'

    let project_id = +req.query.project!
    if (!project_id) throw 'missing project id in query'

    requireEditProjectById(getAuthUser(context), project_id)

    let image = find(proxy.image, { filename })
    if (image) {
      // Delete related records in the correct order (child tables first)
      // Delete the cached embedding
      del(proxy.image_embedding, { image_id: image.id! })
      invalidateProjectVectorCache(project_id)

      // Delete bounding box confirmations
      del(proxy.image_bounding_box_confirmation, { image_id: image.id! })

      // Delete bounding boxes
      del(proxy.image_bounding_box, { image_id: image.id! })

      // Delete image labels
      del(proxy.image_label, { image_id: image.id! })

      // Finally delete the image
      del(proxy.image, { filename })
    }
    // only delete the physical file when no other image row
    // (e.g. in another project) still references the same filename
    let stillUsed = db
      .prepare<{ filename: string }, number>(
        /* sql */ `
        select count(*) from image where filename = :filename
        `,
      )
      .pluck()
      .get({ filename })
    if (!stillUsed) {
      let file = join(env.UPLOAD_DIR, filename)
      await rm(file, { force: true })
    }
    let new_count = count(proxy.image, { project_id })
    return { count: new_count }
  } catch (error) {
    console.error(error)
    return { error: String(error) }
  }
}

async function ListImages(context: ExpressContext) {
  let { req } = context
  try {
    let project_id = +req.query.project!
    if (!project_id) throw 'missing project id in query'

    // public projects allow anonymous listing (read-only)
    requireViewProjectById(getAuthUser(context), project_id)

    let offset = +req.query.offset! || 0
    let limit = +req.query.limit! || 50
    if (limit > 200) limit = 200
    let allImages = filter(proxy.image, { project_id })
    let total = allImages.length
    // Reverse so newest images (highest id) come first
    allImages.reverse()
    let images = allImages.slice(offset, offset + limit).map(image => ({
      id: image.id,
      filename: image.filename,
      original_filename: image.original_filename,
    }))
    return { total, images }
  } catch (error) {
    console.error(error)
    return { error: String(error) }
  }
}

async function RemoveAllImages(context: ExpressContext) {
  let { req } = context
  try {
    let user_id = getAuthUserId(context)
    if (!user_id) throw 'not login'
    let { project } = req.query
    if (typeof project !== 'string') throw 'project is required'
    let project_id = +project
    if (!project_id) throw 'invalid project id'

    requireEditProjectById(getAuthUser(context), project_id)
    let images = filter(proxy.image, { project_id })
    let uploadDir = env.UPLOAD_DIR || ''

    // Capture filenames before deletion (row proxy returns undefined after delete)
    let filenames = images
      .map(image => image.filename)
      .filter((f): f is string => typeof f === 'string')

    // Delete all DB records atomically in a transaction
    db.transaction(() => {
      for (let image of images) {
        let image_id = image.id
        if (!image_id) continue

        // delete child tables first to satisfy FOREIGN KEY constraints
        del(proxy.image_embedding, { image_id })
        del(proxy.image_bounding_box_confirmation, { image_id })
        del(proxy.image_bounding_box, { image_id })
        del(proxy.image_label, { image_id })
        del(proxy.image, { id: image_id })
      }
    })()
    invalidateProjectVectorCache(project_id)

    // Delete files after successful DB transaction
    for (let filename of filenames) {
      if (uploadDir && filename) {
        let file = join(uploadDir, filename)
        await rm(file, { force: true })
      }
    }
    return { count: 0 }
  } catch (error) {
    console.error(error)
    return { error: String(error) }
  }
}

let routes = {
  '/upload-image': {
    title: <ProjectPageTitle t={pageTitle} />,
    description: 'Upload images to the project and manage uploaded images',
    node: page,
  },
  '/upload-image/submit': ajaxRoute({
    description: 'upload image',
    api: UploadImage,
  }),
  '/upload-image/remove': ajaxRoute({
    description: 'remove image',
    api: RemoveImage,
  }),
  '/upload-image/remove-all': ajaxRoute({
    description: 'remove all images in project',
    api: RemoveAllImages,
  }),
  '/upload-image/list': ajaxRoute({
    description: 'list images in project (for virtual scroll)',
    api: ListImages,
  }),
} satisfies Routes

export default { routes }
