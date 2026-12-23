import test from 'node:test';
import assert from 'node:assert/strict';
import { MENU_ITEMS } from '../data/restaurantData';
import {
  decrementTrayItem,
  filterMenuItems,
  filterMenuItemsBySearch,
  formatPrice,
  getCategoryCounts,
  getFoodSearchSuggestions,
  getTraySummary,
  incrementTrayItem,
} from './menu';

test('filterMenuItems returns all items for All category and includes Nepali Specials', () => {
  const result = filterMenuItems(MENU_ITEMS, 'All');
  assert.equal(result.length, MENU_ITEMS.length);
  assert.ok(result.length >= 12);

  const nepali = filterMenuItems(MENU_ITEMS, 'Nepali Specials');
  assert.equal(nepali.length, 6);
  assert.ok(nepali.every((item) => item.category === 'Nepali Specials'));

  const starters = filterMenuItems(MENU_ITEMS, 'Starters');
  assert.ok(starters.length >= 1);
  assert.ok(starters.every((item) => item.category === 'Starters'));

  const pizza = filterMenuItems(MENU_ITEMS, 'Wood-Fired Pizza');
  assert.ok(pizza.length >= 1);
  assert.ok(pizza.every((item) => item.category === 'Wood-Fired Pizza'));

  const desserts = filterMenuItems(MENU_ITEMS, 'Desserts & Drinks');
  assert.ok(desserts.length >= 1);
  assert.ok(desserts.every((item) => item.category === 'Desserts & Drinks'));
});

test('getCategoryCounts totals match All count across all categories including Nepali Specials', () => {
  const counts = getCategoryCounts(MENU_ITEMS);
  const sum =
    counts['Nepali Specials'] +
    counts.Starters +
    counts['Main Course'] +
    counts['Wood-Fired Pizza'] +
    counts['Desserts & Drinks'];

  assert.equal(counts.All, MENU_ITEMS.length);
  assert.equal(sum, MENU_ITEMS.length);
});

test('getFoodSearchSuggestions requires 2+ characters and matches Nepali dishes by 2-3 letters and phonetic spellings', () => {
  assert.deepEqual(getFoodSearchSuggestions(MENU_ITEMS, ''), []);
  assert.deepEqual(getFoodSearchSuggestions(MENU_ITEMS, 'm'), []);

  const moMatches = getFoodSearchSuggestions(MENU_ITEMS, 'mo');
  assert.ok(moMatches.some((item) => item.id === 'nepali-jhol-momo'));

  const choMatches = getFoodSearchSuggestions(MENU_ITEMS, 'cho');
  assert.ok(choMatches.some((item) => item.id === 'nepali-street-chowmein'));

  const chowmineMatches = getFoodSearchSuggestions(MENU_ITEMS, 'chowmine');
  assert.ok(chowmineMatches.some((item) => item.id === 'nepali-street-chowmein'));

  const lapMatches = getFoodSearchSuggestions(MENU_ITEMS, 'lap');
  assert.ok(lapMatches.some((item) => item.id === 'tibetan-spicy-laphing'));

  const waiMatches = getFoodSearchSuggestions(MENU_ITEMS, 'wai');
  assert.ok(waiMatches.some((item) => item.id === 'wai-wai-sadeko'));

  const filtered = filterMenuItemsBySearch(MENU_ITEMS, 'Nepali Specials', 'sekuwa');
  assert.equal(filtered.length, 1);
  assert.equal(filtered[0].id, 'nepali-charcoal-sekuwa');
});

test('tasting tray increments, decrements, and summarizes accurately', () => {
  const firstDish = MENU_ITEMS[0];
  const secondDish = MENU_ITEMS[1];

  let tray = incrementTrayItem({}, firstDish.id);
  tray = incrementTrayItem(tray, firstDish.id);
  tray = incrementTrayItem(tray, secondDish.id);

  assert.equal(tray[firstDish.id], 2);
  assert.equal(tray[secondDish.id], 1);

  const summary = getTraySummary(tray, MENU_ITEMS);
  assert.equal(summary.totalItems, 3);
  assert.equal(
    summary.subtotal,
    Math.round((firstDish.price * 2 + secondDish.price) * 100) / 100,
  );

  tray = decrementTrayItem(tray, secondDish.id);
  assert.equal(tray[secondDish.id], undefined);
  assert.equal(getTraySummary(tray, MENU_ITEMS).totalItems, 2);
});

test('formatPrice formats base menu prices in Nepali Rupees (NPR)', () => {
  assert.equal(formatPrice(320), 'Rs. 320');
  assert.equal(formatPrice(1450), 'Rs. 1,450');
  assert.equal(formatPrice(195.5), 'Rs. 195.50');
  assert.equal(formatPrice(0), 'Rs. 0');
});
