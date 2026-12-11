import { AlertTriangle, Download, Hash, RotateCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { formatPaymentAmount, listPaymentSettlementLedger } from '../../../api/payments';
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
  useToast,
  type PillTone,
  type TableColumn,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { buildCsvDocument, downloadCsvFile } from '../../../core/utils/csv';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { CanteenDto } from '../../../types/canteens';
import type {
  PaginatedPaymentLedgerResponse,
  PaymentIntentLedgerDto,
  PaymentIntentStatus,
} from '../../../types/payments';

const STATUS_OPTIONS: PaymentIntentStatus[] = [
  'CONFIRMED',
  'INITIATED',
  'FAILED',
  'EXPIRED',
  'REFUND_REQUIRED',
];

const PAGE_SIZE_OPTIONS = [
  { value: '10', label: '10 / page' },
  { value: '20', label: '20 / page' },
  { value: '50', label: '50 / page' },
];

const CSV_EXPORT_MAX_PAGES = 100;

function getPaymentStatusTone(status: string): PillTone {
  switch (status.toUpperCase()) {
    case 'CONFIRMED':
      return 'emerald';
    case 'REFUND_REQUIRED':
    case 'FAILED':
      return 'rose';
    case 'INITIATED':
      return 'amber';
    case 'EXPIRED':
    default:
      return 'slate';
  }
}

interface PaymentsLedgerSectionProps {
  canteens: CanteenDto[];
  refreshKey?: number;
}

export function PaymentsLedgerSection({ canteens, refreshKey = 0 }: PaymentsLedgerSectionProps) {
  const { pushToast } = useToast();

  const [statusFilter, setStatusFilter] = useState<PaymentIntentStatus | ''>('');
  const [canteenId, setCanteenId] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [data, setData] = useState<PaginatedPaymentLedgerResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const loadPayments = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listPaymentSettlementLedger(
          {
            status: statusFilter || undefined,
            canteen_id: canteenId || undefined,
            q: search.trim() || undefined,
            page,
            page_size: pageSize,
          },
          signal,
        );
        if (!signal?.aborted) {
          setData(res);
        }
      } catch (err) {
        if (signal?.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        setError(getErrorMessage(err, 'Failed to load payment settlement ledger.'));
      } finally {
        if (!signal?.aborted) {
          setLoading(false);
        }
      }
    },
    [statusFilter, canteenId, search, page, pageSize],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadPayments(controller.signal);
    return () => controller.abort();
  }, [loadPayments, refreshKey]);

  const rows = useMemo(() => data?.results ?? [], [data]);
  const hasActiveFilters = Boolean(statusFilter || canteenId || search.trim());

  const handleResetFilters = () => {
    setStatusFilter('');
    setCanteenId('');
    setSearch('');
    setPage(1);
  };

  const hasTaxDetails = useMemo(
    () =>
      rows.some(
        (r) =>
          typeof r.subtotal_paise === 'number' ||
          typeof r.gst_amount_paise === 'number' ||
          typeof r.cgst_paise === 'number' ||
          typeof r.sgst_paise === 'number' ||
          typeof r.igst_paise === 'number',
      ),
    [rows],
  );

  const handleExportCsv = async () => {
    setExporting(true);
    try {
      const collected: PaymentIntentLedgerDto[] = [];
      let nextPage = 1;
      let truncated = false;

      while (nextPage <= CSV_EXPORT_MAX_PAGES) {
        const res = await listPaymentSettlementLedger({
          status: statusFilter || undefined,
          canteen_id: canteenId || undefined,
          q: search.trim() || undefined,
          page: nextPage,
          page_size: 100,
        });
        collected.push(...res.results);
        if (!res.next || res.results.length === 0) break;
        if (nextPage === CSV_EXPORT_MAX_PAGES && res.next) {
          truncated = true;
          break;
        }
        nextPage += 1;
      }

      if (collected.length === 0) {
        pushToast('No payment records found to export for the current filters.', 'info');
        return;
      }

      const headers = [
        'Intent ID',
        'Canteen Name',
        'Canteen ID',
        'User ID',
        'Provider',
        'Provider Order ID',
        'Transaction Reference Number',
        'Amount',
        'Amount (Paise)',
        'Subtotal (Paise)',
        'GST Rate (%)',
        'GST Amount (Paise)',
        'CGST (Paise)',
        'SGST (Paise)',
        'IGST (Paise)',
        'Tax Inclusive',
        'Currency',
        'Status',
        'Linked Order ID',
        'Expires At',
        'Created At',
      ];

      const csvRows = collected.map((row) => [
        row.id,
        row.canteen_name,
        row.canteen_id,
        row.user_id,
        row.provider,
        row.provider_order_id,
        row.transaction_reference_number ?? '',
        formatPaymentAmount(row.amount_paise, row.currency),
        row.amount_paise,
        row.subtotal_paise ?? '',
        row.gst_rate_percent ?? '',
        row.gst_amount_paise ?? '',
        row.cgst_paise ?? '',
        row.sgst_paise ?? '',
        row.igst_paise ?? '',
        row.is_tax_inclusive === null ? '' : String(row.is_tax_inclusive),
        row.currency,
        row.status,
        row.order_id ?? '—',
        row.expires_at ? formatAuditTimestamp(row.expires_at) : '',
        row.created_at ? formatAuditTimestamp(row.created_at) : '',
      ]);

      const csv = buildCsvDocument(headers, csvRows);
      const dateTag = new Date().toISOString().slice(0, 10);
      downloadCsvFile(`university-payments-ledger-${dateTag}.csv`, csv);

      if (truncated) {
        pushToast(
          `Exported first ${collected.length} matching records (pagination export cap reached).`,
          'info',
        );
      } else {
        pushToast(`Exported ${collected.length} payment ledger record(s).`, 'success');
      }
    } catch (err) {
      pushToast(getErrorMessage(err, 'Failed to export payment ledger CSV.'), 'error');
    } finally {
      setExporting(false);
    }
  };

  const refundRequiredCount = rows.filter((row) => row.status === 'REFUND_REQUIRED').length;

  const columns: TableColumn<PaymentIntentLedgerDto>[] = [
    {
      key: 'id',
      header: 'Intent ID',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs font-medium text-slate-900">{row.id}</p>
          <p className="font-mono text-[11px] text-slate-500">{row.provider}</p>
        </div>
      ),
    },
    {
      key: 'canteen_name',
      header: 'Canteen',
      render: (row) => (
        <div>
          <p className="text-sm font-medium text-slate-900">{row.canteen_name}</p>
          <p className="font-mono text-[11px] text-slate-500">{row.user_id}</p>
        </div>
      ),
    },
    {
      key: 'reference',
      header: 'Payment Reference',
      render: (row) => (
        <div className="min-w-0">
          <p className="font-mono text-xs text-slate-800">
            {row.transaction_reference_number ?? row.provider_order_id}
          </p>
          {row.transaction_reference_number && row.provider_order_id && (
            <p className="font-mono text-[11px] text-slate-500">{row.provider_order_id}</p>
          )}
        </div>
      ),
    },
    {
      key: 'amount_paise',
      header: 'Payment Amount',
      align: 'right',
      render: (row) => (
        <div className="text-right tabular-nums">
          <p className="text-sm font-semibold text-slate-900">
            {formatPaymentAmount(row.amount_paise, row.currency)}
          </p>
          <p className="font-mono text-[11px] text-slate-500">{row.amount_paise} paise</p>
        </div>
      ),
    },
    ...(hasTaxDetails
      ? [
          {
            key: 'gst_breakdown',
            header: 'GST / Tax',
            align: 'right' as const,
            render: (row: PaymentIntentLedgerDto) => {
              const hasRowTax =
                typeof row.subtotal_paise === 'number' ||
                typeof row.gst_amount_paise === 'number' ||
                typeof row.cgst_paise === 'number' ||
                typeof row.sgst_paise === 'number' ||
                typeof row.igst_paise === 'number';
              if (!hasRowTax) {
                return <span className="text-xs text-slate-400">—</span>;
              }
              return (
                <div className="space-y-0.5 text-right text-[11px] tabular-nums text-slate-600">
                  {typeof row.subtotal_paise === 'number' && (
                    <p>Sub: {formatPaymentAmount(row.subtotal_paise, row.currency)}</p>
                  )}
                  {typeof row.gst_amount_paise === 'number' && (
                    <p>
                      GST{row.gst_rate_percent !== null ? ` (${row.gst_rate_percent}%)` : ''}:{' '}
                      {formatPaymentAmount(row.gst_amount_paise, row.currency)}
                    </p>
                  )}
                  {(typeof row.cgst_paise === 'number' || typeof row.sgst_paise === 'number') && (
                    <p className="font-mono text-[10px] text-slate-500">
                      C:{row.cgst_paise ?? 0} · S:{row.sgst_paise ?? 0}
                      {typeof row.igst_paise === 'number' ? ` · I:${row.igst_paise}` : ''}
                    </p>
                  )}
                </div>
              );
            },
          },
        ]
      : []),
    {
      key: 'status',
      header: 'Status',
      render: (row) => (
        <div
          className={
            row.status === 'REFUND_REQUIRED'
              ? 'inline-flex items-center rounded-full ring-2 ring-rose-300'
              : ''
          }
        >
          <StatusPill label={row.status} tone={getPaymentStatusTone(row.status)} />
        </div>
      ),
    },
    {
      key: 'order_id',
      header: 'Linked Order',
      render: (row) =>
        row.order_id ? (
          <span className="font-mono text-xs text-slate-800">{row.order_id}</span>
        ) : (
          <span className="font-mono text-xs text-slate-400">—</span>
        ),
    },
    {
      key: 'created_at',
      header: 'Created At',
      render: (row) => (
        <div className="text-xs text-slate-600 tabular-nums">
          <p>{row.created_at ? formatAuditTimestamp(row.created_at) : '—'}</p>
          {row.expires_at && (
            <p className="text-[11px] text-slate-400">
              Exp: {formatAuditTimestamp(row.expires_at)}
            </p>
          )}
        </div>
      ),
    },
  ];

  const totalCount = data?.count ?? 0;
  const effectivePageSize = data?.page_size ?? pageSize;

  return (
    <div className="space-y-4">
      {data && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            label="Total Transactions"
            value={loading ? '—' : data.count}
            icon={<Hash className="h-4 w-4" aria-hidden="true" />}
            tone="indigo"
            loading={loading && !data}
          />
        </div>
      )}

      {refundRequiredCount > 0 && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {refundRequiredCount} payment intent(s) flagged as REFUND_REQUIRED on this page
            </p>
            <p className="mt-0.5 text-rose-800">
              Payment settled at the gateway without a linked order. Review read-only intent
              references for reconciliation.
            </p>
          </div>
        </div>
      )}

      {error && (
        <ErrorBanner
          title="Unable to Load Payment Ledger"
          message={error}
          onRetry={() => void loadPayments()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div className="flex flex-wrap items-center gap-3">
            <SearchInput
              value={search}
              onChange={(val) => {
                setSearch(val);
                setPage(1);
              }}
              placeholder="Search intent ID, reference, or order..."
              aria-label="Search payment ledger"
              className="w-full sm:w-64"
            />
            <SelectFilter
              id="uni-payments-status-filter"
              value={statusFilter}
              onChange={(val) => {
                setStatusFilter(val as PaymentIntentStatus | '');
                setPage(1);
              }}
              placeholder="All Statuses"
              options={STATUS_OPTIONS.map((s) => ({ value: s, label: s }))}
              className="w-48"
            />
            {canteens.length > 0 && (
              <SelectFilter
                id="uni-payments-canteen-filter"
                value={canteenId}
                onChange={(val) => {
                  setCanteenId(val);
                  setPage(1);
                }}
                placeholder="All Canteens"
                options={canteens.map((c) => ({
                  value: c.id,
                  label: `${c.name} (${c.code})`,
                }))}
                className="w-52"
              />
            )}
            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleResetFilters}
                icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Reset Filters
              </Button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <SelectFilter
              id="uni-payments-page-size"
              value={String(pageSize)}
              onChange={(val) => {
                setPageSize(Number(val) || 10);
                setPage(1);
              }}
              options={PAGE_SIZE_OPTIONS}
              className="w-32"
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              loading={exporting}
              disabled={loading || totalCount === 0}
              onClick={() => void handleExportCsv()}
              icon={<Download className="h-3.5 w-3.5" aria-hidden="true" />}
            >
              Export CSV
            </Button>
          </div>
        </div>

        <DataTable
          columns={columns}
          rows={rows}
          rowKey={(row) => row.id}
          loading={loading}
          emptyVariant="audit"
          emptyTitle="No payment records found."
          emptyDescription={
            hasActiveFilters
              ? 'No payment transactions match your current filter criteria.'
              : 'Payment transactions and settlement records will appear here once recorded.'
          }
          emptyAction={
            hasActiveFilters ? (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleResetFilters}
                icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                Reset Filters
              </Button>
            ) : undefined
          }
        />

        {totalCount > 0 && (
          <Pagination
            page={page}
            pageSize={effectivePageSize}
            totalCount={totalCount}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  );
}
