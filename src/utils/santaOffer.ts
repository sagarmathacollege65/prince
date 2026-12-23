export interface SantaOfferConfig {
  code: string;
  title: string;
  headline: string;
  description: string;
  percentOff: number;
  maxDiscountNpr: number;
  minSubtotalNpr: number;
}

export const SANTA_GIFT_OFFER: SantaOfferConfig = {
  code: 'SANTA10',
  title: "Santa's Hearth Gift",
  headline: '10% Off Your Order',
  description:
    'A warm winter treat dropped straight from Santa’s sleigh — applies instantly on food orders of Rs. 400 or more (up to Rs. 500 off).',
  percentOff: 10,
  maxDiscountNpr: 500,
  minSubtotalNpr: 400,
};

export interface PromoValidationResult {
  valid: boolean;
  offer?: SantaOfferConfig;
  error?: string;
}

export function validatePromoCode(rawCode: string): PromoValidationResult {
  const normalized = rawCode.trim().toUpperCase();
  if (!normalized) {
    return { valid: false, error: 'Enter a promo code to apply an offer.' };
  }
  if (normalized === SANTA_GIFT_OFFER.code) {
    return { valid: true, offer: SANTA_GIFT_OFFER };
  }
  return {
    valid: false,
    error: `Code "${normalized}" is not active. Try ${SANTA_GIFT_OFFER.code} from Santa’s gift box!`,
  };
}

export function computePromoDiscount(
  subtotalNpr: number,
  promoCode?: string | null,
): number {
  if (!promoCode) return 0;
  const check = validatePromoCode(promoCode);
  if (!check.valid || !check.offer) return 0;

  const safeSubtotal = Math.max(0, subtotalNpr);
  if (safeSubtotal < check.offer.minSubtotalNpr) return 0;

  const rawDiscount = Math.round(safeSubtotal * (check.offer.percentOff / 100));
  return Math.min(check.offer.maxDiscountNpr, rawDiscount);
}

export interface SantaFlightPose {
  x: number;
  y: number;
  tiltDeg: number;
  scale: number;
  dropTriggered: boolean;
}

export const SANTA_DROP_PROGRESS = 0.46;

/**
 * Computes Santa's sleigh position along a graceful curved mid-screen flight path
 * moving left-to-right across the vertical middle of the viewport.
 */
export function evaluateSantaFlightPoint(
  progress: number,
  viewportWidth: number,
  viewportHeight: number,
): SantaFlightPose {
  const t = Math.max(0, Math.min(1, progress));
  const sleighMargin = Math.max(360, viewportWidth * 0.24);
  const startX = -sleighMargin;
  const endX = viewportWidth + sleighMargin;
  const x = startX + (endX - startX) * t;

  // Glide through the vertical middle of the page (~42% height) with a gentle swoop
  const baseMidY = viewportHeight * 0.42;
  const swoopAmplitude = Math.min(64, viewportHeight * 0.085);
  const y =
    baseMidY -
    Math.sin(t * Math.PI) * swoopAmplitude +
    Math.sin(t * Math.PI * 3) * 11;

  // Derivative approximation for smooth sleigh banking / pitch angle
  const dyDt =
    -Math.cos(t * Math.PI) * Math.PI * swoopAmplitude +
    Math.cos(t * Math.PI * 3) * Math.PI * 3 * 11;
  const dxDt = Math.max(1, endX - startX);
  const rawAngle = (Math.atan2(dyDt, dxDt) * 180) / Math.PI;
  const tiltDeg = Math.max(-14, Math.min(14, rawAngle * 0.72));

  // Subtle perspective depth swell near center of viewport
  const scale = 0.92 + Math.sin(t * Math.PI) * 0.12;

  return {
    x,
    y,
    tiltDeg,
    scale,
    dropTriggered: t >= SANTA_DROP_PROGRESS,
  };
}

export interface GiftDropPose {
  x: number;
  y: number;
  swayDeg: number;
  scaleX: number;
  scaleY: number;
  landed: boolean;
}

/**
 * Evaluates a gentle parachute-assisted gift box drop from Santa's mid-screen release
 * point down to the lower-left dock, complete with pendulum air sway and soft landing bounce.
 */
export function evaluateGiftDropPoint(
  dropProgress: number,
  start: { x: number; y: number },
  target: { x: number; y: number },
): GiftDropPose {
  const t = Math.max(0, Math.min(1, dropProgress));

  if (t >= 1) {
    return {
      x: target.x,
      y: target.y,
      swayDeg: 0,
      scaleX: 1,
      scaleY: 1,
      landed: true,
    };
  }

  // First 82% is graceful floating descent; final 18% is a crisp cushion landing bounce
  const descentPhase = Math.min(1, t / 0.82);
  const easeOutQuad = 1 - (1 - descentPhase) * (1 - descentPhase);
  const easeInOutCubic =
    descentPhase < 0.5
      ? 4 * descentPhase * descentPhase * descentPhase
      : 1 - Math.pow(-2 * descentPhase + 2, 3) / 2;

  const driftSwayX = Math.sin(descentPhase * Math.PI * 2.5) * 28 * (1 - descentPhase);
  const x = start.x + (target.x - start.x) * easeInOutCubic + driftSwayX;

  let y = start.y + (target.y - start.y) * easeOutQuad;
  let swayDeg = Math.sin(descentPhase * Math.PI * 3.5) * 16 * (1 - descentPhase * 0.65);
  let scaleX = 1;
  let scaleY = 1;

  if (t > 0.82) {
    const bounceT = (t - 0.82) / 0.18;
    // Squash on touch, tiny hop up, settle cleanly
    const squashWave = Math.sin(bounceT * Math.PI);
    const hopOffset = bounceT > 0.35 ? Math.sin(((bounceT - 0.35) / 0.65) * Math.PI) * 10 : 0;
    y = target.y - hopOffset;
    swayDeg = Math.sin(bounceT * Math.PI * 2) * 4 * (1 - bounceT);
    scaleX = 1 + (bounceT < 0.4 ? squashWave * 0.16 : -squashWave * 0.05);
    scaleY = 1 + (bounceT < 0.4 ? -squashWave * 0.15 : squashWave * 0.06);
  }

  return {
    x,
    y,
    swayDeg,
    scaleX,
    scaleY,
    landed: false,
  };
}

export interface SnowflakeParticle {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmplitude: number;
  driftFreq: number;
  phase: number;
  opacity: number;
  kind: 'dot' | 'crystal';
  rotation: number;
  rotationSpeed: number;
  vxOffset: number;
}

/**
 * Deterministic PRNG (Mulberry32) so snowfall seeding is smooth, reproducible, and testable.
 */
function createSeededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createSnowflakes(
  width: number,
  height: number,
  count: number = 64,
  seed: number = 20261225,
): SnowflakeParticle[] {
  const safeW = Math.max(320, width);
  const safeH = Math.max(320, height);
  const safeCount = Math.max(12, Math.min(110, Math.round(count)));
  const rand = createSeededRandom(seed);
  const flakes: SnowflakeParticle[] = [];

  for (let i = 0; i < safeCount; i += 1) {
    // 3 depth bands: far tiny flakes, mid soft flakes, rare delicate crystal flakes
    const depthRoll = rand();
    const isCrystal = depthRoll > 0.84;
    const radius = isCrystal
      ? 3.2 + rand() * 2.1
      : depthRoll > 0.42
        ? 1.7 + rand() * 1.6
        : 1.0 + rand() * 0.9;

    const speedY = isCrystal
      ? 24 + rand() * 16
      : depthRoll > 0.42
        ? 18 + rand() * 16
        : 11 + rand() * 10;

    flakes.push({
      x: rand() * safeW,
      y: rand() * safeH,
      radius,
      speedY,
      driftAmplitude: 8 + rand() * 16,
      driftFreq: 0.45 + rand() * 0.65,
      phase: rand() * Math.PI * 2,
      opacity: isCrystal
        ? 0.58 + rand() * 0.28
        : depthRoll > 0.42
          ? 0.42 + rand() * 0.34
          : 0.25 + rand() * 0.25,
      kind: isCrystal ? 'crystal' : 'dot',
      rotation: rand() * Math.PI * 2,
      rotationSpeed: (rand() - 0.5) * 0.9,
      vxOffset: 0,
    });
  }

  return flakes;
}

export function stepSnowflake(
  flake: SnowflakeParticle,
  dtSeconds: number,
  elapsedSeconds: number,
  width: number,
  height: number,
  pointer?: { x: number; y: number; active: boolean },
): void {
  const dt = Math.min(0.05, Math.max(0.001, dtSeconds));

  // Gentle horizontal breeze sway + very subtle mouse-swirl repulsion
  const swayVx = Math.cos(elapsedSeconds * flake.driftFreq + flake.phase) * flake.driftAmplitude;

  if (pointer && pointer.active) {
    const dx = flake.x - pointer.x;
    const dy = flake.y - pointer.y;
    const distSq = dx * dx + dy * dy;
    const influenceRadius = 110;
    if (distSq > 4 && distSq < influenceRadius * influenceRadius) {
      const dist = Math.sqrt(distSq);
      const push = ((influenceRadius - dist) / influenceRadius) * 46;
      flake.vxOffset += (dx / dist) * push * dt * 3.2;
    }
  }

  // Smooth air damping on cursor gust
  flake.vxOffset *= Math.pow(0.18, dt);

  flake.x += (swayVx + flake.vxOffset) * dt;
  flake.y += flake.speedY * dt;
  flake.rotation += flake.rotationSpeed * dt;

  // Seamless wrap around viewport edges
  if (flake.y > height + flake.radius * 3) {
    flake.y = -flake.radius * 3;
    flake.vxOffset = 0;
  }
  if (flake.x > width + 18) {
    flake.x = -14;
  } else if (flake.x < -18) {
    flake.x = width + 14;
  }
}
