# 02 — UI 新增路由改走 factory

**What to build:** 使用者在 App 裡按 + 新增路由，行為與現在完全一致——同樣的預設方法、路徑、描述與回應內容。差別在於這組「新路由長什麼樣」的預設值不再住在 renderer 的 project store 裡，而是與 factory 放在同一層，store 只負責呼叫。

store 手刻的完整 Route payload 整段刪除。

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] 按 + 新增路由後，產生的路由與改動前逐欄位一致
- [ ] 新路由的預設值定義在 shared 層，store 不再持有這項知識
- [ ] store 裡手刻的 Route payload 已刪除，不是被包裝
- [ ] 新增路由後若該專案的 mock server 正在運行，仍會自動重啟套用變更
- [ ] typecheck 通過，既有測試通過
