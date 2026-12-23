export const NO_SHOW_GRACE_MS = 2 * 60 * 60 * 1000;
export const SERVER_TAX_RATE = 0.08;

export interface ServerQuoteItemInput {
  id: string;
  quantity: number;
}

export interface ServerMenuLookupItem {
  id: string;
  name: string;
  price: number;
  available?: boolean;
}

export interface ServerPromoLookup {
  code: string;
  percentOff: number;
  minSubtotalNpr: number;
  maxDiscountNpr: number;
  active?: boolean;
}

export interface ServerOrderQuote {
  items: Array<{ id: string; name: string; quantity: number; unitPrice: number; lineTotal: number }>;
  subtotal: number;
  discountAmount: number;
  appliedPromoCode?: string;
  deliveryFee: number;
  tax: number;
  tipAmount: number;
  total: number;
  freeDeliveryApplied: boolean;
}

export interface ServerReservationEntry {
  bookingId: string;
  dateKey?: string;
  timeSlot?: string;
  tableIds?: unknown;
  requestStatus?: string;
  bookedForMs?: number;
  autoReleaseAtMs?: number;
  adminNote?: string;
}

export function clampNum(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

export function stripUnsafeKeys<T extends Record<string, unknown>>(obj: T): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (k === '__proto__' || k === 'constructor' || k === 'prototype') continue;
    clean[k] = v;
  }
  return clean;
}

export function computeServerOrderQuote(input: {
  items: ServerQuoteItemInput[];
  menuItems: ServerMenuLookupItem[];
  promoCodes: ServerPromoLookup[];
  fulfillmentType: 'delivery' | 'table' | 'room';
  promoCode?: string;
  tipAmount?: number;
  standardDeliveryFee?: number;
  freeDeliveryThreshold?: number;
}): { quote?: ServerOrderQuote; error?: string } {
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { error: 'Order must contain at least one item.' };
  }
  const menuById = new Map<string, ServerMenuLookupItem>();
  for (const dish of input.menuItems) {
    menuById.set(dish.id, dish);
  }

  const lines: ServerOrderQuote['items'] = [];
  let subtotal = 0;

  for (const entry of input.items.slice(0, 50)) {
    if (!entry || typeof entry.id !== 'string') continue;
    const dish = menuById.get(entry.id);
    if (!dish) {
      return { error: `Unknown menu item: ${entry.id}` };
    }
    if (dish.available === false) {
      return { error: `${dish.name} is currently sold out.` };
    }
    const qty = Math.round(clampNum(entry.quantity, 1, 50, 1));
    const unitPrice = Math.round(clampNum(dish.price, 0, 100000, 0));
    const lineTotal = unitPrice * qty;
    lines.push({
      id: dish.id,
      name: dish.name,
      quantity: qty,
      unitPrice,
      lineTotal,
    });
    subtotal += lineTotal;
  }

  if (lines.length === 0) {
    return { error: 'Order must contain at least one valid item.' };
  }

  let discountAmount = 0;
  let appliedPromoCode: string | undefined;
  const rawCode = typeof input.promoCode === 'string' ? input.promoCode.trim().toUpperCase() : '';
  if (rawCode) {
    const promo = input.promoCodes.find(
      (p) => p.code.toUpperCase() === rawCode && p.active !== false,
    );
    if (promo && subtotal >= promo.minSubtotalNpr) {
      discountAmount = Math.min(
        promo.maxDiscountNpr,
        Math.round((subtotal * promo.percentOff) / 100),
      );
      appliedPromoCode = promo.code.toUpperCase();
    }
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const stdFee = Math.round(clampNum(input.standardDeliveryFee, 0, 5000, 150));
  const freeThreshold = Math.round(clampNum(input.freeDeliveryThreshold, 0, 50000, 1500));
  const freeDeliveryApplied =
    input.fulfillmentType !== 'delivery' || discountedSubtotal >= freeThreshold;
  const deliveryFee = freeDeliveryApplied ? 0 : stdFee;
  const tax = Math.round(discountedSubtotal * SERVER_TAX_RATE);
  const tipAmount = Math.round(clampNum(input.tipAmount, 0, 50000, 0));
  const total = discountedSubtotal + deliveryFee + tax + tipAmount;

  return {
    quote: {
      items: lines,
      subtotal,
      discountAmount,
      ...(appliedPromoCode ? { appliedPromoCode } : {}),
      deliveryFee,
      tax,
      tipAmount,
      total,
      freeDeliveryApplied,
    },
  };
}

export function expireNoShowReservations<T extends ServerReservationEntry>(
  reservations: T[],
  nowMs: number,
): { updated: T[]; expiredIds: string[] } {
  const expiredIds: string[] = [];
  const updated = reservations.map((r) => {
    const status = r.requestStatus || 'request_sent';
    if (status !== 'request_sent' && status !== 'accepted') {
      return r;
    }
    const releaseAt =
      typeof r.autoReleaseAtMs === 'number' && Number.isFinite(r.autoReleaseAtMs)
        ? r.autoReleaseAtMs
        : typeof r.bookedForMs === 'number' && Number.isFinite(r.bookedForMs)
          ? r.bookedForMs + NO_SHOW_GRACE_MS
          : null;
    if (releaseAt !== null && nowMs >= releaseAt) {
      expiredIds.push(r.bookingId);
      return {
        ...r,
        requestStatus: 'no_show_released',
        adminNote: r.adminNote || 'Auto-released by server after 2-hour no-show grace window.',
      };
    }
    return r;
  });
  return { updated, expiredIds };
}

export function getBookedTableIdsForSlot(
  reservations: ServerReservationEntry[],
  dateKey: string,
  timeSlot: string,
): Array<{ tableId: string; status: string; autoReleaseAtMs?: number }> {
  const out: Array<{ tableId: string; status: string; autoReleaseAtMs?: number }> = [];
  const targetSlot = timeSlot.trim().toLowerCase();
  const seen = new Set<string>();

  for (const r of reservations) {
    const status = r.requestStatus || 'request_sent';
    if (status !== 'request_sent' && status !== 'accepted' && status !== 'seated') {
      continue;
    }
    if (dateKey && r.dateKey !== dateKey) continue;
    if (targetSlot && (r.timeSlot || '').trim().toLowerCase() !== targetSlot) continue;
    if (!Array.isArray(r.tableIds)) continue;
    for (const rawId of r.tableIds) {
      if (typeof rawId !== 'string') continue;
      const tableId = rawId.trim().toUpperCase();
      if (!tableId || seen.has(tableId)) continue;
      seen.add(tableId);
      const releaseAt =
        typeof r.autoReleaseAtMs === 'number' && Number.isFinite(r.autoReleaseAtMs)
          ? r.autoReleaseAtMs
          : typeof r.bookedForMs === 'number' && Number.isFinite(r.bookedForMs)
            ? r.bookedForMs + NO_SHOW_GRACE_MS
            : undefined;
      out.push({
        tableId,
        status,
        ...(releaseAt !== undefined ? { autoReleaseAtMs: releaseAt } : {}),
      });
    }
  }
  return out;
}
