import { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronRight,
  Clock,
  Edit3,
  ExternalLink,
  Layers,
  Radar,
  Share2,
  Users,
} from 'lucide-react';
import { Badge, Card } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { configRows } from '../data/configs.js';

const DETAIL_TABS = ['Overview', 'Usage', 'History', 'Diff', 'Approval'];

const USAGE_ROWS = [
  ['Core API', 'US-West-12', 'Production', '45s', 'Site Override'],
  ['Core API', 'US-West-12', 'Staging', '30s', 'Project Default'],
  ['Core API', 'EU-Central-2', 'Production', '30s', 'Shared Template'],
  ['Inventory API', 'US-East-2', 'Production', '30s', 'Shared Template'],
];

const HISTORY_ENTRIES = [
  { version: 'v1.4.9', user: 'alex_devops', action: 'Submitted site override', time: '4h ago' },
  { version: 'v1.4.8', user: 'nina_platform', action: 'Synced project default', time: '2d ago' },
  { version: 'v1.4.3', user: 'sarah_arch', action: 'Updated template baseline', time: '2w ago' },
];

export function ConfigDetail({ config = configRows[1], onOpenImpact, onProposeChange }) {
  const [activeTab, setActiveTab] = useState('overview');

  return (
    <div className="space-y-6">
      <ConfigDetailHeader
        config={config}
        onOpenImpact={onOpenImpact}
        onProposeChange={onProposeChange}
      />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="xl:col-span-2 space-y-6">
          <Card>
            <div className="border-b border-slate-100">
              <nav className="flex gap-8 px-6">
                {DETAIL_TABS.map((tab) => (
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
              {activeTab === 'overview' ? <OverviewTab config={config} /> : null}
              {activeTab === 'usage' ? <UsageTab /> : null}
              {activeTab === 'history' ? <HistoryTab /> : null}
              {activeTab === 'diff' ? <DiffTab /> : null}
              {activeTab === 'approval' ? <ApprovalTab /> : null}
            </div>
          </Card>
        </div>

        <div className="space-y-6">
          <MetadataCard config={config} />
          <UsageVisibilityCard config={config} />
          <PendingChangeCard />
        </div>
      </div>
    </div>
  );
}

function ConfigDetailHeader({ config, onOpenImpact, onProposeChange }) {
  return (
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
        <button
          onClick={() => onOpenImpact?.(config.key)}
          className="px-4 py-2 border border-indigo-200 bg-indigo-50 rounded-lg text-sm font-medium text-indigo-700 hover:bg-indigo-100 shadow-sm flex items-center gap-2"
        >
          <Radar size={14} /> View Impact
        </button>
        <button className="px-4 py-2 border border-slate-200 bg-white rounded-lg text-sm font-medium text-slate-600 hover:bg-slate-50 shadow-sm">
          Compare Versions
        </button>
        <button
          onClick={() => onProposeChange?.(config.key)}
          className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2"
        >
          <Edit3 size={14} /> Propose Change
        </button>
      </div>
    </div>
  );
}

function OverviewTab({ config }) {
  return (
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
          {config.lineage.map((step, index) => {
            const isLast = index === config.lineage.length - 1;
            const isPrevLast = index === config.lineage.length - 2;
            return (
              <div key={step.label} className="relative z-10 flex flex-col items-center text-center flex-1">
                <div
                  className={`w-11 h-11 rounded-full flex items-center justify-center font-bold text-xs ${
                    isLast
                      ? 'bg-emerald-600 text-white ring-4 ring-emerald-50'
                      : isPrevLast
                      ? 'bg-indigo-600 text-white ring-4 ring-indigo-100'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {isLast ? <CheckCircle2 size={16} /> : index + 1}
                </div>
                <div className="mt-4">
                  <p className="text-[10px] font-bold text-slate-400 uppercase">{step.label}</p>
                  <p className="text-xs font-bold text-slate-900">{step.name}</p>
                  <p className="text-xs font-mono text-indigo-600 mt-1">{step.value}</p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function UsageTab() {
  return (
    <div className="space-y-4">
      <div className="text-sm text-slate-600">
        All projects, sites, and environments currently resolving this key.
      </div>
      {USAGE_ROWS.map((row) => (
        <div key={row.join('-')} className="grid grid-cols-5 gap-3 p-3 rounded-lg border border-slate-100 text-sm">
          <span className="font-semibold text-slate-900">{row[0]}</span>
          <span className="text-slate-600">{row[1]}</span>
          <span className="text-slate-600">{row[2]}</span>
          <span className="font-mono text-slate-800">{row[3]}</span>
          <Badge variant={badgeVariant(row[4])}>{row[4]}</Badge>
        </div>
      ))}
    </div>
  );
}

function HistoryTab() {
  return (
    <div className="space-y-4">
      {HISTORY_ENTRIES.map((entry, index) => (
        <div key={entry.version} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="w-3 h-3 rounded-full bg-indigo-500 ring-4 ring-indigo-50" />
            {index < HISTORY_ENTRIES.length - 1 ? <div className="w-0.5 h-14 bg-slate-200" /> : null}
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
  );
}

function DiffTab() {
  return (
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
  );
}

function ApprovalTab() {
  return (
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
            <p className="text-slate-600 mt-1">
              Template impact confirmed. Need Release Manager sign-off before production propagation.
            </p>
          </div>
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-100">
            <p className="font-semibold text-slate-900">alex_devops</p>
            <p className="text-slate-600 mt-1">Change required to reduce timeouts during regional failover.</p>
          </div>
        </div>
      </Card>
    </div>
  );
}

function MetadataCard({ config }) {
  const rows = [
    { label: 'Last Modified', value: config.lastModifiedTime, icon: Clock },
    { label: 'Modified By', value: config.lastModifiedBy, icon: Users },
    { label: 'Environment', value: 'Production', icon: Layers },
    { label: 'Shared Link', value: 'cm-platform.io/config/82', icon: ExternalLink },
  ];

  return (
    <Card className="p-5">
      <h4 className="text-sm font-bold text-slate-900 mb-4">Metadata</h4>
      <div className="space-y-4">
        {rows.map((row) => (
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
  );
}

function UsageVisibilityCard({ config }) {
  return (
    <Card className="p-5 bg-blue-50/60 border-blue-200">
      <div className="flex gap-3">
        <div className="p-2 bg-blue-100 rounded-lg text-blue-600 h-fit">
          <Share2 size={20} />
        </div>
        <div>
          <h4 className="text-sm font-bold text-blue-900">Usage Visibility</h4>
          <p className="text-xs text-blue-700 mt-1">
            {config.usedBy} currently resolve this value through inheritance.
          </p>
        </div>
      </div>
    </Card>
  );
}

function PendingChangeCard() {
  return (
    <Card className="p-5 bg-amber-50/50 border-amber-200">
      <div className="flex gap-3">
        <div className="p-2 bg-amber-100 rounded-lg text-amber-600 h-fit">
          <AlertTriangle size={20} />
        </div>
        <div>
          <h4 className="text-sm font-bold text-amber-900">Pending Change</h4>
          <p className="text-xs text-amber-700 mt-1">
            There is an unapproved production change for this key waiting for Release Manager review.
          </p>
          <button className="text-xs font-bold text-amber-800 mt-3 hover:underline flex items-center gap-1">
            Review CR-892 <ArrowRight size={12} />
          </button>
        </div>
      </div>
    </Card>
  );
}
