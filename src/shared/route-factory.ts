// --- 1. 外部引用 (Imports) ---
import { z } from 'zod'
import { RouteSchema } from './types'

// --- 2. 類型定義 (Type Definitions) ---

/**
 * 建立 Route 的唯一入口。id 由主行程的資料庫層在寫入時產生，不在此處。
 */
const RouteInputSchema = RouteSchema.omit({ id: true })

/**
 * 呼叫端提供的資料形狀。
 *
 * 這裡刻意用 z.input 而非 z.infer：
 * - z.infer 給的是 **output** 型別，帶 .default() 的欄位在其中是「必填」
 * - z.input 給的是 **input** 型別，帶 .default() 的欄位是「選填」
 *
 * 用錯會讓每個呼叫端都得手動補齊 default，正是 1.0.2 加 response.contentType
 * 時三處同時 TS2741 的原因。
 */
export type RouteInput = z.input<typeof RouteInputSchema>

/** 補齊預設值並驗證後的 Route，尚未取得 id */
export type NewRoute = z.output<typeof RouteInputSchema>

// --- 7. 核心邏輯與函數 (Functions/Methods) ---

/**
 * 由 partial 資料建立一筆 Route。
 * 未提供的欄位一律由 RouteSchema 的 .default() 補齊，schema 是預設值的唯一事實來源。
 *
 * @param input - 呼叫端已知的欄位
 * @returns 欄位補齊且通過驗證的 Route（不含 id）
 * @throws {z.ZodError} 欄位缺漏或不合 schema 時
 */
export const makeRoute = (input: RouteInput): NewRoute => RouteInputSchema.parse(input)

/**
 * 使用者在 UI 按 + 新增路由時的起始內容。
 * 只描述「新路由長什麼樣」，其餘欄位交給 makeRoute 補。
 *
 * @param projectId - 所屬專案 ID
 */
export const newRouteInput = (projectId: string): RouteInput => ({
  projectId,
  method: 'GET',
  path: '/new-endpoint',
  description: 'New API Endpoint',
  response: {
    statusCode: 200,
    body: '{\n  "message": "Hello World"\n}'
  }
})
