import {
  CheckCircle2,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listCanteens, updateCanteen } from '../../../api/canteensApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  KpiCard,
  SearchInput,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { CanteenDto } from '../../../types/canteens';
import { AddCanteenModal } from '../components/AddCanteenModal';
import { DeleteCanteenModal } from '../components/DeleteCanteenModal';
import { EditCanteenModal } from '../components/EditCanteenModal';
import { ProvisionCanteenAdminModal } from '../components/ProvisionCanteenAdminModal';

export function CanteensPage() {
  const { pushToast } = useToast();
  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CanteenDto | null>(null);
  const [togglingId, setTogglingId] = useState<string | null>(null);
  const [provisionTargetCanteenId, setProvisionTargetCanteenId] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CanteenDto | null>(null);

  const loadCanteens = useCallback(async (signal?: AbortSignal) => {
    setLoading(true);
    setError(null);
    try {
      const list = await listCanteens(signal);
      setCanteens(list);
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setError(getErrorMessage(err, 'Failed to load campus canteens.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadCanteens(controller.signal);
    return () => controller.abort();
  }, [loadCanteens]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return canteens;
    return canteens.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q) ||
        (c.assigned_canteen_admin?.name.toLowerCase().includes(q) ?? false) ||
        (c.assigned_canteen_admin?.email.toLowerCase().includes(q) ?? false),
    );
  }, [canteens, search]);

  const totalOpenOrders = useMemo(
    () => canteens.reduce((sum, c) => sum + c.active_orders_count, 0),
    [canteens],
  );
  const activeCount = useMemo(() => canteens.filter((c) => c.is_active).length, [canteens]);
  const assignedAdminCount = useMemo(
    () => canteens.filter((c) => c.assigned_canteen_admin !== null).length,
    [canteens],
  );

  const handleToggleStatus = async (row: CanteenDto) => {
    setTogglingId(row.id);
    try {
      const updated = await updateCanteen(row.id, { is_active: !row.is_active });
      setCanteens((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
      pushToast(
        `${updated.name} is now ${updated.is_active ? 'active' : 'inactive'}.`,
        'success',
      );
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to toggle canteen status.'), 'error');
    } finally {
      setTogglingId(null);
    }
  };

  const columns: TableColumn<CanteenDto>[] = [
    {
      key: 'name',
      header: 'Canteen',
      render: (row) => (
        <div>
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="font-mono text-xs text-slate-500">{row.code}</p>
        </div>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div className="flex items-center gap-2">
          <StatusPill
            label={row.is_active ? 'Active' : 'Inactive'}
            tone={row.is_active ? 'emerald' : 'slate'}
          />
          <Button
            variant="ghost"
            size="sm"
            loading={togglingId === row.id}
            disabled={togglingId !== null && togglingId !== row.id}
            onClick={() => void handleToggleStatus(row)}
            icon={<Power className="h-3.5 w-3.5" aria-hidden="true" />}
            aria-label={row.is_active ? `Deactivate ${row.name}` : `Activate ${row.name}`}
          >
            {row.is_active ? 'Deactivate' : 'Activate'}
          </Button>
        </div>
      ),
    },
    {
      key: 'admin',
      header: 'Assigned Canteen Admin',
      render: (row) =>
        row.assigned_canteen_admin ? (
          <div>
            <p className="text-sm font-medium text-slate-900">
              {row.assigned_canteen_admin.name}
            </p>
            <p className="text-xs text-slate-500">{row.assigned_canteen_admin.email}</p>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setProvisionTargetCanteenId(row.id)}
            className="inline-flex items-center gap-1 rounded-md border border-dashed border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-600 hover:border-[var(--color-primary)] hover:text-[var(--color-primary)]"
          >
            <UserPlus className="h-3.5 w-3.5" aria-hidden="true" />
            Assign Canteen Admin
          </button>
        ),
    },
    {
      key: 'open_orders',
      header: 'Live Open Orders',
      align: 'right',
      render: (row) => (
        <StatusPill
          label={`${row.active_orders_count} open`}
          tone={row.active_orders_count > 0 ? 'amber' : 'slate'}
        />
      ),
    },
    {
      key: 'created_at',
      header: 'Created',
      render: (row) => (
        <span className="text-xs text-slate-500 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="flex items-center justify-end gap-1.5">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setEditTarget(row)}
            icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
            aria-label={`Edit ${row.name}`}
          >
            Edit
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => setProvisionTargetCanteenId(row.id)}
            icon={<UserPlus className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Provision Admin
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setDeleteTarget(row)}
            aria-label={`Delete ${row.name}`}
            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
            icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Delete
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Campus Canteens
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage dining outlets, provision Canteen Admins, and monitor live active order locks.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void loadCanteens()}
            icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
          >
            Refresh
          </Button>
          <Button
            variant="secondary"
            disabled={canteens.length === 0}
            onClick={() => setProvisionTargetCanteenId(canteens[0]?.id ?? '')}
            icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
          >
            Provision Canteen Admin
          </Button>
          <Button
            variant="primary"
            onClick={() => setAddOpen(true)}
            icon={<Plus className="h-4 w-4" aria-hidden="true" />}
          >
            Add Canteen
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <KpiCard
          label="Total Canteens"
          value={loading ? '—' : canteens.length}
          icon={<Store className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          label="Active Canteens"
          value={loading ? '—' : activeCount}
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          label="Live Open Orders"
          value={loading ? '—' : totalOpenOrders}
          tone={totalOpenOrders > 0 ? 'rose' : 'slate'}
          icon={<ShoppingBag className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          label="Admins Assigned"
          value={loading ? '—' : `${assignedAdminCount}/${canteens.length}`}
          tone="indigo"
          icon={<UserCheck className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Canteens"
          message={error}
          onRetry={() => void loadCanteens()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <SearchInput
            value={search}
            onChange={setSearch}
            placeholder="Search canteen name, code, or admin..."
            className="w-full sm:w-80"
          />
          <span className="text-xs text-slate-500 tabular-nums">
            {filtered.length} canteen(s)
          </span>
        </div>

        <DataTable
          columns={columns}
          rows={filtered}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="generic"
          emptyTitle="No canteens found"
          emptyDescription="Create your first campus canteen or clear your search filter."
          emptyAction={
            <Button
              variant="primary"
              size="sm"
              onClick={() => setAddOpen(true)}
              icon={<Plus className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Add Canteen
            </Button>
          }
        />
      </Card>

      <AddCanteenModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(created) => setCanteens((prev) => [created, ...prev])}
      />

      <EditCanteenModal
        canteen={editTarget}
        onClose={() => setEditTarget(null)}
        onUpdated={(updated) =>
          setCanteens((prev) => prev.map((c) => (c.id === updated.id ? updated : c)))
        }
      />

      <ProvisionCanteenAdminModal
        open={provisionTargetCanteenId !== null}
        canteens={canteens}
        defaultCanteenId={provisionTargetCanteenId ?? undefined}
        onClose={() => setProvisionTargetCanteenId(null)}
        onProvisioned={() => void loadCanteens()}
      />

      <DeleteCanteenModal
        canteen={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(id) => setCanteens((prev) => prev.filter((c) => c.id !== id))}
      />
    </div>
  );
}
