import assert from 'node:assert/strict';
import test from 'node:test';
import {
  FALLBACK_NPR_PER_USD,
  convertNprToUsd,
  convertUsdToNpr,
  formatNpr,
  formatPayableCurrency,
  formatUsd,
} from './currency';

test('formatNpr and formatUsd format currency cleanly', () => {
  assert.equal(formatNpr(320), 'Rs. 320');
  assert.equal(formatNpr(1850), 'Rs. 1,850');
  assert.equal(formatNpr(1250.5), 'Rs. 1,250.50');
  assert.equal(formatNpr(0), 'Rs. 0');
  assert.equal(formatNpr(-50), 'Rs. 0');

  assert.equal(formatUsd(12.5), '$12.50');
  assert.equal(formatUsd(1400), '$1,400.00');
  assert.equal(formatUsd(0), '$0.00');
});

test('convertNprToUsd and convertUsdToNpr convert accurately using provided or fallback exchange rate', () => {
  assert.equal(convertNprToUsd(1365, 136.5), 10);
  assert.equal(convertNprToUsd(682.5, 136.5), 5);
  assert.equal(convertNprToUsd(1400, 140), 10);

  // Zero or invalid rate safely falls back to FALLBACK_NPR_PER_USD
  assert.equal(
    convertNprToUsd(FALLBACK_NPR_PER_USD * 2, 0),
    2,
  );
  assert.equal(
    convertNprToUsd(FALLBACK_NPR_PER_USD * 3, -10),
    3,
  );

  assert.equal(convertUsdToNpr(10, 136.5), 1365);
  assert.equal(convertUsdToNpr(2, 140), 280);
});

test('formatPayableCurrency switches between NPR and converted USD only when requested', () => {
  assert.equal(formatPayableCurrency(2730, 'NPR', 136.5), 'Rs. 2,730');
  assert.equal(formatPayableCurrency(2730, 'USD', 136.5), '$20.00 USD');
  assert.equal(formatPayableCurrency(1400, 'USD', 140), '$10.00 USD');
});
