import type { PillTone } from '../../components/ui';
import type { MenuItemDto, VegNonVeg } from '../../types/canteens';
import type { KitchenOrderDto } from '../../types/orders';

export const NO_SHOW_GRACE_MINUTES = 15;

export function formatInr(value: number | string | null | undefined): string {
  const num = Number(value);
  if (!Number.isFinite(num)) return '—';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);
}

export function resolveVegType(item: Pick<MenuItemDto, 'veg_non_veg' | 'is_veg'>): VegNonVeg {
  const raw = item.veg_non_veg?.toUpperCase();
  if (raw === 'NON_VEG' || raw === 'EGG' || raw === 'VEG') {
    return raw;
  }
  return item.is_veg === false ? 'NON_VEG' : 'VEG';
}

export function getVegLabel(vegType: VegNonVeg): string {
  if (vegType === 'NON_VEG') return 'Non-Veg';
  if (vegType === 'EGG') return 'Egg';
  return 'Veg';
}

export function getVegTone(vegType: VegNonVeg): PillTone {
  if (vegType === 'NON_VEG') return 'rose';
  if (vegType === 'EGG') return 'amber';
  return 'emerald';
}

export function getReadyElapsedMinutes(order: KitchenOrderDto, nowMs = Date.now()): number | null {
  if (!order.target_ready_by_time) return null;
  const readyMs = new Date(order.target_ready_by_time).getTime();
  if (Number.isNaN(readyMs)) return null;
  return Math.floor((nowMs - readyMs) / 60_000);
}

export function isOrderNoShowEligible(order: KitchenOrderDto, nowMs = Date.now()): boolean {
  if (order.status !== 'READY') return false;
  const readyMs = new Date(order.target_ready_by_time).getTime();
  if (Number.isNaN(readyMs)) return false;
  return nowMs > readyMs + NO_SHOW_GRACE_MINUTES * 60_000;
}
