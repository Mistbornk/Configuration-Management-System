import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  Clock,
  Database,
  FolderTree,
  GitPullRequest,
  Layers,
  Search,
  Share2,
  X,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { changeRequestRows } from '../data/changeRequests.js';

const CURRENT_USER = 'alex_devops';

const FILTERS = [
  { id: 'all', label: 'All' },
  { id: 'waiting', label: 'Waiting for me' },
  { id: 'mine', label: 'Mine' },
  { id: 'closed', label: 'Closed' },
];

const DRAWER_TABS = [
  { id: 'summary', label: 'Summary' },
  { id: 'impact', label: 'Impact' },
  { id: 'diff', label: 'Diff' },
  { id: 'history', label: 'History' },
];

function applyFilter(rows, filter) {
  switch (filter) {
    case 'waiting':
      return rows.filter((r) => r.status === 'Pending');
    case 'mine':
      return rows.filter((r) => r.submittedBy === CURRENT_USER);
    case 'closed':
      return rows.filter((r) => r.status === 'Approved' || r.status === 'Rejected');
    default:
      return rows;
  }
}

export function Requests({ defaultFilter = 'all', onApprove }) {
  const [filter, setFilter] = useState(defaultFilter);
  const [selectedId, setSelectedId] = useState(null);

  const filtered = useMemo(() => applyFilter(changeRequestRows, filter), [filter]);
  const selected = changeRequestRows.find((r) => r.id === selectedId) ?? null;

  const counts = useMemo(
    () => ({
      all: changeRequestRows.length,
      waiting: applyFilter(changeRequestRows, 'waiting').length,
      mine: applyFilter(changeRequestRows, 'mine').length,
      closed: applyFilter(changeRequestRows, 'closed').length,
    }),
    [],
  );

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Requests"
        description="Change requests and approvals in one place. Use the tabs to focus on what needs your attention."
      />

      <Card className="mb-4 p-1 flex flex-wrap gap-1 bg-slate-50/50 w-fit">
        {FILTERS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setFilter(tab.id)}
            className={`px-4 py-2 rounded-md text-sm font-medium transition-colors flex items-center gap-2 ${
              filter === tab.id ? 'bg-white shadow-sm text-slate-900' : 'text-slate-500 hover:text-slate-700'
            }`}
          >
            <span>{tab.label}</span>
            <span
              className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full ${
                filter === tab.id ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-200 text-slate-500'
              }`}
            >
              {counts[tab.id]}
            </span>
          </button>
        ))}
      </Card>

      <Card className="mb-4 p-3 flex items-center gap-3 bg-slate-50/50">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search by title, config key, submitter..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-3 font-semibold">Request</th>
              <th className="px-5 py-3 font-semibold">Scope</th>
              <th className="px-5 py-3 font-semibold">Submitted</th>
              <th className="px-5 py-3 font-semibold">Risk</th>
              <th className="px-5 py-3 font-semibold">Status</th>
              <th className="px-5 py-3 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-sm text-slate-400">
                  Nothing here. Try another filter.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr
                  key={row.id}
                  onClick={() => setSelectedId(row.id)}
                  className="cursor-pointer hover:bg-indigo-50/30 transition-colors group"
                >
                  <td className="px-5 py-4">
                    <div className="flex flex-col">
                      <span className="text-xs font-mono text-slate-400">{row.id}</span>
                      <span className="font-semibold text-slate-900">{row.title}</span>
                    </div>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">{row.scope}</td>
                  <td className="px-5 py-4 text-xs text-slate-500">
                    <div>{row.submittedBy}</div>
                    <div className="text-slate-400">{row.submittedTime}</div>
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant={badgeVariant(row.risk)}>{row.risk}</Badge>
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant={badgeVariant(row.status)}>{row.status}</Badge>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-400 inline-block" />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </Card>

      <AnimatePresence>
        {selected ? (
          <RequestDrawer request={selected} onClose={() => setSelectedId(null)} onApprove={onApprove} />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function RequestDrawer({ request, onClose, onApprove }) {
  const [tab, setTab] = useState('summary');
  const canAct = request.status === 'Pending';

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/10 backdrop-blur-[2px] z-20"
      />
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className="absolute right-0 top-0 bottom-0 w-[560px] bg-white shadow-2xl border-l border-slate-200 z-30 flex flex-col"
      >
        <DrawerHeader request={request} onClose={onClose} />

        <div className="flex px-6 border-b border-slate-100 bg-slate-50/30">
          {DRAWER_TABS.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`py-3 px-4 text-xs font-bold border-b-2 transition-all ${
                tab === t.id
                  ? 'border-indigo-600 text-indigo-600'
                  : 'border-transparent text-slate-400 hover:text-slate-600'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {tab === 'summary' ? <SummaryTab request={request} /> : null}
          {tab === 'impact' ? <ImpactTab request={request} /> : null}
          {tab === 'diff' ? <DiffTab request={request} /> : null}
          {tab === 'history' ? <HistoryTab request={request} /> : null}
        </div>

        {canAct ? <ActionFooter onApprove={onApprove} /> : null}
      </motion.div>
    </>
  );
}

function DrawerHeader({ request, onClose }) {
  return (
    <div className="p-6 border-b border-slate-100">
      <div className="flex items-start justify-between">
        <div className="flex items-start gap-3 min-w-0">
          <div className="p-2.5 rounded-lg bg-indigo-600 text-white shrink-0">
            <GitPullRequest size={20} />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-400 mb-1">
              <span className="font-mono">{request.id}</span>
              <span>•</span>
              <span className="truncate">{request.submittedBy}</span>
              <span>•</span>
              <span>{request.submittedTime}</span>
            </div>
            <h3 className="font-bold text-lg text-slate-900 leading-tight">{request.title}</h3>
            <div className="flex items-center gap-2 mt-3">
              <Badge variant={badgeVariant(request.risk)}>{request.risk}</Badge>
              <Badge variant={badgeVariant(request.status)}>{request.status}</Badge>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md shrink-0">
          <X size={18} className="text-slate-400" />
        </button>
      </div>
    </div>
  );
}

function SummaryTab({ request }) {
  return (
    <div className="space-y-5">
      <div>
        <Label>What</Label>
        <p className="text-sm text-slate-700 mt-1">{request.summary}</p>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Scope" value={request.scope} />
        <Field label="Approvers" value={request.approvers.join(', ')} />
      </div>
      <div>
        <Label>Linked Configs</Label>
        <div className="flex flex-wrap gap-2 mt-2">
          {request.linkedConfigs.map((key) => (
            <span key={key} className="font-mono text-xs px-2 py-1 rounded-md bg-slate-100 text-slate-700">
              {key}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function ImpactTab({ request }) {
  const stats = [
    { label: 'Projects', value: request.impact.projects, icon: FolderTree },
    { label: 'Sites', value: request.impact.sites, icon: Database },
    { label: 'Environments', value: request.impact.envs, icon: Layers },
    { label: 'Shared', value: request.impact.shared ? 'Yes' : 'No', icon: Share2 },
  ];

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3">
        {stats.map((s) => (
          <div key={s.label} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
            <div className="flex items-center gap-2 text-slate-500 text-xs mb-1">
              <s.icon size={14} /> {s.label}
            </div>
            <p className="text-xl font-bold text-slate-900">{s.value}</p>
          </div>
        ))}
      </div>

      {request.risk === 'High Risk' ? (
        <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 flex gap-2">
          <AlertTriangle className="text-rose-500 shrink-0 mt-0.5" size={16} />
          <p className="text-xs text-rose-700 leading-relaxed">
            This change affects a shared template lineage and will propagate to multiple production environments.
          </p>
        </div>
      ) : null}

      <div>
        <Label>Source Context</Label>
        <p className="text-xs text-slate-700 mt-2 p-3 rounded-lg border border-slate-100 bg-slate-50 leading-relaxed">
          {request.sourceContext}
        </p>
      </div>
    </div>
  );
}

function DiffTab({ request }) {
  return (
    <div className="space-y-3">
      {request.diffs.map((d) => (
        <div key={d.key} className="rounded-lg border border-slate-200 overflow-hidden font-mono text-xs">
          <div className="px-4 py-2 bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold">
            {d.key}
          </div>
          <div className="flex bg-rose-50/50">
            <div className="w-8 bg-rose-100/50 px-2 py-2 text-rose-400 border-r border-rose-100 text-right">-</div>
            <div className="px-4 py-2 text-slate-500 line-through">{d.before}</div>
          </div>
          <div className="flex bg-emerald-50/50">
            <div className="w-8 bg-emerald-100/50 px-2 py-2 text-emerald-400 border-r border-emerald-100 text-right">
              +
            </div>
            <div className="px-4 py-2 text-slate-900 font-bold">{d.after}</div>
          </div>
        </div>
      ))}
    </div>
  );
}

function HistoryTab({ request }) {
  return (
    <div className="space-y-3">
      {request.history.map((h, index) => {
        const stateColor =
          h.state === 'done'
            ? 'bg-emerald-500 ring-emerald-100'
            : h.state === 'rejected'
            ? 'bg-rose-500 ring-rose-100'
            : 'bg-amber-500 ring-amber-100';

        return (
          <div key={`${h.user}-${index}`} className="flex gap-3">
            <div className="flex flex-col items-center">
              <div className={`w-3 h-3 rounded-full ring-4 ${stateColor}`} />
              {index < request.history.length - 1 ? <div className="w-0.5 flex-1 bg-slate-200" /> : null}
            </div>
            <div className="flex-1 pb-4">
              <p className="text-sm font-semibold text-slate-900">{h.user}</p>
              <p className="text-xs text-slate-600 mt-0.5">{h.action}</p>
              {h.time ? (
                <p className="text-xs text-slate-400 mt-1 flex items-center gap-1">
                  <Clock size={11} /> {h.time}
                </p>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
}

function ActionFooter({ onApprove }) {
  return (
    <div className="border-t border-slate-200 bg-slate-50/50 p-4 space-y-3">
      <textarea
        placeholder="Add a comment (optional)..."
        className="w-full p-2.5 rounded-lg border border-slate-200 text-sm h-16 resize-none focus:ring-2 focus:ring-indigo-500/20 focus:outline-none bg-white"
      />
      <div className="flex gap-2">
        <button className="flex-1 py-2.5 bg-white border border-rose-200 text-rose-600 rounded-lg text-sm font-bold hover:bg-rose-50 transition-colors">
          Reject
        </button>
        <button
          onClick={onApprove}
          className="flex-1 py-2.5 bg-emerald-600 text-white rounded-lg text-sm font-bold hover:bg-emerald-700 shadow-sm flex items-center justify-center gap-2"
        >
          <CheckCircle2 size={16} /> Approve
        </button>
      </div>
    </div>
  );
}

function Label({ children }) {
  return (
    <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block">{children}</label>
  );
}

function Field({ label, value }) {
  return (
    <div>
      <Label>{label}</Label>
      <p className="text-sm text-slate-700 mt-1">{value}</p>
    </div>
  );
}
