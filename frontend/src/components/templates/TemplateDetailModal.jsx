import { FileCode, Activity, Box, X, Edit3, Trash2, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';
import scrollbar from '../../styles/scrollbar.module.css';
import { Badge } from '../ui/index.js';
import { badgeVariant } from '../../lib/badgeVariant.js';
import { formatConfigContent, formatParsedContent } from '../../lib/formatConfigContent.js';
import { useMemo } from 'react';
import { formatDateTimeToSecond, buildTemplateImpact, groupTemplateImpactRows } from './helpers.js';
import { TemplateImpactView } from './TemplateImpactView.jsx';
import { TemplateMeta } from './TemplateMeta.jsx';

export const TABS = [
  { id: 'definition', label: 'Definition', icon: FileCode },
  { id: 'impact', label: 'Impacted Files', icon: Activity },
];

export function TemplateDetailModal({
  template,
  projects = [],
  activeTab,
  onTabChange,
  onClose,
  onApply,
  onEdit,
  onDelete,
  onOpenImpact,
  onProposeChange,
  canManageTemplate,
  actionError,
  deleting,
  exactImpact,
  impactLoading,
  impactError,
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl h-[min(86vh,900px)] bg-white shadow-2xl border border-slate-200 rounded-xl overflow-hidden flex flex-col"
      >
        <TemplateDetailHeader
          template={template}
          onClose={onClose}
          onApply={onApply}
          onEdit={onEdit}
          onDelete={onDelete}
          canManageTemplate={canManageTemplate}
          actionError={actionError}
          deleting={deleting}
        />
        <TemplateTabs activeTab={activeTab} onChange={onTabChange} />
        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain ${scrollbar.scrollbar}`}>
          <TemplateTabBody
            activeTab={activeTab}
            template={template}
            projects={projects}
            exactImpact={exactImpact}
            impactLoading={impactLoading}
            impactError={impactError}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

export function TemplateDetailHeader({
  template,
  onClose,
  onApply,
  onEdit,
  onDelete,
  canManageTemplate,
  actionError,
  deleting,
}) {
  return (
    <div className="p-6 border-b border-slate-100 shrink-0">
      <div className="flex items-start justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-indigo-50 text-indigo-600 border border-indigo-100">
            <Box size={22} />
          </div>
          <div>
            <h3 className="font-bold text-xl text-slate-900 leading-tight">{template.name}</h3>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Badge variant="blue">{template.templateType?.name ?? 'Untyped'}</Badge>
              <Badge variant="neutral">{String(template.format ?? '').toUpperCase()}</Badge>
              <Badge variant={badgeVariant(template.status)}>{template.status}</Badge>
              <span className="text-xs text-slate-500">Updated {formatDateTimeToSecond(template.updatedAt)}</span>
            </div>
          </div>
        </div>
        <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors">
          <X size={20} className="text-slate-400" />
        </button>
      </div>

      {template.description ? (
        <p className="text-sm text-slate-600 mb-6 bg-slate-50 p-3 rounded-lg border border-slate-100">
          {template.description}
        </p>
      ) : null}

      {actionError ? (
        <p className="mb-4 text-xs text-rose-600 bg-rose-50 border border-rose-100 rounded-lg px-3 py-2">
          {actionError}
        </p>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {onApply && <button onClick={onApply} disabled={!canManageTemplate}
          className="border rounded-lg px-4 py-2 text-sm font-bold disabled:opacity-50">Apply to Project</button>}
        <button
          onClick={onEdit}
          disabled={!canManageTemplate}
          title={canManageTemplate ? 'Edit this template fragment.' : 'Writer or admin role is required.'}
          className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold ${canManageTemplate
              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
              : 'bg-slate-200 text-slate-500 cursor-not-allowed'
            }`}
        >
          <Edit3 size={16} /> Edit Template
        </button>
        <button
          onClick={onDelete}
          disabled={!canManageTemplate || deleting}
          title={canManageTemplate ? 'Delete this template if it is not used by a project.' : 'Writer or admin role is required.'}
          className={`flex items-center justify-center gap-2 py-2 px-4 rounded-lg text-sm font-bold border ${canManageTemplate && !deleting
              ? 'bg-white border-rose-200 text-rose-600 hover:bg-rose-50'
              : 'bg-white border-slate-200 text-slate-400 cursor-not-allowed'
            }`}
        >
          <Trash2 size={16} /> {deleting ? 'Deleting...' : 'Delete'}
        </button>
      </div>
    </div>
  );
}

export function TemplateTabs({ activeTab, onChange }) {
  return (
    <div className="flex px-6 border-b border-slate-100 bg-slate-50/30 shrink-0">
      {TABS.map((tab) => (
        <button
          key={tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex items-center gap-2 py-4 px-4 text-xs font-bold border-b-2 transition-all ${activeTab === tab.id
              ? 'border-indigo-600 text-indigo-600'
              : 'border-transparent text-slate-400 hover:text-slate-600'
            }`}
        >
          <tab.icon size={14} /> {tab.label}
        </button>
      ))}
    </div>
  );
}

export function TemplateTabBody({
  activeTab,
  template,
  projects = [],
  exactImpact,
  impactLoading,
  impactError,
}) {
  const formattedRawContent = formatConfigContent(
    template.format,
    template.rawContent,
    template.parsedContent,
  );
  const fallbackImpact = useMemo(() => buildTemplateImpact(projects, template), [projects, template]);
  const impact = useMemo(
    () => exactImpact ? groupTemplateImpactRows(exactImpact) : fallbackImpact,
    [exactImpact, fallbackImpact],
  );

  return (
    <div className="p-6">
      {activeTab === 'definition' ? (
        <div className="space-y-5">
          <div className="grid grid-cols-2 gap-3">
            <TemplateMeta label="Format" value={template.format} />
            <TemplateMeta label="Type" value={template.templateType?.name} />
            <TemplateMeta label="Version" value={`v${template.version}`} />
            <TemplateMeta label="Updated" value={formatDateTimeToSecond(template.updatedAt)} />
          </div>

          {template.keyConsistency && !template.keyConsistency.consistent ? (
            <section className="p-4 rounded-lg border border-amber-100 bg-amber-50 space-y-2">
              <div className="flex items-center gap-2 text-sm font-bold text-amber-900">
                <AlertTriangle size={16} />
                Key consistency warning
              </div>
              <p className="text-xs text-amber-800">
                This variant differs from baseline template "{template.keyConsistency.baselineTemplateName}".
              </p>
              {template.keyConsistency.missingKeys?.length ? (
                <p className="text-xs text-amber-800">
                  Missing: {template.keyConsistency.missingKeys.join(', ')}
                </p>
              ) : null}
              {template.keyConsistency.extraKeys?.length ? (
                <p className="text-xs text-amber-800">
                  Extra: {template.keyConsistency.extraKeys.join(', ')}
                </p>
              ) : null}
            </section>
          ) : null}

          <section className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Raw fragment</span>
              <span>{template.format}</span>
            </div>
            <pre className="min-h-40 p-4 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {formattedRawContent}
            </pre>
          </section>

          <section className="space-y-2">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Parsed content</span>
              <span>{template.keysCount} values</span>
            </div>
            <pre className="min-h-40 p-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
              {formatParsedContent(template.parsedContent)}
            </pre>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Detected values</span>
              <span>Fragment preview</span>
            </div>
            {template.keys.length === 0 ? (
              <p className="p-4 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400">
                No values detected in parsed content.
              </p>
            ) : (
              template.keys.map((item) => (
                <div key={item.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-100 gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-mono font-semibold text-slate-900">{item.key}</p>
                    <p className="text-xs text-slate-500 mt-1">Default: {item.defaultValue}</p>
                  </div>
                  <Badge variant="blue">Template value</Badge>
                </div>
              ))
            )}
          </section>
        </div>
      ) : null}

      {activeTab === 'impact' ? (
        <TemplateImpactView
          template={template}
          impact={impact}
          loading={impactLoading}
          error={impactError}
          exact={Boolean(exactImpact)}
        />
      ) : null}
    </div>
  );
}
