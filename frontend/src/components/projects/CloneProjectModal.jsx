import { useState, useMemo, useEffect } from 'react';
import { fetchProjectScopeConfig } from '../../api/projects.js';
import { motion, AnimatePresence } from 'framer-motion';
import { Sparkles, X } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { Badge } from '../ui/index.js';
import { compareText, sortEnvironmentNames, getLoadedScopeSections, templateTypeKey, getFactoryScopes } from './helpers.js';
import { CloneSelectGroup, CloneOption, CloneBaseScopeSummary, CloneTemplateSourceCard } from './CloneSourcePicker.jsx';
import { ProjectTemplateViewModal } from './ProjectTemplateViewModal.jsx';

export function CloneProjectModal({
  projects,
  initialProjectName,
  initialSiteName,
  initialEnvName,
  token,
  onClose,
  onSelect,
  onClone,
}) {
  const [targetCode, setTargetCode] = useState('');
  const [targetName, setTargetName] = useState('');
  const [cloning, setCloning] = useState(false);
  const [cloneError, setCloneError] = useState(null);
  const [projectName, setProjectName] = useState(initialProjectName ?? projects[0]?.name ?? null);
  const [viewingTemplate, setViewingTemplate] = useState(null);
  const [sectionsByScopeId, setSectionsByScopeId] = useState({});
  const [loadingScopeIds, setLoadingScopeIds] = useState(() => new Set());
  const [sectionLoadErrors, setSectionLoadErrors] = useState({});
  const [templateSourceScopes, setTemplateSourceScopes] = useState({});
  const [excludedTemplateTypes, setExcludedTemplateTypes] = useState(() => new Set());
  const selectedProject = projects.find((project) => project.name === projectName) ?? projects[0] ?? null;
  const factoryScopes = useMemo(
    () => (selectedProject?.scopes ?? []).filter((item) => item.siteName && item.environmentName),
    [selectedProject],
  );
  const factoryNames = useMemo(
    () => Array.from(new Set(factoryScopes.map((item) => item.siteName))).sort(compareText),
    [factoryScopes],
  );
  const [siteName, setSiteName] = useState(initialSiteName ?? factoryNames[0] ?? null);
  const envNames = useMemo(
    () => sortEnvironmentNames(Array.from(new Set(
      factoryScopes
        .filter((item) => !siteName || item.siteName === siteName)
        .map((item) => item.environmentName),
    ))),
    [factoryScopes, siteName],
  );
  const [environmentName, setEnvironmentName] = useState(initialEnvName ?? envNames[0] ?? null);
  const selectedScope = factoryScopes.find(
    (item) => item.siteName === siteName && item.environmentName === environmentName,
  ) ?? null;
  const sections = getLoadedScopeSections(selectedScope, sectionsByScopeId);
  const selectedScopeLoading = selectedScope?.id ? loadingScopeIds.has(selectedScope.id) : false;
  const selectedScopeError = selectedScope?.id ? sectionLoadErrors[selectedScope.id] : null;

  const loadScopeSections = (project, scope) => {
    if (!project?.id || !scope?.id || sectionsByScopeId[scope.id] || scope.sections?.length || loadingScopeIds.has(scope.id)) {
      return;
    }

    setLoadingScopeIds((current) => new Set([...current, scope.id]));
    setSectionLoadErrors((current) => ({ ...current, [scope.id]: null }));

    fetchProjectScopeConfig(project.id, scope.id, token)
      .then((config) => {
        setSectionsByScopeId((current) => ({ ...current, [scope.id]: config.sections ?? [] }));
      })
      .catch((loadError) => {
        setSectionLoadErrors((current) => ({
          ...current,
          [scope.id]: loadError.message ?? 'Failed to load scope config.',
        }));
      })
      .finally(() => {
        setLoadingScopeIds((current) => {
          const next = new Set(current);
          next.delete(scope.id);
          return next;
        });
      });
  };

  useEffect(() => {
    if (selectedProject && selectedScope) {
      loadScopeSections(selectedProject, selectedScope);
    }
  }, [selectedProject?.id, selectedScope?.id]);

  const effectiveSections = useMemo(() => {
    if (!selectedScope) return [];

    return sections
      .filter((section) => !excludedTemplateTypes.has(templateTypeKey(section)))
      .map((section) => {
      const key = templateTypeKey(section);
      const sourceSelection = templateSourceScopes[key];
      const sourceProject = projects.find((project) => project.name === sourceSelection?.projectName)
        ?? selectedProject;
      const sourceScopes = getFactoryScopes(sourceProject);
      const sourceScope = sourceScopes.find((item) => (
        item.siteName === sourceSelection?.siteName && item.environmentName === sourceSelection?.environmentName
      )) ?? selectedScope;
      const sourceSections = getLoadedScopeSections(sourceScope, sectionsByScopeId);
      const sourceSection = sourceSections.find((candidate) => (
        templateTypeKey(candidate) === key
      ));
      const sourceLoaded = Boolean(sectionsByScopeId[sourceScope?.id] || sourceScope?.sections?.length);
      const sourceLoading = sourceScope?.id ? loadingScopeIds.has(sourceScope.id) : false;
      const sourceMissing = Boolean(sourceSelection && sourceLoaded && !sourceSection);

      return {
        ...(sourceSection ?? section),
        cloneSource: {
          projectName: sourceProject?.name ?? selectedProject?.name,
          scopeId: sourceScope.id,
          siteName: sourceScope.siteName,
          environmentName: sourceScope.environmentName,
          mixed: sourceScope.id !== selectedScope.id || sourceProject?.name !== selectedProject?.name,
          loading: sourceLoading,
          missing: sourceMissing,
        },
      };
    });
  }, [excludedTemplateTypes, loadingScopeIds, projects, sections, sectionsByScopeId, selectedProject, selectedScope, templateSourceScopes]);
  const mixedTemplateCount = effectiveSections.filter((section) => section.cloneSource?.mixed).length;
  const unresolvedTemplateCount = effectiveSections.filter((section) => section.cloneSource?.loading || section.cloneSource?.missing).length;
  const canSubmit = Boolean(selectedScope && effectiveSections.length > 0 && unresolvedTemplateCount === 0);

  useEffect(() => {
    if (!selectedProject) return;
    const nextSite = factoryNames.includes(siteName) ? siteName : factoryNames[0] ?? null;
    if (nextSite !== siteName) {
      setSiteName(nextSite);
      setEnvironmentName(null);
    }
  }, [factoryNames, selectedProject, siteName]);

  useEffect(() => {
    const nextEnv = envNames.includes(environmentName) ? environmentName : envNames[0] ?? null;
    if (nextEnv !== environmentName) {
      setEnvironmentName(nextEnv);
    }
  }, [envNames, environmentName]);

  const selectProject = (nextProjectName) => {
    setProjectName(nextProjectName);
    setSiteName(null);
    setEnvironmentName(null);
    setTemplateSourceScopes({});
    setExcludedTemplateTypes(new Set());
  };

  const selectBaseFactory = (nextSiteName) => {
    setSiteName(nextSiteName);
    setEnvironmentName(null);
    setTemplateSourceScopes({});
    setExcludedTemplateTypes(new Set());
  };

  const selectBaseEnvironment = (nextEnvironmentName) => {
    setEnvironmentName(nextEnvironmentName);
    setTemplateSourceScopes({});
    setExcludedTemplateTypes(new Set());
  };

  const updateTemplateSource = (section, nextProjectName, nextSiteName, nextEnvName) => {
    const nextProject = projects.find((project) => project.name === nextProjectName) ?? selectedProject;
    const nextScopes = getFactoryScopes(nextProject);
    const nextScope = nextScopes.find((item) => (
      item.siteName === nextSiteName && item.environmentName === nextEnvName
    ));
    if (!nextScope) return;

    loadScopeSections(nextProject, nextScope);

    const key = templateTypeKey(section);
    setTemplateSourceScopes((current) => {
      const next = { ...current };
      if (nextScope.id === selectedScope?.id && nextProject?.name === selectedProject?.name) {
        delete next[key];
      } else {
        next[key] = {
          projectName: nextProject?.name,
          siteName: nextScope.siteName,
          environmentName: nextScope.environmentName,
          scopeId: nextScope.id,
        };
      }
      return next;
    });
  };

  const toggleTemplateType = (section) => {
    const key = templateTypeKey(section);
    setExcludedTemplateTypes((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const submit = () => {
    if (!selectedProject || !siteName || !environmentName || !canSubmit) return;
    onSelect({
      projectName: selectedProject.name,
      siteName,
      environmentName,
      scopeId: selectedScope?.id,
      sections: effectiveSections,
    });
  };

  const trimmedCode = targetCode.trim();
  const trimmedName = targetName.trim();
  const codeConflict = trimmedCode && projects.some((project) => project.code === trimmedCode);
  const nameConflict = trimmedName && projects.some((project) => project.name === trimmedName);
  const canClone = Boolean(
    onClone
      && selectedProject?.id
      && selectedScope?.id
      && trimmedCode
      && trimmedName
      && !codeConflict
      && !nameConflict
      && !cloning
      && canSubmit,
  );

  const cloneNow = async () => {
    if (!canClone) return;
    setCloneError(null);
    setCloning(true);
    try {
      const templateIds = effectiveSections
        .map((section) => section.templateId)
        .filter(Boolean);
      await onClone({
        sourceProjectId: selectedProject.id,
        sourceScopeId: selectedScope.id,
        siteName,
        environmentName,
        projectCode: trimmedCode,
        projectName: trimmedName,
        templateSelections: templateIds,
      });
    } catch (err) {
      setCloneError(err?.message ?? 'Failed to clone project.');
    } finally {
      setCloning(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
      />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[5vh] mx-auto w-[min(1120px,94vw)] max-h-[90vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
              <Sparkles size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900">Clone Project Source</h3>
              <p className="text-xs text-slate-500 truncate">
                Choose a project, factory, and environment to inspect the final config source.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] overflow-hidden">
          <div className={`border-r border-slate-100 p-5 overflow-y-auto space-y-5 ${scrollbar.scrollbar}`}>
            <CloneSelectGroup title="Project">
              {projects.map((project) => (
                <CloneOption
                  key={project.name}
                  active={selectedProject?.name === project.name}
                  title={project.name}
                  description={project.summary}
                  onClick={() => selectProject(project.name)}
                />
              ))}
            </CloneSelectGroup>

            <CloneSelectGroup title="Factory">
              {factoryNames.length === 0 ? (
                <p className="text-xs text-slate-400 px-2 py-3">No factories for this project.</p>
              ) : (
                factoryNames.map((factoryName) => (
                  <CloneOption
                    key={factoryName}
                    active={siteName === factoryName}
                    title={factoryName}
                    description={`${envNames.length || 4} environment options`}
                    onClick={() => selectBaseFactory(factoryName)}
                  />
                ))
              )}
            </CloneSelectGroup>

            <CloneSelectGroup title="Environment">
              {envNames.length === 0 ? (
                <p className="text-xs text-slate-400 px-2 py-3">Select a factory first.</p>
              ) : (
                envNames.map((envName) => (
                  <CloneOption
                    key={envName}
                    active={environmentName === envName}
                    title={envName}
                    description="Final config source"
                    onClick={() => selectBaseEnvironment(envName)}
                  />
                ))
              )}
            </CloneSelectGroup>
          </div>

          <div className={`overflow-y-auto p-6 bg-slate-50/50 ${scrollbar.scrollbar}`}>
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
                    Final Config Preview
                  </p>
                  <h4 className="mt-1 text-base font-bold text-slate-900">
                    {selectedProject?.name ?? 'Select project'} / {siteName ?? 'Factory'} / {environmentName ?? 'Environment'}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    Start from the base scope, then mix individual template sources when needed.
                  </p>
                </div>
                {selectedScope ? (
                  <div className="flex items-center gap-2">
                    {mixedTemplateCount ? <Badge variant="orange">{mixedTemplateCount} mixed</Badge> : null}
                    {unresolvedTemplateCount ? <Badge variant="red">{unresolvedTemplateCount} unresolved</Badge> : null}
                    <Badge variant="green">{effectiveSections.length} selected</Badge>
                  </div>
                ) : null}
              </div>

              <div className="p-5">
                {!selectedScope ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-slate-600">Select a complete source scope.</p>
                    <p className="mt-1 text-xs text-slate-400">Project, factory, and environment are required.</p>
                  </div>
                ) : selectedScopeLoading ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-slate-600">Loading source scope...</p>
                    <p className="mt-1 text-xs text-slate-400">Reading templates used by this factory and environment.</p>
                  </div>
                ) : selectedScopeError ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-rose-600">Could not load source scope.</p>
                    <p className="mt-1 text-xs text-slate-400">{selectedScopeError}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <CloneBaseScopeSummary
                      project={selectedProject}
                      scope={selectedScope}
                      sections={effectiveSections}
                      mixedTemplateCount={mixedTemplateCount}
                    />
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-sm font-bold text-slate-900">Template source mixing</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Each template type starts from the selected base scope. Turn types on or off, then choose a Project, Factory, and Environment source per row.
                      </p>
                    </div>
                    {selectedScopeLoading && sections.length === 0 ? (
                      <p className="px-2 py-6 text-xs text-slate-400 text-center">Loading templates...</p>
                    ) : null}
                    {sections.map((section) => (
                      <CloneTemplateSourceCard
                        key={`${section.templateId}-${section.priority}`}
                        section={section}
                        projects={projects}
                        sourceSelection={templateSourceScopes[templateTypeKey(section)]}
                        selected={!(excludedTemplateTypes.has(templateTypeKey(section)))}
                        effectiveSection={effectiveSections.find((item) => templateTypeKey(item) === templateTypeKey(section))}
                        baseSource={{
                          projectName: selectedProject?.name,
                          siteName,
                          environmentName,
                        }}
                        onSourceChange={updateTemplateSource}
                        onToggle={() => toggleTemplateType(section)}
                        onViewTemplate={setViewingTemplate}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {onClone ? (
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex flex-col gap-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">New project</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={targetCode}
                onChange={(event) => setTargetCode(event.target.value)}
                placeholder="New project code (e.g. ai-agent-clone)"
                className={`px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  codeConflict
                    ? 'border-rose-300 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:ring-indigo-500/20'
                }`}
              />
              <input
                value={targetName}
                onChange={(event) => setTargetName(event.target.value)}
                placeholder="New project name"
                className={`px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  nameConflict
                    ? 'border-rose-300 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:ring-indigo-500/20'
                }`}
              />
            </div>
            {codeConflict ? (
              <p className="text-[11px] text-rose-600">Project code "{trimmedCode}" already exists.</p>
            ) : null}
            {nameConflict ? (
              <p className="text-[11px] text-rose-600">A project named "{trimmedName}" already exists.</p>
            ) : null}
            {cloneError ? (
              <p className="text-[11px] text-rose-600">{cloneError}</p>
            ) : null}
          </div>
        ) : null}

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {onClone
              ? 'Clone copies factory and environment scopes from the source project. Selected template types can use their configured source scopes.'
              : 'Clone creation will use selected template types and their configured source scopes.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              disabled={cloning}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            {onClone ? (
              <button
                onClick={cloneNow}
                disabled={!canClone}
                className={`px-4 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2 ${
                  canClone
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-slate-300 cursor-not-allowed'
                }`}
              >
                <Sparkles size={14} /> {cloning ? 'Cloning...' : 'Clone Project'}
              </button>
            ) : null}
            <button
              onClick={submit}
              disabled={!canSubmit || cloning}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                onClone
                  ? canSubmit && !cloning
                    ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    : 'border border-slate-200 bg-white text-slate-400 cursor-not-allowed'
                  : canSubmit
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'bg-slate-300 text-white cursor-not-allowed'
              }`}
            >
              {onClone ? 'Preview only' : 'Select Clone Source'}
            </button>
          </div>
        </div>
      </motion.div>
      <AnimatePresence>
        {viewingTemplate ? (
          <ProjectTemplateViewModal
            template={viewingTemplate}
            onClose={() => setViewingTemplate(null)}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}
