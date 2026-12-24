export function CatalogControls({ label, catalog }) {
  return <section aria-label={`${label} catalog`} className="mb-4 rounded-lg border border-slate-200 bg-white p-3 space-y-2">
    <div className="flex flex-wrap items-center gap-3">
      <label className="text-sm flex-1">Search {label.toLowerCase()} by name
        <input aria-label={`Search ${label.toLowerCase()} on server`} value={catalog.query}
          onChange={event => catalog.setQuery(event.target.value)} className="ml-2 border rounded px-2 py-1" />
      </label>
      <span className="text-xs text-slate-500">{catalog.items.length} loaded{catalog.total !== null ? ` / ${catalog.total} matching` : ''}. Page statistics and local filters use loaded rows.</span>
      {catalog.nextPage !== null && <button disabled={catalog.loading || catalog.searching} onClick={catalog.loadMore}
        className="border rounded px-3 py-1 disabled:opacity-50">Load more {label.toLowerCase()}</button>}
      {catalog.loading || catalog.searching ? <span role="status">Loading {label.toLowerCase()}…</span> : null}
    </div>
    {catalog.error && <p role="alert" className="text-red-600">{catalog.error} <button onClick={catalog.nextPage === null ? catalog.reload : catalog.loadMore}>Retry</button></p>}
  </section>;
}
