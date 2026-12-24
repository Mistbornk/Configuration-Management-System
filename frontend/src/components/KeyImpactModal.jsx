import { useEffect, useMemo, useState } from 'react';
import { fetchProjectScopeConfig } from '../api/projects.js';
import { motion } from 'framer-motion';
import {
  AlertTriangle,
  ArrowRight,
  Box,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Database,
  Edit3,
  FolderTree,
  Layers,
  Lock,
  Radar,
  Share2,
  Target,
  X,
} from 'lucide-react';
import { Badge } from './ui/index.js';
import { analyzeKey } from '../lib/keyImpact.js';
import scrollbar from '../styles/scrollbar.module.css';

function getProjectScopeStatus(project, overridesForKey) {
  const pins = overridesForKey.filter((o) => o.project === project.name);
  const pinIndex = new Map(pins.map((p) => [`${p.site}|${p.env}`, p.defaultValue]));
  const scopes = [];
  (project.scopes ?? []).forEach((scope) => {
      const site = scope.siteName;
      const env = scope.environmentName;
      const pinnedValue = pinIndex.get(`${site}|${env}`);
      scopes.push({
        site,
        env,
        isPinned: pinnedValue !== undefined,
        pinnedValue: pinnedValue ?? null,
      });
  });
  return {
    scopes,
    totalScopes: scopes.length,
    pinnedCount: scopes.filter((s) => s.isPinned).length,
    affectedCount: scopes.filter((s) => !s.isPinned).length,
  };
}

export function KeyImpactModal({
  keyName,
  templates,
  projects,
  initialMode = 'view',
  token,
  canWrite = false,
  onSubmit,
  onClose,
}) {
  const candidates = templates.filter((template) => template.keys.some((key) => key.key === keyName));
  const [sourceId, setSourceId] = useState(candidates[0]?.id ?? '');
  const [loadedProjects, setLoadedProjects] = useState(projects);
  const [loading, setLoading] = useState(Boolean(token));
  const [error, setError] = useState('');
  const [loadFailed, setLoadFailed] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    setLoading(true);
    setLoadFailed(false);
    Promise.all(projects.map(async (project) => ({ ...project,
      scopes: await Promise.all((project.scopes ?? []).map(async (scope) => ({ ...scope,
        sections: (await fetchProjectScopeConfig(project.id, scope.id, token)).sections,
      }))),
    }))).then((rows) => { if (!cancelled) { setLoadedProjects(rows); setError(''); } })
      .catch((failure) => { if (!cancelled) { setError(failure.message); setLoadFailed(true); } })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [projects, token]);
  const impact = useMemo(
    () => analyzeKey(keyName, templates.filter((template) => template.id === sourceId), loadedProjects),
    [keyName, templates, loadedProjects, sourceId],
  );
  const { sources, inheritedBy, overrides, totals } = impact;
  const notDefined = sources.length === 0 && inheritedBy.length === 0 && overrides.length === 0;

  const currentDefault =
    sources[0]?.keys.find((k) => k.key === keyName)?.defaultValue ?? '';
  const sourceTemplateName = sources[0]?.name ?? null;

  const [mode, setMode] = useState(canWrite ? initialMode : 'view');
  const [newValue, setNewValue] = useState(currentDefault);
  const [reason, setReason] = useState('');

  const willReceive = inheritedBy.filter(
    ({ project }) => !overrides.some((override) => override.project === project.name),
  );
  const partiallyReceive = inheritedBy.filter(({ project }) =>
    overrides.some((override) => override.project === project.name),
  );

  const changed = newValue.trim() !== currentDefault.trim();
  const canSubmit = changed && !notDefined && canWrite && !loading && !loadFailed && !submitting;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError('');
    try { await onSubmit?.({
      sourceTemplateId: sourceId,
      keyName,
      from: currentDefault,
      to: newValue,
      reason,
      affectedProjects: willReceive.length + partiallyReceive.length,
      pinnedScopes: overrides.length,
      sourceTemplate: sourceTemplateName,
    }); } catch (failure) { setError(failure.message); }
    finally { setSubmitting(false); }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
      />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[6vh] mx-auto w-[min(880px,92vw)] max-h-[88vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <Header
          keyName={keyName}
          mode={mode}
          onClose={onClose}
          onSwitchMode={setMode}
          canPropose={canWrite && !notDefined && !loading}
        />

        <label className="px-6 py-3 text-sm">Source template
          <select aria-label="Source template" value={sourceId} disabled={submitting} onChange={(event) => {
            setSourceId(event.target.value);
            setNewValue(candidates.find((entry) => entry.id === event.target.value)?.keys.find((key) => key.key === keyName)?.defaultValue ?? '');
          }} className="ml-3 border rounded p-2">
            {candidates.map((template) => <option key={template.id} value={template.id}>{template.name}</option>)}
          </select>
        </label>
        {loading ? <p className="px-6">Loading current scope usage...</p> : null}
        {error ? <p role="alert" className="px-6 text-red-600">{error}</p> : null}

        {mode === 'view' ? (
          <StatsRow totals={totals} />
        ) : (
          <EditorRow
            keyName={keyName}
            currentDefault={currentDefault}
            newValue={newValue}
            onChange={setNewValue}
            sourceTemplate={sourceTemplateName}
          />
        )}

        <div className={`flex-1 overflow-y-auto p-6 space-y-6 ${scrollbar.scrollbar}`}>
          {notDefined ? (
            <EmptyState keyName={keyName} />
          ) : mode === 'view' ? (
            <ViewBody
              keyName={keyName}
              impact={impact}
            />
          ) : (
            <ProposeBody
              keyName={keyName}
              newValue={newValue}
              changed={changed}
              willReceive={willReceive}
              partiallyReceive={partiallyReceive}
              pinned={overrides}
              reason={reason}
              onReasonChange={setReason}
            />
          )}
        </div>

        <Footer
          mode={mode}
          notDefined={notDefined}
          canSubmit={canSubmit}
          onClose={onClose}
          onSwitchMode={setMode}
          onSubmit={handleSubmit}
          affectedCount={willReceive.length + partiallyReceive.length}
          pinnedCount={overrides.length}
        />
      </motion.div>
    </>
  );
}

function Header({ keyName, mode, onClose, onSwitchMode, canPropose }) {
  return (
    <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-2 rounded-lg bg-indigo-600 text-white shrink-0">
          {mode === 'view' ? <Radar size={18} /> : <Edit3 size={18} />}
        </div>
        <div className="min-w-0">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            {mode === 'view' ? 'Key Impact' : 'Propose Change'}
          </p>
          <h3 className="font-bold text-slate-900 font-mono truncate">{keyName}</h3>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <div className="flex items-center p-0.5 rounded-lg bg-slate-100 mr-2">
          <ModeToggle
            active={mode === 'view'}
            onClick={() => onSwitchMode('view')}
            icon={Radar}
            label="Impact"
          />
          <ModeToggle
            active={mode === 'propose'}
            onClick={() => canPropose && onSwitchMode('propose')}
            icon={Edit3}
            label="Change"
            disabled={!canPropose}
          />
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
          <X size={18} className="text-slate-400" />
        </button>
      </div>
    </div>
  );
}

function ModeToggle({ active, onClick, icon: Icon, label, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold transition-colors ${
        disabled
          ? 'text-slate-300 cursor-not-allowed'
          : active
          ? 'bg-white text-indigo-700 shadow-sm'
          : 'text-slate-500 hover:text-slate-700'
      }`}
    >
      <Icon size={12} />
      {label}
    </button>
  );
}

function StatsRow({ totals }) {
  return (
    <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/40 grid grid-cols-4 gap-3">
      <StatCard
        icon={Box}
        tone="indigo"
        label="Defined in"
        value={totals.sources}
        unit={totals.sources === 1 ? 'template' : 'templates'}
      />
      <StatCard
        icon={FolderTree}
        tone="blue"
        label="Inherited by"
        value={totals.inheritedProjects}
        unit={totals.inheritedProjects === 1 ? 'project' : 'projects'}
      />
      <StatCard
        icon={Target}
        tone="amber"
        label="Overridden in"
        value={totals.overrideScopes}
        unit={totals.overrideScopes === 1 ? 'scope' : 'scopes'}
      />
      <StatCard
        icon={Share2}
        tone="rose"
        label="In"
        value={totals.overrideProjects}
        unit={totals.overrideProjects === 1 ? 'project' : 'projects'}
      />
    </div>
  );
}

function EditorRow({ keyName, currentDefault, newValue, onChange, sourceTemplate }) {
  return (
    <div className="px-6 py-4 border-b border-slate-100 bg-indigo-50/30">
      <div className="flex items-center gap-3 mb-3">
        <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Value change
        </p>
        {sourceTemplate ? (
          <span className="text-[10px] text-slate-500">
            Edits the default in{' '}
            <span className="font-semibold text-slate-700">{sourceTemplate}</span>
          </span>
        ) : null}
      </div>

      <div className="flex items-center gap-3">
        <div className="flex-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
            Current
          </p>
          <div className="px-3 py-2 rounded-lg border border-slate-200 bg-white font-mono text-sm text-slate-700 truncate">
            {currentDefault || <span className="text-slate-400">—</span>}
          </div>
        </div>
        <ArrowRight size={16} className="text-slate-400 mt-5 shrink-0" />
        <div className="flex-1">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">
            New
          </p>
          <input
            value={newValue}
            onChange={(e) => onChange(e.target.value)}
            placeholder="Enter new default value"
            className="w-full px-3 py-2 rounded-lg border border-indigo-300 bg-white font-mono text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500/30"
          />
        </div>
      </div>
    </div>
  );
}

function EmptyState({ keyName }) {
  return (
    <div className="p-6 rounded-lg border border-dashed border-slate-200 text-center">
      <p className="text-sm text-slate-500">
        <span className="font-mono font-semibold text-slate-700">{keyName}</span> is not
        referenced by any template, project, or override yet.
      </p>
    </div>
  );
}

function ViewBody({ keyName, impact }) {
  const { sources, inheritedBy, overrides, totals } = impact;

  return (
    <>
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-100 flex gap-3">
        <AlertTriangle className="text-amber-600 shrink-0 mt-0.5" size={18} />
        <p className="text-xs text-amber-800 leading-relaxed">
          Changing <span className="font-mono font-semibold">{keyName}</span> in any source
          template will cascade to{' '}
          <b>
            {totals.inheritedProjects} project{totals.inheritedProjects === 1 ? '' : 's'}
          </b>
          {totals.overrideScopes > 0 ? (
            <>
              {' '}
              except for the{' '}
              <b>
                {totals.overrideScopes} scope{totals.overrideScopes === 1 ? '' : 's'}
              </b>{' '}
              that already override it.
            </>
          ) : (
            '.'
          )}{' '}
          Switch to <b>Change</b> mode to preview a new value.
        </p>
      </div>

      {sources.length > 0 ? (
        <section>
          <SectionLabel
            icon={Box}
            title="Source templates"
            hint="Where the default value is defined"
          />
          <div className="mt-3 space-y-2">
            {sources.map((t) => {
              const def = t.keys.find((k) => k.key === keyName);
              return (
                <div
                  key={t.id}
                  className="p-3 rounded-lg border border-indigo-100 bg-indigo-50/40 flex items-center gap-3"
                >
                  <div className="p-2 rounded bg-indigo-600/10 text-indigo-600 shrink-0">
                    <Box size={14} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-slate-900 truncate">{t.name}</p>
                    <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                      Default: <span className="font-mono">{def?.defaultValue ?? '—'}</span> ·{' '}
                      {t.usedBy} project{t.usedBy === 1 ? '' : 's'} linked
                    </p>
                  </div>
                  <Badge variant={def?.overridable ? 'orange' : 'neutral'}>
                    {def?.overridable ? 'Overridable' : 'Locked'}
                  </Badge>
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {inheritedBy.length > 0 ? (
        <section>
          <SectionLabel
            icon={FolderTree}
            title="Projects that inherit this key"
            hint="Any template change here propagates unless the project overrides the key"
          />
          <div className="mt-3 grid grid-cols-1 md:grid-cols-2 gap-2">
            {inheritedBy.map(({ project, viaTemplates }) => {
              const isOverridden = project.overrides.includes(keyName);
              return (
                <ProjectRow
                  key={project.name}
                  project={project}
                  viaTemplates={viaTemplates}
                  tone={isOverridden ? 'amber' : 'slate'}
                  trailing={
                    isOverridden ? (
                      <Badge variant="orange">Overridden</Badge>
                    ) : (
                      <Badge variant="blue">Inherits</Badge>
                    )
                  }
                />
              );
            })}
          </div>
        </section>
      ) : null}

      {overrides.length > 0 ? (
        <section>
          <SectionLabel
            icon={Target}
            title="Scope-level overrides"
            hint="Projects where the key has been pinned to a specific value — changes to the template will NOT reach these scopes"
          />
          <OverridesTable rows={overrides} />
        </section>
      ) : null}
    </>
  );
}

function ProposeBody({
  keyName,
  newValue,
  changed,
  willReceive,
  partiallyReceive,
  pinned,
  reason,
  onReasonChange,
}) {
  const allAffected = useMemo(
    () => [...willReceive, ...partiallyReceive],
    [willReceive, partiallyReceive],
  );

  const projectStats = useMemo(
    () =>
      allAffected.map(({ project, viaTemplates }) => ({
        project,
        viaTemplates,
        ...getProjectScopeStatus(project, pinned),
      })),
    [allAffected, pinned],
  );

  const totalAffectedScopes = projectStats.reduce((sum, p) => sum + p.affectedCount, 0);
  const totalPinned = pinned.length;

  const [expanded, setExpanded] = useState(() => new Set());
  const toggle = (name) => {
    const next = new Set(expanded);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setExpanded(next);
  };

  return (
    <>
      {!changed ? (
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex gap-3">
          <Edit3 className="text-slate-400 shrink-0 mt-0.5" size={16} />
          <p className="text-xs text-slate-600 leading-relaxed">
            Enter a new value above. The list below will show exactly which scopes receive the
            new value and which stay pinned.
          </p>
        </div>
      ) : (
        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-100 flex gap-3">
          <CheckCircle2 className="text-emerald-600 shrink-0 mt-0.5" size={16} />
          <p className="text-xs text-emerald-800 leading-relaxed">
            <b>{totalAffectedScopes}</b> scope{totalAffectedScopes === 1 ? '' : 's'} across{' '}
            <b>{projectStats.length}</b> project{projectStats.length === 1 ? '' : 's'} will
            receive <span className="font-mono font-semibold">{newValue}</span>.{' '}
            <b>{totalPinned}</b> pinned scope{totalPinned === 1 ? '' : 's'} will stay at their
            overridden value.
          </p>
        </div>
      )}

      {projectStats.length > 0 ? (
        <section>
          <div className="flex items-center justify-between">
            <SectionLabel
              icon={FolderTree}
              title={`Affected projects (${projectStats.length})`}
              hint="Click a project to expand the site × environment breakdown"
              tone="slate"
            />
            <ScopeLegend />
          </div>
          <div className="mt-3 space-y-2">
            {projectStats.map((stat) => (
              <AffectedProjectCard
                key={stat.project.name}
                stat={stat}
                newValue={newValue}
                expanded={expanded.has(stat.project.name)}
                onToggle={() => toggle(stat.project.name)}
              />
            ))}
          </div>
        </section>
      ) : null}

      {pinned.length > 0 ? (
        <section>
          <SectionLabel
            icon={Lock}
            title={`Pinned scopes across all projects (${pinned.length})`}
            hint="Cross-project view of every scope that overrides this key"
            tone="amber"
          />
          <div className="mt-3">
            <OverridesTable rows={pinned} />
          </div>
        </section>
      ) : null}

      <section>
        <SectionLabel icon={Edit3} title="Reason (optional)" hint="Shown on the change request" />
        <textarea
          value={reason}
          onChange={(e) => onReasonChange(e.target.value)}
          placeholder={`Why does ${keyName} need to change?`}
          rows={2}
          className="mt-3 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20 resize-none"
        />
      </section>
    </>
  );
}

function ScopeLegend() {
  return (
    <div className="flex items-center gap-3 text-[10px] text-slate-500">
      <span className="flex items-center gap-1.5">
        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-emerald-100" />
        Receives
      </span>
      <span className="flex items-center gap-1.5">
        <Lock size={10} className="text-amber-500" />
        Pinned
      </span>
    </div>
  );
}

function AffectedProjectCard({ stat, newValue, expanded, onToggle }) {
  const { project, viaTemplates, scopes, totalScopes, pinnedCount, affectedCount } = stat;
  const hasPinned = pinnedCount > 0;

  const bySite = useMemo(() => {
    const map = new Map();
    scopes.forEach((s) => {
      if (!map.has(s.site)) map.set(s.site, []);
      map.get(s.site).push(s);
    });
    return Array.from(map.entries());
  }, [scopes]);

  return (
    <div className="rounded-lg border border-slate-100 bg-white overflow-hidden">
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-3 px-3 py-3 text-left hover:bg-slate-50 transition-colors"
      >
        <div
          className={`p-1.5 rounded border shrink-0 ${
            hasPinned
              ? 'bg-amber-50 text-amber-600 border-amber-200'
              : 'bg-emerald-50 text-emerald-600 border-emerald-200'
          }`}
        >
          <FolderTree size={12} />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-slate-900 truncate">{project.name}</p>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest border border-slate-200 rounded px-1 py-[1px]">
              Project
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            <span className="text-slate-400">Owner:</span>{' '}
            <span className="font-medium text-slate-600">{project.owner}</span>
            <span className="text-slate-300"> · </span>
            via <span className="text-slate-600">{viaTemplates.join(', ')}</span>
          </p>
        </div>
        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <p className="text-xs font-semibold text-emerald-700">
              {affectedCount} of {totalScopes} scope{totalScopes === 1 ? '' : 's'} receive
            </p>
            {hasPinned ? (
              <p className="text-[10px] text-amber-600 mt-0.5">
                {pinnedCount} pinned · stays unchanged
              </p>
            ) : (
              <p className="text-[10px] text-slate-400 mt-0.5">No pins in this project</p>
            )}
          </div>
          <ChevronDown
            size={16}
            className={`text-slate-400 transition-transform ${expanded ? 'rotate-180' : ''}`}
          />
        </div>
      </button>

      {expanded ? (
        <div className="border-t border-slate-100 bg-slate-50/40 px-4 py-3 space-y-2.5">
          {bySite.map(([site, siteScopes]) => (
            <div key={site} className="flex items-center gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-[110px] shrink-0">
                <Database size={11} className="text-slate-400" />
                <span className="text-[11px] font-semibold text-slate-700 truncate">{site}</span>
              </div>
              <div className="flex items-center gap-1.5 flex-wrap">
                {siteScopes.map((s) => (
                  <ScopeChip key={`${site}|${s.env}`} scope={s} newValue={newValue} />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ScopeChip({ scope, newValue }) {
  const isProd = scope.env === 'Production';
  if (scope.isPinned) {
    return (
      <span
        title={`Pinned at ${scope.pinnedValue} — will not change`}
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border bg-amber-50 border-amber-200 text-amber-800"
      >
        <Lock size={10} />
        {scope.env}
        <span className="font-mono text-amber-600">· {scope.pinnedValue}</span>
      </span>
    );
  }
  return (
    <span
      title={`Will receive new value${newValue ? ` (${newValue})` : ''}`}
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium border ${
        isProd
          ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
          : 'bg-emerald-50/60 border-emerald-100 text-emerald-700'
      }`}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
      {scope.env}
    </span>
  );
}

function OverridesTable({ rows }) {
  return (
    <div className="rounded-lg border border-slate-200 overflow-hidden">
      <table className="w-full text-sm">
        <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
          <tr>
            <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest">
              Project
            </th>
            <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest">Site</th>
            <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest">
              Environment
            </th>
            <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-widest">
              Pinned value
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((o, i) => (
            <tr key={`${o.project}-${i}`} className="hover:bg-amber-50/30">
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-2 text-slate-800 font-semibold">
                  <FolderTree size={12} className="text-slate-400" />
                  {o.project}
                </div>
              </td>
              <td className="px-4 py-2.5">
                {o.site ? (
                  <div className="flex items-center gap-1.5 text-xs text-slate-600">
                    <Database size={11} className="text-slate-400" />
                    {o.site}
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                )}
              </td>
              <td className="px-4 py-2.5">
                {o.env ? (
                  <div className="flex items-center gap-1.5 text-xs">
                    <Layers size={11} className="text-slate-400" />
                    <span
                      className={
                        o.env === 'Production'
                          ? 'text-emerald-700 font-semibold'
                          : 'text-slate-600'
                      }
                    >
                      {o.env}
                    </span>
                  </div>
                ) : (
                  <span className="text-xs text-slate-400">—</span>
                )}
              </td>
              <td className="px-4 py-2.5 font-mono text-xs text-slate-500 truncate max-w-[220px]">
                {o.defaultValue}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Footer({
  mode,
  notDefined,
  canSubmit,
  onClose,
  onSwitchMode,
  onSubmit,
  affectedCount,
  pinnedCount,
}) {
  return (
    <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between">
      {mode === 'view' ? (
        <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
          <ChevronRight size={11} className="text-slate-300" />
          Use this view before opening a change request — it shows the full blast radius.
        </p>
      ) : (
        <p className="text-[11px] text-slate-500">
          Submitting creates a Change Request for review. {affectedCount} affected,{' '}
          {pinnedCount} pinned.
        </p>
      )}
      <div className="flex gap-2">
        <button
          onClick={onClose}
          className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100"
        >
          Cancel
        </button>
        {mode === 'view' ? (
          <button
            disabled={notDefined}
            onClick={() => onSwitchMode('propose')}
            className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed flex items-center gap-2"
          >
            <Edit3 size={14} /> Propose change
          </button>
        ) : (
          <button
            disabled={!canSubmit}
            onClick={onSubmit}
            className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Submit change request
          </button>
        )}
      </div>
    </div>
  );
}

function ProjectRow({ project, viaTemplates = [], tone = 'slate', footerNote, trailing }) {
  const toneClasses = {
    slate: 'border-slate-100 bg-white',
    emerald: 'border-emerald-100 bg-emerald-50/50',
    blue: 'border-blue-100 bg-blue-50/40',
    amber: 'border-amber-100 bg-amber-50/40',
  }[tone];

  const iconBg = {
    slate: 'bg-slate-50 text-slate-500 border-slate-200',
    emerald: 'bg-white text-emerald-600 border-emerald-200',
    blue: 'bg-white text-blue-600 border-blue-200',
    amber: 'bg-white text-amber-600 border-amber-200',
  }[tone];

  const templateList = viaTemplates.join(', ');

  return (
    <div className={`p-3 rounded-lg border flex items-start justify-between gap-3 ${toneClasses}`}>
      <div className="flex items-start gap-2.5 min-w-0 flex-1">
        <div className={`p-1.5 rounded border shrink-0 mt-0.5 ${iconBg}`}>
          <FolderTree size={12} />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold text-slate-900 truncate">{project.name}</p>
            <span className="text-[9px] font-bold text-slate-400 uppercase tracking-widest border border-slate-200 rounded px-1 py-[1px]">
              Project
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-0.5 truncate">
            <span className="text-slate-400">Owner:</span>{' '}
            <span className="font-medium text-slate-600">{project.owner}</span>
            <span className="text-slate-300"> · </span>
            {project.sites.length} site{project.sites.length === 1 ? '' : 's'} ×{' '}
            {project.environments.length} env
            {project.environments.length === 1 ? '' : 's'}
          </p>
          {templateList ? (
            <p className="text-[10px] text-slate-400 mt-0.5 truncate">
              <span className="text-slate-400">via template:</span>{' '}
              <span className="text-slate-500">{templateList}</span>
              {footerNote ? <span className="text-slate-400"> · {footerNote}</span> : null}
            </p>
          ) : footerNote ? (
            <p className="text-[10px] text-slate-400 mt-0.5 truncate">{footerNote}</p>
          ) : null}
        </div>
      </div>
      {trailing ? <div className="shrink-0 pt-0.5">{trailing}</div> : null}
    </div>
  );
}

function StatCard({ icon: Icon, tone, label, value, unit }) {
  const toneClasses = {
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-100',
    blue: 'bg-blue-50 text-blue-700 border-blue-100',
    amber: 'bg-amber-50 text-amber-700 border-amber-100',
    rose: 'bg-rose-50 text-rose-700 border-rose-100',
  }[tone];

  return (
    <div className={`rounded-lg border p-3 flex items-start gap-3 ${toneClasses}`}>
      <div className="p-1.5 rounded bg-white/60 shrink-0">
        <Icon size={14} />
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-bold uppercase tracking-widest opacity-80">{label}</p>
        <p className="text-xl font-bold leading-tight mt-1">
          {value} <span className="text-xs font-semibold opacity-70">{unit}</span>
        </p>
      </div>
    </div>
  );
}

function SectionLabel({ icon: Icon, title, hint, tone = 'slate' }) {
  const toneColor = {
    slate: 'text-slate-500',
    emerald: 'text-emerald-600',
    amber: 'text-amber-600',
    blue: 'text-blue-600',
  }[tone];

  return (
    <div className="flex items-start gap-2">
      <Icon size={14} className={`${toneColor} mt-0.5 shrink-0`} />
      <div>
        <p className="text-sm font-bold text-slate-800">{title}</p>
        {hint ? <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p> : null}
      </div>
    </div>
  );
}
