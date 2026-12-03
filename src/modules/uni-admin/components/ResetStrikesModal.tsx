import { RotateCcw } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { resetConsumerStrikes } from '../../../api/accountsApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { ConsumerStrikeDto } from '../../../types/accounts';

interface ResetStrikesModalProps {
  consumer: ConsumerStrikeDto | null;
  onClose: () => void;
  onReset: (updated: ConsumerStrikeDto) => void;
}

export function ResetStrikesModal({ consumer, onClose, onReset }: ResetStrikesModalProps) {
  const { pushToast } = useToast();
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setReason('');
    setError(null);
    setSubmitting(false);
  }, [consumer]);

  if (!consumer) return null;

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    if (reason.trim().length < 5) {
      setError('Provide a clear audit reason (minimum 5 characters).');
      return;
    }

    setSubmitting(true);
    try {
      const updated = await resetConsumerStrikes(consumer.user_id, { reason: reason.trim() });
      pushToast(`Strikes reset for ${consumer.name}.`, 'success');
      onReset(updated);
      onClose();
    } catch (err) {
      setError(getErrorMessage(err, 'Failed to reset strikes.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(consumer)}
      onClose={onClose}
      disableClose={submitting}
      title="Reset Consumer Strikes"
      description={`Clears ${consumer.strike_count} strike(s) and lifts active suspension for ${consumer.name}.`}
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
            icon={<RotateCcw className="h-4 w-4" aria-hidden="true" />}
          >
            Reset Strikes
          </Button>
        </>
      }
    >
      <form id="reset-strikes-form" onSubmit={handleSubmit} className="space-y-4">
        {error && <ErrorBanner title="Action Failed" message={error} />}

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-900">{consumer.name}</span>
            <span className="font-mono text-slate-600">{consumer.id_number}</span>
          </div>
          <p className="mt-1 text-slate-500">
            Current strikes: <strong className="text-slate-900">{consumer.strike_count}</strong>
          </p>
        </div>

        <div>
          <label htmlFor="strike-reset-reason" className="block text-xs font-medium text-slate-700">
            Mandatory Audit Reason
          </label>
          <textarea
            id="strike-reset-reason"
            required
            rows={3}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Medical emergency verified with Dean of Students office."
            className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[var(--color-primary)] focus:ring-2 focus:ring-[var(--color-primary-soft)] focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">
            Recorded permanently in the university strike audit trail.
          </p>
        </div>
      </form>
    </Modal>
  );
}
