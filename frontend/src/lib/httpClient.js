const API_BASE_URL = import.meta.env.VITE_API_BASE_URL?.trim()
  ?? (import.meta.env.DEV ? 'http://localhost:8080' : '');
const AUTH_SESSION_STORAGE_KEY = 'cloud_native_auth_session_v1';

export class HttpError extends Error {
  constructor(status, message, payload) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.payload = payload;
  }
}

const sessionRejectedListeners = new Set();

/** Calls the listener with the token whenever the API answers 401 to it. Returns an unsubscribe function. */
export function onSessionRejected(listener) {
  sessionRejectedListeners.add(listener);
  return () => sessionRejectedListeners.delete(listener);
}

function buildUrl(path) {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return `${API_BASE_URL}${path}`;
}

function normalizeToken(token) {
  if (!token) {
    return null;
  }

  const raw = typeof token === 'string'
    ? token
    : typeof token === 'object' && token !== null && typeof token.token === 'string'
      ? token.token
      : null;

  if (!raw) {
    return null;
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return null;
  }

  return trimmed.startsWith('Bearer ') ? trimmed.slice(7).trim() : trimmed;
}

function readStoredSessionToken() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return null;
  }

  try {
    const raw = window.localStorage.getItem(AUTH_SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }

    const parsed = JSON.parse(raw);
    return normalizeToken(parsed?.token);
  } catch {
    return null;
  }
}

async function parseResponseBody(response) {
  const contentType = response.headers.get('content-type') ?? '';
  if (!contentType.includes('application/json')) {
    return null;
  }

  try {
    return await response.json();
  } catch {
    return null;
  }
}

export async function httpRequest(path, options = {}) {
  const { method = 'GET', body, token, headers = {} } = options;
  const requestHeaders = { ...headers };

  const hasTokenOption = Object.prototype.hasOwnProperty.call(options, 'token');
  const resolvedToken = normalizeToken(token) ?? (hasTokenOption ? readStoredSessionToken() : null);
  if (resolvedToken) {
    requestHeaders.Authorization = `Bearer ${resolvedToken}`;
  }

  if (body !== undefined && body !== null) {
    requestHeaders['Content-Type'] = 'application/json';
  }

  let response;
  try {
    response = await fetch(buildUrl(path), {
      method,
      headers: requestHeaders,
      body: body !== undefined && body !== null ? JSON.stringify(body) : undefined,
    });
  } catch (error) {
    throw new Error('Network request failed');
  }

  const payload = await parseResponseBody(response);

  if (!response.ok) {
    if (response.status === 401 && resolvedToken) {
      sessionRejectedListeners.forEach((listener) => listener(resolvedToken));
    }
    const message = payload?.message ?? payload?.error ?? `Request failed with status ${response.status}`;
    throw new HttpError(response.status, message, payload);
  }

  return payload;
}

export { API_BASE_URL };
