# Cloud Native

This repository is organized as a small full-stack-ready workspace.

It currently contains a Vite + React frontend prototype, a Spring Boot backend example, frontend tests, and CI setup.

## Repository Structure

```text
.
├── .github/
│   └── workflows/
├── backend/
├── frontend/
│   ├── src/
│   └── tests/
└── README.md
```

## Folder Guide

### `.github/`

Repository automation and workflow definitions.

- `workflows/ci.yml`
  Runs frontend install, tests, build checks, and backend Maven tests in GitHub Actions.

### `backend/`

Spring Boot backend with PostgreSQL, Flyway-managed schema migrations, JPA, validation, and the Configuration CRUD API. See `backend/README.md` for the backend development workflow.

### `frontend/`

The frontend application lives here.

- `src/`
  Frontend application source code
- `tests/`
  Frontend test cases and shared test setup files
- `package.json`
  Frontend package manifest and scripts
- `vite.config.js`
  Vite and Vitest configuration
- `vercel.json`
  Vercel deployment settings for the frontend project

## Current State

- Frontend prototype is implemented under `frontend/`
- Frontend tests are running with `Vitest` and `Testing Library`
- GitHub Actions CI validates frontend test/build steps and backend Maven tests
- Backend Configuration API is implemented under `backend/`

## Notes

- CI has separate jobs for the frontend and backend directories.
