import { Badge } from '../ui/index.js';
import { useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { scopeDiffToneClass, scopeDiffBadgeVariant, scopeDiffLabel } from './helpers.js';
import { OverrideValuesModal } from './OverrideValuesModal.jsx';

export function ScopeTemplateOverview({ project, scope, sections }) {
  const typeCount = new Set(sections.map((section) => section.templateType?.name).filter(Boolean)).size;
  const keyCount = sections.reduce((sum, section) => sum + (section.keyPaths?.length ?? section.keys?.length ?? 0), 0);

  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
            Selected Scope
          </p>
          <h4 className="mt-1 text-base font-bold text-slate-950">
            {project.name} / {scope.siteName} / {scope.environmentName}
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            This view shows which Template variants are referenced by the selected scope.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center shrink-0">
          <ScopeStat label="Types" value={typeCount} />
          <ScopeStat label="Files" value={sections.length} />
          <ScopeStat label="Keys" value={keyCount} />
        </div>
      </div>
    </div>
  );
}

export function ScopeStat({ label, value }) {
  return (
    <div className="min-w-16 rounded-lg bg-white border border-indigo-100 px-3 py-2">
      <p className="text-sm font-bold text-slate-900">{value}</p>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
    </div>
  );
}

export function ScopeComparePanel({
  selectedScope,
  compareScope,
  compareScopeId,
  compareCandidates,
  compareLoading,
  compareError,
  rows,
  onChangeCompareScope,
  onViewTemplate,
}) {
  const counts = rows.reduce((acc, row) => {
    acc[row.tone] = (acc[row.tone] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Scope Compare</p>
          <h4 className="mt-1 text-sm font-bold text-slate-900">
            Compare this Factory / Environment with another scope
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            Base: {selectedScope.siteName} / {selectedScope.environmentName}
          </p>
        </div>
        <label className="min-w-[280px]">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Compare with</span>
          <select
            value={compareScopeId}
            onChange={(event) => onChangeCompareScope(event.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {compareCandidates.map((scope) => (
              <option key={scope.id} value={scope.id}>
                {scope.siteName} / {scope.environmentName}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap gap-2">
        <Badge variant="green">{counts.same ?? 0} same</Badge>
        <Badge variant="orange">{counts.changed ?? 0} different</Badge>
        <Badge variant="red">{(counts.leftOnly ?? 0) + (counts.rightOnly ?? 0)} one-sided</Badge>
        {compareScope ? <Badge variant="blue">{compareScope.siteName} / {compareScope.environmentName}</Badge> : null}
      </div>

      {compareLoading ? (
        <p className="px-4 py-8 text-center text-sm text-slate-400">Loading compare scope...</p>
      ) : null}

      {!compareLoading && compareError ? (
        <p className="px-4 py-4 text-sm text-rose-600 bg-rose-50">{compareError}</p>
      ) : null}

      {!compareLoading && !compareError ? (
        <div className="divide-y divide-slate-100">
          {rows.map((row) => (
            <div key={row.key} className={`grid grid-cols-1 xl:grid-cols-[220px_1fr_1fr] ${scopeDiffToneClass(row.tone)}`}>
              <div className="px-4 py-3 border-b xl:border-b-0 xl:border-r border-slate-100">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Template Type</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{row.typeName}</p>
                <Badge variant={scopeDiffBadgeVariant(row.tone)}>{scopeDiffLabel(row.tone)}</Badge>
              </div>
              <ScopeDiffSide title="Base scope" section={row.left} onViewTemplate={onViewTemplate} />
              <ScopeDiffSide title="Compare scope" section={row.right} onViewTemplate={onViewTemplate} />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function ScopeDiffSide({ title, section, onViewTemplate }) {
  return (
    <div className="px-4 py-3 border-b xl:border-b-0 xl:border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
      {section ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm font-bold text-slate-900 break-words">{section.templateName}</p>
          <p className="text-xs text-slate-500">
            Priority {section.priority ?? '—'} / {String(section.format ?? '').toUpperCase()}
          </p>
          <button
            onClick={() => onViewTemplate(section)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
          >
            View
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-400">No template selected for this type.</p>
      )}
    </div>
  );
}

export function ProjectConfigSection({
  section,
  project,
  scope,
  onViewTemplate,
  canOverride = false,
  onCreateOverrideRequest,
}) {
  const keys = section.keys ?? (section.keyPaths ?? []).map((key) => ({ key, defaultValue: '' }));
  const previewKeys = keys.slice(0, 6);
  const remainingKeyCount = Math.max(keys.length - previewKeys.length, 0);
  const cloneSource = section.cloneSource;
  const [overrideOpen, setOverrideOpen] = useState(false);

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="p-4 flex flex-col gap-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{section.templateType?.name ?? 'Template'}</Badge>
              <Badge variant="neutral">{String(section.format ?? '').toUpperCase()}</Badge>
              <Badge variant="green">{section.status}</Badge>
            </div>
            <h4 className="mt-2 text-sm font-bold text-slate-900 break-words">{section.templateName}</h4>
            <p className="mt-1 text-xs text-slate-500">
              Priority {section.priority} / {keys.length} key{keys.length === 1 ? '' : 's'}
            </p>
            {cloneSource ? (
              <p className="mt-1 text-xs text-slate-500">
                Source: <span className="font-semibold text-slate-700">{cloneSource.siteName}</span> /{' '}
                <span className="font-semibold text-slate-700">{cloneSource.environmentName}</span>
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {cloneSource?.mixed ? <Badge variant="orange">Mixed source</Badge> : null}
            {onViewTemplate ? (
              <button
                onClick={() => onViewTemplate(section)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
              >
                View
              </button>
            ) : null}
            {canOverride && onCreateOverrideRequest ? (
              <button
                onClick={() => setOverrideOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-bold text-amber-700 hover:bg-amber-100 transition-colors"
              >
                Override values
              </button>
            ) : null}
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Template Source
            </span>
          </div>
        </div>

        {previewKeys.length ? (
          <div className="flex flex-wrap gap-2">
            {previewKeys.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
              >
                <span className="font-mono font-semibold text-slate-700">{item.key}</span>
                <span className={item.overridden ? 'font-semibold text-amber-700' : 'text-slate-400'}>
                  {item.effectiveValue ?? item.defaultValue}
                </span>
                {item.overridden ? <Badge variant="orange">override</Badge> : null}
              </span>
            ))}
            {remainingKeyCount ? (
              <span className="inline-flex items-center px-2.5 py-1.5 rounded-lg bg-slate-100 text-xs font-semibold text-slate-500">
                +{remainingKeyCount} more
              </span>
            ) : null}
          </div>
        ) : null}
      </div>

      <AnimatePresence>
        {overrideOpen ? (
          <OverrideValuesModal
            project={project}
            scope={scope}
            section={section}
            keys={keys}
            onClose={() => setOverrideOpen(false)}
            onSubmit={async (payload) => {
              await onCreateOverrideRequest(payload);
              setOverrideOpen(false);
            }}
          />
        ) : null}
      </AnimatePresence>
    </section>
  );
}
