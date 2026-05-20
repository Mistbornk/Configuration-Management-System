import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Copy,
  GitPullRequest,
  Info,
  ShieldCheck,
} from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { fetchChangeRequests } from '../api/changeRequests.js';
import { PAGES } from '../data/navigation.js';

const STATS = [
  { label: 'Pending Approvals', value: '12', icon: ShieldCheck, color: 'text-amber-600', trend: '3 high-risk requests' },
  { label: 'Shared Configs In Use', value: '842', icon: Copy, color: 'text-blue-600', trend: 'Across 24 projects' },
  { label: 'Recent Changes', value: '156', icon: GitPullRequest, color: 'text-emerald-600', trend: 'Last 24 hours' },
  { label: 'Failed Exports', value: '2', icon: AlertTriangle, color: 'text-rose-600', trend: 'Deployment blocking' },
];

const HIGH_RISK = [
  { name: 'DB_TIMEOUT', risk: 'High Risk', projects: 4, impact: 'Production inheritance changed' },
  { name: 'AUTH_SECRET_KEY', risk: 'High Risk', projects: 42, impact: 'Shared secret rotation pending' },
  { name: 'KAFKA_RETENTION_MS', risk: 'Medium', projects: 5, impact: 'Template default updated' },
];

const APPROVAL_ACTIVITY = [
  { title: 'CR-891 approved by secops_lead', time: '42m ago', tone: 'green' },
  { title: 'CR-892 awaiting Release Manager approval', time: '4h ago', tone: 'orange' },
  { title: 'CR-890 rejected after staging review', time: '1d ago', tone: 'red' },
];

const EXPORT_ACTIVITY = [
  { file: 'core-api-prod.yaml', scope: 'Core API / US-West / Prod', result: 'Success' },
  { file: 'inventory-staging.env', scope: 'Inventory API / APAC / Staging', result: 'Failed' },
  { file: 'admin-ui-prod.properties', scope: 'Admin UI / Global / Prod', result: 'Success' },
];

const toneDot = {
  green: 'bg-emerald-500',
  orange: 'bg-amber-500',
  red: 'bg-rose-500',
};

function formatDate(iso) {
  if (!iso) return '';
  const [date, time = ''] = String(iso).split('T');
  return `${date} ${time.slice(0, 5)}`.trim();
}

export function Dashboard({ onNavigate, onOpenRequests, token }) {
  const [recentRequests, setRecentRequests] = useState([]);
  const [requestsError, setRequestsError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetchChangeRequests(token)
      .then((rows) => {
        if (!cancelled) setRecentRequests(rows.slice(0, 6));
      })
      .catch((error) => {
        if (!cancelled) setRequestsError(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  return (
    <div className="space-y-6">
      <SectionHeader
        title="Dashboard"
        description="Overview of platform health, approvals, and deployment-ready exports."
      />

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
        {STATS.map((stat) => (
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
            <button
              onClick={() => onNavigate(PAGES.REQUESTS)}
              className="text-xs text-indigo-600 font-medium hover:underline"
            >
              View All
            </button>
          </div>
          <table className="w-full text-sm">
            <thead className="bg-slate-50 text-slate-500 text-left">
              <tr>
                <th className="px-5 py-3 font-medium">Request</th>
                <th className="px-5 py-3 font-medium">Title</th>
                <th className="px-5 py-3 font-medium">Target</th>
                <th className="px-5 py-3 font-medium">Submitted</th>
                <th className="px-5 py-3 font-medium">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-600">
              {requestsError ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-rose-600">
                    Failed to load change requests: {requestsError}
                  </td>
                </tr>
              ) : recentRequests.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-xs text-slate-400">
                    No change requests yet.
                  </td>
                </tr>
              ) : (
                recentRequests.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onNavigate(PAGES.REQUESTS)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-5 py-3 font-mono text-xs">{row.id.slice(0, 8)}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">{row.title}</td>
                    <td className="px-5 py-3 text-xs">{row.targetLabel}</td>
                    <td className="px-5 py-3 text-xs text-slate-400">
                      {formatDate(row.createdAt)}
                    </td>
                    <td className="px-5 py-3">
                      <Badge variant={badgeVariant(row.status)}>{row.status}</Badge>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </Card>

        <Card className="xl:col-span-5">
          <div className="px-5 py-4 border-b border-slate-100">
            <h3 className="font-semibold text-slate-900">High-Risk Shared Config Changes</h3>
          </div>
          <div className="p-5 space-y-4">
            {HIGH_RISK.map((item) => (
              <div
                key={item.name}
                className="flex items-start justify-between p-3 rounded-lg border border-slate-100 bg-slate-50"
              >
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
            <button
              onClick={() => onOpenRequests('waiting')}
              className="text-xs text-indigo-600 font-medium hover:underline"
            >
              Open Reviewer Queue
            </button>
          </div>
          <div className="p-5 space-y-4">
            {APPROVAL_ACTIVITY.map((item) => (
              <div key={item.title} className="flex items-center justify-between p-3 border border-slate-100 rounded-lg">
                <div className="flex items-center gap-3">
                  <div className={`w-2.5 h-2.5 rounded-full ${toneDot[item.tone]}`} />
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
            <button
              onClick={() => onNavigate(PAGES.EXPORTS)}
              className="text-xs text-indigo-600 font-medium hover:underline"
            >
              View Export Console
            </button>
          </div>
          <div className="p-5 space-y-4">
            {EXPORT_ACTIVITY.map((item) => (
              <div
                key={item.file}
                className="flex items-center justify-between p-3 rounded-lg border border-slate-100 bg-slate-50"
              >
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
}
