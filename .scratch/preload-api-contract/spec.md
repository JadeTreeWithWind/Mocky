# Spec：preload API 契約收攏為單一宣告

Status: ready-for-agent

## Problem Statement

Mocky 的 renderer 透過 `window.api` 呼叫主行程。這個 API 的形狀目前被手寫了兩份：一份是 preload 實際暴露的物件（每個函式各自帶型別標注），另一份是 preload 的 `.d.ts` 裡從頭手刻的一整組 interface。兩份沒有任何機制保證一致。

它們已經不一致了，而且是靜默的：

1. **更新專案**：`.d.ts` 宣告的參數含 `version`，主行程的資料庫層也接受 `version`，但 preload 實作的標注漏了 `version`。renderer 的 store 一直有傳，靠的是型別檢查讀的是 `.d.ts` 那份而非實作那份。
2. **啟動伺服器**：`.d.ts` 把專案資訊（`projectInfo`）列為必填，preload 實作的標注**完全沒有這個欄位**，主行程則當它選填並準備了 `Unknown Project` 的退路。同一個呼叫，三個地方三種說法。

因為 JS 執行期不看型別，這些不一致不會炸開，只會讓型別檢查失去意義——開發者以為 `window.api` 被嚴格檢查了，實際上檢查的是一份可能早已過期的手抄本。

根因是專案結構：renderer 的 TypeScript 專案在 include 清單裡只放了 preload 的 `.d.ts`，看不到 preload 的實作檔。要讓 renderer 知道 `window.api` 長什麼樣，唯一的辦法就是手刻一份宣告——於是手抄本成了必需品，漂移成了必然。

另有一處誤導：匯出用的 composable 裡有一行註解宣稱型別「嚴格定義在 env.d.ts」，但該檔只有一行 Vite 的 reference，沒有任何 API 型別。

## Solution

把 `window.api` 的契約宣告在 shared 層——renderer 與主行程兩個 TypeScript 專案都已經 include 這個目錄，是這個 repo 已經確立的「唯一事實來源」所在地（route 型別、IPC channel 常數、route factory 都在這裡）。

之後：

- preload 的實作**標注成這個契約**。少一個方法、多一個方法、參數形狀對不上，都會在型別檢查時當場失敗。
- preload 的 `.d.ts` 縮成一個 `Window` 的全域宣告，引用同一個契約，不再自己描述任何方法。
- renderer 看到的型別與 preload 實際暴露的型別在結構上必然是同一個。

同時把兩處已存在的漂移定案：更新專案的參數確定含 `version`；啟動伺服器的 payload 確定含專案資訊，且為必填。

這是一次純內部收攏。IPC channel 名稱不變、執行期行為不變、資料結構不變、沒有使用者可見的改動。淨行數為負。

## User Stories

1. As a Mocky 開發者, I want `window.api` 的形狀只宣告在一個地方, so that 我改一個 IPC 方法時不必記得還有第二份要同步。
2. As a Mocky 開發者, I want preload 的實作被契約檢查, so that 我漏實作一個方法時型別檢查會失敗，而不是等到執行期才發現 `undefined is not a function`。
3. As a Mocky 開發者, I want preload 多暴露一個契約沒宣告的方法時型別檢查會失敗, so that 私自加料不會悄悄溜進正式版。
4. As a Mocky 開發者, I want renderer 讀到的型別與 preload 實際暴露的型別是同一個, so that 型別檢查通過就真的代表呼叫是安全的。
5. As a Mocky 開發者, I want 更新專案的參數在三處一致地含 `version`, so that 我不必反推「到底哪一份才算數」。
6. As a Mocky 開發者, I want 啟動伺服器的 payload 在三處一致地含專案資訊, so that 我不會誤以為那個欄位可以省略。
7. As a Mocky 開發者, I want 新增一個 IPC 方法時只需要動契約與實作兩處, so that 加功能的成本從四處降到兩處。
8. As a Mocky 開發者, I want 契約放在 renderer 與主行程都看得到的地方, so that 兩端對同一個呼叫的理解不可能分岔。
9. As a Mocky 開發者, I want 契約與 IPC channel 常數放在一起, so that 「有哪些 IPC」與「它們長什麼樣」在同一個地方回答。
10. As a Mocky 開發者, I want 舊的手刻 interface 被刪除而不是被保留成別名, so that 不會有人再去改那份已經沒有效力的宣告。
11. As a Mocky 開發者, I want 這次改動後 `pnpm typecheck` 兩個專案都通過, so that 我可以確定收攏沒有隱藏的破口。
12. As a Mocky 開發者, I want 在契約上新增一個方法後 preload 實作立刻報錯, so that 我有一個可機械驗證的方式確認契約真的綁住了實作。
13. As a Mocky 開發者, I want 匯出 composable 裡那行指向 env.d.ts 的錯誤註解被修正, so that 下一個人不會照著去看一個空檔案。
14. As a Mocky 開發者, I want preload 裡因為舊宣告而存在的 `@ts-ignore` 被重新評估, so that 抑制錯誤的註解不會在問題消失後繼續留著。
15. As an AI coding agent, I want 只有一個地方定義「renderer 能呼叫什麼」, so that 我改 IPC 介面時不會只改到兩處中的一處就宣告完成。
16. As an AI coding agent, I want 契約是一個具名的、可 import 的型別, so that 我要查某個方法的簽名時有唯一的去處，不必比對兩份手抄本。
17. As an AI coding agent, I want 型別檢查會在我漏同步時失敗, so that 我不需要靠人工審查才能發現漂移。
18. As a code reviewer, I want 這次的 diff 集中在 preload 與 shared 兩處, so that 我可以在一次審查中確認契約真的只剩一份。
19. As a code reviewer, I want 這次改動的淨行數為負, so that 我可以直接從行數確認這是收攏而不是又加一層。
20. As a code reviewer, I want 兩處漂移的定案理由被寫下來, so that 我知道「為什麼選這一邊」而不是「隨便挑了一邊」。
21. As a Mocky 維護者, I want IPC channel 名稱與訊息 payload 的執行期形狀完全不變, so that 這次改動不需要任何遷移。
22. As a Mocky 維護者, I want 主行程對 payload 的既有防禦性檢查維持不變, so that 型別上的收攏不會被誤當成可以拿掉執行期檢查的理由。
23. As a Mocky 維護者, I want 這次不新增測試框架、不新增依賴, so that 收攏本身不夾帶工具選型決策。
24. As a Mocky 使用者, I want 這次改動沒有任何可見變化, so that 我升級後不需要重新學任何操作。
25. As a Mocky 使用者, I want 啟動伺服器時 API 文件頁顯示的專案名稱維持正確, so that 我不會因為這次內部改動而看到 `Unknown Project`。

## Implementation Decisions

**新增：preload API 契約 module（shared 層）**

- 位置與 IPC channel 常數同層，屬於 renderer 與主行程兩個 TypeScript 專案都已經 include 的共用區。
- 內容是純型別宣告：一個具名的 API 型別，底下四個分組（視窗控制、資料庫、伺服器、專案匯入匯出），沿用目前的分組與方法名稱，不重新命名、不重新分組。
- 方法的參數與回傳型別繼續引用 shared 既有的 `Project`、`Route` 型別，不另外複製結構。

**為什麼不用 `typeof api` 反推**

這是本次的關鍵取捨。從實作反推型別（在 preload 匯出 `typeof api`，再讓 `.d.ts` 引用）在別的專案是更省事的做法，但這裡不成立：

- renderer 的 TypeScript 專案在 include 清單裡只放了 preload 的 `.d.ts`，看不到 preload 的實作檔。
- 若靠 `.d.ts` 去 import 實作檔來把它拉進 renderer 的編譯範圍，等於讓 renderer 專案在瀏覽器端的編譯選項下去檢查一個 import `electron` 並使用 `process` 全域的檔案；同時 `.d.ts` 與實作檔同名同層，相對路徑 import 會有解析上的歧義。
- 改動 tsconfig 的 include 來繞過，代價與風險都大於本次收攏本身。

因此改採反方向：**契約宣告在 shared，實作標注成契約**。綁定關係一樣是強制的（少了、多了、對不上都會編譯失敗），且兩個專案都看得到，不需要動任何 tsconfig。

**preload 實作的改動**

- 暴露的 API 物件標注成契約型別。各方法上目前逐一手寫的參數與回傳標注隨之刪除——它們的資訊已經在契約裡。
- context bridge 的暴露邏輯不動，非隔離環境的回退分支不動。
- 該檔目前兩處 `@ts-ignore` 是為了對 `window` 賦值而加的，理由註解指向舊的全域宣告。改完後重新確認是否仍必要；若不必要就移除，若仍必要則更新註解說明真正的原因。

**preload `.d.ts` 的改動**

- 整份手刻的 interface 刪除。
- 只保留全域宣告：`window.electron` 沿用 Electron toolkit 提供的型別，`window.api` 指向 shared 的契約型別。
- 該檔目前額外重新匯出 `Project` 與 `Route`。renderer 應直接從 shared 匯入這兩個型別；若有呼叫端依賴這個轉出口，一併改為直接從 shared 匯入，然後刪除轉出口。

**兩處漂移的定案**

- **更新專案的參數含 `version`。** 依據：主行程的資料庫層接受它，renderer 的 store 也一直在傳，只有 preload 的標注漏了。實作端是錯的那一方。
- **啟動伺服器的 payload 含專案資訊，且為必填。** 依據：唯一的呼叫端（store 的啟動流程）每次都有傳，且該資訊用於產生 API 文件頁的標題。宣告為必填能讓漏傳在編譯期被擋下。
- 主行程對這個欄位的執行期退路（缺值時代入預設名稱）**保留**。IPC 是信任邊界，型別只約束本 repo 內的呼叫端，不約束執行期真正送進來的訊息。

**不改動的部分**

- IPC channel 常數的名稱與值。
- 主行程各 handler 的實作與其既有的空值／錯誤處理。
- 資料庫層的簽名與行為。
- renderer 任何一個呼叫端的呼叫方式（收攏後既有呼叫應原封不動通過型別檢查）。
- shared 既有的 zod schema。

**順帶修正**

- 匯出 composable 裡宣稱型別定義在 `env.d.ts` 的註解是錯的，該檔只有 Vite 的 reference。改成指向契約 module，或直接刪除該行註解。

## Testing Decisions

**這次改動的測試面就是型別檢查**

本次不改變任何執行期行為：同樣的 channel、同樣的 payload、同樣的回傳。為 preload 寫執行期測試需要 mock `ipcRenderer` 與 `contextBridge`，測到的只會是「這個函式確實呼叫了那個 channel」——那是實作細節，不是外部可觀察的行為，且會在日後重構時無謂地失敗。這種測試不寫。

真正能證明收攏成立的檢查是編譯期的，因此本次的驗收全部走 `pnpm typecheck`（node 與 web 兩個專案都要過）。

**什麼算好的驗收**

判準是——如果有人日後讓實作與契約分岔，檢查必須失敗。手動比對兩份宣告不算檢查，因為那正是目前失效的機制。

**驗收步驟（可機械執行）**

1. 兩個專案的型別檢查都通過。這是基準線。
2. 在契約上臨時加一個帶必填參數的新方法，跑型別檢查：preload 的實作**必須報錯**。若沒報錯，代表實作沒有真的被契約綁住，收攏不成立。檢查完把該方法移除。
3. 在 preload 實作上臨時多加一個契約沒有的方法，跑型別檢查：**必須報錯**（多餘屬性檢查）。檢查完移除。
4. 在 renderer 的啟動伺服器呼叫上臨時拿掉專案資訊欄位，跑 web 專案的型別檢查：**必須報錯**。這條直接證明本次定案的必填確實生效。檢查完還原。
5. `pnpm test` 維持通過。既有的兩支測試（route factory、OpenAPI generator round-trip）都不碰 preload，本次不應影響它們；它們在這裡的角色是回歸護欄，不是本次的驗收對象。
6. 實跑一次應用：建立／編輯專案、啟動 mock server、確認 API 文件頁的標題是專案名稱而非 `Unknown Project`、匯出一次專案。型別改動不該影響這些，實跑是為了確認 context bridge 的暴露沒有被改壞。

**不測什麼**

- preload 各方法是否呼叫了對的 channel：實作細節，且 channel 常數本來就是共用的。
- 主行程各 handler：本次不改它們，且它們需要整套 Electron mock 才能測，屬於獨立的議題。
- renderer 的 store 或 component：本次不改它們的行為。

**Prior art**

這個 repo 既有的兩支測試都在 shared 層、都測純函式、都用 Node 內建的測試執行器（透過 `tsx --test`），是 route factory 那次收攏確立的慣例。本次沒有新的純函式產出，因此不新增測試檔——沿用該慣例的方式是「不為型別改動硬寫執行期測試」，而不是為了湊一支測試而寫一支會測到實作細節的測試。

## Out of Scope

- **主行程 IPC handler 的收攏**：目前每個 handler 都手刻一份 try/catch 與空值檢查，且其中一處註解自承「應該要做更嚴格的 zod 驗證但暫時先做基本檢查」。這是獨立的問題，不在本次範圍。
- **IPC handler 的參數型別**：主行程的 handler 目前參數為隱含型別，本次不讓它們也綁上契約。要做的話牽涉 handler 註冊方式的改動，屬於另一次收攏。
- **架構審查的其他候選**：mock server 回應建構抽成純函式、有效 port 規則收攏、群組重排搬出 view、自動存檔 seam、schema enum 供 UI 使用、project store 拆分，各自獨立，不在本次範圍。
- **tsconfig 的 include 與專案參照結構**：本次刻意繞過而非修改它。若日後要讓 renderer 直接看見 preload 實作，那是一次獨立的建置設定改動。
- **新增或移除任何 IPC 方法**：本次契約完全照抄現況，不增不減。
- **重新命名方法或重新分組**：即使目前的分組有商榷空間，本次不動，以確保 diff 純粹是收攏。
- **執行期的 payload 驗證**：本次是型別層的收攏，不在 preload 或 IPC 邊界加入 zod parse。
- **`window.electron` 的處理**：沿用 Electron toolkit 提供的型別，不納入本次契約。

## Further Notes

淨行數應該是負的。舊的手刻 interface 約 90 行、實作端逐方法的型別標注約 30 行，合計約 120 行；新契約照抄同樣的方法清單但不含 JSDoc 重複，預期 50 行上下，`.d.ts` 剩不到 10 行。如果實作出來行數是正的，通常代表契約做了超出「描述現有 API 形狀」的事，值得回頭檢查。

驗收時最直接的檢查方式是上面的步驟 2：在契約加一個方法，看 preload 有沒有報錯。這一招與 route factory 那次的驗收（在 schema 加一個帶 default 的欄位跑 typecheck）是同一個套路——**用「刻意製造分岔、確認檢查會失敗」來證明單一事實來源真的成立**，而不是靠肉眼比對。

值得寫進契約 module 註解的一句話：這份契約之所以不從實作反推，是因為 renderer 的 TypeScript 專案看不到 preload 的實作檔。下一個想「為什麼不直接用 `typeof api`」的人（或 agent）會需要知道這件事，否則很可能重跑一遍同樣的死路。

本次改動同時是一個小型的迴歸測試：如果收攏後 `pnpm typecheck` 在 renderer 端冒出新的錯誤，那不是收攏做錯了，而是那些錯誤本來就存在、只是被過期的手抄本掩蓋著。遇到時應逐一判斷哪一邊才是對的，不要為了讓檢查變綠而把契約改寬。
