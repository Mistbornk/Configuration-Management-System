import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import App from '../src/App.jsx';

const AUTH_STORAGE_KEY = 'cloud_native_auth_session_v1';

const configurationFixture = [
  {
    id: 'config-1',
    name: 'DB_TIMEOUT',
    format: 'yaml',
    rawContent: 'db:\n  timeout: 30s',
    parsedContent: { db: { timeout: '30s' } },
    kind: 'configuration',
    version: 1,
    status: 'active',
    createdBy: null,
    createdAt: '2026-04-30T10:00:00',
    updatedAt: '2026-04-30T11:00:00',
  },
];

const templateFixture = [
  {
    id: 'template-1',
    name: 'db-base.yaml',
    format: 'yaml',
    rawContent: 'db:\n  timeout: 30s\n  retries: 3',
    parsedContent: { db: { timeout: '30s', retries: 3 } },
    kind: 'template',
    version: 1,
    status: 'draft',
    templateType: { id: 'type-db', code: 'db', name: 'DB', description: 'Database config', createdAt: '2026-04-30T10:00:00' },
    keyPaths: ['db.timeout', 'db.retries'],
    keyConsistency: {
      consistent: true,
      baselineTemplateId: 'template-1',
      baselineTemplateName: 'db-base.yaml',
      missingKeys: [],
      extraKeys: [],
    },
    createdBy: null,
    createdAt: '2026-04-30T10:00:00',
    updatedAt: '2026-04-30T11:00:00',
  },
];

const templateTypeFixture = [
  { id: 'type-db', code: 'db', name: 'DB', description: 'Database config', createdAt: '2026-04-30T10:00:00' },
  { id: 'type-login', code: 'login', name: 'Login', description: 'Login config', createdAt: '2026-04-30T10:00:00' },
];

const projectFixture = [
  {
    id: 'project-1',
    projectCode: 'core-api',
    projectName: 'Core API',
    createdAt: '2026-04-30T10:00:00',
    templates: [
      {
        templateId: 'template-1',
        templateName: 'db-base.yaml',
        templateType: templateTypeFixture[0],
        priority: 100,
      },
    ],
    missingTemplateTypes: [templateTypeFixture[1]],
  },
];

function jsonResponse(status, body) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({
      'content-type': 'application/json',
    }),
    json: async () => body,
  };
}

function installFetchMock() {
  vi.spyOn(global, 'fetch').mockImplementation(async (input, init = {}) => {
    const url = String(input);
    const method = (init.method ?? 'GET').toUpperCase();

    if (url.endsWith('/api/auth/login') && method === 'POST') {
      return jsonResponse(200, {
        user: {
          id: '11111111-1111-1111-1111-111111111111',
          username: 'username',
          isActive: true,
          createdAt: '2026-04-29T00:00:00',
          lastLoginAt: null,
        },
        roles: [{ role: 'admin', projectId: null, scopeId: null }],
        token: 'valid-token',
      });
    }

    if (url.endsWith('/api/auth/me') && method === 'GET') {
      return jsonResponse(200, {
        user: {
          id: '11111111-1111-1111-1111-111111111111',
          username: 'username',
          isActive: true,
          createdAt: '2026-04-29T00:00:00',
          lastLoginAt: '2026-04-29T00:30:00',
        },
        roles: [{ role: 'admin', projectId: null, scopeId: null }],
      });
    }

    if (url.endsWith('/api/auth/role-options') && method === 'GET') {
      return jsonResponse(200, {
        roles: ['reader', 'writer', 'approver', 'admin'],
        projects: [],
        scopes: [],
      });
    }

    if (url.endsWith('/api/configurations') && method === 'GET') {
      return jsonResponse(200, configurationFixture);
    }

    if (url.endsWith('/api/templates') && method === 'GET') {
      return jsonResponse(200, templateFixture);
    }

    if (url.endsWith('/api/template-types') && method === 'GET') {
      return jsonResponse(200, templateTypeFixture);
    }

    if (url.endsWith('/api/projects') && method === 'GET') {
      return jsonResponse(200, projectFixture);
    }

    return jsonResponse(404, { message: `Unhandled test route: ${method} ${url}` });
  });
}

describe('App auth + workspace integration', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    installFetchMock();
  });

  it('renders auth page by default when unauthenticated', async () => {
    render(<App />);

    expect(await screen.findByRole('heading', { name: 'Sign in to continue' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Login' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Register' })).toBeInTheDocument();
  });

  it('logs in and renders dashboard shell', async () => {
    render(<App />);

    fireEvent.change(await screen.findByLabelText('Username'), {
      target: { value: 'username' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPassw0rd!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(global.fetch).toHaveBeenCalledWith(
      'http://localhost:8080/api/auth/login',
      expect.objectContaining({
        method: 'POST',
      }),
    );

    const stored = JSON.parse(localStorage.getItem(AUTH_STORAGE_KEY));
    expect(stored.token).toBe('valid-token');
  });

  it('supports quick admin test sign-in', async () => {
    render(<App />);

    fireEvent.click(await screen.findByRole('button', { name: 'Admin_Test' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/auth/login',
        expect.objectContaining({
          method: 'POST',
          body: JSON.stringify({
            username: 'admin',
            password: 'admin',
          }),
        }),
      );
    });
  });

  it('shows backend template and project data in Search after login', async () => {
    render(<App />);

    fireEvent.change(await screen.findByLabelText('Username'), {
      target: { value: 'username' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPassw0rd!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    fireEvent.click(await screen.findByRole('button', { name: 'Search' }));
    expect(
      await screen.findByText('Find templates, projects, change requests, and audit records. Compare same-type template variants when values need to be checked.'),
    ).toBeInTheDocument();
    expect(await screen.findByText('db-base.yaml')).toBeInTheDocument();
    expect((await screen.findAllByText('Core API')).length).toBeGreaterThan(0);
  });

  it('logs out from sidebar action', async () => {
    render(<App />);

    fireEvent.change(await screen.findByLabelText('Username'), {
      target: { value: 'username' },
    });
    fireEvent.change(screen.getByLabelText('Password'), {
      target: { value: 'StrongPassw0rd!' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Sign In' }));

    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Sign out' }));

    expect(await screen.findByRole('heading', { name: 'Sign in to continue' })).toBeInTheDocument();
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull();
  });

  it('hydrates session from token on app load', async () => {
    localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({
        token: 'seed-token',
      }),
    );

    render(<App />);
    expect(await screen.findByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        'http://localhost:8080/api/auth/me',
        expect.objectContaining({
          method: 'GET',
          headers: expect.objectContaining({
            Authorization: 'Bearer seed-token',
          }),
        }),
      );
    });
  });
});
