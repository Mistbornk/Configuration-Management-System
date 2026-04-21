import { useState } from 'react';
import { Copy, Download, Eye } from 'lucide-react';
import { Card, SectionHeader } from '../components/ui/index.js';
import scrollbar from '../styles/scrollbar.module.css';

const FORMATS = ['YAML', 'Properties', 'Env'];

const METADATA_ROWS = [
  ['Project', 'Core API'],
  ['Site', 'US-West-12'],
  ['Environment', 'Production'],
  ['Version', 'v1.4.9'],
  ['Generated Time', '2026-04-20 10:32'],
  ['Source Summary', '142 keys / 8 overrides / 3 secrets masked'],
];

export function Export() {
  const [format, setFormat] = useState('YAML');

  return (
    <div className="h-full flex flex-col">
      <SectionHeader
        title="Export Configuration"
        description="Generate deployment-ready configuration files from resolved effective values."
      />

      <div className="flex-1 grid grid-cols-1 lg:grid-cols-5 gap-6 min-h-0">
        <div className="lg:col-span-2 space-y-6 overflow-y-auto pr-2">
          <Card className="p-5 space-y-6">
            <ExportContextFields />
            <ExportFormatPicker format={format} onChange={setFormat} />
            <ExportActions />
          </Card>

          <Card className="p-5">
            <h4 className="text-sm font-bold text-slate-900 mb-4">Resolved Metadata</h4>
            <div className="space-y-3 text-sm">
              {METADATA_ROWS.map(([label, value]) => (
                <div key={label} className="flex justify-between">
                  <span className="text-slate-500">{label}</span>
                  <span className={label === 'Version' ? 'font-mono text-slate-800' : 'text-slate-800'}>{value}</span>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <ExportPreview format={format} />
      </div>
    </div>
  );
}

function ExportContextFields() {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">1. Selection Context</label>
      <div className="space-y-4">
        <div className="grid grid-cols-2 gap-4">
          <Field label="Project" options={['Core API', 'Admin UI']} />
          <Field label="Site" options={['US-West-12', 'Global']} />
        </div>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Environment" options={['Production', 'Staging']} accent />
          <Field label="Version" options={['Latest (v1.4.9)', 'v1.4.8']} />
        </div>
      </div>
    </div>
  );
}

function Field({ label, options, accent = false }) {
  return (
    <div className="space-y-1">
      <span className="text-xs text-slate-500">{label}</span>
      <select
        className={`w-full p-2 rounded border border-slate-200 text-sm ${
          accent ? 'font-bold text-indigo-600' : ''
        }`}
      >
        {options.map((option) => (
          <option key={option}>{option}</option>
        ))}
      </select>
    </div>
  );
}

function ExportFormatPicker({ format, onChange }) {
  return (
    <div>
      <label className="text-[10px] font-bold text-slate-400 uppercase mb-2 block">2. Output Format</label>
      <div className="grid grid-cols-3 gap-2">
        {FORMATS.map((option) => (
          <button
            key={option}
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

function ExportActions() {
  return (
    <div className="pt-2 flex gap-2">
      <button className="flex-1 py-3 bg-white border border-slate-200 text-slate-700 rounded-lg text-sm font-bold hover:bg-slate-50 flex items-center justify-center gap-2">
        <Eye size={18} /> Preview
      </button>
      <button className="flex-1 py-3 bg-indigo-600 text-white rounded-lg text-sm font-bold hover:bg-indigo-700 shadow-md flex items-center justify-center gap-2">
        <Download size={18} /> Export / Download
      </button>
      <button className="p-3 bg-white border border-slate-200 text-slate-600 rounded-lg hover:bg-slate-50">
        <Copy size={18} />
      </button>
    </div>
  );
}

function ExportPreview({ format }) {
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
        <pre className="text-indigo-300 whitespace-pre-wrap">
          <span className="text-slate-500"># Multi-Project Configuration Export</span>{'\n'}
          <span className="text-slate-500"># Generated from resolved effective configuration</span>{'\n'}
          <span className="text-slate-500"># Project: Core API | Site: US-West-12 | Env: Production</span>{'\n\n'}
          <span className="text-emerald-400">version:</span> "1.4.9"{'\n'}
          <span className="text-emerald-400">database:</span>{'\n'}
          {'  '}<span className="text-emerald-400">host:</span> "db-new.internal"{'\n'}
          {'  '}<span className="text-emerald-400">timeout:</span> 45 <span className="text-slate-500"># Site Override</span>{'\n'}
          {'  '}<span className="text-emerald-400">pool_size:</span> 100{'\n'}
          <span className="text-emerald-400">features:</span>{'\n'}
          {'  '}<span className="text-emerald-400">feature_flag_x:</span> false{'\n'}
          <span className="text-emerald-400">security:</span>{'\n'}
          {'  '}<span className="text-emerald-400">api_key:</span> <span className="text-rose-400">"********************"</span>{'\n'}
          {'  '}<span className="text-emerald-400">ssl_enabled:</span> true{'\n'}
        </pre>
      </div>
    </Card>
  );
}
