import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Bell,
  ChevronDown,
  Database,
  FolderTree,
  Layers,
  Search,
  X,
} from 'lucide-react';

export function TopBar({ scopeAware, scope, projects, onScopeChange }) {
  return (
    <header className="h-16 border-b border-slate-200 bg-white/80 backdrop-blur-md flex items-center justify-between px-8 sticky top-0 z-10">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {scopeAware && scope ? (
          <ScopePill scope={scope} projects={projects} onChange={onScopeChange} />
        ) : (
          <ScopelessHint />
        )}
        <div className="relative hidden xl:block ml-2 w-full max-w-md">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Global search for keys, templates, change requests, projects..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className="relative">
          <Bell size={20} className="text-slate-400 hover:text-slate-600 cursor-pointer" />
          <div className="absolute top-0 right-0 w-2 h-2 bg-rose-500 rounded-full border-2 border-white" />
        </div>
      </div>
    </header>
  );
}

function ScopelessHint() {
  return (
    <span className="text-xs text-slate-400 px-3 py-1.5 rounded-md bg-slate-50 border border-dashed border-slate-200">
      Cross-project view — scope selector not applicable
    </span>
  );
}

function ScopePill({ scope, projects, onChange }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const handler = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  return (
    <div className="relative" ref={ref}>
      <button
        onClick={() => setOpen((v) => !v)}
        className={`flex items-center gap-2 pl-3 pr-2 py-1.5 rounded-lg border text-sm transition-colors ${
          open
            ? 'border-indigo-300 bg-indigo-50/60'
            : 'border-slate-200 bg-slate-50 hover:border-slate-300'
        }`}
      >
        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          Scope
        </span>
        <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
          <FolderTree size={12} className="text-slate-400" />
          {scope.project}
        </span>
        <span className="text-slate-300">·</span>
        <span className="flex items-center gap-1.5 text-slate-700 font-semibold">
          <Database size={12} className="text-slate-400" />
          {scope.site}
        </span>
        <span className="text-slate-300">·</span>
        <span className="flex items-center gap-1.5 font-semibold">
          <Layers
            size={12}
            className={scope.env === 'Production' ? 'text-emerald-500' : 'text-slate-400'}
          />
          <span className={scope.env === 'Production' ? 'text-emerald-600' : 'text-slate-700'}>
            {scope.env}
          </span>
        </span>
        <ChevronDown
          size={14}
          className={`text-slate-400 ml-1 transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      <AnimatePresence>
        {open ? (
          <ScopePopover
            scope={scope}
            projects={projects}
            onPick={(next) => {
              onChange?.(next);
              setOpen(false);
            }}
            onClose={() => setOpen(false)}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ScopePopover({ scope, projects, onPick, onClose }) {
  const [draft, setDraft] = useState(scope);
  const [query, setQuery] = useState('');

  const filteredProjects = projects.filter((p) =>
    p.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  const activeProject =
    projects.find((p) => p.name === draft.project) ?? projects[0] ?? null;

  const pickProject = (p) => {
    setDraft({
      project: p.name,
      site: p.sites[0] ?? draft.site,
      env: p.environments[0] ?? draft.env,
    });
  };

  const canApply =
    activeProject &&
    activeProject.sites.includes(draft.site) &&
    activeProject.environments.includes(draft.env);

  return (
    <motion.div
      initial={{ opacity: 0, y: -6, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -6, scale: 0.98 }}
      transition={{ duration: 0.12 }}
      className="absolute left-0 top-full mt-2 w-[560px] bg-white rounded-xl shadow-2xl border border-slate-200 z-50 overflow-hidden"
    >
      <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
        <div>
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
            Change scope
          </p>
          <p className="text-xs text-slate-500 mt-0.5">
            Applies to Dashboard, Configurations, Requests, and Exports.
          </p>
        </div>
        <button onClick={onClose} className="p-1 rounded-md hover:bg-slate-100">
          <X size={14} className="text-slate-400" />
        </button>
      </div>

      <div className="grid grid-cols-3 gap-3 p-4">
        <div className="col-span-1 border-r border-slate-100 pr-3">
          <Label>Project</Label>
          <div className="relative mt-2 mb-2">
            <Search className="absolute left-2.5 top-2 text-slate-400" size={12} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search..."
              className="w-full pl-7 pr-2 py-1.5 rounded-md border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
          <div className="max-h-[240px] overflow-y-auto -mr-1 pr-1">
            {filteredProjects.map((p) => {
              const active = draft.project === p.name;
              return (
                <button
                  key={p.name}
                  onClick={() => pickProject(p)}
                  className={`w-full text-left px-2 py-1.5 rounded-md text-xs flex items-center gap-2 ${
                    active ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <FolderTree size={11} className={active ? 'text-indigo-500' : 'text-slate-400'} />
                  <span className="truncate">{p.name}</span>
                </button>
              );
            })}
            {filteredProjects.length === 0 ? (
              <p className="text-[11px] text-slate-400 px-2 py-2">No projects match.</p>
            ) : null}
          </div>
        </div>

        <div className="col-span-1 border-r border-slate-100 pr-3">
          <Label>Site</Label>
          <div className="mt-2 space-y-1">
            {(activeProject?.sites ?? []).map((s) => {
              const active = draft.site === s;
              return (
                <button
                  key={s}
                  onClick={() => setDraft({ ...draft, site: s })}
                  className={`w-full text-left px-2 py-1.5 rounded-md text-xs flex items-center gap-2 ${
                    active ? 'bg-indigo-50 text-indigo-700 font-semibold' : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Database size={11} className={active ? 'text-indigo-500' : 'text-slate-400'} />
                  <span className="truncate">{s}</span>
                </button>
              );
            })}
            {(activeProject?.sites ?? []).length === 0 ? (
              <p className="text-[11px] text-slate-400 px-2 py-2">No sites.</p>
            ) : null}
          </div>
        </div>

        <div className="col-span-1">
          <Label>Environment</Label>
          <div className="mt-2 space-y-1">
            {(activeProject?.environments ?? []).map((e) => {
              const active = draft.env === e;
              const isProd = e === 'Production';
              return (
                <button
                  key={e}
                  onClick={() => setDraft({ ...draft, env: e })}
                  className={`w-full text-left px-2 py-1.5 rounded-md text-xs flex items-center gap-2 ${
                    active
                      ? isProd
                        ? 'bg-emerald-50 text-emerald-700 font-semibold'
                        : 'bg-indigo-50 text-indigo-700 font-semibold'
                      : 'hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <Layers
                    size={11}
                    className={
                      active
                        ? isProd
                          ? 'text-emerald-500'
                          : 'text-indigo-500'
                        : 'text-slate-400'
                    }
                  />
                  <span className="truncate">{e}</span>
                </button>
              );
            })}
            {(activeProject?.environments ?? []).length === 0 ? (
              <p className="text-[11px] text-slate-400 px-2 py-2">No envs.</p>
            ) : null}
          </div>
        </div>
      </div>

      <div className="px-4 py-3 border-t border-slate-100 bg-slate-50/40 flex items-center justify-between">
        <p className="text-[11px] text-slate-500">
          Preview:{' '}
          <span className="font-mono font-semibold text-slate-700">
            {draft.project} · {draft.site} · {draft.env}
          </span>
        </p>
        <div className="flex gap-2">
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-md text-xs font-bold text-slate-600 hover:bg-slate-100"
          >
            Cancel
          </button>
          <button
            disabled={!canApply}
            onClick={() => onPick(draft)}
            className="px-3 py-1.5 rounded-md text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Apply
          </button>
        </div>
      </div>
    </motion.div>
  );
}

function Label({ children }) {
  return (
    <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{children}</p>
  );
}
