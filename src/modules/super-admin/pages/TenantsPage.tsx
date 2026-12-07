import { Plus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { deleteTenant, listTenants } from '../../../api/tenantsApi';
import {
  Button,
  Card,
  ConfirmSlugDeleteModal,
  CopyableField,
  DataTable,
  ErrorBanner,
  Pagination,
  SearchInput,
  SelectFilter,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatTenantDomain } from '../../../core/utils/formatters';
import type { PaginatedResponse } from '../../../types/common';
import type { TenantDto, TenantSettingsDto } from '../../../types/tenants';
import { OnboardUniversityModal } from '../components/OnboardUniversityModal';
import { TenantSettingsDrawer } from '../components/TenantSettingsDrawer';
import { TenantStatusModal } from '../components/TenantStatusModal';

export function TenantsPage() {
  const { pushToast } = useToast();

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [page, setPage] = useState(1);

  const [data, setData] = useState<PaginatedResponse<TenantDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [onboardOpen, setOnboardOpen] = useState(false);
  const [settingsTarget, setSettingsTarget] = useState<TenantDto | null>(null);
  const [statusTarget, setStatusTarget] = useState<TenantDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TenantDto | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const fetchTenants = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listTenants(
          {
            q: searchQuery || undefined,
            is_active:
              statusFilter === '' ? undefined : statusFilter === 'true',
            page,
          },
          signal,
        );
        if (!signal?.aborted) setData(res);
      } catch (err) {
        if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(getErrorMessage(err, 'Failed to load universities.'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [searchQuery, statusFilter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void fetchTenants(controller.signal);
    return () => controller.abort();
  }, [fetchTenants]);

  const handleSettingsSaved = (tenantId: string, updated: TenantSettingsDto) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            results: prev.results.map((t) =>
              t.id === tenantId ? { ...t, settings: updated } : t,
            ),
          }
        : prev,
    );
  };

  const handleStatusUpdated = (tenantId: string, nextActive: boolean) => {
    setData((prev) =>
      prev
        ? {
            ...prev,
            results: prev.results.map((t) =>
              t.id === tenantId ? { ...t, is_active: nextActive } : t,
            ),
          }
        : prev,
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      await deleteTenant(deleteTarget.id);
      pushToast(`${deleteTarget.name} permanently deleted.`, 'success');
      setDeleteTarget(null);
      void fetchTenants();
    } catch (err) {
      setDeleteError(getErrorMessage(err, 'Unable to delete university.'));
    } finally {
      setDeleting(false);
    }
  };

  const columns: TableColumn<TenantDto>[] = [
    {
      key: 'university',
      header: 'University',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-medium text-slate-900">{row.name}</p>
          <p className="text-xs text-slate-500">{row.settings.display_name}</p>
        </div>
      ),
    },
    {
      key: 'slug',
      header: 'Subdomain',
      render: (row) => <CopyableField value={formatTenantDomain(row.slug)} compact />,
    },
    {
      key: 'brand',
      header: 'Brand & Timezone',
      render: (row) => (
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-mono text-xs text-slate-700 tabular-nums">
            <span
              className="inline-block h-3 w-3 rounded-full border border-slate-300"
              style={{ backgroundColor: row.settings.primary_color }}
            />
            {row.settings.primary_color}
          </div>
          <p className="text-xs text-slate-500">{row.settings.timezone}</p>
        </div>
      ),
    },
    {
      key: 'canteens',
      header: 'Active Canteens',
      render: (row) => (
        <span className="font-medium text-slate-900 tabular-nums">
          {row.active_canteen_count}
          <span className="text-xs font-normal text-slate-500"> / {row.canteen_count}</span>
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <StatusPill
          label={row.is_active ? 'Active' : 'Suspended'}
          tone={row.is_active ? 'emerald' : 'rose'}
        />
      ),
    },
    {
      key: 'actions',
      header: 'Actions',
      align: 'right',
      render: (row) => (
        <div className="inline-flex items-center gap-1.5">
          <Button variant="ghost" size="sm" onClick={() => setSettingsTarget(row)}>
            Edit Settings
          </Button>
          <Button variant="secondary" size="sm" onClick={() => setStatusTarget(row)}>
            {row.is_active ? 'Suspend' : 'Activate'}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setDeleteError(null);
              setDeleteTarget(row);
            }}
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
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            University Tenants
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Onboard universities, manage white-label overrides, and control tenant access.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setOnboardOpen(true)}
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
        >
          Onboard University
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Tenants"
          message={error}
          onRetry={() => void fetchTenants()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3.5">
          <SearchInput
            value={searchQuery}
            onChange={(val) => {
              setSearchQuery(val);
              setPage(1);
            }}
            placeholder="Search by university name or slug..."
            ariaLabel="Search universities"
            className="w-full max-w-sm"
          />
          <SelectFilter
            id="tenant-status-filter"
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            placeholder="All Statuses"
            options={[
              { value: 'true', label: 'Active' },
              { value: 'false', label: 'Suspended' },
            ]}
          />
        </div>

        <DataTable
          columns={columns}
          rows={data?.results ?? []}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="tenants"
          emptyTitle="No universities match your filters"
          emptyDescription="Onboard a new university or clear your search criteria."
        />

        {data && data.count > 0 && (
          <Pagination
            page={page}
            pageSize={data.page_size ?? 10}
            totalCount={data.count}
            onPageChange={setPage}
          />
        )}
      </Card>

      <OnboardUniversityModal
        open={onboardOpen}
        onClose={() => setOnboardOpen(false)}
        onSuccessRefresh={() => void fetchTenants()}
      />

      <TenantSettingsDrawer
        tenant={settingsTarget}
        onClose={() => setSettingsTarget(null)}
        onSaved={handleSettingsSaved}
      />

      <TenantStatusModal
        tenant={statusTarget}
        onClose={() => setStatusTarget(null)}
        onUpdated={handleStatusUpdated}
      />

      <ConfirmSlugDeleteModal
        open={Boolean(deleteTarget)}
        title="Delete University Permanently"
        targetName={deleteTarget?.name ?? ''}
        expectedSlug={deleteTarget?.slug ?? ''}
        warningItems={[
          'Cascades deletion across canteens, menu items, lunch slot configs, tax configs, user favorites, devices, and tenant settings.',
          'Blocked automatically if any canteen under this university has active orders (PLACED, ACCEPTED, PREPARING, or READY).',
        ]}
        loading={deleting}
        errorMessage={deleteError}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
      />
    </div>
  );
}
