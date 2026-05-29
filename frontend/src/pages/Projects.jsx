import { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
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
  Save,
  Search,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { fetchProjectScopeConfig } from '../api/projects.js';
import { configRows } from '../data/configs.js';
import { formatConfigContent, formatParsedContent } from '../lib/formatConfigContent.js';
import { overridesAtScope } from '../lib/scope.js';
import { TemplateChangeRequestModal, TemplateDetailModal, TemplateFormModal } from './Templates.jsx';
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
  onCloneProject,
  onUpdateProject,
  onDeleteProject,
  onUpdateProjectTemplates,
  onUpdateTemplate,
  onDeleteTemplate,
  onFetchTemplateImpact,
  onAddProjectScope,
  onRemoveProjectScope,
  onCreateOverrideRequest,
  sites = [],
  environments = [],
  templateTypes = [],
  token,
}) {
  const [selectedProjectName, setSelectedProjectName] = useState(null);
  const [pickerLevel, setPickerLevel] = useState('project');
  const [showCreate, setShowCreate] = useState(false);
  const [showClone, setShowClone] = useState(false);
  const [scope, setScope] = useState(null);
  const [listCollapsed, setListCollapsed] = useState(false);
  const [selectedSiteName, setSelectedSiteName] = useState(null);
  const [selectedEnvName, setSelectedEnvName] = useState(null);
  const [scopeConfig, setScopeConfig] = useState(null);
  const [scopeConfigLoading, setScopeConfigLoading] = useState(false);
  const [scopeConfigError, setScopeConfigError] = useState(null);
  const [cloneDraft, setCloneDraft] = useState(null);
  const [viewingTemplate, setViewingTemplate] = useState(null);
  const [templateActiveTab, setTemplateActiveTab] = useState('definition');
  const [editingTemplate, setEditingTemplate] = useState(null);
  const [templateChangeRequestDraft, setTemplateChangeRequestDraft] = useState(null);
  const [templateActionError, setTemplateActionError] = useState(null);
  const [deletingTemplateId, setDeletingTemplateId] = useState(null);
  const [impactByTemplateId, setImpactByTemplateId] = useState({});
  const [impactLoadingId, setImpactLoadingId] = useState(null);
  const [impactErrorByTemplateId, setImpactErrorByTemplateId] = useState({});
  const [editingProject, setEditingProject] = useState(null);
  const [deletingProject, setDeletingProject] = useState(null);
  const [editingTemplatesFor, setEditingTemplatesFor] = useState(null);
  const [showAddScope, setShowAddScope] = useState(false);
  const [scopeMutating, setScopeMutating] = useState(false);
  const [deletingScope, setDeletingScope] = useState(null);

  const selectedProject =
    projects.find((p) => p.name === selectedProjectName) ?? null;

  const factoryScopes = useMemo(
    () => (selectedProject?.scopes ?? []).filter((item) => item.siteName && item.environmentName),
    [selectedProject],
  );
  const factoryNames = useMemo(
    () => Array.from(new Set(factoryScopes.map((item) => item.siteName))).sort(compareText),
    [factoryScopes],
  );
  const envNames = useMemo(
    () => sortEnvironmentNames(Array.from(new Set(
      factoryScopes
        .filter((item) => !selectedSiteName || item.siteName === selectedSiteName)
        .map((item) => item.environmentName),
    ))),
    [factoryScopes, selectedSiteName],
  );
  const selectedScope = factoryScopes.find(
    (item) => item.siteName === selectedSiteName && item.environmentName === selectedEnvName,
  ) ?? null;
  const selectedProjectTemplate = viewingTemplate
    ? normalizeProjectTemplateForModal(viewingTemplate, templates)
    : null;

  useEffect(() => {
    if (!selectedProjectTemplate?.id || templateActiveTab !== 'impact' || !onFetchTemplateImpact) return;
    if (impactByTemplateId[selectedProjectTemplate.id]) return;

    let cancelled = false;
    setImpactLoadingId(selectedProjectTemplate.id);
    setImpactErrorByTemplateId((current) => ({ ...current, [selectedProjectTemplate.id]: null }));

    onFetchTemplateImpact(selectedProjectTemplate.id, token)
      .then((impact) => {
        if (cancelled) return;
        setImpactByTemplateId((current) => ({ ...current, [selectedProjectTemplate.id]: impact }));
      })
      .catch((error) => {
        if (cancelled) return;
        setImpactErrorByTemplateId((current) => ({
          ...current,
          [selectedProjectTemplate.id]: error.message ?? 'Failed to load template impact.',
        }));
      })
      .finally(() => {
        if (!cancelled) setImpactLoadingId(null);
      });

    return () => {
      cancelled = true;
    };
  }, [impactByTemplateId, onFetchTemplateImpact, selectedProjectTemplate?.id, templateActiveTab, token]);

  useEffect(() => {
    if (selectedProjectName && !projects.some((project) => project.name === selectedProjectName)) {
      setSelectedProjectName(null);
      setSelectedSiteName(null);
      setSelectedEnvName(null);
      setCloneDraft(null);
      setPickerLevel('project');
    }
  }, [projects, selectedProjectName]);

  useEffect(() => {
    if (selectedSiteName && !factoryNames.includes(selectedSiteName)) {
      setSelectedSiteName(null);
      setSelectedEnvName(null);
      setScopeConfig(null);
      setScopeConfigError(null);
      setCloneDraft(null);
      setPickerLevel(selectedProject ? 'factory' : 'project');
    }
  }, [factoryNames, selectedProject, selectedSiteName]);

  useEffect(() => {
    if (selectedEnvName && !envNames.includes(selectedEnvName)) {
      setSelectedEnvName(null);
      setScopeConfig(null);
      setScopeConfigError(null);
      setCloneDraft(null);
    }
  }, [envNames, selectedEnvName]);

  useEffect(() => {
    let cancelled = false;

    if (!selectedProject?.id || !selectedScope?.id) {
      setScopeConfig(null);
      setScopeConfigError(null);
      setScopeConfigLoading(false);
      return () => {
        cancelled = true;
      };
    }

    if (cloneDraft?.projectName === selectedProject.name && cloneDraft?.scopeId === selectedScope.id) {
      setScopeConfig({
        projectId: selectedProject.id,
        projectCode: selectedProject.code ?? selectedProject.projectCode,
        projectName: selectedProject.name,
        scope: selectedScope,
        sections: cloneDraft.sections,
      });
      setScopeConfigError(null);
      setScopeConfigLoading(false);
      return () => {
        cancelled = true;
      };
    }

    if (selectedScope.sections?.length) {
      setScopeConfig({
        projectId: selectedProject.id,
        projectCode: selectedProject.code ?? selectedProject.projectCode,
        projectName: selectedProject.name,
        scope: selectedScope,
        sections: selectedScope.sections,
      });
      setScopeConfigError(null);
      setScopeConfigLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setScopeConfig(null);
    setScopeConfigError(null);
    setScopeConfigLoading(true);

    fetchProjectScopeConfig(selectedProject.id, selectedScope.id, token)
      .then((config) => {
        if (!cancelled) setScopeConfig(config);
      })
      .catch((loadError) => {
        if (!cancelled) setScopeConfigError(loadError.message);
      })
      .finally(() => {
        if (!cancelled) setScopeConfigLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [cloneDraft, selectedProject?.id, selectedProject?.name, selectedScope?.id, token]);

  const handleSelectProject = (project) => {
    setSelectedProjectName(project.name);
    setSelectedSiteName(null);
    setSelectedEnvName(null);
    setScopeConfig(null);
    setScopeConfigError(null);
    setCloneDraft(null);
    setPickerLevel('factory');
  };

  const handleSelectFactory = (siteName) => {
    setSelectedSiteName(siteName);
    setSelectedEnvName(null);
    setScopeConfig(null);
    setScopeConfigError(null);
    setCloneDraft(null);
    setPickerLevel('env');
  };

  const handleSelectEnv = (envName) => {
    setSelectedEnvName(envName);
    setCloneDraft(null);
  };

  const handlePickerBack = () => {
    if (pickerLevel === 'env') {
      setSelectedEnvName(null);
      setCloneDraft(null);
      setPickerLevel('factory');
      return;
    }

    if (pickerLevel === 'factory') {
      setSelectedProjectName(null);
      setSelectedSiteName(null);
      setSelectedEnvName(null);
      setScopeConfig(null);
      setScopeConfigError(null);
      setCloneDraft(null);
      setPickerLevel('project');
    }
  };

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

  const handleSelectCloneSource = ({ projectName, siteName, environmentName, scopeId, sections }) => {
    setSelectedProjectName(projectName);
    setSelectedSiteName(siteName);
    setSelectedEnvName(environmentName);
    setCloneDraft({
      projectName,
      scopeId,
      sections,
    });
    setScopeConfig({
      projectName,
      scope: { id: scopeId, siteName, environmentName },
      sections,
    });
    setScopeConfigError(null);
    setPickerLevel('env');
    setShowClone(false);
  };

  const handleOpenProjectTemplate = (template) => {
    setViewingTemplate(template);
    setTemplateActiveTab('definition');
    setTemplateActionError(null);
  };

  const handleEditProjectTemplate = () => {
    if (!selectedProjectTemplate) return;
    setTemplateActionError(null);
    setEditingTemplate(selectedProjectTemplate);
  };

  const handleDeleteProjectTemplate = () => {
    if (!selectedProjectTemplate || !onDeleteTemplate || deletingTemplateId) return;
    setTemplateActionError(null);
    setTemplateChangeRequestDraft({
      action: 'delete',
      template: selectedProjectTemplate,
      payload: null,
    });
  };

  const handleSubmitTemplateEdit = async (templateUpdate) => {
    setTemplateActionError(null);
    setEditingTemplate(null);
    setTemplateChangeRequestDraft({
      action: 'update',
      template: selectedProjectTemplate,
      payload: templateUpdate,
    });
    return templateUpdate;
  };

  const submitTemplateChangeRequest = async ({ reason }) => {
    if (!templateChangeRequestDraft) return null;
    const { action, template, payload } = templateChangeRequestDraft;
    setTemplateActionError(null);
    if (action === 'delete') {
      setDeletingTemplateId(template.id);
    }

    try {
      const result = action === 'delete'
        ? await onDeleteTemplate(template, reason)
        : await onUpdateTemplate({ ...payload, reason });
      setTemplateChangeRequestDraft(null);
      setViewingTemplate(null);
      return result;
    } catch (error) {
      setTemplateActionError(error.message ?? 'Failed to open template change request.');
      throw error;
    } finally {
      if (action === 'delete') {
        setDeletingTemplateId(null);
      }
    }
  };

  return (
    <div className="space-y-6 relative">
      <SectionHeader
        title="Projects / Scope"
        description="Inspect project-level, site-level, and environment-level configuration inheritance."
        actions={
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                if (!canCreateProject) return;
                setShowClone(true);
              }}
              disabled={!canCreateProject}
              title={canCreateProject ? 'Clone an existing project.' : 'Writer or admin role is required.'}
              className={`px-4 py-2 rounded-lg text-sm font-medium border shadow-sm flex items-center gap-2 ${
                canCreateProject
                  ? 'border-slate-200 text-slate-700 bg-white hover:bg-slate-50'
                  : 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
              }`}
            >
              <Sparkles size={16} /> Clone Project
            </button>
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
          </div>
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
              <div className="min-w-0 flex items-center gap-2">
                {pickerLevel !== 'project' ? (
                  <button
                    onClick={handlePickerBack}
                    className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                    title="Back"
                  >
                    <ChevronRight size={16} className="rotate-180" />
                  </button>
                ) : null}
                <div className="min-w-0 px-1">
                  <h3 className="font-semibold text-slate-900 truncate">
                    {pickerLevel === 'project' ? 'Project List' : null}
                    {pickerLevel === 'factory' ? 'Factory List' : null}
                    {pickerLevel === 'env' ? 'Environment List' : null}
                  </h3>
                  <p className="text-xs text-slate-400 truncate">
                    {pickerLevel === 'project' ? 'Choose a project first' : null}
                    {pickerLevel === 'factory' ? selectedProject?.name : null}
                    {pickerLevel === 'env' ? `${selectedProject?.name} / ${selectedSiteName}` : null}
                  </p>
                </div>
              </div>
            ) : null}
            {!listCollapsed && pickerLevel !== 'project' && selectedProject?.id && onAddProjectScope && canCreateProject ? (
              <button
                onClick={() => setShowAddScope(true)}
                title="Add factory + environment scope"
                className="p-1.5 rounded-md text-indigo-600 hover:bg-indigo-50 transition-colors ml-auto"
              >
                <Plus size={16} />
              </button>
            ) : null}
            <button
              onClick={() => setListCollapsed(!listCollapsed)}
              title={listCollapsed ? 'Expand list' : 'Collapse list'}
              className={`p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors ${
                pickerLevel !== 'project' && selectedProject?.id && onAddProjectScope && canCreateProject ? '' : 'ml-auto'
              }`}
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
                    onClick={() => handleSelectProject(project)}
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
            <ProjectPickerList
              level={pickerLevel}
              projects={projects}
              loading={loading}
              error={error}
              selectedProject={selectedProject}
              factoryNames={factoryNames}
              envNames={envNames}
              selectedSiteName={selectedSiteName}
              selectedEnvName={selectedEnvName}
              onSelectProject={handleSelectProject}
              onSelectFactory={handleSelectFactory}
              onSelectEnv={handleSelectEnv}
              canManageProject={canCreateProject}
              onRequestEditProject={onUpdateProject ? setEditingProject : null}
              onRequestEditTemplates={onUpdateProjectTemplates ? setEditingTemplatesFor : null}
              onRequestDeleteProject={onDeleteProject ? setDeletingProject : null}
              factoryScopes={factoryScopes}
              scopeMutating={scopeMutating}
              onRequestDeleteScope={onRemoveProjectScope ? (scope) => {
                setDeletingScope(scope);
              } : null}
            />
          )}
        </Card>

        <div className="flex-1 min-w-0">
          {selectedScope ? (
            <TemplateUsagePanel
              project={selectedProject}
              factoryScopes={factoryScopes}
              selectedScope={selectedScope}
              scopeConfig={scopeConfig}
              loading={scopeConfigLoading}
              error={scopeConfigError}
              token={token}
              onViewTemplate={handleOpenProjectTemplate}
              canOverride={canCreateProject}
              onCreateOverrideRequest={onCreateOverrideRequest}
            />
            ) : (
              <ProjectSelectionPlaceholder
                project={selectedProject}
                selectedSiteName={selectedSiteName}
                selectedEnvName={selectedEnvName}
                pickerLevel={pickerLevel}
                projectCount={projects.length}
                factoryCount={factoryNames.length}
                envCount={envNames.length}
              />
            )}
        </div>
      </div>

      <AnimatePresence>
        {selectedProjectTemplate ? (
          <TemplateDetailModal
            template={selectedProjectTemplate}
            projects={projects}
            activeTab={templateActiveTab}
            onTabChange={setTemplateActiveTab}
            onClose={() => setViewingTemplate(null)}
            onEdit={handleEditProjectTemplate}
            onDelete={handleDeleteProjectTemplate}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
            canManageTemplate={canCreateProject && Boolean(onUpdateTemplate)}
            actionError={templateActionError}
            deleting={deletingTemplateId === selectedProjectTemplate.id}
            exactImpact={impactByTemplateId[selectedProjectTemplate.id]}
            impactLoading={impactLoadingId === selectedProjectTemplate.id}
            impactError={impactErrorByTemplateId[selectedProjectTemplate.id]}
          />
        ) : null}

        {editingTemplate && canCreateProject && onUpdateTemplate ? (
          <TemplateFormModal
            mode="edit"
            initialTemplate={editingTemplate}
            onClose={() => {
              setTemplateActionError(null);
              setEditingTemplate(null);
            }}
            onSubmit={handleSubmitTemplateEdit}
            templateTypes={templateTypes}
          />
        ) : null}

        {templateChangeRequestDraft ? (
          <TemplateChangeRequestModal
            draft={templateChangeRequestDraft}
            onClose={() => setTemplateChangeRequestDraft(null)}
            onSubmit={submitTemplateChangeRequest}
          />
        ) : null}

        {showClone && canCreateProject ? (
          <CloneProjectModal
            projects={projects}
            initialProjectName={selectedProject?.name}
            initialSiteName={selectedSiteName}
            initialEnvName={selectedEnvName}
            token={token}
            onClose={() => setShowClone(false)}
            onSelect={handleSelectCloneSource}
            onClone={onCloneProject ? async (payload) => {
              const created = await onCloneProject(payload.sourceProjectId, {
                projectCode: payload.projectCode,
                projectName: payload.projectName,
                sourceScopeId: payload.sourceScopeId,
                templateSelections: payload.templateSelections,
              });
              setSelectedProjectName(created.name);
              setSelectedSiteName(payload.siteName);
              setSelectedEnvName(payload.environmentName);
              setPickerLevel('env');
              setShowClone(false);
              return created;
            } : null}
          />
        ) : null}

        {showCreate && canCreateProject ? (
          <CreateProjectModal
            templates={templates}
            existingProjects={projects}
            templateTypes={templateTypes}
            onClose={() => setShowCreate(false)}
            onCreate={handleCreate}
          />
        ) : null}

        {editingProject && onUpdateProject && canCreateProject ? (
          <EditProjectModal
            project={editingProject}
            existingProjects={projects}
            onClose={() => setEditingProject(null)}
            onSave={async ({ projectCode, projectName }) => {
              const updated = await onUpdateProject(editingProject.id, { projectCode, projectName });
              if (selectedProjectName === editingProject.name) {
                setSelectedProjectName(updated.name);
              }
              setEditingProject(null);
            }}
          />
        ) : null}

        {editingTemplatesFor && onUpdateProjectTemplates && canCreateProject ? (
          <EditTemplatesModal
            project={editingTemplatesFor}
            templates={templates}
            onClose={() => setEditingTemplatesFor(null)}
            onSave={async (templateIds) => {
              await onUpdateProjectTemplates(editingTemplatesFor.id, templateIds);
              setEditingTemplatesFor(null);
            }}
          />
        ) : null}

        {deletingProject && onDeleteProject && canCreateProject ? (
          <ConfirmDeleteProjectModal
            project={deletingProject}
            onClose={() => setDeletingProject(null)}
            onConfirm={async () => {
              await onDeleteProject(deletingProject.id);
              if (selectedProjectName === deletingProject.name) {
                setSelectedProjectName(null);
                setSelectedSiteName(null);
                setSelectedEnvName(null);
                setPickerLevel('project');
              }
              setDeletingProject(null);
            }}
          />
        ) : null}

        {deletingScope && onRemoveProjectScope && selectedProject && canCreateProject ? (
          <ConfirmDeleteScopeModal
            scope={deletingScope}
            onClose={scopeMutating ? () => {} : () => setDeletingScope(null)}
            onConfirm={async () => {
              setScopeMutating(true);
              try {
                await onRemoveProjectScope(selectedProject.id, deletingScope.scopeId);
                if (selectedSiteName === deletingScope.siteName && selectedEnvName === deletingScope.envName) {
                  setSelectedEnvName(null);
                }
                setDeletingScope(null);
              } finally {
                setScopeMutating(false);
              }
            }}
          />
        ) : null}

        {showAddScope && selectedProject && onAddProjectScope && canCreateProject ? (
          <AddScopeModal
            project={selectedProject}
            sites={sites}
            environments={environments}
            mutating={scopeMutating}
            onClose={() => setShowAddScope(false)}
            onSubmit={async ({ siteId, environmentId }) => {
              setScopeMutating(true);
              try {
                await onAddProjectScope(selectedProject.id, { siteId, environmentId });
                setShowAddScope(false);
              } finally {
                setScopeMutating(false);
              }
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ProjectSelectionPlaceholder({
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

function ProjectPickerList({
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

function TemplateUsagePanel({
  project,
  factoryScopes = [],
  selectedScope,
  scopeConfig,
  loading,
  error,
  token,
  onViewTemplate,
  canOverride = false,
  onCreateOverrideRequest,
}) {
  const compareCandidates = useMemo(
    () => factoryScopes.filter((scope) => scope.id !== selectedScope?.id),
    [factoryScopes, selectedScope?.id],
  );
  const defaultCompareScope = compareCandidates.find((scope) => (
    scope.siteName === selectedScope?.siteName && scope.environmentName !== selectedScope?.environmentName
  )) ?? compareCandidates[0] ?? null;
  const [compareScopeId, setCompareScopeId] = useState(defaultCompareScope?.id ?? '');
  const [compareConfig, setCompareConfig] = useState(null);
  const [compareLoading, setCompareLoading] = useState(false);
  const [compareError, setCompareError] = useState(null);

  useEffect(() => {
    setCompareScopeId(defaultCompareScope?.id ?? '');
    setCompareConfig(null);
    setCompareError(null);
  }, [defaultCompareScope?.id, selectedScope?.id]);

  const compareScope = compareCandidates.find((scope) => scope.id === compareScopeId) ?? null;

  useEffect(() => {
    let cancelled = false;

    if (!project?.id || !compareScope?.id) {
      setCompareConfig(null);
      setCompareError(null);
      setCompareLoading(false);
      return () => {
        cancelled = true;
      };
    }

    if (compareScope.sections?.length) {
      setCompareConfig({
        projectId: project.id,
        projectName: project.name,
        scope: compareScope,
        sections: compareScope.sections,
      });
      setCompareError(null);
      setCompareLoading(false);
      return () => {
        cancelled = true;
      };
    }

    setCompareConfig(null);
    setCompareError(null);
    setCompareLoading(true);
    fetchProjectScopeConfig(project.id, compareScope.id, token)
      .then((config) => {
        if (!cancelled) setCompareConfig(config);
      })
      .catch((loadError) => {
        if (!cancelled) setCompareError(loadError.message);
      })
      .finally(() => {
        if (!cancelled) setCompareLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [compareScope?.id, project?.id, project?.name, token]);

  const scopeDiffRows = useMemo(
    () => buildScopeTemplateDiff(scopeConfig?.sections ?? [], compareConfig?.sections ?? []),
    [scopeConfig?.sections, compareConfig?.sections],
  );

  return (
      <Card className="overflow-hidden min-h-[560px]">
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900">Templates Used</h3>
            <p className="text-xs text-slate-500 mt-1">
              {selectedScope
                ? `${project.name} / ${selectedScope.siteName} / ${selectedScope.environmentName}`
                : 'Select a factory and environment to view template usage.'}
            </p>
          </div>
          {selectedScope ? <Badge variant="green">{selectedScope.templateCount} templates</Badge> : null}
        </div>

        <div className={`max-h-[720px] overflow-y-auto p-5 ${scrollbar.scrollbar}`}>
          {loading ? (
            <p className="py-16 text-center text-sm text-slate-400">Loading scope config...</p>
          ) : null}

          {!loading && error ? (
            <div className="p-4 rounded-lg border border-rose-100 bg-rose-50 text-sm text-rose-600">
              {error}
            </div>
          ) : null}

          {!loading && !error && !selectedScope ? (
            <p className="py-16 text-center text-sm text-slate-400">No scope selected.</p>
          ) : null}

          {!loading && !error && selectedScope && scopeConfig?.sections?.length === 0 ? (
            <p className="py-16 text-center text-sm text-slate-400">
              This scope does not reference any templates yet.
            </p>
          ) : null}

          {!loading && !error && scopeConfig?.sections?.length ? (
            <div className="space-y-4">
              <ScopeTemplateOverview
                project={project}
                scope={selectedScope}
                sections={scopeConfig.sections}
              />
              {compareCandidates.length ? (
                <ScopeComparePanel
                  selectedScope={selectedScope}
                  compareScope={compareScope}
                  compareScopeId={compareScopeId}
                  compareCandidates={compareCandidates}
                  compareLoading={compareLoading}
                  compareError={compareError}
                  rows={scopeDiffRows}
                  onChangeCompareScope={setCompareScopeId}
                  onViewTemplate={onViewTemplate}
                />
              ) : null}
              {scopeConfig.sections.map((section) => (
                <ProjectConfigSection
                  key={`${section.templateId}-${section.priority}`}
                  section={section}
                  project={project}
                  scope={selectedScope}
                  onViewTemplate={onViewTemplate}
                  canOverride={canOverride}
                  onCreateOverrideRequest={onCreateOverrideRequest}
                />
              ))}
            </div>
          ) : null}
        </div>
      </Card>
  );
}

function ScopeTemplateOverview({ project, scope, sections }) {
  const typeCount = new Set(sections.map((section) => section.templateType?.name).filter(Boolean)).size;
  const keyCount = sections.reduce((sum, section) => sum + (section.keyPaths?.length ?? section.keys?.length ?? 0), 0);

  return (
    <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
            Selected Scope
          </p>
          <h4 className="mt-1 text-base font-bold text-slate-950">
            {project.name} / {scope.siteName} / {scope.environmentName}
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            This view shows which Template variants are referenced by the selected scope.
          </p>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center shrink-0">
          <ScopeStat label="Types" value={typeCount} />
          <ScopeStat label="Files" value={sections.length} />
          <ScopeStat label="Keys" value={keyCount} />
        </div>
      </div>
    </div>
  );
}

function ScopeStat({ label, value }) {
  return (
    <div className="min-w-16 rounded-lg bg-white border border-indigo-100 px-3 py-2">
      <p className="text-sm font-bold text-slate-900">{value}</p>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
    </div>
  );
}

function ScopeComparePanel({
  selectedScope,
  compareScope,
  compareScopeId,
  compareCandidates,
  compareLoading,
  compareError,
  rows,
  onChangeCompareScope,
  onViewTemplate,
}) {
  const counts = rows.reduce((acc, row) => {
    acc[row.tone] = (acc[row.tone] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
        <div>
          <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">Scope Compare</p>
          <h4 className="mt-1 text-sm font-bold text-slate-900">
            Compare this Factory / Environment with another scope
          </h4>
          <p className="mt-1 text-xs text-slate-500">
            Base: {selectedScope.siteName} / {selectedScope.environmentName}
          </p>
        </div>
        <label className="min-w-[280px]">
          <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Compare with</span>
          <select
            value={compareScopeId}
            onChange={(event) => onChangeCompareScope(event.target.value)}
            className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            {compareCandidates.map((scope) => (
              <option key={scope.id} value={scope.id}>
                {scope.siteName} / {scope.environmentName}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap gap-2">
        <Badge variant="green">{counts.same ?? 0} same</Badge>
        <Badge variant="orange">{counts.changed ?? 0} different</Badge>
        <Badge variant="red">{(counts.leftOnly ?? 0) + (counts.rightOnly ?? 0)} one-sided</Badge>
        {compareScope ? <Badge variant="blue">{compareScope.siteName} / {compareScope.environmentName}</Badge> : null}
      </div>

      {compareLoading ? (
        <p className="px-4 py-8 text-center text-sm text-slate-400">Loading compare scope...</p>
      ) : null}

      {!compareLoading && compareError ? (
        <p className="px-4 py-4 text-sm text-rose-600 bg-rose-50">{compareError}</p>
      ) : null}

      {!compareLoading && !compareError ? (
        <div className="divide-y divide-slate-100">
          {rows.map((row) => (
            <div key={row.key} className={`grid grid-cols-1 xl:grid-cols-[220px_1fr_1fr] ${scopeDiffToneClass(row.tone)}`}>
              <div className="px-4 py-3 border-b xl:border-b-0 xl:border-r border-slate-100">
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Template Type</p>
                <p className="mt-1 text-sm font-bold text-slate-900">{row.typeName}</p>
                <Badge variant={scopeDiffBadgeVariant(row.tone)}>{scopeDiffLabel(row.tone)}</Badge>
              </div>
              <ScopeDiffSide title="Base scope" section={row.left} onViewTemplate={onViewTemplate} />
              <ScopeDiffSide title="Compare scope" section={row.right} onViewTemplate={onViewTemplate} />
            </div>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function ScopeDiffSide({ title, section, onViewTemplate }) {
  return (
    <div className="px-4 py-3 border-b xl:border-b-0 xl:border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{title}</p>
      {section ? (
        <div className="mt-2 space-y-2">
          <p className="text-sm font-bold text-slate-900 break-words">{section.templateName}</p>
          <p className="text-xs text-slate-500">
            Priority {section.priority ?? '—'} / {String(section.format ?? '').toUpperCase()}
          </p>
          <button
            onClick={() => onViewTemplate(section)}
            className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
          >
            View
          </button>
        </div>
      ) : (
        <p className="mt-2 text-sm text-slate-400">No template selected for this type.</p>
      )}
    </div>
  );
}

function ProjectConfigSection({
  section,
  project,
  scope,
  onViewTemplate,
  canOverride = false,
  onCreateOverrideRequest,
}) {
  const keys = section.keys ?? (section.keyPaths ?? []).map((key) => ({ key, defaultValue: '' }));
  const previewKeys = keys.slice(0, 6);
  const remainingKeyCount = Math.max(keys.length - previewKeys.length, 0);
  const cloneSource = section.cloneSource;
  const [overrideOpen, setOverrideOpen] = useState(false);

  return (
    <section className="rounded-xl border border-slate-200 bg-white overflow-hidden">
      <div className="p-4 flex flex-col gap-4">
        <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="blue">{section.templateType?.name ?? 'Template'}</Badge>
              <Badge variant="neutral">{String(section.format ?? '').toUpperCase()}</Badge>
              <Badge variant="green">{section.status}</Badge>
            </div>
            <h4 className="mt-2 text-sm font-bold text-slate-900 break-words">{section.templateName}</h4>
            <p className="mt-1 text-xs text-slate-500">
              Priority {section.priority} / {keys.length} key{keys.length === 1 ? '' : 's'}
            </p>
            {cloneSource ? (
              <p className="mt-1 text-xs text-slate-500">
                Source: <span className="font-semibold text-slate-700">{cloneSource.siteName}</span> /{' '}
                <span className="font-semibold text-slate-700">{cloneSource.environmentName}</span>
              </p>
            ) : null}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            {cloneSource?.mixed ? <Badge variant="orange">Mixed source</Badge> : null}
            {onViewTemplate ? (
              <button
                onClick={() => onViewTemplate(section)}
                className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
              >
                View
              </button>
            ) : null}
            {canOverride && onCreateOverrideRequest ? (
              <button
                onClick={() => setOverrideOpen(true)}
                className="px-3 py-1.5 rounded-lg border border-amber-200 bg-amber-50 text-xs font-bold text-amber-700 hover:bg-amber-100 transition-colors"
              >
                Override values
              </button>
            ) : null}
            <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
              Template Source
            </span>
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

      <AnimatePresence>
        {overrideOpen ? (
          <OverrideValuesModal
            project={project}
            scope={scope}
            section={section}
            keys={keys}
            onClose={() => setOverrideOpen(false)}
            onSubmit={async (payload) => {
              await onCreateOverrideRequest(payload);
              setOverrideOpen(false);
            }}
          />
        ) : null}
      </AnimatePresence>
    </section>
  );
}

function OverrideValuesModal({ project, scope, section, keys, onClose, onSubmit }) {
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [valuesByKey, setValuesByKey] = useState(() => (
    Object.fromEntries(keys.map((item) => [item.key, item.defaultValue ?? '']))
  ));
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const selectedItems = keys
    .filter((item) => selectedKeys.has(item.key))
    .map((item) => ({
      configKey: item.key,
      value: parseOverrideValue(valuesByKey[item.key]),
    }));
  const canSubmit = selectedItems.length > 0 && !submitting;

  const toggleKey = (key) => {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        project,
        scope,
        section,
        items: selectedItems,
        reason,
      });
    } catch (submitError) {
      setError(submitError.message ?? 'Failed to open override change request.');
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
        className="fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[7vh] z-[90] mx-auto w-[min(920px,92vw)] max-h-[86vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col"
      >
        <div className="px-6 py-5 border-b border-amber-100 bg-amber-50 flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600">
              Override Change Request
            </p>
            <h3 className="mt-1 text-lg font-bold text-slate-950">{section.templateName}</h3>
            <p className="mt-1 text-xs text-slate-600">
              {project.name} / {scope.siteName} / {scope.environmentName}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-white/70">
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto p-6 space-y-4 ${scrollbar.scrollbar}`}>
          <p className="rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
            Select one or more keys. Approval will create scope-level overrides only for this project/factory/environment.
          </p>

          <div className="rounded-xl border border-slate-200 overflow-hidden">
            {keys.map((item) => {
              const checked = selectedKeys.has(item.key);
              return (
                <div key={item.key} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(220px,320px)] gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 items-center">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleKey(item.key)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-slate-800 break-words">{item.key}</p>
                    <p className="mt-1 text-[11px] text-slate-400 break-words">
                      Current value: {(item.effectiveValue ?? item.defaultValue) || '-'}
                      {item.overridden && item.baseValue !== undefined ? ` (base: ${item.baseValue})` : ''}
                    </p>
                  </div>
                  <input
                    value={valuesByKey[item.key] ?? ''}
                    onChange={(event) => setValuesByKey((current) => ({
                      ...current,
                      [item.key]: event.target.value,
                    }))}
                    disabled={!checked}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              );
            })}
          </div>

          <section className="space-y-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Conversation message</p>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Optional. Describe why this scope override is needed..."
              rows={4}
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </section>

          {error ? (
            <p className="rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs text-rose-600">
              {error}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            {selectedItems.length} selected key{selectedItems.length === 1 ? '' : 's'}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!canSubmit}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? 'Opening CR...' : 'Open override CR'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function parseOverrideValue(value) {
  const text = String(value ?? '').trim();
  if (!text) return '';
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

function applyEffectiveValues(parsedContent, keys) {
  const root = cloneJsonValue(parsedContent);
  keys
    .filter((item) => item.overridden)
    .forEach((item) => {
      setValueAtPath(
        root,
        item.key,
        item.rawOverrideValue ?? parseDisplayValue(item.effectiveValue ?? item.defaultValue),
      );
    });
  return root;
}

function cloneJsonValue(value) {
  if (value === undefined || value === null) return {};
  return JSON.parse(JSON.stringify(value));
}

function parseDisplayValue(value) {
  if (typeof value !== 'string') return value;
  const text = value.trim();
  if (!text) return '';
  try {
    return JSON.parse(text);
  } catch {
    return value;
  }
}

function setValueAtPath(root, path, value) {
  const segments = parseConfigPath(path);
  if (!segments.length) return;

  let current = root;
  segments.slice(0, -1).forEach((segment, index) => {
    const nextSegment = segments[index + 1];
    if (typeof segment === 'number') {
      if (!Array.isArray(current)) return;
      current[segment] ??= typeof nextSegment === 'number' ? [] : {};
      current = current[segment];
      return;
    }

    current[segment] ??= typeof nextSegment === 'number' ? [] : {};
    current = current[segment];
  });

  const last = segments.at(-1);
  current[last] = value;
}

function parseConfigPath(path) {
  return String(path ?? '')
    .replaceAll('[', '.[')
    .split('.')
    .filter(Boolean)
    .map((segment) => (
      segment.startsWith('[') ? Number(segment.slice(1, -1)) : segment
    ));
}

function normalizeProjectTemplateForModal(section, templates = []) {
  const templateId = section.templateId ?? section.id;
  const sourceTemplate = templates.find((template) => template.id === templateId) ?? {};
  const rawKeys = section.keys ?? sourceTemplate.keys ?? (section.keyPaths ?? sourceTemplate.keyPaths ?? []).map((key) => ({
    key,
    defaultValue: getValueAtPath(section.parsedContent ?? sourceTemplate.parsedContent, key),
  }));
  const keys = rawKeys.map((item) => ({
    key: item.key,
    defaultValue: item.effectiveValue ?? item.defaultValue ?? item.baseValue ?? '-',
    effectiveValue: item.effectiveValue ?? item.defaultValue ?? item.baseValue ?? '-',
    baseValue: item.baseValue ?? getValueAtPath(section.parsedContent ?? sourceTemplate.parsedContent, item.key),
    overrideValue: item.overrideValue ?? null,
    rawOverrideValue: item.rawOverrideValue,
    overridden: Boolean(item.overridden),
    overridable: item.overridable ?? true,
  }));

  return {
    ...sourceTemplate,
    ...section,
    id: templateId,
    name: section.templateName ?? sourceTemplate.name ?? 'Selected template',
    templateName: section.templateName ?? sourceTemplate.name,
    format: section.format ?? sourceTemplate.format,
    status: section.status ?? sourceTemplate.status ?? 'active',
    version: section.version ?? sourceTemplate.version ?? 1,
    updatedAt: section.updatedAt ?? sourceTemplate.updatedAt,
    rawContent: section.rawContent ?? sourceTemplate.rawContent ?? '',
    parsedContent: section.parsedContent ?? sourceTemplate.parsedContent ?? {},
    keyPaths: section.keyPaths ?? sourceTemplate.keyPaths ?? keys.map((item) => item.key),
    keys,
    keysCount: keys.length,
    templateType: section.templateType ?? sourceTemplate.templateType,
    description: sourceTemplate.description ?? [
      section.cloneSource ? `Source scope: ${section.cloneSource.siteName} / ${section.cloneSource.environmentName}` : null,
      section.priority === undefined ? null : `Priority ${section.priority}`,
    ].filter(Boolean).join(' · '),
  };
}

function buildTemplateModalKeys(template) {
  const baseKeys = template.keys ?? (template.keyPaths ?? []).map((key) => ({
    key,
    defaultValue: getValueAtPath(template.parsedContent, key),
  }));
  const activeOverrides = new Map(
    (template.overrides ?? [])
      .filter((override) => !(override.isDeleted ?? override.deleted))
      .filter((override) => !override.templateId || override.templateId === (template.templateId ?? template.id))
      .map((override) => [override.configKey, override.value]),
  );
  const keyNames = Array.from(new Set([
    ...baseKeys.map((item) => item.key),
    ...activeOverrides.keys(),
  ].filter(Boolean)));

  return keyNames.map((key) => {
    const existing = baseKeys.find((item) => item.key === key) ?? { key };
    const hasOverride = existing.overridden || activeOverrides.has(key);
    const rawOverrideValue = activeOverrides.has(key) ? activeOverrides.get(key) : existing.rawOverrideValue;
    const baseValue = existing.baseValue ?? getValueAtPath(template.parsedContent, key);
    const effectiveValue = hasOverride
      ? formatProjectValue(rawOverrideValue ?? existing.effectiveValue ?? existing.defaultValue)
      : existing.effectiveValue ?? existing.defaultValue ?? baseValue;

    return {
      ...existing,
      baseValue,
      defaultValue: effectiveValue,
      effectiveValue,
      overrideValue: hasOverride ? effectiveValue : null,
      rawOverrideValue,
      overridden: hasOverride,
    };
  });
}

function getValueAtPath(root, path) {
  if (!root || !path) return '-';
  let current = root;
  for (const segment of parseConfigPath(path)) {
    current = current?.[segment];
    if (current === undefined || current === null) return '-';
  }
  return formatProjectValue(current);
}

function formatProjectValue(value) {
  if (value === undefined || value === null) return '-';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
}

function ProjectTemplateViewModal({ template, onClose }) {
  const keys = useMemo(() => buildTemplateModalKeys(template), [template]);
  const source = template.cloneSource;
  const hasOverrides = keys.some((item) => item.overridden);
  const effectiveParsedContent = useMemo(
    () => applyEffectiveValues(template.parsedContent, keys),
    [keys, template.parsedContent],
  );
  const displayedParsedContent = hasOverrides ? effectiveParsedContent : template.parsedContent;
  const displayedRawContent = hasOverrides
    ? formatParsedContent(effectiveParsedContent)
    : formatConfigContent(template.format, template.rawContent, template.parsedContent);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl h-[min(86vh,900px)] bg-white shadow-2xl border border-slate-200 rounded-xl overflow-hidden flex flex-col"
      >
        <div className="p-6 border-b border-slate-100 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">{template.templateType?.name ?? 'Template'}</Badge>
                <Badge variant="neutral">{String(template.format ?? '').toUpperCase()}</Badge>
                <Badge variant={template.status === 'active' ? 'green' : 'neutral'}>{template.status ?? 'draft'}</Badge>
                {source?.mixed ? <Badge variant="orange">Mixed source</Badge> : null}
                {hasOverrides ? <Badge variant="orange">Effective override view</Badge> : null}
              </div>
              <h3 className="mt-3 font-bold text-xl text-slate-900 leading-tight break-words">
                {template.templateName ?? template.name}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Priority {template.priority ?? '—'} / {keys.length} key{keys.length === 1 ? '' : 's'}
              </p>
              {source ? (
                <p className="text-xs text-slate-500 mt-1">
                  Source scope: <span className="font-semibold text-slate-700">{source.siteName}</span> /{' '}
                  <span className="font-semibold text-slate-700">{source.environmentName}</span>
                </p>
              ) : null}
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors shrink-0">
              <X size={20} className="text-slate-400" />
            </button>
          </div>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-5 ${scrollbar.scrollbar}`}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                <span>{hasOverrides ? 'Effective content' : 'Raw content'}</span>
                <span>{template.format}</span>
              </div>
              <pre className="min-h-56 p-4 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
                {displayedRawContent}
              </pre>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                <span>{hasOverrides ? 'Effective parsed content' : 'Parsed content'}</span>
                <span>{keys.length} leaf keys</span>
              </div>
              <pre className="min-h-56 p-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
                {formatParsedContent(displayedParsedContent)}
              </pre>
            </section>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Detected keys</span>
              <span>Template values</span>
            </div>
            {keys.length === 0 ? (
              <p className="p-4 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400">
                No keys detected in this template.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {keys.map((item) => (
                  <div key={item.key} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                    <p className="text-xs font-mono font-semibold text-slate-800 break-words">{item.key}</p>
                    <p className="text-[11px] text-slate-500 mt-1 break-words">
                      Value: {item.effectiveValue ?? item.defaultValue}
                      {item.overridden ? ` (override, base: ${item.baseValue})` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </motion.div>
    </motion.div>
  );
}

function CloneProjectModal({
  projects,
  initialProjectName,
  initialSiteName,
  initialEnvName,
  token,
  onClose,
  onSelect,
  onClone,
}) {
  const [targetCode, setTargetCode] = useState('');
  const [targetName, setTargetName] = useState('');
  const [cloning, setCloning] = useState(false);
  const [cloneError, setCloneError] = useState(null);
  const [projectName, setProjectName] = useState(initialProjectName ?? projects[0]?.name ?? null);
  const [viewingTemplate, setViewingTemplate] = useState(null);
  const [sectionsByScopeId, setSectionsByScopeId] = useState({});
  const [loadingScopeIds, setLoadingScopeIds] = useState(() => new Set());
  const [sectionLoadErrors, setSectionLoadErrors] = useState({});
  const [templateSourceScopes, setTemplateSourceScopes] = useState({});
  const [excludedTemplateTypes, setExcludedTemplateTypes] = useState(() => new Set());
  const selectedProject = projects.find((project) => project.name === projectName) ?? projects[0] ?? null;
  const factoryScopes = useMemo(
    () => (selectedProject?.scopes ?? []).filter((item) => item.siteName && item.environmentName),
    [selectedProject],
  );
  const factoryNames = useMemo(
    () => Array.from(new Set(factoryScopes.map((item) => item.siteName))).sort(compareText),
    [factoryScopes],
  );
  const [siteName, setSiteName] = useState(initialSiteName ?? factoryNames[0] ?? null);
  const envNames = useMemo(
    () => sortEnvironmentNames(Array.from(new Set(
      factoryScopes
        .filter((item) => !siteName || item.siteName === siteName)
        .map((item) => item.environmentName),
    ))),
    [factoryScopes, siteName],
  );
  const [environmentName, setEnvironmentName] = useState(initialEnvName ?? envNames[0] ?? null);
  const selectedScope = factoryScopes.find(
    (item) => item.siteName === siteName && item.environmentName === environmentName,
  ) ?? null;
  const sections = getLoadedScopeSections(selectedScope, sectionsByScopeId);
  const selectedScopeLoading = selectedScope?.id ? loadingScopeIds.has(selectedScope.id) : false;
  const selectedScopeError = selectedScope?.id ? sectionLoadErrors[selectedScope.id] : null;

  const loadScopeSections = (project, scope) => {
    if (!project?.id || !scope?.id || sectionsByScopeId[scope.id] || scope.sections?.length || loadingScopeIds.has(scope.id)) {
      return;
    }

    setLoadingScopeIds((current) => new Set([...current, scope.id]));
    setSectionLoadErrors((current) => ({ ...current, [scope.id]: null }));

    fetchProjectScopeConfig(project.id, scope.id, token)
      .then((config) => {
        setSectionsByScopeId((current) => ({ ...current, [scope.id]: config.sections ?? [] }));
      })
      .catch((loadError) => {
        setSectionLoadErrors((current) => ({
          ...current,
          [scope.id]: loadError.message ?? 'Failed to load scope config.',
        }));
      })
      .finally(() => {
        setLoadingScopeIds((current) => {
          const next = new Set(current);
          next.delete(scope.id);
          return next;
        });
      });
  };

  useEffect(() => {
    if (selectedProject && selectedScope) {
      loadScopeSections(selectedProject, selectedScope);
    }
  }, [selectedProject?.id, selectedScope?.id]);

  const effectiveSections = useMemo(() => {
    if (!selectedScope) return [];

    return sections
      .filter((section) => !excludedTemplateTypes.has(templateTypeKey(section)))
      .map((section) => {
      const key = templateTypeKey(section);
      const sourceSelection = templateSourceScopes[key];
      const sourceProject = projects.find((project) => project.name === sourceSelection?.projectName)
        ?? selectedProject;
      const sourceScopes = getFactoryScopes(sourceProject);
      const sourceScope = sourceScopes.find((item) => (
        item.siteName === sourceSelection?.siteName && item.environmentName === sourceSelection?.environmentName
      )) ?? selectedScope;
      const sourceSections = getLoadedScopeSections(sourceScope, sectionsByScopeId);
      const sourceSection = sourceSections.find((candidate) => (
        templateTypeKey(candidate) === key
      ));
      const sourceLoaded = Boolean(sectionsByScopeId[sourceScope?.id] || sourceScope?.sections?.length);
      const sourceLoading = sourceScope?.id ? loadingScopeIds.has(sourceScope.id) : false;
      const sourceMissing = Boolean(sourceSelection && sourceLoaded && !sourceSection);

      return {
        ...(sourceSection ?? section),
        cloneSource: {
          projectName: sourceProject?.name ?? selectedProject?.name,
          scopeId: sourceScope.id,
          siteName: sourceScope.siteName,
          environmentName: sourceScope.environmentName,
          mixed: sourceScope.id !== selectedScope.id || sourceProject?.name !== selectedProject?.name,
          loading: sourceLoading,
          missing: sourceMissing,
        },
      };
    });
  }, [excludedTemplateTypes, loadingScopeIds, projects, sections, sectionsByScopeId, selectedProject, selectedScope, templateSourceScopes]);
  const mixedTemplateCount = effectiveSections.filter((section) => section.cloneSource?.mixed).length;
  const unresolvedTemplateCount = effectiveSections.filter((section) => section.cloneSource?.loading || section.cloneSource?.missing).length;
  const canSubmit = Boolean(selectedScope && effectiveSections.length > 0 && unresolvedTemplateCount === 0);

  useEffect(() => {
    if (!selectedProject) return;
    const nextSite = factoryNames.includes(siteName) ? siteName : factoryNames[0] ?? null;
    if (nextSite !== siteName) {
      setSiteName(nextSite);
      setEnvironmentName(null);
    }
  }, [factoryNames, selectedProject, siteName]);

  useEffect(() => {
    const nextEnv = envNames.includes(environmentName) ? environmentName : envNames[0] ?? null;
    if (nextEnv !== environmentName) {
      setEnvironmentName(nextEnv);
    }
  }, [envNames, environmentName]);

  const selectProject = (nextProjectName) => {
    setProjectName(nextProjectName);
    setSiteName(null);
    setEnvironmentName(null);
    setTemplateSourceScopes({});
    setExcludedTemplateTypes(new Set());
  };

  const selectBaseFactory = (nextSiteName) => {
    setSiteName(nextSiteName);
    setEnvironmentName(null);
    setTemplateSourceScopes({});
    setExcludedTemplateTypes(new Set());
  };

  const selectBaseEnvironment = (nextEnvironmentName) => {
    setEnvironmentName(nextEnvironmentName);
    setTemplateSourceScopes({});
    setExcludedTemplateTypes(new Set());
  };

  const updateTemplateSource = (section, nextProjectName, nextSiteName, nextEnvName) => {
    const nextProject = projects.find((project) => project.name === nextProjectName) ?? selectedProject;
    const nextScopes = getFactoryScopes(nextProject);
    const nextScope = nextScopes.find((item) => (
      item.siteName === nextSiteName && item.environmentName === nextEnvName
    ));
    if (!nextScope) return;

    loadScopeSections(nextProject, nextScope);

    const key = templateTypeKey(section);
    setTemplateSourceScopes((current) => {
      const next = { ...current };
      if (nextScope.id === selectedScope?.id && nextProject?.name === selectedProject?.name) {
        delete next[key];
      } else {
        next[key] = {
          projectName: nextProject?.name,
          siteName: nextScope.siteName,
          environmentName: nextScope.environmentName,
          scopeId: nextScope.id,
        };
      }
      return next;
    });
  };

  const toggleTemplateType = (section) => {
    const key = templateTypeKey(section);
    setExcludedTemplateTypes((current) => {
      const next = new Set(current);
      if (next.has(key)) {
        next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const submit = () => {
    if (!selectedProject || !siteName || !environmentName || !canSubmit) return;
    onSelect({
      projectName: selectedProject.name,
      siteName,
      environmentName,
      scopeId: selectedScope?.id,
      sections: effectiveSections,
    });
  };

  const trimmedCode = targetCode.trim();
  const trimmedName = targetName.trim();
  const codeConflict = trimmedCode && projects.some((project) => project.code === trimmedCode);
  const nameConflict = trimmedName && projects.some((project) => project.name === trimmedName);
  const canClone = Boolean(
    onClone
      && selectedProject?.id
      && selectedScope?.id
      && trimmedCode
      && trimmedName
      && !codeConflict
      && !nameConflict
      && !cloning
      && canSubmit,
  );

  const cloneNow = async () => {
    if (!canClone) return;
    setCloneError(null);
    setCloning(true);
    try {
      const templateIds = effectiveSections
        .map((section) => section.templateId)
        .filter(Boolean);
      await onClone({
        sourceProjectId: selectedProject.id,
        sourceScopeId: selectedScope.id,
        siteName,
        environmentName,
        projectCode: trimmedCode,
        projectName: trimmedName,
        templateSelections: templateIds,
      });
    } catch (err) {
      setCloneError(err?.message ?? 'Failed to clone project.');
    } finally {
      setCloning(false);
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
        className="fixed inset-x-0 top-[5vh] mx-auto w-[min(1120px,94vw)] max-h-[90vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3 min-w-0">
            <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
              <Sparkles size={18} />
            </div>
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900">Clone Project Source</h3>
              <p className="text-xs text-slate-500 truncate">
                Choose a project, factory, and environment to inspect the final config source.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-[360px_minmax(0,1fr)] overflow-hidden">
          <div className={`border-r border-slate-100 p-5 overflow-y-auto space-y-5 ${scrollbar.scrollbar}`}>
            <CloneSelectGroup title="Project">
              {projects.map((project) => (
                <CloneOption
                  key={project.name}
                  active={selectedProject?.name === project.name}
                  title={project.name}
                  description={project.summary}
                  onClick={() => selectProject(project.name)}
                />
              ))}
            </CloneSelectGroup>

            <CloneSelectGroup title="Factory">
              {factoryNames.length === 0 ? (
                <p className="text-xs text-slate-400 px-2 py-3">No factories for this project.</p>
              ) : (
                factoryNames.map((factoryName) => (
                  <CloneOption
                    key={factoryName}
                    active={siteName === factoryName}
                    title={factoryName}
                    description={`${envNames.length || 4} environment options`}
                    onClick={() => selectBaseFactory(factoryName)}
                  />
                ))
              )}
            </CloneSelectGroup>

            <CloneSelectGroup title="Environment">
              {envNames.length === 0 ? (
                <p className="text-xs text-slate-400 px-2 py-3">Select a factory first.</p>
              ) : (
                envNames.map((envName) => (
                  <CloneOption
                    key={envName}
                    active={environmentName === envName}
                    title={envName}
                    description="Final config source"
                    onClick={() => selectBaseEnvironment(envName)}
                  />
                ))
              )}
            </CloneSelectGroup>
          </div>

          <div className={`overflow-y-auto p-6 bg-slate-50/50 ${scrollbar.scrollbar}`}>
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              <div className="px-5 py-4 border-b border-slate-100 flex flex-col md:flex-row md:items-start justify-between gap-3">
                <div>
                  <p className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest">
                    Final Config Preview
                  </p>
                  <h4 className="mt-1 text-base font-bold text-slate-900">
                    {selectedProject?.name ?? 'Select project'} / {siteName ?? 'Factory'} / {environmentName ?? 'Environment'}
                  </h4>
                  <p className="mt-1 text-xs text-slate-500">
                    Start from the base scope, then mix individual template sources when needed.
                  </p>
                </div>
                {selectedScope ? (
                  <div className="flex items-center gap-2">
                    {mixedTemplateCount ? <Badge variant="orange">{mixedTemplateCount} mixed</Badge> : null}
                    {unresolvedTemplateCount ? <Badge variant="red">{unresolvedTemplateCount} unresolved</Badge> : null}
                    <Badge variant="green">{effectiveSections.length} selected</Badge>
                  </div>
                ) : null}
              </div>

              <div className="p-5">
                {!selectedScope ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-slate-600">Select a complete source scope.</p>
                    <p className="mt-1 text-xs text-slate-400">Project, factory, and environment are required.</p>
                  </div>
                ) : selectedScopeLoading ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-slate-600">Loading source scope...</p>
                    <p className="mt-1 text-xs text-slate-400">Reading templates used by this factory and environment.</p>
                  </div>
                ) : selectedScopeError ? (
                  <div className="py-16 text-center">
                    <p className="text-sm font-semibold text-rose-600">Could not load source scope.</p>
                    <p className="mt-1 text-xs text-slate-400">{selectedScopeError}</p>
                  </div>
                ) : (
                  <div className="space-y-4">
                    <CloneBaseScopeSummary
                      project={selectedProject}
                      scope={selectedScope}
                      sections={effectiveSections}
                      mixedTemplateCount={mixedTemplateCount}
                    />
                    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/70 p-4">
                      <p className="text-sm font-bold text-slate-900">Template source mixing</p>
                      <p className="mt-1 text-xs text-slate-500">
                        Each template type starts from the selected base scope. Turn types on or off, then choose a Project, Factory, and Environment source per row.
                      </p>
                    </div>
                    {selectedScopeLoading && sections.length === 0 ? (
                      <p className="px-2 py-6 text-xs text-slate-400 text-center">Loading templates...</p>
                    ) : null}
                    {sections.map((section) => (
                      <CloneTemplateSourceCard
                        key={`${section.templateId}-${section.priority}`}
                        section={section}
                        projects={projects}
                        sourceSelection={templateSourceScopes[templateTypeKey(section)]}
                        selected={!(excludedTemplateTypes.has(templateTypeKey(section)))}
                        effectiveSection={effectiveSections.find((item) => templateTypeKey(item) === templateTypeKey(section))}
                        baseSource={{
                          projectName: selectedProject?.name,
                          siteName,
                          environmentName,
                        }}
                        onSourceChange={updateTemplateSource}
                        onToggle={() => toggleTemplateType(section)}
                        onViewTemplate={setViewingTemplate}
                      />
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>

        {onClone ? (
          <div className="px-6 py-4 border-t border-slate-100 bg-slate-50/60 flex flex-col gap-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">New project</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={targetCode}
                onChange={(event) => setTargetCode(event.target.value)}
                placeholder="New project code (e.g. ai-agent-clone)"
                className={`px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  codeConflict
                    ? 'border-rose-300 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:ring-indigo-500/20'
                }`}
              />
              <input
                value={targetName}
                onChange={(event) => setTargetName(event.target.value)}
                placeholder="New project name"
                className={`px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
                  nameConflict
                    ? 'border-rose-300 focus:ring-rose-500/20'
                    : 'border-slate-200 focus:ring-indigo-500/20'
                }`}
              />
            </div>
            {codeConflict ? (
              <p className="text-[11px] text-rose-600">Project code "{trimmedCode}" already exists.</p>
            ) : null}
            {nameConflict ? (
              <p className="text-[11px] text-rose-600">A project named "{trimmedName}" already exists.</p>
            ) : null}
            {cloneError ? (
              <p className="text-[11px] text-rose-600">{cloneError}</p>
            ) : null}
          </div>
        ) : null}

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {onClone
              ? 'Clone copies factory and environment scopes from the source project. Selected template types can use their configured source scopes.'
              : 'Clone creation will use selected template types and their configured source scopes.'}
          </p>
          <div className="flex items-center gap-2">
            <button
              onClick={onClose}
              disabled={cloning}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-60"
            >
              Cancel
            </button>
            {onClone ? (
              <button
                onClick={cloneNow}
                disabled={!canClone}
                className={`px-4 py-2 rounded-lg text-sm font-semibold text-white flex items-center gap-2 ${
                  canClone
                    ? 'bg-indigo-600 hover:bg-indigo-700'
                    : 'bg-slate-300 cursor-not-allowed'
                }`}
              >
                <Sparkles size={14} /> {cloning ? 'Cloning...' : 'Clone Project'}
              </button>
            ) : null}
            <button
              onClick={submit}
              disabled={!canSubmit || cloning}
              className={`px-4 py-2 rounded-lg text-sm font-semibold ${
                onClone
                  ? canSubmit && !cloning
                    ? 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    : 'border border-slate-200 bg-white text-slate-400 cursor-not-allowed'
                  : canSubmit
                  ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                  : 'bg-slate-300 text-white cursor-not-allowed'
              }`}
            >
              {onClone ? 'Preview only' : 'Select Clone Source'}
            </button>
          </div>
        </div>
      </motion.div>
      <AnimatePresence>
        {viewingTemplate ? (
          <ProjectTemplateViewModal
            template={viewingTemplate}
            onClose={() => setViewingTemplate(null)}
          />
        ) : null}
      </AnimatePresence>
    </>
  );
}

function CloneBaseScopeSummary({ project, scope, sections, mixedTemplateCount }) {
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

function CloneTemplateSourceCard({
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

function templateTypeKey(section) {
  return section.templateType?.id ?? section.templateType?.code ?? section.templateType?.name ?? section.templateName;
}

function getFactoryScopes(project) {
  return (project?.scopes ?? []).filter((item) => item.siteName && item.environmentName);
}

function getLoadedScopeSections(scope, sectionsByScopeId) {
  if (!scope) return [];
  return sectionsByScopeId[scope.id] ?? scope.sections ?? [];
}

function CloneSelectGroup({ title, children }) {
  return (
    <section>
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-2">{title}</p>
      <div className="space-y-2">{children}</div>
    </section>
  );
}

function CloneOption({ active, title, description, onClick }) {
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

function ProjectCodePanel({ title, content, dark = false }) {
  return (
    <div className={`font-mono text-xs overflow-x-auto ${dark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-700 xl:border-l border-slate-100'}`}>
      <div className={`px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-b ${
        dark ? 'text-slate-400 border-slate-800 bg-slate-900' : 'text-slate-400 border-slate-100 bg-slate-50'
      }`}>
        {title}
      </div>
      <pre className="p-4 whitespace-pre-wrap break-words leading-relaxed">{content}</pre>
    </div>
  );
}

function sortEnvironmentNames(values) {
  const order = new Map([
    ['Development', 0],
    ['Testing', 1],
    ['Staging', 2],
    ['Production', 3],
  ]);

  return [...values].sort((left, right) => (
    (order.get(left) ?? 99) - (order.get(right) ?? 99) || left.localeCompare(right)
  ));
}

function compareText(left, right) {
  return String(left).localeCompare(String(right));
}

function buildScopeTemplateDiff(leftSections = [], rightSections = []) {
  const leftByType = groupSectionsByType(leftSections);
  const rightByType = groupSectionsByType(rightSections);
  const keys = Array.from(new Set([...leftByType.keys(), ...rightByType.keys()])).sort((left, right) => {
    const leftName = leftByType.get(left)?.typeName ?? rightByType.get(left)?.typeName ?? left;
    const rightName = leftByType.get(right)?.typeName ?? rightByType.get(right)?.typeName ?? right;
    return leftName.localeCompare(rightName);
  });

  return keys.map((key) => {
    const left = leftByType.get(key)?.section ?? null;
    const right = rightByType.get(key)?.section ?? null;
    const same = Boolean(left && right && left.templateName === right.templateName);

    return {
      key,
      typeName: leftByType.get(key)?.typeName ?? rightByType.get(key)?.typeName ?? 'Template',
      tone: same ? 'same' : left && right ? 'changed' : left ? 'leftOnly' : 'rightOnly',
      left,
      right,
    };
  });
}

function groupSectionsByType(sections = []) {
  const groups = new Map();
  sections.forEach((section) => {
    const key = section.templateType?.id ?? section.templateType?.code ?? section.templateType?.name ?? section.templateName;
    if (!key || groups.has(key)) return;
    groups.set(String(key), {
      typeName: section.templateType?.name ?? section.templateType?.code ?? 'Template',
      section,
    });
  });
  return groups;
}

function scopeDiffToneClass(tone) {
  if (tone === 'same') return 'bg-emerald-50/70';
  if (tone === 'changed') return 'bg-amber-50/80';
  if (tone === 'leftOnly' || tone === 'rightOnly') return 'bg-rose-50/70';
  return 'bg-white';
}

function scopeDiffBadgeVariant(tone) {
  if (tone === 'same') return 'green';
  if (tone === 'changed') return 'orange';
  return 'red';
}

function scopeDiffLabel(tone) {
  if (tone === 'same') return 'same';
  if (tone === 'changed') return 'different';
  if (tone === 'leftOnly') return 'base only';
  if (tone === 'rightOnly') return 'compare only';
  return tone;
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

function ModalShell({ icon: IconComponent, title, description, onClose, children, footer, widthClass = 'w-[min(560px,92vw)]' }) {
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
        className={`fixed inset-x-0 top-[10vh] mx-auto ${widthClass} max-h-[80vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden`}
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-3 min-w-0">
            {IconComponent ? (
              <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
                <IconComponent size={18} />
              </div>
            ) : null}
            <div className="min-w-0">
              <h3 className="font-bold text-slate-900 truncate">{title}</h3>
              {description ? (
                <p className="text-xs text-slate-500 truncate">{description}</p>
              ) : null}
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>
        <div className={`flex-1 overflow-y-auto ${scrollbar.scrollbar}`}>
          {children}
        </div>
        {footer ? (
          <div className="px-6 py-3 border-t border-slate-100 flex items-center justify-end gap-2 bg-white">
            {footer}
          </div>
        ) : null}
      </motion.div>
    </>
  );
}

function EditProjectModal({ project, existingProjects, onClose, onSave }) {
  const [projectCode, setProjectCode] = useState(project.code ?? '');
  const [projectName, setProjectName] = useState(project.name ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const trimmedCode = projectCode.trim();
  const trimmedName = projectName.trim();

  const codeConflict = trimmedCode && trimmedCode !== project.code &&
    existingProjects.some((other) => other.id !== project.id && other.code === trimmedCode);
  const nameConflict = trimmedName && trimmedName !== project.name &&
    existingProjects.some((other) => other.id !== project.id && other.name === trimmedName);
  const dirty = trimmedCode !== project.code || trimmedName !== project.name;
  const canSubmit = !submitting && dirty && trimmedCode.length > 0 && trimmedName.length > 0 && !codeConflict && !nameConflict;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        projectCode: trimmedCode === project.code ? undefined : trimmedCode,
        projectName: trimmedName === project.name ? undefined : trimmedName,
      });
    } catch (err) {
      setError(err?.message ?? 'Failed to update project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={Edit3}
      title="Edit Project"
      description="Rename this project or change its code"
      onClose={onClose}
      footer={
        <>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!canSubmit}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canSubmit
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Save size={14} /> {submitting ? 'Saving...' : 'Save'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <div>
          <ModalLabel>Project code</ModalLabel>
          <input
            value={projectCode}
            onChange={(event) => setProjectCode(event.target.value)}
            className={`mt-2 w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
              codeConflict
                ? 'border-rose-300 focus:ring-rose-500/20'
                : 'border-slate-200 focus:ring-indigo-500/20'
            }`}
          />
          {codeConflict ? (
            <p className="text-[11px] text-rose-600 mt-1">A project code "{trimmedCode}" already exists.</p>
          ) : null}
        </div>
        <div>
          <ModalLabel>Project name</ModalLabel>
          <input
            value={projectName}
            onChange={(event) => setProjectName(event.target.value)}
            className={`mt-2 w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
              nameConflict
                ? 'border-rose-300 focus:ring-rose-500/20'
                : 'border-slate-200 focus:ring-indigo-500/20'
            }`}
          />
          {nameConflict ? (
            <p className="text-[11px] text-rose-600 mt-1">A project named "{trimmedName}" already exists.</p>
          ) : null}
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}

function EditTemplatesModal({ project, templates, onClose, onSave }) {
  const initialIds = useMemo(() => new Set(
    (project.templateSelections ?? [])
      .map((selection) => selection.templateId)
      .filter(Boolean),
  ), [project]);

  const [picked, setPicked] = useState(initialIds);
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((template) =>
      template.name.toLowerCase().includes(q) ||
      String(template.templateType?.name ?? '').toLowerCase().includes(q),
    );
  }, [templates, query]);

  const togglePick = (template) => {
    const next = new Set(picked);
    if (next.has(template.id)) {
      next.delete(template.id);
    } else {
      templates
        .filter((other) => other.templateType?.id && other.templateType.id === template.templateType?.id)
        .forEach((other) => next.delete(other.id));
      next.add(template.id);
    }
    setPicked(next);
  };

  const dirty = picked.size !== initialIds.size ||
    Array.from(picked).some((id) => !initialIds.has(id));

  const submit = async () => {
    if (!dirty || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSave(Array.from(picked));
    } catch (err) {
      setError(err?.message ?? 'Failed to update templates.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={Layers}
      title={`Edit Templates — ${project.name}`}
      description="Pick one template per type. Changes apply to the default project scope."
      onClose={onClose}
      widthClass="w-[min(720px,92vw)]"
      footer={
        <>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!dirty || submitting}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              dirty && !submitting
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Save size={14} /> {submitting ? 'Saving...' : `Save (${picked.size} selected)`}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search templates..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {filteredTemplates.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-400 text-center">No templates match.</p>
          ) : null}
          {filteredTemplates.map((template) => {
            const active = picked.has(template.id);
            const typeName = template.templateType?.name ?? 'Untyped';
            return (
              <button
                key={template.id}
                onClick={() => togglePick(template)}
                className={`w-full px-4 py-3 text-left flex items-start gap-3 transition-colors ${
                  active ? 'bg-indigo-50' : 'hover:bg-slate-50'
                }`}
              >
                <span className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  active ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'
                }`}>
                  {active ? <Check size={12} /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{template.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {typeName} · {template.keysCount ?? 0} keys
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}

function ConfirmDeleteProjectModal({ project, onClose, onConfirm }) {
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canConfirm = !submitting && confirmText === project.name;

  const submit = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err?.message ?? 'Failed to delete project.');
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={AlertTriangle}
      title="Delete Project"
      description="This action cannot be undone"
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button
            onClick={onClose}
            disabled={submitting}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!canConfirm}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canConfirm
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Trash2 size={14} /> {submitting ? 'Deleting...' : 'Delete project'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <p className="text-sm text-slate-700">
          Deleting <span className="font-bold">{project.name}</span> will remove all of its scopes and
          template selections. This cannot be undone.
        </p>
        <div>
          <ModalLabel>Type the project name to confirm</ModalLabel>
          <input
            autoFocus
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder={project.name}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}

function ConfirmDeleteScopeModal({ scope, onClose, onConfirm }) {
  const expected = `${scope.siteName} / ${scope.envName}`;
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canConfirm = !submitting && confirmText.trim() === expected;

  const submit = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err?.message ?? 'Failed to remove scope.');
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={AlertTriangle}
      title="Remove Scope"
      description="This will delete the factory + environment scope and its template selections"
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button
            onClick={onClose}
            disabled={submitting}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!canConfirm}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canConfirm
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Trash2 size={14} /> {submitting ? 'Removing...' : 'Remove scope'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <p className="text-sm text-slate-700">
          Removing <span className="font-bold">{expected}</span> deletes its template selections. This
          cannot be undone.
        </p>
        <div>
          <ModalLabel>Type the factory + environment name to confirm</ModalLabel>
          <input
            autoFocus
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder={expected}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
          <p className="text-[11px] text-slate-400 mt-1">Must match exactly: <span className="font-mono">{expected}</span></p>
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}

function AddScopeModal({ project, sites, environments, mutating, onClose, onSubmit }) {
  const [siteId, setSiteId] = useState('');
  const [environmentId, setEnvironmentId] = useState('');
  const [error, setError] = useState(null);

  const existingScopes = project.scopes ?? [];
  const existingPair = (sId, eId) => existingScopes.some((scope) =>
    scope.siteId === sId && scope.environmentId === eId,
  );

  const conflict = siteId && environmentId && existingPair(siteId, environmentId);
  const canSubmit = !mutating && siteId && environmentId && !conflict;

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    try {
      await onSubmit({ siteId, environmentId });
    } catch (err) {
      setError(err?.message ?? 'Failed to add scope.');
    }
  };

  return (
    <ModalShell
      icon={Plus}
      title="Add Scope"
      description={`Pick a factory and environment to add to ${project.name}`}
      onClose={mutating ? () => {} : onClose}
      footer={
        <>
          <button
            onClick={onClose}
            disabled={mutating}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!canSubmit}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canSubmit
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Plus size={14} /> {mutating ? 'Adding...' : 'Add scope'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <div>
          <ModalLabel>Factory</ModalLabel>
          <select
            value={siteId}
            onChange={(event) => setSiteId(event.target.value)}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Select a factory…</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.siteName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <ModalLabel>Environment</ModalLabel>
          <select
            value={environmentId}
            onChange={(event) => setEnvironmentId(event.target.value)}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Select an environment…</option>
            {environments.map((environment) => (
              <option key={environment.id} value={environment.id}>
                {environment.envName}
              </option>
            ))}
          </select>
        </div>
        {conflict ? (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-100 text-xs text-amber-700">
            This factory + environment scope already exists.
          </div>
        ) : null}
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}

const optionalProjectProp = () => null;

Projects.propTypes = {
  projects: optionalProjectProp,
  setProjects: optionalProjectProp,
  templates: optionalProjectProp,
  setTemplates: optionalProjectProp,
  setNotification: optionalProjectProp,
  onOpenImpact: optionalProjectProp,
  onProposeChange: optionalProjectProp,
  canCreateProject: optionalProjectProp,
  loading: optionalProjectProp,
  error: optionalProjectProp,
  onCreateProject: optionalProjectProp,
  onCloneProject: optionalProjectProp,
  onUpdateProject: optionalProjectProp,
  onDeleteProject: optionalProjectProp,
  onUpdateProjectTemplates: optionalProjectProp,
  onUpdateTemplate: optionalProjectProp,
  onDeleteTemplate: optionalProjectProp,
  onFetchTemplateImpact: optionalProjectProp,
  onAddProjectScope: optionalProjectProp,
  onRemoveProjectScope: optionalProjectProp,
  onCreateOverrideRequest: optionalProjectProp,
  sites: optionalProjectProp,
  environments: optionalProjectProp,
  templateTypes: optionalProjectProp,
  token: optionalProjectProp,
};
