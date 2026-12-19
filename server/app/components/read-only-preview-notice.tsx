import { o } from '../jsx/jsx.js'
import { Locale } from './locale.js'

export function ReadOnlyPreviewNotice(attrs: {}) {
  return (
    <div
      class="read-only-preview-notice"
      style="display:flex; align-items:center; gap:.4rem; margin:0 1rem; padding:.5rem .75rem; border-radius:.5rem; background:var(--ion-color-light,#f4f5f8); color:var(--ion-color-medium-shade,#383a3e); font-size:.9rem;"
    >
      <ion-icon name="eye-outline"></ion-icon>{' '}
      <Locale
        en="Read-only preview — you can try the trained model but cannot edit this project."
        zh_hk="唯讀預覽 — 您可試用已訓練的模型，但不能編輯此項目。"
        zh_cn="只读预览 — 您可以试用已训练的模型，但不能编辑此项目。"
      />
    </div>
  )
}
