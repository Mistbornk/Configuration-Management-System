# Workflow and security changes

## Implemented

- Public registration grants only a global reader role. Administrative role assignment requires an existing admin; self-service privilege escalation and the weak default admin shortcut are removed. Non-admin role-options responses contain no project/scope catalog.
- Project reads, scope configuration, exports, change requests and history check project/scope bindings. A scoped writer cannot edit the whole project or a global template.
- Non-admin JSON configuration/template/override/history responses redact sensitive keys and raw content. Templates and configurations preserve existing masked values during editing; override writes reject mask placeholders. Redaction uses key-name heuristics, not a secrets vault or encryption-at-rest guarantee.
- Restoring an earlier version and changing the templates of a project go through a change request like every other change; the direct endpoints were removed. Rights are checked on what the restored session changed, not on ids sent by the client. An approved restore appears in the version history linked to its request; a selection change is recorded by the request itself.
- Apply to Project opens one change request per project, preserving other template types. Partial failures stay visible and only the failed projects remain selected. Key Impact opens a persisted change request using the selected source template and its base version.
- Project creation only offers supported fields. Factory/environment scopes are added after creation. Unsupported owner selection is removed.
- Search activity comes from version sessions; empty API responses no longer insert UI sample projects or templates. Flyway demo seed records still exist in the database.
- A factory/environment scope without its own template selections inherits those of the project's default scope, in the configuration view, exports, impact analysis and template counts. Overrides stay specific to each scope.
- Projects and scopes that have change requests or override history cannot be deleted (409), because those are audit records. Otherwise their overrides, rendered output and scoped role assignments are removed with them.
- Masked secrets inside lists are matched to the item they came from. When items were changed so that this is ambiguous, the request is rejected and the secret has to be entered again. New documents and override requests that contain the mask placeholder are rejected as well.
- The last active administrator cannot give up the admin role (409). The creator of a configuration or template is always the signed-in user.
- YAML import uses the backend parser, including arrays and quoted scalars. Import preview and save share parsing semantics.
- Approvals lock the request and target, validate the original template version or override state, and return conflicts instead of overwriting newer work. V13 adds optimistic lock columns and V14 the request kinds for restores and template selections. Existing pending requests without baseline metadata must be reopened.

## First administrator

There is no default admin password. Register an account with a password of at least eight characters. An existing admin can grant roles in Admin. For a fresh installation, an authorized database operator can bootstrap one explicitly chosen account:

```sql
BEGIN;
-- Replace the example with the exact username you just registered.
SELECT id, username FROM users WHERE username = 'your-admin-username';
INSERT INTO user_roles (user_id, role, project_id, scope_id)
SELECT u.id, 'admin', NULL, NULL FROM users u
WHERE u.username = 'your-admin-username'
  AND NOT EXISTS (SELECT 1 FROM user_roles r WHERE r.user_id = u.id AND r.role = 'admin');
COMMIT;
```

Log out and sign in again to refresh the UI role state. Review existing role assignments separately: this upgrade does not revoke previously granted privileges. Public self-registration still gives global read access to non-secret catalog data; restrict registration at deployment boundaries if your organization requires invitations.

## Architecture and verification

The application remains a modular Spring Boot monolith. Large frontend screens are split into feature-specific components under `frontend/src/components/{projects,templates,search,requests,versions}`. Page containers own orchestration; dialogs, inspectors, selectors and pure helpers live outside pages. Shared components must not import pages. An architecture test checks that boundary and static import cycles.

`GET /api/catalog/projects` and `/api/catalog/templates` accept `page`, `size` (1–100) and `q`; responses contain `items`, `nextPage` and `total`. Project authorization is applied before pagination and counting. The frontend loads 25 rows when the relevant screen is opened, debounces name searches, and fetches additional pages only when Load more is clicked. Existing local filters apply to loaded rows and are labeled accordingly. Stale responses are ignored; failed next-page requests keep existing rows and can be retried.

Dashboard uses `/api/catalog/summary` for complete authorized project/template counts and grouped template totals, plus only eight project rows. It does not download every template to count them. Cross-project/template dialogs explicitly fetch complete options when opened, so pagination cannot silently remove selections. Export loads its complete project selector on entry. Request/history lists and complete cross-project option sets remain potential targets for further server pagination; per-row metadata queries have not all been eliminated. Old list APIs remain compatible.

All eight workspace screens are loaded via `React.lazy` with a loading fallback and a reloadable error boundary. See [browser testing](browser-testing.md) for real Chromium E2E setup and workflow coverage.

Tests:

```bash
cd backend
mvn -B verify -Dexcluded.test.tags=
# Requires Docker; uses isolated PostgreSQL Testcontainers, not the development DB.
```

```bash
cd frontend
npm run test:coverage
npm run build
```

CI runs database integration tests and a separate Chromium browser workflow job. Coverage includes permission denials, persisted template application, secret redaction, stale/concurrent approval and YAML parsing. Frontend component tests also cover pagination, retry and stale responses. Large frontend pages are included in coverage reporting rather than excluded.
