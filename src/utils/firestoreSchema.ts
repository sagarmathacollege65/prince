import type { DishCategory, DietaryTag, MenuItem } from '../data/restaurantData';
import type { AdminPromoCode, StoreSettings } from './admin';
import type { CateringEventType, CateringInquiryRecord, CateringRequestStatus } from './catering';
import type { CompletedOrderReceipt, FulfillmentType, OrderStatus, PaymentMethodId } from './checkout';
import type { ReservationRequestStatus, TableReservationRecord } from './reservations';

export const FIRESTORE_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const PROMO_CODE_REGEX = /^[A-Z0-9_-]+$/;
export const DATE_KEY_REGEX = /^\d{4}-\d{2}-\d{2}$/;

const VALID_CATEGORIES = new Set<DishCategory>([
  'Nepali Specials',
  'Starters',
  'Main Course',
  'Wood-Fired Pizza',
  'Desserts & Drinks',
]);
const VALID_TAGS = new Set<DietaryTag>(['Veg', 'Spicy', "Chef's Special"]);
const VALID_FULFILLMENT = new Set<FulfillmentType>(['delivery', 'table', 'room']);
const VALID_PAYMENT = new Set<PaymentMethodId>(['esewa', 'khalti', 'fonepay', 'card', 'cash']);
const VALID_ORDER_STATUS = new Set<OrderStatus>([
  'new',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'cancelled',
]);
const VALID_RES_STATUS = new Set<ReservationRequestStatus>([
  'request_sent',
  'accepted',
  'declined',
  'seated',
  'completed',
  'no_show_released',
]);
const VALID_CAT_EVENT = new Set<CateringEventType>([
  'Corporate / Office Lunch',
  'Wedding & Reception',
  'Birthday / Family Party',
  'Private Chef Hearth Night',
]);
const VALID_CAT_STATUS = new Set<CateringRequestStatus>([
  'pending',
  'quote_sent',
  'approved',
  'declined',
  'completed',
]);
const VALID_KITCHEN_STATUS = new Set(['open', 'busy', 'closed']);

export function isValidFirestoreId(value: string): boolean {
  return (
    typeof value === 'string' &&
    value.length >= 1 &&
    value.length <= 128 &&
    FIRESTORE_ID_REGEX.test(value)
  );
}

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'id'): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '-').replace(/-+/g, '-').slice(0, 128);
  if (cleaned.length > 0 && FIRESTORE_ID_REGEX.test(cleaned)) {
    return cleaned;
  }
  return `${fallbackPrefix}-${Date.now()}`;
}

function clampString(raw: unknown, maxLen: number, fallback = ''): string {
  if (typeof raw !== 'string') return fallback;
  return raw.trim().slice(0, maxLen);
}

function clampNumber(raw: unknown, minVal: number, maxVal: number, fallback = minVal): number {
  const n = Number(raw);
  if (!Number.isFinite(n)) return fallback;
  return Math.min(maxVal, Math.max(minVal, n));
}

function clampStringArray(raw: unknown, maxSize: number, maxItemLen = 100): string[] {
  if (!Array.isArray(raw)) return [];
  const result: string[] = [];
  for (const entry of raw) {
    if (typeof entry !== 'string') continue;
    const trimmed = entry.trim().slice(0, maxItemLen);
    if (trimmed) result.push(trimmed);
    if (result.length >= maxSize) break;
  }
  return result;
}

export interface UserProfilePayload {
  uid: string;
  displayName: string;
  email: string;
  homeLocation?: string;
  role: 'customer';
}

export function buildUserProfilePayload(input: {
  uid: string;
  displayName: string;
  email: string;
  homeLocation?: string;
}): UserProfilePayload | null {
  if (!isValidFirestoreId(input.uid)) return null;
  const email = clampString(input.email, 160).toLowerCase();
  if (email.length < 3 || !email.includes('@')) return null;
  const displayName = clampString(input.displayName, 80, email.split('@')[0] || 'Guest');
  const payload: UserProfilePayload = {
    uid: input.uid,
    displayName: displayName || 'Guest',
    email,
    role: 'customer',
  };
  const homeLocation = clampString(input.homeLocation, 240);
  if (homeLocation) {
    payload.homeLocation = homeLocation;
  }
  return payload;
}

export interface MenuItemFirestorePayload {
  id: string;
  name: string;
  category: DishCategory;
  dietaryTag: DietaryTag;
  description: string;
  price: number;
  prepTime?: string;
  calories?: string;
  chefNote?: string;
  image?: string;
  imageAlt?: string;
  ingredients?: string[];
  available: boolean;
  timerMinutes?: number;
}

export function buildMenuItemPayload(item: MenuItem): MenuItemFirestorePayload {
  const id = sanitizeFirestoreId(item.id, 'dish');
  const category = VALID_CATEGORIES.has(item.category) ? item.category : 'Nepali Specials';
  const dietaryTag = VALID_TAGS.has(item.dietaryTag) ? item.dietaryTag : 'Veg';
  const name = clampString(item.name, 100, 'Chef Dish');
  const payload: MenuItemFirestorePayload = {
    id,
    name: name.length >= 2 ? name : 'Chef Dish',
    category,
    dietaryTag,
    description: clampString(item.description, 500, 'Prepared fresh over our open hearth.'),
    price: clampNumber(item.price, 0, 200000, 0),
    available: item.available !== false,
  };
  const prepTime = clampString(item.prepTime, 40);
  if (prepTime) payload.prepTime = prepTime;
  const calories = clampString(item.calories, 40);
  if (calories) payload.calories = calories;
  const chefNote = clampString(item.chefNote, 300);
  if (chefNote) payload.chefNote = chefNote;
  const image = clampString(item.image, 300);
  if (image) payload.image = image;
  const imageAlt = clampString(item.imageAlt, 200);
  if (imageAlt) payload.imageAlt = imageAlt;
  const ingredients = clampStringArray(item.ingredients, 25, 60);
  if (ingredients.length > 0) payload.ingredients = ingredients;
  if (typeof item.timerMinutes === 'number' && Number.isFinite(item.timerMinutes)) {
    payload.timerMinutes = clampNumber(item.timerMinutes, 1, 120, 5);
  }
  return payload;
}

export interface OrderFirestorePayload {
  orderId: string;
  ownerUid: string;
  fulfillmentType: FulfillmentType;
  fulfillmentLabel: string;
  paymentMethod: PaymentMethodId;
  orderStatus: OrderStatus;
  totalNpr: number;
  itemCount: number;
  itemsSummary: string[];
  promoCode?: string;
  specialNote?: string;
}

export function buildOrderPayload(
  order: CompletedOrderReceipt,
  ownerUid: string,
  forceNewStatus = false,
): OrderFirestorePayload | null {
  if (!isValidFirestoreId(ownerUid)) return null;
  const orderId = sanitizeFirestoreId(order.orderId, 'ORD');
  const fulfillmentType = VALID_FULFILLMENT.has(order.fulfillmentType)
    ? order.fulfillmentType
    : 'delivery';
  const paymentMethod = VALID_PAYMENT.has(order.paymentMethod) ? order.paymentMethod : 'cash';
  const orderStatus: OrderStatus = forceNewStatus
    ? 'new'
    : order.orderStatus && VALID_ORDER_STATUS.has(order.orderStatus)
      ? order.orderStatus
      : 'new';
  const itemsSummary = order.items
    .slice(0, 40)
    .map((entry) => clampString(`${entry.quantity}x ${entry.name}`, 96))
    .filter(Boolean);
  const itemCount = clampNumber(
    order.items.reduce((sum, entry) => sum + Math.max(0, entry.quantity), 0),
    1,
    200,
    1,
  );
  const payload: OrderFirestorePayload = {
    orderId,
    ownerUid,
    fulfillmentType,
    fulfillmentLabel: clampString(order.fulfillmentLabel, 160, 'Order'),
    paymentMethod,
    orderStatus,
    totalNpr: clampNumber(order.totals?.total ?? 0, 0, 2000000, 0),
    itemCount,
    itemsSummary,
  };
  const promoCode = clampString(order.promoCode, 32).toUpperCase();
  if (promoCode) payload.promoCode = promoCode;
  const specialNote = clampString(order.specialNote, 300);
  if (specialNote) payload.specialNote = specialNote;
  return payload;
}

export interface ReservationFirestorePayload {
  bookingId: string;
  ownerUid: string;
  dateKey: string;
  dateLabel: string;
  timeSlot: string;
  tableIds: string[];
  partySize: number;
  guestName: string;
  bookingFee: number;
  requestStatus: ReservationRequestStatus;
  bookedForMs?: number;
  autoReleaseAtMs?: number;
  specialNote?: string;
  adminNote?: string;
}

export function buildReservationPayload(
  booking: TableReservationRecord,
  ownerUid: string,
  forceInitialStatus = false,
): ReservationFirestorePayload | null {
  if (!isValidFirestoreId(ownerUid)) return null;
  const bookingId = sanitizeFirestoreId(booking.bookingId, 'TB');
  const todayKey = new Date().toISOString().slice(0, 10);
  const dateKey = DATE_KEY_REGEX.test(booking.dateKey) ? booking.dateKey : todayKey;
  const tableIds = clampStringArray(booking.tableIds, 8, 16);
  if (tableIds.length === 0) return null;
  const requestStatus: ReservationRequestStatus = forceInitialStatus
    ? 'request_sent'
    : VALID_RES_STATUS.has(booking.requestStatus)
      ? booking.requestStatus
      : 'request_sent';

  const payload: ReservationFirestorePayload = {
    bookingId,
    ownerUid,
    dateKey,
    dateLabel: clampString(booking.dateLabel, 48, dateKey),
    timeSlot: clampString(booking.timeSlot, 24, '7:00 PM'),
    tableIds,
    partySize: clampNumber(booking.partySize, 1, 40, 2),
    guestName: clampString(booking.guestName, 80, 'Guest'),
    bookingFee: clampNumber(booking.bookingFee, 0, 500000, 0),
    requestStatus,
  };
  if (typeof booking.bookedForMs === 'number' && Number.isFinite(booking.bookedForMs)) {
    payload.bookedForMs = clampNumber(booking.bookedForMs, 0, 4102444800000, 0);
  }
  if (typeof booking.autoReleaseAtMs === 'number' && Number.isFinite(booking.autoReleaseAtMs)) {
    payload.autoReleaseAtMs = clampNumber(booking.autoReleaseAtMs, 0, 4102444800000, 0);
  }
  const specialNote = clampString(booking.specialNote, 300);
  if (specialNote) payload.specialNote = specialNote;
  const adminNote = clampString(booking.adminNote, 240);
  if (adminNote) payload.adminNote = adminNote;
  return payload;
}

export interface CateringFirestorePayload {
  inquiryId: string;
  ownerUid: string;
  eventType: CateringEventType;
  guestCount: number;
  days: number;
  packageName: string;
  eventDate: string;
  venue: string;
  contactName: string;
  totalNpr: number;
  status: CateringRequestStatus;
  adminNote?: string;
}

export function buildCateringPayload(
  inquiry: CateringInquiryRecord,
  ownerUid: string,
  forcePendingStatus = false,
): CateringFirestorePayload | null {
  if (!isValidFirestoreId(ownerUid)) return null;
  const inquiryId = sanitizeFirestoreId(inquiry.inquiryId, 'CAT');
  const eventType = VALID_CAT_EVENT.has(inquiry.eventType)
    ? inquiry.eventType
    : 'Birthday / Family Party';
  const status: CateringRequestStatus = forcePendingStatus
    ? 'pending'
    : inquiry.status && VALID_CAT_STATUS.has(inquiry.status)
      ? inquiry.status
      : 'pending';
  const payload: CateringFirestorePayload = {
    inquiryId,
    ownerUid,
    eventType,
    guestCount: clampNumber(inquiry.guestCount, 1, 2000, 20),
    days: clampNumber(inquiry.days, 1, 7, 1),
    packageName: clampString(inquiry.packageName, 120, 'Signature Feast'),
    eventDate: clampString(inquiry.eventDate, 32, new Date().toISOString().slice(0, 10)),
    venue: clampString(inquiry.venue, 160, 'Kathmandu Venue'),
    contactName: clampString(inquiry.contactName, 80, 'Guest'),
    totalNpr: clampNumber(inquiry.estimate?.total ?? 0, 0, 20000000, 0),
    status,
  };
  const adminNote = clampString(inquiry.adminNote, 240);
  if (adminNote) payload.adminNote = adminNote;
  return payload;
}

export interface PromoCodeFirestorePayload {
  code: string;
  title: string;
  description: string;
  percentOff: number;
  minSubtotalNpr: number;
  maxDiscountNpr: number;
  active: boolean;
}

export function buildPromoCodePayload(promo: AdminPromoCode): PromoCodeFirestorePayload | null {
  const code = clampString(promo.code, 32).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 2 || !PROMO_CODE_REGEX.test(code)) return null;
  return {
    code,
    title: clampString(promo.title, 80, code),
    description: clampString(promo.description, 240, 'Special offer'),
    percentOff: clampNumber(promo.percentOff, 1, 90, 10),
    minSubtotalNpr: clampNumber(promo.minSubtotalNpr, 0, 500000, 0),
    maxDiscountNpr: clampNumber(promo.maxDiscountNpr, 0, 100000, 500),
    active: Boolean(promo.active),
  };
}

export interface StoreSettingsFirestorePayload {
  kitchenStatus: 'open' | 'busy' | 'closed';
  announcementBanner: string;
  showAnnouncement: boolean;
  standardDeliveryFee: number;
  freeDeliveryThreshold: number;
  baseDishTimerMinutes: number;
  snowDefaultEnabled: boolean;
  santaSoundDefaultEnabled: boolean;
  giftDropTrigger?: number;
}

export function buildStoreSettingsPayload(settings: StoreSettings): StoreSettingsFirestorePayload {
  const kitchenStatus = VALID_KITCHEN_STATUS.has(settings.kitchenStatus)
    ? settings.kitchenStatus
    : 'open';
  const payload: StoreSettingsFirestorePayload = {
    kitchenStatus,
    announcementBanner: clampString(settings.announcementBanner, 240),
    showAnnouncement: Boolean(settings.showAnnouncement),
    standardDeliveryFee: clampNumber(settings.standardDeliveryFee, 0, 5000, 150),
    freeDeliveryThreshold: clampNumber(settings.freeDeliveryThreshold, 0, 50000, 1500),
    baseDishTimerMinutes: clampNumber(settings.baseDishTimerMinutes, 1, 60, 5),
    snowDefaultEnabled: Boolean(settings.snowDefaultEnabled),
    santaSoundDefaultEnabled: Boolean(settings.santaSoundDefaultEnabled),
  };
  if (typeof settings.giftDropTrigger === 'number' && Number.isFinite(settings.giftDropTrigger)) {
    payload.giftDropTrigger = clampNumber(settings.giftDropTrigger, 0, 4102444800000, 0);
  }
  return payload;
}

export function isTerminalOrderStatus(status: OrderStatus): boolean {
  return status === 'completed' || status === 'cancelled';
}

export function isTerminalReservationStatus(status: ReservationRequestStatus): boolean {
  return status === 'declined' || status === 'completed' || status === 'no_show_released';
}

export function isTerminalCateringStatus(status: CateringRequestStatus): boolean {
  return status === 'declined' || status === 'completed';
}
