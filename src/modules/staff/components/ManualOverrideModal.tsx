import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { overrideCollection } from '../../../api/ordersApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { VerifyPickupResponse } from '../../../types/orders';

interface ManualOverrideModalProps {
  open: boolean;
  orderId: string;
  orderNumber?: number;
  onClose: () => void;
  onOverridden: (res: VerifyPickupResponse) => void;
}

export function ManualOverrideModal({
  open,
  orderId,
  orderNumber,
  onClose,
  onOverridden,
}: ManualOverrideModalProps) {
  const { pushToast } = useToast();
  const [idVerified, setIdVerified] = useState(false);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open) {
      setIdVerified(false);
      setReason('');
      setError(null);
      setSubmitting(false);
    }
  }, [open]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    if (!idVerified) {
      setError('Confirm that you visually verified the consumer’s physical Campus ID card.');
      return;
    }
    if (reason.trim().length < 5) {
      setError('Provide an audit reason of at least 5 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await overrideCollection(orderId, {
        id_verified: true,
        reason: reason.trim(),
      });
      pushToast(`Order #${res.order_number} collected via manual override.`, 'success');
      onOverridden(res);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Manual collection override failed.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      disableClose={submitting}
      title="Manual Collection Override"
      description={
        orderNumber
          ? `Authorize counter handover for locked Order #${orderNumber}.`
          : 'Authorize counter handover after physical ID verification.'
      }
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="manual-override-form"
            variant="danger"
            loading={submitting}
            icon={<ShieldCheck className="h-4 w-4" aria-hidden="true" />}
          >
            Confirm Manual Handover
          </Button>
        </>
      }
    >
      <form id="manual-override-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Override Rejected" message={error} />}

        <label className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-950">
          <input
            type="checkbox"
            checked={idVerified}
            onChange={(e) => setIdVerified(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-amber-400 accent-amber-700"
          />
          <span>
            I have physically inspected the consumer&apos;s University ID card and confirmed their
            identity matches this order.
          </span>
        </label>

        <div>
          <label htmlFor="override-reason" className="block text-xs font-medium text-slate-700">
            Audit Reason (Minimum 5 characters)
          </label>
          <textarea
            id="override-reason"
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Student phone battery dead; verified Campus ID #RV22CS041."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
        </div>
      </form>
    </Modal>
  );
}
