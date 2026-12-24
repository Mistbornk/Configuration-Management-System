import { useState, useMemo, useEffect } from 'react';
import { applyTemplateToProject } from '../api/workspace.js';
import { SectionHeader, Card, Badge } from '../components/ui/index.js';
import { Box, Upload, Edit3, Search, AlertTriangle, ChevronRight } from 'lucide-react';
import { badgeVariant } from '../lib/badgeVariant.js';
import { AnimatePresence } from 'framer-motion';
import { buildTemplateTypeSummaries, getTemplateTypeId, formatDateTimeToSecond } from '../components/templates/helpers.js';
import { TemplateTypeCard, TemplateTypeManagementModal } from '../components/templates/TemplateTypeManagementModal.jsx';
import { TemplateDetailModal } from '../components/templates/TemplateDetailModal.jsx';
import { CreateTemplateModal, TemplateFormModal } from '../components/templates/TemplateFormModal.jsx';
import { ImportTemplateModal } from '../components/templates/ImportTemplateModal.jsx';
import { TemplateChangeRequestModal } from '../components/templates/TemplateChangeRequestModal.jsx';
import { ApplyToProjectModal } from '../components/templates/ApplyToProjectModal.jsx';

export function Templates({
  templates,
  referenceTemplates,
  referenceProjects,
  onPrepareReferences = (open) => open(),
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
  const allTemplates = referenceTemplates ?? templates;
  const allProjects = referenceProjects ?? projects;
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

  const handleApply = async (template, projectNames) => {
    const failures = [];
    for (const name of projectNames) {
      const project = allProjects.find((entry) => entry.name === name);
      try {
        const updated = await applyTemplateToProject(project, template, token);
        setProjects((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      } catch (error) { failures.push(name + ': ' + error.message); }
    }
    if (failures.length) throw new Error('Some projects were not saved: ' + failures.join('; '));
    setApplyingTemplate(null);
    setNotification?.('Template selections saved.');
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
                onPrepareReferences(() => setShowCreate(true));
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
                onPrepareReferences(() => setShowImport(true));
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
            onClick={() => onPrepareReferences(() => setShowManageTypes(true))}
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
            onApply={() => onPrepareReferences(() => setApplyingTemplate(selected))}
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
            templates={allTemplates}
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
            templates={allTemplates}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {showImport && canCreateTemplate ? (
          <ImportTemplateModal
            token={token}
            onClose={() => setShowImport(false)}
            onCreate={handleCreate}
            templateTypes={templateTypes}
            templates={allTemplates}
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
            projects={allProjects}
            onClose={() => setApplyingTemplate(null)}
            onApply={(names) => handleApply(applyingTemplate, names)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
export { TemplateDetailModal } from '../components/templates/TemplateDetailModal.jsx';
export { TemplateFormModal } from '../components/templates/TemplateFormModal.jsx';
export { TemplateChangeRequestModal } from '../components/templates/TemplateChangeRequestModal.jsx';
