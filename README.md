# Cloud Native

This repository contains a small full-stack workspace:

- `frontend/`: Vite + React application
- `backend/`: Spring Boot API with PostgreSQL, Flyway, JPA, validation, and auth/configuration flows
- `.github/workflows/`: CI definitions

## Quick Start

### Frontend

```bash
cd frontend
npm install
npm run dev
```

### Backend

See [backend/README.md](/home/wayne/project/github/cloud-native/backend/README.md:1) for the full backend workflow, including PostgreSQL setup, Flyway notes, backend testing, and coverage usage.

If you already have PostgreSQL ready:

```bash
cd backend
mvn spring-boot:run -Dspring-boot.run.profiles=dev
```

## Testing

### Frontend tests

```bash
cd frontend
npm run test
```

### Backend tests

```bash
cd backend
mvn verify
```

This currently:

- runs the regular backend test suite
- generates a JaCoCo coverage report at `backend/target/site/jacoco/index.html`

The backend PostgreSQL/Testcontainers integration test is intentionally tagged as `integration` and skipped by default for local runs. To include it:

```bash
cd backend
mvn verify -Dexcluded.test.tags=
```

The detailed explanation and Docker-related notes live in [backend/README.md](/home/wayne/project/github/cloud-native/backend/README.md:1).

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

- [backend/README.md](/home/wayne/project/github/cloud-native/backend/README.md:1)
  Backend setup, PostgreSQL, Flyway, local testing, and coverage

## CI

GitHub Actions runs separate frontend and backend jobs from [`.github/workflows/ci.yml`](/home/wayne/project/github/cloud-native/.github/workflows/ci.yml:1).

Today that means:

- frontend install, test, and build checks
- backend Maven test execution
