import { lazy } from 'react';
import { PAGES } from '../../data/navigation.js';
import { fetchTemplateImpact } from '../../api/templates.js';
const Admin = lazy(() => import('../../pages/Admin.jsx').then(module => ({ default: module.Admin })));
const Dashboard = lazy(() => import('../../pages/Dashboard.jsx').then(module => ({ default: module.Dashboard })));
const Export = lazy(() => import('../../pages/Export.jsx').then(module => ({ default: module.Export })));
const Projects = lazy(() => import('../../pages/Projects.jsx').then(module => ({ default: module.Projects })));
const Requests = lazy(() => import('../../pages/Requests.jsx').then(module => ({ default: module.Requests })));
const Search = lazy(() => import('../../pages/Search.jsx').then(module => ({ default: module.Search })));
const Templates = lazy(() => import('../../pages/Templates.jsx').then(module => ({ default: module.Templates })));
const Versions = lazy(() => import('../../pages/Versions.jsx').then(module => ({ default: module.Versions })));

export function PageRouter({
  activePage,
  references,
  onPrepareReferences,
  onNavigate,
  onOpenRequests,
  onOpenImpact,
  onProposeChange,
  requestsFilter,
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
          referenceTemplates={references?.templates}
          referenceProjects={references?.projects}
          onPrepareReferences={onPrepareReferences}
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
          referenceTemplates={references?.templates}
          referenceProjects={references?.projects}
          onPrepareReferences={onPrepareReferences}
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
      return <Export token={token} />;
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
