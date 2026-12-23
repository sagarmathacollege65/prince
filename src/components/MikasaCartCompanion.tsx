import { MessageCircleHeart, RotateCcw, Send, ShoppingBag, X } from 'lucide-react';
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import type { MenuItem } from '../data/restaurantData';
import { requestMikasaReply } from '../services/mikasaApi';
import { formatPrice, type TastingTray } from '../utils/menu';
import {
  clampBotPosition,
  computeChatPopoverPlacement,
  computeGrabAndThrowArcs,
  computeMikasa3DTilt,
  evaluateQuadraticBezier,
  getDefaultBotPosition,
  getThrowCatchLine,
  type Mikasa3DTilt,
  type MikasaChatMessage,
  type MikasaQuickAction,
  type Point2D,
} from '../utils/mikasaBot';
import { MikasaAvatar, MikasaPortraitBadge, type MikasaPose } from './MikasaAvatar';

const BOT_POSITION_STORAGE_KEY = 'saffron-hearth-mikasa-pos';
const BOT_SIZE_DESKTOP = { width: 96, height: 112 };
const BOT_SIZE_MOBILE = { width: 78, height: 92 };

export interface DishThrowEvent {
  id: number;
  dish: MenuItem;
  sourcePoint?: Point2D;
}

interface MikasaCartCompanionProps {
  menuItems: MenuItem[];
  tray: TastingTray;
  trayCount: number;
  traySubtotal: number;
  throwEvent: DishThrowEvent | null;
  onThrowLanded: (eventId: number, dish: MenuItem) => void;
  onAddDishFromBot: (dish: MenuItem, sourcePoint?: Point2D) => void;
  onOpenCart: () => void;
  onOpenTableBooking: () => void;
  onOpenCatering: () => void;
}

function getViewportSize() {
  if (typeof window === 'undefined') {
    return { width: 1440, height: 900 };
  }
  return { width: window.innerWidth, height: window.innerHeight };
}

function getBotDimensions(viewportWidth: number) {
  return viewportWidth < 640 ? BOT_SIZE_MOBILE : BOT_SIZE_DESKTOP;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

const INITIAL_MESSAGES: MikasaChatMessage[] = [
  {
    id: 'mikasa-welcome',
    sender: 'mikasa',
    text: "Hey—I'm Mikasa. Pull up a seat and stay awhile. Tell me what kind of mood you're in, ask for a riddle, or just chat—and if you add any dish to your cart, watch me catch it and launch it straight in!",
    timestamp: 'Just now',
    actions: [
      { label: 'Give me a riddle', type: 'chat-prompt', prompt: 'Give me a fun riddle' },
      { label: 'Match my mood to food', type: 'chat-prompt', prompt: "I'm tired and stressed today" },
    ],
  },
];

const QUICK_PROMPTS = [
  'Match my mood',
  'Tell me a joke',
  'Spicy picks',
  'Book a table',
];

export function MikasaCartCompanion({
  menuItems,
  tray,
  trayCount,
  traySubtotal,
  throwEvent,
  onThrowLanded,
  onAddDishFromBot,
  onOpenCart,
  onOpenTableBooking,
  onOpenCatering,
}: MikasaCartCompanionProps) {
  const [viewport, setViewport] = useState(getViewportSize);
  const botSize = useMemo(() => getBotDimensions(viewport.width), [viewport.width]);

  const [botPos, setBotPos] = useState<Point2D>(() => {
    const vp = getViewportSize();
    const size = getBotDimensions(vp.width);
    if (typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(BOT_POSITION_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw) as Point2D;
          if (typeof parsed?.x === 'number' && typeof parsed?.y === 'number') {
            return clampBotPosition(parsed, vp, size);
          }
        }
      } catch {
        // Fallback to default side seat
      }
    }
    return getDefaultBotPosition(vp, size);
  });

  const [hasCustomPos, setHasCustomPos] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    try {
      return Boolean(window.localStorage.getItem(BOT_POSITION_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const [pose, setPose] = useState<MikasaPose>('idle');
  const [facingLeft, setFacingLeft] = useState<boolean>(true);
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [tilt, setTilt] = useState<Mikasa3DTilt>({
    rotateX: 0,
    rotateY: 0,
    glareX: 50,
    glareY: 35,
  });
  const [chatOpen, setChatOpen] = useState<boolean>(false);
  const [speechBubble, setSpeechBubble] = useState<string | null>(null);
  const [messages, setMessages] = useState<MikasaChatMessage[]>(INITIAL_MESSAGES);
  const [chatInput, setChatInput] = useState<string>('');
  const [isReplying, setIsReplying] = useState<boolean>(false);
  const [flyingDish, setFlyingDish] = useState<MenuItem | null>(null);
  const [cartBounceKey, setCartBounceKey] = useState<number>(0);
  const [plusOneKey, setPlusOneKey] = useState<number>(0);

  const botElRef = useRef<HTMLDivElement | null>(null);
  const miniCartElRef = useRef<HTMLButtonElement | null>(null);
  const flyingDishElRef = useRef<HTMLDivElement | null>(null);
  const grappleLineRef = useRef<SVGLineElement | null>(null);
  const grappleSvgRef = useRef<SVGSVGElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const chatInputRef = useRef<HTMLInputElement | null>(null);

  const dragStateRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
    moved: boolean;
  } | null>(null);

  const throwQueueRef = useRef<DishThrowEvent[]>([]);
  const isAnimatingRef = useRef<boolean>(false);
  const lastHandledThrowIdRef = useRef<number>(0);
  const speechTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const trayCountRef = useRef(trayCount);
  trayCountRef.current = trayCount;

  const onThrowLandedRef = useRef(onThrowLanded);
  onThrowLandedRef.current = onThrowLanded;

  // Keep viewport + clamped Mikasa position synced on window resize
  useEffect(() => {
    const handleResize = () => {
      const nextVp = getViewportSize();
      const nextSize = getBotDimensions(nextVp.width);
      setViewport(nextVp);
      setBotPos((prev) =>
        hasCustomPos
          ? clampBotPosition(prev, nextVp, nextSize)
          : getDefaultBotPosition(nextVp, nextSize),
      );
    };

    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [hasCustomPos]);

  // Mouse-reactive 3D figurine tilt when cursor moves near Mikasa
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;

    const handleGlobalPointerMove = (event: PointerEvent) => {
      if (event.pointerType === 'touch' || isDragging) return;
      const center = {
        x: botPos.x + botSize.width / 2,
        y: botPos.y + botSize.height / 2,
      };
      setTilt(computeMikasa3DTilt({ x: event.clientX, y: event.clientY }, center));
    };

    const handleLeave = () => {
      setTilt({ rotateX: 0, rotateY: 0, glareX: 50, glareY: 35 });
    };

    window.addEventListener('pointermove', handleGlobalPointerMove, { passive: true });
    document.addEventListener('mouseleave', handleLeave);
    return () => {
      window.removeEventListener('pointermove', handleGlobalPointerMove);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, [botPos.x, botPos.y, botSize.width, botSize.height, isDragging]);

  // Auto-scroll chat feed when open or new messages arrive
  useEffect(() => {
    if (chatOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
    }
  }, [messages, chatOpen]);

  // Cleanup timers and animation frames on unmount
  useEffect(() => {
    return () => {
      if (speechTimerRef.current !== null) window.clearTimeout(speechTimerRef.current);
      if (celebrateTimerRef.current !== null) window.clearTimeout(celebrateTimerRef.current);
      if (rafRef.current !== null) window.cancelAnimationFrame(rafRef.current);
    };
  }, []);

  const showSpeech = useCallback((text: string, durationMs = 3000) => {
    if (speechTimerRef.current !== null) {
      window.clearTimeout(speechTimerRef.current);
    }
    setSpeechBubble(text);
    speechTimerRef.current = window.setTimeout(() => {
      setSpeechBubble(null);
      speechTimerRef.current = null;
    }, durationMs);
  }, []);

  const runNextThrow = useCallback(() => {
    if (isAnimatingRef.current) return;
    const nextEvent = throwQueueRef.current.shift();
    if (!nextEvent) return;

    isAnimatingRef.current = true;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    const finishLanding = () => {
      setFlyingDish(null);
      if (grappleSvgRef.current) {
        grappleSvgRef.current.style.opacity = '0';
      }
      setCartBounceKey((k) => k + 1);
      setPlusOneKey((k) => k + 1);
      setPose('celebrating');

      const catchLine = getThrowCatchLine(nextEvent.dish.name, trayCountRef.current + 1);
      showSpeech(catchLine, 3200);

      setMessages((prev) => [
        ...prev,
        {
          id: `mikasa-catch-${nextEvent.id}`,
          sender: 'mikasa',
          text: catchLine,
          timestamp: 'Just now',
          actions: [{ label: 'Open Small Cart', type: 'open-cart' }],
        },
      ]);

      onThrowLandedRef.current(nextEvent.id, nextEvent.dish);

      if (celebrateTimerRef.current !== null) {
        window.clearTimeout(celebrateTimerRef.current);
      }
      // Keep Mikasa's joyful happy emotion animation visibly glowing long enough to savor!
      celebrateTimerRef.current = window.setTimeout(() => {
        setPose('idle');
        isAnimatingRef.current = false;
        if (throwQueueRef.current.length > 0) {
          runNextThrow();
        }
      }, 1700);
    };

    if (prefersReducedMotion) {
      finishLanding();
      return;
    }

    const botRect = botElRef.current?.getBoundingClientRect();
    const cartRect = miniCartElRef.current?.getBoundingClientRect();

    const mikasaHands: Point2D = botRect
      ? { x: botRect.left + botRect.width * 0.5, y: botRect.top + botRect.height * 0.56 }
      : { x: viewport.width - 70, y: viewport.height - 170 };

    const cartTarget: Point2D = cartRect
      ? { x: cartRect.left + cartRect.width * 0.32, y: cartRect.top + cartRect.height * 0.42 }
      : { x: viewport.width - 68, y: viewport.height - 46 };

    const source: Point2D = nextEvent.sourcePoint ?? {
      x: Math.max(80, Math.min(viewport.width * 0.45, mikasaHands.x - 240)),
      y: Math.max(140, Math.min(viewport.height * 0.48, mikasaHands.y - 120)),
    };

    const { grabCurve, throwCurve } = computeGrabAndThrowArcs(source, mikasaHands, cartTarget);

    setFacingLeft(source.x < mikasaHands.x);
    setPose('grabbing');
    setFlyingDish(nextEvent.dish);
    showSpeech(`Grabbing ${nextEvent.dish.name.split(' ').slice(0, 2).join(' ')}!`, 1800);

    const GRAB_MS = 340;
    const HOLD_MS = 130;
    const THROW_MS = 560;
    const TOTAL_MS = GRAB_MS + HOLD_MS + THROW_MS;

    const startTime = performance.now();
    let switchedToThrow = false;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const orbEl = flyingDishElRef.current;
      const lineEl = grappleLineRef.current;
      const svgEl = grappleSvgRef.current;

      if (elapsed < GRAB_MS) {
        const progress = easeOutCubic(elapsed / GRAB_MS);
        const pt = evaluateQuadraticBezier(grabCurve, progress);
        const scale = 0.82 + 0.3 * progress;
        const rot = -18 + 26 * progress;

        if (orbEl) {
          orbEl.style.transform = `translate3d(${pt.x - 28}px, ${pt.y - 28}px, 0) scale(${scale.toFixed(3)}) rotate(${rot.toFixed(1)}deg)`;
          orbEl.style.opacity = '1';
        }
        if (lineEl && svgEl) {
          svgEl.style.opacity = '0.9';
          lineEl.setAttribute('x1', String(mikasaHands.x));
          lineEl.setAttribute('y1', String(mikasaHands.y));
          lineEl.setAttribute('x2', String(pt.x));
          lineEl.setAttribute('y2', String(pt.y));
        }
      } else if (elapsed < GRAB_MS + HOLD_MS) {
        const holdT = (elapsed - GRAB_MS) / HOLD_MS;
        const pulse = 1.1 + Math.sin(holdT * Math.PI) * 0.12;
        if (orbEl) {
          orbEl.style.transform = `translate3d(${mikasaHands.x - 28}px, ${mikasaHands.y - 30}px, 0) scale(${pulse.toFixed(3)}) rotate(8deg)`;
          orbEl.style.opacity = '1';
        }
        if (svgEl) {
          svgEl.style.opacity = '0';
        }
      } else if (elapsed < TOTAL_MS) {
        if (!switchedToThrow) {
          switchedToThrow = true;
          setFacingLeft(cartTarget.x < mikasaHands.x);
          setPose('throwing');
        }
        const rawThrowT = (elapsed - GRAB_MS - HOLD_MS) / THROW_MS;
        const progress = easeInOutQuad(rawThrowT);
        const pt = evaluateQuadraticBezier(throwCurve, progress);
        const scale = 1.15 - 0.56 * progress;
        const spin = 10 + 360 * progress;
        const opacity = rawThrowT > 0.88 ? Math.max(0.25, 1 - (rawThrowT - 0.88) / 0.14) : 1;

        if (orbEl) {
          orbEl.style.transform = `translate3d(${pt.x - 28}px, ${pt.y - 28}px, 0) scale(${scale.toFixed(3)}) rotate(${spin.toFixed(1)}deg)`;
          orbEl.style.opacity = opacity.toFixed(2);
        }
      } else {
        rafRef.current = null;
        finishLanding();
        return;
      }

      rafRef.current = window.requestAnimationFrame(tick);
    };

    rafRef.current = window.requestAnimationFrame(tick);
  }, [showSpeech, viewport.height, viewport.width]);

  // Enqueue new dish throw events triggered from menu cards, preview modal, or Mikasa's chat
  useEffect(() => {
    if (!throwEvent || throwEvent.id === lastHandledThrowIdRef.current) return;
    lastHandledThrowIdRef.current = throwEvent.id;
    throwQueueRef.current.push(throwEvent);
    runNextThrow();
  }, [throwEvent, runNextThrow]);

  // Pointer-based smooth mouse & touch dragging for Mikasa
  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 && event.pointerType === 'mouse') return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragStateRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startClientY: event.clientY,
      originX: botPos.x,
      originY: botPos.y,
      moved: false,
    };
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;

    const dx = event.clientX - state.startClientX;
    const dy = event.clientY - state.startClientY;

    if (!state.moved && Math.hypot(dx, dy) >= 6) {
      state.moved = true;
      setIsDragging(true);
      setPose('dragging');
    }

    if (state.moved) {
      const nextPos = clampBotPosition(
        { x: state.originX + dx, y: state.originY + dy },
        viewport,
        botSize,
      );
      if (Math.abs(dx) > 4) {
        setFacingLeft(dx < 0);
      }
      setBotPos(nextPos);
    }
  };

  const finishDrag = (event: ReactPointerEvent<HTMLDivElement>, cancelled = false) => {
    const state = dragStateRef.current;
    if (!state || state.pointerId !== event.pointerId) return;
    dragStateRef.current = null;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }

    if (state.moved) {
      setIsDragging(false);
      setPose('idle');
      setHasCustomPos(true);
      try {
        window.localStorage.setItem(BOT_POSITION_STORAGE_KEY, JSON.stringify(botPos));
      } catch {
        // Ignore storage quota errors
      }
      return;
    }

    if (!cancelled) {
      setChatOpen((open) => !open);
    }
  };

  const handleResetPosition = () => {
    const nextPos = getDefaultBotPosition(viewport, botSize);
    setBotPos(nextPos);
    setHasCustomPos(false);
    setFacingLeft(true);
    try {
      window.localStorage.removeItem(BOT_POSITION_STORAGE_KEY);
    } catch {
      // Ignore storage errors
    }
    showSpeech('Back at my side post.', 2200);
  };

  const sendUserMessage = async (rawText: string) => {
    const trimmed = rawText.trim();
    if (!trimmed || isReplying) return;

    const userMsg: MikasaChatMessage = {
      id: `user-${Date.now()}`,
      sender: 'user',
      text: trimmed,
      timestamp: 'Just now',
    };

    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setChatInput('');
    setIsReplying(true);

    try {
      // Plugs into src/services/mikasaApi.ts (VITE_MIKASA_API_URL) with clean local fallback
      const reply = await requestMikasaReply(trimmed, nextHistory, menuItems, tray);
      const botMsg: MikasaChatMessage = {
        id: `mikasa-${Date.now() + 1}`,
        sender: 'mikasa',
        text: reply.text,
        timestamp: 'Just now',
        actions: reply.actions,
      };
      setMessages((prev) => [...prev, botMsg]);
    } finally {
      setIsReplying(false);
    }
  };

  const handleChatSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendUserMessage(chatInput);
  };

  const handleQuickAction = (
    action: MikasaQuickAction,
    buttonEl?: HTMLButtonElement | null,
  ) => {
    if (action.type === 'open-cart') {
      setChatOpen(false);
      onOpenCart();
      return;
    }
    if (action.type === 'open-booking') {
      setChatOpen(false);
      onOpenTableBooking();
      return;
    }
    if (action.type === 'open-catering') {
      setChatOpen(false);
      onOpenCatering();
      return;
    }
    if (action.type === 'chat-prompt' && action.prompt) {
      void sendUserMessage(action.prompt);
      return;
    }
    if (action.type === 'add-dish' && action.dishId) {
      const dish = menuItems.find((item) => item.id === action.dishId);
      if (dish) {
        const rect = buttonEl?.getBoundingClientRect();
        const sourcePoint = rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : undefined;
        onAddDishFromBot(dish, sourcePoint);
      }
    }
  };

  const handleCommunicateWithMikasa = () => {
    setChatOpen(true);
    void sendUserMessage('Communicate with Mikasa');
    window.setTimeout(() => {
      chatInputRef.current?.focus();
    }, 80);
  };

  // Stacked mini thumbnails of items currently in the cart (up to 3)
  const cartPreviewDishes = useMemo(() => {
    return menuItems.filter((item) => (tray[item.id] ?? 0) > 0).slice(0, 3);
  }, [menuItems, tray]);

  const panelWidth = Math.min(368, Math.max(296, viewport.width - 24));
  const panelHeight = Math.min(445, Math.max(330, viewport.height - 140));
  const popoverPos = computeChatPopoverPlacement(botPos, botSize, viewport, panelWidth, panelHeight);

  const bubbleAlignRight = botPos.x + botSize.width / 2 > viewport.width * 0.55;

  return (
    <>
      {/* ODM Grapple Grab Line Overlay (visible during Grab phase) */}
      <svg
        ref={grappleSvgRef}
        aria-hidden="true"
        className="fixed inset-0 z-[64] w-full h-full pointer-events-none transition-opacity duration-150"
        style={{ opacity: 0 }}
      >
        <line
          ref={grappleLineRef}
          x1="0"
          y1="0"
          x2="0"
          y2="0"
          stroke="#EA580C"
          strokeWidth="2.5"
          strokeDasharray="6 4"
          strokeLinecap="round"
        />
      </svg>

      {/* Flying Food Orb Overlay (compositor-accelerated translate3d) */}
      {flyingDish && (
        <div
          ref={flyingDishElRef}
          data-testid="mikasa-flying-dish"
          aria-hidden="true"
          className="fixed top-0 left-0 z-[65] w-14 h-14 rounded-full pointer-events-none will-change-transform"
          style={{ opacity: 0 }}
        >
          <div className="w-full h-full rounded-full overflow-hidden border-[2.5px] border-[#EA580C] bg-[#1C1917] shadow-[0_10px_26px_rgba(234,88,12,0.65)] ring-4 ring-[#FB923C]/35">
            <img
              src={flyingDish.image}
              alt=""
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>
        </div>
      )}

      {/* Draggable Mikasa Ackerman Side Companion */}
      <div
        ref={botElRef}
        data-testid="mikasa-bot"
        data-pose={pose}
        data-pos-x={botPos.x}
        data-pos-y={botPos.y}
        data-tilt-x={tilt.rotateX}
        data-tilt-y={tilt.rotateY}
        role="button"
        tabIndex={0}
        aria-label={`Mikasa order assistant chatbot (${chatOpen ? 'close chat' : 'open chat'}). Drag with mouse to move.`}
        aria-expanded={chatOpen}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={(e) => finishDrag(e, false)}
        onPointerCancel={(e) => finishDrag(e, true)}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            setChatOpen((open) => !open);
          }
        }}
        style={{
          width: `${botSize.width}px`,
          height: `${botSize.height}px`,
          transform: `translate3d(${botPos.x}px, ${botPos.y}px, 0)`,
        }}
        className={`fixed top-0 left-0 z-50 group touch-none select-none outline-none focus-visible:ring-2 focus-visible:ring-[#EA580C] rounded-2xl ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
      >
        {/* Dynamic Speech Bubble (during grab/throw/catch) */}
        {speechBubble && !chatOpen && (
          <div
            role="status"
            aria-live="polite"
            data-testid="mikasa-speech-bubble"
            className={`absolute bottom-[calc(100%+6px)] ${
              bubbleAlignRight ? 'right-0' : 'left-0'
            } w-max max-w-[230px] rounded-2xl bg-white dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] border border-[#EA580C]/35 px-3 py-2 text-xs font-medium leading-snug shadow-lg pointer-events-none animate-toast-in`}
          >
            <span className="font-bold text-[#DC2626] dark:text-[#F87171]">Mikasa: </span>
            {speechBubble}
          </div>
        )}

        {/* Quiet Hover Hint when Idle */}
        {!speechBubble && !chatOpen && !isDragging && (
          <div
            aria-hidden="true"
            className={`absolute bottom-[calc(100%+4px)] ${
              bubbleAlignRight ? 'right-0' : 'left-0'
            } whitespace-nowrap rounded-xl bg-[#1C1917]/92 dark:bg-[#FAF8F5]/95 text-[#FAF8F5] dark:text-[#1C1917] px-2.5 py-1 text-[11px] font-semibold shadow-md opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity duration-200 pointer-events-none`}
          >
            Drag to move · Click to chat
          </div>
        )}

        {/* Animated 3D Mikasa Character SVG */}
        <MikasaAvatar
          pose={pose}
          facingLeft={facingLeft}
          tilt={tilt}
          className="w-full h-full pointer-events-none"
        />

        {/* Compact Nameplate on the Perch */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-1 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#1C1917]/90 dark:bg-[#292524]/95 border border-[#DC2626]/45 px-2 py-0.5 text-[10px] font-bold tracking-wide text-[#FAF8F5] shadow-sm"
        >
          Mikasa
        </div>
      </div>

      {/* Mikasa Interactive Chat Panel */}
      {chatOpen && (
        <section
          role="dialog"
          aria-label="Chat with Mikasa"
          data-testid="mikasa-chat-panel"
          style={{
            width: `${panelWidth}px`,
            height: `${panelHeight}px`,
            transform: `translate3d(${popoverPos.x}px, ${popoverPos.y}px, 0)`,
          }}
          className="fixed top-0 left-0 z-[55] rounded-2xl bg-[#FAF8F5] dark:bg-[#1C1917] border border-[#1E293B]/14 dark:border-white/15 shadow-2xl flex flex-col overflow-hidden"
        >
          {/* Chat Header */}
          <div className="px-4 py-3 bg-[#1C1917] dark:bg-[#141210] text-[#FAF8F5] border-b border-white/10 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <MikasaPortraitBadge className="w-9 h-9" />
              <div className="min-w-0">
                <h2 className="text-sm font-bold leading-tight truncate">Mikasa Ackerman</h2>
                <p className="text-[11px] text-[#FAF8F5]/70 truncate">
                  Order Scout · Drag me anywhere
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {hasCustomPos && (
                <button
                  type="button"
                  onClick={handleResetPosition}
                  aria-label="Reset Mikasa to default side position"
                  title="Snap Mikasa back to side"
                  className="w-8 h-8 rounded-lg text-[#FAF8F5]/75 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setChatOpen(false)}
                aria-label="Close Mikasa chat"
                className="w-8 h-8 rounded-lg text-[#FAF8F5]/75 hover:text-white hover:bg-white/10 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* Primary Action Row Inside Bot Interface: My Cart + Communicate with Mikasa side by side */}
          <div className="px-3 py-2 bg-white dark:bg-[#231F1D] border-b border-[#1E293B]/8 dark:border-white/10 space-y-2 shrink-0">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void sendUserMessage('My cart')}
                data-testid="bot-my-cart-btn"
                className="shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#FAF8F5] dark:bg-[#161412] border border-[#1E293B]/14 dark:border-white/14 hover:border-[#EA580C] px-3 py-1.5 text-[11px] font-semibold text-[#1C1917] dark:text-[#FAF8F5] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer whitespace-nowrap"
              >
                <ShoppingBag className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                <span>My Cart ({trayCount})</span>
              </button>

              <button
                type="button"
                onClick={handleCommunicateWithMikasa}
                data-testid="communicate-with-mikasa-btn"
                className="flex-1 min-w-0 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#DC2626] hover:bg-[#B91C1C] text-white px-3 py-1.5 text-[11px] font-semibold shadow-xs transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageCircleHeart className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>Communicate with Mikasa</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              {QUICK_PROMPTS.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void sendUserMessage(prompt)}
                  className="px-2.5 py-1 rounded-lg bg-[#FAF8F5] dark:bg-[#161412] border border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C] text-[11px] font-semibold text-[#1E293B] dark:text-[#E7E5E4] hover:text-[#EA580C] dark:hover:text-[#FB923C] whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          {/* Scrollable Message List */}
          <div
            data-testid="mikasa-chat-messages"
            className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3"
          >
            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                      isUser
                        ? 'bg-[#EA580C] text-white rounded-br-sm'
                        : 'bg-white dark:bg-[#25211E] text-[#1E293B] dark:text-[#FAF8F5] border border-[#1E293B]/8 dark:border-white/10 rounded-bl-sm'
                    }`}
                  >
                    <p>{msg.text}</p>

                    {!isUser && msg.actions && msg.actions.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {msg.actions.map((action) => (
                          <button
                            key={`${msg.id}-${action.label}`}
                            type="button"
                            onClick={(e) => handleQuickAction(action, e.currentTarget)}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#EA580C]"
                          >
                            {action.label}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            {isReplying && (
              <div className="flex items-start">
                <div className="rounded-2xl rounded-bl-sm bg-white dark:bg-[#25211E] border border-[#1E293B]/8 dark:border-white/10 px-3.5 py-2 text-xs text-[#64748B] dark:text-[#A8A29E]">
                  Mikasa is thinking…
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Message Input Form */}
          <form
            onSubmit={handleChatSubmit}
            className="p-2.5 bg-white dark:bg-[#161412] border-t border-[#1E293B]/10 dark:border-white/10 flex items-center gap-2 shrink-0"
          >
            <label htmlFor="mikasa-chat-input" className="sr-only">
              Ask Mikasa about the menu or your cart
            </label>
            <input
              ref={chatInputRef}
              id="mikasa-chat-input"
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Talk to Mikasa, share your mood, or ask about food..."
              className="flex-1 min-w-0 rounded-xl bg-[#FAF8F5] dark:bg-[#231F1D] border border-[#1E293B]/14 dark:border-white/14 px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B] dark:placeholder:text-[#A8A29E] focus:outline-none focus:border-[#EA580C]"
            />
            <button
              type="submit"
              aria-label="Send message to Mikasa"
              className="w-9 h-9 rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center shrink-0 transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              <Send className="w-4 h-4" aria-hidden="true" />
            </button>
          </form>
        </section>
      )}

      {/* Docked Small Cart + Communicate with Mikasa Side Button */}
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setChatOpen(true);
            window.setTimeout(() => chatInputRef.current?.focus(), 80);
          }}
          data-testid="dock-communicate-mikasa-btn"
          aria-label="Communicate with Mikasa"
          className="orange-orbit-card rounded-2xl bg-white dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] border border-[#DC2626]/30 dark:border-[#DC2626]/45 shadow-lg px-3 py-2.5 flex items-center gap-2 cursor-pointer hover:bg-[#FAF8F5] dark:hover:bg-[#25211E] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
        >
          <MessageCircleHeart className="w-4 h-4 text-[#DC2626] dark:text-[#F87171] shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline text-xs font-semibold whitespace-nowrap">
            Communicate with Mikasa
          </span>
          <span className="sm:hidden text-xs font-semibold whitespace-nowrap">
            Talk
          </span>
        </button>

        <button
          ref={miniCartElRef}
          key={`cart-bounce-${cartBounceKey}`}
          type="button"
          onClick={onOpenCart}
          data-testid="small-cart-dock"
          aria-label={
            trayCount > 0
              ? `Open small cart with ${trayCount} ${trayCount === 1 ? 'item' : 'items'}, subtotal ${formatPrice(traySubtotal)}`
              : 'Open small cart (empty)'
          }
          className={`orange-orbit-card rounded-2xl bg-[#1C1917] dark:bg-[#24201D] text-[#FAF8F5] border border-white/14 shadow-xl px-3.5 py-2.5 flex items-center gap-3 cursor-pointer hover:bg-[#292524] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
            cartBounceKey > 0 ? 'mini-cart-bounce' : ''
          }`}
        >
          {/* Floating +1 Spark on Catch */}
          {plusOneKey > 0 && (
            <span
              key={`plus-${plusOneKey}`}
              aria-hidden="true"
              className="cart-plus-pop pointer-events-none absolute -top-3 left-6 rounded-full bg-[#EA580C] text-white text-xs font-extrabold px-2 py-0.5 shadow-md"
            >
              +1
            </span>
          )}

          {/* Custom Animated Small Cart Icon */}
          <div className="relative w-10 h-10 rounded-xl bg-[#EA580C]/18 border border-[#EA580C]/40 flex items-center justify-center shrink-0">
            <svg
              viewBox="0 0 32 32"
              fill="none"
              className="w-6 h-6"
              aria-hidden="true"
            >
              <path
                d="M4 7.5H7.8L10.4 19.5C10.6 20.5 11.5 21.2 12.5 21.2H23.2C24.2 21.2 25 20.5 25.3 19.6L27.2 12.2H9.2"
                stroke="#FAF8F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M11.6 15.5H25.5"
                stroke="#FB923C"
                strokeWidth="1.6"
                strokeLinecap="round"
              />
              <circle cx="13" cy="25.2" r="2" fill="#EA580C" />
              <circle cx="22.8" cy="25.2" r="2" fill="#EA580C" />
            </svg>

            <span
              data-testid="small-cart-count"
              className="absolute -top-1.5 -right-1.5 min-w-[20px] h-5 px-1 rounded-full bg-[#EA580C] text-white text-[11px] font-bold flex items-center justify-center tabular-nums shadow-sm"
            >
              {trayCount}
            </span>
          </div>

          {/* Cart Summary & Mini Peeking Dish Thumbnails */}
          <div className="text-left leading-tight">
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-[#FAF8F5] whitespace-nowrap">
                Small Cart
              </span>
              {cartPreviewDishes.length > 0 && (
                <div className="flex items-center -space-x-1.5" aria-hidden="true">
                  {cartPreviewDishes.map((dish) => (
                    <img
                      key={dish.id}
                      src={dish.image}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-4.5 h-4.5 rounded-full object-cover border border-[#1C1917]"
                    />
                  ))}
                </div>
              )}
            </div>
            <p className="mt-0.5 text-[11px] text-[#FAF8F5]/75 tabular-nums whitespace-nowrap">
              {trayCount > 0 ? formatPrice(traySubtotal) : 'Ready for throws'}
            </p>
          </div>
        </button>
      </div>
    </>
  );
}
