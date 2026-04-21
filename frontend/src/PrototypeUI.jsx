import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Ban,
  Bell,
  Box,
  CheckCircle2,
  ChevronRight,
  Clock,
  Copy,
  CopyPlus,
  Database,
  Download,
  ExternalLink,
  Eye,
  FileCode,
  Filter,
  FolderTree,
  GitPullRequest,
  History,
  Info,
  Layers,
  LayoutDashboard,
  Lock,
  MoreHorizontal,
  Search,
  Settings2,
  Share2,
  ShieldCheck,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { AnimatePresence, motion } from 'framer-motion';

const configRows = [
  {
    key: 'DB_HOST',
    description: 'Primary PostgreSQL endpoint used by the Core API write path.',
    effectiveValue: 'db-prod-cluster-01.internal',
    rawValue: 'db-shared.internal',
    source: 'Shared Template',
    sourceOfTruth: 'Template "DB Base Module"',
    inheritedFrom: 'Platform Shared Template',
    overriddenAt: 'None',
    layer: 'Template',
    template: 'DB Base Module',
    usedBy: '24 projects / 63 envs',
    status: 'Production',
    badges: ['Shared', 'Template', 'Production'],
    lastModifiedBy: 'sarah_arch',
    lastModifiedTime: '2h ago',
    lineage: [
      { label: 'Template', name: 'DB Base Module', value: 'db-shared.internal' },
      { label: 'Project Default', name: 'Core API', value: 'db-shared.internal' },
      { label: 'Site Override', name: 'None', value: 'No override' },
      { label: 'Effective Value', name: 'Production', value: 'db-prod-cluster-01.internal' },
    ],
  },
  {
    key: 'DB_TIMEOUT',
    description: 'Maximum wait time before a database connection attempt fails.',
    effectiveValue: '45s',
    rawValue: '30s',
    source: 'Site Override',
    sourceOfTruth: 'US-West site override',
    inheritedFrom: 'Project Default "Core API"',
    overriddenAt: 'Site: US-West / Env: Production',
    layer: 'Site',
    template: 'DB Base Module',
    usedBy: '4 projects / 12 sites / 3 envs',
    status: 'Pending',
    badges: ['Shared', 'Site Override', 'Production', 'Pending'],
    lastModifiedBy: 'alex_devops',
    lastModifiedTime: '4h ago',
    lineage: [
      { label: 'Shared Template', name: 'DB Base Module', value: '30s' },
      { label: 'Project Default', name: 'Core API', value: '30s' },
      { label: 'Site Override', name: 'US-West-12', value: '45s' },
      { label: 'Effective Value', name: 'Production', value: '45s' },
    ],
  },
  {
    key: 'FEATURE_FLAG_X',
    description: 'Enable the new release gating experience for staging environments.',
    effectiveValue: 'true',
    rawValue: 'false',
    source: 'Environment Override',
    sourceOfTruth: 'Staging environment override',
    inheritedFrom: 'Project Default "Admin UI"',
    overriddenAt: 'Environment: Staging',
    layer: 'Environment',
    template: 'Release Controls',
    usedBy: '1 project / 1 env',
    status: 'Approved',
    badges: ['Environment Override', 'Approved'],
    lastModifiedBy: 'maria_release',
    lastModifiedTime: '1d ago',
    lineage: [
      { label: 'Template', name: 'Release Controls', value: 'false' },
      { label: 'Project Default', name: 'Admin UI', value: 'false' },
      { label: 'Environment Override', name: 'Staging', value: 'true' },
      { label: 'Effective Value', name: 'Staging', value: 'true' },
    ],
  },
  {
    key: 'LOG_LEVEL',
    description: 'Application log verbosity for request and background worker events.',
    effectiveValue: 'INFO',
    rawValue: 'INFO',
    source: 'Project Default',
    sourceOfTruth: 'Project defaults registry',
    inheritedFrom: 'Template "Observability Standard"',
    overriddenAt: 'None',
    layer: 'Project',
    template: 'Observability Standard',
    usedBy: '3 projects / 8 envs',
    status: 'Production',
    badges: ['Project Default', 'Production'],
    lastModifiedBy: 'nina_platform',
    lastModifiedTime: '6h ago',
    lineage: [
      { label: 'Template', name: 'Observability Standard', value: 'INFO' },
      { label: 'Project Default', name: 'Core API', value: 'INFO' },
      { label: 'Site Override', name: 'None', value: 'No override' },
      { label: 'Effective Value', name: 'Production', value: 'INFO' },
    ],
  },
  {
    key: 'API_GATEWAY_KEY',
    description: 'Masked secret for outbound partner gateway authentication.',
    effectiveValue: '••••••••••••••••',
    rawValue: 'vault://prod/api-gateway-key',
    source: 'Secret Store',
    sourceOfTruth: 'Vault secret reference',
    inheritedFrom: 'Environment secrets set',
    overriddenAt: 'Environment: Production',
    layer: 'Environment',
    template: 'Secret Bundle',
    usedBy: '2 projects / 2 envs',
    status: 'Production',
    badges: ['Secret', 'Environment Override', 'Production'],
    lastModifiedBy: 'secops_bot',
    lastModifiedTime: '30m ago',
    lineage: [
      { label: 'Secret Bundle', name: 'Gateway Secrets', value: 'vault reference' },
      { label: 'Project Default', name: 'Core API', value: 'vault reference' },
      { label: 'Environment Override', name: 'Production', value: 'masked secret' },
      { label: 'Effective Value', name: 'Production', value: '••••••••••••••••' },
    ],
  },
];

const templateRows = [
  {
    id: 'TPL-101',
    name: 'DB Base Module',
    description: 'Standard PostgreSQL connection, SSL, pooling, and timeout defaults.',
    keysCount: 14,
    usedBy: 24,
    updatedAt: '2h ago',
    status: 'In Use',
    overridable: 6,
    keys: [
      { key: 'DB_HOST', defaultValue: 'db-shared.internal', overridable: false },
      { key: 'DB_TIMEOUT', defaultValue: '30s', overridable: true },
      { key: 'DB_POOL_SIZE', defaultValue: '100', overridable: true },
      { key: 'DB_SSL_MODE', defaultValue: 'require', overridable: false },
    ],
    projects: ['Core API', 'Auth Service', 'Inventory API', 'Billing API'],
  },
  {
    id: 'TPL-221',
    name: 'Observability Standard',
    description: 'Default logging, tracing, and metrics endpoints for backend services.',
    keysCount: 9,
    usedBy: 18,
    updatedAt: '1d ago',
    status: 'Shared Template',
    overridable: 3,
    keys: [
      { key: 'LOG_LEVEL', defaultValue: 'INFO', overridable: true },
      { key: 'OTEL_EXPORTER', defaultValue: 'grpc', overridable: false },
      { key: 'TRACE_SAMPLE_RATE', defaultValue: '0.2', overridable: true },
    ],
    projects: ['Core API', 'Admin UI', 'Fulfillment', 'Ops Tooling'],
  },
  {
    id: 'TPL-330',
    name: 'Release Controls',
    description: 'Feature-flag and rollout control settings used by release managers.',
    keysCount: 7,
    usedBy: 9,
    updatedAt: '3h ago',
    status: 'Production-related',
    overridable: 5,
    keys: [
      { key: 'FEATURE_FLAG_X', defaultValue: 'false', overridable: true },
      { key: 'SAFE_DEPLOY_WINDOW', defaultValue: '22:00-04:00', overridable: true },
      { key: 'AUTO_ROLLBACK', defaultValue: 'true', overridable: false },
    ],
    projects: ['Admin UI', 'Release Console', 'Control Plane'],
  },
];

const projectRows = [
  {
    name: 'Core API',
    owner: 'Backend Platform',
    sites: ['Global', 'US-West-12', 'EU-Central-2'],
    environments: ['Development', 'Staging', 'Production'],
    templates: ['DB Base Module', 'Observability Standard', 'Secret Bundle'],
    overrides: ['DB_TIMEOUT', 'DB_HOST', 'API_GATEWAY_KEY'],
    summary: '142 effective keys / 8 active overrides / 3 pending approvals',
  },
  {
    name: 'Admin UI',
    owner: 'Release Engineering',
    sites: ['Global', 'US-West-1'],
    environments: ['Staging', 'Production'],
    templates: ['Release Controls', 'Observability Standard'],
    overrides: ['FEATURE_FLAG_X', 'LOG_LEVEL'],
    summary: '87 effective keys / 2 active overrides / 1 pending approval',
  },
  {
    name: 'Inventory API',
    owner: 'Supply Systems',
    sites: ['APAC-1', 'US-East-2'],
    environments: ['Staging', 'Production'],
    templates: ['DB Base Module', 'Observability Standard'],
    overrides: ['DB_POOL_SIZE'],
    summary: '96 effective keys / 1 active override / 0 pending approvals',
  },
];

const changeRequestRows = [
  {
    id: 'CR-892',
    title: 'Bump DB Timeout - US-West',
    scope: 'Core API / US-West-12 / Production',
    submittedBy: 'alex_devops',
    risk: 'High Risk',
    status: 'Pending',
    linkedConfigs: ['DB_TIMEOUT', 'DB_HOST'],
    approvers: ['sarah_arch', 'release_mgr'],
    summary: 'Increase timeout and reroute host to reduce failovers during peak traffic.',
  },
  {
    id: 'CR-891',
    title: 'Rotate API Gateway Key',
    scope: 'Core API / Global / Production',
    submittedBy: 'secops_bot',
    risk: 'Medium',
    status: 'Approved',
    linkedConfigs: ['API_GATEWAY_KEY'],
    approvers: ['secops_lead'],
    summary: 'Secret rotation for monthly gateway compliance cycle.',
  },
  {
    id: 'CR-890',
    title: 'Enable Feature Flag X in Staging',
    scope: 'Admin UI / Global / Staging',
    submittedBy: 'maria_release',
    risk: 'Low',
    status: 'Rejected',
    linkedConfigs: ['FEATURE_FLAG_X'],
    approvers: ['release_mgr'],
    summary: 'Requested staging enablement prior to load test window.',
  },
];

const auditRows = [
  {
    time: '2026-04-20 10:18',
    user: 'alex_devops',
    action: 'Submitted change request',
    target: 'DB_TIMEOUT',
    scope: 'Core API / US-West-12 / Prod',
    version: 'v1.4.9',
    related: 'CR-892',
    beforeAfter: '30s -> 45s',
    rollback: 'v1.4.8',
  },
  {
    time: '2026-04-20 09:42',
    user: 'secops_bot',
    action: 'Rotated secret reference',
    target: 'API_GATEWAY_KEY',
    scope: 'Core API / Global / Prod',
    version: 'v1.4.8',
    related: 'CR-891',
    beforeAfter: 'vault://key-2026-03 -> vault://key-2026-04',
    rollback: 'v1.4.7',
  },
  {
    time: '2026-04-19 18:06',
    user: 'nina_platform',
    action: 'Updated template default',
    target: 'LOG_LEVEL',
    scope: 'Observability Standard',
    version: 'v1.4.7',
    related: 'None',
    beforeAfter: 'DEBUG -> INFO',
    rollback: 'v1.4.6',
  },
];

const adminUsers = [
  { name: 'alex_devops', role: 'Writer', scope: 'Core API / US-West-12 / Production', secrets: 'Masked', audit: 'Enabled' },
  { name: 'sarah_arch', role: 'Approver', scope: 'All projects / Production', secrets: 'Masked', audit: 'Enabled' },
  { name: 'nina_platform', role: 'Admin', scope: 'Global', secrets: 'Full', audit: 'Enabled' },
  { name: 'maria_release', role: 'Reader', scope: 'Admin UI / Staging', secrets: 'Masked', audit: 'Enabled' },
];

const badgeVariant = (label) => {
  const normalized = label.toLowerCase();
  if (normalized.includes('high') || normalized.includes('rejected') || normalized.includes('secret')) return 'red';
  if (normalized.includes('pending') || normalized.includes('override') || normalized.includes('medium')) return 'orange';
  if (normalized.includes('approved') || normalized.includes('production') || normalized.includes('in use') || normalized.includes('success')) return 'green';
  if (normalized.includes('template') || normalized.includes('shared')) return 'blue';
  if (normalized.includes('environment')) return 'purple';
  if (normalized.includes('site')) return 'indigo';
  return 'neutral';
};

const Badge = ({ children, variant = 'neutral', className = '' }) => {
  const variants = {
    neutral: 'bg-slate-100 text-slate-600 border-slate-200',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    green: 'bg-emerald-50 text-emerald-700 border-emerald-100',
    orange: 'bg-amber-50 text-amber-700 border-amber-100',
    red: 'bg-rose-50 text-rose-700 border-rose-100',
    purple: 'bg-purple-50 text-purple-700 border-purple-100',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
  };

  return <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border uppercase tracking-wider ${variants[variant]} ${className}`}>{children}</span>;
};

const Card = ({ children, className = '' }) => <div className={`bg-white border border-slate-200 rounded-xl shadow-sm ${className}`}>{children}</div>;

const SidebarItem = ({ icon: Icon, label, active, onClick }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${active ? 'bg-indigo-50 text-indigo-700 font-medium' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'}`}
  >
    <Icon size={18} />
    {label}
  </button>
);

const SectionHeader = ({ title, description, actions }) => (
  <div className="flex items-center justify-between gap-4 mb-6">
    <div>
      <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">{title}</h1>
      {description ? <p className="text-sm text-slate-500 mt-1">{description}</p> : null}
    </div>
    <div className="flex gap-2 flex-wrap">{actions}</div>
  </div>
);

const FilterChip = ({ icon: Icon, label, value }) => (
  <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
    <Icon size={14} />
    <span>{label}</span>
    <span className="text-slate-400">{value}</span>
  </button>
);

const Dashboard = ({ onNavigate }) => (
  <div className="space-y-6">
    <SectionHeader title="Dashboard" description="Overview of platform health, approvals, and deployment-ready exports." />

    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
      {[
        { label: 'Pending Approvals', value: '12', icon: ShieldCheck, color: 'text-amber-600', trend: '3 high-risk requests' },
        { label: 'Shared Configs In Use', value: '842', icon: Copy, color: 'text-blue-600', trend: 'Across 24 projects' },
        { label: 'Recent Changes', value: '156', icon: GitPullRequest, color: 'text-emerald-600', trend: 'Last 24 hours' },
        { label: 'Failed Exports', value: '2', icon: AlertTriangle, color: 'text-rose-600', trend: 'Deployment blocking' },
      ].map((stat) => (
        <Card key={stat.label} className="p-5">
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

    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <Card className="xl:col-span-7 overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Recent Change Requests</h3>
          <button onClick={() => onNavigate('Change Requests')} className="text-xs text-indigo-600 font-medium hover:underline">
            View All
          </button>
        </div>
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left">
            <tr>
              <th className="px-5 py-3 font-medium">Request ID</th>
              <th className="px-5 py-3 font-medium">Title</th>
              <th className="px-5 py-3 font-medium">Scope</th>
              <th className="px-5 py-3 font-medium">Risk</th>
              <th className="px-5 py-3 font-medium">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-600">
            {changeRequestRows.map((row) => (
              <tr key={row.id} className="hover:bg-slate-50 cursor-pointer">
                <td className="px-5 py-3 font-mono text-xs">{row.id}</td>
                <td className="px-5 py-3 font-medium text-slate-900">{row.title}</td>
                <td className="px-5 py-3 text-xs">{row.scope}</td>
                <td className="px-5 py-3">
                  <Badge variant={badgeVariant(row.risk)}>{row.risk}</Badge>
                </td>
                <td className="px-5 py-3">
                  <Badge variant={badgeVariant(row.status)}>{row.status}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <Card className="xl:col-span-5">
        <div className="px-5 py-4 border-b border-slate-100">
          <h3 className="font-semibold text-slate-900">High-Risk Shared Config Changes</h3>
        </div>
        <div className="p-5 space-y-4">
          {[
            { name: 'DB_TIMEOUT', risk: 'High Risk', projects: 4, impact: 'Production inheritance changed' },
            { name: 'AUTH_SECRET_KEY', risk: 'High Risk', projects: 42, impact: 'Shared secret rotation pending' },
            { name: 'KAFKA_RETENTION_MS', risk: 'Medium', projects: 5, impact: 'Template default updated' },
          ].map((item) => (
            <div key={item.name} className="flex items-start justify-between p-3 rounded-lg border border-slate-100 bg-slate-50">
              <div>
                <p className="text-sm font-mono font-medium text-slate-800">{item.name}</p>
                <p className="text-xs text-slate-500 mt-0.5">{item.impact}</p>
                <p className="text-[11px] text-slate-400 mt-1">Used in {item.projects} projects</p>
              </div>
              <Badge variant={badgeVariant(item.risk)}>{item.risk}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>

    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Recent Approval Activity</h3>
          <button onClick={() => onNavigate('Approvals')} className="text-xs text-indigo-600 font-medium hover:underline">
            Open Reviewer Queue
          </button>
        </div>
        <div className="p-5 space-y-4">
          {[
            { title: 'CR-891 approved by secops_lead', time: '42m ago', tone: 'green' },
            { title: 'CR-892 awaiting Release Manager approval', time: '4h ago', tone: 'orange' },
            { title: 'CR-890 rejected after staging review', time: '1d ago', tone: 'red' },
          ].map((item) => (
            <div key={item.title} className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
              <div className="flex items-center gap-3">
                <div className={`w-2.5 h-2.5 rounded-full ${item.tone === 'green' ? 'bg-emerald-500' : item.tone === 'orange' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                <div>
                  <p className="text-sm font-medium text-slate-900">{item.title}</p>
                  <p className="text-xs text-slate-500">{item.time}</p>
                </div>
              </div>
              <ArrowRight size={14} className="text-slate-300" />
            </div>
          ))}
        </div>
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-semibold text-slate-900">Recent Export Activity</h3>
          <button onClick={() => onNavigate('Exports')} className="text-xs text-indigo-600 font-medium hover:underline">
            View Export Console
          </button>
        </div>
        <div className="p-5 space-y-4">
          {[
            { file: 'core-api-prod.yaml', scope: 'Core API / US-West / Prod', result: 'Success' },
            { file: 'inventory-staging.env', scope: 'Inventory API / APAC / Staging', result: 'Failed' },
            { file: 'admin-ui-prod.properties', scope: 'Admin UI / Global / Prod', result: 'Success' },
          ].map((item) => (
            <div key={item.file} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50">
              <div>
                <p className="text-sm font-mono text-slate-800">{item.file}</p>
                <p className="text-xs text-slate-500 mt-1">{item.scope}</p>
              </div>
              <Badge variant={badgeVariant(item.result)}>{item.result}</Badge>
            </div>
          ))}
        </div>
      </Card>
    </div>
  </div>
);

const TemplatesPage = () => {
  const [selectedTemplate, setSelectedTemplate] = useState(templateRows[0]);
  const [activeTab, setActiveTab] = useState('definition');

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Configuration Templates"
        description="Manage reusable SSOT modules that define standard config structures for projects."
        actions={
          <>
            <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2">
              <Box size={16} /> Create Template
            </button>
            <button className="px-4 py-2 border border-slate-200 bg-white rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
              <Activity size={16} /> View Impact
            </button>
          </>
        }
      />

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[280px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input type="text" placeholder="Search templates by name, owner, or included keys..." className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
        </div>
        <div className="flex gap-2 flex-wrap">
          <FilterChip icon={Zap} label="Overridable" value="Any" />
          <FilterChip icon={Share2} label="Usage" value="Highly Reused" />
          <FilterChip icon={Clock} label="Updated" value="Last 24h" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Template Name</th>
              <th className="px-5 py-4 font-semibold">Keys Count</th>
              <th className="px-5 py-4 font-semibold">Used By</th>
              <th className="px-5 py-4 font-semibold">Updated At</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {templateRows.map((template) => (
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
                      <p className="text-xs text-slate-500 truncate max-w-[320px]">{template.description}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-4 font-mono text-xs text-slate-600">{template.keysCount}</td>
                <td className="px-5 py-4 text-xs text-slate-600">{template.usedBy} projects</td>
                <td className="px-5 py-4 text-xs text-slate-500">{template.updatedAt}</td>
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
        {selectedTemplate ? (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedTemplate(null)} className="absolute inset-0 bg-slate-900/10 backdrop-blur-[2px] z-20" />
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="absolute right-0 top-0 bottom-0 w-[520px] bg-white shadow-2xl border-l border-slate-200 z-30 overflow-hidden flex flex-col">
              <div className="p-6 border-b border-slate-100">
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-indigo-600 text-white shadow-lg shadow-indigo-100">
                      <Box size={24} />
                    </div>
                    <div>
                      <h3 className="font-bold text-xl text-slate-900 leading-tight">{selectedTemplate.name}</h3>
                      <p className="text-xs text-slate-500 mt-1">
                        ID: <span className="font-mono uppercase">{selectedTemplate.id}</span> • Updated {selectedTemplate.updatedAt}
                      </p>
                    </div>
                  </div>
                  <button onClick={() => setSelectedTemplate(null)} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors">
                    <X size={20} className="text-slate-400" />
                  </button>
                </div>

                <p className="text-sm text-slate-600 mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100">{selectedTemplate.description}</p>

                <div className="grid grid-cols-2 gap-2">
                  <button className="flex items-center justify-center gap-2 py-2 px-4 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 transition-shadow shadow-sm">
                    <ArrowUpRight size={16} /> Apply to Project
                  </button>
                  <button className="flex items-center justify-center gap-2 py-2 px-4 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-50">
                    <CopyPlus size={16} /> Duplicate
                  </button>
                  <button className="flex items-center justify-center gap-2 py-2 px-4 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-bold hover:bg-slate-50">
                    <Ban size={16} /> Disable
                  </button>
                  <button className="flex items-center justify-center gap-2 py-2 px-4 bg-slate-900 text-white rounded-lg text-sm font-bold hover:bg-slate-800">
                    <Activity size={16} /> View Impact
                  </button>
                </div>
              </div>

              <div className="flex px-6 border-b border-slate-100 bg-slate-50/30">
                {[
                  { id: 'definition', label: 'Definition', icon: FileCode },
                  { id: 'usage', label: 'Usage Map', icon: Share2 },
                  { id: 'impact', label: 'Override Impact', icon: Activity },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveTab(tab.id)}
                    className={`flex items-center gap-2 py-4 px-4 text-xs font-bold border-b-2 transition-all ${activeTab === tab.id ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-400 hover:text-slate-600'}`}
                  >
                    <tab.icon size={14} /> {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto p-6 custom-scrollbar">
                {activeTab === 'definition' ? (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                      <span>Included Keys</span>
                      <span>Overridable</span>
                    </div>
                    {selectedTemplate.keys.map((item) => (
                      <div key={item.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                        <div>
                          <p className="text-sm font-mono font-semibold text-slate-900">{item.key}</p>
                          <p className="text-xs text-slate-500 mt-1">Default: {item.defaultValue}</p>
                        </div>
                        <Badge variant={item.overridable ? 'orange' : 'neutral'}>{item.overridable ? 'Overridable' : 'Locked'}</Badge>
                      </div>
                    ))}
                  </div>
                ) : null}

                {activeTab === 'usage' ? (
                  <div className="space-y-5">
                    <div className="p-4 rounded-xl bg-blue-50 border border-blue-100">
                      <div className="flex items-center gap-3">
                        <Share2 size={18} className="text-blue-600" />
                        <div>
                          <p className="text-sm font-bold text-blue-900">Reference Instead of Copy</p>
                          <p className="text-xs text-blue-700">This module is linked by {selectedTemplate.usedBy} projects and acts as a central SSOT.</p>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {selectedTemplate.projects.map((project) => (
                        <div key={project} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 hover:bg-slate-50">
                          <span className="text-sm font-semibold text-slate-700">{project}</span>
                          <Badge variant="blue">Template Link</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}

                {activeTab === 'impact' ? (
                  <div className="space-y-6">
                    <div className="p-4 bg-amber-50 border border-amber-100 rounded-xl">
                      <div className="flex items-center gap-3">
                        <AlertTriangle className="text-amber-600" size={20} />
                        <p className="text-xs text-amber-800 leading-relaxed font-medium">Changes to this template trigger shared impact analysis across {selectedTemplate.usedBy} projects.</p>
                      </div>
                    </div>
                    <div className="space-y-3">
                      {selectedTemplate.keys.filter((item) => item.overridable).map((item) => (
                        <div key={item.key} className="space-y-2">
                          <div className="flex justify-between text-xs font-bold text-slate-700 px-1">
                            <span>{item.key}</span>
                            <span className="text-indigo-600">Frequently overridden</span>
                          </div>
                          <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                            <div className="h-full bg-indigo-500" style={{ width: '68%' }} />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

const ConfigsList = ({ onOpenDetail }) => {
  const [selectedRow, setSelectedRow] = useState(configRows[0]);

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Configurations"
        description="Trace effective values back to their source of truth across project, site, and environment layers."
        actions={
          <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2">
            <CheckCircle2 size={16} /> Create Config
          </button>
        }
      />

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input type="text" placeholder="Search keys, values, sources, or templates..." className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
        </div>
        <div className="flex gap-2 flex-wrap">
          <FilterChip icon={FolderTree} label="Project" value="Core API" />
          <FilterChip icon={Database} label="Site" value="US-West-12" />
          <FilterChip icon={Layers} label="Environment" value="Production" />
          <FilterChip icon={Filter} label="Layer" value="All" />
          <FilterChip icon={Box} label="Template" value="Any" />
          <FilterChip icon={ShieldCheck} label="Status" value="Any" />
          <FilterChip icon={Lock} label="Secret" value="Mixed" />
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
              <th className="px-5 py-4 font-semibold">Used By</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {configRows.map((config) => (
              <tr
                key={config.key}
                onClick={() => setSelectedRow(config)}
                className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${selectedRow?.key === config.key ? 'bg-indigo-50' : ''}`}
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-slate-900">{config.key}</span>
                    {config.badges.includes('Secret') ? <Lock size={12} className="text-slate-400" /> : null}
                  </div>
                </td>
                <td className="px-5 py-4 text-slate-600 truncate max-w-[220px] font-mono text-xs">{config.effectiveValue}</td>
                <td className="px-5 py-4 text-xs text-slate-500">{config.source}</td>
                <td className="px-5 py-4">
                  <Badge variant={badgeVariant(config.layer)}>{config.layer}</Badge>
                </td>
                <td className="px-5 py-4 text-xs text-slate-500">{config.usedBy}</td>
                <td className="px-5 py-4">
                  <Badge variant={badgeVariant(config.status)}>{config.status}</Badge>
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
        {selectedRow ? (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setSelectedRow(null)} className="absolute inset-0 bg-slate-900/5 backdrop-blur-[1px] z-10" />
            <motion.div initial={{ x: '100%' }} animate={{ x: 0 }} exit={{ x: '100%' }} transition={{ type: 'spring', damping: 25, stiffness: 200 }} className="absolute right-0 top-0 bottom-0 w-[460px] bg-white shadow-2xl border-l border-slate-200 z-20 overflow-y-auto custom-scrollbar">
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <div>
                    <h3 className="font-bold text-lg text-slate-900">Configuration Detail</h3>
                    <p className="text-xs text-slate-500 mt-1">Source tracing and effective value resolution</p>
                  </div>
                  <button onClick={() => setSelectedRow(null)} className="p-1 hover:bg-slate-100 rounded-md">
                    <X size={20} className="text-slate-500" />
                  </button>
                </div>

                <div className="space-y-6">
                  <div>
                    <div className="flex items-center gap-2 flex-wrap mb-3">
                      <span className="font-mono text-lg font-bold text-slate-900">{selectedRow.key}</span>
                      {selectedRow.badges.map((item) => (
                        <Badge key={item} variant={badgeVariant(item)}>
                          {item}
                        </Badge>
                      ))}
                    </div>
                    <p className="text-sm text-slate-600">{selectedRow.description}</p>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Effective Value</label>
                      <p className="font-mono text-sm text-slate-900 break-all">{selectedRow.effectiveValue}</p>
                    </div>
                    <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Raw Value</label>
                      <p className="font-mono text-sm text-slate-700 break-all">{selectedRow.rawValue}</p>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Source of Truth</label>
                      <p className="text-slate-700 font-medium">{selectedRow.sourceOfTruth}</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Inherited From</label>
                      <p className="text-slate-700 font-medium">{selectedRow.inheritedFrom}</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Overridden At</label>
                      <p className="text-slate-700 font-medium">{selectedRow.overriddenAt}</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Used By</label>
                      <p className="text-slate-700 font-medium">{selectedRow.usedBy}</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Last Modified By</label>
                      <p className="text-slate-700 font-medium">{selectedRow.lastModifiedBy}</p>
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">Last Modified Time</label>
                      <p className="text-slate-700 font-medium">{selectedRow.lastModifiedTime}</p>
                    </div>
                  </div>

                  <div>
                    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">Inheritance Path</label>
                    <div className="space-y-3">
                      {selectedRow.lineage.map((step, index) => (
                        <div key={`${selectedRow.key}-${step.label}`} className="flex items-center gap-3">
                          <div className="flex flex-col items-center">
                            <div className={`w-2.5 h-2.5 rounded-full ${index === selectedRow.lineage.length - 1 ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-indigo-400 ring-4 ring-indigo-50'}`} />
                            {index < selectedRow.lineage.length - 1 ? <div className="w-0.5 h-7 bg-slate-200" /> : null}
                          </div>
                          <div className="flex-1">
                            <p className="text-xs font-bold text-slate-700">{step.label}</p>
                            <p className="text-xs text-slate-500">{step.name}</p>
                          </div>
                          <div className="font-mono text-[11px] text-slate-700">{step.value}</div>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="pt-2 grid grid-cols-2 gap-3">
                    <button onClick={() => onOpenDetail(selectedRow)} className="w-full py-2.5 bg-slate-900 text-white rounded-lg text-sm font-medium hover:bg-slate-800 transition-colors">
                      Open Full Detail
                    </button>
                    <button className="w-full py-2.5 bg-white border border-slate-200 text-slate-600 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors">
                      View Audit Log
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  );
};

const SingleConfigDetail = ({ config = configRows[1] }) => {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <nav className="flex items-center gap-2 text-xs text-slate-400 mb-2">
            <span>Configurations</span>
            <ChevronRight size={12} />
            <span>{config.template}</span>
            <ChevronRight size={12} />
            <span className="text-slate-600">{config.key}</span>
          </nav>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-3xl font-bold text-slate-900">{config.key}</h1>
            <div className="flex gap-1.5 flex-wrap">
              {config.badges.map((item) => (
                <Badge key={item} variant={badgeVariant(item)}>
                  {item}
                </Badge>
              ))}
            </div>
          </div>
          <p className="text-sm text-slate-500 mt-2">{config.description}</p>
        </div>
        <div className="flex gap-2">
          <button className="px-4 py-2 border border-slate-200 bg-white rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 shadow-sm">Compare Versions</button>
          <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm">Create Change Request</button>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <Card>
            <div className="border-b border-slate-100">
              <nav className="flex gap-8 px-6">
                {['Overview', 'Usage', 'History', 'Diff', 'Approval'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab.toLowerCase())}
                    className={`py-4 text-sm font-medium border-b-2 transition-colors ${activeTab === tab.toLowerCase() ? 'border-indigo-600 text-indigo-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                  >
                    {tab}
                  </button>
                ))}
              </nav>
            </div>

            <div className="p-6">
              {activeTab === 'overview' ? (
                <div className="space-y-8">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Effective Value</h4>
                      <div className="p-4 bg-slate-900 rounded-lg">
                        <span className="text-emerald-400 font-mono text-xl">{config.effectiveValue}</span>
                      </div>
                    </div>
                    <div>
                      <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-3">Source of Truth</h4>
                      <div className="flex items-center gap-3 p-3 border border-indigo-100 bg-indigo-50/50 rounded-lg">
                        <div className="p-2 bg-indigo-100 rounded text-indigo-600">
                          <Layers size={18} />
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-slate-900">{config.sourceOfTruth}</p>
                          <p className="text-xs text-indigo-600">{config.overriddenAt}</p>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-6">Inheritance Lineage</h4>
                    <div className="relative flex items-start justify-between gap-4 py-4 max-w-3xl">
                      <div className="absolute left-0 right-0 h-0.5 bg-slate-100 top-6" />
                      {config.lineage.map((step, index) => (
                        <div key={step.label} className="relative z-10 flex flex-col items-center text-center flex-1">
                          <div className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs ${index === config.lineage.length - 1 ? 'bg-emerald-600 text-white ring-4 ring-emerald-50' : index === config.lineage.length - 2 ? 'bg-indigo-600 text-white ring-4 ring-indigo-100' : 'bg-slate-100 text-slate-500'}`}>
                            {index === config.lineage.length - 1 ? <CheckCircle2 size={16} /> : index + 1}
                          </div>
                          <div className="mt-4">
                            <p className="text-[10px] font-bold text-slate-400 uppercase">{step.label}</p>
                            <p className="text-xs font-bold text-slate-900">{step.name}</p>
                            <p className="text-xs font-mono text-indigo-600 mt-1">{step.value}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : null}

              {activeTab === 'usage' ? (
                <div className="space-y-4">
                  <div className="text-sm text-slate-600">All projects, sites, and environments currently resolving this key.</div>
                  {[
                    ['Core API', 'US-West-12', 'Production', '45s', 'Site Override'],
                    ['Core API', 'US-West-12', 'Staging', '30s', 'Project Default'],
                    ['Core API', 'EU-Central-2', 'Production', '30s', 'Shared Template'],
                    ['Inventory API', 'US-East-2', 'Production', '30s', 'Shared Template'],
                  ].map((row) => (
                    <div key={row.join('-')} className="grid grid-cols-5 gap-3 p-3 rounded-lg border border-slate-100 text-sm">
                      <span className="font-semibold text-slate-900">{row[0]}</span>
                      <span className="text-slate-600">{row[1]}</span>
                      <span className="text-slate-600">{row[2]}</span>
                      <span className="font-mono text-slate-800">{row[3]}</span>
                      <Badge variant={badgeVariant(row[4])}>{row[4]}</Badge>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeTab === 'history' ? (
                <div className="space-y-4">
                  {[
                    { version: 'v1.4.9', user: 'alex_devops', action: 'Submitted site override', time: '4h ago' },
                    { version: 'v1.4.8', user: 'nina_platform', action: 'Synced project default', time: '2d ago' },
                    { version: 'v1.4.3', user: 'sarah_arch', action: 'Updated template baseline', time: '2w ago' },
                  ].map((entry, index) => (
                    <div key={entry.version} className="flex gap-4">
                      <div className="flex flex-col items-center">
                        <div className="w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-indigo-50" />
                        {index < 2 ? <div className="w-0.5 h-14 bg-slate-200" /> : null}
                      </div>
                      <div className="flex-1 p-4 border border-slate-100 rounded-xl">
                        <div className="flex items-center justify-between">
                          <p className="text-sm font-bold text-slate-900">{entry.action}</p>
                          <span className="text-xs font-mono text-slate-400">{entry.version}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">
                          {entry.user} • {entry.time}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : null}

              {activeTab === 'diff' ? (
                <div className="rounded-lg border border-slate-200 overflow-hidden font-mono text-xs">
                  <div className="bg-slate-50 px-4 py-2 border-b border-slate-200 text-slate-400 flex justify-between">
                    <span>Comparing Version 8 to Version 9</span>
                    <span>2 changes</span>
                  </div>
                  <div className="divide-y divide-slate-100">
                    <div className="flex bg-rose-50/50">
                      <div className="w-12 bg-rose-100/50 px-2 py-2 text-rose-400 border-r border-rose-100 text-right">- 4</div>
                      <div className="px-4 py-2 text-slate-600">
                        DB_TIMEOUT: <span className="line-through">30s</span>
                      </div>
                    </div>
                    <div className="flex bg-emerald-50/50">
                      <div className="w-12 bg-emerald-100/50 px-2 py-2 text-emerald-400 border-r border-emerald-100 text-right">+ 4</div>
                      <div className="px-4 py-2 text-slate-900 font-bold">DB_TIMEOUT: 45s</div>
                    </div>
                    <div className="flex">
                      <div className="w-12 bg-slate-50 px-2 py-2 text-slate-300 border-r border-slate-100 text-right">5</div>
                      <div className="px-4 py-2 text-slate-500">Inherited from DB Base Module</div>
                    </div>
                  </div>
                </div>
              ) : null}

              {activeTab === 'approval' ? (
                <div className="space-y-5">
                  <div className="grid grid-cols-2 gap-4">
                    <Card className="p-4 border-amber-200 bg-amber-50/60">
                      <p className="text-xs font-bold uppercase tracking-widest text-amber-700 mb-1">Approval Status</p>
                      <p className="text-lg font-bold text-amber-900">Pending Approval</p>
                      <p className="text-xs text-amber-700 mt-2">Reviewer: Release Manager</p>
                    </Card>
                    <Card className="p-4 border-rose-200 bg-rose-50/60">
                      <p className="text-xs font-bold uppercase tracking-widest text-rose-700 mb-1">Risk Level</p>
                      <p className="text-lg font-bold text-rose-900">High Risk</p>
                      <p className="text-xs text-rose-700 mt-2">Shared config + production affected</p>
                    </Card>
                  </div>
                  <Card className="p-4">
                    <p className="text-xs font-bold uppercase tracking-widest text-slate-400 mb-2">Reviewer Comments</p>
                    <div className="space-y-3 text-sm">
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                        <p className="font-semibold text-slate-900">sarah_arch</p>
                        <p className="text-slate-600 mt-1">Template impact confirmed. Need Release Manager sign-off before production propagation.</p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                        <p className="font-semibold text-slate-900">alex_devops</p>
                        <p className="text-slate-600 mt-1">Change required to reduce timeouts during regional failover.</p>
                      </div>
                    </div>
                  </Card>
                </div>
              ) : null}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <Card className="p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-4">Metadata</h4>
            <div className="space-y-4">
              {[
                { label: 'Last Modified', value: config.lastModifiedTime, icon: Clock },
                { label: 'Modified By', value: config.lastModifiedBy, icon: Users },
                { label: 'Environment', value: 'Production', icon: Layers },
                { label: 'Shared Link', value: 'cm-platform.io/config/82', icon: ExternalLink },
              ].map((row) => (
                <div key={row.label} className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-500 text-xs">
                    <row.icon size={14} />
                    <span>{row.label}</span>
                  </div>
                  <span className="text-xs font-semibold text-slate-900">{row.value}</span>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-5 bg-blue-50/60 border-blue-200">
            <div className="flex gap-3">
              <div className="p-2 bg-blue-100 rounded-lg text-blue-600 h-fit">
                <Share2 size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-blue-900">Usage Visibility</h4>
                <p className="text-xs text-blue-700 mt-1">{config.usedBy} currently resolve this value through inheritance.</p>
              </div>
            </div>
          </Card>

          <Card className="p-5 bg-amber-50/50 border-amber-200">
            <div className="flex gap-3">
              <div className="p-2 bg-amber-100 rounded-lg text-amber-600 h-fit">
                <AlertTriangle size={20} />
              </div>
              <div>
                <h4 className="text-sm font-bold text-amber-900">Pending Change</h4>
                <p className="text-xs text-amber-700 mt-1">There is an unapproved production change for this key waiting for Release Manager review.</p>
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

const ProjectsPage = () => {
  const [selectedProject, setSelectedProject] = useState(projectRows[0]);

  return (
    <div className="space-y-6">
      <SectionHeader title="Projects / Scope" description="Inspect project-level, site-level, and environment-level configuration inheritance." />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-5 overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">Project List</h3>
          </div>
          <div className="divide-y divide-slate-100">
            {projectRows.map((project) => (
              <button
                key={project.name}
                onClick={() => setSelectedProject(project)}
                className={`w-full text-left px-5 py-4 hover:bg-slate-50 transition-colors ${selectedProject.name === project.name ? 'bg-indigo-50' : ''}`}
              >
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-semibold text-slate-900">{project.name}</p>
                    <p className="text-xs text-slate-500 mt-1">{project.owner}</p>
                  </div>
                  <ChevronRight size={16} className="text-slate-300" />
                </div>
                <p className="text-xs text-slate-400 mt-2">{project.summary}</p>
              </button>
            ))}
          </div>
        </Card>

        <div className="xl:col-span-7 space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-xl">{selectedProject.name}</h3>
                <p className="text-sm text-slate-500 mt-1">{selectedProject.summary}</p>
              </div>
              <Badge variant="blue">Project Scope</Badge>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Sites</p>
                <div className="mt-3 space-y-2">
                  {selectedProject.sites.map((site) => (
                    <div key={site} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">{site}</span>
                      <Badge variant="indigo">Site</Badge>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Environments</p>
                <div className="mt-3 space-y-2">
                  {selectedProject.environments.map((env) => (
                    <div key={env} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">{env}</span>
                      <Badge variant={env === 'Production' ? 'green' : 'neutral'}>{env}</Badge>
                    </div>
                  ))}
                </div>
              </div>
              <div className="p-4 rounded-xl border border-slate-100 bg-slate-50">
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Templates Applied</p>
                <div className="mt-3 space-y-2">
                  {selectedProject.templates.map((template) => (
                    <div key={template} className="flex items-center justify-between text-sm">
                      <span className="text-slate-700">{template}</span>
                      <Badge variant="blue">Template</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h3 className="font-bold text-slate-900 mb-4">Overrides and Effective Configuration Summary</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Current Overrides</p>
                <div className="space-y-2">
                  {selectedProject.overrides.map((override) => (
                    <div key={override} className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                      <span className="font-mono text-sm text-slate-800">{override}</span>
                      <Badge variant="orange">Override</Badge>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-3">Layer Distinction</p>
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
                    <p className="text-sm font-semibold text-slate-900">Project-level</p>
                    <p className="text-xs text-slate-500 mt-1">Default values inherited by all sites and environments.</p>
                  </div>
                  <div className="p-3 rounded-lg bg-indigo-50 border border-indigo-100">
                    <p className="text-sm font-semibold text-indigo-900">Site-level</p>
                    <p className="text-xs text-indigo-700 mt-1">Regional overrides for latency, endpoints, and local integrations.</p>
                  </div>
                  <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-100">
                    <p className="text-sm font-semibold text-emerald-900">Environment-level</p>
                    <p className="text-xs text-emerald-700 mt-1">Production and staging secrets, flags, and operational variance.</p>
                  </div>
                </div>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

const ChangeRequestsPage = () => {
  const [selectedRequest, setSelectedRequest] = useState(changeRequestRows[0]);

  return (
    <div className="space-y-6">
      <SectionHeader title="Change Requests" description="Govern configuration changes with explicit scope, diff, linked configs, and reviewer workflow." />

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-7 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
              <tr>
                <th className="px-5 py-4 font-semibold">Request ID</th>
                <th className="px-5 py-4 font-semibold">Title</th>
                <th className="px-5 py-4 font-semibold">Scope</th>
                <th className="px-5 py-4 font-semibold">Submitted By</th>
                <th className="px-5 py-4 font-semibold">Risk</th>
                <th className="px-5 py-4 font-semibold">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {changeRequestRows.map((request) => (
                <tr key={request.id} onClick={() => setSelectedRequest(request)} className={`cursor-pointer hover:bg-slate-50 ${selectedRequest.id === request.id ? 'bg-indigo-50' : ''}`}>
                  <td className="px-5 py-4 font-mono text-xs">{request.id}</td>
                  <td className="px-5 py-4 font-semibold text-slate-900">{request.title}</td>
                  <td className="px-5 py-4 text-xs text-slate-500">{request.scope}</td>
                  <td className="px-5 py-4 text-xs text-slate-500">{request.submittedBy}</td>
                  <td className="px-5 py-4">
                    <Badge variant={badgeVariant(request.risk)}>{request.risk}</Badge>
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant={badgeVariant(request.status)}>{request.status}</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>

        <div className="xl:col-span-5 space-y-6">
          <Card className="p-6">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold text-slate-900">{selectedRequest.id}</h3>
              <Badge variant={badgeVariant(selectedRequest.status)}>{selectedRequest.status}</Badge>
            </div>
            <p className="text-sm font-semibold text-slate-900">{selectedRequest.title}</p>
            <p className="text-sm text-slate-500 mt-2">{selectedRequest.summary}</p>

            <div className="grid grid-cols-2 gap-4 mt-6 text-sm">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Affected Scope</p>
                <p className="text-slate-700">{selectedRequest.scope}</p>
              </div>
              <div>
                <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400 mb-1">Related Approvers</p>
                <p className="text-slate-700">{selectedRequest.approvers.join(', ')}</p>
              </div>
            </div>
          </Card>

          <Card className="p-6">
            <h4 className="font-bold text-slate-900 mb-4">Linked Configs and Before / After</h4>
            <div className="space-y-3">
              {selectedRequest.linkedConfigs.map((keyName) => (
                <div key={keyName} className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-sm text-slate-800">{keyName}</span>
                    <Badge variant="orange">Changed</Badge>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">{keyName === 'DB_TIMEOUT' ? '30s -> 45s' : keyName === 'DB_HOST' ? 'db-old.internal -> db-new.internal' : 'Masked secret reference updated'}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="p-6">
            <h4 className="font-bold text-slate-900 mb-4">Workflow Step Status</h4>
            <div className="space-y-3">
              {[
                ['Drafted', 'Approved'],
                ['Scope Review', 'Approved'],
                ['Production Approval', selectedRequest.status === 'Pending' ? 'Pending' : selectedRequest.status],
              ].map(([step, status]) => (
                <div key={step} className="flex items-center justify-between">
                  <span className="text-sm text-slate-700">{step}</span>
                  <Badge variant={badgeVariant(status)}>{status}</Badge>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};

const ApprovalPage = ({ onApprove }) => (
  <div className="space-y-6 max-w-7xl mx-auto">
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

    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <div className="xl:col-span-4 space-y-6">
        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Change Summary</h3>
          <div className="space-y-3 text-sm">
            <div className="flex justify-between">
              <span className="text-slate-500">Request ID</span>
              <span className="font-mono text-slate-800">CR-892</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Target Scope</span>
              <span className="text-slate-800">Core API / US-West-12 / Production</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submitter</span>
              <span className="text-slate-800">alex_devops</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Submitted Time</span>
              <span className="text-slate-800">2026-04-20 06:14</span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Linked Configs</span>
              <span className="text-slate-800">DB_TIMEOUT, DB_HOST</span>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Approval History</h3>
          <div className="space-y-4 text-sm">
            <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
              <p className="font-semibold text-slate-900">sarah_arch</p>
              <p className="text-xs text-slate-500 mt-1">Approved architecture impact review • 2h ago</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
              <p className="font-semibold text-slate-900">release_mgr</p>
              <p className="text-xs text-slate-500 mt-1">Pending production reviewer sign-off</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="xl:col-span-4 space-y-6">
        <Card className="p-6">
          <div className="flex items-center justify-between mb-4">
            <h3 className="font-bold text-slate-900">Impact Analysis</h3>
            <Badge variant="red">High Risk</Badge>
          </div>
          <div className="grid grid-cols-2 gap-4 mb-6">
            {[
              { label: 'Affected Projects', val: '4', icon: FolderTree },
              { label: 'Affected Sites', val: '12', icon: Database },
              { label: 'Affected Envs', val: '3', icon: Layers },
              { label: 'Shared Config', val: 'Yes', icon: Share2 },
            ].map((stat) => (
              <div key={stat.label} className="p-4 rounded-xl border border-slate-100 bg-slate-50/50">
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
              <p className="text-sm font-bold text-rose-900">Production Impact Detected</p>
              <p className="text-xs text-rose-700 mt-1">This change affects a shared template lineage and will propagate to multiple production environments.</p>
            </div>
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Source Context</h3>
          <div className="space-y-3 text-sm">
            <div className="p-3 rounded-lg border border-slate-100">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Source of Truth</p>
              <p className="text-slate-800 mt-2">{'Template "DB Base Module" -> Project Default "Core API" -> Site Override "US-West-12"'}</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-100">
              <p className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Affected Scope</p>
              <p className="text-slate-800 mt-2">Production is affected. Shared config inheritance is affected. Export regeneration required.</p>
            </div>
          </div>
        </Card>
      </div>

      <div className="xl:col-span-4 space-y-6">
        <Card className="overflow-hidden">
          <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex justify-between items-center">
            <h3 className="font-bold text-slate-900 text-sm">Diff / Approval Controls</h3>
            <div className="flex gap-2">
              <span className="text-[10px] text-emerald-600 font-bold px-1.5 py-0.5 bg-emerald-50 rounded">+ 1 addition</span>
              <span className="text-[10px] text-rose-600 font-bold px-1.5 py-0.5 bg-rose-50 rounded">- 1 deletion</span>
            </div>
          </div>
          <div className="p-0 font-mono text-xs border-b border-slate-100">
            <div className="flex bg-rose-50/50 border-b border-rose-100">
              <div className="w-12 bg-rose-100/50 px-2 py-3 text-rose-400 border-r border-rose-100 text-right">32</div>
              <div className="flex-1 px-4 py-3 text-slate-500">
                DB_TIMEOUT: <span className="line-through">30s</span>
              </div>
            </div>
            <div className="flex bg-emerald-50/50 border-b border-emerald-100">
              <div className="w-12 bg-emerald-100/50 px-2 py-3 text-emerald-400 border-r border-emerald-100 text-right">32</div>
              <div className="flex-1 px-4 py-3 text-slate-900 font-bold">DB_TIMEOUT: 45s</div>
            </div>
            <div className="flex bg-rose-50/50 border-b border-rose-100">
              <div className="w-12 bg-rose-100/50 px-2 py-3 text-rose-400 border-r border-rose-100 text-right">33</div>
              <div className="flex-1 px-4 py-3 text-slate-500">
                DB_HOST: <span className="line-through">db-old.internal</span>
              </div>
            </div>
            <div className="flex bg-emerald-50/50">
              <div className="w-12 bg-emerald-100/50 px-2 py-3 text-emerald-400 border-r border-emerald-100 text-right">33</div>
              <div className="flex-1 px-4 py-3 text-slate-900 font-bold">DB_HOST: db-new.internal</div>
            </div>
          </div>
          <div className="p-5 space-y-4">
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Required Approver Role</label>
              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-100">
                <span className="text-sm text-slate-700">Release Manager</span>
                <Badge variant="orange">Required</Badge>
              </div>
            </div>
            <div className="space-y-2">
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Comment</label>
              <textarea placeholder="Explain your decision..." className="w-full p-3 rounded-lg border border-slate-200 text-sm h-24 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none" />
            </div>
            <div className="flex flex-col gap-2 pt-2">
              <button onClick={onApprove} className="w-full py-3 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 shadow-md transition-all flex items-center justify-center gap-2">
                <CheckCircle2 size={18} /> Approve
              </button>
              <button className="w-full py-3 bg-white border border-rose-200 text-rose-600 rounded-lg text-sm font-bold hover:bg-rose-50 transition-colors">Reject</button>
            </div>
          </div>
        </Card>
      </div>
    </div>
  </div>
);

const VersionsPage = () => (
  <div className="space-y-6">
    <SectionHeader title="Versions / Audit" description="Searchable audit trail, related approvals, before/after visibility, and rollback targets." />

    <Card className="p-4 flex flex-wrap gap-3 items-center bg-slate-50/50">
      <div className="relative flex-1 min-w-[260px]">
        <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
        <input type="text" placeholder="Search users, actions, targets, scopes, or versions..." className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
      </div>
      <FilterChip icon={History} label="View" value="Timeline + Table" />
      <FilterChip icon={GitPullRequest} label="Related CR" value="All" />
    </Card>

    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <Card className="xl:col-span-8 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Time</th>
              <th className="px-5 py-4 font-semibold">User</th>
              <th className="px-5 py-4 font-semibold">Action</th>
              <th className="px-5 py-4 font-semibold">Target</th>
              <th className="px-5 py-4 font-semibold">Scope</th>
              <th className="px-5 py-4 font-semibold">Version</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {auditRows.map((row) => (
              <tr key={`${row.time}-${row.target}`} className="hover:bg-slate-50">
                <td className="px-5 py-4 text-xs font-mono text-slate-500">{row.time}</td>
                <td className="px-5 py-4 text-xs text-slate-700">{row.user}</td>
                <td className="px-5 py-4 text-sm text-slate-900">{row.action}</td>
                <td className="px-5 py-4 text-sm font-mono text-slate-800">{row.target}</td>
                <td className="px-5 py-4 text-xs text-slate-500">{row.scope}</td>
                <td className="px-5 py-4 text-xs font-mono text-indigo-600">{row.version}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="xl:col-span-4 space-y-6">
        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Before / After Inspector</h3>
          <div className="space-y-3 text-sm">
            {auditRows.map((row) => (
              <div key={row.version} className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <p className="font-semibold text-slate-900">{row.target}</p>
                <p className="text-xs text-slate-500 mt-1">{row.beforeAfter}</p>
                <p className="text-[11px] text-indigo-600 mt-2">Related approval: {row.related}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Rollback Target Visibility</h3>
          <div className="space-y-3">
            {auditRows.map((row) => (
              <div key={`${row.target}-${row.rollback}`} className="flex items-center justify-between text-sm">
                <span className="text-slate-700">{row.target}</span>
                <span className="font-mono text-slate-500">{row.rollback}</span>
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
      <SectionHeader title="Export Configuration" description="Generate deployment-ready configuration files from resolved effective values." />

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
                      <option>US-West-12</option>
                      <option>Global</option>
                    </select>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500">Environment</span>
                    <select className="w-full p-2 rounded border border-slate-200 text-sm font-bold text-indigo-600">
                      <option>Production</option>
                      <option>Staging</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <span className="text-xs text-slate-500">Version</span>
                    <select className="w-full p-2 rounded border border-slate-200 text-sm">
                      <option>Latest (v1.4.9)</option>
                      <option>v1.4.8</option>
                    </select>
                  </div>
                </div>
              </div>
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">2. Output Format</label>
              <div className="grid grid-cols-3 gap-2">
                {['YAML', 'Properties', 'Env'].map((option) => (
                  <button
                    key={option}
                    onClick={() => setFormat(option)}
                    className={`py-2 text-xs font-bold rounded-lg border transition-all ${format === option ? 'bg-indigo-600 text-white border-indigo-600 shadow-md' : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'}`}
                  >
                    {option}
                  </button>
                ))}
              </div>
            </div>

            <div className="pt-2 flex gap-2">
              <button className="flex-1 py-3 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-50 flex items-center justify-center gap-2">
                <Eye size={18} /> Preview
              </button>
              <button className="flex-1 py-3 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 shadow-md flex items-center justify-center gap-2">
                <Download size={18} /> Export / Download
              </button>
              <button className="p-3 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50">
                <Copy size={18} />
              </button>
            </div>
          </Card>

          <Card className="p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-4">Resolved Metadata</h4>
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Project</span>
                <span className="text-slate-800">Core API</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Site</span>
                <span className="text-slate-800">US-West-12</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Environment</span>
                <span className="text-slate-800">Production</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Version</span>
                <span className="font-mono text-slate-800">v1.4.9</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Generated Time</span>
                <span className="text-slate-800">2026-04-20 10:32</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Source Summary</span>
                <span className="text-slate-800">142 keys / 8 overrides / 3 secrets masked</span>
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
            <span className="text-[10px] text-slate-400 font-mono">{format.toLowerCase()} export preview</span>
          </div>
          <div className="p-6 font-mono text-sm overflow-y-auto flex-1 custom-scrollbar">
            <pre className="text-indigo-300 whitespace-pre-wrap">
              <span className="text-slate-500"># Multi-Project Configuration Export</span>{'\n'}
              <span className="text-slate-500"># Generated from resolved effective configuration</span>{'\n'}
              <span className="text-slate-500"># Project: Core API | Site: US-West-12 | Env: Production</span>{'\n\n'}
              <span className="text-emerald-400">version:</span> "1.4.9"{'\n'}
              <span className="text-emerald-400">database:</span>{'\n'}
              {'  '}<span className="text-emerald-400">host:</span> "db-new.internal"{'\n'}
              {'  '}<span className="text-emerald-400">timeout:</span> 45 <span className="text-slate-500"># Site Override</span>{'\n'}
              {'  '}<span className="text-emerald-400">pool_size:</span> 100{'\n'}
              <span className="text-emerald-400">features:</span>{'\n'}
              {'  '}<span className="text-emerald-400">feature_flag_x:</span> false{'\n'}
              <span className="text-emerald-400">security:</span>{'\n'}
              {'  '}<span className="text-emerald-400">api_key:</span> <span className="text-rose-400">"********************"</span>{'\n'}
              {'  '}<span className="text-emerald-400">ssl_enabled:</span> true{'\n'}
            </pre>
          </div>
        </Card>
      </div>
    </div>
  );
};

const AdminPage = () => (
  <div className="space-y-6">
    <SectionHeader title="Admin / Access Control" description="Manage user roles, scoped permissions, secret visibility, and audit visibility." />

    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      <Card className="xl:col-span-8 overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">User</th>
              <th className="px-5 py-4 font-semibold">Role</th>
              <th className="px-5 py-4 font-semibold">Access Scope</th>
              <th className="px-5 py-4 font-semibold">Secrets</th>
              <th className="px-5 py-4 font-semibold">Audit Visibility</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {adminUsers.map((user) => (
              <tr key={user.name} className="hover:bg-slate-50">
                <td className="px-5 py-4 font-semibold text-slate-900">{user.name}</td>
                <td className="px-5 py-4">
                  <Badge variant={badgeVariant(user.role)}>{user.role}</Badge>
                </td>
                <td className="px-5 py-4 text-xs text-slate-500">{user.scope}</td>
                <td className="px-5 py-4">
                  <Badge variant={user.secrets === 'Full' ? 'red' : 'neutral'}>{user.secrets}</Badge>
                </td>
                <td className="px-5 py-4">
                  <Badge variant="green">{user.audit}</Badge>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="xl:col-span-4 space-y-6">
        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Roles and Permissions</h3>
          <div className="space-y-3 text-sm">
            {[
              ['Reader', 'View resolved configs and audit trails'],
              ['Writer', 'Submit changes within assigned scope'],
              ['Approver', 'Approve production-impacting changes'],
              ['Admin', 'Manage users, roles, and secret visibility'],
            ].map(([role, desc]) => (
              <div key={role} className="p-3 rounded-lg border border-slate-100 bg-slate-50">
                <p className="font-semibold text-slate-900">{role}</p>
                <p className="text-xs text-slate-500 mt-1">{desc}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-6">
          <h3 className="font-bold text-slate-900 mb-4">Permission Change Audit</h3>
          <div className="space-y-3 text-sm">
            <div className="p-3 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-900">nina_platform granted Approver</p>
              <p className="text-xs text-slate-500 mt-1">Target: sarah_arch • 2026-04-19 11:04</p>
            </div>
            <div className="p-3 rounded-lg border border-slate-100">
              <p className="font-semibold text-slate-900">Secret access downgraded to Masked</p>
              <p className="text-xs text-slate-500 mt-1">Target: alex_devops • 2026-04-18 16:20</p>
            </div>
          </div>
        </Card>
      </div>
    </div>
  </div>
);

export default function PrototypeUI() {
  const [activePage, setActivePage] = useState('Dashboard');
  const [notification, setNotification] = useState(null);
  const [selectedConfig, setSelectedConfig] = useState(configRows[1]);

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

  useEffect(() => {
    if (!notification) return undefined;
    const timer = setTimeout(() => setNotification(null), 2200);
    return () => clearTimeout(timer);
  }, [notification]);

  const handleApprove = () => {
    setNotification('Configuration approved successfully. Propagating to 12 sites...');
    setActivePage('Configurations');
  };

  const openConfigDetail = (config) => {
    setSelectedConfig(config);
    setActivePage('Detail');
  };

  return (
    <div className="flex h-screen bg-white text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900 overflow-hidden">
      <aside className="w-64 border-r border-slate-200 flex flex-col flex-shrink-0">
        <div className="p-6">
          <div className="flex items-center gap-3 mb-8">
            <div className="w-8 h-8 bg-indigo-600 rounded-lg flex items-center justify-center text-white shadow-lg shadow-indigo-200">
              <Layers size={20} />
            </div>
            <span className="font-bold text-lg tracking-tight">
              MCMP <span className="text-xs font-normal text-slate-400 ml-1">v1.4</span>
            </span>
          </div>

          <nav className="space-y-1">
            <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest px-3 mb-2 block">Menu</label>
            {pages.map((page) => (
              <SidebarItem key={page.name} icon={page.icon} label={page.name} active={activePage === page.name} onClick={() => setActivePage(page.name)} />
            ))}
          </nav>
        </div>

        <div className="mt-auto p-4 border-t border-slate-100">
          <div className="flex items-center gap-3 px-2">
            <div className="w-8 h-8 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-xs font-bold text-slate-600">AD</div>
            <div className="min-w-0">
              <p className="text-sm font-semibold truncate">alex_devops</p>
              <p className="text-[10px] text-slate-400 truncate">Release Manager</p>
            </div>
          </div>
        </div>
      </aside>

      <main className="flex-1 flex flex-col relative overflow-hidden bg-slate-50/30">
        <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-md flex items-center justify-between px-8 sticky top-0 z-10">
          <div className="flex items-center gap-4 flex-1">
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 min-w-[200px]">
              <span className="text-xs font-bold text-slate-400 uppercase">Project:</span>
              <span className="text-sm font-semibold text-slate-700">Core API</span>
              <MoreHorizontal size={14} className="ml-auto text-slate-400" />
            </div>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 min-w-[160px]">
              <span className="text-xs font-bold text-slate-400 uppercase">Site:</span>
              <span className="text-sm font-semibold text-slate-700">US-West-12</span>
            </div>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5 min-w-[150px]">
              <span className="text-xs font-bold text-slate-400 uppercase">Env:</span>
              <span className="text-sm font-semibold text-indigo-600">Production</span>
            </div>
            <div className="relative hidden xl:block ml-2 w-full max-w-md">
              <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
              <input type="text" placeholder="Global search for keys, templates, change requests, projects..." className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20" />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <div className="relative">
              <Bell size={20} className="text-slate-400 hover:text-slate-600 cursor-pointer" />
              <div className="absolute top-0 right-0 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
            </div>
          </div>
        </header>

        <div className="flex-1 p-8 overflow-y-auto custom-scrollbar">
          <AnimatePresence mode="wait">
            <motion.div key={activePage} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.2 }} className="h-full">
              {activePage === 'Dashboard' ? <Dashboard onNavigate={setActivePage} /> : null}
              {activePage === 'Configurations' ? <ConfigsList onOpenDetail={openConfigDetail} /> : null}
              {activePage === 'Detail' ? <SingleConfigDetail config={selectedConfig} /> : null}
              {activePage === 'Templates' ? <TemplatesPage /> : null}
              {activePage === 'Projects' ? <ProjectsPage /> : null}
              {activePage === 'Change Requests' ? <ChangeRequestsPage /> : null}
              {activePage === 'Approvals' ? <ApprovalPage onApprove={handleApprove} /> : null}
              {activePage === 'Versions' ? <VersionsPage /> : null}
              {activePage === 'Exports' ? <ExportPage /> : null}
              {activePage === 'Admin' ? <AdminPage /> : null}
            </motion.div>
          </AnimatePresence>
        </div>

        <AnimatePresence>
          {notification ? (
            <motion.div initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }} className="absolute bottom-8 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 px-6 py-4 bg-slate-900 text-white rounded-2xl shadow-2xl">
              <div className="w-6 h-6 bg-emerald-500 rounded-full flex items-center justify-center">
                <CheckCircle2 size={16} />
              </div>
              <p className="text-sm font-medium pr-4">{notification}</p>
            </motion.div>
          ) : null}
        </AnimatePresence>
      </main>

      <style
        dangerouslySetInnerHTML={{
          __html: `
        .custom-scrollbar::-webkit-scrollbar {
          width: 6px;
          height: 6px;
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
      `,
        }}
      />
    </div>
  );
}
