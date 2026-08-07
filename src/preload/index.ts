// --- 1. 外部引用 (Imports) ---
import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// API 的形狀宣告在 shared，這裡只負責實作
import type { PreloadApi } from '../shared/preload-api'
import { IPC_CHANNELS } from '../shared/ipc-channels'

// --- 7. 核心邏輯與函數 (Functions/Methods) ---

/**
 * 暴露給渲染進程的 API 物件。
 *
 * 型別標注成 PreloadApi：漏實作、多實作、參數形狀對不上都會在此處編譯失敗。
 * 方法的簽名與說明請看 shared/preload-api.ts，不要在這裡重複宣告。
 */
const api: PreloadApi = {
  windowControls: {
    minimize: () => ipcRenderer.send(IPC_CHANNELS.WINDOW.MINIMIZE),
    maximize: () => ipcRenderer.send(IPC_CHANNELS.WINDOW.MAXIMIZE),
    close: () => ipcRenderer.send(IPC_CHANNELS.WINDOW.CLOSE)
  },

  db: {
    getProjects: () => ipcRenderer.invoke(IPC_CHANNELS.DB.GET_PROJECTS),

    addProject: (project) => ipcRenderer.invoke(IPC_CHANNELS.DB.ADD_PROJECT, project),

    updateProject: (project) => ipcRenderer.invoke(IPC_CHANNELS.DB.UPDATE_PROJECT, project),

    deleteProject: (id) => ipcRenderer.invoke(IPC_CHANNELS.DB.DELETE_PROJECT, id),

    getRoutesByProjectId: (projectId) => ipcRenderer.invoke(IPC_CHANNELS.DB.GET_ROUTES, projectId),

    addRoute: (route) => ipcRenderer.invoke(IPC_CHANNELS.DB.ADD_ROUTE, route),

    updateRoute: (route) => ipcRenderer.invoke(IPC_CHANNELS.DB.UPDATE_ROUTE, route),

    deleteRoute: (id) => ipcRenderer.invoke(IPC_CHANNELS.DB.DELETE_ROUTE, id),

    reorderRoutes: (projectId, routes) =>
      ipcRenderer.invoke(IPC_CHANNELS.DB.REORDER_ROUTES, projectId, routes)
  },

  server: {
    start: (payload) => ipcRenderer.invoke(IPC_CHANNELS.SERVER.START, payload),

    stop: (projectId) => ipcRenderer.invoke(IPC_CHANNELS.SERVER.STOP, projectId)
  },

  project: {
    export: (content, filename) =>
      ipcRenderer.invoke(IPC_CHANNELS.PROJECT.EXPORT, { content, filename }),

    exportHtml: (payload) => ipcRenderer.invoke(IPC_CHANNELS.PROJECT.EXPORT_HTML, payload),

    import: () => ipcRenderer.invoke(IPC_CHANNELS.PROJECT.IMPORT)
  }
}

// --- 9. 暴露 API 到渲染進程 (Context Bridge) ---

if (process.contextIsolated) {
  try {
    // 暴露 Electron 預設工具
    contextBridge.exposeInMainWorld('electron', electronAPI)
    // 暴露自定義業務 API
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error('[Preload] Failed to expose context bridge:', error)
  }
} else {
  // 非隔離環境的回退方案 (通常僅用於舊版相容)
  // 以下兩處的 @ts-ignore 是必要的，原因與一般的「型別偷懶」無關：
  // window 的全域擴充宣告在同層的 index.d.ts，但同名的 .d.ts 會被同名的 .ts 遮蔽，
  // 所以這個檔案自己看不到那份宣告（renderer 那邊沒有這個問題，它只 include .d.ts）。
  // 被賦的值本身仍受檢查——api 的型別已由上面的 PreloadApi 標注把關。
  // @ts-ignore: window.electron 宣告於 index.d.ts，該 .d.ts 被同名 .ts 遮蔽故此處看不到
  window.electron = electronAPI
  // @ts-ignore: window.api 宣告於 index.d.ts，該 .d.ts 被同名 .ts 遮蔽故此處看不到
  window.api = api
}
