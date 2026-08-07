// --- 1. 外部引用 (Imports) ---
import { MIME_BY_CONTENT_TYPE, type Route } from '../shared/types'

// --- 2. 類型定義 (Type Definitions) ---

/**
 * 一筆 Route 該回什麼 —— mock server 的核心規則，與送出它的方式無關。
 *
 * delay 是資料不是動作：等待留在 Fastify 的 handler，這個 module 才能在
 * 不開 socket、不裝 fake timer 的情況下被測。
 */
export interface ResponsePlan {
  /** 送出前要等的毫秒數 */
  delay: number
  statusCode: number
  mimeType: string
  /** pdf 是解碼後的 Buffer，其餘格式一律原字串（不重新序列化） */
  body: string | Buffer
  /** 額外 header，目前只有 pdf 用到 */
  headers?: Record<string, string>
}

// --- 7. 核心邏輯與函數 (Functions/Methods) ---

const isJson = (body: string): boolean => {
  try {
    JSON.parse(body)
    return true
  } catch {
    return false
  }
}

/**
 * 由一筆 Route 決定回應內容。純函式：不碰 Fastify、不做 I/O、不等待。
 *
 * @param route - 要回應的路由（只讀 response）
 */
export const planResponse = ({ response }: Pick<Route, 'response'>): ResponsePlan => {
  const { statusCode, body, delay, contentType } = response
  const plan = { delay, statusCode }

  if (contentType === 'pdf') {
    return {
      ...plan,
      mimeType: MIME_BY_CONTENT_TYPE.pdf,
      // base64 解碼不會拋錯，非法字元會被略過 —— 這裡不需要 try/catch
      body: Buffer.from(body, 'base64'),
      headers: { 'Content-Disposition': 'inline; filename="response.pdf"' }
    }
  }

  // 宣稱是 JSON 但還沒編輯完 —— 改用 text/plain 送出，不讓 mock 直接壞掉
  if (contentType === 'json' && !isJson(body)) {
    return { ...plan, mimeType: 'text/plain', body }
  }

  // ?? 是給磁碟上舊資料的防線：型別上 contentType 一定在對照表裡
  return { ...plan, mimeType: MIME_BY_CONTENT_TYPE[contentType] ?? 'application/json', body }
}
