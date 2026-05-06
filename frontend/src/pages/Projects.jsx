import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Check,
  ChevronRight,
  Database,
  Edit3,
  FolderTree,
  Layers,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  Radar,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { configRows } from '../data/configs.js';
import { overridesAtScope } from '../lib/scope.js';
import scrollbar from '../styles/scrollbar.module.css';

function inheritedAtScope(project) {
  const keys = new Set();
  configRows.forEach((c) => {
    if (project.templates.includes(c.template)) keys.add(c.key);
  });
  return Array.from(keys);
}

const DEFAULT_ENVIRONMENTS = ['Development', 'Staging', 'Production'];

export function Projects({
  projects,
  setProjects,
  templates,
  setTemplates,
  setNotification,
  onOpenImpact,
  onProposeChange,
  canCreateProject = true,
  loading = false,
  error = null,
  onCreateProject,
  templateTypes = [],
}) {
  const [selectedProjectName, setSelectedProjectName] = useState(projects[0]?.name ?? null);
  const [showCreate, setShowCreate] = useState(false);
  const [scope, setScope] = useState(null);
  const [listCollapsed, setListCollapsed] = useState(false);

  const selectedProject =
    projects.find((p) => p.name === selectedProjectName) ?? projects[0] ?? null;

  const handleCreate = async (newProject) => {
    if (onCreateProject) {
      const created = await onCreateProject({
        projectCode: newProject.projectCode,
        projectName: newProject.name,
        templateSelections: newProject.templateIds,
      });
      setSelectedProjectName(created.name);
      setShowCreate(false);
      return;
    }

    setProjects([newProject, ...projects]);
    setSelectedProjectName(newProject.name);

    setTemplates(
      templates.map((t) =>
        newProject.templates.includes(t.name)
          ? {
              ...t,
              projects: t.projects.includes(newProject.name) ? t.projects : [...t.projects, newProject.name],
              usedBy: t.projects.includes(newProject.name) ? t.usedBy : t.usedBy + 1,
            }
          : t,
      ),
    );
    setShowCreate(false);
    setNotification?.(`Project "${newProject.name}" created with ${newProject.templates.length} template${newProject.templates.length === 1 ? '' : 's'}.`);
  };

  return (
    <div className="space-y-6 relative">
      <SectionHeader
        title="Projects / Scope"
        description="Inspect project-level, site-level, and environment-level configuration inheritance."
        actions={
          <button
            onClick={() => {
              if (!canCreateProject) return;
              setShowCreate(true);
            }}
            disabled={!canCreateProject}
            className={`px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-2 ${
              canCreateProject
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Plus size={16} /> Create Project
          </button>
        }
      />

      <div className="flex flex-col xl:flex-row gap-6">
        <Card
          className={`overflow-hidden transition-[width] duration-200 ease-out shrink-0 ${
            listCollapsed ? 'xl:w-14' : 'xl:w-[380px]'
          }`}
        >
          <div className="px-3 py-3 border-b border-slate-100 flex items-center justify-between gap-2">
            {!listCollapsed ? (
              <h3 className="font-semibold text-slate-900 px-2">Project List</h3>
            ) : null}
            <button
              onClick={() => setListCollapsed(!listCollapsed)}
              title={listCollapsed ? 'Expand list' : 'Collapse list'}
              className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors ml-auto"
            >
              {listCollapsed ? <PanelLeftOpen size={16} /> : <PanelLeftClose size={16} />}
            </button>
          </div>

          {listCollapsed ? (
            <div className="py-2 flex flex-col items-center gap-1">
              {projects.map((project) => {
                const active = selectedProject?.name === project.name;
                const initial = project.name.trim()[0]?.toUpperCase() ?? '?';
                return (
                  <button
                    key={project.name}
                    onClick={() => setSelectedProjectName(project.name)}
                    title={project.name}
                    className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-bold transition-colors ${
                      active
                        ? 'bg-indigo-600 text-white shadow-sm'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {initial}
                  </button>
                );
              })}
            </div>
          ) : (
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
              {projects.map((project) => (
                <button
                  key={project.name}
                  onClick={() => setSelectedProjectName(project.name)}
                  className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors ${
                    selectedProject?.name === project.name ? 'bg-indigo-50' : ''
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-semibold text-slate-900">{project.name}</p>
                      <p className="text-xs text-slate-500 mt-1">{project.owner}</p>
                    </div>
                    <ChevronRight size={16} className="text-slate-300" />
                  </div>
                  <p className="text-xs text-slate-400 mt-2">{project.summary}</p>
                </button>
              ))}
            </div>
          )}
        </Card>

        {selectedProject ? (
          <div className="flex-1 min-w-0 space-y-6">
            <Card className="p-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="font-bold text-slate-900 text-xl">{selectedProject.name}</h3>
                  <p className="text-sm text-slate-500 mt-1">{selectedProject.summary}</p>
                </div>
                <Badge variant="blue">Project Scope</Badge>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-1">
                  Templates
                </span>
                {selectedProject.templates.length === 0 ? (
                  <span className="text-xs text-slate-400">None applied</span>
                ) : (
                  selectedProject.templates.map((t) => (
                    <Badge key={t} variant="blue">
                      {t}
                    </Badge>
                  ))
                )}
              </div>

              {selectedProject.missingTemplateTypes?.length ? (
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mr-1">
                    Missing types
                  </span>
                  {selectedProject.missingTemplateTypes.map((type) => (
                    <Badge key={type.id} variant="neutral">
                      {type.name}
                    </Badge>
                  ))}
                </div>
              ) : null}
            </Card>

            <ScopeMatrix project={selectedProject} onPick={(site, env) => setScope({ site, env })} />
          </div>
        ) : null}
      </div>

      <AnimatePresence>
        {scope && selectedProject ? (
          <ScopeDetailDrawer
            project={selectedProject}
            site={scope.site}
            env={scope.env}
            onClose={() => setScope(null)}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showCreate && canCreateProject ? (
          <CreateProjectModal
            templates={templates}
            existingProjects={projects}
            templateTypes={templateTypes}
            onClose={() => setShowCreate(false)}
            onCreate={handleCreate}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ScopeMatrix({ project, onPick }) {
  const { sites, environments } = project;
  const hasScope = sites.length > 0 && environments.length > 0;

  return (
    <Card className="overflow-hidden">
      <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
        <div>
          <h3 className="font-bold text-slate-900">Scope Matrix</h3>
          <p className="text-xs text-slate-500 mt-1">
            Click a <b>site × environment</b> cell to drill into that scope.
          </p>
        </div>
        <Badge variant="neutral">
          {sites.length} sites × {environments.length} envs
        </Badge>
      </div>

      {!hasScope ? (
        <p className="px-6 py-10 text-center text-xs text-slate-400">
          This project has no sites or environments yet.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm border-collapse">
            <thead>
              <tr>
                <th className="sticky left-0 bg-white z-10 px-4 py-3 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100">
                  Site
                </th>
                {environments.map((env) => (
                  <th
                    key={env}
                    className="px-4 py-3 text-left text-[10px] font-bold text-slate-400 uppercase tracking-widest border-b border-slate-100"
                  >
                    {env}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {sites.map((site) => (
                <tr key={site} className="group">
                  <td className="sticky left-0 bg-white group-hover:bg-slate-50 z-10 px-4 py-3 font-semibold text-slate-800 border-b border-slate-50 flex items-center gap-2">
                    <Database size={14} className="text-indigo-500" />
                    {site}
                  </td>
                  {environments.map((env) => {
                    const count = overridesAtScope(project, site, env).length;
                    const heat =
                      count === 0
                        ? 'bg-white hover:bg-slate-50 text-slate-400'
                        : count === 1
                        ? 'bg-amber-50 hover:bg-amber-100 text-amber-800'
                        : 'bg-rose-50 hover:bg-rose-100 text-rose-800';
                    return (
                      <td key={env} className="border-b border-slate-50 p-0">
                        <button
                          onClick={() => onPick(site, env)}
                          className={`w-full h-full px-4 py-3 text-left cursor-pointer transition-colors ${heat}`}
                        >
                          {count === 0 ? (
                            <span className="text-xs">Inherit</span>
                          ) : (
                            <span className="flex items-center gap-2">
                              <span className="text-base font-bold">{count}</span>
                              <span className="text-[11px] font-medium">
                                override{count === 1 ? '' : 's'}
                              </span>
                            </span>
                          )}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className="px-5 py-3 border-t border-slate-100 bg-slate-50/40 flex items-center gap-4 text-[11px] text-slate-500">
        <LegendSwatch className="bg-white border border-slate-200" label="Inherit" />
        <LegendSwatch className="bg-amber-50 border border-amber-100" label="1 override" />
        <LegendSwatch className="bg-rose-50 border border-rose-100" label="2+ overrides" />
      </div>
    </Card>
  );
}

function LegendSwatch({ className, label }) {
  return (
    <span className="flex items-center gap-1.5">
      <span className={`w-3 h-3 rounded ${className}`} />
      {label}
    </span>
  );
}

function ScopeDetailDrawer({ project, site, env, onClose, onOpenImpact, onProposeChange }) {
  const overrideKeys = overridesAtScope(project, site, env);
  const inheritedKeys = inheritedAtScope(project).filter((k) => !overrideKeys.includes(k));

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/20 backdrop-blur-[2px] z-40"
      />
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className={`fixed right-0 top-0 bottom-0 w-[min(560px,92vw)] bg-white shadow-2xl border-l border-slate-200 z-50 flex flex-col overflow-hidden ${scrollbar.scrollbar}`}
      >
        <div className="p-6 border-b border-slate-100">
          <div className="flex items-start justify-between">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">
                <FolderTree size={11} />
                <span>{project.name}</span>
                <ChevronRight size={10} className="text-slate-300" />
                <Database size={11} />
                <span>{site}</span>
                <ChevronRight size={10} className="text-slate-300" />
                <Layers size={11} />
                <span className={env === 'Production' ? 'text-emerald-600' : ''}>{env}</span>
              </div>
              <h3 className="font-bold text-lg text-slate-900">
                {site} / {env}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                {overrideKeys.length} override{overrideKeys.length === 1 ? '' : 's'} at this scope ·{' '}
                {inheritedKeys.length} inherited
              </p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md shrink-0">
              <X size={18} className="text-slate-400" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          <section>
            <div className="flex items-center justify-between mb-3">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Overrides defined here
              </p>
              <button className="text-[11px] font-semibold text-indigo-600 hover:underline flex items-center gap-1">
                <Plus size={12} /> Add override
              </button>
            </div>
            {overrideKeys.length === 0 ? (
              <div className="p-4 rounded-lg border border-dashed border-slate-200 text-center">
                <p className="text-xs text-slate-400">
                  No overrides at this scope. Everything below inherits from templates or project defaults.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {overrideKeys.map((key) => {
                  const cfg = configRows.find((c) => c.key === key);
                  return (
                    <div
                      key={key}
                      className="p-3 rounded-lg border border-amber-100 bg-amber-50/50 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-mono font-semibold text-slate-900 truncate flex items-center gap-2">
                          {key}
                          {cfg?.badges?.includes('Secret') ? (
                            <Lock size={11} className="text-slate-400" />
                          ) : null}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5">
                          {cfg?.description ?? 'Scope-specific override.'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onOpenImpact?.(key)}
                          title="Who else uses this key?"
                          className="p-1.5 rounded-md text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                        >
                          <Radar size={13} />
                        </button>
                        <button
                          onClick={() => onProposeChange?.(key)}
                          title="Propose a value change"
                          className="p-1.5 rounded-md text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                        >
                          <Edit3 size={13} />
                        </button>
                        <Badge variant="orange">Override</Badge>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section>
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
              Inherited from templates and project defaults
            </p>
            {inheritedKeys.length === 0 ? (
              <p className="text-xs text-slate-400 p-3">No template-inherited keys yet.</p>
            ) : (
              <div className="space-y-1.5">
                {inheritedKeys.map((key) => {
                  const cfg = configRows.find((c) => c.key === key);
                  return (
                    <div
                      key={key}
                      className="p-2.5 rounded-md border border-slate-100 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-mono font-semibold text-slate-800 truncate">{key}</p>
                        {cfg?.template ? (
                          <p className="text-[10px] text-slate-400 mt-0.5">via {cfg.template}</p>
                        ) : null}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          onClick={() => onOpenImpact?.(key)}
                          title="Who else uses this key?"
                          className="p-1 rounded-md text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                        >
                          <Radar size={12} />
                        </button>
                        <button
                          onClick={() => onProposeChange?.(key)}
                          title="Propose a value change"
                          className="p-1 rounded-md text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                        >
                          <Edit3 size={12} />
                        </button>
                        <span className="text-[10px] font-semibold text-slate-400">Inherit</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/40 flex items-center justify-between">
          <p className="text-[11px] text-slate-500">
            Changes at this scope affect only <b>{site}</b> · <b>{env}</b>.
          </p>
          <button className="px-3 py-1.5 rounded-md text-xs font-bold bg-slate-900 text-white hover:bg-slate-800 flex items-center gap-1">
            <Plus size={12} /> Add override
          </button>
        </div>
      </motion.div>
    </>
  );
}

function CreateProjectModal({ templates, existingProjects, templateTypes, onClose, onCreate }) {
  const [projectCode, setProjectCode] = useState('');
  const [name, setName] = useState('');
  const [owner, setOwner] = useState('');
  const [cloneFrom, setCloneFrom] = useState(null);
  const [templateQuery, setTemplateQuery] = useState('');
  const [picked, setPicked] = useState(new Set());
  const [siteInput, setSiteInput] = useState('');
  const [sites, setSites] = useState(['Global']);
  const [envs, setEnvs] = useState(new Set(['Staging', 'Production']));

  const filteredTemplates = useMemo(() => {
    const q = templateQuery.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.description.toLowerCase().includes(q) ||
        String(t.templateType?.name ?? '').toLowerCase().includes(q),
    );
  }, [templates, templateQuery]);

  const toggleTemplate = (template) => {
    const next = new Set(picked);
    if (next.has(template.id)) {
      next.delete(template.id);
    } else {
      templates
        .filter((item) => item.templateType?.id && item.templateType.id === template.templateType?.id)
        .forEach((item) => next.delete(item.id));
      next.add(template.id);
    }
    setPicked(next);
  };

  const toggleEnv = (env) => {
    const next = new Set(envs);
    if (next.has(env)) next.delete(env);
    else next.add(env);
    setEnvs(next);
  };

  const addSite = () => {
    const s = siteInput.trim();
    if (!s || sites.includes(s)) return;
    setSites([...sites, s]);
    setSiteInput('');
  };

  const removeSite = (s) => setSites(sites.filter((x) => x !== s));

  const handleCloneFrom = (project) => {
    if (cloneFrom?.name === project.name) {
      setCloneFrom(null);
      return;
    }
    setCloneFrom(project);
    setPicked(new Set((project.templateSelections ?? [])
      .map((selection) => selection.templateId)
      .filter(Boolean)));
    setSites(project.sites);
    setEnvs(new Set(project.environments));
  };

  const nameConflict = name.trim() && existingProjects.some((p) => p.name === name.trim());
  const codeConflict = projectCode.trim() && existingProjects.some((p) => p.code === projectCode.trim());
  const canSubmit =
    projectCode.trim().length > 0 && name.trim().length > 0 && !nameConflict && !codeConflict && picked.size > 0;

  const submit = () => {
    if (!canSubmit) return;
    const pickedTemplates = templates.filter((t) => picked.has(t.id));
    const inheritedKeys = pickedTemplates.flatMap((t) => t.keys.map((k) => k.key));
    onCreate({
      projectCode: projectCode.trim(),
      name: name.trim(),
      owner: owner.trim(),
      sites: sites.length > 0 ? sites : ['Global'],
      environments: Array.from(envs),
      templateIds: Array.from(picked),
      templates: pickedTemplates.map((template) => template.name),
      overrides: [],
      summary: `${inheritedKeys.length} inherited keys / 0 active overrides / 0 pending approvals`,
    });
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
        className="fixed inset-x-0 top-[6vh] mx-auto w-[min(960px,92vw)] max-h-[86vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <FolderTree size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Create Project</h3>
              <p className="text-xs text-slate-500">
                Start from scratch, clone an existing project, or apply one or more templates.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-5 overflow-hidden">
          <div className={`col-span-3 p-6 overflow-y-auto border-r border-slate-100 space-y-6 ${scrollbar.scrollbar}`}>
            <section className="space-y-3">
              <ModalLabel>Basics</ModalLabel>
              <div className="grid grid-cols-2 gap-2">
                <input
                  value={projectCode}
                  onChange={(e) => setProjectCode(e.target.value)}
                  placeholder="Project code (e.g., core-api)"
                  className={`px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    codeConflict
                      ? 'border-rose-300 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:ring-indigo-500/20'
                  }`}
                />
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Project name"
                  className={`px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                    nameConflict
                      ? 'border-rose-300 focus:ring-rose-500/20'
                      : 'border-slate-200 focus:ring-indigo-500/20'
                  }`}
                />
                <input
                  value={owner}
                  onChange={(e) => setOwner(e.target.value)}
                  placeholder="Owner team"
                  className="px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>
              {nameConflict ? (
                <p className="text-[11px] text-rose-600">A project named "{name.trim()}" already exists.</p>
              ) : null}
              {codeConflict ? (
                <p className="text-[11px] text-rose-600">A project code "{projectCode.trim()}" already exists.</p>
              ) : null}
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <ModalLabel>Clone from existing project</ModalLabel>
                <span className="text-[10px] text-slate-400">Optional — pre-fills templates, sites, envs</span>
              </div>
              <div className="flex flex-wrap gap-2">
                {existingProjects.map((p) => {
                  const active = cloneFrom?.name === p.name;
                  return (
                    <button
                      key={p.name}
                      onClick={() => handleCloneFrom(p)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-2 transition-colors ${
                        active
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      <Sparkles size={12} className={active ? 'text-indigo-500' : 'text-slate-400'} />
                      {p.name}
                    </button>
                  );
                })}
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <ModalLabel>Templates to apply</ModalLabel>
                <span className="text-[10px] text-slate-400">{picked.size} selected</span>
              </div>
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="relative border-b border-slate-100">
                  <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                  <input
                    value={templateQuery}
                    onChange={(e) => setTemplateQuery(e.target.value)}
                    placeholder="Search templates..."
                    className="w-full pl-9 pr-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className={`max-h-[220px] overflow-y-auto ${scrollbar.scrollbar}`}>
                  {filteredTemplates.length === 0 ? (
                    <p className="text-xs text-slate-400 px-3 py-4 text-center">No templates match.</p>
                  ) : (
                    filteredTemplates.map((t) => {
                      const checked = picked.has(t.id);
                      return (
                        <button
                          key={t.id}
                          onClick={() => toggleTemplate(t)}
                          className={`w-full flex items-start gap-3 px-3 py-2.5 text-left border-b border-slate-50 last:border-b-0 transition-colors ${
                            checked ? 'bg-indigo-50' : 'hover:bg-slate-50'
                          }`}
                        >
                          <div
                            className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                              checked
                                ? 'bg-indigo-600 border-indigo-600 text-white'
                                : 'bg-white border-slate-300'
                            }`}
                          >
                            {checked ? <Check size={12} strokeWidth={3} /> : null}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-semibold text-slate-900 truncate">{t.name}</p>
                            <p className="text-[11px] text-slate-500 truncate">
                              {t.templateType?.name ?? 'No type'} · {t.description}
                            </p>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">{t.keysCount} keys</span>
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </section>

            <section className="space-y-3">
              <ModalLabel>Sites</ModalLabel>
              <div className="flex gap-2">
                <input
                  value={siteInput}
                  onChange={(e) => setSiteInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      addSite();
                    }
                  }}
                  placeholder="Add a site (e.g., US-West-12) then press Enter"
                  className="flex-1 px-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
                />
                <button
                  onClick={addSite}
                  disabled={!siteInput.trim()}
                  className="px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 disabled:opacity-40"
                >
                  Add
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {sites.length === 0 ? (
                  <p className="text-[11px] text-slate-400">No sites yet.</p>
                ) : (
                  sites.map((s) => (
                    <span
                      key={s}
                      className="inline-flex items-center gap-1 pl-2 pr-1 py-0.5 rounded-md bg-indigo-50 text-indigo-700 text-xs font-medium"
                    >
                      {s}
                      <button
                        onClick={() => removeSite(s)}
                        className="p-0.5 hover:bg-indigo-100 rounded text-indigo-500"
                      >
                        <X size={10} />
                      </button>
                    </span>
                  ))
                )}
              </div>
            </section>

            <section className="space-y-3">
              <ModalLabel>Environments</ModalLabel>
              <div className="flex gap-2 flex-wrap">
                {DEFAULT_ENVIRONMENTS.map((env) => {
                  const active = envs.has(env);
                  return (
                    <button
                      key={env}
                      onClick={() => toggleEnv(env)}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                          : 'bg-white border-slate-200 text-slate-600 hover:border-slate-300'
                      }`}
                    >
                      {env}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          <div className={`col-span-2 p-6 overflow-y-auto bg-slate-50/30 ${scrollbar.scrollbar}`}>
            <ModalLabel>Preview</ModalLabel>
            <div className="mt-3 p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div>
                <p className="font-bold text-slate-900 text-base">{name.trim() || 'Untitled project'}</p>
                <p className="text-xs text-slate-500">{projectCode.trim() || 'No code'}</p>
              </div>
              <PreviewRow
                label="Templates"
                items={templates.filter((template) => picked.has(template.id)).map((template) => template.name)}
                emptyText="None selected"
              />
              <PreviewRow
                label="Selected types"
                items={templates
                  .filter((template) => picked.has(template.id))
                  .map((template) => template.templateType?.name ?? 'No type')}
                emptyText="None selected"
              />
              <PreviewRow label="Sites" items={sites} emptyText="None" />
              <PreviewRow label="Environments" items={Array.from(envs)} emptyText="None" />
            </div>

            {picked.size > 0 ? (
              <div className="mt-4 p-3 rounded-lg bg-indigo-50 border border-indigo-100 flex gap-2">
                <Sparkles className="text-indigo-500 shrink-0 mt-0.5" size={14} />
                <p className="text-[11px] text-indigo-700 leading-relaxed">
                  This project will inherit{' '}
                  <b>
                    {templates
                      .filter((t) => picked.has(t.id))
                      .reduce((sum, t) => sum + t.keysCount, 0)}{' '}
                    keys
                  </b>{' '}
                  from {picked.size} template{picked.size === 1 ? '' : 's'}. Add overrides later from
                  the project page.
                </p>
              </div>
            ) : null}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white">
          <p className="text-xs text-slate-400">
            {canSubmit
              ? 'Ready to create.'
              : 'Project code, name, and at least one template are required.'}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!canSubmit}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Create project
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function PreviewRow({ label, items, emptyText }) {
  return (
    <div>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      {items.length === 0 ? (
        <p className="text-xs text-slate-400">{emptyText}</p>
      ) : (
        <div className="flex flex-wrap gap-1">
          {items.map((item) => (
            <span
              key={item}
              className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-700"
            >
              {item}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

function ModalLabel({ children }) {
  return (
    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">{children}</label>
  );
}
