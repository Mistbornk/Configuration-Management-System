import { Clock, Search, ChevronRight } from 'lucide-react';
import { Card, Badge } from '../ui/index.js';
import { TYPE_FILTERS } from './helpers.js';
import { TYPE_META } from './helpers.js';

export function ActivitySummaryLine({ counts, withinHours }) {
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

export function FilterRow({ query, setQuery, typeFilter, setTypeFilter, resultCount }) {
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

export function Timeline({ sessions, selectedId, onSelect, detailsOpen, onToggleDetails }) {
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

export function TimelineRow({ session, selected, onSelect, showDateHeader }) {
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
