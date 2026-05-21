import { httpRequest } from '../lib/httpClient.js';

export async function fetchSessions(token) {
  const sessions = await httpRequest('/api/versions/sessions', {
    method: 'GET',
    token,
    headers: { Accept: 'application/json' },
  });
  return sessions.map(normalizeSessionSummary);
}

export async function fetchSessionDetail(id, token) {
  const detail = await httpRequest(`/api/versions/sessions/${id}`, {
    method: 'GET',
    token,
    headers: { Accept: 'application/json' },
  });
  return normalizeSessionDetail(detail);
}

export async function rollbackSession(id, notes, token) {
  return httpRequest(`/api/versions/sessions/${id}/rollback`, {
    method: 'POST',
    token,
    headers: { Accept: 'application/json' },
    body: { notes: notes ?? null },
  });
}

export async function restoreSession(id, target, notes, token) {
  return httpRequest(`/api/versions/sessions/${id}/restore`, {
    method: 'POST',
    token,
    headers: { Accept: 'application/json' },
    body: { target, notes: notes ?? null },
  });
}

export function activitySummary(sessions, withinHours = 24) {
  const cutoff = Date.now() - withinHours * 3600 * 1000;
  const recent = sessions.filter((session) => {
    const timestamp = new Date(session.createdAt).getTime();
    return Number.isFinite(timestamp) && timestamp >= cutoff;
  });

  const counts = {
    total: recent.length,
    cr: recent.filter((session) => session.type === 'cr').length,
    direct: recent.filter((session) => session.type === 'direct').length,
    rollback: recent.filter((session) => session.type === 'rollback').length,
    system: recent.filter((session) => session.type === 'system').length,
    pending: 0,
    keyChanges: recent.reduce((sum, session) => sum + (session.changeCount ?? 0), 0),
  };

  return { counts, recent, withinHours };
}

function formatTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString).slice(0, 16).replace('T', ' ');
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}`;
}

function formatValue(value, deleted) {
  if (deleted) return '(deleted)';
  if (value === null || value === undefined) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function versionLabel(version) {
  return version === null || version === undefined ? null : `v${version}`;
}

function normalizeChange(change, detail = {}) {
  const isTemplate = detail.resourceKind === 'template';
  return {
    key: change.key,
    project: change.project ?? 'Unknown project',
    site: change.site,
    env: change.env,
    before: formatValue(change.before, change.beforeDeleted),
    after: formatValue(change.after, change.afterDeleted),
    versionFrom: isTemplate ? versionLabel(detail.versionFrom) : null,
    versionTo: isTemplate ? versionLabel(detail.versionTo) : null,
    layerBefore: null,
    layerAfter: null,
    cascade: null,
  };
}

export function normalizeSessionSummary(session) {
  return {
    id: session.id,
    type: session.type,
    crId: session.crId ?? null,
    title: session.title ?? '(untitled change)',
    summary: '',
    time: formatTime(session.createdAt),
    createdAt: session.createdAt,
    deployedAt: null,
    status: 'deployed',
    actor: { name: session.actorName ?? 'system', team: '' },
    approvers: [],
    changeCount: session.changeCount ?? 0,
    scopeLabels: session.scopes ?? [],
    stillApplied: true,
    templateDeleted: session.templateDeleted ?? false,
    rollbackTarget: session.type === 'rollback' ? null : session.id,
  };
}

export function normalizeSessionDetail(detail) {
  return {
    id: detail.id,
    type: detail.type,
    crId: detail.crId ?? null,
    title: detail.title ?? '(untitled change)',
    summary: detail.notes ?? '',
    time: formatTime(detail.createdAt),
    createdAt: detail.createdAt,
    deployedAt: null,
    status: 'deployed',
    actor: { name: detail.actorName ?? 'system', team: '' },
    approvers: [],
    resourceKind: detail.resourceKind ?? 'override',
    resourceId: detail.resourceId ?? null,
    versionFrom: detail.versionFrom ?? null,
    versionTo: detail.versionTo ?? null,
    changes: (detail.changes ?? []).map((change) => normalizeChange(change, detail)),
    stillApplied: detail.stillApplied,
    supersededBy: detail.supersededBy ?? null,
    templateDeleted: detail.templateDeleted ?? false,
    rollbackTarget: detail.type === 'rollback' ? null : detail.id,
  };
}
