# 03 — OpenAPI generator 改走 factory

**What to build:** 把外部 OpenAPI 文件轉成內部 Route 的過程中，generator 只負責它本來的職責——解析 OpenAPI 結構、把路徑參數語法轉成內部形式、抽出範例回應與 request body——不再自己補預設值。每一筆產出交給 factory 收尾。

同時補上 round-trip 測試：拿專案內現成的 demo OpenAPI 檔，轉進內部結構再轉回 OpenAPI，斷言路徑、HTTP 方法、路徑參數、範例回應在來回之後保持一致。這條測試會順帶覆蓋 factory 在匯入路徑上的行為，因此匯入不需要額外的測試 seam。

**Blocked by:** 01

**Status:** ready-for-agent

- [ ] generator 產出的每一筆路由都經過 factory
- [ ] generator 內手刻的預設值已刪除
- [ ] round-trip 測試以 repo 內現成的 demo OpenAPI 檔為輸入
- [ ] round-trip 後路徑、HTTP 方法、路徑參數、範例回應保持一致
- [ ] 來源文件明確指定的回應格式（非 JSON）在 round-trip 後仍被保留
- [ ] 缺少 response 區塊的來源路由仍能產生一筆可用的路由
- [ ] typecheck 通過，既有測試通過
