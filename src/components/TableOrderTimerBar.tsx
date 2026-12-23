import {
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  CupSoda,
  FastForward,
  Flame,
  Gift,
  Pizza,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatPrice } from '../utils/menu';
import {
  COMPLIMENTARY_DRINK_OPTIONS,
  COMPLIMENTARY_PIZZA_OPTIONS,
  buildComplimentaryRewardClaim,
  evaluateTableTimerState,
  type TableComplimentaryReward,
  type TableOrderTimerSession,
} from '../utils/tableTimer';

interface TableOrderTimerBarProps {
  session: TableOrderTimerSession | null;
  onSimulateOverdue: () => void;
  onMarkServedOnTime: () => void;
  onClaimReward: (reward: TableComplimentaryReward) => void;
  onDismiss: () => void;
  onViewStatement: () => void;
}

function playRewardUnlockChime() {
  if (typeof window === 'undefined') return;
  const userActivation = (
    navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } }
  ).userActivation;
  if (userActivation && !userActivation.hasBeenActive) return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    const now = ctx.currentTime;
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + idx * 0.08);
      gain.gain.setValueAtTime(0.0001, now + idx * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.06, now + idx * 0.08 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.08 + 0.36);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + idx * 0.08 + 0.38);
    });
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore autoplay restriction
  }
}

export function TableOrderTimerBar({
  session,
  onSimulateOverdue,
  onMarkServedOnTime,
  onClaimReward,
  onDismiss,
  onViewStatement,
}: TableOrderTimerBarProps) {
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [expanded, setExpanded] = useState<boolean>(false);
  const [selectedPizzaId, setSelectedPizzaId] = useState<string>(
    COMPLIMENTARY_PIZZA_OPTIONS[0].id,
  );
  const [selectedDrinkIds, setSelectedDrinkIds] = useState<string[]>([
    COMPLIMENTARY_DRINK_OPTIONS[0].id,
    COMPLIMENTARY_DRINK_OPTIONS[1].id,
  ]);
  const [claimError, setClaimError] = useState<string | null>(null);
  const overdueAnnouncedOrderRef = useRef<string | null>(null);

  // Live 1-second tick while timer is running or counting overtime
  useEffect(() => {
    if (!session) return;
    setNowMs(Date.now());
    if (session.status === 'served_on_time' || session.status === 'claimed') {
      return;
    }
    const intervalId = window.setInterval(() => {
      setNowMs(Date.now());
    }, 500);
    return () => window.clearInterval(intervalId);
  }, [session]);

  const evaluation = session ? evaluateTableTimerState(session, nowMs) : null;
  const isOverdueUnclaimed =
    Boolean(session && evaluation?.isOverdue) &&
    session?.status !== 'claimed' &&
    session?.status !== 'served_on_time';

  // Auto-expand reward selector and play gentle chime the moment 10 minutes runs out
  useEffect(() => {
    if (!session || !isOverdueUnclaimed) return;
    if (overdueAnnouncedOrderRef.current !== session.orderId) {
      overdueAnnouncedOrderRef.current = session.orderId;
      setExpanded(true);
      playRewardUnlockChime();
    }
  }, [session, isOverdueUnclaimed]);

  if (!session || !evaluation) return null;

  const isClaimed = session.status === 'claimed' && Boolean(session.claimedReward);
  const isServedOnTime = session.status === 'served_on_time';

  const ringRadius = 15;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - evaluation.progressRatio);

  const selectedPizza =
    COMPLIMENTARY_PIZZA_OPTIONS.find((p) => p.id === selectedPizzaId) ??
    COMPLIMENTARY_PIZZA_OPTIONS[0];
  const selectedDrinks = COMPLIMENTARY_DRINK_OPTIONS.filter((d) =>
    selectedDrinkIds.includes(d.id),
  );
  const previewWorthNpr =
    selectedPizza.worthNpr + selectedDrinks.reduce((sum, d) => sum + d.worthNpr, 0);

  const toggleDrink = (drinkId: string) => {
    setClaimError(null);
    setSelectedDrinkIds((prev) => {
      if (prev.includes(drinkId)) {
        return prev.filter((id) => id !== drinkId);
      }
      if (prev.length >= 2) {
        return [prev[1], drinkId];
      }
      return [...prev, drinkId];
    });
  };

  const handleClaimSubmit = () => {
    const result = buildComplimentaryRewardClaim(selectedPizzaId, selectedDrinkIds);
    if (!result.valid || !result.reward) {
      setClaimError(result.error ?? 'Please choose a pizza and at least one drink.');
      return;
    }
    setClaimError(null);
    playRewardUnlockChime();
    onClaimReward(result.reward);
  };

  const activeStateAttr = isClaimed
    ? 'claimed'
    : isServedOnTime
      ? 'served_on_time'
      : isOverdueUnclaimed
        ? 'overdue'
        : 'running';

  return (
    <div
      data-testid="table-order-timer-bar"
      data-timer-state={activeStateAttr}
      data-timer-target-minutes={evaluation.targetMinutes}
      className="fixed top-[80px] left-1/2 -translate-x-1/2 z-[46] w-[calc(100vw-1.5rem)] max-w-md sm:max-w-lg pointer-events-none"
    >
      <div className="pointer-events-auto flex flex-col items-stretch">
        {/* Compact Top-Center Live Status Pill */}
        <div
          className={`rounded-2xl shadow-lg border transition-all duration-300 ${
            isOverdueUnclaimed
              ? 'bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#EA580C] text-white border-[#FDE68A]/50'
              : isClaimed || isServedOnTime
                ? 'bg-[#15803D] text-white border-[#86EFAC]/40'
                : 'bg-white dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] border-[#EA580C]/35 dark:border-[#FB923C]/35'
          }`}
        >
          <div className="flex items-center justify-between gap-2.5 px-3.5 py-2.5">
            <button
              type="button"
              data-testid="table-timer-toggle-btn"
              onClick={() => setExpanded((prev) => !prev)}
              aria-expanded={expanded}
              className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] rounded-xl"
            >
              {/* Circular Live Countdown Ring */}
              <div className="relative w-10 h-10 shrink-0 flex items-center justify-center">
                <svg
                  className="w-10 h-10 -rotate-90"
                  viewBox="0 0 36 36"
                  aria-hidden="true"
                >
                  <circle
                    cx="18"
                    cy="18"
                    r={ringRadius}
                    fill="none"
                    stroke={
                      isOverdueUnclaimed || isClaimed || isServedOnTime
                        ? 'rgba(255,255,255,0.28)'
                        : 'rgba(234,88,12,0.18)'
                    }
                    strokeWidth="3"
                  />
                  <circle
                    cx="18"
                    cy="18"
                    r={ringRadius}
                    fill="none"
                    stroke={
                      isOverdueUnclaimed
                        ? '#FDE68A'
                        : isClaimed || isServedOnTime
                          ? '#FFFFFF'
                          : evaluation.urgencyTone === 'warning'
                            ? '#D97706'
                            : '#EA580C'
                    }
                    strokeWidth="3"
                    strokeLinecap="round"
                    strokeDasharray={ringCircumference}
                    strokeDashoffset={isOverdueUnclaimed ? 0 : ringOffset}
                    className="transition-[stroke-dashoffset] duration-500 ease-linear"
                  />
                </svg>
                <span className="absolute inset-0 flex items-center justify-center">
                  {isOverdueUnclaimed ? (
                    <Pizza className="w-4 h-4 text-[#FEF3C7]" aria-hidden="true" />
                  ) : isClaimed || isServedOnTime ? (
                    <CheckCircle2 className="w-4 h-4 text-white" aria-hidden="true" />
                  ) : (
                    <Clock
                      className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C]"
                      aria-hidden="true"
                    />
                  )}
                </span>
              </div>

              {/* Status Text */}
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span
                    className={`text-xs font-bold tracking-tight ${
                      isOverdueUnclaimed || isClaimed || isServedOnTime
                        ? 'text-white'
                        : 'text-[#1C1917] dark:text-[#FAF8F5]'
                    }`}
                  >
                    Table {session.tableId}
                  </span>
                  <span
                    className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-md ${
                      isOverdueUnclaimed || isClaimed || isServedOnTime
                        ? 'bg-white/20 text-white'
                        : 'bg-[#EA580C]/12 text-[#EA580C] dark:bg-[#EA580C]/25 dark:text-[#FB923C]'
                    }`}
                  >
                    {isOverdueUnclaimed
                      ? `${evaluation.targetMinutes}m+ Exceeded · FREE Food!`
                      : isClaimed
                        ? 'FREE Pizza & Drinks Sent'
                        : isServedOnTime
                          ? 'Served On Time'
                          : `${evaluation.targetMinutes}-Min Table Guarantee`}
                  </span>
                </div>
                <p
                  className={`mt-0.5 text-[11px] truncate ${
                    isOverdueUnclaimed || isClaimed || isServedOnTime
                      ? 'text-white/90'
                      : 'text-[#64748B] dark:text-[#A8A29E]'
                  }`}
                >
                  {isClaimed && session.claimedReward
                    ? `${session.claimedReward.pizzaName} + ${session.claimedReward.drinkNames.length} free drink${session.claimedReward.drinkNames.length > 1 ? 's' : ''} (Rs. 0)`
                    : isServedOnTime
                      ? `Order #${session.orderId} arrived fresh within ${evaluation.targetMinutes} minutes!`
                      : evaluation.kitchenStageLabel}
                </p>
              </div>

              {/* Live Monospace Countdown Readout */}
              <div className="text-right shrink-0 flex items-center gap-1.5">
                {!isClaimed && !isServedOnTime && (
                  <span
                    data-testid="table-timer-countdown"
                    className={`font-mono text-sm sm:text-base font-extrabold tabular-nums ${
                      isOverdueUnclaimed
                        ? 'text-[#FEF3C7]'
                        : evaluation.urgencyTone === 'warning'
                          ? 'text-[#D97706] dark:text-[#FBBF24]'
                          : 'text-[#EA580C] dark:text-[#FB923C]'
                    }`}
                  >
                    {isOverdueUnclaimed
                      ? evaluation.formattedOvertime
                      : evaluation.formattedCountdown}
                  </span>
                )}
                {expanded ? (
                  <ChevronUp className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
                ) : (
                  <ChevronDown className="w-4 h-4 shrink-0 opacity-80" aria-hidden="true" />
                )}
              </div>
            </button>

            {(isClaimed || isServedOnTime) && (
              <button
                type="button"
                onClick={onDismiss}
                aria-label="Dismiss table timer notification"
                className="w-7 h-7 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center shrink-0 transition-colors cursor-pointer"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {/* Expanded Interactive Tracker / Free Pizza & Drinks Claim Card */}
        {expanded && (
          <div
            role="region"
            aria-label="Table 10-minute service guarantee tracker"
            data-testid="table-timer-expanded-card"
            className="mt-2 rounded-2xl bg-[#FAF8F5] dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/12 shadow-2xl overflow-hidden max-h-[calc(100vh-165px)] overflow-y-auto text-[#1E293B] dark:text-[#FAF8F5]"
          >
            {/* STATE 1: RUNNING COUNTDOWN (< TARGET MINUTES) */}
            {!isOverdueUnclaimed && !isClaimed && !isServedOnTime && (
              <div className="p-4 sm:p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] uppercase tracking-wider font-bold text-[#EA580C] dark:text-[#FB923C] flex items-center gap-1.5">
                      <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Live Hearth Table Timer · #{session.orderId}</span>
                    </p>
                    <h3 className="mt-1 font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      Table {session.tableId} · {evaluation.targetMinutes}-Minute Guarantee
                    </h3>
                  </div>
                  <div className="text-right">
                    <span className="font-mono text-2xl font-extrabold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                      {evaluation.formattedCountdown}
                    </span>
                    <p className="text-[10px] text-[#64748B] dark:text-[#A8A29E]">remaining</p>
                  </div>
                </div>

                {/* Progress Track */}
                <div className="space-y-1.5">
                  <div className="h-2 rounded-full bg-[#1E293B]/10 dark:bg-white/10 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#F59E0B] transition-all duration-500"
                      style={{ width: `${Math.max(4, Math.round(evaluation.progressRatio * 100))}%` }}
                    />
                  </div>
                  <div className="flex items-center justify-between text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                    <span>{evaluation.kitchenStageLabel}</span>
                    <span className="tabular-nums font-semibold">
                      Target: {evaluation.formattedTarget}
                    </span>
                  </div>
                </div>

                {/* Per-Dish Prep Time Breakdown */}
                {session.itemBreakdown && session.itemBreakdown.length > 0 && (
                  <div
                    data-testid="live-timer-dish-breakdown"
                    className="rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 p-3 space-y-1.5"
                  >
                    <p className="text-[11px] font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      Dish Prep Time Breakdown ({session.totalDishes ?? session.itemBreakdown.length}{' '}
                      {(session.totalDishes ?? session.itemBreakdown.length) === 1
                        ? 'item'
                        : 'items'}{' '}
                      = {evaluation.targetMinutes} min)
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {session.itemBreakdown.map((item) => (
                        <span
                          key={item.id}
                          className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                            item.isSlowCook
                              ? 'bg-[#EA580C]/12 text-[#C2410C] dark:bg-[#EA580C]/25 dark:text-[#FDBA74]'
                              : 'bg-[#FAF8F5] dark:bg-[#1C1917] text-[#475569] dark:text-[#D6D3D1] border border-[#1E293B]/10 dark:border-white/10'
                          }`}
                        >
                          <span>
                            {item.quantity}× {item.name}
                          </span>
                          <span>· {item.totalMinutes}m</span>
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Guarantee Explanation */}
                <div className="rounded-xl bg-white dark:bg-[#12100E] border border-[#EA580C]/25 p-3.5 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-xl bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                    <Gift className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <div className="text-xs leading-relaxed">
                    <p className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      Late Over {evaluation.targetMinutes} Minutes? Pizza &amp; Drinks Are On Us!
                    </p>
                    <p className="mt-0.5 text-[#64748B] dark:text-[#D6D3D1]">
                      If your order hasn&apos;t arrived at Table {session.tableId} when the timer
                      passes {evaluation.formattedTarget}, you instantly unlock a{' '}
                      <strong className="text-[#15803D] dark:text-[#4ADE80]">
                        FREE Wood-Fired Pizza + 2 FREE Chilled Drinks
                      </strong>
                      .
                    </p>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                  <button
                    type="button"
                    data-testid="table-food-arrived-btn"
                    onClick={onMarkServedOnTime}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#15803D] hover:bg-[#166534] text-white px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    <span>My Food Arrived On Time</span>
                  </button>

                  <button
                    type="button"
                    data-testid="simulate-table-delay-btn"
                    onClick={onSimulateOverdue}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EA580C]/40 bg-[#FFF7ED] dark:bg-[#261B13] hover:bg-[#EA580C] hover:text-white text-[#EA580C] dark:text-[#FB923C] px-3.5 py-2.5 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    <FastForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Test {evaluation.targetMinutes}m+ Delay</span>
                  </button>
                </div>
              </div>
            )}

            {/* STATE 2: OVERDUE (> TARGET MINUTES) — FREE PIZZA & DRINKS PICKER */}
            {isOverdueUnclaimed && (
              <div>
                <div className="px-4 sm:px-5 py-3.5 bg-gradient-to-r from-[#B91C1C] via-[#DC2626] to-[#EA580C] text-white flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#FEF3C7] flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>
                        {evaluation.targetMinutes}-Minute Guarantee Triggered (
                        {evaluation.formattedOvertime})
                      </span>
                    </p>
                    <h3 className="mt-0.5 font-[family-name:var(--font-display)] text-lg font-bold leading-snug">
                      Free Pizza &amp; Drinks Unlocked for Table {session.tableId}!
                    </h3>
                  </div>
                </div>

                <div className="p-4 sm:p-5 space-y-4">
                  <p className="text-xs text-[#64748B] dark:text-[#D6D3D1] leading-relaxed">
                    Sorry for the wait on Order <strong>#{session.orderId}</strong>! Because the
                    timer passed {evaluation.targetMinutes} minutes, choose your complimentary
                    wood-fired pizza and up to 2 chilled drinks below — completely{' '}
                    <strong>Rs. 0</strong>.
                  </p>

                  {/* Step 1: Pick Free Pizza */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-1.5">
                        <Pizza className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                        <span>1. Choose Your FREE Wood-Fired Pizza</span>
                      </p>
                      <span className="text-[11px] font-bold text-[#15803D] dark:text-[#4ADE80]">
                        Rs. 0 FREE
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {COMPLIMENTARY_PIZZA_OPTIONS.map((pizza) => {
                        const selected = selectedPizzaId === pizza.id;
                        return (
                          <button
                            key={pizza.id}
                            type="button"
                            data-testid={`free-pizza-option-${pizza.id}`}
                            onClick={() => {
                              setSelectedPizzaId(pizza.id);
                              setClaimError(null);
                            }}
                            aria-pressed={selected}
                            className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer flex items-center gap-3 ${
                              selected
                                ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/20 border-[#EA580C] shadow-xs'
                                : 'bg-white dark:bg-[#12100E] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]/50'
                            }`}
                          >
                            <img
                              src={pizza.image}
                              alt={pizza.name}
                              className="w-12 h-12 rounded-lg object-cover shrink-0 bg-[#1C1917]/10"
                            />
                            <div className="min-w-0 flex-1">
                              <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-tight">
                                {pizza.name}
                              </p>
                              <div className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums">
                                <span className="line-through text-[#64748B] dark:text-[#A8A29E]">
                                  {formatPrice(pizza.worthNpr)}
                                </span>
                                <span className="font-bold text-[#15803D] dark:text-[#4ADE80]">
                                  FREE
                                </span>
                              </div>
                            </div>
                            {selected && (
                              <span className="w-5 h-5 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                                <Check className="w-3 h-3" aria-hidden="true" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Step 2: Pick Free Drinks (up to 2) */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-1.5">
                        <CupSoda className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                        <span>2. Pick Your FREE Drinks (up to 2)</span>
                      </p>
                      <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A8A29E]">
                        {selectedDrinkIds.length}/2 selected
                      </span>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      {COMPLIMENTARY_DRINK_OPTIONS.map((drink) => {
                        const selected = selectedDrinkIds.includes(drink.id);
                        return (
                          <button
                            key={drink.id}
                            type="button"
                            data-testid={`free-drink-option-${drink.id}`}
                            onClick={() => toggleDrink(drink.id)}
                            aria-pressed={selected}
                            className={`rounded-xl px-3 py-2 text-left border transition-all cursor-pointer flex items-start justify-between gap-2 ${
                              selected
                                ? 'bg-[#15803D]/10 dark:bg-[#15803D]/20 border-[#15803D] dark:border-[#4ADE80]'
                                : 'bg-white dark:bg-[#12100E] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]/50'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-snug">
                                {drink.name}
                              </p>
                              <p className="mt-0.5 text-[10px] text-[#15803D] dark:text-[#4ADE80] font-semibold">
                                FREE · {drink.tag}
                              </p>
                            </div>
                            <span
                              className={`w-4 h-4 mt-0.5 rounded-full flex items-center justify-center shrink-0 border ${
                                selected
                                  ? 'bg-[#15803D] border-[#15803D] text-white'
                                  : 'border-[#64748B]/40'
                              }`}
                            >
                              {selected && <Check className="w-2.5 h-2.5" aria-hidden="true" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {claimError && (
                    <p
                      role="alert"
                      className="text-xs font-semibold text-[#DC2626] dark:text-[#F87171]"
                    >
                      {claimError}
                    </p>
                  )}

                  <button
                    type="button"
                    data-testid="claim-free-table-food-btn"
                    onClick={handleClaimSubmit}
                    className="btn-shine w-full rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white font-bold py-3 px-4 text-xs sm:text-sm shadow-md flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <Gift className="w-4 h-4" aria-hidden="true" />
                    <span>
                      Claim Free Pizza &amp; Drinks to Table {session.tableId} · Worth{' '}
                      {formatPrice(previewWorthNpr)} (Rs. 0)
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* STATE 3: COMPLIMENTARY REWARD CLAIMED TICKET */}
            {isClaimed && session.claimedReward && (
              <div
                data-testid="table-free-reward-ticket"
                className="p-4 sm:p-5 space-y-3.5"
              >
                <div className="rounded-xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/30 p-3.5 flex items-start gap-3">
                  <span className="w-9 h-9 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                    <Sparkles className="w-4.5 h-4.5" aria-hidden="true" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold text-[#15803D] dark:text-[#4ADE80]">
                      Complimentary Kitchen Ticket #{session.claimedReward.ticketId}
                    </p>
                    <h3 className="mt-0.5 font-[family-name:var(--font-display)] text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      Heading Free to Table {session.tableId} (Rs. 0)
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B] dark:text-[#D6D3D1]">
                      Because your table wait exceeded {evaluation.targetMinutes} minutes, our
                      chefs are rushing these complimentary treats worth{' '}
                      <strong>{formatPrice(session.claimedReward.worthNpr)}</strong> on the house!
                    </p>
                  </div>
                </div>

                <ul className="rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 divide-y divide-[#1E293B]/8 dark:divide-white/8 text-xs">
                  <li className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                      1× {session.claimedReward.pizzaName}
                    </span>
                    <span className="font-bold text-[#15803D] dark:text-[#4ADE80]">Rs. 0 FREE</span>
                  </li>
                  {session.claimedReward.drinkNames.map((drinkName) => (
                    <li
                      key={drinkName}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-2"
                    >
                      <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                        1× {drinkName}
                      </span>
                      <span className="font-bold text-[#15803D] dark:text-[#4ADE80]">
                        Rs. 0 FREE
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setExpanded(false);
                      onViewStatement();
                    }}
                    className="flex-1 rounded-xl border border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] hover:bg-[#EA580C] hover:text-white py-2 px-3 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    View in Statement
                  </button>
                  <button
                    type="button"
                    onClick={onDismiss}
                    className="flex-1 rounded-xl bg-[#1C1917] dark:bg-white text-white dark:text-[#1C1917] py-2 px-3 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer"
                  >
                    Close Ticket
                  </button>
                </div>
              </div>
            )}

            {/* STATE 4: SERVED ON TIME */}
            {isServedOnTime && (
              <div className="p-4 sm:p-5 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    Served On Time at Table {session.tableId}!
                  </p>
                  <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#D6D3D1]">
                    Enjoy your fresh wood-fired meal — marked delivered at {session.servedAt}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onDismiss}
                  className="rounded-xl bg-[#15803D] text-white px-3.5 py-2 text-xs font-semibold shrink-0 cursor-pointer"
                >
                  Done
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
