import { useMemo, useState, useEffect } from 'react';
import { fetchProjectScopeConfig } from '../../api/projects.js';
import { Card, Badge } from '../ui/index.js';
import scrollbar from '../../styles/scrollbar.module.css';
import { buildScopeTemplateDiff } from './helpers.js';
import { ScopeTemplateOverview, ScopeComparePanel, ProjectConfigSection } from './ScopePanels.jsx';

export function TemplateUsagePanel({
  project,
  factoryScopes = [],
  selectedScope,
  scopeConfig,
  loading,
  error,
  token,
  onViewTemplate,
  canOverride = false,
  onCreateOverrideRequest,
}) {
  const compareCandidates = useMemo(
    () => factoryScopes.filter((scope) => scope.id !== selectedScope?.id),
    [factoryScopes, selectedScope?.id],
  );
  const defaultCompareScope = compareCandidates.find((scope) => (
    scope.siteName === selectedScope?.siteName && scope.environmentName !== selectedScope?.environmentName
  )) ?? compareCandidates[0] ?? null;
  const [compareScopeId, setCompareScopeId] = useState(defaultCompareScope?.id ?? '');
  const [compareConfig, setCompareConfig] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState(null);

  useEffect(() => {
    setCompareScopeId(defaultCompareScope?.id ?? '');
    setCompareConfig(null);
    setCompareError(null);
  }, [defaultCompareScope?.id, selectedScope?.id]);

  const compareScope = compareCandidates.find((scope) => scope.id === compareScopeId) ?? null;

  useEffect(() => {
    let cancelled = false;

    if (!project?.id || !compareScope?.id) {
      setCompareConfig(null);
      setCompareError(null);
      setCompareLoading(false);
      return () => {
        cancelled = true;
      };
    }

    if (compareScope.sections?.length) {
      setCompareConfig({
        projectId: project.id,
        projectName: project.name,
        scope: compareScope,
        sections: compareScope.sections,
      });
      setCompareError(null);
      setCompareLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setCompareConfig(null);
    setCompareError(null);
    setCompareLoading(true);
    fetchProjectScopeConfig(project.id, compareScope.id, token)
      .then((config) => {
        if (!cancelled) setCompareConfig(config);
      })
      .catch((loadError) => {
        if (!cancelled) setCompareError(loadError.message);
      })
      .finally(() => {
        if (!cancelled) setCompareLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [compareScope?.id, project?.id, project?.name, token]);

  const scopeDiffRows = useMemo(
    () => buildScopeTemplateDiff(scopeConfig?.sections ?? [], compareConfig?.sections ?? []),
    [scopeConfig?.sections, compareConfig?.sections],
  );

  return (
      <Card className="overflow-hidden min-h-[560px]">
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900">Templates Used</h3>
            <p className="text-xs text-slate-500 mt-1">
              {selectedScope
                ? `${project.name} / ${selectedScope.siteName} / ${selectedScope.environmentName}`
                : 'Select a factory and environment to view template usage.'}
            </p>
          </div>
          {selectedScope ? <Badge variant="green">{selectedScope.templateCount} templates</Badge> : null}
        </div>

        <div className={`max-h-[720px] overflow-y-auto p-5 ${scrollbar.scrollbar}`}>
          {loading ? (
            <p className="py-16 text-center text-sm text-slate-400">Loading scope config...</p>
          ) : null}

          {!loading && error ? (
            <div className="p-4 rounded-lg border border-rose-100 bg-rose-50 text-sm text-rose-600">
              {error}
            </div>
          ) : null}

          {!loading && !error && !selectedScope ? (
            <p className="py-16 text-center text-sm text-slate-400">No scope selected.</p>
          ) : null}

          {!loading && !error && selectedScope && scopeConfig?.sections?.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">
              This scope does not reference any templates yet.
            </p>
          ) : null}

          {!loading && !error && scopeConfig?.sections?.length ? (
            <div className="space-y-4">
              <ScopeTemplateOverview
                project={project}
                scope={selectedScope}
                sections={scopeConfig.sections}
              />
              {compareCandidates.length ? (
                <ScopeComparePanel
                  selectedScope={selectedScope}
                  compareScope={compareScope}
                  compareScopeId={compareScopeId}
                  compareCandidates={compareCandidates}
                  compareLoading={compareLoading}
                  compareError={compareError}
                  rows={scopeDiffRows}
                  onChangeCompareScope={setCompareScopeId}
                  onViewTemplate={onViewTemplate}
                />
              ) : null}
              {scopeConfig.sections.map((section) => (
                <ProjectConfigSection
                  key={`${section.templateId}-${section.priority}`}
                  section={section}
                  project={project}
                  scope={selectedScope}
                  onViewTemplate={onViewTemplate}
                  canOverride={canOverride}
                  onCreateOverrideRequest={onCreateOverrideRequest}
                />
              ))}
            </div>
          ) : null}
        </div>
      </Card>
  );
}
