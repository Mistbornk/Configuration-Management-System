import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Sidebar } from './components/layout/Sidebar.jsx';
import { TopBar } from './components/layout/TopBar.jsx';
import { Toast } from './components/layout/Toast.jsx';
import { KeyImpactModal } from './components/KeyImpactModal.jsx';
import { useAutoDismiss } from './hooks/useAutoDismiss.js';
import { fetchConfigurations } from './api/configurations.js';
import { createTemplate, fetchTemplates } from './api/templates.js';
import { configRows } from './data/configs.js';
import { projectRows } from './data/projects.js';
import { templateRows } from './data/templates.js';
import { PAGES, isScopeAware } from './data/navigation.js';
import scrollbar from './styles/scrollbar.module.css';
import {
  Admin,
  ConfigDetail,
  ConfigsList,
  Dashboard,
  Export,
  Projects,
  Requests,
  Search,
  Templates,
  Versions,
} from './pages/index.js';

export default function PrototypeUI() {
  const [activePage, setActivePage] = useState(PAGES.DASHBOARD);
  const [requestsFilter, setRequestsFilter] = useState('all');
  const [notification, setNotification] = useState(null);
  const [configs, setConfigs] = useState([]);
  const [configsLoading, setConfigsLoading] = useState(false);
  const [configsError, setConfigsError] = useState(null);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templatesError, setTemplatesError] = useState(null);
  const [selectedConfig] = useState(configRows[1]);
  const [projects, setProjects] = useState(projectRows);
  const [templates, setTemplates] = useState(templateRows);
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
    let cancelled = false;

    setConfigsLoading(true);
    setConfigsError(null);

    fetchConfigurations()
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
  }, []);

  useEffect(() => {
    let cancelled = false;

    setTemplatesLoading(true);
    setTemplatesError(null);

    fetchTemplates()
      .then((items) => {
        if (cancelled) return;
        setTemplates(items);
      })
      .catch((error) => {
        if (!cancelled) {
          setTemplates([]);
          setTemplatesError(`Failed to load templates: ${error.message}`);
        }
      })
      .finally(() => {
        if (!cancelled) setTemplatesLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleCreateTemplate = async (payload) => {
    const created = await createTemplate(payload);
    setTemplates((current) => [created, ...current]);
    setNotification(`Template "${created.name}" created.`);
    return created;
  };

  const handleApprove = () => {
    setNotification('Configuration approved successfully. Propagating to 12 sites...');
    setActivePage(PAGES.CONFIGURATIONS);
  };

  const openRequests = (filter = 'all') => {
    setRequestsFilter(filter);
    setActivePage(PAGES.REQUESTS);
  };

  const navigate = (page) => {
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
    const crId = `CR-${Math.floor(Math.random() * 900) + 200}`;
    setImpactKey(null);
    setNotification(
      `${crId} created — ${keyName} will change ${from || '—'} → ${to || '—'} across ${affectedProjects} project${
        affectedProjects === 1 ? '' : 's'
      } (${pinnedScopes} pinned scope${pinnedScopes === 1 ? '' : 's'} unaffected).`,
    );
  };

  return (
    <div className="flex h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 overflow-hidden">
      <Sidebar activePage={activePage} onNavigate={navigate} />

      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50/30">
        <TopBar
          scopeAware={isScopeAware(activePage)}
          scope={globalScope}
          projects={projects}
          onScopeChange={setGlobalScope}
        />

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
                onApprove={handleApprove}
                onOpenRequests={openRequests}
                onOpenImpact={openImpact}
                onProposeChange={openPropose}
                selectedConfig={selectedConfig}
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
          onCreateTemplate={handleCreateTemplate}
          setNotification={setNotification}
          globalScope={globalScope}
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
  onApprove,
  onOpenRequests,
  onOpenImpact,
  onProposeChange,
  selectedConfig,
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
  onCreateTemplate,
  setNotification,
  globalScope,
}) {
  switch (activePage) {
    case PAGES.DASHBOARD:
      return <Dashboard onNavigate={onNavigate} onOpenRequests={onOpenRequests} />;
    case PAGES.SEARCH:
      return <Search scope={globalScope} projects={projects} templates={templates} />;
    case PAGES.CONFIGURATIONS:
      return (
        <ConfigsList
          configs={configs}
          loading={configsLoading}
          error={configsError}
        />
      );
    case PAGES.CONFIG_DETAIL:
      return (
        <ConfigDetail
          config={selectedConfig}
          onOpenImpact={onOpenImpact}
          onProposeChange={onProposeChange}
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
          projects={projects}
          setProjects={setProjects}
          setNotification={setNotification}
          onOpenImpact={onOpenImpact}
          onProposeChange={onProposeChange}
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
        />
      );
    case PAGES.REQUESTS:
      return <Requests defaultFilter={requestsFilter} onApprove={onApprove} />;
    case PAGES.VERSIONS:
      return <Versions onNavigate={onNavigate} />;
    case PAGES.EXPORTS:
      return <Export />;
    case PAGES.ADMIN:
      return <Admin />;
    default:
      return null;
  }
}
