import { useEffect, useRef } from 'react';

interface MouseFocusLightProps {
  theme: 'light' | 'dark';
}

const LIGHT_RADIUS = 115; // 230px soft compact dim focus light

/**
 * Subtle, dim, compositor-accelerated ambient mouse focus spotlight.
 * Glides smoothly behind the mouse cursor with gentle inertia, pauses its rAF loop
 * when stationary, auto-hides on touch devices, and respects prefers-reduced-motion.
 */
export function MouseFocusLight({ theme }: MouseFocusLightProps) {
  const orbRef = useRef<HTMLDivElement | null>(null);
  const coreRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    let visible = false;
    let pressed = false;
    let targetX = window.innerWidth / 2;
    let targetY = window.innerHeight / 2;
    let currentX = targetX;
    let currentY = targetY;
    let rafId: number | null = null;

    const applyTransform = () => {
      const orb = orbRef.current;
      const core = coreRef.current;
      if (!orb) return;

      const scale = pressed ? 0.88 : 1;
      orb.style.transform = `translate3d(${(currentX - LIGHT_RADIUS).toFixed(1)}px, ${(currentY - LIGHT_RADIUS).toFixed(1)}px, 0) scale(${scale})`;
      orb.style.opacity = visible ? '1' : '0';
      orb.dataset.active = visible ? 'true' : 'false';
      orb.dataset.lightX = String(Math.round(currentX));
      orb.dataset.lightY = String(Math.round(currentY));

      if (core) {
        core.style.transform = `scale(${pressed ? 1.15 : 1})`;
      }
    };

    const step = () => {
      const dx = targetX - currentX;
      const dy = targetY - currentY;

      currentX += dx * 0.18;
      currentY += dy * 0.18;
      applyTransform();

      if (Math.hypot(dx, dy) > 0.45) {
        rafId = window.requestAnimationFrame(step);
      } else {
        currentX = targetX;
        currentY = targetY;
        applyTransform();
        rafId = null;
      }
    };

    const scheduleStep = () => {
      if (rafId === null) {
        rafId = window.requestAnimationFrame(step);
      }
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      targetX = event.clientX;
      targetY = event.clientY;

      if (!visible) {
        visible = true;
        currentX = targetX;
        currentY = targetY;
        applyTransform();
        return;
      }
      scheduleStep();
    };

    const handlePointerDown = (event: PointerEvent) => {
      if (event.pointerType === 'touch') return;
      pressed = true;
      applyTransform();
    };

    const handlePointerUp = () => {
      if (!pressed) return;
      pressed = false;
      applyTransform();
    };

    const handlePointerLeave = () => {
      visible = false;
      pressed = false;
      applyTransform();
    };

    window.addEventListener('pointermove', handlePointerMove, { passive: true });
    window.addEventListener('pointerdown', handlePointerDown, { passive: true });
    window.addEventListener('pointerup', handlePointerUp, { passive: true });
    document.addEventListener('mouseleave', handlePointerLeave);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      document.removeEventListener('mouseleave', handlePointerLeave);
      if (rafId !== null) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const isDark = theme === 'dark';

  const outerGradient = isDark
    ? 'radial-gradient(circle, rgba(251, 146, 60, 0.13) 0%, rgba(234, 88, 12, 0.055) 42%, rgba(234, 88, 12, 0.0) 72%)'
    : 'radial-gradient(circle, rgba(234, 88, 12, 0.095) 0%, rgba(251, 146, 60, 0.04) 44%, rgba(234, 88, 12, 0.0) 72%)';

  const coreGradient = isDark
    ? 'radial-gradient(circle, rgba(255, 247, 237, 0.22) 0%, rgba(253, 186, 116, 0.09) 48%, transparent 75%)'
    : 'radial-gradient(circle, rgba(234, 88, 12, 0.14) 0%, rgba(251, 146, 60, 0.05) 52%, transparent 76%)';

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-30 overflow-hidden"
    >
      <div
        ref={orbRef}
        data-testid="mouse-focus-light"
        data-active="false"
        style={{
          width: `${LIGHT_RADIUS * 2}px`,
          height: `${LIGHT_RADIUS * 2}px`,
          opacity: 0,
          background: outerGradient,
        }}
        className="fixed top-0 left-0 rounded-full will-change-transform transition-opacity duration-300 flex items-center justify-center"
      >
        <div
          ref={coreRef}
          style={{
            width: '56px',
            height: '56px',
            background: coreGradient,
          }}
          className="rounded-full transition-transform duration-150 ease-out"
        />
      </div>
    </div>
  );
}
