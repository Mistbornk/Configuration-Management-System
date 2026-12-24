# 瀏覽器 E2E 與按需載入

## 執行方式

需要 Java 21、Maven、Node（版本見根目錄 `.nvmrc`）與可使用的 Docker。第一次執行：

```bash
cd frontend
npm ci
npx playwright install chromium
npm run test:e2e
```

Linux 若缺少瀏覽器系統套件，可用 `npx playwright install --with-deps chromium`。互動除錯用 `npm run test:e2e:ui`；一般 CI 使用 `npm run test:e2e`。

測試啟動器會：

1. 建立名稱唯一、沒有持久 volume 的臨時 PostgreSQL 容器。
2. 編譯後端、複製測試用 JAR 到臨時目錄，啟動 API（`127.0.0.1:18080`），套用全部 migration。
3. 註冊僅存在於測試 DB 的 writer、approver、reader，再透過該容器的 SQL 設定角色。不加入正式環境的 bootstrap API。
4. 建置前端到臨時目錄，啟動 preview（`127.0.0.1:14173`）。不覆寫一般 `frontend/dist`。
5. 執行 Chromium 測試，結束時停止子程序、刪除此次臨時容器及建置目錄。

測試不使用開發資料庫的 `DATABASE_URL`，也不重用已開啟的開發服務。上述埠被占用時會直接失敗。Maven 建置仍使用 `backend/target`，不要同時在同一工作目錄執行另一個 Maven clean/build。若程序被強制終止而無法執行清理，可用 `docker ps -a --filter label=cms.e2e=true` 確認殘留容器，再針對列出的確切測試容器名稱清理。

## 真正驗證的流程

- Writer 從瀏覽器建立專案、套用另一個範本，重新整理後仍保留選擇。
- Writer 編輯範本並提出 CR；另一個獨立瀏覽器登入 Approver 核准；核准前值不變，核准後 UI 與 DB 版本、值一致。
- Reader 看不到管理入口、無法按建立專案，直接呼叫 API 也回傳 403。
- 建立超過一頁的範本，確認只先載入 25 筆，按 Load more 才發出下一頁請求，搜尋會回到第一頁；Dashboard 顯示真正總數。

資料準備與持久化斷言使用真實 API；上述使用者操作透過瀏覽器完成，沒有攔截 API 回傳假資料。

`playwright-report/` 提供 HTML 報告，失敗時 `test-results/` 保存畫面及 trace；CI 會上傳兩者，保留七天。這些檔案可能包含測試帳號 token 和測試資料，不要當作公開報告。配置方式參考 [Playwright webServer](https://playwright.dev/docs/test-webserver) 與 [測試設定](https://playwright.dev/docs/test-configuration)。

## 維護原則

- 頁面透過獨立的動態 import 載入；共用彈窗放在 components，不從另一個 pages 檔案匯入。
- 專案／範本列表透過 `usePagedCatalog` 管理分頁、搜尋、錯誤及過期請求。
- 分頁筆數不是全域統計。總数從後端 summary/count 取得；畫面上的局部統計與篩選會註明只涵蓋已載入資料。
- 跨專案操作在開啟時載入完整選項；後續若資料量很大，可再改為遠端搜尋選擇器。
- E2E 目前以 Chromium 為主，並非所有頁面、瀏覽器或手機尺寸的完整覆蓋。API／元件測試仍負責大多數邊界案例。
