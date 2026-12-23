import type { MenuCategory, MenuItem } from '../data/restaurantData';
import { formatNpr } from './currency';

export type TastingTray = Record<string, number>;

export function filterMenuItems(items: MenuItem[], category: MenuCategory): MenuItem[] {
  if (category === 'All') {
    return items;
  }
  return items.filter((item) => item.category === category);
}

function normalizeSearchText(raw: string): string {
  return raw
    .toLowerCase()
    .replace(/[:'".,-]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Returns ranked food auto-suggestions once the user types at least `minChars` (default 2) characters.
 * Matches dish names, phonetic/regional keywords (e.g. "momo", "chowmine", "laphing", "wai"),
 * categories, dietary tags, and key ingredients.
 */
export function getFoodSearchSuggestions(
  items: MenuItem[],
  rawQuery: string,
  minChars: number = 2,
  limit: number = 6,
): MenuItem[] {
  const query = normalizeSearchText(rawQuery);
  if (query.length < minChars) {
    return [];
  }

  const scored: Array<{ item: MenuItem; score: number }> = [];

  for (const item of items) {
    const normalizedName = normalizeSearchText(item.name);
    const normalizedKeywords = (item.searchKeywords ?? []).map(normalizeSearchText);
    const normalizedCategory = normalizeSearchText(item.category);
    const normalizedTag = normalizeSearchText(item.dietaryTag);
    const normalizedIngredients = item.ingredients.map(normalizeSearchText);
    const normalizedDesc = normalizeSearchText(item.description);

    let score = 0;

    if (normalizedName.startsWith(query)) {
      score = 100;
    } else if (normalizedName.split(' ').some((word) => word.startsWith(query))) {
      score = 92;
    } else if (normalizedKeywords.some((kw) => kw.startsWith(query))) {
      score = 88;
    } else if (normalizedName.includes(query)) {
      score = 80;
    } else if (normalizedKeywords.some((kw) => kw.includes(query))) {
      score = 72;
    } else if (normalizedCategory.includes(query) || normalizedTag.includes(query)) {
      score = 55;
    } else if (normalizedIngredients.some((ing) => ing.includes(query))) {
      score = 45;
    } else if (normalizedDesc.includes(query)) {
      score = 30;
    }

    if (score > 0) {
      scored.push({ item, score });
    }
  }

  return scored
    .sort((a, b) => b.score - a.score || b.item.rating - a.item.rating)
    .slice(0, limit)
    .map((entry) => entry.item);
}

export function filterMenuItemsBySearch(
  items: MenuItem[],
  category: MenuCategory,
  rawQuery: string,
): MenuItem[] {
  const byCategory = filterMenuItems(items, category);
  const query = normalizeSearchText(rawQuery);
  if (query.length === 0) {
    return byCategory;
  }
  return getFoodSearchSuggestions(byCategory, rawQuery, 1, byCategory.length);
}

export function getCategoryCounts(items: MenuItem[]): Record<MenuCategory, number> {
  const counts: Record<MenuCategory, number> = {
    All: items.length,
    'Nepali Specials': 0,
    Starters: 0,
    'Main Course': 0,
    'Wood-Fired Pizza': 0,
    'Desserts & Drinks': 0,
  };

  for (const item of items) {
    counts[item.category] += 1;
  }

  return counts;
}

export function incrementTrayItem(tray: TastingTray, itemId: string): TastingTray {
  return {
    ...tray,
    [itemId]: (tray[itemId] ?? 0) + 1,
  };
}

export function decrementTrayItem(tray: TastingTray, itemId: string): TastingTray {
  const current = tray[itemId] ?? 0;
  if (current <= 1) {
    const next = { ...tray };
    delete next[itemId];
    return next;
  }
  return {
    ...tray,
    [itemId]: current - 1,
  };
}

export function getTraySummary(
  tray: TastingTray,
  items: MenuItem[],
): { totalItems: number; subtotal: number } {
  const itemPriceMap = new Map(items.map((item) => [item.id, item.price]));
  let totalItems = 0;
  let subtotal = 0;

  for (const [id, quantity] of Object.entries(tray)) {
    if (quantity > 0 && itemPriceMap.has(id)) {
      totalItems += quantity;
      subtotal += (itemPriceMap.get(id) ?? 0) * quantity;
    }
  }

  return {
    totalItems,
    subtotal: Math.round(subtotal * 100) / 100,
  };
}

/** Formats app-wide base prices in Nepali Rupees (NPR) */
export function formatPrice(amount: number): string {
  return formatNpr(amount);
}
