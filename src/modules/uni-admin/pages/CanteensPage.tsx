import { Plus, ShoppingBag, Store, Trash2, UserPlus, UserX } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { deleteCanteen, listCanteens } from '../../../api/canteensApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  KpiCard,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { AppApiError, getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { CanteenDto } from '../../../types/canteens';
import { AddCanteenModal } from '../components/AddCanteenModal';
import { DeleteCanteenModal } from '../components/DeleteCanteenModal';
import { ProvisionCanteenAdminModal } from '../components/ProvisionCanteenAdminModal';

export function CanteensPage() {
  const { pushToast } = useToast();

  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [addOpen, setAddOpen] = useState(false);
  const [provisionTargetCanteenId, setProvisionTargetCanteenId] = useState<string | undefined>(
    undefined,
  );
  const [provisionOpen, setProvisionOpen] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CanteenDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [blockedActiveCount, setBlockedActiveCount] = useState<number | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchCanteens = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const items = await listCanteens(signal);
      setCanteens(items);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(getErrorMessage(err, 'Failed to load campus canteens.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void fetchCanteens(controller.signal);
    return () => controller.abort();
  }, [fetchCanteens]);

  const openProvisionModal = (canteenId?: string) => {
    setProvisionTargetCanteenId(canteenId);
    setProvisionOpen(true);
  };

  const openDeleteModal = (canteen: CanteenDto) => {
    setDeleteTarget(canteen);
    setBlockedActiveCount(null);
    setDeleteError(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteCanteen(deleteTarget.id);
      pushToast(`Canteen "${deleteTarget.name}" deleted.`, 'success');
      setDeleteTarget(null);
      void fetchCanteens();
    } catch (err) {
      if (err instanceof AppApiError && err.status === 409 && err.code === 'ACTIVE_ORDERS_EXIST') {
        const count =
          err.details?.active_orders_count ??
          err.details?.active_count ??
          deleteTarget.open_orders_count;
        setBlockedActiveCount(typeof count === 'number' ? count : 1);
      } else {
        setDeleteError(getErrorMessage(err, 'Unable to delete canteen.'));
      }
    } finally {
      setDeleting(false);
    }
  };

  const totalOpenOrders = canteens.reduce((sum, c) => sum + c.open_orders_count, 0);
  const unassignedCount = canteens.filter((c) => !c.canteen_admin).length;

  const columns: TableColumn<CanteenDto>[] = [
    {
      key: 'canteen',
      header: 'Canteen',
      render: (c) => (
        <div>
          <div className="font-medium text-slate-900">{c.name}</div>
          <div className="font-mono text-xs text-slate-500">{c.code}</div>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (c) => (
        <StatusPill label={c.is_active ? 'Active' : 'Inactive'} tone={c.is_active ? 'emerald' : 'slate'} />
      ),
    },
    {
      key: 'admin',
      header: 'Assigned Canteen Admin',
      render: (c) =>
        c.canteen_admin ? (
          <div>
            <div className="text-sm font-medium text-slate-900">{c.canteen_admin.name}</div>
            {c.canteen_admin.email && (
              <div className="text-xs text-slate-500">{c.canteen_admin.email}</div>
            )}
          </div>
        ) : (
          <StatusPill label="Unassigned" tone="amber" />
        ),
    },
    {
      key: 'open_orders',
      header: 'Open Orders',
      align: 'right',
      render: (c) => (
        <StatusPill
          label={`${c.open_orders_count} open`}
          tone={c.open_orders_count > 0 ? 'brand' : 'slate'}
        />
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (c) => (
        <span className="font-mono text-xs tabular-nums text-slate-500">
          {formatAuditTimestamp(c.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (c) => (
        <div className="flex justify-end gap-2">
          <Button
            variant="secondary"
            size="sm"
            icon={<UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
            onClick={() => openProvisionModal(c.id)}
          >
            {c.canteen_admin ? 'Reassign Admin' : 'Assign Admin'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            icon={<Trash2 className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />}
            onClick={() => openDeleteModal(c)}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Campus Canteens</h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage university dining outlets, assign Canteen Admins, and monitor open order load.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => openProvisionModal()}
            disabled={canteens.length === 0}
          >
            Provision Canteen Admin
          </Button>
          <Button
            variant="primary"
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setAddOpen(true)}
          >
            Add Canteen
          </Button>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <KpiCard
          label="Total Canteens"
          value={canteens.length}
          icon={<Store className="h-5 w-5" aria-hidden="true" />}
        />
        <KpiCard
          label="Live Open Orders"
          value={totalOpenOrders}
          icon={<ShoppingBag className="h-5 w-5" aria-hidden="true" />}
          tone="emerald"
        />
        <KpiCard
          label="Unassigned Outlets"
          value={unassignedCount}
          icon={<UserX className="h-5 w-5" aria-hidden="true" />}
          tone={unassignedCount > 0 ? 'rose' : 'slate'}
        />
      </div>

      {error && (
        <ErrorBanner
          title="Unable to load canteens"
          message={error}
          onRetry={() => void fetchCanteens()}
        />
      )}

      <Card>
        <DataTable
          columns={columns}
          rows={canteens}
          rowKey={(c) => c.id}
          loading={loading}
          emptyTitle="No canteens configured yet"
          emptyDescription="Add your first campus canteen to begin provisioning Canteen Admins."
          emptyAction={
            <Button
              variant="primary"
              size="sm"
              icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
              onClick={() => setAddOpen(true)}
            >
              Add Canteen
            </Button>
          }
        />
      </Card>

      <AddCanteenModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={() => void fetchCanteens()}
      />

      <ProvisionCanteenAdminModal
        open={provisionOpen}
        canteens={canteens}
        initialCanteenId={provisionTargetCanteenId}
        onClose={() => setProvisionOpen(false)}
        onProvisioned={() => void fetchCanteens()}
      />

      <DeleteCanteenModal
        canteen={deleteTarget}
        loading={deleting}
        blockedActiveOrdersCount={blockedActiveCount}
        errorMessage={deleteError}
        onClose={() => {
          if (!deleting) {
            setDeleteTarget(null);
            setBlockedActiveCount(null);
            setDeleteError(null);
          }
        }}
        onConfirmDelete={() => void handleConfirmDelete()}
      />
    </div>
  );
}
