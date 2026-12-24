import { useMemo, useState } from 'react';
import { Layers, Save, Search, Check } from 'lucide-react';
import { ModalShell } from './ProjectModalShell.jsx';

export function EditTemplatesModal({ project, templates, onClose, onSave }) {
  const initialIds = useMemo(() => new Set(
    (project.templateSelections ?? [])
      .map((selection) => selection.templateId)
      .filter((id) => id && (project.defaultTemplateIds?.includes(id) ?? true)),
  ), [project]);

  const [picked, setPicked] = useState(initialIds);
  const [query, setQuery] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const filteredTemplates = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return templates;
    return templates.filter((template) =>
      template.name.toLowerCase().includes(q) ||
      String(template.templateType?.name ?? '').toLowerCase().includes(q),
    );
  }, [templates, query]);

  const togglePick = (template) => {
    const next = new Set(picked);
    if (next.has(template.id)) {
      next.delete(template.id);
    } else {
      templates
        .filter((other) => other.templateType?.id && other.templateType.id === template.templateType?.id)
        .forEach((other) => next.delete(other.id));
      next.add(template.id);
    }
    setPicked(next);
  };

  const dirty = picked.size !== initialIds.size ||
    Array.from(picked).some((id) => !initialIds.has(id));

  const submit = async () => {
    if (!dirty || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSave(Array.from(picked));
    } catch (err) {
      setError(err?.message ?? 'Failed to open the change request.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={Layers}
      title={`Edit Templates — ${project.name}`}
      description="Pick one template per type. Once approved, changes apply to the default scope and to every scope without its own templates."
      onClose={onClose}
      widthClass="w-[min(720px,92vw)]"
      footer={
        <>
          <button
            onClick={onClose}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!dirty || submitting}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              dirty && !submitting
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Save size={14} /> {submitting ? 'Opening...' : `Open change request (${picked.size} selected)`}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <div className="relative">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={14} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search templates..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="rounded-lg border border-slate-200 divide-y divide-slate-100 max-h-[420px] overflow-y-auto">
          {filteredTemplates.length === 0 ? (
            <p className="px-4 py-6 text-xs text-slate-400 text-center">No templates match.</p>
          ) : null}
          {filteredTemplates.map((template) => {
            const active = picked.has(template.id);
            const typeName = template.templateType?.name ?? 'Untyped';
            return (
              <button
                key={template.id}
                onClick={() => togglePick(template)}
                className={`w-full px-4 py-3 text-left flex items-start gap-3 transition-colors ${
                  active ? 'bg-indigo-50' : 'hover:bg-slate-50'
                }`}
              >
                <span className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  active ? 'bg-indigo-600 border-indigo-600 text-white' : 'border-slate-300 bg-white'
                }`}>
                  {active ? <Check size={12} /> : null}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-slate-900 truncate">{template.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {typeName} · {template.keysCount ?? 0} keys
                  </p>
                </div>
              </button>
            );
          })}
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}
