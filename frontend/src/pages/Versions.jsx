import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  FolderTree,
  GitPullRequest,
  Layers,
  Search,
  Shield,
  ShieldAlert,
  Undo2,
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import {
  activitySummary,
  fetchSessionDetail,
  fetchSessions,
  restoreSession,
} from '../api/versions.js';
import { PAGES } from '../data/navigation.js';

const TYPE_META = {
  cr: {
    plainLabel: 'Approved change',
    icon: GitPullRequest,
    tone: 'indigo',
    badge: 'blue',
    oneLine: 'Went through the change-request approval flow.',
  },
  direct: {
    plainLabel: 'Direct edit',
    icon: ShieldAlert,
    tone: 'rose',
    badge: 'red',
    oneLine: 'Someone edited the value without filing a change request.',
  },
  rollback: {
    plainLabel: 'Rollback',
    icon: Undo2,
    tone: 'amber',
    badge: 'orange',
    oneLine: 'Reverted a previous change.',
  },
  system: {
    plainLabel: 'Automated',
    icon: Shield,
    tone: 'emerald',
    badge: 'green',
    oneLine: 'Scheduled or bot-triggered (e.g. secret rotation).',
  },
};

const TYPE_FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'cr', label: 'Approved' },
  { id: 'direct', label: 'Direct edit' },
  { id: 'rollback', label: 'Rollback' },
  { id: 'system', label: 'Automated' },
];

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

function ActivitySummaryLine({ counts, withinHours }) {
  if (counts.total === 0) {
    return (
      <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-500">
        No changes in the last {withinHours}h.
      </div>
    );
  }

  const chips = [
    counts.cr > 0 && { k: 'cr', n: counts.cr, label: 'approved', tone: 'text-blue-700' },
    counts.direct > 0 && {
      k: 'direct',
      n: counts.direct,
      label: 'direct',
      tone: 'text-rose-700',
    },
    counts.rollback > 0 && {
      k: 'rb',
      n: counts.rollback,
      label: 'rollback',
      tone: 'text-amber-700',
    },
    counts.system > 0 && {
      k: 'sys',
      n: counts.system,
      label: 'auto',
      tone: 'text-emerald-700',
    },
    counts.pending > 0 && {
      k: 'pend',
      n: counts.pending,
      label: 'pending',
      tone: 'text-amber-700',
    },
  ].filter(Boolean);

  return (
    <div className="flex items-center gap-3 px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs">
      <Clock size={13} className="text-slate-400 shrink-0" />
      <span className="text-slate-500">Last {withinHours}h</span>
      <span className="font-semibold text-slate-900">{counts.total}</span>
      <div className="flex items-center gap-2 flex-wrap">
        {chips.map((c) => (
          <span key={c.k} className={c.tone}>
            <b>{c.n}</b> {c.label}
          </span>
        ))}
      </div>
    </div>
  );
}

function FilterRow({ query, setQuery, typeFilter, setTypeFilter, resultCount }) {
  return (
    <Card className="p-3 bg-slate-50/50">
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative w-full sm:w-80 shrink-0">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            type="text"
            placeholder="Search a person, key, project, or CR..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 bg-white"
          />
        </div>
        <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white border border-slate-200">
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.id}
              onClick={() => setTypeFilter(f.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${typeFilter === f.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-500 hover:text-slate-700'
                }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <span className="text-[11px] text-slate-400 ml-auto">
          {resultCount} row{resultCount === 1 ? '' : 's'}
        </span>
      </div>
    </Card>
  );
}

function Timeline({ sessions, selectedId, onSelect, detailsOpen, onToggleDetails }) {
  if (sessions.length === 0) {
    return (
      <Card className="p-8 text-center text-sm text-slate-500">
        No changes match these filters.
      </Card>
    );
  }

  return (
    <Card className="p-3">
      <div className="px-2 pt-1 pb-2 flex items-center justify-between">
        <p className="text-[11px] font-bold text-slate-600 uppercase tracking-widest">
          Change history
        </p>
        <button
          onClick={onToggleDetails}
          className="text-[10px] text-slate-400 hover:text-indigo-600 transition-colors"
        >
          {detailsOpen ? 'Hide details →' : '← Show details'}
        </button>
      </div>
      <div className="relative">
        <div className="absolute left-5 top-4 bottom-4 w-px bg-slate-200" />
        <div className="space-y-1">
          {sessions.map((s, idx) => (
            <TimelineRow
              key={s.id}
              session={s}
              selected={s.id === selectedId}
              onSelect={() => onSelect(s.id)}
              showDateHeader={
                idx === 0 || s.time.slice(0, 10) !== sessions[idx - 1].time.slice(0, 10)
              }
            />
          ))}
        </div>
      </div>
    </Card>
  );
}

function TimelineRow({ session, selected, onSelect, showDateHeader }) {
  const meta = TYPE_META[session.type];
  const Icon = meta.icon;
  const [datePart, timePart] = session.time.split(' ');
  const scopeLabels = session.scopeLabels ?? [];
  const scopeText =
    scopeLabels.length === 0
      ? 'no scopes'
      : scopeLabels.length === 1
        ? scopeLabels[0]
        : `${scopeLabels.length} different scopes`;

  return (
    <>
      {showDateHeader ? (
        <div className="pl-12 pt-3 pb-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {datePart}
          </p>
        </div>
      ) : null}
      <button
        onClick={onSelect}
        className={`w-full text-left flex gap-3 px-2 py-2.5 rounded-lg border transition-all focus:outline-none focus:ring-2 focus:ring-indigo-500/20 ${selected
          ? 'bg-indigo-50 border-indigo-200 shadow-sm ring-1 ring-indigo-100'
          : 'border-transparent hover:border-indigo-200 hover:bg-indigo-50/40 hover:shadow-sm'
          }`}
      >
        <div className="relative shrink-0">
          <div
            className={`w-7 h-7 rounded-full flex items-center justify-center border-2 bg-white ${{
              indigo: 'border-indigo-300 text-indigo-600',
              rose: 'border-rose-300 text-rose-600',
              amber: 'border-amber-300 text-amber-600',
              emerald: 'border-emerald-300 text-emerald-600',
            }[meta.tone]
              }`}
          >
            <Icon size={13} />
          </div>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-[11px] font-mono text-slate-500">{timePart}</span>
            <Badge variant={meta.badge}>{meta.plainLabel}</Badge>
            {session.templateDeleted ? (
              <Badge variant="red">Template deleted</Badge>
            ) : null}
            {session.status === 'pending' ? (
              <Badge variant="amber">Not yet deployed</Badge>
            ) : null}
            {session.stillApplied === false && session.status === 'deployed' ? (
              <Badge variant="neutral">Overwritten since</Badge>
            ) : null}
          </div>
          <p className="text-sm font-semibold text-slate-900 mt-1 truncate">
            {session.title}
          </p>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            by <span className="font-medium text-slate-700">{session.actor.name}</span>
            <span className="text-slate-300"> · </span>
            {session.changeCount} key{session.changeCount === 1 ? '' : 's'} changed on{' '}
            <span className="text-slate-600">{scopeText}</span>
          </p>
        </div>
        <ChevronRight
          size={14}
          className={`mt-1 shrink-0 ${selected ? 'text-indigo-500' : 'text-slate-300'}`}
        />
      </button>
    </>
  );
}

function Inspector({ session, detailLoading, onNavigate, onClose, onRestore, restorePending, canRestore }) {
  if (detailLoading && !session) {
    return (
      <>
        <button
          type="button"
          aria-label="Close change details"
          onClick={onClose}
          className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[80]"
        />
        <Card className="fixed inset-x-0 top-[10vh] mx-auto w-[min(920px,92vw)] max-h-[82vh] p-8 text-center text-sm text-slate-500 z-[90]">
          Loading change details...
        </Card>
      </>
    );
  }
  if (!session) return null;
  const meta = TYPE_META[session.type];

  return (
    <>
      <button
        type="button"
        aria-label="Close change details"
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[80]"
      />
      <Card className="fixed inset-x-0 top-[6vh] mx-auto w-[min(980px,92vw)] max-h-[88vh] overflow-hidden z-[90] flex flex-col">
        <div className="px-5 py-2.5 border-b border-slate-100 bg-indigo-50/40 flex items-center gap-2 shrink-0">
          <ChevronRight size={13} className="text-indigo-400" />
          <p className="text-[11px] font-bold text-indigo-700 uppercase tracking-widest">
            Selected change · details
          </p>
          <button
            onClick={onClose}
            title="Close details"
            className="ml-auto p-1 rounded-md text-indigo-400 hover:bg-indigo-100 hover:text-indigo-700 transition-colors"
          >
            <X size={14} />
          </button>
        </div>
        <div className="p-5 space-y-4 flex-1 overflow-y-auto">
          <StorySection session={session} meta={meta} />

          {session.type === 'direct' ? <DirectEditWarning session={session} /> : null}

          <Section label="Why">
            <WhyBlock session={session} onNavigate={onNavigate} />
          </Section>

          <Section
            label={`Changes (${session.changes.length})`}
          >
            <div className="relative">
              <div className="pointer-events-none absolute inset-y-0 left-1/2 z-10 w-0.5 -translate-x-1/2 bg-slate-200" />
              <div className="space-y-2">
                <ChangeVersionHeader session={session} />
                {session.changes.map((c, i) => (
                  <ChangeDiffCard key={`${c.key}-${i}`} change={c} />
                ))}
              </div>
            </div>
          </Section>

          <Section label="Status">
            <LiveStatusBlock session={session} />
          </Section>
        </div>
        <div className="border-t border-slate-100 bg-white p-4 shrink-0">
          <ActionsBlock
            session={session}
            onNavigate={onNavigate}
            onRestore={onRestore}
            restorePending={restorePending}
            canRestore={canRestore}
          />
        </div>
      </Card>
    </>
  );
}

function ChangeVersionHeader({ session }) {
  if (!session.versionFrom && !session.versionTo) {
    return null;
  }

  return (
    <div className="grid grid-cols-2 overflow-hidden rounded-lg border border-slate-200 bg-white text-xs">
      <div className="px-3 py-2 flex items-center justify-between bg-rose-50/40 text-rose-900">
        <span className="font-bold uppercase tracking-widest opacity-70">Before</span>
        <span className="font-mono text-sm">
          {session.versionFrom ? `v${session.versionFrom}` : '-'}
        </span>
      </div>
      <div className="px-3 py-2 flex items-center justify-between bg-emerald-50/40 text-emerald-900 border-l border-slate-100">
        <span className="font-bold uppercase tracking-widest opacity-70">After</span>
        <span className="font-mono text-sm">
          {session.versionTo ? `v${session.versionTo}` : '-'}
        </span>
      </div>
    </div>
  );
}

function StorySection({ session, meta }) {
  const Icon = meta.icon;
  const scopes = new Set(
    session.changes.map((c) =>
      c.site && c.env ? `${c.project} / ${c.site} / ${c.env}` : c.project,
    ),
  );
  const scopeText = scopes.size === 1 ? [...scopes][0] : `${scopes.size} scopes`;

  return (
    <div className="flex items-start gap-3 pb-4 border-b border-slate-100">
      <div
        className={`p-2 rounded-lg shrink-0 ${{
          indigo: 'bg-indigo-600 text-white',
          rose: 'bg-rose-600 text-white',
          amber: 'bg-amber-600 text-white',
          emerald: 'bg-emerald-600 text-white',
        }[meta.tone]
          }`}
      >
        <Icon size={16} />
      </div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge variant={meta.badge}>{meta.plainLabel}</Badge>
          {session.templateDeleted ? (
            <Badge variant="red">Template deleted</Badge>
          ) : null}
          <span className="text-[11px] font-mono text-slate-400">{session.time}</span>
        </div>
        <p className="text-sm text-slate-800 leading-snug mt-1.5">
          <b>{session.actor.name}</b> changed{' '}
          <b>{session.changes.length}</b> key{session.changes.length === 1 ? '' : 's'} on{' '}
          <span className="text-slate-600">{scopeText}</span>.
        </p>
      </div>
    </div>
  );
}

function DirectEditWarning({ session }) {
  return (
    <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 flex gap-2 text-xs text-rose-900">
      <ShieldAlert className="text-rose-600 shrink-0 mt-0.5" size={13} />
      <p>
        <b>Skipped approval</b>
        {session.incidentRef ? (
          <>
            {' '}
            during <span className="font-mono">{session.incidentRef}</span>. File a
            retroactive CR.
          </>
        ) : (
          '. Review whether this was justified.'
        )}
      </p>
    </div>
  );
}

function Section({ label, children }) {
  return (
    <section>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1.5">
        {label}
      </p>
      {children}
    </section>
  );
}

function WhyBlock({ session, onNavigate }) {
  return (
    <div className="text-xs space-y-1.5">
      <p className="text-slate-700 leading-snug">{session.summary}</p>
      <div className="flex items-center gap-2 flex-wrap text-[11px]">
        {session.crId ? (
          <button
            onClick={() => onNavigate?.(PAGES.REQUESTS)}
            className="font-mono text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
          >
            <GitPullRequest size={11} />
            {session.crId}
            <ArrowRight size={10} />
          </button>
        ) : (
          <span className="text-rose-600 font-medium inline-flex items-center gap-1">
            <AlertTriangle size={11} /> No CR
          </span>
        )}
        {session.approvers.length > 0 ? (
          <>
            <span className="text-slate-300">·</span>
            <span className="text-slate-500">by {session.approvers.join(', ')}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

function LiveStatusBlock({ session }) {
  if (session.status === 'pending') {
    return (
      <StatusCard tone="amber" icon={Clock} text="Not yet deployed" />
    );
  }
  if (session.stillApplied === false) {
    const why = session.supersededBy
      ? `Overwritten by ${session.supersededBy}`
      : session.revertedBySessionId
        ? `Rolled back by ${session.revertedBySessionId}`
        : 'Overwritten since';
    return <StatusCard tone="slate" icon={AlertTriangle} text={`Not live — ${why}`} />;
  }
  return (
    <StatusCard
      tone="emerald"
      icon={CheckCircle2}
      text={`Live${session.deployedAt ? ` · deployed ${session.deployedAt}` : ''}`}
    />
  );
}

function StatusCard({ tone, icon: Icon, text }) {
  const toneClass = {
    emerald: 'bg-emerald-50 border-emerald-100 text-emerald-900',
    amber: 'bg-amber-50 border-amber-100 text-amber-900',
    slate: 'bg-slate-50 border-slate-200 text-slate-700',
  }[tone];
  return (
    <div className={`rounded-md border px-2.5 py-1.5 flex items-center gap-2 ${toneClass}`}>
      <Icon size={12} className="shrink-0" />
      <p className="text-xs font-medium">{text}</p>
    </div>
  );
}

function ActionsBlock({ session, onNavigate, onRestore, restorePending, canRestore }) {
  const cannotRestore = !canRestore || session.status === 'pending' || Boolean(restorePending);
  const staleWarn = session.stillApplied === false && session.status === 'deployed';
  const isTemplate = session.resourceKind === 'template';
  const isDeletedTemplate = isTemplate && session.templateDeleted;

  const beforeLabel = isDeletedTemplate
    ? 'Restore Template'
    : isTemplate && session.versionFrom
      ? `Restore v${session.versionFrom}`
      : 'Restore Before';
  const afterLabel = isTemplate && session.versionTo
    ? `Restore v${session.versionTo}`
    : 'Restore After';

  const restoreTip = cannotRestore
    ? restorePending
      ? 'Restore in progress'
      : !canRestore
        ? 'Writer or admin role is required'
        : 'Not deployed yet'
    : staleWarn
      ? 'Restores historical values'
      : '';

  return (
    <div className="pt-1 space-y-2">
      <div className={`grid gap-2 ${isDeletedTemplate ? 'grid-cols-1' : 'grid-cols-2'}`}>
        <button
          disabled={cannotRestore}
          title={restoreTip || (isDeletedTemplate ? 'Restore this template from deleted state' : 'Restore values from before this change')}
          onClick={() => onRestore?.(session.id, 'before')}
          className={`py-2 rounded-md text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${staleWarn && !cannotRestore
            ? 'bg-amber-600 text-white hover:bg-amber-700'
            : 'bg-indigo-600 text-white hover:bg-indigo-700'
            } disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          <Undo2 size={12} /> {restorePending === 'before' ? 'Restoring...' : beforeLabel}
        </button>
        {!isDeletedTemplate && (
          <button
            disabled={cannotRestore}
            title={restoreTip || 'Restore values from after this change'}
            onClick={() => onRestore?.(session.id, 'after')}
            className="py-2 rounded-md text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
          >
            <Undo2 size={12} /> {restorePending === 'after' ? 'Restoring...' : afterLabel}
          </button>
        )}
      </div>
      <button
        disabled={!session.crId}
        onClick={() => session.crId && onNavigate?.(PAGES.REQUESTS)}
        className="w-full py-2 rounded-md text-xs font-bold bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
      >
        <GitPullRequest size={12} /> Open CR
      </button>
    </div>
  );
}

function ChangeDiffCard({ change }) {
  const hasScope = change.site || change.env;
  const layerChanged = change.layerBefore !== change.layerAfter;

  return (
    <div className="rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-3 py-2 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Box size={12} className="text-slate-400 shrink-0" />
          <span className="font-mono text-xs font-bold text-slate-900 truncate">
            {change.key}
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[10px] text-slate-500">
          <FolderTree size={10} />
          <span className="font-medium">{change.project}</span>
          {hasScope ? (
            <>
              <span className="text-slate-300">/</span>
              <Database size={10} />
              <span>{change.site ?? 'any site'}</span>
              <span className="text-slate-300">/</span>
              <Layers size={10} />
              <span
                className={change.env === 'Production' ? 'text-emerald-700 font-semibold' : ''}
              >
                {change.env ?? 'any env'}
              </span>
            </>
          ) : (
            <span className="italic">template default (cascades to projects)</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2">
        <DiffCell
          value={change.before}
          tone="rose"
        />
        <DiffCell
          value={change.after}
          tone="emerald"
        />
      </div>

      {layerChanged || change.cascade ? (
        <div className="px-3 py-1 bg-amber-50/50 border-t border-amber-100 text-[10px] text-amber-800 flex items-center gap-1.5">
          <AlertTriangle size={10} />
          {layerChanged ? (
            <span>
              Layer: <b>{change.layerBefore}</b> → <b>{change.layerAfter}</b>
            </span>
          ) : (
            <span>{change.cascade}</span>
          )}
        </div>
      ) : null}
    </div>
  );
}

function DiffCell({ value, tone }) {
  const toneClass = {
    rose: 'bg-rose-50/40 text-rose-900',
    emerald: 'bg-emerald-50/40 text-emerald-900',
  }[tone];
  return (
    <div className={`px-3 py-2.5 ${toneClass}`}>
      <p className="font-mono text-xs break-all">{value || '—'}</p>
    </div>
  );
}
