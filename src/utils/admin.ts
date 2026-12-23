import type { DishCategory, DietaryTag, MenuItem } from '../data/restaurantData';
import type { CateringInquiryRecord, CateringRequestStatus } from './catering';
import type { CompletedOrderReceipt, OrderStatus } from './checkout';
import type { ReservationRequestStatus, TableReservationRecord } from './reservations';

export type KitchenOpenStatus = 'open' | 'busy' | 'closed';

export interface AdminPromoCode {
  code: string;
  title: string;
  description: string;
  percentOff: number;
  minSubtotalNpr: number;
  maxDiscountNpr: number;
  active: boolean;
}

export interface StoreSettings {
  kitchenStatus: KitchenOpenStatus;
  announcementBanner: string;
  showAnnouncement: boolean;
  standardDeliveryFee: number;
  freeDeliveryThreshold: number;
  baseDishTimerMinutes: number;
  snowDefaultEnabled: boolean;
  santaSoundDefaultEnabled: boolean;
  /** Increment/timestamp set by Admin to replay Santa flight & restore the dropped gift box for guests */
  giftDropTrigger?: number;
}

export interface AdminDishInput {
  name: string;
  category: DishCategory;
  dietaryTag: DietaryTag;
  price: number;
  prepTime: string;
  timerMinutes?: number;
  calories: string;
  description: string;
  chefNote: string;
  ingredientsText: string;
  keywordsText: string;
  image: string;
  available: boolean;
}

export interface AdminDishValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

export interface AdminKpiSummary {
  totalRevenueNpr: number;
  orderRevenueNpr: number;
  depositRevenueNpr: number;
  activeOrdersCount: number;
  completedOrdersCount: number;
  pendingReservationsCount: number;
  acceptedReservationsCount: number;
  pendingCateringCount: number;
  availableDishCount: number;
  soldOutDishCount: number;
  totalReviewsCount: number;
}

export const DEFAULT_STORE_SETTINGS: StoreSettings = {
  kitchenStatus: 'open',
  announcementBanner: 'Free doorstep delivery on orders above Rs. 1,500 · Use code SANTA10 for 10% off!',
  showAnnouncement: false,
  standardDeliveryFee: 150,
  freeDeliveryThreshold: 1500,
  baseDishTimerMinutes: 5,
  snowDefaultEnabled: true,
  santaSoundDefaultEnabled: true,
};

export const DEFAULT_PROMO_CODES: AdminPromoCode[] = [
  {
    code: 'SANTA10',
    title: "Santa's Hearth Gift",
    description: '10% off food orders of Rs. 400 or more (up to Rs. 500 off).',
    percentOff: 10,
    minSubtotalNpr: 400,
    maxDiscountNpr: 500,
    active: true,
  },
  {
    code: 'FEAST15',
    title: 'Weekend Family Feast',
    description: '15% off orders above Rs. 2,000 (up to Rs. 750 off).',
    percentOff: 15,
    minSubtotalNpr: 2000,
    maxDiscountNpr: 750,
    active: true,
  },
];

export const VERIFIED_DISH_IMAGE_GALLERY: Array<{ label: string; src: string }> = [
  { label: 'Jhol Mo:Mo Bowl', src: './src/assets/images/nepali_jhol_momo_1797566039666.jpg' },
  { label: 'Street Chowmein', src: './src/assets/images/nepali_street_chowmein_1797566040827.jpg' },
  { label: 'Spicy Cold Laphing', src: './src/assets/images/tibetan_spicy_laphing_1797566040615.jpg' },
  { label: 'Wai Wai Sadeko', src: './src/assets/images/wai_wai_sadeko_1797566042526.jpg' },
  { label: 'Charcoal Sekuwa', src: './src/assets/images/nepali_charcoal_sekuwa_1797566042222.jpg' },
  { label: 'Royal Thakali Thali', src: './src/assets/images/royal_thakali_khana_1797566044961.jpg' },
  { label: 'Wood-Fired Pizza', src: './src/assets/images/dish_woodfired_pizza_1797395932194.jpg' },
  { label: 'Burrata Sourdough', src: './src/assets/images/dish_burrata_starter_1797395929074.jpg' },
  { label: 'Saffron Risotto', src: './src/assets/images/dish_saffron_risotto_1797395929360.jpg' },
  { label: 'Rosemary Lamb Chops', src: './src/assets/images/dish_herb_lamb_1797395931306.jpg' },
  { label: 'Hearth Flatbread', src: './src/assets/images/hero_hearth_feast_1797395929485.jpg' },
  { label: 'Espresso Tiramisu', src: './src/assets/images/dish_espresso_tiramisu_1797395931615.jpg' },
];

function getSeedDateKey(offsetDays: number): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export const SEED_PENDING_RESERVATIONS: TableReservationRecord[] = [
  {
    bookingId: 'TB-6041',
    dateKey: getSeedDateKey(0),
    dateLabel: 'Tonight',
    timeSlot: '7:30 PM',
    durationLabel: '2 Hours',
    tableIds: ['P2'],
    totalSeats: 4,
    partySize: 4,
    occasion: 'Birthday Celebration',
    guestName: 'Aarav Shrestha',
    guestPhone: '9841552211',
    specialNote: 'Quiet candlelit corner by the pool if possible.',
    createdAt: '12 mins ago',
    primaryZone: 'pool',
    zoneNames: ['Poolside Deck'],
    bookingFee: 3600,
    paymentMethod: 'esewa',
    paymentLabel: 'eSewa Digital Wallet',
    paidCurrency: 'NPR',
    requestStatus: 'request_sent',
    tablePins: { P2: '4822' },
  },
  {
    bookingId: 'TB-6038',
    dateKey: getSeedDateKey(1),
    dateLabel: 'Tomorrow',
    timeSlot: '8:00 PM',
    durationLabel: '1.5 Hours',
    tableIds: ['S1'],
    totalSeats: 4,
    partySize: 4,
    occasion: 'Live Music Night',
    guestName: 'Sneha Gurung',
    guestPhone: '9808123490',
    specialNote: 'Front view of the acoustic stage.',
    createdAt: '38 mins ago',
    primaryZone: 'stage',
    zoneNames: ['Acoustic Stage & Dance Lounge'],
    bookingFee: 2600,
    paymentMethod: 'khalti',
    paymentLabel: 'Khalti Wallet',
    paidCurrency: 'NPR',
    requestStatus: 'request_sent',
    tablePins: { S1: '7319' },
  },
];

export const SEED_PENDING_CATERING: CateringInquiryRecord[] = [
  {
    inquiryId: 'CAT-3012',
    eventType: 'Corporate / Office Lunch',
    guestCount: 35,
    days: 2,
    endDate: '2026-12-28',
    packageId: 'artisan',
    packageName: 'Artisan Wood-Fired & Mo:Mo Spread',
    addonNames: ['Live Wood-Fired & Mo:Mo Chef Station'],
    eventDate: '2026-12-27',
    venue: 'Durbar Marg Tech Hub, Floor 4',
    contactName: 'Kiran Poudel',
    contactInfo: '9851099887',
    notes: 'Include 15 vegetarian plates clearly labeled.',
    tipAmount: 5000,
    estimate: {
      guestCount: 35,
      days: 2,
      packageSubtotal: 63000,
      addonsTotal: 18000,
      perDaySubtotal: 81000,
      bulkDiscount: 0,
      discountApplied: false,
      preTipTotal: 162000,
      tipAmount: 5000,
      total: 167000,
      perGuestEffective: 4771,
      perGuestPerDay: 2386,
    },
    createdAt: '1 hour ago',
    status: 'pending',
  },
];

export function sanitizeImageUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('/src/assets/') || trimmed.startsWith('./src/assets/')) {
    return trimmed.includes('..') ? '' : trimmed;
  }
  if (trimmed.startsWith('/')) {
    // Reject protocol-relative URLs like //evil.com
    if (trimmed.startsWith('//')) return '';
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return '';
  } catch {
    return '';
  }
}

export function slugifyDishId(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return base || `dish-${Date.now()}`;
}

export function validateAdminDishInput(input: AdminDishInput): AdminDishValidationResult {
  const errors: Record<string, string> = {};
  if (!input.name || input.name.trim().length < 2) {
    errors.name = 'Enter a dish name (at least 2 characters).';
  }
  if (!Number.isFinite(input.price) || input.price <= 0) {
    errors.price = 'Enter a valid price greater than Rs. 0.';
  } else if (input.price > 100000) {
    errors.price = 'Price must be Rs. 100,000 or less.';
  }
  if (!input.description || input.description.trim().length < 10) {
    errors.description = 'Add a short appetizing description (at least 10 characters).';
  }
  if (!input.prepTime || !input.prepTime.trim()) {
    errors.prepTime = 'Provide a prep time (e.g. 12 mins).';
  }
  if (
    input.timerMinutes !== undefined &&
    (!Number.isFinite(input.timerMinutes) || input.timerMinutes < 3 || input.timerMinutes > 30)
  ) {
    errors.timerMinutes = 'Timer minutes must be between 3 and 30.';
  }
  const safeImg = sanitizeImageUrl(input.image);
  if (!safeImg) {
    errors.image = 'Choose a verified photo or paste a valid http/https image URL.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function buildMenuItemFromInput(
  input: AdminDishInput,
  existing?: MenuItem,
  existingIds: string[] = [],
): MenuItem {
  let id = existing?.id ?? slugifyDishId(input.name);
  if (!existing && existingIds.includes(id)) {
    id = `${id}-${Math.floor(100 + Math.random() * 900)}`;
  }

  const ingredients = input.ingredientsText
    .split(',')
    .map((part) => part.trim())
    .filter(Boolean);

  const searchKeywords = input.keywordsText
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);

  const safeImage = sanitizeImageUrl(input.image) || VERIFIED_DISH_IMAGE_GALLERY[0].src;
  const safeTimer =
    typeof input.timerMinutes === 'number' && Number.isFinite(input.timerMinutes)
      ? Math.min(30, Math.max(3, Math.round(input.timerMinutes)))
      : existing?.timerMinutes ?? 5;

  return {
    id,
    name: input.name.trim(),
    category: input.category,
    dietaryTag: input.dietaryTag,
    description: input.description.trim(),
    price: Math.round(input.price),
    rating: existing?.rating ?? 4.9,
    reviewCount: existing?.reviewCount ?? 1,
    prepTime: input.prepTime.trim(),
    timerMinutes: safeTimer,
    calories: input.calories.trim() || '450 kcal',
    ingredients:
      ingredients.length > 0 ? ingredients : ['Fresh local ingredients', 'House spice blend'],
    chefNote: input.chefNote.trim() || 'Prepared fresh to order in our open kitchen.',
    image: safeImage,
    imageAlt: `${input.name.trim()} served fresh at Saffron & Hearth`,
    searchKeywords: searchKeywords.length > 0 ? searchKeywords : undefined,
    available: input.available,
  };
}

export function validateAdminPromoInput(promo: Omit<AdminPromoCode, 'active'>): AdminDishValidationResult {
  const errors: Record<string, string> = {};
  const normalizedCode = promo.code.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{3,16}$/.test(normalizedCode)) {
    errors.code = 'Use 3–16 uppercase letters, numbers, hyphens, or underscores.';
  }
  if (!promo.title.trim()) {
    errors.title = 'Enter a short offer title.';
  }
  if (!Number.isFinite(promo.percentOff) || promo.percentOff < 1 || promo.percentOff > 70) {
    errors.percentOff = 'Discount must be between 1% and 70%.';
  }
  if (!Number.isFinite(promo.minSubtotalNpr) || promo.minSubtotalNpr < 0) {
    errors.minSubtotalNpr = 'Minimum subtotal cannot be negative.';
  }
  if (!Number.isFinite(promo.maxDiscountNpr) || promo.maxDiscountNpr < 50) {
    errors.maxDiscountNpr = 'Maximum cap must be at least Rs. 50.';
  }
  return { valid: Object.keys(errors).length === 0, errors };
}

export function evaluatePromoDiscountWithList(
  subtotalNpr: number,
  rawCode: string | null | undefined,
  promoCodes: AdminPromoCode[],
): { valid: boolean; discount: number; offer?: AdminPromoCode; error?: string } {
  const code = (rawCode ?? '').trim().toUpperCase();
  if (!code) {
    return { valid: false, discount: 0, error: 'Enter a promo code to apply an offer.' };
  }
  const match = promoCodes.find((p) => p.code.toUpperCase() === code && p.active);
  if (!match) {
    return {
      valid: false,
      discount: 0,
      error: `Code "${code}" is not currently active.`,
    };
  }
  const safeSubtotal = Math.max(0, subtotalNpr);
  if (safeSubtotal < match.minSubtotalNpr) {
    return {
      valid: true,
      discount: 0,
      offer: match,
      error: `Add Rs. ${Math.ceil(match.minSubtotalNpr - safeSubtotal)} more to unlock ${match.code}.`,
    };
  }
  const raw = Math.round(safeSubtotal * (match.percentOff / 100));
  return {
    valid: true,
    discount: Math.min(match.maxDiscountNpr, raw),
    offer: match,
  };
}

export function getOrderStatusLabel(status?: OrderStatus): string {
  switch (status ?? 'new') {
    case 'new':
      return 'New Order';
    case 'accepted':
      return 'Accepted';
    case 'preparing':
      return 'Preparing';
    case 'ready':
      return 'Ready / On the Way';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
  }
}

export function getReservationStatusLabel(status: ReservationRequestStatus): string {
  switch (status) {
    case 'request_sent':
      return 'Pending Review';
    case 'accepted':
      return 'Accepted';
    case 'declined':
      return 'Declined';
    case 'seated':
      return 'Seated';
    case 'completed':
      return 'Completed';
    case 'no_show_released':
      return 'Released (2h No-Show)';
  }
}

export function getCateringStatusLabel(status?: CateringRequestStatus): string {
  switch (status ?? 'pending') {
    case 'pending':
      return 'Pending Review';
    case 'quote_sent':
      return 'Quote Sent';
    case 'approved':
      return 'Approved';
    case 'declined':
      return 'Declined';
    case 'completed':
      return 'Completed';
  }
}

export function computeAdminKpis(input: {
  orders: CompletedOrderReceipt[];
  reservations: TableReservationRecord[];
  cateringInquiries: CateringInquiryRecord[];
  menuItems: MenuItem[];
  totalReviewsCount: number;
}): AdminKpiSummary {
  const validOrders = input.orders.filter((o) => o.orderStatus !== 'cancelled');
  const orderRevenueNpr = Math.round(
    validOrders.reduce((sum, o) => sum + (o.totals?.total ?? 0), 0) * 100,
  ) / 100;

  const activeReservations = input.reservations.filter(
    (r) => r.requestStatus !== 'declined' && r.requestStatus !== 'no_show_released',
  );
  const depositRevenueNpr = Math.round(
    activeReservations.reduce((sum, r) => sum + (r.bookingFee ?? 0), 0) * 100,
  ) / 100;

  const activeOrdersCount = input.orders.filter((o) => {
    const s = o.orderStatus ?? 'new';
    return s === 'new' || s === 'accepted' || s === 'preparing' || s === 'ready';
  }).length;
  const completedOrdersCount = input.orders.filter((o) => o.orderStatus === 'completed').length;

  const pendingReservationsCount = input.reservations.filter(
    (r) => r.requestStatus === 'request_sent',
  ).length;
  const acceptedReservationsCount = input.reservations.filter(
    (r) => r.requestStatus === 'accepted' || r.requestStatus === 'seated',
  ).length;

  const pendingCateringCount = input.cateringInquiries.filter(
    (c) => (c.status ?? 'pending') === 'pending',
  ).length;

  const availableDishCount = input.menuItems.filter((m) => m.available !== false).length;
  const soldOutDishCount = input.menuItems.length - availableDishCount;

  return {
    totalRevenueNpr: Math.round((orderRevenueNpr + depositRevenueNpr) * 100) / 100,
    orderRevenueNpr,
    depositRevenueNpr,
    activeOrdersCount,
    completedOrdersCount,
    pendingReservationsCount,
    acceptedReservationsCount,
    pendingCateringCount,
    availableDishCount,
    soldOutDishCount,
    totalReviewsCount: input.totalReviewsCount,
  };
}
