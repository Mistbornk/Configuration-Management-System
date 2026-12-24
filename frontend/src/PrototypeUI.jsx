import { usePagedCatalog } from './hooks/usePagedCatalog.js';
import { CatalogControls } from './components/layout/CatalogControls.jsx';
import { PageLoadBoundary } from './components/layout/PageLoadBoundary.jsx';
import { proposeKeyChange } from './api/workspace.js';
import { useEffect, useMemo, useState, Suspense } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { Toast } from './components/layout/Toast.jsx';
import { KeyImpactModal } from './components/KeyImpactModal.jsx';
import { useAutoDismiss } from './hooks/useAutoDismiss.js';
import {
  createTemplate,
  createTemplateType,
  deleteTemplateType,
  fetchTemplateTypes,
  fetchTemplates,
  updateTemplateType,
} from './api/templates.js';
import { createChangeRequest } from './api/changeRequests.js';
import {
  addProjectScope,
  cloneProject,
  createProject,
  deleteProject,
  fetchProjects,
  removeProjectScope,
  updateProject,
  updateProjectTemplates,
} from './api/projects.js';
import { fetchEnvironments, fetchSites } from './api/scopeReferences.js';
import { PAGES, navGroups } from './data/navigation.js';
import scrollbar from './styles/scrollbar.module.css';
import { useAuth } from './features/auth/hooks/useAuth.js';
import { PageRouter } from './components/layout/PageRouter.jsx';

export function buildNavigationAccess(roles) {
  const roleSet = new Set((roles ?? []).map((role) => role.role));
  const isAdmin = roleSet.has('admin');
  const canWrite = roleSet.has('writer') || isAdmin;
  const canReview = roleSet.has('approver') || isAdmin;

  const canAccessPage = (page) => {
    if (page === PAGES.ADMIN) {
      return isAdmin;
    }

    return true;
  };

  const groups = navGroups
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => canAccessPage(item.name)),
    }))
    .filter((group) => group.items.length > 0);

  const fallbackPage = groups[0]?.items[0]?.name ?? PAGES.DASHBOARD;

  return { canAccessPage, groups, fallbackPage, canWrite, canReview, isAdmin };
}

export default function PrototypeUI() {
  const { user, roles, token, logout, roleOptions, listAdminUsers, updateAdminUserRoles, savedAccounts, switchAccount } = useAuth();
  const access = useMemo(() => buildNavigationAccess(roles), [roles]);

  const [activePage, setActivePage] = useState(PAGES.DASHBOARD);
  const [requestsFilter, setRequestsFilter] = useState('all');
  const [notification, setNotification] = useState(null);
  const [templateTypes, setTemplateTypes] = useState([]);
  const [templateTypesError, setTemplateTypesError] = useState(null);
  const projectCatalog = usePagedCatalog('projects', token, [PAGES.PROJECTS, PAGES.SEARCH].includes(activePage));
  const templateCatalog = usePagedCatalog('templates', token, [PAGES.TEMPLATES, PAGES.SEARCH].includes(activePage));
  const { items: projects, setItems: setProjects, loading: projectsLoading, error: projectsError } = projectCatalog;
  const { items: templates, setItems: setTemplates, loading: templatesLoading, error: templatesError, reload: loadTemplates } = templateCatalog;
  const [references, setReferences] = useState(null);
  const [preparing, setPreparing] = useState(false);
  const prepareReferences = async (open) => {
    if (preparing) return;
    setPreparing(true);
    try {
      const [allProjects, allTemplates] = await Promise.all([fetchProjects(token), fetchTemplates(token)]);
      setReferences({ projects: allProjects, templates: allTemplates });
      open?.();
      return { projects: allProjects, templates: allTemplates };
    } catch (error) {
      setNotification('Could not load complete options: ' + error.message);
      return null;
    } finally { setPreparing(false); }
  };
  const [sites, setSites] = useState([]);
  const [environments, setEnvironments] = useState([]);
  const [impactKey, setImpactKey] = useState(null);
  const [impactMode, setImpactMode] = useState('view');

  useAutoDismiss(notification, () => setNotification(null));

  useEffect(() => {
    if (!access.canAccessPage(activePage)) {
      setActivePage(access.fallbackPage);
    }
  }, [access, activePage]);


  useEffect(() => {
    let cancelled = false;

    setTemplateTypesError(null);

    fetchTemplateTypes(token)
      .then((items) => {
        if (cancelled) return;
        setTemplateTypes(items);
      })
      .catch((error) => {
        if (!cancelled) {
          setTemplateTypes([]);
          setTemplateTypesError(`Failed to load template types: ${error.message}`);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [token]);



  useEffect(() => {
    let cancelled = false;

    Promise.all([fetchSites(token), fetchEnvironments(token)])
      .then(([siteList, envList]) => {
        if (cancelled) return;
        setSites(siteList);
        setEnvironments(envList);
      })
      .catch(() => {
        if (cancelled) return;
        setSites([]);
        setEnvironments([]);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const handleCreateTemplate = async (payload) => {
    const created = await createTemplate(payload, token);
    templateCatalog.setQuery(created.name);
    setTemplates((current) => [created, ...current]);
    setNotification(`Template "${created.name}" created.`);
    return created;
  };

  const handleCreateTemplateType = async (payload) => {
    const created = await createTemplateType(payload, token);
    setTemplateTypes((current) => [...current, created].sort((left, right) => left.name.localeCompare(right.name)));
    setNotification(`Template type "${created.name}" created.`);
    return created;
  };

  const handleUpdateTemplateType = async (id, payload) => {
    const updated = await updateTemplateType(id, payload, token);
    setTemplateTypes((current) => current
      .map((type) => (type.id === updated.id ? updated : type))
      .sort((left, right) => left.name.localeCompare(right.name)));
    setNotification(`Template type "${updated.name}" updated.`);
    return updated;
  };

  const handleDeleteTemplateType = async (templateType) => {
    await deleteTemplateType(templateType.id, token);
    setTemplateTypes((current) => current.filter((type) => type.id !== templateType.id));
    setNotification(`Template type "${templateType.name}" deleted.`);
  };

  const handleUpdateTemplate = async (payload) => {
    const changeRequest = await createChangeRequest(
      {
        targetKind: 'template',
        configurationId: payload.id,
        baseVersion: (references?.templates ?? templates).find((template) => template.id === payload.id)?.version,
        title: `Update template: ${payload.name}`,
        reason: payload.reason ?? '',
        action: 'update',
        templatePayload: {
          name: payload.name,
          format: payload.format,
          rawContent: payload.rawContent,
          templateTypeId: payload.templateTypeId,
          status: payload.status,
        },
      },
      token,
    );
    setNotification('Change request opened — pending review.');
    setActivePage(PAGES.REQUESTS);
    return changeRequest;
  };

  const handleDeleteTemplate = async (template, reason) => {
    const changeRequest = await createChangeRequest(
      {
        targetKind: 'template',
        configurationId: template.id,
        baseVersion: template.version,
        title: `Delete template: ${template.name}`,
        reason: reason ?? '',
        action: 'delete',
      },
      token,
    );
    setNotification('Delete change request opened — pending review.');
    setActivePage(PAGES.REQUESTS);
    return changeRequest;
  };

  const refreshConfigData = async () => {
    setReferences(null);
    loadTemplates();
    projectCatalog.reload();
  };

  const handleCreateProject = async (payload) => {
    const created = await createProject(payload, token);
    projectCatalog.setQuery(created.name);
    setProjects((current) => [created, ...current]);
    setNotification(`Project "${created.name}" created.`);
    return created;
  };

  const handleCloneProject = async (sourceProjectId, payload) => {
    const created = await cloneProject(sourceProjectId, payload, token);
    projectCatalog.setQuery(created.name);
    setProjects((current) => [created, ...current]);
    setNotification(`Project "${created.name}" cloned with ${created.scopes.length} scope${created.scopes.length === 1 ? '' : 's'}.`);
    return created;
  };

  const replaceProject = (updated) => {
    setProjects((current) => current.map((project) => (
      project.id === updated.id ? updated : project
    )));
  };

  const handleUpdateProject = async (projectId, payload) => {
    const updated = await updateProject(projectId, payload, token);
    replaceProject(updated);
    setNotification(`Project "${updated.name}" updated.`);
    return updated;
  };

  const handleDeleteProject = async (projectId) => {
    const target = projects.find((project) => project.id === projectId);
    await deleteProject(projectId, token);
    setProjects((current) => current.filter((project) => project.id !== projectId));
    setNotification(target ? `Project "${target.name}" deleted.` : 'Project deleted.');
  };

  const handleUpdateProjectTemplates = async (projectId, templateSelections) => {
    const updated = await updateProjectTemplates(projectId, templateSelections, token);
    replaceProject(updated);
    setNotification(`Templates updated for "${updated.name}".`);
    return updated;
  };

  const handleAddProjectScope = async (projectId, payload) => {
    const updated = await addProjectScope(projectId, payload, token);
    replaceProject(updated);
    setNotification(`Scope added to "${updated.name}".`);
    return updated;
  };

  const handleRemoveProjectScope = async (projectId, scopeId) => {
    const updated = await removeProjectScope(projectId, scopeId, token);
    replaceProject(updated);
    setNotification(`Scope removed from "${updated.name}".`);
    return updated;
  };

  const handleCreateOverrideRequest = async ({ project, scope, section, items, reason }) => {
    const templateName = section.templateName ?? section.name ?? 'Unknown template';
    const changeRequest = await createChangeRequest(
      {
        targetKind: 'override',
        projectId: project.id,
        scopeId: scope.id,
        title: `Override ${templateName}: ${items.length} value${items.length === 1 ? '' : 's'} in ${project.name} / ${scope.siteName} / ${scope.environmentName}`,
        reason: reason?.trim() || 'No description provided.',
        action: 'update',
        items: items.map((item) => ({
          templateId: section.templateId ?? section.id,
          configKey: item.configKey,
          value: item.value,
          deleted: false,
        })),
      },
      token,
    );
    setNotification(`Override change request opened for "${templateName}".`);
    setActivePage(PAGES.REQUESTS);
    return changeRequest;
  };

  const openRequests = (filter = 'all') => {
    setRequestsFilter(filter);
    setActivePage(PAGES.REQUESTS);
  };

  const navigate = (page) => {
    if (!access.canAccessPage(page)) {
      return;
    }

    if (page === PAGES.REQUESTS) setRequestsFilter('all');
    setActivePage(page);
  };

  const openImpact = (key) => prepareReferences(() => {
    setImpactMode('view');
    setImpactKey(key);
  });

  const openPropose = (key) => prepareReferences(() => {
    setImpactMode('propose');
    setImpactKey(key);
  });

  const handleChangeSubmit = async ({ keyName, to, reason, sourceTemplateId }) => {
    const template = (references?.templates ?? templates).find((entry) => entry.id === sourceTemplateId);
    const request = await proposeKeyChange(template, keyName, to, reason, token);
    setImpactKey(null);
    setNotification('Change request ' + request.id + ' opened — pending review.');
    setActivePage(PAGES.REQUESTS);
    return request;
  };

  return (
    <div className="flex h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 overflow-hidden">
      <Sidebar
        activePage={activePage}
        onNavigate={navigate}
        groups={access.groups}
        user={user}
        roles={roles}
        savedAccounts={savedAccounts}
        onSwitchAccount={switchAccount}
        onLogout={logout}
      />

      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50/30">
        <div className={`flex-1 p-8 overflow-y-auto ${scrollbar.scrollbar}`}>
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {preparing && <p role="status">Loading complete project and template options…</p>}
              {[PAGES.PROJECTS, PAGES.SEARCH].includes(activePage) && <CatalogControls label="Projects" catalog={projectCatalog} />}
              {[PAGES.TEMPLATES, PAGES.SEARCH].includes(activePage) && <CatalogControls label="Templates" catalog={templateCatalog} />}
              <PageLoadBoundary key={activePage}>
              <Suspense fallback={<p role="status">Loading page…</p>}>
              <PageRouter
                references={references}
                onPrepareReferences={prepareReferences}
                activePage={activePage}
                onNavigate={navigate}
                onOpenRequests={openRequests}
                onOpenImpact={openImpact}
                onProposeChange={openPropose}
                requestsFilter={requestsFilter}
                projects={projects}
                setProjects={setProjects}
                templates={templates}
                setTemplates={setTemplates}
                templatesLoading={templatesLoading}
                templatesError={templatesError}
                templateTypes={templateTypes}
                templateTypesError={templateTypesError}
                onCreateTemplate={handleCreateTemplate}
                onUpdateTemplate={handleUpdateTemplate}
                onDeleteTemplate={handleDeleteTemplate}
                onCreateTemplateType={handleCreateTemplateType}
                onUpdateTemplateType={handleUpdateTemplateType}
                onDeleteTemplateType={handleDeleteTemplateType}
                onCreateProject={handleCreateProject}
                onCloneProject={handleCloneProject}
                onUpdateProject={handleUpdateProject}
                onDeleteProject={handleDeleteProject}
                onUpdateProjectTemplates={handleUpdateProjectTemplates}
                onAddProjectScope={handleAddProjectScope}
                onRemoveProjectScope={handleRemoveProjectScope}
                onCreateOverrideRequest={handleCreateOverrideRequest}
                sites={sites}
                environments={environments}
                projectsLoading={projectsLoading}
                projectsError={projectsError}
                setNotification={setNotification}
                user={user}
                roles={roles}
                roleOptions={roleOptions}
                listAdminUsers={listAdminUsers}
                updateAdminUserRoles={updateAdminUserRoles}
                canWrite={access.canWrite}
                canReview={access.canReview}
                isAdmin={access.isAdmin}
                token={token}
                onConfigDataChanged={refreshConfigData}
              />
              </Suspense>
              </PageLoadBoundary>
            </motion.div>
          </AnimatePresence>
        </div>

        <Toast message={notification} />
      </main>

      <AnimatePresence>
        {impactKey ? (
          <KeyImpactModal
            keyName={impactKey}
            initialMode={impactMode}
            token={token}
            canWrite={roles.some((role) => role.role === 'admin' || (role.role === 'writer' && !role.projectId && !role.scopeId))}
            templates={references?.templates ?? templates}
            projects={references?.projects ?? projects}
            onSubmit={handleChangeSubmit}
            onClose={() => setImpactKey(null)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}
