import 'dotenv/config';
import express, { type Request, type Response, type NextFunction } from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  computeServerOrderQuote,
  expireNoShowReservations,
  getBookedTableIdsForSlot,
  stripUnsafeKeys,
  type ServerMenuLookupItem,
  type ServerPromoLookup,
  type ServerQuoteItemInput,
  type ServerReservationEntry,
} from './src/utils/serverLogic.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, 'data');
const STORE_FILE = path.resolve(DATA_DIR, 'store.json');
const STORE_TMP_FILE = path.resolve(DATA_DIR, 'store.json.tmp');
const STORE_PATH_SAFE =
  STORE_FILE.startsWith(DATA_DIR + path.sep) && STORE_TMP_FILE.startsWith(DATA_DIR + path.sep);
const STARTED_AT_MS = Date.now();

const PORT = Number(process.env.PORT) || 3000;
const HOST = '0.0.0.0';
const IS_PRODUCTION = process.env.NODE_ENV === 'production';

const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const MAX_LOGIN_FAILURES = 8;
const LOCKOUT_MS = 60 * 1000;
const MIN_PASSWORD_LENGTH = 8;
const MAX_COLLECTION_ITEMS = 500;

interface StoredCredential {
  username: string;
  salt: string;
  hash: string;
  updatedAt: string;
}

interface AdminSession {
  username: string;
  expiresAt: number;
}

interface RateLimitEntry {
  failures: number;
  lockedUntil: number;
}

interface SyncMenuItem {
  id: string;
  [key: string]: unknown;
}

interface SyncOrderRecord {
  orderId: string;
  orderStatus?: string;
  [key: string]: unknown;
}

interface SyncReservationRecord {
  bookingId: string;
  requestStatus?: string;
  adminNote?: string;
  [key: string]: unknown;
}

interface SyncCateringRecord {
  inquiryId: string;
  status?: string;
  adminNote?: string;
  [key: string]: unknown;
}

interface SyncPromoCode {
  code: string;
  [key: string]: unknown;
}

interface SyncReviewRecord {
  id: string;
  dishId?: string;
  [key: string]: unknown;
}

interface StoreSyncState {
  bootstrapped: boolean;
  menuItems: SyncMenuItem[];
  orders: SyncOrderRecord[];
  reservations: SyncReservationRecord[];
  cateringInquiries: SyncCateringRecord[];
  promoCodes: SyncPromoCode[];
  settings: Record<string, unknown>;
  guestReviews: SyncReviewRecord[];
  removedGuestReviewIds: string[];
  removedDishCommentIds: Record<string, string[]>;
  updatedAt: string;
}

const VALID_ORDER_STATUSES = new Set([
  'new',
  'accepted',
  'preparing',
  'ready',
  'completed',
  'cancelled',
]);

const VALID_RESERVATION_STATUSES = new Set([
  'request_sent',
  'accepted',
  'declined',
  'seated',
  'completed',
  'no_show_released',
]);

const VALID_CATERING_STATUSES = new Set([
  'pending',
  'quote_sent',
  'approved',
  'declined',
  'completed',
]);

const ALLOWED_IMAGE_PREFIXES = ['/src/assets/', './src/assets/', '/assets/', './assets/'];

function sanitizeImageUrl(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith('//')) return null;
  if (ALLOWED_IMAGE_PREFIXES.some((prefix) => trimmed.startsWith(prefix))) {
    if (trimmed.includes('..')) return null;
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getEnvAdminCredentials(): { username: string; password: string } | null {
  const rawUser = (process.env.ADMIN_USERNAME || '').trim();
  const rawPass = process.env.ADMIN_PASSWORD || '';
  if (!rawPass) return null;
  return {
    username: rawUser || 'admin',
    password: rawPass,
  };
}

function hashPassword(password: string, saltHex?: string): { salt: string; hash: string } {
  const salt = saltHex || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, hash: derived };
}

function safeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) {
    // Burn comparable time even on length mismatch
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function verifyPasswordHash(password: string, cred: StoredCredential): boolean {
  const computed = hashPassword(password, cred.salt).hash;
  return safeEqualStrings(computed, cred.hash);
}

function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || typeof header !== 'string') return null;
  const match = /^Bearer\s+([a-f0-9]{32,128})$/i.exec(header.trim());
  return match ? match[1] : null;
}

function getClientIp(req: Request): string {
  const forwarded = req.headers['x-forwarded-for'];
  if (typeof forwarded === 'string' && forwarded.trim()) {
    return forwarded.split(',')[0].trim();
  }
  return req.socket.remoteAddress || 'unknown';
}

function cleanExpiredSessions(): void {
  const now = Date.now();
  for (const [token, session] of sessions.entries()) {
    if (session.expiresAt <= now) {
      sessions.delete(token);
    }
  }
}

function cleanString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function clampFiniteNumber(value: unknown, min: number, max: number, fallback: number): number {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, num));
}

function upsertById<T>(list: T[], item: T, getId: (entry: T) => string): T[] {
  const id = getId(item);
  const idx = list.findIndex((entry) => getId(entry) === id);
  if (idx >= 0) {
    const next = list.slice();
    next[idx] = { ...next[idx], ...item };
    return next;
  }
  return [item, ...list].slice(0, MAX_COLLECTION_ITEMS);
}

let claimedCredential: StoredCredential | null = null;
const sessions = new Map<string, AdminSession>();
const loginRateLimits = new Map<string, RateLimitEntry>();

const storeState: StoreSyncState = {
  bootstrapped: false,
  menuItems: [],
  orders: [],
  reservations: [],
  cateringInquiries: [],
  promoCodes: [],
  settings: {
    kitchenStatus: 'open',
    announcementBanner: 'Free doorstep delivery on orders above Rs. 1,500 · Use code SANTA10 for 10% off!',
    showAnnouncement: false,
    standardDeliveryFee: 150,
    freeDeliveryThreshold: 1500,
    baseDishTimerMinutes: 5,
    snowDefaultEnabled: true,
    santaSoundDefaultEnabled: true,
  },
  guestReviews: [],
  removedGuestReviewIds: [],
  removedDishCommentIds: {},
  updatedAt: new Date().toISOString(),
};

let persistTimer: NodeJS.Timeout | null = null;

function flushStoreToDisk(): void {
  if (!STORE_PATH_SAFE) return;
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    const serialized = JSON.stringify(storeState, null, 2);
    fs.writeFileSync(STORE_TMP_FILE, serialized, 'utf8');
    fs.renameSync(STORE_TMP_FILE, STORE_FILE);
  } catch (err) {
    console.error('Failed to persist store snapshot:', err instanceof Error ? err.message : err);
  }
}

function scheduleStorePersist(): void {
  if (persistTimer) return;
  persistTimer = setTimeout(() => {
    persistTimer = null;
    flushStoreToDisk();
  }, 250);
  persistTimer.unref();
}

function loadStoreFromDisk(): void {
  if (!STORE_PATH_SAFE || !fs.existsSync(STORE_FILE)) return;
  try {
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<StoreSyncState>;
    if (!parsed || typeof parsed !== 'object') return;
    if (typeof parsed.bootstrapped === 'boolean') storeState.bootstrapped = parsed.bootstrapped;
    if (Array.isArray(parsed.menuItems)) {
      storeState.menuItems = parsed.menuItems.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(parsed.orders)) {
      storeState.orders = parsed.orders.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(parsed.reservations)) {
      storeState.reservations = parsed.reservations.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(parsed.cateringInquiries)) {
      storeState.cateringInquiries = parsed.cateringInquiries.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(parsed.promoCodes)) {
      storeState.promoCodes = parsed.promoCodes.slice(0, 60);
    }
    if (parsed.settings && typeof parsed.settings === 'object' && !Array.isArray(parsed.settings)) {
      storeState.settings = { ...storeState.settings, ...stripUnsafeKeys(parsed.settings) };
    }
    if (Array.isArray(parsed.guestReviews)) {
      storeState.guestReviews = parsed.guestReviews.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(parsed.removedGuestReviewIds)) {
      storeState.removedGuestReviewIds = parsed.removedGuestReviewIds
        .filter((id): id is string => typeof id === 'string')
        .slice(0, MAX_COLLECTION_ITEMS);
    }
    if (
      parsed.removedDishCommentIds &&
      typeof parsed.removedDishCommentIds === 'object' &&
      !Array.isArray(parsed.removedDishCommentIds)
    ) {
      storeState.removedDishCommentIds = stripUnsafeKeys(
        parsed.removedDishCommentIds,
      ) as Record<string, string[]>;
    }
    if (typeof parsed.updatedAt === 'string' && parsed.updatedAt) {
      storeState.updatedAt = parsed.updatedAt;
    }
  } catch (err) {
    console.error('Ignoring unreadable store snapshot:', err instanceof Error ? err.message : err);
  }
}

function touchStore(): void {
  storeState.updatedAt = new Date().toISOString();
  scheduleStorePersist();
}

function sweepExpiredNoShows(): number {
  const { updated, expiredIds } = expireNoShowReservations(
    storeState.reservations as ServerReservationEntry[],
    Date.now(),
  );
  if (expiredIds.length > 0) {
    storeState.reservations = updated as SyncReservationRecord[];
    touchStore();
  }
  return expiredIds.length;
}

const publicWriteWindows = new Map<string, { count: number; resetAt: number }>();
const PUBLIC_WRITE_WINDOW_MS = 60 * 1000;
const PUBLIC_WRITE_MAX_PER_WINDOW = 60;

function publicWriteRateLimit(req: Request, res: Response, next: NextFunction): void {
  const ip = getClientIp(req);
  const now = Date.now();
  const entry = publicWriteWindows.get(ip);
  if (!entry || entry.resetAt <= now) {
    publicWriteWindows.set(ip, { count: 1, resetAt: now + PUBLIC_WRITE_WINDOW_MS });
    next();
    return;
  }
  if (entry.count >= PUBLIC_WRITE_MAX_PER_WINDOW) {
    res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
    return;
  }
  entry.count += 1;
  next();
}

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const entry = loginRateLimits.get(ip);
  if (!entry) return { allowed: true, retryAfterSec: 0 };
  const now = Date.now();
  if (entry.lockedUntil > now) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.lockedUntil - now) / 1000),
    };
  }
  if (entry.lockedUntil > 0 && entry.lockedUntil <= now) {
    loginRateLimits.delete(ip);
  }
  return { allowed: true, retryAfterSec: 0 };
}

function recordLoginFailure(ip: string): void {
  const now = Date.now();
  const current = loginRateLimits.get(ip) || { failures: 0, lockedUntil: 0 };
  const nextFailures = current.failures + 1;
  if (nextFailures >= MAX_LOGIN_FAILURES) {
    loginRateLimits.set(ip, { failures: 0, lockedUntil: now + LOCKOUT_MS });
  } else {
    loginRateLimits.set(ip, { failures: nextFailures, lockedUntil: 0 });
  }
}

function clearLoginFailures(ip: string): void {
  loginRateLimits.delete(ip);
}

function issueSession(username: string): string {
  cleanExpiredSessions();
  const token = crypto.randomBytes(32).toString('hex');
  sessions.set(token, {
    username,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return token;
}

interface AuthedRequest extends Request {
  adminUsername?: string;
  adminToken?: string;
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction): void {
  cleanExpiredSessions();
  const token = extractBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Authentication required.' });
    return;
  }
  const session = sessions.get(token);
  if (!session || session.expiresAt <= Date.now()) {
    sessions.delete(token);
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  req.adminUsername = session.username;
  req.adminToken = token;
  next();
}

function getAuthMeta() {
  const envCred = getEnvAdminCredentials();
  if (envCred) {
    return {
      configured: true,
      envManaged: true,
      mode: 'login' as const,
      defaultUsername: envCred.username,
    };
  }
  if (claimedCredential) {
    return {
      configured: true,
      envManaged: false,
      mode: 'login' as const,
      defaultUsername: claimedCredential.username,
    };
  }
  return {
    configured: false,
    envManaged: false,
    mode: 'setup' as const,
    defaultUsername: 'admin',
  };
}

function normalizeMenuPayload(raw: Record<string, unknown>, existingId?: string): { item?: SyncMenuItem; error?: string } {
  const name = cleanString(raw.name, 90);
  if (!name) return { error: 'Dish name is required.' };
  const category = cleanString(raw.category, 40);
  const validCategories = new Set([
    'Nepali Specials',
    'Starters',
    'Main Course',
    'Wood-Fired Pizza',
    'Desserts & Drinks',
  ]);
  if (!validCategories.has(category)) {
    return { error: 'Please select a valid menu category.' };
  }
  const image = sanitizeImageUrl(raw.image);
  if (!image) {
    return { error: 'Image must be an https/http URL or a verified local menu asset.' };
  }
  const price = Math.round(clampFiniteNumber(raw.price, 1, 100000, NaN));
  if (!Number.isFinite(price)) return { error: 'Please enter a valid price in NPR.' };
  const rating = Number(clampFiniteNumber(raw.rating, 1, 5, 4.9).toFixed(1));
  const reviewCount = Math.round(clampFiniteNumber(raw.reviewCount, 0, 10000, 1));
  const prepTime = cleanString(raw.prepTime, 24) || '15 mins';
  const timerMinutes = Math.round(clampFiniteNumber(raw.timerMinutes, 3, 30, 5));
  const calories = cleanString(raw.calories, 24) || '450 kcal';
  const description = cleanString(raw.description, 360);
  if (!description) return { error: 'Short description is required.' };
  const dietaryTag =
    raw.dietaryTag === 'Veg' || raw.dietaryTag === 'Spicy' || raw.dietaryTag === "Chef's Special"
      ? raw.dietaryTag
      : "Chef's Special";
  const chefNote = cleanString(raw.chefNote, 240) || 'Prepared fresh to order in our open kitchen.';
  const ingredients = Array.isArray(raw.ingredients)
    ? raw.ingredients.map((v) => cleanString(v, 48)).filter(Boolean).slice(0, 16)
    : [];
  const searchKeywords = Array.isArray(raw.searchKeywords)
    ? raw.searchKeywords.map((v) => cleanString(v, 40).toLowerCase()).filter(Boolean).slice(0, 18)
    : undefined;

  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  const id = existingId || cleanString(raw.id, 60) || `${slug || 'dish'}-${crypto.randomBytes(2).toString('hex')}`;

  return {
    item: {
      id,
      name,
      category,
      dietaryTag,
      description,
      price,
      rating,
      reviewCount,
      prepTime,
      timerMinutes,
      calories,
      ingredients: ingredients.length > 0 ? ingredients : ['Fresh local ingredients', 'House spice blend'],
      chefNote,
      image,
      imageAlt: cleanString(raw.imageAlt, 140) || `${name} served fresh at Saffron & Hearth`,
      searchKeywords: searchKeywords && searchKeywords.length > 0 ? searchKeywords : undefined,
      available: raw.available !== false,
    },
  };
}

function normalizePromoPayload(raw: Record<string, unknown>): { promo?: SyncPromoCode; error?: string } {
  const code = cleanString(raw.code, 16).toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (code.length < 3) return { error: 'Promo code must be at least 3 letters/numbers.' };
  const title = cleanString(raw.title, 80) || `${code} Offer`;
  const description = cleanString(raw.description, 160) || 'Special discount applied at checkout.';
  const percentOff = Math.round(clampFiniteNumber(raw.percentOff, 1, 70, 10));
  const minSubtotalNpr = Math.round(clampFiniteNumber(raw.minSubtotalNpr, 0, 100000, 0));
  const maxDiscountNpr = Math.round(clampFiniteNumber(raw.maxDiscountNpr, 50, 50000, 500));

  return {
    promo: {
      code,
      title,
      description,
      percentOff,
      minSubtotalNpr,
      maxDiscountNpr,
      active: raw.active !== false,
    },
  };
}

async function createApp() {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);

  // Basic security headers for API responses
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '1mb' }));

  // Load persisted state snapshot & clear expired holds on boot
  loadStoreFromDisk();
  sweepExpiredNoShows();

  // --- Public Health & Storefront Endpoints ---
  app.get('/api/health', (_req, res) => {
    res.json({
      ok: true,
      uptimeSec: Math.round((Date.now() - STARTED_AT_MS) / 1000),
      updatedAt: storeState.updatedAt,
      persisted: STORE_PATH_SAFE,
      bootstrapped: storeState.bootstrapped,
    });
  });

  app.get('/api/store/summary', (_req, res) => {
    sweepExpiredNoShows();
    const availableMenuCount = storeState.menuItems.filter((m) => m.available !== false).length;
    const activePromoCodes = storeState.promoCodes.filter((p) => p.active !== false);
    res.json({
      kitchenStatus: storeState.settings.kitchenStatus || 'open',
      showAnnouncement: Boolean(storeState.settings.showAnnouncement),
      announcementBanner: cleanString(storeState.settings.announcementBanner, 240),
      standardDeliveryFee: Number(storeState.settings.standardDeliveryFee ?? 150),
      freeDeliveryThreshold: Number(storeState.settings.freeDeliveryThreshold ?? 1500),
      baseDishTimerMinutes: Number(storeState.settings.baseDishTimerMinutes ?? 5),
      availableMenuCount,
      activePromoCodes,
      updatedAt: storeState.updatedAt,
    });
  });

  app.get('/api/store/tables/availability', (req, res) => {
    sweepExpiredNoShows();
    const dateKey = cleanString(req.query.dateKey, 16);
    const timeSlot = cleanString(req.query.timeSlot, 24);
    const booked = getBookedTableIdsForSlot(
      storeState.reservations as ServerReservationEntry[],
      dateKey,
      timeSlot,
    );
    res.json({
      dateKey,
      timeSlot,
      booked,
      updatedAt: storeState.updatedAt,
    });
  });

  app.post('/api/store/orders/quote', publicWriteRateLimit, (req, res) => {
    const body = req.body || {};
    const fulfillmentType =
      body.fulfillmentType === 'table' || body.fulfillmentType === 'room'
        ? body.fulfillmentType
        : 'delivery';
    const items = Array.isArray(body.items) ? (body.items as ServerQuoteItemInput[]) : [];
    const menuItems = storeState.menuItems as unknown as ServerMenuLookupItem[];
    const promoCodes = storeState.promoCodes as unknown as ServerPromoLookup[];
    const { quote, error } = computeServerOrderQuote({
      items,
      menuItems,
      promoCodes,
      fulfillmentType,
      promoCode: typeof body.promoCode === 'string' ? body.promoCode : undefined,
      tipAmount: body.tipAmount,
      standardDeliveryFee: Number(storeState.settings.standardDeliveryFee ?? 150),
      freeDeliveryThreshold: Number(storeState.settings.freeDeliveryThreshold ?? 1500),
    });
    if (error || !quote) {
      res.status(400).json({ error: error || 'Unable to calculate order quote.' });
      return;
    }
    res.json({ ok: true, quote });
  });

  // --- Admin Auth Endpoints ---
  app.get('/api/admin/auth/status', (_req, res) => {
    res.json(getAuthMeta());
  });

  app.post('/api/admin/auth/setup', (req, res) => {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({ error: `Too many attempts. Try again in ${rate.retryAfterSec}s.` });
      return;
    }

    if (getEnvAdminCredentials()) {
      res.status(409).json({ error: 'Admin account is already configured via server secrets.' });
      return;
    }
    if (claimedCredential) {
      res.status(409).json({ error: 'Admin account is already claimed. Please sign in.' });
      return;
    }

    const username = cleanString(req.body?.username, 40);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmPassword = typeof req.body?.confirmPassword === 'string' ? req.body.confirmPassword : password;

    if (username.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(username)) {
      res.status(400).json({ error: 'Username must be at least 3 characters (letters, numbers, ., _, -).' });
      return;
    }
    if (password.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
      return;
    }
    if (password !== confirmPassword) {
      res.status(400).json({ error: 'Passwords do not match.' });
      return;
    }

    const { salt, hash } = hashPassword(password);
    claimedCredential = {
      username,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    const token = issueSession(username);
    clearLoginFailures(ip);
    res.status(201).json({ token, username, envManaged: false });
  });

  app.post('/api/admin/auth/login', (req, res) => {
    const ip = getClientIp(req);
    const rate = checkRateLimit(ip);
    if (!rate.allowed) {
      res.status(429).json({ error: `Too many failed attempts. Please wait ${rate.retryAfterSec}s.` });
      return;
    }

    const username = cleanString(req.body?.username, 60);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    const envCred = getEnvAdminCredentials();
    if (envCred) {
      const userOk = safeEqualStrings(username.toLowerCase(), envCred.username.toLowerCase());
      const passOk = safeEqualStrings(password, envCred.password);
      if (!userOk || !passOk) {
        recordLoginFailure(ip);
        res.status(401).json({ error: 'Invalid username or password.' });
        return;
      }
      clearLoginFailures(ip);
      const token = issueSession(envCred.username);
      res.json({ token, username: envCred.username, envManaged: true });
      return;
    }

    if (!claimedCredential) {
      res.status(409).json({ error: 'Admin account not set up yet. Complete first-run setup first.' });
      return;
    }

    const userOk = safeEqualStrings(username.toLowerCase(), claimedCredential.username.toLowerCase());
    const passOk = verifyPasswordHash(password, claimedCredential);
    if (!userOk || !passOk) {
      recordLoginFailure(ip);
      res.status(401).json({ error: 'Invalid username or password.' });
      return;
    }

    clearLoginFailures(ip);
    const token = issueSession(claimedCredential.username);
    res.json({ token, username: claimedCredential.username, envManaged: false });
  });

  app.post('/api/admin/auth/logout', (req, res) => {
    const token = extractBearerToken(req);
    if (token) sessions.delete(token);
    res.json({ ok: true });
  });

  app.get('/api/admin/me', requireAdmin, (req: AuthedRequest, res) => {
    res.json({
      username: req.adminUsername,
      envManaged: Boolean(getEnvAdminCredentials()),
    });
  });

  app.post('/api/admin/auth/credentials', requireAdmin, (req: AuthedRequest, res) => {
    if (getEnvAdminCredentials()) {
      res.status(403).json({
        error: 'Credentials are managed by server environment secrets (ADMIN_USERNAME / ADMIN_PASSWORD). Update them in Settings -> Secrets.',
      });
      return;
    }
    if (!claimedCredential) {
      res.status(400).json({ error: 'No local admin credential configured.' });
      return;
    }

    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newUsername = cleanString(req.body?.newUsername, 40) || claimedCredential.username;
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!verifyPasswordHash(currentPassword, claimedCredential)) {
      res.status(401).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (newUsername.length < 3 || !/^[a-zA-Z0-9._-]+$/.test(newUsername)) {
      res.status(400).json({ error: 'Username must be at least 3 characters (letters, numbers, ., _, -).' });
      return;
    }
    if (newPassword.length < MIN_PASSWORD_LENGTH) {
      res.status(400).json({ error: `New password must be at least ${MIN_PASSWORD_LENGTH} characters long.` });
      return;
    }

    const { salt, hash } = hashPassword(newPassword);
    claimedCredential = {
      username: newUsername,
      salt,
      hash,
      updatedAt: new Date().toISOString(),
    };
    // Rotate sessions except keep issuing a fresh token for the caller
    sessions.clear();
    const token = issueSession(newUsername);
    res.json({ token, username: newUsername, ok: true });
  });

  // --- Public Storefront Sync Endpoints ---
  app.get('/api/store/sync', (req, res) => {
    const since = typeof req.query.since === 'string' ? req.query.since : '';
    if (since && storeState.bootstrapped && since === storeState.updatedAt) {
      res.json({
        unchanged: true,
        bootstrapped: storeState.bootstrapped,
        updatedAt: storeState.updatedAt,
      });
      return;
    }
    res.json(storeState);
  });

  app.post('/api/store/bootstrap', (req, res) => {
    if (storeState.bootstrapped) {
      res.json({ ok: true, alreadyBootstrapped: true, updatedAt: storeState.updatedAt });
      return;
    }
    const body = req.body || {};
    if (Array.isArray(body.menuItems) && body.menuItems.length > 0) {
      storeState.menuItems = body.menuItems.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(body.orders)) {
      storeState.orders = body.orders.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(body.reservations)) {
      storeState.reservations = body.reservations.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(body.cateringInquiries)) {
      storeState.cateringInquiries = body.cateringInquiries.slice(0, MAX_COLLECTION_ITEMS);
    }
    if (Array.isArray(body.promoCodes) && body.promoCodes.length > 0) {
      storeState.promoCodes = body.promoCodes.slice(0, 60);
    }
    if (body.settings && typeof body.settings === 'object') {
      storeState.settings = { ...storeState.settings, ...body.settings };
    }
    if (Array.isArray(body.guestReviews)) {
      storeState.guestReviews = body.guestReviews.slice(0, MAX_COLLECTION_ITEMS);
    }
    storeState.bootstrapped = true;
    touchStore();
    res.json({ ok: true, alreadyBootstrapped: false, updatedAt: storeState.updatedAt });
  });

  app.post('/api/store/events/order', publicWriteRateLimit, (req, res) => {
    const order = req.body?.order;
    if (!order || typeof order !== 'object' || typeof order.orderId !== 'string' || !order.orderId.trim()) {
      res.status(400).json({ error: 'Invalid order payload.' });
      return;
    }
    const cleaned = stripUnsafeKeys(order as Record<string, unknown>);
    const sanitized: SyncOrderRecord = {
      ...cleaned,
      orderId: cleanString(cleaned.orderId, 48),
      orderStatus: typeof cleaned.orderStatus === 'string' && VALID_ORDER_STATUSES.has(cleaned.orderStatus)
        ? cleaned.orderStatus
        : 'new',
    };
    storeState.orders = upsertById(storeState.orders, sanitized, (o) => o.orderId);
    touchStore();
    res.status(201).json({ ok: true, order: sanitized });
  });

  app.post('/api/store/events/reservation', publicWriteRateLimit, (req, res) => {
    const reservation = req.body?.reservation;
    if (!reservation || typeof reservation !== 'object' || typeof reservation.bookingId !== 'string' || !reservation.bookingId.trim()) {
      res.status(400).json({ error: 'Invalid reservation payload.' });
      return;
    }
    const cleaned = stripUnsafeKeys(reservation as Record<string, unknown>);
    const sanitized: SyncReservationRecord = {
      ...cleaned,
      bookingId: cleanString(cleaned.bookingId, 48),
      requestStatus: typeof cleaned.requestStatus === 'string' && VALID_RESERVATION_STATUSES.has(cleaned.requestStatus)
        ? cleaned.requestStatus
        : 'request_sent',
    };
    storeState.reservations = upsertById(storeState.reservations, sanitized, (r) => r.bookingId);
    touchStore();
    res.status(201).json({ ok: true, reservation: sanitized });
  });

  app.post('/api/store/events/catering', publicWriteRateLimit, (req, res) => {
    const inquiry = req.body?.inquiry;
    if (!inquiry || typeof inquiry !== 'object' || typeof inquiry.inquiryId !== 'string' || !inquiry.inquiryId.trim()) {
      res.status(400).json({ error: 'Invalid catering payload.' });
      return;
    }
    const cleaned = stripUnsafeKeys(inquiry as Record<string, unknown>);
    const sanitized: SyncCateringRecord = {
      ...cleaned,
      inquiryId: cleanString(cleaned.inquiryId, 48),
      status: typeof cleaned.status === 'string' && VALID_CATERING_STATUSES.has(cleaned.status)
        ? cleaned.status
        : 'pending',
    };
    storeState.cateringInquiries = upsertById(storeState.cateringInquiries, sanitized, (c) => c.inquiryId);
    touchStore();
    res.status(201).json({ ok: true, inquiry: sanitized });
  });

  app.post('/api/store/events/review', publicWriteRateLimit, (req, res) => {
    const review = req.body?.review;
    if (!review || typeof review !== 'object' || typeof review.id !== 'string' || !review.id.trim()) {
      res.status(400).json({ error: 'Invalid review payload.' });
      return;
    }
    const cleaned = stripUnsafeKeys(review as Record<string, unknown>);
    const sanitized: SyncReviewRecord = {
      ...cleaned,
      id: cleanString(cleaned.id, 60),
    };
    storeState.guestReviews = upsertById(storeState.guestReviews, sanitized, (r) => r.id);
    touchStore();
    res.status(201).json({ ok: true, review: sanitized });
  });

  // --- Protected Admin CRUD Endpoints ---
  app.get('/api/admin/state', requireAdmin, (_req, res) => {
    sweepExpiredNoShows();
    res.json(storeState);
  });

  app.get('/api/admin/analytics', requireAdmin, (_req, res) => {
    sweepExpiredNoShows();
    const orderStatusCounts: Record<string, number> = {};
    let orderRevenueNpr = 0;
    const dishCounts = new Map<string, number>();

    for (const o of storeState.orders) {
      const status = typeof o.orderStatus === 'string' ? o.orderStatus : 'new';
      orderStatusCounts[status] = (orderStatusCounts[status] || 0) + 1;
      const totals = o.totals as { total?: unknown } | undefined;
      if (status !== 'cancelled' && totals && typeof totals.total === 'number' && Number.isFinite(totals.total)) {
        orderRevenueNpr += totals.total;
      }
      if (Array.isArray(o.items)) {
        for (const item of o.items) {
          if (item && typeof item === 'object' && typeof (item as { name?: unknown }).name === 'string') {
            const name = (item as { name: string }).name;
            const qty = Number((item as { quantity?: unknown }).quantity) || 1;
            dishCounts.set(name, (dishCounts.get(name) || 0) + qty);
          }
        }
      }
    }

    const reservationStatusCounts: Record<string, number> = {};
    let depositRevenueNpr = 0;
    for (const r of storeState.reservations) {
      const status = typeof r.requestStatus === 'string' ? r.requestStatus : 'request_sent';
      reservationStatusCounts[status] = (reservationStatusCounts[status] || 0) + 1;
      if (status !== 'declined' && typeof r.bookingFee === 'number' && Number.isFinite(r.bookingFee)) {
        depositRevenueNpr += r.bookingFee;
      }
    }

    const cateringPendingCount = storeState.cateringInquiries.filter(
      (c) => !c.status || c.status === 'pending' || c.status === 'quote_sent',
    ).length;

    const topDishes = Array.from(dishCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, quantity]) => ({ name, quantity }));

    res.json({
      orderRevenueNpr: Math.round(orderRevenueNpr),
      depositRevenueNpr: Math.round(depositRevenueNpr),
      totalRevenueNpr: Math.round(orderRevenueNpr + depositRevenueNpr),
      totalOrders: storeState.orders.length,
      orderStatusCounts,
      totalReservations: storeState.reservations.length,
      reservationStatusCounts,
      totalCatering: storeState.cateringInquiries.length,
      cateringPendingCount,
      availableDishCount: storeState.menuItems.filter((m) => m.available !== false).length,
      soldOutDishCount: storeState.menuItems.filter((m) => m.available === false).length,
      topDishes,
      updatedAt: storeState.updatedAt,
    });
  });

  app.post('/api/admin/menu', requireAdmin, (req, res) => {
    const { item, error } = normalizeMenuPayload(req.body || {});
    if (error || !item) {
      res.status(400).json({ error: error || 'Invalid dish data.' });
      return;
    }
    if (storeState.menuItems.some((existing) => existing.id === item.id)) {
      item.id = `${item.id}-${crypto.randomBytes(2).toString('hex')}`;
    }
    storeState.menuItems = [item, ...storeState.menuItems].slice(0, MAX_COLLECTION_ITEMS);
    touchStore();
    res.status(201).json({ ok: true, item });
  });

  app.put('/api/admin/menu/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    const existing = storeState.menuItems.find((entry) => entry.id === id);
    if (!existing) {
      // Allow toggle/update if server restarted before bootstrap pushed item
      const { item, error } = normalizeMenuPayload({ ...(req.body || {}), id }, id);
      if (error || !item) {
        res.status(400).json({ error: error || 'Dish not found.' });
        return;
      }
      storeState.menuItems = [item, ...storeState.menuItems].slice(0, MAX_COLLECTION_ITEMS);
      touchStore();
      res.json({ ok: true, item });
      return;
    }
    const merged = { ...existing, ...(req.body || {}) };
    const { item, error } = normalizeMenuPayload(merged, id);
    if (error || !item) {
      res.status(400).json({ error: error || 'Invalid dish update.' });
      return;
    }
    storeState.menuItems = storeState.menuItems.map((entry) => (entry.id === id ? item : entry));
    touchStore();
    res.json({ ok: true, item });
  });

  app.delete('/api/admin/menu/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    storeState.menuItems = storeState.menuItems.filter((entry) => entry.id !== id);
    touchStore();
    res.json({ ok: true, deletedId: id });
  });

  app.patch('/api/admin/orders/:orderId/status', requireAdmin, (req, res) => {
    const orderId = cleanString(req.params.orderId, 60);
    const status = cleanString(req.body?.status, 30);
    if (!VALID_ORDER_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid order status.' });
      return;
    }
    const found = storeState.orders.find((o) => o.orderId === orderId);
    if (found) {
      found.orderStatus = status;
    } else if (req.body?.order && typeof req.body.order === 'object') {
      storeState.orders = upsertById(
        storeState.orders,
        { ...req.body.order, orderId, orderStatus: status },
        (o) => o.orderId,
      );
    } else {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    touchStore();
    res.json({ ok: true, orderId, orderStatus: status });
  });

  app.patch('/api/admin/reservations/:bookingId/status', requireAdmin, (req, res) => {
    const bookingId = cleanString(req.params.bookingId, 60);
    const status = cleanString(req.body?.status, 30);
    if (!VALID_RESERVATION_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid reservation status.' });
      return;
    }
    const adminNote = typeof req.body?.adminNote === 'string' ? cleanString(req.body.adminNote, 240) : undefined;
    const autoReleaseAtMs =
      typeof req.body?.autoReleaseAtMs === 'number' && Number.isFinite(req.body.autoReleaseAtMs)
        ? req.body.autoReleaseAtMs
        : undefined;
    const bookedForMs =
      typeof req.body?.bookedForMs === 'number' && Number.isFinite(req.body.bookedForMs)
        ? req.body.bookedForMs
        : undefined;
    const found = storeState.reservations.find((r) => r.bookingId === bookingId);
    if (found) {
      found.requestStatus = status;
      if (adminNote !== undefined) found.adminNote = adminNote;
      if (autoReleaseAtMs !== undefined) found.autoReleaseAtMs = autoReleaseAtMs;
      if (bookedForMs !== undefined) found.bookedForMs = bookedForMs;
    } else if (req.body?.reservation && typeof req.body.reservation === 'object') {
      storeState.reservations = upsertById(
        storeState.reservations,
        {
          ...req.body.reservation,
          bookingId,
          requestStatus: status,
          adminNote,
          ...(autoReleaseAtMs !== undefined ? { autoReleaseAtMs } : {}),
          ...(bookedForMs !== undefined ? { bookedForMs } : {}),
        },
        (r) => r.bookingId,
      );
    } else {
      res.status(404).json({ error: 'Reservation not found.' });
      return;
    }
    touchStore();
    res.json({ ok: true, bookingId, requestStatus: status, adminNote, autoReleaseAtMs, bookedForMs });
  });

  app.post('/api/admin/reservations', requireAdmin, (req, res) => {
    const reservation = req.body?.reservation;
    if (!reservation || typeof reservation !== 'object') {
      res.status(400).json({ error: 'Invalid reservation payload.' });
      return;
    }
    const bookingId = cleanString(reservation.bookingId, 48) || `TB-${Math.floor(1000 + Math.random() * 9000)}`;
    const status = typeof reservation.requestStatus === 'string' && VALID_RESERVATION_STATUSES.has(reservation.requestStatus)
      ? reservation.requestStatus
      : 'accepted';
    const record: SyncReservationRecord = {
      ...reservation,
      bookingId,
      requestStatus: status,
    };
    storeState.reservations = upsertById(storeState.reservations, record, (r) => r.bookingId);
    touchStore();
    res.status(201).json({ ok: true, reservation: record });
  });

  app.patch('/api/admin/catering/:inquiryId/status', requireAdmin, (req, res) => {
    const inquiryId = cleanString(req.params.inquiryId, 60);
    const status = cleanString(req.body?.status, 30);
    if (!VALID_CATERING_STATUSES.has(status)) {
      res.status(400).json({ error: 'Invalid catering status.' });
      return;
    }
    const adminNote = typeof req.body?.adminNote === 'string' ? cleanString(req.body.adminNote, 240) : undefined;
    const found = storeState.cateringInquiries.find((c) => c.inquiryId === inquiryId);
    if (found) {
      found.status = status;
      if (adminNote !== undefined) found.adminNote = adminNote;
    } else if (req.body?.inquiry && typeof req.body.inquiry === 'object') {
      storeState.cateringInquiries = upsertById(
        storeState.cateringInquiries,
        { ...req.body.inquiry, inquiryId, status, adminNote },
        (c) => c.inquiryId,
      );
    } else {
      res.status(404).json({ error: 'Catering inquiry not found.' });
      return;
    }
    touchStore();
    res.json({ ok: true, inquiryId, status, adminNote });
  });

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const raw = req.body || {};
    const kitchenStatus = raw.kitchenStatus === 'busy' || raw.kitchenStatus === 'closed' ? raw.kitchenStatus : 'open';
    const existingGiftTrigger =
      typeof storeState.settings.giftDropTrigger === 'number' &&
      Number.isFinite(storeState.settings.giftDropTrigger)
        ? storeState.settings.giftDropTrigger
        : undefined;
    const nextGiftTrigger =
      typeof raw.giftDropTrigger === 'number' && Number.isFinite(raw.giftDropTrigger) && raw.giftDropTrigger > 0
        ? Math.round(raw.giftDropTrigger)
        : existingGiftTrigger;
    storeState.settings = {
      kitchenStatus,
      announcementBanner: cleanString(raw.announcementBanner, 200),
      showAnnouncement: Boolean(raw.showAnnouncement),
      standardDeliveryFee: Math.round(clampFiniteNumber(raw.standardDeliveryFee, 0, 2000, 150)),
      freeDeliveryThreshold: Math.round(clampFiniteNumber(raw.freeDeliveryThreshold, 0, 25000, 1500)),
      baseDishTimerMinutes: Math.round(clampFiniteNumber(raw.baseDishTimerMinutes, 2, 30, 5)),
      snowDefaultEnabled: raw.snowDefaultEnabled !== false,
      santaSoundDefaultEnabled: raw.santaSoundDefaultEnabled !== false,
      ...(nextGiftTrigger !== undefined ? { giftDropTrigger: nextGiftTrigger } : {}),
    };
    touchStore();
    res.json({ ok: true, settings: storeState.settings });
  });

  app.post('/api/admin/promos', requireAdmin, (req, res) => {
    const { promo, error } = normalizePromoPayload(req.body || {});
    if (error || !promo) {
      res.status(400).json({ error: error || 'Invalid promo code.' });
      return;
    }
    storeState.promoCodes = upsertById(storeState.promoCodes, promo, (p) => p.code);
    touchStore();
    res.status(201).json({ ok: true, promo });
  });

  app.post('/api/admin/promos/restore-defaults', requireAdmin, (req, res) => {
    const mode = req.body?.mode === 'santa' ? 'santa' : 'all';
    const defaultSanta: SyncPromoCode = {
      code: 'SANTA10',
      title: "Santa's Hearth Gift",
      description: '10% off food orders of Rs. 400 or more (up to Rs. 500 off).',
      percentOff: 10,
      minSubtotalNpr: 400,
      maxDiscountNpr: 500,
      active: true,
    };
    const defaultFeast: SyncPromoCode = {
      code: 'FEAST15',
      title: 'Weekend Family Feast',
      description: '15% off orders above Rs. 2,000 (up to Rs. 750 off).',
      percentOff: 15,
      minSubtotalNpr: 2000,
      maxDiscountNpr: 750,
      active: true,
    };
    const toRestore = mode === 'santa' ? [defaultSanta] : [defaultSanta, defaultFeast];
    for (const promo of toRestore) {
      storeState.promoCodes = upsertById(
        storeState.promoCodes,
        promo,
        (p) => String(p.code || '').toUpperCase(),
      );
    }
    touchStore();
    res.json({ ok: true, mode, promoCodes: storeState.promoCodes });
  });

  app.put('/api/admin/promos/:code', requireAdmin, (req, res) => {
    const code = cleanString(req.params.code, 24).toUpperCase();
    const existing = storeState.promoCodes.find((p) => p.code.toUpperCase() === code);
    const { promo, error } = normalizePromoPayload({ ...(existing || {}), ...(req.body || {}), code });
    if (error || !promo) {
      res.status(400).json({ error: error || 'Invalid promo update.' });
      return;
    }
    storeState.promoCodes = upsertById(storeState.promoCodes, promo, (p) => p.code.toUpperCase());
    touchStore();
    res.json({ ok: true, promo });
  });

  app.delete('/api/admin/promos/:code', requireAdmin, (req, res) => {
    const code = cleanString(req.params.code, 24).toUpperCase();
    storeState.promoCodes = storeState.promoCodes.filter((p) => p.code.toUpperCase() !== code);
    touchStore();
    res.json({ ok: true, deletedCode: code });
  });

  app.delete('/api/admin/reviews/guest/:id', requireAdmin, (req, res) => {
    const id = cleanString(req.params.id, 80);
    if (!storeState.removedGuestReviewIds.includes(id)) {
      storeState.removedGuestReviewIds = [...storeState.removedGuestReviewIds, id];
    }
    storeState.guestReviews = storeState.guestReviews.filter((r) => r.id !== id);
    touchStore();
    res.json({ ok: true, deletedId: id });
  });

  app.delete('/api/admin/reviews/dish/:dishId/:id', requireAdmin, (req, res) => {
    const dishId = cleanString(req.params.dishId, 80);
    const id = cleanString(req.params.id, 80);
    const current = storeState.removedDishCommentIds[dishId] || [];
    if (!current.includes(id)) {
      storeState.removedDishCommentIds[dishId] = [...current, id];
    }
    touchStore();
    res.json({ ok: true, dishId, deletedId: id });
  });

  // Unknown API route guard
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global error handler (prevents leaking stack traces or internal paths)
  app.use((err: unknown, req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    const status =
      err && typeof err === 'object' && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
        ? (err as { status: number }).status
        : 500;
    if (req.path.startsWith('/api')) {
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: status === 400 ? 'Invalid JSON request body.' : 'Unexpected server error.',
      });
      return;
    }
    next(err);
  });

  // --- Frontend Serving (Vite Dev Middleware or Built Dist) ---
  if (!IS_PRODUCTION) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.join(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    } else {
      app.get('*', (_req, res) => {
        res.status(503).send('Build output not found. Run npm run build first.');
      });
    }
  }

  // Periodic background sweep for 2-hour no-show auto-releases
  const sweepTimer = setInterval(() => {
    sweepExpiredNoShows();
  }, 60_000);
  sweepTimer.unref();

  const server = app.listen(PORT, HOST, () => {
    console.log(`Saffron & Hearth server listening on http://${HOST}:${PORT}`);
  });

  const handleShutdown = () => {
    clearInterval(sweepTimer);
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
    }
    flushStoreToDisk();
    server.close(() => process.exit(0));
  };
  process.once('SIGTERM', handleShutdown);
  process.once('SIGINT', handleShutdown);
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
