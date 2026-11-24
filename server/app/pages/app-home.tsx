import { loadClientPlugin } from '../../client-plugin.js'
import { LayoutType, config, title } from '../../config.js'
import { appIonTabBar } from '../components/app-tab-bar.js'
import { mapArray } from '../components/fragment.js'
import { Locale, ProjectPageTitle, Title } from '../components/locale.js'
import { Link } from '../components/router.js'
import { Script } from '../components/script.js'
import Style from '../components/style.js'
import { wsStatus } from '../components/ws-status.js'
import { prerender } from '../jsx/html.js'
import { o } from '../jsx/jsx.js'
import { PageRoute, Routes } from '../routes.js'
import { fitIonFooter, selectIonTab } from '../styles/mobile-style.js'
import { characters } from './app-character.js'
import { Context, DynamicContext } from '../context.js'
import { getAuthUser, getAuthUserId } from '../auth/user.js'
import { canEditProject, canViewProject } from '../context/project-context.js'
import { proxy } from '../../../db/proxy.js'
import { NoAccessMessage } from '../components/no-access-message.js'
import { ReadOnlyNotice } from '../components/read-only-notice.js'
import { IonBackButton } from '../components/ion-back-button.js'
import { IonButton } from '../components/ion-button.js'
import { Page } from '../components/page.js'

let pageTitle = <Locale en="Home" zh_hk="主頁" zh_cn="主页" />

let style = Style(/* css */ `
/* This explicit height is necessary when using ion-menu */
#main-content {
  height: 100%;
}
`)

let script = Script(/* javascript */ `
function selectMenu(event, flag) {
  let item = event.currentTarget
  showToast('Selected ' + item.textContent)
  if (flag == 'close') {
    let menu = item.closest('ion-menu')
    menu.close()
  }
}
`)

let sweetAlertPlugin = loadClientPlugin({
  entryFile: 'dist/client/sweetalert.js',
})

let homePage = (
  <>
    {style}
    {/*
    <ion-menu content-id="main-content" id="sideMenu">
      <ion-header>
        <ion-toolbar>
          <ion-title>Side Menu</ion-title>
        </ion-toolbar>
      </ion-header>
      <ion-content>
        <ion-list>
          <ion-item onclick="selectMenu(event)">Show Toast 1</ion-item>
          <ion-item onclick="selectMenu(event)">Show Toast 2</ion-item>
          <ion-item onclick="selectMenu(event, 'close')">
            Show Toast and Close Menu
          </ion-item>
        </ion-list>
      </ion-content>
    </ion-menu>
    */}
    {/* This extra layer of div is only needed when using ion-menu */}
    <div id="main-content">
      <ion-header>
        <ion-toolbar>
          {/* <ion-buttons slot="start">
            <ion-menu-button></ion-menu-button>
          </ion-buttons> */}
          <IonBackButton href={`/app/project`} backText="Projects" />
          <ion-title role="heading" aria-level="1">
            <ProjectPageTitle t={pageTitle} short />
          </ion-title>
          {/* <ion-buttons slot="end">
            <Link tagName="ion-button" href="/app/about" color="light">
              About
            </Link>
          </ion-buttons> */}
        </ion-toolbar>
      </ion-header>
      <Main />
    </div>
    {/* <ion-footer>
      {appIonTabBar}
      {selectIonTab('home')}
    </ion-footer> */}
    {/* {fitIonFooter} */}
    {script}
  </>
)

// return <Page/> for custom page title
function Main(attrs: {}, context: DynamicContext) {
  let params = new URLSearchParams(context.routerMatch?.search)
  let project_id = params.get('project')
  if (!project_id) {
    return (
      <>
        <div style="margin: auto; width: fit-content; text-align: center;">
          <p class="ion-padding ion-margin error">
            <Locale
              en="You must select project first"
              zh_hk="您必須先選擇項目"
              zh_cn="您必须先选择项目"
            />
          </p>
          <ion-button color="primary" onclick='goto("/app/project")'>
            <Locale en="Select Project" zh_hk="選擇項目" zh_cn="选择项目" />
          </ion-button>
        </div>
      </>
    )
  }

  // check if the current user can view the project (public or member)
  let user = getAuthUser(context)
  let project = proxy.project[+project_id]
  if (!project || !canViewProject(user, project)) {
    return <NoAccessMessage />
  }

  // viewers (and visitors of a public dataset) get a read-only overview
  if (!canEditProject(user, project)) return <ReadOnlyNotice />

  // let pages: { href: string; title: string }[] = [
  //   {
  //     href: '/manage-labels?project=' + project_id,
  //     title: <Locale en="Manage Labels" zh_hk="管理標籤" zh_cn="管理标签" />,
  //   },
  //   {
  //     href: '/upload-image?project=' + project_id,
  //     title: <Locale en="Upload Image" zh_hk="上傳圖片" zh_cn="上传图片" />,
  //   },
  //   {
  //     href: '/import-dataset?project=' + project_id,
  //     title: (
  //       <Locale en="Import Dataset" zh_hk="匯入數據集" zh_cn="导入数据集" />
  //     ),
  //   },
  //   {
  //     href: '/annotate-image?project=' + project_id,
  //     title: <Locale en="Annotate Image" zh_hk="標註圖片" zh_cn="注释图像" />,
  //   },
  //   {
  //     href: '/annotate-bounding-box?project=' + project_id,
  //     title: (
  //       <Locale
  //         en="Annotate bounding box"
  //         zh_hk="標註邊界框"
  //         zh_cn="标注边界框"
  //       />
  //     ),
  //   },
  //   {
  //     href: '/train-ai?project=' + project_id,
  //     title: <Locale en="Train AI" zh_hk="訓練 AI" zh_cn="训练 AI" />,
  //   },
  //   {
  //     href: '/preview-ai?project=' + project_id,
  //     title: <Locale en="Preview AI" zh_hk="預覽 AI" zh_cn="预览 AI" />,
  //   },
  //   {
  //     href: '/stats?project=' + project_id,
  //     title: <Locale en="Stats" zh_hk="統計" zh_cn="统计" />,
  //   },
  //   {
  //     href: '/import-export-model?project=' + project_id,
  //     title: (
  //       <Locale
  //         en="Import/Export Model"
  //         zh_hk="匯入/匯出模型"
  //         zh_cn="导入/导出模型"
  //       />
  //     ),
  //   },
  // ]
  // return (
  //   <ion-content class="ion-padding">
  //     <ion-list class="hover-list">
  //       {mapArray(pages, (page, index) => (
  //         <Link tagName="ion-item" href={page.href}>
  //           {index + 1}. {page.title}
  //         </Link>
  //       ))}
  //     </ion-list>
  //     {wsStatus.safeArea}
  //   </ion-content>
  // )

  return (
    <ion-content class="ion-padding">
      <ion-list class="hover-list">
        <Link tagName="ion-item" href={'/manage-labels?project=' + project_id}>
          1. <Locale en="Manage Labels" zh_hk="管理標籤" zh_cn="管理标签" />
        </Link>
        {/* <Link tagName="ion-item" href={'/upload-image?project=' + project_id}>
          2. <Locale en="Upload Image" zh_hk="上傳圖片" zh_cn="上传图片" />
        </Link>

        <Link tagName="ion-item" href={'/import-dataset?project=' + project_id}>
          3.{' '}
          <Locale en="Import Dataset" zh_hk="匯入數據集" zh_cn="导入数据集" />
        </Link>
                <Link tagName="ion-item" href={'/manage-dataset?project=' + project_id}>
          4.{' '}
          <Locale en="Manage Dataset" zh_hk="管理數據集" zh_cn="管理数据集"
          />
        </Link> */}
        <ion-item>
          2. <Locale en="Image Dataset" zh_hk="圖像數據集" zh_cn="图像数据集" />
        </ion-item>
        <ion-item>
          <ion-buttons slot="start">
            <IonButton
              fill="solid"
              color="primary"
              url={'/upload-image?project=' + project_id}
            >
              <Locale en="Upload" zh_hk="上傳" zh_cn="上传" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/import-dataset?project=' + project_id}
            >
              <Locale en="Import" zh_hk="匯入" zh_cn="导入" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/manage-dataset?project=' + project_id}
            >
              <Locale en="Manage" zh_hk="管理" zh_cn="管理" />
            </IonButton>
          </ion-buttons>
        </ion-item>
        <ion-item>
          3.{' '}
          <Locale en="Image Classification" zh_hk="圖像分類" zh_cn="图像分类" />
        </ion-item>
        <ion-item>
          <ion-buttons slot="start">
            <IonButton
              fill="solid"
              color="primary"
              url={'/annotate-image?project=' + project_id}
            >
              <Locale en="Annotate" zh_hk="標註" zh_cn="注释" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/train-ai?project=' + project_id}
            >
              <Locale en="Train AI" zh_hk="訓練 AI" zh_cn="训练 AI" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/preview-ai?project=' + project_id}
            >
              <Locale en="Preview AI" zh_hk="預覽 AI" zh_cn="预览 AI" />
            </IonButton>
          </ion-buttons>
        </ion-item>
        <ion-item>
          4.{' '}
          <Locale
            en="Bounding Box Detection"
            zh_hk="Bounding Box 偵測"
            zh_cn="Bounding Box 检测"
          />
        </ion-item>
        <ion-item>
          <ion-buttons slot="start">
            <IonButton
              fill="solid"
              color="primary"
              url={'/annotate-bounding-box?project=' + project_id}
            >
              <Locale en="Annotate" zh_hk="標註" zh_cn="注释" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/review-bounding-box?project=' + project_id}
            >
              <Locale en="Review" zh_hk="審視" zh_cn="审阅" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/train-bbox-ai?project=' + project_id}
            >
              <Locale en="Train BBox AI" zh_hk="訓練 BBox AI" zh_cn="训练 BBox AI" />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/preview-bbox-ai?project=' + project_id}
            >
              <Locale en="Preview BBox AI" zh_hk="預覽 BBox AI" zh_cn="预览 BBox AI" />
            </IonButton>
          </ion-buttons>
        </ion-item>
        <ion-item>
          5.{' '}
          <Locale
            en="Keypoint Annotation"
            zh_hk="關鍵點標註"
            zh_cn="关键点标注"
          />
        </ion-item>
        <ion-item>
          <ion-buttons slot="start">
            <IonButton
              fill="solid"
              color="primary"
              url={'/manage-keypoints?project=' + project_id}
            >
              <Locale
                en="Manage Keypoints"
                zh_hk="管理關鍵點"
                zh_cn="管理关键点"
              />
            </IonButton>
            <IonButton
              fill="solid"
              color="primary"
              url={'/annotate-keypoint?project=' + project_id}
            >
              <Locale
                en="Mark Keypoint"
                zh_hk="標記關鍵點"
                zh_cn="标记关键点"
              />
            </IonButton>
          </ion-buttons>
        </ion-item>
        <Link tagName="ion-item" href={'/stats?project=' + project_id}>
          6. <Locale en="Stats" zh_hk="統計" zh_cn="统计" />
        </Link>
        <Link
          tagName="ion-item"
          href={'/import-export-model?project=' + project_id}
        >
          7.{' '}
          <Locale
            en="Import/Export Model"
            zh_hk="匯入/匯出模型"
            zh_cn="导入/导出模型"
          />
        </Link>
      </ion-list>
      {wsStatus.safeArea}
    </ion-content>
  )
}

// pre-render into html to reduce time to first contentful paint (FCP)
// homePage = prerender(homePage)

let routes = {
  '/app/home': {
    title: <ProjectPageTitle t={pageTitle} />,
    description: 'Main menu for the Image AI Workspace',
    node: homePage,
    layout_type: LayoutType.ionic,
  },
} satisfies Routes

export default { routes }
