import { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { Toast } from './components/layout/Toast.jsx';
import { KeyImpactModal } from './components/KeyImpactModal.jsx';
import { useAutoDismiss } from './hooks/useAutoDismiss.js';
import { fetchConfigurations } from './api/configurations.js';
import {
  createTemplate,
  createTemplateType,
  deleteTemplateType,
  fetchTemplateImpact,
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
import { projectRows } from './data/projects.js';
import { templateRows } from './data/templates.js';
import { PAGES, navGroups } from './data/navigation.js';
import scrollbar from './styles/scrollbar.module.css';
import { useAuth } from './features/auth/hooks/useAuth.js';
import {
  Admin,
  Dashboard,
  Export,
  Projects,
  Requests,
  Search,
  Templates,
  Versions,
} from './pages/index.js';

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
  const [configs, setConfigs] = useState([]);
  const [configsLoading, setConfigsLoading] = useState(false);
  const [configsError, setConfigsError] = useState(null);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState(null);
  const [templateTypes, setTemplateTypes] = useState([]);
  const [templateTypesError, setTemplateTypesError] = useState(null);
  const [projectsLoading, setProjectsLoading] = useState(false);
  const [projectsError, setProjectsError] = useState(null);
  const [projects, setProjects] = useState(projectRows);
  const [templates, setTemplates] = useState(templateRows);
  const [sites, setSites] = useState([]);
  const [environments, setEnvironments] = useState([]);
  const [impactKey, setImpactKey] = useState(null);
  const [impactMode, setImpactMode] = useState('view');
  const [globalScope, setGlobalScope] = useState(() => {
    const first = projectRows[0];
    return {
      project: first?.name ?? 'Core API',
      site: first?.sites[0] ?? 'US-West-12',
      env: first?.environments.includes('Production')
        ? 'Production'
        : first?.environments[0] ?? 'Production',
    };
  });

  useAutoDismiss(notification, () => setNotification(null));

  useEffect(() => {
    if (!access.canAccessPage(activePage)) {
      setActivePage(access.fallbackPage);
    }
  }, [access, activePage]);

  useEffect(() => {
    let cancelled = false;

    setConfigsLoading(true);
    setConfigsError(null);

    fetchConfigurations(token)
      .then((items) => {
        if (cancelled) return;
        setConfigs(items);
      })
      .catch((error) => {
        if (!cancelled) {
          setConfigs([]);
          setConfigsError(`Failed to load configurations: ${error.message}`);
        }
      })
      .finally(() => {
        if (!cancelled) setConfigsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loadTemplates = useCallback(async ({ showLoading = true } = {}) => {
    if (showLoading) {
      setTemplatesLoading(true);
    }
    setTemplatesError(null);

    try {
      const items = await fetchTemplates(token);
      setTemplates(items);
      return items;
    } catch (error) {
      setTemplates([]);
      setTemplatesError(`Failed to load templates: ${error.message}`);
      throw error;
    } finally {
      if (showLoading) {
        setTemplatesLoading(false);
      }
    }
  }, [token]);

  useEffect(() => {
    loadTemplates().catch(() => {});
  }, [loadTemplates]);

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

    setProjectsLoading(true);
    setProjectsError(null);

    fetchProjects(token)
      .then((items) => {
        if (cancelled) return;
        const displayProjects = items.some((project) => project.name === 'AI Agent')
          ? items
          : [projectRows[0], ...items];
        setProjects(displayProjects);
        const first = displayProjects[0];
        if (first) {
          setGlobalScope({
            project: first.name,
            site: first.sites[0] ?? 'Global',
            env: first.environments[0] ?? 'Production',
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setProjects(projectRows);
          setProjectsError(`Failed to load projects: ${error.message}`);
        }
      })
      .finally(() => {
        if (!cancelled) setProjectsLoading(false);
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
    const [, projectItems] = await Promise.all([
      loadTemplates({ showLoading: false }),
      fetchProjects(token),
    ]);
    const displayProjects = projectItems.some((project) => project.name === 'AI Agent')
      ? projectItems
      : [projectRows[0], ...projectItems];
    setProjects(displayProjects);
  };

  const handleCreateProject = async (payload) => {
    const created = await createProject(payload, token);
    setProjects((current) => [created, ...current]);
    setNotification(`Project "${created.name}" created.`);
    return created;
  };

  const handleCloneProject = async (sourceProjectId, payload) => {
    const created = await cloneProject(sourceProjectId, payload, token);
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

  const openImpact = (key) => {
    setImpactMode('view');
    setImpactKey(key);
  };

  const openPropose = (key) => {
    setImpactMode('propose');
    setImpactKey(key);
  };

  const handleChangeSubmit = ({ keyName, from, to, affectedProjects, pinnedScopes }) => {
    const randomValues = new Uint32Array(1);
    crypto.getRandomValues(randomValues);
    const crId = `CR-${(randomValues[0] % 900) + 200}`;
    setImpactKey(null);
    setNotification(
      `${crId} created — ${keyName} will change ${from || '—'} → ${to || '—'} across ${affectedProjects} project${
        affectedProjects === 1 ? '' : 's'
      } (${pinnedScopes} pinned scope${pinnedScopes === 1 ? '' : 's'} unaffected).`,
    );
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
              <PageRouter
                activePage={activePage}
                onNavigate={navigate}
                onOpenRequests={openRequests}
                onOpenImpact={openImpact}
                onProposeChange={openPropose}
                requestsFilter={requestsFilter}
                configs={configs}
                configsLoading={configsLoading}
                configsError={configsError}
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
                globalScope={globalScope}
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
            templates={templates}
            projects={projects}
            onSubmit={handleChangeSubmit}
            onClose={() => setImpactKey(null)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function PageRouter({
  activePage,
  onNavigate,
  onOpenRequests,
  onOpenImpact,
  onProposeChange,
  requestsFilter,
  configs,
  configsLoading,
  configsError,
  projects,
  setProjects,
  templates,
  setTemplates,
  templatesLoading,
  templatesError,
  templateTypes,
  templateTypesError,
  onCreateTemplate,
  onUpdateTemplate,
  onDeleteTemplate,
  onCreateTemplateType,
  onUpdateTemplateType,
  onDeleteTemplateType,
  onCreateProject,
  onCloneProject,
  onUpdateProject,
  onDeleteProject,
  onUpdateProjectTemplates,
  onAddProjectScope,
  onRemoveProjectScope,
  onCreateOverrideRequest,
  sites,
  environments,
  projectsLoading,
  projectsError,
  setNotification,
  globalScope,
  user,
  roles,
  roleOptions,
  listAdminUsers,
  updateAdminUserRoles,
  canWrite,
  canReview,
  isAdmin,
  token,
  onConfigDataChanged,
}) {
  switch (activePage) {
    case PAGES.DASHBOARD:
      return (
        <Dashboard onNavigate={onNavigate} onOpenRequests={onOpenRequests} token={token} />
      );
    case PAGES.SEARCH:
      return (
        <Search
          scope={globalScope}
          configs={configs}
          configsLoading={configsLoading}
          configsError={configsError}
          projects={projects}
          templates={templates}
          templateTypes={templateTypes}
          token={token}
          onUpdateTemplate={onUpdateTemplate}
          onDeleteTemplate={onDeleteTemplate}
          onOpenImpact={onOpenImpact}
          onProposeChange={onProposeChange}
          onFetchTemplateImpact={fetchTemplateImpact}
          canManageTemplate={canWrite}
        />
      );
    case PAGES.TEMPLATES:
      return (
        <Templates
          templates={templates}
          setTemplates={setTemplates}
          loading={templatesLoading}
          error={templatesError}
          onCreateTemplate={onCreateTemplate}
          onUpdateTemplate={onUpdateTemplate}
          onDeleteTemplate={onDeleteTemplate}
          onCreateTemplateType={onCreateTemplateType}
          onUpdateTemplateType={onUpdateTemplateType}
          onDeleteTemplateType={onDeleteTemplateType}
          templateTypes={templateTypes}
          templateTypesError={templateTypesError}
          projects={projects}
          setProjects={setProjects}
          setNotification={setNotification}
          onOpenImpact={onOpenImpact}
          onProposeChange={onProposeChange}
          canCreateTemplate={canWrite}
          token={token}
          onFetchTemplateImpact={fetchTemplateImpact}
        />
      );
    case PAGES.PROJECTS:
      return (
        <Projects
          projects={projects}
          setProjects={setProjects}
          templates={templates}
          setTemplates={setTemplates}
          setNotification={setNotification}
          onOpenImpact={onOpenImpact}
          onProposeChange={onProposeChange}
          canCreateProject={canWrite}
          loading={projectsLoading}
          error={projectsError}
          onCreateProject={onCreateProject}
          onCloneProject={onCloneProject}
          onUpdateProject={onUpdateProject}
          onDeleteProject={onDeleteProject}
          onUpdateProjectTemplates={onUpdateProjectTemplates}
          onUpdateTemplate={onUpdateTemplate}
          onDeleteTemplate={onDeleteTemplate}
          onFetchTemplateImpact={fetchTemplateImpact}
          onAddProjectScope={onAddProjectScope}
          onRemoveProjectScope={onRemoveProjectScope}
          onCreateOverrideRequest={onCreateOverrideRequest}
          sites={sites}
          environments={environments}
          templateTypes={templateTypes}
          token={token}
        />
      );
    case PAGES.REQUESTS:
      return (
        <Requests
          defaultFilter={requestsFilter}
          token={token}
          currentUser={user}
          canReview={canReview}
          canComment={canWrite}
          isAdmin={isAdmin}
          setNotification={setNotification}
          onNavigate={onNavigate}
          onApplied={onConfigDataChanged}
        />
      );
    case PAGES.VERSIONS:
      return (
        <Versions
          onNavigate={onNavigate}
          token={token}
          setNotification={setNotification}
          canRestore={canWrite}
          onRollbackComplete={onConfigDataChanged}
        />
      );
    case PAGES.EXPORTS:
      return <Export token={token} projects={projects} />;
    case PAGES.ADMIN:
      if (!isAdmin) {
        return <p className="text-sm text-slate-500">Admin role is required to access this page.</p>;
      }
      return (
        <Admin
          currentUser={user}
          roleOptions={roleOptions}
          onListAdminUsers={listAdminUsers}
          onUpdateAdminUserRoles={updateAdminUserRoles}
        />
      );
    default:
      return null;
  }
}
