import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FLOOR_TABLES,
  NO_SHOW_GRACE_MS,
  VENUE_ZONES,
  buildTableQrToken,
  buildUpcomingDatePresets,
  computeAutoReleaseInfo,
  computeAutoReleaseTimeLabel,
  computeTableBookingTotal,
  generateBookingId,
  getBookedTablesForSlot,
  getSelectedSeatCapacity,
  getTableById,
  getZoneMeta,
  getZonesForTableIds,
  normalizeCustomTimeInput,
  parseBookingStartMs,
  toggleTableSelection,
  validateReservationInput,
  validateReservationPaymentInput,
  verifyTableByPin,
  verifyTableByQrToken,
  type TableReservationRecord,
} from './reservations';

test('VENUE_ZONES covers Bar Side, Garden, Poolside, Stage & Dance, and Open Hearth with unique images', () => {
  assert.equal(VENUE_ZONES.length, 5);
  const ids = VENUE_ZONES.map((z) => z.id);
  assert.deepEqual(ids, ['bar', 'garden', 'pool', 'stage', 'hearth']);

  const imagePaths = new Set(VENUE_ZONES.map((z) => z.image));
  assert.equal(imagePaths.size, 5, 'Each dining area should have its own location photograph');
  for (const zone of VENUE_ZONES) {
    assert.match(zone.image, /^\.?\/src\/assets\/images\/venue_/);
    assert.ok(FLOOR_TABLES.some((t) => t.zone === zone.id));
  }
});

test('computeTableBookingTotal varies table prices by area/table and applies duration surcharge', () => {
  const barTable = getTableById('BR2');
  const poolTable = getTableById('P2');
  const stageTable = getTableById('S2');
  assert.ok(barTable && poolTable && stageTable);
  assert.notEqual(barTable.price, poolTable.price);
  assert.ok(poolTable.price > barTable.price);

  const single = computeTableBookingTotal(['P2'], '90m');
  assert.equal(single.tablesSubtotal, poolTable.price);
  assert.equal(single.durationSurcharge, 0);
  assert.equal(single.total, poolTable.price);

  const multiExtended = computeTableBookingTotal(['BR2', 'P2'], '120m');
  assert.equal(multiExtended.tablesSubtotal, barTable.price + poolTable.price);
  assert.equal(multiExtended.durationSurcharge, 800);
  assert.equal(multiExtended.total, barTable.price + poolTable.price + 800);
});

test('getBookedTablesForSlot merges seed occupied tables with user reservations', () => {
  const userBookings: TableReservationRecord[] = [
    {
      bookingId: 'RES-1001',
      dateKey: '2026-12-17',
      dateLabel: 'Tonight',
      timeSlot: '7:30 PM',
      durationLabel: '2 Hours',
      tableIds: ['P2', 'S3'],
      totalSeats: 8,
      partySize: 4,
      occasion: 'Date Night',
      guestName: 'Maya Chen',
      guestPhone: '9841234567',
      specialNote: '',
      createdAt: '7:00 PM',
      primaryZone: 'pool',
      zoneNames: ['Poolside Deck', 'Acoustic Stage & Dance Lounge'],
      bookingFee: 69,
      paymentMethod: 'esewa',
      paymentLabel: 'eSewa Digital Wallet',
      requestStatus: 'request_sent',
    },
  ];

  const atBookingTime = new Date(2026, 11, 17, 19, 30, 0).getTime();
  const booked = getBookedTablesForSlot('2026-12-17', '7:30 PM', userBookings, atBookingTime);
  assert.equal(booked.has('P1'), true);
  assert.equal(booked.has('P2'), true);
  assert.equal(booked.has('S3'), true);
  assert.equal(booked.has('G1'), false);

  const differentSlot = getBookedTablesForSlot('2026-12-17', '8:30 PM', userBookings, atBookingTime);
  assert.equal(differentSlot.has('S3'), true); // seed occupied at 8:30 PM
  assert.equal(differentSlot.has('G1'), false);
});

test('toggleTableSelection ignores already booked tables and resolves zones accurately', () => {
  const booked = new Set(['BR1', 'P1']);
  const afterBookedClick = toggleTableSelection([], 'BR1', booked);
  assert.deepEqual(afterBookedClick, []);

  const selected1 = toggleTableSelection([], 'P2', booked);
  assert.deepEqual(selected1, ['P2']);

  const selected2 = toggleTableSelection(selected1, 'S2', booked);
  assert.deepEqual(selected2, ['P2', 'S2']);
  assert.equal(getSelectedSeatCapacity(selected2), 8);

  const zones = getZonesForTableIds(selected2);
  assert.deepEqual(
    zones.map((z) => z.id),
    ['pool', 'stage'],
  );
  assert.equal(getZoneMeta('stage').shortLabel, 'Stage & Dance');

  const deselected = toggleTableSelection(selected2, 'P2', booked);
  assert.deepEqual(deselected, ['S2']);
});

test('validateReservationInput and validateReservationPaymentInput enforce required booking & payment fields', () => {
  const invalid = validateReservationInput({
    selectedTableIds: [],
    timeSlot: '',
    guestName: 'M',
    guestPhone: '123',
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.tables);
  assert.ok(invalid.errors.timeSlot);
  assert.ok(invalid.errors.guestName);
  assert.ok(invalid.errors.guestPhone);

  const valid = validateReservationInput({
    selectedTableIds: ['P2'],
    timeSlot: '7:30 PM',
    guestName: 'Maya Chen',
    guestPhone: '9841234567',
  });
  assert.equal(valid.valid, true);
  assert.match(generateBookingId(1700008341), /^RES-\d{4}$/);

  const badWallet = validateReservationPaymentInput({
    paymentMethod: 'esewa',
    walletNumber: '9841',
    cardholderName: '',
    cardLast4: '',
  });
  assert.equal(badWallet.valid, false);
  assert.ok(badWallet.errors.walletNumber);

  const goodWallet = validateReservationPaymentInput({
    paymentMethod: 'khalti',
    walletNumber: '9841234567',
    cardholderName: '',
    cardLast4: '',
  });
  assert.equal(goodWallet.valid, true);
});

test('verifyTableByPin and verifyTableByQrToken strictly validate table identity for dine-in ordering', () => {
  const wrongPin = verifyTableByPin('P2', '0000');
  assert.equal(wrongPin.valid, false);
  assert.ok(wrongPin.error);

  const rightPin = verifyTableByPin('P2', '4822');
  assert.equal(rightPin.valid, true);
  assert.equal(rightPin.table?.id, 'P2');

  const token = buildTableQrToken('S1');
  assert.equal(token, 'SH-TABLE:S1:7394');
  const qrValid = verifyTableByQrToken(token!);
  assert.equal(qrValid.valid, true);
  assert.equal(qrValid.table?.id, 'S1');

  const qrBad = verifyTableByQrToken('SH-TABLE:S1:9999');
  assert.equal(qrBad.valid, false);
});

test('custom time parsing and 2-hour no-show auto-release free unseated tables (e.g. 5:40 PM -> 7:40 PM)', () => {
  assert.equal(normalizeCustomTimeInput('5 40pm'), '5:40 PM');
  assert.equal(normalizeCustomTimeInput('17:40'), '5:40 PM');
  assert.equal(normalizeCustomTimeInput('99:99'), null);
  assert.equal(computeAutoReleaseTimeLabel('5:40 PM'), '7:40 PM');

  const presets = buildUpcomingDatePresets(new Date(2026, 11, 21));
  assert.equal(presets.length, 4);
  assert.equal(presets[0].label, 'Tonight');
  assert.equal(presets[0].key, '2026-12-21');

  const bookingStart = parseBookingStartMs('2026-12-21', '5:40 PM');
  assert.ok(bookingStart !== null);

  const booking: TableReservationRecord = {
    bookingId: 'TB-5400',
    dateKey: '2026-12-21',
    dateLabel: 'Tonight',
    timeSlot: '5:40 PM',
    tableIds: ['G2'],
    totalSeats: 4,
    partySize: 4,
    occasion: 'Dinner',
    guestName: 'Ramesh Rai',
    guestPhone: '9841000011',
    specialNote: '',
    createdAt: '4:00 PM',
    bookingFee: 2200,
    paymentMethod: 'esewa',
    paymentLabel: 'eSewa Digital Wallet',
    requestStatus: 'accepted',
  };

  // 1 hour after 5:40 PM (6:40 PM) -> still held
  const duringGrace = bookingStart + 60 * 60 * 1000;
  const infoDuring = computeAutoReleaseInfo(booking, duringGrace);
  assert.equal(infoDuring.shouldAutoRelease, false);
  assert.equal(infoDuring.formattedReleaseAt, '7:40 PM');
  assert.equal(getBookedTablesForSlot('2026-12-21', '5:40 PM', [booking], duringGrace).has('G2'), true);

  // 2 hours after 5:40 PM (7:40 PM) -> auto-released & table freed
  const afterGrace = bookingStart + NO_SHOW_GRACE_MS + 1000;
  const infoAfter = computeAutoReleaseInfo(booking, afterGrace);
  assert.equal(infoAfter.shouldAutoRelease, true);
  assert.equal(getBookedTablesForSlot('2026-12-21', '5:40 PM', [booking], afterGrace).has('G2'), false);

  // If guest WAS marked seated before 2h expired -> stays held
  const seatedBooking: TableReservationRecord = { ...booking, requestStatus: 'seated' };
  assert.equal(computeAutoReleaseInfo(seatedBooking, afterGrace).shouldAutoRelease, false);
  assert.equal(getBookedTablesForSlot('2026-12-21', '5:40 PM', [seatedBooking], afterGrace).has('G2'), true);
});

