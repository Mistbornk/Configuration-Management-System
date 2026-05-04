import { useMemo, useState } from 'react';
import {
  Database,
  FileClock,
  FileSearch,
  FolderTree,
  GitCompare,
  GitPullRequest,
  Layers,
  PanelRightOpen,
  Search as SearchIcon,
  Settings2,
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { auditSessions } from '../data/audits.js';
import { changeRequestRows } from '../data/changeRequests.js';
import { templateRows } from '../data/templates.js';
import { badgeVariant } from '../lib/badgeVariant.js';

const SEARCH_MODES = {
  GLOBAL: 'global',
  SCOPED: 'scoped',
};

const TYPE_FILTERS = ['All', 'Configurations', 'Templates', 'Projects', 'Change Requests', 'Audit'];

const TYPE_META = {
  Configurations: { icon: Settings2, variant: 'indigo' },
  Templates: { icon: Layers, variant: 'blue' },
  Projects: { icon: FolderTree, variant: 'green' },
  'Change Requests': { icon: GitPullRequest, variant: 'orange' },
  Audit: { icon: FileClock, variant: 'purple' },
};

export function Search({
  scope,
  configs = [],
  configsLoading = false,
  configsError = null,
  projects = [],
  templates = templateRows,
}) {
  const [query, setQuery] = useState('');
  const [mode, setMode] = useState(SEARCH_MODES.GLOBAL);
  const [typeFilter, setTypeFilter] = useState('All');
  const [searchScope, setSearchScope] = useState(() => scope ?? getDefaultScope(projects));
  const [selectedFile, setSelectedFile] = useState(null);
  const [diffSelections, setDiffSelections] = useState([]);

  const records = useMemo(
    () => buildSearchRecords({ configs, projects, templates }),
    [configs, projects, templates],
  );
  const trimmedQuery = query.trim().toLowerCase();
  const activeProject = projects.find((project) => project.name === searchScope?.project) ?? projects[0];

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const matchesType = typeFilter === 'All' || record.type === typeFilter;
      const matchesQuery =
        trimmedQuery.length === 0 || record.searchText.includes(trimmedQuery);
      const matchesScope = mode === SEARCH_MODES.GLOBAL || isInScope(record, searchScope);

      return matchesType && matchesQuery && matchesScope;
    });
  }, [mode, records, searchScope, trimmedQuery, typeFilter]);

  const resultLabel = filteredRecords.length === 1 ? 'result' : 'results';
  const [leftConfig, rightConfig] = diffSelections;

  const toggleDiffSelection = (record) => {
    if (record.type !== 'Configurations') return;

    setDiffSelections((current) => {
      if (current.some((item) => item.id === record.id)) {
        return current.filter((item) => item.id !== record.id);
      }

      if (current.length >= 2) {
        return [current[1], record];
      }

      return [...current, record];
    });
  };

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Search"
        description="Search backend configurations, templates, projects, change requests, and audit history."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-4">
          <div className="relative">
            <SearchIcon className="absolute left-4 top-3.5 text-slate-400" size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="text"
              autoFocus
              placeholder="Search backend configs, templates, change requests, projects, raw content, or parsed content..."
              className="w-full pl-11 pr-4 py-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4">
            <div className="flex gap-2 flex-wrap">
              <ScopeModeButton
                active={mode === SEARCH_MODES.GLOBAL}
                icon={FileSearch}
                label="Global"
                onClick={() => setMode(SEARCH_MODES.GLOBAL)}
              />
              <ScopeModeButton
                active={mode === SEARCH_MODES.SCOPED}
                icon={FolderTree}
                label="Current scope"
                onClick={() => setMode(SEARCH_MODES.SCOPED)}
              />
            </div>
          </div>

          {mode === SEARCH_MODES.SCOPED ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 p-3 rounded-lg bg-slate-50 border border-slate-200">
              <ScopeSelect
                icon={FolderTree}
                label="Project"
                value={searchScope?.project ?? ''}
                options={projects.map((project) => project.name)}
                onChange={(projectName) => {
                  const nextProject = projects.find((project) => project.name === projectName);
                  setSearchScope({
                    project: projectName,
                    site: nextProject?.sites[0] ?? '',
                    env: nextProject?.environments[0] ?? '',
                  });
                }}
              />
              <ScopeSelect
                icon={Database}
                label="Site"
                value={searchScope?.site ?? ''}
                options={activeProject?.sites ?? []}
                onChange={(site) => setSearchScope((current) => ({ ...current, site }))}
              />
              <ScopeSelect
                icon={Layers}
                label="Environment"
                value={searchScope?.env ?? ''}
                options={activeProject?.environments ?? []}
                onChange={(env) => setSearchScope((current) => ({ ...current, env }))}
              />
            </div>
          ) : null}

          <div className="flex gap-2 flex-wrap">
            {TYPE_FILTERS.map((type) => (
              <button
                key={type}
                onClick={() => setTypeFilter(type)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                  typeFilter === type
                    ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {type}
              </button>
            ))}
          </div>
        </div>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          Showing <span className="font-semibold text-slate-800">{filteredRecords.length}</span> {resultLabel}
          {mode === SEARCH_MODES.SCOPED
            ? ` in ${searchScope?.project} / ${searchScope?.site} / ${searchScope?.env}`
            : ' globally'}.
        </p>
        {trimmedQuery ? (
          <button
            onClick={() => setQuery('')}
            className="text-xs font-semibold text-indigo-600 hover:text-indigo-700"
          >
            Clear query
          </button>
        ) : null}
      </div>

      {configsLoading ? (
        <Card className="p-4 text-sm text-slate-500">Loading backend configuration records...</Card>
      ) : null}

      {configsError ? (
        <Card className="p-4 text-sm text-rose-600 bg-rose-50 border-rose-100">{configsError}</Card>
      ) : null}

      <ConfigDiffWorkbench
        selectedFile={selectedFile}
        left={leftConfig}
        right={rightConfig}
        onCloseFile={() => setSelectedFile(null)}
        onClear={() => setDiffSelections([])}
        onRemove={(record) => {
          setDiffSelections((current) => current.filter((item) => item.id !== record.id));
        }}
      />

      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4">
        {filteredRecords.map((record) => (
          <SearchResultCard
            key={record.id}
            record={record}
            selected={selectedFile?.id === record.id}
            diffRole={getDiffRole(record, diffSelections)}
            onViewFile={setSelectedFile}
            onToggleDiffSelection={toggleDiffSelection}
          />
        ))}
      </div>

      {filteredRecords.length === 0 ? (
        <Card className="p-10 text-center">
          <SearchIcon size={24} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No matching records</p>
          <p className="text-xs text-slate-400 mt-1">Try global mode or remove a type filter.</p>
        </Card>
      ) : null}
    </div>
  );
}

function ScopeModeButton({ active, icon: Icon, label, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`px-3 py-2 rounded-lg border text-sm font-semibold flex items-center gap-2 transition-colors ${
        active
          ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
      }`}
    >
      <Icon size={15} />
      {label}
    </button>
  );
}

function ScopeSelect({ icon: Icon, label, value, options, onChange }) {
  return (
    <label className="block">
      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 mb-1.5">
        <Icon size={11} />
        {label}
      </span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
      >
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
          </option>
        ))}
      </select>
    </label>
  );
}

function ScopeToken({ icon: Icon, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 font-medium text-slate-700">
      <Icon size={11} className="text-slate-400" />
      {value}
    </span>
  );
}

function SearchResultCard({ record, selected, diffRole, onViewFile, onToggleDiffSelection }) {
  const meta = TYPE_META[record.type] ?? TYPE_META.Configurations;
  const Icon = meta.icon;
  const canOpen = record.type === 'Configurations' || record.type === 'Templates';
  const canDiff = record.type === 'Configurations';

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
            {record.format ? <ScopeToken icon={FileSearch} value={String(record.format).toUpperCase()} /> : null}
            {record.keysCount != null ? <ScopeToken icon={Layers} value={`${record.keysCount} keys`} /> : null}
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
                {selected ? 'Viewing' : 'View'}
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

function ConfigDiffWorkbench({ selectedFile, left, right, onCloseFile, onClear, onRemove }) {
  if (!selectedFile && !left && !right) {
    return (
      <Card className="p-4 border-dashed bg-slate-50/60">
        <div className="flex flex-col md:flex-row md:items-center gap-3 text-sm text-slate-500">
          <PanelRightOpen size={17} className="text-slate-400" />
          <span>Select a configuration or template to view its details, or select two configurations to compare them.</span>
        </div>
      </Card>
    );
  }

  const rows = left && right ? buildSideBySideDiff(left.diffContent, right.diffContent) : [];

  return (
    <div className="space-y-4">
      {selectedFile ? (
        <SelectedFileViewer record={selectedFile} onClose={onCloseFile} />
      ) : null}

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GitCompare size={16} className="text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900">Configuration Diff</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Select two backend configurations from the search results to compare raw content.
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

        {left && right ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 font-mono text-xs">
            <DiffPane side="left" rows={rows} />
            <DiffPane side="right" rows={rows} />
          </div>
        ) : (
          <div className="p-8 text-center text-sm text-slate-500">
            Pick two configurations to render the side-by-side diff.
          </div>
        )}
      </Card>
    </div>
  );
}

function SelectedFileViewer({ record, onClose }) {
  return (
    <Card className="overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <PanelRightOpen size={16} className="text-slate-500" />
            <h3 className="text-sm font-bold text-slate-900">Selected {record.type === 'Templates' ? 'Template' : 'Configuration'}</h3>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {record.title}
          </p>
        </div>
        <button
          onClick={onClose}
          className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          title="Close selected file"
        >
          <X size={15} />
        </button>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr]">
        <div className="p-4 border-b lg:border-b-0 lg:border-r border-slate-100 bg-white text-sm">
          <MetadataLine label="Type" value={record.type} />
          <MetadataLine label="Status" value={record.status} />
          <MetadataLine label="Format" value={record.format} />
          <MetadataLine label="Version" value={record.version ? `v${record.version}` : null} />
          {record.keysCount != null ? <MetadataLine label="Detected Keys" value={record.keysCount} /> : null}
          <MetadataLine label="Updated" value={record.updatedAt} />
          <MetadataLine label="Project" value={record.project} />
          <MetadataLine label="Site" value={record.site} />
          <MetadataLine label="Environment" value={record.env} />
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-2">
          <CodePanel title="Raw content" content={record.diffContent} dark />
          <CodePanel title="Parsed content" content={JSON.stringify(record.parsedContent ?? {}, null, 2)} />
        </div>
      </div>
      {record.keys?.length ? (
        <div className="px-4 py-4 border-t border-slate-100 bg-white">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
            Detected template keys
          </p>
          <div className="flex flex-wrap gap-2">
            {record.keys.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
              >
                <span className="font-mono font-semibold text-slate-700">{item.key}</span>
                <span className="text-slate-400">{item.defaultValue}</span>
              </span>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function CodePanel({ title, content, dark = false }) {
  const lines = String(content ?? '').split('\n');

  return (
    <div className={`font-mono text-xs overflow-x-auto ${dark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-700 xl:border-l border-slate-100'}`}>
      <div className={`px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-b ${
        dark ? 'text-slate-400 border-slate-800 bg-slate-900' : 'text-slate-400 border-slate-100 bg-slate-50'
      }`}>
        {title}
      </div>
      {lines.map((line, index) => (
        <div
          key={`${title}-${index}`}
          className={`grid grid-cols-[56px_1fr] min-h-8 border-b ${
            dark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className={`px-3 py-2 text-right select-none ${
            dark ? 'text-slate-500 bg-slate-900' : 'text-slate-400 bg-slate-50'
          }`}>
            {index + 1}
          </div>
          <pre className="px-3 py-2 whitespace-pre-wrap break-words">{line}</pre>
        </div>
      ))}
    </div>
  );
}

function MetadataLine({ label, value }) {
  return (
    <div className="mb-3 last:mb-0">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="mt-1 font-medium text-slate-700 break-words">{value}</p>
    </div>
  );
}

function DiffSelectionHeader({ label, record, onRemove }) {
  return (
    <div className="px-4 py-3 border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      {record ? (
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="font-mono text-sm font-bold text-slate-900 truncate">{record.title}</p>
            <p className="text-xs text-slate-500 truncate">
              {[record.format, record.status, record.updatedAt].filter(Boolean).join(' / ')}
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
        <p className="text-sm text-slate-400">No configuration selected</p>
      )}
    </div>
  );
}

function DiffPane({ side, rows }) {
  return (
    <div className={side === 'left' ? 'border-r border-slate-100' : ''}>
      {rows.map((row, index) => {
        const line = side === 'left' ? row.left : row.right;
        return (
          <div
            key={`${side}-${index}-${line.number}`}
            className={`grid grid-cols-[56px_1fr] min-h-8 border-b border-slate-100 ${diffToneClass(line.tone)}`}
          >
            <div className="px-3 py-2 text-right text-slate-400 bg-white/40 border-r border-slate-100 select-none">
              {line.number ?? ''}
            </div>
            <pre className="px-3 py-2 whitespace-pre-wrap break-words text-slate-700">{line.text}</pre>
          </div>
        );
      })}
    </div>
  );
}

function buildSearchRecords({ configs, projects, templates }) {
  const configRecords = configs.map((config) => ({
    id: `config-${config.id}`,
    type: 'Configurations',
    title: config.name,
    description: `${String(config.format ?? '').toUpperCase()} configuration v${config.version ?? 1}. Updated ${formatDateTime(config.updatedAt)}.`,
    status: config.status,
    format: config.format,
    version: config.version,
    updatedAt: formatDateTime(config.updatedAt),
    project: inferBackendProject(config),
    site: 'Global',
    env: inferBackendEnv(config),
    diffContent: config.rawContent ?? JSON.stringify(config.parsedContent ?? {}, null, 2),
    rawContent: config.rawContent,
    parsedContent: config.parsedContent,
  }));

  const templateRecords = templates.map((template) => ({
    id: `template-${template.id}`,
    type: 'Templates',
    title: template.name,
    description: `${String(template.format ?? '').toUpperCase()} SSOT fragment with ${template.keysCount ?? 0} detected keys. Updated ${formatDateTime(template.updatedAt)}.`,
    status: template.status,
    format: template.format,
    version: template.version,
    updatedAt: formatDateTime(template.updatedAt),
    keysCount: template.keysCount ?? 0,
    keys: template.keys ?? [],
    project: null,
    site: null,
    env: null,
    diffContent: template.rawContent ?? JSON.stringify(template.parsedContent ?? {}, null, 2),
    rawContent: template.rawContent,
    parsedContent: template.parsedContent,
  }));

  const projectRecords = projects.map((project) => ({
    id: `project-${project.name}`,
    type: 'Projects',
    title: project.name,
    description: `${project.summary}. Owner: ${project.owner}. Templates: ${project.templates.join(', ')}.`,
    status: project.owner,
    project: project.name,
    site: project.sites[0],
    env: project.environments[0],
  }));

  const requestRecords = changeRequestRows.map((request) => {
    const [project, site, env] = parseScope(request.scope);
    return {
      id: `request-${request.id}`,
      type: 'Change Requests',
      title: `${request.id} · ${request.title}`,
      description: `${request.summary} Linked configs: ${request.linkedConfigs.join(', ')}.`,
      status: request.status,
      project,
      site,
      env,
    };
  });

  const auditRecords = auditSessions.map((session) => {
    const firstChange = session.changes[0] ?? {};
    return {
      id: `audit-${session.id}`,
      type: 'Audit',
      title: `${session.id} · ${session.title}`,
      description: `${session.summary} Actor: ${session.actor.name}.`,
      status: session.status,
      project: firstChange.project,
      site: firstChange.site,
      env: firstChange.env,
    };
  });

  return [
    ...configRecords,
    ...templateRecords,
    ...projectRecords,
    ...requestRecords,
    ...auditRecords,
  ].map((record) => ({
    ...record,
    searchText: [
      record.type,
      record.title,
      record.description,
      record.status,
      record.project,
      record.site,
      record.env,
      record.format,
      record.rawContent,
      JSON.stringify(record.parsedContent ?? {}),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }));
}

function getDiffRole(record, selections) {
  const index = selections.findIndex((item) => item.id === record.id);
  if (index === 0) return 'Left';
  if (index === 1) return 'Right';
  return null;
}

function buildSideBySideDiff(leftContent, rightContent) {
  const leftLines = leftContent.split('\n');
  const rightLines = rightContent.split('\n');
  const maxLength = Math.max(leftLines.length, rightLines.length);

  return Array.from({ length: maxLength }, (_, index) => {
    const leftText = leftLines[index] ?? '';
    const rightText = rightLines[index] ?? '';
    const leftMissing = index >= leftLines.length;
    const rightMissing = index >= rightLines.length;
    const same = leftText === rightText;

    return {
      left: {
        number: leftMissing ? null : index + 1,
        text: leftText,
        tone: same ? 'same' : rightMissing ? 'removed' : 'changed',
      },
      right: {
        number: rightMissing ? null : index + 1,
        text: rightText,
        tone: same ? 'same' : leftMissing ? 'added' : 'changed',
      },
    };
  });
}

function diffToneClass(tone) {
  if (tone === 'removed') return 'bg-rose-50';
  if (tone === 'added') return 'bg-emerald-50';
  if (tone === 'changed') return 'bg-amber-50/70';
  return 'bg-white';
}

function isInScope(record, scope) {
  if (!scope) return true;

  const projectMatches = !record.project || record.project === scope.project;
  const siteMatches = !record.site || record.site === scope.site || record.site === 'Global' || scope.site === 'Global';
  const envMatches = !record.env || record.env === scope.env;

  return projectMatches && siteMatches && envMatches;
}

function getDefaultScope(projects) {
  const project = projects[0];
  if (!project) return null;

  return {
    project: project.name,
    site: project.sites[0] ?? '',
    env: project.environments[0] ?? '',
  };
}

function parseScope(scope) {
  const parts = scope.split('/').map((part) => part.trim());
  return [parts[0], parts[1], parts[2]];
}

function inferBackendProject(config) {
  const text = `${config.name} ${config.rawContent ?? ''}`.toLowerCase();
  if (text.includes('admin')) return 'Admin UI';
  if (text.includes('inventory')) return 'Inventory API';
  return 'Core API';
}

function inferBackendEnv(config) {
  const text = `${config.name} ${config.rawContent ?? ''}`.toLowerCase();
  if (text.includes('staging')) return 'Staging';
  if (text.includes('development') || text.includes('dev')) return 'Development';
  return 'Production';
}

function formatDateTime(value) {
  if (!value) return 'unknown time';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
