import type { CompletedOrderItem, CompletedOrderReceipt } from './checkout';

/** Default base time per standard dish: 1 dish = 5 minutes, 2 dishes = 10 minutes */
export const BASE_DISH_TIMER_MINUTES = 5;

/** Legacy 10-minute default constant (2 standard dishes) */
export const TABLE_GUARANTEE_DURATION_MS = 10 * 60 * 1000;

export interface DishPrepTimeRule {
  minutes: number;
  reason?: string;
}

/**
 * Culinary prep-time rules per dish.
 * Standard dishes = 5 min each (1 dish = 5 min, 2 dishes = 10 min).
 * Slower wood-fired, charcoal-grilled, or multi-course dishes get realistic extra minutes.
 */
export const DISH_TIMER_RULES: Record<string, DishPrepTimeRule> = {
  'wai-wai-sadeko': { minutes: 5 },
  'tibetan-spicy-laphing': { minutes: 5 },
  'espresso-tiramisu': { minutes: 5 },
  'nepali-street-chowmein': { minutes: 5 },
  'burrata-sourdough': { minutes: 5 },
  'nepali-jhol-momo': { minutes: 5 },
  'hearth-mezze-board': { minutes: 5 },
  'calabrian-diavola-pizza': { minutes: 7, reason: 'Wood-fired sourdough oven bake' },
  'nepali-charcoal-sekuwa': { minutes: 8, reason: 'Charcoal-ember skewer grill' },
  'royal-thakali-khana': { minutes: 9, reason: 'Full multi-course brass thali' },
  'saffron-scallop-risotto': { minutes: 9, reason: 'Slow-simmered saffron risotto' },
  'rosemary-lamb-chops': { minutes: 10, reason: 'White-oak sear & herb rest' },
};

export interface DishTimerBreakdownItem {
  id: string;
  name: string;
  quantity: number;
  minutesPerItem: number;
  totalMinutes: number;
  isSlowCook: boolean;
  reason?: string;
}

export interface TableTimerAllocation {
  totalItems: number;
  totalMinutes: number;
  durationMs: number;
  hasSlowCookItems: boolean;
  breakdown: DishTimerBreakdownItem[];
}

export interface ComplimentaryPizzaOption {
  id: string;
  name: string;
  subtitle: string;
  worthNpr: number;
  image: string;
  tag: string;
}

export interface ComplimentaryDrinkOption {
  id: string;
  name: string;
  subtitle: string;
  worthNpr: number;
  tag: string;
}

export interface TableComplimentaryReward {
  ticketId: string;
  pizzaId: string;
  pizzaName: string;
  drinkIds: string[];
  drinkNames: string[];
  worthNpr: number;
  claimedAt: string;
}

export type TableTimerStatus = 'running' | 'overdue' | 'claimed' | 'served_on_time';

export interface TableOrderTimerSession {
  orderId: string;
  tableId: string;
  fulfillmentLabel: string;
  startedAtMs: number;
  durationMs: number;
  targetMinutes: number;
  totalDishes: number;
  itemBreakdown: DishTimerBreakdownItem[];
  status: TableTimerStatus;
  servedAt?: string;
  claimedReward?: TableComplimentaryReward;
}

export interface TableTimerEvaluation {
  elapsedMs: number;
  remainingMs: number;
  overtimeMs: number;
  progressRatio: number;
  isOverdue: boolean;
  targetMinutes: number;
  formattedTarget: string;
  formattedCountdown: string;
  formattedOvertime: string;
  kitchenStageLabel: string;
  urgencyTone: 'calm' | 'warning' | 'overdue';
}

export const COMPLIMENTARY_PIZZA_OPTIONS: ComplimentaryPizzaOption[] = [
  {
    id: 'free-diavola-pizza',
    name: 'Calabrian Chili & Hot Honey Pizza',
    subtitle: 'Wood-fired 72-hr sourdough, San Marzano tomato, fior di latte & wildflower hot honey',
    worthNpr: 1850,
    image: './src/assets/images/dish_woodfired_pizza_1797395932194.jpg',
    tag: 'Signature Wood-Fired',
  },
  {
    id: 'free-hearth-margherita',
    name: 'Wood-Roasted Garlic & Margherita Flatbread Pizza',
    subtitle: 'Blistered hearth crust, heirloom tomatoes, fresh basil, saffron oil & melted mozzarella',
    worthNpr: 1650,
    image: './src/assets/images/hero_hearth_feast_1797395929485.jpg',
    tag: 'Vegetarian Classic',
  },
];

export const COMPLIMENTARY_DRINK_OPTIONS: ComplimentaryDrinkOption[] = [
  {
    id: 'drink-cold-brew',
    name: 'Iced Espresso Cold Brew',
    subtitle: '18-hour steeped single-origin coffee over crystal ice',
    worthNpr: 340,
    tag: 'Chilled Coffee',
  },
  {
    id: 'drink-mint-lime',
    name: 'Himalayan Mint-Lime Fizz',
    subtitle: 'Sparkling soda, muddled garden mint, fresh lime & black salt',
    worthNpr: 260,
    tag: 'Refreshing Soda',
  },
  {
    id: 'drink-peach-ginger',
    name: 'Spiced Ginger Peach Cooler',
    subtitle: 'Chilled orchard peach tea infused with fresh ginger & citrus',
    worthNpr: 290,
    tag: 'House Cooler',
  },
  {
    id: 'drink-mango-lassi',
    name: 'Saffron Cream Mango Lassi',
    subtitle: 'Velvety chilled yogurt blended with ripe mango & cardamom',
    worthNpr: 310,
    tag: 'Sweet Favorite',
  },
];

export function getDishTimerRule(dishId: string): DishPrepTimeRule {
  return DISH_TIMER_RULES[dishId] ?? { minutes: BASE_DISH_TIMER_MINUTES };
}

export function getDishTimerMinutes(dishId: string): number {
  return getDishTimerRule(dishId).minutes;
}

/**
 * Computes the dynamic table guarantee countdown from the ordered dishes:
 * - Standard dishes = 5 minutes each (1 food = 5 min, 2 foods = 10 min)
 * - Slow-cooked / charcoal / wood-fired specialties = 7–10 minutes each
 */
export function computeTableTimerAllocation(
  items: ReadonlyArray<
    Pick<CompletedOrderItem, 'id' | 'name' | 'quantity'> & { timerMinutes?: number }
  >,
): TableTimerAllocation {
  const breakdown: DishTimerBreakdownItem[] = [];
  let totalItems = 0;
  let totalMinutes = 0;
  let hasSlowCookItems = false;

  for (const item of items) {
    const qty = Math.max(0, Math.floor(item.quantity));
    if (qty <= 0) continue;
    const rule = getDishTimerRule(item.id);
    const effectiveMinutes =
      typeof item.timerMinutes === 'number' && Number.isFinite(item.timerMinutes) && item.timerMinutes > 0
        ? Math.round(item.timerMinutes)
        : rule.minutes;
    const lineMinutes = effectiveMinutes * qty;
    const isSlowCook = effectiveMinutes > BASE_DISH_TIMER_MINUTES;
    if (isSlowCook) hasSlowCookItems = true;
    totalItems += qty;
    totalMinutes += lineMinutes;
    breakdown.push({
      id: item.id,
      name: item.name,
      quantity: qty,
      minutesPerItem: effectiveMinutes,
      totalMinutes: lineMinutes,
      isSlowCook,
      reason: rule.reason ?? (isSlowCook ? 'Chef-assigned hearth prep time' : undefined),
    });
  }

  const safeMinutes = totalMinutes > 0 ? totalMinutes : BASE_DISH_TIMER_MINUTES;
  return {
    totalItems,
    totalMinutes: safeMinutes,
    durationMs: safeMinutes * 60 * 1000,
    hasSlowCookItems,
    breakdown,
  };
}

export function extractTableIdFromFulfillmentLabel(label: string): string {
  const match = label.match(/Table\s+([A-Za-z0-9-]+)/i);
  if (match && match[1]) {
    return match[1].toUpperCase();
  }
  return 'TABLE';
}

export function formatMmSs(totalMs: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalMs / 1000));
  const minutes = Math.floor(safeSeconds / 60);
  const seconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function createTableOrderTimerSession(
  receipt: CompletedOrderReceipt,
  nowMs: number = Date.now(),
  durationOverrideMs?: number,
): TableOrderTimerSession | null {
  if (receipt.fulfillmentType !== 'table') {
    return null;
  }

  const allocation = computeTableTimerAllocation(receipt.items);
  const durationMs =
    typeof durationOverrideMs === 'number'
      ? Math.max(1000, durationOverrideMs)
      : allocation.durationMs;
  const targetMinutes = Math.max(1, Math.round(durationMs / 60_000));

  return {
    orderId: receipt.orderId,
    tableId: extractTableIdFromFulfillmentLabel(receipt.fulfillmentLabel),
    fulfillmentLabel: receipt.fulfillmentLabel,
    startedAtMs: nowMs,
    durationMs,
    targetMinutes,
    totalDishes: Math.max(1, allocation.totalItems),
    itemBreakdown: allocation.breakdown,
    status: 'running',
  };
}

export function evaluateTableTimerState(
  session: TableOrderTimerSession,
  nowMs: number,
): TableTimerEvaluation {
  const durationMs = Math.max(1000, session.durationMs);
  const targetMinutes =
    typeof session.targetMinutes === 'number' && session.targetMinutes > 0
      ? session.targetMinutes
      : Math.max(1, Math.round(durationMs / 60_000));
  const elapsedMs = Math.max(0, nowMs - session.startedAtMs);
  const remainingMs = Math.max(0, durationMs - elapsedMs);
  const overtimeMs = Math.max(0, elapsedMs - durationMs);
  const isOverdue = elapsedMs >= durationMs;
  const progressRatio = Math.min(1, elapsedMs / durationMs);

  let kitchenStageLabel = 'Order received at the wood-fired hearth';
  if (isOverdue) {
    kitchenStageLabel = `Over ${targetMinutes} min — Free Pizza & Drinks unlocked for your table!`;
  } else if (progressRatio >= 0.72) {
    kitchenStageLabel = 'Final garnish — racing to your table right now';
  } else if (progressRatio >= 0.3) {
    kitchenStageLabel = 'Chefs firing & plating your table dishes fresh';
  }

  let urgencyTone: 'calm' | 'warning' | 'overdue' = 'calm';
  const warningThresholdMs = Math.min(2 * 60 * 1000, Math.round(durationMs * 0.25));
  if (isOverdue) {
    urgencyTone = 'overdue';
  } else if (remainingMs <= warningThresholdMs) {
    urgencyTone = 'warning';
  }

  return {
    elapsedMs,
    remainingMs,
    overtimeMs,
    progressRatio,
    isOverdue,
    targetMinutes,
    formattedTarget: formatMmSs(durationMs),
    formattedCountdown: formatMmSs(remainingMs),
    formattedOvertime: `+${formatMmSs(overtimeMs)}`,
    kitchenStageLabel,
    urgencyTone,
  };
}

export function buildComplimentaryRewardClaim(
  pizzaId: string,
  drinkIds: string[],
  nowMs: number = Date.now(),
): { valid: boolean; reward?: TableComplimentaryReward; error?: string } {
  const pizza = COMPLIMENTARY_PIZZA_OPTIONS.find((item) => item.id === pizzaId);
  if (!pizza) {
    return { valid: false, error: 'Please choose your complimentary wood-fired pizza.' };
  }

  const uniqueDrinkIds = Array.from(new Set(drinkIds));
  const matchedDrinks = uniqueDrinkIds
    .map((id) => COMPLIMENTARY_DRINK_OPTIONS.find((d) => d.id === id))
    .filter((d): d is ComplimentaryDrinkOption => Boolean(d));

  if (matchedDrinks.length === 0) {
    return { valid: false, error: 'Please pick at least 1 complimentary drink for your table.' };
  }
  if (matchedDrinks.length > 2) {
    return { valid: false, error: 'You can pick up to 2 complimentary drinks per table reward.' };
  }

  const worthNpr =
    pizza.worthNpr + matchedDrinks.reduce((sum, drink) => sum + drink.worthNpr, 0);
  const ticketCode = `FREE-${String(nowMs % 10000).padStart(4, '0')}`;
  const claimedAt = new Date(nowMs).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  });

  return {
    valid: true,
    reward: {
      ticketId: ticketCode,
      pizzaId: pizza.id,
      pizzaName: pizza.name,
      drinkIds: matchedDrinks.map((d) => d.id),
      drinkNames: matchedDrinks.map((d) => d.name),
      worthNpr,
      claimedAt,
    },
  };
}
