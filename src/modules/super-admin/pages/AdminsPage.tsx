import { UserPlus } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { listUniAdmins } from '../../../api/accountsApi';
import { listAllTenantsSummary } from '../../../api/tenantsApi';
import {
  Button,
  Card,
  CopyableField,
  DataTable,
  ErrorBanner,
  Pagination,
  SelectFilter,
  StatusPill,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp, formatTenantDomain } from '../../../core/utils/formatters';
import type { UniAdminDto } from '../../../types/accounts';
import type { PaginatedResponse } from '../../../types/common';
import type { TenantDto } from '../../../types/tenants';
import { ProvisionUniAdminModal } from '../components/ProvisionUniAdminModal';

export function AdminsPage() {
  const [tenantFilter, setTenantFilter] = useState('');
  const [page, setPage] = useState(1);
  const [inferredPageSize, setInferredPageSize] = useState(20);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [data, setData] = useState<PaginatedResponse<UniAdminDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    listAllTenantsSummary(controller.signal)
      .then(setTenants)
      .catch(() => {
        // Non-blocking: admin directory still renders while tenant filter options load.
      });
    return () => controller.abort();
  }, []);

  const loadData = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const adminRes = await listUniAdmins(
          { tenantId: tenantFilter || undefined, page },
          signal,
        );
        if (!signal?.aborted) {
          setData(adminRes);
          if (adminRes.page_size) {
            setInferredPageSize(adminRes.page_size);
          } else if (adminRes.next && adminRes.results.length > 0) {
            setInferredPageSize(adminRes.results.length);
          }
        }
      } catch (err) {
        if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(getErrorMessage(err, 'Failed to load University Admins.'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [tenantFilter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadData(controller.signal);
    return () => controller.abort();
  }, [loadData]);

  const tenantById = new Map(tenants.map((t) => [t.id, t]));

  const columns: TableColumn<UniAdminDto>[] = [
    {
      key: 'name',
      header: 'Admin Name',
      render: (row) => <span className="font-medium text-slate-900">{row.name}</span>,
    },
    {
      key: 'email',
      header: 'Email',
      render: (row) => <CopyableField value={row.email} compact monospace={false} />,
    },
    {
      key: 'tenant',
      header: 'University',
      render: (row) => {
        const tenant = tenantById.get(row.tenant_id);
        const tenantDisplayName =
          tenant?.settings.display_name || row.tenant_name || tenant?.name || row.tenant_id || '—';
        const tenantSlug = row.tenant_slug || tenant?.slug;
        return (
          <div>
            <p className="text-slate-900">{tenantDisplayName}</p>
            {tenantSlug && (
              <p className="font-mono text-xs text-slate-500">{formatTenantDomain(tenantSlug)}</p>
            )}
          </div>
        );
      },
    },
    {
      key: 'rotation',
      header: 'Credential Status',
      render: (row) => (
        <StatusPill
          label={row.must_change_password ? 'Pending Rotation' : 'Active'}
          tone={row.must_change_password ? 'amber' : 'emerald'}
        />
      ),
    },
    {
      key: 'created_at',
      header: 'Provisioned At',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">University Admins</h1>
          <p className="mt-1 text-sm text-slate-500">
            Cross-tenant directory of UNI_ADMIN accounts and first-login password rotation status.
          </p>
        </div>
        <Button
          variant="primary"
          onClick={() => setModalOpen(true)}
          icon={<UserPlus className="h-4 w-4" aria-hidden="true" />}
        >
          Provision Uni Admin
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load University Admins"
          message={error}
          onRetry={() => void loadData()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-5 py-3.5">
          <SelectFilter
            id="admins-tenant-filter"
            value={tenantFilter}
            onChange={(val) => {
              setTenantFilter(val);
              setPage(1);
            }}
            placeholder="All Universities"
            options={tenants.map((t) => ({ value: t.id, label: t.name }))}
            className="w-full max-w-xs"
          />
        </div>

        <DataTable
          columns={columns}
          rows={data?.results ?? []}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="admins"
          emptyTitle="No University Admins found"
          emptyDescription="Provision a University Admin for an active tenant to get started."
        />

        {data && data.count > 0 && (
          <Pagination
            page={page}
            pageSize={data.page_size ?? inferredPageSize}
            totalCount={data.count}
            onPageChange={setPage}
          />
        )}
      </Card>

      <ProvisionUniAdminModal
        open={modalOpen}
        tenants={tenants}
        onClose={() => setModalOpen(false)}
        onProvisioned={() => {
          if (page !== 1) {
            setPage(1);
          } else {
            void loadData();
          }
        }}
      />
    </div>
  );
}
