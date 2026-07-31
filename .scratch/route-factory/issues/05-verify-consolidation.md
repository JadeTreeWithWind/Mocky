# 05 — 收攏驗證與收尾

**What to build:** 確認收攏真的成立——建立 Route 這件事在整個 codebase 只剩一個入口，schema 是預設值的唯一事實來源。

驗證方式：在 RouteSchema 上臨時加一個帶 `.default()` 的新欄位，跑 typecheck。三條建立路徑都不報錯，收攏就成立；任何一處報 TS2741，代表還有手刻的漏網之魚，找出來一併改掉。驗證完把臨時欄位移除。

這張票由未參與前面實作的視角執行——產出者不自驗。

**Blocked by:** 02, 03, 04

**Status:** ready-for-agent

- [ ] 臨時在 schema 加一個帶 default 的欄位後，typecheck 全數通過
- [ ] 臨時欄位已移除，schema 回到原狀
- [ ] 全 repo 搜尋不到其他手刻完整 Route 物件的地方
- [ ] 本次改動的淨行數為負
- [ ] 測試全數通過
- [ ] `z.infer` 是 output 型別、`z.input` 是 input 型別這件事有寫進實作註解
