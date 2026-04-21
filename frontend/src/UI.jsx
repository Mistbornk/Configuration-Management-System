import React, { useState, useEffect, useMemo } from 'react';
import { 
  LayoutDashboard, 
  Settings2, 
  Copy, 
  FolderTree, 
  GitPullRequest, 
  ShieldCheck, 
  History, 
  Download, 
  Users, 
  Search, 
  ChevronRight, 
  Bell, 
  ExternalLink, 
  AlertTriangle, 
  CheckCircle2, 
  Clock, 
  FileCode, 
  Filter, 
  MoreHorizontal,
  ArrowRight,
  Info,
  Layers,
  Database,
  Lock,
  Eye,
  X,
  Box,
  Zap,
  Share2,
  CopyPlus,
  Ban,
  Activity,
  ArrowUpRight
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// --- Shared Components ---

const Badge = ({ children, variant = 'neutral', className = "" }) => {
  const variants = {
    neutral: 'bg-slate-100 text-slate-600 border-slate-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    orange: 'bg-amber-50 text-amber-700 border-amber-100',
    red: 'bg-rose-50 text-rose-700 border-rose-100',
    purple: 'bg-purple-50 text-purple-700 border-purple-100',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

const Card = ({ children, className = "" }) => (
  <div className={`bg-white border border-slate-200 rounded-xl shadow-sm ${className}`}>
    {children}
  </div>
);

const SidebarItem = ({ icon: Icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
      active 
        ? 'bg-indigo-50 text-indigo-700 font-medium' 
        : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
    }`}
  >
    <Icon size={18} />
    {label}
  </button>
);

const SectionHeader = ({ title, description, actions }) => (
  <div className="flex items-center justify-between mb-6">
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">{title}</h1>
      {description && <p className="text-sm text-slate-500 mt-1">{description}</p>}
    </div>
    <div className="flex gap-2">
      {actions}
    </div>
  </div>
);

// --- Page Components ---

const Dashboard = () => (
  <div className="space-y-6">
    <SectionHeader title="Dashboard" description="Overview of platform health and activity." />
    
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
      {[
        { label: 'Pending Approvals', value: '12', icon: ShieldCheck, color: 'text-amber-600', trend: '+2 this week' },
        { label: 'Shared Configs', value: '842', icon: Copy, color: 'text-blue-600', trend: 'Active across 24 projects' },
        { label: 'Recent Changes', value: '156', icon: GitPullRequest, color: 'text-emerald-600', trend: 'Last 24 hours' },
        { label: 'Failed Exports', value: '2', icon: AlertTriangle, color: 'text-rose-600', trend: 'Deployment blocking' },
      ].map((stat, i) => (
        <Card key={i} className="p-5">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{stat.label}</p>
              <p className={`text-3xl font-bold mt-1 ${stat.color}`}>{stat.value}</p>
            </div>
            <div className={`p-2 rounded-lg bg-slate-50 border border-slate-100 ${stat.color}`}>
              <stat.icon size={20} />
            </div>
          </div>
          <p className="text-xs text-slate-400 mt-4 flex items-center gap-1">
            <Info size={12} /> {stat.trend}
          </p>
        </Card>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <Card className="lg:col-span-2 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Recent Change Requests</h3>
          <button className="text-xs text-indigo-600 font-medium hover:underline">View All</button>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-5 py-3 font-medium">ID</th>
              <th className="px-5 py-3 font-medium">Title</th>
              <th className="px-5 py-3 font-medium">Scope</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-600">
            {[
              { id: 'CR-892', title: 'Bump DB Timeout - US-West', scope: 'Prod', status: 'Pending' },
              { id: 'CR-891', title: 'Update Redis Cluster Key', scope: 'Staging', status: 'Approved' },
              { id: 'CR-890', title: 'Feature Flag: New UI v2', scope: 'Global', status: 'Draft' },
              { id: 'CR-889', title: 'Scale workers to 50', scope: 'Prod', status: 'Rejected' },
            ].map((row, i) => (
              <tr key={i} className="hover:bg-slate-50 cursor-pointer">
                <td className="px-5 py-3 font-mono text-xs">{row.id}</td>
                <td className="px-5 py-3 font-medium text-slate-900">{row.title}</td>
                <td className="px-5 py-3"><Badge variant="neutral">{row.scope}</Badge></td>
                <td className="px-5 py-3">
                  <Badge variant={row.status === 'Pending' ? 'orange' : row.status === 'Approved' ? 'green' : 'red'}>
                    {row.status}
                  </Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      
      <Card>
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">High-Risk Shared Configs</h3>
        </div>
        <div className="p-5 space-y-4">
          {[
            { name: 'DB_CONNECTION_LIMIT', risk: 'High', projects: 18 },
            { name: 'AUTH_SECRET_KEY', risk: 'Critical', projects: 42 },
            { name: 'KAFKA_RETENTION_MS', risk: 'Medium', projects: 5 },
          ].map((item, i) => (
            <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50">
              <div>
                <p className="text-sm font-mono font-medium text-slate-800">{item.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">Used in {item.projects} projects</p>
              </div>
              <Badge variant={item.risk === 'Critical' ? 'red' : 'orange'}>{item.risk}</Badge>
            </div>
          ))}
          <button className="w-full py-2 text-xs font-medium text-slate-500 hover:text-indigo-600 transition-colors border border-dashed border-slate-200 rounded-lg">
            Scan for Risks
          </button>
        </div>
      </Card>
    </div>
  </div>
);

const TemplatesPage = () => {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [activeTab, setActiveTab] = useState('definition');

  const templates = [
    { 
      id: 'T-1',
      name: 'PostgreSQL Base Module', 
      description: 'Standard enterprise DB configuration with connection pooling and SSL tuning.', 
      keysCount: 14, 
      usedBy: 24, 
      overridable: 6, 
      updated: '2h ago', 
      status: 'In Use',
      keys: [
        { key: 'DB_TIMEOUT', default: '30s', overridable: true, overriddenIn: '80% of envs' },
        { key: 'DB_MAX_CONNECTIONS', default: '100', overridable: true, overriddenIn: '12% of envs' },
        { key: 'DB_SSL_MODE', default: 'require', overridable: false, overriddenIn: '0%' },
        { key: 'DB_PORT', default: '5432', overridable: false, overriddenIn: '0%' },
      ],
      projects: ['Core API', 'Auth Service', 'Inventory-Prod', 'Analytics-Staging']
    },
    { 
      id: 'T-2',
      name: 'Redis Caching Layer', 
      description: 'Shared Redis settings for distributed session management and short-term caching.', 
      keysCount: 8, 
      usedBy: 42, 
      overridable: 2, 
      updated: '1d ago', 
      status: 'Shared Template',
      keys: [
        { key: 'REDIS_TTL', default: '3600', overridable: true, overriddenIn: '5% of envs' },
        { key: 'REDIS_MAX_MEMORY_POLICY', default: 'allkeys-lru', overridable: false, overriddenIn: '0%' },
      ],
      projects: ['E-Commerce Gateway', 'Notification-Svc', 'Member-UI']
    },
    { 
      id: 'T-3',
      name: 'Logging Standard (ELK)', 
      description: 'Default Logstash and ElasticSearch headers for standardized ingestion.', 
      keysCount: 5, 
      usedBy: 18, 
      overridable: 1, 
      updated: '3h ago', 
      status: 'Production-related',
      keys: [
        { key: 'LOG_FORMAT', default: 'JSON', overridable: false, overriddenIn: '0%' },
        { key: 'ELASTIC_ENDPOINT', default: 'internal-elk.cluster.local', overridable: true, overriddenIn: '100% of envs' },
      ],
      projects: ['Legacy-Mono', 'Mobile-BFF', 'Ops-Tooling']
    },
    { 
      id: 'T-4',
      name: 'Old Auth Module v1', 
      description: 'Deprecated authentication parameters. Migrating to JWT-OAuth2.', 
      keysCount: 12, 
      usedBy: 2, 
      overridable: 4, 
      updated: '12d ago', 
      status: 'Deprecated',
      keys: [
        { key: 'AUTH_SECRET_ROTATION_DAYS', default: '30', overridable: true, overriddenIn: '10%' },
      ],
      projects: ['Legacy-Mono']
    },
  ];

  return (
    <div className="relative h-full">
      <SectionHeader 
        title="Configuration Templates" 
        description="Manage reusable SSOT modules that define standard config structures for projects."
        actions={
          <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2">
            <Box size={16} /> Create Template
          </button>
        }
      />

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[300px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input 
            type="text" 
            placeholder="Search templates by name, owner, or included keys..." 
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
            <Zap size={14} className="text-amber-500" /> Overridable
          </button>
          <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
            <Share2 size={14} className="text-blue-500" /> Highly Reused
          </button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Template Module</th>
              <th className="px-5 py-4 font-semibold">Keys</th>
              <th className="px-5 py-4 font-semibold">Used By</th>
              <th className="px-5 py-4 font-semibold text-center">Overridability</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {templates.map((template) => (
              <tr 
                key={template.id} 
                onClick={() => {
                  setSelectedTemplate(template);
                  setActiveTab('definition');
                }}
                className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${selectedTemplate?.id === template.id ? 'bg-indigo-50' : ''}`}
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded bg-indigo-50 text-indigo-600">
                      <Box size={18} />
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900">{template.name}</p>
                      <p className="text-xs text-slate-500 truncate max-w-[240px]">{template.description}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 font-mono text-xs text-slate-600">
                  {template.keysCount} keys
                </td>
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-2">
                      {[1, 2, 3].map(i => (
                        <div key={i} className="w-6 h-6 rounded-full border-2 border-white bg-slate-200 flex items-center justify-center text-[8px] font-bold text-slate-500">
                          PJ
                        </div>
                      ))}
                    </div>
                    <span className="text-xs font-medium text-slate-600">{template.usedBy} projects</span>
                  </div>
                </td>
                <td className="px-5 py-4 text-center">
                  <div className="inline-flex items-center gap-1 px-2 py-1 rounded bg-amber-50 text-amber-700 text-[10px] font-bold border border-amber-100">
                    <Zap size={10} /> {template.overridable} / {template.keysCount}
                  </div>
                </td>
                <td className="px-5 py-4">
                  <Badge variant={
                    template.status === 'In Use' ? 'green' : 
                    template.status === 'Deprecated' ? 'red' : 
                    template.status === 'Production-related' ? 'indigo' : 'blue'
                  }>
                    {template.status}
                  </Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-400 inline-block" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Template Detail Panel */}
      <AnimatePresence>
        {selectedTemplate && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedTemplate(null)}
              className="absolute inset-0 bg-slate-900/10 backdrop-blur-[2px] z-20"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-[500px] bg-white shadow-2xl border-l border-slate-200 z-30 overflow-hidden flex flex-col"
            >
              {/* Panel Header */}
              <div className="p-6 border-b border-slate-100">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
                      <Box size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-xl text-slate-900 leading-tight">{selectedTemplate.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">ID: <span className="font-mono uppercase">{selectedTemplate.id}</span> • Updated {selectedTemplate.updated}</p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedTemplate(null)} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors">
                    <X size={20} className="text-slate-400" />
                  </button>
                </div>
                
                <p className="text-sm text-slate-600 mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100 italic">
                  "{selectedTemplate.description}"
                </p>

                <div className="grid grid-cols-2 gap-2">
                  <button className="flex items-center justify-center gap-2 py-2 px-4 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-shadow shadow-sm active:scale-95">
                    <ArrowUpRight size={16} /> Apply to Project
                  </button>
                  <button className="flex items-center justify-center gap-2 py-2 px-4 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-50 active:scale-95 transition-colors">
                    <CopyPlus size={16} /> Duplicate
                  </button>
                </div>
              </div>

              {/* Panel Tabs */}
              <div className="flex px-6 border-b border-slate-100 bg-slate-50/30">
                {[
                  { id: 'definition', label: 'Definition', icon: FileCode },
                  { id: 'usage', label: 'Usage Map', icon: Share2 },
                  { id: 'impact', label: 'Override Impact', icon: Activity },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 py-4 px-4 text-xs font-bold border-b-2 transition-all ${
                      activeTab === tab.id 
                        ? 'border-indigo-600 text-indigo-600' 
                        : 'border-transparent text-slate-400 hover:text-slate-600'
                    }`}
                  >
                    <tab.icon size={14} /> {tab.label}
                  </button>
                ))}
              </div>

              {/* Panel Content Area */}
              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                {activeTab === 'definition' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                      <span>Configuration Keys</span>
                      <span>Overridable</span>
                    </div>
                    {selectedTemplate.keys.map((k, idx) => (
                      <div key={idx} className="p-3 rounded-lg border border-slate-100 bg-slate-50 flex items-center justify-between group hover:border-indigo-200 transition-colors">
                        <div>
                          <p className="font-mono text-sm font-bold text-slate-800">{k.key}</p>
                          <p className="text-xs text-slate-500 mt-1">Default: <span className="font-mono bg-white px-1 border border-slate-200 rounded">{k.default}</span></p>
                        </div>
                        {k.overridable ? (
                          <Zap size={14} className="text-amber-500" />
                        ) : (
                          <Lock size={14} className="text-slate-300" />
                        )}
                      </div>
                    ))}
                    <button className="w-full py-2 border-2 border-dashed border-slate-200 text-slate-400 rounded-lg text-xs font-bold hover:border-indigo-300 hover:text-indigo-500 transition-all flex items-center justify-center gap-2">
                      + Add Key to Definition
                    </button>
                  </div>
                )}

                {activeTab === 'usage' && (
                  <div className="space-y-6">
                    <div className="p-4 bg-blue-50 border border-blue-100 rounded-xl">
                      <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-100 rounded-lg text-blue-600">
                          <Share2 size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-bold text-blue-900">Widely Used SSOT</p>
                          <p className="text-xs text-blue-700">This module serves as the primary source of truth for {selectedTemplate.usedBy} core projects.</p>
                        </div>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Linked Projects</h4>
                      <div className="space-y-2">
                        {selectedTemplate.projects.map((project, i) => (
                          <div key={i} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:bg-slate-50">
                            <span className="text-sm font-semibold text-slate-700">{project}</span>
                            <Badge variant="neutral">Active Link</Badge>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'impact' && (
                  <div className="space-y-6">
                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl">
                      <div className="flex items-center gap-3">
                        <AlertTriangle className="text-amber-600" size={20} />
                        <p className="text-xs text-amber-800 leading-relaxed font-medium">
                          Changes to this template will trigger a <span className="font-bold">Mass Deployment Review</span> across {selectedTemplate.usedBy} projects.
                        </p>
                      </div>
                    </div>

                    <div>
                      <h4 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">Override Hotspots</h4>
                      <div className="space-y-3">
                        {selectedTemplate.keys.filter(k => k.overridable).map((k, idx) => (
                          <div key={idx} className="space-y-2">
                            <div className="flex justify-between text-xs font-bold text-slate-700 px-1">
                              <span>{k.key}</span>
                              <span className="text-indigo-600">{k.overriddenIn} overridden</span>
                            </div>
                            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                              <motion.div 
                                initial={{ width: 0 }}
                                animate={{ width: k.overriddenIn }}
                                transition={{ duration: 1 }}
                                className="h-full bg-indigo-500" 
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="pt-4 space-y-2">
                      <button className="w-full py-2.5 bg-rose-50 text-rose-600 border border-rose-100 rounded-lg text-xs font-bold hover:bg-rose-100 transition-colors flex items-center justify-center gap-2">
                        <Ban size={14} /> Disable Template Globally
                      </button>
                      <button className="w-full py-2.5 bg-slate-900 text-white rounded-lg text-xs font-bold hover:bg-slate-800 transition-colors flex items-center justify-center gap-2">
                        <Activity size={14} /> View Detailed Change Impact
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

const ConfigsList = ({ onRowClick }) => {
  const [selectedRow, setSelectedRow] = useState(null);

  const configs = [
    { key: 'DB_HOST', value: 'db-prod-cluster-01.internal', source: 'Shared Template', layer: 'Template', usage: '24 Projects', status: 'Production', secret: false },
    { key: 'DB_TIMEOUT', value: '45s', source: 'Site Override', layer: 'Site', usage: 'US-West-1', status: 'Override', secret: false },
    { key: 'FEATURE_FLAG_GEN_AI', value: 'true', source: 'Env Override', layer: 'Env', usage: 'Staging', status: 'Draft', secret: false },
    { key: 'LOG_LEVEL', value: 'DEBUG', source: 'Project Default', layer: 'Project', usage: 'Core-API', status: 'Production', secret: false },
    { key: 'API_GATEWAY_KEY', value: '••••••••••••', source: 'Vault', layer: 'Env', usage: 'Prod-Global', status: 'Secret', secret: true },
    { key: 'MENU_ITEMS_JSON', value: '[{"id":1, "name":"Home"}]', source: 'Shared Template', layer: 'Template', usage: 'Global', status: 'Production', secret: false },
  ];

  return (
    <div className="relative h-full">
      <SectionHeader 
        title="Configurations" 
        description="Global registry of all project, site, and environment configurations."
        actions={
          <>
            <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2">
              <CheckCircle2 size={16} /> Create Config
            </button>
          </>
        }
      />

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[200px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input 
            type="text" 
            placeholder="Search keys, values, or sources..." 
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex gap-2">
          <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
            <Filter size={14} /> Layers
          </button>
          <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
            <Database size={14} /> Sources
          </button>
          <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2 text-rose-600 border-rose-100">
            <Lock size={14} /> Secrets Only
          </button>
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Key</th>
              <th className="px-5 py-4 font-semibold">Effective Value</th>
              <th className="px-5 py-4 font-semibold">Source</th>
              <th className="px-5 py-4 font-semibold">Layer</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {configs.map((config, i) => (
              <tr 
                key={i} 
                onClick={() => {
                  if (config.key === 'DB_TIMEOUT') onRowClick();
                  else setSelectedRow(config);
                }}
                className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${selectedRow?.key === config.key ? 'bg-indigo-50' : ''}`}
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-slate-900">{config.key}</span>
                    {config.secret && <Lock size={12} className="text-slate-400" />}
                  </div>
                </td>
                <td className="px-5 py-4 text-slate-600 truncate max-w-[200px] font-mono text-xs">
                  {config.value}
                </td>
                <td className="px-5 py-4">
                  <span className="text-slate-500 text-xs flex items-center gap-1">
                    <Layers size={12} /> {config.source}
                  </span>
                </td>
                <td className="px-5 py-4">
                  <Badge variant={config.layer === 'Template' ? 'blue' : config.layer === 'Project' ? 'neutral' : 'purple'}>
                    {config.layer}
                  </Badge>
                </td>
                <td className="px-5 py-4">
                  <Badge variant={config.status === 'Production' ? 'green' : config.status === 'Override' ? 'orange' : config.status === 'Secret' ? 'red' : 'neutral'}>
                    {config.status}
                  </Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-400 inline-block" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      {/* Right Detail Panel Overlay */}
      <AnimatePresence>
        {selectedRow && (
          <>
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setSelectedRow(null)}
              className="absolute inset-0 bg-slate-900/5 backdrop-blur-[1px] z-10"
            />
            <motion.div 
              initial={{ x: '100%' }}
              animate={{ x: 0 }}
              exit={{ x: '100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
              className="absolute right-0 top-0 bottom-0 w-96 bg-white shadow-2xl border-l border-slate-200 z-20 overflow-y-auto"
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h3 className="font-bold text-lg text-slate-900">Config Details</h3>
                  <button onClick={() => setSelectedRow(null)} className="p-1 hover:bg-slate-100 rounded-md">
                    <X size={20} className="text-slate-500" />
                  </button>
                </div>
                
                <div className="space-y-6">
                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Key Name</label>
                    <p className="font-mono text-md font-bold text-slate-900 bg-slate-50 p-2 rounded border border-slate-200">{selectedRow.key}</p>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Effective Value</label>
                    <p className="font-mono text-sm text-slate-700 bg-slate-50 p-2 rounded border border-slate-200 break-all">{selectedRow.value}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Source</label>
                      <p className="text-sm text-slate-700 font-medium">{selectedRow.source}</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Layer</label>
                      <p className="text-sm text-slate-700 font-medium">{selectedRow.layer}</p>
                    </div>
                  </div>

                  <hr className="border-slate-100" />

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">Heritage Path</label>
                    <div className="space-y-3">
                      {[
                        { name: 'DB Base Template', val: '60s', active: false },
                        { name: 'Project Alpha', val: '60s', active: false },
                        { name: 'Site US-West-1', val: selectedRow.value, active: true },
                      ].map((step, idx) => (
                        <div key={idx} className="flex items-center gap-3">
                          <div className="flex flex-col items-center">
                            <div className={`w-2 h-2 rounded-full ${step.active ? 'bg-indigo-500 ring-4 ring-indigo-100' : 'bg-slate-300'}`} />
                            {idx < 2 && <div className="w-0.5 h-6 bg-slate-200" />}
                          </div>
                          <div className="flex-1">
                            <p className={`text-xs font-medium ${step.active ? 'text-indigo-600' : 'text-slate-500'}`}>{step.name}</p>
                            <p className="text-[10px] text-slate-400 font-mono">{step.val}</p>
                          </div>
                          {step.active && <Badge variant="blue">Current</Badge>}
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-4 space-y-3">
                    <button className="w-full py-2.5 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors">
                      Edit Override
                    </button>
                    <button className="w-full py-2.5 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
                      View Audit Log
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

const SingleConfigDetail = () => {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <nav className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <span>Configurations</span>
            <ChevronRight size={12} />
            <span className="text-slate-600">DB_TIMEOUT</span>
          </nav>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl font-bold text-slate-900">DB_TIMEOUT</h1>
            <div className="flex gap-1.5">
              <Badge variant="blue">Shared</Badge>
              <Badge variant="green">Production</Badge>
              <Badge variant="orange">Override</Badge>
            </div>
          </div>
          <p className="text-sm text-slate-500 mt-2">Maximum time in seconds to wait for a database connection before failing.</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 border border-slate-200 bg-white rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 shadow-sm">
            Compare Versions
          </button>
          <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm">
            Create Change Request
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-6">
          <Card>
            <div className="border-b border-slate-100">
              <nav className="flex gap-8 px-6">
                {['Overview', 'Usage', 'History', 'Diff', 'Approval'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab.toLowerCase())}
                    className={`py-4 text-sm font-medium border-b-2 transition-colors ${
                      activeTab === tab.toLowerCase() 
                        ? 'border-indigo-600 text-indigo-600' 
                        : 'border-transparent text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </nav>
            </div>
            
            <div className="p-6">
              {activeTab === 'overview' && (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Effective Value</h4>
                      <div className="p-4 bg-slate-900 rounded-lg">
                        <span className="text-emerald-400 font-mono text-xl">45s</span>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Source of Truth</h4>
                      <div className="flex items-center gap-3 p-3 border border-indigo-100 bg-indigo-50/50 rounded-lg">
                        <div className="p-2 bg-indigo-100 rounded text-indigo-600">
                          <Layers size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">Site-Specific Override</p>
                          <p className="text-xs text-indigo-600">Site: US-West-12</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Inheritance Lineage</h4>
                    <div className="relative flex items-center justify-between py-4 max-w-2xl mx-auto">
                      {/* Connector Line */}
                      <div className="absolute left-0 right-0 h-0.5 bg-slate-100 top-1/2 -translate-y-1/2" />
                      
                      {[
                        { label: 'Template', name: 'DB Base', val: '30s', color: 'bg-slate-100 text-slate-500' },
                        { label: 'Project', name: 'Admin UI', val: '30s', color: 'bg-slate-100 text-slate-500' },
                        { label: 'Site', name: 'US-West', val: '45s', color: 'bg-indigo-600 text-white ring-4 ring-indigo-100' },
                        { label: 'Result', name: 'Effective', val: '45s', color: 'bg-emerald-600 text-white ring-4 ring-emerald-50' },
                      ].map((step, idx) => (
                        <div key={idx} className="relative z-10 flex flex-col items-center">
                          <div className={`w-10 h-10 rounded-full flex items-center justify-center font-bold text-xs ${step.color}`}>
                            {idx === 3 ? <CheckCircle2 size={16} /> : idx + 1}
                          </div>
                          <div className="mt-4 text-center">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">{step.label}</p>
                            <p className="text-xs font-bold text-slate-900">{step.name}</p>
                            <p className="text-xs font-mono text-indigo-600 mt-1">{step.val}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {activeTab === 'diff' && (
                <div className="rounded-lg border border-slate-200 overflow-hidden font-mono text-xs">
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-slate-400 flex justify-between">
                    <span>Comparing Version 8 to Version 9</span>
                    <span>2 changes</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    <div className="flex bg-rose-50/50">
                      <div className="w-12 bg-rose-100/50 px-2 py-2 text-rose-400 border-r border-rose-100 text-right">- 4</div>
                      <div className="px-4 py-2 text-slate-600">DB_TIMEOUT: <span className="line-through">30s</span></div>
                    </div>
                    <div className="flex bg-emerald-50/50">
                      <div className="w-12 bg-emerald-100/50 px-2 py-2 text-emerald-400 border-r border-emerald-100 text-right">+ 4</div>
                      <div className="px-4 py-2 text-slate-900 font-bold">DB_TIMEOUT: 45s</div>
                    </div>
                    <div className="flex">
                      <div className="w-12 bg-slate-50 px-2 py-2 text-slate-300 border-r border-slate-100 text-right">5</div>
                      <div className="px-4 py-2 text-slate-500">DB_HOST: db.internal</div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-4">Metadata</h4>
            <div className="space-y-4">
              {[
                { label: 'Last Modified', value: '2 hours ago', icon: Clock },
                { label: 'Modified By', value: 'alex_devops', icon: Users },
                { label: 'Environment', value: 'Production', icon: Layers },
                { label: 'Shared Link', value: 'cm-platform.io/config/82', icon: ExternalLink },
              ].map((row, i) => (
                <div key={i} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500 text-xs">
                    <row.icon size={14} />
                    <span>{row.label}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-900">{row.value}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 bg-amber-50/50 border-amber-200">
            <div className="flex gap-3">
              <div className="p-2 bg-amber-100 rounded-lg text-amber-600 h-fit">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900">Pending Change</h4>
                <p className="text-xs text-amber-700 mt-1">There is an unapproved change for this key in the Staging environment waiting for review.</p>
                <button className="text-xs font-bold text-amber-800 mt-3 hover:underline flex items-center gap-1">
                  Review CR-892 <ArrowRight size={12} />
                </button>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

const ApprovalPage = ({ onApprove }) => (
  <div className="space-y-6 max-w-6xl mx-auto">
    <div className="flex items-center justify-between">
      <div className="flex items-center gap-4">
        <div className="p-3 bg-amber-100 text-amber-600 rounded-xl">
          <ShieldCheck size={28} />
        </div>
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400 mb-0.5">
            <span className="font-mono">CR-892</span>
            <span>•</span>
            <span>Submitted 4h ago by alex_devops</span>
          </div>
          <h1 className="text-2xl font-bold text-slate-900">Review: Bump DB Timeout - US-West</h1>
        </div>
      </div>
      <Badge variant="orange">Pending Approval</Badge>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
      <div className="lg:col-span-3 space-y-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900">Impact Analysis</h3>
            <Badge variant="red">High Risk</Badge>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-6">
            {[
              { label: 'Affected Projects', val: '4', icon: FolderTree },
              { label: 'Affected Sites', val: '12', icon: Database },
              { label: 'Affected Envs', val: '3', icon: Layers },
            ].map((stat, i) => (
              <div key={i} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
                <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
                  <stat.icon size={14} /> {stat.label}
                </div>
                <p className="text-xl font-bold text-slate-900">{stat.val}</p>
              </div>
            ))}
          </div>
          <div className="p-4 rounded-lg bg-rose-50 border border-rose-100 flex gap-3">
            <AlertTriangle className="text-rose-500 shrink-0" size={20} />
            <div>
              <p className="text-sm font-bold text-rose-900 underline">Production Impact Detected</p>
              <p className="text-xs text-rose-700 mt-1">
                This change affects the <span className="font-bold">Shared DB Template</span>. 
                Any errors here will propagate to all 24 projects inheriting from this template.
              </p>
            </div>
          </div>
        </Card>

        <Card className="overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-bold text-slate-900 text-sm">Configuration Diff</h3>
            <div className="flex gap-2">
              <span className="text-[10px] text-emerald-600 font-bold px-1.5 py-0.5 bg-emerald-50 rounded">+ 1 addition</span>
              <span className="text-[10px] text-rose-600 font-bold px-1.5 py-0.5 bg-rose-50 rounded">- 1 deletion</span>
            </div>
          </div>
          <div className="p-0 font-mono text-xs">
            <div className="flex bg-rose-50/50 border-b border-rose-100">
              <div className="w-12 bg-rose-100/50 px-2 py-3 text-rose-400 border-r border-rose-100 text-right">32</div>
              <div className="flex-1 px-4 py-3 text-slate-500 strike">DB_TIMEOUT: <span className="line-through">30s</span></div>
              <div className="px-4 py-3 text-rose-400 italic">old value</div>
            </div>
            <div className="flex bg-emerald-50/50">
              <div className="w-12 bg-emerald-100/50 px-2 py-3 text-emerald-400 border-r border-emerald-100 text-right">32</div>
              <div className="flex-1 px-4 py-3 text-slate-900 font-bold">DB_TIMEOUT: 45s</div>
              <div className="px-4 py-3 text-emerald-500 italic">new value</div>
            </div>
          </div>
        </Card>
      </div>

      <div className="space-y-6">
        <Card className="p-5 flex flex-col gap-4">
          <h3 className="font-bold text-slate-900 text-sm">Approval Control</h3>
          <div className="space-y-2">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Your Comment</label>
            <textarea 
              placeholder="Explain your decision..." 
              className="w-full p-3 rounded-lg border border-slate-200 text-sm h-24 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
          </div>
          <div className="flex flex-col gap-2 pt-2">
            <button 
              onClick={onApprove}
              className="w-full py-3 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 shadow-md transition-all active:scale-95 flex items-center justify-center gap-2"
            >
              <CheckCircle2 size={18} /> Approve to Production
            </button>
            <button className="w-full py-3 bg-white border border-rose-200 text-rose-600 rounded-lg text-sm font-bold hover:bg-rose-50 transition-colors">
              Reject Request
            </button>
          </div>
          <p className="text-[10px] text-center text-slate-400">
            Approved changes will be applied instantly to the shared registry.
          </p>
        </Card>

        <Card className="p-5">
          <h3 className="font-bold text-slate-900 text-sm mb-4">Required Roles</h3>
          <div className="space-y-4">
            {[
              { role: 'Platform Admin', status: 'Approved', user: 'sarah_arch' },
              { role: 'Release Manager', status: 'Pending', user: 'You' },
              { role: 'SecOps', status: 'Not Required', user: null },
            ].map((r, i) => (
              <div key={i} className="flex items-center justify-between">
                <div>
                  <p className="text-xs font-bold text-slate-700">{r.role}</p>
                  <p className="text-[10px] text-slate-400">{r.user || 'None assigned'}</p>
                </div>
                <Badge variant={r.status === 'Approved' ? 'green' : r.status === 'Pending' ? 'orange' : 'neutral'}>
                  {r.status}
                </Badge>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  </div>
);

const ExportPage = () => {
  const [format, setFormat] = useState('YAML');
  
  return (
    <div className="h-full flex flex-col">
      <SectionHeader title="Export Configuration" description="Generate deployment-ready configuration files." />
      
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 min-h-0">
        <div className="lg:col-span-2 space-y-6 overflow-y-auto pr-2">
          <Card className="p-5 space-y-6">
            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">1. Selection Context</label>
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500">Project</span>
                    <select className="w-full p-2 rounded border border-slate-200 text-sm">
                      <option>Core API</option>
                      <option>Admin UI</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500">Site</span>
                    <select className="w-full p-2 rounded border border-slate-200 text-sm">
                      <option>Global</option>
                      <option>US-West-1</option>
                    </select>
                  </div>
                </div>
                <div className="space-y-1">
                  <span className="text-xs text-slate-500">Environment</span>
                  <select className="w-full p-2 rounded border border-slate-200 text-sm font-bold text-indigo-600">
                    <option>Production</option>
                    <option>Staging</option>
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">2. Output Format</label>
              <div className="grid grid-cols-3 gap-2">
                {['YAML', 'Properties', 'Env'].map(f => (
                  <button 
                    key={f}
                    onClick={() => setFormat(f)}
                    className={`py-2 text-xs font-bold rounded-lg border transition-all ${
                      format === f 
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' 
                        : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">3. Version Control</label>
              <select className="w-full p-2 rounded border border-slate-200 text-sm">
                <option>Latest (v1.4.2)</option>
                <option>v1.4.1 (Stable)</option>
                <option>v1.3.0</option>
              </select>
            </div>

            <div className="pt-4 flex gap-2">
              <button className="flex-1 py-3 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 shadow-md flex items-center justify-center gap-2">
                <Download size={18} /> Export File
              </button>
              <button className="p-3 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50">
                <Copy size={18} />
              </button>
            </div>
          </Card>

          <Card className="p-4 bg-slate-50 border-slate-200">
            <h4 className="text-xs font-bold text-slate-900 mb-3 flex items-center gap-2">
              <Info size={14} className="text-indigo-500" /> Resolution Summary
            </h4>
            <div className="space-y-2">
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Total Keys</span>
                <span className="font-bold text-slate-700">142</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Overrides Applied</span>
                <span className="font-bold text-amber-600">8</span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-slate-500">Secrets Masked</span>
                <span className="font-bold text-rose-500">3</span>
              </div>
            </div>
          </Card>
        </div>

        <Card className="lg:col-span-3 flex flex-col bg-slate-900 overflow-hidden">
          <div className="px-4 py-2 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
            <div className="flex gap-1.5">
              <div className="w-2.5 h-2.5 rounded-full bg-rose-500/50" />
              <div className="w-2.5 h-2.5 rounded-full bg-amber-500/50" />
              <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/50" />
            </div>
            <span className="text-[10px] text-slate-400 font-mono">config_prod_us-west.yaml</span>
          </div>
          <div className="p-6 font-mono text-sm overflow-y-auto flex-1 custom-scrollbar">
            <pre className="text-indigo-300">
              <span className="text-slate-500"># Multi-Project Configuration Export</span><br/>
              <span className="text-slate-500"># Generated at: 2023-10-27 10:24 AM</span><br/>
              <span className="text-slate-500"># Project: Core API | Site: US-West | Env: Prod</span><br/><br/>
              <span className="text-emerald-400">version:</span> "1.4.2"<br/>
              <span className="text-emerald-400">database:</span><br/>
              &nbsp;&nbsp;<span className="text-emerald-400">host:</span> "db-prod-cluster-01.internal"<br/>
              &nbsp;&nbsp;<span className="text-emerald-400">port:</span> 5432<br/>
              &nbsp;&nbsp;<span className="text-emerald-400">timeout:</span> 45 <span className="text-slate-500"># Overridden from Shared</span><br/>
              &nbsp;&nbsp;<span className="text-emerald-400">pool_size:</span> 100<br/>
              <span className="text-emerald-400">cache:</span><br/>
              &nbsp;&nbsp;<span className="text-emerald-400">provider:</span> "redis"<br/>
              &nbsp;&nbsp;<span className="text-emerald-400">nodes:</span><br/>
              &nbsp;&nbsp;&nbsp;&nbsp;- "redis-01.us-west.local"<br/>
              &nbsp;&nbsp;&nbsp;&nbsp;- "redis-02.us-west.local"<br/>
              <span className="text-emerald-400">security:</span><br/>
              &nbsp;&nbsp;<span className="text-emerald-400">api_key:</span> <span className="text-rose-400">"********************"</span><br/>
              &nbsp;&nbsp;<span className="text-emerald-400">ssl_enabled:</span> true<br/>
              <span className="text-emerald-400">features:</span><br/>
              &nbsp;&nbsp;<span className="text-emerald-400">experimental_search:</span> false<br/>
              &nbsp;&nbsp;<span className="text-emerald-400">v2_header:</span> true
            </pre>
          </div>
        </Card>
      </div>
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [activePage, setActivePage] = useState('Dashboard');
  const [notification, setNotification] = useState(null);

  const pages = [
    { name: 'Dashboard', icon: LayoutDashboard },
    { name: 'Configurations', icon: Settings2 },
    { name: 'Templates', icon: Copy },
    { name: 'Projects', icon: FolderTree },
    { name: 'Change Requests', icon: GitPullRequest },
    { name: 'Approvals', icon: ShieldCheck },
    { name: 'Versions', icon: History },
    { name: 'Exports', icon: Download },
    { name: 'Admin', icon: Users },
  ];

  const handleApprove = () => {
    setNotification('Configuration approved successfully. Propagating to 24 sites...');
    setTimeout(() => {
      setActivePage('Configurations');
      setNotification(null);
    }, 2000);
  };

  return (
    <div className="flex h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 border-r border-slate-200 flex flex-col flex-shrink-0">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-200">
              <Layers size={20} />
            </div>
            <span className="font-bold text-lg tracking-tight">MCMP <span className="text-xs font-normal text-slate-400 ml-1">v1.4</span></span>
          </div>
          
          <nav className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2 block">Menu</label>
            {pages.map((page) => (
              <SidebarItem 
                key={page.name}
                icon={page.icon}
                label={page.name}
                active={activePage === page.name}
                onClick={() => setActivePage(page.name)}
              />
            ))}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-slate-100">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">
              AD
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">alex_devops</p>
              <p className="text-[10px] text-slate-400 truncate">Release Manager</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50/30">
        {/* Top Header */}
        <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-md flex items-center justify-between px-8 sticky top-0 z-10">
          <div className="flex items-center gap-4 flex-1">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 min-w-[200px]">
              <span className="text-xs font-bold text-slate-400 uppercase">Project:</span>
              <span className="text-sm font-semibold text-slate-700">Core API</span>
              <MoreHorizontal size={14} className="ml-auto text-slate-400" />
            </div>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 min-w-[140px]">
              <span className="text-xs font-bold text-slate-400 uppercase">Site:</span>
              <span className="text-sm font-semibold text-slate-700">US-West</span>
            </div>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 min-w-[140px]">
              <span className="text-xs font-bold text-slate-400 uppercase">Env:</span>
              <span className="text-sm font-semibold text-indigo-600">Prod</span>
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Bell size={20} className="text-slate-400 hover:text-slate-600 cursor-pointer" />
              <div className="absolute top-0 right-0 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
            </div>
            <div className="h-8 w-px bg-slate-200 mx-1" />
            <div className="flex items-center gap-2 text-slate-400 hover:text-slate-600 cursor-pointer">
              <Search size={20} />
            </div>
          </div>
        </header>

        {/* Page Content */}
        <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div
              key={activePage}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.2 }}
              className="h-full"
            >
              {activePage === 'Dashboard' && <Dashboard />}
              {activePage === 'Configurations' && <ConfigsList onRowClick={() => setActivePage('Detail')} />}
              {activePage === 'Detail' && <SingleConfigDetail />}
              {activePage === 'Templates' && <TemplatesPage />}
              {activePage === 'Approvals' && <ApprovalPage onApprove={handleApprove} />}
              {activePage === 'Exports' && <ExportPage />}
              
              {/* Fallback for other pages in prototype */}
              {!['Dashboard', 'Configurations', 'Detail', 'Approvals', 'Exports', 'Templates'].includes(activePage) && (
                <div className="flex flex-col items-center justify-center h-full text-center space-y-4">
                  <div className="p-6 rounded-3xl bg-slate-100 text-slate-400">
                    <FileCode size={64} />
                  </div>
                  <h2 className="text-xl font-bold text-slate-900">{activePage} Screen</h2>
                  <p className="text-slate-500 max-w-sm">
                    The {activePage} module is currently being optimized for high-fidelity rendering. Checkout Configurations or Approvals to see the core features.
                  </p>
                  <button 
                    onClick={() => setActivePage('Dashboard')}
                    className="px-6 py-2 bg-slate-900 text-white rounded-lg font-medium hover:bg-slate-800 transition-colors"
                  >
                    Return to Dashboard
                  </button>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Notification Overlay */}
        <AnimatePresence>
          {notification && (
            <motion.div
              initial={{ y: 100, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 100, opacity: 0 }}
              className="absolute bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-4 bg-slate-900 text-white rounded-2xl shadow-2xl"
            >
              <div className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center">
                <CheckCircle2 size={16} />
              </div>
              <p className="text-sm font-medium pr-4">{notification}</p>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      <style dangerouslySetInnerHTML={{ __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
        }
        .custom-scrollbar::-webkit-scrollbar-track {
          background: transparent;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb {
          background: #e2e8f0;
          border-radius: 10px;
        }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover {
          background: #cbd5e1;
        }
      `}} />
    </div>
  );
}