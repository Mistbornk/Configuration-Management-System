import { Card, Badge } from '../ui/index.js';
import { badgeVariant } from '../../lib/badgeVariant.js';
import { Layers, FileSearch, Database, FolderTree, PanelRightOpen, GitCompare } from 'lucide-react';
import { TYPE_META } from './helpers.js';

export function ScopeToken({ icon: Icon, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 font-medium text-slate-700">
      <Icon size={11} className="text-slate-400" />
      {value}
    </span>
  );
}

export function SearchResultCard({ record, selected, diffRole, onViewFile, onToggleDiffSelection }) {
  const meta = TYPE_META[record.type] ?? TYPE_META.Templates;
  const Icon = meta.icon;
  const canOpen = record.type === 'Templates' || record.type === 'Projects';
  const canDiff = record.type === 'Templates' || record.type === 'Projects';
  const openLabel = record.type === 'Templates' ? 'Open Template' : 'View';

  return (
    <Card
      className={`p-4 hover:border-indigo-200 hover:shadow-md transition-all bg-white ${
        selected || diffRole ? 'border-indigo-300 ring-2 ring-indigo-100' : ''
      }`}
    >
      <div className="flex items-start gap-3">
        <div className="w-9 h-9 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0">
          <Icon size={17} className="text-slate-500" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap">
            <Badge variant={meta.variant}>{record.type}</Badge>
            {record.status ? <Badge variant={badgeVariant(record.status)}>{record.status}</Badge> : null}
          </div>
          <h3 className="mt-2 text-sm font-bold text-slate-900 truncate">{record.title}</h3>
          <p className="mt-1 text-sm text-slate-600 line-clamp-2">{record.description}</p>
          <div className="mt-3 flex flex-wrap gap-2 text-[11px] text-slate-500">
            {record.templateType?.name ? <ScopeToken icon={Layers} value={record.templateType.name} /> : null}
            {record.format ? <ScopeToken icon={FileSearch} value={String(record.format).toUpperCase()} /> : null}
            {record.keysCount != null ? <ScopeToken icon={Layers} value={`${record.keysCount} keys`} /> : null}
            {record.templateRefsCount != null ? <ScopeToken icon={Layers} value={`${record.templateRefsCount} templates`} /> : null}
            {record.scopeCount != null ? <ScopeToken icon={Database} value={`${record.scopeCount} scopes`} /> : null}
            {record.project ? <ScopeToken icon={FolderTree} value={record.project} /> : null}
            {record.site ? <ScopeToken icon={Database} value={record.site} /> : null}
            {record.env ? <ScopeToken icon={Layers} value={record.env} /> : null}
          </div>
          {canOpen ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                onClick={() => onViewFile(record)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                  selected
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <PanelRightOpen size={13} />
                {selected ? 'Viewing' : openLabel}
              </button>
              {canDiff ? (
                <button
                  onClick={() => onToggleDiffSelection(record)}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                    diffRole
                      ? 'bg-indigo-600 text-white border-indigo-600'
                      : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                  }`}
                >
                  <GitCompare size={13} />
                  {diffRole ? `${diffRole} selected` : 'Select for diff'}
                </button>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
    </Card>
  );
}
