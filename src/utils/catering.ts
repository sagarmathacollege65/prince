export type CateringPackageId = 'artisan' | 'signature' | 'grand';

export type CateringEventType =
  | 'Corporate / Office Lunch'
  | 'Wedding & Reception'
  | 'Birthday / Family Party'
  | 'Private Chef Hearth Night';

export type CateringRequestStatus =
  | 'pending'
  | 'quote_sent'
  | 'approved'
  | 'declined'
  | 'completed';

export interface CateringPackage {
  id: CateringPackageId;
  name: string;
  pricePerGuest: number;
  tagline: string;
  highlights: string[];
  popular?: boolean;
}

export interface CateringAddon {
  id: string;
  name: string;
  description: string;
  pricingMode: 'flat' | 'per-guest';
  price: number;
}

export interface CateringEstimate {
  guestCount: number;
  days: number;
  packageSubtotal: number;
  addonsTotal: number;
  perDaySubtotal: number;
  bulkDiscount: number;
  discountApplied: boolean;
  preTipTotal: number;
  tipAmount: number;
  total: number;
  perGuestEffective: number;
  perGuestPerDay: number;
}

export interface CateringInquiryRecord {
  inquiryId: string;
  eventType: CateringEventType;
  guestCount: number;
  days: number;
  endDate?: string;
  packageId: CateringPackageId;
  packageName: string;
  addonNames: string[];
  eventDate: string;
  venue: string;
  contactName: string;
  contactInfo: string;
  notes: string;
  tipAmount?: number;
  estimate: CateringEstimate;
  createdAt: string;
  status?: CateringRequestStatus;
  adminNote?: string;
}

export interface CateringValidationErrors {
  eventDate?: string;
  venue?: string;
  contactName?: string;
  contactInfo?: string;
}

export const MIN_CATERING_DAYS = 1;
export const MAX_CATERING_DAYS = 7;
export const CATERING_QUICK_DAYS = [1, 2, 3, 5, 7] as const;
export const CATERING_TIP_PRESETS = [0, 5, 10, 15] as const;

export const CATERING_EVENT_TYPES: CateringEventType[] = [
  'Corporate / Office Lunch',
  'Wedding & Reception',
  'Birthday / Family Party',
  'Private Chef Hearth Night',
];

export const CATERING_PACKAGES: CateringPackage[] = [
  {
    id: 'artisan',
    name: 'Artisan Wood-Fired & Mo:Mo Spread',
    pricePerGuest: 1800,
    tagline: 'Crisp sourdough platters, live mo:mo steamers & Nepali starters for studio lunches.',
    highlights: [
      'Wood-fired Diavola & Margherita sourdough pies',
      'Steamed Jhol Mo:Mo & Crunchy Wai Wai Sadeko bar',
      'Heirloom burrata & charred sourdough grazing boards',
    ],
  },
  {
    id: 'signature',
    name: 'Saffron & Himalayan Signature Feast',
    pricePerGuest: 2800,
    tagline: 'Our most-booked plated or buffet celebration menu.',
    popular: true,
    highlights: [
      'Full Nepali street starter boards & wood-fired flatbreads',
      'Golden Saffron Scallop Risotto, Charcoal Sekuwa & Lamb Chops',
      'Espresso Mascarpone Tiramisu dessert bar',
    ],
  },
  {
    id: 'grand',
    name: 'Grand Celebration & Live Hearth',
    pricePerGuest: 4200,
    tagline: 'Five-course white-glove event dining with live hearth & sekuwa chefs.',
    highlights: [
      'Dedicated live wood-fired hearth & charcoal sekuwa chef team on-site',
      'Custom 5-course menu with Thakali & allergen-safe stations',
      'Espresso cold brew, zero-proof botanicals & full service',
    ],
  },
];

export const CATERING_ADDONS: CateringAddon[] = [
  {
    id: 'live-chef',
    name: 'Live Wood-Fired & Mo:Mo Chef Station',
    description: 'Two hearth chefs stretching dough & steaming mo:mo live at your venue',
    pricingMode: 'flat',
    price: 18000,
  },
  {
    id: 'servers-setup',
    name: 'Dedicated Servers & Full Setup',
    description: 'Chafing stones, linen platters, setup & teardown crew',
    pricingMode: 'flat',
    price: 12000,
  },
  {
    id: 'veg-grazing',
    name: 'Allergen-Safe Veg Grazing Table',
    description: 'Separate preparation & labeled vegetarian mezze & laphing spread',
    pricingMode: 'flat',
    price: 7500,
  },
  {
    id: 'mocktail-bar',
    name: 'Cold Brew & Botanical Mocktail Bar',
    description: 'Chilled single-origin cold brew & saffron citrus spritzes',
    pricingMode: 'per-guest',
    price: 450,
  },
];

export const BULK_DISCOUNT_MIN_GUESTS = 50;
export const BULK_DISCOUNT_RATE = 0.1;

export function clampCateringDays(days: number | undefined): number {
  if (typeof days !== 'number' || !Number.isFinite(days)) return MIN_CATERING_DAYS;
  return Math.min(MAX_CATERING_DAYS, Math.max(MIN_CATERING_DAYS, Math.round(days)));
}

export function computeCateringEndDate(startDateIso: string, days: number): string {
  const safeDays = clampCateringDays(days);
  if (!startDateIso || safeDays <= 1) return startDateIso;
  const parts = startDateIso.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return startDateIso;
  }
  const date = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
  date.setUTCDate(date.getUTCDate() + (safeDays - 1));
  return date.toISOString().slice(0, 10);
}

export function computeCateringEstimate(input: {
  guestCount: number;
  days?: number;
  packageId: CateringPackageId;
  addonIds: string[];
  tipPercent?: number;
  customTipAmount?: number;
}): CateringEstimate {
  const guests = Math.min(150, Math.max(12, Math.round(input.guestCount)));
  const days = clampCateringDays(input.days);
  const pkg =
    CATERING_PACKAGES.find((item) => item.id === input.packageId) ??
    CATERING_PACKAGES[0];

  const singleDayPackage = guests * pkg.pricePerGuest;

  let singleDayAddons = 0;
  for (const addonId of input.addonIds) {
    const addon = CATERING_ADDONS.find((item) => item.id === addonId);
    if (!addon) continue;
    singleDayAddons += addon.pricingMode === 'per-guest' ? addon.price * guests : addon.price;
  }

  const perDaySubtotal = Math.round((singleDayPackage + singleDayAddons) * 100) / 100;
  const packageSubtotal = Math.round(singleDayPackage * days * 100) / 100;
  const addonsTotal = Math.round(singleDayAddons * days * 100) / 100;

  const gross = packageSubtotal + addonsTotal;
  const discountApplied = guests >= BULK_DISCOUNT_MIN_GUESTS;
  const bulkDiscount = discountApplied
    ? Math.round(gross * BULK_DISCOUNT_RATE * 100) / 100
    : 0;
  const preTipTotal = Math.round((gross - bulkDiscount) * 100) / 100;

  let tipAmount = 0;
  if (typeof input.customTipAmount === 'number' && Number.isFinite(input.customTipAmount)) {
    tipAmount = Math.max(0, Math.round(input.customTipAmount));
  } else if (typeof input.tipPercent === 'number' && Number.isFinite(input.tipPercent) && input.tipPercent > 0) {
    tipAmount = Math.round(preTipTotal * (input.tipPercent / 100));
  }

  const total = Math.round((preTipTotal + tipAmount) * 100) / 100;
  const perGuestEffective = Math.round((total / guests) * 100) / 100;
  const perGuestPerDay = Math.round((total / (guests * days)) * 100) / 100;

  return {
    guestCount: guests,
    days,
    packageSubtotal,
    addonsTotal,
    perDaySubtotal,
    bulkDiscount,
    discountApplied,
    preTipTotal,
    tipAmount,
    total,
    perGuestEffective,
    perGuestPerDay,
  };
}

export function validateCateringInput(input: {
  eventDate: string;
  venue: string;
  contactName: string;
  contactInfo: string;
}): { valid: boolean; errors: CateringValidationErrors } {
  const errors: CateringValidationErrors = {};

  if (!input.eventDate.trim()) {
    errors.eventDate = 'Please choose your target event date.';
  }
  if (input.venue.trim().length < 4) {
    errors.venue = 'Please enter your venue, office, or neighborhood.';
  }
  if (input.contactName.trim().length < 2) {
    errors.contactName = 'Please enter your name.';
  }
  if (input.contactInfo.trim().length < 6) {
    errors.contactInfo = 'Please provide a phone number or email address.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateCateringId(seed: number = Date.now()): string {
  return `CAT-${String(seed % 10000).padStart(4, '0')}`;
}
