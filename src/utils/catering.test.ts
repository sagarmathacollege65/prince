import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCateringEndDate,
  computeCateringEstimate,
  generateCateringId,
  validateCateringInput,
} from './catering';

test('computeCateringEstimate calculates NPR packages, flat/per-guest addons, and 10% bulk discount', () => {
  const smallEvent = computeCateringEstimate({
    guestCount: 25,
    packageId: 'artisan',
    addonIds: ['live-chef'],
  });
  assert.equal(smallEvent.days, 1);
  assert.equal(smallEvent.packageSubtotal, 45000);
  assert.equal(smallEvent.addonsTotal, 18000);
  assert.equal(smallEvent.discountApplied, false);
  assert.equal(smallEvent.bulkDiscount, 0);
  assert.equal(smallEvent.tipAmount, 0);
  assert.equal(smallEvent.total, 63000);

  const largeEvent = computeCateringEstimate({
    guestCount: 60,
    packageId: 'signature',
    addonIds: ['live-chef', 'mocktail-bar'],
  });
  // 60 * 2800 = 168000; addons = 18000 + (60 * 450 = 27000) = 45000; gross = 213000; 10% discount = 21300; total = 191700
  assert.equal(largeEvent.packageSubtotal, 168000);
  assert.equal(largeEvent.addonsTotal, 45000);
  assert.equal(largeEvent.discountApplied, true);
  assert.equal(largeEvent.bulkDiscount, 21300);
  assert.equal(largeEvent.total, 191700);
  assert.equal(largeEvent.perGuestEffective, 3195);
});

test('computeCateringEstimate multiplies by booked days and adds percentage or custom staff tips', () => {
  const threeDayWedding = computeCateringEstimate({
    guestCount: 30,
    days: 3,
    packageId: 'artisan', // 1800/guest/day -> 54000/day -> 162000 for 3 days
    addonIds: ['servers-setup'], // 12000/day -> 36000 for 3 days
    tipPercent: 10, // 10% of 198000 = 19800
  });
  assert.equal(threeDayWedding.days, 3);
  assert.equal(threeDayWedding.perDaySubtotal, 66000);
  assert.equal(threeDayWedding.packageSubtotal, 162000);
  assert.equal(threeDayWedding.addonsTotal, 36000);
  assert.equal(threeDayWedding.preTipTotal, 198000);
  assert.equal(threeDayWedding.tipAmount, 19800);
  assert.equal(threeDayWedding.total, 217800);

  const customTipEvent = computeCateringEstimate({
    guestCount: 20,
    days: 2,
    packageId: 'artisan',
    addonIds: [],
    customTipAmount: 2500,
  });
  assert.equal(customTipEvent.preTipTotal, 72000);
  assert.equal(customTipEvent.tipAmount, 2500);
  assert.equal(customTipEvent.total, 74500);

  assert.equal(computeCateringEndDate('2026-12-28', 1), '2026-12-28');
  assert.equal(computeCateringEndDate('2026-12-28', 3), '2026-12-30');
  assert.equal(computeCateringEndDate('2026-12-30', 3), '2027-01-01');
});

test('validateCateringInput rejects missing date, venue, name, or contact info', () => {
  const bad = validateCateringInput({
    eventDate: '',
    venue: 'Hi',
    contactName: 'A',
    contactInfo: '123',
  });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.eventDate);
  assert.ok(bad.errors.venue);
  assert.ok(bad.errors.contactName);
  assert.ok(bad.errors.contactInfo);

  const ok = validateCateringInput({
    eventDate: '2026-12-28',
    venue: 'Northline Studio Rooftop',
    contactName: 'Devon Brooks',
    contactInfo: 'devon@northline.io',
  });
  assert.equal(ok.valid, true);
  assert.match(generateCateringId(1700005921), /^CAT-\d{4}$/);
});
