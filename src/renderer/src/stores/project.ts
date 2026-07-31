// --- 1. 外部引用 (Imports) ---
import { defineStore } from 'pinia'
import { ref } from 'vue'
// 直接使用全域定義的型別，確保 Single Source of Truth
import { type Project, type Route, PROJECT_STATUS } from '../../../shared/types'
import { fromOpenApi } from '../../../shared/utils/openapi-generator'

// --- 7. 核心邏輯與 Store 定義 ---

export const useProjectStore = defineStore('project', () => {
  // --- 4. 響應式狀態 (State) ---
  const projects = ref<Project[]>([])
  const routes = ref<Route[]>([])
  const isLoading = ref(false)
  const lastError = ref<string | null>(null)
  /** 儲存各專案實際運行的 Port (Key: ProjectId, Value: Port) */
  const runningPorts = ref<Record<string, number>>({})
  /** 追蹤各專案是否正在重啟伺服器 (防止重複觸發) */
  const isRestarting = ref<Record<string, boolean>>({})

  // --- 7. 核心邏輯與函數 (Actions) ---

  /**
   * 從資料庫獲取所有專案列表
   * ... (methods continue)
   */
  const fetchProjects = async (): Promise<void> => {
    isLoading.value = true
    lastError.value = null
    const startTime = Date.now()

    try {
      // 移除 @ts-ignore，直接使用定義好的 API
      const data = await window.api.db.getProjects()
      projects.value = data ?? [] // API 數據容錯
    } catch (error) {
      lastError.value = '無法載入專案列表'
      console.error('[Store] Fetch projects failed:', error)
    } finally {
      const MIN_LOADING_TIME = 300
      const elapsed = Date.now() - startTime
      if (elapsed < MIN_LOADING_TIME) {
        await new Promise((resolve) => setTimeout(resolve, MIN_LOADING_TIME - elapsed))
      }
      isLoading.value = false
    }
  }

  /**
   * 建立新專案
   * @param payload - 專案基礎資料
   */
  const createProject = async (payload: {
    name: string
    port: number
    description: string
    version: string
  }): Promise<Project> => {
    lastError.value = null

    try {
      // 確保將 version 傳遞給後端，如果未提供則使用預設值
      const projectPayload = {
        ...payload,
        version: payload.version || '1.0.0'
      }

      const newProject = await window.api.db.addProject(projectPayload)
      projects.value.push(newProject)
      return newProject
    } catch (error) {
      lastError.value = '專案建立失敗'
      console.error('[Store] Create project failed:', error)
      throw error
    }
  }

  /**
   * 更新專案
   * @param project - 更新的專案資料
   */
  const updateProject = async (
    project: Pick<Project, 'id' | 'name' | 'port' | 'description' | 'version'>
  ): Promise<Project> => {
    lastError.value = null

    try {
      const originalProject = projects.value.find((p) => p.id === project.id)
      const isPortChanged = originalProject && originalProject.port !== project.port
      const wasRunning = originalProject && runningPorts.value[project.id]

      // 1. 更新 DB
      const updatedProject = await window.api.db.updateProject(project)

      // 2. 更新 Store
      const index = projects.value.findIndex((p) => p.id === project.id)
      if (index !== -1) {
        projects.value[index] = updatedProject
      }

      // 3. 若 Port 改變且原本在運行，需要重啟 Server
      if (isPortChanged && wasRunning) {
        console.log('[Store] Port changed, restarting server...')
        await stopServer(project.id)
        await startServer(project.id)
      } else if (isPortChanged && !wasRunning) {
        // 只是更新了設定，沒在跑，無需動作，下一次啟動會用新 Port
      }

      return updatedProject
    } catch (error) {
      lastError.value = '專案更新失敗'
      console.error('[Store] Update project failed:', error)
      throw error
    }
  }

  /**
   * 刪除指定專案及其關聯路由
   * @param id - 專案 UUID
   */
  const deleteProject = async (id: string): Promise<void> => {
    if (!id) return // 衛句模式

    try {
      // 若伺服器仍在運行，先停止再刪除，避免殭屍進程
      if (runningPorts.value[id]) {
        await stopServer(id)
      }

      const success = await window.api.db.deleteProject(id)
      if (success) {
        projects.value = projects.value.filter((p) => p.id !== id)
      }
    } catch (error) {
      console.error('[Store] Delete project failed:', error)
      throw error
    }
  }

  /**
   * 獲取指定專案的所有路由設定
   * @param projectId - 專案 UUID
   */
  const fetchRoutes = async (projectId: string): Promise<void> => {
    if (!projectId) {
      routes.value = []
      return
    }

    isLoading.value = true
    routes.value = [] // 開始獲取前先清空，避免舊數據閃爍
    const startTime = Date.now()

    try {
      const data = await window.api.db.getRoutesByProjectId(projectId)
      routes.value = data ?? []
    } catch (error) {
      console.error('[Store] Fetch routes failed:', error)
    } finally {
      // 防止 Loading 畫面閃爍 (至少顯示 300ms)
      const MIN_LOADING_TIME = 300
      const elapsed = Date.now() - startTime
      if (elapsed < MIN_LOADING_TIME) {
        await new Promise((resolve) => setTimeout(resolve, MIN_LOADING_TIME - elapsed))
      }
      isLoading.value = false
    }
  }

  /**
   * 檢查並重啟伺服器 (Hot Reload)
   * 當路由資料變更時，若該專案正在運行，則自動重啟以套用變更
   */
  const checkAndRestartServer = async (projectId: string): Promise<void> => {
    if (runningPorts.value[projectId]) {
      // Prevent overlapping restarts
      if (isRestarting.value[projectId]) {
        console.log(`[Store] Hot Reload: Restart already in progress for ${projectId}, skipping...`)
        // Ideally we should schedule another restart if data changed AGAIN while restarting,
        // but for now skipping is safer than crashing.
        // A better approach would be "restart pending" flag.
        return
      }

      isRestarting.value[projectId] = true
      try {
        console.log(`[Store] Hot Reload: Restarting server for project ${projectId}...`)
        await startServer(projectId)
      } finally {
        isRestarting.value[projectId] = false
      }
    }
  }

  /**
   * 建立新路由 (預設值)
   * @param projectId - 專案 UUID
   * @returns {Promise<string>} 新增的路由 ID
   */
  const createRoute = async (projectId: string): Promise<string> => {
    if (!projectId) throw new Error('Project ID is required')

    lastError.value = null

    try {
      const payload = {
        projectId,
        method: 'GET' as const,
        path: '/new-endpoint',
        description: 'New API Endpoint',
        tags: [],
        isActive: true,
        parameters: [],
        response: {
          statusCode: 200,
          body: '{\n  "message": "Hello World"\n}',
          delay: 0,
          contentType: 'json' as const
        }
      }

      const newRoute = await window.api.db.addRoute(payload)
      routes.value.push(newRoute)

      // Hot Reload
      await checkAndRestartServer(projectId)

      return newRoute.id
    } catch (error) {
      console.error('[Store] Create route failed:', error)
      lastError.value = '無法建立新路由'
      throw error
    }
  }

  /**
   * 刪除指定路由
   * @param id - 路由 ID
   */
  const deleteRoute = async (id: string): Promise<void> => {
    if (!id) return

    // 暫存 projectId 以便後續重啟判斷
    const route = routes.value.find((r) => r.id === id)
    const projectId = route?.projectId

    try {
      const success = await window.api.db.deleteRoute(id)
      if (success) {
        routes.value = routes.value.filter((r) => r.id !== id)

        // Hot Reload
        if (projectId) {
          await checkAndRestartServer(projectId)
        }
      }
    } catch (error) {
      console.error('[Store] Delete route failed:', error)
      lastError.value = '無法刪除路由'
      throw error
    }
  }

  /**
   * 更新路由
   * @param route - 完整的路由資料
   */
  const updateRoute = async (route: Route): Promise<void> => {
    lastError.value = null
    try {
      const updatedRoute = await window.api.db.updateRoute(JSON.parse(JSON.stringify(route))) // 確保移除 Proxy

      if (updatedRoute) {
        const index = routes.value.findIndex((r) => r.id === updatedRoute.id)
        if (index !== -1) {
          routes.value[index] = updatedRoute
        }
      }

      // Hot Reload
      await checkAndRestartServer(route.projectId)
    } catch (error) {
      console.error('[Store] Update route failed:', error)
      lastError.value = '無法更新路由'
      throw error
    }
  }

  /**
   * 重新排序路由
   */
  const reorderRoutes = async (projectId: string, newRoutes: Route[]): Promise<void> => {
    // 樂觀更新
    const originalRoutes = [...routes.value]
    routes.value = newRoutes

    try {
      await window.api.db.reorderRoutes(projectId, JSON.parse(JSON.stringify(newRoutes)))
      // 路由順序可能影響匹配邏輯 (Mock Server usually matches top-down)，因此需要熱重載
      await checkAndRestartServer(projectId)
    } catch (error) {
      console.error('[Store] Reorder routes failed', error)
      routes.value = originalRoutes // Revert
      lastError.value = '排序失敗'
    }
  }

  /**
   * 啟動 Mock 伺服器
   */
  const startServer = async (projectId: string): Promise<number | void> => {
    const project = projects.value.find((p) => p.id === projectId)
    if (!project) return

    try {
      const actualPort = await window.api.server.start({
        projectId,
        port: project.port,
        routes: JSON.parse(JSON.stringify(routes.value)),
        projectInfo: {
          name: project.name,
          description: project.description
        }
      })

      // 更新狀態
      project.status = PROJECT_STATUS.RUNNING
      // 記錄實際運行的 Port
      runningPorts.value[projectId] = actualPort

      console.log(`[Store] Server started on port ${actualPort}`)
      return actualPort
    } catch (error) {
      console.error('[Store] Failed to start server:', error)
      lastError.value = '無法啟動伺服器'
      throw error
    }
  }

  /**
   * 停止 Mock 伺服器
   */
  const stopServer = async (projectId: string): Promise<void> => {
    try {
      const success = await window.api.server.stop(projectId)
      if (success) {
        const project = projects.value.find((p) => p.id === projectId)
        if (project) {
          project.status = PROJECT_STATUS.STOPPED
        }
        // 清除運行 Port 記錄
        if (runningPorts.value[projectId]) {
          delete runningPorts.value[projectId]
        }
      }
    } catch (error) {
      console.error('[Store] Failed to stop server:', error)
      lastError.value = '無法停止伺服器'
      throw error
    }
  }

  const getRunningPort = (projectId: string): number | undefined => {
    return runningPorts.value[projectId]
  }

  /**
   * 匯入專案從 OpenAPI JSON
   * @param jsonContent - OpenAPI JSON 字串
   * @returns 新建立的專案 ID
   */
  const importProject = async (jsonContent: string): Promise<string> => {
    lastError.value = null
    isLoading.value = true
    const startTime = Date.now()

    try {
      const openApiDoc = JSON.parse(jsonContent)
      const { project, routes: importedRoutes } = fromOpenApi(openApiDoc)

      // 1. 建立專案
      // 若匯入的資料沒有 port，預設使用 8000 (之後啟動時會自動+1)
      const newProjectPayload = {
        name: project.name || 'Imported Project',
        description: project.description || '',
        port: project.port || 8000,
        version: project.version || '1.0.0'
      }

      const newProject = await window.api.db.addProject(newProjectPayload)
      projects.value.push(newProject)

      // 2. 建立路由
      // 使用 Promise.all 並行寫入以提升效能
      const routePromises = importedRoutes.map((route) => {
        // 確保必要欄位存在
        const routePayload = {
          projectId: newProject.id,
          method: route.method || 'GET',
          path: route.path || '/',
          description: route.description || '',
          tags: route.tags || [],
          isActive: route.isActive ?? true,
          parameters: route.parameters || [],
          ...(route.requestBody ? { requestBody: route.requestBody } : {}),
          response: {
            statusCode: route.response?.statusCode || 200,
            body: route.response?.body || '{}',
            delay: route.response?.delay || 0,
            contentType: route.response?.contentType || ('json' as const)
          }
        }
        return window.api.db.addRoute(routePayload)
      })

      await Promise.all(routePromises)

      console.log(
        `[Store] Imported project ${newProject.name} with ${importedRoutes.length} routes`
      )
      return newProject.id
    } catch (error) {
      console.error('[Store] Import project failed:', error)
      lastError.value = '匯入專案失敗'
      throw error
    } finally {
      // 防止 Loading 畫面閃爍 (至少顯示 500ms)
      const MIN_LOADING_TIME = 500
      const elapsed = Date.now() - startTime
      if (elapsed < MIN_LOADING_TIME) {
        await new Promise((resolve) => setTimeout(resolve, MIN_LOADING_TIME - elapsed))
      }
      isLoading.value = false
    }
  }

  /**
   * 匯出專案為 Redoc HTML 文檔
   */
  const exportHtml = async (projectId: string): Promise<void> => {
    const project = projects.value.find((p) => p.id === projectId)
    if (!project) return

    isLoading.value = true
    const startTime = Date.now()
    try {
      // 確保路由是最新狀態
      const currentRoutes = routes.value.length > 0 ? routes.value : []
      if (currentRoutes.length === 0) {
        // 如果 store 沒有路由，嘗試 fetch 一次 (雖然通常有)
        const fetchedRoutes = await window.api.db.getRoutesByProjectId(projectId)
        await window.api.project.exportHtml({
          project: JSON.parse(JSON.stringify(project)),
          routes: JSON.parse(JSON.stringify(fetchedRoutes))
        })
      } else {
        await window.api.project.exportHtml({
          project: JSON.parse(JSON.stringify(project)),
          routes: JSON.parse(JSON.stringify(currentRoutes))
        })
      }
    } catch (error) {
      console.error('[Store] Export HTML failed:', error)
      lastError.value = 'HTML 匯出失敗'
      throw error // 讓 UI 顯示錯誤
    } finally {
      const MIN_LOADING_TIME = 300
      const elapsed = Date.now() - startTime
      if (elapsed < MIN_LOADING_TIME) {
        await new Promise((resolve) => setTimeout(resolve, MIN_LOADING_TIME - elapsed))
      }
      isLoading.value = false
    }
  }

  // --- 10. 對外暴露 (Exports) ---
  return {
    // State
    projects,
    routes,
    isLoading,
    lastError,
    runningPorts,
    // Actions
    fetchProjects,
    createProject,
    updateProject,
    deleteProject,
    fetchRoutes,
    createRoute,
    deleteRoute,
    updateRoute,
    reorderRoutes,
    startServer,
    stopServer,
    getRunningPort,
    importProject,
    exportHtml
  }
})
