import assert from 'node:assert/strict';
import test from 'node:test';
import {
  SANTA_DROP_PROGRESS,
  SANTA_GIFT_OFFER,
  computePromoDiscount,
  createSnowflakes,
  evaluateGiftDropPoint,
  evaluateSantaFlightPoint,
  stepSnowflake,
  validatePromoCode,
} from './santaOffer';

test('validatePromoCode accepts SANTA10 case-insensitively and rejects unknown codes', () => {
  const ok = validatePromoCode('  santa10 ');
  assert.equal(ok.valid, true);
  assert.equal(ok.offer?.code, SANTA_GIFT_OFFER.code);

  const bad = validatePromoCode('NOPE99');
  assert.equal(bad.valid, false);
  assert.ok(bad.error?.includes('SANTA10'));
});

test('computePromoDiscount applies 10% off above minimum and caps at Rs. 500', () => {
  assert.equal(computePromoDiscount(350, 'SANTA10'), 0);
  assert.equal(computePromoDiscount(1000, 'SANTA10'), 100);
  assert.equal(computePromoDiscount(1850, 'santa10'), 185);
  assert.equal(computePromoDiscount(8000, 'SANTA10'), 500);
  assert.equal(computePromoDiscount(1000, 'INVALID'), 0);
});

test('evaluateSantaFlightPoint glides left-to-right across the vertical middle and triggers gift drop', () => {
  const start = evaluateSantaFlightPoint(0, 1440, 900);
  const mid = evaluateSantaFlightPoint(SANTA_DROP_PROGRESS, 1440, 900);
  const end = evaluateSantaFlightPoint(1, 1440, 900);

  assert.ok(start.x < 0, 'Santa enters from offscreen left');
  assert.equal(start.dropTriggered, false);
  assert.ok(mid.x > 400 && mid.x < 1040, 'Santa passes through center viewport at drop point');
  assert.ok(mid.y > 240 && mid.y < 520, 'Santa flies through the vertical mid band');
  assert.equal(mid.dropTriggered, true);
  assert.ok(end.x > 1440, 'Santa exits offscreen right');
});

test('evaluateGiftDropPoint descends smoothly from release point to target dock with landing settle', () => {
  const start = { x: 700, y: 340 };
  const target = { x: 48, y: 810 };

  const begin = evaluateGiftDropPoint(0, start, target);
  const halfway = evaluateGiftDropPoint(0.5, start, target);
  const bounce = evaluateGiftDropPoint(0.88, start, target);
  const landed = evaluateGiftDropPoint(1, start, target);

  assert.equal(begin.y, start.y);
  assert.equal(begin.landed, false);
  assert.ok(halfway.y > start.y && halfway.y < target.y);
  assert.notEqual(bounce.scaleX, 1, 'landing phase applies squash/stretch bounce');
  assert.equal(landed.landed, true);
  assert.equal(landed.x, target.x);
  assert.equal(landed.y, target.y);
});

test('createSnowflakes and stepSnowflake wrap smoothly and respond to pointer breeze', () => {
  const flakes = createSnowflakes(1440, 900, 60, 12345);
  assert.equal(flakes.length, 60);
  assert.ok(flakes.some((f) => f.kind === 'crystal'), 'includes delicate crystal flakes');
  assert.ok(flakes.some((f) => f.kind === 'dot'), 'includes soft circular flakes');

  const sample = { ...flakes[0], x: 500, y: 898, vxOffset: 0 };
  stepSnowflake(sample, 0.04, 1.0, 1440, 900, { x: 480, y: 895, active: true });
  assert.ok(sample.vxOffset > 0, 'pointer to left nudges flake gently right');

  // Force wrap below bottom edge
  const wrapping = { ...flakes[0], x: 500, y: 920 };
  stepSnowflake(wrapping, 0.04, 1.0, 1440, 900);
  assert.ok(wrapping.y <= 0, 'wraps cleanly back above top of viewport');
});
