# Cloud Native

This repository contains a small full-stack workspace:

- `frontend/`: Vite + React application
- `backend/`: Spring Boot API with PostgreSQL, Flyway, JPA, validation, and auth/configuration flows
- `.github/workflows/`: CI definitions

## Quick Start

### Requirements

- Node.js `20.19+`
- Java `21+` or newer
- Maven
- Docker, if you want to run PostgreSQL locally in a container

Default local ports:

```text
Frontend:   http://127.0.0.1:5173
Backend:    http://127.0.0.1:8080
PostgreSQL: localhost:5432
```

### 1. Start PostgreSQL

If you do not already have a local PostgreSQL database, start one with Docker:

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

The backend defaults to:

```text
DATABASE_URL=jdbc:postgresql://localhost:5432/cloud_native_db
DATABASE_USERNAME=cloudnative
DATABASE_PASSWORD=cloudnative
QUICK_ADMIN_PASSWORD=optional local quick-login password
```

### 2. Start Backend

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

The backend runs on `http://127.0.0.1:8080`.

Flyway applies database migrations on startup. Current seed data includes:

- template types such as Application Config, Database Config, Cache Config, Security / Auth Config
- an `AI Agent` project
- 12 factories, `Factory A` through `Factory L`
- 4 environments: Development, Testing, Staging, Production
- sample template selections for project scope preview

### Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs on `http://127.0.0.1:5173`.

### Backend Details

See [backend/README.md](backend/README.md) for the full backend workflow, including PostgreSQL setup, Flyway notes, backend testing, and coverage usage.

If you already have PostgreSQL ready:

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

## How To Use The App

1. Open `http://127.0.0.1:5173`.
2. Register or log in from the auth screen.
3. Use `Search` to search backend configurations and templates.
4. Use `Templates` to create, inspect, edit, and delete reusable config fragments.
5. Use `Projects` to inspect project scope configuration.

The current Project flow is:

```text
Project List -> Factory List -> Environment List -> Templates Used
```

After selecting a project, factory, and environment, the right panel shows which template files are used by that scope.

The `Clone Project` button opens a clone source picker:

```text
Select base Project / Factory / Environment
Review final config preview
Optionally mix individual template sources from other Factory / Environment scopes
View template details from each row
Select Clone Source
```

The clone flow is currently a frontend workflow preview. It can compose and display a mixed clone source in the UI, but it does not yet persist a cloned project to the backend.

## Testing

### Frontend tests

```bash
cd frontend
npm run test
npm run test:coverage
```

The coverage command writes reports under `frontend/coverage/`, including
`frontend/coverage/lcov.info` for Sonar scanner input.

### Backend tests

```bash
cd backend
mvn clean verify
```

This currently:

- runs the regular backend test suite
- generates a JaCoCo coverage report at `backend/target/site/jacoco/index.html`
- writes the XML report used by Sonar at `backend/target/site/jacoco/jacoco.xml`

The backend PostgreSQL/Testcontainers integration test is intentionally tagged as `integration` and skipped by default for local runs. To include it:

```bash
cd backend
mvn verify -Dexcluded.test.tags=
```

The detailed explanation and Docker-related notes live in [backend/README.md](backend/README.md).

### Sonar scanner

After generating both frontend and backend coverage reports, run the scanner
from the repository root:

```bash
npx @sonar/scan
```

The scanner reads `sonar-project.properties`. Provide server URL and token
through your local Sonar scanner environment or command-line options; do not
commit credentials to the repository. For SonarCloud, also provide
`sonar.organization`; for local SonarQube, provide `sonar.host.url`.

## Deployment Architecture

The target deployment architecture is:

```text
Users
  -> DNS / HTTPS
  -> Load Balancer / Reverse Proxy
      -> Frontend static app
      -> Backend API replica pool
          -> PostgreSQL / Neon
```

The backend is designed to be stateless for request routing because it uses JWT
authentication and stores source-of-truth data in PostgreSQL. That allows future
backend replicas to sit behind a load balancer without sticky sessions.

Deployment references live in [deploy/README.md](deploy/README.md):

- `deploy/nginx.production.conf`: production-oriented reverse proxy template
- `deploy/production-like/`: runnable Docker Compose stack with frontend, backend replicas, reverse proxy, and PostgreSQL
- `deploy/demo/`: local Docker Compose demo with Nginx and scaled backend replicas

The backend health endpoint for load balancers and uptime checks is:

```text
GET /api/health
```

## Repository Structure

```text
.
├── .github/
│   └── workflows/
├── backend/
│   ├── src/
│   ├── target/
│   └── README.md
├── frontend/
│   ├── src/
│   └── tests/
└── README.md
```

## Documentation Guide

- [backend/README.md](backend/README.md)
  Backend setup, PostgreSQL, Flyway, local testing, and coverage

- [deploy/README.md](deploy/README.md)
  Deployment topology, load balancing model, Nginx reverse proxy template, and production checklist

- [docs/security-scanning.md](docs/security-scanning.md)
  Manual dependency vulnerability scanning commands for frontend and backend

## CI

GitHub Actions runs separate frontend and backend jobs from [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

Today that means:

- frontend install, test, and build checks
- backend Maven test execution
