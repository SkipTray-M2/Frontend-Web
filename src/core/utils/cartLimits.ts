import { getErrorMessage, getMaxItemsExceededLimit, isMaxItemsExceededError } from '../api/errors';

export interface CartLineItem {
  id: string;
  quantity: number;
}

export type MaxItemsValidationResult =
  | { valid: true; value: number }
  | { valid: false; error: string };

const POSITIVE_WHOLE_NUMBER_REGEX = /^[1-9]\d*$/;
const CART_STORAGE_PREFIX = 'skiptray_cart_v1';

/**
 * Validates that Maximum Items Per Order is strictly a positive whole number (> 0),
 * rejecting empty strings, zero, negative numbers, decimals (including "3.0"), and non-digits.
 */
export function validateMaxItemsPerOrder(
  raw: string | number | null | undefined,
): MaxItemsValidationResult {
  if (raw === null || raw === undefined) {
    return { valid: false, error: 'Maximum Items Per Order is required.' };
  }

  if (typeof raw === 'number') {
    if (!Number.isInteger(raw) || raw < 1) {
      return {
        valid: false,
        error: 'Maximum Items Per Order must be a positive whole number greater than zero.',
      };
    }
    return { valid: true, value: raw };
  }

  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, error: 'Maximum Items Per Order is required.' };
  }
  if (trimmed.startsWith('-')) {
    return {
      valid: false,
      error: 'Maximum Items Per Order must be a positive whole number greater than zero.',
    };
  }
  if (trimmed.includes('.')) {
    return {
      valid: false,
      error: 'Maximum Items Per Order must be a whole number without decimals.',
    };
  }
  if (!/^\d+$/.test(trimmed)) {
    return {
      valid: false,
      error: 'Enter a valid positive whole number greater than zero.',
    };
  }
  if (!POSITIVE_WHOLE_NUMBER_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: 'Maximum Items Per Order must be greater than zero.',
    };
  }

  const parsed = Number(trimmed);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    return {
      valid: false,
      error: 'Maximum Items Per Order must be a valid positive whole number.',
    };
  }

  return { valid: true, value: parsed };
}

/**
 * Sums individual item quantities across all cart products (not unique product count).
 */
export function getCartTotalQuantity(items: readonly CartLineItem[]): number {
  let total = 0;
  for (const item of items) {
    if (Number.isInteger(item.quantity) && item.quantity > 0) {
      total += item.quantity;
    }
  }
  return total;
}

export interface CartUpdateLimitCheckParams {
  items: readonly CartLineItem[];
  itemId: string;
  nextQuantity: number;
  maxItemsPerOrder: number | null | undefined;
  canteenId?: string | null;
  cartCanteenId?: string | null;
}

export interface CartUpdateLimitCheckResult {
  allowed: boolean;
  totalQuantityAfter: number;
  reason?: string;
}

/**
 * Enforces a canteen's max_items_per_order during cart quantity changes.
 * Decreasing or removing items is always allowed even if the cart exceeded the limit.
 */
export function canUpdateCartItemQuantity({
  items,
  itemId,
  nextQuantity,
  maxItemsPerOrder,
  canteenId,
  cartCanteenId,
}: CartUpdateLimitCheckParams): CartUpdateLimitCheckResult {
  const existing = items.find((item) => item.id === itemId);
  const currentQty = existing && existing.quantity > 0 ? existing.quantity : 0;
  const clampedNext = Number.isInteger(nextQuantity) && nextQuantity > 0 ? nextQuantity : 0;

  const currentTotal = getCartTotalQuantity(items);
  const totalQuantityAfter = currentTotal - currentQty + clampedNext;

  // Always allow decreasing quantities or removing items.
  if (clampedNext <= currentQty) {
    return { allowed: true, totalQuantityAfter };
  }

  // Prevent cross-canteen limit mismatch when canteen IDs are supplied.
  if (canteenId && cartCanteenId && canteenId !== cartCanteenId) {
    return {
      allowed: false,
      totalQuantityAfter: currentTotal,
      reason: 'Your cart belongs to a different canteen. Clear the cart before adding items here.',
    };
  }

  if (
    typeof maxItemsPerOrder === 'number' &&
    Number.isInteger(maxItemsPerOrder) &&
    maxItemsPerOrder > 0 &&
    totalQuantityAfter > maxItemsPerOrder
  ) {
    return {
      allowed: false,
      totalQuantityAfter: currentTotal,
      reason: `You can order up to ${maxItemsPerOrder} item${maxItemsPerOrder === 1 ? '' : 's'} per order from this canteen.`,
    };
  }

  return { allowed: true, totalQuantityAfter };
}

export interface CheckoutLimitValidationParams {
  items: readonly CartLineItem[];
  canteenId: string | null | undefined;
  cartCanteenId?: string | null;
  maxItemsPerOrder: number | null | undefined;
}

export type CheckoutLimitValidationResult =
  | { valid: true; totalQuantity: number }
  | { valid: false; totalQuantity: number; error: string };

/**
 * Revalidates total cart quantity against the selected canteen's max_items_per_order
 * immediately before order submission.
 */
export function validateCartCheckout({
  items,
  canteenId,
  cartCanteenId,
  maxItemsPerOrder,
}: CheckoutLimitValidationParams): CheckoutLimitValidationResult {
  const totalQuantity = getCartTotalQuantity(items);

  if (!canteenId) {
    return {
      valid: false,
      totalQuantity,
      error: 'Select a valid canteen before placing your order.',
    };
  }

  if (cartCanteenId && cartCanteenId !== canteenId) {
    return {
      valid: false,
      totalQuantity,
      error: 'Cart items belong to another canteen. Please review your cart before checkout.',
    };
  }

  if (totalQuantity <= 0) {
    return {
      valid: false,
      totalQuantity: 0,
      error: 'Your cart is empty. Add at least one item before checking out.',
    };
  }

  if (
    typeof maxItemsPerOrder === 'number' &&
    Number.isInteger(maxItemsPerOrder) &&
    maxItemsPerOrder > 0 &&
    totalQuantity > maxItemsPerOrder
  ) {
    return {
      valid: false,
      totalQuantity,
      error: `Your order has ${totalQuantity} items, which exceeds this canteen's limit of ${maxItemsPerOrder} item${maxItemsPerOrder === 1 ? '' : 's'} per order. Please reduce your cart quantity and try again.`,
    };
  }

  return { valid: true, totalQuantity };
}

/**
 * Returns a safe, customer-friendly message for 400 MAX_ITEMS_EXCEEDED responses
 * without exposing raw backend error strings.
 */
export function formatMaxItemsCheckoutError(error: unknown): string {
  if (isMaxItemsExceededError(error)) {
    const allowedLimit = getMaxItemsExceededLimit(error);
    if (allowedLimit) {
      return `Your order exceeds the maximum allowed ${allowedLimit} item${allowedLimit === 1 ? '' : 's'} per order. Please reduce your cart quantity and try again.`;
    }
    return 'Your order exceeds the maximum allowed items per order. Please reduce your cart quantity and try again.';
  }
  return getErrorMessage(error, 'Unable to place your order. Please try again.');
}

function getScopedCartStorageKey(canteenId: string): string {
  return `${CART_STORAGE_PREFIX}:${canteenId}`;
}

export function readScopedCartItems(canteenId: string): CartLineItem[] {
  if (typeof window === 'undefined' || !canteenId) return [];
  try {
    const raw = window.localStorage.getItem(getScopedCartStorageKey(canteenId));
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is CartLineItem =>
        Boolean(entry) &&
        typeof entry === 'object' &&
        typeof (entry as CartLineItem).id === 'string' &&
        Number.isInteger((entry as CartLineItem).quantity) &&
        (entry as CartLineItem).quantity > 0,
    );
  } catch {
    return [];
  }
}

export function writeScopedCartItems(canteenId: string, items: readonly CartLineItem[]): void {
  if (typeof window === 'undefined' || !canteenId) return;
  try {
    const validItems = items.filter((item) => Number.isInteger(item.quantity) && item.quantity > 0);
    window.localStorage.setItem(getScopedCartStorageKey(canteenId), JSON.stringify(validItems));
  } catch {
    // Ignore storage quota or private browsing write failures.
  }
}
