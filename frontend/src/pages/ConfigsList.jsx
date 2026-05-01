import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ChevronRight, GitCompare, Search, X } from 'lucide-react';
import { Badge, Card, SectionHeader } from '../components/ui/index.js';
import { badgeVariant } from '../lib/badgeVariant.js';
import scrollbar from '../styles/scrollbar.module.css';

export function ConfigsList({ configs = [], loading = false, error = null }) {
  const [query, setQuery] = useState('');
  const [selectedRow, setSelectedRow] = useState(null);
  const [compareIds, setCompareIds] = useState([]);

  const filteredConfigs = useMemo(() => {
    const needle = query.trim().toLowerCase();
    if (!needle) return configs;
    return configs.filter((config) => buildSearchText(config).includes(needle));
  }, [configs, query]);

  const compareRows = compareIds
    .map((id) => configs.find((config) => config.id === id))
    .filter(Boolean);

  const toggleCompare = (config) => {
    setCompareIds((current) => {
      if (current.includes(config.id)) return current.filter((id) => id !== config.id);
      if (current.length >= 2) return [current[1], config.id];
      return [...current, config.id];
    });
  };

  return (
    <div className="relative h-full space-y-6">
      <SectionHeader
        title="Configurations"
        description="Search backend configuration files and compare raw content side by side."
      />

      <Card className="p-4">
        <div className="relative">
          <Search className="absolute left-3 top-3 text-slate-400" size={17} />
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            type="text"
            placeholder="Search by name, status, format, raw content, or parsed content..."
            className="w-full pl-10 pr-4 py-2.5 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 text-xs text-slate-500">
          <span>
            Showing <span className="font-semibold text-slate-800">{filteredConfigs.length}</span> of{' '}
            <span className="font-semibold text-slate-800">{configs.length}</span> configurations.
          </span>
          {query ? (
            <button
              onClick={() => setQuery('')}
              className="font-semibold text-indigo-600 hover:text-indigo-700"
            >
              Clear search
            </button>
          ) : null}
        </div>
      </Card>

      <ComparePanel left={compareRows[0]} right={compareRows[1]} onClear={() => setCompareIds([])} />

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Name</th>
              <th className="px-5 py-4 font-semibold">Format</th>
              <th className="px-5 py-4 font-semibold">Version</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold">Updated</th>
              <th className="px-5 py-4 font-semibold">Compare</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filteredConfigs.map((config) => {
              const selectedForCompare = compareIds.includes(config.id);
              return (
                <tr
                  key={config.id}
                  onClick={() => setSelectedRow(config)}
                  className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${
                    selectedRow?.id === config.id ? 'bg-indigo-50' : ''
                  }`}
                >
                  <td className="px-5 py-4">
                    <span className="font-mono font-medium text-slate-900">{config.name}</span>
                  </td>
                  <td className="px-5 py-4">
                    <Badge variant="blue">{config.format}</Badge>
                  </td>
                  <td className="px-5 py-4 text-slate-600">v{config.version}</td>
                  <td className="px-5 py-4">
                    <Badge variant={badgeVariant(config.status)}>{config.status}</Badge>
                  </td>
                  <td className="px-5 py-4 text-xs text-slate-500">{formatDate(config.updatedAt)}</td>
                  <td className="px-5 py-4">
                    <button
                      onClick={(event) => {
                        event.stopPropagation();
                        toggleCompare(config);
                      }}
                      className={`px-3 py-1.5 rounded-lg border text-xs font-semibold inline-flex items-center gap-2 transition-colors ${
                        selectedForCompare
                          ? 'bg-indigo-600 text-white border-indigo-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-indigo-50 hover:text-indigo-700 hover:border-indigo-200'
                      }`}
                    >
                      <GitCompare size={13} />
                      {selectedForCompare ? 'Selected' : 'Select'}
                    </button>
                  </td>
                  <td className="px-5 py-4 text-right">
                    <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-400 inline-block" />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {loading ? <EmptyState message="Loading configurations from backend..." /> : null}
        {!loading && error ? <EmptyState message={error} tone="error" /> : null}
        {!loading && !error && filteredConfigs.length === 0 ? (
          <EmptyState message="No configurations match this search." />
        ) : null}
      </Card>

      <AnimatePresence>
        {selectedRow ? (
          <ConfigDetailDrawer config={selectedRow} onClose={() => setSelectedRow(null)} />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ComparePanel({ left, right, onClear }) {
  if (!left && !right) {
    return (
      <Card className="p-4 border-dashed bg-slate-50/60">
        <div className="flex items-center gap-3 text-sm text-slate-500">
          <GitCompare size={17} className="text-slate-400" />
          <span>Select two configurations from the table to compare their raw content.</span>
        </div>
      </Card>
    );
  }

  const rows = left && right ? buildSideBySideDiff(toDiffContent(left), toDiffContent(right)) : [];
  const changedRows = rows.filter((row) => row.left.tone !== 'same' || row.right.tone !== 'same').length;

  return (
    <Card className="overflow-hidden border-indigo-100">
      <div className="px-4 py-3 border-b border-slate-100 bg-indigo-50/40 flex items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <GitCompare size={16} className="text-indigo-500" />
            <h3 className="text-sm font-bold text-slate-900">Configuration Compare</h3>
            {left && right ? (
              <Badge variant={changedRows === 0 ? 'green' : 'orange'}>{changedRows} diff lines</Badge>
            ) : null}
          </div>
          <p className="text-xs text-slate-500 mt-1">
            Git-style side-by-side diff. Red marks the left-side value, green marks the right-side value.
          </p>
        </div>
        <button
          onClick={onClear}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-600 hover:bg-slate-50"
        >
          Clear
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 border-b border-slate-100">
        <CompareHeader label="Left" config={left} />
        <CompareHeader label="Right" config={right} />
      </div>

      {left && right ? (
        <div className="overflow-x-auto">
          <div className="min-w-[860px] grid grid-cols-2 font-mono text-xs">
            <DiffPane side="left" rows={rows} />
            <DiffPane side="right" rows={rows} />
          </div>
        </div>
      ) : (
        <div className="p-8 text-center text-sm text-slate-500">
          Pick one more configuration to render the side-by-side comparison.
        </div>
      )}
    </Card>
  );
}

function CompareHeader({ label, config }) {
  return (
    <div className="px-4 py-3 border-r last:border-r-0 border-slate-100">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1">{label}</p>
      {config ? (
        <div>
          <p className="font-mono text-sm font-bold text-slate-900 truncate">{config.name}</p>
          <p className="text-xs text-slate-500 truncate">
            {config.format} / v{config.version} / {config.status}
          </p>
        </div>
      ) : (
        <p className="text-sm text-slate-400">No configuration selected</p>
      )}
    </div>
  );
}

function ConfigDetailDrawer({ config, onClose }) {
  return (
    <>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/5 backdrop-blur-[1px] z-10"
      />
      <motion.div
        initial={{ x: '100%' }}
        animate={{ x: 0 }}
        exit={{ x: '100%' }}
        transition={{ type: 'spring', damping: 25, stiffness: 200 }}
        className={`absolute right-0 top-0 bottom-0 w-[520px] bg-white shadow-2xl border-l border-slate-200 z-20 overflow-y-auto ${scrollbar.scrollbar}`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Configuration Detail</h3>
              <p className="text-xs text-slate-500 mt-1">Backend record content and parsed representation</p>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-md">
              <X size={20} className="text-slate-500" />
            </button>
          </div>

          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <span className="font-mono text-lg font-bold text-slate-900">{config.name}</span>
                <Badge variant="blue">{config.format}</Badge>
                <Badge variant={badgeVariant(config.status)}>{config.status}</Badge>
              </div>
              <div className="grid grid-cols-2 gap-4 text-sm">
                <MetaField label="Version" value={`v${config.version}`} />
                <MetaField label="Updated At" value={formatDate(config.updatedAt)} />
                <MetaField label="Created At" value={formatDate(config.createdAt)} />
                <MetaField label="Created By" value={config.createdBy ?? 'Not set'} />
              </div>
            </div>

            <CodeBlock label="Raw Content" value={config.rawContent} />
            <CodeBlock label="Parsed Content" value={formatParsedContent(config.parsedContent)} />
          </div>
        </div>
      </motion.div>
    </>
  );
}

function CodeBlock({ label, value }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-2">
        {label}
      </label>
      <pre className="max-h-80 overflow-auto rounded-lg bg-slate-950 text-slate-100 p-4 text-xs leading-6 whitespace-pre-wrap break-words">
        {value || 'Empty'}
      </pre>
    </div>
  );
}

function DiffPane({ side, rows }) {
  return (
    <div className={side === 'left' ? 'border-r border-slate-100' : ''}>
      {rows.map((row, index) => {
        const line = side === 'left' ? row.left : row.right;
        const marker = diffMarker(line.tone);
        return (
          <div
            key={`${side}-${index}-${line.number}`}
            className={`grid grid-cols-[48px_28px_minmax(0,1fr)] min-h-8 border-b border-slate-100 ${diffToneClass(line.tone)}`}
          >
            <div className={`px-3 py-2 text-right border-r border-slate-100 select-none ${diffGutterClass(line.tone)}`}>
              {line.number ?? ''}
            </div>
            <div className={`px-2 py-2 text-center select-none font-bold ${diffMarkerClass(line.tone)}`}>
              {marker}
            </div>
            <pre className="px-3 py-2 whitespace-pre-wrap break-words text-slate-700">{line.text}</pre>
          </div>
        );
      })}
    </div>
  );
}

function EmptyState({ message, tone = 'neutral' }) {
  return (
    <div className={`p-8 text-center text-sm ${tone === 'error' ? 'text-rose-600' : 'text-slate-500'}`}>
      {message}
    </div>
  );
}

function MetaField({ label, value }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">{label}</label>
      <p className="text-slate-700 font-medium break-words">{value}</p>
    </div>
  );
}

function buildSearchText(config) {
  return [
    config.name,
    config.format,
    config.status,
    config.version,
    config.rawContent,
    formatParsedContent(config.parsedContent),
  ]
    .filter(Boolean)
    .join(' ')
    .toLowerCase();
}

function toDiffContent(config) {
  return [
    `name: ${config.name}`,
    `format: ${config.format}`,
    `version: ${config.version}`,
    `status: ${config.status}`,
    `updatedAt: ${config.updatedAt ?? ''}`,
    'rawContent:',
    config.rawContent ?? '',
  ].join('\n');
}

function buildSideBySideDiff(leftContent, rightContent) {
  const leftLines = leftContent.split('\n');
  const rightLines = rightContent.split('\n');
  const maxLength = Math.max(leftLines.length, rightLines.length);

  return Array.from({ length: maxLength }, (_, index) => {
    const leftText = leftLines[index] ?? '';
    const rightText = rightLines[index] ?? '';
    const leftMissing = index >= leftLines.length;
    const rightMissing = index >= rightLines.length;
    const same = leftText === rightText;

    return {
      left: {
        number: leftMissing ? null : index + 1,
        text: leftText,
        tone: same ? 'same' : rightMissing ? 'removed' : 'changed-left',
      },
      right: {
        number: rightMissing ? null : index + 1,
        text: rightText,
        tone: same ? 'same' : leftMissing ? 'added' : 'changed-right',
      },
    };
  });
}

function diffToneClass(tone) {
  if (tone === 'removed' || tone === 'changed-left') return 'bg-rose-50/90';
  if (tone === 'added' || tone === 'changed-right') return 'bg-emerald-50/90';
  return 'bg-white';
}

function diffGutterClass(tone) {
  if (tone === 'removed' || tone === 'changed-left') return 'bg-rose-100/70 text-rose-500';
  if (tone === 'added' || tone === 'changed-right') return 'bg-emerald-100/70 text-emerald-600';
  return 'bg-slate-50 text-slate-400';
}

function diffMarkerClass(tone) {
  if (tone === 'removed' || tone === 'changed-left') return 'text-rose-600 bg-rose-100/60';
  if (tone === 'added' || tone === 'changed-right') return 'text-emerald-700 bg-emerald-100/60';
  return 'text-slate-300 bg-slate-50';
}

function diffMarker(tone) {
  if (tone === 'removed' || tone === 'changed-left') return '-';
  if (tone === 'added' || tone === 'changed-right') return '+';
  return ' ';
}

function formatParsedContent(value) {
  if (value == null) return '';
  if (typeof value === 'string') return value;
  return JSON.stringify(value, null, 2);
}

function formatDate(value) {
  if (!value) return 'Not set';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}
