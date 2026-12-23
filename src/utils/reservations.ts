import type { PaymentMethodId } from './checkout';
import type { PaymentCurrency } from './currency';

export type DiningZone = 'bar' | 'garden' | 'pool' | 'stage' | 'hearth';

export type ReservationPaymentMethodId = Exclude<PaymentMethodId, 'cash'>;

export type ReservationRequestStatus =
  | 'request_sent'
  | 'accepted'
  | 'declined'
  | 'seated'
  | 'completed'
  | 'no_show_released';

export const NO_SHOW_GRACE_HOURS = 2;
export const NO_SHOW_GRACE_MS = NO_SHOW_GRACE_HOURS * 60 * 60 * 1000;

export interface AutoReleaseInfo {
  startMs: number | null;
  releaseAtMs: number | null;
  remainingMs: number | null;
  progressRatio: number;
  isExpired: boolean;
  shouldAutoRelease: boolean;
  isHeldActive: boolean;
  formattedStart: string;
  formattedReleaseAt: string;
  countdownLabel: string;
}

export interface BookingDatePreset {
  key: string;
  label: string;
  sub: string;
}

export interface VenueZoneMeta {
  id: DiningZone;
  name: string;
  shortLabel: string;
  rowLabel: string;
  landmark: string;
  ambience: string;
  vibeTag: string;
  basePriceFrom: number;
  image: string;
  imageAlt: string;
}

export interface FloorTable {
  id: string;
  label: string;
  zone: DiningZone;
  seats: number;
  price: number;
  pinCode: string;
  feature: string;
  vip?: boolean;
}

export interface BookingDurationOption {
  id: '90m' | '120m' | '180m';
  label: string;
  surcharge: number;
}

export interface TableReservationRecord {
  bookingId: string;
  dateKey: string;
  dateLabel: string;
  timeSlot: string;
  durationLabel?: string;
  tableIds: string[];
  totalSeats: number;
  partySize: number;
  occasion: string;
  guestName: string;
  guestPhone: string;
  specialNote: string;
  createdAt: string;
  primaryZone?: DiningZone;
  zoneNames?: string[];
  bookingFee: number;
  paymentMethod: ReservationPaymentMethodId;
  paymentLabel: string;
  paidCurrency?: PaymentCurrency;
  exchangeRateNprPerUsd?: number;
  paidUsdTotal?: number;
  funPayerName?: string;
  funPayerCharacter?: string;
  requestStatus: ReservationRequestStatus;
  adminNote?: string;
  autoReleaseAtMs?: number;
  bookedForMs?: number;
  tablePins?: Record<string, string>;
}

export interface ReservationValidationErrors {
  tables?: string;
  timeSlot?: string;
  guestName?: string;
  guestPhone?: string;
}

export interface ReservationPaymentValidationErrors {
  walletNumber?: string;
  cardholderName?: string;
  cardLast4?: string;
}

export const BOOKING_DURATION_OPTIONS: BookingDurationOption[] = [
  { id: '90m', label: '1.5 Hours', surcharge: 0 },
  { id: '120m', label: '2 Hours', surcharge: 800 },
  { id: '180m', label: '3 Hours (Full Evening)', surcharge: 1500 },
];

/**
 * Five architecturally unified dining locations within the same Saffron & Hearth
 * limestone-and-walnut twilight estate.
 */
export const VENUE_ZONES: VenueZoneMeta[] = [
  {
    id: 'bar',
    name: 'Bar Side Lounge',
    shortLabel: 'Bar Side',
    rowLabel: 'Area 01 · Bar Side Lounge',
    landmark: 'Honed Limestone Cocktail Bar & Backlit Spirits Arch',
    ambience: 'Lively bar-side seating beneath hammered brass lanterns with courtyard views.',
    vibeTag: 'Craft Cocktails & Social',
    basePriceFrom: 1000,
    image: './src/assets/images/venue_bar_side_1797561377335.jpg',
    imageAlt:
      'Bar Side Lounge at Saffron & Hearth featuring a honed limestone cocktail bar, brass pendant lanterns, limestone archways, and evening courtyard view',
  },
  {
    id: 'garden',
    name: 'Herb Garden Terrace',
    shortLabel: 'Garden',
    rowLabel: 'Area 02 · Herb Garden Terrace',
    landmark: 'String-Lit Walnut Pergola & Olive Tree Courtyard',
    ambience: 'Open-air stone terrace framed by fragrant rosemary beds, olive trees, and warm twilight string lights.',
    vibeTag: 'Open-Air Botanical',
    basePriceFrom: 1800,
    image: './src/assets/images/venue_garden_terrace_1797561379848.jpg',
    imageAlt:
      'Herb Garden Terrace at Saffron & Hearth with candlelit oak dining tables under a charred walnut pergola, olive trees, and limestone arches in the background',
  },
  {
    id: 'pool',
    name: 'Poolside Deck',
    shortLabel: 'Poolside',
    rowLabel: 'Area 03 · Poolside Dining Deck',
    landmark: 'Candlelit Courtyard Reflecting Pool & Arched Colonnade',
    ambience: 'Serene water’s-edge tables beside our illuminated limestone pool reflecting the warm brass lanterns.',
    vibeTag: 'Water’s-Edge Calm',
    basePriceFrom: 2500,
    image: './src/assets/images/venue_poolside_deck_1797561380047.jpg',
    imageAlt:
      'Poolside Dining Deck at Saffron & Hearth with candlelit oak tables lined along a turquoise-amber courtyard swimming pool surrounded by limestone arches',
  },
  {
    id: 'stage',
    name: 'Acoustic Stage & Dance Lounge',
    shortLabel: 'Stage & Dance',
    rowLabel: 'Area 04 · Next to Live Stage & Dance Floor',
    landmark: 'Intimate Walnut Live Music Stage & Small Dance Floor',
    ambience: 'Cabaret tables encircling our warm acoustic music stage and polished wood dance floor.',
    vibeTag: 'Live Acoustic & Dance',
    basePriceFrom: 2600,
    image: './src/assets/images/venue_stage_lounge_1797561381634.jpg',
    imageAlt:
      'Acoustic Stage and Small Dance Lounge at Saffron & Hearth with a glowing arched walnut stage, acoustic guitar, polished wood dance floor, and candlelit tables',
  },
  {
    id: 'hearth',
    name: 'Open Hearth Counter',
    shortLabel: 'Open Hearth',
    rowLabel: 'Area 05 · Front-Row Open Wood-Fired Hearth',
    landmark: 'Glowing Artisan Brick Oven & Chef’s Stone Counter',
    ambience: 'Front-row dining beside the crackling oak-fired oven and chefs finishing dishes live.',
    vibeTag: 'Chef’s Fire Theater',
    basePriceFrom: 2200,
    image: './src/assets/images/venue_hearth_counter_1797561382862.jpg',
    imageAlt:
      'Open Wood-Fired Hearth Counter at Saffron & Hearth with a brick wood-fired oven under limestone arches, chef plating live, and intimate oak tables',
  },
];

export const FLOOR_TABLES: FloorTable[] = [
  // Area 01: Bar Side Lounge (Rs. 1,000 – Rs. 1,800)
  { id: 'BR1', label: 'BR1', zone: 'bar', seats: 2, price: 1000, pinCode: '2140', feature: 'Front limestone bar counter seats' },
  { id: 'BR2', label: 'BR2', zone: 'bar', seats: 2, price: 1200, pinCode: '2418', feature: 'Archway olive-tree bistro two-top' },
  { id: 'BR3', label: 'BR3', zone: 'bar', seats: 4, price: 1800, pinCode: '2785', feature: 'Cocktail lounge corner table', vip: true },
  { id: 'BR4', label: 'BR4', zone: 'bar', seats: 4, price: 1500, pinCode: '2934', feature: 'Courtyard arch view high-top' },

  // Area 02: Herb Garden Terrace (Rs. 1,800 – Rs. 3,500)
  { id: 'G1', label: 'G1', zone: 'garden', seats: 4, price: 1800, pinCode: '3156', feature: 'Under warm pergola string lights' },
  { id: 'G2', label: 'G2', zone: 'garden', seats: 6, price: 2800, pinCode: '3492', feature: 'Rosemary & olive grove long table', vip: true },
  { id: 'G3', label: 'G3', zone: 'garden', seats: 4, price: 2000, pinCode: '3627', feature: 'Facing the arched main facade' },
  { id: 'G4', label: 'G4', zone: 'garden', seats: 8, price: 3500, pinCode: '3871', feature: 'Grand garden celebration table', vip: true },

  // Area 03: Poolside Dining Deck (Rs. 2,500 – Rs. 4,500)
  { id: 'P1', label: 'P1', zone: 'pool', seats: 2, price: 2500, pinCode: '4510', feature: 'Romantic candlelit pool-edge two-top', vip: true },
  { id: 'P2', label: 'P2', zone: 'pool', seats: 4, price: 3500, pinCode: '4822', feature: 'Water’s-edge pergola reflection table', vip: true },
  { id: 'P3', label: 'P3', zone: 'pool', seats: 4, price: 3000, pinCode: '4963', feature: 'East colonnade olive-planter table' },
  { id: 'P4', label: 'P4', zone: 'pool', seats: 6, price: 4500, pinCode: '4209', feature: 'End-of-pool archway terrace table', vip: true },

  // Area 04: Next to Live Acoustic Stage & Dance Floor (Rs. 2,600 – Rs. 4,000)
  { id: 'S1', label: 'S1', zone: 'stage', seats: 2, price: 2800, pinCode: '7394', feature: 'Front-row edge of acoustic stage', vip: true },
  { id: 'S2', label: 'S2', zone: 'stage', seats: 4, price: 3800, pinCode: '7512', feature: 'Right next to the wood dance floor', vip: true },
  { id: 'S3', label: 'S3', zone: 'stage', seats: 4, price: 2600, pinCode: '7648', feature: 'Center lounge stage view table' },
  { id: 'S4', label: 'S4', zone: 'stage', seats: 6, price: 4000, pinCode: '7890', feature: 'Twilight window group booth near stage' },

  // Area 05: Open Wood-Fired Hearth Counter (Rs. 2,200 – Rs. 2,800)
  { id: 'H1', label: 'H1', zone: 'hearth', seats: 2, price: 2200, pinCode: '6015', feature: 'Direct brick oven ember view', vip: true },
  { id: 'H2', label: 'H2', zone: 'hearth', seats: 2, price: 2400, pinCode: '6048', feature: 'Chef’s limestone plating counter', vip: true },
  { id: 'H3', label: 'H3', zone: 'hearth', seats: 4, price: 2800, pinCode: '6372', feature: 'Warm brass-lantern hearth table' },
  { id: 'H4', label: 'H4', zone: 'hearth', seats: 4, price: 2600, pinCode: '6591', feature: 'Arched window twilight table' },
];

export const RESERVATION_TIME_SLOTS = [
  '5:30 PM',
  '6:30 PM',
  '7:30 PM',
  '8:30 PM',
  '9:30 PM',
] as const;

export const OCCASION_OPTIONS = [
  'Casual Dinner',
  'Date Night',
  'Birthday Celebration',
  'Anniversary',
  'Live Music Night',
  'Business Dinner',
] as const;

const SEED_OCCUPIED_BY_SLOT: Record<string, string[]> = {
  '5:30 PM': ['BR1', 'G1', 'P3', 'H1'],
  '6:30 PM': ['BR2', 'G2', 'P1', 'S1', 'H2'],
  '7:30 PM': ['BR1', 'G3', 'P1', 'S2', 'H1', 'H3'],
  '8:30 PM': ['BR3', 'G4', 'P2', 'S1', 'S3'],
  '9:30 PM': ['BR4', 'P4', 'S2', 'H4'],
};

export function getZoneMeta(zone: DiningZone): VenueZoneMeta {
  return VENUE_ZONES.find((z) => z.id === zone) ?? VENUE_ZONES[0];
}

export function getTableById(tableId: string): FloorTable | undefined {
  const normalized = tableId.trim().toUpperCase();
  return FLOOR_TABLES.find((table) => table.id.toUpperCase() === normalized);
}

export function getTableVerificationPin(tableId: string): string | null {
  return getTableById(tableId)?.pinCode ?? null;
}

export function buildTableQrToken(tableId: string): string | null {
  const table = getTableById(tableId);
  if (!table) return null;
  return `SH-TABLE:${table.id}:${table.pinCode}`;
}

export function verifyTableByPin(
  tableId: string,
  enteredPin: string,
): { valid: boolean; table?: FloorTable; error?: string } {
  const table = getTableById(tableId);
  if (!table) {
    return { valid: false, error: 'Please choose a valid restaurant table first.' };
  }
  const cleanPin = enteredPin.replace(/\D/g, '').trim();
  if (cleanPin.length !== 4) {
    return { valid: false, error: 'Enter the 4-digit Table PIN shown on your table tent.' };
  }
  if (cleanPin !== table.pinCode) {
    return {
      valid: false,
      error: `Incorrect PIN for Table ${table.label}. Check your table tent or scan the Table QR.`,
    };
  }
  return { valid: true, table };
}

export function verifyTableByQrToken(
  rawToken: string,
): { valid: boolean; table?: FloorTable; error?: string } {
  const cleaned = rawToken.trim().toUpperCase();
  const match = /^SH-TABLE:([A-Z0-9]+):(\d{4})$/.exec(cleaned);
  if (!match) {
    return {
      valid: false,
      error: 'Invalid Table QR code. Scan a Saffron & Hearth table tent QR (e.g. SH-TABLE:P2:4822).',
    };
  }
  const [, tableId, pin] = match;
  const check = verifyTableByPin(tableId, pin);
  if (!check.valid) {
    return { valid: false, error: 'Table QR code could not be verified for an active table.' };
  }
  return check;
}

export function getZonesForTableIds(tableIds: string[]): VenueZoneMeta[] {
  const seen = new Set<DiningZone>();
  const zones: VenueZoneMeta[] = [];
  for (const id of tableIds) {
    const table = getTableById(id);
    if (table && !seen.has(table.zone)) {
      seen.add(table.zone);
      zones.push(getZoneMeta(table.zone));
    }
  }
  return zones;
}

export function formatLocalDateKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function buildUpcomingDatePresets(baseDate: Date = new Date()): BookingDatePreset[] {
  const dayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const fullDayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const presets: BookingDatePreset[] = [];
  for (let offset = 0; offset < 4; offset += 1) {
    const dt = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + offset);
    const label =
      offset === 0 ? 'Tonight' : offset === 1 ? 'Tomorrow' : fullDayNames[dt.getDay()];
    const sub =
      offset <= 1 ? dayNames[dt.getDay()] : `${monthNames[dt.getMonth()]} ${dt.getDate()}`;
    presets.push({ key: formatLocalDateKey(dt), label, sub });
  }
  return presets;
}

export function normalizeCustomTimeInput(raw: string): string | null {
  const cleaned = raw.trim().replace(/\s+/g, ' ');
  if (!cleaned) return null;

  // Match "5:40 PM", "5 40pm", "5:40pm", "17:40"
  const twelveHour = /^(\d{1,2})[:.\s](\d{2})\s*(am|pm)$/i.exec(cleaned);
  if (twelveHour) {
    const h = Number(twelveHour[1]);
    const m = Number(twelveHour[2]);
    const period = twelveHour[3].toUpperCase();
    if (h < 1 || h > 12 || m < 0 || m > 59) return null;
    return `${h}:${String(m).padStart(2, '0')} ${period}`;
  }

  const twentyFour = /^(\d{1,2})[:.](\d{2})$/.exec(cleaned);
  if (twentyFour) {
    const h24 = Number(twentyFour[1]);
    const m = Number(twentyFour[2]);
    if (h24 < 0 || h24 > 23 || m < 0 || m > 59) return null;
    const period = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${period}`;
  }

  return null;
}

export function parseTimeTo24Hour(timeSlot: string): { hour: number; minute: number } | null {
  const normalized = normalizeCustomTimeInput(timeSlot);
  if (!normalized) return null;
  const match = /^(\d{1,2}):(\d{2})\s+(AM|PM)$/.exec(normalized);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2]);
  const period = match[3];
  if (period === 'PM' && hour !== 12) hour += 12;
  if (period === 'AM' && hour === 12) hour = 0;
  return { hour, minute };
}

export function formatMsAsClockTime(ms: number): string {
  const dt = new Date(ms);
  const h24 = dt.getHours();
  const minute = dt.getMinutes();
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function parseBookingStartMs(dateKey: string, timeSlot: string): number | null {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec((dateKey || '').trim());
  const time = parseTimeTo24Hour(timeSlot || '');
  if (!dateMatch || !time) return null;
  const year = Number(dateMatch[1]);
  const month = Number(dateMatch[2]) - 1;
  const day = Number(dateMatch[3]);
  const dt = new Date(year, month, day, time.hour, time.minute, 0, 0);
  const ms = dt.getTime();
  return Number.isFinite(ms) ? ms : null;
}

export function computeAutoReleaseTimeLabel(timeSlot: string): string | null {
  const time = parseTimeTo24Hour(timeSlot);
  if (!time) return null;
  const totalMinutes = (time.hour * 60 + time.minute + NO_SHOW_GRACE_HOURS * 60) % (24 * 60);
  const h24 = Math.floor(totalMinutes / 60);
  const minute = totalMinutes % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${String(minute).padStart(2, '0')} ${period}`;
}

export function formatDurationShort(ms: number): string {
  const safeMs = Math.max(0, ms);
  const totalMinutes = Math.ceil(safeMs / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours <= 0) return `${minutes}m`;
  if (minutes === 0) return `${hours}h`;
  return `${hours}h ${minutes}m`;
}

export function computeAutoReleaseInfo(
  reservation: Pick<TableReservationRecord, 'dateKey' | 'timeSlot' | 'requestStatus' | 'bookedForMs' | 'autoReleaseAtMs'>,
  nowMs: number = Date.now(),
): AutoReleaseInfo {
  const startMs =
    typeof reservation.bookedForMs === 'number' && Number.isFinite(reservation.bookedForMs)
      ? reservation.bookedForMs
      : parseBookingStartMs(reservation.dateKey, reservation.timeSlot);
  const releaseAtMs =
    typeof reservation.autoReleaseAtMs === 'number' && Number.isFinite(reservation.autoReleaseAtMs)
      ? reservation.autoReleaseAtMs
      : startMs !== null
        ? startMs + NO_SHOW_GRACE_MS
        : null;

  const formattedStart = normalizeCustomTimeInput(reservation.timeSlot) ?? reservation.timeSlot;
  const formattedReleaseAt =
    releaseAtMs !== null
      ? formatMsAsClockTime(releaseAtMs)
      : computeAutoReleaseTimeLabel(reservation.timeSlot) ?? '—';

  const status = reservation.requestStatus;
  const isWaitingGuest = status === 'request_sent' || status === 'accepted';

  if (status === 'seated') {
    return {
      startMs,
      releaseAtMs,
      remainingMs: null,
      progressRatio: 0,
      isExpired: false,
      shouldAutoRelease: false,
      isHeldActive: true,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: 'Guest checked in · Table held',
    };
  }
  if (status === 'completed') {
    return {
      startMs,
      releaseAtMs,
      remainingMs: 0,
      progressRatio: 1,
      isExpired: false,
      shouldAutoRelease: false,
      isHeldActive: false,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: 'Dining completed · Table free',
    };
  }
  if (status === 'declined') {
    return {
      startMs,
      releaseAtMs,
      remainingMs: 0,
      progressRatio: 1,
      isExpired: false,
      shouldAutoRelease: false,
      isHeldActive: false,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: 'Booking declined · Table free',
    };
  }
  if (status === 'no_show_released') {
    return {
      startMs,
      releaseAtMs,
      remainingMs: 0,
      progressRatio: 1,
      isExpired: true,
      shouldAutoRelease: false,
      isHeldActive: false,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: 'Released (2h no-show) · Table free',
    };
  }

  if (startMs === null || releaseAtMs === null) {
    return {
      startMs: null,
      releaseAtMs: null,
      remainingMs: null,
      progressRatio: 0,
      isExpired: false,
      shouldAutoRelease: false,
      isHeldActive: isWaitingGuest,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: `Held for ${NO_SHOW_GRACE_HOURS}h after booking time`,
    };
  }

  const remainingMs = releaseAtMs - nowMs;
  const isExpired = nowMs >= releaseAtMs;
  const elapsedSinceStart = Math.max(0, nowMs - startMs);
  const progressRatio = Math.min(1, Math.max(0, elapsedSinceStart / NO_SHOW_GRACE_MS));

  if (isExpired) {
    return {
      startMs,
      releaseAtMs,
      remainingMs: 0,
      progressRatio: 1,
      isExpired: true,
      shouldAutoRelease: isWaitingGuest,
      isHeldActive: false,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: `Past ${formattedReleaseAt} (2h grace ended) · Table free`,
    };
  }

  if (nowMs < startMs) {
    return {
      startMs,
      releaseAtMs,
      remainingMs,
      progressRatio: 0,
      isExpired: false,
      shouldAutoRelease: false,
      isHeldActive: true,
      formattedStart,
      formattedReleaseAt,
      countdownLabel: `Hold until ${formattedReleaseAt} (2h grace)`,
    };
  }

  return {
    startMs,
    releaseAtMs,
    remainingMs,
    progressRatio,
    isExpired: false,
    shouldAutoRelease: false,
    isHeldActive: true,
    formattedStart,
    formattedReleaseAt,
    countdownLabel: `${formatDurationShort(remainingMs)} left until auto-release (${formattedReleaseAt})`,
  };
}

export function getBookedTablesForSlot(
  dateKey: string,
  timeSlot: string,
  userReservations: TableReservationRecord[],
  nowMs: number = Date.now(),
): Set<string> {
  const normalizedTargetSlot = normalizeCustomTimeInput(timeSlot) ?? timeSlot;
  const booked = new Set<string>(SEED_OCCUPIED_BY_SLOT[normalizedTargetSlot] ?? []);

  for (const res of userReservations) {
    if (
      res.requestStatus === 'declined' ||
      res.requestStatus === 'completed' ||
      res.requestStatus === 'no_show_released'
    ) {
      continue;
    }
    // Automatically free table if guest did not check in within 2 hours of booked time
    const release = computeAutoReleaseInfo(res, nowMs);
    if (release.shouldAutoRelease) {
      continue;
    }
    const resSlot = normalizeCustomTimeInput(res.timeSlot) ?? res.timeSlot;
    if (res.dateKey === dateKey && resSlot === normalizedTargetSlot) {
      for (const tableId of res.tableIds) {
        booked.add(tableId);
      }
    }
  }

  return booked;
}

export function toggleTableSelection(
  selectedIds: string[],
  tableId: string,
  bookedIds: Set<string>,
): string[] {
  if (bookedIds.has(tableId)) {
    return selectedIds;
  }
  if (selectedIds.includes(tableId)) {
    return selectedIds.filter((id) => id !== tableId);
  }
  return [...selectedIds, tableId];
}

export function getSelectedSeatCapacity(selectedIds: string[]): number {
  const tableMap = new Map(FLOOR_TABLES.map((t) => [t.id, t.seats]));
  return selectedIds.reduce((sum, id) => sum + (tableMap.get(id) ?? 0), 0);
}

export function computeTableBookingTotal(
  selectedIds: string[],
  durationId: BookingDurationOption['id'] = '90m',
): {
  tablesSubtotal: number;
  durationSurcharge: number;
  total: number;
  breakdown: Array<{ id: string; zoneName: string; seats: number; price: number }>;
} {
  const breakdown: Array<{ id: string; zoneName: string; seats: number; price: number }> = [];
  let tablesSubtotal = 0;

  for (const id of selectedIds) {
    const table = getTableById(id);
    if (!table) continue;
    tablesSubtotal += table.price;
    breakdown.push({
      id: table.id,
      zoneName: getZoneMeta(table.zone).shortLabel,
      seats: table.seats,
      price: table.price,
    });
  }

  const durationOpt =
    BOOKING_DURATION_OPTIONS.find((opt) => opt.id === durationId) ?? BOOKING_DURATION_OPTIONS[0];
  const durationSurcharge = selectedIds.length > 0 ? durationOpt.surcharge : 0;
  const total = Math.round((tablesSubtotal + durationSurcharge) * 100) / 100;

  return {
    tablesSubtotal,
    durationSurcharge,
    total,
    breakdown,
  };
}

export function getReservationPaymentLabel(method: ReservationPaymentMethodId): string {
  switch (method) {
    case 'esewa':
      return 'eSewa Digital Wallet';
    case 'khalti':
      return 'Khalti Wallet';
    case 'fonepay':
      return 'Fonepay QR';
    case 'card':
      return 'Credit / Debit Card';
  }
}

export function validateReservationInput(input: {
  selectedTableIds: string[];
  timeSlot?: string;
  guestName: string;
  guestPhone: string;
}): { valid: boolean; errors: ReservationValidationErrors } {
  const errors: ReservationValidationErrors = {};

  if (input.selectedTableIds.length === 0) {
    errors.tables = 'Please tap at least one available table on the floorplan.';
  }
  if (input.timeSlot !== undefined && input.timeSlot.trim().length === 0) {
    errors.timeSlot = 'Please select what time you want to book.';
  }
  if (input.guestName.trim().length < 2) {
    errors.guestName = 'Please enter the reservation guest name.';
  }
  if (input.guestPhone.replace(/\D/g, '').length < 7) {
    errors.guestPhone = 'Please enter a valid contact phone number.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function validateReservationPaymentInput(input: {
  paymentMethod: ReservationPaymentMethodId;
  walletNumber: string;
  cardholderName: string;
  cardLast4: string;
}): { valid: boolean; errors: ReservationPaymentValidationErrors } {
  const errors: ReservationPaymentValidationErrors = {};

  if (input.paymentMethod === 'esewa' || input.paymentMethod === 'khalti') {
    const digits = input.walletNumber.replace(/\D/g, '');
    const provider = input.paymentMethod === 'esewa' ? 'eSewa' : 'Khalti';
    if (digits.length !== 10) {
      errors.walletNumber = `Enter a valid 10-digit ${provider} mobile number to pay and send request.`;
    }
  } else if (input.paymentMethod === 'card') {
    if (input.cardholderName.trim().length < 2) {
      errors.cardholderName = 'Please enter the cardholder name.';
    }
    if (input.cardLast4.replace(/\D/g, '').length < 4) {
      errors.cardLast4 = 'Please enter the last 4 digits of your card.';
    }
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function generateBookingId(seed: number = Date.now()): string {
  return `RES-${String(seed % 10000).padStart(4, '0')}`;
}
