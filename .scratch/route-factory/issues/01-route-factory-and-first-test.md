# 01 — 建立 Route factory 與第一支測試

**What to build:** shared 層多一個建立 Route 的入口。呼叫端只提供它真正知道的欄位（所屬專案、HTTP 方法、路徑，以及它想指定的回應內容），拿回一筆欄位補齊、已通過驗證、不含 id 的 Route。所有帶 `.default()` 的欄位由 RouteSchema 自己補，呼叫端不必知道預設值是什麼。

同時建立這個 repo 的第一支測試，測試對象就是這個 factory。

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

關鍵決定（來自 spec）：factory 的參數型別取 schema 的 **input** 型別，不是 `z.infer` 匯出的 output 型別。output 型別把帶 `.default()` 的欄位列為必填，正是造成 TS2741 的原因；input 型別中它們是選填，才是呼叫端需要的形狀。

這張票還要決定測試怎麼跑：repo 目前沒有任何測試，Node 內建的 test runner 執行 TypeScript 需要選一種方式（型別剝離或轉譯載入器）。選了就寫進 package.json 的 script，成為後續測試的慣例。不要為此引入完整的測試框架——本次的 seam 都是純函式。

- [ ] shared 層提供一個建立 Route 的函式，回傳值不含 id
- [ ] 只提供必填欄位時，所有帶 default 的欄位都被補上，值與 schema 宣告一致
- [ ] 明確傳入的值不會被 default 覆蓋，涵蓋合法的 0 與 false
- [ ] 缺少必填欄位時拋出錯誤
- [ ] 欄位型別不合時拋出錯誤
- [ ] package.json 有一個可執行的測試 script，上述斷言全部通過
- [ ] 沒有引入新的測試框架依賴
- [ ] typecheck 通過
