const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8080';

export class HttpError extends Error {
  constructor(status, message, payload) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.payload = payload;
  }
}

function buildUrl(path) {
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }

  return `${API_BASE_URL}${path}`;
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

  if (token) {
    requestHeaders.Authorization = `Bearer ${token}`;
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
    const message = payload?.message ?? payload?.error ?? `Request failed with status ${response.status}`;
    throw new HttpError(response.status, message, payload);
  }

  return payload;
}

export { API_BASE_URL };
