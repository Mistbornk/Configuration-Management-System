import { useRef, useState, useMemo } from 'react';
import { findBaselineTemplate, leafPathsFromValue, compareKeySets, flattenShapeFields, detectTemplateFileFormat } from '../../lib/templateShape.js';
import { parseTemplateContent } from '../../api/templates.js';
import { motion } from 'framer-motion';
import { Upload, X, FileUp, AlertCircle, AlertTriangle } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { Badge } from '../ui/index.js';
import { ModalLabel } from './TemplateModalLabel.jsx';

export function ImportTemplateModal({ onClose, onCreate, templateTypes, templates, token }) {
  const readSequence = useRef(0);
  const [templateTypeId, setTemplateTypeId] = useState(templateTypes[0]?.id ?? '');
  const [fileName, setFileName] = useState('');
  const [rawContent, setRawContent] = useState('');
  const [format, setFormat] = useState('yaml');
  const [parsedContent, setParsedContent] = useState(null);
  const [parseError, setParseError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState(null);

  const baseline = findBaselineTemplate(templateTypeId, templates);
  const baselineKeys = useMemo(
    () => baseline?.parsedContent ? leafPathsFromValue(baseline.parsedContent) : [],
    [baseline],
  );
  const importedKeys = useMemo(
    () => parsedContent ? leafPathsFromValue(parsedContent) : [],
    [parsedContent],
  );
  const keyCheck = useMemo(
    () => compareKeySets(baselineKeys, importedKeys),
    [baselineKeys, importedKeys],
  );
  const importedValues = useMemo(
    () => parsedContent ? flattenShapeFields(parsedContent) : [],
    [parsedContent],
  );
  const canSubmit = Boolean(
    templateTypeId
    && fileName
    && rawContent.trim()
    && parsedContent
    && !parseError
    && keyCheck.consistent
    && !submitting,
  );

  const readFile = (file) => {
    if (!file) return;

    const nextFormat = detectTemplateFileFormat(file.name);
    setFileName(file.name);
    setFormat(nextFormat);
    setParseError(null);
    setSubmitError(null);

    const sequence = ++readSequence.current;
    setRawContent('');
    setParsedContent(null);
    const reader = new FileReader();
    reader.onload = async () => {
      if (sequence !== readSequence.current) return;
      const text = String(reader.result ?? '');
      setRawContent(text);
      try {
        const parsed = await parseTemplateContent(text, nextFormat, token);
        if (sequence !== readSequence.current) return;
        setParsedContent(parsed.parsedContent);
        setParseError(null);
      } catch (error) {
        if (sequence === readSequence.current) setParseError(error.message);
      }
    };
    reader.onerror = () => {
      if (sequence !== readSequence.current) return;
      setParsedContent(null);
      setParseError('Could not read the selected file.');
    };
    reader.readAsText(file);
  };

  const submit = async () => {
    if (!canSubmit) return;
    setSubmitting(true);
    setSubmitError(null);

    try {
      await onCreate({
        name: fileName,
        format,
        templateTypeId,
        rawContent,
      });
      onClose();
    } catch (error) {
      setSubmitError(error.message);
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
        className="fixed inset-x-0 top-[4vh] mx-auto w-[min(1120px,96vw)] max-h-[92vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-100 flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-indigo-600 text-white">
              <Upload size={18} />
            </div>
            <div>
              <h3 className="font-bold text-slate-900">Import Template</h3>
              <p className="text-xs text-slate-500 mt-1">
                Upload a JSON or YAML variant and validate its keys against the selected template type.
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md">
            <X size={18} className="text-slate-400" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto p-6 space-y-5 ${scrollbar.scrollbar}`}>
          <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5">
            <section className="space-y-4">
              <div>
                <ModalLabel>Template type</ModalLabel>
                <select
                  value={templateTypeId}
                  onChange={(event) => {
                    setTemplateTypeId(event.target.value);
                    setSubmitError(null);
                  }}
                  className="mt-2 w-full px-3 py-2 rounded-lg border border-slate-200 text-sm bg-white focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
                >
                  <option value="">Select template type</option>
                  {templateTypes.map((type) => (
                    <option key={type.id} value={type.id}>
                      {type.name}
                    </option>
                  ))}
                </select>
                <p className="mt-2 text-xs text-slate-400">
                  Baseline: {baseline?.name ?? 'No existing variant. This import becomes the first baseline.'}
                </p>
              </div>

              <label className="block">
                <ModalLabel>Template file</ModalLabel>
                <div className="mt-2 rounded-lg border-2 border-dashed border-slate-200 p-6 text-center hover:bg-slate-50 transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept=".json,.yaml,.yml,application/json,text/yaml,text/plain"
                    className="hidden"
                    onChange={(event) => readFile(event.target.files?.[0])}
                  />
                  <FileUp size={28} className="mx-auto text-slate-400" />
                  <p className="mt-2 text-sm font-semibold text-slate-700">
                    {fileName || 'Click to choose file'}
                  </p>
                  <p className="mt-1 text-[11px] text-slate-400">Supports .json .yaml .yml</p>
                </div>
              </label>

              <KeyCheckPanel
                parseError={parseError}
                baselineKeys={baselineKeys}
                importedKeys={importedKeys}
                keyCheck={keyCheck}
              />
            </section>

            <section className="space-y-4">
              <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                  <div>
                    <p className="text-sm font-bold text-slate-900">Imported values</p>
                    <p className="text-xs text-slate-500">
                      Matching keys are mapped into values for the new template.
                    </p>
                  </div>
                  <Badge variant={keyCheck.consistent ? 'green' : 'orange'}>
                    {importedKeys.length} keys
                  </Badge>
                </div>
                <div className="max-h-[360px] overflow-y-auto">
                  {importedValues.length ? (
                    importedValues.map((field) => {
                      const unknown = keyCheck.extra.includes(field.path);
                      return (
                        <div
                          key={field.path}
                          className={`grid grid-cols-[minmax(180px,260px)_1fr] gap-3 px-4 py-3 border-b border-slate-100 last:border-b-0 ${unknown ? 'bg-amber-50/70' : 'bg-white'
                            }`}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-mono font-semibold text-slate-800 break-words">{field.path}</p>
                            {unknown ? (
                              <p className="mt-1 text-[11px] text-amber-700">This key does not exist in the selected type baseline.</p>
                            ) : null}
                          </div>
                          <p className="text-sm text-slate-700 break-words">{field.value || '""'}</p>
                        </div>
                      );
                    })
                  ) : (
                    <p className="px-4 py-10 text-center text-sm text-slate-400">
                      Upload a file to preview values.
                    </p>
                  )}
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-950 overflow-hidden">
                <div className="px-4 py-2 border-b border-slate-800 flex items-center justify-between">
                  <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">Raw preview</p>
                  <span className="text-[10px] text-slate-500 uppercase">{format}</span>
                </div>
                <pre className="max-h-56 overflow-auto whitespace-pre-wrap p-4 text-xs leading-relaxed text-slate-100">
                  {rawContent || 'No file selected.'}
                </pre>
              </div>
            </section>
          </div>

          {submitError ? (
            <p className="text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg p-3">
              {submitError}
            </p>
          ) : null}
        </div>

        <div className="px-6 py-4 border-t border-slate-100 bg-white flex items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            {canSubmit
              ? 'Ready to create this template variant.'
              : 'Select a type and upload a file with matching keys.'}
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
              {submitting ? 'Importing...' : 'Import template'}
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

export function KeyCheckPanel({ parseError, baselineKeys, importedKeys, keyCheck }) {
  if (parseError) {
    return (
      <div className="rounded-lg border border-rose-200 bg-rose-50 p-3 flex gap-2">
        <AlertCircle size={15} className="text-rose-500 shrink-0 mt-0.5" />
        <p className="text-xs text-rose-700">{parseError}</p>
      </div>
    );
  }

  if (importedKeys.length === 0) {
    return (
      <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-500">
        Upload a file to compare keys.
      </div>
    );
  }

  if (baselineKeys.length === 0) {
    return (
      <div className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-xs text-blue-700">
        This type has no baseline template yet. The imported keys will define the first variant structure.
      </div>
    );
  }

  if (keyCheck.consistent) {
    return (
      <div className="rounded-lg border border-emerald-100 bg-emerald-50 p-3 text-xs text-emerald-700">
        Key check passed. Imported keys match the selected template type.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 space-y-3">
      <div className="flex gap-2">
        <AlertTriangle size={15} className="text-amber-500 shrink-0 mt-0.5" />
        <p className="text-xs font-semibold text-amber-800">
          Key mismatch. Fix the file or choose another template type before importing.
        </p>
      </div>
      {keyCheck.missing.length ? (
        <MismatchList title="Missing required keys" keys={keyCheck.missing} />
      ) : null}
      {keyCheck.extra.length ? (
        <MismatchList title="Keys not defined in this type" keys={keyCheck.extra} />
      ) : null}
    </div>
  );
}

export function MismatchList({ title, keys }) {
  return (
    <div>
      <p className="text-[10px] font-bold text-amber-800 uppercase tracking-widest">{title}</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {keys.map((key) => (
          <span key={key} className="rounded bg-white/70 border border-amber-200 px-2 py-1 text-[11px] font-mono text-amber-900">
            {key}
          </span>
        ))}
      </div>
    </div>
  );
}
