import { Card, Badge } from '../ui/index.js';
import { PanelRightOpen, GitCompare, X } from 'lucide-react';
import { buildTemplateValueDiff, buildProjectTemplateDiff, projectDiffToneClass, projectDiffBadgeVariant, projectDiffLabel, diffToneClass } from './helpers.js';

export function ConfigDiffWorkbench({ left, right, onViewFile, onClear, onRemove }) {
  if (!left && !right) {
    return (
      <Card className="p-4 border-dashed bg-slate-50/60">
        <div className="flex flex-col md:flex-row md:items-center gap-3 text-sm text-slate-500">
          <PanelRightOpen size={17} className="text-slate-400" />
          <span>Select two same-type templates to compare values, or two projects to compare which templates they reference.</span>
        </div>
      </Card>
    );
  }

  const diffKind = left?.type === 'Projects' || right?.type === 'Projects' ? 'project' : 'template';
  const rows = left && right && diffKind === 'template' ? buildTemplateValueDiff(left, right) : [];
  const projectRows = left && right && diffKind === 'project' ? buildProjectTemplateDiff(left, right) : [];
  const title = diffKind === 'project' ? 'Project Template Diff' : 'Template Value Diff';
  const description = diffKind === 'project'
    ? 'Compare which template variants are referenced by each project.'
    : 'Compare two templates under the same type by key path and highlight value differences.';
  const emptyMessage = diffKind === 'project'
    ? 'Pick two projects to compare template references.'
    : 'Pick two templates from the same type to render the value diff.';

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GitCompare size={16} className="text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {description}
            </p>
          </div>
          <button
            onClick={onClear}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
          >
            Clear
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 border-b border-slate-100">
          <DiffSelectionHeader label="Left" record={left} onRemove={onRemove} />
          <DiffSelectionHeader label="Right" record={right} onRemove={onRemove} />
        </div>

        {left && right && diffKind === 'project' ? (
          <ProjectTemplateDiffTable rows={projectRows} onViewFile={onViewFile} />
        ) : null}

        {left && right && diffKind === 'template' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 font-mono text-xs">
            <DiffPane side="left" rows={rows} />
            <DiffPane side="right" rows={rows} />
          </div>
        ) : null}

        {!(left && right) ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {emptyMessage}
          </div>
        ) : null}
      </Card>
    </div>
  );
}

export function ProjectTemplateDiffTable({ rows, onViewFile }) {
  const counts = rows.reduce((acc, row) => {
    acc[row.tone] = (acc[row.tone] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <div className="px-4 py-3 border-b border-slate-100 bg-white flex flex-wrap gap-2">
        <Badge variant="green">{counts.same ?? 0} same</Badge>
        <Badge variant="orange">{counts.changed ?? 0} different</Badge>
        <Badge variant="red">{(counts.leftOnly ?? 0) + (counts.rightOnly ?? 0)} one-sided</Badge>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((row) => (
          <div key={row.key} className={`grid grid-cols-1 lg:grid-cols-[220px_1fr_1fr] ${projectDiffToneClass(row.tone)}`}>
            <div className="px-4 py-3 border-b lg:border-b-0 lg:border-r border-slate-100">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Template Type</p>
              <p className="mt-1 text-sm font-bold text-slate-900">{row.typeName}</p>
              <Badge variant={projectDiffBadgeVariant(row.tone)}>{projectDiffLabel(row.tone)}</Badge>
            </div>
            <ProjectDiffSide side="left" item={row.left} onViewFile={onViewFile} />
            <ProjectDiffSide side="right" item={row.right} onViewFile={onViewFile} />
          </div>
        ))}
      </div>
    </div>
  );
}

export function ProjectDiffSide({ side, item, onViewFile }) {
  return (
    <div className="px-4 py-3 border-b lg:border-b-0 lg:border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{side}</p>
      {item ? (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-slate-500">
            {item.scopeLabels.length} scope{item.scopeLabels.length === 1 ? '' : 's'}
            {item.format ? ` / ${String(item.format).toUpperCase()}` : ''}
          </p>
          <div className="space-y-1.5">
            {item.items.map((template) => (
              <div key={template.key} className="flex items-center justify-between gap-2 rounded-lg border border-white/70 bg-white/70 px-2.5 py-2">
                <p className="text-xs font-bold text-slate-900 break-words">{template.templateName}</p>
                {template.record ? (
                  <button
                    onClick={() => onViewFile(template.record)}
                    className="shrink-0 px-2 py-1 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
                  >
                    View
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-400">No template selected for this type.</p>
      )}
    </div>
  );
}

export function DiffSelectionHeader({ label, record, onRemove }) {
  return (
    <div className="px-4 py-3 border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      {record ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm font-bold text-slate-900 truncate">{record.title}</p>
            <p className="text-xs text-slate-500 truncate">
              {[record.templateType?.name, record.format, record.status, record.updatedAt].filter(Boolean).join(' / ')}
            </p>
          </div>
          <button
            onClick={() => onRemove(record)}
            className="p-1 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            title={`Remove ${label} selection`}
          >
            <X size={14} />
          </button>
        </div>
      ) : (
        <p className="text-sm text-slate-400">No file selected</p>
      )}
    </div>
  );
}

export function DiffPane({ side, rows }) {
  const hasKeyColumn = rows.some((row) => row.left.key || row.right.key);
  const gridClass = hasKeyColumn ? 'grid-cols-[minmax(140px,220px)_1fr]' : 'grid-cols-[56px_1fr]';

  return (
    <div className={side === 'left' ? 'border-r border-slate-100' : ''}>
      {rows.map((row, index) => {
        const line = side === 'left' ? row.left : row.right;
        return (
          <div
            key={`${side}-${index}-${line.key ?? line.number}`}
            className={`grid ${gridClass} min-h-8 border-b border-slate-100 ${diffToneClass(line.tone)}`}
          >
            <div className={`px-3 py-2 text-slate-400 bg-white/40 border-r border-slate-100 select-none ${
              hasKeyColumn ? 'text-left font-sans text-[11px] break-words' : 'text-right'
            }`}>
              {line.key ?? line.number ?? ''}
            </div>
            <pre className={`px-3 py-2 whitespace-pre-wrap break-words ${line.tone === 'same' ? 'text-emerald-900' : 'text-rose-900 font-bold'}`}>{line.text}</pre>
          </div>
        );
      })}
    </div>
  );
}
