import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { MenuItem } from '../data/restaurantData';
import {
  OperationType,
  db,
  handleFirestoreError,
} from '../firebase';
import type { AdminPromoCode, StoreSettings } from '../utils/admin';
import type { CateringInquiryRecord, CateringRequestStatus } from '../utils/catering';
import type { CompletedOrderReceipt, OrderStatus } from '../utils/checkout';
import {
  buildCateringPayload,
  buildMenuItemPayload,
  buildOrderPayload,
  buildPromoCodePayload,
  buildReservationPayload,
  buildStoreSettingsPayload,
  buildUserProfilePayload,
  sanitizeFirestoreId,
} from '../utils/firestoreSchema';
import type { ReservationRequestStatus, TableReservationRecord } from '../utils/reservations';

export async function upsertUserProfileToFirestore(input: {
  uid: string;
  displayName: string;
  email: string;
  homeLocation?: string;
}): Promise<void> {
  const payload = buildUserProfilePayload(input);
  if (!payload) return;
  const path = `users/${payload.uid}`;
  const ref = doc(db, 'users', payload.uid);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      await updateDoc(ref, {
        displayName: payload.displayName,
        ...(payload.homeLocation ? { homeLocation: payload.homeLocation } : {}),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveOrderToFirestore(
  order: CompletedOrderReceipt,
  ownerUid: string,
): Promise<void> {
  const payload = buildOrderPayload(order, ownerUid, true);
  if (!payload) return;
  const path = `orders/${payload.orderId}`;
  try {
    await setDoc(doc(db, 'orders', payload.orderId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateOrderStatusInFirestore(
  orderId: string,
  orderStatus: OrderStatus,
): Promise<void> {
  const safeId = sanitizeFirestoreId(orderId, 'ORD');
  const path = `orders/${safeId}`;
  try {
    await updateDoc(doc(db, 'orders', safeId), {
      orderStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveReservationToFirestore(
  booking: TableReservationRecord,
  ownerUid: string,
): Promise<void> {
  const payload = buildReservationPayload(booking, ownerUid, true);
  if (!payload) return;
  const path = `reservations/${payload.bookingId}`;
  try {
    await setDoc(doc(db, 'reservations', payload.bookingId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateReservationStatusInFirestore(
  bookingId: string,
  requestStatus: ReservationRequestStatus,
  adminNote?: string,
  autoReleaseAtMs?: number,
): Promise<void> {
  const safeId = sanitizeFirestoreId(bookingId, 'TB');
  const path = `reservations/${safeId}`;
  try {
    const patch: Record<string, unknown> = {
      requestStatus,
      updatedAt: serverTimestamp(),
    };
    if (typeof adminNote === 'string') {
      patch.adminNote = adminNote.trim().slice(0, 240);
    }
    if (typeof autoReleaseAtMs === 'number' && Number.isFinite(autoReleaseAtMs)) {
      patch.autoReleaseAtMs = autoReleaseAtMs;
    }
    await updateDoc(doc(db, 'reservations', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveCateringToFirestore(
  inquiry: CateringInquiryRecord,
  ownerUid: string,
): Promise<void> {
  const payload = buildCateringPayload(inquiry, ownerUid, true);
  if (!payload) return;
  const path = `catering_inquiries/${payload.inquiryId}`;
  try {
    await setDoc(doc(db, 'catering_inquiries', payload.inquiryId), {
      ...payload,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateCateringStatusInFirestore(
  inquiryId: string,
  status: CateringRequestStatus,
  adminNote?: string,
): Promise<void> {
  const safeId = sanitizeFirestoreId(inquiryId, 'CAT');
  const path = `catering_inquiries/${safeId}`;
  try {
    const patch: Record<string, unknown> = {
      status,
      updatedAt: serverTimestamp(),
    };
    if (typeof adminNote === 'string') {
      patch.adminNote = adminNote.trim().slice(0, 240);
    }
    await updateDoc(doc(db, 'catering_inquiries', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveMenuItemToFirestore(item: MenuItem): Promise<void> {
  const payload = buildMenuItemPayload(item);
  const path = `menu_items/${payload.id}`;
  const ref = doc(db, 'menu_items', payload.id);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { id: _id, ...mutable } = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteMenuItemFromFirestore(itemId: string): Promise<void> {
  const safeId = sanitizeFirestoreId(itemId, 'dish');
  const path = `menu_items/${safeId}`;
  try {
    await deleteDoc(doc(db, 'menu_items', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePromoCodeToFirestore(promo: AdminPromoCode): Promise<void> {
  const payload = buildPromoCodePayload(promo);
  if (!payload) return;
  const path = `promo_codes/${payload.code}`;
  const ref = doc(db, 'promo_codes', payload.code);
  try {
    const snap = await getDoc(ref);
    if (snap.exists()) {
      const { code: _code, ...mutable } = payload;
      await updateDoc(ref, {
        ...mutable,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deletePromoCodeFromFirestore(code: string): Promise<void> {
  const safeCode = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!safeCode) return;
  const path = `promo_codes/${safeCode}`;
  try {
    await deleteDoc(doc(db, 'promo_codes', safeCode));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveStoreSettingsToFirestore(settings: StoreSettings): Promise<void> {
  const payload = buildStoreSettingsPayload(settings);
  const path = 'store_settings/main';
  try {
    await setDoc(doc(db, 'store_settings', 'main'), {
      ...payload,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

function isPermissionDeniedError(error: unknown): boolean {
  if (error && typeof error === 'object' && 'code' in error) {
    if ((error as { code?: unknown }).code === 'permission-denied') return true;
  }
  const msg = error instanceof Error ? error.message : String(error);
  return msg.includes('Missing or insufficient permissions') || msg.includes('permission-denied');
}

export async function loadPublicCatalogFromFirestore(): Promise<{
  menuItems: Partial<MenuItem>[];
  promoCodes: AdminPromoCode[];
  settings: Partial<StoreSettings> | null;
}> {
  let menuItems: Partial<MenuItem>[] = [];
  let promoCodes: AdminPromoCode[] = [];
  let settings: Partial<StoreSettings> | null = null;

  try {
    const menuSnap = await getDocs(query(collection(db, 'menu_items'), limit(50)));
    menuItems = menuSnap.docs.map((d) => d.data() as Partial<MenuItem>);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { menuItems, promoCodes, settings };
    }
    handleFirestoreError(error, OperationType.LIST, 'menu_items');
  }

  try {
    const promoSnap = await getDocs(query(collection(db, 'promo_codes'), limit(30)));
    promoCodes = promoSnap.docs.map((d) => d.data() as AdminPromoCode);
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { menuItems, promoCodes, settings };
    }
    handleFirestoreError(error, OperationType.LIST, 'promo_codes');
  }

  try {
    const settingsSnap = await getDoc(doc(db, 'store_settings', 'main'));
    if (settingsSnap.exists()) {
      settings = settingsSnap.data() as Partial<StoreSettings>;
    }
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      return { menuItems, promoCodes, settings };
    }
    handleFirestoreError(error, OperationType.GET, 'store_settings/main');
  }

  return { menuItems, promoCodes, settings };
}

export async function loadUserScopedRecordCounts(ownerUid: string): Promise<{
  ordersCount: number;
  reservationsCount: number;
  cateringCount: number;
}> {
  let ordersCount = 0;
  let reservationsCount = 0;
  let cateringCount = 0;
  try {
    const q = query(collection(db, 'orders'), where('ownerUid', '==', ownerUid), limit(50));
    const snap = await getDocs(q);
    ordersCount = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'orders');
  }
  try {
    const q = query(collection(db, 'reservations'), where('ownerUid', '==', ownerUid), limit(50));
    const snap = await getDocs(q);
    reservationsCount = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'reservations');
  }
  try {
    const q = query(
      collection(db, 'catering_inquiries'),
      where('ownerUid', '==', ownerUid),
      limit(50),
    );
    const snap = await getDocs(q);
    cateringCount = snap.size;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'catering_inquiries');
  }
  return { ordersCount, reservationsCount, cateringCount };
}
