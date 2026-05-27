import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Eye, RefreshCw } from 'lucide-react';
import { downloadExport, previewExport } from '../api/exports.js';
import { fetchProjects } from '../api/projects.js';
import { Card, SectionHeader } from '../components/ui/index.js';
import scrollbar from '../styles/scrollbar.module.css';

const FORMATS = ['YAML', 'JSON', 'Properties', 'Env', 'TOML', 'INI'];

export function Export({ token, projects: providedProjects = [] }) {
  const [format, setFormat] = useState('YAML');
  const [projects, setProjects] = useState(providedProjects);
  const [selectedProjectId, setSelectedProjectId] = useState(providedProjects[0]?.id ?? '');
  const [selectedScopeId, setSelectedScopeId] = useState(providedProjects[0]?.scopes?.[0]?.id ?? '');
  const [exportPreview, setExportPreview] = useState(null);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);
  const [previewRefreshKey, setPreviewRefreshKey] = useState(0);

  useEffect(() => {
    if (providedProjects.length === 0) {
      return;
    }

    setProjects(providedProjects);
    setSelectedProjectId((current) => current || providedProjects[0]?.id || '');
  }, [providedProjects]);

  useEffect(() => {
    if (providedProjects.length > 0) {
      return;
    }

    let isCancelled = false;
    setLoadingProjects(true);
    setError('');

    fetchProjects(token)
      .then((items) => {
        if (isCancelled) return;
        setProjects(items);
        setSelectedProjectId((current) => current || items[0]?.id || '');
      })
      .catch((err) => {
        if (isCancelled) return;
        setError(err.message || 'Failed to load projects.');
      })
      .finally(() => {
        if (!isCancelled) setLoadingProjects(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [providedProjects.length, token]);

  const selectedProject = useMemo(
    () => projects.find((project) => project.id === selectedProjectId) ?? projects[0] ?? null,
    [projects, selectedProjectId],
  );

  useEffect(() => {
    if (!selectedProject) {
      setSelectedScopeId('');
      return;
    }

    const hasSelectedScope = selectedProject.scopes?.some((scope) => scope.id === selectedScopeId);
    if (!hasSelectedScope) {
      setSelectedScopeId(selectedProject.scopes?.[0]?.id ?? '');
    }
  }, [selectedProject, selectedScopeId]);

  const selectedScope = useMemo(
    () => selectedProject?.scopes?.find((scope) => scope.id === selectedScopeId) ?? selectedProject?.scopes?.[0] ?? null,
    [selectedProject, selectedScopeId],
  );

  useEffect(() => {
    if (!selectedProject?.id || !selectedScope?.id) {
      setExportPreview(null);
      return;
    }

    let isCancelled = false;
    setLoadingPreview(true);
    setError('');

    previewExport({ projectId: selectedProject.id, scopeId: selectedScope.id, format }, token)
      .then((preview) => {
        if (!isCancelled) setExportPreview(preview);
      })
      .catch((err) => {
        if (!isCancelled) {
          setExportPreview(null);
          setError(err.message || 'Failed to load export preview.');
        }
      })
      .finally(() => {
        if (!isCancelled) setLoadingPreview(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedProject?.id, selectedScope?.id, token, format, previewRefreshKey]);

  const exportText = exportPreview?.content ?? '';
  const metadataRows = useMemo(
    () => buildMetadataRows(exportPreview),
    [exportPreview],
  );

  const handleDownload = async () => {
    if (!selectedProject?.id || !selectedScope?.id) return;

    setDownloading(true);
    setError('');
    try {
      const { blob, filename } = await downloadExport(
        { projectId: selectedProject.id, scopeId: selectedScope.id, format },
        token,
      );
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename ?? exportPreview?.filename ?? 'configuration-export.txt';
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      setError(err.message || 'Failed to download export.');
    } finally {
      setDownloading(false);
    }
  };

  const handleCopy = async () => {
    if (!exportText) return;

    await navigator.clipboard.writeText(exportText);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="h-full flex flex-col">
      <SectionHeader
        title="Export Configuration"
        description="Generate deployment-ready configuration files from resolved effective values."
      />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 min-h-0">
        <div className="lg:col-span-2 space-y-6 overflow-y-auto pr-2">
          <Card className="p-5 space-y-6">
            <ExportContextFields
              projects={projects}
              selectedProjectId={selectedProject?.id ?? ''}
              selectedScopeId={selectedScope?.id ?? ''}
              onProjectChange={setSelectedProjectId}
              onScopeChange={setSelectedScopeId}
              loading={loadingProjects}
            />
            <ExportFormatPicker format={format} onChange={setFormat} />
            <ExportActions
              previewDisabled={!selectedProject?.id || !selectedScope?.id || loadingPreview}
              actionDisabled={!exportText || loadingPreview}
              copied={copied}
              onPreview={() => setPreviewRefreshKey((current) => current + 1)}
              onDownload={handleDownload}
              onCopy={handleCopy}
              downloading={downloading}
            />
            {error ? <p className="text-sm text-rose-600">{error}</p> : null}
          </Card>

          <Card className="p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-4">Resolved Metadata</h4>
            <div className="space-y-3 text-sm">
              {metadataRows.map(([label, value]) => (
                <div key={label} className="flex justify-between gap-4">
                  <span className="text-slate-500">{label}</span>
                  <span className={label === 'Version' ? 'font-mono text-slate-800' : 'text-slate-800 text-right'}>
                    {value}
                  </span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <ExportPreview format={format} loading={loadingPreview} text={exportText} />
      </div>
    </div>
  );
}

function ExportContextFields({
  projects,
  selectedProjectId,
  selectedScopeId,
  onProjectChange,
  onScopeChange,
  loading,
}) {
  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? projects[0] ?? null;

  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">1. Selection Context</label>
      <div className="space-y-4">
        <Field
          label="Project"
          value={selectedProject?.id ?? ''}
          onChange={onProjectChange}
          options={projects.map((project) => ({ value: project.id, label: project.name }))}
          placeholder={loading ? 'Loading projects...' : 'No projects available'}
        />
        <Field
          label="Scope"
          value={selectedScopeId}
          onChange={onScopeChange}
          options={(selectedProject?.scopes ?? []).map((scope) => ({
            value: scope.id,
            label: `${scope.siteName} / ${scope.environmentName}`,
          }))}
          placeholder="No scopes available"
          accent
        />
      </div>
    </div>
  );
}

function Field({ label, value, options, onChange, placeholder, accent = false }) {
  return (
    <div className="space-y-1">
      <span className="text-xs text-slate-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={options.length === 0}
        className={`w-full p-2 rounded border border-slate-200 text-sm disabled:bg-slate-50 disabled:text-slate-400 ${
          accent ? 'font-bold text-indigo-600' : ''
        }`}
      >
        {options.length === 0 ? <option value="">{placeholder}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function ExportFormatPicker({ format, onChange }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">2. Output Format</label>
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {FORMATS.map((option) => (
          <button
            key={option}
            type="button"
            onClick={() => onChange(option)}
            className={`py-2 text-xs font-bold rounded-lg border transition-all ${
              format === option
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-md'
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

function ExportActions({ previewDisabled, actionDisabled, copied, downloading, onPreview, onDownload, onCopy }) {
  return (
    <div className="pt-2 flex gap-2">
      <button
        type="button"
        onClick={onPreview}
        disabled={previewDisabled}
        className="flex-1 py-3 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-50 disabled:opacity-50 flex items-center justify-center gap-2"
      >
        <Eye size={18} /> Preview
      </button>
      <button
        type="button"
        onClick={onDownload}
        disabled={actionDisabled || downloading}
        className="flex-1 py-3 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 shadow-md flex items-center justify-center gap-2"
      >
        {downloading ? <RefreshCw size={18} className="animate-spin" /> : <Download size={18} />}
        Export / Download
      </button>
      <button
        type="button"
        onClick={onCopy}
        disabled={actionDisabled}
        className="p-3 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50 disabled:opacity-50"
        title="Copy export"
      >
        {copied ? <Check size={18} /> : <Copy size={18} />}
      </button>
    </div>
  );
}

function ExportPreview({ format, loading, text }) {
  return (
    <Card className="lg:col-span-3 flex flex-col bg-slate-900 overflow-hidden">
      <div className="px-4 py-2 bg-slate-800 border-b border-slate-700 flex justify-between items-center">
        <div className="flex gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-rose-500/50" />
          <div className="w-2.5 h-2.5 rounded-full bg-amber-500/50" />
          <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/50" />
        </div>
        <span className="text-[10px] text-slate-400 font-mono">{format.toLowerCase()} export preview</span>
      </div>
      <div className={`p-6 font-mono text-sm overflow-y-auto flex-1 ${scrollbar.scrollbar}`}>
        {loading ? (
          <div className="h-full flex items-center justify-center text-slate-400 gap-2">
            <RefreshCw size={16} className="animate-spin" />
            Loading resolved configuration
          </div>
        ) : (
          <pre className="text-indigo-200 whitespace-pre-wrap">{text || '# Select a project scope to preview export output.'}</pre>
        )}
      </div>
    </Card>
  );
}

function buildMetadataRows(exportPreview) {
  return [
    ['Project', exportPreview?.projectName ?? '-'],
    ['Site', exportPreview?.scope?.siteName ?? '-'],
    ['Environment', exportPreview?.scope?.environmentName ?? '-'],
    ['Version', 'Latest effective'],
    ['Generated Time', exportPreview?.generatedAt ? new Date(exportPreview.generatedAt).toLocaleString() : '-'],
    [
      'Source Summary',
      exportPreview
        ? `${exportPreview.keyCount} keys / ${exportPreview.overrideCount} overrides / secrets masked`
        : '-',
    ],
  ];
}
