# Spec：Route 建構收攏為單一 factory

Status: ready-for-agent

## Problem Statement

在 Mocky 裡「建立一筆 Route」這件事目前有三條各自獨立的路：使用者在 UI 按 + 新增路由、匯入 OpenAPI 文件時批次產生路由、以及 OpenAPI generator 把外部文件轉成內部 Route 結構。三個地方各自手刻一份完整的 Route 物件，把每個欄位的預設值重打一遍。

RouteSchema 已經用 zod 宣告了這些預設值，但沒有任何一條路徑使用它們——三份手刻的欄位清單就是實際生效的規則，schema 的 `.default()` 形同裝飾。

這造成兩種痛：

1. **加欄位必爆。** 1.0.2 版新增 response 的 contentType 欄位時，三處同時 typecheck 失敗（TS2741），build 中斷。因為 `z.infer` 匯出的是 output 型別，帶 `.default()` 的欄位在其中仍是必填，手刻物件一律漏值。
2. **三份預設值會各自漂移。** 匯入路徑用 `||` 鏈補值、UI 新增路徑用字面量、generator 用第三套判斷。同一個欄位在三條路徑上可以得到三種預設行為，而沒有任何測試會發現。

對 App 使用者而言，症狀是「用匯入建立的路由」和「用 + 新增的路由」在某些欄位上行為不一致；對開發者而言，症狀是每次動 schema 就要在三個檔案間來回補值。

## Solution

在 shared 層提供一個 Route factory，成為建立 Route 的唯一入口。呼叫端只傳它真正知道的欄位（路徑、方法、回應內容等），其餘一律由 RouteSchema 的 `.default()` 補齊，並在回傳前跑過 schema 驗證。

三條建立路徑全部改走這個 factory。schema 成為預設值與驗證的唯一事實來源：日後新增欄位只要在 schema 上宣告 default，三條路徑自動取得正確值，不需要逐一補。

同時補上這個 repo 的第一支測試。factory 與 OpenAPI generator 都是純函式，不需要 Vue、Pinia 或 Electron 即可呼叫，測試直接打在 factory 這一個 seam 上。

## User Stories

1. As a Mocky 開發者, I want 建立 Route 的預設值只宣告在 schema 一處, so that 我改動欄位時不必記得還有哪些地方要同步。
2. As a Mocky 開發者, I want 在 RouteSchema 新增一個帶 default 的欄位後 typecheck 依然通過, so that 加欄位不會連帶弄斷 build。
3. As a Mocky 開發者, I want factory 在回傳前跑過 schema 驗證, so that 不合法的 Route 在寫入資料庫之前就被擋下，而不是在 mock server 啟動時才炸開。
4. As a Mocky 開發者, I want 三條建立路徑共用同一份預設值, so that 我不需要靠閱讀三個檔案才能回答「新路由的預設狀態碼是什麼」。
5. As a Mocky 開發者, I want factory 是純函式, so that 我可以在沒有 Pinia、沒有 mock IPC 的情況下直接測它。
6. As a Mocky 開發者, I want 這個 repo 有第一支可執行的測試, so that 後續的重構有一張網接住。
7. As a Mocky 開發者, I want 測試涵蓋「省略帶 default 的欄位」的情境, so that 未來有人繞過 factory 手刻物件時測試會失敗。
8. As a Mocky 開發者, I want 測試涵蓋 OpenAPI 匯入的 round-trip, so that 匯入後再匯出不會遺失路徑參數、範例回應或 request body。
9. As a Mocky 開發者, I want 測試可以用專案現有的 demo OpenAPI 檔當輸入, so that 我不必自己編造測試資料。
10. As a Mocky 開發者, I want 測試不引入新的測試框架依賴, so that 這次改動不需要先做一個測試工具選型決策。
11. As an AI coding agent, I want 只有一個地方定義「怎麼造一筆 Route」, so that 我修改 Route 行為時不會只改到三處中的一處就宣告完成。
12. As an AI coding agent, I want factory 的簽名明確標示哪些欄位必填、哪些可省略, so that 我不需要反推 schema 就知道最小呼叫形式。
13. As a Mocky 使用者, I want 用 + 新增的路由與匯入產生的路由在預設行為上一致, so that 我不會因為建立方式不同而遇到不同的回應格式或啟用狀態。
14. As a Mocky 使用者, I want 匯入一份缺少 response 區塊的 OpenAPI 文件時仍得到可用的路由, so that 不完整的第三方文件不會讓匯入整批失敗。
15. As a Mocky 使用者, I want 匯入的文件若明確指定了回應格式就被保留, so that 我匯入的 HTML 或 XML 端點不會被一律降級成 JSON。
16. As a Mocky 使用者, I want 匯入時單一路由的資料異常不會靜默產生一筆壞掉的路由, so that 我能及早發現來源文件的問題。
17. As a Mocky 維護者, I want 這次改動不改變任何既有資料庫檔案的結構, so that 現有使用者升級後不需要遷移。
18. As a Mocky 維護者, I want 這次改動不新增使用者可見的 UI, so that 這是一次純內部收攏，不需要補翻譯字串。
19. As a Mocky 維護者, I want 手刻 Route payload 的程式碼被刪除而不是被包裝, so that 這次改動的淨行數是負的。
20. As a code reviewer, I want 這次改動的 diff 集中在少數幾個 module, so that 我可以在一次審查中確認三條路徑都真的改走 factory。

## Implementation Decisions

**新增：Route factory module（shared 層）**

- 位置與 schema 同層，屬於 renderer 與 main process 都能匯入的共用區。
- 對外只暴露一個函式，接受一個 partial 的 Route 資料，回傳不含 id 的完整 Route。
- id 不由 factory 產生。現行流程是主行程的資料庫層在寫入時產生 id，維持不變。
- 內部實作是把傳入的 partial 併上必填欄位的基準值後，交給 RouteSchema 移除 id 後的變體做 parse。zod 的 parse 會在此補齊所有 `.default()` 並執行驗證。
- 參數型別取 schema 的 **input** 型別而非 output 型別。這是本次的關鍵決定：input 型別中帶 `.default()` 的欄位是選填，正是呼叫端需要的形狀；output 型別把它們列為必填，就是造成 TS2741 的原因。

**必填與選填的界線**

- 呼叫端一定要提供：所屬專案、HTTP 方法、路徑。
- 呼叫端通常會提供：回應狀態碼與回應內容、描述、tags、參數、request body。
- 一律由 schema 補的：啟用狀態、回應延遲、回應格式、tags 與 parameters 的空陣列。

**三個呼叫端的改動**

- **UI 新增路由**：目前手刻的十餘行 payload 縮為傳入方法、路徑、描述與預設回應內容。「新路由長什麼樣」這組預設值本身也移入 shared 層，與 factory 放在一起，讓 store 不再持有這項知識。
- **匯入專案**：目前逐欄位的 `||` 補值鏈整段移除，直接把 generator 產出的 partial 交給 factory。這同時修正一個現存行為——目前匯入路徑用 `||` 而非 `??`，會把合法的 0 值（例如明確設定的 0 毫秒延遲）誤判為缺值。
- **OpenAPI generator**：`fromOpenApi` 產生的每筆 partial 改由 factory 收尾。generator 保留它現有的職責（解析 OpenAPI 結構、轉換路徑參數語法、抽出範例回應），不再負責補預設值。

**錯誤處理**

- factory 內的 parse 失敗會拋出 zod 的錯誤。匯入路徑需要決定單筆失敗的處理方式：整批中止，或跳過該筆並回報。本 spec 採整批中止並向使用者顯示錯誤，理由是靜默跳過會產生「匯入成功但路由少了幾條」的難查狀況。既有的匯入錯誤提示機制沿用，不新增 UI。

**不改動的部分**

- RouteSchema 的欄位定義本身不動。本次只是開始使用它已經宣告的 default。
- 資料庫層在寫入前的既有驗證維持不變。factory 的驗證是提前攔截，不是取代。
- IPC 契約不變，preload 暴露的介面不變。

## Testing Decisions

**什麼算好的測試**

只測從外部觀察得到的行為：給 factory 一組輸入，斷言回傳的 Route 內容。不斷言 factory 內部呼叫了 schema 的哪個方法、不 spy、不檢查呼叫次數。判準是——如果日後把內部實作從 zod parse 換成別的方式而行為不變，測試應該仍然通過。

**測哪些 module**

1. **Route factory（主要 seam）**
   - 只給必填欄位時，所有帶 default 的欄位都被補上，且值符合 schema 宣告。
   - 明確傳入的值不會被 default 覆蓋，包含合法的 0 值與 false 值——這條直接鎖住上面提到的 `||` 誤判。
   - 缺少必填欄位時拋錯。
   - 欄位型別不合時拋錯。
   - 回傳物件不含 id。

2. **OpenAPI generator round-trip（既有 seam，不需新建）**
   - 以專案內現成的 demo OpenAPI 檔為輸入，跑 `fromOpenApi` 再跑 `toOpenApi`，斷言路徑、HTTP 方法、路徑參數、範例回應在來回之後保持一致。
   - 這條測試同時覆蓋 factory 在匯入路徑上的行為，不需要為匯入額外建 seam。

**不測什麼**

- store 的 action：需要 Pinia 與 mock IPC，測到的是接線而非建構規則，而接線並非本次改動的內容。
- Vue component：本次沒有 UI 改動。

**Prior art**

這個 repo 目前沒有任何測試檔，因此沒有既有慣例可循。本次確立的慣例是：測試檔與被測 module 同層放置，使用 Node 內建的測試執行器與斷言，不引入額外測試框架依賴。選擇 Node 內建的理由是本次的兩個 seam 都是純 TypeScript，不需要瀏覽器環境、不需要 Vue 掛載、不需要 Electron。日後若要測 component 或做端對端，再另行選型，該決定不由本 spec 綁定。

## Out of Scope

- **架構審查的其他候選**：有效 Port 規則收攏、群組重排演算法搬出 view、preload 型別漂移，各自獨立，不在本次範圍。
- **Project 物件的建構收攏**：ProjectSchema 也有相同的 `.default()` 未被使用的狀況，但目前只有一處手刻，還沒有付出代價。等第二處出現再說。
- **RouteSchema 的欄位增刪**：本次不新增、不移除、不重新命名任何欄位。
- **資料遷移**：不動既有資料庫檔案的結構，既有資料不需要轉換。
- **匯入失敗的細部 UI**：沿用既有的錯誤提示，不設計新的錯誤畫面或逐筆錯誤清單。
- **測試框架選型**：本次只確立純函式測試的做法，不決定 component 測試或端對端測試要用什麼。
- **CI 接線**：本次不設定測試在 CI 上自動執行。

## Further Notes

這次改動的淨行數應該是負的。三處手刻 payload 合計約 45 行，改走 factory 後預期縮到各 1 至 3 行，factory 本身連同預設值定義約 20 行。如果實作出來行數是正的，通常代表 factory 做了超出「補 default 並驗證」的事，值得回頭檢查。

驗收時最直接的檢查方式：在 RouteSchema 上臨時加一個帶 `.default()` 的新欄位，跑 typecheck。如果三條路徑都沒有報錯，收攏就成立；如果任何一處報 TS2741，代表還有手刻的漏網之魚。檢查完把該欄位移除。

`z.infer` 是 output 型別、`z.input` 是 input 型別這件事，是本次問題的根源，值得寫進實作註解——下一個在這裡加欄位的人（或 agent）會需要知道。
