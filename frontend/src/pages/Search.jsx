import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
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
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { auditSessions } from '../data/audits.js';
import { fetchChangeRequests } from '../api/changeRequests.js';
import { templateRows } from '../data/templates.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { formatConfigContent, formatParsedContent } from '../lib/formatConfigContent.js';
import {
  TemplateChangeRequestModal,
  TemplateDetailModal,
  TemplateFormModal,
} from './Templates.jsx';

const TYPE_FILTERS = ['All', 'Templates', 'Projects', 'Change Requests', 'Audit'];

const TYPE_META = {
  Templates: { icon: Layers, variant: 'blue' },
  Projects: { icon: FolderTree, variant: 'green' },
  'Change Requests': { icon: GitPullRequest, variant: 'orange' },
  Audit: { icon: FileClock, variant: 'purple' },
};

export function Search({
  projects = [],
  templates = templateRows,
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
    () => buildSearchRecords({ projects, templates, changeRequests }),
    [projects, templates, changeRequests],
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

function ScopeToken({ icon: Icon, value }) {
  return (
    <span className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-slate-50 border border-slate-200 font-medium text-slate-700">
      <Icon size={11} className="text-slate-400" />
      {value}
    </span>
  );
}

function SearchResultCard({ record, selected, diffRole, onViewFile, onToggleDiffSelection }) {
  const meta = TYPE_META[record.type] ?? TYPE_META.Templates;
  const Icon = meta.icon;
  const canOpen = record.type === 'Templates' || record.type === 'Projects';
  const canDiff = record.type === 'Templates' || record.type === 'Projects';
  const openLabel = record.type === 'Templates' ? 'Open Template' : 'View';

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
            {record.templateType?.name ? <ScopeToken icon={Layers} value={record.templateType.name} /> : null}
            {record.format ? <ScopeToken icon={FileSearch} value={String(record.format).toUpperCase()} /> : null}
            {record.keysCount != null ? <ScopeToken icon={Layers} value={`${record.keysCount} keys`} /> : null}
            {record.templateRefsCount != null ? <ScopeToken icon={Layers} value={`${record.templateRefsCount} templates`} /> : null}
            {record.scopeCount != null ? <ScopeToken icon={Database} value={`${record.scopeCount} scopes`} /> : null}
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
                {selected ? 'Viewing' : openLabel}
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

function ConfigDiffWorkbench({ left, right, onViewFile, onClear, onRemove }) {
  if (!left && !right) {
    return (
      <Card className="p-4 border-dashed bg-slate-50/60">
        <div className="flex flex-col md:flex-row md:items-center gap-3 text-sm text-slate-500">
          <PanelRightOpen size={17} className="text-slate-400" />
          <span>Select two same-type templates to compare values, or two projects to compare which templates they reference.</span>
        </div>
      </Card>
    );
  }

  const diffKind = left?.type === 'Projects' || right?.type === 'Projects' ? 'project' : 'template';
  const rows = left && right && diffKind === 'template' ? buildTemplateValueDiff(left, right) : [];
  const projectRows = left && right && diffKind === 'project' ? buildProjectTemplateDiff(left, right) : [];
  const title = diffKind === 'project' ? 'Project Template Diff' : 'Template Value Diff';
  const description = diffKind === 'project'
    ? 'Compare which template variants are referenced by each project.'
    : 'Compare two templates under the same type by key path and highlight value differences.';
  const emptyMessage = diffKind === 'project'
    ? 'Pick two projects to compare template references.'
    : 'Pick two templates from the same type to render the value diff.';

  return (
    <div className="space-y-4">
      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <GitCompare size={16} className="text-indigo-500" />
              <h3 className="text-sm font-bold text-slate-900">{title}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {description}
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

        {left && right && diffKind === 'project' ? (
          <ProjectTemplateDiffTable rows={projectRows} onViewFile={onViewFile} />
        ) : null}

        {left && right && diffKind === 'template' ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 font-mono text-xs">
            <DiffPane side="left" rows={rows} />
            <DiffPane side="right" rows={rows} />
          </div>
        ) : null}

        {!(left && right) ? (
          <div className="p-8 text-center text-sm text-slate-500">
            {emptyMessage}
          </div>
        ) : null}
      </Card>
    </div>
  );
}

function SelectedFileViewer({ record, onClose, onViewRecord }) {
  const isProject = record.type === 'Projects';

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl max-h-[86vh] overflow-hidden rounded-xl bg-white shadow-2xl border border-slate-200 flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PanelRightOpen size={16} className="text-slate-500" />
              <h3 className="text-sm font-bold text-slate-900">Selected {isProject ? 'Project' : 'Template'}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {record.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            title="Close selected file"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isProject ? (
            <ProjectViewer record={record} onViewRecord={onViewRecord} />
          ) : (
            <>
          <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr]">
            <div className="p-4 border-b lg:border-b-0 lg:border-r border-slate-100 bg-white text-sm">
              <MetadataLine label="Type" value={record.type} />
              {record.templateType?.name ? <MetadataLine label="Template Type" value={record.templateType.name} /> : null}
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
              <CodePanel title="Parsed content" content={formatParsedContent(record.parsedContent)} />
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
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

function ProjectViewer({ record, onViewRecord }) {
  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MetadataCard label="Scopes" value={record.scopeCount} />
        <MetadataCard label="Template References" value={record.templateRefsCount} />
        <MetadataCard label="Owner" value={record.status} />
      </div>

      <section className="rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
          <p className="text-xs font-bold text-slate-700">Templates referenced by this project</p>
          <p className="mt-1 text-xs text-slate-500">
            These are grouped by template type and template name across the project scopes currently loaded in the UI.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {record.templateRefs?.length ? record.templateRefs.map((ref) => (
            <ProjectTemplateRefRow key={ref.key} refItem={ref} onViewRecord={onViewRecord} />
          )) : (
            <p className="px-4 py-8 text-center text-sm text-slate-400">
              No template references found for this project.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

function MetadataCard({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="mt-1 text-sm font-bold text-slate-800">{value ?? '—'}</p>
    </div>
  );
}

function ProjectTemplateRefRow({ refItem, onViewRecord }) {
  return (
    <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="blue">{refItem.typeName}</Badge>
          {refItem.format ? <Badge variant="neutral">{String(refItem.format).toUpperCase()}</Badge> : null}
          {refItem.status ? <Badge variant={badgeVariant(refItem.status)}>{refItem.status}</Badge> : null}
        </div>
        <p className="mt-2 text-sm font-bold text-slate-900 break-words">{refItem.templateName}</p>
        <p className="mt-1 text-xs text-slate-500">
          Used in {refItem.scopeLabels.length} scope{refItem.scopeLabels.length === 1 ? '' : 's'}
        </p>
      </div>
      {refItem.record ? (
        <button
          onClick={() => onViewRecord(refItem.record)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
        >
          View Template
        </button>
      ) : null}
    </div>
  );
}

function ProjectTemplateDiffTable({ rows, onViewFile }) {
  const counts = rows.reduce((acc, row) => {
    acc[row.tone] = (acc[row.tone] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <div>
      <div className="px-4 py-3 border-b border-slate-100 bg-white flex flex-wrap gap-2">
        <Badge variant="green">{counts.same ?? 0} same</Badge>
        <Badge variant="orange">{counts.changed ?? 0} different</Badge>
        <Badge variant="red">{(counts.leftOnly ?? 0) + (counts.rightOnly ?? 0)} one-sided</Badge>
      </div>
      <div className="divide-y divide-slate-100">
        {rows.map((row) => (
          <div key={row.key} className={`grid grid-cols-1 lg:grid-cols-[220px_1fr_1fr] ${projectDiffToneClass(row.tone)}`}>
            <div className="px-4 py-3 border-b lg:border-b-0 lg:border-r border-slate-100">
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Template Type</p>
              <p className="mt-1 text-sm font-bold text-slate-900">{row.typeName}</p>
              <Badge variant={projectDiffBadgeVariant(row.tone)}>{projectDiffLabel(row.tone)}</Badge>
            </div>
            <ProjectDiffSide side="left" item={row.left} onViewFile={onViewFile} />
            <ProjectDiffSide side="right" item={row.right} onViewFile={onViewFile} />
          </div>
        ))}
      </div>
    </div>
  );
}

function ProjectDiffSide({ side, item, onViewFile }) {
  return (
    <div className="px-4 py-3 border-b lg:border-b-0 lg:border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{side}</p>
      {item ? (
        <div className="mt-2 space-y-2">
          <p className="text-xs text-slate-500">
            {item.scopeLabels.length} scope{item.scopeLabels.length === 1 ? '' : 's'}
            {item.format ? ` / ${String(item.format).toUpperCase()}` : ''}
          </p>
          <div className="space-y-1.5">
            {item.items.map((template) => (
              <div key={template.key} className="flex items-center justify-between gap-2 rounded-lg border border-white/70 bg-white/70 px-2.5 py-2">
                <p className="text-xs font-bold text-slate-900 break-words">{template.templateName}</p>
                {template.record ? (
                  <button
                    onClick={() => onViewFile(template.record)}
                    className="shrink-0 px-2 py-1 rounded-md border border-slate-200 bg-white text-[10px] font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
                  >
                    View
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-400">No template selected for this type.</p>
      )}
    </div>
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
              {[record.templateType?.name, record.format, record.status, record.updatedAt].filter(Boolean).join(' / ')}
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
        <p className="text-sm text-slate-400">No file selected</p>
      )}
    </div>
  );
}

function DiffPane({ side, rows }) {
  const hasKeyColumn = rows.some((row) => row.left.key || row.right.key);
  const gridClass = hasKeyColumn ? 'grid-cols-[minmax(140px,220px)_1fr]' : 'grid-cols-[56px_1fr]';

  return (
    <div className={side === 'left' ? 'border-r border-slate-100' : ''}>
      {rows.map((row, index) => {
        const line = side === 'left' ? row.left : row.right;
        return (
          <div
            key={`${side}-${index}-${line.key ?? line.number}`}
            className={`grid ${gridClass} min-h-8 border-b border-slate-100 ${diffToneClass(line.tone)}`}
          >
            <div className={`px-3 py-2 text-slate-400 bg-white/40 border-r border-slate-100 select-none ${
              hasKeyColumn ? 'text-left font-sans text-[11px] break-words' : 'text-right'
            }`}>
              {line.key ?? line.number ?? ''}
            </div>
            <pre className={`px-3 py-2 whitespace-pre-wrap break-words ${line.tone === 'same' ? 'text-emerald-900' : 'text-rose-900 font-bold'}`}>{line.text}</pre>
          </div>
        );
      })}
    </div>
  );
}

function buildSearchRecords({ projects, templates, changeRequests = [] }) {
  const templateRecords = templates.map((template) => ({
    id: `template-${template.id}`,
    sourceId: template.id,
    type: 'Templates',
    title: template.name,
    description: `${template.templateType?.name ?? 'Template'} value variant with ${template.keysCount ?? 0} detected keys. Updated ${formatDateTime(template.updatedAt)}.`,
    status: template.status,
    format: template.format,
    version: template.version,
    updatedAt: formatDateTime(template.updatedAt),
    templateType: template.templateType,
    templateTypeId: getTemplateTypeKey(template.templateType),
    keysCount: template.keysCount ?? 0,
    keys: template.keys ?? [],
    project: null,
    site: null,
    env: null,
    diffContent: formatConfigContent(template.format, template.rawContent, template.parsedContent),
    rawContent: template.rawContent,
    parsedContent: template.parsedContent,
  }));

  const projectRecords = projects.map((project) => {
    const templateRefs = collectProjectTemplateRefs(project, templateRecords);
    return {
      id: `project-${project.id ?? project.name}`,
      type: 'Projects',
      title: project.name,
      description: `${project.summary}. Template refs: ${templateRefs.map((ref) => ref.templateName).join(', ')}.`,
      status: project.owner,
      project: project.name,
      site: project.sites?.[0],
      env: project.environments?.[0],
      scopeCount: project.scopes?.length ?? 0,
      templateRefsCount: templateRefs.length,
      templateRefs,
    };
  });

  const requestRecords = changeRequests.map((request) => ({
    id: `request-${request.id}`,
    type: 'Change Requests',
    title: request.title,
    description: `${request.targetKind} change request · status ${request.status}. `
      + `Target: ${request.targetLabel}. Submitted by ${request.requesterName ?? 'unknown'}.`,
    status: request.status,
    project: null,
    site: null,
    env: null,
  }));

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
      record.templateType?.name,
      record.templateType?.code,
      record.rawContent,
      JSON.stringify(record.parsedContent ?? {}),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase(),
  }));
}

function buildTemplateTypeOptions(templateTypes, templates) {
  const byId = new Map();

  [...templateTypes, ...templates.map((template) => template.templateType)]
    .filter(Boolean)
    .forEach((type) => {
      const id = getTemplateTypeKey(type);
      if (!id || byId.has(id)) return;
      byId.set(id, {
        id,
        name: type.name ?? type.code ?? 'Untitled type',
      });
    });

  return Array.from(byId.values()).sort((left, right) => left.name.localeCompare(right.name));
}

function getTemplateTypeKey(type) {
  const key = type?.id ?? type?.code ?? type?.name;
  return key == null ? null : String(key);
}

function getDiffRole(record, selections) {
  const index = selections.findIndex((item) => item.id === record.id);
  if (index === 0) return 'Left';
  if (index === 1) return 'Right';
  return null;
}

function collectProjectTemplateRefs(project, templateRecords) {
  const refs = new Map();
  const templatesById = new Map(templateRecords.map((record) => [normalizeKey(record.sourceId), record]));
  const templatesByName = new Map(templateRecords.map((record) => [record.title, record]));

  const addRef = (source, scopeLabel = 'Project default') => {
    if (!source) return;
    const templateName = source.templateName ?? source.name;
    const templateId = source.templateId ?? source.id;
    if (!templateName && !templateId) return;

    const matchedRecord = templatesById.get(normalizeKey(templateId)) ?? templatesByName.get(templateName);
    const type = source.templateType ?? matchedRecord?.templateType ?? {};
    const typeKey = getTemplateTypeKey(type) ?? 'unknown';
    const refKey = `${typeKey}:${normalizeKey(templateId) || templateName}`;

    if (!refs.has(refKey)) {
      refs.set(refKey, {
        key: refKey,
        typeKey,
        typeName: type.name ?? type.code ?? 'Untyped',
        templateId,
        templateName: templateName ?? matchedRecord?.title ?? 'Untitled template',
        status: source.status ?? matchedRecord?.status,
        format: source.format ?? matchedRecord?.format,
        scopeLabels: [],
        record: matchedRecord ?? buildTemplateRecordFromRef(source),
      });
    }

    const ref = refs.get(refKey);
    if (!ref.scopeLabels.includes(scopeLabel)) {
      ref.scopeLabels.push(scopeLabel);
    }
  };

  (project.templateSelections ?? []).forEach((selection) => addRef(selection));
  (project.scopes ?? []).forEach((scope) => {
    const scopeLabel = [scope.siteName, scope.environmentName].filter(Boolean).join(' / ') || 'Project scope';
    const sections = scope.sections ?? scope.configSections ?? scope.templates ?? [];
    sections.forEach((section) => addRef(section, scopeLabel));
  });

  return Array.from(refs.values()).sort((left, right) => (
    left.typeName.localeCompare(right.typeName) || left.templateName.localeCompare(right.templateName)
  ));
}

function buildTemplateRecordFromRef(ref) {
  if (!ref.rawContent && !ref.parsedContent) return null;

  return {
    id: `template-ref-${ref.templateId ?? ref.templateName ?? ref.name}`,
    sourceId: ref.templateId ?? ref.id,
    type: 'Templates',
    title: ref.templateName ?? ref.name ?? 'Untitled template',
    description: `${ref.templateType?.name ?? 'Template'} referenced by a project scope.`,
    status: ref.status,
    format: ref.format,
    version: ref.version,
    updatedAt: formatDateTime(ref.updatedAt),
    templateType: ref.templateType,
    templateTypeId: getTemplateTypeKey(ref.templateType),
    keysCount: ref.keysCount ?? ref.keyPaths?.length ?? ref.keys?.length ?? 0,
    keys: ref.keys ?? (ref.keyPaths ?? []).map((key) => ({ key, defaultValue: lookupValue(ref.parsedContent, key) })),
    diffContent: formatConfigContent(ref.format, ref.rawContent, ref.parsedContent),
    rawContent: ref.rawContent,
    parsedContent: ref.parsedContent,
  };
}

function buildProjectTemplateDiff(leftProject, rightProject) {
  const leftByType = groupRefsByType(leftProject.templateRefs);
  const rightByType = groupRefsByType(rightProject.templateRefs);
  const typeKeys = Array.from(new Set([...leftByType.keys(), ...rightByType.keys()])).sort((left, right) => {
    const leftName = leftByType.get(left)?.typeName ?? rightByType.get(left)?.typeName ?? left;
    const rightName = leftByType.get(right)?.typeName ?? rightByType.get(right)?.typeName ?? right;
    return leftName.localeCompare(rightName);
  });

  return typeKeys.map((typeKey) => {
    const left = leftByType.get(typeKey) ?? null;
    const right = rightByType.get(typeKey) ?? null;
    const leftNames = left?.items.map((item) => item.templateName).sort(compareText).join(', ') ?? '';
    const rightNames = right?.items.map((item) => item.templateName).sort(compareText).join(', ') ?? '';
    const same = Boolean(left && right && leftNames === rightNames);

    return {
      key: typeKey,
      typeName: left?.typeName ?? right?.typeName ?? 'Untyped',
      tone: same ? 'same' : left && right ? 'changed' : left ? 'leftOnly' : 'rightOnly',
      left: left ? summarizeProjectRefGroup(left) : null,
      right: right ? summarizeProjectRefGroup(right) : null,
    };
  });
}

function groupRefsByType(refs = []) {
  const groups = new Map();
  refs.forEach((ref) => {
    if (!groups.has(ref.typeKey)) {
      groups.set(ref.typeKey, {
        typeKey: ref.typeKey,
        typeName: ref.typeName,
        items: [],
      });
    }
    groups.get(ref.typeKey).items.push(ref);
  });
  return groups;
}

function summarizeProjectRefGroup(group) {
  const names = group.items.map((item) => item.templateName).sort(compareText);
  const scopeLabels = Array.from(new Set(group.items.flatMap((item) => item.scopeLabels))).sort(compareText);
  const firstViewable = group.items.find((item) => item.record)?.record ?? null;

  return {
    templateName: names.join(', '),
    scopeLabels,
    format: group.items.map((item) => item.format).filter(Boolean)[0],
    items: group.items,
    record: firstViewable,
  };
}

function buildTemplateValueDiff(leftRecord, rightRecord) {
  const leftValues = flattenParsedValues(leftRecord.parsedContent);
  const rightValues = flattenParsedValues(rightRecord.parsedContent);
  const keys = Array.from(new Set([...leftValues.keys(), ...rightValues.keys()])).sort(compareText);

  return keys.map((key) => {
    const hasLeft = leftValues.has(key);
    const hasRight = rightValues.has(key);
    const leftText = hasLeft ? leftValues.get(key) : '';
    const rightText = hasRight ? rightValues.get(key) : '';
    const same = hasLeft && hasRight && leftText === rightText;

    return {
      left: {
        key,
        text: leftText,
        tone: same ? 'same' : hasRight ? 'changed' : 'removed',
      },
      right: {
        key,
        text: rightText,
        tone: same ? 'same' : hasLeft ? 'changed' : 'added',
      },
    };
  });
}

function flattenParsedValues(value, path = [], output = new Map()) {
  if (Array.isArray(value)) {
    if (value.length === 0) {
      output.set(formatKeyPath(path), '[]');
      return output;
    }

    value.forEach((item, index) => flattenParsedValues(item, [...path, `[${index}]`], output));
    return output;
  }

  if (value && typeof value === 'object') {
    const entries = Object.entries(value);
    if (entries.length === 0) {
      output.set(formatKeyPath(path), '{}');
      return output;
    }

    entries.forEach(([key, child]) => flattenParsedValues(child, [...path, key], output));
    return output;
  }

  output.set(formatKeyPath(path), stringifyDiffValue(value));
  return output;
}

function formatKeyPath(path) {
  if (path.length === 0) return '(root)';
  return path.join('.').replaceAll('.[', '[');
}

function stringifyDiffValue(value) {
  if (value === null) return 'null';
  if (value === undefined) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value);
}

function diffToneClass(tone) {
  if (tone === 'same') return 'bg-emerald-50';
  if (tone === 'removed' || tone === 'added' || tone === 'changed') return 'bg-rose-50';
  return 'bg-white';
}

function projectDiffToneClass(tone) {
  if (tone === 'same') return 'bg-emerald-50/70';
  if (tone === 'changed') return 'bg-amber-50/80';
  if (tone === 'leftOnly' || tone === 'rightOnly') return 'bg-rose-50/70';
  return 'bg-white';
}

function projectDiffBadgeVariant(tone) {
  if (tone === 'same') return 'green';
  if (tone === 'changed') return 'orange';
  return 'red';
}

function parseScope(scope) {
  const parts = scope.split('/').map((part) => part.trim());
  return [parts[0], parts[1], parts[2]];
}

function projectDiffLabel(tone) {
  if (tone === 'same') return 'same';
  if (tone === 'changed') return 'different';
  if (tone === 'leftOnly') return 'left only';
  if (tone === 'rightOnly') return 'right only';
  return tone;
}

function normalizeKey(value) {
  return value === undefined || value === null ? '' : String(value);
}

function lookupValue(root, path) {
  if (!root || !path) return '-';

  const segments = path.replaceAll('[', '.[').split('.').filter(Boolean);
  let current = root;
  for (const segment of segments) {
    if (segment.startsWith('[')) {
      current = Array.isArray(current) ? current[Number(segment.slice(1, -1))] : undefined;
    } else {
      current = current?.[segment];
    }

    if (current === undefined || current === null) return '-';
  }

  return typeof current === 'object' ? JSON.stringify(current) : String(current);
}

function compareText(left, right) {
  return String(left).localeCompare(String(right));
}

function formatDateTime(value) {
  if (!value) return 'unknown time';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
