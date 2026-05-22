import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.stubGlobal('fetch', vi.fn());

import { fetchConfigurations } from '../../src/api/configurations.js';

describe('configurations api', () => {
  beforeEach(() => {
    fetch.mockReset();
  });

  afterEach(() => {
    fetch.mockReset();
  });

  it('fetches configuration list from the backend endpoint', async () => {
    fetch.mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: async () => [{ id: 'config-1' }],
    });

    await expect(fetchConfigurations('config-token')).resolves.toEqual([{ id: 'config-1' }]);
    expect(fetch).toHaveBeenCalledWith('http://localhost:8080/api/configurations', {
      headers: {
        Accept: 'application/json',
        Authorization: 'Bearer config-token',
      },
    });
  });

  it('throws on non-success response', async () => {
    fetch.mockResolvedValue({
      ok: false,
      status: 500,
      statusText: 'Internal Server Error',
    });

    await expect(fetchConfigurations()).rejects.toThrow(
      'Request failed: 500 Internal Server Error',
    );
  });
});
