# Cloud Native

This repository is organized as a small full-stack-ready workspace.

It currently contains a Vite + React frontend prototype, frontend tests, CI setup, and a placeholder area for future backend code.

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
  Runs frontend install, tests, and build checks in GitHub Actions.

### `backend/`

Reserved for future backend application code.

This folder exists so the repository can grow into a clearer frontend/backend layout without mixing server code into the frontend project structure.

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
- GitHub Actions CI validates frontend test and build steps
- Backend structure is reserved but not yet implemented

## Notes

- CI is currently configured to run from the `frontend/` directory
