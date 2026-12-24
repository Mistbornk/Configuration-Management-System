import { useState } from 'react';
import { Plus } from 'lucide-react';
import { ModalShell, ModalLabel } from './ProjectModalShell.jsx';

export function AddScopeModal({ project, sites, environments, mutating, onClose, onSubmit }) {
  const [siteId, setSiteId] = useState('');
  const [environmentId, setEnvironmentId] = useState('');
  const [error, setError] = useState(null);

  const existingScopes = project.scopes ?? [];
  const existingPair = (sId, eId) => existingScopes.some((scope) =>
    scope.siteId === sId && scope.environmentId === eId,
  );

  const conflict = siteId && environmentId && existingPair(siteId, environmentId);
  const canSubmit = !mutating && siteId && environmentId && !conflict;

  const submit = async () => {
    if (!canSubmit) return;
    setError(null);
    try {
      await onSubmit({ siteId, environmentId });
    } catch (err) {
      setError(err?.message ?? 'Failed to add scope.');
    }
  };

  return (
    <ModalShell
      icon={Plus}
      title="Add Scope"
      description={`Pick a factory and environment to add to ${project.name}`}
      onClose={mutating ? () => {} : onClose}
      footer={
        <>
          <button
            onClick={onClose}
            disabled={mutating}
            className="px-3 py-1.5 rounded-lg text-sm font-medium border border-slate-200 text-slate-700 bg-white hover:bg-slate-50 disabled:opacity-60"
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
            <Plus size={14} /> {mutating ? 'Adding...' : 'Add scope'}
          </button>
        </>
      }
    >
      <div className="p-6 space-y-4">
        <div>
          <ModalLabel>Factory</ModalLabel>
          <select
            value={siteId}
            onChange={(event) => setSiteId(event.target.value)}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Select a factory…</option>
            {sites.map((site) => (
              <option key={site.id} value={site.id}>
                {site.siteName}
              </option>
            ))}
          </select>
        </div>
        <div>
          <ModalLabel>Environment</ModalLabel>
          <select
            value={environmentId}
            onChange={(event) => setEnvironmentId(event.target.value)}
            className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Select an environment…</option>
            {environments.map((environment) => (
              <option key={environment.id} value={environment.id}>
                {environment.envName}
              </option>
            ))}
          </select>
        </div>
        {conflict ? (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-100 text-xs text-amber-700">
            This factory + environment scope already exists.
          </div>
        ) : null}
        {error ? (
          <div className="p-3 rounded-lg bg-rose-50 border border-rose-100 text-xs text-rose-700">{error}</div>
        ) : null}
      </div>
    </ModalShell>
  );
}
