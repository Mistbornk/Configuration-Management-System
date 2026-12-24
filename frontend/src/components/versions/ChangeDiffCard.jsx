import { Box, FolderTree, Database, Layers, AlertTriangle } from 'lucide-react';

export function ChangeDiffCard({ change }) {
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

export function DiffCell({ value, tone }) {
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
