export function SectionHeader({ title, description, actions }) {
  return (
    <div className="flex items-center justify-between gap-4 mb-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900 tracking-tight">{title}</h1>
        {description ? <p className="text-sm text-slate-500 mt-1">{description}</p> : null}
      </div>
      <div className="flex gap-2 flex-wrap">{actions}</div>
    </div>
  );
}
