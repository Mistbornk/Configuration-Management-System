import { useState } from 'react';
import { motion } from 'framer-motion';
import { Trash2, Edit3, X, AlertTriangle } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { TemplateMeta } from './TemplateMeta.jsx';
import { ModalLabel } from './TemplateModalLabel.jsx';

export function TemplateChangeRequestModal({ draft, onClose, onSubmit }) {
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const isDelete = draft.action === 'delete';
  const template = draft.template;
  const targetName = isDelete ? template?.name : draft.payload?.name;
  const canSubmit = !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({ reason: reason.trim() || 'No description provided.' });
    } catch (submitError) {
      setError(submitError.message);
      setSubmitting(false);
    }
  };

  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 bg-slate-950/45 backdrop-blur-sm z-[60]"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[12vh] mx-auto w-[min(760px,92vw)] max-h-[82vh] bg-white rounded-2xl shadow-2xl z-[70] overflow-hidden border border-slate-200 flex flex-col"
      >
        <div className={`px-6 py-5 border-b flex items-start justify-between gap-4 shrink-0 ${isDelete ? 'bg-rose-50 border-rose-100' : 'bg-indigo-50 border-indigo-100'
          }`}>
          <div className="flex items-start gap-3">
            <div className={`p-2.5 rounded-xl text-white ${isDelete ? 'bg-rose-600' : 'bg-indigo-600'}`}>
              {isDelete ? <Trash2 size={18} /> : <Edit3 size={18} />}
            </div>
            <div>
              <p className={`text-[10px] font-bold uppercase tracking-widest ${isDelete ? 'text-rose-600' : 'text-indigo-600'}`}>
                Change Request Conversation
              </p>
              <h3 className="mt-1 text-lg font-bold text-slate-950">
                {isDelete ? 'Request template deletion' : 'Request template update'}
              </h3>
              <p className="mt-1 text-xs text-slate-600">
                This will open a pending CR. The template will not change until an approver approves it.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-white/70">
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        <div className={`p-6 space-y-4 flex-1 overflow-y-auto ${scrollbar.scrollbar}`}>
          <section className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <TemplateMeta label="Template" value={targetName} />
            <TemplateMeta label="Action" value={isDelete ? 'delete' : 'update'} />
          </section>

          {!isDelete ? (
            <section className="rounded-xl border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
                <p className="text-xs font-bold text-slate-700">Proposed content preview</p>
              </div>
              <pre className="max-h-56 overflow-auto whitespace-pre-wrap bg-slate-950 text-slate-100 p-4 text-xs leading-relaxed">
                {draft.payload?.rawContent ?? ''}
              </pre>
            </section>
          ) : (
            <section className="rounded-xl border border-rose-100 bg-rose-50 p-4 flex gap-3">
              <AlertTriangle size={18} className="text-rose-600 shrink-0 mt-0.5" />
              <p className="text-sm text-rose-900">
                Delete requests are reviewed before they apply. If approved, the template will be removed from active template lists while version history remains available.
              </p>
            </section>
          )}

          <section className="space-y-2">
            <ModalLabel>Conversation message</ModalLabel>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Describe why this template change is needed, rollout context, and anything reviewers should check..."
              rows={6}
              className="w-full px-4 py-3 rounded-xl border border-slate-200 text-sm resize-none focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <p className="text-xs text-slate-400">
              Optional. If left blank, the CR reason will show "No description provided."
            </p>
          </section>

          {error ? (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
              {error}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            {canSubmit ? 'Ready to open a pending change request.' : 'Opening change request...'}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!canSubmit}
              className={`px-4 py-2 rounded-lg text-sm font-bold text-white disabled:opacity-40 disabled:cursor-not-allowed ${isDelete ? 'bg-rose-600 hover:bg-rose-700' : 'bg-indigo-600 hover:bg-indigo-700'
                }`}
            >
              {submitting ? 'Opening CR...' : 'Open change request'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
