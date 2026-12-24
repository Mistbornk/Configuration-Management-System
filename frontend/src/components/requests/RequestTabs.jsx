import { FileStack, ArrowRight } from 'lucide-react';
import { PAGES } from '../../data/navigation.js';
import { formatTime } from './helpers.js';

export function SummaryTab({ detail, onNavigate }) {
  return (
    <div className="space-y-5">
      <div>
        <Label>Why</Label>
        <p className="text-sm text-slate-700 mt-1 whitespace-pre-wrap">
          {detail.reason || 'No description provided.'}
        </p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Target" value={detail.targetLabel} />
        <Field
          label="Reviewer"
          value={detail.approverName ?? (detail.status === 'pending' ? 'Awaiting review' : '—')}
        />
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Submitted by" value={detail.requesterName ?? 'unknown'} />
        <Field
          label="Reviewed"
          value={detail.reviewedAt ? formatTime(detail.reviewedAt) : '—'}
        />
      </div>
      <div>
        <Label>Proposed changes</Label>
        <p className="text-sm text-slate-700 mt-1 flex items-center gap-1.5">
          <FileStack size={14} className="text-slate-400" />
          {detail.diffs?.length ?? 0} key{(detail.diffs?.length ?? 0) === 1 ? '' : 's'} affected
        </p>
      </div>
      {detail.status === 'approved' && detail.sessionId ? (
        <button
          onClick={() => onNavigate?.(PAGES.VERSIONS)}
          className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 inline-flex items-center gap-1"
        >
          View in version history <ArrowRight size={12} />
        </button>
      ) : null}
    </div>
  );
}

export function DiffTab({ detail }) {
  if (!detail.diffs || detail.diffs.length === 0) {
    return (
      <p className="text-sm text-slate-400 text-center py-8">
        This change request has no net changes.
      </p>
    );
  }

  return (
    <div className="space-y-3">
      {detail.diffs.map((d) => (
        <div
          key={d.key}
          className="rounded-lg border border-slate-200 overflow-hidden font-mono text-xs"
        >
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
            {d.key}
          </div>
          <div className="flex bg-rose-50/50">
            <div className="w-8 bg-rose-100/50 px-2 py-2 text-rose-400 border-r border-rose-100 text-right">
              -
            </div>
            <div className="px-4 py-2 text-slate-500 line-through break-all">
              {d.beforeDeleted ? '(deleted)' : d.before ?? '—'}
            </div>
          </div>
          <div className="flex bg-emerald-50/50">
            <div className="w-8 bg-emerald-100/50 px-2 py-2 text-emerald-400 border-r border-emerald-100 text-right">
              +
            </div>
            <div className="px-4 py-2 text-slate-900 font-bold break-all">
              {d.afterDeleted ? '(removed)' : d.after ?? '—'}
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function Label({ children }) {
  return (
    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">
      {children}
    </label>
  );
}

export function Field({ label, value }) {
  return (
    <div>
      <Label>{label}</Label>
      <p className="text-sm text-slate-700 mt-1">{value}</p>
    </div>
  );
}
