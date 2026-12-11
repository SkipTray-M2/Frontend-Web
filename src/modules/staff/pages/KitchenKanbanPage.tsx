import { CheckSquare, RefreshCw, XCircle } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { batchPrepareOrders, updateOrderStatus } from '../../../api/ordersApi';
import { Button, EmptyState, ErrorBanner, Modal, useToast } from '../../../components/ui';
import { getErrorMessage } from '../../../core/api';
import type { OrderStatus } from '../../../types/enums';
import type { KitchenOrderDto } from '../../../types/orders';
import { BatchActionBar } from '../components/BatchActionBar';
import { OrderTicketCard } from '../components/OrderTicketCard';
import { useKitchenRealtime } from '../hooks/useKitchenRealtime';

interface KanbanColumn {
  status: Extract<OrderStatus, 'PLACED' | 'ACCEPTED' | 'PREPARING' | 'READY'>;
  title: string;
  accentClass: string;
  badgeClass: string;
}

const COLUMNS: KanbanColumn[] = [
  {
    status: 'PLACED',
    title: 'Placed',
    accentClass: 'border-t-amber-500',
    badgeClass: 'bg-amber-100 text-amber-800',
  },
  {
    status: 'ACCEPTED',
    title: 'Accepted',
    accentClass: 'border-t-indigo-500',
    badgeClass: 'bg-indigo-100 text-indigo-800',
  },
  {
    status: 'PREPARING',
    title: 'Preparing',
    accentClass: 'border-t-sky-500',
    badgeClass: 'bg-sky-100 text-sky-800',
  },
  {
    status: 'READY',
    title: 'Ready for Pickup',
    accentClass: 'border-t-emerald-500',
    badgeClass: 'bg-emerald-100 text-emerald-800',
  },
];

const QUICK_REJECTION_REASONS = [
  'Item unexpectedly sold out',
  'Kitchen capacity reached for slot',
  'Counter closing shortly',
] as const;

export function KitchenKanbanPage() {
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const {
    orders,
    verifiedPaymentsByOrderId,
    loading,
    error,
    highlightedOrderIds,
    refreshQueue,
    applyOrderUpdate,
    applyBatchStatus,
  } = useKitchenRealtime();

  const [nowMs, setNowMs] = useState(() => Date.now());
  const [busyOrderIds, setBusyOrderIds] = useState<Set<string>>(() => new Set());
  const [selectedOrderIds, setSelectedOrderIds] = useState<string[]>([]);
  const [batchSubmitting, setBatchSubmitting] = useState(false);

  const [rejectTarget, setRejectTarget] = useState<KitchenOrderDto | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectSubmitting, setRejectSubmitting] = useState(false);
  const [rejectError, setRejectError] = useState<string | null>(null);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Prune selected IDs that are no longer ACCEPTED
  useEffect(() => {
    const acceptedSet = new Set(orders.filter((o) => o.status === 'ACCEPTED').map((o) => o.id));
    setSelectedOrderIds((prev) => prev.filter((id) => acceptedSet.has(id)));
  }, [orders]);

  const ordersByStatus = useMemo(() => {
    const map: Record<KanbanColumn['status'], KitchenOrderDto[]> = {
      PLACED: [],
      ACCEPTED: [],
      PREPARING: [],
      READY: [],
    };
    for (const order of orders) {
      if (
        order.status === 'PLACED' ||
        order.status === 'ACCEPTED' ||
        order.status === 'PREPARING' ||
        order.status === 'READY'
      ) {
        map[order.status].push(order);
      }
    }
    return map;
  }, [orders]);

  const handleTransition = async (order: KitchenOrderDto, nextStatus: OrderStatus) => {
    setBusyOrderIds((prev) => new Set(prev).add(order.id));
    try {
      const updated = await updateOrderStatus(order.id, { status: nextStatus });
      applyOrderUpdate(updated);
      pushToast(`Order #${order.order_number} moved to ${nextStatus}.`, 'success');
    } catch (err) {
      pushToast(getErrorMessage(err, `Failed to update Order #${order.order_number}.`), 'error');
    } finally {
      setBusyOrderIds((prev) => {
        const next = new Set(prev);
        next.delete(order.id);
        return next;
      });
    }
  };

  const handleRejectSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!rejectTarget) return;
    setRejectError(null);
    if (rejectReason.trim().length < 3) {
      setRejectError('Enter a brief reason for rejecting this order.');
      return;
    }

    setRejectSubmitting(true);
    try {
      const updated = await updateOrderStatus(rejectTarget.id, {
        status: 'REJECTED',
        cancellation_reason: rejectReason.trim(),
      });
      applyOrderUpdate(updated);
      pushToast(`Order #${rejectTarget.order_number} rejected.`, 'info');
      setRejectTarget(null);
      setRejectReason('');
    } catch (err) {
      setRejectError(getErrorMessage(err, 'Failed to reject order.'));
    } finally {
      setRejectSubmitting(false);
    }
  };

  const toggleSelectOrder = (orderId: string) => {
    setSelectedOrderIds((prev) =>
      prev.includes(orderId) ? prev.filter((id) => id !== orderId) : [...prev, orderId],
    );
  };

  const handleSelectAllAccepted = () => {
    const acceptedIds = ordersByStatus.ACCEPTED.map((o) => o.id);
    if (acceptedIds.length === 0) return;
    const allSelected = acceptedIds.every((id) => selectedOrderIds.includes(id));
    setSelectedOrderIds(allSelected ? [] : acceptedIds);
  };

  const handleBatchPrepare = async () => {
    if (selectedOrderIds.length < 2) return;
    setBatchSubmitting(true);
    try {
      const res = await batchPrepareOrders({ order_ids: selectedOrderIds });
      applyBatchStatus(res.order_ids, 'PREPARING');
      pushToast(
        `Moved ${res.order_ids.length} order(s) to Preparing.`,
        'success',
      );
      setSelectedOrderIds([]);
    } catch (err) {
      pushToast(getErrorMessage(err, 'Batch preparation failed.'), 'error');
    } finally {
      setBatchSubmitting(false);
    }
  };

  return (
    <div className="space-y-5 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900">
            Live Kitchen Kanban
          </h1>
          <p className="mt-0.5 text-sm text-slate-500">
            Track incoming orders, batch prepare accepted tickets, and dispatch pickups to the
            counter.
          </p>
        </div>

        <Button
          variant="secondary"
          size="sm"
          loading={loading}
          onClick={() => void refreshQueue()}
          icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
        >
          Sync Queue
        </Button>
      </div>

      {error && (
        <ErrorBanner
          title="Kitchen Queue Sync Error"
          message={error}
          onRetry={() => void refreshQueue()}
        />
      )}

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 md:grid-cols-4 xl:gap-4">
        {COLUMNS.map((col) => {
          const columnOrders = ordersByStatus[col.status];
          return (
            <section
              key={col.status}
              aria-label={col.title}
              className={`flex min-h-[24rem] min-w-0 flex-col rounded-xl border border-t-4 border-slate-200 bg-slate-100/70 ${col.accentClass}`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-3 py-2.5 xl:px-4 xl:py-3">
                <div className="flex min-w-0 items-center gap-2">
                  <h2 className="truncate text-sm font-semibold text-slate-900">{col.title}</h2>
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${col.badgeClass}`}
                  >
                    {columnOrders.length}
                  </span>
                </div>

                {col.status === 'ACCEPTED' && columnOrders.length >= 2 && (
                  <button
                    type="button"
                    onClick={handleSelectAllAccepted}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[var(--color-primary)] hover:underline"
                  >
                    <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
                    {columnOrders.every((o) => selectedOrderIds.includes(o.id))
                      ? 'Unselect All'
                      : 'Select All'}
                  </button>
                )}
              </div>

              <div className="flex-1 space-y-2.5 p-2.5 xl:space-y-3 xl:p-3">
                {loading && orders.length === 0 ? (
                  <div className="space-y-3">
                    <div className="h-36 animate-pulse rounded-xl bg-white/80" />
                    <div className="h-36 animate-pulse rounded-xl bg-white/80" />
                  </div>
                ) : columnOrders.length === 0 ? (
                  <div className="flex h-full min-h-48 items-center justify-center rounded-lg border border-dashed border-slate-300 bg-white/50 p-2 [&>div]:px-2 [&>div]:py-8">
                    <EmptyState
                      title={`No ${col.title.toLowerCase()} orders`}
                      description="Updates stream automatically."
                    />
                  </div>
                ) : (
                  columnOrders.map((order) => (
                    <OrderTicketCard
                      key={order.id}
                      order={order}
                      paymentStatus={verifiedPaymentsByOrderId[order.id]?.status ?? null}
                      nowMs={nowMs}
                      highlighted={highlightedOrderIds.has(order.id)}
                      selected={selectedOrderIds.includes(order.id)}
                      busy={busyOrderIds.has(order.id)}
                      onToggleSelect={toggleSelectOrder}
                      onTransitionStatus={(o, next) => void handleTransition(o, next)}
                      onRequestReject={(o) => {
                        setRejectTarget(o);
                        setRejectReason('');
                        setRejectError(null);
                      }}
                      onVerifyPickup={(orderId) =>
                        navigate(`/staff/handover?order_id=${encodeURIComponent(orderId)}`)
                      }
                    />
                  ))
                )}
              </div>
            </section>
          );
        })}
      </div>

      <BatchActionBar
        selectedCount={selectedOrderIds.length}
        submitting={batchSubmitting}
        onClear={() => setSelectedOrderIds([])}
        onBatchPrepare={() => void handleBatchPrepare()}
      />

      <Modal
        open={Boolean(rejectTarget)}
        onClose={() => setRejectTarget(null)}
        disableClose={rejectSubmitting}
        title={rejectTarget ? `Reject Order #${rejectTarget.order_number}` : 'Reject Order'}
        description="Provide a brief reason shown to the consumer."
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => setRejectTarget(null)}
              disabled={rejectSubmitting}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              form="reject-order-form"
              variant="danger"
              loading={rejectSubmitting}
              icon={<XCircle className="h-4 w-4" aria-hidden="true" />}
            >
              Reject Order
            </Button>
          </>
        }
      >
        <form id="reject-order-form" onSubmit={handleRejectSubmit} className="space-y-3">
          {rejectError && <ErrorBanner title="Rejection Failed" message={rejectError} />}
          <div>
            <span className="block text-xs font-medium text-slate-700">Quick Reasons</span>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {QUICK_REJECTION_REASONS.map((preset) => {
                const selected = rejectReason.trim() === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    disabled={rejectSubmitting}
                    onClick={() => setRejectReason(preset)}
                    className={`rounded-full border px-2.5 py-1 text-xs transition-colors ${
                      selected
                        ? 'border-rose-300 bg-rose-50 font-medium text-rose-700'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <label htmlFor="reject-reason" className="block text-xs font-medium text-slate-700">
              Rejection Reason
            </label>
            <input
              id="reject-reason"
              type="text"
              required
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="e.g. Out of dosa batter for current slot"
              className="mt-1.5 h-9 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-900 focus:border-rose-500 focus:ring-2 focus:ring-rose-500/20 focus:outline-none"
            />
          </div>
        </form>
      </Modal>
    </div>
  );
}
