import { AlertTriangle, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { deleteCanteen } from '../../../api/canteensApi';
import { Button, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import type { CanteenDto } from '../../../types/canteens';

interface DeleteCanteenModalProps {
  canteen: CanteenDto | null;
  onClose: () => void;
  onDeleted: (canteenId: string) => void;
}

export function DeleteCanteenModal({ canteen, onClose, onDeleted }: DeleteCanteenModalProps) {
  const { pushToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const [blockedOrdersCount, setBlockedOrdersCount] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setBlockedOrdersCount(null);
    setError(null);
    setSubmitting(false);
  }, [canteen]);

  if (!canteen) return null;

  const handleDelete = async () => {
    setSubmitting(true);
    setError(null);
    setBlockedOrdersCount(null);
    try {
      await deleteCanteen(canteen.id);
      pushToast(`Canteen "${canteen.name}" and its assigned staff/admin accounts deleted.`, 'success');
      onDeleted(canteen.id);
      onClose();
    } catch (err) {
      if (err instanceof AppApiError && err.status === 409 && err.code === 'ACTIVE_ORDERS_EXIST') {
        const count =
          err.details?.active_orders_count ??
          err.details?.active_count ??
          canteen.active_orders_count;
        setBlockedOrdersCount(typeof count === 'number' ? count : 1);
        return;
      }
      setError(getErrorMessage(err, 'Failed to delete canteen.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={Boolean(canteen)}
      onClose={onClose}
      disableClose={submitting}
      title={blockedOrdersCount !== null ? 'Deletion Blocked: Active Orders Exist' : 'Delete Canteen'}
      description={`Canteen: ${canteen.name} (${canteen.code})`}
      footer={
        blockedOrdersCount !== null ? (
          <Button variant="primary" onClick={onClose}>
            Understood
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Cancel
            </Button>
            <Button
              variant="danger"
              loading={submitting}
              onClick={() => void handleDelete()}
              icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
            >
              Confirm Delete
            </Button>
          </>
        )
      }
    >
      {blockedOrdersCount !== null ? (
        <div className="space-y-3 rounded-xl border border-rose-200 bg-rose-50 p-4 text-rose-950">
          <div className="flex items-start gap-3">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
            <div className="space-y-1.5 text-sm">
              <p className="font-semibold">
                Cannot delete {canteen.name} while active orders are in progress.
              </p>
              <p className="text-xs text-rose-800">
                There are currently{' '}
                <span className="font-bold tabular-nums">{blockedOrdersCount}</span> active order(s)
                (`PLACED`, `ACCEPTED`, `PREPARING`, or `READY`) in this canteen&apos;s queue.
                Complete or resolve all open orders before deleting.
              </p>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {error && <ErrorBanner title="Deletion Failed" message={error} />}
          <p className="text-sm text-slate-600">
            Are you sure you want to permanently remove{' '}
            <span className="font-semibold text-slate-900">{canteen.name}</span> (
            <code className="font-mono text-xs">{canteen.code}</code>)? All assigned Canteen Admin
            and Kitchen/Counter Staff accounts for this canteen will also be permanently deleted
            on cascade. This action will fail if any active orders remain open.
          </p>
        </div>
      )}
    </Modal>
  );
}
