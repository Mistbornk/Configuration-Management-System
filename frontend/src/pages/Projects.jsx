import { useState, useMemo, useEffect } from 'react';
import { fetchProjectScopeConfig } from '../api/projects.js';
import { SectionHeader, Card } from '../components/ui/index.js';
import { Sparkles, Plus, ChevronRight, PanelLeftOpen, PanelLeftClose } from 'lucide-react';
import { AnimatePresence } from 'framer-motion';
import { TemplateDetailModal } from '../components/templates/TemplateDetailModal.jsx';
import { TemplateFormModal } from '../components/templates/TemplateFormModal.jsx';
import { TemplateChangeRequestModal } from '../components/templates/TemplateChangeRequestModal.jsx';
import { CreateProjectModal } from '../components/projects/CreateProjectModal.jsx';
import { compareText, sortEnvironmentNames, normalizeProjectTemplateForModal } from '../components/projects/helpers.js';
import { ProjectPickerList, ProjectSelectionPlaceholder } from '../components/projects/ProjectPicker.jsx';
import { TemplateUsagePanel } from '../components/projects/TemplateUsagePanel.jsx';
import { CloneProjectModal } from '../components/projects/CloneProjectModal.jsx';
import { EditProjectModal } from '../components/projects/EditProjectModal.jsx';
import { EditTemplatesModal } from '../components/projects/EditTemplatesModal.jsx';
import { ConfirmDeleteProjectModal, ConfirmDeleteScopeModal } from '../components/projects/DeleteDialogs.jsx';
import { AddScopeModal } from '../components/projects/AddScopeModal.jsx';

export function Projects({
  projects,
  referenceProjects = projects,
  referenceTemplates,
  onPrepareReferences = (open) => open(),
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
  onProposeProjectTemplates,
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
  const allTemplates = referenceTemplates ?? templates;
  const allProjects = referenceProjects ?? projects;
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
                onPrepareReferences(() => setShowClone(true));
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
                onPrepareReferences(() => setShowCreate(true));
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
              onRequestEditTemplates={onProposeProjectTemplates ? (project) => onPrepareReferences(() => setEditingTemplatesFor(project)) : null}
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
            projects={allProjects}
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
            templates={allTemplates}
            existingProjects={allProjects}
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

        {editingTemplatesFor && onProposeProjectTemplates && canCreateProject ? (
          <EditTemplatesModal
            project={editingTemplatesFor}
            templates={allTemplates}
            onClose={() => setEditingTemplatesFor(null)}
            onSave={async (templateIds) => {
              await onProposeProjectTemplates(editingTemplatesFor, templateIds);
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
