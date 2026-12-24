import { useState, useCallback, useEffect, useMemo } from 'react';
import { fetchChangeRequests } from '../api/changeRequests.js';
import { SectionHeader, Card, Badge } from '../components/ui/index.js';
import { Search, ChevronRight } from 'lucide-react';
import { badgeVariant } from '../lib/badgeVariant.js';
import { AnimatePresence } from 'framer-motion';
import { applyFilter, formatTime } from '../components/requests/helpers.js';
import { RequestDrawer } from '../components/requests/RequestDrawer.jsx';

export const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Waiting for review' },
  { id: 'mine', label: 'Mine' },
  { id: 'closed', label: 'Closed' },
];

export function Requests({
  defaultFilter = 'all',
  token,
  currentUser,
  canReview = false,
  canComment = false,
  isAdmin = false,
  setNotification,
  onNavigate,
  onApplied,
}) {
  const [filter, setFilter] = useState(defaultFilter);
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const all = await fetchChangeRequests(token);
      all.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setRows(all);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  const currentUserId = currentUser?.id ?? null;

  const counts = useMemo(
    () => ({
      all: rows.length,
      pending: applyFilter(rows, 'pending', currentUserId).length,
      mine: applyFilter(rows, 'mine', currentUserId).length,
      closed: applyFilter(rows, 'closed', currentUserId).length,
    }),
    [rows, currentUserId],
  );

  const filtered = useMemo(() => {
    const base = applyFilter(rows, filter, currentUserId);
    const q = query.trim().toLowerCase();
    if (!q) return base;
    return base.filter((r) =>
      [r.title, r.requesterName, r.targetLabel, r.id].join(' ').toLowerCase().includes(q),
    );
  }, [rows, filter, currentUserId, query]);

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Requests"
        description="Change requests and approvals. Every config change is proposed here and only takes effect once approved."
      />

      <Card className="mb-4 p-1 flex flex-wrap gap-1 bg-slate-50/50 w-fit">
        {FILTERS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
              filter === tab.id
                ? 'bg-white shadow-sm text-slate-900'
                : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                filter === tab.id
                  ? 'bg-indigo-100 text-indigo-700'
                  : 'bg-slate-200 text-slate-500'
              }`}
            >
              {counts[tab.id]}
            </span>
          </button>
        ))}
      </Card>

      <Card className="mb-4 p-3 flex items-center gap-3 bg-slate-50/50">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="text"
            placeholder="Search by title, target, submitter..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        {loading ? (
          <div className="px-5 py-10 text-center text-sm text-slate-400">
            Loading change requests...
          </div>
        ) : error ? (
          <div className="px-5 py-10 text-center text-sm text-rose-600">
            Failed to load change requests: {error}
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
              <tr>
                <th className="px-5 py-3 font-semibold">Request</th>
                <th className="px-5 py-3 font-semibold">Target</th>
                <th className="px-5 py-3 font-semibold">Submitted</th>
                <th className="px-5 py-3 font-semibold">Kind</th>
                <th className="px-5 py-3 font-semibold">Status</th>
                <th className="px-5 py-3 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                    Nothing here. Try another filter.
                  </td>
                </tr>
              ) : (
                filtered.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedId(row.id)}
                    className="cursor-pointer hover:bg-indigo-50/30 transition-colors group"
                  >
                    <td className="px-5 py-4">
                      <div className="flex flex-col">
                        <span className="text-xs font-mono text-slate-400">
                          {row.id.slice(0, 8)}
                        </span>
                        <span className="font-semibold text-slate-900">{row.title}</span>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-xs text-slate-500">{row.targetLabel}</td>
                    <td className="px-5 py-4 text-xs text-slate-500">
                      <div>{row.requesterName ?? 'unknown'}</div>
                      <div className="text-slate-400">{formatTime(row.createdAt)}</div>
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={badgeVariant(row.targetKind)}>{row.targetKind}</Badge>
                    </td>
                    <td className="px-5 py-4">
                      <Badge variant={badgeVariant(row.status)}>{row.status}</Badge>
                    </td>
                    <td className="px-5 py-4 text-right">
                      <ChevronRight
                        size={16}
                        className="text-slate-300 group-hover:text-indigo-400 inline-block"
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        )}
      </Card>

      <AnimatePresence>
        {selectedId ? (
          <RequestDrawer
            requestId={selectedId}
            token={token}
            currentUserId={currentUserId}
            canReview={canReview}
            canComment={canComment}
            isAdmin={isAdmin}
            setNotification={setNotification}
            onNavigate={onNavigate}
            onClose={() => setSelectedId(null)}
            onChanged={loadList}
            onApplied={onApplied}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
