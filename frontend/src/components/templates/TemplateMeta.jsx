export function TemplateMeta({ label, value }) {
  return (
    <div className="p-3 rounded-lg border border-slate-100 bg-slate-50">
      <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{label}</p>
      <p className="text-xs font-semibold text-slate-700 mt-1 break-words">{value || '—'}</p>
    </div>
  );
}
