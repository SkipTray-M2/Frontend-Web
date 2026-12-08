import { Download } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { listProvisioningAudit, listSecurityAudit } from '../../../api/auditApi';
import { listAllTenantsSummary } from '../../../api/tenantsApi';
import {
  Button,
  Card,
  DataTable,
  ErrorBanner,
  Pagination,
  SelectFilter,
  StatusPill,
  useToast,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { buildCsvDocument, downloadCsvFile } from '../../../core/utils/csv';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import { isValidUuid } from '../../../core/utils/validators';
import type { ProvisioningAuditLogDto, SecurityAuditLogDto } from '../../../types/audit';
import type { PaginatedResponse } from '../../../types/common';
import type { ProvisioningAuditAction, SecurityAuditActionType } from '../../../types/enums';
import type { TenantDto } from '../../../types/tenants';
import { AuditMetadataModal } from '../components/AuditMetadataModal';
import { getProvisioningActionTone, getSecurityActionTone } from '../utils/auditBadge';

const PROVISIONING_ACTIONS: ProvisioningAuditAction[] = [
  'TENANT_CREATED',
  'TENANT_STATUS_TOGGLED',
  'TENANT_SETTINGS_UPDATED',
  'UNI_ADMIN_PROVISIONED',
  'CANTEEN_ADMIN_PROVISIONED',
  'STAFF_PROVISIONED',
  'STRIKES_RESET',
  'PASSWORD_ROTATED',
];

const SECURITY_ACTIONS: SecurityAuditActionType[] = [
  'OTP_GENERATED',
  'VERIFICATION_SUCCESS',
  'VERIFICATION_FAILED',
  'OTP_LOCKED',
  'MANUAL_LOCKOUT_RESET',
  'COLLECTION_OVERRIDE',
];

const CSV_EXPORT_CAP = 1000;

export function AuditPage() {
  const { pushToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') === 'security' ? 'security' : 'provisioning';

  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [tenantId, setTenantId] = useState('');
  const [provAction, setProvAction] = useState<ProvisioningAuditAction | ''>('');
  const [secActionType, setSecActionType] = useState<SecurityAuditActionType | ''>('');
  const [canteenIdInput, setCanteenIdInput] = useState('');
  const [canteenIdError, setCanteenIdError] = useState<string | null>(null);
  const [page, setPage] = useState(1);

  const [provData, setProvData] = useState<PaginatedResponse<ProvisioningAuditLogDto> | null>(null);
  const [secData, setSecData] = useState<PaginatedResponse<SecurityAuditLogDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const [metadataTarget, setMetadataTarget] = useState<{
    title: string;
    metadata: Record<string, unknown>;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    listAllTenantsSummary(controller.signal)
      .then(setTenants)
      .catch(() => {
        // Non-blocking: table queries still run without tenant filter dropdown populated.
      });
    return () => controller.abort();
  }, []);

  const loadAudit = useCallback(
    async (signal?: AbortSignal) => {
      if (activeTab === 'security' && canteenIdInput.trim() && !isValidUuid(canteenIdInput)) {
        setCanteenIdError('Canteen ID must be a valid UUID.');
        return;
      }
      setCanteenIdError(null);
      setLoading(true);
      setError(null);

      try {
        if (activeTab === 'provisioning') {
          const res = await listProvisioningAudit(
            {
              tenant_id: tenantId || undefined,
              action: provAction || undefined,
              page,
            },
            signal,
            { omitTenantHeader: true },
          );
          if (!signal?.aborted) setProvData(res);
        } else {
          const res = await listSecurityAudit(
            {
              tenant_id: tenantId || undefined,
              canteen_id: canteenIdInput.trim() || undefined,
              action_type: secActionType || undefined,
              page,
            },
            signal,
            { omitTenantHeader: true },
          );
          if (!signal?.aborted) setSecData(res);
        }
      } catch (err) {
        if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) return;
        setError(getErrorMessage(err, 'Failed to load audit logs.'));
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [activeTab, tenantId, provAction, secActionType, canteenIdInput, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadAudit(controller.signal);
    return () => controller.abort();
  }, [loadAudit]);

  const switchTab = (tab: 'provisioning' | 'security') => {
    setPage(1);
    setError(null);
    setSearchParams({ tab });
  };

  const handleExportCsv = async () => {
    if (canteenIdInput.trim() && !isValidUuid(canteenIdInput)) {
      setCanteenIdError('Fix the Canteen UUID filter before exporting.');
      return;
    }

    setExporting(true);
    try {
      const collected: SecurityAuditLogDto[] = [];
      let nextPage = 1;
      let truncated = false;

      while (collected.length < CSV_EXPORT_CAP) {
        const res = await listSecurityAudit(
          {
            tenant_id: tenantId || undefined,
            canteen_id: canteenIdInput.trim() || undefined,
            action_type: secActionType || undefined,
            page: nextPage,
          },
          undefined,
          { omitTenantHeader: true },
        );
        collected.push(...res.results);
        if (collected.length >= CSV_EXPORT_CAP) {
          truncated = res.count > CSV_EXPORT_CAP;
          break;
        }
        if (!res.next || res.results.length === 0) break;
        nextPage += 1;
      }

      const cappedRows = collected.slice(0, CSV_EXPORT_CAP);
      const csv = buildCsvDocument(
        [
          'Timestamp',
          'Action Type',
          'University',
          'Canteen',
          'Order Number',
          'Order ID',
          'Actor',
          'Attempts',
          'IP Address',
          'Metadata',
        ],
        cappedRows.map((row) => [
          row.created_at,
          row.action_type,
          row.tenant_name ?? row.tenant_id,
          row.canteen_name ?? row.canteen_id,
          row.order_number ?? '',
          row.order_id,
          row.actor_name ?? row.actor_id,
          row.attempt_count,
          row.ip_address ?? '',
          JSON.stringify(row.metadata),
        ]),
      );

      const dateTag = new Date().toISOString().slice(0, 10);
      downloadCsvFile(`skiptray-security-audit-${dateTag}.csv`, csv);
      if (truncated) {
        pushToast(`Exported first ${CSV_EXPORT_CAP} rows (export cap reached).`, 'info');
      } else {
        pushToast(`Exported ${cappedRows.length} security audit record(s).`, 'success');
      }
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to export security audit logs.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const provisioningColumns: TableColumn<ProvisioningAuditLogDto>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      render: (row) => (
        <StatusPill label={row.action} tone={getProvisioningActionTone(row.action)} />
      ),
    },
    {
      key: 'tenant',
      header: 'University',
      render: (row) => <span className="text-slate-900">{row.tenant_name ?? row.tenant_id}</span>,
    },
    {
      key: 'actor',
      header: 'Actor',
      render: (row) => (
        <span className="text-slate-700">{row.actor_name ?? row.actor_id ?? 'Deleted User'}</span>
      ),
    },
    {
      key: 'target',
      header: 'Target',
      render: (row) => (
        <span className="text-xs text-slate-600">
          {row.target_user_name ?? row.canteen_name ?? row.target_role ?? '—'}
        </span>
      ),
    },
    {
      key: 'ip',
      header: 'IP Address',
      render: (row) => (
        <span className="font-mono text-xs text-slate-500 tabular-nums">
          {row.ip_address ?? '—'}
        </span>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMetadataTarget({ title: row.action, metadata: row.metadata })}
        >
          Inspect
        </Button>
      ),
    },
  ];

  const securityColumns: TableColumn<SecurityAuditLogDto>[] = [
    {
      key: 'created_at',
      header: 'Timestamp',
      render: (row) => (
        <span className="text-xs text-slate-600 tabular-nums">
          {formatAuditTimestamp(row.created_at)}
        </span>
      ),
    },
    {
      key: 'action_type',
      header: 'Event',
      render: (row) => (
        <StatusPill label={row.action_type} tone={getSecurityActionTone(row.action_type)} />
      ),
    },
    {
      key: 'tenant',
      header: 'University',
      render: (row) => <span className="text-slate-900">{row.tenant_name ?? row.tenant_id}</span>,
    },
    {
      key: 'canteen',
      header: 'Canteen',
      render: (row) => (
        <span className="text-xs text-slate-700">{row.canteen_name ?? row.canteen_id}</span>
      ),
    },
    {
      key: 'order',
      header: 'Order',
      render: (row) => (
        <span className="font-mono text-xs text-slate-700 tabular-nums">
          {row.order_number ? `#${row.order_number}` : row.order_id.slice(0, 8)}
        </span>
      ),
    },
    {
      key: 'attempts',
      header: 'Attempts',
      render: (row) => (
        <span className="font-medium text-slate-900 tabular-nums">{row.attempt_count}</span>
      ),
    },
    {
      key: 'metadata',
      header: 'Metadata',
      align: 'right',
      render: (row) => (
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setMetadataTarget({ title: row.action_type, metadata: row.metadata })}
        >
          Inspect
        </Button>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">Global Audit Logs</h1>
          <p className="mt-1 text-sm text-slate-500">
            Immutable cross-tenant provisioning and pickup security logs.
          </p>
        </div>

        {activeTab === 'security' && (
          <Button
            variant="secondary"
            loading={exporting}
            onClick={() => void handleExportCsv()}
            icon={<Download className="h-4 w-4" aria-hidden="true" />}
          >
            {exporting ? 'Exporting...' : 'Export CSV'}
          </Button>
        )}
      </div>

      <div className="border-b border-slate-200">
        <div className="flex gap-6" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'provisioning'}
            onClick={() => switchTab('provisioning')}
            className={`border-b-2 pb-3 text-sm font-medium transition-colors ${
              activeTab === 'provisioning'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Provisioning Audit
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'security'}
            onClick={() => switchTab('security')}
            className={`border-b-2 pb-3 text-sm font-medium transition-colors ${
              activeTab === 'security'
                ? 'border-indigo-600 text-indigo-600'
                : 'border-transparent text-slate-500 hover:text-slate-700'
            }`}
          >
            Security Audit
          </button>
        </div>
      </div>

      {error && (
        <ErrorBanner
          title="Unable to Load Audit Logs"
          message={error}
          onRetry={() => void loadAudit()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-start gap-3 border-b border-slate-200 px-5 py-3.5">
          <SelectFilter
            id="audit-tenant-filter"
            value={tenantId}
            onChange={(val) => {
              setTenantId(val);
              setPage(1);
            }}
            placeholder="All Universities"
            options={tenants.map((t) => ({ value: t.id, label: t.name }))}
            className="w-60"
          />

          {activeTab === 'provisioning' ? (
            <SelectFilter
              id="audit-prov-action"
              value={provAction}
              onChange={(val) => {
                setProvAction(val as ProvisioningAuditAction | '');
                setPage(1);
              }}
              placeholder="All Provisioning Actions"
              options={PROVISIONING_ACTIONS.map((a) => ({ value: a, label: a }))}
              className="w-64"
            />
          ) : (
            <>
              <SelectFilter
                id="audit-sec-action"
                value={secActionType}
                onChange={(val) => {
                  setSecActionType(val as SecurityAuditActionType | '');
                  setPage(1);
                }}
                placeholder="All Security Events"
                options={SECURITY_ACTIONS.map((a) => ({ value: a, label: a }))}
                className="w-60"
              />
              <div className="w-72">
                <input
                  type="text"
                  aria-label="Filter by Canteen UUID"
                  value={canteenIdInput}
                  onChange={(e) => {
                    setCanteenIdInput(e.target.value);
                    setPage(1);
                  }}
                  placeholder="Filter by Canteen UUID (optional)"
                  className={`h-9 w-full rounded-lg border px-3 font-mono text-xs text-slate-900 placeholder:text-slate-400 focus:ring-2 focus:outline-none ${
                    canteenIdError
                      ? 'border-rose-400 focus:border-rose-500 focus:ring-rose-500/20'
                      : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20'
                  }`}
                />
                {canteenIdError && (
                  <p className="mt-1 text-xs text-rose-600">{canteenIdError}</p>
                )}
              </div>
            </>
          )}
        </div>

        {activeTab === 'provisioning' ? (
          <>
            <DataTable
              columns={provisioningColumns}
              rows={provData?.results ?? []}
              rowKey={(row) => row.id}
              loading={loading}
              emptyVariant="audit"
              emptyTitle="No provisioning logs found"
              emptyDescription="Adjust your university or action filter to view logs."
            />
            {provData && provData.count > 0 && (
              <Pagination
                page={page}
                pageSize={provData.page_size ?? 10}
                totalCount={provData.count}
                onPageChange={setPage}
              />
            )}
          </>
        ) : (
          <>
            <DataTable
              columns={securityColumns}
              rows={secData?.results ?? []}
              rowKey={(row) => row.id}
              loading={loading}
              emptyVariant="audit"
              emptyTitle="No security logs found"
              emptyDescription="Adjust your university, canteen UUID, or event type filter."
            />
            {secData && secData.count > 0 && (
              <Pagination
                page={page}
                pageSize={secData.page_size ?? 10}
                totalCount={secData.count}
                onPageChange={setPage}
              />
            )}
          </>
        )}
      </Card>

      <AuditMetadataModal
        open={Boolean(metadataTarget)}
        title={metadataTarget?.title ?? 'Event Metadata'}
        metadata={metadataTarget?.metadata ?? {}}
        onClose={() => setMetadataTarget(null)}
      />
    </div>
  );
}
