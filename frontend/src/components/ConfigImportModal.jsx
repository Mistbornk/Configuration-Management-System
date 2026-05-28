import { useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { AlertCircle, FileUp, FolderTree, Globe, Layers, Upload, X } from 'lucide-react';
import scrollbar from '../styles/scrollbar.module.css';

const FORMATS = ['YAML', 'Properties', 'Env'];

function detectFormat(fileName) {
  const ext = fileName.toLowerCase().split('.').pop();
  if (ext === 'yaml' || ext === 'yml') return 'YAML';
  if (ext === 'properties') return 'Properties';
  if (ext === 'env') return 'Env';
  return 'YAML';
}

function parseKeys(text, format) {
  const lines = text.split(/\r?\n/);
  if (format === 'YAML') {
    return lines
      .map((line) => line.replace(/\r$/, ''))
      .filter((line) => line.trim() && !line.trim().startsWith('#'))
      .filter((line) => /^\s*[A-Za-z_][A-Za-z0-9_\-.]*\s*:/.test(line))
      .map((line) => line.replace(/^\s*/, '').split(':')[0].trim());
  }
  return lines
    .filter((line) => line.trim() && !line.trim().startsWith('#') && line.includes('='))
    .map((line) => line.split('=')[0].trim());
}

export function ConfigImportModal({ scope, onSubmit, onClose }) {
  const inputRef = useRef(null);
  const [file, setFile] = useState(null);
  const [rawText, setRawText] = useState('');
  const [format, setFormat] = useState('YAML');
  const [keys, setKeys] = useState([]);
  const [error, setError] = useState(null);

  const applyParse = (text, nextFormat) => {
    try {
      const parsed = parseKeys(text, nextFormat);
      setKeys(parsed);
      setError(parsed.length === 0 ? 'No key-value entries detected. Check the format or file contents.' : null);
    } catch {
      setKeys([]);
      setError('Could not read file.');
    }
  };

  const handleFile = (picked) => {
    if (!picked) return;
    const detected = detectFormat(picked.name);
    setFile(picked);
    setFormat(detected);
    setError(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      setRawText(text);
      applyParse(text, detected);
    };
    reader.onerror = () => setError('Could not read file.');
    reader.readAsText(picked);
  };

  const handleFormatChange = (next) => {
    setFormat(next);
    if (file) applyParse(rawText, next);
  };

  const canSubmit = file && keys.length > 0;

  const handleSubmit = () => {
    if (!canSubmit) return;
    onSubmit({ fileName: file.name, format, keyCount: keys.length, scope });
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
        className="fixed inset-x-0 top-[8vh] mx-auto w-[min(640px,92vw)] max-h-[84vh] bg-white rounded-2xl shadow-2xl z-50 flex flex-col overflow-hidden"
      >
        <div className="flex items-start justify-between p-6 pb-4 border-b border-slate-100">
          <div>
            <div className="flex items-center gap-2">
              <Upload size={18} className="text-indigo-600" />
              <h3 className="font-bold text-lg text-slate-900">Import Configuration</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Upload a local configuration file. Entries are staged as a change request against the
              current scope.
            </p>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-md">
            <X size={20} className="text-slate-500" />
          </button>
        </div>

        <div className={`flex-1 overflow-y-auto px-6 py-5 space-y-5 ${scrollbar.scrollbar}`}>
          <ScopeDisplay scope={scope} />
          <FileDropzone file={file} inputRef={inputRef} onSelect={handleFile} />
          <FormatPicker format={format} onChange={handleFormatChange} disabled={!file} />
          <PreviewPanel file={file} keys={keys} error={error} />
        </div>

        <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
          <span className="text-xs text-slate-500">
            {canSubmit
              ? `${keys.length} key${keys.length === 1 ? '' : 's'} ready to stage`
              : 'Select a file to continue'}
          </span>
          <div className="flex gap-2">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm text-slate-600 hover:bg-slate-100 rounded-lg font-medium"
            >
              Cancel
            </button>
            <button
              onClick={handleSubmit}
              disabled={!canSubmit}
              className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-400 disabled:cursor-not-allowed flex items-center gap-2"
            >
              <Upload size={14} /> Create change request
            </button>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function ScopeDisplay({ scope }) {
  return (
    <div className="rounded-lg border border-indigo-100 bg-indigo-50/40 p-3">
      <label className="text-[10px] font-bold text-indigo-500 uppercase tracking-widest block mb-2">
        Target Scope
      </label>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <span className="inline-flex items-center gap-1.5 text-slate-700">
          <FolderTree size={13} className="text-slate-400" /> {scope.project}
        </span>
        <span className="text-slate-300">·</span>
        <span className="inline-flex items-center gap-1.5 text-slate-700">
          <Globe size={13} className="text-slate-400" /> {scope.site}
        </span>
        <span className="text-slate-300">·</span>
        <span className="inline-flex items-center gap-1.5 font-semibold text-slate-800">
          <Layers
            size={13}
            className={scope.env === 'Production' ? 'text-emerald-500' : 'text-slate-400'}
          />
          {scope.env}
        </span>
      </div>
      <p className="text-[11px] text-slate-500 mt-2">
        Imported keys stage as overrides at this scope. Change scope from the top bar if needed.
      </p>
    </div>
  );
}

function FileDropzone({ file, inputRef, onSelect }) {
  const onDrop = (event) => {
    event.preventDefault();
    const dropped = event.dataTransfer.files?.[0];
    if (dropped) onSelect(dropped);
  };
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
        1. Source File
      </label>
      <label
        htmlFor="config-import-source-file"
        onDrop={onDrop}
        onDragOver={(event) => event.preventDefault()}
        className="block border-2 border-dashed border-slate-200 rounded-lg p-6 text-center cursor-pointer hover:bg-slate-50 transition-colors"
      >
        <input
          id="config-import-source-file"
          ref={inputRef}
          type="file"
          accept=".yaml,.yml,.properties,.env,text/plain"
          className="hidden"
          onChange={(event) => onSelect(event.target.files?.[0])}
        />
        <FileUp size={28} className="mx-auto text-slate-400" />
        {file ? (
          <p className="mt-2 text-sm font-mono text-slate-800 break-all">{file.name}</p>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-700">Drop a file here or click to browse</p>
            <p className="text-[11px] text-slate-400 mt-1">Supports .yaml .yml .properties .env</p>
          </>
        )}
      </label>
    </div>
  );
}

function FormatPicker({ format, onChange, disabled }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
        2. Format
      </label>
      <div className="grid grid-cols-3 gap-2">
        {FORMATS.map((option) => (
          <button
            key={option}
            disabled={disabled}
            onClick={() => onChange(option)}
            className={`py-2 text-xs font-bold rounded-lg border transition-all disabled:opacity-50 disabled:cursor-not-allowed ${
              format === option
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
            }`}
          >
            {option}
          </button>
        ))}
      </div>
    </div>
  );
}

function PreviewPanel({ file, keys, error }) {
  if (!file) return null;
  if (error) {
    return (
      <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 flex items-start gap-2">
        <AlertCircle size={14} className="text-amber-500 mt-0.5 shrink-0" />
        <p className="text-xs text-amber-800">{error}</p>
      </div>
    );
  }
  const preview = keys.slice(0, 6);
  const extra = keys.length - preview.length;
  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">
          3. Detected Keys
        </label>
        <span className="text-[11px] font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
          {keys.length} total
        </span>
      </div>
      <div className="rounded-lg border border-slate-200 bg-slate-50 divide-y divide-slate-100">
        {preview.map((key) => (
          <div key={key} className="px-3 py-2 font-mono text-xs text-slate-700 truncate">
            {key}
          </div>
        ))}
        {extra > 0 ? (
          <div className="px-3 py-2 text-xs text-slate-500">+{extra} more</div>
        ) : null}
      </div>
    </div>
  );
}
