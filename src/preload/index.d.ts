import { ElectronAPI } from '@electron-toolkit/preload'
import type { PreloadApi } from '../shared/preload-api'

// --- 全域擴充 (Global Augmentation) ---
// 這個檔案只宣告 window 上有什麼，不描述任何方法的形狀——
// 那是 shared/preload-api.ts 的職責，preload 的實作也標注成同一個型別。

declare global {
  interface Window {
    /** Electron 預設 API */
    electron: ElectronAPI
    /** 專案自定義暴露的 API */
    api: PreloadApi
  }
}
