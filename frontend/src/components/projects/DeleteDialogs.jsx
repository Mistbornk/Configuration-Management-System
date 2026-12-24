import { useState } from 'react';
import { AlertTriangle, Trash2 } from 'lucide-react';
import { ModalShell, ModalLabel } from './ProjectModalShell.jsx';

export function ConfirmDeleteProjectModal({ project, onClose, onConfirm }) {
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canConfirm = !submitting && confirmText === project.name;

  const submit = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err?.message ?? 'Failed to delete project.');
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={AlertTriangle}
      title="Delete Project"
      description="This action cannot be undone"
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button
            onClick={onClose}
            disabled={submitting}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!canConfirm}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canConfirm
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Trash2 size={14} /> {submitting ? 'Deleting...' : 'Delete project'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <p className="text-sm text-slate-700">
          Deleting <span className="font-bold">{project.name}</span> will remove all of its scopes and
          template selections. This cannot be undone.
        </p>
        <div>
          <ModalLabel>Type the project name to confirm</ModalLabel>
          <input
            autoFocus
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder={project.name}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}

export function ConfirmDeleteScopeModal({ scope, onClose, onConfirm }) {
  const expected = `${scope.siteName} / ${scope.envName}`;
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canConfirm = !submitting && confirmText.trim() === expected;

  const submit = async () => {
    if (!canConfirm) return;
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm();
    } catch (err) {
      setError(err?.message ?? 'Failed to remove scope.');
      setSubmitting(false);
    }
  };

  return (
    <ModalShell
      icon={AlertTriangle}
      title="Remove Scope"
      description="This will delete the factory + environment scope and its template selections"
      onClose={submitting ? () => {} : onClose}
      footer={
        <>
          <button
            onClick={onClose}
            disabled={submitting}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-60"
          >
            Cancel
          </button>
          <button
            onClick={submit}
            disabled={!canConfirm}
            className={`px-3 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 ${
              canConfirm
                ? 'bg-rose-600 text-white hover:bg-rose-700'
                : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
          >
            <Trash2 size={14} /> {submitting ? 'Removing...' : 'Remove scope'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <p className="text-sm text-slate-700">
          Removing <span className="font-bold">{expected}</span> deletes its template selections. This
          cannot be undone.
        </p>
        <div>
          <ModalLabel>Type the factory + environment name to confirm</ModalLabel>
          <input
            autoFocus
            value={confirmText}
            onChange={(event) => setConfirmText(event.target.value)}
            placeholder={expected}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-rose-500/20"
          />
          <p className="text-[11px] text-slate-400 mt-1">Must match exactly: <span className="font-mono">{expected}</span></p>
        </div>
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}
