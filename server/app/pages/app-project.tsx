import { o } from '../jsx/jsx.js'
import { PageRoute, Routes } from '../routes.js'
import { apiEndpointTitle, LayoutType } from '../../config.js'
import Style from '../components/style.js'
import {
  Context,
  WsContext,
  getContextFormBody,
  DynamicContext,
} from '../context.js'
import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { Locale, Title } from '../components/locale.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { IonButton } from '../components/ion-button.js'
import { Script } from '../components/script.js'
import { getAuthUser, getAuthUserId } from '../auth/user.js'
import { boolean, int, object, optional, string } from 'cast.ts'
import { EarlyTerminate } from '../../exception.js'
import { invalidateProjectVectorCache } from '../embedding.js'
import { proxy } from '../../../db/proxy.js'
import { nodeToVNode } from '../jsx/vnode.js'
import { db } from '../../../db/db.js'
import { ServerMessage } from '../../../client/types.js'
import { sessions } from '../session.js'
import { Link } from '../components/router.js'
import { del, filter, find, count } from 'better-sqlite3-proxy'
import { mkdirSync, rmSync, unlinkSync } from 'fs'
import { join } from 'path'
import { env } from '../../env.js'
import { IonItem } from '../components/ion-item.js'
import { capitalize } from '@beenotung/tslib/string.js'
import {
  canManageMembers,
  canManageProject,
  getProjectRole,
  isProjectOwner,
  memberRoles,
  MemberRole,
  ProjectRole,
} from '../context/project-context.js'
import { NoAccessMessage } from '../components/no-access-message.js'
import { NoProjectMessage } from '../components/no-project-message.js'
import { broadcastToUrls, sendToUser, sendToUsers } from '../push.js'
import {
  acceptInvite,
  cancelInvite,
  countPendingInvites,
  createInvite,
  declineInvite,
  findPendingInvite,
  getPendingInvitesForProject,
  getProjectMembers,
  getUserDisplayName,
  isValidMemberRole,
  removeMember,
  setMemberRole,
} from '../invite.js'

let pageTitle = <Locale en="Project List" zh_hk="項目列表" zh_cn="项目列表" />
let manageMemberTitle = (
  <Locale en="Manage Member" zh_hk="管理成員" zh_cn="管理成员" />
)

let style = Style(/* css */ `
#Project {

}

#Project ion-item {
  margin: 10px;
  overflow: visible;
}

.project-title--stats {
  font-size: 0.9rem;
}

#shareProjectModal {
  --width: min(30rem, 92vw);
  --height: auto;
}

#shareProjectModal .share-project-name {
  font-weight: 600;
  margin-bottom: 1rem;
  word-break: break-word;
}

#shareProjectModal .share-project-section {
  margin-bottom: 1rem;
}

#shareProjectModal .share-project-label {
  font-size: 0.85rem;
  color: var(--ion-color-medium, #92949c);
  margin-bottom: 0.25rem;
}

#shareProjectModal .share-project-url {
  background: var(--ion-color-light, #f4f5f8);
  border-radius: 0.5rem;
  padding: 0.5rem;
  font-size: 0.9rem;
  word-break: break-all;
}

#shareProjectModal .share-project-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
}

#shareProjectModal .share-copy-status {
  font-size: 0.85rem;
  color: var(--ion-color-medium, #92949c);
}

.project-visibility-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 0.75rem;
  padding: 1px 8px;
  border-radius: 10px;
  background: var(--ion-color-light, #f4f5f8);
  vertical-align: middle;
}

.project-visibility-badge ion-icon {
  font-size: 0.85rem;
  vertical-align: middle;
}

.project-role-badge {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 0.75rem;
  padding: 1px 8px;
  border-radius: 10px;
  background: var(--ion-color-primary-tint, #4c8dff);
  color: white;
  vertical-align: middle;
}

.project-role-badge[data-role='viewer'] {
  background: var(--ion-color-medium, #92949c);
}

.project-role-badge[data-role='admin'] {
  background: var(--ion-color-warning, #ffc409);
  color: var(--ion-color-warning-contrast, #000);
}

.manage-member-section-title {
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--ion-color-medium, #92949c);
  text-transform: uppercase;
  margin: 1.25rem 0 0.25rem;
}

.manage-member-invite-form {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 8px;
}

.manage-member-invite-form ion-input,
.manage-member-invite-form ion-select {
  flex: 1 1 160px;
  min-width: 140px;
}

.member-role-select {
  max-width: 140px;
  margin-left: auto;
  font-size: 0.85rem;
}

.pending-invite-item ion-icon[slot='start'] {
  color: var(--ion-color-warning, #ffc409);
}
`)

let script = Script(/* js */ `

alert = document.querySelector('#please-enter-new-project-name-alert')

// get new project name by alert input
function create_modify_project_alert(event) {
  event.preventDefault()
  event.stopPropagation()
  let project_id = event.currentTarget.id
  let new_project_name = ''

  alert.buttons = [{text:'OK', handler: (values) => {
    new_project_name = values.new_project_name
    emit('/project/modify-project', {project_id: project_id, project_name: new_project_name})

  }}, {text:'Cancel', role: 'cancel'}];

  alert.inputs = [
    {
      type: 'text',
      name: 'new_project_name',
      placeholder: 'New project name',
    },
  ];

    alert.present()
  }

  //send new project name to server
function create_project() {
  let new_project_name = document.querySelector('#new-project-name').value
  if (new_project_name.trim() === '') {
    document.querySelector('#project-name-empty-alert').present()
  } else {
    emit('/project/add-project', {project_name: new_project_name})
    document.querySelector('#new-project-name').value = ''
  }
}

  //send delete project id to server
function delete_project(event) {
  event.preventDefault()
  event.stopPropagation()
  let project_id = event.currentTarget.id
  emit('/project/delete-project', {project_id: project_id})
  goto('/app/project')
}

// open the share modal for a project (owner/admin)
function open_share_project_modal(event) {
  event.preventDefault()
  event.stopPropagation()
  let project_id = event.currentTarget.id
  let modal = document.getElementById('shareProjectModal')
  if (!modal) return
  let title_el = document.getElementById('project-name-' + project_id)
  let project_title = title_el ? (title_el.textContent || '').trim() : ''
  let visibility_icon = document.getElementById(
    'project-visibility-icon-' + project_id,
  )
  let icon_name = visibility_icon
    ? visibility_icon.getAttribute('name') || ''
    : ''
  let is_public = icon_name.indexOf('globe') >= 0
  modal.dataset.project_id = project_id
  modal.dataset.project_title = project_title
  document.getElementById('share-project-name').textContent = project_title
  document.getElementById('share-project-url').textContent =
    window.location.origin + '/dataset?project=' + project_id
  set_share_modal_visibility(is_public)
  let share_button = document.getElementById('share-native-button')
  if (share_button) {
    let can_share = typeof navigator.share === 'function'
    share_button.hidden = !can_share
    share_button.style.display = can_share ? '' : 'none'
  }
  let status = document.getElementById('share-copy-status')
  if (status) status.textContent = ''
  if (!modal.isOpen) modal.present()
}

function set_share_modal_visibility(is_public) {
  let modal = document.getElementById('shareProjectModal')
  if (!modal) return
  modal.dataset.is_public = is_public ? 'true' : 'false'
  let label = is_public ? modal.dataset.label_public : modal.dataset.label_private
  let button = document.getElementById('share-visibility-button')
  if (button) {
    button.setAttribute('color', is_public ? 'success' : 'medium')
    button.setAttribute('aria-pressed', is_public ? 'true' : 'false')
    button.setAttribute('aria-label', label || '')
    button.setAttribute('title', label || '')
  }
  let icon = document.getElementById('share-visibility-icon')
  if (icon) {
    icon.setAttribute(
      'name',
      is_public ? 'globe-outline' : 'lock-closed-outline',
    )
  }
  let label_el = document.getElementById('share-visibility-label')
  if (label_el) label_el.textContent = label || ''
}

function toggle_share_visibility() {
  let modal = document.getElementById('shareProjectModal')
  if (!modal) return
  let project_id = +modal.dataset.project_id
  let is_public = modal.dataset.is_public === 'true'
  set_share_modal_visibility(!is_public)
  emit('/project/set-visibility', { project_id: project_id })
}

function close_share_project_modal() {
  let modal = document.getElementById('shareProjectModal')
  if (modal) modal.dismiss()
}

function show_share_copy_status(copied) {
  let modal = document.getElementById('shareProjectModal')
  let status = document.getElementById('share-copy-status')
  if (!modal || !status) return
  status.textContent = copied
    ? modal.dataset.text_copied
    : modal.dataset.text_copy_failed
  clearTimeout(window.share_copy_status_timer)
  window.share_copy_status_timer = setTimeout(function () {
    status.textContent = ''
  }, 2000)
}

function copy_share_project_url_fallback(url) {
  try {
    let input = document.createElement('textarea')
    input.value = url
    input.setAttribute('readonly', '')
    input.style.position = 'fixed'
    input.style.opacity = '0'
    document.body.appendChild(input)
    input.select()
    let ok = document.execCommand('copy')
    input.remove()
    return ok
  } catch (error) {
    return false
  }
}

function copy_share_project_url() {
  let url_el = document.getElementById('share-project-url')
  let url = url_el ? url_el.textContent : ''
  if (!url) return
  if (
    navigator.clipboard &&
    typeof navigator.clipboard.writeText === 'function'
  ) {
    navigator.clipboard.writeText(url).then(
      () => show_share_copy_status(true),
      () => show_share_copy_status(copy_share_project_url_fallback(url)),
    )
  } else {
    show_share_copy_status(copy_share_project_url_fallback(url))
  }
}

function open_share_project_dataset() {
  let modal = document.getElementById('shareProjectModal')
  if (!modal) return
  let project_id = modal.dataset.project_id
  if (!project_id) return
  window.location.href = '/dataset?project=' + encodeURIComponent(project_id)
}

function share_project_url() {
  let modal = document.getElementById('shareProjectModal')
  let url_el = document.getElementById('share-project-url')
  let url = url_el ? url_el.textContent : ''
  if (!modal || !url) return
  let title = modal.dataset.project_title || document.title
  if (typeof navigator.share !== 'function') {
    copy_share_project_url()
    return
  }
  try {
    navigator.share({ title: title, url: url }).catch(error => {
      if (error && error.name === 'AbortError') return
      copy_share_project_url()
    })
  } catch (error) {
    copy_share_project_url()
  }
}

function manage_member(event) {
  event.stopPropagation()
  event.preventDefault()
  let project_id = event.currentTarget.id
  const url = new URL(window.location)
  url.searchParams.set('project', project_id)
  window.history.pushState({}, '', url)
  emit('/app/project/manage-member', { project_id: project_id })
}

// TODO use alert to confirm the deletion
function delete_member(event) {
  event.stopPropagation()
  event.preventDefault()
  let member_id = event.currentTarget.id
  let project_id = +event.currentTarget.dataset.project_id
  emit('/project/delete-member', {
    user_id: member_id,
    project_id: project_id,
  })
}

function add_member(event) {
  event.stopPropagation()
  event.preventDefault()
  let new_member_name = document.querySelector('#new-member-name').value
  let project_id = +event.currentTarget.dataset.project_id
  emit('/project/invite', {
    project_id: project_id,
    member_name: new_member_name,
    role: get_selected_invite_role(),
  })
  document.querySelector('#new-member-name').value = ''
}

function get_selected_invite_role() {
  let select = document.querySelector('#new-member-role')
  return (select && select.value) || 'editor'
}

function cancel_invite(event) {
  event.stopPropagation()
  event.preventDefault()
  let invite_id = +event.currentTarget.closest('[data-invite_id]').dataset
    .invite_id
  emit('/project/invite/cancel', { invite_id: invite_id })
}

function change_member_role(event) {
  event.stopPropagation()
  let user_id = +event.currentTarget.dataset.user_id
  let project_id = +event.currentTarget.dataset.project_id
  emit('/project/member/role', {
    project_id: project_id,
    user_id: user_id,
    role: event.currentTarget.value,
  })
}
`)

function ShareProjectModal(attrs: {}, context: DynamicContext) {
  return (
    <ion-modal
      id="shareProjectModal"
      backdropDismiss={true}
      data-label_public={Locale(
        {
          en: 'Public - click to make private',
          zh_hk: '公開 - 點擊設為私人',
          zh_cn: '公开 - 点击设为私人',
        },
        context,
      )}
      data-label_private={Locale(
        {
          en: 'Private - click to make public',
          zh_hk: '私人 - 點擊設為公開',
          zh_cn: '私人 - 点击设为公开',
        },
        context,
      )}
      data-text_copied={Locale(
        { en: 'Copied', zh_hk: '已複製', zh_cn: '已复制' },
        context,
      )}
      data-text_copy_failed={Locale(
        { en: 'Copy failed', zh_hk: '複製失敗', zh_cn: '复制失败' },
        context,
      )}
    >
      <div class="ion-padding">
        <h2>
          <Locale en="Share Project" zh_hk="分享項目" zh_cn="分享项目" />
        </h2>
        <p id="share-project-name" class="share-project-name"></p>
        <div class="share-project-section">
          <div class="share-project-label">
            <Locale en="Visibility" zh_hk="可見性" zh_cn="可见性" />
          </div>
          <ion-button
            id="share-visibility-button"
            onclick="toggle_share_visibility()"
          >
            <ion-icon
              id="share-visibility-icon"
              name="lock-closed-outline"
              slot="start"
            ></ion-icon>
            <span id="share-visibility-label">
              <Locale en="Private" zh_hk="私人" zh_cn="私人" />
            </span>
          </ion-button>
        </div>
        <div class="share-project-section">
          <div class="share-project-label">
            <Locale en="Share URL" zh_hk="分享連結" zh_cn="分享链接" />
          </div>
          <div id="share-project-url" class="share-project-url"></div>
        </div>
        <div class="share-project-actions">
          <ion-button fill="outline" onclick="copy_share_project_url()">
            <ion-icon name="copy-outline" slot="start"></ion-icon>
            <Locale en="Copy Link" zh_hk="複製連結" zh_cn="复制链接" />
          </ion-button>
          <ion-button
            id="share-view-dataset-button"
            fill="outline"
            onclick="open_share_project_dataset()"
          >
            <ion-icon name="globe-outline" slot="start"></ion-icon>
            <Locale en="View Dataset" zh_hk="查看數據集" zh_cn="查看数据集" />
          </ion-button>
          <ion-button id="share-native-button" onclick="share_project_url()">
            <ion-icon name="share-social-outline" slot="start"></ion-icon>
            <Locale en="Share" zh_hk="分享" zh_cn="分享" />
          </ion-button>
          <ion-button fill="clear" onclick="close_share_project_modal()">
            <Locale en="Close" zh_hk="關閉" zh_cn="关闭" />
          </ion-button>
          <span
            id="share-copy-status"
            class="share-copy-status"
            aria-live="polite"
          ></span>
        </div>
      </div>
    </ion-modal>
  )
}

let page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar color="primary">
        <ion-title role="heading" aria-level="1">
          {pageTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="Project" class="ion-padding">
      <Main />
    </ion-content>
    <ShareProjectModal />
    {script}
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('project')}
    </ion-footer>
    {fitIonFooter}
  </>
)

let manage_member_page = (
  <>
    {style}
    <ion-header>
      <ion-toolbar>
        <IonBackButton href="/app/project" backText="Project" />
        <ion-title role="heading" aria-level="1">
          {manageMemberTitle}
        </ion-title>
      </ion-toolbar>
    </ion-header>
    <ion-content id="ManageMember" class="ion-padding">
      <ManageMember />
    </ion-content>
  </>
)

//generate project item with title, id and user_id
function ProjectItem(attrs: { id: number; user_id: number }) {
  let project_id = attrs.id
  let project = proxy.project[project_id]

  let user = proxy.user[attrs.user_id] || null
  let role = user ? getProjectRole(user, project) : null

  // only owner / admin can manage members, visibility, name and deletion.
  // editors and viewers only see the project.
  let can_manage = canManageProject(user, project)
  let can_delete = isProjectOwner(user, project)

  // the project owner is shown as "Owner", never as a member role
  let role_label: ProjectRole | null =
    project.creator_id == attrs.user_id ? 'owner' : role

  let title = project.title

  let is_public = !!project.is_public

  let label_count = count(proxy.label, { project_id })
  let image_count = count(proxy.image, { project_id })

  return (
    <IonItem
      id={`project-item-${project_id}`}
      url={`/app/home?project=${project_id}`}
    >
      <h2 id={`project-title-${attrs.id}`}>
        <span id={`project-name-${attrs.id}`}>{title}</span>{' '}
        <span
          class="project-visibility-badge"
          id={`project-visibility-${attrs.id}`}
        >
          <ion-icon
            id={`project-visibility-icon-${attrs.id}`}
            name={is_public ? 'globe-outline' : 'lock-closed-outline'}
          ></ion-icon>{' '}
          <span id={`project-visibility-text-${attrs.id}`}>
            {is_public ? 'Public' : 'Private'}
          </span>
        </span>{' '}
        {role_label && role_label !== 'owner' ? (
          <span
            class="project-role-badge"
            id={`project-role-${attrs.id}`}
            data-role={role_label}
          >
            {capitalize(role_label)}
          </span>
        ) : null}{' '}
        <span class="project-title--stats">
          ({label_count || 'no'}{' '}
          <Locale en="labels" zh_hk="標籤" zh_cn="标签" />,{' '}
          {image_count || 'no'} <Locale en="images" zh_hk="圖片" zh_cn="图片" />{' '}
          )
        </span>
      </h2>
      {can_manage ? (
        <div style="margin-top: 10px; margin-left: auto; display: flex; gap: 8px;">
          {/* edit member list */}
          <ion-button
            id={attrs.id}
            onclick="manage_member(event)"
            color="warning"
          >
            <ion-icon name="person-outline"></ion-icon>
          </ion-button>

          {/* share project (visibility, URL, native share) */}
          <ion-button
            id={attrs.id}
            onclick="open_share_project_modal(event)"
            aria-label="Share project"
            title="Share project"
          >
            <ion-icon name="share-social-outline"></ion-icon>
          </ion-button>

          {/* edit project */}
          <ion-button
            id={attrs.id}
            onclick="create_modify_project_alert(event)"
          >
            <ion-icon name="create-outline"></ion-icon>
          </ion-button>

          {/* delete project - owner only */}
          {can_delete ? (
            <ion-button
              id={attrs.id}
              color="danger"
              onclick="delete_project(event)"
            >
              <ion-icon name="trash-outline"></ion-icon>
            </ion-button>
          ) : null}
        </div>
      ) : null}
    </IonItem>
  )
}

//generate member item with username, id, project_id and role
function MemberItem(attrs: {
  user_id: number
  username: string
  project_id: number
  role?: null | string
  can_manage?: boolean
}) {
  let project = proxy.project[attrs.project_id]
  let is_owner = project.creator_id == attrs.user_id
  let can_manage = attrs.can_manage !== false
  let role = normalizeRoleLabel(attrs.role)
  return (
    <ion-item id={`member-item-${attrs.user_id}`}>
      <h2 id={`member-title-${attrs.user_id}`}>{attrs.username}</h2>
      <div style="margin-top: 10px; margin-left: auto; display: flex; align-items: center; gap: 8px;">
        {is_owner ? (
          <span class="project-role-badge" data-role="owner">
            <Locale en="Owner" zh_hk="擁有人" zh_cn="拥有人" />
          </span>
        ) : can_manage ? (
          <ion-select
            class="member-role-select"
            id={`member-role-${attrs.user_id}`}
            data-user_id={attrs.user_id}
            data-project_id={attrs.project_id}
            value={role}
            interface="popover"
            onchange="change_member_role(event)"
          >
            {mapArray(memberRoles, option => (
              <ion-select-option value={option}>
                {capitalize(option)}
              </ion-select-option>
            ))}
          </ion-select>
        ) : (
          <span class="project-role-badge" data-role={role}>
            {capitalize(role)}
          </span>
        )}
        {/* if user is not owner, show delete button */}
        {!is_owner && can_manage ? (
          <ion-button
            id={attrs.user_id}
            data-project_id={attrs.project_id}
            color="danger"
            onclick="delete_member(event)"
          >
            <ion-icon name="trash-outline"></ion-icon>
          </ion-button>
        ) : null}
      </div>
    </ion-item>
  )
}

function normalizeRoleLabel(role: null | string | undefined): MemberRole {
  if (role === 'viewer' || role === 'editor' || role === 'admin') return role
  return 'editor'
}

// an invite that has been sent but not yet answered
function PendingInviteItem(attrs: {
  invite_id: number
  invitee_name: string
  role: string
}) {
  return (
    <ion-item
      class="pending-invite-item"
      id={`pending-invite-item-${attrs.invite_id}`}
    >
      <ion-icon slot="start" name="mail-unread-outline"></ion-icon>
      <h2>{attrs.invitee_name}</h2>
      <div style="margin-left: auto; display: flex; align-items: center; gap: 8px;">
        <span class="project-role-badge" data-role={attrs.role}>
          {capitalize(attrs.role)}
        </span>
        <ion-button
          data-invite_id={attrs.invite_id}
          fill="clear"
          color="danger"
          onclick="cancel_invite(event)"
        >
          <ion-icon name="close-outline"></ion-icon>
        </ion-button>
      </div>
    </ion-item>
  )
}

function Main(attrs: {}, context: Context) {
  let user = getAuthUser(context)
  let user_id = getAuthUserId(context)
  if (!user) {
    return (
      <>
        <div style="margin: auto; width: fit-content; text-align: center;">
          <p class="ion-padding ion-margin error">
            <Locale
              en="You must be logged in to select project"
              zh_hk="您必須登入才能選擇項目"
              zh_cn="您必须登录才能选择项目"
            />
          </p>
          <IonButton url="/login" color="primary">
            <Locale en="Login" zh_hk="登入" zh_cn="登录" />
          </IonButton>
        </div>
      </>
    )
  }
  let projects = filter(proxy.project_member, { user_id: user_id! })
    .map(row => row.project)
    .filter(project => !!project)

  // invites waiting for this user's answer (also shown on /app/notice)
  let pending_invites = countPendingInvites(user_id!)
  return (
    <>
      <ion-input
        id="new-project-name"
        label={Locale(
          {
            en: 'New Project Name',
            zh_hk: '新項目名稱',
            zh_cn: '新项目名称',
          },
          context,
        )}
        placeholder="e.g. Horse Pose Detection"
      ></ion-input>
      <ion-alert
        id="project-name-empty-alert"
        header={Locale(
          {
            en: 'Project name cannot be empty',
            zh_hk: '項目名稱不能為空',
            zh_cn: '项目名称不能为空',
          },
          context,
        )}
      ></ion-alert>
      <ion-alert
        id="project-exist-alert"
        header={Locale(
          {
            en: 'Project already exists',
            zh_hk: '項目已存在',
            zh_cn: '项目已存在',
          },
          context,
        )}
      ></ion-alert>
      <ion-button onclick="create_project()">
        <ion-icon name="add"></ion-icon>
        <Locale en="Create New Project" zh_hk="新增項目" zh_cn="新增项目" />
      </ion-button>
      <ion-list id="project-list" class="hover-list">
        {mapArray(projects, project => (
          <ProjectItem id={project.id!} user_id={user_id!} />
        ))}
      </ion-list>
      {pending_invites > 0 ? (
        <div style="text-align: center; margin-top: 1rem;">
          <Link href="/app/notice">
            <ion-icon name="mail-unread-outline"></ion-icon>{' '}
            <Locale
              en={`You have ${pending_invites} pending invitation(s)`}
              zh_hk={`您有 ${pending_invites} 個待處理邀請`}
              zh_cn={`您有 ${pending_invites} 个待处理邀请`}
            />
          </Link>
        </div>
      ) : null}
      <div style="text-align: center; margin-top: 1rem;">
        <Link href="/gallery">
          <ion-icon name="globe-outline"></ion-icon>{' '}
          <Locale
            en="Browse public datasets"
            zh_hk="瀏覽公開數據集"
            zh_cn="浏览公开数据集"
          />
        </Link>
      </div>
      <ion-alert
        id="unauthorized-alert"
        header={Locale(
          {
            en: 'You are not authorized to access this project',
            zh_hk: '您無權限存取此項目',
            zh_cn: '您无权限访问此项目',
          },
          context,
        )}
      ></ion-alert>
      <ion-alert
        id="please-enter-new-project-name-alert"
        header={Locale(
          {
            en: 'Please Enter New Project Name',
            zh_hk: '請輸入新項目名稱',
            zh_cn: '请输入新项目名称',
          },
          context,
        )}
      ></ion-alert>
    </>
  )
}

// TODO add field to mark if the project is public
function AddProject(attrs: {}, context: WsContext) {
  try {
    let parser = object({
      project_name: string(),
      is_public: optional(boolean()),
    })

    let user_id = getAuthUserId(context)
    let body = getContextFormBody(context)
    let input = parser.parse(body)

    if (find(proxy.project, { title: input.project_name })) {
      context.ws.send([
        'eval',
        'document.querySelector("#project-exist-alert").present()',
      ])
    } else {
      let project_id = proxy.project.push({
        title: input.project_name,
        creator_id: user_id!,
        is_public: input.is_public ?? null,
      })

      proxy.project_member.push({
        project_id,
        user_id: user_id!,
        // the creator is the owner (derived from creator_id); the row exists
        // so the project shows up in their project list
        role: null,
      })

      let new_project_item = <ProjectItem id={project_id} user_id={user_id!} />

      mkdirSync(`saved_models/project-${project_id}`, { recursive: true })
      mkdirSync(`saved_models/project-${project_id}/latest`, {
        recursive: true,
      })
      mkdirSync(`saved_models/project-${project_id}/best`, {
        recursive: true,
      })
      context.ws.send([
        'append',
        'ion-list',
        nodeToVNode(new_project_item, context),
      ])
    }
  } catch (error) {
    console.error(error)
  }
  throw EarlyTerminate
}

function ModifyProject(attrs: {}, context: DynamicContext) {
  try {
    let parser = object({
      project_id: int(),
      project_name: string(),
    })

    let body = getContextFormBody(context)
    let input = parser.parse(body)

    let project = proxy.project[input.project_id]
    if (!project) throw 'Project not found'
    let user = getAuthUser(context)
    if (!user) throw 'Login required'
    if (!canManageProject(user, project))
      throw 'Only the project owner can rename this project'

    proxy.project[input.project_id].title = input.project_name

    broadcast([
      'update-text',
      '#project-name-' + input.project_id,
      input.project_name,
    ])
  } catch (error) {
    console.error(error)
  }
  throw EarlyTerminate
}

// toggle public/private visibility of a project (owner/admin only).
// public projects are viewable by anyone and appear in the public dataset
// gallery (tasks/public-dataset-gallery.md)
let setVisibilityParser = object({
  project_id: int(),
})

function SetProjectVisibility(attrs: {}, context: WsContext) {
  try {
    let user = getAuthUser(context)
    if (!user) throw 'Login required'

    let body = getContextFormBody(context)
    let input = setVisibilityParser.parse(body)

    let project = proxy.project[input.project_id]
    if (!project) throw 'Project not found'
    if (!canManageProject(user, project))
      throw 'Only the project owner can change visibility'

    let is_public = !project.is_public
    project.is_public = is_public

    broadcast([
      'update-attrs',
      `#project-visibility-icon-${input.project_id}`,
      { name: is_public ? 'globe-outline' : 'lock-closed-outline' },
    ])
    broadcast([
      'update-text',
      `#project-visibility-text-${input.project_id}`,
      is_public ? 'Public' : 'Private',
    ])
  } catch (error) {
    console.error(error)
  }
  throw EarlyTerminate
}

function DeleteProject(attrs: {}, context: DynamicContext) {
  try {
    let parser = object({
      project_id: int(),
    })

    let body = getContextFormBody(context)
    let input = parser.parse(body)

    let project_id = input.project_id

    let project = proxy.project[project_id]
    if (!project) throw 'Project not found'
    let user = getAuthUser(context)
    if (!user) throw 'Login required'
    if (!isProjectOwner(user, project))
      throw 'Only the project owner can delete this project'

    // Get all images in the project to delete their files
    let project_images = filter(proxy.image, { project_id })
    let uploadDir = env.UPLOAD_DIR || './uploads'

    // Delete image files from uploads directory
    for (let img of project_images) {
      if (img.filename) {
        let filePath = join(uploadDir, img.filename)
        try {
          unlinkSync(filePath)
        } catch (err) {
          // File may not exist, ignore error
          console.warn(`Failed to delete image file: ${filePath}`, err)
        }
      }
    }

    // Delete all cached embeddings for images in this project
    for (let img of project_images) {
      del(proxy.image_embedding, { image_id: img.id! })
    }
    invalidateProjectVectorCache(project_id)

    // Delete all bounding box confirmations for images in this project
    for (let img of project_images) {
      del(proxy.image_bounding_box_confirmation, { image_id: img.id! })
    }

    // Delete all bounding boxes for images in this project
    for (let img of project_images) {
      del(proxy.image_bounding_box, { image_id: img.id! })
    }

    // Delete all image labels for images in this project
    for (let img of project_images) {
      del(proxy.image_label, { image_id: img.id! })
    }

    // Delete all training stats and referencing rows for labels in this project
    // (also covers orphaned images that still reference these labels by label_id)
    let project_labels = filter(proxy.label, { project_id })
    for (let label of project_labels) {
      del(proxy.image_bounding_box_confirmation, { label_id: label.id! })
      del(proxy.image_bounding_box, { label_id: label.id! })
      del(proxy.image_label, { label_id: label.id! })
      del(proxy.training_stats, { label_id: label.id! })
    }

    // Delete all labels in this project
    del(proxy.label, { project_id })

    // Delete all images in this project
    del(proxy.image, { project_id })

    // Delete all project members
    del(proxy.project_member, { project_id })

    // Delete all pending/replied invites for this project
    del(proxy.project_invite, { project_id })

    // Delete the project itself
    delete proxy.project[project_id]

    broadcast(['remove', '#project-item-' + project_id])

    // Delete saved models directory
    rmSync(`saved_models/project-${project_id}`, {
      recursive: true,
      force: true,
    })
  } catch (error) {
    console.error(error)
  }
  throw EarlyTerminate
}

//get all user_id that is in the project like 1,2,3
let get_current_project_member = db
  .prepare<{ project_id: number }, number>(
    /* sql */ `
    select user_id from project_member where project_id = :project_id
  `,
  )
  .pluck()

function ManageMember(attrs: {}, context: DynamicContext) {
  let body = getContextFormBody(context) || {}
  // project_id comes from the ws args when opened from the project list, and
  // from ?project= on a full page load / refresh
  let query = new URLSearchParams(context.routerMatch?.search || '')
  let project_id =
    +(body as { project_id?: number }).project_id! ||
    +(query.get('project') || 0)
  if (!project_id) return <NoProjectMessage />

  let project = proxy.project[project_id]
  let user = getAuthUser(context)

  // only owner / admin may see who is in the project or send invites
  if (!project || !canManageMembers(user, project)) return <NoAccessMessage />

  // the owner comes from project.creator_id, the rest from project_member
  let owner = proxy.user[project.creator_id]
  let members = getProjectMembers(project_id)
  let pending_invites = getPendingInvitesForProject(project_id)
  return (
    <>
      <div class="manage-member-section-title">
        <Locale
          en="Invite Collaborator"
          zh_hk="邀請協作者"
          zh_cn="邀请协作者"
        />
      </div>
      <div class="manage-member-invite-form">
        <ion-input
          id="new-member-name"
          label={Locale(
            {
              en: 'Username',
              zh_hk: '用戶名稱',
              zh_cn: '用户名',
            },
            context,
          )}
          placeholder={Locale(
            {
              en: 'Registered user name',
              zh_hk: '已註冊用戶名稱',
              zh_cn: '已注册用户名称',
            },
            context,
          )}
        ></ion-input>
        <ion-select
          id="new-member-role"
          label={Locale(
            { en: 'Role', zh_hk: '角色', zh_cn: '角色' },
            context,
          )}
          value="editor"
          interface="popover"
        >
          {mapArray(memberRoles, role => (
            <ion-select-option value={role}>{capitalize(role)}</ion-select-option>
          ))}
        </ion-select>
        <ion-button
          onclick="add_member(event)"
          data-project_id={project_id}
        >
          <ion-icon name="paper-plane-outline"></ion-icon>
          <Locale en="Send Invite" zh_hk="送出邀請" zh_cn="发送邀请" />
        </ion-button>
      </div>
      <ion-alert
        id="user-not-found-alert"
        header={Locale(
          {
            en: 'User not found',
            zh_hk: '用戶不存在',
            zh_cn: '用户不存在',
          },
          context,
        )}
      ></ion-alert>
      <ion-alert
        id="user-exist-alert"
        header={Locale(
          {
            en: 'User is already a member',
            zh_hk: '該用戶已是成員',
            zh_cn: '该用户已是成员',
          },
          context,
        )}
      ></ion-alert>
      <ion-alert
        id="invite-pending-alert"
        header={Locale(
          {
            en: 'An invite is already pending',
            zh_hk: '已有待處理的邀請',
            zh_cn: '已有待处理的邀请',
          },
          context,
        )}
      ></ion-alert>
      <ion-alert
        id="invite-self-alert"
        header={Locale(
          {
            en: 'You cannot invite yourself',
            zh_hk: '不能邀請自己',
            zh_cn: '不能邀请自己',
          },
          context,
        )}
      ></ion-alert>
      <ion-alert
        id="invite-owner-alert"
        header={Locale(
          {
            en: 'That user already owns this project',
            zh_hk: '該用戶已是項目擁有人',
            zh_cn: '该用户已是项目拥有人',
          },
          context,
        )}
      ></ion-alert>
      {pending_invites.length > 0 ? (
        <>
          <div class="manage-member-section-title">
            <Locale
              en="Pending Invitations"
              zh_hk="待處理邀請"
              zh_cn="待处理邀请"
            />
          </div>
          <ion-list class="hover-list">
            {mapArray(pending_invites, invite => (
              <PendingInviteItem
                invite_id={invite.id!}
                invitee_name={getUserDisplayName(invite.invitee)}
                role={invite.role}
              />
            ))}
          </ion-list>
        </>
      ) : null}
      <div class="manage-member-section-title">
        <Locale
          en="Current Members"
          zh_hk="當前成員"
          zh_cn="当前成员"
        />
      </div>
      <ion-list class="hover-list">
        {owner ? (
          <MemberItem
            user_id={owner.id!}
            username={getUserDisplayName(owner)}
            project_id={project_id}
            can_manage={false}
          />
        ) : null}
        {mapArray(members, member => (
          <MemberItem
            user_id={member.user_id}
            username={getUserDisplayName(member.user)}
            project_id={project_id}
            role={member.role}
          />
        ))}
      </ion-list>
    </>
  )
}

function DeleteMember(attrs: {}, context: WsContext) {
  try {
    let parser = object({
      user_id: int(),
      project_id: int(),
    })

    let body = getContextFormBody(context)
    let input = parser.parse(body)

    let project = proxy.project[input.project_id]
    if (!project) throw 'Project not found'
    let user = getAuthUser(context)
    if (!user) throw 'Login required'
    // owner/admin can remove anyone; a member can only remove themselves
    // (leave the project)
    if (!canManageMembers(user, project) && input.user_id !== user.id)
      throw 'Only the project owner can remove other members'
    // the owner cannot be removed from their own project
    if (project.creator_id === input.user_id)
      throw 'Cannot remove the project owner'

    removeMember(input.project_id, input.user_id)

    // remove member from member list
    context.ws.send(['remove', 'ion-list #member-item-' + input.user_id])

    // remove project from the removed member's project list
    sendToUser(input.user_id, ['remove', '#project-item-' + input.project_id])
  } catch (error) {
    console.error(error)
    context.ws.send(['eval', `showToast(${JSON.stringify(String(error))}, 'error')`])
  }
  throw EarlyTerminate
}

// Send an invite. The invitee must accept before they become a member, so
// nobody can be added to a project without consent.
function InviteMember(attrs: {}, context: WsContext) {
  try {
    let parser = object({
      project_id: int(),
      member_name: string(),
      role: optional(string()),
    })

    let body = getContextFormBody(context)
    let input = parser.parse(body)

    let project = proxy.project[input.project_id]
    if (!project) throw 'Project not found'
    let caller = getAuthUser(context)
    if (!caller) throw 'Login required'
    if (!canManageMembers(caller, project))
      throw 'Only the project owner can invite members'

    // unknown role values fall back to editor instead of being trusted
    let role: MemberRole = isValidMemberRole(input.role) ? input.role : 'editor'

    let invitee = find(proxy.user, { username: input.member_name })
    if (!invitee?.id) {
      context.ws.send([
        'eval',
        'document.querySelector("#user-not-found-alert").present()',
      ])
      throw EarlyTerminate
    }

    if (invitee.id === caller.id) {
      context.ws.send([
        'eval',
        'document.querySelector("#invite-self-alert").present()',
      ])
      throw EarlyTerminate
    }

    if (project.creator_id === invitee.id) {
      context.ws.send([
        'eval',
        'document.querySelector("#invite-owner-alert").present()',
      ])
      throw EarlyTerminate
    }

    if (
      find(proxy.project_member, {
        project_id: project.id!,
        user_id: invitee.id,
      })
    ) {
      context.ws.send([
        'eval',
        'document.querySelector("#user-exist-alert").present()',
      ])
      throw EarlyTerminate
    }

    let pending = findPendingInvite(project.id!, invitee.id)
    if (pending) {
      context.ws.send([
        'eval',
        'document.querySelector("#invite-pending-alert").present()',
      ])
      throw EarlyTerminate
    }

    let invite = createInvite({
      project_id: project.id!,
      inviter_id: caller.id!,
      invitee_id: invitee.id,
      role,
      message: null,
    })

    // the sender sees the pending invite right away
    let new_pending_item = (
      <PendingInviteItem
        invite_id={invite.id!}
        invitee_name={getUserDisplayName(invitee)}
        role={role}
      />
    )
    if (context.ws)
      context.ws.send([
        'append',
        'ion-list',
        nodeToVNode(new_pending_item, context),
      ])

    // the invitee gets a live toast and, if the notice page is open, the card
    sendToUser(invitee.id, [
      'eval',
      `showToast(${JSON.stringify(
        `You are invited to "${project.title}"`,
      )}, 'info')`,
    ])
    sendToUser(invitee.id, ['eval', 'if (window.refresh_notice) refresh_notice()'])

    // let the inviter know it was sent
    sendToUser(caller.id!, [
      'eval',
      `showToast(${JSON.stringify(
        `Invite sent to ${getUserDisplayName(invitee)}`,
      )}, 'success')`,
    ])
  } catch (error) {
    if (error !== EarlyTerminate) {
      console.error(error)
      context.ws.send([
        'eval',
        `showToast(${JSON.stringify(String(error))}, 'error')`,
      ])
    }
  }
  throw EarlyTerminate
}

function CancelInvite(attrs: {}, context: WsContext) {
  try {
    let parser = object({ invite_id: int() })
    let input = parser.parse(getContextFormBody(context))

    let invite = proxy.project_invite[input.invite_id]
    if (!invite) throw 'Invite not found'
    let caller = getAuthUser(context)
    if (!caller) throw 'Login required'
    let project = proxy.project[invite.project_id]
    if (!project) throw 'Project not found'
    if (!canManageMembers(caller, project))
      throw 'Only the project owner can cancel invites'
    if (invite.status !== 'pending') throw 'Invite is no longer pending'

    cancelInvite(invite)

    context.ws.send(['remove', `#pending-invite-item-${input.invite_id}`])
    // drop the card wherever the invitee is looking
    sendToUser(invite.invitee_id, [
      'remove',
      `#invite-card-${input.invite_id}`,
    ])
    sendToUser(invite.invitee_id, ['eval', 'if (window.refresh_notice) refresh_notice()'])
  } catch (error) {
    console.error(error)
    context.ws.send(['eval', `showToast(${JSON.stringify(String(error))}, 'error')`])
  }
  throw EarlyTerminate
}


function broadcast(message: ServerMessage) {
  broadcastToUrls(['/app/project', '/project/'], message)
}

// Accept/decline are called from the notice inbox. Only the invitee may
// answer their own invite (checked against the invite's invitee_id).
function AcceptInvite(attrs: {}, context: WsContext) {
  respondToInvite(context, 'accepted')
}

function DeclineInvite(attrs: {}, context: WsContext) {
  respondToInvite(context, 'declined')
}

function respondToInvite(context: WsContext, action: 'accepted' | 'declined') {
  try {
    let parser = object({ invite_id: int() })
    let input = parser.parse(getContextFormBody(context))

    let user = getAuthUser(context)
    if (!user) throw 'Login required'

    let invite = proxy.project_invite[input.invite_id]
    if (!invite) throw 'Invite not found'
    if (invite.invitee_id !== user.id) throw 'This invite is not for you'
    if (invite.status !== 'pending') throw 'Invite is no longer pending'

    let project = proxy.project[invite.project_id]
    if (!project) throw 'Project not found'

    if (action === 'accepted') {
      acceptInvite(invite)

      // the project shows up in the invitee's list immediately
      let new_project_item = <ProjectItem id={project.id!} user_id={user.id!} />
      sendToUser(user.id!, [
        'append',
        '#project-list',
        nodeToVNode(new_project_item, context),
      ])
      sendToUser(invite.inviter_id, [
        'eval',
        `showToast(${JSON.stringify(
          `${getUserDisplayName(user)} joined "${project.title}"`,
        )}, 'success')`,
      ])
    } else {
      declineInvite(invite)
      sendToUser(invite.inviter_id, [
        'eval',
        `showToast(${JSON.stringify(
          `${getUserDisplayName(user)} declined the invite to "${project.title}"`,
        )}, 'warning')`,
      ])
    }

    context.ws.send(['remove', `#invite-card-${input.invite_id}`])
    sendToUser(invite.inviter_id, [
      'remove',
      `#pending-invite-item-${input.invite_id}`,
    ])
    // refresh other open notice pages of the same user
    sendToUser(user.id!, ['eval', 'if (window.refresh_notice) refresh_notice()'])
  } catch (error) {
    console.error(error)
    context.ws.send([
      'eval',
      `showToast(${JSON.stringify(String(error))}, 'error')`,
    ])
  }
  throw EarlyTerminate
}

function ChangeMemberRole(attrs: {}, context: WsContext) {
  try {
    let parser = object({
      project_id: int(),
      user_id: int(),
      role: string(),
    })
    let input = parser.parse(getContextFormBody(context))

    let caller = getAuthUser(context)
    if (!caller) throw 'Login required'

    let project = proxy.project[input.project_id]
    if (!project) throw 'Project not found'
    if (!canManageMembers(caller, project))
      throw 'Only the project owner can change member roles'
    if (project.creator_id === input.user_id)
      throw 'The project owner has no member role'
    if (!isValidMemberRole(input.role)) throw 'Invalid role'

    setMemberRole(input.project_id, input.user_id, input.role)

    context.ws.send([
      'eval',
      `showToast(${JSON.stringify(`Role updated to ${input.role}`)}, 'success')`,
    ])
    // let the member know their permissions changed
    sendToUser(input.user_id, [
      'eval',
      `showToast(${JSON.stringify(
        `Your role in "${project.title}" is now ${input.role}`,
      )}, 'info')`,
    ])
  } catch (error) {
    console.error(error)
    context.ws.send([
      'eval',
      `showToast(${JSON.stringify(String(error))}, 'error')`,
    ])
  }
  throw EarlyTerminate
}

let projectListRoute: PageRoute = {
  title: <Title t={pageTitle} />,
  description: 'TODO',
  node: page,
  layout_type: LayoutType.ionic,
}

let routes = {
  '/app/project': projectListRoute,
  '/app/project/manage-member': {
    title: <Title t={manageMemberTitle} />,
    description: 'TODO',
    node: manage_member_page,
    layout_type: LayoutType.ionic,
  },
  '/project/add-project': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <AddProject />,
    streaming: false,
  },
  '/project/modify-project': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <ModifyProject />,
    streaming: false,
  },
  '/project/set-visibility': {
    title: apiEndpointTitle,
    description: 'Toggle project public/private visibility (owner/admin only)',
    node: <SetProjectVisibility />,
    streaming: false,
  },
  '/project/delete-project': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <DeleteProject />,
    streaming: false,
  },
  '/project/delete-member': {
    title: apiEndpointTitle,
    description: 'TODO',
    node: <DeleteMember />,
    streaming: false,
  },
  '/project/add-member': {
    title: apiEndpointTitle,
    description: 'Invite a user to the project (owner/admin only)',
    node: <InviteMember />,
    streaming: false,
  },
  '/project/invite': {
    title: apiEndpointTitle,
    description: 'Invite a user to the project (owner/admin only)',
    node: <InviteMember />,
    streaming: false,
  },
  '/project/invite/cancel': {
    title: apiEndpointTitle,
    description: 'Cancel a pending invite (owner/admin only)',
    node: <CancelInvite />,
    streaming: false,
  },
  '/project/invite/accept': {
    title: apiEndpointTitle,
    description: 'Accept an invite to join a project',
    node: <AcceptInvite />,
    streaming: false,
  },
  '/project/invite/decline': {
    title: apiEndpointTitle,
    description: 'Decline an invite to join a project',
    node: <DeclineInvite />,
    streaming: false,
  },
  '/project/member/role': {
    title: apiEndpointTitle,
    description: 'Change a project member role (owner/admin only)',
    node: <ChangeMemberRole />,
    streaming: false,
  },
} satisfies Routes

export default { routes }
