import { useState, useEffect, useMemo } from 'react';
import { fetchSessions } from '../api/versions.js';
import { fetchChangeRequests } from '../api/changeRequests.js';
import { SectionHeader, Card } from '../components/ui/index.js';
import { Layers, Search as SearchIcon } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { TemplateDetailModal } from '../components/templates/TemplateDetailModal.jsx';
import { TemplateFormModal } from '../components/templates/TemplateFormModal.jsx';
import { TemplateChangeRequestModal } from '../components/templates/TemplateChangeRequestModal.jsx';
import { buildSearchRecords, buildTemplateTypeOptions, getDiffRole } from '../components/search/helpers.js';
import { ConfigDiffWorkbench } from '../components/search/ConfigDiffWorkbench.jsx';
import { SearchResultCard } from '../components/search/SearchResultCard.jsx';
import { SelectedFileViewer } from '../components/search/SelectedFileViewer.jsx';

export const TYPE_FILTERS = ['All', 'Templates', 'Projects', 'Change Requests', 'Audit'];

export function Search({
  projects = [],
  templates = [],
  templateTypes = [],
  token,
  onUpdateTemplate,
  onDeleteTemplate,
  onOpenImpact,
  onProposeChange,
  onFetchTemplateImpact,
  canManageTemplate = true,
}) {
  const [query, setQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [templateTypeFilter, setTemplateTypeFilter] = useState('all');
  const [selectedFile, setSelectedFile] = useState(null);
  const [selectedTemplateId, setSelectedTemplateId] = useState(null);
  const [templateActiveTab, setTemplateActiveTab] = useState('definition');
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateActionError, setTemplateActionError] = useState(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState(null);
  const [impactByTemplateId, setImpactByTemplateId] = useState({});
  const [impactLoadingId, setImpactLoadingId] = useState(null);
  const [impactErrorByTemplateId, setImpactErrorByTemplateId] = useState({});
  const [changeRequestDraft, setChangeRequestDraft] = useState(null);
  const [diffSelections, setDiffSelections] = useState([]);
  const [changeRequests, setChangeRequests] = useState([]);
  const [auditSessions, setAuditSessions] = useState([]);
  const [activityError, setActivityError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchSessions(token).then((rows) => { if (!cancelled) setAuditSessions(rows); })
      .catch((error) => { if (!cancelled) setActivityError(error.message); });
    return () => { cancelled = true; };
  }, [token]);

  useEffect(() => {
    let cancelled = false;
    fetchChangeRequests(token)
      .then((rows) => {
        if (!cancelled) setChangeRequests(rows);
      })
      .catch(() => {
        if (!cancelled) setChangeRequests([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const records = useMemo(
    () => buildSearchRecords({ projects, templates, changeRequests, auditSessions }),
    [projects, templates, changeRequests, auditSessions],
  );
  const templateTypeOptions = useMemo(
    () => buildTemplateTypeOptions(templateTypes, templates),
    [templateTypes, templates],
  );
  const trimmedQuery = query.trim().toLowerCase();

  const filteredRecords = useMemo(() => {
    return records.filter((record) => {
      const matchesType = typeFilter === 'All' || record.type === typeFilter;
      const matchesTemplateType =
        templateTypeFilter === 'all'
          || (record.type === 'Templates' && record.templateTypeId === templateTypeFilter);
      const matchesQuery =
        trimmedQuery.length === 0 || record.searchText.includes(trimmedQuery);

      return matchesType && matchesTemplateType && matchesQuery;
    });
  }, [records, templateTypeFilter, trimmedQuery, typeFilter]);

  const resultLabel = filteredRecords.length === 1 ? 'result' : 'results';
  const [leftConfig, rightConfig] = diffSelections;
  const selectedTemplate = selectedTemplateId
    ? templates.find((template) => String(template.id) === String(selectedTemplateId)) ?? null
    : null;
  const canEditTemplate = canManageTemplate && Boolean(onUpdateTemplate && onDeleteTemplate);

  useEffect(() => {
    if (!selectedTemplate?.id || templateActiveTab !== 'impact' || !onFetchTemplateImpact) return;
    if (impactByTemplateId[selectedTemplate.id]) return;

    let cancelled = false;
    setImpactLoadingId(selectedTemplate.id);
    setImpactErrorByTemplateId((current) => ({ ...current, [selectedTemplate.id]: null }));

    onFetchTemplateImpact(selectedTemplate.id, token)
      .then((impact) => {
        if (cancelled) return;
        setImpactByTemplateId((current) => ({ ...current, [selectedTemplate.id]: impact }));
      })
      .catch((error) => {
        if (cancelled) return;
        setImpactErrorByTemplateId((current) => ({
          ...current,
          [selectedTemplate.id]: error.message ?? 'Failed to load template impact.',
        }));
      })
      .finally(() => {
        if (!cancelled) setImpactLoadingId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [impactByTemplateId, onFetchTemplateImpact, selectedTemplate?.id, templateActiveTab, token]);

  const openRecord = (record) => {
    if (record?.type === 'Templates' && record.sourceId) {
      setSelectedTemplateId(record.sourceId);
      setTemplateActiveTab('definition');
      setTemplateActionError(null);
      return;
    }
    setSelectedFile(record);
  };

  const handleUpdateTemplate = async (templateUpdate) => {
    setTemplateActionError(null);
    setEditingTemplate(null);
    setChangeRequestDraft({
      action: 'update',
      template: templates.find((template) => template.id === templateUpdate.id) ?? editingTemplate,
      payload: templateUpdate,
    });
    return templateUpdate;
  };

  const handleDeleteTemplate = (template) => {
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
      setSelectedTemplateId(null);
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

  const toggleDiffSelection = (record) => {
    if (record.type !== 'Templates' && record.type !== 'Projects') return;

    setDiffSelections((current) => {
      if (current.some((item) => item.id === record.id)) {
        return current.filter((item) => item.id !== record.id);
      }

      if (record.type === 'Projects') {
        const projectSelections = current.filter((item) => item.type === 'Projects');
        if (projectSelections.length >= 2) {
          return [projectSelections[1], record];
        }
        return [...projectSelections, record];
      }

      const sameTypeSelections = current.filter(
        (item) => item.type === 'Templates' && item.templateTypeId === record.templateTypeId,
      );

      if (sameTypeSelections.length >= 2) {
        return [sameTypeSelections[1], record];
      }

      return [...sameTypeSelections, record];
    });
  };

  return (
    <div className="space-y-6">
      {activityError ? <p role="alert">Could not load audit history: {activityError}</p> : null}
      <SectionHeader
        title="Search"
        description="Find templates, projects, change requests, and audit records. Compare same-type template variants when values need to be checked."
      />

      <Card className="p-4">
        <div className="flex flex-col gap-4">
          <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4">
            <div className="flex gap-2 flex-wrap">
              {TYPE_FILTERS.map((type) => (
                <button
                  key={type}
                  onClick={() => {
                    setTypeFilter(type);
                    if (type !== 'Templates') {
                      setTemplateTypeFilter('all');
                    }
                  }}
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

            <label className="min-w-[240px]">
              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest flex items-center gap-1.5 mb-1.5">
                <Layers size={11} />
                Template type
              </span>
              <select
                value={templateTypeFilter}
                onChange={(event) => {
                  const nextType = event.target.value;
                  setTemplateTypeFilter(nextType);
                  if (nextType !== 'all') {
                    setTypeFilter('Templates');
                    setDiffSelections((current) =>
                      current.filter((item) => item.type === 'Templates' && item.templateTypeId === nextType),
                    );
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="all">All template types</option>
                {templateTypeOptions.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="relative">
            <SearchIcon className="absolute left-4 top-3.5 text-slate-400" size={18} />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              type="text"
              autoFocus
              placeholder="Search templates, projects, change requests, audit history, raw content, or parsed content..."
              className="w-full pl-11 pr-4 py-3 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

        </div>
      </Card>

      <div className="flex items-center justify-between">
        <p className="text-sm text-slate-500">
          Showing <span className="font-semibold text-slate-800">{filteredRecords.length}</span> {resultLabel}.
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

      <ConfigDiffWorkbench
        left={leftConfig}
        right={rightConfig}
        onViewFile={openRecord}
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
            onViewFile={openRecord}
            onToggleDiffSelection={toggleDiffSelection}
          />
        ))}
      </div>

      {filteredRecords.length === 0 ? (
        <Card className="p-10 text-center">
          <SearchIcon size={24} className="mx-auto text-slate-300 mb-3" />
          <p className="text-sm font-semibold text-slate-700">No matching records</p>
          <p className="text-xs text-slate-400 mt-1">Try a broader keyword or remove a type filter.</p>
        </Card>
      ) : null}

      <AnimatePresence>
        {selectedFile ? (
          <SelectedFileViewer
            record={selectedFile}
            onClose={() => setSelectedFile(null)}
            onViewRecord={openRecord}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {selectedTemplate ? (
          <TemplateDetailModal
            template={selectedTemplate}
            projects={projects}
            activeTab={templateActiveTab}
            onTabChange={setTemplateActiveTab}
            onClose={() => setSelectedTemplateId(null)}
            onEdit={() => setEditingTemplate(selectedTemplate)}
            onDelete={() => handleDeleteTemplate(selectedTemplate)}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
            canManageTemplate={canEditTemplate}
            actionError={templateActionError}
            deleting={deletingTemplateId === selectedTemplate.id}
            exactImpact={impactByTemplateId[selectedTemplate.id]}
            impactLoading={impactLoadingId === selectedTemplate.id}
            impactError={impactErrorByTemplateId[selectedTemplate.id]}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {editingTemplate && canEditTemplate ? (
          <TemplateFormModal
            mode="edit"
            initialTemplate={editingTemplate}
            onClose={() => {
              setTemplateActionError(null);
              setEditingTemplate(null);
            }}
            onSubmit={handleUpdateTemplate}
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
    </div>
  );
}
