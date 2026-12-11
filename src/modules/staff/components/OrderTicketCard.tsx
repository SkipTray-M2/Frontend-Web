import { BadgeCheck, Check, Clock, Flame, QrCode, XCircle } from 'lucide-react';
import { isVerifiedPaidStatus } from '../../../api/payments';
import { Button } from '../../../components/ui';
import type { OrderStatus } from '../../../types/enums';
import type { KitchenOrderDto } from '../../../types/orders';
import type { PaymentIntentStatus } from '../../../types/payments';
import { isOrderPaymentPaid } from '../utils/handover';
import { formatEstimatedPrepMinutes, formatEstimatedReadyAt } from '../utils/orderEta';

interface OrderTicketCardProps {
  order: KitchenOrderDto;
  paymentStatus?: PaymentIntentStatus | null;
  nowMs: number;
  highlighted: boolean;
  selected: boolean;
  busy: boolean;
  onToggleSelect: (orderId: string) => void;
  onTransitionStatus: (order: KitchenOrderDto, nextStatus: OrderStatus) => void;
  onRequestReject: (order: KitchenOrderDto) => void;
  onVerifyPickup: (orderId: string) => void;
}

function formatReadyCountdown(targetIso: string | null | undefined, nowMs: number): {
  label: string;
  toneClass: string;
} | null {
  if (!targetIso) return null;
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { label: targetIso, toneClass: 'text-slate-600 bg-slate-100' };
  }
  const diffSec = Math.floor((targetMs - nowMs) / 1000);
  const absSec = Math.abs(diffSec);
  const mins = Math.floor(absSec / 60);
  const secs = absSec % 60;
  const formatted = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  if (diffSec < 0) {
    return {
      label: `-${formatted} overdue`,
      toneClass: 'bg-rose-50 text-rose-700 border-rose-200',
    };
  }
  if (diffSec <= 180) {
    return {
      label: `${formatted} left`,
      toneClass: 'bg-amber-50 text-amber-800 border-amber-200',
    };
  }
  return {
    label: `${formatted} left`,
    toneClass: 'bg-slate-100 text-slate-700 border-slate-200',
  };
}

export function OrderTicketCard({
  order,
  paymentStatus,
  nowMs,
  highlighted,
  selected,
  busy,
  onToggleSelect,
  onTransitionStatus,
  onRequestReject,
  onVerifyPickup,
}: OrderTicketCardProps) {
  const prepLabel = formatEstimatedPrepMinutes(order.estimated_prep_minutes, true);
  const readyAtLabel = formatEstimatedReadyAt(order.estimated_ready_at);
  const countdown = formatReadyCountdown(
    order.estimated_ready_at ?? order.target_ready_by_time,
    nowMs,
  );
  const canBatchSelect = order.status === 'ACCEPTED';
  const isPaid =
    isVerifiedPaidStatus(paymentStatus) || isOrderPaymentPaid(order.payment_status);

  return (
    <article
      className={`min-w-0 rounded-xl border bg-white p-3 shadow-xs transition-all xl:p-3.5 ${highlighted
        ? 'border-amber-400 bg-amber-50/40 ring-2 ring-amber-400'
        : selected
          ? 'border-[var(--color-primary)] ring-2 ring-[var(--color-primary-soft)]'
          : 'border-slate-200'
        }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {canBatchSelect && (
            <input
              type="checkbox"
              checked={selected}
              disabled={busy}
              onChange={() => onToggleSelect(order.id)}
              aria-label={`Select order #${order.order_number} for batch preparation`}
              className="h-4 w-4 cursor-pointer rounded border-slate-300 accent-[var(--color-primary)]"
            />
          )}
          <span className="text-lg font-bold tracking-tight text-slate-900 tabular-nums">
            #{order.order_number}
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-1.5">
          {isPaid && (
            <span
              title={
                order.payment_intent_id
                  ? `Payment Intent: ${order.payment_intent_id}`
                  : 'Verified Paid Order'
              }
              className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap text-emerald-800"
            >
              <BadgeCheck className="h-3 w-3 text-emerald-600" aria-hidden="true" />
              PAID{order.payment_provider ? ` · ${order.payment_provider}` : ''}
            </span>
          )}
          <span
            className={`inline-flex items-center rounded-md px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase ${
              order.is_takeaway
                ? 'bg-amber-100 text-amber-900 ring-1 ring-amber-300'
                : 'bg-slate-800 text-white'
            }`}
          >
            {order.is_takeaway ? 'TAKEAWAY' : 'DINE-IN'}
          </span>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center justify-between gap-1.5 text-[11px]">
        <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 font-medium text-slate-700">
          {order.pickup_time}
        </span>
        {order.status !== 'READY' && countdown && (
          <span
            className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono font-semibold tabular-nums ${countdown.toneClass}`}
          >
            <Clock className="h-3 w-3" aria-hidden="true" />
            {countdown.label}
          </span>
        )}
      </div>

      {(prepLabel !== null || readyAtLabel !== null) && (
        <div className="mt-1.5 flex flex-wrap items-center justify-between gap-1.5 rounded-md border border-slate-100 bg-slate-50/80 px-2 py-1 text-[11px] text-slate-600 tabular-nums">
          <span>
            Prep: <strong className="text-slate-900">{prepLabel ?? '—'}</strong>
          </span>
          <span>
            Ready: <strong className="text-slate-900">{readyAtLabel ?? '—'}</strong>
          </span>
        </div>
      )}

      <ul className="mt-3 divide-y divide-slate-100 border-t border-b border-slate-100 py-1.5">
        {order.items.map((item) => {
          const isVeg = item.veg_non_veg
            ? item.veg_non_veg.toUpperCase() === 'VEG'
            : Boolean(item.is_veg);
          const itemName = item.item_name ?? item.name ?? 'Menu Item';
          return (
            <li key={item.id} className="flex items-start justify-between gap-2 py-1 text-sm">
              <div className="flex items-start gap-2">
                <span
                  title={isVeg ? 'Veg' : 'Non-Veg'}
                  aria-label={isVeg ? 'Vegetarian' : 'Non-Vegetarian'}
                  className={`mt-1 inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-xs border ${isVeg ? 'border-emerald-600' : 'border-rose-600'
                    }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isVeg ? 'bg-emerald-600' : 'bg-rose-600'
                      }`}
                  />
                </span>
                <div className="min-w-0">
                  <p className="break-words font-medium text-slate-900">
                    <span className="font-bold tabular-nums">{item.quantity}×</span> {itemName}
                  </p>
                  {item.notes && <p className="break-words text-xs text-amber-700">Note: {item.notes}</p>}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        {order.status === 'PLACED' && (
          <>
            <Button
              variant="primary"
              size="sm"
              loading={busy}
              onClick={() => onTransitionStatus(order, 'ACCEPTED')}
              icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
              className="flex-1"
            >
              Accept
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={busy}
              onClick={() => onRequestReject(order)}
              icon={<XCircle className="h-3.5 w-3.5 text-rose-600" aria-hidden="true" />}
              className="text-rose-600 hover:bg-rose-50"
            >
              Reject
            </Button>
          </>
        )}

        {order.status === 'ACCEPTED' && (
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            onClick={() => onTransitionStatus(order, 'PREPARING')}
            icon={<Flame className="h-3.5 w-3.5" aria-hidden="true" />}
            className="w-full"
          >
            Start Preparing
          </Button>
        )}

        {order.status === 'PREPARING' && (
          <Button
            variant="primary"
            size="sm"
            loading={busy}
            onClick={() => onTransitionStatus(order, 'READY')}
            icon={<Check className="h-3.5 w-3.5" aria-hidden="true" />}
            className="w-full"
          >
            Mark Ready
          </Button>
        )}

        {order.status === 'READY' && (
          <Button
            variant="primary"
            size="sm"
            onClick={() => onVerifyPickup(order.id)}
            icon={<QrCode className="h-3.5 w-3.5" aria-hidden="true" />}
            className="w-full"
          >
            Verify Pickup
          </Button>
        )}
      </div>
    </article>
  );
}
