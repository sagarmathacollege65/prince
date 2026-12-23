import assert from 'node:assert/strict';
import test from 'node:test';
import { MENU_ITEMS } from '../data/restaurantData';
import { SEED_ORDER_HISTORY } from './statement';
import {
  DEFAULT_PROMO_CODES,
  SEED_PENDING_CATERING,
  SEED_PENDING_RESERVATIONS,
  buildMenuItemFromInput,
  computeAdminKpis,
  evaluatePromoDiscountWithList,
  sanitizeImageUrl,
  validateAdminDishInput,
  validateAdminPromoInput,
} from './admin';

test('sanitizeImageUrl allows verified relative paths and https URLs, blocking javascript/data/protocol-relative URLs', () => {
  assert.equal(
    sanitizeImageUrl('/src/assets/images/nepali_jhol_momo_1797566039666.jpg'),
    '/src/assets/images/nepali_jhol_momo_1797566039666.jpg',
  );
  assert.equal(sanitizeImageUrl('https://example.com/food.jpg'), 'https://example.com/food.jpg');
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeImageUrl('data:text/html,<script>alert(1)</script>'), '');
  assert.equal(sanitizeImageUrl('//evil.com/x.png'), '');
});

test('validateAdminDishInput and buildMenuItemFromInput enforce valid dish creation', () => {
  const invalid = validateAdminDishInput({
    name: 'A',
    category: 'Nepali Specials',
    dietaryTag: 'Spicy',
    price: -5,
    prepTime: '',
    timerMinutes: 1,
    calories: '400 kcal',
    description: 'Short',
    chefNote: '',
    ingredientsText: '',
    keywordsText: '',
    image: 'javascript:void(0)',
    available: true,
  });
  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.name);
  assert.ok(invalid.errors.price);
  assert.ok(invalid.errors.description);
  assert.ok(invalid.errors.timerMinutes);
  assert.ok(invalid.errors.image);

  const validInput = {
    name: 'Newari Choila Platter',
    category: 'Nepali Specials' as const,
    dietaryTag: 'Spicy' as const,
    price: 480,
    prepTime: '14 mins',
    timerMinutes: 7,
    calories: '510 kcal',
    description: 'Smoky spiced grilled meat tossed with mustard oil, garlic, and toasted fenugreek.',
    chefNote: 'Served with crispy chiura and bhatmas.',
    ingredientsText: 'Spiced grilled meat, Mustard oil, Fenugreek, Chiura',
    keywordsText: 'choila, newari, spicy, nepali',
    image: '/src/assets/images/nepali_charcoal_sekuwa_1797566042222.jpg',
    available: true,
  };
  assert.equal(validateAdminDishInput(validInput).valid, true);
  const built = buildMenuItemFromInput(validInput, undefined, MENU_ITEMS.map((m) => m.id));
  assert.equal(built.id, 'newari-choila-platter');
  assert.equal(built.price, 480);
  assert.equal(built.timerMinutes, 7);
  assert.equal(built.ingredients.length, 4);
  assert.deepEqual(built.searchKeywords, ['choila', 'newari', 'spicy', 'nepali']);
});

test('validateAdminPromoInput and evaluatePromoDiscountWithList support dynamic promo codes', () => {
  assert.equal(
    validateAdminPromoInput({
      code: 'NEWYEAR20',
      title: 'New Year Special',
      description: '20% off',
      percentOff: 20,
      minSubtotalNpr: 500,
      maxDiscountNpr: 600,
    }).valid,
    true,
  );
  const evalSanta = evaluatePromoDiscountWithList(1000, 'santa10', DEFAULT_PROMO_CODES);
  assert.equal(evalSanta.valid, true);
  assert.equal(evalSanta.discount, 100);

  const evalInactive = evaluatePromoDiscountWithList(1000, 'OLD99', DEFAULT_PROMO_CODES);
  assert.equal(evalInactive.valid, false);
  assert.equal(evalInactive.discount, 0);
});

test('computeAdminKpis accurately aggregates revenue, pending bookings, active orders, and stock counts', () => {
  const kpis = computeAdminKpis({
    orders: [
      { ...SEED_ORDER_HISTORY[0], orderStatus: 'new' },
      { ...SEED_ORDER_HISTORY[1], orderStatus: 'completed' },
    ],
    reservations: SEED_PENDING_RESERVATIONS,
    cateringInquiries: SEED_PENDING_CATERING,
    menuItems: [
      ...MENU_ITEMS,
      { ...MENU_ITEMS[0], id: 'sold-out-demo', available: false },
    ],
    totalReviewsCount: 5,
  });

  assert.equal(kpis.pendingReservationsCount, 2);
  assert.equal(kpis.pendingCateringCount, 1);
  assert.equal(kpis.activeOrdersCount, 1);
  assert.equal(kpis.completedOrdersCount, 1);
  assert.equal(kpis.availableDishCount, MENU_ITEMS.length);
  assert.equal(kpis.soldOutDishCount, 1);
  assert.equal(kpis.depositRevenueNpr, 6200);
  assert.ok(kpis.totalRevenueNpr > kpis.orderRevenueNpr);
});
