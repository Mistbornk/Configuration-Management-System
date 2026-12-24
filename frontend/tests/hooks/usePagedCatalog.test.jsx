import { act, renderHook, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
vi.mock('../../src/api/catalog.js', () => ({ fetchCatalogPage: vi.fn() }));
import { fetchCatalogPage } from '../../src/api/catalog.js';
import { usePagedCatalog } from '../../src/hooks/usePagedCatalog.js';

const row = id => ({ id, projectName: id, projectCode: id, scopes: [], templates: [] });
beforeEach(() => vi.resetAllMocks());

it('does not fetch inactive pages and loads subsequent pages only on demand', async () => {
  fetchCatalogPage.mockResolvedValueOnce({ items: [row('a')], nextPage: 1, total: 2 })
    .mockResolvedValueOnce({ items: [row('b')], nextPage: null, total: 2 });
  const { result, rerender } = renderHook(({ enabled }) => usePagedCatalog('projects', 'token', enabled), { initialProps: { enabled: false } });
  expect(fetchCatalogPage).not.toHaveBeenCalled();
  rerender({ enabled: true });
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  expect(fetchCatalogPage).toHaveBeenCalledTimes(1);
  await act(async () => { await Promise.all([result.current.loadMore(), result.current.loadMore()]); });
  expect(fetchCatalogPage).toHaveBeenCalledTimes(2);
  expect(result.current.items.map(item => item.id)).toEqual(['a', 'b']);
  expect(result.current.nextPage).toBeNull();
});

it('keeps loaded rows on next-page failure and permits retry', async () => {
  fetchCatalogPage.mockResolvedValueOnce({ items: [row('a')], nextPage: 1, total: 2 })
    .mockRejectedValueOnce(new Error('Network failure'))
    .mockResolvedValueOnce({ items: [row('b')], nextPage: null, total: 2 });
  const { result } = renderHook(() => usePagedCatalog('projects', 'token', true));
  await waitFor(() => expect(result.current.items).toHaveLength(1));
  await act(async () => result.current.loadMore());
  expect(result.current.error).toBe('Network failure');
  expect(result.current.items).toHaveLength(1);
  await act(async () => result.current.loadMore());
  expect(result.current.error).toBeNull();
  expect(result.current.items).toHaveLength(2);
});

it('debounces server search, resets pagination, and ignores stale responses', async () => {
  let resolveOld;
  fetchCatalogPage.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve; }))
    .mockResolvedValueOnce({ items: [row('new')], nextPage: null, total: 1 });
  const { result } = renderHook(() => usePagedCatalog('projects', 'token', true));
  act(() => result.current.setQuery('new'));
  await waitFor(() => expect(result.current.items[0]?.id).toBe('new'));
  await act(async () => resolveOld({ items: [row('old')], nextPage: 1, total: 99 }));
  expect(result.current.items[0].id).toBe('new');
  expect(result.current.total).toBe(1);
  expect(fetchCatalogPage).toHaveBeenLastCalledWith('projects', 'token', { size: 25, q: 'new' });
});
