import { useState } from 'react';
import { Edit3, Save } from 'lucide-react';
import { ModalShell, ModalLabel } from './ProjectModalShell.jsx';

export function EditProjectModal({ project, existingProjects, onClose, onSave }) {
  const [projectCode, setProjectCode] = useState(project.code ?? '');
  const [projectName, setProjectName] = useState(project.name ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const trimmedCode = projectCode.trim();
  const trimmedName = projectName.trim();

  const codeConflict = trimmedCode && trimmedCode !== project.code &&
    existingProjects.some((other) => other.id !== project.id && other.code === trimmedCode);
  const nameConflict = trimmedName && trimmedName !== project.name &&
    existingProjects.some((other) => other.id !== project.id && other.name === trimmedName);
  const dirty = trimmedCode !== project.code || trimmedName !== project.name;
  const canSubmit = !submitting && dirty && trimmedCode.length > 0 && trimmedName.length > 0 && !codeConflict && !nameConflict;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSave({
        projectCode: trimmedCode === project.code ? undefined : trimmedCode,
        projectName: trimmedName === project.name ? undefined : trimmedName,
      });
    } catch (err) {
      setError(err?.message ?? 'Failed to update project.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={Edit3}
      title="Edit Project"
      description="Rename this project or change its code"
      onClose={onClose}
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
            disabled={!canSubmit}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canSubmit
                ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Save size={14} /> {submitting ? 'Saving...' : 'Save'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <div>
          <ModalLabel>Project code</ModalLabel>
          <input
            value={projectCode}
            onChange={(event) => setProjectCode(event.target.value)}
            className={`mt-2 w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
              codeConflict
                ? 'border-rose-300 focus:ring-rose-500/20'
                : 'border-slate-200 focus:ring-indigo-500/20'
            }`}
          />
          {codeConflict ? (
            <p className="text-[11px] text-rose-600 mt-1">A project code "{trimmedCode}" already exists.</p>
          ) : null}
        </div>
        <div>
          <ModalLabel>Project name</ModalLabel>
          <input
            value={projectName}
            onChange={(event) => setProjectName(event.target.value)}
            className={`mt-2 w-full px-3 py-2 rounded-lg border text-sm focus:outline-none focus:ring-2 ${
              nameConflict
                ? 'border-rose-300 focus:ring-rose-500/20'
                : 'border-slate-200 focus:ring-indigo-500/20'
            }`}
          />
          {nameConflict ? (
            <p className="text-[11px] text-rose-600 mt-1">A project named "{trimmedName}" already exists.</p>
          ) : null}
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}
