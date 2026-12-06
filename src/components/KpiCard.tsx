interface KpiCardProps {
  label: string;
  value: string;
  subline: string;
  tone?: 'neutral' | 'positive' | 'warning' | 'critical';
  sourceNote?: string;
}

export function KpiCard({
  label,
  value,
  subline,
  tone = 'neutral',
  sourceNote,
}: KpiCardProps) {
  const toneClass =
    tone === 'positive'
      ? 'text-emerald-700'
      : tone === 'warning'
        ? 'text-amber-700'
        : tone === 'critical'
          ? 'text-red-700'
          : 'text-slate-900';

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-3">
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 tracking-tight">{label}</span>
        {sourceNote && (
          <span className="text-[11px] font-mono text-slate-400 shrink-0">{sourceNote}</span>
        )}
      </div>
      <div className={`text-2xl font-semibold font-mono tabular-nums tracking-tight ${toneClass}`}>
        {value}
      </div>
      <div className="text-xs text-slate-500 leading-relaxed">{subline}</div>
    </div>
  );
}
