import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, vi } from 'vitest';
import App from '../src/App.jsx';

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
  {
    id: 'config-2',
    name: 'DB_TIMEOUT_STAGING',
    format: 'yaml',
    rawContent: 'db:\n  timeout: 45s',
    parsedContent: { db: { timeout: '45s' } },
    kind: 'configuration',
    version: 2,
    status: 'draft',
    createdBy: null,
    createdAt: '2026-04-30T10:00:00',
    updatedAt: '2026-04-30T12:00:00',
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
    createdBy: null,
    createdAt: '2026-04-30T10:00:00',
    updatedAt: '2026-04-30T11:00:00',
  },
];

const createdTemplate = {
  id: 'template-2',
  name: 'cache.yaml',
  format: 'yaml',
  rawContent: 'cache:\n  ttl: 60s',
  parsedContent: { cache: { ttl: '60s' } },
  kind: 'template',
  version: 1,
  status: 'draft',
  createdBy: null,
  createdAt: '2026-04-30T12:00:00',
  updatedAt: '2026-04-30T12:00:00',
};

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, options = {}) => {
      const requestUrl = String(url);

      if (requestUrl.endsWith('/api/templates') && options.method === 'POST') {
        return {
          ok: true,
          status: 201,
          statusText: 'Created',
          json: async () => createdTemplate,
        };
      }

      if (requestUrl.endsWith('/api/templates')) {
        return {
          ok: true,
          json: async () => templateFixture,
        };
      }

      return {
        ok: true,
        json: async () => configurationFixture,
      };
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('App shell', () => {
  it('renders the dashboard by default', async () => {
    render(<App />);

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    expect(screen.getByRole('heading', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Pending Approvals')).toBeInTheDocument();
  });

  it('uses search as the backend configuration workspace', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));

    expect(await screen.findByText('Search backend configurations, templates, projects, change requests, and audit history.')).toBeInTheDocument();
    expect(await screen.findByText('DB_TIMEOUT')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search backend configs, templates, change requests, projects, raw content, or parsed content...')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Select for diff' })[0]);
    expect(await screen.findByText('Pick two configurations to render the side-by-side diff.')).toBeInTheDocument();
  });

  it('shows backend template details from search results', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Search' }));
    await screen.findByText('Search backend configurations, templates, projects, change requests, and audit history.');
    fireEvent.click(screen.getAllByRole('button', { name: 'Templates' })[1]);

    expect(await screen.findByText('db-base.yaml')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button', { name: 'View' })[0]);

    expect(await screen.findByText('Selected Template')).toBeInTheDocument();
    expect(await screen.findByText('Detected template keys')).toBeInTheDocument();
    expect(await screen.findByText('db.timeout')).toBeInTheDocument();
  });

  it('opens the admin page from the sidebar', async () => {
    render(<App />);

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));

    expect(await screen.findByText('Manage user roles, scoped permissions, secret visibility, and audit visibility.')).toBeInTheDocument();
    expect(await screen.findByText('Roles and Permissions')).toBeInTheDocument();
  });

  it('loads and creates template fragments', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Templates' }));

    expect(await screen.findByText('Create and inspect reusable config fragments that projects can compose later.')).toBeInTheDocument();
    expect(await screen.findByText('db-base.yaml')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search templates by name, format, status, raw content, or parsed content...')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Create Template' }));
    fireEvent.change(screen.getByPlaceholderText('Template name (e.g., db-base.yaml)'), {
      target: { value: 'cache.yaml' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Create template' }));

    expect(await screen.findByText('cache.yaml')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledWith(
      'http://localhost:8080/api/templates',
      expect.objectContaining({
        method: 'POST',
      }),
    );
  });
});
