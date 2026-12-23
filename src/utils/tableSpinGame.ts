export type SpinCharacterId =
  | 'momo-samurai'
  | 'saffron-royal'
  | 'chili-ninja'
  | 'hearth-captain'
  | 'espresso-fox'
  | 'thakali-chief'
  | 'laphing-bandit'
  | 'ember-bard';

export interface SpinCharacter {
  id: SpinCharacterId;
  title: string;
  badge: string;
  color: string;
  accentColor: string;
  quip: string;
}

export interface SpinPlayer {
  id: string;
  name: string;
  character: SpinCharacter;
}

export interface SpinOutcome {
  nextRotationDeg: number;
  winnerIndex: number;
  winner: SpinPlayer;
}

export const MIN_SPIN_PLAYERS = 2;
export const MAX_SPIN_PLAYERS = 8;

export const DEFAULT_SPIN_NAMES = [
  'Aarav',
  'Sita',
  'Rohan',
  'Maya',
  'Kiran',
  'Priya',
  'Bikash',
  'Nisha',
] as const;

export const SPIN_CHARACTERS: SpinCharacter[] = [
  {
    id: 'momo-samurai',
    title: 'Mo:Mo Samurai',
    badge: 'Jhol Achar Champion',
    color: '#EA580C',
    accentColor: '#FED7AA',
    quip: 'The steam rises, and so does the wallet! Enjoy the feast, squad!',
  },
  {
    id: 'saffron-royal',
    title: 'Saffron Monarch',
    badge: 'Keeper of the Golden Pot',
    color: '#D97706',
    accentColor: '#FEF3C7',
    quip: 'Royalty never splits the check—tonight’s table is officially on the crown!',
  },
  {
    id: 'chili-ninja',
    title: 'Chili Ninja',
    badge: 'Master of Spice',
    color: '#DC2626',
    accentColor: '#FECACA',
    quip: 'Too spicy to dodge the bill! Extra chili oil and laphing on my tab!',
  },
  {
    id: 'hearth-captain',
    title: 'Hearth Captain',
    badge: 'Wood-Fired Navigator',
    color: '#0F766E',
    accentColor: '#CCFBF1',
    quip: 'All hands on forks! The Captain proudly covers tonight’s bounty!',
  },
  {
    id: 'espresso-fox',
    title: 'Espresso Fox',
    badge: 'Midnight Tiramisu Scout',
    color: '#7C3AED',
    accentColor: '#EDE9FE',
    quip: 'Clever, charming, and mysteriously holding the bill tonight!',
  },
  {
    id: 'thakali-chief',
    title: 'Thakali Chief',
    badge: 'Dal-Bhat Powerhouse',
    color: '#15803D',
    accentColor: '#DCFCE7',
    quip: 'Second helpings for everyone—the Chief settles the entire feast!',
  },
  {
    id: 'laphing-bandit',
    title: 'Laphing Bandit',
    badge: 'Street Food Legend',
    color: '#DB2777',
    accentColor: '#FCE7F3',
    quip: 'Caught red-handed with extra wai wai sadeko—guilty of paying the bill!',
  },
  {
    id: 'ember-bard',
    title: 'Ember Bard',
    badge: 'Ballad of the Full Belly',
    color: '#2563EB',
    accentColor: '#DBEAFE',
    quip: 'Raise your glasses! Tonight’s dining song ends with my card tap!',
  },
];

export function clampSpinPlayerCount(count: number): number {
  if (!Number.isFinite(count)) return 4;
  return Math.min(MAX_SPIN_PLAYERS, Math.max(MIN_SPIN_PLAYERS, Math.round(count)));
}

export function createDefaultSpinPlayers(count: number, leadName?: string): SpinPlayer[] {
  const safeCount = clampSpinPlayerCount(count);
  const cleanedLead = leadName?.trim();

  return Array.from({ length: safeCount }, (_, index) => {
    const fallbackName = DEFAULT_SPIN_NAMES[index % DEFAULT_SPIN_NAMES.length];
    const name = index === 0 && cleanedLead ? cleanedLead.split(' ')[0] : fallbackName;
    return {
      id: `seat-${index + 1}`,
      name,
      character: SPIN_CHARACTERS[index % SPIN_CHARACTERS.length],
    };
  });
}

export function resizeSpinPlayers(
  existing: SpinPlayer[],
  nextCount: number,
  leadName?: string,
): SpinPlayer[] {
  const safeCount = clampSpinPlayerCount(nextCount);
  const defaults = createDefaultSpinPlayers(safeCount, leadName);

  return defaults.map((fallback, index) => {
    const prev = existing[index];
    if (!prev) return fallback;
    return {
      ...fallback,
      name: prev.name,
    };
  });
}

/**
 * Given a clockwise wheel rotation in degrees where slice 0 starts at 12 o'clock (0°)
 * and proceeds clockwise, returns the index of the slice currently under the 12 o'clock pointer.
 */
export function getWinnerIndexAtRotation(rotationDeg: number, playerCount: number): number {
  const safeCount = clampSpinPlayerCount(playerCount);
  const normalized = ((rotationDeg % 360) + 360) % 360;
  const pointerAngle = (360 - normalized) % 360;
  const sliceAngle = 360 / safeCount;
  const index = Math.floor(pointerAngle / sliceAngle) % safeCount;
  return index;
}

/**
 * Computes a new monotonic clockwise rotation with 5–6 full revolutions that lands cleanly
 * inside a winning slice (never right on a border) and returns the mathematically guaranteed winner.
 */
export function computeNextSpin(
  currentRotationDeg: number,
  players: SpinPlayer[],
  randomUnit: number = Math.random(),
  offsetUnit: number = Math.random(),
): SpinOutcome {
  const safePlayers =
    players.length >= MIN_SPIN_PLAYERS ? players : createDefaultSpinPlayers(4);
  const count = safePlayers.length;
  const clampedRandom = Math.min(0.999999, Math.max(0, randomUnit));
  const clampedOffset = Math.min(0.8, Math.max(0.2, 0.2 + offsetUnit * 0.6));

  const targetIndex = Math.floor(clampedRandom * count) % count;
  const sliceAngle = 360 / count;
  const desiredPointerAngle = (targetIndex + clampedOffset) * sliceAngle;
  const desiredNormalizedRotation = (360 - desiredPointerAngle) % 360;

  const currentMod = ((currentRotationDeg % 360) + 360) % 360;
  const deltaToTarget = (desiredNormalizedRotation - currentMod + 360) % 360;
  const fullSpins = 5 + Math.floor(clampedRandom * 2); // 5 or 6 full turns
  const nextRotationDeg = Math.round((currentRotationDeg + fullSpins * 360 + deltaToTarget) * 100) / 100;

  const winnerIndex = getWinnerIndexAtRotation(nextRotationDeg, count);
  return {
    nextRotationDeg,
    winnerIndex,
    winner: safePlayers[winnerIndex],
  };
}
