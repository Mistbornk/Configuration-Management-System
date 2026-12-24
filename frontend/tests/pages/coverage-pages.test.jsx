import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/api/versions.js', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    fetchSessions: vi.fn(),
    fetchSessionDetail: vi.fn(),
  };
});

vi.mock('../../src/api/changeRequests.js', () => ({
  addChangeRequestComment: vi.fn(),
  createChangeRequest: vi.fn(),
  approveChangeRequest: vi.fn(),
  fetchChangeRequestDetail: vi.fn(),
  fetchChangeRequests: vi.fn(),
  rejectChangeRequest: vi.fn(),
}));

vi.mock('../../src/api/exports.js', () => ({
  downloadExport: vi.fn(),
  previewExport: vi.fn(),
}));

import { createChangeRequest, fetchChangeRequestDetail, fetchChangeRequests } from '../../src/api/changeRequests.js';
import { previewExport } from '../../src/api/exports.js';
import { fetchSessionDetail, fetchSessions } from '../../src/api/versions.js';
import { Admin } from '../../src/pages/Admin.jsx';
import { Export } from '../../src/pages/Export.jsx';
import { Requests } from '../../src/pages/Requests.jsx';
import { Versions } from '../../src/pages/Versions.jsx';

const versionSession = {
  id: 'session-1',
  type: 'cr',
  title: 'Updated timeout',
  actor: { name: 'alice' },
  createdAt: '2026-05-22T10:30:00Z',
  time: '2026-05-22 10:30',
  changeCount: 2,
  scopeLabels: ['Core API / Production'],
  status: 'deployed',
  stillApplied: true,
  crId: 'CR-1',
};

const versionDetail = {
  ...versionSession,
  summary: 'Increase timeout for production.',
  approvers: ['nina'],
  deployedAt: '2026-05-22 10:35',
  resourceKind: 'configuration',
  changes: [
    {
      key: 'database.timeout',
      before: '30',
      after: '60',
      project: 'Core API',
      site: 'US-West-12',
      env: 'Production',
      layerBefore: 'template',
      layerAfter: 'override',
    },
  ],
};

const requestSummary = {
  id: 'cr-12345678',
  title: 'Raise timeout',
  requesterId: 'user-1',
  requesterName: 'alice',
  targetLabel: 'Core API / Production',
  targetKind: 'configuration',
  status: 'pending',
  action: 'update',
  createdAt: '2026-05-22T10:00:00Z',
};

const requestDetail = {
  ...requestSummary,
  reason: 'Production requests need more time.',
  approverName: null,
  reviewedAt: null,
  sessionId: null,
  diffs: [{ key: 'database.timeout', before: '30', after: '60' }],
  comments: [
    {
      id: 'comment-1',
      eventType: 'opened',
      authorName: 'alice',
      createdAt: '2026-05-22T10:00:00Z',
      body: 'Please review.',
    },
  ],
};

const exportProject = {
  id: 'project-1',
  name: 'Core API',
  scopes: [
    {
      id: 'scope-prod',
      siteName: 'US-West-12',
      environmentName: 'Production',
    },
  ],
};

const exportPreview = {
  content: 'database:\n  timeout: 60',
  projectName: 'Core API',
  scope: exportProject.scopes[0],
  generatedAt: '2026-05-22T10:30:00Z',
  keyCount: 1,
  overrideCount: 1,
};

describe('coverage-oriented page rendering', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders export metadata and switches preview format', async () => {
    previewExport.mockResolvedValue(exportPreview);

    render(<Export token="token" projects={[exportProject]} />);

    expect(screen.getByText('Export Configuration')).toBeInTheDocument();
    expect(screen.getAllByText('Core API').length).toBeGreaterThan(0);
    expect(screen.getByText('yaml export preview')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getAllByText((_, node) => node?.textContent === 'database:\n  timeout: 60').length)
        .toBeGreaterThan(0);
    });

    fireEvent.click(screen.getByRole('button', { name: 'Env' }));

    expect(screen.getByText('env export preview')).toBeInTheDocument();
    await waitFor(() => expect(previewExport).toHaveBeenLastCalledWith(
      { projectId: 'project-1', scopeId: 'scope-prod', format: 'Env' },
      'token',
    ));
  });

  it('loads admin users and saves selected role assignments', async () => {
    const updatedUser = {
      user: { id: 'user-1', username: 'alice' },
      roles: [{ role: 'reader', projectId: null, scopeId: null }],
    };
    const onListAdminUsers = vi.fn().mockResolvedValue([updatedUser]);
    const onUpdateAdminUserRoles = vi.fn().mockResolvedValue(updatedUser);

    render(
      <Admin
        currentUser={{ username: 'admin' }}
        roleOptions={{ roles: ['reader', 'writer', 'admin'] }}
        onListAdminUsers={onListAdminUsers}
        onUpdateAdminUserRoles={onUpdateAdminUserRoles}
      />,
    );

    await waitFor(() => expect(screen.getAllByText('alice').length).toBeGreaterThan(0));
    expect(screen.getByText((_, node) => node?.textContent === 'Available roles: reader, writer, admin')).toBeInTheDocument();
    await waitFor(() => expect(screen.getAllByDisplayValue('reader').length).toBeGreaterThan(0));

    fireEvent.click(screen.getByRole('button', { name: 'Save Roles' }));

    expect(await screen.findByText('Updated roles for alice.')).toBeInTheDocument();
    expect(onUpdateAdminUserRoles).toHaveBeenCalledWith('user-1', [
      { role: 'reader', projectId: null, scopeId: null },
    ]);
  });

  it('loads version history, filters rows, and opens the detail inspector', async () => {
    fetchSessions.mockResolvedValue([versionSession]);
    fetchSessionDetail.mockResolvedValue(versionDetail);
    const onNavigate = vi.fn();

    render(
      <Versions
        token="token"
        canRestore
        onNavigate={onNavigate}
        setNotification={vi.fn()}
      />,
    );

    expect(await screen.findByText('Updated timeout')).toBeInTheDocument();
    expect(screen.getByText('1 row')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Search a person, key, project, or CR...'), {
      target: { value: 'alice' },
    });
    expect(screen.getByText('1 row')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Updated timeout'));

    await waitFor(() => expect(fetchSessionDetail).toHaveBeenCalledWith('session-1', 'token'));

    // Restoring only opens a request, then shows where it is waiting for review.
    createChangeRequest.mockResolvedValue({ id: 'request-1' });
    fireEvent.click(await screen.findByTitle(/Request the values from before this change|Proposes historical values/));
    await waitFor(() => expect(onNavigate).toHaveBeenCalledWith('Requests'));
    expect(createChangeRequest).toHaveBeenCalledWith(expect.objectContaining({
      targetKind: 'restore', sourceSessionId: 'session-1', restoreTarget: 'before',
    }), 'token');

    fireEvent.click(screen.getByRole('button', { name: /Hide details/i }));
    expect(screen.getByRole('button', { name: /Show details/i })).toBeInTheDocument();
  });

  it('loads change requests and opens the review drawer', async () => {
    fetchChangeRequests.mockResolvedValue([requestSummary]);
    fetchChangeRequestDetail.mockResolvedValue(requestDetail);

    render(
      <Requests
        token="token"
        currentUser={{ id: 'approver-1' }}
        canReview
        canComment
        isAdmin={false}
        setNotification={vi.fn()}
        onNavigate={vi.fn()}
        onApplied={vi.fn()}
      />,
    );

    expect(await screen.findByText('Raise timeout')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Raise timeout'));

    const drawer = await screen.findByText('Production requests need more time.');
    expect(drawer).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Diff' }));
    expect(screen.getByText('database.timeout')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Conversation/i }));
    expect(screen.getByText('Please review.')).toBeInTheDocument();

    const dialog = screen.getByPlaceholderText('Add a comment...').closest('div');
    expect(within(dialog).getByRole('button', { name: /Comment/i })).toBeDisabled();
  });
});
