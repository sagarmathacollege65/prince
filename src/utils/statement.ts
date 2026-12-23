import type { CateringInquiryRecord } from './catering';
import type { CompletedOrderReceipt, PaymentMethodId } from './checkout';
import { formatNpr, formatUsd } from './currency';
import { getZoneMeta, getZonesForTableIds, type TableReservationRecord } from './reservations';

export type StatementFilterType = 'all' | 'order' | 'reservation' | 'catering';
export type StatementPaymentFilter = 'all' | PaymentMethodId;

export interface UnifiedStatementEntry {
  id: string;
  refCode: string;
  kind: 'order' | 'reservation' | 'catering';
  title: string;
  subtitle: string;
  dateTimeLabel: string;
  amount: number;
  amountLabel: string;
  paymentMethod?: PaymentMethodId;
  paymentLabel: string;
  statusLabel: string;
  statusTone: 'paid' | 'pending' | 'confirmed';
  itemSummary: string;
  thumbnailUrl?: string;
  orderReceipt?: CompletedOrderReceipt;
  reservationRecord?: TableReservationRecord;
  cateringRecord?: CateringInquiryRecord;
}

export interface StatementSummaryStats {
  totalFoodSpent: number;
  totalDishesPurchased: number;
  foodOrderCount: number;
  reservationCount: number;
  cateringCount: number;
  totalEntries: number;
  topPaymentMethodLabel: string;
  paymentBreakdown: Array<{
    method: PaymentMethodId;
    label: string;
    count: number;
    amount: number;
  }>;
}

const PAYMENT_METHOD_SHORT_LABELS: Record<PaymentMethodId, string> = {
  esewa: 'eSewa',
  khalti: 'Khalti',
  fonepay: 'Fonepay QR',
  card: 'Card',
  cash: 'Cash / Table Bill',
};

/**
 * Deterministic initial sample orders so guests can immediately inspect how the
 * itemized purchase & payment statement works before placing new live orders.
 */
export const SEED_ORDER_HISTORY: CompletedOrderReceipt[] = [
  {
    orderId: 'SH-4812',
    placedAt: 'Yesterday · 7:40 PM',
    items: [
      {
        id: 'nepali-jhol-momo',
        name: 'Steamed & Jhol Mo:Mo',
        quantity: 2,
        unitPrice: 320,
      },
      {
        id: 'tibetan-spicy-laphing',
        name: 'Spicy Cold Tibetan Laphing',
        quantity: 1,
        unitPrice: 240,
      },
      {
        id: 'wai-wai-sadeko',
        name: 'Crunchy Wai Wai Sadeko',
        quantity: 1,
        unitPrice: 195,
      },
    ],
    fulfillmentType: 'delivery',
    fulfillmentLabel: 'Food Delivery · Lazimpat Ward 2, Kathmandu',
    paymentMethod: 'esewa',
    paymentLabel: 'eSewa Digital Wallet',
    paidCurrency: 'NPR',
    totals: {
      subtotal: 1075,
      deliveryFee: 150,
      tax: 86,
      tipAmount: 0,
      total: 1311,
      freeDeliveryApplied: false,
    },
    specialNote: 'Extra jhol achar & lime wedge on the side',
  },
  {
    orderId: 'SH-4795',
    placedAt: 'Dec 15 · 8:15 PM',
    items: [
      {
        id: 'calabrian-diavola-pizza',
        name: 'Calabrian Chili & Hot Honey Diavola',
        quantity: 1,
        unitPrice: 1850,
      },
      {
        id: 'royal-thakali-khana',
        name: 'Royal Thakali Khana Set',
        quantity: 1,
        unitPrice: 690,
      },
    ],
    fulfillmentType: 'table',
    fulfillmentLabel: 'Dine-In · Table P2 (Poolside Deck)',
    paymentMethod: 'khalti',
    paymentLabel: 'Khalti Wallet',
    paidCurrency: 'NPR',
    totals: {
      subtotal: 2540,
      deliveryFee: 0,
      tax: 203.2,
      tipAmount: 250,
      total: 2993.2,
      freeDeliveryApplied: false,
    },
    specialNote: 'Serve pizza hot with extra chili flakes',
  },
];

export function buildStatementEntries(
  orders: CompletedOrderReceipt[],
  reservations: TableReservationRecord[],
  cateringInquiries: CateringInquiryRecord[],
  dishImageMap: Record<string, string>,
): UnifiedStatementEntry[] {
  const orderEntries: UnifiedStatementEntry[] = orders.map((receipt) => {
    const totalQty = receipt.items.reduce((sum, item) => sum + item.quantity, 0);
    const firstDish = receipt.items[0];
    const itemSummary = receipt.items
      .map((item) => `${item.quantity}× ${item.name}`)
      .join(', ');
    const isInstantPaid = receipt.paymentMethod !== 'cash';
    const funPayerSuffix = receipt.funPayerName
      ? ` · Wheel Pick: ${receipt.funPayerName}`
      : '';
    const promoSuffix = receipt.promoCode ? ` · Gift: ${receipt.promoCode}` : '';
    const freeRewardSuffix = receipt.complimentaryReward
      ? ` · Free Table Reward: ${receipt.complimentaryReward.pizzaName} + ${receipt.complimentaryReward.drinkNames.join(' & ')} (Rs. 0)`
      : '';
    const fullItemSummary = receipt.complimentaryReward
      ? `${itemSummary} + FREE ${receipt.complimentaryReward.pizzaName} & ${receipt.complimentaryReward.drinkNames.join(', ')} (Rs. 0)`
      : itemSummary;

    const orderStatus = receipt.orderStatus;
    let statusLabel = isInstantPaid ? 'Paid' : 'Pay on Arrival';
    let statusTone: 'paid' | 'pending' | 'confirmed' = isInstantPaid ? 'paid' : 'pending';
    if (orderStatus === 'accepted') {
      statusLabel = 'Accepted by Kitchen';
      statusTone = 'confirmed';
    } else if (orderStatus === 'preparing') {
      statusLabel = 'Preparing';
      statusTone = 'confirmed';
    } else if (orderStatus === 'ready') {
      statusLabel = 'Ready / On the Way';
      statusTone = 'paid';
    } else if (orderStatus === 'completed') {
      statusLabel = 'Completed';
      statusTone = 'paid';
    } else if (orderStatus === 'cancelled') {
      statusLabel = 'Cancelled';
      statusTone = 'pending';
    }

    return {
      id: `order-${receipt.orderId}-${receipt.placedAt}`,
      refCode: `#${receipt.orderId}`,
      kind: 'order',
      title:
        receipt.items.length === 1 && firstDish
          ? `${firstDish.quantity}× ${firstDish.name}`
          : `${totalQty} Dishes · ${firstDish ? firstDish.name : 'Hearth Order'}`,
      subtitle: `${receipt.fulfillmentLabel}${funPayerSuffix}${promoSuffix}${freeRewardSuffix}`,
      dateTimeLabel: receipt.placedAt,
      amount: receipt.totals.total,
      amountLabel:
        receipt.paidCurrency === 'USD' && typeof receipt.paidUsdTotal === 'number'
          ? `${formatNpr(receipt.totals.total)} (${formatUsd(receipt.paidUsdTotal)})`
          : formatNpr(receipt.totals.total),
      paymentMethod: receipt.paymentMethod,
      paymentLabel: receipt.paymentLabel,
      statusLabel,
      statusTone,
      itemSummary: fullItemSummary,
      thumbnailUrl: firstDish ? dishImageMap[firstDish.id] : undefined,
      orderReceipt: receipt,
    };
  });

  const reservationEntries: UnifiedStatementEntry[] = reservations.map((res) => {
    const resolvedZones = getZonesForTableIds(res.tableIds);
    const primaryMeta = res.primaryZone
      ? getZoneMeta(res.primaryZone)
      : resolvedZones[0] ?? getZoneMeta('pool');
    const locationText =
      res.zoneNames && res.zoneNames.length > 0
        ? res.zoneNames.join(' & ')
        : resolvedZones.length > 0
          ? resolvedZones.map((z) => z.name).join(' & ')
          : primaryMeta.name;
    const fee = typeof res.bookingFee === 'number' ? res.bookingFee : 0;
    const isPaidDeposit = fee > 0;
    const durationPart = res.durationLabel ? ` · ${res.durationLabel}` : '';
    const funPayerPart = res.funPayerName ? ` · Wheel Pick: ${res.funPayerName}` : '';

    let resStatusLabel = isPaidDeposit ? 'Request Sent · Paid' : 'Confirmed Seat';
    let resStatusTone: 'paid' | 'pending' | 'confirmed' = isPaidDeposit ? 'paid' : 'confirmed';
    if (res.requestStatus === 'accepted') {
      resStatusLabel = 'Accepted by Host';
      resStatusTone = 'paid';
    } else if (res.requestStatus === 'seated') {
      resStatusLabel = 'Seated';
      resStatusTone = 'paid';
    } else if (res.requestStatus === 'completed') {
      resStatusLabel = 'Completed';
      resStatusTone = 'confirmed';
    } else if (res.requestStatus === 'declined') {
      resStatusLabel = 'Declined';
      resStatusTone = 'pending';
    } else if (res.requestStatus === 'no_show_released') {
      resStatusLabel = 'Auto-Released (2h No-Show)';
      resStatusTone = 'pending';
    }

    return {
      id: `res-${res.bookingId}`,
      refCode: `#${res.bookingId}`,
      kind: 'reservation',
      title: `Tables ${res.tableIds.join(', ')} · ${locationText}`,
      subtitle: `${res.dateLabel} at ${res.timeSlot}${durationPart} · ${res.partySize} guests (${res.occasion})${funPayerPart}`,
      dateTimeLabel: `Requested ${res.createdAt}`,
      amount: fee,
      amountLabel: isPaidDeposit
        ? res.paidCurrency === 'USD' && typeof res.paidUsdTotal === 'number'
          ? `${formatNpr(fee)} (${formatUsd(res.paidUsdTotal)})`
          : formatNpr(fee)
        : 'Free Hold',
      paymentMethod: res.paymentMethod,
      paymentLabel: res.paymentLabel || (isPaidDeposit ? 'Digital Deposit' : 'No Deposit Required'),
      statusLabel: resStatusLabel,
      statusTone: resStatusTone,
      itemSummary: `${res.totalSeats} seats requested for ${res.guestName}`,
      thumbnailUrl: primaryMeta.image,
      reservationRecord: res,
    };
  });

  const cateringEntries: UnifiedStatementEntry[] = cateringInquiries.map((inq) => {
    const bookedDays = inq.days ?? inq.estimate.days ?? 1;
    const dayLabel = bookedDays === 1 ? '1 Day' : `${bookedDays} Days`;
    const dateSpan =
      bookedDays > 1 && inq.endDate ? `${inq.eventDate} → ${inq.endDate}` : inq.eventDate;
    const tipVal = inq.tipAmount ?? inq.estimate.tipAmount ?? 0;
    const tipSuffix = tipVal > 0 ? ` · Staff Tip ${formatNpr(tipVal)}` : '';

    let catStatusLabel = 'Proposal Sent';
    let catStatusTone: 'paid' | 'pending' | 'confirmed' = 'pending';
    if (inq.status === 'quote_sent') {
      catStatusLabel = 'Quote Sent';
      catStatusTone = 'confirmed';
    } else if (inq.status === 'approved') {
      catStatusLabel = 'Approved';
      catStatusTone = 'paid';
    } else if (inq.status === 'completed') {
      catStatusLabel = 'Completed';
      catStatusTone = 'paid';
    } else if (inq.status === 'declined') {
      catStatusLabel = 'Declined';
      catStatusTone = 'pending';
    }

    return {
      id: `cat-${inq.inquiryId}`,
      refCode: `#${inq.inquiryId}`,
      kind: 'catering',
      title: `${inq.eventType} · ${inq.packageName}`,
      subtitle: `${dayLabel} (${dateSpan}) · ${inq.guestCount} guests at ${inq.venue}`,
      dateTimeLabel: `Sent ${inq.createdAt}`,
      amount: inq.estimate.total,
      amountLabel: `${formatNpr(inq.estimate.total)} est.`,
      paymentLabel: 'Event Invoice (50% on approval)',
      statusLabel: catStatusLabel,
      statusTone: catStatusTone,
      itemSummary:
        inq.addonNames.length > 0
          ? `${dayLabel} · ${inq.packageName} · Add-ons: ${inq.addonNames.join(', ')}${tipSuffix}`
          : `${dayLabel} · ${inq.packageName} · ${inq.guestCount} guests${tipSuffix}`,
      cateringRecord: inq,
    };
  });

  return [...orderEntries, ...reservationEntries, ...cateringEntries];
}

export function computeStatementSummary(
  orders: CompletedOrderReceipt[],
  reservations: TableReservationRecord[],
  cateringInquiries: CateringInquiryRecord[],
): StatementSummaryStats {
  const foodSpent = orders.reduce((sum, order) => sum + order.totals.total, 0);
  const bookingDeposits = reservations.reduce(
    (sum, res) => sum + (typeof res.bookingFee === 'number' ? res.bookingFee : 0),
    0,
  );
  const totalFoodSpent = Math.round((foodSpent + bookingDeposits) * 100) / 100;

  const totalDishesPurchased = orders.reduce(
    (sum, order) => sum + order.items.reduce((itemSum, item) => itemSum + item.quantity, 0),
    0,
  );

  const methodTotals = new Map<PaymentMethodId, { count: number; amount: number }>();
  for (const order of orders) {
    const existing = methodTotals.get(order.paymentMethod) ?? { count: 0, amount: 0 };
    methodTotals.set(order.paymentMethod, {
      count: existing.count + 1,
      amount: Math.round((existing.amount + order.totals.total) * 100) / 100,
    });
  }
  for (const res of reservations) {
    const fee = typeof res.bookingFee === 'number' ? res.bookingFee : 0;
    if (fee > 0 && res.paymentMethod) {
      const existing = methodTotals.get(res.paymentMethod) ?? { count: 0, amount: 0 };
      methodTotals.set(res.paymentMethod, {
        count: existing.count + 1,
        amount: Math.round((existing.amount + fee) * 100) / 100,
      });
    }
  }

  const paymentBreakdown = Array.from(methodTotals.entries())
    .map(([method, stats]) => ({
      method,
      label: PAYMENT_METHOD_SHORT_LABELS[method],
      count: stats.count,
      amount: stats.amount,
    }))
    .sort((a, b) => b.amount - a.amount);

  const topPaymentMethodLabel =
    paymentBreakdown.length > 0
      ? paymentBreakdown
          .slice(0, 2)
          .map((item) => item.label)
          .join(' · ')
      : 'None yet';

  return {
    totalFoodSpent,
    totalDishesPurchased,
    foodOrderCount: orders.length,
    reservationCount: reservations.length,
    cateringCount: cateringInquiries.length,
    totalEntries: orders.length + reservations.length + cateringInquiries.length,
    topPaymentMethodLabel,
    paymentBreakdown,
  };
}

export function filterStatementEntries(
  entries: UnifiedStatementEntry[],
  filters: {
    typeFilter: StatementFilterType;
    paymentFilter: StatementPaymentFilter;
    query: string;
  },
): UnifiedStatementEntry[] {
  const normalizedQuery = filters.query.trim().toLowerCase();

  return entries.filter((entry) => {
    if (filters.typeFilter !== 'all' && entry.kind !== filters.typeFilter) {
      return false;
    }

    if (filters.paymentFilter !== 'all') {
      if (entry.paymentMethod !== filters.paymentFilter) {
        return false;
      }
    }

    if (normalizedQuery.length > 0) {
      const haystack = [
        entry.refCode,
        entry.title,
        entry.subtitle,
        entry.itemSummary,
        entry.paymentLabel,
        entry.statusLabel,
      ]
        .join(' ')
        .toLowerCase();
      if (!haystack.includes(normalizedQuery)) {
        return false;
      }
    }

    return true;
  });
}

function escapeCsvCell(value: string): string {
  const needsQuotes = /[",\n]/.test(value);
  const safe = value.replace(/"/g, '""');
  return needsQuotes ? `"${safe}"` : safe;
}

export function formatStatementCsv(entries: UnifiedStatementEntry[]): string {
  const header = ['Reference', 'Type', 'Date/Time', 'Description', 'Items/Details', 'Payment Method', 'Status', 'Amount'];
  const rows = entries.map((entry) => [
    entry.refCode,
    entry.kind.toUpperCase(),
    entry.dateTimeLabel,
    `${entry.title} (${entry.subtitle})`,
    entry.itemSummary,
    entry.paymentLabel,
    entry.statusLabel,
    entry.amount > 0 ? formatNpr(entry.amount) : entry.amountLabel,
  ]);

  return [header, ...rows]
    .map((cols) => cols.map(escapeCsvCell).join(','))
    .join('\n');
}
