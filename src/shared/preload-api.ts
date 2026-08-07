// --- 1. 外部引用 (Imports) ---
import type { Project, Route } from './types'

// --- 2. 類型定義 (Type Definitions) ---

/**
 * preload 透過 context bridge 暴露到 `window.api` 的 API 契約。
 *
 * 這是「renderer 能呼叫什麼」的唯一事實來源：
 * - preload 的實作標注成這個型別（少一個方法、多一個方法、參數對不上都會編譯失敗）
 * - preload 的 `.d.ts` 用它宣告 `Window.api`
 *
 * 放在 shared 而不是從 preload 的實作用 `typeof api` 反推，是因為 renderer 的
 * TypeScript 專案（tsconfig.web.json）在 include 清單裡只放了 preload 的 `.d.ts`，
 * 看不到 preload 的實作檔。靠 `.d.ts` import 實作檔把它拉進 renderer 的編譯範圍，
 * 等於讓 renderer 在瀏覽器端的編譯選項下去檢查一個 import `electron`、使用 `process`
 * 全域的檔案，且兩檔同名同層會有模組解析歧義。shared 兩個專案都 include，沒有這些問題。
 */
export interface PreloadApi {
  /** 視窗控制 */
  windowControls: {
    /** 最小化當前視窗 */
    minimize: () => void
    /** 最大化或還原當前視窗 */
    maximize: () => void
    /** 關閉當前視窗 */
    close: () => void
  }

  /** 資料庫操作 */
  db: {
    /** 獲取所有專案列表 */
    getProjects: () => Promise<Project[]>

    /**
     * 新增專案
     * @param project - 專案基礎資料（排除自動生成的 ID、時間戳與狀態）
     */
    addProject: (
      project: Omit<Project, 'id' | 'createdAt' | 'updatedAt' | 'status'>
    ) => Promise<Project>

    /** 更新專案 */
    updateProject: (
      project: Pick<Project, 'id' | 'name' | 'port' | 'description' | 'version'>
    ) => Promise<Project>

    /**
     * 根據 ID 刪除專案
     * @returns 是否刪除成功
     */
    deleteProject: (id: string) => Promise<boolean>

    /** 獲取指定專案下的所有路由規則 */
    getRoutesByProjectId: (projectId: string) => Promise<Route[]>

    /** 新增路由（id 由主行程的資料庫層產生） */
    addRoute: (route: Omit<Route, 'id'>) => Promise<Route>

    /** 更新路由 */
    updateRoute: (route: Route) => Promise<Route | null>

    /** 刪除路由 */
    deleteRoute: (id: string) => Promise<boolean>

    /** 重新排序路由 */
    reorderRoutes: (projectId: string, routes: Route[]) => Promise<boolean>
  }

  /** Mock 伺服器控制 */
  server: {
    /**
     * 啟動 Mock 伺服器
     *
     * `projectInfo` 為必填：唯一的呼叫端每次都有傳，且它用於產生 API 文件頁的標題。
     * 主行程仍保留缺值時的執行期退路——IPC 是信任邊界，型別只約束本 repo 內的呼叫端。
     *
     * @returns 實際監聽的 port（可能與請求的 port 不同）
     */
    start: (payload: {
      projectId: string
      port: number
      routes: Route[]
      projectInfo: { name: string; description?: string }
    }) => Promise<number>

    /** 停止 Mock 伺服器 */
    stop: (projectId: string) => Promise<boolean>
  }

  /** 專案匯入匯出 */
  project: {
    /** 匯出文字內容到使用者選擇的檔案 */
    export: (content: string, filename?: string) => Promise<boolean>

    /** 匯出為 HTML API 文件 */
    exportHtml: (payload: { project: Project; routes: Route[] }) => Promise<boolean>

    /** 從使用者選擇的檔案讀入內容，取消時回傳 null */
    import: () => Promise<string | null>
  }
}
