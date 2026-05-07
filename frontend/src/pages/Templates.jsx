import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Box,
  Check,
  ChevronRight,
  Clock,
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
import { formatConfigContent, formatParsedContent } from '../lib/formatConfigContent.js';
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
  loading = false,
  error = null,
  templateTypes = [],
  templateTypesError = null,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  setNotification,
  onOpenImpact,
  onProposeChange,
  canCreateTemplate = true,
}) {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [activeTab, setActiveTab] = useState('definition');
  const [showCreate, setShowCreate] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [applyingTemplate, setApplyingTemplate] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [templateActionError, setTemplateActionError] = useState(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState(null);

  const selected = selectedTemplate
    ? templates.find((t) => t.id === selectedTemplate.id) ?? null
    : null;

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return templates.filter((template) => {
      const parsedContent = JSON.stringify(template.parsedContent ?? {});
      const matchesType = typeFilter === 'all' || template.templateType?.id === typeFilter;
      const matchesQuery = !normalizedQuery || [
        template.name,
        template.templateType?.name,
        template.templateType?.code,
        template.format,
        template.status,
        template.rawContent,
        parsedContent,
      ]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(normalizedQuery));
      return matchesType && matchesQuery;
    });
  }, [query, templates, typeFilter]);

  const handleCreate = async (newTemplate) => {
    const created = await onCreateTemplate(newTemplate);
    setSelectedTemplate(created);
    setActiveTab('definition');
    setShowCreate(false);
  };

  const handleUpdate = async (templateUpdate) => {
    setTemplateActionError(null);
    const updated = await onUpdateTemplate(templateUpdate);
    setSelectedTemplate(updated);
    setActiveTab('definition');
    setEditingTemplate(null);
    return updated;
  };

  const handleDelete = async (template) => {
    if (!onDeleteTemplate || deletingTemplateId) return;
    const confirmed = window.confirm(`Delete template "${template.name}"? This cannot be undone.`);
    if (!confirmed) return;

    setTemplateActionError(null);
    setDeletingTemplateId(template.id);
    try {
      await onDeleteTemplate(template.id);
      setSelectedTemplate(null);
    } catch (deleteError) {
      setTemplateActionError(deleteError.message);
    } finally {
      setDeletingTemplateId(null);
    }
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
        description="Create and inspect reusable config fragments that projects can compose later."
        actions={
          <>
            <button
              onClick={() => {
                if (!canCreateTemplate) return;
                setShowCreate(true);
              }}
              disabled={!canCreateTemplate}
              className={`px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-2 ${
                canCreateTemplate
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
              }`}
            >
              <Box size={16} /> Create Template
            </button>
            <button
              disabled
              title="Impact analysis will be connected after Project template composition is implemented."
              className="px-4 py-2 border border-slate-200 bg-white rounded-lg text-sm font-medium text-slate-400 flex items-center gap-2 cursor-not-allowed"
            >
              <Activity size={16} /> View Impact
            </button>
          </>
        }
      />

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="text"
            placeholder="Search templates by name, format, status, raw content, or parsed content..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <select
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value)}
            className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="all">All template types</option>
            {templateTypes.map((type) => (
              <option key={type.id} value={type.id}>
                {type.name}
              </option>
            ))}
          </select>
          <FilterChip icon={Zap} label="Kind" value="Value variant" />
          <FilterChip icon={Share2} label="Usage" value="Not linked yet" />
          <FilterChip icon={Clock} label="Source" value="Backend API" />
        </div>
      </Card>
      {templateTypesError ? (
        <p className="mb-4 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
          {templateTypesError}
        </p>
      ) : null}

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Template Name</th>
              <th className="px-5 py-4 font-semibold">Type</th>
              <th className="px-5 py-4 font-semibold">Keys Count</th>
              <th className="px-5 py-4 font-semibold">Format</th>
              <th className="px-5 py-4 font-semibold">Updated At</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-400">
                  Loading templates...
                </td>
              </tr>
            ) : null}
            {!loading && error ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-sm text-rose-500">
                  {error}
                </td>
              </tr>
            ) : null}
            {!loading && !error && filteredTemplates.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-5 py-12 text-center text-sm text-slate-400">
                  No template fragments match the current search.
                </td>
              </tr>
            ) : null}
            {!loading && !error && filteredTemplates.map((template) => (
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
                      {template.keyConsistency && !template.keyConsistency.consistent ? (
                        <p className="text-[11px] text-amber-600 mt-1 flex items-center gap-1">
                          <AlertTriangle size={11} /> Key mismatch vs {template.keyConsistency.baselineTemplateName}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 text-xs text-slate-600">
                  <Badge variant="blue">{template.templateType?.name ?? '—'}</Badge>
                </td>
                <td className="px-5 py-4 font-mono text-xs text-slate-600">{template.keysCount}</td>
                <td className="px-5 py-4 text-xs text-slate-600 uppercase">{template.format}</td>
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
          <TemplateDetailModal
            template={selected}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onClose={() => setSelectedTemplate(null)}
            onApply={() => setApplyingTemplate(selected)}
            onEdit={() => setEditingTemplate(selected)}
            onDelete={() => handleDelete(selected)}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
            canManageTemplate={canCreateTemplate}
            actionError={templateActionError}
            deleting={deletingTemplateId === selected.id}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showCreate && canCreateTemplate ? (
          <CreateTemplateModal
            onClose={() => setShowCreate(false)}
            onCreate={handleCreate}
            templateTypes={templateTypes}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {editingTemplate && canCreateTemplate ? (
          <TemplateFormModal
            mode="edit"
            initialTemplate={editingTemplate}
            onClose={() => {
              setTemplateActionError(null);
              setEditingTemplate(null);
            }}
            onSubmit={handleUpdate}
            templateTypes={templateTypes}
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

function TemplateDetailModal({
  template,
  activeTab,
  onTabChange,
  onClose,
  onApply,
  onEdit,
  onDelete,
  onOpenImpact,
  onProposeChange,
  canManageTemplate,
  actionError,
  deleting,
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl h-[min(86vh,900px)] bg-white shadow-2xl border border-slate-200 rounded-xl overflow-hidden flex flex-col"
      >
        <TemplateDetailHeader
          template={template}
          onClose={onClose}
          onApply={onApply}
          onEdit={onEdit}
          onDelete={onDelete}
          canManageTemplate={canManageTemplate}
          actionError={actionError}
          deleting={deleting}
        />
        <TemplateTabs activeTab={activeTab} onChange={onTabChange} />
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${scrollbar.scrollbar}`}>
          <TemplateTabBody
            activeTab={activeTab}
            template={template}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

function TemplateDetailHeader({
  template,
  onClose,
  onApply,
  onEdit,
  onDelete,
  canManageTemplate,
  actionError,
  deleting,
}) {
  return (
    <div className="p-6 border-b border-slate-100 shrink-0">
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

      {actionError ? (
        <p className="mb-4 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
          {actionError}
        </p>
      ) : null}

      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onEdit}
          disabled={!canManageTemplate}
          title={canManageTemplate ? 'Edit this template fragment.' : 'Writer, approver, or admin role is required.'}
          className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold ${
            canManageTemplate
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
          }`}
        >
          <Edit3 size={16} /> Edit Template
        </button>
        <button
          onClick={onDelete}
          disabled={!canManageTemplate || deleting}
          title={canManageTemplate ? 'Delete this template if it is not used by a project.' : 'Writer, approver, or admin role is required.'}
          className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold border ${
            canManageTemplate && !deleting
              ? 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50'
              : 'bg-white border-slate-200 text-slate-400 cursor-not-allowed'
          }`}
        >
          <Trash2 size={16} /> {deleting ? 'Deleting...' : 'Delete'}
        </button>
        <button
          disabled
          title="Project template composition is planned for the next phase."
          className="flex items-center justify-center gap-2 py-2 px-4 bg-white border border-slate-200 text-slate-400 rounded-lg text-sm font-bold cursor-not-allowed"
        >
          <ArrowUpRight size={16} /> Apply to Project
        </button>
        <button
          disabled
          title="Impact analysis will be connected after Project template composition."
          className="flex items-center justify-center gap-2 py-2 px-4 bg-slate-100 text-slate-400 rounded-lg text-sm font-bold cursor-not-allowed"
        >
          <Activity size={16} /> View Impact
        </button>
      </div>
    </div>
  );
}

function TemplateTabs({ activeTab, onChange }) {
  return (
    <div className="flex px-6 border-b border-slate-100 bg-slate-50/30 shrink-0">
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
  const formattedRawContent = formatConfigContent(
    template.format,
    template.rawContent,
    template.parsedContent,
  );

  return (
    <div className="p-6">
      {activeTab === 'definition' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <TemplateMeta label="Format" value={template.format} />
            <TemplateMeta label="Type" value={template.templateType?.name} />
            <TemplateMeta label="Version" value={`v${template.version}`} />
            <TemplateMeta label="Created" value={formatDateTime(template.createdAt)} />
            <TemplateMeta label="Updated" value={formatDateTime(template.updatedAt)} />
          </div>

          {template.keyConsistency && !template.keyConsistency.consistent ? (
            <section className="p-4 rounded-lg border border-amber-100 bg-amber-50 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle size={16} />
                Key consistency warning
              </div>
              <p className="text-xs text-amber-800">
                This variant differs from baseline template "{template.keyConsistency.baselineTemplateName}".
              </p>
              {template.keyConsistency.missingKeys?.length ? (
                <p className="text-xs text-amber-800">
                  Missing: {template.keyConsistency.missingKeys.join(', ')}
                </p>
              ) : null}
              {template.keyConsistency.extraKeys?.length ? (
                <p className="text-xs text-amber-800">
                  Extra: {template.keyConsistency.extraKeys.join(', ')}
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Raw fragment</span>
              <span>{template.format}</span>
            </div>
            <pre className="min-h-40 p-4 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {formattedRawContent}
            </pre>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Parsed content</span>
              <span>{template.keysCount} leaf keys</span>
            </div>
            <pre className="min-h-40 p-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {formatParsedContent(template.parsedContent)}
            </pre>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Detected leaf keys</span>
              <span>Fragment preview</span>
            </div>
            {template.keys.length === 0 ? (
              <p className="p-4 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400">
                No leaf keys detected in parsed content.
              </p>
            ) : (
              template.keys.map((item) => (
                <div key={item.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-mono font-semibold text-slate-900">{item.key}</p>
                    <p className="text-xs text-slate-500 mt-1">Default: {item.defaultValue}</p>
                  </div>
                  <Badge variant="blue">Template value</Badge>
                </div>
              ))
            )}
          </section>
        </div>
      ) : null}

      {activeTab === 'usage' ? (
        <div className="space-y-5">
          <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
            <div className="flex items-center gap-3">
              <Share2 size={18} className="text-blue-600" />
              <div>
                <p className="text-sm font-bold text-blue-900">Project composition is next</p>
                <p className="text-xs text-blue-700">
                  This template fragment is stored in the backend, but project assignment is not connected yet.
                </p>
              </div>
            </div>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50">
              <span className="text-sm font-semibold text-slate-700">Usage links</span>
              <Badge variant="neutral">Not implemented</Badge>
            </div>
            <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50">
              <span className="text-sm font-semibold text-slate-700">Composition priority</span>
              <Badge variant="neutral">Next phase</Badge>
            </div>
          </div>
        </div>
      ) : null}

      {activeTab === 'impact' ? (
        <div className="space-y-6">
          <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="text-amber-600" size={20} />
              <p className="text-xs text-amber-800 leading-relaxed font-medium">
                Impact analysis depends on Project template composition and will be connected after that API exists.
              </p>
            </div>
          </div>
          <div className="space-y-3">
            {template.keys.map((item) => (
              <div key={item.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                <span className="text-sm font-mono font-semibold text-slate-700">{item.key}</span>
                <Badge variant="neutral">No usage data</Badge>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}

function TemplateMeta({ label, value }) {
  return (
    <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-xs font-semibold text-slate-700 mt-1 break-words">{value || '—'}</p>
    </div>
  );
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function CreateTemplateModal({ onClose, onCreate, templateTypes }) {
  return (
    <TemplateFormModal
      mode="create"
      onClose={onClose}
      onSubmit={onCreate}
      templateTypes={templateTypes}
    />
  );
}

function TemplateFormModal({ mode = 'create', initialTemplate = null, onClose, onSubmit, templateTypes }) {
  const isEdit = mode === 'edit';
  const initialRawContent = initialTemplate
    ? formatConfigContent(initialTemplate.format, initialTemplate.rawContent, initialTemplate.parsedContent)
    : 'service:\n  timeout: 30s\n  retries: 3';
  const [name, setName] = useState(initialTemplate?.name ?? '');
  const [format, setFormat] = useState(initialTemplate?.format ?? 'yaml');
  const [templateTypeId, setTemplateTypeId] = useState(
    initialTemplate?.templateType?.id ?? templateTypes[0]?.id ?? '',
  );
  const [rawContent, setRawContent] = useState(initialRawContent);
  const [status, setStatus] = useState(initialTemplate?.status ?? 'draft');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canSubmit = name.trim().length > 0 && templateTypeId && rawContent.trim().length > 0 && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        id: initialTemplate?.id,
        name: name.trim(),
        format,
        templateTypeId,
        rawContent: rawContent.trim(),
        status,
      });
    } catch (submitError) {
      setError(submitError.message);
      setSubmitting(false);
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
        className="fixed inset-x-0 top-[8vh] mx-auto w-[min(960px,92vw)] max-h-[84vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Box size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{isEdit ? 'Edit Template' : 'Create Template'}</h3>
              <p className="text-xs text-slate-500">
                {isEdit ? 'Update the template metadata and raw config fragment.' : 'Paste a small YAML or JSON config fragment.'}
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
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Template name (e.g., db-base.yaml)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
              <select
                value={templateTypeId}
                onChange={(event) => setTemplateTypeId(event.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="">Select template type</option>
                {templateTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setFormat('yaml')}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${
                    format === 'yaml'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  YAML
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormat('json');
                    setRawContent((current) => formatConfigContent('json', current, null));
                  }}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${
                    format === 'json'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                  }`}
                >
                  JSON
                </button>
              </div>
              {isEdit ? (
                <select
                  value={status}
                  onChange={(event) => setStatus(event.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  <option value="draft">Draft</option>
                  <option value="active">Active</option>
                  <option value="archived">Archived</option>
                </select>
              ) : null}
            </section>

            <section className="space-y-3">
              <ModalLabel>Raw config fragment</ModalLabel>
              <textarea
                value={rawContent}
                onChange={(event) => setRawContent(event.target.value)}
                rows={16}
                spellCheck={false}
                className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
              />
              <p className="text-xs text-slate-400">
                JSON fragments are shown with two-space indentation. The backend will parse this fragment and store both raw and parsed content.
              </p>
            </section>
          </div>

          <div className={`col-span-2 p-6 overflow-y-auto bg-slate-50/30 ${scrollbar.scrollbar}`}>
            <div className="flex items-center justify-between mb-3">
              <ModalLabel>Preview</ModalLabel>
              <span className="text-[10px] text-slate-400">
                {format.toUpperCase()}
              </span>
            </div>
            <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Name</p>
                <p className="text-sm font-semibold text-slate-800 mt-1 break-words">
                  {name.trim() || 'Untitled template'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Kind</p>
                <p className="text-sm font-semibold text-slate-800 mt-1">Template value variant</p>
              </div>
              {isEdit ? (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</p>
                  <p className="text-sm font-semibold text-slate-800 mt-1 capitalize">{status}</p>
                </div>
              ) : null}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</p>
                <p className="text-sm font-semibold text-slate-800 mt-1">
                  {templateTypes.find((type) => type.id === templateTypeId)?.name ?? 'No type selected'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Raw content</p>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600">
                  {formatConfigContent(format, rawContent, null) || 'No content yet.'}
                </pre>
              </div>
            </div>
            {error ? (
              <p className="mt-3 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
                {error}
              </p>
            ) : null}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white">
          <p className="text-xs text-slate-400">
            {canSubmit
              ? isEdit ? 'Ready to update.' : 'Ready to create.'
              : 'Template name, type, and raw content are required.'}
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
              {submitting
                ? isEdit ? 'Updating...' : 'Creating...'
                : isEdit ? 'Update template' : 'Create template'}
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
