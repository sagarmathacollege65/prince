import { useEffect, useRef } from 'react';
import { createSnowflakes, stepSnowflake, type SnowflakeParticle } from '../utils/santaOffer';

interface WinterSnowfallCanvasProps {
  theme: 'light' | 'dark';
  enabled: boolean;
}

interface SnowflakeSprites {
  darkDot: HTMLCanvasElement;
  lightDot: HTMLCanvasElement;
  darkCrystal: HTMLCanvasElement;
  lightCrystal: HTMLCanvasElement;
}

function buildDotSprite(isDark: boolean): HTMLCanvasElement {
  const size = 64;
  const half = size / 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const sctx = c.getContext('2d');
  if (!sctx) return c;

  if (isDark) {
    const glow = sctx.createRadialGradient(half, half, 0, half, half, half);
    glow.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
    glow.addColorStop(0.55, 'rgba(226, 238, 252, 0.5)');
    glow.addColorStop(1, 'rgba(226, 238, 252, 0)');
    sctx.fillStyle = glow;
    sctx.beginPath();
    sctx.arc(half, half, half, 0, Math.PI * 2);
    sctx.fill();
  } else {
    // Frost-ringed pearl dot scaled to match original 1.35x outer halo & 0.85x core inside 2.1x sprite bounds
    const unit = half / 2.1;
    sctx.beginPath();
    sctx.arc(half, half, unit * 1.35, 0, Math.PI * 2);
    sctx.fillStyle = 'rgba(116, 158, 204, 0.42)';
    sctx.fill();

    sctx.beginPath();
    sctx.arc(half, half, unit * 0.85, 0, Math.PI * 2);
    sctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
    sctx.fill();
  }
  return c;
}

function buildCrystalSprite(isDark: boolean): HTMLCanvasElement {
  const size = 96;
  const half = size / 2;
  const radius = half * 0.84;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const sctx = c.getContext('2d');
  if (!sctx) return c;

  sctx.translate(half, half);
  sctx.strokeStyle = isDark ? 'rgba(248, 250, 252, 0.92)' : 'rgba(100, 145, 194, 0.72)';
  sctx.lineWidth = radius * 0.22;
  sctx.lineCap = 'round';

  for (let i = 0; i < 3; i += 1) {
    sctx.beginPath();
    sctx.moveTo(-radius, 0);
    sctx.lineTo(radius, 0);
    sctx.stroke();

    const tickPos = radius * 0.56;
    const tickLen = radius * 0.28;
    sctx.beginPath();
    sctx.moveTo(tickPos, 0);
    sctx.lineTo(tickPos + tickLen * 0.7, -tickLen);
    sctx.moveTo(tickPos, 0);
    sctx.lineTo(tickPos + tickLen * 0.7, tickLen);
    sctx.moveTo(-tickPos, 0);
    sctx.lineTo(-tickPos - tickLen * 0.7, -tickLen);
    sctx.moveTo(-tickPos, 0);
    sctx.lineTo(-tickPos - tickLen * 0.7, tickLen);
    sctx.stroke();

    sctx.rotate(Math.PI / 3);
  }

  sctx.fillStyle = isDark ? 'rgba(255, 251, 235, 1)' : 'rgba(255, 255, 255, 0.95)';
  sctx.beginPath();
  sctx.arc(0, 0, radius * 0.26, 0, Math.PI * 2);
  sctx.fill();
  return c;
}

function createSnowflakeSprites(): SnowflakeSprites {
  return {
    darkDot: buildDotSprite(true),
    lightDot: buildDotSprite(false),
    darkCrystal: buildCrystalSprite(true),
    lightCrystal: buildCrystalSprite(false),
  };
}

/**
 * Full-viewport ambient gentle snowfall canvas.
 * Uses pre-rendered offscreen sprites for zero per-frame gradient/path allocations,
 * pauses automatically when the tab is hidden, caps DPR at 1.5, and honors reduced motion.
 */
export function WinterSnowfallCanvas({ theme, enabled }: WinterSnowfallCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const themeRef = useRef(theme);
  themeRef.current = theme;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || typeof window === 'undefined') return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    if (!enabled) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      canvas.dataset.snowActive = 'false';
      canvas.dataset.flakeCount = '0';
      return;
    }

    const sprites = createSnowflakeSprites();
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(1.5, window.devicePixelRatio || 1);
    let flakes: SnowflakeParticle[] = [];

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(1.5, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const targetCount = width < 640 ? 40 : 64;
      flakes = createSnowflakes(width, height, targetCount, 20261225);
      canvas.dataset.flakeCount = String(flakes.length);
    };

    resize();
    canvas.dataset.snowActive = 'true';

    const pointer = { x: width / 2, y: height / 2, active: false };
    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      pointer.active = true;
    };
    const handlePointerLeave = () => {
      pointer.active = false;
    };

    window.addEventListener('resize', resize, { passive: true });
    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    const renderFrame = (elapsedSeconds: number, dtSeconds: number, advance: boolean) => {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      const isDark = themeRef.current === 'dark';
      const dotSprite = isDark ? sprites.darkDot : sprites.lightDot;
      const crystalSprite = isDark ? sprites.darkCrystal : sprites.lightCrystal;

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        if (advance) {
          stepSnowflake(flake, dtSeconds, elapsedSeconds, width, height, pointer);
        }

        const twinkle = 0.84 + 0.16 * Math.sin(elapsedSeconds * 1.9 + flake.phase);
        const alpha = Math.min(0.95, flake.opacity * twinkle);
        ctx.globalAlpha = alpha;

        if (flake.kind === 'crystal') {
          const half = flake.radius / 0.84;
          const size = half * 2;
          const cos = Math.cos(flake.rotation) * dpr;
          const sin = Math.sin(flake.rotation) * dpr;
          ctx.setTransform(cos, sin, -sin, cos, flake.x * dpr, flake.y * dpr);
          ctx.drawImage(crystalSprite, -half, -half, size, size);
        } else {
          ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
          const half = flake.radius * 2.1;
          ctx.drawImage(dotSprite, flake.x - half, flake.y - half, half * 2, half * 2);
        }
      }
      ctx.globalAlpha = 1;
    };

    if (reducedMotion) {
      renderFrame(0, 0, false);
      return () => {
        window.removeEventListener('resize', resize);
        window.removeEventListener('pointermove', handlePointerMove);
        document.removeEventListener('mouseleave', handlePointerLeave);
      };
    }

    let rafId = 0;
    let running = true;
    let lastTime = performance.now();
    const startTime = lastTime;

    const tick = (now: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      const elapsed = (now - startTime) / 1000;
      lastTime = now;
      renderFrame(elapsed, dt, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        running = false;
        window.cancelAnimationFrame(rafId);
      } else if (!running) {
        running = true;
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      running = false;
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      document.removeEventListener('mouseleave', handlePointerLeave);
    };
  }, [enabled]);

  return (
    <canvas
      ref={canvasRef}
      data-testid="winter-snowfall-canvas"
      data-snow-active={enabled ? 'true' : 'false'}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 will-change-transform [transform:translateZ(0)]"
    />
  );
}
