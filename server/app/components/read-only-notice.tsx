import { o } from '../jsx/jsx.js'
import { DynamicContext } from '../context.js'
import { IonButton } from './ion-button.js'
import { Locale } from './locale.js'
import { getContextProject } from '../context/project-context.js'

// Shown instead of an editable page (annotate / upload / train / manage) when
// the viewer may see the project but may not change it, e.g. a viewer role
// member or a visitor of a public dataset.
export function ReadOnlyNotice(attrs: {}, context: DynamicContext) {
  let project = getContextProject(context)
  let datasetUrl = project ? `/dataset?project=${project.id}` : '/gallery'
  return (
    <div style="margin: auto; width: fit-content; text-align: center;">
      <div class="ion-padding ion-margin">
        <ion-icon
          name="eye-outline"
          style="font-size: 3rem; color: var(--ion-color-medium, #92949c);"
        ></ion-icon>
        <p>
          <Locale
            en="You can view this dataset but you do not have permission to edit it."
            zh_hk="您可查看此數據集，但沒有編輯權限。"
            zh_cn="您可查看此数据集，但没有编辑权限。"
          />
        </p>
      </div>
      <IonButton url={datasetUrl} color="primary">
        <Locale en="View Dataset" zh_hk="查看數據集" zh_cn="查看数据集" />
      </IonButton>
      <IonButton url="/app/project" fill="outline" color="medium">
        <Locale en="My Projects" zh_hk="我的項目" zh_cn="我的项目" />
      </IonButton>
    </div>
  )
}
