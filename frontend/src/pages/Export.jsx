import { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Download, Eye, RefreshCw } from 'lucide-react';
import { fetchProjectScopeConfig, fetchProjects } from '../api/projects.js';
import { Card, SectionHeader } from '../components/ui/index.js';
import scrollbar from '../styles/scrollbar.module.css';

const FORMATS = ['YAML', 'JSON', 'Properties', 'Env', 'TOML', 'INI'];

export function Export({ token, projects: providedProjects = [] }) {
  const [format, setFormat] = useState('YAML');
  const [projects, setProjects] = useState(providedProjects);
  const [selectedProjectId, setSelectedProjectId] = useState(providedProjects[0]?.id ?? '');
  const [selectedScopeId, setSelectedScopeId] = useState(providedProjects[0]?.scopes?.[0]?.id ?? '');
  const [scopeConfig, setScopeConfig] = useState(null);
  const [loadingProjects, setLoadingProjects] = useState(false);
  const [loadingPreview, setLoadingPreview] = useState(false);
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
      setScopeConfig(null);
      return;
    }

    let isCancelled = false;
    setLoadingPreview(true);
    setError('');

    fetchProjectScopeConfig(selectedProject.id, selectedScope.id, token)
      .then((config) => {
        if (!isCancelled) setScopeConfig(config);
      })
      .catch((err) => {
        if (!isCancelled) {
          setScopeConfig(null);
          setError(err.message || 'Failed to load export preview.');
        }
      })
      .finally(() => {
        if (!isCancelled) setLoadingPreview(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [selectedProject?.id, selectedScope?.id, token, previewRefreshKey]);

  const exportData = useMemo(() => buildExportData(scopeConfig), [scopeConfig]);
  const exportText = useMemo(
    () => serializeExport(exportData, format, scopeConfig),
    [exportData, format, scopeConfig],
  );
  const metadataRows = useMemo(
    () => buildMetadataRows(scopeConfig, exportData),
    [scopeConfig, exportData],
  );

  const handleDownload = () => {
    if (!exportText) return;

    const extension = extensionForFormat(format);
    const filename = [
      scopeConfig?.projectCode ?? 'configuration',
      scopeConfig?.scope?.siteCode ?? 'global',
      scopeConfig?.scope?.environmentCode ?? 'default',
    ].join('-');
    const blob = new Blob([exportText], { type: mimeTypeForFormat(format) });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${filename}.${extension}`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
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

function ExportActions({ previewDisabled, actionDisabled, copied, onPreview, onDownload, onCopy }) {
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
        disabled={actionDisabled}
        className="flex-1 py-3 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 disabled:opacity-50 shadow-md flex items-center justify-center gap-2"
      >
        <Download size={18} /> Export / Download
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

function buildMetadataRows(scopeConfig, exportData) {
  const keyCount = countLeafValues(exportData);
  const overrideCount = (scopeConfig?.sections ?? []).reduce(
    (sum, section) => sum + (section.overrides ?? []).filter((override) => !override.isDeleted).length,
    0,
  );

  return [
    ['Project', scopeConfig?.projectName ?? '-'],
    ['Site', scopeConfig?.scope?.siteName ?? '-'],
    ['Environment', scopeConfig?.scope?.environmentName ?? '-'],
    ['Version', 'Latest effective'],
    ['Generated Time', new Date().toLocaleString()],
    ['Source Summary', `${keyCount} keys / ${overrideCount} overrides / secrets masked`],
  ];
}

function buildExportData(scopeConfig) {
  if (!scopeConfig) return null;

  return (scopeConfig.sections ?? []).reduce((acc, section) => {
    const sectionKey = section.templateType?.code ?? section.templateName;
    acc[sectionKey] = applyOverrides(section.parsedContent ?? {}, section.overrides ?? [], section.templateId);
    return acc;
  }, {});
}

function applyOverrides(content, overrides, templateId) {
  const next = cloneValue(content);

  overrides
    .filter((override) => !override.isDeleted)
    .filter((override) => !override.templateId || override.templateId === templateId)
    .forEach((override) => {
      setPathValue(next, override.configKey, override.value);
    });

  return maskSensitiveValues(next);
}

function cloneValue(value) {
  if (value === undefined || value === null) return {};
  return JSON.parse(JSON.stringify(value));
}

function setPathValue(root, path, value) {
  const segments = parsePath(path);
  if (segments.length === 0) return;

  let current = root;
  segments.slice(0, -1).forEach((segment, index) => {
    const nextSegment = segments[index + 1];
    if (current[segment] === undefined || current[segment] === null) {
      current[segment] = typeof nextSegment === 'number' ? [] : {};
    }
    current = current[segment];
  });
  current[segments.at(-1)] = value;
}

function parsePath(path) {
  return String(path ?? '')
    .replaceAll('[', '.[')
    .split('.')
    .filter(Boolean)
    .map((segment) => (segment.startsWith('[') ? Number(segment.slice(1, -1)) : segment));
}

function maskSensitiveValues(value, key = '') {
  if (Array.isArray(value)) {
    return value.map((item) => maskSensitiveValues(item));
  }

  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([childKey, childValue]) => [childKey, maskSensitiveValues(childValue, childKey)]),
    );
  }

  return isSensitiveKey(key) ? '********************' : value;
}

function isSensitiveKey(key) {
  return /(secret|password|token|api[-_]?key|private[-_]?key|credential)/i.test(key);
}

function serializeExport(data, format, scopeConfig) {
  if (!data) return '';

  if (format === 'JSON') {
    return `${JSON.stringify(data, null, 2)}\n`;
  }

  const header = [
    '# Multi-Project Configuration Export',
    '# Generated from resolved effective configuration',
    `# Project: ${scopeConfig.projectName} | Site: ${scopeConfig.scope.siteName} | Env: ${scopeConfig.scope.environmentName}`,
  ];

  if (format === 'YAML') {
    return `${header.join('\n')}\n\n${toYaml(data)}`;
  }

  if (format === 'Properties') {
    return `${header.join('\n')}\n\n${flattenEntries(data)
      .map(([key, value]) => `${key}=${formatScalar(value)}`)
      .join('\n')}\n`;
  }

  if (format === 'Env') {
    return `${header.join('\n')}\n\n${flattenEntries(data)
      .map(([key, value]) => `${toEnvKey(key)}=${formatEnvValue(value)}`)
      .join('\n')}\n`;
  }

  if (format === 'TOML') {
    return `${header.join('\n')}\n\n${toToml(data)}`;
  }

  return `${toIniHeader(scopeConfig)}\n\n${toIni(data)}`;
}

function toYaml(value, indent = 0) {
  if (Array.isArray(value)) {
    return value
      .map((item) => `${' '.repeat(indent)}- ${isObjectLike(item) ? `\n${toYaml(item, indent + 2)}` : formatYamlScalar(item)}`)
      .join('\n');
  }

  if (isObjectLike(value)) {
    return `${Object.entries(value)
      .map(([key, child]) => (
        isObjectLike(child)
          ? `${' '.repeat(indent)}${key}:\n${toYaml(child, indent + 2)}`
          : `${' '.repeat(indent)}${key}: ${formatYamlScalar(child)}`
      ))
      .join('\n')}\n`;
  }

  return `${' '.repeat(indent)}${formatYamlScalar(value)}`;
}

function flattenEntries(value, path = []) {
  if (Array.isArray(value)) {
    return value.flatMap((item, index) => flattenEntries(item, [...path, index]));
  }

  if (isObjectLike(value)) {
    return Object.entries(value).flatMap(([key, child]) => flattenEntries(child, [...path, key]));
  }

  return [[path.join('.'), value]];
}

function isObjectLike(value) {
  return value !== null && typeof value === 'object';
}

function formatYamlScalar(value) {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value === null || value === undefined) return 'null';
  return String(value);
}

function formatScalar(value) {
  if (value === null || value === undefined) return '';
  return String(value);
}

function formatEnvValue(value) {
  const scalar = formatScalar(value);
  return /^[A-Za-z0-9_./:-]*$/.test(scalar) ? scalar : JSON.stringify(scalar);
}

function formatTomlValue(value) {
  if (Array.isArray(value)) return `[${value.map(formatTomlValue).join(', ')}]`;
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  if (value === null || value === undefined) return '""';
  if (typeof value === 'object') return JSON.stringify(JSON.stringify(value));
  return JSON.stringify(String(value));
}

function toToml(data) {
  const lines = [];
  Object.entries(data).forEach(([section, value]) => {
    writeTomlSection(lines, [section], value);
  });
  return `${lines.join('\n')}\n`;
}

function writeTomlSection(lines, path, value) {
  if (!isObjectLike(value) || Array.isArray(value)) {
    lines.push(`${path.map(toTomlKey).join('.')} = ${formatTomlValue(value)}`);
    return;
  }

  const scalars = [];
  const children = [];
  Object.entries(value).forEach(([key, child]) => {
    if (isObjectLike(child)) {
      children.push([key, child]);
    } else {
      scalars.push([key, child]);
    }
  });

  if (scalars.length > 0) {
    lines.push(`[${path.map(toTomlKey).join('.')}]`);
    scalars.forEach(([key, child]) => {
      lines.push(`${toTomlKey(key)} = ${formatTomlValue(child)}`);
    });
    lines.push('');
  }

  children.forEach(([key, child]) => writeTomlSection(lines, [...path, key], child));
}

function toTomlKey(key) {
  const normalized = String(key);
  return /^[A-Za-z0-9_-]+$/.test(normalized) ? normalized : JSON.stringify(normalized);
}

function toIniHeader(scopeConfig) {
  return [
    '; Multi-Project Configuration Export',
    '; Generated from resolved effective configuration',
    `; Project: ${scopeConfig.projectName} | Site: ${scopeConfig.scope.siteName} | Env: ${scopeConfig.scope.environmentName}`,
  ].join('\n');
}

function toIni(data) {
  const lines = [];
  Object.entries(data).forEach(([section, value]) => {
    lines.push(`[${section}]`);
    flattenEntries(value).forEach(([key, child]) => {
      lines.push(`${key}=${formatScalar(child)}`);
    });
    lines.push('');
  });
  return `${lines.join('\n').trimEnd()}\n`;
}

function extensionForFormat(format) {
  if (format === 'YAML') return 'yaml';
  if (format === 'JSON') return 'json';
  if (format === 'Properties') return 'properties';
  if (format === 'TOML') return 'toml';
  if (format === 'INI') return 'ini';
  return 'env';
}

function mimeTypeForFormat(format) {
  return format === 'JSON' ? 'application/json;charset=utf-8' : 'text/plain;charset=utf-8';
}

function toEnvKey(key) {
  return key
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .toUpperCase();
}

function countLeafValues(value) {
  if (!value) return 0;
  if (Array.isArray(value)) return value.reduce((sum, item) => sum + countLeafValues(item), 0);
  if (typeof value === 'object') return Object.values(value).reduce((sum, item) => sum + countLeafValues(item), 0);
  return 1;
}
