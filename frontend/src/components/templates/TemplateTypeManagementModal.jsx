import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { X, Plus, Edit3, Trash2, Check } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { Badge } from '../ui/index.js';
import { getTemplateTypeId, uniqueTemplateTypeCode } from './helpers.js';

export function TemplateTypeManagementModal({ templateTypes, templates, onClose, onCreate, onUpdate, onDelete }) {
  const [createDraft, setCreateDraft] = useState({ name: '', description: '' });
  const [editingId, setEditingId] = useState(null);
  const [editDraft, setEditDraft] = useState({ name: '', description: '' });
  const [pendingAction, setPendingAction] = useState('');
  const [error, setError] = useState('');

  const usageByTypeId = useMemo(() => {
    const counts = new Map();
    templates.forEach((template) => {
      const id = getTemplateTypeId(template.templateType);
      if (!id) return;
      counts.set(id, (counts.get(id) ?? 0) + 1);
    });
    return counts;
  }, [templates]);

  const updateCreateDraft = (field, value) => {
    setCreateDraft((current) => ({ ...current, [field]: value }));
    setError('');
  };

  const submitCreate = async () => {
    const payload = {
      code: uniqueTemplateTypeCode(createDraft.name, templateTypes),
      name: createDraft.name.trim(),
      description: createDraft.description.trim(),
    };
    if (!payload.name) {
      setError('Name is required.');
      return;
    }
    if (!payload.code) {
      setError('Name must contain at least one letter or number.');
      return;
    }

    setPendingAction('create');
    setError('');
    try {
      await onCreate(payload);
      setCreateDraft({ name: '', description: '' });
    } catch (createError) {
      setError(createError.message ?? 'Failed to create template type.');
    } finally {
      setPendingAction('');
    }
  };

  const startEdit = (type) => {
    setEditingId(type.id);
    setEditDraft({ name: type.name ?? '', description: type.description ?? '' });
    setError('');
  };

  const submitEdit = async (type) => {
    const payload = {
      name: editDraft.name.trim(),
      description: editDraft.description.trim(),
    };
    if (!payload.name) {
      setError('Name is required.');
      return;
    }

    setPendingAction(`edit:${type.id}`);
    setError('');
    try {
      await onUpdate(type, payload);
      setEditingId(null);
    } catch (updateError) {
      setError(updateError.message ?? 'Failed to update template type.');
    } finally {
      setPendingAction('');
    }
  };

  const submitDelete = async (type) => {
    setPendingAction(`delete:${type.id}`);
    setError('');
    try {
      await onDelete(type);
    } catch (deleteError) {
      setError(deleteError.message ?? 'Failed to delete template type.');
    } finally {
      setPendingAction('');
    }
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
        className="fixed inset-x-0 top-[6vh] mx-auto w-[min(900px,94vw)] max-h-[88vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-900">Manage Template Types</h3>
            <p className="text-xs text-slate-500 mt-1">
              Create categories, rename descriptions, and delete unused types.
            </p>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto p-6 space-y-5 ${scrollbar.scrollbar}`}>
          <section className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-3">
            <div>
              <p className="text-sm font-bold text-slate-900">Create Type</p>
              <p className="text-xs text-slate-500 mt-1">A stable code is generated once from the name.</p>
            </div>
            <input
              value={createDraft.name}
              onChange={(event) => updateCreateDraft('name', event.target.value)}
              placeholder="Type name"
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
            />
            <textarea
              value={createDraft.description}
              onChange={(event) => updateCreateDraft('description', event.target.value)}
              placeholder="Description"
              rows={2}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={submitCreate}
                disabled={pendingAction === 'create'}
                className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-2"
              >
                <Plus size={14} /> {pendingAction === 'create' ? 'Creating...' : 'Create Type'}
              </button>
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-100 bg-white flex items-center justify-between">
              <p className="text-sm font-bold text-slate-900">Existing Types</p>
              <Badge variant="blue">{templateTypes.length} types</Badge>
            </div>
            <div className="divide-y divide-slate-100">
              {templateTypes.length === 0 ? (
                <p className="px-4 py-8 text-center text-sm text-slate-400">No template types yet.</p>
              ) : null}
              {templateTypes.map((type) => {
                const usageCount = usageByTypeId.get(getTemplateTypeId(type)) ?? 0;
                const isEditing = editingId === type.id;
                const deleteDisabled = usageCount > 0 || pendingAction === `delete:${type.id}`;
                return (
                  <div key={type.id} className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{type.name}</p>
                          <Badge variant={usageCount > 0 ? 'green' : 'neutral'}>
                            {usageCount} template{usageCount === 1 ? '' : 's'}
                          </Badge>
                          <span className="text-[11px] font-mono text-slate-400">{type.code}</span>
                        </div>
                        <p className="text-xs text-slate-500 mt-1">{type.description || 'No description.'}</p>
                      </div>
                      <div className="flex gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => startEdit(type)}
                          className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-indigo-600 hover:bg-indigo-50"
                          title="Edit template type"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => submitDelete(type)}
                          disabled={deleteDisabled}
                          className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 disabled:opacity-40 disabled:cursor-not-allowed"
                          title={usageCount > 0 ? 'Cannot delete a type that is used by templates' : 'Delete template type'}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                    {usageCount > 0 ? (
                      <p className="text-[11px] text-slate-400">Delete is disabled while templates use this type.</p>
                    ) : null}
                    {isEditing ? (
                      <div className="rounded-lg border border-indigo-100 bg-indigo-50/50 p-3 space-y-3">
                        <input
                          value={editDraft.name}
                          onChange={(event) => setEditDraft((current) => ({ ...current, name: event.target.value }))}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                        />
                        <textarea
                          value={editDraft.description}
                          onChange={(event) => setEditDraft((current) => ({ ...current, description: event.target.value }))}
                          rows={2}
                          className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
                        />
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingId(null)}
                            className="px-3 py-2 rounded-lg text-xs font-bold text-slate-600 hover:bg-white"
                          >
                            Cancel
                          </button>
                          <button
                            type="button"
                            onClick={() => submitEdit(type)}
                            disabled={pendingAction === `edit:${type.id}`}
                            className="px-3 py-2 rounded-lg text-xs font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-50 flex items-center gap-1.5"
                          >
                            <Check size={13} /> {pendingAction === `edit:${type.id}` ? 'Saving...' : 'Save'}
                          </button>
                        </div>
                      </div>
                    ) : null}
                  </div>
                );
              })}
            </div>
          </section>

          {error ? (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
              {error}
            </p>
          ) : null}
        </div>
      </motion.div>
    </>
  );
}

export function TemplateTypeCard({ active, name, description, count, warningCount, onClick }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`text-left rounded-xl border p-4 transition-all ${
        active
          ? 'border-indigo-200 bg-indigo-50 shadow-sm ring-2 ring-indigo-100'
          : 'border-slate-200 bg-white hover:border-indigo-200 hover:bg-slate-50'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-slate-900 truncate">{name}</p>
          <p className="mt-1 text-xs text-slate-500 line-clamp-2">
            {description || 'Template variants that share the same expected key shape.'}
          </p>
        </div>
        <div className={`w-2.5 h-2.5 rounded-full mt-1.5 ${active ? 'bg-indigo-600' : 'bg-slate-300'}`} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Badge variant={active ? 'indigo' : 'neutral'}>{count} variants</Badge>
        {warningCount > 0 ? <Badge variant="orange">{warningCount} warnings</Badge> : <Badge variant="green">keys ok</Badge>}
      </div>
    </button>
  );
}
