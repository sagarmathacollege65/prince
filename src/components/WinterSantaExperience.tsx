import {
  Check,
  Gift,
  RotateCcw,
  ShoppingBag,
  Snowflake,
  Sparkles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  startSantaChristmasAudio,
  type SantaAudioPlaybackHandle,
} from '../utils/santaAudio';
import {
  SANTA_GIFT_OFFER,
  evaluateGiftDropPoint,
  evaluateSantaFlightPoint,
} from '../utils/santaOffer';

interface WinterSantaExperienceProps {
  appliedPromoCode: string | null;
  snowEnabled: boolean;
  soundEnabled: boolean;
  giftDropTrigger?: number;
  giftOfferConfig?: {
    code: string;
    title: string;
    description: string;
    percentOff: number;
    active: boolean;
  };
  onToggleSnow: () => void;
  onToggleSound: () => void;
  onApplyPromoOffer: (code: string) => void;
  onOpenCart: () => void;
}

type SantaPhase = 'waiting' | 'flying' | 'dropping' | 'landed';
type SantaAudioState = 'idle' | 'playing' | 'blocked';

interface SparkParticle {
  id: number;
  dx: number;
  dy: number;
  size: number;
  color: string;
}

interface TrailSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  life: number;
  maxLife: number;
  color: string;
  star: boolean;
}

const SPARK_COLORS = ['#FDE68A', '#FB923C', '#EA580C', '#FCA5A5', '#FFFFFF'];
const TRAIL_COLORS = ['#FEF3C7', '#FDE68A', '#FDBA74', '#FB923C', '#FFFFFF'];

function playFestiveChime() {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [659.25, 783.99, 1046.5]; // E5 -> G5 -> C6 warm celesta triad
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.085);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.085);
      gain.gain.exponentialRampToValueAtTime(0.055, now + idx * 0.085 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.085 + 0.42);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.085);
      osc.stop(now + idx * 0.085 + 0.45);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

function drawFourPointStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  outerR: number,
  innerR: number,
) {
  ctx.beginPath();
  for (let i = 0; i < 8; i += 1) {
    const angle = (i * Math.PI) / 4;
    const r = i % 2 === 0 ? outerR : innerR;
    const px = x + Math.cos(angle) * r;
    const py = y + Math.sin(angle) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawReindeer(
  ctx: CanvasRenderingContext2D,
  offsetX: number,
  offsetY: number,
  gallopPhase: number,
  isRudolph: boolean,
  elapsedSec: number,
) {
  ctx.save();
  ctx.translate(offsetX, offsetY);

  // Subtle organic bounding heave synchronized with gallop stride
  const bounceY = Math.sin(gallopPhase) * 3.4;
  ctx.translate(0, bounceY);

  const backLegAngle = Math.sin(gallopPhase) * 0.46;
  const frontLegAngle = -Math.sin(gallopPhase + 0.35) * 0.48;

  // Back far leg (shadowed)
  ctx.save();
  ctx.translate(-10, 6);
  ctx.rotate(backLegAngle * 0.8 - 0.16);
  ctx.strokeStyle = '#573016';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-7, 17);
  ctx.lineTo(-12, 22);
  ctx.stroke();
  ctx.restore();

  // Front far leg (shadowed)
  ctx.save();
  ctx.translate(12, 5);
  ctx.rotate(frontLegAngle * 0.8 + 0.16);
  ctx.strokeStyle = '#6D3E1E';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(8, 15);
  ctx.lineTo(14, 18);
  ctx.stroke();
  ctx.restore();

  // Back near leg
  ctx.save();
  ctx.translate(-12, 6);
  ctx.rotate(backLegAngle);
  ctx.strokeStyle = '#7C4724';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(-9, 18);
  ctx.lineTo(-14, 23);
  ctx.stroke();
  // Dark hoof
  ctx.strokeStyle = '#1C1917';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(-12, 21);
  ctx.lineTo(-15, 23.5);
  ctx.stroke();
  ctx.restore();

  // Front near leg
  ctx.save();
  ctx.translate(14, 5);
  ctx.rotate(frontLegAngle);
  ctx.strokeStyle = '#9A5B31';
  ctx.lineWidth = 4.6;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(10, 15);
  ctx.lineTo(17, 18);
  ctx.stroke();
  // Dark hoof
  ctx.strokeStyle = '#1C1917';
  ctx.lineWidth = 4.6;
  ctx.beginPath();
  ctx.moveTo(15, 17);
  ctx.lineTo(18, 18.5);
  ctx.stroke();
  ctx.restore();

  // Reindeer warm chestnut body
  ctx.save();
  ctx.rotate(-0.14);
  const bodyGrad = ctx.createLinearGradient(-22, -12, 22, 12);
  bodyGrad.addColorStop(0, '#C07C4A');
  bodyGrad.addColorStop(0.55, '#96572D');
  bodyGrad.addColorStop(1, '#683A1B');
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 21, 11.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Soft cream underbelly highlight
  ctx.fillStyle = 'rgba(254, 243, 199, 0.38)';
  ctx.beginPath();
  ctx.ellipse(2, 6, 13, 3.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Fluffy white tail
  ctx.save();
  ctx.translate(-21, -2);
  ctx.rotate(-0.45);
  ctx.fillStyle = '#FAF8F5';
  ctx.beginPath();
  ctx.ellipse(0, 0, 5.2, 3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Neck & proud head
  ctx.fillStyle = isRudolph ? '#9F5F34' : '#8E522B';
  ctx.beginPath();
  ctx.moveTo(12, -3);
  ctx.lineTo(22, -20);
  ctx.lineTo(34, -22);
  ctx.quadraticCurveTo(40, -21, 37, -15);
  ctx.lineTo(25, -11);
  ctx.lineTo(20, 3);
  ctx.closePath();
  ctx.fill();

  // Ear
  ctx.fillStyle = '#7C4724';
  ctx.beginPath();
  ctx.ellipse(21, -21, 4.2, 2.2, -0.5, 0, Math.PI * 2);
  ctx.fill();

  // Festive collar + brass jingle bell
  ctx.strokeStyle = isRudolph ? '#15803D' : '#DC2626';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(12, -9);
  ctx.quadraticCurveTo(19, -5, 24, -10);
  ctx.stroke();

  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.arc(19.5, -5.5, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#B45309';
  ctx.lineWidth = 0.8;
  ctx.stroke();

  // Branching antlers
  ctx.strokeStyle = '#4A2811';
  ctx.lineWidth = 2.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(23, -22);
  ctx.lineTo(19, -35);
  ctx.moveTo(21, -29);
  ctx.lineTo(14, -31);
  ctx.moveTo(22, -31);
  ctx.lineTo(27, -36);
  ctx.moveTo(26, -21);
  ctx.lineTo(29, -32);
  ctx.moveTo(28, -27);
  ctx.lineTo(33, -30);
  ctx.stroke();

  // Crisp bright eye
  ctx.fillStyle = '#1C1917';
  ctx.beginPath();
  ctx.arc(28.5, -18.5, 1.7, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(29, -19, 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Nose (Rudolph gets warm pulsing ruby glow!)
  if (isRudolph) {
    const glowPulse = 0.82 + Math.sin(elapsedSec * 7.2) * 0.18;
    const noseGlow = ctx.createRadialGradient(38.5, -18.5, 1, 38.5, -18.5, 15 * glowPulse);
    noseGlow.addColorStop(0, 'rgba(255, 77, 77, 0.96)');
    noseGlow.addColorStop(0.42, 'rgba(239, 68, 68, 0.55)');
    noseGlow.addColorStop(1, 'rgba(251, 146, 60, 0)');
    ctx.fillStyle = noseGlow;
    ctx.beginPath();
    ctx.arc(38.5, -18.5, 15 * glowPulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#EF4444';
    ctx.beginPath();
    ctx.arc(38.5, -18.5, 3.3, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.beginPath();
    ctx.arc(37.6, -19.4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = '#1C1917';
    ctx.beginPath();
    ctx.arc(37.5, -18.5, 2.2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawSantaAndSleigh(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  tiltDeg: number,
  scale: number,
  elapsedSec: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((tiltDeg * Math.PI) / 180);
  ctx.scale(scale, scale);

  // Soft depth shadow so sleigh & reindeer read crisply on both light parchment and dark hero
  ctx.shadowColor = 'rgba(28, 25, 23, 0.34)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 6;

  // 1. Shimmering golden magic ribbon behind runners
  ctx.save();
  ctx.shadowColor = 'rgba(251, 146, 60, 0.55)';
  ctx.shadowBlur = 12;
  const tailGrad = ctx.createLinearGradient(-105, 28, -228, 12);
  tailGrad.addColorStop(0, 'rgba(254, 243, 199, 0.92)');
  tailGrad.addColorStop(0.45, 'rgba(251, 146, 60, 0.48)');
  tailGrad.addColorStop(1, 'rgba(253, 230, 138, 0)');
  ctx.strokeStyle = tailGrad;
  ctx.lineCap = 'round';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-104, 30);
  ctx.quadraticCurveTo(-158, 37, -225, 16);
  ctx.stroke();

  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(-98, 18);
  ctx.quadraticCurveTo(-148, 23, -206, 2);
  ctx.stroke();
  ctx.restore();

  // 2. Flowing golden harness reins connecting sleigh to Dasher & Rudolph
  ctx.save();
  ctx.shadowBlur = 4;
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(-34, -3);
  ctx.quadraticCurveTo(18, 14, 72, -16);
  ctx.stroke();

  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-32, 2);
  ctx.quadraticCurveTo(42, 20, 140, -24);
  ctx.stroke();
  ctx.restore();

  // 3. Two Articulated Galloping Reindeer
  drawReindeer(ctx, 56, -8, elapsedSec * 12.2, false, elapsedSec);
  drawReindeer(ctx, 132, -16, elapsedSec * 12.2 + 1.15, true, elapsedSec);

  // 4. Overflowing Gift Sack in back of Sleigh
  ctx.save();
  ctx.translate(-108, -20);
  ctx.fillStyle = '#92400E';
  ctx.beginPath();
  ctx.ellipse(0, 14, 18, 21, -0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#B45309';
  ctx.beginPath();
  ctx.ellipse(-2, 12, 15, 18, -0.1, 0, Math.PI * 2);
  ctx.fill();

  // Peeking wrapped presents inside sack
  ctx.save();
  ctx.translate(-8, -6);
  ctx.rotate(-0.22);
  drawRoundedRect(ctx, -6, -6, 13, 12, 2);
  ctx.fillStyle = '#15803D';
  ctx.fill();
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(-1.5, -6, 3, 12);
  ctx.restore();

  ctx.save();
  ctx.translate(7, -8);
  ctx.rotate(0.24);
  drawRoundedRect(ctx, -6, -5, 12, 11, 2);
  ctx.fillStyle = '#EA580C';
  ctx.fill();
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(-1.5, -5, 3, 11);
  ctx.restore();

  // Golden sack tie cord
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-12, 2);
  ctx.quadraticCurveTo(0, 8, 12, 2);
  ctx.stroke();
  ctx.restore();

  // 5. Cheerful Santa Claus
  ctx.save();
  ctx.translate(-74, -22);

  // Crimson coat torso
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(-14, 24);
  ctx.bezierCurveTo(-14, 6, 14, 6, 16, 24);
  ctx.lineTo(18, 36);
  ctx.lineTo(-16, 36);
  ctx.closePath();
  ctx.fill();

  // Fluffy center white trim + belt + gold buckle
  drawRoundedRect(ctx, -2.5, 10, 5.5, 26, 2);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();

  drawRoundedRect(ctx, -14, 22, 29, 5, 1.5);
  ctx.fillStyle = '#1C1917';
  ctx.fill();

  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 2;
  drawRoundedRect(ctx, -3.5, 21.2, 7.5, 6.6, 1.2);
  ctx.stroke();

  // Waving Left Arm (animated smoothly!)
  ctx.save();
  ctx.translate(10, 14);
  ctx.rotate(Math.sin(elapsedSec * 7.8) * 0.28);
  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(12, -10, 17, -19);
  ctx.stroke();
  // White cuff + emerald mitten
  ctx.fillStyle = '#FAF8F5';
  ctx.beginPath();
  ctx.arc(17, -19.5, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.arc(19, -22, 3.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Santa Head
  ctx.fillStyle = '#FDE2C8';
  ctx.beginPath();
  ctx.arc(1, 0, 11, 0, Math.PI * 2);
  ctx.fill();

  // Rosy cheek + joyful eyes
  ctx.fillStyle = 'rgba(252, 165, 165, 0.85)';
  ctx.beginPath();
  ctx.arc(5.5, 1, 2.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#1C1917';
  ctx.beginPath();
  ctx.arc(4.8, -2.5, 1.4, 0, Math.PI * 2);
  ctx.arc(9.2, -2, 1.2, 0, Math.PI * 2);
  ctx.fill();

  // Fluffy snow-white beard & mustache
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(-8, 2);
  ctx.bezierCurveTo(-8, 16, 11, 17, 13, 3);
  ctx.bezierCurveTo(10, 7, 3, 8, -2, 4);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FAF8F5';
  ctx.beginPath();
  ctx.moveTo(0, 2);
  ctx.quadraticCurveTo(6, -0.5, 11, 2.5);
  ctx.quadraticCurveTo(6, 5.5, 0, 3);
  ctx.closePath();
  ctx.fill();

  // Velvet Santa Hat with gently bobbing white pom-pom
  ctx.save();
  ctx.translate(0, -8);
  ctx.rotate(Math.sin(elapsedSec * 5.2) * 0.09);
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(-10, 1);
  ctx.bezierCurveTo(-7, -12, 7, -11, 10, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#DC2626';
  ctx.lineWidth = 6.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-5, -7);
  ctx.bezierCurveTo(-13, -10, -20, -6, -23, 0);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(-24, 1, 4.4, 0, Math.PI * 2);
  ctx.fill();

  drawRoundedRect(ctx, -11, -1.5, 22.5, 5, 2.5);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.restore();

  // Floating "Ho Ho Ho!" Speech Badge right above Santa
  ctx.save();
  ctx.translate(10, -45 + Math.sin(elapsedSec * 4.5) * 2.2);
  ctx.shadowColor = 'rgba(28, 25, 23, 0.22)';
  ctx.shadowBlur = 8;
  drawRoundedRect(ctx, -36, -12, 72, 23, 11.5);
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.strokeStyle = '#EA580C';
  ctx.lineWidth = 1.7;
  ctx.stroke();

  // Speech pointer
  ctx.beginPath();
  ctx.moveTo(-16, 11);
  ctx.lineTo(-22, 18);
  ctx.lineTo(-9, 11);
  ctx.closePath();
  ctx.fillStyle = '#FAF8F5';
  ctx.fill();
  ctx.stroke();

  ctx.shadowBlur = 0;
  ctx.fillStyle = '#B91C1C';
  ctx.font = '800 11px "Plus Jakarta Sans", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('Ho Ho Ho!', 0, -0.2);
  ctx.restore();

  ctx.restore();

  // 6. Ornate Crimson & Gold Sleigh Hull + Brass Ski Runners
  ctx.save();
  ctx.translate(-122, 0);

  // Brass curved runner ski
  const goldGrad = ctx.createLinearGradient(0, 32, 112, 32);
  goldGrad.addColorStop(0, '#FDE68A');
  goldGrad.addColorStop(0.5, '#F59E0B');
  goldGrad.addColorStop(1, '#EA580C');
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = 4.4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(4, 34);
  ctx.lineTo(92, 34);
  ctx.bezierCurveTo(108, 34, 116, 22, 110, 14);
  ctx.bezierCurveTo(105, 8, 97, 11, 100, 17);
  ctx.stroke();

  // Vertical runner struts
  ctx.strokeStyle = '#F59E0B';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(26, 20);
  ctx.lineTo(22, 34);
  ctx.moveTo(76, 20);
  ctx.lineTo(80, 34);
  ctx.stroke();

  // Sleigh curved crimson hull
  const sleighGrad = ctx.createLinearGradient(0, -6, 104, 28);
  sleighGrad.addColorStop(0, '#EF4444');
  sleighGrad.addColorStop(0.5, '#B91C1C');
  sleighGrad.addColorStop(1, '#7F1D1D');
  ctx.fillStyle = sleighGrad;
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(4, -5);
  ctx.bezierCurveTo(0, 14, 12, 25, 32, 25);
  ctx.lineTo(80, 25);
  ctx.bezierCurveTo(96, 25, 102, 12, 99, -2);
  ctx.bezierCurveTo(86, 3, 73, 7, 60, 7);
  ctx.lineTo(36, 7);
  ctx.bezierCurveTo(22, 7, 13, 0, 4, -5);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Decorative gold filigree wave
  ctx.strokeStyle = 'rgba(253, 230, 138, 0.92)';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(20, 15);
  ctx.quadraticCurveTo(48, 10, 84, 14);
  ctx.stroke();

  // Holly garnish on sleigh bow
  ctx.save();
  ctx.translate(88, 9);
  ctx.fillStyle = '#15803D';
  ctx.beginPath();
  ctx.ellipse(-2, -1, 5.2, 2.5, -0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#16A34A';
  ctx.beginPath();
  ctx.ellipse(2, 1, 4.8, 2.3, 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#EF4444';
  ctx.beginPath();
  ctx.arc(0, 0, 2.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.restore();
  ctx.restore();
}

function drawParachuteGift(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  swayDeg: number,
  scaleX: number,
  scaleY: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((swayDeg * Math.PI) / 180);
  ctx.scale(scaleX, scaleY);

  ctx.shadowColor = 'rgba(28, 25, 23, 0.3)';
  ctx.shadowBlur = 12;
  ctx.shadowOffsetY = 5;

  // Vintage Crimson & Cream Mini Parachute Canopy
  ctx.fillStyle = '#DC2626';
  ctx.beginPath();
  ctx.moveTo(-34, -22);
  ctx.bezierCurveTo(-34, -52, 34, -52, 34, -22);
  ctx.quadraticCurveTo(17, -28, 0, -22);
  ctx.quadraticCurveTo(-17, -28, -34, -22);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#FEF3C7';
  ctx.beginPath();
  ctx.moveTo(-17, -25);
  ctx.bezierCurveTo(-15, -47, 15, -47, 17, -25);
  ctx.quadraticCurveTo(0, -30, -17, -25);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#EA580C';
  ctx.beginPath();
  ctx.moveTo(-6, -26);
  ctx.bezierCurveTo(-4, -45, 4, -45, 6, -26);
  ctx.quadraticCurveTo(0, -29, -6, -26);
  ctx.closePath();
  ctx.fill();

  // Golden parachute suspension cords
  ctx.strokeStyle = '#FDE68A';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-30, -23);
  ctx.lineTo(-14, 0);
  ctx.moveTo(0, -24);
  ctx.lineTo(0, -2);
  ctx.moveTo(30, -23);
  ctx.lineTo(14, 0);
  ctx.stroke();

  // Wrapped Gift Box Base
  drawRoundedRect(ctx, -20, 6, 40, 30, 6);
  ctx.fillStyle = '#DC2626';
  ctx.fill();
  ctx.strokeStyle = '#991B1B';
  ctx.lineWidth = 1.6;
  ctx.stroke();

  // Saffron-gold ribbons
  ctx.fillStyle = '#FDE68A';
  ctx.fillRect(-4.5, 6, 9, 30);
  ctx.fillStyle = '#F59E0B';
  ctx.fillRect(-2, 6, 4, 30);
  ctx.fillStyle = 'rgba(253, 230, 138, 0.95)';
  ctx.fillRect(-20, 18, 40, 6);

  // Lid
  drawRoundedRect(ctx, -23, -1, 46, 10, 4);
  ctx.fillStyle = '#EA580C';
  ctx.fill();
  ctx.strokeStyle = '#9A3412';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#FEF3C7';
  ctx.fillRect(-4.5, -1, 9, 10);

  // Golden ribbon bow
  ctx.fillStyle = '#FDE68A';
  ctx.strokeStyle = '#D97706';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.bezierCurveTo(-10, -13, -19, -8, -11, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.bezierCurveTo(10, -13, 19, -8, 11, -1);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#F59E0B';
  ctx.beginPath();
  ctx.arc(0, -1, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function GiftBoxGraphic({ lidOpen = false }: { lidOpen?: boolean }) {
  return (
    <svg viewBox="0 0 68 68" className="w-11 h-11 overflow-visible" aria-hidden="true">
      <g transform="translate(0, 6)">
        <rect
          x="10"
          y="22"
          width="48"
          height="36"
          rx="7"
          fill="#DC2626"
          stroke="#991B1B"
          strokeWidth="1.5"
        />
        <rect x="29" y="22" width="10" height="36" fill="#FDE68A" />
        <rect x="31.5" y="22" width="5" height="36" fill="#F59E0B" />
        <rect x="10" y="36" width="48" height="7" fill="#FDE68A" opacity="0.95" />

        <g
          className="transition-transform duration-300 ease-out"
          style={{
            transformOrigin: '14px 22px',
            transform: lidOpen
              ? 'translate(-2px, -7px) rotate(-18deg)'
              : 'translate(0, 0) rotate(0deg)',
          }}
        >
          <rect
            x="6"
            y="14"
            width="56"
            height="12"
            rx="4.5"
            fill="#EA580C"
            stroke="#9A3412"
            strokeWidth="1.5"
          />
          <rect x="29" y="14" width="10" height="12" fill="#FEF3C7" />
          <path
            d="M 34 14 C 24 2 14 7 22 14 Z"
            fill="#FDE68A"
            stroke="#D97706"
            strokeWidth="1.4"
          />
          <path
            d="M 34 14 C 44 2 54 7 46 14 Z"
            fill="#FDE68A"
            stroke="#D97706"
            strokeWidth="1.4"
          />
          <circle cx="34" cy="14" r="3.6" fill="#F59E0B" />
        </g>
      </g>
    </svg>
  );
}

export function WinterSantaExperience({
  appliedPromoCode,
  snowEnabled,
  soundEnabled,
  giftDropTrigger,
  giftOfferConfig,
  onToggleSnow,
  onToggleSound,
  onApplyPromoOffer,
  onOpenCart,
}: WinterSantaExperienceProps) {
  const [phase, setPhase] = useState<SantaPhase>('waiting');
  const [audioState, setAudioState] = useState<SantaAudioState>('idle');
  const [offerCardOpen, setOfferCardOpen] = useState(false);
  const [unwrapped, setUnwrapped] = useState(false);
  const [bannerDismissed, setBannerDismissed] = useState(false);
  const [sparks, setSparks] = useState<SparkParticle[]>([]);
  const [flightRunId, setFlightRunId] = useState(1);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparkTimerRef = useRef<number | null>(null);
  const santaAudioRef = useRef<SantaAudioPlaybackHandle | null>(null);
  const audioFlightStartedRunRef = useRef<number>(0);
  const lastGiftDropTriggerRef = useRef<number | undefined>(giftDropTrigger);

  const activeOfferCode = giftOfferConfig?.code ?? SANTA_GIFT_OFFER.code;
  const activeOfferTitle = giftOfferConfig?.title ?? SANTA_GIFT_OFFER.title;
  const activeOfferPercent = giftOfferConfig?.percentOff ?? SANTA_GIFT_OFFER.percentOff;
  const activeOfferHeadline = `${activeOfferPercent}% Off Your Order`;
  const activeOfferDescription = giftOfferConfig?.description ?? SANTA_GIFT_OFFER.description;
  const activeOfferEnabled = giftOfferConfig ? giftOfferConfig.active : true;

  const isOfferApplied =
    appliedPromoCode?.trim().toUpperCase() === activeOfferCode.toUpperCase();

  // Trigger a fresh Santa gift drop when Admin restores/replays the gift offer
  useEffect(() => {
    if (!giftDropTrigger || giftDropTrigger <= 0) return;
    if (lastGiftDropTriggerRef.current === giftDropTrigger) return;
    lastGiftDropTriggerRef.current = giftDropTrigger;
    setOfferCardOpen(false);
    setBannerDismissed(false);
    setUnwrapped(false);
    setFlightRunId((prev) => prev + 1);
  }, [giftDropTrigger]);

  const triggerSparkBurst = useCallback(() => {
    const burst: SparkParticle[] = Array.from({ length: 12 }, (_, idx) => {
      const angle = (idx / 12) * Math.PI * 2 + (idx % 2) * 0.18;
      const dist = 34 + (idx % 3) * 16;
      return {
        id: Date.now() + idx,
        dx: Math.round(Math.cos(angle) * dist),
        dy: Math.round(Math.sin(angle) * dist - 14),
        size: 5 + (idx % 3) * 2.5,
        color: SPARK_COLORS[idx % SPARK_COLORS.length],
      };
    });
    setSparks(burst);
    if (sparkTimerRef.current !== null) {
      window.clearTimeout(sparkTimerRef.current);
    }
    sparkTimerRef.current = window.setTimeout(() => {
      setSparks([]);
      sparkTimerRef.current = null;
    }, 850);
  }, []);

  useEffect(() => {
    return () => {
      if (sparkTimerRef.current !== null) {
        window.clearTimeout(sparkTimerRef.current);
      }
    };
  }, []);

  // Main Canvas-2D Santa sleigh mid-page entry flight + golden stardust trail + parachute gift drop
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (reducedMotion) {
      setPhase('landed');
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let startTimerId: number | null = null;
    let cancelled = false;

    const FLIGHT_DURATION_MS = 6000;
    const DROP_DURATION_MS = 1750;
    const trailSparks: TrailSpark[] = [];

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resizeCanvas = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resizeCanvas();
    ctx.clearRect(0, 0, width, height);
    window.addEventListener('resize', resizeCanvas, { passive: true });

    setPhase('waiting');

    startTimerId = window.setTimeout(() => {
      if (cancelled) return;
      setPhase('flying');

      const flightStart = performance.now();
      let lastFrameTime = flightStart;
      let dropStartedAt: number | null = null;
      let dropStartPoint: { x: number; y: number } | null = null;
      let giftLanded = false;
      let spawnAccumulator = 0;

      const animate = (now: number) => {
        if (cancelled) return;
        const dt = Math.min(0.05, Math.max(0.001, (now - lastFrameTime) / 1000));
        lastFrameTime = now;
        const elapsedSec = (now - flightStart) / 1000;

        ctx.clearRect(0, 0, width, height);

        const flightProgress = Math.min(1, (now - flightStart) / FLIGHT_DURATION_MS);
        const sleighPose = evaluateSantaFlightPoint(flightProgress, width, height);
        const responsiveScale = width < 640 ? 0.68 : width < 1024 ? 0.88 : 1.0;
        const finalScale = sleighPose.scale * responsiveScale;

        // Emit shimmering golden stardust particles behind Santa's runners
        if (flightProgress < 1) {
          spawnAccumulator += dt * 55;
          while (spawnAccumulator >= 1) {
            spawnAccumulator -= 1;
            const emitterX = sleighPose.x - 108 * finalScale + (Math.random() - 0.5) * 18;
            const emitterY = sleighPose.y + 24 * finalScale + (Math.random() - 0.5) * 20;
            trailSparks.push({
              x: emitterX,
              y: emitterY,
              vx: -28 - Math.random() * 48,
              vy: (Math.random() - 0.35) * 26,
              size: 1.8 + Math.random() * 3.4,
              alpha: 0.95,
              life: 0,
              maxLife: 0.65 + Math.random() * 0.55,
              color: TRAIL_COLORS[Math.floor(Math.random() * TRAIL_COLORS.length)],
              star: Math.random() > 0.52,
            });
          }
        }

        // Trigger gift box release right near the middle of the page
        if (sleighPose.dropTriggered && dropStartedAt === null) {
          dropStartedAt = now;
          dropStartPoint = {
            x: sleighPose.x - 78 * finalScale,
            y: sleighPose.y + 10 * finalScale,
          };
          setPhase('dropping');

          // Small festive golden release burst around the released gift box
          for (let i = 0; i < 14; i += 1) {
            const angle = (i / 14) * Math.PI * 2;
            const speed = 32 + Math.random() * 44;
            trailSparks.push({
              x: dropStartPoint.x,
              y: dropStartPoint.y,
              vx: Math.cos(angle) * speed,
              vy: Math.sin(angle) * speed,
              size: 2.8 + Math.random() * 2.4,
              alpha: 1,
              life: 0,
              maxLife: 0.75,
              color: TRAIL_COLORS[i % TRAIL_COLORS.length],
              star: i % 2 === 0,
            });
          }
        }

        // Update & draw golden stardust trail particles
        for (let i = trailSparks.length - 1; i >= 0; i -= 1) {
          const p = trailSparks[i];
          p.life += dt;
          if (p.life >= p.maxLife) {
            trailSparks.splice(i, 1);
            continue;
          }
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.vy += 18 * dt;
          const remaining = 1 - p.life / p.maxLife;
          ctx.save();
          ctx.globalAlpha = remaining * p.alpha;
          ctx.fillStyle = p.color;
          if (p.star) {
            drawFourPointStar(ctx, p.x, p.y, p.size * 1.45, p.size * 0.45);
          } else {
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.size * (0.4 + remaining * 0.6), 0, Math.PI * 2);
            ctx.fill();
          }
          ctx.restore();
        }

        // Draw flying Santa Claus + Sleigh + 2 Galloping Reindeer
        if (flightProgress < 1) {
          drawSantaAndSleigh(
            ctx,
            sleighPose.x,
            sleighPose.y,
            sleighPose.tiltDeg,
            finalScale,
            elapsedSec,
          );
        }

        // Draw parachute-guided gift box descending smoothly to bottom-left dock
        if (dropStartedAt !== null && dropStartPoint !== null && !giftLanded) {
          const dropProgress = Math.min(1, (now - dropStartedAt) / DROP_DURATION_MS);
          const dockTarget = {
            x: width < 640 ? 44 : 52,
            y: Math.max(120, height - (width < 640 ? 60 : 68)),
          };
          const dropPose = evaluateGiftDropPoint(dropProgress, dropStartPoint, dockTarget);

          // Gentle shimmer crumbs trailing off the descending gift
          if (Math.random() < 0.45) {
            trailSparks.push({
              x: dropPose.x + (Math.random() - 0.5) * 20,
              y: dropPose.y - 10,
              vx: (Math.random() - 0.5) * 16,
              vy: -14 - Math.random() * 14,
              size: 1.8 + Math.random() * 2,
              alpha: 0.85,
              life: 0,
              maxLife: 0.5,
              color: '#FDE68A',
              star: true,
            });
          }

          if (!dropPose.landed) {
            drawParachuteGift(
              ctx,
              dropPose.x,
              dropPose.y,
              dropPose.swayDeg,
              dropPose.scaleX * (width < 640 ? 0.84 : 1),
              dropPose.scaleY * (width < 640 ? 0.84 : 1),
            );
          } else {
            giftLanded = true;
            setPhase('landed');
            triggerSparkBurst();
          }
        }

        const flightDone = flightProgress >= 1;
        if (!flightDone || !giftLanded || trailSparks.length > 0) {
          rafId = window.requestAnimationFrame(animate);
        } else {
          ctx.clearRect(0, 0, width, height);
        }
      };

      rafId = window.requestAnimationFrame(animate);
    }, flightRunId === 1 ? 420 : 60);

    return () => {
      cancelled = true;
      window.removeEventListener('resize', resizeCanvas);
      if (startTimerId !== null) window.clearTimeout(startTimerId);
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [flightRunId, triggerSparkBurst]);

  const stopSantaAudio = useCallback(() => {
    if (santaAudioRef.current) {
      const handle = santaAudioRef.current;
      santaAudioRef.current = null;
      handle.stop();
    }
    setAudioState('idle');
  }, []);

  const beginSantaFlightAudio = useCallback(
    (forceGestureAttempt = false) => {
      if (!soundEnabled) {
        stopSantaAudio();
        return;
      }
      if (santaAudioRef.current) {
        santaAudioRef.current.stop();
        santaAudioRef.current = null;
      }
      const handle = startSantaChristmasAudio({
        allowAutoplayAttempt: forceGestureAttempt,
        onEnded: () => {
          santaAudioRef.current = null;
          setAudioState('idle');
        },
      });
      if (handle.started) {
        santaAudioRef.current = handle;
        setAudioState('playing');
      } else if (handle.needsUserGesture) {
        setAudioState('blocked');
      } else {
        setAudioState('idle');
      }
    },
    [soundEnabled, stopSantaAudio],
  );

  // Stop audio cleanly on unmount
  useEffect(() => {
    return () => {
      if (santaAudioRef.current) {
        santaAudioRef.current.stop();
        santaAudioRef.current = null;
      }
    };
  }, []);

  // Stop immediately if user toggles Santa sound off
  useEffect(() => {
    if (!soundEnabled) {
      stopSantaAudio();
    }
  }, [soundEnabled, stopSantaAudio]);

  // Play Christmas theme music once per Santa flight while Santa is flying
  useEffect(() => {
    if (!soundEnabled) return;
    if (phase === 'flying' && audioFlightStartedRunRef.current !== flightRunId) {
      audioFlightStartedRunRef.current = flightRunId;
      beginSantaFlightAudio(flightRunId > 1);
    }
  }, [phase, flightRunId, soundEnabled, beginSantaFlightAudio]);

  // If browser autoplay policy blocked pre-gesture sound on first load, unlock on first tap/key while flying
  useEffect(() => {
    if (audioState !== 'blocked' || !soundEnabled) return;
    if (phase !== 'flying' && phase !== 'dropping') {
      setAudioState('idle');
      return;
    }

    const unlockOnGesture = () => {
      beginSantaFlightAudio(true);
    };

    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });
    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, [audioState, phase, soundEnabled, beginSantaFlightAudio]);

  const handleToggleGiftCard = () => {
    const nextOpen = !offerCardOpen;
    setOfferCardOpen(nextOpen);
    if (nextOpen) {
      if (!unwrapped) {
        setUnwrapped(true);
        triggerSparkBurst();
        if (soundEnabled) playFestiveChime();
      }
      setBannerDismissed(true);
    }
  };

  const handleReplaySanta = () => {
    setOfferCardOpen(false);
    setBannerDismissed(false);
    setUnwrapped(false);
    const nextRun = flightRunId + 1;
    // Start Santa's Christmas theme right inside the click gesture so it always plays
    if (soundEnabled) {
      audioFlightStartedRunRef.current = nextRun;
      beginSantaFlightAudio(true);
    }
    setFlightRunId(nextRun);
  };

  const handleClaimOffer = () => {
    if (!activeOfferEnabled) return;
    onApplyPromoOffer(activeOfferCode);
    triggerSparkBurst();
    if (soundEnabled) playFestiveChime();
  };

  const isSleighActive = phase === 'flying' || phase === 'dropping';

  return (
    <div
      data-testid="winter-santa-experience"
      data-santa-phase={phase}
      data-santa-audio={audioState}
    >
      {/* Full-Viewport DPR-Scaled Canvas Stage for Santa Sleigh, Reindeer, Stardust Trail & Parachute Drop */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        data-testid="santa-flight-canvas"
        className="pointer-events-none fixed inset-0 z-[55]"
      />

      {/* Subtle floating sound prompt ONLY while Santa is flying & browser awaits first tap */}
      {isSleighActive && soundEnabled && audioState === 'blocked' && (
        <button
          type="button"
          data-testid="santa-enable-audio-btn"
          onClick={() => beginSantaFlightAudio(true)}
          className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-[56] inline-flex items-center gap-2 rounded-full bg-[#B91C1C] hover:bg-[#991B1B] text-white border border-[#FDE68A]/50 shadow-lg px-3.5 py-2 text-xs font-semibold transition-transform hover:scale-105 cursor-pointer"
        >
          <Volume2 className="w-4 h-4 text-[#FDE68A]" aria-hidden="true" />
          <span>Play Christmas Music</span>
        </button>
      )}

      {/* Bottom-Left Docked Gift Box & Interactive Offer Popover (opposite Mikasa on right) */}
      {phase === 'landed' && (
        <div className="fixed bottom-4 left-4 sm:bottom-6 sm:left-6 z-[45] flex flex-col items-start gap-2.5 max-w-[calc(100vw-2rem)]">
          {/* Unwrapped Offer Popover Card */}
          {offerCardOpen && (
            <div
              role="dialog"
              aria-label="Santa's Gift Offer"
              data-testid="santa-offer-card"
              className="animate-toast-in w-[290px] sm:w-[320px] rounded-2xl bg-[#FAF8F5] dark:bg-[#1C1917] border border-[#EA580C]/30 dark:border-[#FB923C]/30 shadow-2xl overflow-hidden text-[#1E293B] dark:text-[#FAF8F5]"
            >
              {/* Warm Festive Accent Strip */}
              <div className="px-4 py-3 bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#EA580C] text-white flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <Sparkles className="w-4 h-4 shrink-0 text-[#FDE68A]" aria-hidden="true" />
                  <span className="text-xs font-bold tracking-wide truncate">
                    {activeOfferTitle}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setOfferCardOpen(false)}
                  aria-label="Close Santa gift offer"
                  className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <div className="p-4 space-y-3">
                <div>
                  <p className="font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-snug">
                    {activeOfferHeadline}
                  </p>
                  <p className="mt-1 text-xs text-[#64748B] dark:text-[#D6D3D1] leading-relaxed">
                    {activeOfferEnabled
                      ? activeOfferDescription
                      : 'This gift offer is currently paused by the restaurant admin. Check back soon!'}
                  </p>
                </div>

                {/* Offer Code Line */}
                <div className="rounded-xl bg-white dark:bg-[#12100E] border border-dashed border-[#EA580C]/45 px-3 py-2 flex items-center justify-between gap-2">
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E]">
                    Gift Code
                  </span>
                  <span
                    data-testid="santa-offer-code"
                    className="font-mono text-sm font-bold tracking-wider text-[#EA580C] dark:text-[#FB923C]"
                  >
                    {activeOfferCode}
                  </span>
                </div>

                {/* Primary Claim / Applied CTA */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    data-testid="santa-claim-offer-btn"
                    onClick={handleClaimOffer}
                    disabled={isOfferApplied || !activeOfferEnabled}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-2.5 text-xs font-semibold transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C] ${
                      isOfferApplied
                        ? 'bg-[#15803D]/15 text-[#15803D] dark:bg-[#15803D]/25 dark:text-[#4ADE80] cursor-default'
                        : !activeOfferEnabled
                          ? 'bg-[#E2E8F0] dark:bg-white/10 text-[#64748B] dark:text-[#A8A29E] cursor-not-allowed'
                          : 'btn-shine bg-[#EA580C] hover:bg-[#C2410C] text-white shadow-sm'
                    }`}
                  >
                    {isOfferApplied ? (
                      <>
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Applied to Checkout</span>
                      </>
                    ) : !activeOfferEnabled ? (
                      <span>Offer Paused</span>
                    ) : (
                      <>
                        <Gift className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Apply {activeOfferPercent}% Off to Cart</span>
                      </>
                    )}
                  </button>

                  {isOfferApplied && (
                    <button
                      type="button"
                      onClick={() => {
                        setOfferCardOpen(false);
                        onOpenCart();
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#1E293B]/15 dark:border-white/15 bg-white dark:bg-[#12100E] hover:border-[#EA580C] px-3 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] transition-colors cursor-pointer shrink-0"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Cart</span>
                    </button>
                  )}
                </div>

                {/* Quiet Winter Controls: Replay Santa, Sound & Snowfall Toggle */}
                <div className="pt-2 border-t border-[#1E293B]/10 dark:border-white/10 flex items-center justify-between gap-2 text-[11px]">
                  <button
                    type="button"
                    data-testid="santa-replay-btn"
                    onClick={handleReplaySanta}
                    disabled={isSleighActive}
                    className="inline-flex items-center gap-1 font-semibold text-[#64748B] dark:text-[#D6D3D1] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Replay Santa</span>
                  </button>

                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      data-testid="santa-toggle-sound-btn"
                      onClick={onToggleSound}
                      aria-pressed={soundEnabled}
                      className="inline-flex items-center gap-1 font-semibold text-[#64748B] dark:text-[#D6D3D1] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                    >
                      {soundEnabled ? (
                        <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <VolumeX className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{soundEnabled ? 'Sound: On' : 'Sound: Off'}</span>
                    </button>

                    <button
                      type="button"
                      data-testid="santa-toggle-snow-btn"
                      onClick={onToggleSnow}
                      aria-pressed={snowEnabled}
                      className="inline-flex items-center gap-1 font-semibold text-[#64748B] dark:text-[#D6D3D1] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                    >
                      <Snowflake className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{snowEnabled ? 'Snow: On' : 'Snow: Off'}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Resting Interactive Gift Box Trigger + Compact Dropped Cue */}
          <div className="relative flex items-center gap-2.5">
            {/* Sparkle Burst Particles on Landing & Unwrap */}
            {sparks.length > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute left-6 top-6 z-20"
              >
                {sparks.map((spark) => (
                  <span
                    key={spark.id}
                    className="santa-spark-particle"
                    style={
                      {
                        width: `${spark.size}px`,
                        height: `${spark.size}px`,
                        backgroundColor: spark.color,
                        '--spark-dx': `${spark.dx}px`,
                        '--spark-dy': `${spark.dy}px`,
                      } as React.CSSProperties
                    }
                  />
                ))}
              </div>
            )}

            <button
              type="button"
              data-testid="santa-gift-dock-btn"
              onClick={handleToggleGiftCard}
              aria-expanded={offerCardOpen}
              aria-label={
                isOfferApplied
                  ? "Open Santa's Gift (10% off SANTA10 applied)"
                  : "Unwrap Santa's dropped gift box for 10% off"
              }
              className={`group relative w-14 h-14 rounded-2xl bg-white/95 dark:bg-[#1C1917]/95 border border-[#EA580C]/35 dark:border-[#FB923C]/35 shadow-lg hover:shadow-xl hover:scale-105 active:scale-95 flex items-center justify-center transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
                !unwrapped ? 'santa-gift-idle' : ''
              }`}
            >
              <GiftBoxGraphic lidOpen={unwrapped || offerCardOpen} />
              <span className="absolute -top-2 -right-2 px-1.5 py-0.5 rounded-md bg-[#B91C1C] text-[#FEF3C7] text-[10px] font-bold tracking-tight shadow-xs tabular-nums">
                {isOfferApplied ? `${activeOfferPercent}% ✓` : activeOfferEnabled ? `${activeOfferPercent}%` : 'OFF'}
              </span>
            </button>

            {!offerCardOpen && !bannerDismissed && (
              <div
                data-testid="santa-gift-prompt"
                className="animate-toast-in hidden sm:flex items-center gap-2 rounded-xl bg-white/95 dark:bg-[#1C1917]/95 border border-[#1E293B]/10 dark:border-white/12 shadow-md px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5]"
              >
                <button
                  type="button"
                  onClick={handleToggleGiftCard}
                  className="text-left leading-tight hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                >
                  <span className="block font-bold">Santa dropped a gift!</span>
                  <span className="block text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                    {activeOfferEnabled ? `Tap to unwrap ${activeOfferPercent}% off` : 'Offer currently paused'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setBannerDismissed(true)}
                  aria-label="Hide gift hint"
                  className="p-1 rounded-md text-[#64748B] hover:text-[#1C1917] dark:hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            )}

            {!offerCardOpen && bannerDismissed && !isOfferApplied && activeOfferEnabled && (
              <button
                type="button"
                data-testid="santa-restore-gift-btn"
                onClick={() => {
                  setBannerDismissed(false);
                  setUnwrapped(false);
                  setOfferCardOpen(true);
                  triggerSparkBurst();
                }}
                className="hidden sm:inline-flex items-center gap-1 rounded-xl bg-white/95 dark:bg-[#1C1917]/95 border border-[#EA580C]/30 hover:border-[#EA580C] shadow-xs px-2.5 py-1.5 text-[11px] font-semibold text-[#EA580C] dark:text-[#FB923C] transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>Restore Gift</span>
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
