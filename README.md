# Cloud Native Configuration Management

![Frontend](https://img.shields.io/badge/frontend-React%20%2B%20Vite-61DAFB)
![Backend](https://img.shields.io/badge/backend-Spring%20Boot-6DB33F)
![Database](https://img.shields.io/badge/database-PostgreSQL-4169E1)
![Monitoring](https://img.shields.io/badge/monitoring-Prometheus%20%2B%20Grafana-orange)
![License](https://img.shields.io/badge/license-MIT-blue)

Cloud Native Configuration Management is a full-stack configuration governance workspace for project, factory, environment, template, override, export, and change-history workflows.

The repository is organized as a single workspace with a React frontend, a Spring Boot backend, PostgreSQL persistence, automated tests, coverage reports, and SonarQube quality analysis.

## Live Demo

- GCP frontend: https://mcmp-frontend-service-366904866748.europe-west1.run.app/
- Vercel frontend: https://cloud-native-steel.vercel.app/

The GCP deployment demonstrates the cloud-hosted frontend path. The Vercel deployment is kept as an alternate frontend hosting target for comparison and fallback.

## Project Overview

The application helps teams manage reusable configuration templates and project-specific overrides across deployment scopes.

Core capabilities:

- user registration, login, JWT authentication, and role-aware screens;
- configuration template creation, editing, inspection, import, export, and deletion;
- project, factory, and environment scope browsing;
- project scope configuration preview with inherited template values and overrides;
- change-request and version-history support for configuration changes;
- backend service tests and frontend component/page tests;
- SonarQube quality gate validation with frontend and backend coverage.

## Repository Structure

```text
.
├── backend/                 Spring Boot API, domain logic, persistence, tests
├── frontend/                Vite React UI, Vitest tests, frontend coverage
├── deploy/                  Nginx and Docker Compose deployment references
├── docs/                    Shared project documentation
├── sonar-project.properties Root aggregate SonarQube scan configuration
└── README.md                Main project guide
```

Important entry points:

- [frontend/src](frontend/src): React application source
- [frontend/tests](frontend/tests): frontend tests
- [backend/src/main/java](backend/src/main/java): backend application source
- [backend/src/test/java](backend/src/test/java): backend tests
- [sonar-project.properties](sonar-project.properties): canonical SonarQube scan configuration

## Architecture

The backend is a modular monolith: `identity`, `configuration`, `project`,
`changerequest`, `versioning`, and `exporting` run in one Spring Boot application
and share one PostgreSQL database. Spring Data JPA handles persistence; Flyway
owns schema migrations. Exports and change requests are processed in the API
process. There is no Redis client, message broker integration, or background worker.

Local development runs Vite, Spring Boot, and PostgreSQL:

```text
Browser -> Vite :5173 (React assets)
Browser -> Spring Boot :8080 (/api/*) -> PostgreSQL :5432
```

The browser calls `http://localhost:8080` directly in development; Vite does not
proxy API requests. The backend allows the local frontend origins through CORS.
`VITE_API_BASE_URL` overrides the API origin at frontend startup/build time.

The React entrypoint is `main.jsx` -> `App.jsx` -> `AuthProvider` / `PrototypeUI.jsx`.
Despite its name, `PrototypeUI` is the active application shell. Project, template,
and search activity views now load persisted API data without bundled sample fallbacks.
See [workflow and security changes](docs/workflow-hardening.md) for role setup,
approval conflict handling, and remaining scalability work.

The checked-in `deploy/production-like/compose.yml` routes browser requests through
one HTTP entrypoint:

```text
Browser -> Nginx :8090
             /       -> Frontend Nginx :80 (built React assets)
             /api/*  -> Spring Boot replicas :8080 -> PostgreSQL :5432

Prometheus :9090 -> backend Actuator, PostgreSQL exporter, cAdvisor, Nginx exporter
Grafana :3001    -> Prometheus
```

The frontend image uses an empty API base URL for same-origin requests. Backend
replicas run the same application, use JWT authentication, and store shared state
in PostgreSQL; sticky sessions are not required. The Compose stack runs on one
machine and does not configure HTTPS or multi-host failover. TLS termination and
managed database hosting are deployment options, not services provisioned here.

`deploy/demo/` is a smaller API-only load-balancing demo on port 8088 with Nginx,
backend replicas, and PostgreSQL. It does not include the frontend or monitoring stack.

Deployment references are in [deploy/README.md](deploy/README.md).

## Requirements

- Node.js `20.19+`
- npm
- JDK `21` (Maven compilation, CI, and Docker build/runtime all use Java 21)
- Maven
- PostgreSQL `15+`, or Docker for local PostgreSQL
- Optional: local or online SonarQube / SonarCloud access

Default local ports:

```text
Frontend:   http://127.0.0.1:5173
Backend:    http://127.0.0.1:8080
PostgreSQL: localhost:5432
SonarQube:  http://localhost:9000, if running locally
```

## Quick Start

### 1. Start PostgreSQL

If PostgreSQL is not already available locally, start a Docker container:

```bash
docker run --name cloud-native-postgres \
  -e POSTGRES_USER=cloudnative \
  -e POSTGRES_PASSWORD=cloudnative \
  -e POSTGRES_DB=cloud_native_db \
  -p 5432:5432 \
  -d postgres:15
```

If the container already exists:

```bash
docker start cloud-native-postgres
```

The backend defaults are:

```text
DATABASE_URL=jdbc:postgresql://localhost:5432/cloud_native_db
DATABASE_USERNAME=cloudnative
DATABASE_PASSWORD=cloudnative
```

If your database runs on another port, export the variables before starting the backend.

If another PostgreSQL already uses port 5432 (for example Homebrew PostgreSQL),
use `-p 5433:5432` when creating the Docker container and set
`DATABASE_URL=jdbc:postgresql://localhost:5433/cloud_native_db` in the backend
terminal. This avoids connecting to the wrong local database.

### 2. Start Backend

Open a terminal at the repository root. Check `java -version` and `mvn -version`
both report Java 21; `.java-version` records the local development version.

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

The backend runs on `http://127.0.0.1:8080`.

Flyway applies database migrations on startup. The seed data includes template types, sample projects, factories, environments, and project scope template selections.

Health check:

```text
GET http://127.0.0.1:8080/api/health
```

### 3. Start Frontend

Open another terminal at the repository root:

```bash
cd frontend
npm ci
npm run dev
```

The frontend runs on `http://127.0.0.1:5173`.

## Application Flow

1. Open `http://127.0.0.1:5173`.
2. Register or log in.
3. Use `Search` to search configurations and templates.
4. Use `Templates` to manage reusable configuration fragments.
5. Use `Projects` to inspect project scope configuration by project, factory, and environment.
6. Use export/import screens to move configuration data through supported formats.

The main project inspection flow is:

```text
Project List -> Factory List -> Environment List -> Templates Used -> Effective Config Preview
```

The clone-source preview flow supports selecting a base project/factory/environment and optionally mixing individual template sources from other scopes before review.

## Testing And Coverage

### Frontend

Page-level lazy loading and real Chromium workflow tests are documented in
[browser testing](docs/browser-testing.md). Run `npm run test:e2e` from `frontend`
with Docker available; it starts an isolated database and dedicated local services.

```bash
cd frontend
npm run test
npm run test:coverage
```

Coverage output:

```text
frontend/coverage/lcov.info
frontend/coverage/coverage-summary.json
```

The LCOV file is the frontend coverage input used by SonarQube.

### Backend

```bash
cd backend
mvn clean verify
```

This runs backend tests and generates JaCoCo coverage:

```text
backend/target/site/jacoco/index.html
backend/target/site/jacoco/jacoco.xml
```

The XML report is the backend coverage input used by SonarQube.

PostgreSQL/Testcontainers integration tests are tagged as `integration` and skipped
by default locally. CI explicitly includes them. To include them locally:

```bash
cd backend
mvn verify -Dexcluded.test.tags=
```

More backend setup details are in [backend/README.md](backend/README.md).

## SonarQube Quality Gate

The canonical SonarQube project is the root aggregate project:

```text
cloud-native
```

Run the scanner from the repository root after generating both frontend and backend coverage reports:

```bash
cd frontend
npm run test:coverage

cd ../backend
mvn clean verify

cd ..
npx @sonar/scan \
  -Dsonar.host.url=http://localhost:9000 \
  -Dsonar.token=$SONAR_TOKEN
```

The root scan reads [sonar-project.properties](sonar-project.properties), including:

```text
frontend/coverage/lcov.info
backend/target/site/jacoco/jacoco.xml
```

Use the root `cloud-native` project for final quality gate evidence. Standalone project keys such as `cloud-native-frontend` and `cloud-native-backend` have separate baselines and issue history, so they can produce different results unless maintained intentionally.

Detailed SonarQube notes, online-scan requirements, and troubleshooting are in [docs/quality-and-sonarqube.md](docs/quality-and-sonarqube.md).

## Code Quality Policy

The project uses a conservative coverage and quality strategy:

- test user-facing frontend flows and backend business logic
- exclude low-value bootstrap, DTO, repository, controller, enum, static data, and framework-wiring files from coverage KPIs where appropriate
- avoid committing generated output such as `coverage/`, `target/`, `.scannerwork/`, and `dist/`
- treat security hotspots as review items that require either remediation or a clear explanation.

Current local quality evidence should be regenerated from the commands above instead of relying on committed reports.

## Security Scanning

Dependency vulnerability scanning is documented as a manual workflow in [docs/security-scanning.md](docs/security-scanning.md).

Common commands:

```bash
cd frontend
npm audit --audit-level=high

cd ../backend
mvn org.owasp:dependency-check-maven:check
```

These dependency scans complement application security tests for JWT authentication, role guards, and protected backend endpoints.

## Deployment

Deployment references live in [deploy/README.md](deploy/README.md):

- `deploy/nginx.production.conf`: production-oriented reverse proxy template;
- `deploy/production-like/`: Docker Compose stack with frontend, backend replicas, reverse proxy, PostgreSQL, Prometheus, Grafana, and exporters;
- `deploy/demo/`: local demo stack with Nginx and scaled backend replicas.

The lightweight API liveness endpoint is:

```text
GET /api/health
```

It returns `UP` without checking database connectivity. The production-like
backend container health check uses `/actuator/health/readiness`, which includes
the database; monitoring scrapes `/actuator/prometheus`.

## Documentation Guide

- [backend/README.md](backend/README.md): backend setup, PostgreSQL, Flyway, tests, and coverage
- [deploy/README.md](deploy/README.md): deployment topology and production-like local stack
- [docs/quality-and-sonarqube.md](docs/quality-and-sonarqube.md): coverage, SonarQube, online scan, and Quality Gate guidance
- [docs/security-scanning.md](docs/security-scanning.md): manual dependency vulnerability scanning

## CI

GitHub Actions runs separate frontend and backend jobs from [.github/workflows/ci.yml](.github/workflows/ci.yml).

The CI workflow currently covers:

- frontend dependency install, tests, and build;
- backend Maven tests;
- fast feedback for pull requests and branch updates.

## License

This project is licensed under the [MIT License](LICENSE).
