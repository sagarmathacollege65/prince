import assert from 'node:assert/strict';
import test from 'node:test';
import {
  computeCheckoutTip,
  computeOrderTotals,
  formatFulfillmentSummary,
  generateOrderId,
  getPaymentDisplayLabel,
  isUsingSavedHomeLocation,
  requiresLiveGoogleLocationForCod,
  validateCheckoutInput,
  type CheckoutFormInput,
  type LiveGoogleLocation,
} from './checkout';

const BASE_INPUT: CheckoutFormInput = {
  fulfillmentType: 'delivery',
  deliveryLocationMode: 'outside',
  deliveryAddress: '418 Alder Grove Ave, Lazimpat',
  deliveryPhone: '9841234567',
  tableNumber: '',
  roomNumber: '',
  specialNote: '',
  paymentMethod: 'esewa',
  walletNumber: '9841234567',
  cardholderName: '',
  cardLast4: '',
};

const SAMPLE_LIVE_LOC: LiveGoogleLocation = {
  lat: 27.717245,
  lng: 85.32396,
  capturedAt: '07:45 PM',
  accuracyMeters: 18,
  source: 'gps',
};

test('computeOrderTotals applies NPR delivery fee under Rs. 1,500 threshold, waives for table/room or >= Rs. 1,500, and adds tips', () => {
  const deliverySmall = computeOrderTotals(800, 'delivery');
  assert.equal(deliverySmall.deliveryFee, 150);
  assert.equal(deliverySmall.tax, 64);
  assert.equal(deliverySmall.tipAmount, 0);
  assert.equal(deliverySmall.total, 1014);
  assert.equal(deliverySmall.freeDeliveryApplied, false);

  const deliveryFree = computeOrderTotals(2000, 'delivery');
  assert.equal(deliveryFree.deliveryFee, 0);
  assert.equal(deliveryFree.freeDeliveryApplied, true);
  assert.equal(deliveryFree.total, 2160);

  const tableWithPercentTip = computeOrderTotals(
    1000,
    'table',
    computeCheckoutTip(1000, 'percent', 10, ''),
  );
  assert.equal(tableWithPercentTip.deliveryFee, 0);
  assert.equal(tableWithPercentTip.tipAmount, 100);
  assert.equal(tableWithPercentTip.total, 1180);

  const customTip = computeCheckoutTip(1000, 'custom', 0, '250');
  assert.equal(customTip, 250);
  const roomOrder = computeOrderTotals(800, 'room', customTip);
  assert.equal(roomOrder.deliveryFee, 0);
  assert.equal(roomOrder.tipAmount, 250);
  assert.equal(roomOrder.total, 1114);

  const discountedTable = computeOrderTotals(1000, 'table', 50, 100);
  assert.equal(discountedTable.discountAmount, 100);
  assert.equal(discountedTable.tax, 72);
  assert.equal(discountedTable.total, 1022);
});

test('validateCheckoutInput enforces fulfillment and wallet requirements', () => {
  const badDelivery = validateCheckoutInput({
    ...BASE_INPUT,
    fulfillmentType: 'delivery',
    deliveryAddress: 'Hi',
    deliveryPhone: '123',
    paymentMethod: 'khalti',
    walletNumber: '9841',
  });
  assert.equal(badDelivery.valid, false);
  assert.ok(badDelivery.errors.deliveryAddress);
  assert.ok(badDelivery.errors.deliveryPhone);
  assert.ok(badDelivery.errors.walletNumber);

  const badTable = validateCheckoutInput({
    ...BASE_INPUT,
    fulfillmentType: 'table',
    tableNumber: '   ',
    tableVerified: false,
    paymentMethod: 'fonepay',
  });
  assert.equal(badTable.valid, false);
  assert.ok(badTable.errors.tableNumber);
  assert.ok(badTable.errors.tableVerification);

  const unverifiedTable = validateCheckoutInput({
    ...BASE_INPUT,
    fulfillmentType: 'table',
    tableNumber: 'P2',
    tableVerified: false,
    paymentMethod: 'fonepay',
  });
  assert.equal(unverifiedTable.valid, false);
  assert.ok(unverifiedTable.errors.tableVerification);

  const verifiedTable = validateCheckoutInput({
    ...BASE_INPUT,
    fulfillmentType: 'table',
    tableNumber: 'P2',
    tableVerified: true,
    tableVerificationMethod: 'qr',
    paymentMethod: 'fonepay',
  });
  assert.equal(verifiedTable.valid, true);

  const badRoom = validateCheckoutInput({
    ...BASE_INPUT,
    fulfillmentType: 'room',
    roomNumber: '',
    paymentMethod: 'cash',
  });
  assert.equal(badRoom.valid, false);
  assert.ok(badRoom.errors.roomNumber);

  const validRoomKhalti = validateCheckoutInput({
    ...BASE_INPUT,
    fulfillmentType: 'room',
    roomNumber: '204',
    paymentMethod: 'khalti',
    walletNumber: '980-123-4567',
  });
  assert.equal(validRoomKhalti.valid, true);
});

test('home vs outside delivery rules: saved home skips address & COD live location, outside COD requires live Google location', () => {
  // 1. Logged-in user AT HOME with savedHomeLocation -> Cash on Delivery needs NO address and NO live GPS!
  assert.equal(
    isUsingSavedHomeLocation({
      fulfillmentType: 'delivery',
      deliveryLocationMode: 'home',
      savedHomeLocation: 'Lazimpat Ward 2, House 14B',
    }),
    true,
  );
  assert.equal(
    requiresLiveGoogleLocationForCod({
      fulfillmentType: 'delivery',
      paymentMethod: 'cash',
      deliveryLocationMode: 'home',
      savedHomeLocation: 'Lazimpat Ward 2, House 14B',
    }),
    false,
  );

  const atHomeCod = validateCheckoutInput({
    ...BASE_INPUT,
    deliveryLocationMode: 'home',
    savedHomeLocation: 'Lazimpat Ward 2, House 14B',
    deliveryAddress: '',
    paymentMethod: 'cash',
    liveGoogleLocation: null,
  });
  assert.equal(atHomeCod.valid, true);

  // 2. Logged-in user OUTSIDE OF HOME with Cash on Delivery -> MUST share live Google location!
  assert.equal(
    requiresLiveGoogleLocationForCod({
      fulfillmentType: 'delivery',
      paymentMethod: 'cash',
      deliveryLocationMode: 'outside',
      savedHomeLocation: 'Lazimpat Ward 2, House 14B',
    }),
    true,
  );

  const outsideCodMissingLive = validateCheckoutInput({
    ...BASE_INPUT,
    deliveryLocationMode: 'outside',
    savedHomeLocation: 'Lazimpat Ward 2, House 14B',
    deliveryAddress: 'Durbar Marg Office Gate 2',
    paymentMethod: 'cash',
    liveGoogleLocation: null,
  });
  assert.equal(outsideCodMissingLive.valid, false);
  assert.ok(outsideCodMissingLive.errors.liveGoogleLocation);

  const outsideCodWithLive = validateCheckoutInput({
    ...BASE_INPUT,
    deliveryLocationMode: 'outside',
    savedHomeLocation: 'Lazimpat Ward 2, House 14B',
    deliveryAddress: 'Durbar Marg Office Gate 2',
    paymentMethod: 'cash',
    liveGoogleLocation: SAMPLE_LIVE_LOC,
  });
  assert.equal(outsideCodWithLive.valid, true);

  // 3. OUTSIDE OF HOME with online wallet (eSewa) -> live Google location NOT required!
  const outsideOnline = validateCheckoutInput({
    ...BASE_INPUT,
    deliveryLocationMode: 'outside',
    deliveryAddress: 'Durbar Marg Office Gate 2',
    paymentMethod: 'esewa',
    walletNumber: '9841234567',
    liveGoogleLocation: null,
  });
  assert.equal(outsideOnline.valid, true);

  // 4. Guest user (no savedHomeLocation) choosing COD -> requires address AND live Google location
  const guestCodMissingLive = validateCheckoutInput({
    ...BASE_INPUT,
    deliveryLocationMode: 'home',
    savedHomeLocation: '',
    deliveryAddress: 'Jhamsikhel Lane 3',
    paymentMethod: 'cash',
    liveGoogleLocation: null,
  });
  assert.equal(guestCodMissingLive.valid, false);
  assert.ok(guestCodMissingLive.errors.liveGoogleLocation);
});

test('formatFulfillmentSummary and getPaymentDisplayLabel format hospitality labels cleanly', () => {
  assert.equal(
    formatFulfillmentSummary({
      fulfillmentType: 'delivery',
      deliveryLocationMode: 'home',
      savedHomeLocation: 'Lazimpat Ward 2, House 14B',
      deliveryAddress: '',
      tableNumber: '',
      roomNumber: '',
    }),
    'Food Delivery · Lazimpat Ward 2, House 14B (Saved Home)',
  );
  assert.equal(
    formatFulfillmentSummary({
      fulfillmentType: 'delivery',
      deliveryLocationMode: 'outside',
      liveGoogleLocation: SAMPLE_LIVE_LOC,
      deliveryAddress: 'Durbar Marg Office Gate 2',
      tableNumber: '',
      roomNumber: '',
    }),
    'Food Delivery · Durbar Marg Office Gate 2 (Live Google Location Verified)',
  );
  assert.equal(
    formatFulfillmentSummary({
      fulfillmentType: 'table',
      deliveryAddress: '',
      tableNumber: 'P2',
      tableVerificationMethod: 'qr',
      roomNumber: '',
    }),
    'Dine-In · Table P2 (QR Verified)',
  );
  assert.equal(
    formatFulfillmentSummary({
      fulfillmentType: 'table',
      deliveryAddress: '',
      tableNumber: 'S1',
      tableVerificationMethod: 'pin',
      roomNumber: '',
    }),
    'Dine-In · Table S1 (PIN Verified)',
  );
  assert.equal(
    formatFulfillmentSummary({
      fulfillmentType: 'room',
      deliveryAddress: '',
      tableNumber: '',
      roomNumber: '204',
    }),
    'Room Service · Room 204',
  );
  assert.equal(getPaymentDisplayLabel('esewa', 'delivery'), 'eSewa Digital Wallet');
  assert.equal(getPaymentDisplayLabel('khalti', 'table'), 'Khalti Wallet');
  assert.equal(getPaymentDisplayLabel('cash', 'table'), 'Pay at Table (Cash / POS)');
  assert.equal(getPaymentDisplayLabel('cash', 'room'), 'Room Bill / Cash at Door');
  assert.match(generateOrderId(1700004829), /^SH-\d{4}$/);
});
