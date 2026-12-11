import { Megaphone } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { broadcastPrepDelay } from '../../../api/ordersApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { KitchenOrderDto } from '../../../types/orders';

const DELAY_OPTIONS = [5, 10, 15, 20] as const;

const DEFAULT_SLOTS = [
  '12:00 PM - 12:30 PM',
  '12:30 PM - 01:00 PM',
  '01:00 PM - 01:30 PM',
  '01:30 PM - 02:00 PM',
  '04:00 PM - 04:30 PM',
];

interface BroadcastDelayModalProps {
  open: boolean;
  orders: KitchenOrderDto[];
  onClose: () => void;
}

export function BroadcastDelayModal({ open, orders, onClose }: BroadcastDelayModalProps) {
  const { pushToast } = useToast();

  const slotOptions = useMemo(() => {
    const activeSlots = Array.from(new Set(orders.map((o) => o.pickup_time).filter(Boolean)));
    const combined = Array.from(new Set([...activeSlots, ...DEFAULT_SLOTS]));
    return combined;
  }, [orders]);

  const [slotLabel, setSlotLabel] = useState(slotOptions[0] ?? DEFAULT_SLOTS[0]!);
  const [delayMinutes, setDelayMinutes] = useState<number>(10);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setSlotLabel(slotOptions[0] ?? DEFAULT_SLOTS[0]!);
      setDelayMinutes(10);
      setReason('');
      setError(null);
      setSubmitting(false);
    }
  }, [open, slotOptions]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!slotLabel.trim()) {
      setError('Select a pickup slot.');
      return;
    }
    if (reason.trim().length < 4) {
      setError('Provide a short reason for the delay broadcast.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await broadcastPrepDelay({
        slot_label: slotLabel,
        delay_minutes: delayMinutes,
        reason: reason.trim(),
      });
      const notifiedCount =
        res.notifications_attempted ?? res.affected_orders_count ?? res.notified_count ?? 0;
      pushToast(`Notified ${notifiedCount} consumer(s) (+${res.delay_minutes}m).`, 'success');
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to broadcast prep delay.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      disableClose={submitting}
      title="Broadcast Prep Delay"
      description="Notify all consumers in a pickup slot about an estimated preparation delay."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="broadcast-delay-form"
            variant="primary"
            loading={submitting}
            icon={<Megaphone className="h-4 w-4" aria-hidden="true" />}
          >
            Send Delay Alert
          </Button>
        </>
      }
    >
      <form id="broadcast-delay-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Broadcast Failed" message={error} />}

        <div>
          <label htmlFor="delay-slot" className="block text-xs font-medium text-slate-700">
            Pickup Slot
          </label>
          <select
            id="delay-slot"
            value={slotLabel}
            onChange={(e) => setSlotLabel(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          >
            {slotOptions.map((slot) => (
              <option key={slot} value={slot}>
                {slot}
              </option>
            ))}
          </select>
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700">Delay Duration</span>
          <div className="mt-1.5 grid grid-cols-4 gap-2">
            {DELAY_OPTIONS.map((mins) => {
              const selected = delayMinutes === mins;
              return (
                <button
                  key={mins}
                  type="button"
                  onClick={() => setDelayMinutes(mins)}
                  className={`h-9 rounded-lg border text-sm font-semibold tabular-nums transition-colors ${
                    selected
                      ? 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  +{mins}m
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="delay-reason" className="block text-xs font-medium text-slate-700">
            Broadcast Message / Reason
          </label>
          <textarea
            id="delay-reason"
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. High lunch rush at dosa counter; fresh batch in progress."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}
