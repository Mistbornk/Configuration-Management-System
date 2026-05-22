import { httpRequest } from '../lib/httpClient.js';

const jsonHeaders = { Accept: 'application/json' };

export async function fetchChangeRequests(token) {
  return httpRequest('/api/change-requests', {
    method: 'GET',
    token,
    headers: jsonHeaders,
  });
}

export async function fetchChangeRequestDetail(id, token) {
  return httpRequest(`/api/change-requests/${id}`, {
    method: 'GET',
    token,
    headers: jsonHeaders,
  });
}

export async function createChangeRequest(payload, token) {
  return httpRequest('/api/change-requests', {
    method: 'POST',
    token,
    headers: jsonHeaders,
    body: payload,
  });
}

export async function approveChangeRequest(id, notes, token) {
  return httpRequest(`/api/change-requests/${id}/approve`, {
    method: 'POST',
    token,
    headers: jsonHeaders,
    body: { notes: notes ?? null },
  });
}

export async function rejectChangeRequest(id, notes, token) {
  return httpRequest(`/api/change-requests/${id}/reject`, {
    method: 'POST',
    token,
    headers: jsonHeaders,
    body: { notes: notes ?? null },
  });
}

export async function addChangeRequestComment(id, body, token) {
  return httpRequest(`/api/change-requests/${id}/comments`, {
    method: 'POST',
    token,
    headers: jsonHeaders,
    body: { body },
  });
}
