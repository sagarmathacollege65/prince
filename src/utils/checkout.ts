import type { PaymentCurrency } from './currency';
import type { TableComplimentaryReward } from './tableTimer';

export type FulfillmentType = 'delivery' | 'table' | 'room';

export type DeliveryLocationMode = 'home' | 'outside';

export type PaymentMethodId = 'esewa' | 'khalti' | 'fonepay' | 'card' | 'cash';

export type TableVerificationMethod = 'qr' | 'pin';

export type OrderStatus =
  | 'new'
  | 'accepted'
  | 'preparing'
  | 'ready'
  | 'completed'
  | 'cancelled';

export interface LiveGoogleLocation {
  lat: number;
  lng: number;
  capturedAt: string;
  accuracyMeters?: number;
  source: 'gps' | 'map-pin';
}

export interface CheckoutFormInput {
  fulfillmentType: FulfillmentType;
  deliveryLocationMode?: DeliveryLocationMode;
  savedHomeLocation?: string;
  liveGoogleLocation?: LiveGoogleLocation | null;
  deliveryAddress: string;
  deliveryPhone: string;
  tableNumber: string;
  tableVerified?: boolean;
  tableVerificationMethod?: TableVerificationMethod;
  roomNumber: string;
  specialNote: string;
  paymentMethod: PaymentMethodId;
  walletNumber: string;
  cardholderName: string;
  cardLast4: string;
}

export interface CheckoutValidationErrors {
  deliveryAddress?: string;
  deliveryPhone?: string;
  liveGoogleLocation?: string;
  tableNumber?: string;
  tableVerification?: string;
  roomNumber?: string;
  walletNumber?: string;
  cardholderName?: string;
  cardLast4?: string;
}

export interface OrderTotals {
  subtotal: number;
  discountAmount?: number;
  deliveryFee: number;
  tax: number;
  tipAmount: number;
  total: number;
  freeDeliveryApplied: boolean;
}

export interface CompletedOrderItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  timerMinutes?: number;
}

export interface CompletedOrderReceipt {
  orderId: string;
  placedAt: string;
  items: CompletedOrderItem[];
  fulfillmentType: FulfillmentType;
  fulfillmentLabel: string;
  deliveryLocationMode?: DeliveryLocationMode;
  liveGoogleLocation?: LiveGoogleLocation | null;
  tableVerificationMethod?: TableVerificationMethod;
  paymentMethod: PaymentMethodId;
  paymentLabel: string;
  paidCurrency?: PaymentCurrency;
  exchangeRateNprPerUsd?: number;
  paidUsdTotal?: number;
  funPayerName?: string;
  funPayerCharacter?: string;
  promoCode?: string;
  complimentaryReward?: TableComplimentaryReward;
  totals: OrderTotals;
  specialNote: string;
  orderStatus?: OrderStatus;
  customerName?: string;
  customerPhone?: string;
}

export const FREE_DELIVERY_THRESHOLD = 1500;
export const STANDARD_DELIVERY_FEE = 150;
export const TAX_RATE = 0.08;
export const CHECKOUT_TIP_PRESETS = [0, 5, 10, 15] as const;

export const QUICK_TABLE_NUMBERS = [
  'BR2',
  'G1',
  'P2',
  'P4',
  'S1',
  'S3',
  'H2',
  'H4',
] as const;

export const QUICK_ROOM_NUMBERS = [
  '101',
  '204',
  '308',
  '402',
  'Suite 501',
] as const;

export function isUsingSavedHomeLocation(input: {
  fulfillmentType: FulfillmentType;
  deliveryLocationMode?: DeliveryLocationMode;
  savedHomeLocation?: string;
}): boolean {
  return (
    input.fulfillmentType === 'delivery' &&
    input.deliveryLocationMode === 'home' &&
    Boolean(input.savedHomeLocation && input.savedHomeLocation.trim().length >= 5)
  );
}

export function requiresLiveGoogleLocationForCod(input: {
  fulfillmentType: FulfillmentType;
  paymentMethod: PaymentMethodId;
  deliveryLocationMode?: DeliveryLocationMode;
  savedHomeLocation?: string;
}): boolean {
  if (input.fulfillmentType !== 'delivery' || input.paymentMethod !== 'cash') {
    return false;
  }
  return !isUsingSavedHomeLocation(input);
}

export function computeCheckoutTip(
  subtotal: number,
  mode: 'percent' | 'custom',
  tipPercent: number,
  customTipRaw: string,
): number {
  const safeSubtotal = Math.max(0, subtotal);
  if (safeSubtotal <= 0) return 0;
  if (mode === 'custom') {
    const parsed = Number(customTipRaw.replace(/[^\d.]/g, ''));
    if (!Number.isFinite(parsed) || parsed <= 0) return 0;
    return Math.min(50000, Math.round(parsed));
  }
  if (!Number.isFinite(tipPercent) || tipPercent <= 0) return 0;
  return Math.round(safeSubtotal * (tipPercent / 100));
}

export function computeOrderTotals(
  subtotal: number,
  fulfillmentType: FulfillmentType,
  tipAmount: number = 0,
  discountAmount: number = 0,
  overrides?: {
    deliveryFeeOverride?: number;
    freeDeliveryThresholdOverride?: number;
  },
): OrderTotals {
  const safeSubtotal = Math.max(0, Math.round(subtotal * 100) / 100);
  if (safeSubtotal === 0) {
    return {
      subtotal: 0,
      discountAmount: 0,
      deliveryFee: 0,
      tax: 0,
      tipAmount: 0,
      total: 0,
      freeDeliveryApplied: false,
    };
  }

  const safeDiscount =
    Number.isFinite(discountAmount) && discountAmount > 0
      ? Math.min(safeSubtotal, Math.round(discountAmount * 100) / 100)
      : 0;
  const discountedSubtotal = Math.max(0, Math.round((safeSubtotal - safeDiscount) * 100) / 100);

  const effectiveThreshold =
    typeof overrides?.freeDeliveryThresholdOverride === 'number' &&
    Number.isFinite(overrides.freeDeliveryThresholdOverride)
      ? Math.max(0, overrides.freeDeliveryThresholdOverride)
      : FREE_DELIVERY_THRESHOLD;
  const effectiveFee =
    typeof overrides?.deliveryFeeOverride === 'number' &&
    Number.isFinite(overrides.deliveryFeeOverride)
      ? Math.max(0, overrides.deliveryFeeOverride)
      : STANDARD_DELIVERY_FEE;

  const isDelivery = fulfillmentType === 'delivery';
  const freeDeliveryApplied = isDelivery && safeSubtotal >= effectiveThreshold;
  const deliveryFee = isDelivery && !freeDeliveryApplied ? effectiveFee : 0;
  const tax = Math.round(discountedSubtotal * TAX_RATE * 100) / 100;
  const safeTip =
    Number.isFinite(tipAmount) && tipAmount > 0 ? Math.round(tipAmount * 100) / 100 : 0;
  const total = Math.round((discountedSubtotal + deliveryFee + tax + safeTip) * 100) / 100;

  return {
    subtotal: safeSubtotal,
    discountAmount: safeDiscount,
    deliveryFee,
    tax,
    tipAmount: safeTip,
    total,
    freeDeliveryApplied,
  };
}

function countDigits(raw: string): number {
  return raw.replace(/\D/g, '').length;
}

export function validateCheckoutInput(input: CheckoutFormInput): {
  valid: boolean;
  errors: CheckoutValidationErrors;
} {
  const errors: CheckoutValidationErrors = {};

  if (input.fulfillmentType === 'delivery') {
    const usingSavedHome = isUsingSavedHomeLocation(input);

    if (!usingSavedHome && input.deliveryAddress.trim().length < 5) {
      errors.deliveryAddress =
        'Please enter your current delivery address or landmark (at least 5 characters).';
    }

    if (countDigits(input.deliveryPhone) < 7) {
      errors.deliveryPhone = 'Please enter a valid contact phone number.';
    }

    if (requiresLiveGoogleLocationForCod(input) && !input.liveGoogleLocation) {
      errors.liveGoogleLocation =
        'For Cash on Delivery security while outside home, please share your live Google Maps location.';
    }
  } else if (input.fulfillmentType === 'table') {
    if (input.tableNumber.trim().length < 1) {
      errors.tableNumber = 'Please select your table or scan its Table QR code.';
    }
    if (!input.tableVerified) {
      errors.tableVerification =
        'Please scan your table QR code or verify the 4-digit Table PIN before ordering to a table.';
    }
  } else if (input.fulfillmentType === 'room') {
    if (input.roomNumber.trim().length < 1) {
      errors.roomNumber = 'Please select or enter your room number.';
    }
  }

  if (input.paymentMethod === 'esewa' || input.paymentMethod === 'khalti') {
    const digits = input.walletNumber.replace(/\D/g, '');
    const provider = input.paymentMethod === 'esewa' ? 'eSewa' : 'Khalti';
    if (digits.length !== 10) {
      errors.walletNumber = `Enter a valid 10-digit ${provider} mobile number (e.g. 98XXXXXXXX).`;
    }
  } else if (input.paymentMethod === 'card') {
    if (input.cardholderName.trim().length < 2) {
      errors.cardholderName = 'Please enter the cardholder name.';
    }
    if (countDigits(input.cardLast4) < 4) {
      errors.cardLast4 = 'Please enter at least the last 4 digits of your card.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function formatFulfillmentSummary(
  input: Pick<
    CheckoutFormInput,
    | 'fulfillmentType'
    | 'deliveryLocationMode'
    | 'savedHomeLocation'
    | 'liveGoogleLocation'
    | 'deliveryAddress'
    | 'tableNumber'
    | 'roomNumber'
    | 'tableVerificationMethod'
  >,
): string {
  if (input.fulfillmentType === 'delivery') {
    if (isUsingSavedHomeLocation(input) && input.savedHomeLocation) {
      return `Food Delivery · ${input.savedHomeLocation.trim()} (Saved Home)`;
    }
    const baseAddress = input.deliveryAddress.trim();
    if (input.liveGoogleLocation) {
      return `Food Delivery · ${baseAddress} (Live Google Location Verified)`;
    }
    return `Food Delivery · ${baseAddress}`;
  }
  if (input.fulfillmentType === 'table') {
    const cleaned = input.tableNumber.trim();
    const hasPrefix = /^(table|t-|patio|hearth)/i.test(cleaned);
    const verifiedSuffix =
      input.tableVerificationMethod === 'qr'
        ? ' (QR Verified)'
        : input.tableVerificationMethod === 'pin'
          ? ' (PIN Verified)'
          : '';
    return `Dine-In · ${hasPrefix ? cleaned : `Table ${cleaned}`}${verifiedSuffix}`;
  }
  const cleaned = input.roomNumber.trim();
  const hasPrefix = /^(room|suite)/i.test(cleaned);
  return `Room Service · ${hasPrefix ? cleaned : `Room ${cleaned}`}`;
}

export function getPaymentDisplayLabel(
  method: PaymentMethodId,
  fulfillmentType: FulfillmentType,
): string {
  switch (method) {
    case 'esewa':
      return 'eSewa Digital Wallet';
    case 'khalti':
      return 'Khalti Wallet';
    case 'fonepay':
      return 'Fonepay QR';
    case 'card':
      return 'Credit / Debit Card';
    case 'cash':
      if (fulfillmentType === 'table') return 'Pay at Table (Cash / POS)';
      if (fulfillmentType === 'room') return 'Room Bill / Cash at Door';
      return 'Cash on Delivery';
  }
}

export function generateOrderId(seedTimestamp: number = Date.now()): string {
  const code = String(seedTimestamp % 10000).padStart(4, '0');
  return `SH-${code}`;
}
