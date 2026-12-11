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
import { getErrorMessage } from '../../../core/api';
import { useAuth } from '../../../core/auth';
import { isMockModeEnabled } from '../../../core/config/env';
import { getSupabaseClient } from '../../../core/supabase/client';
import type { OrderStatus } from '../../../types/enums';
import type { KitchenOrderDto } from '../../../types/orders';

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

interface StaffQueueContextValue {
  orders: KitchenOrderDto[];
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
  const [canteenName, setCanteenName] = useState('Assigned Canteen');
  const [estimatedWaitMinutes, setEstimatedWaitMinutes] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [highlightedOrderIds, setHighlightedOrderIds] = useState<Set<string>>(() => new Set());
  const [soundEnabled, setSoundEnabled] = useState(true);

  const knownOrderIdsRef = useRef<Set<string>>(new Set());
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
      } catch (err) {
        setError(getErrorMessage(err, 'Failed to load live kitchen queue.'));
      } finally {
        setLoading(false);
      }
    },
    [markOrdersHighlighted],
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
        .subscribe();
    } catch {
      // Fallback safely if realtime unavailable
    }

    return () => {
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
