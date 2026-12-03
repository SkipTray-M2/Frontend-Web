import { ShieldCheck } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { resetConsumerStrikes } from '../../../api/strikesApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { ConsumerStrikeDto } from '../../../types/strikes';

interface ResetStrikesModalProps {
  consumer: ConsumerStrikeDto | null;
  onClose: () => void;
  onResetComplete: (userId: string) => void;
}

export function ResetStrikesModal({
  consumer,
  onClose,
  onResetComplete,
}: ResetStrikesModalProps) {
  const { pushToast } = useToast();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!consumer) return;
    setReason('');
    setSubmitting(false);
    setError(null);
  }, [consumer]);

  if (!consumer) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    const trimmed = reason.trim();
    if (trimmed.length < 5) {
      setError('Provide a mandatory audit reason (at least 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      await resetConsumerStrikes(consumer.user_id, { reason: trimmed });
      pushToast(`Strikes reset and suspension lifted for ${consumer.name}.`, 'success');
      onResetComplete(consumer.user_id);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reset consumer strikes.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(consumer)}
      title="Reset Strikes & Lift Suspension"
      description={`${consumer.name} (${consumer.id_number})`}
      onClose={onClose}
      disableClose={submitting}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button
            type="submit"
            form="reset-strikes-form"
            variant="primary"
            loading={submitting}
            disabled={reason.trim().length < 5}
          >
            Confirm Reset
          </Button>
        </>
      }
    >
      <form id="reset-strikes-form" onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
          <div>
            <p className="font-medium text-slate-900">
              Current strikes: <span className="font-mono">{consumer.strike_count}</span>
            </p>
            <p className="mt-0.5 text-slate-600">
              Resetting strikes clears the active suspension and records an immutable{' '}
              <code className="font-mono">STRIKES_RESET</code> entry in the audit log.
            </p>
          </div>
        </div>

        {error && <ErrorBanner message={error} />}

        <div>
          <label htmlFor="reset-strikes-reason" className="block text-xs font-medium text-slate-700">
            Mandatory Audit Reason
          </label>
          <textarea
            id="reset-strikes-reason"
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Student presented valid medical emergency excuse to Dean office."
            className="mt-1.5 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 focus:outline-none"
          />
          <p className="mt-1 text-xs text-slate-500">Minimum 5 characters required.</p>
        </div>
      </form>
    </Modal>
  );
}
