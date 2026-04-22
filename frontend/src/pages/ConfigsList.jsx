import { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Box,
  CheckCircle2,
  ChevronRight,
  Edit3,
  Filter,
  Info,
  Lock,
  Radar,
  Search,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { Badge, Card, FilterChip, SectionHeader } from '../components/ui/index.js';
import { ConfigImportModal } from '../components/ConfigImportModal.jsx';
import { badgeVariant } from '../lib/badgeVariant.js';
import { configRows } from '../data/configs.js';
import scrollbar from '../styles/scrollbar.module.css';

export function ConfigsList({ scope, onOpenDetail, onOpenImpact, onProposeChange, onImportSubmit }) {
  const [selectedRow, setSelectedRow] = useState(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  return (
    <div className="relative h-full">
      <SectionHeader
        title="Configurations"
        description="Trace effective values back to their source of truth across project, site, and environment layers."
        actions={
          <>
            <button
              onClick={() => setIsImportOpen(true)}
              className="px-4 py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 flex items-center gap-2"
            >
              <Upload size={16} /> Import
            </button>
            <button className="px-4 py-2 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 shadow-sm flex items-center gap-2">
              <CheckCircle2 size={16} /> Create Config
            </button>
          </>
        }
      />

      <div className="mb-4 flex items-center gap-2 px-3 py-2 rounded-lg bg-indigo-50/60 border border-indigo-100 text-xs text-indigo-800">
        <Info size={13} className="text-indigo-500 shrink-0" />
        <span>
          Scope is controlled from the top bar. Filters below are additional dimensions that are
          independent of project/site/environment.
        </span>
      </div>

      <Card className="mb-6 p-3 flex flex-wrap gap-3 items-center bg-slate-50/50">
        <div className="relative flex-1 min-w-[240px]">
          <Search className="absolute left-3 top-2.5 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search keys, values, sources, or templates..."
            className="w-full pl-9 pr-4 py-2 rounded-lg border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>
        <div className="flex gap-2 flex-wrap">
          <FilterChip icon={Filter} label="Layer" value="All" />
          <FilterChip icon={Box} label="Template" value="Any" />
          <FilterChip icon={ShieldCheck} label="Status" value="Any" />
          <FilterChip icon={Lock} label="Secret" value="Mixed" />
        </div>
      </Card>

      <Card className="overflow-hidden">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-slate-500 text-left border-b border-slate-100">
            <tr>
              <th className="px-5 py-4 font-semibold">Key</th>
              <th className="px-5 py-4 font-semibold">Effective Value</th>
              <th className="px-5 py-4 font-semibold">Source</th>
              <th className="px-5 py-4 font-semibold">Layer</th>
              <th className="px-5 py-4 font-semibold">Used By</th>
              <th className="px-5 py-4 font-semibold">Status</th>
              <th className="px-5 py-4 font-semibold"></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {configRows.map((config) => (
              <tr
                key={config.key}
                onClick={() => setSelectedRow(config)}
                className={`hover:bg-indigo-50/30 cursor-pointer transition-colors group ${
                  selectedRow?.key === config.key ? 'bg-indigo-50' : ''
                }`}
              >
                <td className="px-5 py-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-medium text-slate-900">{config.key}</span>
                    {config.badges.includes('Secret') ? <Lock size={12} className="text-slate-400" /> : null}
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenImpact?.(config.key);
                      }}
                      title="Find impact across all projects"
                      className="ml-1 p-1 rounded-md text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                    >
                      <Radar size={12} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onProposeChange?.(config.key);
                      }}
                      title="Propose a value change"
                      className="p-1 rounded-md text-slate-300 hover:bg-indigo-50 hover:text-indigo-600 transition-colors"
                    >
                      <Edit3 size={12} />
                    </button>
                  </div>
                </td>
                <td className="px-5 py-4 text-slate-600 truncate max-w-[220px] font-mono text-xs">
                  {config.effectiveValue}
                </td>
                <td className="px-5 py-4 text-xs text-slate-500">{config.source}</td>
                <td className="px-5 py-4">
                  <Badge variant={badgeVariant(config.layer)}>{config.layer}</Badge>
                </td>
                <td className="px-5 py-4 text-xs text-slate-500">{config.usedBy}</td>
                <td className="px-5 py-4">
                  <Badge variant={badgeVariant(config.status)}>{config.status}</Badge>
                </td>
                <td className="px-5 py-4 text-right">
                  <ChevronRight size={16} className="text-slate-300 group-hover:text-indigo-400 inline-block" />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <AnimatePresence>
        {selectedRow ? (
          <ConfigDetailDrawer
            config={selectedRow}
            onClose={() => setSelectedRow(null)}
            onOpenDetail={onOpenDetail}
            onOpenImpact={onOpenImpact}
            onProposeChange={onProposeChange}
          />
        ) : null}
      </AnimatePresence>

      <AnimatePresence>
        {isImportOpen ? (
          <ConfigImportModal
            scope={scope}
            onClose={() => setIsImportOpen(false)}
            onSubmit={(payload) => {
              setIsImportOpen(false);
              onImportSubmit?.(payload);
            }}
          />
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function ConfigDetailDrawer({ config, onClose, onOpenDetail, onOpenImpact, onProposeChange }) {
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
        className={`absolute right-0 top-0 bottom-0 w-[460px] bg-white shadow-2xl border-l border-slate-200 z-20 overflow-y-auto ${scrollbar.scrollbar}`}
      >
        <div className="p-6">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h3 className="font-bold text-lg text-slate-900">Configuration Detail</h3>
              <p className="text-xs text-slate-500 mt-1">Source tracing and effective value resolution</p>
            </div>
            <button onClick={onClose} className="p-1 hover:bg-slate-100 rounded-md">
              <X size={20} className="text-slate-500" />
            </button>
          </div>

          <div className="space-y-6">
            <div>
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <span className="font-mono text-lg font-bold text-slate-900">{config.key}</span>
                {config.badges.map((item) => (
                  <Badge key={item} variant={badgeVariant(item)}>
                    {item}
                  </Badge>
                ))}
              </div>
              <p className="text-sm text-slate-600">{config.description}</p>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                  Effective Value
                </label>
                <p className="font-mono text-sm text-slate-900 break-all">{config.effectiveValue}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 bg-slate-50">
                <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">
                  Raw Value
                </label>
                <p className="font-mono text-sm text-slate-700 break-all">{config.rawValue}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <MetaField label="Source of Truth" value={config.sourceOfTruth} />
              <MetaField label="Inherited From" value={config.inheritedFrom} />
              <MetaField label="Overridden At" value={config.overriddenAt} />
              <MetaField label="Used By" value={config.usedBy} />
              <MetaField label="Last Modified By" value={config.lastModifiedBy} />
              <MetaField label="Last Modified Time" value={config.lastModifiedTime} />
            </div>

            <div>
              <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-3">
                Inheritance Path
              </label>
              <div className="space-y-3">
                {config.lineage.map((step, index) => {
                  const isLast = index === config.lineage.length - 1;
                  return (
                    <div key={`${config.key}-${step.label}`} className="flex items-center gap-3">
                      <div className="flex flex-col items-center">
                        <div
                          className={`w-2.5 h-2.5 rounded-full ${
                            isLast ? 'bg-emerald-500 ring-4 ring-emerald-100' : 'bg-indigo-400 ring-4 ring-indigo-50'
                          }`}
                        />
                        {!isLast ? <div className="w-0.5 h-7 bg-slate-200" /> : null}
                      </div>
                      <div className="flex-1">
                        <p className="text-xs font-bold text-slate-700">{step.label}</p>
                        <p className="text-xs text-slate-500">{step.name}</p>
                      </div>
                      <div className="font-mono text-[11px] text-slate-700">{step.value}</div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 space-y-2">
              <button
                onClick={() => onProposeChange?.(config.key)}
                className="w-full py-2.5 bg-indigo-600 text-white rounded-lg text-sm font-medium hover:bg-indigo-700 transition-colors flex items-center justify-center gap-2"
              >
                <Edit3 size={14} /> Propose value change
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => onOpenDetail(config)}
                  className="w-full py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors"
                >
                  Open Full Detail
                </button>
                <button
                  onClick={() => onOpenImpact?.(config.key)}
                  className="w-full py-2 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-medium hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
                >
                  <Radar size={14} /> View Impact
                </button>
              </div>
            </div>
          </div>
        </div>
      </motion.div>
    </>
  );
}

function MetaField({ label, value }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-widest block mb-1">{label}</label>
      <p className="text-slate-700 font-medium">{value}</p>
    </div>
  );
}
