import assert from 'node:assert/strict';
import test from 'node:test';
import type { CompletedOrderItem, CompletedOrderReceipt } from './checkout';
import {
  BASE_DISH_TIMER_MINUTES,
  COMPLIMENTARY_DRINK_OPTIONS,
  COMPLIMENTARY_PIZZA_OPTIONS,
  buildComplimentaryRewardClaim,
  computeTableTimerAllocation,
  createTableOrderTimerSession,
  evaluateTableTimerState,
  extractTableIdFromFulfillmentLabel,
  formatMmSs,
  getDishTimerMinutes,
} from './tableTimer';

function makeMockReceipt(
  fulfillmentType: 'table' | 'delivery' | 'room',
  items: CompletedOrderItem[] = [
    {
      id: 'nepali-jhol-momo',
      name: 'Steamed & Jhol Mo:Mo',
      quantity: 2,
      unitPrice: 320,
    },
  ],
): CompletedOrderReceipt {
  return {
    orderId: 'SH-9012',
    placedAt: '7:45 PM',
    items,
    fulfillmentType,
    fulfillmentLabel:
      fulfillmentType === 'table'
        ? 'Dine-In · Table P2 (QR Verified)'
        : fulfillmentType === 'delivery'
          ? 'Food Delivery · Lazimpat'
          : 'Room Service · Room 204',
    paymentMethod: 'esewa',
    paymentLabel: 'eSewa Digital Wallet',
    totals: {
      subtotal: 640,
      deliveryFee: 0,
      tax: 51.2,
      tipAmount: 0,
      total: 691.2,
      freeDeliveryApplied: false,
    },
    specialNote: '',
  };
}

test('computeTableTimerAllocation sets 1 standard food = 5 min, 2 foods = 10 min, and adds realistic time for slow-cooked dishes', () => {
  assert.equal(BASE_DISH_TIMER_MINUTES, 5);
  assert.equal(getDishTimerMinutes('nepali-jhol-momo'), 5);
  assert.equal(getDishTimerMinutes('nepali-street-chowmein'), 5);
  assert.ok(getDishTimerMinutes('rosemary-lamb-chops') > 5);
  assert.ok(getDishTimerMinutes('saffron-scallop-risotto') > 5);
  assert.ok(getDishTimerMinutes('royal-thakali-khana') > 5);

  // 1 standard dish -> 5 minutes
  const oneFood = computeTableTimerAllocation([
    { id: 'nepali-jhol-momo', name: 'Steamed & Jhol Mo:Mo', quantity: 1 },
  ]);
  assert.equal(oneFood.totalItems, 1);
  assert.equal(oneFood.totalMinutes, 5);
  assert.equal(oneFood.durationMs, 5 * 60 * 1000);
  assert.equal(oneFood.hasSlowCookItems, false);

  // 2 standard dishes -> 10 minutes
  const twoFoods = computeTableTimerAllocation([
    { id: 'nepali-jhol-momo', name: 'Steamed & Jhol Mo:Mo', quantity: 1 },
    { id: 'nepali-street-chowmein', name: 'Kathmandu Street-Style Chowmein', quantity: 1 },
  ]);
  assert.equal(twoFoods.totalItems, 2);
  assert.equal(twoFoods.totalMinutes, 10);
  assert.equal(twoFoods.durationMs, 10 * 60 * 1000);
  assert.equal(twoFoods.hasSlowCookItems, false);

  // 1 standard dish (5m) + 1 slow charcoal lamb chops (10m) -> 15 minutes
  const mixedWithSlow = computeTableTimerAllocation([
    { id: 'nepali-jhol-momo', name: 'Steamed & Jhol Mo:Mo', quantity: 1 },
    { id: 'rosemary-lamb-chops', name: 'Charcoal Rosemary & Garlic Lamb Chops', quantity: 1 },
  ]);
  assert.equal(mixedWithSlow.totalItems, 2);
  assert.equal(mixedWithSlow.totalMinutes, 15);
  assert.equal(mixedWithSlow.durationMs, 15 * 60 * 1000);
  assert.equal(mixedWithSlow.hasSlowCookItems, true);
});

test('createTableOrderTimerSession creates dynamic countdown strictly for table orders', () => {
  const deliverySession = createTableOrderTimerSession(makeMockReceipt('delivery'), 1_000_000);
  const roomSession = createTableOrderTimerSession(makeMockReceipt('room'), 1_000_000);
  const oneDishTableSession = createTableOrderTimerSession(
    makeMockReceipt('table', [
      { id: 'nepali-jhol-momo', name: 'Steamed & Jhol Mo:Mo', quantity: 1, unitPrice: 320 },
    ]),
    1_000_000,
  );
  const twoDishTableSession = createTableOrderTimerSession(makeMockReceipt('table'), 1_000_000);

  assert.equal(deliverySession, null);
  assert.equal(roomSession, null);

  assert.ok(oneDishTableSession);
  assert.equal(oneDishTableSession.targetMinutes, 5);
  assert.equal(oneDishTableSession.durationMs, 5 * 60 * 1000);
  assert.equal(oneDishTableSession.totalDishes, 1);

  assert.ok(twoDishTableSession);
  assert.equal(twoDishTableSession.orderId, 'SH-9012');
  assert.equal(twoDishTableSession.tableId, 'P2');
  assert.equal(twoDishTableSession.targetMinutes, 10);
  assert.equal(twoDishTableSession.durationMs, 10 * 60 * 1000);
  assert.equal(twoDishTableSession.status, 'running');
});

test('evaluateTableTimerState tracks dynamic target countdown, warning window, and overdue unlock', () => {
  const start = 2_000_000;
  // 1 standard dish = 5:00 target
  const fiveMinSession = createTableOrderTimerSession(
    makeMockReceipt('table', [
      { id: 'nepali-jhol-momo', name: 'Steamed & Jhol Mo:Mo', quantity: 1, unitPrice: 320 },
    ]),
    start,
  );
  assert.ok(fiveMinSession);

  const t0 = evaluateTableTimerState(fiveMinSession, start);
  assert.equal(t0.formattedCountdown, '05:00');
  assert.equal(t0.formattedTarget, '05:00');
  assert.equal(t0.isOverdue, false);
  assert.equal(t0.urgencyTone, 'calm');

  // At 4m 15s elapsed (0:45 remaining -> warning tone for 5-min timer)
  const tWarn = evaluateTableTimerState(fiveMinSession, start + 4.25 * 60 * 1000);
  assert.equal(tWarn.formattedCountdown, '00:45');
  assert.equal(tWarn.isOverdue, false);
  assert.equal(tWarn.urgencyTone, 'warning');

  // At 5m 12s elapsed -> overdue! Free pizza & drinks unlocked
  const tOverdue = evaluateTableTimerState(fiveMinSession, start + 5 * 60 * 1000 + 12_000);
  assert.equal(tOverdue.isOverdue, true);
  assert.equal(tOverdue.remainingMs, 0);
  assert.equal(tOverdue.formattedCountdown, '00:00');
  assert.equal(tOverdue.formattedOvertime, '+00:12');
  assert.equal(tOverdue.urgencyTone, 'overdue');
  assert.match(tOverdue.kitchenStageLabel, /Over 5 min/);
});

test('buildComplimentaryRewardClaim validates pizza and 1-2 drink selections and computes complimentary value', () => {
  const missingDrinks = buildComplimentaryRewardClaim(COMPLIMENTARY_PIZZA_OPTIONS[0].id, []);
  assert.equal(missingDrinks.valid, false);

  const tooManyDrinks = buildComplimentaryRewardClaim(COMPLIMENTARY_PIZZA_OPTIONS[0].id, [
    COMPLIMENTARY_DRINK_OPTIONS[0].id,
    COMPLIMENTARY_DRINK_OPTIONS[1].id,
    COMPLIMENTARY_DRINK_OPTIONS[2].id,
  ]);
  assert.equal(tooManyDrinks.valid, false);

  const validClaim = buildComplimentaryRewardClaim(
    COMPLIMENTARY_PIZZA_OPTIONS[0].id,
    [COMPLIMENTARY_DRINK_OPTIONS[0].id, COMPLIMENTARY_DRINK_OPTIONS[1].id],
    1700000001234,
  );
  assert.equal(validClaim.valid, true);
  assert.ok(validClaim.reward);
  assert.equal(validClaim.reward.pizzaName, COMPLIMENTARY_PIZZA_OPTIONS[0].name);
  assert.equal(validClaim.reward.drinkNames.length, 2);
  assert.equal(
    validClaim.reward.worthNpr,
    COMPLIMENTARY_PIZZA_OPTIONS[0].worthNpr +
      COMPLIMENTARY_DRINK_OPTIONS[0].worthNpr +
      COMPLIMENTARY_DRINK_OPTIONS[1].worthNpr,
  );
  assert.match(validClaim.reward.ticketId, /^FREE-\d{4}$/);
});

test('extractTableIdFromFulfillmentLabel and formatMmSs format cleanly', () => {
  assert.equal(extractTableIdFromFulfillmentLabel('Dine-In · Table BR2 (PIN Verified)'), 'BR2');
  assert.equal(formatMmSs(600_000), '10:00');
  assert.equal(formatMmSs(300_000), '05:00');
  assert.equal(formatMmSs(65_000), '01:05');
  assert.equal(formatMmSs(-500), '00:00');
});
