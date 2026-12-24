import { useState, useCallback, useEffect, useMemo } from 'react';
import { fetchSessions, fetchSessionDetail, activitySummary, restoreSession } from '../api/versions.js';
import { SectionHeader, Card } from '../components/ui/index.js';
import { ActivitySummaryLine, FilterRow, Timeline } from '../components/versions/VersionTimeline.jsx';
import { Inspector } from '../components/versions/VersionInspector.jsx';

export function Versions({ onNavigate, token, setNotification, canRestore = false, onRollbackComplete }) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [sessions, setSessions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedId, setSelectedId] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [restorePending, setRestorePending] = useState(null);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await fetchSessions(token);
      items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
      setSessions(items);
      setSelectedId((current) =>
        current && items.some((s) => s.id === current) ? current : items[0]?.id ?? null,
      );
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadSessions();
  }, [loadSessions]);

  useEffect(() => {
    if (!selectedId) {
      setSelectedDetail(null);
      return undefined;
    }

    let cancelled = false;
    setDetailLoading(true);
    fetchSessionDetail(selectedId, token)
      .then((detail) => {
        if (!cancelled) setSelectedDetail(detail);
      })
      .catch((err) => {
        if (!cancelled) {
          setSelectedDetail(null);
          setNotification?.(`Failed to load change details: ${err.message}`);
        }
      })
      .finally(() => {
        if (!cancelled) setDetailLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [selectedId, token, setNotification]);

  const summary = useMemo(() => activitySummary(sessions, 24), [sessions]);

  const filteredSessions = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sessions.filter((s) => {
      if (typeFilter !== 'all' && s.type !== typeFilter) return false;
      if (!q) return true;
      const hay = [s.title, s.actor.name, s.crId ?? '', ...(s.scopeLabels ?? [])]
        .join(' ')
        .toLowerCase();
      return hay.includes(q);
    });
  }, [query, typeFilter, sessions]);

  const handleRestore = useCallback(
    async (sessionId, target) => {
      setRestorePending(target);
      try {
        const result = await restoreSession(sessionId, target, null, token);
        let refreshFailed = false;
        try {
          await onRollbackComplete?.();
        } catch (refreshError) {
          refreshFailed = true;
          setNotification?.(`Version restored, but related data failed to refresh: ${refreshError.message}`);
        }
        if (!refreshFailed) {
          setNotification?.(
            result?.changed === false
              ? result.message ?? 'Already matches selected version'
              : 'Version restored successfully',
          );
        }
        await loadSessions();
        const detail = await fetchSessionDetail(sessionId, token);
        setSelectedDetail(detail);
      } catch (err) {
        setNotification?.(`Restore failed: ${err.message}`);
      } finally {
        setRestorePending(null);
      }
    },
    [token, loadSessions, setNotification, onRollbackComplete],
  );

  const openDetails = useCallback((id) => {
    if (id !== selectedId) {
      setSelectedDetail(null);
      setSelectedId(id);
    }
    setDetailsOpen(true);
  }, [selectedId]);

  if (loading) {
    return (
      <div className="space-y-5">
        <SectionHeader
          title="Versions / Audit"
          description="Every config change — click a row to see the diff and roll back."
        />
        <Card className="p-8 text-center text-sm text-slate-500">
          Loading change history...
        </Card>
      </div>
    );
  }

  if (error) {
    return (
      <div className="space-y-5">
        <SectionHeader
          title="Versions / Audit"
          description="Every config change — click a row to see the diff and roll back."
        />
        <Card className="p-8 text-center text-sm text-rose-600">
          Failed to load change history: {error}
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <SectionHeader
        title="Versions / Audit"
        description="Every config change — click a row to see the diff and roll back."
      />

      <ActivitySummaryLine counts={summary.counts} withinHours={summary.withinHours} />

      <FilterRow
        query={query}
        setQuery={setQuery}
        typeFilter={typeFilter}
        setTypeFilter={setTypeFilter}
        resultCount={filteredSessions.length}
      />

      <div className="mx-auto max-w-5xl">
        <Timeline
          sessions={filteredSessions}
          selectedId={selectedId}
          onSelect={openDetails}
          detailsOpen={detailsOpen}
          onToggleDetails={() => setDetailsOpen((o) => !o)}
        />
      </div>

      {detailsOpen ? (
        <Inspector
          session={selectedDetail}
          detailLoading={detailLoading}
          onNavigate={onNavigate}
          onClose={() => setDetailsOpen(false)}
          onRestore={handleRestore}
          restorePending={restorePending}
          canRestore={canRestore}
        />
      ) : null}
    </div>
  );
}
