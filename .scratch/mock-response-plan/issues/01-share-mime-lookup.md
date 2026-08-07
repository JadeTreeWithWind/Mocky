# 01 — mime 對照表升格為共用來源

**What to build:** 「內部回應格式（json / html / text / xml / pdf）對應到哪個 media type」在這個 repo 裡只剩一份答案。目前 shared 的 OpenAPI 產生器裡有一份具名對照表，主行程掛載 mock 路由時又在運算式中間寫了一份行內手抄本——兩份可以各自漂移，漏改任何一份都不會有人發現，只會在執行期收到錯的 Content-Type，或在 `/docs` 看到與實際回應不符的型別。

這張票把 shared 那份升格為共用來源、主行程改為引用它、行內手抄本刪除。這是 02 的 prefactor：先把「改起來很容易」的狀態做出來，02 才能只專注在抽純函式。

對使用者完全沒有可見改變，執行期行為零改變。

**Blocked by:** None — can start immediately.

**Status:** ready-for-agent

- [ ] 內部回應格式 → media type 的對照表在整個 repo 只有一處定義，且該處是 shared 層
- [ ] 主行程掛載 mock 路由時使用的是這一份，沒有任何行內字面量的 mime 對照
- [ ] 對照表的鍵與值完全不變（五種格式對應的 media type 與現況逐一相同）
- [ ] 對照表沒有的值退回 `application/json` 的防禦性行為保留
- [ ] `pnpm typecheck` 兩個專案都通過
- [ ] `pnpm test` 通過（既有兩支測試在此的角色是回歸護欄）
- [ ] 淨行數為負
