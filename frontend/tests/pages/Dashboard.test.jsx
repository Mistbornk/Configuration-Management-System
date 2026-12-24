import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/changeRequests.js', () => ({
  fetchChangeRequests: vi.fn(),
}));

vi.mock('../../src/api/catalog.js', () => ({ fetchCatalogPage: vi.fn(), fetchCatalogSummary: vi.fn() }));

vi.mock('../../src/api/versions.js', () => ({
  fetchSessions: vi.fn(),
}));

import { fetchChangeRequests } from '../../src/api/changeRequests.js';
import { fetchCatalogPage, fetchCatalogSummary } from '../../src/api/catalog.js';
import { fetchSessions } from '../../src/api/versions.js';
import { Dashboard } from '../../src/pages/Dashboard.jsx';
import { PAGES } from '../../src/data/navigation.js';

const request = {
  id: 'cr-12345678',
  title: 'Update production timeout',
  targetLabel: 'Core API / Production',
  status: 'pending',
  createdAt: '2026-05-22T10:30:00Z',
};

const project = {
  id: 'project-1',
  name: 'Core API',
  code: 'core-api',
  scopes: [{ id: 'scope-1' }, { id: 'scope-2' }],
  templates: ['application.yaml'],
};

const template = {
  id: 'template-1',
  name: 'application.yaml',
  templateType: { name: 'Application Config' },
};

const directSession = {
  id: 'session-1',
  type: 'direct',
  title: 'Template: application.yaml',
  actor: { name: 'alice' },
  changeCount: 1,
  time: '10:30',
};

const restoreSession = {
  id: 'session-2',
  type: 'rollback',
  title: 'Restore template application.yaml to v2 from Template: application.yaml',
  actor: null,
  changeCount: 2,
  time: '11:00',
};

function mockSuccessfulLoads(overrides = {}) {
  fetchChangeRequests.mockResolvedValue(overrides.requests ?? [request]);
  fetchCatalogPage.mockResolvedValue({ items: (overrides.projects ?? [project]).map(p => ({ ...p, projectName: p.name, projectCode: p.code, templates: [] })) });
  fetchCatalogSummary.mockResolvedValue({ projects: (overrides.projects ?? [project]).length, templates: (overrides.templates ?? [template]).length, templatesByType: overrides.templates?.length === 0 ? [] : [{ label: 'Application Config', value: 1 }] });
  fetchSessions.mockResolvedValue(overrides.sessions ?? [directSession, restoreSession]);
}

describe('Dashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders loaded metrics, popovers, tables, and navigation actions', async () => {
    mockSuccessfulLoads();
    const onNavigate = vi.fn();
    const onOpenRequests = vi.fn();

    render(<Dashboard token="token" onNavigate={onNavigate} onOpenRequests={onOpenRequests} />);

    expect(await screen.findByText('Update production timeout')).toBeInTheDocument();
    expect(screen.getByText('Core API / Production')).toBeInTheDocument();
    expect(screen.getByText('application.yaml')).toBeInTheDocument();
    expect(screen.getByText('Restore application.yaml')).toBeInTheDocument();
    expect(screen.getByText('v2')).toBeInTheDocument();

    const templatesTile = screen.getAllByRole('button', { name: /Templates/i })[0];
    fireEvent.mouseEnter(templatesTile);
    expect(screen.getByText('Application Config')).toBeInTheDocument();
    fireEvent.mouseLeave(templatesTile);

    fireEvent.click(screen.getAllByRole('button', { name: /Requests/i })[0]);
    expect(onOpenRequests).toHaveBeenCalledWith('pending');

    fireEvent.click(screen.getByText('Update production timeout'));
    expect(onNavigate).toHaveBeenCalledWith(PAGES.REQUESTS);

    fireEvent.click(screen.getByText('Core API'));
    expect(onNavigate).toHaveBeenCalledWith(PAGES.PROJECTS);

    fireEvent.click(screen.getAllByRole('button', { name: /View All/i })[0]);
    expect(onNavigate).toHaveBeenCalledWith(PAGES.REQUESTS);
  });

  it('shows empty states and routes request tile without pending attention', async () => {
    mockSuccessfulLoads({ requests: [], projects: [], templates: [], sessions: [] });
    const onNavigate = vi.fn();

    render(<Dashboard token="token" onNavigate={onNavigate} onOpenRequests={vi.fn()} />);

    expect(await screen.findByText('No change requests yet.')).toBeInTheDocument();
    expect(screen.getAllByText('No activity yet.').length).toBeGreaterThan(0);
    expect(screen.getAllByText('No projects yet.').length).toBeGreaterThan(0);

    fireEvent.mouseEnter(screen.getByRole('button', { name: /Projects/i }).parentElement);
    expect(screen.getAllByText('No projects yet.').length).toBeGreaterThan(0);

    fireEvent.click(screen.getAllByRole('button', { name: /Requests/i })[0]);
    expect(onNavigate).toHaveBeenCalledWith(PAGES.REQUESTS);
  });

  it('surfaces partial load failures while rendering fulfilled data', async () => {
    fetchChangeRequests.mockRejectedValue(new Error('requests unavailable'));
    fetchCatalogPage.mockResolvedValue({ items: [{ ...project, projectName: project.name, projectCode: project.code, templates: [] }] });
    fetchCatalogSummary.mockResolvedValue({ projects: 1, templates: 1, templatesByType: [] });
    fetchSessions.mockResolvedValue([{ ...directSession, type: 'custom', title: '', actor: null, changeCount: 0 }]);

    render(<Dashboard token="token" onNavigate={vi.fn()} onOpenRequests={vi.fn()} />);

    expect(await screen.findByText('Some data failed to load: requests unavailable')).toBeInTheDocument();
    expect(screen.getByText('Core API')).toBeInTheDocument();
    expect(screen.getByText('(untitled change)')).toBeInTheDocument();
    expect(screen.getByText('system')).toBeInTheDocument();
  });
});
