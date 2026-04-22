export function FilterChip({ icon: Icon, label, value }) {
  return (
    <button className="px-3 py-2 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-600 hover:bg-slate-50 flex items-center gap-2">
      <Icon size={14} />
      <span>{label}</span>
      <span className="text-slate-400">{value}</span>
    </button>
  );
}
