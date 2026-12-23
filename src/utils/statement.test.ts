import assert from 'node:assert/strict';
import test from 'node:test';
import type { CateringInquiryRecord } from './catering';
import type { TableReservationRecord } from './reservations';
import {
  SEED_ORDER_HISTORY,
  buildStatementEntries,
  computeStatementSummary,
  filterStatementEntries,
  formatStatementCsv,
} from './statement';

const SAMPLE_RESERVATION: TableReservationRecord = {
  bookingId: 'RES-2044',
  dateKey: '2026-12-17',
  dateLabel: 'Tonight (Thu)',
  timeSlot: '7:30 PM',
  durationLabel: '2 Hours',
  tableIds: ['P2'],
  totalSeats: 4,
  partySize: 4,
  occasion: 'Anniversary',
  guestName: 'Aarav Sharma',
  guestPhone: '9841002233',
  specialNote: 'Poolside candles',
  createdAt: '6:50 PM',
  primaryZone: 'pool',
  zoneNames: ['Poolside Deck'],
  bookingFee: 4300,
  paymentMethod: 'esewa',
  paymentLabel: 'eSewa Digital Wallet',
  requestStatus: 'request_sent',
  tablePins: { P2: '4822' },
};

const SAMPLE_CATERING: CateringInquiryRecord = {
  inquiryId: 'CAT-881',
  eventType: 'Corporate / Office Lunch',
  eventDate: '2026-12-22',
  guestCount: 30,
  days: 2,
  endDate: '2026-12-23',
  packageId: 'signature',
  packageName: 'Saffron Signature Feast',
  addonNames: ['Live Pizza Station'],
  venue: 'Lazimpat Studio',
  contactName: 'Aarav Sharma',
  contactInfo: 'aarav@example.com',
  notes: '',
  tipAmount: 0,
  estimate: {
    guestCount: 30,
    days: 2,
    packageSubtotal: 168000,
    addonsTotal: 24000,
    perDaySubtotal: 96000,
    bulkDiscount: 0,
    discountApplied: false,
    preTipTotal: 192000,
    tipAmount: 0,
    total: 192000,
    perGuestEffective: 6400,
    perGuestPerDay: 3200,
  },
  createdAt: '6:55 PM',
};

test('computeStatementSummary calculates total paid, dishes purchased, and payment breakdown', () => {
  const summary = computeStatementSummary(
    SEED_ORDER_HISTORY,
    [SAMPLE_RESERVATION],
    [SAMPLE_CATERING],
  );

  assert.equal(summary.foodOrderCount, 2);
  assert.equal(summary.totalDishesPurchased, 6);
  assert.equal(summary.totalFoodSpent, 8604.2); // 4304.20 food (with Rs. 250 tip) + 4300 paid table deposit
  assert.equal(summary.reservationCount, 1);
  assert.equal(summary.cateringCount, 1);
  assert.equal(summary.totalEntries, 4);
  assert.match(summary.topPaymentMethodLabel, /Khalti|eSewa/);
});

test('buildStatementEntries and filterStatementEntries filter by type, payment method, and search query', () => {
  const entries = buildStatementEntries(
    SEED_ORDER_HISTORY,
    [SAMPLE_RESERVATION],
    [SAMPLE_CATERING],
    {
      'calabrian-diavola-pizza': '/src/assets/images/dish_woodfired_pizza_1797395932194.jpg',
    },
  );

  assert.equal(entries.length, 4);

  const esewaOnly = filterStatementEntries(entries, {
    typeFilter: 'all',
    paymentFilter: 'esewa',
    query: '',
  });
  assert.equal(esewaOnly.length, 2);
  assert.deepEqual(
    esewaOnly.map((e) => e.refCode),
    ['#SH-4812', '#RES-2044'],
  );

  const poolBookings = filterStatementEntries(entries, {
    typeFilter: 'reservation',
    paymentFilter: 'all',
    query: 'poolside',
  });
  assert.equal(poolBookings.length, 1);
  assert.equal(poolBookings[0].refCode, '#RES-2044');
  assert.equal(poolBookings[0].statusLabel, 'Request Sent · Paid');
  assert.equal(poolBookings[0].amountLabel, 'Rs. 4,300');
  assert.match(poolBookings[0].thumbnailUrl ?? '', /venue_poolside_deck/);
});

test('formatStatementCsv outputs valid CSV header and transaction rows', () => {
  const entries = buildStatementEntries(SEED_ORDER_HISTORY, [SAMPLE_RESERVATION], [], {});
  const csv = formatStatementCsv(entries);
  const lines = csv.split('\n');

  assert.equal(lines.length, 4);
  assert.match(lines[0], /^Reference,Type,Date\/Time,Description/);
  assert.match(csv, /#SH-4812/);
  assert.match(csv, /eSewa Digital Wallet/);
  assert.match(csv, /#RES-2044/);
});
