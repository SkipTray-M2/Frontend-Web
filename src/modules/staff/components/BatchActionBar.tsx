import { Flame, X } from 'lucide-react';
import { Button } from '../../../components/ui';

interface BatchActionBarProps {
  selectedCount: number;
  submitting: boolean;
  onClear: () => void;
  onBatchPrepare: () => void;
}

export function BatchActionBar({
  selectedCount,
  submitting,
  onClear,
  onBatchPrepare,
}: BatchActionBarProps) {
  if (selectedCount === 0) return null;

  const canBatchStart = selectedCount >= 2;

  return (
    <div className="fixed inset-x-0 bottom-5 z-40 mx-auto flex w-fit max-w-[92vw] items-center gap-3 rounded-2xl border border-slate-200 bg-slate-900 px-4 py-3 text-white shadow-xl">
      <div className="text-sm font-medium tabular-nums">
        <span className="font-bold">{selectedCount}</span>{' '}
        {selectedCount === 1 ? 'order selected' : 'orders selected'}
        {!canBatchStart && (
          <span className="ml-2 text-xs text-slate-300">
            (Select at least 2 accepted orders to batch prepare)
          </span>
        )}
      </div>

      <Button
        variant="ghost"
        size="sm"
        disabled={submitting}
        onClick={onClear}
        icon={<X className="h-3.5 w-3.5" aria-hidden="true" />}
        className="text-slate-200 hover:bg-slate-800 hover:text-white"
      >
        Clear
      </Button>

      {canBatchStart && (
        <Button
          variant="primary"
          size="sm"
          loading={submitting}
          onClick={onBatchPrepare}
          icon={<Flame className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Batch Start Preparing
        </Button>
      )}
    </div>
  );
}
