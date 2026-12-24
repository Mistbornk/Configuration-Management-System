import { useState } from 'react';
import { motion } from 'framer-motion';
import { X } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { parseOverrideValue, SECRET_MASK } from './helpers.js';

function isMasked(item) {
  return item.defaultValue === SECRET_MASK;
}

export function OverrideValuesModal({ project, scope, section, keys, onClose, onSubmit }) {
  const [selectedKeys, setSelectedKeys] = useState(() => new Set());
  const [valuesByKey, setValuesByKey] = useState(() => (
    Object.fromEntries(keys.map((item) => [item.key, isMasked(item) ? '' : item.defaultValue ?? '']))
  ));
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const selectedItems = keys
    .filter((item) => selectedKeys.has(item.key))
    .map((item) => ({
      configKey: item.key,
      value: parseOverrideValue(valuesByKey[item.key]),
    }));
  const secretMissing = keys.some((item) => (
    selectedKeys.has(item.key) && isMasked(item) && !valuesByKey[item.key].trim()
  ));
  const canSubmit = selectedItems.length > 0 && !secretMissing && !submitting;

  const toggleKey = (key) => {
    setSelectedKeys((current) => {
      const next = new Set(current);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit({
        project,
        scope,
        section,
        items: selectedItems,
        reason,
      });
    } catch (submitError) {
      setError(submitError.message ?? 'Failed to open override change request.');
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
        className="fixed inset-0 z-[80] bg-slate-950/45 backdrop-blur-sm"
      />
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        className="fixed inset-x-0 top-[7vh] z-[90] mx-auto w-[min(920px,92vw)] max-h-[86vh] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col"
      >
        <div className="px-6 py-5 border-b border-amber-100 bg-amber-50 flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-widest text-amber-600">
              Override Change Request
            </p>
            <h3 className="mt-1 text-lg font-bold text-slate-950">{section.templateName}</h3>
            <p className="mt-1 text-xs text-slate-600">
              {project.name} / {scope.siteName} / {scope.environmentName}
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-md hover:bg-white/70">
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto p-6 space-y-4 ${scrollbar.scrollbar}`}>
          <p className="rounded-lg border border-amber-100 bg-amber-50/60 px-3 py-2 text-xs text-amber-800">
            Select one or more keys. Approval will create scope-level overrides only for this project/factory/environment.
          </p>

          <div className="rounded-xl border border-slate-200 overflow-hidden">
            {keys.map((item) => {
              const checked = selectedKeys.has(item.key);
              return (
                <div key={item.key} className="grid grid-cols-[auto_minmax(0,1fr)_minmax(220px,320px)] gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 items-center">
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={() => toggleKey(item.key)}
                    className="h-4 w-4 accent-amber-600"
                  />
                  <div className="min-w-0">
                    <p className="text-xs font-mono font-semibold text-slate-800 break-words">{item.key}</p>
                    <p className="mt-1 text-[11px] text-slate-400 break-words">
                      Current value: {(item.effectiveValue ?? item.defaultValue) || '-'}
                      {item.overridden && item.baseValue !== undefined ? ` (base: ${item.baseValue})` : ''}
                    </p>
                  </div>
                  <input
                    value={valuesByKey[item.key] ?? ''}
                    onChange={(event) => setValuesByKey((current) => ({
                      ...current,
                      [item.key]: event.target.value,
                    }))}
                    disabled={!checked}
                    aria-label={`Override value for ${item.key}`}
                    placeholder={isMasked(item) ? 'Enter a new secret value' : undefined}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm disabled:bg-slate-50 disabled:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
                  />
                </div>
              );
            })}
          </div>

          <section className="space-y-2">
            <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Conversation message</p>
            <textarea
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Optional. Describe why this scope override is needed..."
              rows={4}
              className="w-full resize-none rounded-xl border border-slate-200 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500/20"
            />
          </section>

          {error ? (
            <p className="rounded-lg border border-rose-100 bg-rose-50 p-3 text-xs text-rose-600">
              {error}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3 shrink-0">
          <p className="text-xs text-slate-500">
            {selectedItems.length} selected key{selectedItems.length === 1 ? '' : 's'}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!canSubmit}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-amber-600 text-white hover:bg-amber-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting ? 'Opening CR...' : 'Open override CR'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}
