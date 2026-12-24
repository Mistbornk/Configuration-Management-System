import { httpRequest } from '../lib/httpClient.js';

export function fetchCatalogSummary(token) {
  return httpRequest('/api/catalog/summary', { method: 'GET', token });
}

export function fetchCatalogPage(kind, token, { page = 0, size = 50, q = '' } = {}) {
  if (!['projects', 'templates'].includes(kind)) throw new Error('Unknown catalog');
  const params = new URLSearchParams({ page: String(page), size: String(size), q });
  return httpRequest(`/api/catalog/${kind}?${params}`, {
    method: 'GET', token, headers: { Accept: 'application/json' },
  });
}

// Complete datasets are still needed by the dashboard and cross-project selectors.
// Bound each server request without silently truncating those views.
export async function fetchCatalog(kind, token) {
  const items = [];
  let page = 0;
  while (page !== null) {
    const result = await fetchCatalogPage(kind, token, { page });
    if (!Array.isArray(result.items)) throw new Error('Invalid catalog response');
    items.push(...result.items);
    if (result.nextPage != null && (!Number.isInteger(result.nextPage) || result.nextPage <= page)) {
      throw new Error('Invalid catalog pagination');
    }
    page = result.nextPage ?? null;
  }
  return items;
}
