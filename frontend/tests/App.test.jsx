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
    version: 2,
    status: 'draft',
    createdBy: null,
    createdAt: '2026-04-30T10:00:00',
    updatedAt: '2026-04-30T12:00:00',
  },
];

beforeEach(() => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({
      ok: true,
      json: async () => configurationFixture,
    })),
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

  it('navigates to the configurations page', async () => {
    render(<App />);

    fireEvent.click(screen.getByRole('button', { name: 'Configurations' }));

    expect(await screen.findByText('Search backend configuration files and compare raw content side by side.')).toBeInTheDocument();
    expect(await screen.findByText('DB_TIMEOUT')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Search by name, status, format, raw content, or parsed content...')).toBeInTheDocument();

    fireEvent.click(screen.getAllByRole('button', { name: 'Select' })[0]);
    expect(await screen.findByText('Pick one more configuration to render the side-by-side comparison.')).toBeInTheDocument();
  });

  it('opens the admin page from the sidebar', async () => {
    render(<App />);

    await waitFor(() => expect(fetch).toHaveBeenCalled());
    fireEvent.click(screen.getByRole('button', { name: 'Admin' }));

    expect(await screen.findByText('Manage user roles, scoped permissions, secret visibility, and audit visibility.')).toBeInTheDocument();
    expect(await screen.findByText('Roles and Permissions')).toBeInTheDocument();
  });
});
