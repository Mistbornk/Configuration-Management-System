# Backend

權限、首次管理員設定、V13 migration 與核准衝突處理請見 [工作流程修補說明](../docs/workflow-hardening.md)。

這個 backend 是 SSOT Configuration System 的 Spring Boot API。資料庫使用 PostgreSQL，schema 由 Flyway migration 管理。

開發、Maven 編譯、GitHub Actions 與 Docker build/runtime 統一使用 **Java 21**。
啟動前可用 `java -version` 和 `mvn -version` 確認 JDK。

## 實際架構

後端是單一 Spring Boot 應用，依 domain 分為 `identity`、`configuration`、
`project`、`changerequest`、`versioning`、`exporting`，透過 Spring Data JPA 共用
PostgreSQL。部署多個 replica 時，每個 replica 都執行完整應用；目前沒有 Redis、
RabbitMQ 或獨立 worker 整合。JWT 驗證不使用 server-side HTTP session。

前端在開發模式直接呼叫 8080 的 API；production-like Compose 由 Nginx 轉送
同來源的 `/api/*`。`/api/health` 僅回報 API 存活；
`/actuator/health/readiness` 會檢查資料庫，`/actuator/prometheus` 提供監控指標。

## 你平常要怎麼管理

最重要的規則：

- DB schema 不靠 Hibernate 自動改表，統一寫 Flyway migration。
- API 功能依 domain 分 package，既有功能涵蓋驗證、設定、專案、變更審核、版本與匯出。
- `configurations` 是 template/source config，`rendered_configs` 是之後算出來的快取，不是 source of truth。
- 刪除類操作先傾向 archive/status change，不要真的刪資料。

## 目前已實作

Configuration API:

```text
POST /api/configurations
GET  /api/configurations
GET  /api/configurations/{id}
PUT  /api/configurations/{id}
DELETE /api/configurations/{id}
```

Template API:

```text
GET    /api/template-types
POST   /api/template-types
GET    /api/templates
POST   /api/templates
GET    /api/templates/{id}
GET    /api/templates/{id}/impact
```

Template 的修改與刪除走 `/api/change-requests` 建立及審核流程，
目前沒有直接的 `PUT /api/templates/{id}` 或 `DELETE /api/templates/{id}`。

變更申請的 `targetKind` 有四種，都要由 approver 或 admin 核准後才會套用：

- `template`：修改或刪除範本。
- `override`：修改專案 scope 的覆寫值。
- `restore`：還原某次變更之前或之後的值（`sourceSessionId`、`restoreTarget`）。
- `selection`：更換專案預設 scope 的範本（`projectId`、`templateSelections`、`baseTemplateSelections`）。

Project API:

```text
GET /api/projects
POST /api/projects
GET /api/projects/{id}
PATCH /api/projects/{id}
DELETE /api/projects/{id}
POST /api/projects/{id}/clone
POST /api/projects/{id}/scopes
DELETE /api/projects/{projectId}/scopes/{scopeId}
GET /api/projects/{projectId}/scopes/{scopeId}/config
```

其他 domain 的主要 API：

- `/api/auth`：註冊、登入、目前使用者、角色及管理員使用者管理。
- `/api/change-requests`：新增、查詢、approve/reject 及留言。
- `/api/versions/sessions`：歷史紀錄（唯讀）；還原請透過 `/api/change-requests` 送審。
- `/api/exports/preview`、`/api/exports/download`：設定匯出。

`GET /api/projects/{projectId}/scopes/{scopeId}/config` returns the selected Project scope as template sections. Each section includes template type, template name, format, status, raw content, parsed content, key paths, version, and priority. A scope without its own template selections returns those of the project's default scope.

主要程式在：

```text
src/main/java/com/cloudnative/configuration/
├── Configuration.java
├── ConfigurationController.java
├── ConfigurationRepository.java
├── ConfigurationService.java
├── JpaConfigurationService.java
├── ConfigurationFormat.java
├── ConfigurationStatus.java
└── dto/
    ├── ConfigurationCreateRequest.java
    └── ConfigurationResponse.java
```

## 啟動本機資料庫

如果本機沒有 PostgreSQL，可以用 Docker：

```bash
docker run --name cloud-native-postgres \
  -e POSTGRES_USER=cloudnative \
  -e POSTGRES_PASSWORD=cloudnative \
  -e POSTGRES_DB=cloud_native_db \
  -p 5432:5432 \
  -d postgres:15
```

如果 container 已經存在：

```bash
docker start cloud-native-postgres
```

預設連線：

```text
DATABASE_URL=jdbc:postgresql://localhost:5432/cloud_native_db
DATABASE_USERNAME=cloudnative
DATABASE_PASSWORD=cloudnative
```

backend 會讀這些設定：

```text
src/main/resources/application.properties
```

如果你要改成自己的 DB，可以用環境變數覆蓋：

```bash
export DATABASE_URL=jdbc:postgresql://localhost:5432/your_db
export DATABASE_USERNAME=your_user
export DATABASE_PASSWORD=your_password
```

`prod` profile（Docker image 預設）必須另外設定 `JWT_SECRET`；沒有設定時服務會拒絕啟動，不會退回開發用的預設值。

## 啟動 backend

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

啟動時 Flyway 會自動套用：

```text
src/main/resources/db/migration/
```

目前初始 schema 是：

```text
src/main/resources/db/migration/V1__create_config_management_schema.sql
```

如果啟動失敗並看到：

```text
Error creating bean with name 'flywayInitializer'
Unable to obtain connection from database
The connection attempt failed
```

代表 backend 連不到 PostgreSQL。先確認 DB container 有跑：

```bash
docker ps
```

如果沒有看到 `cloud-native-postgres`：

```bash
docker start cloud-native-postgres
```

如果 container 不存在，重新建立：

```bash
docker run --name cloud-native-postgres \
  -e POSTGRES_USER=cloudnative \
  -e POSTGRES_PASSWORD=cloudnative \
  -e POSTGRES_DB=cloud_native_db \
  -p 5432:5432 \
  -d postgres:15
```

再測試 DB 是否能連：

```bash
docker exec -it cloud-native-postgres psql -U cloudnative -d cloud_native_db
```

能進到 `cloud_native_db=#` 後，再重新啟動 backend。

如果啟動失敗並看到：

```text
Found non-empty schema(s) "public" but no schema history table
Use baseline() or set baselineOnMigrate to true
```

代表這個 DB 裡已經有舊資料表或物件，但不是 Flyway 建出來的。開發環境最乾淨的解法是重建 DB container：

```bash
docker rm -f cloud-native-postgres

docker run --name cloud-native-postgres \
  -e POSTGRES_USER=cloudnative \
  -e POSTGRES_PASSWORD=cloudnative \
  -e POSTGRES_DB=cloud_native_db \
  -p 5432:5432 \
  -d postgres:15
```

然後重新啟動 backend。Flyway 會從 `V1__create_config_management_schema.sql` 開始建立 schema。

如果你想保留 DB 裡的資料，不要重建 container；需要先人工比對現有 schema 是否和 migration 一致，再考慮 Flyway baseline。

## 測試與 Coverage

平常本機先用：

```bash
cd backend
mvn verify
```

這個指令目前會做兩件事：

- 跑 backend 一般測試
- 產生 JaCoCo coverage report

coverage report 會輸出到：

```text
target/site/jacoco/index.html
```

### 為何 integration test 預設跳過

`ConfigurationPersistenceIntegrationTest` 會真的起 PostgreSQL Testcontainers，驗證：

- Flyway migration
- JPA mapping
- PostgreSQL `jsonb`
- configuration/template persistence 行為

這類測試需要本機 Docker 與 Testcontainers 都正常可用。為了讓平常開發時能穩定先跑一般測試、先看 coverage report，這支測試目前被標成 `integration`，而 `mvn verify` 預設會跳過它。

這樣做的目的不是降低測試標準，而是把：

- 日常本機測試與 coverage
- 需要 Docker 的 DB integration test

分成兩條路徑，避免本機環境差異直接卡住整體測試流程。

### 如果你要連 integration test 一起跑

```bash
cd backend
mvn verify -Dexcluded.test.tags=
```

這會把 `integration` tag 也一起跑進來。這條路徑會啟動一個臨時 PostgreSQL container，套用 Flyway migrations，然後用 JPA 實際寫入與讀回 configuration/template 資料。成功時你會看到類似：

```text
Tests run: 92, Failures: 0, Errors: 0, Skipped: 0
BUILD SUCCESS
```

Integration test 的個別結果會輸出到：

```text
target/surefire-reports/
```

JaCoCo coverage report 仍會由同一次 `mvn verify` 產生在：

```text
target/site/jacoco/index.html
```

如果這一步失敗，而且錯誤和 Docker / Testcontainers 有關，代表問題通常不在 production code，而是在本機 Docker 環境或 Docker API 相容性。專案目前固定 `testcontainers.version` 為 `1.21.4`，用來支援較新的 Docker Engine，例如 Docker 29。

### 什麼時候看 coverage report 比較有意義

先看這三層就夠：

- package coverage
- 核心 class coverage
- branch coverage

一般來說，branch coverage 比單純 line/instruction coverage 更值得看，因為它比較容易暴露：

- `if/else` 只測到一邊
- 錯誤路徑沒測
- 權限或 validation 分支沒進到

不要只追總百分比；優先看核心 service、controller、security 類別是不是大多數已被覆蓋。

## 測試 API

以下 API 需要登入取得的 JWT。先設定 `TOKEN` 為 `/api/auth/login` 回傳的 token；
新增、修改與封存操作需要 writer 或 admin 權限。

Create configuration:

```bash
curl -X POST http://localhost:8080/api/configurations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "payment-service-defaults",
    "format": "yaml",
    "rawContent": "service:\n  replicas: 3\n",
    "status": "draft"
  }'
```

backend 會依照 `format` 自動把 `rawContent` parse 成 `parsedContent`，並存進 PostgreSQL `jsonb` 欄位。

支援的 `format`：

```text
yaml
json
properties
```

Properties example:

```bash
curl -X POST http://localhost:8080/api/configurations \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "payment-service-properties",
    "format": "properties",
    "rawContent": "service.replicas=3\nservice.name=payment\nfeature.enabled=true\n",
    "status": "draft"
  }'
```

`properties` 會用 dot path 轉成巢狀 JSON，例如 `service.replicas=3` 會變成：

```json
{
  "service": {
    "replicas": "3"
  }
}
```

List configurations:

```bash
curl http://localhost:8080/api/configurations -H "Authorization: Bearer $TOKEN"
```

Get one configuration:

```bash
curl 'http://localhost:8080/api/configurations/<configuration-id>' -H "Authorization: Bearer $TOKEN"
```

Update configuration:

```bash
curl -X PUT 'http://localhost:8080/api/configurations/<configuration-id>' \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "payment-service-production",
    "format": "json",
    "rawContent": "{\"service\":{\"replicas\":5}}",
    "status": "active"
  }'
```

Archive configuration:

```bash
curl -X DELETE 'http://localhost:8080/api/configurations/<configuration-id>' -H "Authorization: Bearer $TOKEN"
```

`DELETE` 目前不會真的刪除資料，而是把 `status` 改成 `archived`。

## 看資料庫裡有什麼

如果你的電腦有安裝 `psql`，可以直接連：

```bash
psql -h localhost -p 5432 -U cloudnative -d cloud_native_db
```

密碼是：

```text
cloudnative
```

如果你是用上面的 Docker container，但本機沒有 `psql`，可以進 container 裡連：

```bash
docker exec -it cloud-native-postgres psql -U cloudnative -d cloud_native_db
```

連進去後，prompt 會像這樣：

```text
cloud_native_db=#
```

常用查詢：

```sql
\dt
SELECT * FROM flyway_schema_history;
SELECT id, name, format, version, status, created_at FROM configurations;
```

看剛剛用 curl 新增的 configuration：

```sql
SELECT
  id,
  name,
  format,
  version,
  status,
  raw_content,
  parsed_content
FROM configurations
ORDER BY created_at DESC;
```

查 JSON 欄位：

```sql
SELECT
  name,
  parsed_content -> 'service' ->> 'replicas' AS replicas
FROM configurations;
```

## 修改 DB schema 的方式

不要直接改已經套用過的 migration。

如果要加欄位、加表、加 index，新增下一個 migration：

```text
src/main/resources/db/migration/V13__describe_your_change.sql
```

例如：

```sql
ALTER TABLE configurations
ADD COLUMN description text;
```

然後啟動 backend 或跑測試，Flyway 會套用新的 migration。

## 新增後端功能的方式

以 domain 為單位組織 package，優先擴充既有 package，例如：

```text
src/main/java/com/cloudnative/project/
src/main/java/com/cloudnative/changerequest/
src/main/java/com/cloudnative/versioning/
```

每個 domain 建議照這個順序：

```text
Entity
Repository
DTO
Service
Controller
Test
```

如果是 `configuration` 的新功能，就放回現有 package：

```text
src/main/java/com/cloudnative/configuration/
```

例如新增 update/archive：

```text
PUT    /api/configurations/{id}
DELETE /api/configurations/{id}
```

`DELETE` 目前實作成把 `status` 改成 `archived`。

## 測試

跑 backend 測試：

```bash
cd backend
mvn test
```

目前測試包含：

- migration、設定解析、範本與專案組合
- 使用者驗證、JWT、權限與 API controller
- 變更審核、版本還原、覆寫與匯出
- PostgreSQL/Testcontainers integration test（預設跳過，執行方式見上方）

## 設定檔

主要設定：

```text
src/main/resources/application.properties
```

開發環境：

```text
src/main/resources/application-dev.properties
```

正式環境：

```text
src/main/resources/application-prod.properties
```

可用環境變數覆蓋：

```text
DATABASE_URL
DATABASE_USERNAME
DATABASE_PASSWORD
SERVER_PORT
JWT_SECRET
CORS_ALLOWED_ORIGINS
JPA_DDL_AUTO
```

正常情況下 `JPA_DDL_AUTO` 保持 `validate`，schema 變更交給 Flyway。

## CORS

預設允許這些前端來源：

```text
http://localhost:5173
http://localhost:3000
http://127.0.0.1:5173
http://127.0.0.1:3000
```

如果你用自己的前端 domain 或不同 port，要啟動 backend 前設定：

```bash
export CORS_ALLOWED_ORIGINS=http://localhost:5173,https://your-frontend.example.com
```

要用 Hoppscotch 網頁版打本機 API，請自行把 `https://hoppscotch.io` 加進 `CORS_ALLOWED_ORIGINS`；browser 可能送出的 private network preflight，backend 的 CORS config 已允許。
