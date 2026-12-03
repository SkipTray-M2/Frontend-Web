import { AlertTriangle, ShieldBan } from 'lucide-react';
import { Button, ErrorBanner, Modal } from '../../../components/ui';
import type { CanteenDto } from '../../../types/canteens';

interface DeleteCanteenModalProps {
  canteen: CanteenDto | null;
  loading: boolean;
  blockedActiveOrdersCount: number | null;
  errorMessage: string | null;
  onClose: () => void;
  onConfirmDelete: () => void;
}

export function DeleteCanteenModal({
  canteen,
  loading,
  blockedActiveOrdersCount,
  errorMessage,
  onClose,
  onConfirmDelete,
}: DeleteCanteenModalProps) {
  if (!canteen) return null;

  const isBlocked = blockedActiveOrdersCount !== null;

  return (
    <Modal
      open={Boolean(canteen)}
      title={isBlocked ? 'Deletion Blocked — Active Orders Exist' : 'Delete Canteen'}
      description={`${canteen.name} (${canteen.code})`}
      onClose={onClose}
      disableClose={loading}
      footer={
        isBlocked ? (
          <Button variant="primary" onClick={onClose}>
            Understood
          </Button>
        ) : (
          <>
            <Button variant="secondary" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            <Button variant="danger" onClick={onConfirmDelete} loading={loading}>
              Delete Canteen
            </Button>
          </>
        )
      }
    >
      {isBlocked ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900">
            <div className="flex items-start gap-3">
              <ShieldBan className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" aria-hidden="true" />
              <div className="space-y-1.5">
                <p className="font-semibold">
                  Cannot delete {canteen.name} while active orders are in progress.
                </p>
                <p className="text-xs text-rose-800">
                  The server rejected deletion with{' '}
                  <code className="rounded bg-rose-100 px-1 py-0.5 font-mono">
                    409 ACTIVE_ORDERS_EXIST
                  </code>
                  .
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-4 py-3">
            <span className="text-xs font-medium uppercase tracking-wider text-slate-500">
              Active Orders Remaining
            </span>
            <span className="font-mono text-xl font-bold tabular-nums text-rose-700">
              {blockedActiveOrdersCount}
            </span>
          </div>

          <p className="text-xs text-slate-500">
            Complete or cancel all active orders for this canteen before attempting deletion again.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="rounded-lg border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
              <div className="space-y-1">
                <p className="font-medium">Confirm canteen deletion</p>
                <p className="text-xs text-amber-800">
                  Deleting <strong>{canteen.name}</strong> removes the canteen outlet and its menu
                  configuration. Deletion will be automatically blocked if any active orders exist.
                </p>
              </div>
            </div>
          </div>

          {errorMessage && <ErrorBanner title="Deletion Failed" message={errorMessage} />}
        </div>
      )}
    </Modal>
  );
}
