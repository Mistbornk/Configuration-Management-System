import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  Box,
  Check,
  ChevronRight,
  Edit3,
  FileUp,
  FileCode,
  Plus,
  Search,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { formatConfigContent, formatParsedContent } from '../lib/formatConfigContent.js';
import scrollbar from '../styles/scrollbar.module.css';

const TABS = [
  { id: 'definition', label: 'Definition', icon: FileCode },
  { id: 'impact', label: 'Impacted Files', icon: Activity },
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
  onCreateTemplateType,
  onUpdateTemplateType,
  onDeleteTemplateType,
  setNotification,
  onOpenImpact,
  onProposeChange,
  canCreateTemplate = true,
  token,
  onFetchTemplateImpact,
}) {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [activeTab, setActiveTab] = useState('definition');
  const [showCreate, setShowCreate] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showManageTypes, setShowManageTypes] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [applyingTemplate, setApplyingTemplate] = useState(null);
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [templateActionError, setTemplateActionError] = useState(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState(null);
  const [impactByTemplateId, setImpactByTemplateId] = useState({});
  const [impactLoadingId, setImpactLoadingId] = useState(null);
  const [impactErrorByTemplateId, setImpactErrorByTemplateId] = useState({});
  const [changeRequestDraft, setChangeRequestDraft] = useState(null);

  const selected = selectedTemplate
    ? templates.find((t) => t.id === selectedTemplate.id) ?? null
    : null;

  const templateTypeSummaries = useMemo(
    () => buildTemplateTypeSummaries(templateTypes, templates),
    [templateTypes, templates],
  );
  const selectedTypeSummary = templateTypeSummaries.find((type) => type.id === typeFilter) ?? null;

  const filteredTemplates = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return templates.filter((template) => {
      const parsedContent = JSON.stringify(template.parsedContent ?? {});
      const matchesType = typeFilter === 'all' || getTemplateTypeId(template.templateType) === typeFilter;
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

  const libraryStats = useMemo(() => {
    const scopedTemplates = typeFilter === 'all'
      ? templates
      : templates.filter((template) => getTemplateTypeId(template.templateType) === typeFilter);
    const typeCount = typeFilter === 'all'
      ? new Set(templates.map((template) => getTemplateTypeId(template.templateType)).filter(Boolean)).size
      : 1;
    const activeCount = scopedTemplates.filter((template) => String(template.status).toLowerCase() === 'active').length;
    const warningCount = scopedTemplates.filter((template) => template.keyConsistency && !template.keyConsistency.consistent).length;
    const formatCount = new Set(scopedTemplates.map((template) => template.format).filter(Boolean)).size;
    return [
      { label: typeFilter === 'all' ? 'Templates' : 'Variants', value: scopedTemplates.length },
      { label: 'Types', value: typeCount },
      { label: 'Active', value: activeCount },
      { label: 'Warnings', value: warningCount },
      { label: 'Formats', value: formatCount },
    ];
  }, [templates, typeFilter]);

  useEffect(() => {
    if (!selected?.id || activeTab !== 'impact' || !onFetchTemplateImpact) return;
    if (impactByTemplateId[selected.id]) return;

    let cancelled = false;
    setImpactLoadingId(selected.id);
    setImpactErrorByTemplateId((current) => ({ ...current, [selected.id]: null }));

    onFetchTemplateImpact(selected.id, token)
      .then((impact) => {
        if (cancelled) return;
        setImpactByTemplateId((current) => ({ ...current, [selected.id]: impact }));
      })
      .catch((error) => {
        if (cancelled) return;
        setImpactErrorByTemplateId((current) => ({
          ...current,
          [selected.id]: error.message ?? 'Failed to load template impact.',
        }));
      })
      .finally(() => {
        if (!cancelled) setImpactLoadingId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeTab, impactByTemplateId, onFetchTemplateImpact, selected?.id, token]);

  const handleCreate = async (newTemplate) => {
    const created = await onCreateTemplate(newTemplate);
    setSelectedTemplate(created);
    setActiveTab('definition');
    setShowCreate(false);
  };

  const handleCreateTemplateType = async (payload) => {
    const created = await onCreateTemplateType(payload);
    const createdId = getTemplateTypeId(created);
    if (createdId) {
      setTypeFilter(createdId);
    }
    return created;
  };

  const handleUpdateTemplateType = async (type, payload) => {
    const updated = await onUpdateTemplateType(type.id, payload);
    const updatedId = getTemplateTypeId(updated);
    if (typeFilter === getTemplateTypeId(type) && updatedId) {
      setTypeFilter(updatedId);
    }
    return updated;
  };

  const handleDeleteTemplateType = async (type) => {
    await onDeleteTemplateType(type);
    if (typeFilter === getTemplateTypeId(type)) {
      setTypeFilter('all');
    }
  };

  const handleUpdate = async (templateUpdate) => {
    setTemplateActionError(null);
    setEditingTemplate(null);
    setChangeRequestDraft({
      action: 'update',
      template: templates.find((template) => template.id === templateUpdate.id) ?? editingTemplate,
      payload: templateUpdate,
    });
    return templateUpdate;
  };

  const handleDelete = (template) => {
    if (!onDeleteTemplate || deletingTemplateId) return;
    setTemplateActionError(null);
    setChangeRequestDraft({
      action: 'delete',
      template,
      payload: null,
    });
  };

  const submitChangeRequest = async ({ reason }) => {
    if (!changeRequestDraft) return null;

    const { action, template, payload } = changeRequestDraft;
    setTemplateActionError(null);
    if (action === 'delete') {
      setDeletingTemplateId(template.id);
    }
    try {
      const result = action === 'delete'
        ? await onDeleteTemplate(template, reason)
        : await onUpdateTemplate({ ...payload, reason });
      setChangeRequestDraft(null);
      setSelectedTemplate(null);
      return result;
    } catch (requestError) {
      setTemplateActionError(requestError.message);
      throw requestError;
    } finally {
      if (action === 'delete') {
        setDeletingTemplateId(null);
      }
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
        title="Template Library"
        description={selectedTypeSummary
          ? `${selectedTypeSummary.name}: ${selectedTypeSummary.description ?? 'Review variants for this template type.'}`
          : 'Choose a template type first, then inspect or manage the variants under that type.'}
        actions={
          <>
            <button
              onClick={() => {
                if (!canCreateTemplate) return;
                setShowCreate(true);
              }}
              disabled={!canCreateTemplate}
              className={`px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-2 ${canCreateTemplate
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'bg-slate-200 text-slate-500 cursor-not-allowed'
                }`}
            >
              <Box size={16} /> Create Template
            </button>
            <button
              onClick={() => {
                if (!canCreateTemplate) return;
                setShowImport(true);
              }}
              disabled={!canCreateTemplate}
              className={`px-4 py-2 rounded-lg text-sm font-medium shadow-sm flex items-center gap-2 border ${canCreateTemplate
                  ? 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  : 'bg-slate-100 text-slate-400 border-slate-200 cursor-not-allowed'
                }`}
            >
              <Upload size={16} /> Import Template
            </button>
          </>
        }
      />

      <Card className="mb-4 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-start justify-between gap-4">
          <div>
            <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
              Step 1
            </p>
            <h3 className="text-sm font-bold text-slate-900 mt-1">Choose Template Type</h3>
            <p className="text-xs text-slate-500 mt-1">
              Each type represents one config component. Pick a type to see the value variants that belong to it.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowManageTypes(true)}
            disabled={!canCreateTemplate || !onCreateTemplateType || !onUpdateTemplateType || !onDeleteTemplateType}
            className="shrink-0 px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Edit3 size={14} /> Manage Types
          </button>
        </div>
        <div className="p-3 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-2">
          <TemplateTypeCard
            active={typeFilter === 'all'}
            name="All Template Types"
            description="Show every reusable template variant."
            count={templates.length}
            warningCount={templates.filter((template) => template.keyConsistency && !template.keyConsistency.consistent).length}
            onClick={() => setTypeFilter('all')}
          />
          {templateTypeSummaries.map((type) => (
            <TemplateTypeCard
              key={type.id}
              active={typeFilter === type.id}
              name={type.name}
              description={type.description}
              count={type.count}
              warningCount={type.warningCount}
              onClick={() => setTypeFilter(type.id)}
            />
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 mb-4">
        {libraryStats.map((stat) => (
          <Card key={stat.label} className="p-4">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{stat.label}</p>
            <p className="mt-1 text-2xl font-bold text-slate-900">{stat.value}</p>
          </Card>
        ))}
      </div>

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="text"
            placeholder="Search templates by name, type, status, raw content, or parsed content..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <Badge variant={selectedTypeSummary ? 'blue' : 'neutral'}>
          {selectedTypeSummary ? selectedTypeSummary.name : 'All types'}
        </Badge>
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
              <th className="px-5 py-4 font-semibold">Format</th>
              <th className="px-5 py-4 font-semibold">Updated At</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">
                  Loading templates...
                </td>
              </tr>
            ) : null}
            {!loading && error ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-rose-500">
                  {error}
                </td>
              </tr>
            ) : null}
            {!loading && !error && filteredTemplates.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-12 text-center text-sm text-slate-400">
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
                className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${selectedTemplate?.id === template.id ? 'bg-indigo-50' : ''
                  }`}
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-indigo-50 text-indigo-600">
                      <Box size={18} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{template.name}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[320px]">
                        {template.templateType?.name ?? 'Untyped'} variant · {String(template.format ?? '').toUpperCase()}
                      </p>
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
                <td className="px-5 py-4 text-xs text-slate-600 uppercase">{template.format}</td>
                <td className="px-5 py-4 text-xs text-slate-500">{formatDateTimeToSecond(template.updatedAt)}</td>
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
            projects={projects}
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
            exactImpact={impactByTemplateId[selected.id]}
            impactLoading={impactLoadingId === selected.id}
            impactError={impactErrorByTemplateId[selected.id]}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showManageTypes && canCreateTemplate ? (
          <TemplateTypeManagementModal
            templateTypes={templateTypes}
            templates={templates}
            onClose={() => setShowManageTypes(false)}
            onCreate={handleCreateTemplateType}
            onUpdate={handleUpdateTemplateType}
            onDelete={handleDeleteTemplateType}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showCreate && canCreateTemplate ? (
          <CreateTemplateModal
            onClose={() => setShowCreate(false)}
            onCreate={handleCreate}
            templateTypes={templateTypes}
            templates={templates}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showImport && canCreateTemplate ? (
          <ImportTemplateModal
            onClose={() => setShowImport(false)}
            onCreate={handleCreate}
            templateTypes={templateTypes}
            templates={templates}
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
        {changeRequestDraft ? (
          <TemplateChangeRequestModal
            draft={changeRequestDraft}
            onClose={() => setChangeRequestDraft(null)}
            onSubmit={submitChangeRequest}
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

function TemplateTypeManagementModal({ templateTypes, templates, onClose, onCreate, onUpdate, onDelete }) {
  const [createDraft, setCreateDraft] = useState({ name: '', description: '' });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ name: '', description: '' });
  const [pendingAction, setPendingAction] = useState('');
  const [error, setError] = useState('');

  const usageByTypeId = useMemo(() => {
    const counts = new Map();
    templates.forEach((template) => {
      const id = getTemplateTypeId(template.templateType);
      if (!id) return;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    });
    return counts;
  }, [templates]);

  const updateCreateDraft = (field, value) => {
    setCreateDraft((current) => ({ ...current, [field]: value }));
    setError('');
  };

  const submitCreate = async () => {
    const payload = {
      code: uniqueTemplateTypeCode(createDraft.name, templateTypes),
      name: createDraft.name.trim(),
      description: createDraft.description.trim(),
    };
    if (!payload.name) {
      setError('Name is required.');
      return;
    }
    if (!payload.code) {
      setError('Name must contain at least one letter or number.');
      return;
    }

    setPendingAction('create');
    setError('');
    try {
      await onCreate(payload);
      setCreateDraft({ name: '', description: '' });
    } catch (createError) {
      setError(createError.message ?? 'Failed to create template type.');
    } finally {
      setPendingAction('');
    }
  };

  const startEdit = (type) => {
    setEditingId(type.id);
    setEditDraft({ name: type.name ?? '', description: type.description ?? '' });
    setError('');
  };

  const submitEdit = async (type) => {
    const payload = {
      name: editDraft.name.trim(),
      description: editDraft.description.trim(),
    };
    if (!payload.name) {
      setError('Name is required.');
      return;
    }

    setPendingAction(`edit:${type.id}`);
    setError('');
    try {
      await onUpdate(type, payload);
      setEditingId(null);
    } catch (updateError) {
      setError(updateError.message ?? 'Failed to update template type.');
    } finally {
      setPendingAction('');
    }
  };

  const submitDelete = async (type) => {
    setPendingAction(`delete:${type.id}`);
    setError('');
    try {
      await onDelete(type);
    } catch (deleteError) {
      setError(deleteError.message ?? 'Failed to delete template type.');
    } finally {
      setPendingAction('');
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
        className="fixed inset-x-0 top-[6vh] mx-auto w-[min(900px,94vw)] max-h-[88vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900">Manage Template Types</h3>
            <p className="text-xs text-slate-500 mt-1">
              Create categories, rename descriptions, and delete unused types.
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto p-6 space-y-5 ${scrollbar.scrollbar}`}>
          <section className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Create Type</p>
              <p className="text-xs text-slate-500 mt-1">A stable code is generated once from the name.</p>
            </div>
            <input
              value={createDraft.name}
              onChange={(event) => updateCreateDraft('name', event.target.value)}
              placeholder="Type name"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <textarea
              value={createDraft.description}
              onChange={(event) => updateCreateDraft('description', event.target.value)}
              placeholder="Description"
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={submitCreate}
                disabled={pendingAction === 'create'}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                <Plus size={14} /> {pendingAction === 'create' ? 'Creating...' : 'Create Type'}
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-white flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Existing Types</p>
              <Badge variant="blue">{templateTypes.length} types</Badge>
            </div>
            <div className="divide-y divide-slate-100">
              {templateTypes.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400">No template types yet.</p>
              ) : null}
              {templateTypes.map((type) => {
                const usageCount = usageByTypeId.get(getTemplateTypeId(type)) ?? 0;
                const isEditing = editingId === type.id;
                const deleteDisabled = usageCount > 0 || pendingAction === `delete:${type.id}`;
                return (
                  <div key={type.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{type.name}</p>
                          <Badge variant={usageCount > 0 ? 'green' : 'neutral'}>
                            {usageCount} template{usageCount === 1 ? '' : 's'}
                          </Badge>
                          <span className="text-[11px] font-mono text-slate-400">{type.code}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{type.description || 'No description.'}</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(type)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          title="Edit template type"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => submitDelete(type)}
                          disabled={deleteDisabled}
                          className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
                          title={usageCount > 0 ? 'Cannot delete a type that is used by templates' : 'Delete template type'}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {usageCount > 0 ? (
                      <p className="text-[11px] text-slate-400">Delete is disabled while templates use this type.</p>
                    ) : null}
                    {isEditing ? (
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 space-y-3">
                        <input
                          value={editDraft.name}
                          onChange={(event) => setEditDraft((current) => ({ ...current, name: event.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        />
                        <textarea
                          value={editDraft.description}
                          onChange={(event) => setEditDraft((current) => ({ ...current, description: event.target.value }))}
                          rows={2}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => submitEdit(type)}
                            disabled={pendingAction === `edit:${type.id}`}
                            className="px-3 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-1.5"
                          >
                            <Check size={13} /> {pendingAction === `edit:${type.id}` ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {error ? (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
              {error}
            </p>
          ) : null}
        </div>
      </motion.div>
    </>
  );
}

function TemplateTypeCard({ active, name, description, count, warningCount, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-xl border p-4 transition-all ${
        active
          ? 'border-indigo-200 bg-indigo-50 shadow-sm ring-2 ring-indigo-100'
          : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
          <p className="mt-1 text-xs text-slate-500 line-clamp-2">
            {description || 'Template variants that share the same expected key shape.'}
          </p>
        </div>
        <div className={`w-2.5 h-2.5 rounded-full mt-1.5 ${active ? 'bg-indigo-600' : 'bg-slate-300'}`} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant={active ? 'indigo' : 'neutral'}>{count} variants</Badge>
        {warningCount > 0 ? <Badge variant="orange">{warningCount} warnings</Badge> : <Badge variant="green">keys ok</Badge>}
      </div>
    </button>
  );
}

export function TemplateDetailModal({
  template,
  projects = [],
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
  exactImpact,
  impactLoading,
  impactError,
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
            projects={projects}
            exactImpact={exactImpact}
            impactLoading={impactLoading}
            impactError={impactError}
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
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
            <Box size={22} />
          </div>
          <div>
            <h3 className="font-bold text-xl text-slate-900 leading-tight">{template.name}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="blue">{template.templateType?.name ?? 'Untyped'}</Badge>
              <Badge variant="neutral">{String(template.format ?? '').toUpperCase()}</Badge>
              <Badge variant={badgeVariant(template.status)}>{template.status}</Badge>
              <span className="text-xs text-slate-500">Updated {formatDateTimeToSecond(template.updatedAt)}</span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors">
          <X size={20} className="text-slate-400" />
        </button>
      </div>

      {template.description ? (
        <p className="text-sm text-slate-600 mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100">
          {template.description}
        </p>
      ) : null}

      {actionError ? (
        <p className="mb-4 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
          {actionError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <button
          onClick={onEdit}
          disabled={!canManageTemplate}
          title={canManageTemplate ? 'Edit this template fragment.' : 'Writer or admin role is required.'}
          className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold ${canManageTemplate
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
        >
          <Edit3 size={16} /> Edit Template
        </button>
        <button
          onClick={onDelete}
          disabled={!canManageTemplate || deleting}
          title={canManageTemplate ? 'Delete this template if it is not used by a project.' : 'Writer or admin role is required.'}
          className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold border ${canManageTemplate && !deleting
              ? 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50'
              : 'bg-white border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
        >
          <Trash2 size={16} /> {deleting ? 'Deleting...' : 'Delete'}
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
          className={`flex items-center gap-2 py-4 px-4 text-xs font-bold border-b-2 transition-all ${activeTab === tab.id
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

function TemplateTabBody({
  activeTab,
  template,
  projects = [],
  exactImpact,
  impactLoading,
  impactError,
}) {
  const formattedRawContent = formatConfigContent(
    template.format,
    template.rawContent,
    template.parsedContent,
  );
  const fallbackImpact = useMemo(() => buildTemplateImpact(projects, template), [projects, template]);
  const impact = useMemo(
    () => exactImpact ? groupTemplateImpactRows(exactImpact) : fallbackImpact,
    [exactImpact, fallbackImpact],
  );

  return (
    <div className="p-6">
      {activeTab === 'definition' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <TemplateMeta label="Format" value={template.format} />
            <TemplateMeta label="Type" value={template.templateType?.name} />
            <TemplateMeta label="Version" value={`v${template.version}`} />
            <TemplateMeta label="Updated" value={formatDateTimeToSecond(template.updatedAt)} />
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
              <span>{template.keysCount} values</span>
            </div>
            <pre className="min-h-40 p-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {formatParsedContent(template.parsedContent)}
            </pre>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Detected values</span>
              <span>Fragment preview</span>
            </div>
            {template.keys.length === 0 ? (
              <p className="p-4 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400">
                No values detected in parsed content.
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

      {activeTab === 'impact' ? (
        <TemplateImpactView
          template={template}
          impact={impact}
          loading={impactLoading}
          error={impactError}
          exact={Boolean(exactImpact)}
        />
      ) : null}
    </div>
  );
}

function TemplateImpactView({ template, impact, loading, error, exact }) {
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

function ProjectImpactCard({ item, expanded, expandedFactories, onToggle, onToggleFactory }) {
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

function FactoryImpactGroup({ factory, expanded, onToggle }) {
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

function TemplateMeta({ label, value }) {
  return (
    <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-xs font-semibold text-slate-700 mt-1 break-words">{value || '—'}</p>
    </div>
  );
}

export function TemplateChangeRequestModal({ draft, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isDelete = draft.action === 'delete';
  const template = draft.template;
  const targetName = isDelete ? template?.name : draft.payload?.name;
  const canSubmit = !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ reason: reason.trim() || 'No description provided.' });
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
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[60]"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[12vh] mx-auto w-[min(760px,92vw)] max-h-[82vh] bg-white rounded-2xl shadow-2xl z-[70] overflow-hidden border border-slate-200 flex flex-col"
      >
        <div className={`px-6 py-5 border-b flex items-start justify-between gap-4 shrink-0 ${isDelete ? 'bg-rose-50 border-rose-100' : 'bg-indigo-50 border-indigo-100'
          }`}>
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl text-white ${isDelete ? 'bg-rose-600' : 'bg-indigo-600'}`}>
              {isDelete ? <Trash2 size={18} /> : <Edit3 size={18} />}
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${isDelete ? 'text-rose-600' : 'text-indigo-600'}`}>
                Change Request Conversation
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-950">
                {isDelete ? 'Request template deletion' : 'Request template update'}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                This will open a pending CR. The template will not change until an approver approves it.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-white/70">
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        <div className={`p-6 space-y-4 flex-1 overflow-y-auto ${scrollbar.scrollbar}`}>
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TemplateMeta label="Template" value={targetName} />
            <TemplateMeta label="Action" value={isDelete ? 'delete' : 'update'} />
          </section>

          {!isDelete ? (
            <section className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-700">Proposed content preview</p>
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap bg-slate-950 text-slate-100 p-4 text-xs leading-relaxed">
                {draft.payload?.rawContent ?? ''}
              </pre>
            </section>
          ) : (
            <section className="rounded-xl border border-rose-100 bg-rose-50 p-4 flex gap-3">
              <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <p className="text-sm text-rose-900">
                Delete requests are reviewed before they apply. If approved, the template will be removed from active template lists while version history remains available.
              </p>
            </section>
          )}

          <section className="space-y-2">
            <ModalLabel>Conversation message</ModalLabel>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Describe why this template change is needed, rollout context, and anything reviewers should check..."
              rows={6}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm resize-none focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <p className="text-xs text-slate-400">
              Optional. If left blank, the CR reason will show "No description provided."
            </p>
          </section>

          {error ? (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
              {error}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            {canSubmit ? 'Ready to open a pending change request.' : 'Opening change request...'}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!canSubmit}
              className={`px-4 py-2 rounded-lg text-sm font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed ${isDelete ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
            >
              {submitting ? 'Opening CR...' : 'Open change request'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatDateTimeToSecond(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return String(value).slice(0, 19).replace('T', ' ');
  return date.toLocaleString(undefined, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function buildTemplateTypeSummaries(templateTypes, templates) {
  const summaries = new Map();

  templateTypes.forEach((type) => {
    const id = getTemplateTypeId(type);
    if (!id) return;
    summaries.set(id, {
      id,
      name: type.name ?? type.code ?? 'Untitled type',
      description: type.description,
      count: 0,
      warningCount: 0,
    });
  });

  templates.forEach((template) => {
    const id = getTemplateTypeId(template.templateType);
    if (!id) return;
    if (!summaries.has(id)) {
      summaries.set(id, {
        id,
        name: template.templateType?.name ?? template.templateType?.code ?? 'Untitled type',
        description: template.templateType?.description,
        count: 0,
        warningCount: 0,
      });
    }
    const summary = summaries.get(id);
    summary.count += 1;
    if (template.keyConsistency && !template.keyConsistency.consistent) {
      summary.warningCount += 1;
    }
  });

  return Array.from(summaries.values()).sort((left, right) => left.name.localeCompare(right.name));
}

function getTemplateTypeId(type) {
  const id = type?.id ?? type?.code ?? type?.name;
  return id == null ? null : String(id);
}

function slugifyTemplateTypeCode(name) {
  const normalized = [];
  let previousUnderscore = false;
  for (const character of String(name ?? '').trim().toLowerCase()) {
    if ((character >= 'a' && character <= 'z') || (character >= '0' && character <= '9')) {
      normalized.push(character);
      previousUnderscore = false;
    } else if (!previousUnderscore) {
      normalized.push('_');
      previousUnderscore = true;
    }
  }
  while (normalized[0] === '_') normalized.shift();
  while (normalized.at(-1) === '_') normalized.pop();
  return normalized.join('');
}

function uniqueTemplateTypeCode(name, templateTypes) {
  const baseCode = slugifyTemplateTypeCode(name);
  if (!baseCode) return '';

  const usedCodes = new Set(
    templateTypes
      .map((type) => String(type.code ?? '').toLowerCase())
      .filter(Boolean),
  );

  if (!usedCodes.has(baseCode)) return baseCode;

  let suffix = 2;
  let candidate = `${baseCode}_${suffix}`;
  while (usedCodes.has(candidate)) {
    suffix += 1;
    candidate = `${baseCode}_${suffix}`;
  }
  return candidate;
}

function buildTemplateImpact(projects, template) {
  const templateId = normalizeId(template.id);
  const templateName = template.name;

  return projects
    .map((project) => {
      const selections = project.templateSelections ?? [];
      const directSelection = selections.find((selection) => templateMatches(selection, templateId, templateName));
      const nameSelection = (project.templates ?? []).includes(templateName);
      const scopes = findScopeTemplateMatches(project.scopes ?? [], templateId, templateName);

      if (!directSelection && !nameSelection && scopes.length === 0) {
        return null;
      }

      return {
        key: `${project.id ?? project.name}-project-default`,
        projectId: project.id,
        projectName: project.name ?? project.projectName ?? 'Untitled project',
        projectCode: project.code ?? project.projectCode ?? '—',
        siteName: scopes[0]?.siteName ?? 'Project default',
        siteCode: scopes[0]?.siteCode ?? 'default',
        environments: scopes.length ? scopes : [{
          key: `${project.id ?? project.name}-default-env`,
          scopeId: '—',
          environmentName: 'Default',
          environmentCode: 'default',
          priority: directSelection?.priority,
          overridden: false,
          overrideCount: 0,
        }],
      };
    })
    .filter(Boolean);
}

function groupTemplateImpactRows(rows) {
  const groups = new Map();

  for (const row of rows ?? []) {
    const key = `${row.projectId}-${row.siteId ?? row.siteCode ?? row.siteName ?? 'global'}`;
    if (!groups.has(key)) {
      groups.set(key, {
        key,
        projectId: row.projectId,
        projectCode: row.projectCode,
        projectName: row.projectName,
        siteId: row.siteId,
        siteCode: row.siteCode,
        siteName: row.siteName ?? 'Global',
        environments: [],
      });
    }

    groups.get(key).environments.push({
      key: `${row.scopeId}-${row.environmentId ?? row.environmentCode ?? row.environmentName ?? 'default'}`,
      scopeId: row.scopeId,
      environmentId: row.environmentId,
      environmentCode: row.environmentCode,
      environmentName: row.environmentName ?? 'Default',
      priority: row.priority,
      overridden: Boolean(row.overridden),
      overrideCount: row.overrideCount ?? 0,
    });
  }

  return Array.from(groups.values());
}

function groupImpactByProject(factoryGroups) {
  const projects = new Map();

  for (const factory of factoryGroups ?? []) {
    const projectKey = normalizeId(factory.projectId) || factory.projectName || factory.projectCode;
    if (!projects.has(projectKey)) {
      projects.set(projectKey, {
        key: projectKey,
        projectId: factory.projectId,
        projectCode: factory.projectCode,
        projectName: factory.projectName,
        factories: [],
        fileCount: 0,
      });
    }

    const project = projects.get(projectKey);
    project.factories.push(factory);
    project.fileCount += factory.environments.length;
  }

  return Array.from(projects.values());
}

function findScopeTemplateMatches(scopes, templateId, templateName) {
  return scopes.flatMap((scope) => {
    const sections = scope.sections ?? scope.configSections ?? scope.templates ?? [];
    return sections
      .filter((section) => templateMatches(section, templateId, templateName))
      .map((section) => ({
        key: `${scope.id ?? scope.scopeId ?? 'scope'}-${section.templateId ?? section.templateName ?? section.id ?? templateName}`,
        scopeId: scope.id ?? scope.scopeId ?? '—',
        siteName: scope.siteName ?? scope.siteCode ?? 'Global',
        siteCode: scope.siteCode,
        environmentName: scope.environmentName ?? scope.environmentCode ?? 'Default',
        environmentCode: scope.environmentCode,
        priority: section.priority,
      }));
  });
}

function templateMatches(candidate, templateId, templateName) {
  if (!candidate) return false;
  const candidateId = normalizeId(candidate.templateId ?? candidate.id);
  const candidateName = candidate.templateName ?? candidate.name;
  return (templateId && candidateId === templateId) || (templateName && candidateName === templateName);
}

function normalizeId(value) {
  return value === undefined || value === null ? '' : String(value);
}

function CreateTemplateModal({ onClose, onCreate, templateTypes, templates }) {
  return (
    <TemplateFormModal
      mode="create"
      onClose={onClose}
      onSubmit={onCreate}
      templateTypes={templateTypes}
      templates={templates}
    />
  );
}

function ImportTemplateModal({ onClose, onCreate, templateTypes, templates }) {
  const [templateTypeId, setTemplateTypeId] = useState(templateTypes[0]?.id ?? '');
  const [fileName, setFileName] = useState('');
  const [rawContent, setRawContent] = useState('');
  const [format, setFormat] = useState('yaml');
  const [parsedContent, setParsedContent] = useState(null);
  const [parseError, setParseError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const baseline = findBaselineTemplate(templateTypeId, templates);
  const baselineKeys = useMemo(
    () => baseline?.parsedContent ? leafPathsFromValue(baseline.parsedContent) : [],
    [baseline],
  );
  const importedKeys = useMemo(
    () => parsedContent ? leafPathsFromValue(parsedContent) : [],
    [parsedContent],
  );
  const keyCheck = useMemo(
    () => compareKeySets(baselineKeys, importedKeys),
    [baselineKeys, importedKeys],
  );
  const importedValues = useMemo(
    () => parsedContent ? flattenShapeFields(parsedContent) : [],
    [parsedContent],
  );
  const canSubmit = Boolean(
    templateTypeId
    && fileName
    && rawContent.trim()
    && parsedContent
    && !parseError
    && keyCheck.consistent
    && !submitting,
  );

  const readFile = (file) => {
    if (!file) return;

    const nextFormat = detectTemplateFileFormat(file.name);
    setFileName(file.name);
    setFormat(nextFormat);
    setParseError(null);
    setSubmitError(null);

    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      setRawContent(text);
      const parsed = parseTemplateFile(text, nextFormat);
      setParsedContent(parsed.value);
      setParseError(parsed.error);
    };
    reader.onerror = () => {
      setParsedContent(null);
      setParseError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      await onCreate({
        name: fileName,
        format,
        templateTypeId,
        rawContent,
      });
      onClose();
    } catch (error) {
      setSubmitError(error.message);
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
        className="fixed inset-x-0 top-[4vh] mx-auto w-[min(1120px,96vw)] max-h-[92vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Upload size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Import Template</h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload a JSON or YAML variant and validate its keys against the selected template type.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto p-6 space-y-5 ${scrollbar.scrollbar}`}>
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5">
            <section className="space-y-4">
              <div>
                <ModalLabel>Template type</ModalLabel>
                <select
                  value={templateTypeId}
                  onChange={(event) => {
                    setTemplateTypeId(event.target.value);
                    setSubmitError(null);
                  }}
                  className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  <option value="">Select template type</option>
                  {templateTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-slate-400">
                  Baseline: {baseline?.name ?? 'No existing variant. This import becomes the first baseline.'}
                </p>
              </div>

              <label className="block">
                <ModalLabel>Template file</ModalLabel>
                <div className="mt-2 rounded-lg border-2 border-dashed border-slate-200 p-6 text-center hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept=".json,.yaml,.yml,application/json,text/yaml,text/plain"
                    className="hidden"
                    onChange={(event) => readFile(event.target.files?.[0])}
                  />
                  <FileUp size={28} className="mx-auto text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    {fileName || 'Click to choose file'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">Supports .json .yaml .yml</p>
                </div>
              </label>

              <KeyCheckPanel
                parseError={parseError}
                baselineKeys={baselineKeys}
                importedKeys={importedKeys}
                keyCheck={keyCheck}
              />
            </section>

            <section className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900">Imported values</p>
                    <p className="text-xs text-slate-500">
                      Matching keys are mapped into values for the new template.
                    </p>
                  </div>
                  <Badge variant={keyCheck.consistent ? 'green' : 'orange'}>
                    {importedKeys.length} keys
                  </Badge>
                </div>
                <div className="max-h-[360px] overflow-y-auto">
                  {importedValues.length ? (
                    importedValues.map((field) => {
                      const unknown = keyCheck.extra.includes(field.path);
                      return (
                        <div
                          key={field.path}
                          className={`grid grid-cols-[minmax(180px,260px)_1fr] gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 ${unknown ? 'bg-amber-50/70' : 'bg-white'
                            }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-semibold text-slate-800 break-words">{field.path}</p>
                            {unknown ? (
                              <p className="mt-1 text-[11px] text-amber-700">This key does not exist in the selected type baseline.</p>
                            ) : null}
                          </div>
                          <p className="text-sm text-slate-700 break-words">{field.value || '""'}</p>
                        </div>
                      );
                    })
                  ) : (
                    <p className="px-4 py-10 text-center text-sm text-slate-400">
                      Upload a file to preview values.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-950 overflow-hidden">
                <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Raw preview</p>
                  <span className="text-[10px] text-slate-500 uppercase">{format}</span>
                </div>
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap p-4 text-xs leading-relaxed text-slate-100">
                  {rawContent || 'No file selected.'}
                </pre>
              </div>
            </section>
          </div>

          {submitError ? (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
              {submitError}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {canSubmit
              ? 'Ready to create this template variant.'
              : 'Select a type and upload a file with matching keys.'}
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
              {submitting ? 'Importing...' : 'Import template'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function KeyCheckPanel({ parseError, baselineKeys, importedKeys, keyCheck }) {
  if (parseError) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 flex gap-2">
        <AlertCircle size={15} className="text-rose-500 shrink-0 mt-0.5" />
        <p className="text-xs text-rose-700">{parseError}</p>
      </div>
    );
  }

  if (importedKeys.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
        Upload a file to compare keys.
      </div>
    );
  }

  if (baselineKeys.length === 0) {
    return (
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
        This type has no baseline template yet. The imported keys will define the first variant structure.
      </div>
    );
  }

  if (keyCheck.consistent) {
    return (
      <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-700">
        Key check passed. Imported keys match the selected template type.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-3">
      <div className="flex gap-2">
        <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
        <p className="text-xs font-semibold text-amber-800">
          Key mismatch. Fix the file or choose another template type before importing.
        </p>
      </div>
      {keyCheck.missing.length ? (
        <MismatchList title="Missing required keys" keys={keyCheck.missing} />
      ) : null}
      {keyCheck.extra.length ? (
        <MismatchList title="Keys not defined in this type" keys={keyCheck.extra} />
      ) : null}
    </div>
  );
}

function MismatchList({ title, keys }) {
  return (
    <div>
      <p className="text-[10px] font-bold text-amber-800 uppercase tracking-widest">{title}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {keys.map((key) => (
          <span key={key} className="rounded bg-white/70 border border-amber-200 px-2 py-1 text-[11px] font-mono text-amber-900">
            {key}
          </span>
        ))}
      </div>
    </div>
  );
}

export function TemplateFormModal({ mode = 'create', initialTemplate = null, onClose, onSubmit, templateTypes, templates = [] }) {
  const isEdit = mode === 'edit';
  const initialTypeId = initialTemplate?.templateType?.id ?? templateTypes[0]?.id ?? '';
  const initialFormat = initialTemplate?.format ?? 'yaml';
  const initialShape = initialTemplate
    ? null
    : buildInitialTemplateShape(initialTypeId, templates);
  const initialRawContent = initialTemplate
    ? formatConfigContent(initialTemplate.format, initialTemplate.rawContent, initialTemplate.parsedContent)
    : serializeTemplateShape(initialShape, initialFormat);
  const [name, setName] = useState(initialTemplate?.name ?? '');
  const [format, setFormat] = useState(initialFormat);
  const [templateTypeId, setTemplateTypeId] = useState(initialTypeId);
  const [rawContent, setRawContent] = useState(initialRawContent);
  const [formShape, setFormShape] = useState(initialShape);
  const [showRawEditor, setShowRawEditor] = useState(false);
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
        className="fixed inset-x-0 top-[4vh] mx-auto w-[min(1120px,96vw)] max-h-[92vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Box size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{isEdit ? 'Propose Template Change' : 'Create Template'}</h3>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? 'Edits are proposed as a change request and apply only once approved.'
                  : 'Paste a small YAML or JSON config fragment.'}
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
                onChange={(event) => {
                  const nextTypeId = event.target.value;
                  setTemplateTypeId(nextTypeId);
                  if (!isEdit) {
                    const nextShape = buildInitialTemplateShape(nextTypeId, templates);
                    setFormShape(nextShape);
                    setRawContent(serializeTemplateShape(nextShape, format));
                  }
                }}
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
                  onClick={() => {
                    setFormat('yaml');
                    if (!isEdit) {
                      setRawContent(serializeTemplateShape(formShape, 'yaml'));
                    }
                  }}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${format === 'yaml'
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
                    setRawContent((current) => (
                      isEdit
                        ? formatConfigContent('json', current, null)
                        : serializeTemplateShape(formShape, 'json')
                    ));
                  }}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${format === 'json'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                >
                  JSON
                </button>
              </div>
              {isEdit ? (
                <>
                  <select
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                  <p className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                    After you submit this edit, a change-request conversation will open so you can explain the reason for reviewers.
                  </p>
                </>
              ) : null}
            </section>

            {!isEdit ? (
              <TemplateValueForm
                shape={formShape}
                onChange={(nextShape) => {
                  setFormShape(nextShape);
                  setRawContent(serializeTemplateShape(nextShape, format));
                }}
              />
            ) : (
              <RawConfigEditor
                rawContent={rawContent}
                onRawContentChange={setRawContent}
                helperText="Edit the raw config fragment directly. The backend will parse and version this update."
              />
            )}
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
            {!isEdit ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRawEditor((current) => !current)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Advanced raw config
                  <ChevronRight
                    size={14}
                    className={`transition-transform ${showRawEditor ? 'rotate-90' : ''}`}
                  />
                </button>
                {showRawEditor ? (
                  <div className="p-4 border-t border-slate-100">
                    <RawConfigEditor
                      rawContent={rawContent}
                      onRawContentChange={(nextRawContent) => {
                        setRawContent(nextRawContent);
                      }}
                      helperText="Advanced mode edits raw YAML/JSON. Key-value inputs will not be updated from raw edits."
                      compact
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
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
              ? isEdit ? 'Ready to open a change request.' : 'Ready to create.'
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
                ? isEdit ? 'Opening...' : 'Creating...'
                : isEdit ? 'Open change request' : 'Create template'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function TemplateValueForm({ shape, onChange }) {
  const fields = flattenShapeFields(shape);

  if (fields.length === 0) {
    return (
      <section className="space-y-3">
        <ModalLabel>Template values</ModalLabel>
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">
          Select a template type to initialize editable keys.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <ModalLabel>Template values</ModalLabel>
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {fields.length} keys
        </span>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {fields.map((field) => (
          <div
            key={field.path}
            className="grid grid-cols-[minmax(180px,260px)_1fr] gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0"
          >
            <div className="min-w-0">
              <p className="text-xs font-mono font-semibold text-slate-800 break-words">{field.path}</p>
              <p className="mt-1 text-[11px] text-slate-400">Fill this value for the selected type.</p>
            </div>
            <input
              value={field.value}
              onChange={(event) => onChange(setShapeValue(shape, field.path, event.target.value))}
              placeholder="Enter value"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400">
        These fields preserve the template type key structure. The raw config preview is generated automatically.
      </p>
    </section>
  );
}

function RawConfigEditor({ rawContent, onRawContentChange, helperText, compact = false }) {
  return (
    <section className="space-y-3">
      <ModalLabel>Raw config fragment</ModalLabel>
      <textarea
        value={rawContent}
        onChange={(event) => onRawContentChange(event.target.value)}
        rows={compact ? 10 : 16}
        spellCheck={false}
        className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
      />
      <p className="text-xs text-slate-400">{helperText}</p>
    </section>
  );
}

function buildInitialTemplateShape(templateTypeId, templates) {
  const baseline = findBaselineTemplate(templateTypeId, templates);
  return baseline?.parsedContent
    ? blankTemplateShape(baseline.parsedContent)
    : { value: '' };
}

function findBaselineTemplate(templateTypeId, templates) {
  if (!templateTypeId) return null;

  const sameType = templates.filter((template) => template.templateType?.id === templateTypeId);
  return sameType.find((template) => template.status === 'active') ?? sameType[0] ?? null;
}

function detectTemplateFileFormat(fileName) {
  const ext = String(fileName).toLowerCase().split('.').pop();
  if (ext === 'json') return 'json';
  return 'yaml';
}

function parseTemplateFile(rawContent, format) {
  try {
    if (format === 'json') {
      return { value: JSON.parse(rawContent), error: null };
    }

    return { value: parseSimpleYaml(rawContent), error: null };
  } catch (error) {
    return {
      value: null,
      error: error.message || `Could not parse ${String(format).toUpperCase()} file.`,
    };
  }
}

function parseSimpleYaml(rawContent) {
  const root = {};
  const stack = [{ indent: -1, value: root }];
  const lines = String(rawContent)
    .split(/\r?\n/)
    .map((line) => line.replace(/\t/g, '  '))
    .filter((line) => line.trim() && !line.trim().startsWith('#'));

  for (const line of lines) {
    const indent = line.match(/^\s*/)?.[0].length ?? 0;
    const trimmed = line.trim();

    if (trimmed.startsWith('- ')) {
      throw new Error('YAML arrays are not supported by the template import parser yet.');
    }

    const separatorIndex = trimmed.indexOf(':');
    if (separatorIndex < 0) {
      throw new Error(`Invalid YAML line: ${trimmed}`);
    }

    const key = trimmed.slice(0, separatorIndex).trim();
    const rawValue = trimmed.slice(separatorIndex + 1).trim();
    if (!key) {
      throw new Error(`Invalid YAML key in line: ${trimmed}`);
    }

    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }

    const parent = stack[stack.length - 1].value;
    if (rawValue === '') {
      parent[key] = {};
      stack.push({ indent, value: parent[key] });
    } else {
      parent[key] = parseYamlScalar(rawValue);
    }
  }

  return root;
}

function parseYamlScalar(value) {
  const unquoted = value.replace(/^['"]|['"]$/g, '');
  if (unquoted === 'null') return null;
  if (unquoted === 'true') return true;
  if (unquoted === 'false') return false;
  if (/^-?\d+(\.\d+)?$/.test(unquoted)) return Number(unquoted);
  return unquoted;
}

function leafPathsFromValue(value) {
  return flattenShapeFields(value)
    .map((field) => field.path)
    .sort();
}

function compareKeySets(baselineKeys, importedKeys) {
  if (baselineKeys.length === 0) {
    return { consistent: importedKeys.length > 0, missing: [], extra: [] };
  }

  const baseline = new Set(baselineKeys);
  const imported = new Set(importedKeys);
  const missing = baselineKeys.filter((key) => !imported.has(key));
  const extra = importedKeys.filter((key) => !baseline.has(key));

  return {
    consistent: missing.length === 0 && extra.length === 0,
    missing,
    extra,
  };
}

function blankTemplateShape(value) {
  if (Array.isArray(value)) {
    return value.map(blankTemplateShape);
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [key, blankTemplateShape(child)]),
    );
  }

  return '';
}

function flattenShapeFields(value, path = []) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      return [{ path: formatShapePath(path), value: '' }];
    }
    return value.flatMap((item, index) => flattenShapeFields(item, [...path, `[${index}]`]));
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      return [{ path: formatShapePath(path), value: '' }];
    }
    return entries.flatMap(([key, child]) => flattenShapeFields(child, [...path, key]));
  }

  return [{ path: formatShapePath(path), value: value == null ? '' : String(value) }];
}

function setShapeValue(shape, path, value) {
  const segments = parseShapePath(path);
  return setShapeValueAtPath(shape, segments, value);
}

function setShapeValueAtPath(current, segments, value) {
  if (segments.length === 0) {
    return value;
  }

  const [head, ...rest] = segments;
  if (typeof head === 'number') {
    const nextArray = Array.isArray(current) ? [...current] : [];
    nextArray[head] = setShapeValueAtPath(nextArray[head], rest, value);
    return nextArray;
  }

  return {
    ...(current && typeof current === 'object' && !Array.isArray(current) ? current : {}),
    [head]: setShapeValueAtPath(current?.[head], rest, value),
  };
}

function formatShapePath(path) {
  if (path.length === 0) return 'value';
  return path.join('.').replaceAll('.[', '[');
}

function parseShapePath(path) {
  if (path === 'value') return [];

  return path
    .replaceAll('[', '.[')
    .split('.')
    .filter(Boolean)
    .map((segment) => (
      segment.startsWith('[')
        ? Number(segment.slice(1, -1))
        : segment
    ));
}

function serializeTemplateShape(shape, format) {
  if (String(format).toLowerCase() === 'json') {
    return JSON.stringify(shape, null, 2);
  }

  return toYaml(shape);
}

function toYaml(value, indent = 0) {
  const space = ' '.repeat(indent);

  if (Array.isArray(value)) {
    if (value.length === 0) return `${space}[]`;

    return value.map((item) => {
      if (item && typeof item === 'object') {
        return `${space}-\n${toYaml(item, indent + 2)}`;
      }
      return `${space}- ${yamlScalar(item)}`;
    }).join('\n');
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) return `${space}{}`;

    return entries.map(([key, child]) => {
      if (child && typeof child === 'object') {
        return `${space}${key}:\n${toYaml(child, indent + 2)}`;
      }
      return `${space}${key}: ${yamlScalar(child)}`;
    }).join('\n');
  }

  return `${space}${yamlScalar(value)}`;
}

function yamlScalar(value) {
  if (value === '') return '""';
  if (value === null) return 'null';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  return JSON.stringify(String(value));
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
                  className={`w-full flex items-center gap-3 px-6 py-3 text-left border-b border-slate-50 last:border-b-0 transition-colors ${already
                      ? 'bg-slate-50/50 cursor-not-allowed'
                      : checked
                        ? 'bg-indigo-50'
                        : 'hover:bg-slate-50'
                    }`}
                >
                  <div
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${already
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
                      className={`text-sm font-semibold truncate ${already ? 'text-slate-400' : 'text-slate-900'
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
