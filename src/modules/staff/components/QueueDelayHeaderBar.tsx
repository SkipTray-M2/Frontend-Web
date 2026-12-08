import { Clock, Megaphone, Volume2, VolumeX } from 'lucide-react';
import { useState } from 'react';
import { Button } from '../../../components/ui';
import { useKitchenRealtime } from '../hooks/useKitchenRealtime';
import { BroadcastDelayModal } from './BroadcastDelayModal';

export function QueueDelayHeaderBar() {
  const {
    orders,
    canteenName,
    activeCount,
    estimatedWaitMinutes,
    soundEnabled,
    setSoundEnabled,
  } = useKitchenRealtime();
  const [delayModalOpen, setDelayModalOpen] = useState(false);

  return (
    <>
      <div className="flex flex-wrap items-center justify-end gap-2 sm:gap-3">
        <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-700 tabular-nums">
          <span className="hidden font-semibold text-slate-900 sm:inline">{canteenName}</span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            |
          </span>
          <span>
            Active: <strong className="text-slate-900">{activeCount}</strong>
          </span>
          <span className="text-slate-300" aria-hidden="true">
            |
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />
            Est. Wait: <strong className="text-slate-900">{Number.isFinite(estimatedWaitMinutes) ? estimatedWaitMinutes : 0}m</strong>
          </span>
        </div>

        <button
          type="button"
          onClick={() => setSoundEnabled(!soundEnabled)}
          title={soundEnabled ? 'Mute incoming order chime' : 'Enable incoming order chime'}
          aria-label={soundEnabled ? 'Mute incoming order chime' : 'Enable incoming order chime'}
          className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition-colors ${
            soundEnabled
              ? 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
              : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
          }`}
        >
          {soundEnabled ? (
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
          )}
          <span className="hidden sm:inline">{soundEnabled ? 'Chime On' : 'Muted'}</span>
        </button>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => setDelayModalOpen(true)}
          icon={<Megaphone className="h-3.5 w-3.5 text-amber-600" aria-hidden="true" />}
        >
          Broadcast Delay
        </Button>
      </div>

      <BroadcastDelayModal
        open={delayModalOpen}
        orders={orders}
        onClose={() => setDelayModalOpen(false)}
      />
    </>
  );
}
