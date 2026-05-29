# Quality And SonarQube Guide

This document explains how to reproduce the project quality evidence with frontend coverage, backend coverage, and SonarQube Quality Gate analysis.

## Canonical Project

Use the root aggregate SonarQube project as the canonical quality project:

```text
cloud-native
```

The aggregate project is configured by [../sonar-project.properties](../sonar-project.properties). It scans both sides of the repository:

```text
frontend/src
backend/src/main/java
frontend/tests
backend/src/test/java
```

It imports coverage from:

```text
frontend/coverage/lcov.info
backend/target/site/jacoco/jacoco.xml
```

## Required Order

Always generate coverage before running the scanner.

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

If `frontend/coverage/lcov.info` or `backend/target/site/jacoco/jacoco.xml` is missing, SonarQube can report lower or zero coverage.

## Online SonarQube Or SonarCloud

The same scan model should be used online:

1. checkout the repository;
2. install frontend dependencies;
3. run frontend coverage;
4. run backend `mvn clean verify`;
5. run scanner from the repository root.

Example:

```bash
cd frontend
npm ci
npm run test:coverage

cd ../backend
mvn clean verify

cd ..
npx @sonar/scan \
  -Dsonar.host.url=$SONAR_HOST_URL \
  -Dsonar.token=$SONAR_TOKEN
```

For SonarCloud, include the organization if needed:

```bash
-Dsonar.organization=<organization-key>
```

Do not write tokens into repository files. Use CI secrets, environment variables, or local shell variables.

## Quality Gate Expectations

The expected Quality Gate evidence for the root project is:

```text
Project key: cloud-native
Quality Gate: OK
Coverage: 80%+
New coverage: 80%+
New violations: 0
Duplicated lines on new code: below gate threshold
```

Exact values can differ across environments because SonarQube version, quality profile, New Code baseline, and server-side project settings can differ.

## New Code Baseline Risk

A local project and an online project may not use the same New Code baseline.

Common baseline modes include:

- previous version;
- number of days;
- reference branch;
- specific analysis.

If an online SonarQube project is created fresh and treats the full branch as New Code, it may report more New Code issues than the local server. In that case, either fix the newly reported issues or configure the intended New Code baseline in SonarQube.

## Standalone Project Keys

The repository may also have standalone local projects from earlier scans:

```text
cloud-native-frontend
cloud-native-backend
```

These are not the recommended final evidence projects unless intentionally maintained. They have their own issue history, Quality Gate status, and New Code baseline. A standalone project can fail even when the root `cloud-native` project passes.

For final review, presentation, or CI evidence, prefer:

```text
cloud-native
```

## Coverage Exclusion Rationale

Coverage exclusions should stay conservative. They are intended for files with low test value or framework-driven behavior, not for hiding core product logic.

Reasonable examples:

- app bootstrap and entry files;
- static data fixtures;
- generated or build output;
- DTOs and simple data carriers;
- repositories and controllers when service-level tests cover behavior;
- enums and constant-only files;
- framework configuration;
- prototype/demo preview files that are not part of the formal product flow.

Core service logic, security behavior, frontend workflows, parsing, import/export behavior, and change/version workflows should be tested rather than excluded.

## Security Hotspots

Security Hotspots are review items, not automatically vulnerabilities. Each hotspot should have one of these outcomes:

- fixed in code;
- marked safe with a clear reason in SonarQube;
- documented as accepted risk with follow-up work.

Examples relevant to this project:

- pseudorandom values used only for demo identifiers are not security-sensitive;
- CSRF disabling is acceptable only when the backend is a stateless token-based API and does not rely on cookie session authentication.

If the authentication model changes to cookie-based sessions, CSRF protection must be revisited.

## Troubleshooting

If Quality Gate fails because coverage is too low:

- confirm `frontend/coverage/lcov.info` exists;
- confirm `backend/target/site/jacoco/jacoco.xml` exists;
- confirm the scanner ran from the repository root;
- confirm `sonar-project.properties` was used;
- confirm online CI did not skip tests before scanning.

If Quality Gate fails because of New Code issues:

- check the project key in the SonarQube URL;
- check whether the failing project is `cloud-native` or a standalone project;
- inspect the New Code baseline;
- fix low-risk issues directly;
- avoid broad source exclusions for real product logic.

If online results differ from local results:

- compare SonarQube server version;
- compare quality profile and quality gate settings;
- compare New Code definition;
- compare scanner command and working directory;
- compare generated coverage report paths;
- verify that no token or project key from local testing was hard-coded.
