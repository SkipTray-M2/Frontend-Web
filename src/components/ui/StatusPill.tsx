export type PillTone = 'emerald' | 'rose' | 'amber' | 'indigo' | 'brand' | 'slate';

interface StatusPillProps {
  label: string;
  tone?: PillTone;
}

const TONE_CLASSES: Record<PillTone, string> = {
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
  brand:
    'bg-[var(--tenant-primary-soft,#eef2ff)] text-[var(--tenant-primary-text,#4338ca)] border-[var(--tenant-primary-border,#c7d2fe)]',
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
};

export function StatusPill({ label, tone = 'slate' }: StatusPillProps) {
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap ${TONE_CLASSES[tone]}`}
    >
      {label}
    </span>
  );
}
