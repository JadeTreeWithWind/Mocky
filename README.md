<p align="center">
  <img src="resources/icon.png" alt="Mocky Logo" width="120" height="120">
</p>

<h1 align="center">Mocky</h1>

<p align="center">
  <strong>後端還沒好？前端不用等。</strong><br>
  桌面級 Mock API 工作台 — 三分鐘生出一整套可跑、可測、可交付文件的假後端。
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Platform-Windows-blue" alt="Platform">
  <img src="https://img.shields.io/badge/Version-1.0.2-green" alt="Version">
  <img src="https://img.shields.io/badge/License-PolyForm%20Shield%201.0.0-blue" alt="License">
</p>

<p align="center">
    ⚠️ This project is licensed under the PolyForm Shield License 1.0.0. You are free to use this software for personal and business purposes, but you may not sell it or offer a service that competes with Mocky
</p>

---

## 你一定遇過這些狀況

| 情境                                                  | 沒有 Mocky                                                | 有 Mocky                                                       |
| ----------------------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------- |
| 後端 API 還在開發，前端卡住                           | 在程式裡寫死假資料，之後再回頭全部拔掉                     | 起一個真的 HTTP 服務，前端照正常流程串接，之後只換 base URL     |
| 想測 Loading Skeleton、Timeout、錯誤處理              | 註解掉 fetch、手動 throw、改完又要改回來                   | 一格輸入框設定延遲，一個下拉選單切 500 — 程式碼一行都不用動     |
| 後端丟來一份 Swagger JSON                             | 一條一條手刻 mock                                          | 拖進來匯入，整個專案含路由、參數、範例回應全自動長出來          |
| 要給 App 端 / 客戶看接口規格                          | 手寫 Word、貼 Postman 截圖                                 | 一鍵匯出單一 HTML（Redoc），離線可開，直接寄出去                |
| 同時在跑三個專案的假後端                              | 開三個 terminal，記三個 port，port 撞了再手動改            | 三個專案各自一鍵啟停，port 被佔用自動遞增並跳通知               |

**不用寫任何後端程式碼，不用 Node 環境，不用 Docker。** 打開就用。

---

## ✨ 為什麼工程師會留下來用

- 🚀 **是真的 HTTP 服務，不是攔截器** — 底層跑 Fastify，`curl`、Postman、瀏覽器、手機模擬器、其他語言的 client 都打得到
- ⚡ **Hot Reload** — 改路由、改回應、改狀態碼，存檔即生效，不必重啟服務
- 🔄 **OpenAPI 雙向流通** — 匯入 Swagger 建專案，也能把手刻的 mock 匯出成標準 OpenAPI 3.0 交回給後端
- 🧠 **自動推導 Schema** — 你只貼一段 JSON 範例回應，Mocky 自動反推出 OpenAPI schema，文件不用另外寫
- 🎨 **VS Code 級編輯體驗** — 內建 Monaco Editor，語法高亮、即時 JSON 校驗、`Alt+Shift+F` 一鍵格式化
- 🔒 **只綁 127.0.0.1** — 服務不外露，資料全存本機，不上傳、不需登入、不需要網路
- 🌏 **繁體中文 / English** — 依系統語言自動切換

---

## 🧩 功能全覽

### 🗂️ 專案管理

- **多專案並行**：每個專案是獨立的 mock server 實例，可同時啟動，互不干擾
- **智慧 Port**：預設 8000；若被佔用會自動往上找可用 Port，並明確告訴你「你設 8000，實際跑在 8001」
- **側邊欄拖拉排序**：專案順序自己排，搜尋框即時過濾
- **一鍵範例專案**：第一次打開？點「使用範例專案開始」，含 GET / POST / PUT / DELETE 四條可跑的路由

### 🔗 路由設計

- **全 HTTP 方法**：GET、POST、PUT、DELETE、PATCH、OPTIONS、HEAD，各自有顏色標示
- **動態路由**：支援 Express 風格路徑參數（`/users/:id`），匯出時自動轉成 OpenAPI 的 `{id}`
- **參數編輯器**：逐一定義 `query` / `path` / `header` / `cookie` 參數，含型別（string / number / integer / boolean / array / object）、必填、預設值、說明
- **Request Body**：獨立分頁編輯 JSON Schema，可標記必填、附說明，並提供「填入範例」一鍵帶入骨架
- **Tag 群組**：用 tag 把路由分組收合，大型專案也不會變成一長串
- **單條停用**：想暫時關掉某條路由測 fallback？切一下開關就好，不用刪
- **URL 一鍵複製**：直接複製 `http://localhost:{port}/your/path` 貼進 Postman

### 📝 回應模擬

- **五種回應格式**：`JSON` / `HTML` / `XML` / `Text` / `PDF`（PDF 貼 Base64，服務端解碼後以二進位回傳）— 編輯器語法高亮跟著切換
- **任意狀態碼**：內建 200 / 201 / 204 / 400 / 401 / 403 / 404 / 422 / 429 / 500 … 常用清單，也可直接輸入任意數字
- **延遲注入**：自訂毫秒數，或用 0 / 500 / 2000 快捷鈕 — 專治「本機超快、上線就轉圈圈」
- **即時 JSON 校驗**：格式錯誤當場紅字提示，不會等到打 API 才發現
- **自動存檔**：編輯過程有「未儲存 / 儲存中 / 已儲存」狀態指示，不用按 Ctrl+S

### 📥 匯入與匯出

- **匯入 OpenAPI / Swagger v3**：檔案選取或直接貼上 JSON，自動解析 paths、methods、parameters、範例回應，一次建成完整專案
- **匯出 OpenAPI JSON**：把 Mocky 裡設計的介面轉成標準 spec，回交後端或丟進 codegen
- **匯出 HTML 文件**：基於 Redoc 產生單一 HTML 檔，**Redoc 腳本內嵌、離線可讀**，寄給 PM、客戶、外包都不用擔心對方連不到 CDN

### 🖥️ Mock Server

- **內建 Swagger UI**：服務啟動後直接開 `/docs`，介面上就能「Try it out」，不用另外裝工具
- **CORS 已開**：瀏覽器端直接 fetch 不會被擋，省掉 proxy 設定
- **安全預設**：僅監聽 `127.0.0.1`，同網段的人打不進來
- **穩定啟停**：每個專案的啟動/停止操作序列化排隊，連點也不會出現殭屍 port

---

## 🚀 三分鐘上手

### 情境 A：從零開始手刻

1. 側邊欄按 **+** → 輸入專案名稱與 Port（預設 8000）
2. Routes 區按 **+** → 選方法、填路徑（如 `/api/users`）
3. 右側編輯器貼上 JSON 回應 → 需要的話設個 500ms 延遲
4. 右上角 **Start Server** → 開始打 `http://localhost:8000/api/users`

### 情境 B：後端已經給了 Swagger

1. 側邊欄 **Import** → 選檔或貼上 OpenAPI v3 JSON
2. 專案連同所有路由、參數、範例回應自動生成
3. **Start Server** → 整套假後端立刻可用，前端只要改 base URL

### 情境 C：把介面規格交出去

1. 專案右鍵 → **匯出 HTML (Redoc)** → 得到一個能離線開的精美文件檔
2. 或 **匯出 JSON (OpenAPI)** → 給後端當契約、給 codegen 產 client

---

## 🏗️ 技術架構

### 前端（Renderer Process）

| 技術               | 用途                                     |
| ------------------ | ---------------------------------------- |
| **Vue 3**          | 核心框架（Composition API, Script Setup）|
| **Pinia**          | 狀態管理                                 |
| **Vue Router**     | 頁面路由                                 |
| **Tailwind CSS 4** | Utility-first 樣式系統                   |
| **Monaco Editor**  | 程式碼編輯器核心（VS Code 同款）         |
| **vue-i18n**       | 繁中 / 英文雙語                          |
| **Lucide Icons**   | 輕量圖標庫                               |

### 後端（Main Process）

| 技術           | 用途                                    |
| -------------- | --------------------------------------- |
| **Electron**   | 跨平台桌面框架（無邊框自繪視窗）        |
| **Fastify**    | Mock Server 核心                        |
| **LowDB**      | 本地 JSON 資料庫（存於系統 userData）   |
| **Zod**        | Schema 驗證與型別推導的 Single Source of Truth |
| **Redoc**      | 靜態 API 文件產生（腳本內嵌、離線可用） |

### 開發工具

| 工具                  | 用途                       |
| --------------------- | -------------------------- |
| **TypeScript**        | 全專案靜態型別檢查         |
| **Electron-Vite**     | 建置與 HMR                 |
| **ESLint + Prettier** | 程式碼品質與風格           |
| **Playwright**        | 端對端測試                 |

---

## 🛠️ 本地開發

```bash
pnpm install
pnpm dev            # 開發模式（HMR）
pnpm typecheck      # 型別檢查（node + web）
pnpm build:win      # 打包 Windows 安裝檔
```

> `build:mac` / `build:linux` 腳本已備妥，但目前正式發布版本僅提供 Windows。

---

## 🤝 貢獻指南

歡迎提交 Issue 和 Pull Request！

1. Fork 此專案
2. 建立特性分支（`git checkout -b feature/amazing-feature`）
3. 提交變更（`git commit -m 'Add amazing feature'`）
4. 推送分支（`git push origin feature/amazing-feature`）
5. 開啟 Pull Request

---

## 📄 授權

本專案採用 [PolyForm Shield License 1.0.0](LICENSE) 授權：可自由用於個人與商業用途，但不得販售本軟體或提供與 Mocky 競爭的服務。

---

## 🙏 致謝

- [Electron](https://www.electronjs.org/)
- [Vue.js](https://vuejs.org/)
- [Fastify](https://www.fastify.io/)
- [Monaco Editor](https://microsoft.github.io/monaco-editor/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Redoc](https://redocly.com/redoc/)

---

<p align="center">
  Made with ❤️ by TJ Wang
</p>
