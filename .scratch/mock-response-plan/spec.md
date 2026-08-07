# Spec：mock 回應建構抽成純函式

Status: ready-for-agent

來源：`.scratch/architecture-review/plan.md` 候選 #2（Strong，無依賴）。

## Problem Statement

Mocky 賣的東西只有一件事：**使用者設定好一筆 Route，打過去就要拿到他設定的那個回應**。這條規則——一筆 Route 對應什麼狀態碼、什麼 mime、什麼 body、延遲多久——目前埋在 Fastify handler 的閉包裡，只有在真的開了一個 socket、掛好路由、發出一個 HTTP 請求之後才會執行。

於是產生四個具體的痛：

1. **這條規則沒有任何自動檢查。** `src/main` 一支測試都沒有，而這裡正是產品核心。要驗證「PDF 回應有沒有正確從 base64 解碼」只能開應用、啟動 server、用瀏覽器打一次。
2. **啟動流程是一個做七件事的方法。** 同一個方法同時負責：per-project 的操作序列化、找可用 port、建立 Fastify 實例、註冊 CORS 與 Swagger、掛載每一條路由、決定每一筆回應的內容、監聽與錯誤處理。要讀「回應怎麼決定」得先跳過前五件事。
3. **mime 對照表有兩份手抄本。** 內部回應格式（json / html / text / xml / pdf）對應到哪個 media type，在 shared 的 OpenAPI 產生器裡有一份具名的對照表，主行程的 handler 裡又有一份寫死在運算式中間的行內物件。新增一種格式時，漏改任何一份都不會有人告訴你——只會在執行期收到錯的 Content-Type，或在 API 文件頁看到錯的型別。
4. **有一條沒人知道的降級規則。** JSON 格式的 body 若不是合法 JSON，現行實作會靜默改用 `text/plain` 送出。這是刻意的、也是合理的行為（使用者正在編輯到一半就打了 mock），但它沒有被寫下來、沒有被測試，任何一次重構都可能把它弄丟而沒人發現。

還有兩處誤導性的殘留：PDF 分支的 try/catch 永遠不會觸發（base64 解碼不會拋錯，只會寬鬆略過非法字元），讀的人會以為那裡有真的錯誤處理；`contentType` 的 `?? 'json'` 退路在型別上是不可能成立的（schema 有 default，型別是必填）。

## Solution

抽一個純函式當 seam：**吃一筆 Route，吐出一份「回應指令」**——延遲多久、什麼狀態碼、什麼 mime、送什麼 body、要不要額外的 header。它不碰 Fastify、不碰 socket、不睡覺、不做 I/O。

Fastify 的 handler 退化成 adapter：拿到指令、等完延遲、照著設 code / header / type、把 body 送出去。啟動流程從「做七件事」變成「做六件事 + 接線」。

mime 對照表改成單一來源：主行程直接用 shared 那份具名對照表，刪掉行內的手抄本。之後新增一種回應格式，只需要改 shared 的 schema 與那一份對照表。

這個 seam 讓 `src/main` 第一次有測試，而且測到的正是產品核心規則：**不必開 port、不必啟動 Electron、不必 mock Fastify**，一次函式呼叫加一個 assert。

除了一項刻意的改變（見下），對使用者而言 mock server 的行為完全不變。

## User Stories

1. As a Mocky 開發者, I want 「一筆 Route 該回什麼」寫在一個純函式裡, so that 我要改回應規則時知道唯一該去的地方。
2. As a Mocky 開發者, I want 這個函式不依賴 Fastify, so that 我測它時不需要建立 server 實例。
3. As a Mocky 開發者, I want 這個函式不依賴任何 socket, so that 測試不會因為 port 被佔用而隨機失敗。
4. As a Mocky 開發者, I want 這個函式把延遲當成資料回傳而不是自己 `await`, so that 測試不需要等待、也不需要 fake timers。
5. As a Mocky 開發者, I want `src/main` 有第一支測試, so that 這一層不再是完全無護欄的地帶。
6. As a Mocky 開發者, I want 五種回應格式各自的 mime 都被測到, so that 我改對照表時漏掉一種會被擋下。
7. As a Mocky 開發者, I want JSON body 不合法時降級成 `text/plain` 的規則被測試釘住, so that 這條沒寫在任何文件裡的行為不會在下次重構時消失。
8. As a Mocky 開發者, I want PDF 的 base64 解碼被測試釘住, so that 我不必開應用、用瀏覽器打一次才能確認它還活著。
9. As a Mocky 開發者, I want PDF 回應的 `Content-Disposition` header 被測試釘住, so that 「在瀏覽器內嵌顯示而不是下載」這個決定不會被無聲改掉。
10. As a Mocky 開發者, I want 延遲設定值原封不動出現在指令裡, so that 我可以確認 UI 上設的毫秒數真的會被套用。
11. As a Mocky 開發者, I want 狀態碼原封不動出現在指令裡, so that 我可以確認 404 / 500 這類 mock 情境真的會照設定回。
12. As a Mocky 開發者, I want mime 對照表只有一份, so that 未來新增一種回應格式時不會漏改第二處。
13. As a Mocky 開發者, I want 主行程與 OpenAPI 文件用的是同一份 mime 對照表, so that 文件頁宣稱的型別與 mock 實際送出的 Content-Type 不可能分岔。
14. As a Mocky 開發者, I want 啟動流程裡的 handler 退回成幾行接線, so that 我讀啟動流程時不會被回應細節打斷。
15. As a Mocky 開發者, I want PDF 那段永遠不會觸發的 try/catch 消失, so that 我不會誤以為那裡處理了什麼錯誤。
16. As a Mocky 使用者, I want 我設定的狀態碼、body、延遲照舊生效, so that 這次內部改動對我沒有任何影響。
17. As a Mocky 使用者, I want 我在編輯器裡排版好的 JSON 打過去時保持原樣, so that 回應讀起來就是我在 Mocky 裡看到的樣子。
18. As a Mocky 使用者, I want body 還沒編輯完（不是合法 JSON）時 mock 仍然回得出東西, so that 我不會在編輯途中收到 500。
19. As a Mocky 使用者, I want PDF 回應仍然在瀏覽器裡直接顯示而不是觸發下載, so that 我預覽 mock 的方式不變。
20. As a Mocky 使用者, I want 停用的路由仍然不會被掛上, so that 我用開關控制 mock 範圍的方式不變。
21. As an AI coding agent, I want 回應規則是一個具名的、可 import 的純函式, so that 我要改「某種格式該回什麼」時有唯一的去處。
22. As an AI coding agent, I want 這個函式的 interface 用型別描述得完整, so that 我不需要讀 Fastify 的 reply API 才知道回應由哪些部分組成。
23. As an AI coding agent, I want 每一條回應規則都有對應的測試, so that 我改壞了會立刻知道，而不是等使用者回報。
24. As a code reviewer, I want 這次 diff 集中在主行程的啟動流程、新的純函式 module 與其測試, so that 我可以在一次審查中確認邏輯只是搬家而沒有變質。
25. As a code reviewer, I want 唯一一項行為改變被明確標示, so that 我不必自己比對才知道哪裡不一樣。
26. As a Mocky 維護者, I want 啟動流程的 queue、找 port、Swagger 註冊、錯誤處理都不動, so that 這次改動的風險只限於回應建構。
27. As a Mocky 維護者, I want 這次不新增測試框架、不新增依賴, so that 第一支主行程測試沿用既有慣例而不夾帶工具選型。

## Implementation Decisions

**新增：回應指令 module（主行程層）**

- 位置在主行程層、與 mock server 的啟動流程同層。理由：這條規則只有 mock server 用得到，shared 是「renderer 與主行程都要用」的地方，把只有一端用的東西放進去會讓 shared 更難讀。
- 內容是一個純函式與它的回傳型別。沒有 class、沒有設定、沒有依賴注入——輸入只有一筆 Route。

**回應指令的 interface**

回傳一個物件，欄位如下：

- `delay`：毫秒數，直接來自 Route。純函式**不等待**，等待是 adapter 的事。
- `statusCode`：直接來自 Route。
- `mimeType`：由回應格式決定（見下）。
- `body`：`string | Buffer`。PDF 是 Buffer，其餘都是原字串。
- `headers`：選填的額外 header。目前只有 PDF 會用到。

型別具名匯出，測試與 adapter 共用。

**格式對應規則**

| 回應格式 | mimeType | body |
|---|---|---|
| `json`（body 是合法 JSON） | `application/json` | 原字串 |
| `json`（body 不是合法 JSON） | `text/plain` | 原字串 |
| `html` / `text` / `xml` | 對照表對應值 | 原字串 |
| `pdf` | `application/pdf` | base64 解碼後的 Buffer |
| 對照表沒有的值 | `application/json` | 原字串 |

- **JSON 只做合法性判斷，不做轉換。** 這是本次**唯一的行為改變**：現行實作會 `JSON.parse` 後把物件交給 Fastify 重新序列化，使用者排版好的縮排會被壓成單行；改成原字串直送後，mock 回應與使用者在編輯器裡看到的完全一致。此決定已與使用者確認。合法 JSON 的原字串仍然是合法 JSON，對程式化的消費端沒有差異。
- **不合法 JSON 降級成 `text/plain`** 是現行行為，明確保留並在本次首度用測試釘住。
- **PDF 的 try/catch 不重現。** base64 解碼不會拋錯，那段 catch 是死碼。
- **對照表沒有的值退回 `application/json`** 保留現行的防禦性退路。型別上這條走不到（schema 有 default），但 body 是從磁碟讀進來的舊資料，這是信任邊界。

**mime 對照表收攏**

- shared 的 OpenAPI 產生器裡那份具名對照表升格為共用來源，由主行程直接引用。
- 主行程那份行內的手抄本刪除。
- 對照表本身的內容不變、鍵值不變。

**Fastify handler 退化成 adapter**

掛載路由時的 handler 只做四件事：取得指令、延遲大於 0 時等待、套用狀態碼與 header 與 mime、送出 body。不再有 `if (contentType === ...)` 的分派。

**不改動的部分**

- 啟動流程的其餘職責：per-project queue、找可用 port、Fastify 實例建立、CORS 與 Swagger 註冊、監聽、停止邏輯。
- `isActive` 為 false 的路由不掛載。
- 掛載單一路由失敗時記錄並繼續的行為。
- Route 的 schema、資料結構、IPC 契約、renderer 的任何一處。
- OpenAPI 產生器的輸出。

## Testing Decisions

**什麼算好的測試**

只測外部可觀察的行為：**給一筆 Route，回應指令的四個欄位對不對**。不測函式內部怎麼分派、不測它用了哪個對照表、不斷言物件的完整形狀（避免日後多一個欄位就整片失敗）。

**測什麼 module**

只測新的回應指令純函式。它是本次唯一新增的邏輯歸屬。

**測試案例**

1. `json` + 合法 body → mime 是 `application/json`，body 是原字串（**含原本的縮排與換行**，這條同時釘住本次的行為決定）。
2. `json` + 不合法 body → mime 是 `text/plain`，body 是原字串。
3. `html` / `text` / `xml` → 各自的 mime，body 是原字串。
4. `pdf` → mime 是 `application/pdf`，body 是 Buffer，解碼後內容等於原始位元組；header 含 `Content-Disposition`，值標明 inline。
5. 狀態碼與延遲原封不動帶出（含 delay 為 0 與非 0 兩種）。
6. 非 PDF 格式不帶額外 header。

測試資料用既有的 route factory 建立，不手刻 Route 物件——這是 route factory 那次收攏確立的慣例，也讓 schema 日後加欄位時測試自動跟上。

**Prior art**

repo 既有的兩支測試（route factory、OpenAPI round-trip）都用 Node 內建的測試執行器搭配 `node:assert/strict`，透過 `tsx --test` 執行，測試檔與被測 module 同層同名加 `.test.ts`。本次照抄這個慣例，不引入任何測試框架、不新增依賴。測試腳本的 glob 已涵蓋 `src` 底下所有位置，不需要改設定。

**不測什麼**

- **Fastify 有沒有照指令執行**：那是 adapter 的接線，要驗證得開真的 socket。本次靠實跑應用確認一次即可。
- **啟動流程**：queue、找 port、Swagger 註冊都不在本次範圍；port 規則的收攏是計劃的候選 #3。
- **OpenAPI 產生器**：本次只讓它多匯出一個既有常數，行為不變，既有測試是回歸護欄。

**驗收**

1. `pnpm test` 通過，且新測試確實被收進去（測試數量增加）。
2. `pnpm typecheck` 兩個專案都通過。
3. 把回應指令 module 裡任一條格式規則改壞（例如讓 `xml` 回 `application/json`），測試**必須失敗**。這是確認測試真的釘住了規則，而不是只跑過一遍。改完還原。
4. 實跑一次應用：啟動 mock server，用五種格式各打一次，確認 Content-Type 與 body 都正確，PDF 在瀏覽器內嵌顯示；確認 `/docs` 文件頁仍然正常。

## Out of Scope

- **有效 port 規則的收攏**（計劃候選 #3）。同樣動啟動流程，但屬於另一次改動；本次刻意不碰找 port 的邏輯，以免兩件事混在同一個 diff 裡。
- **啟動流程的其他職責拆分**：queue、Swagger 註冊、錯誤處理。本次只把回應建構挖出來，不重寫整個啟動流程。
- **Fastify 的 route 註冊方式**：不改成 schema 驅動、不加 request 驗證。
- **Route 參數與 requestBody 的執行期行為**：目前 mock server 完全不驗證進來的請求，本次不改變這一點。
- **`redoc.standalone.js` 與 HTML 產生器**：與本次無關。
- **新增回應格式**：本次照抄現有的五種，不增不減。
- **E2E 測試**：本次的驗收有實跑一次應用，但不建立自動化的端對端測試。

## Further Notes

**Deletion test**：抽出這個 module 後再刪掉它，這段邏輯會被迫回到 Fastify 閉包裡——它本來就沒有第二個歸屬。複雜度是被**集中**而不是搬家，這是它在計劃裡被評為 Strong 的原因。

**行數預期**：新 module 加測試會讓總行數增加，這次不是收攏而是「把埋起來的規則挖到檯面上並加護欄」。但啟動流程本身應該變短（handler 從約 25 行降到約 5 行），且刪掉一份 mime 手抄本。如果啟動流程沒有變短，代表 adapter 沒有真的退化成接線，值得回頭檢查。

**唯一的行為改變**是 JSON body 不再被重新序列化。這一項在 Testing Decisions 的案例 1 有對應測試，在使用者故事 17 有對應的價值敘述。除此之外，本次任何一處行為差異都應視為 bug。

**為什麼延遲不由純函式執行**：把 `await` 留在函式裡會讓它變成 async，測試就得等真實時間或裝 fake timers——而延遲本來就只是 Route 上的一個數字。「回應長什麼樣」與「什麼時候送出去」是兩件事，前者是規則，後者是時機。這也是為什麼指令裡是 `delay` 而不是一個已經等過的 Promise。

**這次之後**：`src/main` 有了第一支測試與一個可以掛東西的 seam。候選 #3（port 規則）動的是同一個檔案，建議緊接著做——它的純規則可以測，而測試的位置與慣例本次已經鋪好。
