import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { X, Search, Check } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { Badge } from '../ui/index.js';

export function ApplyToProjectModal({ template, projects, onClose, onApply }) {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const submit = async (names) => {
    setSaving(true);
    setError('');
    try {
      // Keep only the failed projects selected, so that a retry does not open the others twice.
      const failures = await onApply(names);
      setPicked(new Set(Object.keys(failures)));
      setError(Object.entries(failures).map(([name, message]) => `${name}: ${message}`).join('; '));
    }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(new Set());

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter(
      (p) => p.name.toLowerCase().includes(q) || p.owner.toLowerCase().includes(q),
    );
  }, [projects, query]);

  const toggle = (name) => {
    const next = new Set(picked);
    if (next.has(name)) next.delete(name);
    else next.add(name);
    setPicked(next);
  };

  const count = picked.size;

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
        className="fixed inset-x-0 top-[10vh] mx-auto w-[min(560px,92vw)] max-h-[78vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
                Apply template
              </p>
              <h3 className="font-bold text-slate-900 mt-1">{template.name}</h3>
              <p className="text-xs text-slate-500 mt-1">
                Opens one change request per project. Project-level overrides are preserved.
              </p>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
              <X size={18} className="text-slate-400" />
            </button>
          </div>
        </div>

        <div className="px-4 py-3 border-b border-slate-100">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects..."
              className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        </div>

        <div className={`flex-1 overflow-y-auto ${scrollbar.scrollbar}`}>
          {filtered.length === 0 ? (
            <p className="text-xs text-slate-400 px-6 py-10 text-center">No projects match.</p>
          ) : (
            filtered.map((p) => {
              const already = template.projects.includes(p.name);
              const checked = picked.has(p.name);
              return (
                <button
                  key={p.name}
                  onClick={() => !already && toggle(p.name)}
                  disabled={already}
                  className={`w-full flex items-center gap-3 px-6 py-3 text-left border-b border-slate-50 last:border-b-0 transition-colors ${already
                      ? 'bg-slate-50/50 cursor-not-allowed'
                      : checked
                        ? 'bg-indigo-50'
                        : 'hover:bg-slate-50'
                    }`}
                >
                  <div
                    className={`w-5 h-5 rounded border flex items-center justify-center shrink-0 ${already
                        ? 'bg-emerald-100 border-emerald-200 text-emerald-600'
                        : checked
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'bg-white border-slate-300'
                      }`}
                  >
                    {already || checked ? <Check size={12} strokeWidth={3} /> : null}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p
                      className={`text-sm font-semibold truncate ${already ? 'text-slate-400' : 'text-slate-900'
                        }`}
                    >
                      {p.name}
                    </p>
                    <p className="text-[10px] text-slate-400 truncate">{p.owner}</p>
                  </div>
                  {already ? (
                    <Badge variant="green">Applied</Badge>
                  ) : (
                    <span className="text-[10px] text-slate-400 shrink-0">
                      {p.templates.length} templates
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between">
          <p role={error ? "alert" : undefined} className="text-xs text-slate-500">
            {error}
            {count === 0
              ? 'Select one or more projects.'
              : `${count} project${count === 1 ? '' : 's'} will receive this template once approved.`}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={() => submit(Array.from(picked))}
              disabled={count === 0 || saving}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {saving ? 'Opening...' : `Request for ${count}`}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
