import {
  CheckCircle2,
  Pencil,
  Plus,
  RefreshCw,
  ShoppingBag,
  Store,
  Trash2,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { listCanteenAdmins } from '../../../api/accountsApi';
import { listCanteens } from '../../../api/canteensApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  KpiCard,
  Pagination,
  SearchInput,
  SelectFilter,
  StatusPill,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { CanteenAdminDto } from '../../../types/accounts';
import type { CanteenDto } from '../../../types/canteens';
import type { PaginatedResponse } from '../../../types/common';
import { AddCanteenModal } from '../components/AddCanteenModal';
import { DeleteCanteenModal } from '../components/DeleteCanteenModal';
import { EditCanteenModal } from '../components/EditCanteenModal';
import { ProvisionCanteenAdminModal } from '../components/ProvisionCanteenAdminModal';

export function CanteensPage() {
  const [canteens, setCanteens] = useState<CanteenDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');

  const [adminsData, setAdminsData] = useState<PaginatedResponse<CanteenAdminDto> | null>(null);
  const [adminsLoading, setAdminsLoading] = useState(true);
  const [adminsError, setAdminsError] = useState<string | null>(null);
  const [adminCanteenFilter, setAdminCanteenFilter] = useState('');
  const [adminPage, setAdminPage] = useState(1);

  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<CanteenDto | null>(null);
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

  const loadCanteenAdmins = useCallback(
    async (signal?: AbortSignal) => {
      setAdminsLoading(true);
      setAdminsError(null);
      try {
        const res = await listCanteenAdmins(
          {
            canteen_id: adminCanteenFilter || undefined,
            page: adminPage,
          },
          signal,
        );
        setAdminsData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setAdminsError(getErrorMessage(err, 'Failed to load canteen admins.'));
      } finally {
        setAdminsLoading(false);
      }
    },
    [adminCanteenFilter, adminPage],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadCanteens(controller.signal);
    return () => controller.abort();
  }, [loadCanteens]);

  useEffect(() => {
    const controller = new AbortController();
    void loadCanteenAdmins(controller.signal);
    return () => controller.abort();
  }, [loadCanteenAdmins]);

  const adminRows = useMemo(() => adminsData?.results ?? [], [adminsData]);

  const adminByCanteenId = useMemo(() => {
    const map = new Map<string, CanteenAdminDto>();
    for (const admin of adminRows) {
      if (admin.canteen_id && !map.has(admin.canteen_id)) {
        map.set(admin.canteen_id, admin);
      }
    }
    return map;
  }, [adminRows]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return canteens;
    return canteens.filter((c) => {
      const assigned = c.assigned_canteen_admin ?? adminByCanteenId.get(c.id);
      return (
        c.name.toLowerCase().includes(q) ||
        (c.code ?? '').toLowerCase().includes(q) ||
        (assigned?.name.toLowerCase().includes(q) ?? false) ||
        (assigned?.email.toLowerCase().includes(q) ?? false)
      );
    });
  }, [canteens, search, adminByCanteenId]);

  const totalOpenOrders = useMemo(
    () => canteens.reduce((sum, c) => sum + c.active_orders_count, 0),
    [canteens],
  );
  const activeCount = useMemo(() => canteens.filter((c) => c.is_active).length, [canteens]);
  const assignedAdminCount = useMemo(
    () =>
      canteens.filter((c) => (c.assigned_canteen_admin ?? adminByCanteenId.get(c.id)) != null)
        .length,
    [canteens, adminByCanteenId],
  );

  const adminColumns: TableColumn<CanteenAdminDto>[] = [
    {
      key: 'name',
      header: 'Canteen Admin',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.email}</p>
        </div>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (row) => <StatusPill label={row.role} tone="indigo" />,
    },
    {
      key: 'canteen',
      header: 'Assigned Canteen',
      render: (row) =>
        row.canteen ? (
          <div className="flex items-center gap-2">
            <div>
              <p className="text-sm font-medium text-slate-900">{row.canteen.name}</p>
              <p className="font-mono text-xs text-slate-500">{row.canteen.code}</p>
            </div>
            <StatusPill
              label={row.canteen.is_active ? 'Active' : 'Inactive'}
              tone={row.canteen.is_active ? 'emerald' : 'slate'}
            />
          </div>
        ) : (
          <span className="font-mono text-xs text-slate-500">{row.canteen_id}</span>
        ),
    },
    {
      key: 'password_status',
      header: 'Account Status',
      render: (row) => (
        <StatusPill
          label={row.must_change_password ? 'Pending Rotation' : 'Active'}
          tone={row.must_change_password ? 'amber' : 'emerald'}
        />
      ),
    },
  ];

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
        <StatusPill
          label={row.is_active ? 'Active' : 'Inactive'}
          tone={row.is_active ? 'emerald' : 'slate'}
        />
      ),
    },
    {
      key: 'admin',
      header: 'Assigned Canteen Admin',
      render: (row) => {
        const assigned = row.assigned_canteen_admin ?? adminByCanteenId.get(row.id) ?? null;
        return assigned ? (
          <div>
            <p className="text-sm font-medium text-slate-900">{assigned.name}</p>
            <p className="text-xs text-slate-500">{assigned.email}</p>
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
        );
      },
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
            variant="secondary"
            size="sm"
            onClick={() => setEditTarget(row)}
            icon={<Pencil className="h-3.5 w-3.5" aria-hidden="true" />}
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
            onClick={() => {
              void loadCanteens();
              void loadCanteenAdmins();
            }}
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
          value={canteens.length}
          loading={loading}
          icon={<Store className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          label="Active Canteens"
          value={activeCount}
          loading={loading}
          tone="emerald"
          icon={<CheckCircle2 className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          label="Live Open Orders"
          value={totalOpenOrders}
          loading={loading}
          tone={totalOpenOrders > 0 ? 'rose' : 'slate'}
          icon={<ShoppingBag className="h-4 w-4" aria-hidden="true" />}
        />
        <KpiCard
          label="Admins Assigned"
          value={`${assignedAdminCount}/${canteens.length}`}
          loading={loading}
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

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div>
            <h2 className="text-sm font-semibold text-slate-900">Canteen Admins</h2>
            <p className="text-xs text-slate-500">
              Provisioned <code className="font-mono">CANTEEN_ADMIN</code> accounts scoped to this
              university.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <SelectFilter
              id="canteen-admin-filter"
              value={adminCanteenFilter}
              onChange={(val) => {
                setAdminCanteenFilter(val);
                setAdminPage(1);
              }}
              placeholder="All Canteens"
              options={canteens.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
              className="w-56"
            />
            <span className="text-xs text-slate-500 tabular-nums">
              {adminsData?.count ?? adminRows.length} admin(s)
            </span>
          </div>
        </div>

        {adminsError && (
          <div className="p-4">
            <ErrorBanner
              title="Unable to Load Canteen Admins"
              message={adminsError}
              onRetry={() => void loadCanteenAdmins()}
            />
          </div>
        )}

        <DataTable
          columns={adminColumns}
          rows={adminRows}
          rowKey={(row) => row.id}
          loading={adminsLoading}
          emptyVariant="generic"
          emptyTitle="No canteen admins provisioned"
          emptyDescription="Provision a Canteen Admin for any campus canteen above."
        />

        {adminsData && adminsData.count > (adminsData.page_size ?? 20) && (
          <Pagination
            page={adminPage}
            pageSize={adminsData.page_size ?? 20}
            totalCount={adminsData.count}
            onPageChange={setAdminPage}
          />
        )}
      </Card>

      <AddCanteenModal
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onCreated={(created) => setCanteens((prev) => [created, ...prev])}
      />

      <EditCanteenModal
        canteen={editTarget}
        onClose={() => setEditTarget(null)}
        onUpdated={() => {
          void loadCanteens();
          void loadCanteenAdmins();
        }}
      />

      <ProvisionCanteenAdminModal
        open={provisionTargetCanteenId !== null}
        canteens={canteens}
        defaultCanteenId={provisionTargetCanteenId ?? undefined}
        onClose={() => setProvisionTargetCanteenId(null)}
        onProvisioned={() => {
          void loadCanteens();
          void loadCanteenAdmins();
        }}
      />

      <DeleteCanteenModal
        canteen={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onDeleted={(id) => {
          setCanteens((prev) => prev.filter((c) => c.id !== id));
          setAdminsData((prev) =>
            prev
              ? {
                  ...prev,
                  results: prev.results.filter((a) => a.canteen_id !== id),
                }
              : prev,
          );
          if (adminCanteenFilter === id) {
            setAdminCanteenFilter('');
          }
          setAdminPage(1);
          void loadCanteenAdmins();
        }}
      />
    </div>
  );
}
