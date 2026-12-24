import { useMemo } from 'react';
import { formatParsedContent, formatConfigContent } from '../../lib/formatConfigContent.js';
import { motion } from 'framer-motion';
import { Badge } from '../ui/index.js';
import { X } from 'lucide-react';
import scrollbar from '../../styles/scrollbar.module.css';
import { buildTemplateModalKeys, applyEffectiveValues } from './helpers.js';

export function ProjectTemplateViewModal({ template, onClose }) {
  const keys = useMemo(() => buildTemplateModalKeys(template), [template]);
  const source = template.cloneSource;
  const hasOverrides = keys.some((item) => item.overridden);
  const effectiveParsedContent = useMemo(
    () => applyEffectiveValues(template.parsedContent, keys),
    [keys, template.parsedContent],
  );
  const displayedParsedContent = hasOverrides ? effectiveParsedContent : template.parsedContent;
  const displayedRawContent = hasOverrides
    ? formatParsedContent(effectiveParsedContent)
    : formatConfigContent(template.format, template.rawContent, template.parsedContent);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
      className="fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/35 backdrop-blur-[2px]"
    >
      <motion.div
        initial={{ opacity: 0, scale: 0.96, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 12 }}
        transition={{ duration: 0.18 }}
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl h-[min(86vh,900px)] bg-white shadow-2xl border border-slate-200 rounded-xl overflow-hidden flex flex-col"
      >
        <div className="p-6 border-b border-slate-100 shrink-0">
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="blue">{template.templateType?.name ?? 'Template'}</Badge>
                <Badge variant="neutral">{String(template.format ?? '').toUpperCase()}</Badge>
                <Badge variant={template.status === 'active' ? 'green' : 'neutral'}>{template.status ?? 'draft'}</Badge>
                {source?.mixed ? <Badge variant="orange">Mixed source</Badge> : null}
                {hasOverrides ? <Badge variant="orange">Effective override view</Badge> : null}
              </div>
              <h3 className="mt-3 font-bold text-xl text-slate-900 leading-tight break-words">
                {template.templateName ?? template.name}
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Priority {template.priority ?? '—'} / {keys.length} key{keys.length === 1 ? '' : 's'}
              </p>
              {source ? (
                <p className="text-xs text-slate-500 mt-1">
                  Source scope: <span className="font-semibold text-slate-700">{source.siteName}</span> /{' '}
                  <span className="font-semibold text-slate-700">{source.environmentName}</span>
                </p>
              ) : null}
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-slate-100 rounded-md transition-colors shrink-0">
              <X size={20} className="text-slate-400" />
            </button>
          </div>
        </div>

        <div className={`min-h-0 flex-1 overflow-y-auto overscroll-contain p-6 space-y-5 ${scrollbar.scrollbar}`}>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <section className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                <span>{hasOverrides ? 'Effective content' : 'Raw content'}</span>
                <span>{template.format}</span>
              </div>
              <pre className="min-h-56 p-4 rounded-lg border border-slate-200 bg-slate-950 text-slate-100 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
                {displayedRawContent}
              </pre>
            </section>

            <section className="space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
                <span>{hasOverrides ? 'Effective parsed content' : 'Parsed content'}</span>
                <span>{keys.length} leaf keys</span>
              </div>
              <pre className="min-h-56 p-4 rounded-lg border border-slate-200 bg-white text-slate-700 text-xs leading-relaxed overflow-x-auto whitespace-pre-wrap">
                {formatParsedContent(displayedParsedContent)}
              </pre>
            </section>
          </div>

          <section className="space-y-3">
            <div className="flex items-center justify-between text-[10px] font-bold text-slate-400 uppercase tracking-widest px-1">
              <span>Detected keys</span>
              <span>Template values</span>
            </div>
            {keys.length === 0 ? (
              <p className="p-4 rounded-lg border border-dashed border-slate-200 text-center text-xs text-slate-400">
                No keys detected in this template.
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {keys.map((item) => (
                  <div key={item.key} className="p-3 rounded-lg border border-slate-100 bg-slate-50/50">
                    <p className="text-xs font-mono font-semibold text-slate-800 break-words">{item.key}</p>
                    <p className="text-[11px] text-slate-500 mt-1 break-words">
                      Value: {item.effectiveValue ?? item.defaultValue}
                      {item.overridden ? ` (override, base: ${item.baseValue})` : ''}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </motion.div>
    </motion.div>
  );
}
