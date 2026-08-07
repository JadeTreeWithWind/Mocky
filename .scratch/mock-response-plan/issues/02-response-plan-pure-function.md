# 02 — 回應指令純函式與 `src/main` 第一支測試

**What to build:** 使用者對 mock server 打一個請求時，「該回什麼」由一個純函式決定：吃一筆 Route，吐出一份回應指令——延遲多久、什麼狀態碼、什麼 mime、送什麼 body、要不要額外 header。它不碰 Fastify、不開 socket、不睡覺。Fastify 的 handler 退成 adapter：拿指令、等完延遲、照著送。

這條規則是 Mocky 的產品核心，目前埋在只有真實 socket 才跑得到的閉包裡，`src/main` 因此一支測試都沒有。這張票讓它第一次有護欄，而且測到的正是核心規則。

對使用者只有一項可見改變：JSON body 不再被重新序列化，編輯器裡排版好的縮排會原樣送出（詳見 spec 的行為決定）。其餘行為逐項不變。

回應指令的形狀（來自 spec，型別具名匯出供測試與 adapter 共用）：

```
delay: number            // 毫秒，純函式不等待
statusCode: number
mimeType: string
body: string | Buffer    // pdf 是 Buffer，其餘是原字串
headers?: Record<string, string>   // 目前只有 pdf 用到
```

格式對應規則：

| 回應格式 | mimeType | body |
|---|---|---|
| `json`（合法 JSON） | `application/json` | 原字串 |
| `json`（不合法） | `text/plain` | 原字串 |
| `html` / `text` / `xml` | 對照表對應值 | 原字串 |
| `pdf` | `application/pdf` | base64 解碼後的 Buffer |
| 對照表沒有的值 | `application/json` | 原字串 |

**Blocked by:** 01 — mime 對照表升格為共用來源

**Status:** ready-for-agent

- [ ] 回應指令由一個純函式產生，該函式不 import Fastify、不建立 server、不做任何 I/O
- [ ] 延遲以數字回傳，等待留在 adapter；純函式不是 async
- [ ] 五種回應格式各自的 mime 正確
- [ ] `json` + 合法 body → `application/json`，body 是原字串且縮排與換行原樣保留
- [ ] `json` + 不合法 body → `text/plain`，body 是原字串
- [ ] `pdf` → Buffer 內容等於 base64 解碼後的原始位元組，且帶標明 inline 的 `Content-Disposition`
- [ ] 非 PDF 格式不帶額外 header
- [ ] 狀態碼與延遲原封不動帶出（delay 為 0 與非 0 各一）
- [ ] 測試檔在 `src/main` 底下，沿用 repo 既有慣例：Node 內建測試執行器 + `node:assert/strict`，測試資料由既有的 route factory 建立
- [ ] 不新增任何依賴、不引入測試框架、不改測試腳本設定
- [ ] Fastify handler 不再有依 contentType 分派的分支，退成取指令 → 延遲 → 套用 → 送出
- [ ] 啟動流程的其餘職責未被改動：per-project queue、找可用 port、Fastify 建立、CORS 與 Swagger 註冊、監聽、停止邏輯、`isActive` 過濾、單一路由掛載失敗時記錄並繼續
- [ ] PDF 那段永遠不會觸發的 try/catch 已消失
- [ ] `pnpm test` 通過且測試數量增加；`pnpm typecheck` 兩個專案都通過
- [ ] 反向驗收：把任一條格式規則改壞（例如讓 `xml` 回 `application/json`），測試必須失敗；確認後還原
- [ ] 實跑一次應用：啟動 mock server，五種格式各打一次確認 Content-Type 與 body 正確、PDF 在瀏覽器內嵌顯示、`/docs` 正常
