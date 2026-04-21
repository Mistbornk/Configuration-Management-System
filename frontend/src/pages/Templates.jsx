import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Ban,
  Box,
  Check,
  ChevronRight,
  Clock,
  CopyPlus,
  Edit3,
  FileCode,
  FolderTree,
  Plus,
  Radar,
  Search,
  Share2,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { Badge, Card, FilterChip, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { configRows } from '../data/configs.js';
import scrollbar from '../styles/scrollbar.module.css';

const TABS = [
  { id: 'definition', label: 'Definition', icon: FileCode },
  { id: 'usage', label: 'Usage Map', icon: Share2 },
  { id: 'impact', label: 'Override Impact', icon: Activity },
];

export function Templates({
  templates,
  setTemplates,
  projects,
  setProjects,
  setNotification,
  onOpenImpact,
  onProposeChange,
}) {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [activeTab, setActiveTab] = useState('definition');
  const [showCreate, setShowCreate] = useState(false);
  const [applyingTemplate, setApplyingTemplate] = useState(null);

  const selected = selectedTemplate
    ? templates.find((t) => t.id === selectedTemplate.id) ?? null
    : null;

  const handleCreate = (newTemplate) => {
    setTemplates([newTemplate, ...templates]);
    setSelectedTemplate(newTemplate);
    setActiveTab('definition');
    setShowCreate(false);
  };

  const handleApply = (template, projectNames) => {
    if (projectNames.length === 0) {
      setApplyingTemplate(null);
      return;
    }
    const merged = Array.from(new Set([...template.projects, ...projectNames]));
    setTemplates(
      templates.map((t) =>
        t.id === template.id ? { ...t, projects: merged, usedBy: merged.length } : t,
      ),
    );
    setProjects(
      projects.map((p) =>
        projectNames.includes(p.name) && !p.templates.includes(template.name)
          ? { ...p, templates: [...p.templates, template.name] }
          : p,
      ),
    );
    setApplyingTemplate(null);
    setNotification?.(
      `Template "${template.name}" applied to ${projectNames.length} project${projectNames.length === 1 ? '' : 's'}.`,
    );
  };

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Configuration Templates"
        description="Manage reusable SSOT modules that define standard config structures for projects."
        actions={
          <>
            <button
              onClick={() => setShowCreate(true)}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2"
            >
              <Box size={16} /> Create Template
            </button>
            <button className="px-4 py-2 border border-slate-200 bg-white rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
              <Activity size={16} /> View Impact
            </button>
          </>
        }
      />

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search templates by name, owner, or included keys..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <FilterChip icon={Zap} label="Overridable" value="Any" />
          <FilterChip icon={Share2} label="Usage" value="Highly Reused" />
          <FilterChip icon={Clock} label="Updated" value="Last 24h" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Template Name</th>
              <th className="px-5 py-4 font-semibold">Keys Count</th>
              <th className="px-5 py-4 font-semibold">Used By</th>
              <th className="px-5 py-4 font-semibold">Updated At</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {templates.map((template) => (
              <tr
                key={template.id}
                onClick={() => {
                  setSelectedTemplate(template);
                  setActiveTab('definition');
                }}
                className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${
                  selectedTemplate?.id === template.id ? 'bg-indigo-50' : ''
                }`}
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-indigo-50 text-indigo-600">
                      <Box size={18} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{template.name}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[320px]">{template.description}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 font-mono text-xs text-slate-600">{template.keysCount}</td>
                <td className="px-5 py-4 text-xs text-slate-600">{template.usedBy} projects</td>
                <td className="px-5 py-4 text-xs text-slate-500">{template.updatedAt}</td>
                <td className="px-5 py-4">
                  <Badge variant={badgeVariant(template.status)}>{template.status}</Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-400 inline-block" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <AnimatePresence>
        {selected ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedTemplate(null)}
              className="absolute inset-0 bg-slate-900/10 backdrop-blur-[2px] z-20"
            />
            <motion.div
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-[520px] bg-white shadow-2xl border-l border-slate-200 z-30 overflow-hidden flex flex-col"
            >
              <TemplateDetailHeader
                template={selected}
                onClose={() => setSelectedTemplate(null)}
                onApply={() => setApplyingTemplate(selected)}
              />
              <TemplateTabs activeTab={activeTab} onChange={setActiveTab} />
              <TemplateTabBody
                activeTab={activeTab}
                template={selected}
                onOpenImpact={onOpenImpact}
                onProposeChange={onProposeChange}
              />
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showCreate ? (
          <CreateTemplateModal
            projects={projects}
            onClose={() => setShowCreate(false)}
            onCreate={handleCreate}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {applyingTemplate ? (
          <ApplyToProjectModal
            template={applyingTemplate}
            projects={projects}
            onClose={() => setApplyingTemplate(null)}
            onApply={(names) => handleApply(applyingTemplate, names)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function TemplateDetailHeader({ template, onClose, onApply }) {
  return (
    <div className="p-6 border-b border-slate-100">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
            <Box size={24} />
          </div>
          <div>
            <h3 className="font-bold text-xl text-slate-900 leading-tight">{template.name}</h3>
            <p className="text-xs text-slate-500 mt-1">
              ID: <span className="font-mono uppercase">{template.id}</span> • Updated {template.updatedAt}
            </p>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors">
          <X size={20} className="text-slate-400" />
        </button>
      </div>

      <p className="text-sm text-slate-600 mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100">
        {template.description}
      </p>

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onApply}
          className="flex items-center justify-center gap-2 py-2 px-4 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-shadow shadow-sm"
        >
          <ArrowUpRight size={16} /> Apply to Project
        </button>
        <button className="flex items-center justify-center gap-2 py-2 px-4 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-50">
          <CopyPlus size={16} /> Duplicate
        </button>
        <button className="flex items-center justify-center gap-2 py-2 px-4 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-50">
          <Ban size={16} /> Disable
        </button>
        <button className="flex items-center justify-center gap-2 py-2 px-4 bg-slate-900 text-white rounded-lg text-sm font-bold hover:bg-slate-800">
          <Activity size={16} /> View Impact
        </button>
      </div>
    </div>
  );
}

function TemplateTabs({ activeTab, onChange }) {
  return (
    <div className="flex px-6 border-b border-slate-100 bg-slate-50/30">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex items-center gap-2 py-4 px-4 text-xs font-bold border-b-2 transition-all ${
            activeTab === tab.id
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
          }`}
        >
          <tab.icon size={14} /> {tab.label}
        </button>
      ))}
    </div>
  );
}

function TemplateTabBody({ activeTab, template, onOpenImpact, onProposeChange }) {
  return (
    <div className={`flex-1 overflow-y-auto p-6 ${scrollbar.scrollbar}`}>
      {activeTab === 'definition' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
            <span>Included Keys</span>
            <span>Overridable</span>
          </div>
          {template.keys.map((item) => (
            <div key={item.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 gap-2">
              <div className="min-w-0">
                <p className="text-sm font-mono font-semibold text-slate-900">{item.key}</p>
                <p className="text-xs text-slate-500 mt-1">Default: {item.defaultValue}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => onOpenImpact?.(item.key)}
                  title="Find impact across all projects"
                  className="p-1.5 rounded-md text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                >
                  <Radar size={13} />
                </button>
                <button
                  onClick={() => onProposeChange?.(item.key)}
                  title="Propose a value change"
                  className="p-1.5 rounded-md text-slate-400 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                >
                  <Edit3 size={13} />
                </button>
                <Badge variant={item.overridable ? 'orange' : 'neutral'}>
                  {item.overridable ? 'Overridable' : 'Locked'}
                </Badge>
              </div>
            </div>
          ))}
        </div>
      ) : null}

      {activeTab === 'usage' ? (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
            <div className="flex items-center gap-3">
              <Share2 size={18} className="text-blue-600" />
              <div>
                <p className="text-sm font-bold text-blue-900">Reference Instead of Copy</p>
                <p className="text-xs text-blue-700">
                  This module is linked by {template.usedBy} projects and acts as a central SSOT.
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            {template.projects.map((project) => (
              <div
                key={project}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:bg-slate-50"
              >
                <span className="text-sm font-semibold text-slate-700">{project}</span>
                <Badge variant="blue">Template Link</Badge>
              </div>
            ))}
          </div>
        </div>
      ) : null}

      {activeTab === 'impact' ? (
        <div className="space-y-6">
          <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="text-amber-600" size={20} />
              <p className="text-xs text-amber-800 leading-relaxed font-medium">
                Changes to this template trigger shared impact analysis across {template.usedBy} projects.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {template.keys
              .filter((item) => item.overridable)
              .map((item) => (
                <div key={item.key} className="space-y-2">
                  <div className="flex justify-between text-xs font-bold text-slate-700 px-1">
                    <span>{item.key}</span>
                    <span className="text-indigo-600">Frequently overridden</span>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: '68%' }} />
                  </div>
                </div>
              ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function CreateTemplateModal({ projects, onClose, onCreate }) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [keys, setKeys] = useState([]);
  const [selectedProject, setSelectedProject] = useState(null);
  const [projectQuery, setProjectQuery] = useState('');
  const [customKey, setCustomKey] = useState('');
  const [customValue, setCustomValue] = useState('');
  const [customOverridable, setCustomOverridable] = useState(true);

  const filteredProjects = useMemo(() => {
    const q = projectQuery.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q),
    );
  }, [projectQuery, projects]);

  const sourceKeys = useMemo(() => {
    if (!selectedProject) return [];
    return selectedProject.overrides.map((k) => {
      const config = configRows.find((c) => c.key === k);
      return {
        key: k,
        defaultValue: config?.rawValue ?? '',
        description: config?.description ?? '',
      };
    });
  }, [selectedProject]);

  const hasKey = (k) => keys.some((x) => x.key === k);

  const addFromProject = (sk) => {
    if (hasKey(sk.key)) return;
    setKeys([...keys, { key: sk.key, defaultValue: sk.defaultValue, overridable: true }]);
  };

  const addCustom = () => {
    const k = customKey.trim();
    if (!k || hasKey(k)) return;
    setKeys([...keys, { key: k, defaultValue: customValue.trim(), overridable: customOverridable }]);
    setCustomKey('');
    setCustomValue('');
    setCustomOverridable(true);
  };

  const removeKey = (k) => setKeys(keys.filter((x) => x.key !== k));

  const canSubmit = name.trim().length > 0 && keys.length > 0;

  const submit = () => {
    if (!canSubmit) return;
    const id = `TPL-${Math.floor(Math.random() * 900) + 100}`;
    onCreate({
      id,
      name: name.trim(),
      description: description.trim() || 'Draft template created from sources.',
      keysCount: keys.length,
      usedBy: 0,
      updatedAt: 'Just now',
      status: 'Draft',
      overridable: keys.filter((k) => k.overridable).length,
      keys,
      projects: [],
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
        className="fixed inset-x-0 top-[8vh] mx-auto w-[min(960px,92vw)] max-h-[84vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Box size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Create Template</h3>
              <p className="text-xs text-slate-500">Pick keys from an existing project, or add your own.</p>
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
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Template name (e.g., Cache Standard)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this template standardize?"
                rows={2}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
              />
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <ModalLabel>Source project</ModalLabel>
                <span className="text-[10px] text-slate-400">Pulls override keys as starting point</span>
              </div>

              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="relative border-b border-slate-100">
                  <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
                  <input
                    value={projectQuery}
                    onChange={(e) => setProjectQuery(e.target.value)}
                    placeholder="Search projects by name or owner..."
                    className="w-full pl-9 pr-3 py-2 text-xs focus:outline-none"
                  />
                </div>
                <div className={`max-h-[180px] overflow-y-auto ${scrollbar.scrollbar}`}>
                  {filteredProjects.length === 0 ? (
                    <p className="text-xs text-slate-400 px-3 py-4 text-center">No projects match.</p>
                  ) : (
                    filteredProjects.map((p) => {
                      const active = selectedProject?.name === p.name;
                      return (
                        <button
                          key={p.name}
                          onClick={() => setSelectedProject(active ? null : p)}
                          className={`w-full flex items-center gap-3 px-3 py-2 text-left text-xs border-b border-slate-50 last:border-b-0 transition-colors ${
                            active ? 'bg-indigo-50 text-indigo-700' : 'hover:bg-slate-50 text-slate-700'
                          }`}
                        >
                          <FolderTree size={14} className={active ? 'text-indigo-600' : 'text-slate-400'} />
                          <div className="flex-1 min-w-0">
                            <p className="font-semibold truncate">{p.name}</p>
                            <p className="text-[10px] text-slate-400 truncate">{p.owner}</p>
                          </div>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {p.overrides.length} keys
                          </span>
                          {active ? (
                            <span className="text-[10px] font-bold text-indigo-600 shrink-0">Selected</span>
                          ) : null}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>

              {selectedProject ? (
                <div className="space-y-2 pt-1">
                  {sourceKeys.length === 0 ? (
                    <p className="text-xs text-slate-400 p-3">This project has no override keys to import.</p>
                  ) : (
                    sourceKeys.map((sk) => {
                      const added = hasKey(sk.key);
                      return (
                        <div
                          key={sk.key}
                          className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50/50"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-mono font-semibold text-slate-900">{sk.key}</p>
                            <p className="text-xs text-slate-500 mt-0.5 truncate">
                              Default: {sk.defaultValue || '—'}
                            </p>
                          </div>
                          <button
                            onClick={() => (added ? removeKey(sk.key) : addFromProject(sk))}
                            className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors shrink-0 ${
                              added
                                ? 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                : 'bg-indigo-600 text-white hover:bg-indigo-700'
                            }`}
                          >
                            {added ? 'Added' : 'Add'}
                          </button>
                        </div>
                      );
                    })
                  )}
                </div>
              ) : null}
            </section>

            <section className="space-y-3">
              <ModalLabel>Add custom key</ModalLabel>
              <div className="grid grid-cols-5 gap-2">
                <input
                  value={customKey}
                  onChange={(e) => setCustomKey(e.target.value)}
                  placeholder="KEY_NAME"
                  className="col-span-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                <input
                  value={customValue}
                  onChange={(e) => setCustomValue(e.target.value)}
                  placeholder="default value"
                  className="col-span-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-mono focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                />
                <button
                  onClick={addCustom}
                  disabled={!customKey.trim() || hasKey(customKey.trim())}
                  className="flex items-center justify-center gap-1 px-3 py-2 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <Plus size={14} /> Add
                </button>
              </div>
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={customOverridable}
                  onChange={(e) => setCustomOverridable(e.target.checked)}
                  className="accent-indigo-600"
                />
                Allow projects to override this key
              </label>
            </section>
          </div>

          <div className={`col-span-2 p-6 overflow-y-auto bg-slate-50/30 ${scrollbar.scrollbar}`}>
            <div className="flex items-center justify-between mb-3">
              <ModalLabel>Preview</ModalLabel>
              <span className="text-[10px] text-slate-400">
                {keys.length} key{keys.length === 1 ? '' : 's'}
              </span>
            </div>
            {keys.length === 0 ? (
              <div className="p-6 rounded-lg border border-dashed border-slate-200 text-center">
                <p className="text-xs text-slate-400">
                  No keys yet. Pick a source project or add a custom key.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {keys.map((k) => (
                  <div key={k.key} className="p-3 rounded-lg border border-slate-200 bg-white">
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <p className="text-sm font-mono font-semibold text-slate-900 truncate">{k.key}</p>
                      <button
                        onClick={() => removeKey(k.key)}
                        className="p-1 hover:bg-rose-50 rounded text-slate-400 hover:text-rose-500 shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 mb-2 break-all">
                      Default: {k.defaultValue || '—'}
                    </p>
                    <Badge variant={k.overridable ? 'orange' : 'neutral'}>
                      {k.overridable ? 'Overridable' : 'Locked'}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white">
          <p className="text-xs text-slate-400">
            {canSubmit ? 'Ready to create.' : 'Name and at least one key are required.'}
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
              Create template
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function ModalLabel({ children }) {
  return (
    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">{children}</label>
  );
}

function ApplyToProjectModal({ template, projects, onClose, onApply }) {
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q),
    );
  }, [projects, query]);

  const toggle = (name) => {
    const next = new Set(picked);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setPicked(next);
  };

  const count = picked.size;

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
        className="fixed inset-x-0 top-[10vh] mx-auto w-[min(560px,92vw)] max-h-[78vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Apply template
              </p>
              <h3 className="font-bold text-slate-900 mt-1">{template.name}</h3>
              <p className="text-xs text-slate-500 mt-1">
                Adds this template's keys as defaults. Project-level overrides are preserved.
              </p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
              <X size={18} className="text-slate-400" />
            </button>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-slate-100">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className={`flex-1 overflow-y-auto ${scrollbar.scrollbar}`}>
          {filtered.length === 0 ? (
            <p className="text-xs text-slate-400 px-6 py-10 text-center">No projects match.</p>
          ) : (
            filtered.map((p) => {
              const already = template.projects.includes(p.name);
              const checked = picked.has(p.name);
              return (
                <button
                  key={p.name}
                  onClick={() => !already && toggle(p.name)}
                  disabled={already}
                  className={`w-full flex items-center gap-3 px-6 py-3 text-left border-b border-slate-50 last:border-b-0 transition-colors ${
                    already
                      ? 'bg-slate-50/50 cursor-not-allowed'
                      : checked
                      ? 'bg-indigo-50'
                      : 'hover:bg-slate-50'
                  }`}
                >
                  <div
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${
                      already
                        ? 'bg-emerald-100 border-emerald-200 text-emerald-600'
                        : checked
                        ? 'bg-indigo-600 border-indigo-600 text-white'
                        : 'bg-white border-slate-300'
                    }`}
                  >
                    {already || checked ? <Check size={12} strokeWidth={3} /> : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${
                        already ? 'text-slate-400' : 'text-slate-900'
                      }`}
                    >
                      {p.name}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">{p.owner}</p>
                  </div>
                  {already ? (
                    <Badge variant="green">Applied</Badge>
                  ) : (
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {p.templates.length} templates
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
          <p className="text-xs text-slate-500">
            {count === 0
              ? 'Select one or more projects.'
              : `${count} project${count === 1 ? '' : 's'} will receive this template.`}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={() => onApply(Array.from(picked))}
              disabled={count === 0}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Apply to {count || 0}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
