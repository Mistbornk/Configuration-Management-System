import { useEffect, useState } from 'react';
import { Copy, FolderTree, GitPullRequest, History } from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import { fetchChangeRequests } from '../api/changeRequests.js';
import { normalizeProject } from '../api/projects.js';
import { fetchCatalogPage, fetchCatalogSummary } from '../api/catalog.js';
import { fetchSessions } from '../api/versions.js';
import { PAGES } from '../data/navigation.js';

function formatDate(iso) {
  if (!iso) return '';
  const [date, time = ''] = String(iso).split('T');
  return `${date} ${time.slice(0, 5)}`.trim();
}

function parseSessionTitle(title) {
  if (!title) return { title: '(untitled change)' };
  const restore = title.match(/^Restore template (.+?) to v(\d+) from Template: \1$/);
  if (restore) return { title: `Restore ${restore[1]}`, version: `v${restore[2]}` };
  const templatePrefix = title.match(/^Template: (.+)$/);
  if (templatePrefix) return { title: templatePrefix[1] };
  return { title };
}

function CardHeader({ title, onViewAll }) {
  return (
    <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
      <h3 className="font-semibold text-slate-900">{title}</h3>
      <button
        onClick={onViewAll}
        className="text-xs text-indigo-600 font-medium hover:underline"
      >
        View All
      </button>
    </div>
  );
}

const SESSION_TYPE_STYLE = {
  cr: 'bg-indigo-50 text-indigo-700',
  direct: 'bg-slate-100 text-slate-600',
  rollback: 'bg-amber-50 text-amber-700',
  system: 'bg-slate-100 text-slate-500',
};

const SESSION_TYPE_LABEL = {
  cr: 'CR',
  direct: 'Direct',
  rollback: 'Rollback',
  system: 'System',
};

function countBy(items, keyFn) {
  return items.reduce((acc, item) => {
    const key = keyFn(item) ?? 'Unknown';
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
}

function TilePopover({ align = 'left', rows, emptyText }) {
  const positionClass = align === 'right' ? 'right-0' : 'left-0';
  return (
    <div
      className={`absolute ${positionClass} top-full mt-2 w-72 bg-white border border-slate-200 rounded-xl shadow-lg z-20 overflow-hidden`}
    >
      {rows.length === 0 ? (
        <p className="px-4 py-6 text-xs text-slate-400 text-center">{emptyText}</p>
      ) : (
        <div className="divide-y divide-slate-100">
          {rows.map((r) => (
            <div
              key={r.label}
              className="px-4 py-2.5 flex items-center justify-between text-sm"
            >
              <span className="text-slate-700 truncate mr-3">{r.label}</span>
              <span className="text-slate-900 font-medium tabular-nums shrink-0">{r.value}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function Dashboard({ onNavigate, onOpenRequests, token }) {
  const [requests, setRequests] = useState([]);
  const [projects, setProjects] = useState([]);
  const [catalogSummary, setCatalogSummary] = useState(null);
  const [sessions, setSessions] = useState([]);
  const [loadError, setLoadError] = useState(null);
  const [hoveredTile, setHoveredTile] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    Promise.allSettled([
      fetchChangeRequests(token),
      fetchCatalogPage('projects', token, { size: 8 }),
      fetchCatalogSummary(token),
      fetchSessions(token),
    ]).then((results) => {
      if (cancelled) return;
      const [reqRes, projRes, tplRes, sesRes] = results;
      if (reqRes.status === 'fulfilled') setRequests(reqRes.value);
      if (projRes.status === 'fulfilled') setProjects(projRes.value.items.map(normalizeProject));
      if (tplRes.status === 'fulfilled') setCatalogSummary(tplRes.value);
      if (sesRes.status === 'fulfilled') setSessions(sesRes.value);
      const failed = results.find((r) => r.status === 'rejected');
      if (failed) setLoadError(failed.reason?.message ?? 'Failed to load');
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const pendingRequests = requests.filter((r) => r.status === 'pending').length;
  const recentRequests = requests.slice(0, 6);
  const recentSessions = sessions.slice(0, 6);
  const projectRows = projects.slice(0, 8);

  const templateDetailRows = catalogSummary?.templatesByType?.slice(0, 6) ?? [];

  const projectDetailRows = projects.slice(0, 6).map((p) => ({
    label: p.name,
    value: `${p.scopes?.length ?? 0} scopes`,
  }));

  const requestsByStatus = countBy(requests, (r) => r.status);
  const requestDetailRows = ['pending', 'approved', 'rejected'].map((status) => ({
    label: status[0].toUpperCase() + status.slice(1),
    value: requestsByStatus[status] ?? 0,
  }));

  const sessionsByType = countBy(sessions, (s) => s.type ?? 'system');
  const versionDetailRows = ['cr', 'direct', 'rollback', 'system']
    .filter((t) => (sessionsByType[t] ?? 0) > 0)
    .map((t) => ({ label: SESSION_TYPE_LABEL[t], value: sessionsByType[t] }));

  const tiles = [
    {
      page: PAGES.TEMPLATES,
      icon: Copy,
      label: 'Templates',
      value: catalogSummary?.templates,
      detailRows: templateDetailRows,
      emptyText: 'No templates yet.',
    },
    {
      page: PAGES.PROJECTS,
      icon: FolderTree,
      label: 'Projects',
      value: catalogSummary?.projects,
      detailRows: projectDetailRows,
      emptyText: 'No projects yet.',
    },
    {
      page: PAGES.REQUESTS,
      icon: GitPullRequest,
      label: 'Requests',
      value: requests.length,
      attention: pendingRequests ? `${pendingRequests} pending` : null,
      onClick: pendingRequests ? () => onOpenRequests('pending') : undefined,
      detailRows: requestDetailRows,
      emptyText: 'No requests yet.',
    },
    {
      page: PAGES.VERSIONS,
      icon: History,
      label: 'Versions',
      value: sessions.length,
      detailRows: versionDetailRows,
      emptyText: 'No activity yet.',
    },
  ];

  return (
    <div className="space-y-6">
      <SectionHeader title="Dashboard" />

      {loadError ? (
        <Card className="px-5 py-3 text-xs text-rose-600">
          Some data failed to load: {loadError}
        </Card>
      ) : null}

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {tiles.map((tile, index) => {
          const handleClick = tile.onClick ?? (() => onNavigate(tile.page));
          const isHovered = hoveredTile === tile.page;
          const popoverAlign = index >= tiles.length / 2 ? 'right' : 'left';
          return (
            <div
              key={tile.page}
              className="relative"
            >
              <button
                type="button"
                onClick={handleClick}
                onMouseEnter={() => setHoveredTile(tile.page)}
                onMouseLeave={() => setHoveredTile(null)}
                onFocus={() => setHoveredTile(tile.page)}
                onBlur={() => setHoveredTile(null)}
                className="w-full text-left bg-white border border-slate-200 rounded-xl shadow-sm px-4 py-4 hover:border-indigo-300 hover:shadow transition"
              >
                <div className="flex items-center gap-2 text-slate-500">
                  <tile.icon size={16} />
                  <span className="text-xs font-medium uppercase tracking-wider">{tile.label}</span>
                </div>
                <p className="text-3xl font-semibold text-slate-900 mt-2">
                  {tile.value ?? <span className="text-slate-300">—</span>}
                </p>
                {tile.attention ? (
                  <p className="text-xs text-amber-600 mt-1">{tile.attention}</p>
                ) : null}
              </button>
              {isHovered ? (
                <TilePopover
                  align={popoverAlign}
                  rows={tile.detailRows}
                  emptyText={tile.emptyText}
                />
              ) : null}
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <Card className="xl:col-span-7 overflow-hidden flex flex-col">
          <CardHeader
            title="Recent Change Requests"
            onViewAll={() => onNavigate(PAGES.REQUESTS)}
          />
          {recentRequests.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center px-5 py-10 text-center">
              <GitPullRequest size={32} className="text-slate-300 mb-3" />
              <p className="text-sm text-slate-500">No change requests yet.</p>
              <button
                onClick={() => onNavigate(PAGES.REQUESTS)}
                className="mt-3 text-xs text-indigo-600 font-medium hover:underline"
              >
                Open Requests →
              </button>
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-slate-500 text-left">
                <tr>
                  <th className="px-5 py-3 font-medium">ID</th>
                  <th className="px-5 py-3 font-medium">Title</th>
                  <th className="px-5 py-3 font-medium">Target</th>
                  <th className="px-5 py-3 font-medium">Submitted</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-600">
                {recentRequests.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => onNavigate(PAGES.REQUESTS)}
                    className="hover:bg-slate-50 cursor-pointer"
                  >
                    <td className="px-5 py-3 font-mono text-xs">{row.id.slice(0, 8)}</td>
                    <td className="px-5 py-3 font-medium text-slate-900">{row.title}</td>
                    <td className="px-5 py-3 text-xs">{row.targetLabel}</td>
                    <td className="px-5 py-3 text-xs text-slate-400">{formatDate(row.createdAt)}</td>
                    <td className="px-5 py-3">
                      <Badge variant={badgeVariant(row.status)}>{row.status}</Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </Card>

        <Card className="xl:col-span-5 overflow-hidden">
          <CardHeader title="Recent Activity" onViewAll={() => onNavigate(PAGES.VERSIONS)} />
          <div className="divide-y divide-slate-100">
            {recentSessions.length === 0 ? (
              <p className="px-5 py-8 text-center text-xs text-slate-400">No activity yet.</p>
            ) : (
              recentSessions.map((session) => {
                const typeKey = session.type ?? 'system';
                const typeStyle = SESSION_TYPE_STYLE[typeKey] ?? SESSION_TYPE_STYLE.system;
                const typeLabel = SESSION_TYPE_LABEL[typeKey] ?? typeKey;
                const { title, version } = parseSessionTitle(session.title);
                return (
                  <button
                    key={session.id}
                    type="button"
                    onClick={() => onNavigate(PAGES.VERSIONS)}
                    className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-start gap-3"
                  >
                    <div className="shrink-0 mt-0.5 flex items-center gap-1">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-wider ${typeStyle}`}
                      >
                        {typeLabel}
                      </span>
                      {version ? (
                        <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-mono font-semibold">
                          {version}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-slate-900 truncate">{title}</p>
                      <p className="text-xs text-slate-500 truncate">
                        {session.actor?.name ?? 'system'}
                        {session.changeCount ? ` · ${session.changeCount} change${session.changeCount === 1 ? '' : 's'}` : ''}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-slate-400">{session.time}</span>
                  </button>
                );
              })
            )}
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader title="Projects" onViewAll={() => onNavigate(PAGES.PROJECTS)} />
        <div className="divide-y divide-slate-100">
          {projectRows.length === 0 ? (
            <p className="px-5 py-8 text-center text-xs text-slate-400">No projects yet.</p>
          ) : (
            projectRows.map((project) => (
              <button
                key={project.id}
                type="button"
                onClick={() => onNavigate(PAGES.PROJECTS)}
                className="w-full text-left px-5 py-3 hover:bg-slate-50 flex items-center gap-4"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900 truncate">{project.name}</p>
                  <p className="text-xs text-slate-500 font-mono truncate">{project.code}</p>
                </div>
                <div className="shrink-0 text-xs text-slate-500">
                  <span className="font-medium text-slate-900">{project.scopes?.length ?? 0}</span> scopes
                  <span className="mx-2 text-slate-300">·</span>
                  <span className="font-medium text-slate-900">{project.templates?.length ?? 0}</span> templates
                </div>
              </button>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
