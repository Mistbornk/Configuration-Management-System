import { Card, Badge } from '../ui/index.js';
import { Layers, ChevronRight, Edit3, Trash2 } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';

export function ProjectSelectionPlaceholder({
  project,
  selectedSiteName,
  selectedEnvName,
  pickerLevel,
  projectCount,
  factoryCount,
  envCount,
}) {
  const steps = [
    {
      label: 'Project',
      value: project?.name ?? `${projectCount} available`,
      done: Boolean(project),
      active: pickerLevel === 'project',
    },
    {
      label: 'Factory',
      value: selectedSiteName ?? (project ? `${factoryCount} available` : 'Waiting for project'),
      done: Boolean(selectedSiteName),
      active: pickerLevel === 'factory',
    },
    {
      label: 'Environment',
      value: selectedEnvName ?? (project && selectedSiteName
        ? `${envCount} available`
        : 'Waiting for factory'),
      done: Boolean(selectedEnvName),
      active: pickerLevel === 'env',
    },
  ];

  return (
    <Card className="min-h-[560px] overflow-hidden">
      <div className="h-full min-h-[560px] flex flex-col">
        <div className="px-6 py-5 border-b border-slate-100">
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
            Project Scope Builder
          </p>
          <h3 className="mt-2 text-xl font-bold text-slate-900">Choose a scope to inspect</h3>
          <p className="mt-1 text-sm text-slate-500">
            Select a project, then factory, then environment. The final scope will show the templates used on the right.
          </p>
        </div>

        <div className="flex-1 p-6 grid place-items-center">
          <div className="w-full max-w-2xl space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {steps.map((step, index) => (
                <div
                  key={step.label}
                  className={`rounded-xl border p-4 ${
                    step.active
                      ? 'border-indigo-200 bg-indigo-50'
                      : step.done
                      ? 'border-emerald-200 bg-emerald-50'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                      Step {index + 1}
                    </span>
                    <span
                      className={`w-2.5 h-2.5 rounded-full ${
                        step.done ? 'bg-emerald-500' : step.active ? 'bg-indigo-500' : 'bg-slate-300'
                      }`}
                    />
                  </div>
                  <p className="mt-3 text-sm font-bold text-slate-900">{step.label}</p>
                  <p className="mt-1 text-xs text-slate-500 truncate">{step.value}</p>
                </div>
              ))}
            </div>

            <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-5">
              <div className="flex items-start gap-3">
                <div className="mt-0.5 p-2 rounded-lg bg-white border border-slate-200 text-indigo-600">
                  <Layers size={18} />
                </div>
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Templates Used will appear after scope selection</h4>
                  <p className="mt-1 text-sm text-slate-500">
                    This panel is reserved for the final selected scope, so the user always sees one project, one factory, and one environment at a time.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function ProjectPickerList({
  level,
  projects,
  loading,
  error,
  selectedProject,
  factoryNames,
  envNames,
  selectedSiteName,
  selectedEnvName,
  onSelectProject,
  onSelectFactory,
  onSelectEnv,
  canManageProject = false,
  onRequestEditProject,
  onRequestEditTemplates,
  onRequestDeleteProject,
  factoryScopes = [],
  scopeMutating = false,
  onRequestDeleteScope,
}) {
  if (level === 'project') {
    const showRowActions = canManageProject && (onRequestEditProject || onRequestEditTemplates || onRequestDeleteProject);
    return (
      <div className="divide-y divide-slate-100">
        {loading ? (
          <p className="px-5 py-8 text-sm text-slate-400 text-center">Loading projects...</p>
        ) : null}
        {!loading && error ? (
          <p className="px-5 py-8 text-sm text-rose-500 text-center">{error}</p>
        ) : null}
        {!loading && !error && projects.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-400 text-center">No projects yet.</p>
        ) : null}
        {projects.map((project) => {
          const active = selectedProject?.name === project.name;
          const projectId = project.id ?? null;
          const canMutate = Boolean(projectId);
          return (
            <div
              key={project.name}
              className={`group relative px-5 py-4 hover:bg-slate-50 transition-colors ${
                active ? 'bg-indigo-50' : ''
              }`}
            >
              <button
                onClick={() => onSelectProject(project)}
                className="w-full text-left"
              >
                <div className="flex items-center justify-between">
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-slate-900 truncate">{project.name}</p>
                    <p className="text-xs text-slate-500 mt-1 truncate">{project.owner}</p>
                  </div>
                  <ChevronRight size={16} className="text-slate-300 shrink-0" />
                </div>
                <p className="text-xs text-slate-400 mt-2">{project.summary}</p>
              </button>
              {showRowActions && canMutate ? (
                <div className="mt-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity">
                  {onRequestEditProject ? (
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        onRequestEditProject(project);
                      }}
                      title="Edit name and code"
                      className="p-1.5 rounded-md text-slate-500 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200"
                    >
                      <Edit3 size={14} />
                    </button>
                  ) : null}
                  {onRequestEditTemplates ? (
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        onRequestEditTemplates(project);
                      }}
                      title="Change template selection"
                      className="p-1.5 rounded-md text-slate-500 hover:bg-white hover:text-indigo-600 border border-transparent hover:border-slate-200"
                    >
                      <Layers size={14} />
                    </button>
                  ) : null}
                  {onRequestDeleteProject ? (
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        onRequestDeleteProject(project);
                      }}
                      title="Delete project"
                      className="p-1.5 rounded-md text-slate-500 hover:bg-white hover:text-rose-600 border border-transparent hover:border-rose-200"
                    >
                      <Trash2 size={14} />
                    </button>
                  ) : null}
                </div>
              ) : null}
            </div>
          );
        })}
      </div>
    );
  }

  if (level === 'factory') {
    return (
      <div className={`max-h-[640px] overflow-y-auto divide-y divide-slate-100 ${scrollbar.scrollbar}`}>
        {factoryNames.length === 0 ? (
          <p className="px-5 py-8 text-sm text-slate-400 text-center">No factory scopes yet.</p>
        ) : (
          factoryNames.map((siteName) => {
            const active = selectedSiteName === siteName;
            return (
              <button
                key={siteName}
                onClick={() => onSelectFactory(siteName)}
                className={`w-full px-5 py-4 text-left transition-colors ${
                  active ? 'bg-indigo-50 text-indigo-900' : 'hover:bg-slate-50 text-slate-700'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-semibold">{siteName}</span>
                  <ChevronRight size={16} className="text-slate-300" />
                </div>
              </button>
            );
          })
        )}
      </div>
    );
  }

  return (
    <div className="p-3 space-y-2">
      {envNames.length === 0 ? (
        <p className="px-2 py-6 text-sm text-slate-400 text-center">No environments.</p>
      ) : (
        envNames.map((envName) => {
          const active = selectedEnvName === envName;
          const matchingScope = factoryScopes.find(
            (item) => item.siteName === selectedSiteName && item.environmentName === envName,
          );
          return (
            <div
              key={envName}
              className={`group relative w-full rounded-lg border ${
                active
                  ? 'bg-emerald-50 border-emerald-200'
                  : 'bg-white border-slate-100 hover:bg-slate-50'
              }`}
            >
              <button
                onClick={() => onSelectEnv(envName)}
                className={`w-full px-4 py-3 text-left ${
                  active ? 'text-emerald-900' : 'text-slate-600'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-bold">{envName}</span>
                  {active ? <Badge variant="green">Selected</Badge> : null}
                </div>
              </button>
              {onRequestDeleteScope && matchingScope?.id ? (
                <button
                  onClick={(event) => {
                    event.stopPropagation();
                    if (scopeMutating) return;
                    onRequestDeleteScope({
                      scopeId: matchingScope.id,
                      siteName: selectedSiteName,
                      envName,
                    });
                  }}
                  disabled={scopeMutating}
                  title="Remove this factory + environment scope"
                  className="absolute top-2 right-2 p-1.5 rounded-md text-slate-400 hover:bg-white hover:text-rose-600 border border-transparent hover:border-rose-200 opacity-0 group-hover:opacity-100 focus:opacity-100 transition-opacity disabled:opacity-40"
                >
                  <Trash2 size={14} />
                </button>
              ) : null}
            </div>
          );
        })
      )}
    </div>
  );
}
