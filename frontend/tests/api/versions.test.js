import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../src/lib/httpClient.js', () => ({
  httpRequest: vi.fn(),
}));

import { httpRequest } from '../../src/lib/httpClient.js';
import {
  activitySummary,
  fetchSessionDetail,
  fetchSessions,
  normalizeSessionDetail,
  normalizeSessionSummary,
  restoreSession,
  rollbackSession,
} from '../../src/api/versions.js';

describe('versions api', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it('fetchSessions calls the list endpoint and normalizes summaries', async () => {
    httpRequest.mockResolvedValue([
      {
        id: 'session-1',
        type: 'cr',
        title: null,
        actorName: 'alice',
        createdAt: '2026-05-22T10:30:00Z',
        changeCount: 2,
        scopes: ['Core API / Production'],
      },
    ]);

    const sessions = await fetchSessions('token-1');

    expect(httpRequest).toHaveBeenCalledWith('/api/versions/sessions', {
      method: 'GET',
      token: 'token-1',
      headers: { Accept: 'application/json' },
    });
    expect(sessions[0]).toMatchObject({
      id: 'session-1',
      type: 'cr',
      title: '(untitled change)',
      actor: { name: 'alice', team: '' },
      changeCount: 2,
      scopeLabels: ['Core API / Production'],
      status: 'deployed',
    });
  });

  it('fetchSessionDetail normalizes template version changes', async () => {
    httpRequest.mockResolvedValue({
      id: 'session-2',
      type: 'direct',
      title: 'Update template',
      notes: 'raise timeout',
      actorName: null,
      createdAt: 'bad-date',
      resourceKind: 'template',
      resourceId: 'tpl-1',
      versionFrom: 1,
      versionTo: 2,
      changes: [
        { key: 'timeout', before: 30, after: 60, beforeDeleted: false, afterDeleted: false },
        { key: 'legacy', before: 'enabled', after: null, beforeDeleted: false, afterDeleted: true },
      ],
      stillApplied: false,
      supersededBy: 'session-3',
    });

    const detail = await fetchSessionDetail('session-2', 'token-2');

    expect(httpRequest).toHaveBeenCalledWith('/api/versions/sessions/session-2', {
      method: 'GET',
      token: 'token-2',
      headers: { Accept: 'application/json' },
    });
    expect(detail.actor.name).toBe('system');
    expect(detail.time).toBe('bad-date');
    expect(detail.changes).toEqual([
      expect.objectContaining({ key: 'timeout', before: '30', after: '60', versionFrom: 'v1', versionTo: 'v2' }),
      expect.objectContaining({ key: 'legacy', before: 'enabled', after: '(deleted)', versionFrom: 'v1', versionTo: 'v2' }),
    ]);
    expect(detail.rollbackTarget).toBe('session-2');
  });

  it('rollback and restore sessions post notes safely', async () => {
    httpRequest.mockResolvedValue({ ok: true });

    await rollbackSession('session-1', undefined, 'token-3');
    await restoreSession('session-2', 'template', 'restore note', 'token-4');

    expect(httpRequest).toHaveBeenNthCalledWith(1, '/api/versions/sessions/session-1/rollback', {
      method: 'POST',
      token: 'token-3',
      headers: { Accept: 'application/json' },
      body: { notes: null },
    });
    expect(httpRequest).toHaveBeenNthCalledWith(2, '/api/versions/sessions/session-2/restore', {
      method: 'POST',
      token: 'token-4',
      headers: { Accept: 'application/json' },
      body: { target: 'template', notes: 'restore note' },
    });
  });

  it('activitySummary counts recent sessions by type and key changes', () => {
    const now = Date.now();
    const sessions = [
      normalizeSessionSummary({ id: 'recent-cr', type: 'cr', createdAt: new Date(now - 60_000).toISOString(), changeCount: 2 }),
      normalizeSessionSummary({ id: 'recent-direct', type: 'direct', createdAt: new Date(now - 120_000).toISOString(), changeCount: 3 }),
      normalizeSessionSummary({ id: 'old-system', type: 'system', createdAt: new Date(now - 48 * 3_600_000).toISOString(), changeCount: 5 }),
      normalizeSessionSummary({ id: 'bad-date', type: 'rollback', createdAt: 'not-a-date', changeCount: 1 }),
    ];

    const summary = activitySummary(sessions, 24);

    expect(summary.counts).toMatchObject({
      total: 2,
      cr: 1,
      direct: 1,
      rollback: 0,
      system: 0,
      keyChanges: 5,
    });
    expect(summary.recent).toHaveLength(2);
    expect(summary.withinHours).toBe(24);
  });

  it('normalizeSessionDetail handles rollback sessions and empty changes', () => {
    const detail = normalizeSessionDetail({
      id: 'rollback-1',
      type: 'rollback',
      title: null,
      createdAt: null,
      changes: null,
    });

    expect(detail.title).toBe('(untitled change)');
    expect(detail.time).toBe('');
    expect(detail.changes).toEqual([]);
    expect(detail.rollbackTarget).toBeNull();
  });
});
