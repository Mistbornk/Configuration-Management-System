import { buildInitialTemplateShape, serializeTemplateShape, flattenShapeFields, setShapeValue } from '../../lib/templateShape.js';
import { formatConfigContent } from '../../lib/formatConfigContent.js';
import { useState } from 'react';
import { motion } from 'framer-motion';
import { Box, X, ChevronRight } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { ModalLabel } from './TemplateModalLabel.jsx';

export function CreateTemplateModal({ onClose, onCreate, templateTypes, templates }) {
  return (
    <TemplateFormModal
      mode="create"
      onClose={onClose}
      onSubmit={onCreate}
      templateTypes={templateTypes}
      templates={templates}
    />
  );
}

export function TemplateFormModal({ mode = 'create', initialTemplate = null, onClose, onSubmit, templateTypes, templates = [] }) {
  const isEdit = mode === 'edit';
  const initialTypeId = initialTemplate?.templateType?.id ?? templateTypes[0]?.id ?? '';
  const initialFormat = initialTemplate?.format ?? 'yaml';
  const initialShape = initialTemplate
    ? null
    : buildInitialTemplateShape(initialTypeId, templates);
  const initialRawContent = initialTemplate
    ? formatConfigContent(initialTemplate.format, initialTemplate.rawContent, initialTemplate.parsedContent)
    : serializeTemplateShape(initialShape, initialFormat);
  // Kept from when the form opened, because the content is too; a refresh must not raise it.
  const [baseVersion] = useState(initialTemplate?.version);
  const [name, setName] = useState(initialTemplate?.name ?? '');
  const [format, setFormat] = useState(initialFormat);
  const [templateTypeId, setTemplateTypeId] = useState(initialTypeId);
  const [rawContent, setRawContent] = useState(initialRawContent);
  const [formShape, setFormShape] = useState(initialShape);
  const [showRawEditor, setShowRawEditor] = useState(false);
  const [status, setStatus] = useState(initialTemplate?.status ?? 'draft');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  const canSubmit = name.trim().length > 0 && templateTypeId && rawContent.trim().length > 0 && !submitting;

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setError(null);

    try {
      await onSubmit({
        id: initialTemplate?.id,
        version: baseVersion,
        name: name.trim(),
        format,
        templateTypeId,
        rawContent: rawContent.trim(),
        status,
      });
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
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm z-40"
      />
      <motion.div
        initial={{ opacity: 0, y: 20, scale: 0.97 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 20, scale: 0.97 }}
        transition={{ type: 'spring', damping: 28, stiffness: 260 }}
        role="dialog" aria-label={isEdit ? 'Propose Template Change' : 'Create Template'}
        className="fixed inset-x-0 top-[4vh] mx-auto w-[min(1120px,96vw)] max-h-[92vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between bg-white">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Box size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">{isEdit ? 'Propose Template Change' : 'Create Template'}</h3>
              <p className="text-xs text-slate-500">
                {isEdit
                  ? 'Edits are proposed as a change request and apply only once approved.'
                  : 'Paste a small YAML or JSON config fragment.'}
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-5 overflow-hidden">
          <div className={`col-span-3 p-6 overflow-y-auto border-r border-slate-100 space-y-6 ${scrollbar.scrollbar}`}>
            <section className="space-y-3">
              <ModalLabel>Basics</ModalLabel>
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Template name (e.g., db-base.yaml)"
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              />
              <select
                value={templateTypeId}
                onChange={(event) => {
                  const nextTypeId = event.target.value;
                  setTemplateTypeId(nextTypeId);
                  if (!isEdit) {
                    const nextShape = buildInitialTemplateShape(nextTypeId, templates);
                    setFormShape(nextShape);
                    setRawContent(serializeTemplateShape(nextShape, format));
                  }
                }}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
              >
                <option value="">Select template type</option>
                {templateTypes.map((type) => (
                  <option key={type.id} value={type.id}>
                    {type.name}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setFormat('yaml');
                    if (!isEdit) {
                      setRawContent(serializeTemplateShape(formShape, 'yaml'));
                    }
                  }}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${format === 'yaml'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                >
                  YAML
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setFormat('json');
                    setRawContent((current) => (
                      isEdit
                        ? formatConfigContent('json', current, null)
                        : serializeTemplateShape(formShape, 'json')
                    ));
                  }}
                  className={`px-3 py-2 rounded-lg border text-xs font-bold transition-colors ${format === 'json'
                      ? 'bg-indigo-50 border-indigo-200 text-indigo-700'
                      : 'bg-white border-slate-200 text-slate-500 hover:bg-slate-50'
                    }`}
                >
                  JSON
                </button>
              </div>
              {isEdit ? (
                <>
                  <select
                    value={status}
                    onChange={(event) => setStatus(event.target.value)}
                    className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                  >
                    <option value="draft">Draft</option>
                    <option value="active">Active</option>
                    <option value="archived">Archived</option>
                  </select>
                  <p className="rounded-lg border border-indigo-100 bg-indigo-50 px-3 py-2 text-xs text-indigo-700">
                    After you submit this edit, a change-request conversation will open so you can explain the reason for reviewers.
                  </p>
                </>
              ) : null}
            </section>

            {!isEdit ? (
              <TemplateValueForm
                shape={formShape}
                onChange={(nextShape) => {
                  setFormShape(nextShape);
                  setRawContent(serializeTemplateShape(nextShape, format));
                }}
              />
            ) : (
              <RawConfigEditor
                rawContent={rawContent}
                onRawContentChange={setRawContent}
                helperText="Edit the raw config fragment directly. The backend will parse and version this update."
              />
            )}
          </div>

          <div className={`col-span-2 p-6 overflow-y-auto bg-slate-50/30 ${scrollbar.scrollbar}`}>
            <div className="flex items-center justify-between mb-3">
              <ModalLabel>Preview</ModalLabel>
              <span className="text-[10px] text-slate-400">
                {format.toUpperCase()}
              </span>
            </div>
            <div className="p-4 rounded-lg border border-slate-200 bg-white space-y-3">
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Name</p>
                <p className="text-sm font-semibold text-slate-800 mt-1 break-words">
                  {name.trim() || 'Untitled template'}
                </p>
              </div>
              {isEdit ? (
                <div>
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Status</p>
                  <p className="text-sm font-semibold text-slate-800 mt-1 capitalize">{status}</p>
                </div>
              ) : null}
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Type</p>
                <p className="text-sm font-semibold text-slate-800 mt-1">
                  {templateTypes.find((type) => type.id === templateTypeId)?.name ?? 'No type selected'}
                </p>
              </div>
              <div>
                <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Raw content</p>
                <pre className="mt-2 max-h-64 overflow-auto whitespace-pre-wrap rounded-md bg-slate-50 border border-slate-100 p-3 text-xs text-slate-600">
                  {formatConfigContent(format, rawContent, null) || 'No content yet.'}
                </pre>
              </div>
            </div>
            {!isEdit ? (
              <div className="mt-4 rounded-lg border border-slate-200 bg-white overflow-hidden">
                <button
                  type="button"
                  onClick={() => setShowRawEditor((current) => !current)}
                  className="w-full px-4 py-3 flex items-center justify-between text-left text-xs font-bold text-slate-600 hover:bg-slate-50"
                >
                  Advanced raw config
                  <ChevronRight
                    size={14}
                    className={`transition-transform ${showRawEditor ? 'rotate-90' : ''}`}
                  />
                </button>
                {showRawEditor ? (
                  <div className="p-4 border-t border-slate-100">
                    <RawConfigEditor
                      rawContent={rawContent}
                      onRawContentChange={(nextRawContent) => {
                        setRawContent(nextRawContent);
                      }}
                      helperText="Advanced mode edits raw YAML/JSON. Key-value inputs will not be updated from raw edits."
                      compact
                    />
                  </div>
                ) : null}
              </div>
            ) : null}
            {error ? (
              <p className="mt-3 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
                {error}
              </p>
            ) : null}
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100 flex items-center justify-between bg-white">
          <p className="text-xs text-slate-400">
            {canSubmit
              ? isEdit ? 'Ready to open a change request.' : 'Ready to create.'
              : 'Template name, type, and raw content are required.'}
          </p>
          <div className="flex gap-2">
            <button onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100">
              Cancel
            </button>
            <button
              onClick={submit}
              disabled={!canSubmit}
              className="px-4 py-2 rounded-lg text-sm font-bold bg-indigo-600 text-white hover:bg-indigo-700 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {submitting
                ? isEdit ? 'Opening...' : 'Creating...'
                : isEdit ? 'Open change request' : 'Create template'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

export function TemplateValueForm({ shape, onChange }) {
  const fields = flattenShapeFields(shape);

  if (fields.length === 0) {
    return (
      <section className="space-y-3">
        <ModalLabel>Template values</ModalLabel>
        <p className="rounded-lg border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-400">
          Select a template type to initialize editable keys.
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-3">
      <div className="flex items-center justify-between">
        <ModalLabel>Template values</ModalLabel>
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-400">
          {fields.length} keys
        </span>
      </div>
      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        {fields.map((field) => (
          <div
            key={field.path}
            className="grid grid-cols-[minmax(180px,260px)_1fr] gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0"
          >
            <div className="min-w-0">
              <p className="text-xs font-mono font-semibold text-slate-800 break-words">{field.path}</p>
              <p className="mt-1 text-[11px] text-slate-400">Fill this value for the selected type.</p>
            </div>
            <input
              value={field.value}
              onChange={(event) => onChange(setShapeValue(shape, field.path, event.target.value))}
              placeholder="Enter value"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>
        ))}
      </div>
      <p className="text-xs text-slate-400">
        These fields preserve the template type key structure. The raw config preview is generated automatically.
      </p>
    </section>
  );
}

export function RawConfigEditor({ rawContent, onRawContentChange, helperText, compact = false }) {
  return (
    <section className="space-y-3">
      <ModalLabel>Raw config fragment</ModalLabel>
      <textarea aria-label="Template content"
        value={rawContent}
        onChange={(event) => onRawContentChange(event.target.value)}
        rows={compact ? 10 : 16}
        spellCheck={false}
        className="w-full px-4 py-3 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs font-mono leading-relaxed focus:ring-2 focus:ring-indigo-500/20 focus:outline-none resize-none"
      />
      <p className="text-xs text-slate-400">{helperText}</p>
    </section>
  );
}
