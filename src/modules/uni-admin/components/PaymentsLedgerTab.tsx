import { AlertTriangle, Check, Copy } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { listTenantPaymentIntents } from '../../../api/payments';
import {
  Card,
  EmptyState,
  ErrorBanner,
  Pagination,
  SkeletonTableBody,
  StatusPill,
  type PillTone,
} from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import { formatAuditTimestamp } from '../../../core/utils/formatters';
import type { PaginatedResponse } from '../../../types/common';
import type { PaymentIntentDto, PaymentIntentStatus } from '../../../types/payments';

type StatusFilter = 'ALL' | 'CONFIRMED' | 'INITIATED' | 'EXPIRED' | 'REFUND_REQUIRED';

const FILTER_PILLS: readonly { value: StatusFilter; label: string }[] = [
  { value: 'ALL', label: 'ALL' },
  { value: 'CONFIRMED', label: 'CONFIRMED' },
  { value: 'INITIATED', label: 'INITIATED' },
  { value: 'EXPIRED', label: 'EXPIRED' },
  { value: 'REFUND_REQUIRED', label: 'REFUND_REQUIRED' },
];

function getPaymentStatusTone(status: PaymentIntentStatus): PillTone {
  switch (status) {
    case 'CONFIRMED':
      return 'emerald';
    case 'INITIATED':
      return 'indigo';
    case 'REFUND_REQUIRED':
      return 'rose';
    case 'FAILED':
      return 'amber';
    case 'EXPIRED':
    default:
      return 'slate';
  }
}

function CopyableShortId({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <span className="inline-flex items-center gap-1.5">
      <span title={value} className="font-mono text-xs font-medium text-slate-800">
        {value.slice(0, 8)}
      </span>
      <button
        type="button"
        onClick={() => void handleCopy()}
        aria-label={`Copy intent ID ${value}`}
        className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
      >
        {copied ? (
          <Check className="h-3.5 w-3.5 text-emerald-600" aria-hidden="true" />
        ) : (
          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </span>
  );
}

export function PaymentsLedgerTab() {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('ALL');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedResponse<PaymentIntentDto> | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadIntents = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      setError(null);
      try {
        const res = await listTenantPaymentIntents(
          {
            status: statusFilter,
            page,
          },
          signal,
        );
        setData(res);
      } catch (err) {
        if (err instanceof DOMException && err.name === 'AbortError') return;
        setError(getErrorMessage(err, 'Failed to load payment intents ledger.'));
      } finally {
        setLoading(false);
      }
    },
    [statusFilter, page],
  );

  useEffect(() => {
    const controller = new AbortController();
    void loadIntents(controller.signal);
    return () => controller.abort();
  }, [loadIntents]);

  const rows = data?.results ?? [];
  const refundCount = rows.filter((r) => r.status === 'REFUND_REQUIRED').length;

  return (
    <div className="space-y-4">
      {refundCount > 0 && (
        <div className="flex items-start gap-3 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-950">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {refundCount} payment intent{refundCount === 1 ? '' : 's'} flagged REFUND_REQUIRED on
              this page
            </p>
            <p className="mt-0.5 text-xs text-amber-900">
              These intents received a late payment confirmation after slot expiry and did not
              create a kitchen order (`order_id = —`).
            </p>
          </div>
        </div>
      )}

      {error && (
        <ErrorBanner
          title="Unable to Load Payments Ledger"
          message={error}
          onRetry={() => void loadIntents()}
        />
      )}

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
          <div
            className="flex flex-wrap items-center gap-2"
            role="group"
            aria-label="Filter by payment status"
          >
            {FILTER_PILLS.map((pill) => {
              const active = statusFilter === pill.value;
              const isRefundPill = pill.value === 'REFUND_REQUIRED';
              return (
                <button
                  key={pill.value}
                  type="button"
                  onClick={() => {
                    setStatusFilter(pill.value);
                    setPage(1);
                  }}
                  className={`rounded-full border px-3 py-1 text-xs font-semibold transition-colors ${
                    active
                      ? isRefundPill
                        ? 'border-rose-300 bg-rose-50 text-rose-700'
                        : 'border-[var(--color-primary)] bg-[var(--color-primary-soft)] text-[var(--color-primary)]'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                  }`}
                >
                  {pill.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-slate-500">Read-only settlement audit</span>
        </div>

        {!loading && rows.length === 0 ? (
          <EmptyState
            variant="audit"
            title="No payment intents found"
            description="No tenant payment intent records match the selected status filter."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50">
                <tr>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Intent ID
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Canteen
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Amount
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Provider
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Status
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Linked Order ID
                  </th>
                  <th
                    scope="col"
                    className="px-5 py-3 text-xs font-semibold tracking-wider text-slate-500 uppercase"
                  >
                    Created At
                  </th>
                </tr>
              </thead>
              {loading ? (
                <SkeletonTableBody rows={5} columns={7} />
              ) : (
                <tbody className="divide-y divide-slate-200 bg-white">
                  {rows.map((row) => {
                    const isRefundRequired = row.status === 'REFUND_REQUIRED';
                    return (
                      <tr
                        key={row.id || row.intent_id}
                        className={
                          isRefundRequired
                            ? 'bg-rose-50/70 hover:bg-rose-50'
                            : 'hover:bg-slate-50/70'
                        }
                      >
                        <td className="px-5 py-3.5 align-middle whitespace-nowrap">
                          <CopyableShortId value={row.intent_id} />
                        </td>
                        <td className="px-5 py-3.5 align-middle font-medium text-slate-900">
                          {row.canteen_name}
                        </td>
                        <td className="px-5 py-3.5 align-middle font-mono font-semibold text-slate-900 tabular-nums">
                          ₹{(row.amount_paise / 100).toFixed(2)}
                        </td>
                        <td className="px-5 py-3.5 align-middle">
                          <div className="text-xs font-medium text-slate-800">{row.provider}</div>
                          {row.provider_order_id && (
                            <div className="font-mono text-[11px] text-slate-500">
                              {row.provider_order_id}
                            </div>
                          )}
                        </td>
                        <td className="px-5 py-3.5 align-middle">
                          <div className="inline-flex items-center gap-1.5">
                            <StatusPill label={row.status} tone={getPaymentStatusTone(row.status)} />
                            {isRefundRequired && (
                              <AlertTriangle
                                className="h-3.5 w-3.5 text-amber-600"
                                aria-label="Late webhook refund required"
                              />
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-3.5 align-middle font-mono text-xs text-slate-700">
                          {row.order_id === null ? '—' : row.order_id}
                        </td>
                        <td className="px-5 py-3.5 align-middle text-xs text-slate-600 tabular-nums">
                          {formatAuditTimestamp(row.created_at)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              )}
            </table>
          </div>
        )}

        {data && data.count > (data.page_size ?? 10) && (
          <Pagination
            page={page}
            pageSize={data.page_size ?? 10}
            totalCount={data.count}
            onPageChange={setPage}
          />
        )}
      </Card>
    </div>
  );
}
