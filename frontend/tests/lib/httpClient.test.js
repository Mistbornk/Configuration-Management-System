import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { API_BASE_URL, HttpError, httpRequest } from '../../src/lib/httpClient.js';

describe('httpRequest', () => {
  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('serializes JSON bodies and attaches bearer tokens', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ ok: true }),
    });

    await expect(
      httpRequest('/api/auth/login', {
        method: 'POST',
        token: 'test-token',
        body: { username: 'alice' },
      }),
    ).resolves.toEqual({ ok: true });

    expect(fetch).toHaveBeenCalledWith(`${API_BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer test-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ username: 'alice' }),
    });
  });

  it('returns null for non-json success responses', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 204,
      headers: new Headers({ 'content-type': 'text/plain' }),
      json: async () => {
        throw new Error('should not parse');
      },
    });

    await expect(httpRequest('/health')).resolves.toBeNull();
  });

  it('throws HttpError using backend message payload when request fails', async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 401,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ message: 'Unauthorized' }),
    });

    await expect(httpRequest('/api/auth/me')).rejects.toMatchObject({
      name: 'HttpError',
      status: 401,
      message: 'Unauthorized',
    });
  });

  it('throws HttpError using backend error payload when request fails', async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 500,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({ error: 'boom' }),
    });

    try {
      await httpRequest('/api/templates');
    } catch (error) {
      expect(error).toBeInstanceOf(HttpError);
      expect(error.status).toBe(500);
      expect(error.message).toBe('boom');
      expect(error.payload).toEqual({ error: 'boom' });
    }
  });

  it('converts fetch failures into a network request error', async () => {
    fetch.mockRejectedValue(new Error('socket closed'));

    await expect(httpRequest('/api/templates')).rejects.toThrow('Network request failed');
  });
});
