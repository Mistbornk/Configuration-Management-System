import { Check } from 'lucide-react';
import { Badge } from '../ui/index.js';
import { ScopeStat } from './ScopePanels.jsx';
import { getFactoryScopes, compareText, sortEnvironmentNames } from './helpers.js';

export function CloneBaseScopeSummary({ project, scope, sections, mixedTemplateCount }) {
  const typeCount = new Set(sections.map((section) => section.templateType?.name).filter(Boolean)).size;
  const keyCount = sections.reduce((sum, section) => sum + (section.keyPaths?.length ?? section.keys?.length ?? 0), 0);

  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50/70 p-4">
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
            Base Selected Scope
          </p>
          <h4 className="mt-1 text-base font-bold text-slate-950 break-words">
            {project.name} / {scope.siteName} / {scope.environmentName}
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            All template rows start from this scope unless you change their source.
          </p>
        </div>
        <div className="grid grid-cols-4 gap-2 text-center shrink-0">
          <ScopeStat label="Types" value={typeCount} />
          <ScopeStat label="Files" value={sections.length} />
          <ScopeStat label="Keys" value={keyCount} />
          <ScopeStat label="Mixed" value={mixedTemplateCount} />
        </div>
      </div>
    </div>
  );
}

export function CloneTemplateSourceCard({
  section,
  projects,
  sourceSelection,
  selected,
  effectiveSection,
  baseSource,
  onSourceChange,
  onToggle,
  onViewTemplate,
}) {
  const source = effectiveSection?.cloneSource;
  const sourceProjectName = sourceSelection?.projectName ?? source?.projectName ?? baseSource?.projectName ?? projects[0]?.name ?? '';
  const sourceProject = projects.find((project) => project.name === sourceProjectName) ?? projects[0] ?? null;
  const sourceFactoryScopes = getFactoryScopes(sourceProject);
  const factoryNames = Array.from(new Set(sourceFactoryScopes.map((scope) => scope.siteName))).sort(compareText);
  const sourceSiteName = sourceSelection?.siteName ?? source?.siteName ?? baseSource?.siteName ?? factoryNames[0] ?? '';
  const keys = (effectiveSection ?? section).keys ?? ((effectiveSection ?? section).keyPaths ?? []).map((key) => ({ key, defaultValue: '' }));
  const previewKeys = keys.slice(0, 6);
  const remainingKeyCount = Math.max(keys.length - previewKeys.length, 0);
  const envOptions = sortEnvironmentNames(Array.from(new Set(
    sourceFactoryScopes
      .filter((scope) => scope.siteName === sourceSiteName)
      .map((scope) => scope.environmentName),
  )));

  const handleProjectChange = (event) => {
    const nextProjectName = event.target.value;
    const nextProject = projects.find((project) => project.name === nextProjectName);
    const nextScopes = getFactoryScopes(nextProject);
    const nextSiteName = Array.from(new Set(nextScopes.map((scope) => scope.siteName))).sort(compareText)[0];
    const nextEnvName = sortEnvironmentNames(Array.from(new Set(
      nextScopes
        .filter((scope) => scope.siteName === nextSiteName)
        .map((scope) => scope.environmentName),
    )))[0];
    if (nextSiteName && nextEnvName) onSourceChange(section, nextProjectName, nextSiteName, nextEnvName);
  };

  const handleFactoryChange = (event) => {
    const nextSiteName = event.target.value;
    const nextEnvName = sortEnvironmentNames(Array.from(new Set(
      sourceFactoryScopes
        .filter((scope) => scope.siteName === nextSiteName)
        .map((scope) => scope.environmentName),
    )))[0];
    if (nextEnvName) onSourceChange(section, sourceProjectName, nextSiteName, nextEnvName);
  };

  const handleEnvChange = (event) => {
    onSourceChange(section, sourceProjectName, sourceSiteName, event.target.value);
  };

  return (
    <section className={`rounded-xl border overflow-hidden ${
      selected ? 'border-slate-200 bg-white' : 'border-slate-200 bg-slate-50 opacity-75'
    }`}>
      <div className="p-4 flex flex-col gap-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggle}
                className={`w-5 h-5 rounded border flex items-center justify-center transition-colors ${
                  selected
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'bg-white border-slate-300 text-transparent'
                }`}
                title={selected ? 'Exclude this template type from clone' : 'Include this template type in clone'}
              >
                <Check size={13} />
              </button>
              <Badge variant="blue">{section.templateType?.name ?? 'Template'}</Badge>
              <Badge variant="neutral">{String((effectiveSection ?? section).format ?? '').toUpperCase()}</Badge>
              {source?.mixed ? <Badge variant="orange">Mixed source</Badge> : <Badge variant="neutral">Base source</Badge>}
              {source?.loading ? <Badge variant="orange">Loading source</Badge> : null}
              {source?.missing ? <Badge variant="red">Missing type</Badge> : null}
              <button
                onClick={() => onViewTemplate(effectiveSection ?? section)}
                disabled={!selected}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
              >
                View
              </button>
            </div>
            <h4 className="mt-2 text-sm font-bold text-slate-900 break-words">{(effectiveSection ?? section).templateName}</h4>
            <p className="mt-1 text-xs text-slate-500">
              Source: <span className="font-semibold text-slate-700">{sourceProjectName}</span> /{' '}
              <span className="font-semibold text-slate-700">{sourceSiteName}</span> /{' '}
              <span className="font-semibold text-slate-700">{source?.environmentName ?? sourceSelection?.environmentName ?? baseSource?.environmentName}</span>
            </p>
            {source?.missing ? (
              <p className="mt-1 text-xs text-rose-600">
                This source scope does not contain a matching template type. Choose another source or exclude this type.
              </p>
            ) : null}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 min-w-[360px]">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Project
              <select
                value={sourceProjectName}
                onChange={handleProjectChange}
                disabled={!selected}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {projects.map((project) => (
                  <option key={project.name} value={project.name}>{project.name}</option>
                ))}
              </select>
            </label>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Factory
              <select
                value={sourceSiteName}
                onChange={handleFactoryChange}
                disabled={!selected}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {factoryNames.map((factoryName) => (
                  <option key={factoryName} value={factoryName}>{factoryName}</option>
                ))}
              </select>
            </label>
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Environment
              <select
                value={source?.environmentName ?? sourceSelection?.environmentName ?? baseSource?.environmentName ?? ''}
                onChange={handleEnvChange}
                disabled={!selected}
                className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:bg-slate-100 disabled:text-slate-400"
              >
                {envOptions.map((envName) => (
                  <option key={envName} value={envName}>{envName}</option>
                ))}
              </select>
            </label>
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
    </section>
  );
}

export function CloneSelectGroup({ title, children }) {
  return (
    <section>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{title}</p>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

export function CloneOption({ active, title, description, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors ${
        active
          ? 'border-indigo-200 bg-indigo-50 text-indigo-900'
          : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold truncate">{title}</p>
          {description ? <p className="mt-0.5 text-[11px] text-slate-400 truncate">{description}</p> : null}
        </div>
        {active ? <Badge variant="blue">Selected</Badge> : null}
      </div>
    </button>
  );
}
