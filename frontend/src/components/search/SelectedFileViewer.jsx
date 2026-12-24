import { motion } from 'framer-motion';
import { PanelRightOpen, X } from 'lucide-react';
import { formatParsedContent } from '../../lib/formatConfigContent.js';
import { Badge } from '../ui/index.js';
import { badgeVariant } from '../../lib/badgeVariant.js';
import { MetadataLine, CodePanel, MetadataCard } from './SearchPrimitives.jsx';

export function SelectedFileViewer({ record, onClose, onViewRecord }) {
  const isProject = record.type === 'Projects';

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[2px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl max-h-[86vh] overflow-hidden rounded-xl bg-white shadow-2xl border border-slate-200 flex flex-col"
      >
        <div className="px-5 py-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <PanelRightOpen size={16} className="text-slate-500" />
              <h3 className="text-sm font-bold text-slate-900">Selected {isProject ? 'Project' : 'Template'}</h3>
            </div>
            <p className="text-xs text-slate-500 mt-1 truncate">
              {record.title}
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            title="Close selected file"
          >
            <X size={16} />
          </button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {isProject ? (
            <ProjectViewer record={record} onViewRecord={onViewRecord} />
          ) : (
            <>
          <div className="grid grid-cols-1 lg:grid-cols-[240px_1fr]">
            <div className="p-4 border-b lg:border-b-0 lg:border-r border-slate-100 bg-white text-sm">
              <MetadataLine label="Type" value={record.type} />
              {record.templateType?.name ? <MetadataLine label="Template Type" value={record.templateType.name} /> : null}
              <MetadataLine label="Status" value={record.status} />
              <MetadataLine label="Format" value={record.format} />
              <MetadataLine label="Version" value={record.version ? `v${record.version}` : null} />
              {record.keysCount != null ? <MetadataLine label="Detected Keys" value={record.keysCount} /> : null}
              <MetadataLine label="Updated" value={record.updatedAt} />
              <MetadataLine label="Project" value={record.project} />
              <MetadataLine label="Site" value={record.site} />
              <MetadataLine label="Environment" value={record.env} />
            </div>
            <div className="grid grid-cols-1 xl:grid-cols-2">
              <CodePanel title="Raw content" content={record.diffContent} dark />
              <CodePanel title="Parsed content" content={formatParsedContent(record.parsedContent)} />
            </div>
          </div>
          {record.keys?.length ? (
            <div className="px-4 py-4 border-t border-slate-100 bg-white">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-3">
                Detected template keys
              </p>
              <div className="flex flex-wrap gap-2">
                {record.keys.map((item) => (
                  <span
                    key={item.key}
                    className="inline-flex items-center gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                  >
                    <span className="font-mono font-semibold text-slate-700">{item.key}</span>
                    <span className="text-slate-400">{item.defaultValue}</span>
                  </span>
                ))}
              </div>
            </div>
          ) : null}
            </>
          )}
        </div>
      </motion.div>
    </motion.div>
  );
}

export function ProjectViewer({ record, onViewRecord }) {
  return (
    <div className="p-5 space-y-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <MetadataCard label="Scopes" value={record.scopeCount} />
        <MetadataCard label="Template References" value={record.templateRefsCount} />
        <MetadataCard label="Owner" value={record.status} />
      </div>

      <section className="rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-100">
          <p className="text-xs font-bold text-slate-700">Templates referenced by this project</p>
          <p className="mt-1 text-xs text-slate-500">
            These are grouped by template type and template name across the project scopes currently loaded in the UI.
          </p>
        </div>
        <div className="divide-y divide-slate-100">
          {record.templateRefs?.length ? record.templateRefs.map((ref) => (
            <ProjectTemplateRefRow key={ref.key} refItem={ref} onViewRecord={onViewRecord} />
          )) : (
            <p className="px-4 py-8 text-center text-sm text-slate-400">
              No template references found for this project.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}

export function ProjectTemplateRefRow({ refItem, onViewRecord }) {
  return (
    <div className="px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="blue">{refItem.typeName}</Badge>
          {refItem.format ? <Badge variant="neutral">{String(refItem.format).toUpperCase()}</Badge> : null}
          {refItem.status ? <Badge variant={badgeVariant(refItem.status)}>{refItem.status}</Badge> : null}
        </div>
        <p className="mt-2 text-sm font-bold text-slate-900 break-words">{refItem.templateName}</p>
        <p className="mt-1 text-xs text-slate-500">
          Used in {refItem.scopeLabels.length} scope{refItem.scopeLabels.length === 1 ? '' : 's'}
        </p>
      </div>
      {refItem.record ? (
        <button
          onClick={() => onViewRecord(refItem.record)}
          className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-bold text-slate-600 hover:bg-indigo-50 hover:border-indigo-200 hover:text-indigo-700 transition-colors"
        >
          View Template
        </button>
      ) : null}
    </div>
  );
}
