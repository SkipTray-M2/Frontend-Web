import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { getKitchenQueue } from '../../../api/ordersApi';
import { getPaymentIntentStatus, listTenantPaymentIntents } from '../../../api/payments';
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { isMockModeEnabled } from '../../../core/config/env';
import { getSupabaseClient } from '../../../core/supabase/client';
import type { OrderStatus } from '../../../types/enums';
import type { KitchenOrderDto } from '../../../types/orders';
import type { PaymentIntentRecord, PaymentIntentStatus } from '../../../types/payments';

function isOrderPaymentConfirmed(order: KitchenOrderDto): boolean {
  if (!order.payment_status) return true;
  const normalized = order.payment_status.toUpperCase();
  return normalized === 'CONFIRMED' || normalized === 'PAID';
}

function playKitchenBellChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const playTone = (freq: number, startOffset: number, duration: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + startOffset);
      gain.gain.setValueAtTime(0.001, now + startOffset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + startOffset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + startOffset + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + startOffset);
      osc.stop(now + startOffset + duration);
    };

    playTone(880, 0, 0.22);
    playTone(1174.66, 0.16, 0.35);

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 800);
  } catch {
    // Ignore Web Audio errors when blocked by browser autoplay policy before gesture
  }
}

export interface VerifiedOrderPaymentInfo {
  intentId: string;
  status: PaymentIntentStatus;
  canteenId: string;
}

interface StaffQueueContextValue {
  orders: KitchenOrderDto[];
  verifiedPaymentsByOrderId: Record<string, VerifiedOrderPaymentInfo>;
  canteenName: string;
  activeCount: number;
  estimatedWaitMinutes: number;
  loading: boolean;
  error: string | null;
  highlightedOrderIds: Set<string>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
  refreshQueue: (silent?: boolean) => Promise<void>;
  applyOrderUpdate: (updated: KitchenOrderDto) => void;
  applyBatchStatus: (orderIds: string[], nextStatus: OrderStatus) => void;
  removeOrderFromQueue: (orderId: string) => void;
  markOrdersHighlighted: (orderIds: string[]) => void;
}

const StaffQueueContext = createContext<StaffQueueContextValue | null>(null);

export function StaffQueueProvider({ children }: { children: ReactNode }) {
  const { profile } = useAuth();
  const [orders, setOrders] = useState<KitchenOrderDto[]>([]);
  const [verifiedPaymentsByOrderId, setVerifiedPaymentsByOrderId] = useState<
    Record<string, VerifiedOrderPaymentInfo>
  >({});
  const [canteenName, setCanteenName] = useState('Assigned Canteen');
  const [estimatedWaitMinutes, setEstimatedWaitMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [highlightedOrderIds, setHighlightedOrderIds] = useState<Set<string>>(() => new Set());
  const [soundEnabled, setSoundEnabled] = useState(true);

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
  const paymentSyncSeqRef = useRef(0);
  const paymentAbortRef = useRef<AbortController | null>(null);
  const soundEnabledRef = useRef(soundEnabled);
  soundEnabledRef.current = soundEnabled;

  const markOrdersHighlighted = useCallback((orderIds: string[]) => {
    if (orderIds.length === 0) return;
    setHighlightedOrderIds((prev) => {
      const next = new Set(prev);
      orderIds.forEach((id) => next.add(id));
      return next;
    });
    if (soundEnabledRef.current) {
      playKitchenBellChime();
    }
    window.setTimeout(() => {
      setHighlightedOrderIds((prev) => {
        const next = new Set(prev);
        orderIds.forEach((id) => next.delete(id));
        return next;
      });
    }, 5000);
  }, []);

  const syncPaymentStatuses = useCallback(
    async (queueOrders: KitchenOrderDto[], queueCanteenId: string) => {
      paymentAbortRef.current?.abort();
      const controller = new AbortController();
      paymentAbortRef.current = controller;
      const seq = ++paymentSyncSeqRef.current;

      if (queueOrders.length === 0) {
        setVerifiedPaymentsByOrderId({});
        return;
      }

      const orderById = new Map(queueOrders.map((o) => [o.id, o]));

      try {
        const intentResponse = await listTenantPaymentIntents(
          queueCanteenId ? { canteen_id: queueCanteenId } : undefined,
          controller.signal,
        );
        if (controller.signal.aborted || seq !== paymentSyncSeqRef.current) return;

        // Pick latest intent per order_id strictly matching the order's canteen_id.
        const latestByOrder = new Map<string, PaymentIntentRecord>();
        for (const intent of intentResponse.results) {
          if (!intent.order_id) continue;
          const matchedOrder = orderById.get(intent.order_id);
          if (!matchedOrder || matchedOrder.canteen_id !== intent.canteen_id) {
            continue;
          }
          const existing = latestByOrder.get(intent.order_id);
          if (!existing || Date.parse(intent.created_at) >= Date.parse(existing.created_at)) {
            latestByOrder.set(intent.order_id, intent);
          }
        }

        const nextMap: Record<string, VerifiedOrderPaymentInfo> = {};
        latestByOrder.forEach((intent, orderId) => {
          nextMap[orderId] = {
            intentId: intent.id,
            status: intent.status,
            canteenId: intent.canteen_id,
          };
        });

        // For orders carrying payment_intent_id not found on the current page, verify via status endpoint.
        const missingIntentOrders = queueOrders.filter(
          (o) => !nextMap[o.id] && Boolean(o.payment_intent_id),
        );
        if (missingIntentOrders.length > 0) {
          const uniqueIntentIds = Array.from(
            new Set(missingIntentOrders.map((o) => o.payment_intent_id!).filter(Boolean)),
          );
          const checks = await Promise.allSettled(
            uniqueIntentIds.map((intentId) => getPaymentIntentStatus(intentId, controller.signal)),
          );
          if (controller.signal.aborted || seq !== paymentSyncSeqRef.current) return;

          for (const outcome of checks) {
            if (outcome.status !== 'fulfilled') continue;
            const res = outcome.value;
            if (!res.order_id) continue;
            const matchedOrder = orderById.get(res.order_id);
            if (!matchedOrder) continue;
            nextMap[res.order_id] = {
              intentId: res.intent_id,
              status: res.status,
              canteenId: matchedOrder.canteen_id,
            };
          }
        }

        setVerifiedPaymentsByOrderId(nextMap);
      } catch (err) {
        if (controller.signal.aborted || (err instanceof DOMException && err.name === 'AbortError')) {
          return;
        }
        // Never allow stale cached or failed payment checks to show a false PAID badge.
        if (seq === paymentSyncSeqRef.current) {
          setVerifiedPaymentsByOrderId({});
        }
      }
    },
    [],
  );

  const refreshQueue = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
      }
      setError(null);
      try {
        const data = await getKitchenQueue();
        const confirmedOrders = data.orders.filter(isOrderPaymentConfirmed);
        const incomingPlacedIds: string[] = [];

        if (knownOrderIdsRef.current.size > 0) {
          for (const order of confirmedOrders) {
            if (!knownOrderIdsRef.current.has(order.id) && order.status === 'PLACED') {
              incomingPlacedIds.push(order.id);
            }
          }
        }
        knownOrderIdsRef.current = new Set(confirmedOrders.map((o) => o.id));

        setOrders(confirmedOrders);
        if (data.canteen_name) {
          setCanteenName(data.canteen_name);
        }
        const rawWait = data.metrics?.estimated_wait_minutes ?? data.estimated_wait_minutes;
        const parsedWait = Number(rawWait);
        setEstimatedWaitMinutes(Number.isFinite(parsedWait) && parsedWait >= 0 ? parsedWait : 0);

        if (incomingPlacedIds.length > 0) {
          markOrdersHighlighted(incomingPlacedIds);
        }

        await syncPaymentStatuses(data.orders, data.canteen_id || profile?.canteen_id || '');
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load live kitchen queue.'));
        setVerifiedPaymentsByOrderId({});
      } finally {
        setLoading(false);
      }
    },
    [markOrdersHighlighted, profile?.canteen_id, syncPaymentStatuses],
  );

  useEffect(() => {
    void refreshQueue();
  }, [refreshQueue]);

  useEffect(() => {
    const canteenId = profile?.canteen_id;
    if (isMockModeEnabled() || !canteenId) {
      return;
    }

    let channel: ReturnType<ReturnType<typeof getSupabaseClient>['channel']> | null = null;
    try {
      const supabase = getSupabaseClient();
      channel = supabase
        .channel(`kitchen-orders-${canteenId}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'orders',
            filter: `canteen_id=eq.${canteenId}`,
          },
          (payload) => {
            const nextRow = payload.new as { id?: string; status?: string } | undefined;
            if (
              payload.eventType === 'INSERT' &&
              nextRow?.id &&
              nextRow.status === 'PLACED'
            ) {
              markOrdersHighlighted([nextRow.id]);
            }
            void refreshQueue(true);
          },
        )
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'payment_intents',
            filter: `canteen_id=eq.${canteenId}`,
          },
          () => {
            void refreshQueue(true);
          },
        )
        .subscribe();
    } catch {
      // Fallback safely if realtime unavailable
    }

    return () => {
      paymentAbortRef.current?.abort();
      if (channel) {
        try {
          const supabase = getSupabaseClient();
          void supabase.removeChannel(channel);
        } catch {
          // Ignore cleanup errors
        }
      }
    };
  }, [profile?.canteen_id, markOrdersHighlighted, refreshQueue]);

  const applyOrderUpdate = useCallback((updated: KitchenOrderDto) => {
    setOrders((prev) => {
      const terminal: OrderStatus[] = ['COLLECTED', 'REJECTED', 'CANCELLED', 'NO_SHOW'];
      if (terminal.includes(updated.status) || !isOrderPaymentConfirmed(updated)) {
        return prev.filter((o) => o.id !== updated.id);
      }
      const exists = prev.some((o) => o.id === updated.id);
      if (!exists) return [updated, ...prev];
      return prev.map((o) => (o.id === updated.id ? updated : o));
    });
  }, []);

  const applyBatchStatus = useCallback((orderIds: string[], nextStatus: OrderStatus) => {
    const idSet = new Set(orderIds);
    setOrders((prev) =>
      prev.map((o) => (idSet.has(o.id) ? { ...o, status: nextStatus } : o)),
    );
  }, []);

  const removeOrderFromQueue = useCallback((orderId: string) => {
    setOrders((prev) => prev.filter((o) => o.id !== orderId));
  }, []);

  const activeCount = orders.filter(
    (o) =>
      o.status === 'PLACED' ||
      o.status === 'ACCEPTED' ||
      o.status === 'PREPARING' ||
      o.status === 'READY',
  ).length;

  return (
    <StaffQueueContext.Provider
      value={{
        orders,
        verifiedPaymentsByOrderId,
        canteenName,
        activeCount,
        estimatedWaitMinutes,
        loading,
        error,
        highlightedOrderIds,
        soundEnabled,
        setSoundEnabled,
        refreshQueue,
        applyOrderUpdate,
        applyBatchStatus,
        removeOrderFromQueue,
        markOrdersHighlighted,
      }}
    >
      {children}
    </StaffQueueContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useKitchenRealtime(): StaffQueueContextValue {
  const ctx = useContext(StaffQueueContext);
  if (!ctx) {
    throw new Error('useKitchenRealtime must be used within StaffQueueProvider');
  }
  return ctx;
}
