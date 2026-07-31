<p align="center">
  <img src="resources/icon.png" alt="Mocky Logo" width="120" height="120">
</p>

<h1 align="center">Mocky</h1>

<p align="center">
  <strong>後端還沒好？前端不用等。</strong><br>
  桌面級 Mock API 工作台 — 三分鐘生出可跑、可測、可交付文件的假後端。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows-blue" alt="Platform">
  <img src="https://img.shields.io/badge/Version-1.0.2-green" alt="Version">
  <img src="https://img.shields.io/badge/License-PolyForm%20Shield%201.0.0-blue" alt="License">
</p>

<p align="center">
    ⚠️ 本專案採用 PolyForm Shield License 1.0.0 授權：可自由用於個人與商業用途，但不得販售或提供與 Mocky 競爭的服務。
</p>

---

## 🎯 解決你的開發痛點

| 情境                  | 沒有 Mocky                 | 有 Mocky                              |
| :-------------------- | :------------------------- | :------------------------------------ |
| **後端 API 卡關**     | 程式裡寫死假資料，事後狂拔 | 起真實 HTTP 服務，上線只需換 Base URL |
| **測 Timeout / 錯誤** | 註解 fetch、手動 throw     | 介面一鍵設延遲或 500，程式碼一行免動  |
| **收到 Swagger JSON** | 逐條手刻 mock              | 拖曳匯入，路由與範例全自動長出        |
| **展示 API 規格**     | 手寫 Word、貼 Postman 截圖 | 一鍵匯出單一離線 HTML 直接寄送        |
| **多專案並行**        | 開多個 terminal，Port 互撞 | 獨立啟停，Port 佔用自動遞增跳通知     |

**免寫後端程式碼，免起環境，免 Docker。** 打開就用。

---

## ✨ 為什麼會想用它

- 🚀 **真 HTTP 服務**：底層跑 Fastify，`curl`、Postman、手機模擬器都能打通。
- ⚡ **Hot Reload**：改路由或狀態碼存檔即生效，免重啟。
- 🔄 **OpenAPI 雙向流通**：支援 Swagger 匯入，也能把手刻 mock 匯出標準 OpenAPI 3.0。
- 🧠 **自動推導 Schema**：貼一段 JSON 回應，自動反推 OpenAPI schema，免手寫文件。
- 🎨 **VS Code 級編輯**：內建 Monaco Editor，支援即時 JSON 校驗與一鍵格式化。
- 🔒 **絕對隱私**：僅綁 `localhost`，資料全存本機，免登入免網路。
- 🌏 **自動語系**：依系統語言自動切換繁中 / 英文。

---

## 🧩 核心功能全覽

### 🗂️ 專案與路由管理

- **多專案獨立運行**：互不干擾，附帶側邊欄拖拉排序與即時搜尋。
- **完整 HTTP 方法**：GET 到 HEAD 一應俱全，獨立顏色標示。
- **動態路由支援**：Express 風格路徑（`/users/:id`），參數設定含型別與預設值。
- **靈活開關**：單條路由隨時停用測 fallback，URL 一鍵複製直貼 Postman。

### 📝 回應模擬

- **多格式支援**：`JSON` / `HTML` / `XML` / `Text` / `PDF` 語法高亮自動切換。
- **極端情境模擬**：內建常用狀態碼與自訂延遲鈕，專治「本機超快、上線轉圈圈」。
- **無縫儲存**：自動存檔搭配即時紅字防呆校驗。

### 🖥️ 開發者體驗

- **內建 Swagger UI**：啟動直開 `/docs`，介面直接 Try it out。
- **CORS 已開**：前端直連免設 proxy。
- **離線文件匯出**：產出的 Redoc HTML 腳本內嵌，無網也能開。

---

## 📥 安裝

下載.zip檔之後，解壓縮後，直接執行 Mocky.exe即可。

> **首次執行會看到「Windows 已保護您的電腦」或「發行者不明」的警告。**
> 這是因為 Mocky 是免費軟體，沒有購買程式碼簽章憑證（一年數百美元），並非程式有問題。
> 點 **其他資訊 → 仍要執行** 即可安裝。
> 不放心的話，歡迎自行 clone 本專案跑 `pnpm build:win` 建置。

---

## 🚀 三分鐘極速上手

### A. 從零手刻

按 **+** 建專案 👉 新增路由並貼上 JSON 回應 👉 點 **Start Server** 開始打 API。

### B. 現有 Swagger

點 **Import** 貼上 OpenAPI JSON 👉 自動生成整套假後端 👉 點 **Start Server** 即可串接。

### C. 交付介面

專案右鍵 👉 匯出 HTML (給 PM/外包) 或 JSON (給後端/Codegen)。

---

## 🏗️ 技術架構

- **前端**：Vue 3 (Composition API)、Pinia、Tailwind CSS 4、Monaco Editor
- **後端**：Electron、Fastify、LowDB、Zod、Redoc
- **工具**：TypeScript、Electron-Vite、Playwright

_(開發指南與貢獻流程詳見原始版本)_

---

<p align="center">
  Made with ❤️ by TJ
</p>
