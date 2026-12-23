/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AdminPage } from './components/AdminPage';
import { AuthModal } from './components/AuthModal';
import { auth, isVerifiedFirebaseAdmin, signOutFirebase } from './firebase';
import {
  deleteMenuItemFromFirestore,
  deletePromoCodeFromFirestore,
  loadPublicCatalogFromFirestore,
  saveCateringToFirestore,
  saveMenuItemToFirestore,
  saveOrderToFirestore,
  savePromoCodeToFirestore,
  saveReservationToFirestore,
  saveStoreSettingsToFirestore,
  updateCateringStatusInFirestore,
  updateOrderStatusInFirestore,
  updateReservationStatusInFirestore,
} from './services/firestoreSync';
import { CartCheckoutModal } from './components/CartCheckoutModal';
import { CateringEventsModal } from './components/CateringEventsModal';
import { DishPreviewModal } from './components/DishPreviewModal';
import { ExperienceBanner } from './components/ExperienceBanner';
import { FoodSearchModal } from './components/FoodSearchModal';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { MenuSection } from './components/MenuSection';
import { MikasaCartCompanion, type DishThrowEvent } from './components/MikasaCartCompanion';
import { MouseFocusLight } from './components/MouseFocusLight';
import { Navbar } from './components/Navbar';
import { ReviewsSection } from './components/ReviewsSection';
import { ServicesSection } from './components/ServicesSection';
import { StatementSection } from './components/StatementSection';
import { TableBookingModal } from './components/TableBookingModal';
import { TableOrderTimerBar } from './components/TableOrderTimerBar';
import { ToastNotification, type ToastMessage } from './components/ToastNotification';
import { WinterSantaExperience } from './components/WinterSantaExperience';
import { WinterSnowfallCanvas } from './components/WinterSnowfallCanvas';
import {
  GUEST_REVIEWS,
  INITIAL_DISH_COMMENTS,
  MENU_ITEMS,
  type DishComment,
  type GuestReview,
  type MenuCategory,
  type MenuItem,
  type ServiceOffering,
} from './data/restaurantData';
import {
  DEFAULT_PROMO_CODES,
  DEFAULT_STORE_SETTINGS,
  SEED_PENDING_CATERING,
  SEED_PENDING_RESERVATIONS,
  type AdminPromoCode,
  type StoreSettings,
} from './utils/admin';
import type { AuthMode, SignedInUser } from './utils/auth';
import type { CateringInquiryRecord, CateringRequestStatus } from './utils/catering';
import type { CompletedOrderReceipt, OrderStatus } from './utils/checkout';
import { formatUsd } from './utils/currency';
import {
  decrementTrayItem,
  formatPrice,
  getTraySummary,
  incrementTrayItem,
  type TastingTray,
} from './utils/menu';
import type { Point2D } from './utils/mikasaBot';
import {
  computeAutoReleaseInfo,
  type ReservationRequestStatus,
  type TableReservationRecord,
} from './utils/reservations';
import {
  computeDishRatingSummary,
  computeOverallGuestRating,
  prependDishComment,
  prependGuestReview,
} from './utils/reviews';
import { SEED_ORDER_HISTORY } from './utils/statement';
import {
  createTableOrderTimerSession,
  type TableComplimentaryReward,
  type TableOrderTimerSession,
} from './utils/tableTimer';

const THEME_STORAGE_KEY = 'saffron-hearth-theme';
const DISH_COMMENTS_STORAGE_KEY = 'saffron-hearth-dish-comments';
const GUEST_REVIEWS_STORAGE_KEY = 'saffron-hearth-guest-reviews';
const USER_STORAGE_KEY = 'saffron-hearth-user';
const LAST_RECEIPT_STORAGE_KEY = 'saffron-hearth-last-receipt-v2-npr';
const ORDER_HISTORY_STORAGE_KEY = 'saffron-hearth-order-history-v2-npr';
const TABLE_RESERVATIONS_STORAGE_KEY = 'saffron-hearth-table-reservations-v2-npr';
const CATERING_INQUIRIES_STORAGE_KEY = 'saffron-hearth-catering-inquiries-v2-npr';
const SNOW_ENABLED_STORAGE_KEY = 'saffron-hearth-winter-snow';
const SANTA_SOUND_STORAGE_KEY = 'saffron-hearth-santa-sound';
const SANTA_PROMO_STORAGE_KEY = 'saffron-hearth-santa-promo';
const TABLE_TIMER_STORAGE_KEY = 'saffron-hearth-table-timer-v1';
const ADMIN_MENU_STORAGE_KEY = 'saffron-hearth-admin-menu-v1';
const ADMIN_PROMOS_STORAGE_KEY = 'saffron-hearth-admin-promos-v1';
const ADMIN_SETTINGS_STORAGE_KEY = 'saffron-hearth-admin-settings-v1';
const REMOVED_GUEST_REVIEWS_KEY = 'saffron-hearth-removed-guest-reviews-v1';
const REMOVED_DISH_COMMENTS_KEY = 'saffron-hearth-removed-dish-comments-v1';

function detectAdminRoute(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.location.pathname === '/admin' ||
    window.location.pathname.startsWith('/admin/') ||
    window.location.hash === '#admin'
  );
}

function loadStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    if (typeof window === 'undefined') return 'light';
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY);
    return stored === 'dark' ? 'dark' : 'light';
  });

  const [user, setUser] = useState<SignedInUser | null>(() =>
    loadStoredJson<SignedInUser | null>(USER_STORAGE_KEY, null),
  );
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<AuthMode>('login');
  const [pendingCartDish, setPendingCartDish] = useState<MenuItem | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [cartOpen, setCartOpen] = useState(false);
  const [tableBookingOpen, setTableBookingOpen] = useState(false);
  const [cateringOpen, setCateringOpen] = useState(false);
  const [lastReceipt, setLastReceipt] = useState<CompletedOrderReceipt | null>(() =>
    loadStoredJson<CompletedOrderReceipt | null>(LAST_RECEIPT_STORAGE_KEY, null),
  );
  const [orderHistory, setOrderHistory] = useState<CompletedOrderReceipt[]>(() => {
    const stored = loadStoredJson<CompletedOrderReceipt[] | null>(
      ORDER_HISTORY_STORAGE_KEY,
      null,
    );
    if (stored && Array.isArray(stored) && stored.length > 0) {
      return stored;
    }
    const previousSingle = loadStoredJson<CompletedOrderReceipt | null>(
      LAST_RECEIPT_STORAGE_KEY,
      null,
    );
    return previousSingle ? [previousSingle, ...SEED_ORDER_HISTORY] : SEED_ORDER_HISTORY;
  });
  const [isAdminRoute, setIsAdminRoute] = useState<boolean>(() => detectAdminRoute());
  // Kept strictly in React memory (never localStorage/sessionStorage)
  const [adminSession, setAdminSession] = useState<{
    token: string;
    username: string;
    envManaged: boolean;
  } | null>(null);

  const [menuItems, setMenuItems] = useState<MenuItem[]>(() => {
    const stored = loadStoredJson<MenuItem[] | null>(ADMIN_MENU_STORAGE_KEY, null);
    return stored && Array.isArray(stored) && stored.length > 0 ? stored : MENU_ITEMS;
  });
  const [promoCodes, setPromoCodes] = useState<AdminPromoCode[]>(() => {
    const stored = loadStoredJson<AdminPromoCode[] | null>(ADMIN_PROMOS_STORAGE_KEY, null);
    return stored && Array.isArray(stored) && stored.length > 0 ? stored : DEFAULT_PROMO_CODES;
  });
  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => ({
    ...DEFAULT_STORE_SETTINGS,
    ...loadStoredJson<Partial<StoreSettings>>(ADMIN_SETTINGS_STORAGE_KEY, {}),
  }));
  const [removedGuestReviewIds, setRemovedGuestReviewIds] = useState<string[]>(() =>
    loadStoredJson<string[]>(REMOVED_GUEST_REVIEWS_KEY, []),
  );
  const [removedDishCommentIds, setRemovedDishCommentIds] = useState<Record<string, string[]>>(() =>
    loadStoredJson<Record<string, string[]>>(REMOVED_DISH_COMMENTS_KEY, {}),
  );

  const [reservations, setReservations] = useState<TableReservationRecord[]>(() => {
    const stored = loadStoredJson<TableReservationRecord[] | null>(
      TABLE_RESERVATIONS_STORAGE_KEY,
      null,
    );
    return stored && Array.isArray(stored) && stored.length > 0
      ? stored
      : SEED_PENDING_RESERVATIONS;
  });
  const [cateringInquiries, setCateringInquiries] = useState<CateringInquiryRecord[]>(() => {
    const stored = loadStoredJson<CateringInquiryRecord[] | null>(
      CATERING_INQUIRIES_STORAGE_KEY,
      null,
    );
    return stored && Array.isArray(stored) && stored.length > 0
      ? stored
      : SEED_PENDING_CATERING;
  });

  const [activeCategory, setActiveCategory] = useState<MenuCategory>('All');
  const [previewDish, setPreviewDish] = useState<MenuItem | null>(null);
  const [tray, setTray] = useState<TastingTray>({});
  const [throwEvent, setThrowEvent] = useState<DishThrowEvent | null>(null);
  const [guestCheckoutUnlocked, setGuestCheckoutUnlocked] = useState(false);
  const throwIdRef = useRef(0);
  const authDelayTimerRef = useRef<number | null>(null);
  const [addedDishComments, setAddedDishComments] = useState<
    Record<string, DishComment[]>
  >(() => loadStoredJson<Record<string, DishComment[]>>(DISH_COMMENTS_STORAGE_KEY, {}));
  const [addedGuestReviews, setAddedGuestReviews] = useState<GuestReview[]>(() =>
    loadStoredJson<GuestReview[]>(GUEST_REVIEWS_STORAGE_KEY, []),
  );
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [returnToCartAfterAuth, setReturnToCartAfterAuth] = useState(false);
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);
  const [snowEnabled, setSnowEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(SNOW_ENABLED_STORAGE_KEY) !== 'false';
  });
  const [santaSoundEnabled, setSantaSoundEnabled] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return window.localStorage.getItem(SANTA_SOUND_STORAGE_KEY) !== 'false';
  });
  const [appliedPromoCode, setAppliedPromoCode] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const saved = window.localStorage.getItem(SANTA_PROMO_STORAGE_KEY);
    return saved ? saved : null;
  });
  const [tableTimerSession, setTableTimerSession] = useState<TableOrderTimerSession | null>(() =>
    loadStoredJson<TableOrderTimerSession | null>(TABLE_TIMER_STORAGE_KEY, null),
  );

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    const syncRoute = () => setIsAdminRoute(detectAdminRoute());
    window.addEventListener('popstate', syncRoute);
    window.addEventListener('hashchange', syncRoute);
    return () => {
      window.removeEventListener('popstate', syncRoute);
      window.removeEventListener('hashchange', syncRoute);
    };
  }, []);

  const openAdminPortal = useCallback(() => {
    if (window.location.hash !== '#admin') {
      window.history.pushState(null, '', '#admin');
    }
    setIsAdminRoute(true);
    window.scrollTo({ top: 0 });
  }, []);

  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setFirebaseAuthReady(true);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!firebaseAuthReady) return;
    let cancelled = false;
    void loadPublicCatalogFromFirestore()
      .then((catalog) => {
        if (cancelled) return;
        if (catalog.settings) {
          setStoreSettings((prev) => ({ ...prev, ...catalog.settings }));
        }
        if (catalog.promoCodes.length > 0) {
          setPromoCodes(catalog.promoCodes);
        }
      })
      .catch(() => {
        // Keep bundled/server storefront catalog if Firestore is empty or unreachable
      });
    return () => {
      cancelled = true;
    };
  }, [firebaseAuthReady]);

  const closeAdminPortal = useCallback(() => {
    window.history.pushState(null, '', window.location.pathname === '/admin' ? '/' : '#top');
    setIsAdminRoute(false);
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    const onShortcut = (event: KeyboardEvent) => {
      if (isAdminRoute) return;
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        setSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onShortcut);
    return () => window.removeEventListener('keydown', onShortcut);
  }, [isAdminRoute]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // Ignore storage quota errors
    }
  }, [theme]);

  useEffect(() => {
    try {
      if (user) {
        window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
      } else {
        window.localStorage.removeItem(USER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [user]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        DISH_COMMENTS_STORAGE_KEY,
        JSON.stringify(addedDishComments),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [addedDishComments]);

  useEffect(() => {
    try {
      window.localStorage.setItem(
        GUEST_REVIEWS_STORAGE_KEY,
        JSON.stringify(addedGuestReviews),
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [addedGuestReviews]);

  useEffect(() => {
    try {
      if (tableTimerSession) {
        window.localStorage.setItem(
          TABLE_TIMER_STORAGE_KEY,
          JSON.stringify(tableTimerSession),
        );
      } else {
        window.localStorage.removeItem(TABLE_TIMER_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [tableTimerSession]);

  const showToast = useCallback(
    (title: string, description: string, tone: 'accent' | 'fresh' = 'accent') => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      setToast({
        id: Date.now(),
        title,
        description,
        tone,
      });
      toastTimerRef.current = window.setTimeout(() => {
        setToast(null);
        toastTimerRef.current = null;
      }, 4500);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
      if (authDelayTimerRef.current !== null) {
        window.clearTimeout(authDelayTimerRef.current);
      }
    };
  }, []);

  const persistJson = (key: string, value: unknown) => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota errors
    }
  };

  const lastServerUpdatedAtRef = useRef<string | null>(null);

  const applyServerSnapshot = useCallback((snapshot: Record<string, unknown>) => {
    const nextUpdatedAt =
      typeof snapshot.updatedAt === 'string' ? snapshot.updatedAt : null;
    if (nextUpdatedAt && nextUpdatedAt === lastServerUpdatedAtRef.current) {
      return;
    }
    if (nextUpdatedAt) {
      lastServerUpdatedAtRef.current = nextUpdatedAt;
    }
    if (Array.isArray(snapshot.menuItems) && snapshot.menuItems.length > 0) {
      const next = snapshot.menuItems as MenuItem[];
      setMenuItems(next);
      persistJson(ADMIN_MENU_STORAGE_KEY, next);
    }
    if (Array.isArray(snapshot.orders) && snapshot.orders.length > 0) {
      const next = snapshot.orders as CompletedOrderReceipt[];
      setOrderHistory(next);
      persistJson(ORDER_HISTORY_STORAGE_KEY, next);
    }
    if (Array.isArray(snapshot.reservations) && snapshot.reservations.length > 0) {
      const next = snapshot.reservations as TableReservationRecord[];
      setReservations(next);
      persistJson(TABLE_RESERVATIONS_STORAGE_KEY, next);
    }
    if (Array.isArray(snapshot.cateringInquiries) && snapshot.cateringInquiries.length > 0) {
      const next = snapshot.cateringInquiries as CateringInquiryRecord[];
      setCateringInquiries(next);
      persistJson(CATERING_INQUIRIES_STORAGE_KEY, next);
    }
    if (Array.isArray(snapshot.promoCodes) && snapshot.promoCodes.length > 0) {
      const next = snapshot.promoCodes as AdminPromoCode[];
      setPromoCodes(next);
      persistJson(ADMIN_PROMOS_STORAGE_KEY, next);
    }
    if (snapshot.settings && typeof snapshot.settings === 'object') {
      const incomingSettings = snapshot.settings as Partial<StoreSettings>;
      setStoreSettings((prev) => {
        const next = { ...prev, ...incomingSettings };
        persistJson(ADMIN_SETTINGS_STORAGE_KEY, next);
        return next;
      });
    }
    if (Array.isArray(snapshot.removedGuestReviewIds)) {
      const next = snapshot.removedGuestReviewIds as string[];
      setRemovedGuestReviewIds(next);
      persistJson(REMOVED_GUEST_REVIEWS_KEY, next);
    }
    if (snapshot.removedDishCommentIds && typeof snapshot.removedDishCommentIds === 'object') {
      const next = snapshot.removedDishCommentIds as Record<string, string[]>;
      setRemovedDishCommentIds(next);
      persistJson(REMOVED_DISH_COMMENTS_KEY, next);
    }
  }, []);

  const syncFromServer = useCallback(
    async (force = false) => {
      try {
        const since = !force ? lastServerUpdatedAtRef.current : null;
        const url = since
          ? `/api/store/sync?since=${encodeURIComponent(since)}`
          : '/api/store/sync';
        const res = await fetch(url);
        if (!res.ok) return;
        const data = await res.json();
        if (data.unchanged === true) return;
        if (data.bootstrapped) {
          applyServerSnapshot(data);
        }
      } catch {
        // Offline / static preview fallback
      }
    },
    [applyServerSnapshot],
  );

  const forceRefreshFromServer = useCallback(async () => {
    await syncFromServer(true);
  }, [syncFromServer]);

  const bootstrapPayloadRef = useRef({
    menuItems,
    orders: orderHistory,
    reservations,
    cateringInquiries,
    promoCodes,
    settings: storeSettings,
    guestReviews: [...addedGuestReviews, ...GUEST_REVIEWS],
  });
  bootstrapPayloadRef.current = {
    menuItems,
    orders: orderHistory,
    reservations,
    cateringInquiries,
    promoCodes,
    settings: storeSettings,
    guestReviews: [...addedGuestReviews, ...GUEST_REVIEWS],
  };

  const didBootstrapRef = useRef(false);
  useEffect(() => {
    if (didBootstrapRef.current) return;
    didBootstrapRef.current = true;
    void (async () => {
      try {
        const res = await fetch('/api/store/sync');
        if (!res.ok) return;
        const data = await res.json();
        if (data.bootstrapped) {
          applyServerSnapshot(data);
        } else {
          const bootRes = await fetch('/api/store/bootstrap', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(bootstrapPayloadRef.current),
          });
          if (bootRes.ok) {
            const bootData = await bootRes.json();
            if (typeof bootData.updatedAt === 'string') {
              lastServerUpdatedAtRef.current = bootData.updatedAt;
            }
          }
        }
      } catch {
        // Ignore network errors during initial sync
      }
    })();
  }, [applyServerSnapshot]);

  // Keep storefront and Admin Console synced across tabs & periodic ticks when visible
  useEffect(() => {
    const handleFocus = () => {
      void syncFromServer();
    };
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void syncFromServer();
      }
    };
    window.addEventListener('focus', handleFocus);
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void syncFromServer();
      }
    }, 30_000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearInterval(intervalId);
    };
  }, [syncFromServer]);

  // Auto-release tables whose 2-hour no-show grace window expires while still unseated
  const notifiedAutoReleaseIdsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const checkExpiredHolds = () => {
      const nowMs = Date.now();
      const expiredIds: string[] = [];
      for (const r of reservations) {
        const info = computeAutoReleaseInfo(r, nowMs);
        if (info.shouldAutoRelease) {
          expiredIds.push(r.bookingId);
        }
      }
      if (expiredIds.length === 0) return;
      const expiredSet = new Set(expiredIds);
      setReservations((prev) => {
        const next = prev.map((r) =>
          expiredSet.has(r.bookingId)
            ? {
                ...r,
                requestStatus: 'no_show_released' as ReservationRequestStatus,
                adminNote:
                  r.adminNote || 'Auto-released after 2 hours with no check-in.',
              }
            : r,
        );
        persistJson(TABLE_RESERVATIONS_STORAGE_KEY, next);
        return next;
      });
      const firstFresh = expiredIds.find((id) => !notifiedAutoReleaseIdsRef.current.has(id));
      expiredIds.forEach((id) => notifiedAutoReleaseIdsRef.current.add(id));
      if (firstFresh) {
        showToast(
          'Table Auto-Released',
          `Booking #${firstFresh} freed up after the 2-hour no-show grace window.`,
          'accent',
        );
      }
    };
    checkExpiredHolds();
    const timer = window.setInterval(checkExpiredHolds, 30_000);
    return () => window.clearInterval(timer);
  }, [reservations, showToast]);

  const traySummary = getTraySummary(tray, menuItems);

  const combinedDishCommentsMap = useMemo(() => {
    const map: Record<string, DishComment[]> = {};
    for (const item of menuItems) {
      const removed = new Set(removedDishCommentIds[item.id] ?? []);
      const combined = [
        ...(addedDishComments[item.id] ?? []),
        ...(INITIAL_DISH_COMMENTS[item.id] ?? []),
      ].filter((comment) => !removed.has(comment.id));
      map[item.id] = combined;
    }
    return map;
  }, [menuItems, addedDishComments, removedDishCommentIds]);

  const dishRatings = useMemo(() => {
    const map: Record<string, { rating: number; reviewCount: number }> = {};
    for (const item of menuItems) {
      const combined = combinedDishCommentsMap[item.id] ?? [];
      const addedCount = (addedDishComments[item.id] ?? []).filter(
        (c) => !(removedDishCommentIds[item.id] ?? []).includes(c.id),
      ).length;
      map[item.id] = computeDishRatingSummary(
        item.rating,
        item.reviewCount,
        combined,
        addedCount,
      );
    }
    return map;
  }, [menuItems, combinedDishCommentsMap, addedDishComments, removedDishCommentIds]);

  const allGuestReviews = useMemo(() => {
    const removed = new Set(removedGuestReviewIds);
    return [...addedGuestReviews, ...GUEST_REVIEWS].filter((r) => !removed.has(r.id));
  }, [addedGuestReviews, removedGuestReviewIds]);

  const overallGuestRating = useMemo(
    () => computeOverallGuestRating(allGuestReviews),
    [allGuestReviews],
  );

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  const handleToggleSnow = () => {
    setSnowEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SNOW_ENABLED_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleToggleSantaSound = () => {
    setSantaSoundEnabled((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SANTA_SOUND_STORAGE_KEY, String(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  };

  const handleChangePromoCode = (code: string | null) => {
    setAppliedPromoCode(code);
    try {
      if (code) {
        window.localStorage.setItem(SANTA_PROMO_STORAGE_KEY, code);
      } else {
        window.localStorage.removeItem(SANTA_PROMO_STORAGE_KEY);
      }
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleApplySantaOffer = (code: string) => {
    handleChangePromoCode(code);
    showToast(
      `Santa's Gift Applied (${code})!`,
      '10% off your food order (up to Rs. 500) is ready automatically in your checkout cart.',
      'fresh',
    );
  };

  const handleLoginClick = () => {
    setPendingCartDish(null);
    setAuthModalMode('login');
    setAuthModalOpen(true);
  };

  const handleRegisterClick = () => {
    setPendingCartDish(null);
    setAuthModalMode('register');
    setAuthModalOpen(true);
  };

  const handleSignOut = () => {
    setUser(null);
    void signOutFirebase().catch(() => {});
    showToast(
      'Signed Out',
      'Come back hungry anytime—your tasting list stays right here.',
      'accent',
    );
  };

  const handleAuthSuccess = (signedIn: SignedInUser, mode: AuthMode) => {
    setUser(signedIn);
    const savedDish = pendingCartDish;
    const shouldReopenCart = Boolean(savedDish) || returnToCartAfterAuth;
    setAuthModalOpen(false);
    setPendingCartDish(null);
    setReturnToCartAfterAuth(false);

    if (shouldReopenCart) {
      setCartOpen(true);
      showToast(
        `Welcome, ${signedIn.name}!`,
        `Home location (${signedIn.homeLocation}) saved—ordering from home skips extra location steps.`,
        'fresh',
      );
      return;
    }

    showToast(
      mode === 'register'
        ? `Welcome to the table, ${signedIn.name}!`
        : `Welcome back, ${signedIn.name}!`,
      `Home location saved (${signedIn.homeLocation}) along with your member perks.`,
      'fresh',
    );
  };

  const handleAddDish = (item: MenuItem, sourcePoint?: Point2D) => {
    // If CartCheckoutModal is already open (quantity stepper inside drawer), increment immediately
    if (cartOpen) {
      setTray((prev) => incrementTrayItem(prev, item.id));
      return;
    }

    // Close preview modal so Mikasa's grab-and-throw arc into the Small Cart is fully visible
    setPreviewDish(null);
    throwIdRef.current += 1;
    setThrowEvent({
      id: throwIdRef.current,
      dish: item,
      sourcePoint,
    });
  };

  const handleThrowLanded = useCallback(
    (_eventId: number, dish: MenuItem) => {
      setTray((prev) => incrementTrayItem(prev, dish.id));

      // On first guest add, gently open the welcome/login popup right after Mikasa lands the throw
      if (!user && !guestCheckoutUnlocked) {
        setGuestCheckoutUnlocked(true);
        setPendingCartDish(dish);
        setAuthModalMode('login');
        if (authDelayTimerRef.current !== null) {
          window.clearTimeout(authDelayTimerRef.current);
        }
        authDelayTimerRef.current = window.setTimeout(() => {
          setAuthModalOpen(true);
          authDelayTimerRef.current = null;
        }, 260);
      }
    },
    [user, guestCheckoutUnlocked],
  );

  const handleRemoveDish = (item: MenuItem) => {
    const nextTray = decrementTrayItem(tray, item.id);
    setTray(nextTray);
  };

  const handleClearTray = () => {
    setTray({});
    showToast(
      'Order Cart Cleared',
      'Your menu selection has been reset.',
      'accent',
    );
  };

  const handlePlaceOrder = (receipt: CompletedOrderReceipt) => {
    setLastReceipt(receipt);
    setOrderHistory((prev) => {
      const next = [receipt, ...prev];
      try {
        window.localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
    setTray({});
    try {
      window.localStorage.setItem(LAST_RECEIPT_STORAGE_KEY, JSON.stringify(receipt));
    } catch {
      // Ignore storage quota errors
    }
    void fetch('/api/store/events/order', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ order: receipt }),
    }).catch(() => {});
    if (firebaseUser?.emailVerified) {
      void saveOrderToFirestore(receipt, firebaseUser.uid).catch(() => {});
    }

    const newTableTimer = createTableOrderTimerSession(receipt);
    if (newTableTimer) {
      setTableTimerSession(newTableTimer);
      showToast(
        `Table ${newTableTimer.tableId} Order #${receipt.orderId} Confirmed!`,
        `${newTableTimer.targetMinutes}-Min Table Timer started — over ${newTableTimer.targetMinutes} minutes unlocks a FREE Wood-Fired Pizza & Drinks!`,
        'fresh',
      );
      return;
    }

    showToast(
      `Order #${receipt.orderId} Confirmed!`,
      `${receipt.fulfillmentLabel} · ${receipt.paymentLabel} · Added to your Statement`,
      'fresh',
    );
  };

  const handleSimulateTableDelay = () => {
    setTableTimerSession((prev) => {
      if (!prev || prev.status === 'claimed' || prev.status === 'served_on_time') return prev;
      return {
        ...prev,
        startedAtMs: Date.now() - (prev.durationMs + 5_000),
        status: 'overdue',
      };
    });
  };

  const handleMarkTableServedOnTime = () => {
    const targetMins = tableTimerSession?.targetMinutes ?? 10;
    setTableTimerSession((prev) => {
      if (!prev) return prev;
      const servedAt = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      return {
        ...prev,
        status: 'served_on_time',
        servedAt,
      };
    });
    showToast(
      'Served On Time!',
      `Glad your table dishes arrived hot and fresh within ${targetMins} minutes.`,
      'fresh',
    );
  };

  const handleClaimTableFreeReward = (reward: TableComplimentaryReward) => {
    const activeSession = tableTimerSession;
    if (!activeSession) return;

    setTableTimerSession({
      ...activeSession,
      status: 'claimed',
      claimedReward: reward,
    });

    setOrderHistory((prev) => {
      const next = prev.map((entry) =>
        entry.orderId === activeSession.orderId
          ? { ...entry, complimentaryReward: reward }
          : entry,
      );
      try {
        window.localStorage.setItem(ORDER_HISTORY_STORAGE_KEY, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });

    setLastReceipt((prev) => {
      if (!prev || prev.orderId !== activeSession.orderId) return prev;
      const updated = { ...prev, complimentaryReward: reward };
      try {
        window.localStorage.setItem(LAST_RECEIPT_STORAGE_KEY, JSON.stringify(updated));
      } catch {
        // Ignore storage quota errors
      }
      return updated;
    });

    showToast(
      `FREE Pizza & Drinks Sent to Table ${activeSession.tableId}!`,
      `${reward.pizzaName} + ${reward.drinkNames.join(' & ')} (Rs. 0 · Ticket #${reward.ticketId})`,
      'fresh',
    );
  };

  const handleDismissTableTimer = () => {
    setTableTimerSession(null);
  };

  const handleReorderReceipt = (receipt: CompletedOrderReceipt) => {
    setTray((prev) => {
      let next = { ...prev };
      for (const item of receipt.items) {
        const exists = menuItems.some((m) => m.id === item.id && m.available !== false);
        if (!exists) continue;
        for (let i = 0; i < item.quantity; i += 1) {
          next = incrementTrayItem(next, item.id);
        }
      }
      return next;
    });
    setCartOpen(true);
    showToast(
      `Reordered #${receipt.orderId}`,
      'Those dishes are back in your cart—review your serving option and checkout anytime.',
      'fresh',
    );
  };

  const handleScrollToStatement = () => {
    document.getElementById('statement')?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleSubmitDishComment = (
    dish: MenuItem,
    payload: { author: string; rating: number; comment: string },
  ) => {
    const newComment: DishComment = {
      id: `dish-comment-${Date.now()}`,
      dishId: dish.id,
      author: payload.author,
      rating: payload.rating,
      comment: payload.comment,
      createdAt: 'Just now',
    };
    setAddedDishComments((prev) => prependDishComment(prev, dish.id, newComment));
    showToast(
      'Dish Review Posted',
      `Thanks, ${payload.author}! Your ${payload.rating}★ rating updated ${dish.name}'s average.`,
      'fresh',
    );
  };

  const handleAddGuestReview = (payload: {
    name: string;
    visitContext: string;
    dishOrdered: string;
    rating: number;
    quote: string;
  }) => {
    const newReview: GuestReview = {
      id: `guest-review-${Date.now()}`,
      name: payload.name,
      role: 'Verified Guest',
      visitContext: payload.visitContext,
      rating: payload.rating,
      quote: payload.quote,
      dishOrdered: payload.dishOrdered,
    };
    const nextAll = prependGuestReview(allGuestReviews, newReview);
    const nextAverage = computeOverallGuestRating(nextAll);
    setAddedGuestReviews((prev) => prependGuestReview(prev, newReview));
    void fetch('/api/store/events/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ review: newReview }),
    }).catch(() => {});
    showToast(
      'Guest Review Published',
      `Thank you, ${payload.name}! Verified average is now ${nextAverage.average.toFixed(1)} / 5.`,
      'fresh',
    );
  };

  const handleConfirmTableReservation = (record: TableReservationRecord) => {
    const next = [record, ...reservations];
    setReservations(next);
    persistJson(TABLE_RESERVATIONS_STORAGE_KEY, next);
    void fetch('/api/store/events/reservation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reservation: record }),
    }).catch(() => {});
    if (firebaseUser?.emailVerified) {
      void saveReservationToFirestore(record, firebaseUser.uid).catch(() => {});
    }
    const usdSuffix =
      record.paidCurrency === 'USD' && typeof record.paidUsdTotal === 'number'
        ? ` (${formatUsd(record.paidUsdTotal)} USD)`
        : '';
    showToast(
      `Booking Request Sent! (#${record.bookingId})`,
      `Paid ${formatPrice(record.bookingFee)}${usdSuffix} via ${record.paymentLabel} · Table ${record.tableIds.join(', ')} for ${record.dateLabel} at ${record.timeSlot}`,
      'fresh',
    );
  };

  const handleSubmitCateringInquiry = (inquiry: CateringInquiryRecord) => {
    const next = [inquiry, ...cateringInquiries];
    setCateringInquiries(next);
    persistJson(CATERING_INQUIRIES_STORAGE_KEY, next);
    void fetch('/api/store/events/catering', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ inquiry }),
    }).catch(() => {});
    if (firebaseUser?.emailVerified) {
      void saveCateringToFirestore(inquiry, firebaseUser.uid).catch(() => {});
    }
    const dayPart = inquiry.days === 1 ? '1 day' : `${inquiry.days} days`;
    showToast(
      `Catering Proposal #${inquiry.inquiryId} Sent!`,
      `${inquiry.eventType} · ${dayPart} for ${inquiry.guestCount} guests · ${inquiry.packageName}`,
      'fresh',
    );
  };

  // --- Protected Admin Action Handlers ---
  const adminHeaders = () => ({
    'Content-Type': 'application/json',
    ...(adminSession?.token ? { Authorization: `Bearer ${adminSession.token}` } : {}),
  });

  const handleAdminAuthError = (status: number) => {
    if (status === 401) {
      setAdminSession(null);
      showToast('Session Expired', 'Please sign in to the Admin Console again.', 'accent');
      return true;
    }
    return false;
  };

  const handleAdminSaveDish = async (item: MenuItem, isNew: boolean) => {
    const url = isNew ? '/api/admin/menu' : `/api/admin/menu/${encodeURIComponent(item.id)}`;
    const res = await fetch(url, {
      method: isNew ? 'POST' : 'PUT',
      headers: adminHeaders(),
      body: JSON.stringify(item),
    });
    if (handleAdminAuthError(res.status)) return;
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      showToast('Could Not Save Dish', err.error || 'Please check the dish fields.', 'accent');
      return;
    }
    const data = await res.json();
    const saved = (data.item ?? item) as MenuItem;
    setMenuItems((prev) => {
      const next = isNew
        ? [saved, ...prev]
        : prev.map((entry) => (entry.id === saved.id ? saved : entry));
      persistJson(ADMIN_MENU_STORAGE_KEY, next);
      return next;
    });
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void saveMenuItemToFirestore(saved).catch(() => {});
    }
    showToast(
      isNew ? 'Dish Added to Live Menu' : 'Dish Updated',
      `${saved.name} (${formatPrice(saved.price)}) is now live on the storefront.`,
      'fresh',
    );
  };

  const handleAdminDeleteDish = async (id: string) => {
    const res = await fetch(`/api/admin/menu/${encodeURIComponent(id)}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
    if (handleAdminAuthError(res.status)) return;
    setMenuItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistJson(ADMIN_MENU_STORAGE_KEY, next);
      return next;
    });
    setTray((prev) => {
      const copy = { ...prev };
      delete copy[id];
      return copy;
    });
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void deleteMenuItemFromFirestore(id).catch(() => {});
    }
    showToast('Dish Removed', 'The dish has been removed from the storefront menu.', 'accent');
  };

  const handleAdminToggleDishAvailability = async (item: MenuItem) => {
    const updated: MenuItem = { ...item, available: item.available === false };
    await handleAdminSaveDish(updated, false);
  };

  const handleAdminUpdateOrderStatus = async (orderId: string, status: OrderStatus) => {
    const existing = orderHistory.find((o) => o.orderId === orderId);
    const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderId)}/status`, {
      method: 'PATCH',
      headers: adminHeaders(),
      body: JSON.stringify({ status, order: existing }),
    });
    if (handleAdminAuthError(res.status)) return;
    setOrderHistory((prev) => {
      const next = prev.map((o) => (o.orderId === orderId ? { ...o, orderStatus: status } : o));
      persistJson(ORDER_HISTORY_STORAGE_KEY, next);
      return next;
    });
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void updateOrderStatusInFirestore(orderId, status).catch(() => {});
    }
    showToast('Order Status Updated', `Ticket #${orderId} moved to ${status}.`, 'fresh');
  };

  const handleAdminUpdateReservationStatus = async (
    bookingId: string,
    status: ReservationRequestStatus,
    adminNote?: string,
    overrides?: { bookedForMs?: number; autoReleaseAtMs?: number },
  ) => {
    const existing = reservations.find((r) => r.bookingId === bookingId);
    const res = await fetch(`/api/admin/reservations/${encodeURIComponent(bookingId)}/status`, {
      method: 'PATCH',
      headers: adminHeaders(),
      body: JSON.stringify({
        status,
        adminNote,
        ...(overrides?.bookedForMs !== undefined ? { bookedForMs: overrides.bookedForMs } : {}),
        ...(overrides?.autoReleaseAtMs !== undefined ? { autoReleaseAtMs: overrides.autoReleaseAtMs } : {}),
        reservation: existing,
      }),
    });
    if (handleAdminAuthError(res.status)) return;
    setReservations((prev) => {
      const next = prev.map((r) =>
        r.bookingId === bookingId
          ? {
              ...r,
              requestStatus: status,
              adminNote: adminNote ?? r.adminNote,
              ...(overrides?.bookedForMs !== undefined ? { bookedForMs: overrides.bookedForMs } : {}),
              ...(overrides?.autoReleaseAtMs !== undefined ? { autoReleaseAtMs: overrides.autoReleaseAtMs } : {}),
            }
          : r,
      );
      persistJson(TABLE_RESERVATIONS_STORAGE_KEY, next);
      return next;
    });
    if (status === 'accepted' || status === 'request_sent') {
      notifiedAutoReleaseIdsRef.current.delete(bookingId);
    }
    const labelMap: Record<ReservationRequestStatus, string> = {
      request_sent: 'pending review',
      accepted: 'accepted & held',
      seated: 'checked in / seated',
      completed: 'completed',
      declined: 'declined',
      no_show_released: 'released (2h no-show)',
    };
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void updateReservationStatusInFirestore(
        bookingId,
        status,
        adminNote,
        overrides?.autoReleaseAtMs,
      ).catch(() => {});
    }
    showToast('Table Booking Updated', `Booking #${bookingId} marked as ${labelMap[status]}.`, 'fresh');
  };

  const handleAdminCreateWalkIn = async (record: TableReservationRecord) => {
    const res = await fetch('/api/admin/reservations', {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ reservation: record }),
    });
    if (handleAdminAuthError(res.status)) return;
    setReservations((prev) => {
      const next = [record, ...prev];
      persistJson(TABLE_RESERVATIONS_STORAGE_KEY, next);
      return next;
    });
    showToast(
      'Walk-In Added',
      `${record.guestName} seated/confirmed at Table ${record.tableIds.join(', ')}.`,
      'fresh',
    );
  };

  const handleAdminUpdateCateringStatus = async (
    inquiryId: string,
    status: CateringRequestStatus,
    adminNote?: string,
  ) => {
    const existing = cateringInquiries.find((c) => c.inquiryId === inquiryId);
    const res = await fetch(`/api/admin/catering/${encodeURIComponent(inquiryId)}/status`, {
      method: 'PATCH',
      headers: adminHeaders(),
      body: JSON.stringify({ status, adminNote, inquiry: existing }),
    });
    if (handleAdminAuthError(res.status)) return;
    setCateringInquiries((prev) => {
      const next = prev.map((c) =>
        c.inquiryId === inquiryId
          ? { ...c, status, adminNote: adminNote ?? c.adminNote }
          : c,
      );
      persistJson(CATERING_INQUIRIES_STORAGE_KEY, next);
      return next;
    });
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void updateCateringStatusInFirestore(inquiryId, status, adminNote).catch(() => {});
    }
    showToast('Catering Proposal Updated', `Proposal #${inquiryId} marked as ${status}.`, 'fresh');
  };

  const handleAdminSaveSettings = async (next: StoreSettings) => {
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: adminHeaders(),
      body: JSON.stringify(next),
    });
    if (handleAdminAuthError(res.status)) return;
    setStoreSettings(next);
    persistJson(ADMIN_SETTINGS_STORAGE_KEY, next);
    setSnowEnabled(next.snowDefaultEnabled);
    setSantaSoundEnabled(next.santaSoundDefaultEnabled);
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void saveStoreSettingsToFirestore(next).catch(() => {});
    }
    showToast('Store Settings Saved', 'Live storefront settings updated immediately.', 'fresh');
  };

  const handleAdminSavePromo = async (promo: AdminPromoCode) => {
    const exists = promoCodes.some((p) => p.code.toUpperCase() === promo.code.toUpperCase());
    const url = exists
      ? `/api/admin/promos/${encodeURIComponent(promo.code)}`
      : '/api/admin/promos';
    const res = await fetch(url, {
      method: exists ? 'PUT' : 'POST',
      headers: adminHeaders(),
      body: JSON.stringify(promo),
    });
    if (handleAdminAuthError(res.status)) return;
    setPromoCodes((prev) => {
      const next = exists
        ? prev.map((p) => (p.code.toUpperCase() === promo.code.toUpperCase() ? promo : p))
        : [promo, ...prev];
      persistJson(ADMIN_PROMOS_STORAGE_KEY, next);
      return next;
    });
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void savePromoCodeToFirestore(promo).catch(() => {});
    }
    showToast('Promo Code Saved', `${promo.code} (${promo.percentOff}% off) is updated.`, 'fresh');
  };

  const handleAdminDeletePromo = async (code: string) => {
    const res = await fetch(`/api/admin/promos/${encodeURIComponent(code)}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
    if (handleAdminAuthError(res.status)) return;
    setPromoCodes((prev) => {
      const next = prev.filter((p) => p.code.toUpperCase() !== code.toUpperCase());
      persistJson(ADMIN_PROMOS_STORAGE_KEY, next);
      return next;
    });
    if (isVerifiedFirebaseAdmin(firebaseUser)) {
      void deletePromoCodeFromFirestore(code).catch(() => {});
    }
    showToast('Promo Code Deleted', `${code} removed from active offers.`, 'accent');
  };

  const handleAdminRestoreGiftOffers = async (mode: 'santa' | 'all') => {
    const res = await fetch('/api/admin/promos/restore-defaults', {
      method: 'POST',
      headers: adminHeaders(),
      body: JSON.stringify({ mode }),
    });
    if (handleAdminAuthError(res.status)) return;
    const data = await res.json().catch(() => null);
    if (Array.isArray(data?.promoCodes)) {
      const next = data.promoCodes as AdminPromoCode[];
      setPromoCodes(next);
      persistJson(ADMIN_PROMOS_STORAGE_KEY, next);
    } else {
      const toRestore =
        mode === 'santa'
          ? DEFAULT_PROMO_CODES.filter((p) => p.code === 'SANTA10')
          : DEFAULT_PROMO_CODES;
      setPromoCodes((prev) => {
        const map = new Map(prev.map((p) => [p.code.toUpperCase(), p]));
        for (const item of toRestore) {
          map.set(item.code.toUpperCase(), item);
        }
        const next = Array.from(map.values());
        persistJson(ADMIN_PROMOS_STORAGE_KEY, next);
        return next;
      });
    }
    showToast(
      mode === 'santa' ? "Santa's Gift Restored" : 'Default Offers Restored',
      mode === 'santa'
        ? 'SANTA10 (10% off) is active and ready on the storefront.'
        : 'SANTA10 and FEAST15 are both active on the storefront.',
      'fresh',
    );
  };

  const handleAdminReplaySantaGiftDrop = async () => {
    const nextSettings: StoreSettings = {
      ...storeSettings,
      giftDropTrigger: Date.now(),
    };
    const res = await fetch('/api/admin/settings', {
      method: 'PUT',
      headers: adminHeaders(),
      body: JSON.stringify(nextSettings),
    });
    if (handleAdminAuthError(res.status)) return;
    setStoreSettings(nextSettings);
    persistJson(ADMIN_SETTINGS_STORAGE_KEY, nextSettings);
    showToast(
      'Santa Gift Drop Queued',
      'Santa will replay the gift drop animation on the storefront.',
      'fresh',
    );
  };

  const handleAdminDeleteGuestReview = async (reviewId: string) => {
    const res = await fetch(`/api/admin/reviews/guest/${encodeURIComponent(reviewId)}`, {
      method: 'DELETE',
      headers: adminHeaders(),
    });
    if (handleAdminAuthError(res.status)) return;
    setRemovedGuestReviewIds((prev) => {
      const next = prev.includes(reviewId) ? prev : [...prev, reviewId];
      persistJson(REMOVED_GUEST_REVIEWS_KEY, next);
      return next;
    });
    showToast('Review Removed', 'Hidden from the public storefront reviews section.', 'accent');
  };

  const handleAdminDeleteDishComment = async (dishId: string, commentId: string) => {
    const res = await fetch(
      `/api/admin/reviews/dish/${encodeURIComponent(dishId)}/${encodeURIComponent(commentId)}`,
      {
        method: 'DELETE',
        headers: adminHeaders(),
      },
    );
    if (handleAdminAuthError(res.status)) return;
    setRemovedDishCommentIds((prev) => {
      const current = prev[dishId] ?? [];
      const next = {
        ...prev,
        [dishId]: current.includes(commentId) ? current : [...current, commentId],
      };
      persistJson(REMOVED_DISH_COMMENTS_KEY, next);
      return next;
    });
    showToast('Dish Comment Removed', 'Comment hidden from the dish preview modal.', 'accent');
  };

  const handleServiceAction = (service: ServiceOffering) => {
    if (service.actionType === 'scroll-menu') {
      const target = document.getElementById('explore-menu');
      target?.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (service.actionType === 'toast-reservation') {
      setTableBookingOpen(true);
      return;
    }
    setCateringOpen(true);
  };

  const handleSocialClick = (platform: string) => {
    showToast(
      `Saffron & Hearth on ${platform}`,
      'Follow @saffronandhearth for daily wood-fired specials and seasonal harvest menus.',
      'accent',
    );
  };

  const activeDishComments = previewDish
    ? combinedDishCommentsMap[previewDish.id] ?? []
    : [];

  const activeDishSummary = previewDish
    ? dishRatings[previewDish.id] ?? {
        rating: previewDish.rating,
        reviewCount: previewDish.reviewCount,
      }
    : { rating: 0, reviewCount: 0 };

  if (isAdminRoute) {
    return (
      <>
        <AdminPage
          theme={theme}
          onToggleTheme={handleToggleTheme}
          adminToken={adminSession?.token ?? null}
          adminUsername={adminSession?.username ?? null}
          adminEnvManaged={adminSession?.envManaged ?? false}
          onAuthChange={setAdminSession}
          onBackToStorefront={closeAdminPortal}
          onRefreshFromServer={forceRefreshFromServer}
          menuItems={menuItems}
          orders={orderHistory}
          reservations={reservations}
          cateringInquiries={cateringInquiries}
          promoCodes={promoCodes}
          storeSettings={storeSettings}
          guestReviews={allGuestReviews}
          dishCommentsMap={combinedDishCommentsMap}
          onSaveDish={handleAdminSaveDish}
          onDeleteDish={handleAdminDeleteDish}
          onToggleDishAvailability={handleAdminToggleDishAvailability}
          onUpdateOrderStatus={handleAdminUpdateOrderStatus}
          onUpdateReservationStatus={handleAdminUpdateReservationStatus}
          onCreateWalkInReservation={handleAdminCreateWalkIn}
          onUpdateCateringStatus={handleAdminUpdateCateringStatus}
          onSaveStoreSettings={handleAdminSaveSettings}
          onSavePromoCode={handleAdminSavePromo}
          onDeletePromoCode={handleAdminDeletePromo}
          onRestoreGiftOffers={handleAdminRestoreGiftOffers}
          onReplaySantaGiftDrop={handleAdminReplaySantaGiftDrop}
          onDeleteGuestReview={handleAdminDeleteGuestReview}
          onDeleteDishComment={handleAdminDeleteDishComment}
          onNotify={showToast}
        />
        <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
      </>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF8F5] dark:bg-[#12100E] text-[#1E293B] dark:text-[#FAF8F5] flex flex-col transition-colors duration-200">
      {(storeSettings.showAnnouncement || storeSettings.kitchenStatus !== 'open') && (
        <div
          role="status"
          data-testid="storefront-status-banner"
          className={`px-4 py-2 text-center text-xs font-semibold ${
            storeSettings.kitchenStatus === 'closed'
              ? 'bg-[#B91C1C] text-white'
              : storeSettings.kitchenStatus === 'busy'
                ? 'bg-[#EA580C] text-white'
                : 'bg-[#1C1917] text-[#FAF8F5]'
          }`}
        >
          {storeSettings.kitchenStatus === 'closed'
            ? 'Kitchen is currently closed for new food orders. Table reservations remain open.'
            : storeSettings.kitchenStatus === 'busy'
              ? `Kitchen is busy right now — please allow a few extra minutes. ${storeSettings.showAnnouncement ? storeSettings.announcementBanner : ''}`
              : storeSettings.announcementBanner}
        </div>
      )}
      {gmpQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 px-4 py-2.5 text-amber-900 text-sm flex items-center justify-between gap-4"
        >
          <span>
            Google Maps demo key quota limit reached. To restore full map functionality, switch to
            a Google Cloud project with billing enabled.{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-medium"
            >
              Learn how to resolve this
            </a>
          </span>
          <button
            type="button"
            onClick={() => setGmpQuotaExceeded(false)}
            aria-label="Dismiss notice"
            className="font-bold cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}

      <MouseFocusLight theme={theme} />
      <WinterSnowfallCanvas theme={theme} enabled={snowEnabled} />

      <Navbar
        theme={theme}
        onToggleTheme={handleToggleTheme}
        user={user}
        cartCount={traySummary.totalItems}
        onOpenSearch={() => setSearchOpen(true)}
        onOpenCart={() => setCartOpen(true)}
        onLoginClick={handleLoginClick}
        onRegisterClick={handleRegisterClick}
        onSignOut={handleSignOut}
        onOpenAdmin={openAdminPortal}
      />

      <main className="flex-1">
        <HeroSection
          averageRating={overallGuestRating.average}
          totalReviewCount={overallGuestRating.totalCount}
          onOpenTableBooking={() => setTableBookingOpen(true)}
        />

        {/* Menu Section placed before Services */}
        <MenuSection
          items={menuItems}
          dishRatings={dishRatings}
          activeCategory={activeCategory}
          onCategoryChange={setActiveCategory}
          tray={tray}
          trayCount={traySummary.totalItems}
          traySubtotal={traySummary.subtotal}
          onOpenCart={() => setCartOpen(true)}
          onClearTray={handleClearTray}
          onAddDish={handleAddDish}
          onPreviewDish={setPreviewDish}
          onReserveBannerClick={() => setTableBookingOpen(true)}
        />

        <ServicesSection onServiceAction={handleServiceAction} />

        <StatementSection
          orders={orderHistory}
          reservations={reservations}
          cateringInquiries={cateringInquiries}
          menuItems={menuItems}
          onReorderReceipt={handleReorderReceipt}
          onOpenTableBooking={() => setTableBookingOpen(true)}
          onDownloadNotice={(count) =>
            showToast(
              'Statement Downloaded',
              `Exported ${count} ${count === 1 ? 'record' : 'records'} as a CSV statement.`,
              'fresh',
            )
          }
        />

        <ExperienceBanner onCreateAccountClick={handleRegisterClick} />

        <ReviewsSection
          reviews={allGuestReviews}
          menuItems={menuItems}
          averageRating={overallGuestRating.average}
          totalReviewCount={overallGuestRating.totalCount}
          onAddGuestReview={handleAddGuestReview}
        />
      </main>

      <Footer onSocialClick={handleSocialClick} onOpenAdmin={openAdminPortal} />

      <FoodSearchModal
        isOpen={searchOpen}
        menuItems={menuItems}
        tray={tray}
        onClose={() => setSearchOpen(false)}
        onPreviewDish={setPreviewDish}
        onAddDish={handleAddDish}
      />

      <DishPreviewModal
        dish={previewDish}
        rating={activeDishSummary.rating}
        reviewCount={activeDishSummary.reviewCount}
        comments={activeDishComments}
        quantity={previewDish ? tray[previewDish.id] ?? 0 : 0}
        onClose={() => setPreviewDish(null)}
        onAdd={handleAddDish}
        onRemove={handleRemoveDish}
        onSubmitComment={handleSubmitDishComment}
      />

      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        pendingDish={pendingCartDish}
        onClose={() => setAuthModalOpen(false)}
        onContinueAsGuest={() => {
          setAuthModalOpen(false);
          setPendingCartDish(null);
          setCartOpen(true);
        }}
        onSuccess={handleAuthSuccess}
      />

      <CartCheckoutModal
        isOpen={cartOpen}
        tray={tray}
        menuItems={menuItems}
        user={user}
        reservations={reservations}
        lastReceipt={lastReceipt}
        appliedPromoCode={appliedPromoCode}
        promoCodes={promoCodes}
        storeSettings={storeSettings}
        onChangePromoCode={handleChangePromoCode}
        onClose={() => setCartOpen(false)}
        onAddDish={handleAddDish}
        onRemoveDish={handleRemoveDish}
        onClearTray={handleClearTray}
        onPlaceOrder={handlePlaceOrder}
        onViewStatement={handleScrollToStatement}
        onRequestLogin={() => {
          setCartOpen(false);
          setReturnToCartAfterAuth(true);
          setPendingCartDish(null);
          setAuthModalMode('login');
          setAuthModalOpen(true);
        }}
      />

      <TableBookingModal
        isOpen={tableBookingOpen}
        user={user}
        reservations={reservations}
        onClose={() => setTableBookingOpen(false)}
        onConfirmReservation={handleConfirmTableReservation}
        onViewStatement={handleScrollToStatement}
      />

      <CateringEventsModal
        isOpen={cateringOpen}
        user={user}
        onClose={() => setCateringOpen(false)}
        onSubmitInquiry={handleSubmitCateringInquiry}
      />

      <MikasaCartCompanion
        menuItems={menuItems}
        tray={tray}
        trayCount={traySummary.totalItems}
        traySubtotal={traySummary.subtotal}
        throwEvent={throwEvent}
        onThrowLanded={handleThrowLanded}
        onAddDishFromBot={handleAddDish}
        onOpenCart={() => setCartOpen(true)}
        onOpenTableBooking={() => setTableBookingOpen(true)}
        onOpenCatering={() => setCateringOpen(true)}
      />

      <WinterSantaExperience
        appliedPromoCode={appliedPromoCode}
        snowEnabled={snowEnabled}
        soundEnabled={santaSoundEnabled}
        giftDropTrigger={storeSettings.giftDropTrigger}
        giftOfferConfig={promoCodes.find((p) => p.code.toUpperCase() === 'SANTA10')}
        onToggleSnow={handleToggleSnow}
        onToggleSound={handleToggleSantaSound}
        onApplyPromoOffer={handleApplySantaOffer}
        onOpenCart={() => setCartOpen(true)}
      />

      <TableOrderTimerBar
        session={tableTimerSession}
        onSimulateOverdue={handleSimulateTableDelay}
        onMarkServedOnTime={handleMarkTableServedOnTime}
        onClaimReward={handleClaimTableFreeReward}
        onDismiss={handleDismissTableTimer}
        onViewStatement={handleScrollToStatement}
      />

      <ToastNotification toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}
