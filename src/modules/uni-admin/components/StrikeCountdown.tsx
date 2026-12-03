import { useEffect, useState } from 'react';
import { StatusPill } from '../../../components/ui';

interface StrikeCountdownProps {
  suspendedUntil: string | null;
}

function formatRemaining(ms: number): string {
  if (ms <= 0) return 'Expired';
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, '0');
  if (days > 0) {
    return `${days}d ${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
  }
  return `${pad(hours)}h ${pad(minutes)}m ${pad(seconds)}s`;
}

export function StrikeCountdown({ suspendedUntil }: StrikeCountdownProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!suspendedUntil) return;
    const targetMs = new Date(suspendedUntil).getTime();
    if (Number.isNaN(targetMs) || targetMs <= Date.now()) return;

    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [suspendedUntil]);

  if (!suspendedUntil) {
    return <StatusPill label="Not Suspended" tone="slate" />;
  }

  const targetMs = new Date(suspendedUntil).getTime();
  if (Number.isNaN(targetMs)) {
    return <span className="font-mono text-xs text-slate-500">{suspendedUntil}</span>;
  }

  const remainingMs = targetMs - nowMs;
  if (remainingMs <= 0) {
    return <StatusPill label="Suspension Expired" tone="emerald" />;
  }

  return (
    <div className="space-y-1">
      <StatusPill label={`Suspended · ${formatRemaining(remainingMs)}`} tone="rose" />
      <div className="font-mono text-[11px] tabular-nums text-slate-500">
        Until {new Date(targetMs).toLocaleString()}
      </div>
    </div>
  );
}
