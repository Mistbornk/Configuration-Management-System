
export function MetadataCard({ label, value }) {
  return (
    <div className="rounded-lg border border-slate-100 bg-slate-50 p-3">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="mt-1 text-sm font-bold text-slate-800">{value ?? '—'}</p>
    </div>
  );
}

export function CodePanel({ title, content, dark = false }) {
  const lines = String(content ?? '').split('\n');

  return (
    <div className={`font-mono text-xs overflow-x-auto ${dark ? 'bg-slate-950 text-slate-100' : 'bg-white text-slate-700 xl:border-l border-slate-100'}`}>
      <div className={`px-3 py-2 text-[10px] font-bold uppercase tracking-widest border-b ${
        dark ? 'text-slate-400 border-slate-800 bg-slate-900' : 'text-slate-400 border-slate-100 bg-slate-50'
      }`}>
        {title}
      </div>
      {lines.map((line, index) => (
        <div
          key={`${title}-${index}`}
          className={`grid grid-cols-[56px_1fr] min-h-8 border-b ${
            dark ? 'border-slate-800' : 'border-slate-100'
          }`}
        >
          <div className={`px-3 py-2 text-right select-none ${
            dark ? 'text-slate-500 bg-slate-900' : 'text-slate-400 bg-slate-50'
          }`}>
            {index + 1}
          </div>
          <pre className="px-3 py-2 whitespace-pre-wrap break-words">{line}</pre>
        </div>
      ))}
    </div>
  );
}

export function MetadataLine({ label, value }) {
  return (
    <div className="mb-3 last:mb-0">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="mt-1 font-medium text-slate-700 break-words">{value}</p>
    </div>
  );
}
