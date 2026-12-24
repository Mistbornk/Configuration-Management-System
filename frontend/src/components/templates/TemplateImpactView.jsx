import { useState, useMemo, useEffect } from 'react';
import { Activity, AlertTriangle, ChevronRight } from 'lucide-react';
import { Badge } from '../ui/index.js';
import { badgeVariant } from '../../lib/badgeVariant.js';
import { groupImpactByProject } from './helpers.js';
import { TemplateMeta } from './TemplateMeta.jsx';

export function TemplateImpactView({ template, impact, loading, error, exact }) {
  const [expandedProjects, setExpandedProjects] = useState(() => new Set());
  const [expandedFactories, setExpandedFactories] = useState(() => new Set());
  const projectGroups = useMemo(() => groupImpactByProject(impact), [impact]);
  const impactedFileCount = impact.reduce((sum, item) => sum + item.environments.length, 0);
  const exactScopeCount = impact.reduce((sum, item) => sum + item.environments.length, 0);

  useEffect(() => {
    if (projectGroups.length === 1) {
      setExpandedProjects(new Set([projectGroups[0].key]));
      setExpandedFactories(new Set(projectGroups[0].factories.map((factory) => factory.key)));
    }
  }, [projectGroups]);

  const toggleProject = (key) => {
    setExpandedProjects((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const toggleFactory = (key) => {
    setExpandedFactories((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <TemplateMeta label="Impacted Files" value={impactedFileCount} />
        <TemplateMeta label="Scope Matches" value={exactScopeCount} />
        <TemplateMeta label="Template Type" value={template.templateType?.name} />
      </div>

      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <p className="text-sm font-bold text-slate-900">Where this template is used</p>
        <p className="mt-1 text-xs text-slate-500">
          Expand a project, then a factory/site, to see the exact environments that reference this template.
        </p>
      </div>

      {loading ? (
        <div className="rounded-xl border border-slate-200 bg-white p-8 text-center">
          <Activity size={24} className="mx-auto text-indigo-300 animate-pulse" />
          <p className="mt-3 text-sm font-bold text-slate-700">Loading impact...</p>
          <p className="mt-1 text-xs text-slate-500">Checking project, factory/site, and environment usage.</p>
        </div>
      ) : null}

      {!loading && error ? (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 flex gap-3">
          <AlertTriangle size={18} className="text-amber-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-bold text-amber-900">Could not load exact impacted files</p>
            <p className="mt-1 text-xs text-amber-800">{error}</p>
          </div>
        </div>
      ) : null}

      {!loading && impact.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-8 text-center">
          <Activity size={24} className="mx-auto text-slate-300" />
          <p className="mt-3 text-sm font-bold text-slate-700">No project usage found</p>
          <p className="mt-1 text-xs text-slate-500">
            This template is not currently referenced by project scope template selections.
          </p>
        </div>
      ) : null}

      {!loading && impact.length > 0 ? (
        <div className="space-y-3">
          {projectGroups.map((item) => (
            <ProjectImpactCard
              key={item.key}
              item={item}
              expanded={expandedProjects.has(item.key)}
              expandedFactories={expandedFactories}
              onToggle={() => toggleProject(item.key)}
              onToggleFactory={toggleFactory}
            />
          ))}
        </div>
      ) : null}

      {!exact && !loading ? (
        <div className="rounded-lg border border-blue-100 bg-blue-50 p-3">
          <p className="text-xs leading-relaxed text-blue-800">
            This is a fallback view from currently loaded project data. Exact factory/site and environment usage appears when the impact API is available.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export function ProjectImpactCard({ item, expanded, expandedFactories, onToggle, onToggleFactory }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <button
        type="button"
        onClick={onToggle}
        className="w-full p-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 text-left hover:bg-slate-50 transition-colors"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h4 className="font-bold text-slate-900">{item.projectName}</h4>
            <Badge variant="blue">{item.projectCode}</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {item.factories.length} factory/site group{item.factories.length === 1 ? '' : 's'} · {item.fileCount} impacted file{item.fileCount === 1 ? '' : 's'}
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold text-slate-500">
          <span>{expanded ? 'Hide factories' : 'Show factories'}</span>
          <ChevronRight size={16} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </div>
      </button>

      {expanded ? (
        <div className="bg-slate-50/50 divide-y divide-slate-100">
          {item.factories.map((factory) => (
            <FactoryImpactGroup
              key={factory.key}
              factory={factory}
              expanded={expandedFactories.has(factory.key)}
              onToggle={() => onToggleFactory(factory.key)}
            />
          ))}
        </div>
      ) : null}
    </section>
  );
}

export function FactoryImpactGroup({ factory, expanded, onToggle }) {
  return (
    <section>
      <button
        type="button"
        onClick={onToggle}
        className="w-full px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-left hover:bg-white transition-colors"
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-bold text-slate-800">{factory.siteName}</p>
            <Badge variant="indigo">{factory.siteCode ?? 'site'}</Badge>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            {factory.environments.length} environment{factory.environments.length === 1 ? '' : 's'} affected in this factory/site.
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs font-bold text-slate-500">
          <span>{expanded ? 'Hide env' : 'Show env'}</span>
          <ChevronRight size={15} className={`transition-transform ${expanded ? 'rotate-90' : ''}`} />
        </div>
      </button>

      {expanded ? (
        <div className="px-4 pb-3">
          <div className="rounded-lg border border-slate-200 bg-white divide-y divide-slate-100 overflow-hidden">
            {factory.environments.map((environment) => (
              <div key={environment.key} className="grid grid-cols-1 sm:grid-cols-[1fr_auto_auto_auto] gap-3 px-4 py-3 items-center">
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Environment</p>
                  <p className="mt-1 text-sm font-semibold text-slate-800">{environment.environmentName}</p>
                </div>
                <Badge variant={badgeVariant(environment.environmentName)}>{environment.environmentCode ?? 'env'}</Badge>
                {environment.overridden ? (
                  <Badge variant="orange">
                    {environment.overrideCount} override{environment.overrideCount === 1 ? '' : 's'}
                  </Badge>
                ) : (
                  <Badge variant="neutral">no override</Badge>
                )}
                <Badge variant="neutral">priority {environment.priority ?? '—'}</Badge>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </section>
  );
}
