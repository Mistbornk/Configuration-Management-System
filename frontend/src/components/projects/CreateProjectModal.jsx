import { useState } from 'react';

export function CreateProjectModal({ templates, existingProjects, onClose, onCreate }) {
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [selected, setSelected] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const conflict = existingProjects.some((project) => project.code === code.trim() || project.name === name.trim());

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try { await onCreate({ projectCode: code.trim(), name: name.trim(), templateIds: selected }); }
    catch (failure) { setError(failure.message); }
    finally { setSaving(false); }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/40 flex items-center justify-center p-6">
      <form onSubmit={submit} role="dialog" aria-label="Create Project" className="bg-white rounded-xl p-6 space-y-4 w-full max-w-xl max-h-[90vh] overflow-auto">
        <h3 className="text-lg font-bold">Create Project</h3>
        <label className="block">Project code<input className="block border rounded p-2 w-full" required value={code} onChange={(event) => setCode(event.target.value)} /></label>
        <label className="block">Project name<input className="block border rounded p-2 w-full" required value={name} onChange={(event) => setName(event.target.value)} /></label>
        <p className="text-sm text-slate-500">Choose one template per type. Add factory and environment scopes from the project after saving.</p>
        {templates.map((template) => (
          <label key={template.id} className="block">
            <input type="checkbox" checked={selected.includes(template.id)} onChange={() => setSelected((current) => current.includes(template.id)
              ? current.filter((id) => id !== template.id)
              : [...current.filter((id) => templates.find((entry) => entry.id === id)?.templateType?.id !== template.templateType?.id), template.id])} /> {template.name}
          </label>
        ))}
        {conflict ? <p role="alert">Project code or name already exists.</p> : null}
        {error ? <p role="alert" className="text-red-600">{error}</p> : null}
        <div className="flex gap-3 justify-end">
          <button type="button" onClick={onClose} disabled={saving}>Cancel</button>
          <button type="submit" disabled={saving || conflict || !code.trim() || !name.trim() || !selected.length} className="bg-indigo-600 text-white rounded px-4 py-2 disabled:opacity-50">{saving ? 'Creating...' : 'Create Project'}</button>
        </div>
      </form>
    </div>
  );
}
