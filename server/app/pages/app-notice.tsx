import { o } from '../jsx/jsx.js'
import { Routes } from '../routes.js'
import { LayoutType } from '../../config.js'
import Style from '../components/style.js'
import { DynamicContext } from '../context.js'
import { mapArray } from '../components/fragment.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { Locale, Title } from '../components/locale.js'
import { Link } from '../components/router.js'
import { IonButton } from '../components/ion-button.js'
import { Script } from '../components/script.js'
import { getAuthUser } from '../auth/user.js'
import { getPendingInvitesForUser, getUserDisplayName } from '../invite.js'
import { capitalize } from '@beenotung/tslib/string.js'

let pageTitle = <Locale en="Notice" zh_hk="通知" zh_cn="通知" />

let style = Style(/* css */ `
#Notice {
}

.notice-empty {
  text-align: center;
  color: var(--ion-color-medium, #92949c);
  padding: 3rem 1rem;
}

.notice-empty ion-icon {
  font-size: 3rem;
  margin-bottom: 0.5rem;
}

.invite-card-role {
  display: inline-flex;
  align-items: center;
  font-size: 0.75rem;
  padding: 1px 8px;
  border-radius: 10px;
  background: var(--ion-color-primary-tint, #4c8dff);
  color: white;
  vertical-align: middle;
}

.invite-card-role[data-role='viewer'] {
  background: var(--ion-color-medium, #92949c);
}

.invite-card-role[data-role='admin'] {
  background: var(--ion-color-warning, #ffc409);
  color: var(--ion-color-warning-contrast, #000);
}

.invite-card-message {
  font-size: 0.85rem;
  color: var(--ion-color-medium-shade, #737479);
  margin-top: 0.25rem;
}

.invite-card-actions {
  display: flex;
  gap: 8px;
  margin-top: 10px;
}
`)

let script = Script(/* js */ `
function accept_invite(event) {
  event.stopPropagation()
  event.preventDefault()
  let invite_id = +event.currentTarget.closest('[data-invite_id]').dataset
    .invite_id
  emit('/project/invite/accept', { invite_id: invite_id })
}

function decline_invite(event) {
  event.stopPropagation()
  event.preventDefault()
  let invite_id = +event.currentTarget.closest('[data-invite_id]').dataset
    .invite_id
  emit('/project/invite/decline', { invite_id: invite_id })
}

// reload the page when an invite arrives or is cancelled from elsewhere
var refresh_notice = function () {
  goto('/app/notice')
}
`)

function InviteCard(attrs: {
  invite_id: number
  project_title: string
  inviter_name: string
  role: string
  message: null | string
}) {
  return (
    <ion-item id={`invite-card-${attrs.invite_id}`} lines="full">
      <ion-icon slot="start" name="mail-unread-outline"></ion-icon>
      <ion-label>
        <h2>
          {attrs.project_title}{' '}
          <span class="invite-card-role" data-role={attrs.role}>
            {capitalize(attrs.role)}
          </span>
        </h2>
        <p>
          <Locale en="Invited by" zh_hk="邀請者" zh_cn="邀请者" />{' '}
          {attrs.inviter_name}
        </p>
        {attrs.message ? <p class="invite-card-message">{attrs.message}</p> : null}
        <div class="invite-card-actions">
          <ion-button
            size="small"
            color="success"
            data-invite_id={attrs.invite_id}
            onclick="accept_invite(event)"
          >
            <ion-icon name="checkmark-outline" slot="start"></ion-icon>
            <Locale en="Accept" zh_hk="接受" zh_cn="接受" />
          </ion-button>
          <ion-button
            size="small"
            fill="outline"
            color="medium"
            data-invite_id={attrs.invite_id}
            onclick="decline_invite(event)"
          >
            <ion-icon name="close-outline" slot="start"></ion-icon>
            <Locale en="Decline" zh_hk="拒絕" zh_cn="拒绝" />
          </ion-button>
        </div>
      </ion-label>
    </ion-item>
  )
}

function Main(attrs: {}, context: DynamicContext) {
  let user = getAuthUser(context)

  if (!user) {
    return (
      <div class="notice-empty">
        <div>
          <ion-icon name="notifications-outline"></ion-icon>
        </div>
        <p>
          <Locale
            en="You must be logged in to see your invitations"
            zh_hk="您必須登入才能查看邀請"
            zh_cn="您必须登录才能查看邀请"
          />
        </p>
        <IonButton url="/login" color="primary">
          <Locale en="Login" zh_hk="登入" zh_cn="登录" />
        </IonButton>
      </div>
    )
  }

  let invites = getPendingInvitesForUser(user.id!)

  if (invites.length === 0) {
    return (
      <div class="notice-empty">
        <div>
          <ion-icon name="notifications-off-outline"></ion-icon>
        </div>
        <p>
          <Locale
            en="No pending invitations"
            zh_hk="沒有待處理邀請"
            zh_cn="没有待处理邀请"
          />
        </p>
        <Link href="/app/project">
          <Locale
            en="Go to my projects"
            zh_hk="前往我的項目"
            zh_cn="前往我的项目"
          />
        </Link>
      </div>
    )
  }

  return (
    <>
      <ion-list-header aria-level="2">
        <ion-label>
          <Locale
            en="Project Invitations"
            zh_hk="項目邀請"
            zh_cn="项目邀请"
          />
        </ion-label>
      </ion-list-header>
      <ion-list class="hover-list">
        {mapArray(invites, invite => (
          <InviteCard
            invite_id={invite.id!}
            project_title={invite.project?.title || '-'}
            inviter_name={getUserDisplayName(invite.inviter)}
            role={invite.role}
            message={invite.message}
          />
        ))}
      </ion-list>
    </>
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
    <ion-content id="Notice" class="ion-padding">
      <Main />
    </ion-content>
    {script}
    <ion-footer>
      {appIonTabBar}
      {selectIonTab('notice')}
    </ion-footer>
    {fitIonFooter}
  </>
)

let routes = {
  '/app/notice': {
    title: <Title t={pageTitle} />,
    description:
      'Review and answer invitations to collaborate on a dataset project',
    node: page,
    layout_type: LayoutType.ionic,
  },
} satisfies Routes

export default { routes }
