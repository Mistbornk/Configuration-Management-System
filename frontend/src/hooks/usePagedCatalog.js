import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchCatalogPage } from '../api/catalog.js';
import { normalizeProject } from '../api/projects.js';
import { normalizeTemplate } from '../api/templates.js';

const empty = { items: [], nextPage: null, total: null, loading: false, error: null };

export function usePagedCatalog(kind, token, enabled) {
  const [state, setState] = useState(empty);
  const [query, setQuery] = useState('');
  const [search, setSearch] = useState('');
  const [revision, setRevision] = useState(0);
  const generation = useRef(0);
  const pending = useRef(false);
  const normalize = kind === 'projects' ? normalizeProject : normalizeTemplate;

  useEffect(() => {
    const timer = setTimeout(() => setSearch(query.trim()), 250);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    const current = ++generation.current;
    pending.current = false;
    if (!enabled) return;
    setState({ ...empty, loading: true });
    fetchCatalogPage(kind, token, { size: 25, q: search }).then(result => {
      if (current !== generation.current) return;
      setState({ items: result.items.map(normalize), nextPage: result.nextPage ?? null,
        total: result.total ?? null, loading: false, error: null });
    }).catch(error => {
      if (current === generation.current) setState({ ...empty, error: error.message });
    });
    return () => { generation.current++; };
  }, [kind, token, enabled, search, revision, normalize]);

  const loadMore = useCallback(async () => {
    if (!enabled || state.nextPage === null || state.loading || pending.current) return;
    const current = generation.current;
    pending.current = true;
    setState(previous => ({ ...previous, loading: true, error: null }));
    try {
      const result = await fetchCatalogPage(kind, token, { page: state.nextPage, size: 25, q: search });
      if (current !== generation.current) return;
      setState(previous => ({ items: [...new Map([...previous.items, ...result.items.map(normalize)].map(item => [item.id, item])).values()],
        total: result.total ?? previous.total, nextPage: result.nextPage ?? null, loading: false, error: null }));
    } catch (error) {
      if (current === generation.current) setState(previous => ({ ...previous, loading: false, error: error.message }));
    } finally {
      if (current === generation.current) pending.current = false;
    }
  }, [enabled, state.nextPage, state.loading, kind, token, search, normalize]);

  const setItems = useCallback(update => setState(previous => {
    const items = typeof update === 'function' ? update(previous.items) : update;
    return { ...previous, items, total: previous.total === null ? null : Math.max(0, previous.total + items.length - previous.items.length) };
  }), []);
  const reload = useCallback(() => { setRevision(value => value + 1); }, []);
  return { ...state, query, setQuery, loadMore, setItems, reload, searching: query.trim() !== search };
}
