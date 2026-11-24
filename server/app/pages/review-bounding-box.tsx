import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { apiEndpointTitle, title } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  DynamicContext,
  getContextFormBody,
  throwIfInAPI,
  WsContext,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { ProjectPageBackButton } from '../components/project-page-back-button.js'
import { id, number, object, string } from 'cast.ts'
import { Link, Redirect } from '../components/router.js'
import { renderError } from '../components/error.js'
import { getAuthUser } from '../auth/user.js'
import { evalLocale, Locale } from '../components/locale.js'
import { proxy } from '../../../db/proxy.js'
import { db } from '../../../db/db.js'
import { Script } from '../components/script.js'
import { EarlyTerminate } from '../../exception.js'
import { nodeToVNode } from '../jsx/vnode.js'
import { filter, pick } from 'better-sqlite3-proxy'
import {
  canEditProject,
  canViewProject,
  getContextProject,
  select_project_label,
} from '../context/project-context.js'
import { NoProjectMessage } from '../components/no-project-message.js'
import { NoAccessMessage } from '../components/no-access-message.js'
import { ReadOnlyNotice } from '../components/read-only-notice.js'

let pageTitle = (
  <Locale en="Review Bounding Box" zh_hk="審視邊界框" zh_cn="审阅边界框" />
)

let style = Style(/* css */ `
#ReviewBoundingBox {
  /* max displayed image height; width is limited by the column width */
  --review-bbox-img-max-height: 400px;
}

ion-col {
  background-color:rgb(218, 215, 215);
  margin: 10px;
  padding: 10px;
  border-radius: 10px;
}

.image-item img {
  display: block;
  max-width: 100%;
  max-height: var(--review-bbox-img-max-height);
  width: auto;
  height: auto;
  object-fit: contain;
}

.image-item > div[style*="position: relative"] {
  line-height: 0;
}

.image-item > div[style*="position: relative"] > canvas {
  max-width: 100%;
  max-height: var(--review-bbox-img-max-height);
  width: auto;
  height: auto;
}
`)

let script = Script(/* js */ `
(function(){
  // Note: do NOT early-return here. On SPA navigation the page content is
  // replaced via WebSocket, which creates new <ion-select> elements that
  // need their ionChange handlers bound. The MutationObserver attachment
  // below is guarded separately so it is only attached once.

  const getLabelSelect = () => document.querySelector('#label_select');
  const getBoxCountSelect = () => document.querySelector('#box_count_select');

  let label_id = 1;
  let box_count = 1;

  function getProjectId() {
    const params = new URLSearchParams(window.location.search);
    return +params.get('project') || 0;
  }
  let project_id = getProjectId();

  function readSelectValues() {
    const label_select = getLabelSelect();
    const box_count_select = getBoxCountSelect();
    if (label_select && typeof label_select.value !== 'undefined') {
      label_id = +label_select.value;
    }
    if (box_count_select && typeof box_count_select.value !== 'undefined') {
      box_count = +box_count_select.value;
    }
  }

  function bindSelectHandlers() {
    const label_select = getLabelSelect();
    const box_count_select = getBoxCountSelect();

    if (label_select && !label_select.dataset.bound) {
      label_select.addEventListener('ionChange', (event) => {
        const newLabelId = +event.detail.value;
        label_id = newLabelId;

        // Update URL with new label parameter
        const url = new URL(window.location);
        url.searchParams.set('label', label_id);
        window.history.pushState({}, '', url);
        submitBoxCount();
        if (typeof emit === 'function') {
          emit('/review-bounding-box/label-changed', { label_id, project_id })
        }
      })
      label_select.dataset.bound = '1'
    }

    if (box_count_select && !box_count_select.dataset.bound) {
      box_count_select.addEventListener('ionChange', (event) => {
        box_count = +event.detail.value;
        // Update URL with new box count parameter
        const url = new URL(window.location);
        url.searchParams.set('box_count', box_count);
        window.history.pushState({}, '', url);
        submitBoxCount();
      })
      box_count_select.dataset.bound = '1'
    }
  }

  //send selected image label and box count to server
  function submitBoxCount() {
    if (typeof emit !== 'function') return
    emit('/review-bounding-box/submit-box-count', {
      label_id,
      box_count,
      project_id,
    })
  }

  // draw multiple bounding boxes on the single canvas located by image_id
  function _drawBoundingBoxes(image) {
    // boxes: Array of { x, y, width, height, angle } objects

    const image_id = image.dataset.imageId
    const canvas = image.parentElement.querySelector('canvas')
    let boxes = []
    try {
      boxes = JSON.parse(image.dataset.boxes || '[]') || []
    } catch (e) {
      console.error('invalid boxes json for image_id:', image_id, e)
      boxes = []
    }

    if (!canvas || !image) {
      console.error('Canvas or image not found for image_id:', image_id);
      return;
    }

    if(!image.clientWidth || !image.clientHeight) {
      // Stop retrying if the image has been removed from the DOM
      if (!document.body.contains(image)) return
      setTimeout(() => {
        _drawBoundingBoxes(image)
      }, 33)
      return
    }

    // The img is visually scaled down by CSS (max-width/max-height), so
    // clientWidth/clientHeight is the displayed size, not the natural size.
    // Draw boxes in displayed-pixel space by scaling the 0..1 normalized
    // coordinates with the displayed size, which keeps them aligned with
    // the scaled-down image.
    const displayWidth = image.clientWidth
    const displayHeight = image.clientHeight

    // Resize canvas to match displayed image size
    canvas.width = displayWidth;
    canvas.height = displayHeight;
    // Ensure CSS size also matches to avoid layout scaling mismatches
    canvas.style.width = displayWidth + 'px';
    canvas.style.height = displayHeight + 'px';
    canvas.style.pointerEvents = 'none';

    const context = canvas.getContext('2d');
    context.clearRect(0, 0, canvas.width, canvas.height)

    let lineWidth = Math.max(canvas.width, canvas.height) * 0.01
    context.lineWidth = lineWidth;

    boxes.forEach((box) => {
      // normalized 0..1 coords scaled to the displayed (possibly shrunk) size
      const width = box.width * displayWidth
      const height = box.height * displayHeight
      const left = box.x * displayWidth - width / 2
      const top = box.y * displayHeight - height / 2

      // Save the current context state
      context.save();

      // Translate to center of rectangle
      context.translate(left + width / 2, top + height / 2);

      // Rotate context
      let degrees = -box.rotate * 360
      let radians = degrees / 180 * Math.PI
      context.rotate(radians);

      const gradient = context.createConicGradient(0, 0, 0);
      // Create a rainbow gradient with hsl
      let n = 32;
      for(let i = 0; i <= n; i++){
        let h = 360 * i / n;
        let s = 100;
        let l = 50;
        let color = 'hsl(' + h + ',' + s + '%,' + l + '%)';
        gradient.addColorStop(i/n, color);
      }

      context.strokeStyle = gradient;

      // Draw rectangle centered at origin
      context.strokeRect(-width / 2, -height / 2, width, height);

      // Restore the context state
      context.restore();
    });
  }

  // expose for <img onload="drawBoundingBoxes(this)">
  window.drawBoundingBoxes = _drawBoundingBoxes

  // Redraw when images are swapped/updated or window size changes
  const redrawAllBoundingBoxes = () => {
    document
      .querySelectorAll('#ReviewBoundingBox img[data-image-id]')
      .forEach(img => _drawBoundingBoxes(img))
  }

  // Debounce helper
  let _rbxTimer
  const debounce = (fn, ms) => {
    clearTimeout(_rbxTimer)
    _rbxTimer = setTimeout(fn, ms)
  }

  window.addEventListener('resize', () => debounce(redrawAllBoundingBoxes, 100))

  // Observe DOM updates from WebSocket replace-in/update-in
  // Guard the observer so it is only attached once per page lifetime.
  if (!window.__reviewBoundingBoxObserver) {
    const mo = new MutationObserver(() => {
      readSelectValues()
      bindSelectHandlers()
      debounce(redrawAllBoundingBoxes, 50)
    })
    window.__reviewBoundingBoxObserver = mo
  }

  // Initialization: run immediately if the document is already loaded
  // (SPA navigation scenario), otherwise wait for DOMContentLoaded.
  // Using window.load only would miss SPA navigations because the load
  // event does not fire again after the first full page load.
  function init() {
    const root = document.getElementById('ReviewBoundingBox') || document.body
    if (root) {
      window.__reviewBoundingBoxObserver.observe(root, {
        childList: true,
        subtree: true,
        attributes: true,
      })
    }
    readSelectValues()
    bindSelectHandlers()
    redrawAllBoundingBoxes()
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})();
`)

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar>
        <ProjectPageBackButton />
        <ion-title role="heading" aria-level="1">
          {pageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="ReviewBoundingBox" class="ion-padding">
      <Main />
    </ion-content>
    {script}
  </>
)

let count_annotated_images = db
  .prepare<{ label_id: number; project_id: number }, number>(
    /* sql */ `
select count(distinct image_label.image_id)
from image_label
join image on image.id = image_label.image_id
where image_label.label_id = :label_id
and image_label.answer = 1
and image.project_id = :project_id
`,
  )
  .pluck()

// count images that have finished marking bounding box for a label in a project
let count_box_annotated_images = db
  .prepare<{ label_id: number; project_id: number }, number>(
    /* sql */ `
select count(distinct image_bounding_box.image_id)
from image_bounding_box
join image on image.id = image_bounding_box.image_id
where image_bounding_box.label_id = :label_id
and image.project_id = :project_id
`,
  )
  .pluck()

// get box count and image count by label_id
/* example:
[
  { box_count: 1, image_count: 1 },
  { box_count: 2, image_count: 2 },
]
*/
let getBoxImageCounts = db.prepare<
  { label_id: number; project_id: number },
  { box_count: number; image_count: number }
>(/* sql */ `
    with list as ( select image_bounding_box.image_id, image_bounding_box.label_id, count(distinct image_bounding_box.id) as count 
    from image_bounding_box 
    join image on image.id = image_bounding_box.image_id
    join image_label on image_label.image_id = image_bounding_box.image_id
      and image_label.label_id = image_bounding_box.label_id
      and image_label.answer = 1
    where image_bounding_box.label_id = :label_id 
    and image.project_id = :project_id
    group by image_bounding_box.image_id, image_bounding_box.label_id ) 
    select count as box_count, count(*) as image_count 
    from list 
    group by count
    union all
    select 0 as box_count, count(distinct ibc.image_id) as image_count
    from image_bounding_box_confirmation ibc
    join image on image.id = ibc.image_id
    join image_label on image_label.image_id = ibc.image_id
      and image_label.label_id = ibc.label_id
      and image_label.answer = 1
    where ibc.label_id = :label_id
    and image.project_id = :project_id
    and ibc.image_id not in (
      select ibb.image_id
      from image_bounding_box ibb
      join image ibi on ibi.id = ibb.image_id
      where ibb.label_id = :label_id
      and ibi.project_id = :project_id
    )
    order by box_count
    `)

// get image_ids by label_id and box_count like [ { image_id: 1, user_ids: '1,2' } ]
let getImageIdsUserIdsByLabelAndBoxCount = db.prepare<
  {
    label_id: number
    box_count: number
    project_id: number
  },
  { image_id: number; user_ids: string }
>(/* sql */ `
  select image_bounding_box.image_id, group_concat(distinct image_bounding_box.user_id) as  user_ids
  from image_bounding_box
  join image on image.id = image_bounding_box.image_id
  join image_label on image_label.image_id = image_bounding_box.image_id
    and image_label.label_id = image_bounding_box.label_id
    and image_label.answer = 1
  where image_bounding_box.label_id = :label_id
  and image.project_id = :project_id
  group by image_bounding_box.image_id
  having count(distinct image_bounding_box.id) = :box_count
`)

// get confirmed images that have no bounding box at all for a label
// (box_count = 0): the image was confirmed before any box was drawn
// (e.g. confirmed by mistake), so it must stay visible on the review
// page for the user to re-open it and add the missing boxes
let get_confirmed_no_box_images = db.prepare<
  { label_id: number; project_id: number },
  { image_id: number; user_ids: string }
>(/* sql */ `
  select ibc.image_id, group_concat(distinct ibc.user_id) as user_ids
  from image_bounding_box_confirmation ibc
  join image on image.id = ibc.image_id
  join image_label on image_label.image_id = ibc.image_id
    and image_label.label_id = ibc.label_id
    and image_label.answer = 1
  where ibc.label_id = :label_id
  and image.project_id = :project_id
  and ibc.image_id not in (
    select ibb.image_id
    from image_bounding_box ibb
    join image ibi on ibi.id = ibb.image_id
    where ibb.label_id = :label_id
    and ibi.project_id = :project_id
  )
  group by ibc.image_id
`)

// get image bounding boxes by image_id and label_id
/* example:[
  { x: 0.1, y: 0.2, width: 0.3, height: 0.5, rotate: 0},
  { x: 0.5, y: 0.6, width: 0.2, height: 0.6, rotate: 0.125 },
] */
let getImageBoundingBoxes = db.prepare<
  { image_id: number; label_id: number; project_id: number },
  {
    x: number
    y: number
    width: number
    height: number
    rotate: number
  }
>(/* sql */ `
  select distinct x, y, width, height, rotate
  from image_bounding_box
  join image on image.id = image_bounding_box.image_id
  join image_label on image_label.image_id = image_bounding_box.image_id
    and image_label.label_id = image_bounding_box.label_id
    and image_label.answer = 1
  where image_bounding_box.image_id = :image_id and image_bounding_box.label_id = :label_id
  and image.project_id = :project_id
  `)

// return a list of ImageItem by label_id and box_count
function getImageItem(label_id: number, box_count: number, project_id: number) {
  // box_count = 0 lists confirmed images that have no bounding box at all
  // (e.g. confirmed by mistake before annotation); they must stay visible
  // on the review page so the user can re-open them and add missing boxes
  let image_ids =
    box_count === 0
      ? get_confirmed_no_box_images.all({
          label_id: label_id,
          project_id: project_id,
        })
      : getImageIdsUserIdsByLabelAndBoxCount.all({
          label_id: label_id,
          box_count: box_count,
          project_id: project_id,
        })

  // format image_ids to [ { image_id: 1, user_ids: [1,2] } ]
  let formatted_image_ids = image_ids.map(row => ({
    image_id: row.image_id,
    user_ids: row.user_ids.split(',').map(id => Number(id)),
  }))

  type Image = (typeof images)[number]
  let images = filter(proxy.image, { project_id })
  let items = images.filter(image =>
    formatted_image_ids.map(item => item.image_id).includes(image.id!),
  )

  let imageIdToUserMap = new Map(
    formatted_image_ids.map(item => [item.image_id, item.user_ids]),
  )

  function renderImage(
    image: Image,
    boxes: {
      x: number
      y: number
      width: number
      height: number
      rotate: number
    }[],
    user_ids: number[] | undefined,
    label_id: number,
    project_id: number,
  ) {
    // Map user_ids to usernames
    let user_names =
      user_ids?.map(id => proxy.user[id]?.username).filter(Boolean) ?? []
    return (
      <ImageItem
        filename={image.filename}
        original_filename={image.original_filename}
        image_id={image.id!}
        label_id={label_id}
        project_id={project_id}
        boxes={boxes}
        user_names={user_names as string[]}
      />
    )
  }

  let images_items = mapArray(items, item => {
    let boxes = getImageBoundingBoxes.all({
      image_id: item.id!,
      label_id: label_id,
      project_id: project_id,
    })
    return renderImage(
      item,
      boxes,
      imageIdToUserMap.get(item.id!),
      label_id,
      project_id,
    )
  })

  return images_items
}

function ImageItem(attrs: {
  filename: string
  original_filename: string | null
  image_id: number
  label_id: number
  project_id: number
  boxes: {
    /** 0..1: 1 is image width */
    x: number
    /** 0..1: 1 is image height */
    y: number
    /** 0..1: 1 is image width */
    width: number
    /** 0..1: 1 is image height */
    height: number
    /** 0..1: 1 is 360 degree */
    rotate: number
  }[]
  user_names: string[]
}) {
  let editUrl = `/annotate-bounding-box?project=${attrs.project_id}&label=${attrs.label_id}&image=${attrs.image_id}&from=review`
  return (
    <ion-col size="12">
      <div class="image-item" style="text-align: center">
        <div style="position: relative; display: inline-block;">
          <img
            src={'/uploads/' + attrs.filename}
            data-image-id={attrs.image_id}
            data-boxes={JSON.stringify(attrs.boxes)}
            onload="drawBoundingBoxes(this)"
          />
          <canvas
            data-image-id={attrs.image_id}
            style="position: absolute; top: 0; left: 0;"
          ></canvas>
        </div>
        <div class="image-item--filename" style="text-align: center;">
          {attrs.original_filename}
          <br />
          {attrs.boxes.length === 0 && (
            <span style="color: #eb445a; font-size: 0.85rem;">
              <Locale
                en="No bounding box yet — needs annotation"
                zh_hk="尚無邊界框，需要補標註"
                zh_cn="尚无边界框，需要补标注"
              />
              <br />
            </span>
          )}
          {attrs.user_names.length > 0 && (
            <span style="font-size: 0.8rem;">
              {attrs.boxes.length === 0 ? (
                <Locale en="Confirmed by" zh_hk="確認者" zh_cn="确认者" />
              ) : (
                <Locale en="Annotated by" zh_hk="標註者" zh_cn="标注者" />
              )}
              : {attrs.user_names.join(', ')}
            </span>
          )}
        </div>
        <div style="margin-top: 0.5rem;">
          <ion-button
            color="primary"
            size="small"
            onclick={`goto("${editUrl}")`}
          >
            <Locale en="Edit" zh_hk="編輯" zh_cn="编辑" />
          </ion-button>
        </div>
      </div>
    </ion-col>
  )
}

function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)
  if (!user) {
    return (
      <>
        <div style="margin: auto; width: fit-content; text-align: center;">
          <p class="ion-padding ion-margin error">
            <Locale
              en="You must be logged in to review bounding box"
              zh_hk="您必須登入才能審視邊界框"
              zh_cn="您必须登录才能审阅边界框"
            />
          </p>
          <ion-button color="primary" onclick='goto("/login")'>
            <Locale en="Login" zh_hk="登入" zh_cn="登录" />
          </ion-button>
        </div>
      </>
    )
  }

  let params = new URLSearchParams(context.routerMatch?.search)

  let project = getContextProject(context)
  if (!project) return <NoProjectMessage />
  if (!canViewProject(user, project)) return <NoAccessMessage />
  if (!canEditProject(user, project)) return <ReadOnlyNotice />
  let project_id = project.id!

  let labels = select_project_label.all({ project_id })
  let label_id = +params.get('label')! || labels[0]?.id || 1
  // box_count = 0 is meaningful (confirmed images without any bounding box),
  // so only fall back to 1 when the param is missing or invalid
  let box_count_raw = params.get('box_count')
  let box_count_num =
    box_count_raw === null || box_count_raw === '' ? NaN : Number(box_count_raw)
  let box_count =
    Number.isNaN(box_count_num) || box_count_num < 0 ? 1 : box_count_num

  let images_items = getImageItem(label_id, box_count, project_id)

  return (
    <>
      <ion-item>
        <ion-select
          value={label_id}
          label={Locale(
            { en: 'Class Label', zh_hk: '類別標籤', zh_cn: '类別标签' },
            context,
          )}
          id="label_select"
        >
          {mapArray(labels, label => {
            let annotated_images = count_annotated_images.get({
              label_id: label.id!,
              project_id,
            })
            let box_annotated_images = count_box_annotated_images.get({
              label_id: label.id!,
              project_id,
            })
            return (
              <ion-select-option value={label.id}>
                {label.title} ({box_annotated_images}/{annotated_images})
              </ion-select-option>
            )
          })}
        </ion-select>
      </ion-item>
      <ion-item>
        <ion-select
          label={Locale(
            {
              en: 'Box Count',
              zh_hk: '框數',
              zh_cn: '框数',
            },
            context,
          )}
          value={box_count}
          id="box_count_select"
        >
          {mapArray(
            getBoxImageCounts
              .all({ label_id: label_id, project_id })
              .filter(item => item.image_count > 0),
            item => {
              return (
                <ion-select-option value={item.box_count}>
                  {item.box_count === 0
                    ? Locale(
                        {
                          en: '0 (no box)',
                          zh_hk: '0 (無框)',
                          zh_cn: '0 (无框)',
                        },
                        context,
                      ) + ` (${item.image_count})`
                    : `${item.box_count} (${item.image_count})`}
                </ion-select-option>
              )
            },
          )}
        </ion-select>
      </ion-item>
      <ion-grid>
        <ion-row class="ion-justify-content-center">{images_items}</ion-row>
      </ion-grid>
    </>
  )
}

let submitReviewParser = object({
  label_id: id(),
  box_count: number(),
  project_id: id(),
})

function SubmitReviewBoundingBox(attrs: {}, context: WsContext) {
  console.log('submitReviewBoundingBox')
  try {
    let user = getAuthUser(context)
    let body = getContextFormBody(context)
    let input = submitReviewParser.parse(body)
    let { label_id, box_count, project_id } = input
    console.log('label_id', label_id)
    console.log('box_count', box_count)
    console.log('project_id', project_id)

    let images_items = getImageItem(label_id, box_count, project_id)

    context.ws.send([
      'update-in',
      'ion-grid ion-row',
      nodeToVNode(images_items, context),
    ])
  } catch (error) {
    console.error(error)
  }
  throw EarlyTerminate
}

function LabelChanged(attrs: {}, context: WsContext) {
  try {
    console.log('LabelChanged')
    let parser = object({
      label_id: id(),
      project_id: id(),
    })
    let body = getContextFormBody(context)
    let input = parser.parse(body)
    let { label_id, project_id } = input
    console.log('label_id', label_id)
    console.log('project_id', project_id)

    let new_box_count_select = (
      <ion-select
        label={Locale(
          {
            en: 'Box Count',
            zh_hk: '框數',
            zh_cn: '框数',
          },
          context,
        )}
        value={1}
        id="box_count_select"
      >
        {mapArray(
          getBoxImageCounts
            .all({ label_id: label_id, project_id })
            .filter(item => item.image_count > 0),
          item => {
            return (
              <ion-select-option value={item.box_count}>
                {item.box_count === 0
                  ? Locale(
                      {
                        en: '0 (no box)',
                        zh_hk: '0 (無框)',
                        zh_cn: '0 (无框)',
                      },
                      context,
                    ) + ` (${item.image_count})`
                  : `${item.box_count} (${item.image_count})`}
              </ion-select-option>
            )
          },
        )}
      </ion-select>
    )

    context.ws.send([
      'update-in',
      'ion-select#box_count_select',
      nodeToVNode(new_box_count_select, context),
    ])
  } catch (error) {
    console.error(error)
  }
  throw EarlyTerminate
}

let routes = {
  '/review-bounding-box': {
    resolve(context) {
      let t = evalLocale(pageTitle, context)
      return {
        title: title(t),
        description: 'Review bounding boxes annotated by users on images',
        node: page,
      }
    },
  },
  '/review-bounding-box/submit-box-count': {
    title: apiEndpointTitle,
    description: 'load images for review by label and box count',
    node: <SubmitReviewBoundingBox />,
    streaming: false,
  },
  '/review-bounding-box/label-changed': {
    title: apiEndpointTitle,
    description: 'refresh box count options when the selected label changes',
    node: <LabelChanged />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
