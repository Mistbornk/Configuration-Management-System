import { API_BASE_URL, httpRequest } from '../lib/httpClient.js';

export async function previewExport({ projectId, scopeId, format }, token) {
  return httpRequest('/api/exports/preview', {
    method: 'POST',
    token,
    headers: {
      Accept: 'application/json',
    },
    body: {
      projectId,
      scopeId,
      format: format.toLowerCase(),
    },
  });
}

export async function downloadExport({ projectId, scopeId, format }, token) {
  const response = await fetch(`${API_BASE_URL}/api/exports/download`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${normalizeToken(token)}` } : {}),
    },
    body: JSON.stringify({
      projectId,
      scopeId,
      format: format.toLowerCase(),
    }),
  });

  if (!response.ok) {
    let message = `Export failed with status ${response.status}`;
    try {
      const payload = await response.json();
      message = payload?.message ?? payload?.error ?? message;
    } catch {
      // Keep the default message for non-JSON error responses.
    }
    throw new Error(message);
  }

  return {
    blob: await response.blob(),
    filename: filenameFromDisposition(response.headers.get('content-disposition')),
  };
}

function normalizeToken(token) {
  const raw = typeof token === 'string'
    ? token
    : typeof token === 'object' && token !== null
      ? token.token
      : null;

  if (!raw) {
    return '';
  }
  return raw.startsWith('Bearer ') ? raw.slice(7).trim() : raw.trim();
}

function filenameFromDisposition(disposition) {
  if (!disposition) {
    return null;
  }

  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match) {
    return decodeURIComponent(utf8Match[1]);
  }

  const asciiMatch = disposition.match(/filename="?([^";]+)"?/i);
  return asciiMatch?.[1] ?? null;
}
