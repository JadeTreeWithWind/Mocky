# 02 — preload API 契約收攏到 shared

**What to build:** 讓 `window.api` 的形狀只宣告在一個地方，並且讓「實作與宣告分岔」變成一個編譯期錯誤，而不是一個沒人會發現的靜默事實。

契約宣告在 shared 層——renderer 與主行程兩個 TypeScript 專案都已經 include 這個目錄，是這個 repo 已經確立的「唯一事實來源」所在地（route 型別、IPC channel 常數、route factory 都在這裡）。位置與 IPC channel 常數同層。

之後：

- preload 的實作**標注成這個契約**。少一個方法、多一個方法、參數形狀對不上，都會在型別檢查時當場失敗。
- preload 的 `.d.ts` 縮成一個 `Window` 的全域宣告，引用同一個契約，不再自己描述任何方法。
- renderer 看到的型別與 preload 實際暴露的型別在結構上必然是同一個。

**為什麼不用 `typeof api` 從實作反推：** renderer 的 TypeScript 專案在 include 清單裡只放了 preload 的 `.d.ts`，看不到 preload 的實作檔。靠 `.d.ts` import 實作檔來把它拉進 renderer 的編譯範圍，等於讓 renderer 專案在瀏覽器端的編譯選項下去檢查一個 import `electron`、使用 `process` 全域的檔案；且兩檔同名同層，相對路徑 import 有解析歧義。改動 tsconfig 的 include 來繞過，代價與風險都大於本次收攏本身。因此改採反方向：契約宣告在 shared，實作標注成契約。綁定關係一樣是強制的，且不需要動任何 tsconfig。**這個理由值得寫進契約 module 的註解**——下一個想「為什麼不直接用 `typeof api`」的人（或 agent）會需要知道，否則很可能重跑一遍同樣的死路。

契約內容照抄現況：沿用目前的四個分組與方法名稱，不重新命名、不重新分組、不增不減方法。參數與回傳型別繼續引用 shared 既有的 `Project`、`Route` 型別，不另外複製結構。

**收尾一併處理：**

- preload `.d.ts` 目前額外重新匯出 `Project` 與 `Route`。renderer 應直接從 shared 匯入這兩個型別；確認無呼叫端依賴後刪除這個轉出口。
- preload 實作裡兩處 `@ts-ignore` 是為了對 `window` 賦值而加的，理由註解指向舊的全域宣告。改完後重新確認是否仍必要；不必要就移除，仍必要則更新註解說明真正的原因。
- 匯出用的 composable 裡有一行註解宣稱型別「嚴格定義在 env.d.ts」，但該檔只有一行 Vite 的 reference。改成指向契約 module，或直接刪除該行註解。

**驗收方式：製造分岔，確認檢查會失敗。** 手動比對兩份宣告不算檢查——那正是目前失效的機制。本票不新增執行期測試：preload 是 IPC 的薄轉接層，為它寫執行期測試需要 mock `ipcRenderer` 與 `contextBridge`，測到的只會是「這個函式呼叫了那個 channel」這種實作細節，會在日後重構時無謂地失敗。

**Blocked by:** 01 — 定案 preload 兩處型別漂移

**Status:** ready-for-agent

- [ ] shared 層新增契約 module，與 IPC channel 常數同層，內容為純型別宣告
- [ ] 契約的方法清單與現況完全相同（四個分組，不增不減、不改名、不重新分組）
- [ ] 契約 module 的註解說明了「為什麼不從實作反推」
- [ ] preload 的實作標注成契約型別；各方法上原本逐一手寫的參數與回傳標注隨之刪除
- [ ] preload `.d.ts` 只剩全域宣告：`window.electron` 沿用 Electron toolkit 型別、`window.api` 指向契約；手刻的 interface 全數刪除
- [ ] `.d.ts` 的 `Project`／`Route` 轉出口刪除；若有呼叫端依賴，先改為直接從 shared 匯入
- [ ] 兩處 `@ts-ignore` 已重新評估：移除，或保留並更新註解說明真正原因
- [ ] 匯出 composable 裡指向 `env.d.ts` 的錯誤註解已修正或刪除
- [ ] **基準線**：`pnpm typecheck` 兩個專案皆通過
- [ ] **驗收 1**：在契約上臨時加一個帶必填參數的新方法，跑型別檢查，preload 實作**必須報錯**；檢查完移除
- [ ] **驗收 2**：在 preload 實作上臨時多加一個契約沒有的方法，跑型別檢查，**必須報錯**；檢查完移除
- [ ] **驗收 3**：在 renderer 的啟動伺服器呼叫上臨時拿掉專案資訊欄位，跑 web 專案的型別檢查，**必須報錯**；檢查完還原
- [ ] `pnpm test` 維持通過（既有兩支測試不碰 preload，在此為回歸護欄）
- [ ] 實跑應用：建立／編輯專案、啟動 mock server、確認 API 文件頁標題為專案名稱而非預設名稱、匯出一次專案
- [ ] 淨行數為負
- [ ] 未改動 IPC channel 常數、主行程 handler、資料庫層簽名、shared 既有 zod schema、任何 renderer 呼叫端的呼叫方式
- [ ] 未新增任何依賴或測試框架
- [ ] 若 renderer 端冒出新的型別錯誤：逐一判斷哪一邊才是對的並修正，**不得為了讓檢查變綠而把契約改寬**
