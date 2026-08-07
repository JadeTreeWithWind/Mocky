// --- 3. 常量宣告 (Constants) ---

/** 有效 port 的下界 */
export const MIN_PORT = 1
/** 有效 port 的上界 */
export const MAX_PORT = 65535
/** 未指定時使用的 port */
export const DEFAULT_PORT = 8000

// --- 7. 核心邏輯與函數 (Functions/Methods) ---

const isValidPort = (value: unknown): value is number =>
  typeof value === 'number' && Number.isInteger(value) && value >= MIN_PORT && value <= MAX_PORT

/**
 * 由來路不明的值落定出一個能用的 port。
 *
 * 判準是「這是不是一個有效 port」，不是「falsy 嗎」——`||` 與 `??` 都答錯這個問題：
 * - `|| DEFAULT_PORT` 會把明確傳入的 0 當成缺值
 * - `?? DEFAULT_PORT` 更糟：0 會原封不動送到 socket 監聽，而 Node 把 port 0
 *   解讀為「隨機分配一個可用 port」，mock server 會起在一個沒人指定的號碼上
 *
 * 這個函式站在信任邊界上（IPC payload、匯入的 OpenAPI 文件），所以不拋錯：
 * 呼叫端要的是「一定拿得到一個能用的 port」。要對使用者報錯是 UI 的責任。
 *
 * @param value - 任意來源的值
 * @returns 有效 port 原樣回傳，其餘一律回傳預設值
 */
export const resolvePort = (value: unknown): number =>
  isValidPort(value) ? value : DEFAULT_PORT
