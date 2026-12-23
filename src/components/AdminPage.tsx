import {
  ArrowLeft,
  CalendarCheck,
  ChefHat,
  Check,
  Clock,
  Download,
  Eye,
  EyeOff,
  Gift,
  LayoutDashboard,
  Lock,
  LogOut,
  MapPin,
  Menu,
  MessageSquare,
  Moon,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  MENU_CATEGORIES,
  type DietaryTag,
  type DishCategory,
  type DishComment,
  type GuestReview,
  type MenuItem,
} from '../data/restaurantData';
import {
  VERIFIED_DISH_IMAGE_GALLERY,
  buildMenuItemFromInput,
  computeAdminKpis,
  getCateringStatusLabel,
  getOrderStatusLabel,
  getReservationStatusLabel,
  sanitizeImageUrl,
  validateAdminDishInput,
  validateAdminPromoInput,
  type AdminDishInput,
  type AdminPromoCode,
  type KitchenOpenStatus,
  type StoreSettings,
} from '../utils/admin';
import type { CateringInquiryRecord, CateringRequestStatus } from '../utils/catering';
import type { CompletedOrderReceipt, OrderStatus } from '../utils/checkout';
import { formatPrice } from '../utils/menu';
import {
  FLOOR_TABLES,
  NO_SHOW_GRACE_HOURS,
  NO_SHOW_GRACE_MS,
  RESERVATION_TIME_SLOTS,
  VENUE_ZONES,
  computeAutoReleaseInfo,
  formatLocalDateKey,
  getZoneMeta,
  parseBookingStartMs,
  type ReservationRequestStatus,
  type TableReservationRecord,
} from '../utils/reservations';

type AdminTabId =
  | 'overview'
  | 'menu'
  | 'bookings'
  | 'orders'
  | 'catering'
  | 'settings'
  | 'reviews'
  | 'account';

interface AuthStatusInfo {
  configured: boolean;
  envManaged: boolean;
  mode: 'login' | 'setup';
  defaultUsername: string;
}

export interface AdminPageProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  adminToken: string | null;
  adminUsername: string | null;
  adminEnvManaged: boolean;
  onAuthChange: (session: { token: string; username: string; envManaged: boolean } | null) => void;
  onBackToStorefront: () => void;
  onRefreshFromServer: () => Promise<void>;
  menuItems: MenuItem[];
  orders: CompletedOrderReceipt[];
  reservations: TableReservationRecord[];
  cateringInquiries: CateringInquiryRecord[];
  promoCodes: AdminPromoCode[];
  storeSettings: StoreSettings;
  guestReviews: GuestReview[];
  dishCommentsMap: Record<string, DishComment[]>;
  onSaveDish: (item: MenuItem, isNew: boolean) => Promise<void>;
  onDeleteDish: (id: string) => Promise<void>;
  onToggleDishAvailability: (item: MenuItem) => Promise<void>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<void>;
  onUpdateReservationStatus: (
    bookingId: string,
    status: ReservationRequestStatus,
    adminNote?: string,
    overrides?: { bookedForMs?: number; autoReleaseAtMs?: number },
  ) => Promise<void>;
  onCreateWalkInReservation: (record: TableReservationRecord) => Promise<void>;
  onUpdateCateringStatus: (
    inquiryId: string,
    status: CateringRequestStatus,
    adminNote?: string,
  ) => Promise<void>;
  onSaveStoreSettings: (next: StoreSettings) => Promise<void>;
  onSavePromoCode: (promo: AdminPromoCode) => Promise<void>;
  onDeletePromoCode: (code: string) => Promise<void>;
  onRestoreGiftOffers: (mode: 'santa' | 'all') => Promise<void>;
  onReplaySantaGiftDrop: () => Promise<void>;
  onDeleteGuestReview: (reviewId: string) => Promise<void>;
  onDeleteDishComment: (dishId: string, commentId: string) => Promise<void>;
  onNotify: (title: string, description: string, tone?: 'accent' | 'fresh') => void;
}

const DISH_CATEGORIES: DishCategory[] = [
  'Nepali Specials',
  'Starters',
  'Main Course',
  'Wood-Fired Pizza',
  'Desserts & Drinks',
];

const DIETARY_TAGS: DietaryTag[] = ['Veg', 'Spicy', "Chef's Special"];

const EMPTY_DISH_INPUT: AdminDishInput = {
  name: '',
  category: 'Nepali Specials',
  dietaryTag: "Chef's Special",
  price: 450,
  prepTime: '15 mins',
  timerMinutes: 5,
  calories: '420 kcal',
  description: '',
  chefNote: '',
  ingredientsText: '',
  keywordsText: '',
  image: VERIFIED_DISH_IMAGE_GALLERY[0].src,
  available: true,
};

function statusTextClass(status: string): string {
  switch (status) {
    case 'accepted':
    case 'approved':
    case 'ready':
    case 'open':
      return 'text-[#15803D] dark:text-[#4ADE80]';
    case 'completed':
    case 'seated':
      return 'text-[#1D4ED8] dark:text-[#93C5FD]';
    case 'no_show_released':
      return 'text-[#B45309] dark:text-[#FBBF24]';
    case 'declined':
    case 'cancelled':
    case 'closed':
      return 'text-[#B91C1C] dark:text-[#FCA5A5]';
    case 'preparing':
    case 'quote_sent':
    case 'busy':
    case 'request_sent':
    case 'pending':
    case 'new':
    default:
      return 'text-[#C2410C] dark:text-[#FB923C]';
  }
}

function escapeCsvCell(value: unknown): string {
  const str = String(value ?? '');
  if (/[",\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function downloadCsvFile(filename: string, headers: string[], rows: unknown[][]): void {
  const content = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ].join('\n');
  const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function AdminPage({
  theme,
  onToggleTheme,
  adminToken,
  adminUsername,
  adminEnvManaged,
  onAuthChange,
  onBackToStorefront,
  onRefreshFromServer,
  menuItems,
  orders,
  reservations,
  cateringInquiries,
  promoCodes,
  storeSettings,
  guestReviews,
  dishCommentsMap,
  onSaveDish,
  onDeleteDish,
  onToggleDishAvailability,
  onUpdateOrderStatus,
  onUpdateReservationStatus,
  onCreateWalkInReservation,
  onUpdateCateringStatus,
  onSaveStoreSettings,
  onSavePromoCode,
  onDeletePromoCode,
  onRestoreGiftOffers,
  onReplaySantaGiftDrop,
  onDeleteGuestReview,
  onDeleteDishComment,
  onNotify,
}: AdminPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTabId>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [restoringGift, setRestoringGift] = useState(false);

  // Auth Gate State
  const [authStatus, setAuthStatus] = useState<AuthStatusInfo | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [loginUsername, setLoginUsername] = useState('admin');
  const [loginPassword, setLoginPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  // Menu Management State
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState<string>('All');
  const [dishModalOpen, setDishModalOpen] = useState(false);
  const [editingDish, setEditingDish] = useState<MenuItem | null>(null);
  const [dishForm, setDishForm] = useState<AdminDishInput>(EMPTY_DISH_INPUT);
  const [dishFormErrors, setDishFormErrors] = useState<Record<string, string>>({});
  const [confirmDeleteDishId, setConfirmDeleteDishId] = useState<string | null>(null);

  // Booking Management State
  const [bookingFilter, setBookingFilter] = useState<'all' | ReservationRequestStatus>('all');
  const [bookingNotes, setBookingNotes] = useState<Record<string, string>>({});
  const [walkInOpen, setWalkInOpen] = useState(false);
  const [walkInName, setWalkInName] = useState('');
  const [walkInPhone, setWalkInPhone] = useState('');
  const [walkInTableId, setWalkInTableId] = useState<string>(FLOOR_TABLES[0]?.id ?? 'P2');
  const [walkInTimeSlot, setWalkInTimeSlot] = useState<string>(RESERVATION_TIME_SLOTS[2] ?? '7:30 PM');
  const [walkInPartySize, setWalkInPartySize] = useState<number>(4);
  const [walkInOccasion, setWalkInOccasion] = useState('Walk-In Dinner');

  // Order Management State
  const [orderFilter, setOrderFilter] = useState<'all' | OrderStatus>('all');

  // Catering Management State
  const [cateringFilter, setCateringFilter] = useState<'all' | CateringRequestStatus>('all');
  const [cateringNotes, setCateringNotes] = useState<Record<string, string>>({});

  // Settings & Promo State
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(storeSettings);
  const [settingsDirty, setSettingsDirty] = useState(false);
  const [newPromoCode, setNewPromoCode] = useState('');
  const [newPromoTitle, setNewPromoTitle] = useState('');
  const [newPromoDesc, setNewPromoDesc] = useState('');
  const [newPromoPercent, setNewPromoPercent] = useState(10);
  const [newPromoMin, setNewPromoMin] = useState(500);
  const [newPromoMax, setNewPromoMax] = useState(500);
  const [promoErrors, setPromoErrors] = useState<Record<string, string>>({});

  // Reviews Search State
  const [reviewSearch, setReviewSearch] = useState('');

  // Account Credentials State
  const [currentPassword, setCurrentPassword] = useState('');
  const [nextUsername, setNextUsername] = useState(adminUsername ?? 'admin');
  const [nextPassword, setNextPassword] = useState('');
  const [credError, setCredError] = useState<string | null>(null);
  const [credSuccess, setCredSuccess] = useState<string | null>(null);
  const [credSaving, setCredSaving] = useState(false);

  useEffect(() => {
    if (!settingsDirty) {
      setDraftSettings(storeSettings);
    }
  }, [storeSettings, settingsDirty]);

  useEffect(() => {
    if (adminUsername) {
      setNextUsername(adminUsername);
    }
  }, [adminUsername]);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const loadAuthStatus = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      const res = await fetch('/api/admin/auth/status');
      if (!res.ok) throw new Error('Unable to reach server.');
      const data = (await res.json()) as AuthStatusInfo;
      setAuthStatus(data);
      if (data.defaultUsername) {
        setLoginUsername(data.defaultUsername);
      }
    } catch {
      setAuthError('Could not connect to the admin authentication server. Please try again.');
    } finally {
      setAuthLoading(false);
    }
  };

  useEffect(() => {
    if (!adminToken) {
      void loadAuthStatus();
    } else {
      setAuthLoading(false);
    }
  }, [adminToken]);

  const allDishComments = useMemo(() => {
    const flat: DishComment[] = [];
    for (const [dishId, comments] of Object.entries(dishCommentsMap)) {
      for (const c of comments) {
        flat.push({ ...c, dishId });
      }
    }
    return flat;
  }, [dishCommentsMap]);

  const kpis = useMemo(
    () =>
      computeAdminKpis({
        orders,
        reservations,
        cateringInquiries,
        menuItems,
        totalReviewsCount: guestReviews.length + allDishComments.length,
      }),
    [orders, reservations, cateringInquiries, menuItems, guestReviews.length, allDishComments.length],
  );

  const paymentBreakdown = useMemo(() => {
    const totals = new Map<string, number>();
    for (const order of orders) {
      if (order.orderStatus === 'cancelled') continue;
      const key = order.paymentLabel || order.paymentMethod;
      totals.set(key, (totals.get(key) ?? 0) + (order.totals?.total ?? 0));
    }
    const entries = Array.from(totals.entries())
      .map(([label, amount]) => ({ label, amount: Math.round(amount) }))
      .sort((a, b) => b.amount - a.amount);
    const maxVal = entries[0]?.amount || 1;
    return entries.map((e) => ({ ...e, percent: Math.max(4, Math.round((e.amount / maxVal) * 100)) }));
  }, [orders]);

  const filteredDishes = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (menuCategoryFilter !== 'All' && item.category !== menuCategoryFilter) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [menuItems, menuSearch, menuCategoryFilter]);

  const filteredBookings = useMemo(() => {
    if (bookingFilter === 'all') return reservations;
    return reservations.filter((r) => r.requestStatus === bookingFilter);
  }, [reservations, bookingFilter]);

  const activeHoldBookings = useMemo(
    () =>
      reservations
        .filter((r) => r.requestStatus === 'request_sent' || r.requestStatus === 'accepted' || r.requestStatus === 'seated')
        .map((r) => ({ booking: r, release: computeAutoReleaseInfo(r, nowMs) })),
    [reservations, nowMs],
  );

  const zoneSummaries = useMemo(() => {
    return VENUE_ZONES.map((zone) => {
      const zoneTables = FLOOR_TABLES.filter((t) => t.zone === zone.id);
      const pendingIds = new Set<string>();
      const acceptedIds = new Set<string>();
      const seatedIds = new Set<string>();
      for (const r of reservations) {
        const info = computeAutoReleaseInfo(r, nowMs);
        if (!info.isHeldActive) continue;
        for (const tid of r.tableIds) {
          if (!zoneTables.some((t) => t.id === tid)) continue;
          if (r.requestStatus === 'seated') seatedIds.add(tid);
          else if (r.requestStatus === 'accepted') acceptedIds.add(tid);
          else if (r.requestStatus === 'request_sent') pendingIds.add(tid);
        }
      }
      const occupied = new Set([...pendingIds, ...acceptedIds, ...seatedIds]);
      return {
        zone,
        total: zoneTables.length,
        free: Math.max(0, zoneTables.length - occupied.size),
        pending: pendingIds.size,
        accepted: acceptedIds.size,
        seated: seatedIds.size,
      };
    });
  }, [reservations, nowMs]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'all') return orders;
    return orders.filter((o) => (o.orderStatus ?? 'new') === orderFilter);
  }, [orders, orderFilter]);

  const filteredCatering = useMemo(() => {
    if (cateringFilter === 'all') return cateringInquiries;
    return cateringInquiries.filter((c) => (c.status ?? 'pending') === cateringFilter);
  }, [cateringInquiries, cateringFilter]);

  const filteredGuestReviews = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    if (!q) return guestReviews;
    return guestReviews.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        r.quote.toLowerCase().includes(q) ||
        r.dishOrdered.toLowerCase().includes(q),
    );
  }, [guestReviews, reviewSearch]);

  const filteredDishComments = useMemo(() => {
    const q = reviewSearch.trim().toLowerCase();
    if (!q) return allDishComments;
    return allDishComments.filter(
      (c) =>
        c.author.toLowerCase().includes(q) ||
        c.comment.toLowerCase().includes(q) ||
        c.dishId.toLowerCase().includes(q),
    );
  }, [allDishComments, reviewSearch]);

  const handleAuthSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAuthError(null);
    const isSetup = authStatus?.mode === 'setup';
    if (isSetup && loginPassword !== confirmPassword) {
      setAuthError('Passwords do not match.');
      return;
    }
    setAuthSubmitting(true);
    try {
      const endpoint = isSetup ? '/api/admin/auth/setup' : '/api/admin/auth/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          isSetup
            ? { username: loginUsername.trim(), password: loginPassword, confirmPassword }
            : { username: loginUsername.trim(), password: loginPassword },
        ),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        return;
      }
      setLoginPassword('');
      setConfirmPassword('');
      onAuthChange({
        token: data.token,
        username: data.username,
        envManaged: Boolean(data.envManaged),
      });
      onNotify(
        isSetup ? 'Admin Account Created' : 'Signed In to Admin Console',
        `Welcome, ${data.username}. Live storefront controls are now unlocked.`,
        'fresh',
      );
    } catch {
      setAuthError('Network error while contacting admin server.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLogout = async () => {
    if (adminToken) {
      try {
        await fetch('/api/admin/auth/logout', {
          method: 'POST',
          headers: { Authorization: `Bearer ${adminToken}` },
        });
      } catch {
        // Ignore network errors on logout
      }
    }
    onAuthChange(null);
    onNotify('Signed Out of Admin', 'Your admin session token has been cleared.', 'accent');
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await onRefreshFromServer();
      onNotify('Synced with Server', 'Orders, bookings, menu, and settings are up to date.', 'fresh');
    } finally {
      setRefreshing(false);
    }
  };

  const openAddDishModal = () => {
    setEditingDish(null);
    setDishForm({ ...EMPTY_DISH_INPUT, timerMinutes: storeSettings.baseDishTimerMinutes || 5 });
    setDishFormErrors({});
    setDishModalOpen(true);
  };

  const openEditDishModal = (item: MenuItem) => {
    setEditingDish(item);
    setDishForm({
      name: item.name,
      category: item.category,
      dietaryTag: item.dietaryTag,
      price: item.price,
      prepTime: item.prepTime,
      timerMinutes: item.timerMinutes ?? 5,
      calories: item.calories,
      description: item.description,
      chefNote: item.chefNote,
      ingredientsText: item.ingredients.join(', '),
      keywordsText: (item.searchKeywords ?? []).join(', '),
      image: item.image,
      available: item.available !== false,
    });
    setDishFormErrors({});
    setDishModalOpen(true);
  };

  const handleSubmitDish = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateAdminDishInput(dishForm);
    if (!validation.valid) {
      setDishFormErrors(validation.errors);
      return;
    }
    const nextItem = buildMenuItemFromInput(
      dishForm,
      editingDish ?? undefined,
      menuItems.map((m) => m.id),
    );
    await onSaveDish(nextItem, !editingDish);
    setDishModalOpen(false);
    setEditingDish(null);
    setDishFormErrors({});
  };

  const handleSubmitWalkIn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!walkInName.trim() || !walkInPhone.trim()) return;
    const table = FLOOR_TABLES.find((t) => t.id === walkInTableId) ?? FLOOR_TABLES[0];
    const zone = getZoneMeta(table.zone);
    const today = new Date();
    const dateKey = formatLocalDateKey(today);
    const bookedForMs = parseBookingStartMs(dateKey, walkInTimeSlot) ?? undefined;
    const autoReleaseAtMs = bookedForMs !== undefined ? bookedForMs + NO_SHOW_GRACE_MS : undefined;
    const record: TableReservationRecord = {
      bookingId: `TB-${Math.floor(1000 + Math.random() * 9000)}`,
      dateKey,
      dateLabel: 'Tonight',
      timeSlot: walkInTimeSlot,
      durationLabel: '1.5 Hours',
      tableIds: [table.id],
      totalSeats: table.seats,
      partySize: Math.max(1, walkInPartySize),
      occasion: walkInOccasion.trim() || 'Walk-In Dinner',
      guestName: walkInName.trim(),
      guestPhone: walkInPhone.trim(),
      specialNote: 'Added directly by host desk',
      createdAt: 'Just now',
      primaryZone: table.zone,
      zoneNames: [zone.name],
      bookingFee: table.price,
      paymentMethod: 'fonepay',
      paymentLabel: 'Host Desk Confirmed',
      paidCurrency: 'NPR',
      requestStatus: 'accepted',
      bookedForMs,
      autoReleaseAtMs,
      tablePins: { [table.id]: table.pinCode },
    };
    await onCreateWalkInReservation(record);
    setWalkInName('');
    setWalkInPhone('');
    setWalkInOpen(false);
  };

  const handleSaveSettings = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await onSaveStoreSettings(draftSettings);
    setSettingsDirty(false);
  };

  const handleAddPromo = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const candidate = {
      code: newPromoCode.trim().toUpperCase(),
      title: newPromoTitle.trim(),
      description: newPromoDesc.trim() || `${newPromoPercent}% off qualifying food orders.`,
      percentOff: Number(newPromoPercent),
      minSubtotalNpr: Number(newPromoMin),
      maxDiscountNpr: Number(newPromoMax),
    };
    const validation = validateAdminPromoInput(candidate);
    if (!validation.valid) {
      setPromoErrors(validation.errors);
      return;
    }
    await onSavePromoCode({ ...candidate, active: true });
    setNewPromoCode('');
    setNewPromoTitle('');
    setNewPromoDesc('');
    setNewPromoPercent(10);
    setNewPromoMin(500);
    setNewPromoMax(500);
    setPromoErrors({});
  };

  const handleChangeCredentials = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setCredError(null);
    setCredSuccess(null);
    if (!adminToken) return;
    setCredSaving(true);
    try {
      const res = await fetch('/api/admin/auth/credentials', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPassword,
          newUsername: nextUsername.trim(),
          newPassword: nextPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setCredError(data.error || 'Could not update credentials.');
        return;
      }
      setCurrentPassword('');
      setNextPassword('');
      onAuthChange({
        token: data.token,
        username: data.username,
        envManaged: false,
      });
      setCredSuccess('Admin username & password updated successfully.');
    } catch {
      setCredError('Network error while updating credentials.');
    } finally {
      setCredSaving(false);
    }
  };

  const handleExportOrdersCsv = () => {
    downloadCsvFile(
      'saffron-hearth-orders.csv',
      ['Order ID', 'Time', 'Customer', 'Fulfillment', 'Status', 'Payment', 'Total (NPR)', 'Promo', 'Free Reward'],
      orders.map((o) => [
        o.orderId,
        o.placedAt,
        o.customerName ?? 'Guest',
        o.fulfillmentLabel,
        getOrderStatusLabel(o.orderStatus),
        o.paymentLabel,
        o.totals?.total ?? 0,
        o.promoCode ?? '',
        o.complimentaryReward ? `${o.complimentaryReward.pizzaName} (#${o.complimentaryReward.ticketId})` : '',
      ]),
    );
    onNotify('Orders Exported', `Downloaded CSV with ${orders.length} order records.`, 'fresh');
  };

  const handleExportBookingsCsv = () => {
    downloadCsvFile(
      'saffron-hearth-bookings.csv',
      ['Booking ID', 'Guest', 'Phone', 'Date', 'Time', 'Tables', 'Party', 'Status', 'Deposit (NPR)', 'Note'],
      reservations.map((r) => [
        r.bookingId,
        r.guestName,
        r.guestPhone,
        r.dateLabel,
        r.timeSlot,
        r.tableIds.join(' '),
        r.partySize,
        getReservationStatusLabel(r.requestStatus),
        r.bookingFee,
        r.adminNote ?? r.specialNote,
      ]),
    );
    onNotify('Bookings Exported', `Downloaded CSV with ${reservations.length} booking records.`, 'fresh');
  };

  // --- AUTH GATE (UNAUTHENTICATED) ---
  if (!adminToken) {
    const isSetup = authStatus?.mode === 'setup';
    return (
      <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#12100E] text-[#1E293B] dark:text-[#FAF8F5] flex flex-col">
        <header className="h-16 px-4 sm:px-8 border-b border-[#1E293B]/10 dark:border-white/10 bg-white dark:bg-[#171412] flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center shrink-0">
              <ChefHat className="w-4.5 h-4.5" aria-hidden="true" />
            </span>
            <span className="font-[family-name:var(--font-display)] text-lg font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5]">
              Saffron &amp; Hearth Admin
            </span>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 rounded-lg border border-[#1E293B]/12 dark:border-white/15 flex items-center justify-center hover:border-[#EA580C] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#1E293B]/12 dark:border-white/15 text-xs font-semibold hover:border-[#EA580C] transition-colors cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Storefront</span>
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-md bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/12 rounded-2xl p-6 sm:p-8">
            <div className="flex items-center gap-3 mb-5">
              <span className="w-10 h-10 rounded-xl bg-[#EA580C]/10 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h1 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  {isSetup ? 'Claim Admin Access' : 'Admin Sign In'}
                </h1>
                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] mt-0.5">
                  {isSetup
                    ? 'First-time setup — create your protected restaurant manager login.'
                    : 'Enter your username and password to manage the live restaurant.'}
                </p>
              </div>
            </div>

            {authLoading ? (
              <div className="py-10 text-center text-sm text-[#64748B] dark:text-[#A8A29E]">
                Checking server authentication status...
              </div>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {isSetup && (
                  <div className="rounded-xl border border-[#EA580C]/25 bg-[#EA580C]/6 dark:bg-[#EA580C]/12 p-3 text-xs text-[#1E293B] dark:text-[#E7E5E4] leading-relaxed">
                    No admin password is set yet. Choose a strong password (8+ characters) to lock this portal immediately. For deployments, set <span className="font-mono font-semibold">ADMIN_USERNAME</span> and <span className="font-mono font-semibold">ADMIN_PASSWORD</span> in Settings &rarr; Secrets.
                  </div>
                )}

                <div>
                  <label
                    htmlFor="admin-username"
                    className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                  >
                    Username
                  </label>
                  <input
                    id="admin-username"
                    data-testid="admin-login-username"
                    type="text"
                    required
                    autoComplete="username"
                    value={loginUsername}
                    onChange={(e) => setLoginUsername(e.target.value)}
                    placeholder="admin"
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                  />
                </div>

                <div>
                  <label
                    htmlFor="admin-password"
                    className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                  >
                    {isSetup ? 'Create Password (min 8 characters)' : 'Password'}
                  </label>
                  <div className="relative">
                    <input
                      id="admin-password"
                      data-testid="admin-login-password"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={isSetup ? 8 : 1}
                      autoComplete={isSetup ? 'new-password' : 'current-password'}
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder={isSetup ? 'Create a strong password' : 'Enter password'}
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 pl-3.5 pr-10 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((p) => !p)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {isSetup && (
                  <div>
                    <label
                      htmlFor="admin-confirm-password"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Confirm Password
                    </label>
                    <input
                      id="admin-confirm-password"
                      data-testid="admin-setup-confirm"
                      type={showPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      autoComplete="new-password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>
                )}

                {authError && (
                  <p
                    role="alert"
                    data-testid="admin-auth-error"
                    className="rounded-lg border border-[#DC2626]/30 bg-[#DC2626]/8 px-3 py-2 text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]"
                  >
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  data-testid="admin-auth-submit"
                  disabled={authSubmitting}
                  className="w-full rounded-xl bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-60 text-white text-sm font-semibold py-2.5 px-4 transition-colors cursor-pointer"
                >
                  {authSubmitting
                    ? 'Verifying...'
                    : isSetup
                      ? 'Create Admin Account & Enter'
                      : 'Sign In to Admin Console'}
                </button>
              </form>
            )}

            <div className="mt-5 pt-4 border-t border-[#1E293B]/8 dark:border-white/8 flex items-center gap-2 text-[11px] text-[#64748B] dark:text-[#A8A29E]">
              <ShieldCheck className="w-3.5 h-3.5 text-[#15803D] dark:text-[#4ADE80] shrink-0" />
              <span>Server-verified login with scrypt hashing &amp; session-only memory token.</span>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- AUTHENTICATED CONSOLE ---
  const navItems: Array<{
    id: AdminTabId;
    label: string;
    icon: typeof LayoutDashboard;
    count?: number;
  }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'menu', label: 'Food Menu', icon: UtensilsCrossed, count: menuItems.length },
    {
      id: 'bookings',
      label: 'Table Bookings',
      icon: CalendarCheck,
      count: kpis.pendingReservationsCount || undefined,
    },
    {
      id: 'orders',
      label: 'Food Orders',
      icon: ShoppingBag,
      count: kpis.activeOrdersCount || undefined,
    },
    {
      id: 'catering',
      label: 'Catering',
      icon: ChefHat,
      count: kpis.pendingCateringCount || undefined,
    },
    { id: 'settings', label: 'Offers & Settings', icon: Settings },
    { id: 'reviews', label: 'Reviews', icon: MessageSquare, count: kpis.totalReviewsCount || undefined },
    { id: 'account', label: 'Account & Export', icon: ShieldCheck },
  ];

  const activeNavLabel = navItems.find((n) => n.id === activeTab)?.label ?? 'Overview';

  const pendingActionBookings = reservations.filter((r) => r.requestStatus === 'request_sent');
  const pendingActionOrders = orders.filter((o) => (o.orderStatus ?? 'new') === 'new');
  const pendingActionCatering = cateringInquiries.filter((c) => (c.status ?? 'pending') === 'pending');

  const kitchenStatusLabel =
    storeSettings.kitchenStatus === 'open'
      ? 'Open'
      : storeSettings.kitchenStatus === 'busy'
        ? 'Busy'
        : 'Closed';

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#12100E] text-[#1E293B] dark:text-[#FAF8F5] flex">
      {/* Desktop Sidebar (256px) */}
      <aside className="hidden lg:flex w-64 shrink-0 flex-col border-r border-[#1E293B]/10 dark:border-white/10 bg-white dark:bg-[#171412]">
        <div className="h-16 px-5 border-b border-[#1E293B]/10 dark:border-white/10 flex items-center gap-2.5">
          <span className="w-8 h-8 rounded-lg bg-[#EA580C] text-white flex items-center justify-center shrink-0">
            <ChefHat className="w-4.5 h-4.5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="font-[family-name:var(--font-display)] text-base font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate leading-tight">
              Saffron &amp; Hearth
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">Admin Console</p>
          </div>
        </div>

        <nav aria-label="Admin navigation" className="flex-1 p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                data-testid={`admin-nav-${item.id}`}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/20 text-[#C2410C] dark:text-[#FB923C]'
                    : 'text-[#475569] dark:text-[#D6D3D1] hover:bg-[#1E293B]/5 dark:hover:bg-white/6 hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="text-xs font-mono tabular-nums text-[#64748B] dark:text-[#A8A29E]">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-[#1E293B]/10 dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#64748B] dark:text-[#A8A29E]">Kitchen</span>
            <span className={`font-semibold ${statusTextClass(storeSettings.kitchenStatus)}`}>
              {kitchenStatusLabel}
            </span>
          </div>
          <div className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
            Signed in as <strong className="text-[#1C1917] dark:text-[#FAF8F5]">{adminUsername}</strong>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1E293B]/12 dark:border-white/15 py-2 text-xs font-semibold hover:border-[#DC2626] hover:text-[#B91C1C] dark:hover:text-[#FCA5A5] transition-colors cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileNavOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-[#1C1917]/60 flex"
          onClick={() => setMobileNavOpen(false)}
        >
          <aside
            className="w-64 max-w-[80vw] bg-white dark:bg-[#171412] h-full flex flex-col border-r border-[#1E293B]/10 dark:border-white/10"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-16 px-4 border-b border-[#1E293B]/10 dark:border-white/10 flex items-center justify-between">
              <span className="font-[family-name:var(--font-display)] font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                Admin Menu
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close admin menu"
                className="p-1.5 rounded-lg hover:bg-[#1E293B]/6"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium ${
                      active
                        ? 'bg-[#EA580C]/10 text-[#C2410C] dark:text-[#FB923C]'
                        : 'text-[#475569] dark:text-[#D6D3D1]'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="text-xs font-mono tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="p-4 border-t border-[#1E293B]/10 dark:border-white/10">
              <button
                type="button"
                onClick={handleLogout}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#1E293B]/15 py-2 text-xs font-semibold"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Console Bar */}
        <header className="h-16 px-4 sm:px-6 lg:px-8 border-b border-[#1E293B]/10 dark:border-white/10 bg-white dark:bg-[#171412] flex items-center justify-between gap-4 shrink-0 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open admin menu"
              className="lg:hidden p-2 -ml-2 rounded-lg hover:bg-[#1E293B]/6 dark:hover:bg-white/10"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-[#64748B] dark:text-[#A8A29E] hidden sm:block">
                Saffron &amp; Hearth / Admin
              </p>
              <h1 className="font-[family-name:var(--font-display)] text-lg sm:text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate leading-tight">
                {activeNavLabel}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              className={`hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold capitalize ${
                storeSettings.kitchenStatus === 'open'
                  ? 'border-[#15803D]/25 bg-[#15803D]/8 text-[#15803D] dark:text-[#4ADE80]'
                  : storeSettings.kitchenStatus === 'busy'
                    ? 'border-[#EA580C]/25 bg-[#EA580C]/10 text-[#C2410C] dark:text-[#FB923C]'
                    : 'border-[#B91C1C]/25 bg-[#B91C1C]/10 text-[#B91C1C] dark:text-[#FCA5A5]'
              }`}
            >
              <ChefHat className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Kitchen: {storeSettings.kitchenStatus}</span>
            </span>
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1E293B]/12 dark:border-white/15 text-xs font-semibold hover:border-[#EA580C] transition-colors cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline">Synced</span>
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
              className="w-9 h-9 rounded-lg border border-[#1E293B]/12 dark:border-white/15 flex items-center justify-center hover:border-[#EA580C] transition-colors cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <button
              type="button"
              data-testid="admin-back-storefront"
              onClick={onBackToStorefront}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] text-xs font-semibold hover:opacity-90 transition-opacity cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">View Storefront</span>
              <span className="sm:hidden">Site</span>
            </button>
          </div>
        </header>

        {/* Scrollable Workspace */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto space-y-6">
          {/* --- OVERVIEW TAB --- */}
          {activeTab === 'overview' && (
            <div className="space-y-6" data-testid="admin-overview-panel">
              {/* KPI Strip */}
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
                      Total Revenue
                    </p>
                    <p className="mt-1.5 text-2xl sm:text-[26px] font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                      {formatPrice(kpis.totalRevenueNpr)}
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                      {formatPrice(kpis.orderRevenueNpr)} food · {formatPrice(kpis.depositRevenueNpr)} deposits
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-[#EA580C]/10 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                    <Sparkles className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                </div>

                <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
                      Active Food Orders
                    </p>
                    <p className="mt-1.5 text-2xl sm:text-[26px] font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                      {kpis.activeOrdersCount}
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                      {kpis.completedOrdersCount} completed · {orders.length} tickets
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-[#1E293B]/8 dark:bg-white/10 text-[#1E293B] dark:text-[#FAF8F5] flex items-center justify-center shrink-0">
                    <ShoppingBag className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                </div>

                <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
                      Pending Table Holds
                    </p>
                    <p className="mt-1.5 text-2xl sm:text-[26px] font-bold tracking-tight text-[#C2410C] dark:text-[#FB923C] tabular-nums">
                      {kpis.pendingReservationsCount}
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                      {kpis.acceptedReservationsCount} active/seated · {kpis.pendingCateringCount} catering
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-[#D97706]/12 dark:bg-[#D97706]/20 text-[#B45309] dark:text-[#FBBF24] flex items-center justify-center shrink-0">
                    <CalendarCheck className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                </div>

                <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl p-5 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
                      Live Menu Items
                    </p>
                    <p className="mt-1.5 text-2xl sm:text-[26px] font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                      {kpis.availableDishCount} / {menuItems.length}
                    </p>
                    <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                      {kpis.soldOutDishCount} sold out · {kpis.totalReviewsCount} reviews
                    </p>
                  </div>
                  <span className="w-10 h-10 rounded-xl bg-[#15803D]/10 dark:bg-[#15803D]/20 text-[#15803D] dark:text-[#4ADE80] flex items-center justify-center shrink-0">
                    <UtensilsCrossed className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                </div>
              </div>

              {/* Action Needed Queue + Payment Breakdown */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#1E293B]/10 dark:border-white/10 flex items-center justify-between gap-2">
                    <h2 className="font-semibold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                      Action Needed
                    </h2>
                    <span className="text-xs font-mono text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                      {pendingActionBookings.length + pendingActionOrders.length + pendingActionCatering.length} open
                    </span>
                  </div>

                  {pendingActionBookings.length === 0 &&
                  pendingActionOrders.length === 0 &&
                  pendingActionCatering.length === 0 ? (
                    <div className="p-8 text-center text-sm text-[#64748B] dark:text-[#A8A29E]">
                      All caught up — no pending bookings, new orders, or catering proposals right now.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#1E293B]/8 dark:divide-white/8">
                      {pendingActionBookings.slice(0, 4).map((b) => (
                        <div key={b.bookingId} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                              Table Booking #{b.bookingId} · {b.guestName}
                            </p>
                            <p className="text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                              {b.dateLabel} · {b.timeSlot} · Table {b.tableIds.join(', ')} · {b.partySize} guests · {formatPrice(b.bookingFee)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void onUpdateReservationStatus(b.bookingId, 'accepted')}
                              className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                            >
                              Accept
                            </button>
                            <button
                              type="button"
                              onClick={() => void onUpdateReservationStatus(b.bookingId, 'declined')}
                              className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold hover:text-[#B91C1C] cursor-pointer"
                            >
                              Decline
                            </button>
                          </div>
                        </div>
                      ))}

                      {pendingActionOrders.slice(0, 4).map((o) => (
                        <div key={o.orderId} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                              Order #{o.orderId} · {o.fulfillmentLabel}
                            </p>
                            <p className="text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                              {o.items.reduce((s, i) => s + i.quantity, 0)} items · {formatPrice(o.totals.total)} · {o.paymentLabel}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onUpdateOrderStatus(o.orderId, 'accepted')}
                            className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            Accept Order
                          </button>
                        </div>
                      ))}

                      {pendingActionCatering.slice(0, 3).map((c) => (
                        <div key={c.inquiryId} className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                              Catering #{c.inquiryId} · {c.contactName}
                            </p>
                            <p className="text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                              {c.eventType} · {c.guestCount} guests · {c.days} day{c.days === 1 ? '' : 's'} · {formatPrice(c.estimate.total)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => void onUpdateCateringStatus(c.inquiryId, 'approved')}
                            className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold shrink-0 cursor-pointer"
                          >
                            Approve
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Quick Controls & Revenue Breakdown */}
                <div className="space-y-4">
                  <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-5 space-y-3">
                    <h2 className="font-semibold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                      Kitchen Live Status
                    </h2>
                    <div className="grid grid-cols-3 gap-2">
                      {(['open', 'busy', 'closed'] as KitchenOpenStatus[]).map((status) => {
                        const active = storeSettings.kitchenStatus === status;
                        return (
                          <button
                            key={status}
                            type="button"
                            onClick={() =>
                              void onSaveStoreSettings({ ...storeSettings, kitchenStatus: status })
                            }
                            className={`py-2 rounded-lg text-xs font-semibold capitalize border transition-colors cursor-pointer ${
                              active
                                ? status === 'open'
                                  ? 'bg-[#15803D] border-[#15803D] text-white'
                                  : status === 'busy'
                                    ? 'bg-[#EA580C] border-[#EA580C] text-white'
                                    : 'bg-[#B91C1C] border-[#B91C1C] text-white'
                                : 'border-[#1E293B]/12 dark:border-white/15 hover:border-[#EA580C]'
                            }`}
                          >
                            {status}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-5 space-y-3">
                    <h2 className="font-semibold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                      Revenue by Payment Method
                    </h2>
                    {paymentBreakdown.length === 0 ? (
                      <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">No paid orders yet.</p>
                    ) : (
                      <div className="space-y-2.5">
                        {paymentBreakdown.map((entry) => (
                          <div key={entry.label} className="space-y-1">
                            <div className="flex justify-between text-xs tabular-nums">
                              <span className="truncate text-[#475569] dark:text-[#D6D3D1]">{entry.label}</span>
                              <span className="font-mono font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                {formatPrice(entry.amount)}
                              </span>
                            </div>
                            <div className="h-1.5 rounded-full bg-[#1E293B]/8 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full bg-[#EA580C] rounded-full"
                                style={{ width: `${entry.percent}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Live Floor Hold Monitor (2-Hour Auto-Release Countdowns) */}
              <div
                data-testid="admin-floor-hold-monitor"
                className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl overflow-hidden"
              >
                <div className="px-5 py-4 border-b border-[#1E293B]/10 dark:border-white/10 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                    <h2 className="font-semibold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                      Live Floor Hold Monitor ({NO_SHOW_GRACE_HOURS}h Auto-Release)
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('bookings')}
                    className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline cursor-pointer"
                  >
                    Manage All Bookings →
                  </button>
                </div>

                {activeHoldBookings.length === 0 ? (
                  <p className="p-6 text-xs text-[#64748B] dark:text-[#A8A29E] text-center">
                    No active table holds right now. All tables are open for booking.
                  </p>
                ) : (
                  <div className="divide-y divide-[#1E293B]/8 dark:divide-white/8">
                    {activeHoldBookings.slice(0, 5).map(({ booking, release }) => {
                      const pct = Math.round(release.progressRatio * 100);
                      return (
                        <div
                          key={booking.bookingId}
                          className="px-5 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3"
                        >
                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                {booking.guestName} · Table {booking.tableIds.join(', ')}
                              </span>
                              <span className={`text-[11px] font-semibold ${statusTextClass(booking.requestStatus)}`}>
                                {getReservationStatusLabel(booking.requestStatus)}
                              </span>
                              <span className="text-[11px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                                {booking.dateLabel} · {release.formattedStart} → {release.formattedReleaseAt}
                              </span>
                            </div>
                            <div className="flex items-center gap-3">
                              <div className="flex-1 max-w-xs h-1.5 rounded-full bg-[#1E293B]/8 dark:bg-white/10 overflow-hidden">
                                <div
                                  className={`h-full rounded-full transition-all ${
                                    booking.requestStatus === 'seated'
                                      ? 'bg-[#1D4ED8]'
                                      : release.isExpired
                                        ? 'bg-[#B91C1C]'
                                        : pct > 65
                                          ? 'bg-[#D97706]'
                                          : 'bg-[#15803D]'
                                  }`}
                                  style={{ width: `${booking.requestStatus === 'seated' ? 100 : Math.max(4, pct)}%` }}
                                />
                              </div>
                              <span className="text-[11px] font-medium text-[#475569] dark:text-[#D6D3D1] tabular-nums">
                                {release.countdownLabel}
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            {booking.requestStatus !== 'seated' && (
                              <button
                                type="button"
                                onClick={() => void onUpdateReservationStatus(booking.bookingId, 'seated')}
                                className="px-2.5 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-[11px] font-semibold cursor-pointer"
                              >
                                Seat Guest
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() =>
                                void onUpdateReservationStatus(
                                  booking.bookingId,
                                  'no_show_released',
                                  'Released manually from Floor Hold Monitor.',
                                )
                              }
                              className="px-2.5 py-1.5 rounded-lg border border-[#D97706]/35 text-[#B45309] dark:text-[#FBBF24] hover:bg-[#FEF3C7]/40 dark:hover:bg-[#78350F]/30 text-[11px] font-semibold cursor-pointer"
                            >
                              Release
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- FOOD MENU TAB --- */}
          {activeTab === 'menu' && (
            <div className="space-y-4" data-testid="admin-menu-panel">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2.5 flex-1">
                  <div className="relative flex-1 min-w-[200px] max-w-xs">
                    <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                    <input
                      type="text"
                      value={menuSearch}
                      onChange={(e) => setMenuSearch(e.target.value)}
                      placeholder="Search dishes..."
                      className="w-full rounded-lg bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>
                  <select
                    aria-label="Filter menu by category"
                    value={menuCategoryFilter}
                    onChange={(e) => setMenuCategoryFilter(e.target.value)}
                    className="rounded-lg bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm focus:outline-none focus:border-[#EA580C]"
                  >
                    {MENU_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="button"
                  data-testid="admin-add-dish-btn"
                  onClick={openAddDishModal}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-4 py-2 text-sm font-semibold shrink-0 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add Food Item</span>
                </button>
              </div>

              <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl overflow-x-auto">
                <table className="w-full text-sm text-left min-w-[740px]">
                  <thead className="border-b border-[#1E293B]/10 dark:border-white/10 text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] uppercase tracking-wider">
                    <tr>
                      <th className="px-4 py-3">Dish</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Price</th>
                      <th className="px-4 py-3">Timer / Prep</th>
                      <th className="px-4 py-3">Availability</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#1E293B]/8 dark:divide-white/8">
                    {filteredDishes.map((item) => {
                      const available = item.available !== false;
                      return (
                        <tr key={item.id} className="hover:bg-[#FAF8F5] dark:hover:bg-white/[0.02]">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <img
                                src={item.image}
                                alt={item.name}
                                className="w-12 h-9 rounded-md object-cover shrink-0 bg-[#1C1917]/10"
                              />
                              <div className="min-w-0">
                                <p className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                                  {item.name}
                                </p>
                                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate max-w-[260px]">
                                  {item.dietaryTag} · {item.description}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#475569] dark:text-[#D6D3D1]">
                            {item.category}
                          </td>
                          <td className="px-4 py-3 font-mono font-semibold tabular-nums text-[#1C1917] dark:text-[#FAF8F5]">
                            {formatPrice(item.price)}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                            {item.timerMinutes ?? 5}m timer · {item.prepTime}
                          </td>
                          <td className="px-4 py-3">
                            <button
                              type="button"
                              onClick={() => void onToggleDishAvailability(item)}
                              className={`text-xs font-semibold underline-offset-2 hover:underline cursor-pointer ${
                                available
                                  ? 'text-[#15803D] dark:text-[#4ADE80]'
                                  : 'text-[#B91C1C] dark:text-[#FCA5A5]'
                              }`}
                            >
                              {available ? 'In Stock' : 'Sold Out'}
                            </button>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => openEditDishModal(item)}
                                aria-label={`Edit ${item.name}`}
                                className="p-1.5 rounded-lg border border-[#1E293B]/12 dark:border-white/15 hover:border-[#EA580C] cursor-pointer"
                              >
                                <Pencil className="w-3.5 h-3.5" />
                              </button>
                              {confirmDeleteDishId === item.id ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onDeleteDish(item.id);
                                    setConfirmDeleteDishId(null);
                                  }}
                                  className="px-2 py-1 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold cursor-pointer"
                                >
                                  Confirm
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteDishId(item.id)}
                                  aria-label={`Delete ${item.name}`}
                                  className="p-1.5 rounded-lg border border-[#1E293B]/12 dark:border-white/15 hover:border-[#B91C1C] hover:text-[#B91C1C] cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredDishes.length === 0 && (
                      <tr>
                        <td colSpan={6} className="px-4 py-8 text-center text-sm text-[#64748B]">
                          No dishes match your filter.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* --- TABLE BOOKINGS TAB --- */}
          {activeTab === 'bookings' && (
            <div className="space-y-4" data-testid="admin-bookings-panel">
              {/* Small 2-Hour No-Show Auto-Release Policy Notice */}
              <div
                data-testid="admin-autorelease-policy-banner"
                className="rounded-xl bg-[#FEF3C7]/60 dark:bg-[#78350F]/25 border border-[#D97706]/30 px-4 py-2.5 flex items-start gap-2.5 text-xs text-[#92400E] dark:text-[#FDE68A]"
              >
                <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                <p className="leading-relaxed">
                  <strong>2-Hour No-Show Auto-Release:</strong> Unseated reservations automatically free up{' '}
                  {NO_SHOW_GRACE_HOURS} hours after their booked arrival time (for example, a{' '}
                  <span className="font-semibold tabular-nums">5:40 PM</span> booking releases at{' '}
                  <span className="font-semibold tabular-nums">7:40 PM</span> unless marked Seated).
                </p>
              </div>

              {/* Zone Summary Mini-Grid */}
              <div
                data-testid="admin-zone-summary-grid"
                className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3"
              >
                {zoneSummaries.map(({ zone, total, free, pending, accepted, seated }) => (
                  <div
                    key={zone.id}
                    className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-3.5 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                        {zone.shortLabel}
                      </span>
                      <span className="text-[11px] font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                        {free}/{total} free
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-x-2 gap-y-0.5 text-[10px] text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                      <span>{pending} pending</span>
                      <span>{accepted} held</span>
                      <span>{seated} seated</span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                  {(['all', 'request_sent', 'accepted', 'seated', 'no_show_released', 'declined', 'completed'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setBookingFilter(status)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                        bookingFilter === status
                          ? 'bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] border-transparent'
                          : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/12 dark:border-white/15 hover:border-[#EA580C]'
                      }`}
                    >
                      {status === 'all' ? 'All Bookings' : getReservationStatusLabel(status)}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() => setWalkInOpen(true)}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-3.5 py-2 text-xs font-semibold shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add Walk-In</span>
                </button>
              </div>

              <div className="space-y-3">
                {filteredBookings.map((booking) => {
                  const zone = booking.primaryZone ? getZoneMeta(booking.primaryZone) : undefined;
                  const noteVal = bookingNotes[booking.bookingId] ?? booking.adminNote ?? '';
                  const release = computeAutoReleaseInfo(booking, nowMs);
                  const pct = Math.round(release.progressRatio * 100);
                  const showHoldBar =
                    booking.requestStatus === 'request_sent' ||
                    booking.requestStatus === 'accepted' ||
                    booking.requestStatus === 'seated';
                  return (
                    <div
                      key={booking.bookingId}
                      data-testid={`admin-booking-row-${booking.bookingId}`}
                      className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row gap-4"
                    >
                      {zone && (
                        <img
                          src={zone.image}
                          alt={zone.name}
                          className="w-full lg:w-32 h-24 rounded-xl object-cover shrink-0 bg-[#1C1917]/10"
                        />
                      )}
                      <div className="flex-1 min-w-0 space-y-2">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <h3 className="font-semibold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                              {booking.guestName}
                            </h3>
                            <span className="font-mono text-xs text-[#64748B] dark:text-[#A8A29E]">
                              #{booking.bookingId}
                            </span>
                            <span className={`text-xs font-semibold ${statusTextClass(booking.requestStatus)}`}>
                              {getReservationStatusLabel(booking.requestStatus)}
                            </span>
                          </div>
                          <span className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                            {formatPrice(booking.bookingFee)}
                          </span>
                        </div>

                        <p className="text-xs text-[#475569] dark:text-[#D6D3D1] tabular-nums">
                          {booking.dateLabel} · <strong>{release.formattedStart} → {release.formattedReleaseAt}</strong> ({NO_SHOW_GRACE_HOURS}h hold) ·{' '}
                          {booking.durationLabel ?? '1.5 Hours'} · Table{' '}
                          <strong>{booking.tableIds.join(', ')}</strong> · {booking.partySize} guests · {booking.guestPhone}
                        </p>

                        {showHoldBar && (
                          <div className="flex items-center gap-3 pt-0.5">
                            <div className="flex-1 max-w-sm h-1.5 rounded-full bg-[#1E293B]/8 dark:bg-white/10 overflow-hidden">
                              <div
                                className={`h-full rounded-full transition-all ${
                                  booking.requestStatus === 'seated'
                                    ? 'bg-[#1D4ED8]'
                                    : release.isExpired
                                      ? 'bg-[#B91C1C]'
                                      : pct > 65
                                        ? 'bg-[#D97706]'
                                        : 'bg-[#15803D]'
                                }`}
                                style={{ width: `${booking.requestStatus === 'seated' ? 100 : Math.max(4, pct)}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                              {release.countdownLabel}
                            </span>
                          </div>
                        )}

                        {booking.zoneNames && (
                          <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">
                            {booking.zoneNames.join(', ')} · {booking.occasion} · {booking.paymentLabel}
                            {booking.tablePins
                              ? ` · PIN ${Object.entries(booking.tablePins)
                                  .map(([t, p]) => `${t}:${p}`)
                                  .join(', ')}`
                              : ''}
                          </p>
                        )}
                        {booking.specialNote && (
                          <p className="text-xs italic text-[#64748B] dark:text-[#A8A29E]">
                            Guest note: &ldquo;{booking.specialNote}&rdquo;
                          </p>
                        )}

                        <div className="pt-2 flex flex-col sm:flex-row sm:items-center gap-2.5">
                          <input
                            type="text"
                            aria-label={`Host note for ${booking.bookingId}`}
                            value={noteVal}
                            onChange={(e) =>
                              setBookingNotes((prev) => ({ ...prev, [booking.bookingId]: e.target.value }))
                            }
                            placeholder="Optional host note (e.g. Window table ready)..."
                            className="flex-1 rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-1.5 text-xs focus:outline-none focus:border-[#EA580C]"
                          />
                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            {booking.requestStatus === 'request_sent' && (
                              <button
                                type="button"
                                data-testid={`admin-accept-booking-${booking.bookingId}`}
                                onClick={() =>
                                  void onUpdateReservationStatus(booking.bookingId, 'accepted', noteVal)
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                              >
                                Accept
                              </button>
                            )}
                            {booking.requestStatus === 'accepted' && (
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpdateReservationStatus(booking.bookingId, 'seated', noteVal)
                                }
                                className="px-3 py-1.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-xs font-semibold cursor-pointer"
                              >
                                Mark Seated
                              </button>
                            )}
                            {(booking.requestStatus === 'request_sent' || booking.requestStatus === 'accepted') && (
                              <>
                                <button
                                  type="button"
                                  data-testid={`admin-release-booking-${booking.bookingId}`}
                                  onClick={() =>
                                    void onUpdateReservationStatus(
                                      booking.bookingId,
                                      'no_show_released',
                                      noteVal || 'Released after 2-hour no-show grace window.',
                                    )
                                  }
                                  className="px-2.5 py-1.5 rounded-lg border border-[#D97706]/35 text-[#B45309] dark:text-[#FBBF24] hover:bg-[#FEF3C7]/45 dark:hover:bg-[#78350F]/30 text-xs font-semibold cursor-pointer"
                                >
                                  Release (No-Show)
                                </button>
                                <button
                                  type="button"
                                  data-testid={`admin-test-expiry-${booking.bookingId}`}
                                  onClick={() => {
                                    const pastStart = Date.now() - NO_SHOW_GRACE_MS - 120_000;
                                    const pastRelease = Date.now() - 120_000;
                                    void onUpdateReservationStatus(
                                      booking.bookingId,
                                      booking.requestStatus,
                                      noteVal || 'Simulated 2h expiry test',
                                      { bookedForMs: pastStart, autoReleaseAtMs: pastRelease },
                                    );
                                  }}
                                  className="px-2.5 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-[#64748B] dark:text-[#D6D3D1] hover:border-[#D97706] hover:text-[#B45309] text-xs font-semibold cursor-pointer"
                                >
                                  Test 2h Expiry
                                </button>
                              </>
                            )}
                            {(booking.requestStatus === 'no_show_released' || booking.requestStatus === 'declined') && (
                              <button
                                type="button"
                                data-testid={`admin-restore-booking-${booking.bookingId}`}
                                onClick={() => {
                                  const freshStart = Date.now();
                                  const freshRelease = freshStart + NO_SHOW_GRACE_MS;
                                  void onUpdateReservationStatus(
                                    booking.bookingId,
                                    'accepted',
                                    noteVal || 'Hold restored by host desk (2h window restarted).',
                                    { bookedForMs: freshStart, autoReleaseAtMs: freshRelease },
                                  );
                                }}
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                              >
                                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                                <span>Restore Hold</span>
                              </button>
                            )}
                            {(booking.requestStatus === 'accepted' || booking.requestStatus === 'seated') && (
                              <button
                                type="button"
                                onClick={() =>
                                  void onUpdateReservationStatus(booking.bookingId, 'completed', noteVal)
                                }
                                className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold hover:border-[#1D4ED8] cursor-pointer"
                              >
                                Complete
                              </button>
                            )}
                            {booking.requestStatus !== 'declined' &&
                              booking.requestStatus !== 'completed' &&
                              booking.requestStatus !== 'no_show_released' && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void onUpdateReservationStatus(booking.bookingId, 'declined', noteVal)
                                  }
                                  className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold hover:text-[#B91C1C] hover:border-[#B91C1C] cursor-pointer"
                                >
                                  Decline
                                </button>
                              )}
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredBookings.length === 0 && (
                  <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-8 text-center text-sm text-[#64748B]">
                    No table bookings match this filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- FOOD ORDERS TAB --- */}
          {activeTab === 'orders' && (
            <div className="space-y-4" data-testid="admin-orders-panel">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['all', 'new', 'accepted', 'preparing', 'ready', 'completed', 'cancelled'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setOrderFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                      orderFilter === status
                        ? 'bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] border-transparent'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/12 dark:border-white/15 hover:border-[#EA580C]'
                    }`}
                  >
                    {status === 'all' ? 'All Orders' : getOrderStatusLabel(status)}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filteredOrders.map((order) => {
                  const status = order.orderStatus ?? 'new';
                  return (
                    <div
                      key={order.orderId}
                      data-testid={`admin-order-row-${order.orderId}`}
                      className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-4 sm:p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-mono font-bold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                            #{order.orderId}
                          </h3>
                          <span className="text-xs text-[#64748B] dark:text-[#A8A29E]">{order.placedAt}</span>
                          <span className={`text-xs font-semibold ${statusTextClass(status)}`}>
                            {getOrderStatusLabel(status)}
                          </span>
                          {order.customerName && (
                            <span className="text-xs text-[#475569] dark:text-[#D6D3D1]">
                              · {order.customerName}
                            </span>
                          )}
                        </div>
                        <span className="font-mono text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                          {formatPrice(order.totals.total)}
                        </span>
                      </div>

                      <p className="text-xs text-[#475569] dark:text-[#D6D3D1]">
                        {order.fulfillmentLabel} · {order.paymentLabel}
                        {order.paidCurrency === 'USD' && order.paidUsdTotal
                          ? ` ($${order.paidUsdTotal.toFixed(2)} USD)`
                          : ''}
                        {order.promoCode ? ` · Promo ${order.promoCode}` : ''}
                        {order.funPayerName ? ` · Spin Payer: ${order.funPayerName}` : ''}
                      </p>

                      {order.liveGoogleLocation && (
                        <a
                          href={`https://www.google.com/maps?q=${encodeURIComponent(`${order.liveGoogleLocation.lat},${order.liveGoogleLocation.lng}`)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] dark:text-[#93C5FD] hover:underline"
                        >
                          <MapPin className="w-3.5 h-3.5" />
                          <span>
                            View Delivery Pin ({order.liveGoogleLocation.lat.toFixed(4)},{' '}
                            {order.liveGoogleLocation.lng.toFixed(4)})
                          </span>
                        </a>
                      )}

                      <ul className="text-xs text-[#1E293B] dark:text-[#E7E5E4] space-y-1 border-t border-[#1E293B]/6 dark:border-white/6 pt-2.5">
                        {order.items.map((item) => (
                          <li key={`${order.orderId}-${item.id}`} className="flex justify-between tabular-nums">
                            <span>
                              {item.quantity}× {item.name}
                            </span>
                            <span className="font-mono text-[#64748B] dark:text-[#A8A29E]">
                              {formatPrice(item.quantity * item.unitPrice)}
                            </span>
                          </li>
                        ))}
                      </ul>

                      {order.complimentaryReward && (
                        <p className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
                          Complimentary Delay Reward: {order.complimentaryReward.pizzaName} +{' '}
                          {order.complimentaryReward.drinkNames.join(' & ')} (Ticket #{order.complimentaryReward.ticketId})
                        </p>
                      )}

                      {order.specialNote && (
                        <p className="text-xs italic text-[#64748B] dark:text-[#A8A29E]">
                          Note: &ldquo;{order.specialNote}&rdquo;
                        </p>
                      )}

                      <div className="flex flex-wrap items-center gap-1.5 pt-1">
                        {status === 'new' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateOrderStatus(order.orderId, 'accepted')}
                            className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                          >
                            Accept Order
                          </button>
                        )}
                        {(status === 'new' || status === 'accepted') && (
                          <button
                            type="button"
                            onClick={() => void onUpdateOrderStatus(order.orderId, 'preparing')}
                            className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                          >
                            Start Preparing
                          </button>
                        )}
                        {status === 'preparing' && (
                          <button
                            type="button"
                            onClick={() => void onUpdateOrderStatus(order.orderId, 'ready')}
                            className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                          >
                            Mark Ready
                          </button>
                        )}
                        {status !== 'completed' && status !== 'cancelled' && (
                          <>
                            <button
                              type="button"
                              onClick={() => void onUpdateOrderStatus(order.orderId, 'completed')}
                              className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold hover:border-[#1D4ED8] cursor-pointer"
                            >
                              Complete
                            </button>
                            <button
                              type="button"
                              onClick={() => void onUpdateOrderStatus(order.orderId, 'cancelled')}
                              className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold hover:text-[#B91C1C] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })}
                {filteredOrders.length === 0 && (
                  <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-8 text-center text-sm text-[#64748B]">
                    No food orders match this filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- CATERING TAB --- */}
          {activeTab === 'catering' && (
            <div className="space-y-4" data-testid="admin-catering-panel">
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                {(['all', 'pending', 'quote_sent', 'approved', 'declined', 'completed'] as const).map((status) => (
                  <button
                    key={status}
                    type="button"
                    onClick={() => setCateringFilter(status)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap border cursor-pointer ${
                      cateringFilter === status
                        ? 'bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] border-transparent'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/12 dark:border-white/15 hover:border-[#EA580C]'
                    }`}
                  >
                    {status === 'all' ? 'All Proposals' : getCateringStatusLabel(status)}
                  </button>
                ))}
              </div>

              <div className="space-y-3">
                {filteredCatering.map((inquiry) => {
                  const status = inquiry.status ?? 'pending';
                  const noteVal = cateringNotes[inquiry.inquiryId] ?? inquiry.adminNote ?? '';
                  return (
                    <div
                      key={inquiry.inquiryId}
                      className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-5 space-y-3"
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h3 className="font-semibold text-sm text-[#1C1917] dark:text-[#FAF8F5]">
                            {inquiry.contactName} · {inquiry.eventType}
                          </h3>
                          <span className="font-mono text-xs text-[#64748B] dark:text-[#A8A29E]">
                            #{inquiry.inquiryId}
                          </span>
                          <span className={`text-xs font-semibold ${statusTextClass(status)}`}>
                            {getCateringStatusLabel(status)}
                          </span>
                        </div>
                        <span className="font-mono text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                          {formatPrice(inquiry.estimate.total)}
                        </span>
                      </div>

                      <p className="text-xs text-[#475569] dark:text-[#D6D3D1] tabular-nums">
                        {inquiry.guestCount} guests · {inquiry.days} day{inquiry.days === 1 ? '' : 's'} ({inquiry.eventDate}
                        {inquiry.endDate && inquiry.endDate !== inquiry.eventDate ? ` to ${inquiry.endDate}` : ''}) ·{' '}
                        {inquiry.packageName} · Tip {formatPrice(inquiry.tipAmount ?? 0)}
                      </p>
                      <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">
                        Venue: {inquiry.venue} · Contact: {inquiry.contactInfo}
                        {inquiry.addonNames.length > 0 ? ` · Add-ons: ${inquiry.addonNames.join(', ')}` : ''}
                      </p>
                      {inquiry.notes && (
                        <p className="text-xs italic text-[#64748B] dark:text-[#A8A29E]">
                          Client notes: &ldquo;{inquiry.notes}&rdquo;
                        </p>
                      )}

                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={noteVal}
                          onChange={(e) =>
                            setCateringNotes((prev) => ({ ...prev, [inquiry.inquiryId]: e.target.value }))
                          }
                          placeholder="Internal note or quote summary..."
                          className="flex-1 rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-1.5 text-xs focus:outline-none focus:border-[#EA580C]"
                        />
                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => void onUpdateCateringStatus(inquiry.inquiryId, 'quote_sent', noteVal)}
                            className="px-3 py-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                          >
                            Send Quote
                          </button>
                          <button
                            type="button"
                            onClick={() => void onUpdateCateringStatus(inquiry.inquiryId, 'approved', noteVal)}
                            className="px-3 py-1.5 rounded-lg bg-[#15803D] hover:bg-[#166534] text-white text-xs font-semibold cursor-pointer"
                          >
                            Approve
                          </button>
                          <button
                            type="button"
                            onClick={() => void onUpdateCateringStatus(inquiry.inquiryId, 'completed', noteVal)}
                            className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                          >
                            Complete
                          </button>
                          <button
                            type="button"
                            onClick={() => void onUpdateCateringStatus(inquiry.inquiryId, 'declined', noteVal)}
                            className="px-3 py-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold hover:text-[#B91C1C] cursor-pointer"
                          >
                            Decline
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredCatering.length === 0 && (
                  <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-8 text-center text-sm text-[#64748B]">
                    No catering inquiries match this filter.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* --- OFFERS & SETTINGS TAB --- */}
          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="admin-settings-panel">
              {/* Dedicated Santa Gift Offer & Restore Card */}
              {(() => {
                const santaPromo = promoCodes.find((p) => p.code.toUpperCase() === 'SANTA10');
                const santaStateLabel = !santaPromo
                  ? 'Removed'
                  : santaPromo.active
                    ? 'Active'
                    : 'Paused';
                const santaStateColor = !santaPromo
                  ? 'text-[#B91C1C] dark:text-[#FCA5A5]'
                  : santaPromo.active
                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                    : 'text-[#B45309] dark:text-[#FBBF24]';
                return (
                  <div
                    data-testid="admin-santa-restore-card"
                    className="lg:col-span-2 bg-white dark:bg-[#1C1917] border border-[#EA580C]/25 dark:border-[#FB923C]/25 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="flex items-start gap-3.5 min-w-0">
                      <span className="w-11 h-11 rounded-xl bg-[#B91C1C]/10 dark:bg-[#DC2626]/20 text-[#B91C1C] dark:text-[#FCA5A5] flex items-center justify-center shrink-0">
                        <Gift className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="font-semibold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                            Santa Gift Offer &amp; Restore
                          </h2>
                          <span className={`text-xs font-semibold ${santaStateColor}`}>
                            SANTA10 · {santaStateLabel}
                          </span>
                        </div>
                        <p className="text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                          If Santa&apos;s dropped gift offer was paused or deleted, restore it instantly below — or replay Santa&apos;s sleigh drop so guests receive a fresh gift box on the storefront.
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={restoringGift}
                        data-testid="admin-restore-santa-btn"
                        onClick={async () => {
                          setRestoringGift(true);
                          try {
                            await onRestoreGiftOffers('santa');
                          } finally {
                            setRestoringGift(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Restore SANTA10</span>
                      </button>
                      <button
                        type="button"
                        disabled={restoringGift}
                        data-testid="admin-restore-all-offers-btn"
                        onClick={async () => {
                          setRestoringGift(true);
                          try {
                            await onRestoreGiftOffers('all');
                          } finally {
                            setRestoringGift(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-[#1E293B]/15 dark:border-white/15 hover:border-[#EA580C] px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Restore All Defaults</span>
                      </button>
                      <button
                        type="button"
                        disabled={restoringGift}
                        data-testid="admin-replay-santa-drop-btn"
                        onClick={async () => {
                          setRestoringGift(true);
                          try {
                            await onReplaySantaGiftDrop();
                          } finally {
                            setRestoringGift(false);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] hover:opacity-90 px-3.5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                      >
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Replay Santa Gift Drop</span>
                      </button>
                    </div>
                  </div>
                );
              })()}

              <form
                onSubmit={handleSaveSettings}
                className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-2xl p-5 sm:p-6 space-y-4"
              >
                <h2 className="font-semibold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                  Storefront &amp; Kitchen Settings
                </h2>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Kitchen Status</label>
                  <select
                    value={draftSettings.kitchenStatus}
                    onChange={(e) => {
                      setDraftSettings((prev) => ({
                        ...prev,
                        kitchenStatus: e.target.value as KitchenOpenStatus,
                      }));
                      setSettingsDirty(true);
                    }}
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  >
                    <option value="open">Open — Accepting Orders</option>
                    <option value="busy">Busy — Higher Prep Time Notice</option>
                    <option value="closed">Closed — Pause New Orders</option>
                  </select>
                </div>

                <div className="space-y-2">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.showAnnouncement}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({ ...prev, showAnnouncement: e.target.checked }));
                        setSettingsDirty(true);
                      }}
                    />
                    <span>Show Top Announcement Banner on Storefront</span>
                  </label>
                  <input
                    type="text"
                    value={draftSettings.announcementBanner}
                    onChange={(e) => {
                      setDraftSettings((prev) => ({ ...prev, announcementBanner: e.target.value }));
                      setSettingsDirty(true);
                    }}
                    placeholder="Free delivery above Rs. 1,500 · Use code SANTA10"
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Delivery Fee (NPR)</label>
                    <input
                      type="number"
                      min={0}
                      max={2000}
                      value={draftSettings.standardDeliveryFee}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({
                          ...prev,
                          standardDeliveryFee: Number(e.target.value),
                        }));
                        setSettingsDirty(true);
                      }}
                      className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Free Delivery Min</label>
                    <input
                      type="number"
                      min={0}
                      max={25000}
                      value={draftSettings.freeDeliveryThreshold}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({
                          ...prev,
                          freeDeliveryThreshold: Number(e.target.value),
                        }));
                        setSettingsDirty(true);
                      }}
                      className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Base Dish Timer (m)</label>
                    <input
                      type="number"
                      min={2}
                      max={30}
                      value={draftSettings.baseDishTimerMinutes}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({
                          ...prev,
                          baseDishTimerMinutes: Number(e.target.value),
                        }));
                        setSettingsDirty(true);
                      }}
                      className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.snowDefaultEnabled}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({ ...prev, snowDefaultEnabled: e.target.checked }));
                        setSettingsDirty(true);
                      }}
                    />
                    <span>Enable winter snowfall effect by default for guests</span>
                  </label>
                  <label className="flex items-center gap-2 text-xs font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftSettings.santaSoundDefaultEnabled}
                      onChange={(e) => {
                        setDraftSettings((prev) => ({
                          ...prev,
                          santaSoundDefaultEnabled: e.target.checked,
                        }));
                        setSettingsDirty(true);
                      }}
                    />
                    <span>Enable Santa Christmas music by default</span>
                  </label>
                </div>

                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-4 py-2 text-sm font-semibold cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>Save Store Settings</span>
                </button>
              </form>

              <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-5 sm:p-6 space-y-5">
                <div className="flex items-center gap-2">
                  <Tag className="w-4 h-4 text-[#EA580C]" />
                  <h2 className="font-semibold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                    Promo Codes Manager
                  </h2>
                </div>

                <div className="divide-y divide-[#1E293B]/8 dark:divide-white/8">
                  {promoCodes.map((promo) => (
                    <div key={promo.code} className="py-3 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-mono font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          {promo.code}{' '}
                          <span className="font-sans text-xs font-normal text-[#64748B] dark:text-[#A8A29E]">
                            · {promo.percentOff}% off (min {formatPrice(promo.minSubtotalNpr)}, cap {formatPrice(promo.maxDiscountNpr)})
                          </span>
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                          {promo.title} — {promo.description}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => void onSavePromoCode({ ...promo, active: !promo.active })}
                          className={`text-xs font-semibold cursor-pointer ${
                            promo.active ? 'text-[#15803D] dark:text-[#4ADE80]' : 'text-[#64748B]'
                          }`}
                        >
                          {promo.active ? 'Active' : 'Paused'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void onDeletePromoCode(promo.code)}
                          aria-label={`Delete promo ${promo.code}`}
                          className="p-1.5 rounded-lg border border-[#1E293B]/12 dark:border-white/15 hover:text-[#B91C1C] cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleAddPromo} className="pt-4 border-t border-[#1E293B]/10 dark:border-white/10 space-y-3">
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-[#64748B] dark:text-[#A8A29E]">
                    Add New Promo Code
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      placeholder="Code (e.g. WINTER20)"
                      value={newPromoCode}
                      onChange={(e) => setNewPromoCode(e.target.value.toUpperCase())}
                      className="rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-xs font-mono uppercase"
                    />
                    <input
                      type="text"
                      placeholder="Title (e.g. Winter Deal)"
                      value={newPromoTitle}
                      onChange={(e) => setNewPromoTitle(e.target.value)}
                      className="rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-xs"
                    />
                  </div>
                  <input
                    type="text"
                    placeholder="Short description"
                    value={newPromoDesc}
                    onChange={(e) => setNewPromoDesc(e.target.value)}
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-xs"
                  />
                  <div className="grid grid-cols-3 gap-2">
                    <div>
                      <label className="block text-[11px] text-[#64748B] mb-1">% Off</label>
                      <input
                        type="number"
                        min={1}
                        max={70}
                        value={newPromoPercent}
                        onChange={(e) => setNewPromoPercent(Number(e.target.value))}
                        className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#64748B] mb-1">Min NPR</label>
                      <input
                        type="number"
                        min={0}
                        value={newPromoMin}
                        onChange={(e) => setNewPromoMin(Number(e.target.value))}
                        className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-[#64748B] mb-1">Max Cap</label>
                      <input
                        type="number"
                        min={50}
                        value={newPromoMax}
                        onChange={(e) => setNewPromoMax(Number(e.target.value))}
                        className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-2.5 py-1.5 text-xs font-mono"
                      />
                    </div>
                  </div>
                  {Object.values(promoErrors).length > 0 && (
                    <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">
                      {Object.values(promoErrors)[0]}
                    </p>
                  )}
                  <button
                    type="submit"
                    className="rounded-lg bg-[#1C1917] dark:bg-[#EA580C] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Create Promo Code
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* --- REVIEWS TAB --- */}
          {activeTab === 'reviews' && (
            <div className="space-y-5" data-testid="admin-reviews-panel">
              <div className="relative max-w-sm">
                <Search className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={reviewSearch}
                  onChange={(e) => setReviewSearch(e.target.value)}
                  placeholder="Search guest reviews or dish comments..."
                  className="w-full rounded-lg bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 pl-9 pr-3 py-2 text-sm focus:outline-none focus:border-[#EA580C]"
                />
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#1E293B]/10 dark:border-white/10 font-semibold text-sm">
                    Guest Reviews ({filteredGuestReviews.length})
                  </div>
                  <div className="divide-y divide-[#1E293B]/8 dark:divide-white/8 max-h-[500px] overflow-y-auto">
                    {filteredGuestReviews.map((review) => (
                      <div key={review.id} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            {review.name} · {review.rating}★ · {review.dishOrdered}
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                            &ldquo;{review.quote}&rdquo;
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteGuestReview(review.id)}
                          aria-label={`Remove review by ${review.name}`}
                          className="p-1.5 rounded-lg border border-[#1E293B]/12 dark:border-white/15 hover:text-[#B91C1C] shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl overflow-hidden">
                  <div className="px-5 py-3.5 border-b border-[#1E293B]/10 dark:border-white/10 font-semibold text-sm">
                    Dish Comments ({filteredDishComments.length})
                  </div>
                  <div className="divide-y divide-[#1E293B]/8 dark:divide-white/8 max-h-[500px] overflow-y-auto">
                    {filteredDishComments.map((comment) => (
                      <div key={`${comment.dishId}-${comment.id}`} className="p-4 flex items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1">
                          <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            {comment.author} · {comment.rating}★ · <span className="font-mono">{comment.dishId}</span>
                          </p>
                          <p className="text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                            {comment.comment}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => void onDeleteDishComment(comment.dishId, comment.id)}
                          aria-label={`Remove comment by ${comment.author}`}
                          className="p-1.5 rounded-lg border border-[#1E293B]/12 dark:border-white/15 hover:text-[#B91C1C] shrink-0 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* --- ACCOUNT & EXPORT TAB --- */}
          {activeTab === 'account' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" data-testid="admin-account-panel">
              <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-5 sm:p-6 space-y-4">
                <h2 className="font-semibold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                  Data Exports (CSV)
                </h2>
                <p className="text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                  Download spreadsheet-ready snapshots of food orders, payments, delay rewards, and table bookings.
                </p>
                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={handleExportOrdersCsv}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#1E293B]/15 dark:border-white/15 px-4 py-2 text-xs font-semibold hover:border-[#EA580C] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Orders ({orders.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleExportBookingsCsv}
                    className="inline-flex items-center gap-2 rounded-lg border border-[#1E293B]/15 dark:border-white/15 px-4 py-2 text-xs font-semibold hover:border-[#EA580C] cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export Bookings ({reservations.length})</span>
                  </button>
                </div>
              </div>

              <div className="bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 rounded-xl p-5 sm:p-6 space-y-4">
                <h2 className="font-semibold text-base text-[#1C1917] dark:text-[#FAF8F5]">
                  Admin Account Security
                </h2>
                {adminEnvManaged ? (
                  <p className="text-xs text-[#475569] dark:text-[#D6D3D1] leading-relaxed">
                    Your admin credentials are managed by server environment secrets (<span className="font-mono font-semibold">ADMIN_USERNAME</span> and <span className="font-mono font-semibold">ADMIN_PASSWORD</span>). Update those values in Settings &rarr; Secrets to rotate access.
                  </p>
                ) : (
                  <form onSubmit={handleChangeCredentials} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold mb-1">Current Password</label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">Admin Username</label>
                      <input
                        type="text"
                        required
                        value={nextUsername}
                        onChange={(e) => setNextUsername(e.target.value)}
                        className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold mb-1">New Password (min 8 chars)</label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={nextPassword}
                        onChange={(e) => setNextPassword(e.target.value)}
                        className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                      />
                    </div>
                    {credError && (
                      <p className="text-xs text-[#B91C1C] dark:text-[#FCA5A5]">{credError}</p>
                    )}
                    {credSuccess && (
                      <p className="text-xs text-[#15803D] dark:text-[#4ADE80]">{credSuccess}</p>
                    )}
                    <button
                      type="submit"
                      disabled={credSaving}
                      className="rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-4 py-2 text-xs font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {credSaving ? 'Updating...' : 'Update Credentials'}
                    </button>
                  </form>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

      {/* ADD / EDIT DISH MODAL */}
      {dishModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/70 flex items-center justify-center p-4"
          onClick={() => setDishModalOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-dish-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between gap-4 border-b border-[#1E293B]/10 dark:border-white/10 pb-3">
              <h2 id="admin-dish-modal-title" className="font-[family-name:var(--font-display)] text-xl font-bold">
                {editingDish ? `Edit ${editingDish.name}` : 'Add New Food Item'}
              </h2>
              <button
                type="button"
                onClick={() => setDishModalOpen(false)}
                aria-label="Close dish dialog"
                className="p-1.5 rounded-lg hover:bg-[#1E293B]/8 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmitDish} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Dish Name</label>
                  <input
                    data-testid="admin-dish-name-input"
                    type="text"
                    required
                    value={dishForm.name}
                    onChange={(e) => setDishForm((p) => ({ ...p, name: e.target.value }))}
                    placeholder="e.g. Buff Choila Platter"
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  />
                  {dishFormErrors.name && (
                    <p className="text-[11px] text-[#B91C1C] mt-1">{dishFormErrors.name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Category</label>
                  <select
                    value={dishForm.category}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, category: e.target.value as DishCategory }))
                    }
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  >
                    {DISH_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Price (NPR)</label>
                  <input
                    data-testid="admin-dish-price-input"
                    type="number"
                    min={1}
                    required
                    value={dishForm.price}
                    onChange={(e) => setDishForm((p) => ({ ...p, price: Number(e.target.value) }))}
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm font-mono"
                  />
                  {dishFormErrors.price && (
                    <p className="text-[11px] text-[#B91C1C] mt-1">{dishFormErrors.price}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Dietary Tag</label>
                  <select
                    value={dishForm.dietaryTag}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, dietaryTag: e.target.value as DietaryTag }))
                    }
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  >
                    {DIETARY_TAGS.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Kitchen Prep Time</label>
                  <input
                    type="text"
                    value={dishForm.prepTime}
                    onChange={(e) => setDishForm((p) => ({ ...p, prepTime: e.target.value }))}
                    placeholder="15 mins"
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1">Table Timer Allocation (mins)</label>
                  <input
                    type="number"
                    min={3}
                    max={30}
                    value={dishForm.timerMinutes ?? 5}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, timerMinutes: Number(e.target.value) }))
                    }
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm font-mono"
                  />
                  {dishFormErrors.timerMinutes && (
                    <p className="text-[11px] text-[#B91C1C] mt-1">{dishFormErrors.timerMinutes}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold mb-1">Description</label>
                <textarea
                  data-testid="admin-dish-desc-input"
                  rows={2}
                  required
                  value={dishForm.description}
                  onChange={(e) => setDishForm((p) => ({ ...p, description: e.target.value }))}
                  placeholder="Describe flavors, spice profile, and serving style..."
                  className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                />
                {dishFormErrors.description && (
                  <p className="text-[11px] text-[#B91C1C] mt-1">{dishFormErrors.description}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-semibold mb-1">Ingredients (comma-separated)</label>
                  <input
                    type="text"
                    value={dishForm.ingredientsText}
                    onChange={(e) =>
                      setDishForm((p) => ({ ...p, ingredientsText: e.target.value }))
                    }
                    placeholder="Timur, Garlic, Sesame, Fresh Cilantro"
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Search Keywords (comma-separated)</label>
                  <input
                    type="text"
                    value={dishForm.keywordsText}
                    onChange={(e) => setDishForm((p) => ({ ...p, keywordsText: e.target.value }))}
                    placeholder="momo, spicy, nepali"
                    className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <label className="block text-xs font-semibold">Select Dish Photo or Paste Safe URL</label>
                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {VERIFIED_DISH_IMAGE_GALLERY.map((photo) => {
                    const selected = dishForm.image === photo.src;
                    return (
                      <button
                        key={photo.src}
                        type="button"
                        onClick={() => setDishForm((p) => ({ ...p, image: photo.src }))}
                        title={photo.label}
                        className={`rounded-lg overflow-hidden border-2 transition-all cursor-pointer ${
                          selected ? 'border-[#EA580C]' : 'border-transparent hover:border-[#1E293B]/30'
                        }`}
                      >
                        <img
                          src={photo.src}
                          alt={photo.label}
                          className="w-full h-12 object-cover"
                        />
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  value={dishForm.image}
                  onChange={(e) => setDishForm((p) => ({ ...p, image: e.target.value }))}
                  placeholder="/src/assets/... or https://..."
                  className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-1.5 text-xs font-mono"
                />
                {dishFormErrors.image && (
                  <p className="text-[11px] text-[#B91C1C]">{dishFormErrors.image}</p>
                )}
                {dishForm.image && !sanitizeImageUrl(dishForm.image) && (
                  <p className="text-[11px] text-[#B91C1C]">
                    Only http(s) URLs or verified /src/assets/ paths are allowed.
                  </p>
                )}
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  checked={dishForm.available}
                  onChange={(e) => setDishForm((p) => ({ ...p, available: e.target.checked }))}
                />
                <span>Available for customers to order immediately</span>
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#1E293B]/10 dark:border-white/10">
                <button
                  type="button"
                  onClick={() => setDishModalOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#1E293B]/15 dark:border-white/15 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  data-testid="admin-save-dish-btn"
                  className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                >
                  {editingDish ? 'Save Changes' : 'Add to Live Menu'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADD WALK-IN BOOKING MODAL */}
      {walkInOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#1C1917]/70 flex items-center justify-center p-4"
          onClick={() => setWalkInOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="walkin-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 rounded-2xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#1E293B]/10 dark:border-white/10 pb-3">
              <h2 id="walkin-modal-title" className="font-[family-name:var(--font-display)] text-lg font-bold">
                Add Walk-In Table Booking
              </h2>
              <button
                type="button"
                onClick={() => setWalkInOpen(false)}
                className="p-1 rounded-lg hover:bg-[#1E293B]/8 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSubmitWalkIn} className="space-y-3">
              <input
                type="text"
                required
                placeholder="Guest name"
                value={walkInName}
                onChange={(e) => setWalkInName(e.target.value)}
                className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
              />
              <input
                type="text"
                required
                placeholder="Phone number"
                value={walkInPhone}
                onChange={(e) => setWalkInPhone(e.target.value)}
                className="w-full rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
              />
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  value={walkInTableId}
                  onChange={(e) => setWalkInTableId(e.target.value)}
                  className="rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                >
                  {FLOOR_TABLES.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.seats} seats)
                    </option>
                  ))}
                </select>
                <select
                  value={walkInTimeSlot}
                  onChange={(e) => setWalkInTimeSlot(e.target.value)}
                  className="rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                >
                  {RESERVATION_TIME_SLOTS.map((slot) => (
                    <option key={slot} value={slot}>
                      {slot}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <input
                  type="number"
                  min={1}
                  max={16}
                  value={walkInPartySize}
                  onChange={(e) => setWalkInPartySize(Number(e.target.value))}
                  className="rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm font-mono"
                />
                <input
                  type="text"
                  placeholder="Occasion"
                  value={walkInOccasion}
                  onChange={(e) => setWalkInOccasion(e.target.value)}
                  className="rounded-lg bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/15 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setWalkInOpen(false)}
                  className="px-4 py-2 rounded-lg border border-[#1E293B]/15 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white text-xs font-semibold cursor-pointer"
                >
                  Seat / Accept Booking
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
