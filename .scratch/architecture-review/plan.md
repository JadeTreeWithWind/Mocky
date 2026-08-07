# Mocky 架構優化計劃

來源：2026-08-07 的架構審查（main @ 0f946e9）。七個 deepening 候選，依強度排序。

**這份檔案是計劃，不是 spec。** 要動哪一個，先為它寫 spec 與票（慣例見 `docs/agents/issue-tracker.md`），不要直接照這裡的描述開工。

## 基準線

| 項目 | 現況 |
|---|---|
| source 檔案 | 43 |
| 測試 | 2 支，都在 `src/shared` |
| `src/main` 的測試 | 0 |
| `src/renderer` 的測試 | 0 |
| ADR | 無（`docs/adr/` 不存在）→ 無 ADR 衝突 |
| CONTEXT.md | 無 |

**Prior art**：`src/shared/route-factory.ts` 已經證明這個 repo 的加深模式可行——三條建立路徑收攏成一個 interface，schema 成為唯一事實來源，測試直接打在那個 seam 上。以下七個候選全部是同一招在別處的重演。

## 總覽

| # | 候選 | 強度 | 層 | 狀態 |
|---|---|---|---|---|
| 1 | preload API 契約收攏 | Strong | preload / shared | ✅ **已完成**（2026-08-07） |
| 2 | mock 回應建構抽成純函式 | Strong | main | ✅ **已完成**（2026-08-07） |
| 3 | 有效 Port 規則收攏 | Worth exploring | main / shared | ✅ **已完成**（2026-08-07） |
| 4 | 群組重排演算法搬出 view | Worth exploring | renderer | ✅ **已完成**（2026-08-07） |
| 5 | 自動存檔 seam | Worth exploring | renderer | 待辦 |
| 6 | schema 成為列舉唯一來源 | Worth exploring | renderer / shared | 待辦 |
| 7 | project store 拆分 | Speculative | renderer | **先不做**（記錄用） |

## 建議順序

```
2 ──> 3        （兩者都動 server.ts，2 先做可避免衝突）
4              （獨立，最便宜）
6              （獨立）
5              （風險最高，有餘裕再做）
7              （等 5 做完再回頭評估要不要拆）
```

**下一個做 #6**：獨立、成本低；#5 風險最高，留到有餘裕再做。

---

## 1 · preload API 契約收攏 ✅ 已完成

**強度**：Strong ｜ **狀態**：已實作，spec 與票在 `.scratch/preload-api-contract/`

**當初的問題**：`window.api` 的形狀被手寫兩份（preload 實作的逐方法標注、preload `.d.ts` 的整組 interface），兩份已經靜默漂移兩處（`updateProject` 漏 `version`、`server.start` 漏 `projectInfo`）。

**做法**：契約宣告在 `src/shared/preload-api.ts`（renderer 與 main 兩個 tsconfig 都 include），preload 實作標注成該契約，`.d.ts` 縮成全域宣告。

**注意**：報告原本提的 `typeof api` 反推**行不通**——`tsconfig.web.json` 的 include 只有 `src/preload/*.d.ts`，renderer 專案看不到 preload 實作檔；且同名同層的 `.d.ts` 會被 `.ts` 遮蔽。這個坑已寫進契約 module 的註解。

**成果**：淨 −13 行；三個「製造分岔」驗收皆如預期報錯（TS2741 / TS2353 / TS2345）。

---

## 2 · 把「一筆 Route 該回什麼」從 Fastify 閉包裡挖出來 ✅ 已完成

**強度**：Strong ｜ **狀態**：已實作，spec 與票在 `.scratch/mock-response-plan/`

**Files**
- `src/main/server.ts:84-212`（`start()` 單一方法）
- `src/main/server.ts:162-185`（要抽出的純邏輯）
- `src/main/server.ts:163-164` ↔ `src/shared/utils/openapi-generator.ts:9-15`（mime 表兩份手抄本）

**Problem**
mock server 最核心的規則——一筆 Route 對應什麼狀態碼、什麼 mime、延遲多久——被埋在需要真實 socket 才能執行的閉包裡。`start()` 一個方法同時做 queue 序列化、找 port、建 Fastify、註冊 Swagger、掛載路由、content-type 分派、監聽與錯誤處理。`src/main` 因此一支測試都沒有。同一份 mime 對照表還在 shared 與 main 各存一份。

**Solution**
抽一個純函式當 seam：吃一筆 Route，吐出回應指令（狀態碼、mime、body、延遲）。mime 改 import shared 那份，刪掉手抄本。`start()` 退回成接線。

**Wins**
- locality：回應規則集中在一個 module
- 測試不需要 Fastify、不需要開 port
- 刪掉 mime 表的第二份手抄本
- `src/main` 的第一支測試

**Deletion test**：抽出後再刪掉它，複雜度會被迫**集中**——這段邏輯本來就沒有第二個歸屬。

**成果**：`planResponse` 純函式（`src/main/response-plan.ts`）+ `src/main` 第一支測試（7 支）；handler 從 25 行降到 8 行、`server.ts` 淨 −23 行；mime 對照表移到 `src/shared/types.ts`，兩份手抄本合一。唯一行為改變：JSON body 原字串直送，不再重新序列化。

---

## 3 · 收攏「有效 Port」的三份定義 ✅ 已完成

**強度**：Worth exploring ｜ **狀態**：已實作，spec 與票在 `.scratch/port-rules/`

**Files**
- `src/shared/types.ts:20` — `min(1).max(65535)`，只驗證已存的 Project，不驗證 start 時傳入的 port
- `src/main/server.ts:41-74` — `checkPort` / `findAvailablePort`，`maxPort = 65535` 是獨立寫死的魔術數字
- `src/main/index.ts:187` — `payload.port || 8000`，裸魔術數字

**Problem**
「什麼是有效的 port」散在三個 module，三份可以各自漂移，沒有單一事實來源。`|| 8000` 還重演了 route-factory 那次修掉的 `||` 誤判 0 值問題（明確設定的 0 會被當缺值）。

**Solution**
規則（範圍、預設值）收進 shared 的一個 module；socket 佔用檢查這種 I/O 留在 main，透過該 module 取得上下界。

**Wins**
- locality：port 規則只有一個歸屬
- 純規則可測，不必開 socket
- 兩個魔術數字消失
- 順手修掉 `||` 對 0 的誤判

**Deletion test**：**集中**——但規模小（三處各一兩行）。價值在於它是 route-factory 同一招的直接延伸，成本幾乎為零。

**成果**：`src/shared/port.ts`（上下界、預設值、`resolvePort` 純函式）+ 7 支測試。實際收攏的是**八處**不是三處——`8000` 有五份手抄本（IPC、匯入、彈窗預設值、彈窗表單重置、RouteEditor 預覽網址），`65535` 有三份（schema、`server.ts` 的 `maxPort`、彈窗 input 的 `max`）。判準從「falsy 嗎」換成「是不是有效 port」；註記：把 `||` 改成 `??` 不是修法，Node 會把 port `0` 當成「隨機分配」。

---

## 4 · 群組重排演算法搬出 view ✅ 已完成

**強度**：Worth exploring ｜ **狀態**：已實作，spec 與票在 `.scratch/group-reorder/`

**Files**
- `src/renderer/src/views/ProjectDetailView.vue:62-97` — `handleGroupReorder`，36 行 / 全檔 309 行
- `src/renderer/src/composables/useRouteGrouping.ts` — 74 行，已是這層最乾淨的 seam

**Problem**
36 行完全不碰 Vue API 的純索引運算住在 view 裡，要測就得掛載整個 component + Pinia + mock `window.api`。邊界情況（數量對不上）目前是靜默 return，錯誤被吞掉。

**Solution**
抽成純函式，放到 `useRouteGrouping` 旁邊——那個 module 已經是這層最乾淨的 seam，「路由怎麼分組」與「怎麼排」屬於同一個概念。

**Wins**
- 分組與重排落在同一個 module
- 測試不需要 Vue 或 Pinia
- 靜默吞錯誤的路徑浮上檯面
- view 退回成接線

**Deletion test**：**集中**——搬進 `useRouteGrouping` 後，「路由怎麼分組、怎麼排」是一個問題一個答案。

**成果**：`reorderWithinGroup` 與 `belongsToGroup` 進 `useRouteGrouping.ts`，view 從 36 行降到 14 行；renderer 第一支測試（12 支）。分組改走同一個歸屬判斷，實作從 38 行降到 17 行——舊版「沒形成任何群組」的退路不可達，已刪除。等價比對：1500 次隨機 fixture 新舊輸出零差異。順手修掉 view 的 `any[]` 與 eslint 抑制註解。

---

## 5 · 自動存檔：用明確的 action 取代「猜使用者有沒有改」

**強度**：Worth exploring ｜ **依賴**：無 ｜ **風險最高、測試成本最高**

**Files**
- `src/renderer/src/components/RouteEditor.vue:88` — `Object.assign(route.value, updates)`，全 codebase 唯一直接改 store state 之處
- `src/renderer/src/components/RouteEditor.vue:64-133` — deep watch + debounce + save-status 狀態機

**Problem**
編輯直接就地改寫 store 裡的物件，seam 洩漏；之後只能靠「新舊參照相不相同」這個 heuristic 反推是使用者編輯還是存檔回寫，才不會陷入存檔迴圈。要測必須同時備齊四樣：掛載 component、注入 Pinia、mock `window.api`、控制 fake timers。

**Solution**
把「編輯 → 防抖 → 存檔 → 狀態」收成一個 module，interface 是「送出草稿」與「目前存檔狀態」。改寫一律走 store action，heuristic 消失。

**Wins**
- 直接改寫 store 的洩漏消失
- 存檔迴圈不靠猜，靠結構
- 注入時間與存檔函式即可測
- leverage：其他編輯畫面可共用

**Deletion test**：**集中**，但這是七個裡風險最高的一項——它同時改資料流與存檔時機。動之前先把現行行為講清楚（什麼時候存、存什麼、失敗怎麼辦），否則會用一個新 bug 換掉一個舊設計。

---

## 6 · 讓 schema 也成為列舉的唯一事實來源

**強度**：Worth exploring ｜ **依賴**：無

**Files**
- `src/shared/types.ts:30-31` ↔ `RouteEditorHeader.vue:88-96` — `PARAM_TYPES` / `PARAM_LOCATIONS` 手抄
- `src/shared/types.ts:48` ↔ `RouteResponseEditor.vue:23-29` — `RESPONSE_FORMATS` 手抄
- `src/shared/types.ts:41` ↔ `RouteEditorHeader.vue:64-69` — 路徑須以 `/` 開頭的規則兩份
- `src/renderer/src/constants.ts:20-38` — `METHOD_THEMES` / `METHOD_BADGE_THEMES`，註解自承該合併

**Problem**
schema 已經宣告了這些列舉，UI 卻各自手抄一份——和 route-factory 之前修掉的 `.default()` 未被使用是同一種病，只是這次不會 typecheck 失敗，會**靜默失準**。路徑規則甚至行為不同：schema 拋錯、UI 靜默補 `/`。

**Solution**
從 schema 匯出選項清單，UI 只負責顯示；順手把兩份 method 主題表併成一份。

**Wins**
- leverage：改 schema，N 個選單跟上
- 路徑規則不再一個拋錯一個靜默
- 刪掉三份手抄的字面量
- 延續 route-factory 已確立的慣例

**Deletion test**：**集中**，成本低；但目前還沒有真的因此出過錯，屬於預防性收攏。

---

## 7 · project store 的三種職責 —— 先不做

**強度**：Speculative ｜ **依賴**：等 #5 做完再評估

**Files**
`src/renderer/src/stores/project.ts` — 481 行 / 14 個 action

| 職責 | 行號 |
|---|---|
| 專案 CRUD | 28-140 |
| 路由 CRUD + hot reload 判斷 | 146-292 |
| 伺服器行程生命週期 | 18, 20, 297-351 |
| 匯入 / 匯出 | 358-455 |

**為什麼列在這裡但不做**
拆成三個 module 是教科書答案，但這裡沒有付出對應的代價：沒有第二個消費者、沒有因為職責混雜而發生的 bug、沒有被卡住的測試。

**Deletion test**：拆開只是**搬家**——複雜度沒有集中，只是換了三個檔名。這就是它是 Speculative 的原因。

**什麼時候重新評估**：#5 做完之後。把自動存檔的洩漏補起來後，store 的邊界會自然變清楚，那時再看要不要拆。

---

## 附錄：審查中順帶發現，不屬於七個候選

- `src/shared/redoc.standalone.js` 是一個 26,000+ 行的 vendored bundle，放在 `src/shared` 裡。它會污染這個目錄的每一次 grep 與搜尋，也讓「shared 是共用型別與工具」這句話變得不準。**沒有評估過搬動它的影響**，僅記錄。
- `src/main/index.ts:142` 有一則自承的 TODO：IPC 層只做 `!route || !route.projectId` 的 truthy 檢查，註解寫「這裡應該要做更嚴格的驗證 (Zod parse)，但暫時先做基本檢查」，真正的驗證在 `src/main/db.ts:183` 才發生。同一個「route 合不合法」的問題被兩層各答一半。

## 詞彙

沿用架構審查的用語，不要在後續文件裡改口：
**module**（不是 component / service / unit）、**interface**（不是 API / signature）、**implementation**、**shallow** / **deep** / **depth**、**seam**（不是 boundary）、**adapter**、**leverage**、**locality**。
