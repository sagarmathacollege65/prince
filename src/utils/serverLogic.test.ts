import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NO_SHOW_GRACE_MS,
  computeServerOrderQuote,
  expireNoShowReservations,
  getBookedTableIdsForSlot,
  stripUnsafeKeys,
} from './serverLogic.ts';

test('computeServerOrderQuote computes authoritative subtotal, promo, tax, delivery, and tip', () => {
  const { quote, error } = computeServerOrderQuote({
    items: [
      { id: 'momo', quantity: 2 },
      { id: 'pizza', quantity: 1 },
    ],
    menuItems: [
      { id: 'momo', name: 'Jhol Mo:Mo', price: 380, available: true },
      { id: 'pizza', name: 'Diavola Pizza', price: 950, available: true },
    ],
    promoCodes: [
      {
        code: 'SANTA10',
        percentOff: 10,
        minSubtotalNpr: 400,
        maxDiscountNpr: 500,
        active: true,
      },
    ],
    fulfillmentType: 'delivery',
    promoCode: 'santa10',
    tipAmount: 100,
    standardDeliveryFee: 150,
    freeDeliveryThreshold: 1500,
  });

  assert.equal(error, undefined);
  assert.ok(quote);
  assert.equal(quote.subtotal, 1710);
  assert.equal(quote.discountAmount, 171);
  assert.equal(quote.appliedPromoCode, 'SANTA10');
  // Discounted subtotal = 1539 >= 1500 -> free delivery!
  assert.equal(quote.freeDeliveryApplied, true);
  assert.equal(quote.deliveryFee, 0);
  assert.equal(quote.tax, Math.round(1539 * 0.08));
  assert.equal(quote.tipAmount, 100);
  assert.equal(quote.total, 1539 + quote.tax + 100);
});

test('computeServerOrderQuote rejects sold-out and unknown dishes', () => {
  const soldOut = computeServerOrderQuote({
    items: [{ id: 'lamb', quantity: 1 }],
    menuItems: [{ id: 'lamb', name: 'Lamb Chops', price: 1800, available: false }],
    promoCodes: [],
    fulfillmentType: 'table',
  });
  assert.match(soldOut.error || '', /sold out/i);

  const missing = computeServerOrderQuote({
    items: [{ id: 'fake-dish', quantity: 1 }],
    menuItems: [],
    promoCodes: [],
    fulfillmentType: 'table',
  });
  assert.match(missing.error || '', /unknown/i);
});

test('expireNoShowReservations releases expired unseated holds and leaves seated/future bookings active', () => {
  const base = 1_700_000_000_000;
  const reservations = [
    {
      bookingId: 'TB-EXPIRED',
      dateKey: '2026-12-21',
      timeSlot: '5:40 PM',
      tableIds: ['P2'],
      requestStatus: 'accepted',
      bookedForMs: base - NO_SHOW_GRACE_MS - 1000,
    },
    {
      bookingId: 'TB-SEATED',
      dateKey: '2026-12-21',
      timeSlot: '5:40 PM',
      tableIds: ['H1'],
      requestStatus: 'seated',
      bookedForMs: base - NO_SHOW_GRACE_MS - 60_000,
    },
    {
      bookingId: 'TB-ACTIVE',
      dateKey: '2026-12-21',
      timeSlot: '7:30 PM',
      tableIds: ['G1'],
      requestStatus: 'accepted',
      autoReleaseAtMs: base + 60 * 60 * 1000,
    },
  ];

  const { updated, expiredIds } = expireNoShowReservations(reservations, base);
  assert.deepEqual(expiredIds, ['TB-EXPIRED']);
  assert.equal(updated[0].requestStatus, 'no_show_released');
  assert.equal(updated[1].requestStatus, 'seated');
  assert.equal(updated[2].requestStatus, 'accepted');

  const activeG1 = getBookedTableIdsForSlot(updated, '2026-12-21', '7:30 pm');
  assert.equal(activeG1.length, 1);
  assert.equal(activeG1[0].tableId, 'G1');

  const freedP2 = getBookedTableIdsForSlot(updated, '2026-12-21', '5:40 PM');
  assert.equal(freedP2.some((t) => t.tableId === 'P2'), false);
  assert.equal(freedP2.some((t) => t.tableId === 'H1'), true);
});

test('stripUnsafeKeys removes prototype pollution keys', () => {
  const dirty = JSON.parse('{"name":"Momo","__proto__":{"admin":true},"constructor":"bad"}');
  const clean = stripUnsafeKeys(dirty);
  assert.equal(clean.name, 'Momo');
  assert.equal(Object.prototype.hasOwnProperty.call(clean, '__proto__'), false);
  assert.equal(Object.prototype.hasOwnProperty.call(clean, 'constructor'), false);
});
