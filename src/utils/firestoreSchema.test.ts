import assert from 'node:assert/strict';
import test from 'node:test';
import {
  buildCateringPayload,
  buildMenuItemPayload,
  buildOrderPayload,
  buildPromoCodePayload,
  buildReservationPayload,
  buildStoreSettingsPayload,
  buildUserProfilePayload,
  isTerminalOrderStatus,
  isTerminalReservationStatus,
  isValidFirestoreId,
} from './firestoreSchema.ts';

test('User profile payload locks role to customer and rejects invalid IDs/emails', () => {
  const valid = buildUserProfilePayload({
    uid: 'user_abc-123',
    displayName: 'Aarav Shrestha',
    email: 'AARAV@EXAMPLE.COM',
    homeLocation: 'Lazimpat, Kathmandu',
  });
  assert.ok(valid);
  assert.equal(valid.role, 'customer');
  assert.equal(valid.email, 'aarav@example.com');

  // Dirty Dozen #7: ID Poisoning
  assert.equal(
    buildUserProfilePayload({
      uid: 'x'.repeat(200),
      displayName: 'Bad',
      email: 'bad@example.com',
    }),
    null,
  );
  assert.equal(
    buildUserProfilePayload({
      uid: 'bad/path/../id',
      displayName: 'Bad',
      email: 'bad@example.com',
    }),
    null,
  );
});

test('Order payload strips shadow fields, enforces initial status, and clamps bounds', () => {
  const order = {
    orderId: 'ORD-9001',
    placedAt: 'now',
    items: Array.from({ length: 50 }, (_, i) => ({
      id: `item-${i}`,
      name: `Mo:Mo ${i}`,
      quantity: 2,
      unitPrice: 350,
    })),
    fulfillmentType: 'delivery' as const,
    fulfillmentLabel: 'Home delivery',
    paymentMethod: 'esewa' as const,
    paymentLabel: 'eSewa',
    totals: {
      subtotal: 1000,
      deliveryFee: 150,
      tax: 80,
      tipAmount: 0,
      total: 1230,
      freeDeliveryApplied: false,
    },
    specialNote: 'Hot please',
    orderStatus: 'completed' as const,
    // Shadow field simulation
    isPaid: true,
  };

  const payload = buildOrderPayload(order, 'owner_uid_1', true);
  assert.ok(payload);
  assert.equal(payload.orderStatus, 'new');
  assert.equal(payload.itemsSummary.length, 40);
  assert.equal(payload.ownerUid, 'owner_uid_1');
  assert.equal('isPaid' in payload, false);
});

test('Reservation payload guards tableIds array size and rejects empty/poisoned bookings', () => {
  const booking = {
    bookingId: 'TB-5001',
    dateKey: '2026-12-25',
    dateLabel: 'Tonight',
    timeSlot: '5:40 PM',
    tableIds: ['P1', 'P2', 'P3', 'P4', 'P5', 'P6', 'P7', 'P8', 'P9', 'P10'],
    totalSeats: 20,
    partySize: 8,
    occasion: 'Dinner',
    guestName: 'Sita',
    guestPhone: '9841000000',
    specialNote: '',
    createdAt: 'now',
    bookingFee: 4000,
    paymentMethod: 'esewa' as const,
    paymentLabel: 'eSewa',
    requestStatus: 'accepted' as const,
  };

  const payload = buildReservationPayload(booking, 'uid_sita', true);
  assert.ok(payload);
  assert.equal(payload.tableIds.length, 8);
  assert.equal(payload.requestStatus, 'request_sent');

  // Empty tableIds rejected
  assert.equal(
    buildReservationPayload({ ...booking, tableIds: [] }, 'uid_sita', true),
    null,
  );
});

test('Promo code, catering, menu item, and settings enforce Dirty Dozen bounds', () => {
  const badPromo = buildPromoCodePayload({
    code: 'santa10!!',
    title: 'X'.repeat(200),
    description: 'Big discount',
    percentOff: 250,
    minSubtotalNpr: -50,
    maxDiscountNpr: 9999999,
    active: true,
  });
  assert.ok(badPromo);
  assert.equal(badPromo.code, 'SANTA10');
  assert.equal(badPromo.percentOff, 90);
  assert.equal(badPromo.minSubtotalNpr, 0);
  assert.equal(badPromo.maxDiscountNpr, 100000);
  assert.equal(badPromo.title.length, 80);

  const cat = buildCateringPayload(
    {
      inquiryId: 'CAT-77',
      eventType: 'Wedding & Reception',
      guestCount: 9999,
      days: 14,
      packageId: 'grand',
      packageName: 'Grand Celebration',
      addonNames: [],
      eventDate: '2026-12-30',
      venue: 'Lalitpur Courtyard',
      contactName: 'Ramesh',
      contactInfo: '9800000000',
      notes: '',
      estimate: {
        guestCount: 100,
        days: 7,
        packageSubtotal: 1000,
        addonsTotal: 0,
        perDaySubtotal: 1000,
        bulkDiscount: 0,
        discountApplied: false,
        preTipTotal: 1000,
        tipAmount: 0,
        total: 1000,
        perGuestEffective: 10,
        perGuestPerDay: 10,
      },
      createdAt: 'now',
    },
    'owner_ramesh',
    true,
  );
  assert.ok(cat);
  assert.equal(cat.guestCount, 2000);
  assert.equal(cat.days, 7);
  assert.equal(cat.status, 'pending');

  const settings = buildStoreSettingsPayload({
    kitchenStatus: 'open',
    announcementBanner: 'A'.repeat(400),
    showAnnouncement: true,
    standardDeliveryFee: 99999,
    freeDeliveryThreshold: 1500,
    baseDishTimerMinutes: 0,
    snowDefaultEnabled: true,
    santaSoundDefaultEnabled: true,
  });
  assert.equal(settings.announcementBanner.length, 240);
  assert.equal(settings.standardDeliveryFee, 5000);
  assert.equal(settings.baseDishTimerMinutes, 1);

  const dish = buildMenuItemPayload({
    id: 'bad dish!!',
    name: 'Jhol Mo:Mo',
    category: 'Nepali Specials',
    dietaryTag: "Chef's Special",
    description: 'Steamed dumplings',
    price: 380,
    rating: 4.9,
    reviewCount: 10,
    prepTime: '15m',
    calories: '420 kcal',
    ingredients: Array.from({ length: 40 }, (_, i) => `ing-${i}`),
    chefNote: 'Served warm',
    image: '/img.jpg',
    imageAlt: 'Momo',
  });
  assert.equal(isValidFirestoreId(dish.id), true);
  assert.equal(dish.ingredients?.length, 25);

  assert.equal(isTerminalOrderStatus('completed'), true);
  assert.equal(isTerminalOrderStatus('preparing'), false);
  assert.equal(isTerminalReservationStatus('no_show_released'), true);
  assert.equal(isTerminalReservationStatus('accepted'), false);
});
