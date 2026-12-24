import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../../src/lib/httpClient.js', () => ({ httpRequest: vi.fn() }));
import { httpRequest } from '../../src/lib/httpClient.js';
import { fetchCatalog, fetchCatalogPage } from '../../src/api/catalog.js';
beforeEach(() => vi.resetAllMocks());
it('loads all pages without truncating cross-project views', async () => {
  httpRequest.mockResolvedValueOnce({ items: [{ id: 1 }], nextPage: 1 })
    .mockResolvedValueOnce({ items: [{ id: 2 }], nextPage: null });
  expect(await fetchCatalog('projects', 'token')).toEqual([{ id: 1 }, { id: 2 }]);
  expect(httpRequest).toHaveBeenLastCalledWith('/api/catalog/projects?page=1&size=50&q=', expect.objectContaining({ token: 'token' }));
});
it('encodes server search and rejects pagination cycles and partial failure', async () => {
  httpRequest.mockResolvedValueOnce({ items: [], nextPage: null });
  await fetchCatalogPage('templates', 'token', { q: 'a&b' });
  expect(httpRequest.mock.calls[0][0]).toContain('q=a%26b');
  httpRequest.mockResolvedValueOnce({ items: [], nextPage: 0 });
  await expect(fetchCatalog('templates', 'token')).rejects.toThrow('pagination');
  httpRequest.mockRejectedValueOnce(new Error('Network failure'));
  await expect(fetchCatalog('templates', 'token')).rejects.toThrow('Network failure');
});
