import type { ReactNode } from 'react';
import { Card } from './Card';

export type KpiTone = 'slate' | 'emerald' | 'rose' | 'indigo';

interface KpiCardProps {
  label: string;
  value: number | string;
  icon: ReactNode;
  tone?: KpiTone;
  subtitle?: string;
  loading?: boolean;
}

const TONE_CLASSES: Record<KpiTone, string> = {
  slate: 'bg-slate-100 text-slate-700',
  emerald: 'bg-emerald-50 text-emerald-700',
  rose: 'bg-rose-50 text-rose-700',
  indigo: 'bg-indigo-50 text-indigo-600',
};

export function KpiCard({
  label,
  value,
  icon,
  tone = 'indigo',
  subtitle,
  loading = false,
}: KpiCardProps) {
  return (
    <Card className="p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-medium uppercase tracking-wider text-slate-500">{label}</p>
          {loading ? (
            <div className="mt-2 h-8 w-20 animate-pulse rounded bg-slate-200" />
          ) : (
            <p className="mt-2 text-2xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {value}
            </p>
          )}
          {subtitle && <p className="mt-1 text-xs text-slate-500">{subtitle}</p>}
        </div>
        <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${TONE_CLASSES[tone]}`}>
          {icon}
        </div>
      </div>
    </Card>
  );
}
