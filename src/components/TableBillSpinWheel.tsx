import { Dices, RotateCcw, Sparkles, UserCheck, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import {
  clampSpinPlayerCount,
  computeNextSpin,
  createDefaultSpinPlayers,
  resizeSpinPlayers,
  type SpinCharacterId,
  type SpinPlayer,
} from '../utils/tableSpinGame';

interface TableBillSpinWheelProps {
  defaultPlayerCount: number;
  tableLabel?: string;
  loggedInUserName?: string;
  billAmountLabel: string;
  onWinnerSelected?: (winner: SpinPlayer) => void;
  onApplyPayer?: (winner: SpinPlayer) => void;
}

const QUICK_PARTY_COUNTS = [2, 3, 4, 5, 6, 8] as const;

function polarToCartesian(cx: number, cy: number, radius: number, angleClockwiseFromTopDeg: number) {
  const rad = ((angleClockwiseFromTopDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad),
  };
}

function buildWedgePath(
  cx: number,
  cy: number,
  radius: number,
  startDeg: number,
  endDeg: number,
): string {
  const start = polarToCartesian(cx, cy, radius, endDeg);
  const end = polarToCartesian(cx, cy, radius, startDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${end.x.toFixed(2)} ${end.y.toFixed(2)} A ${radius} ${radius} 0 ${largeArc} 1 ${start.x.toFixed(2)} ${start.y.toFixed(2)} Z`;
}

function playWheelSound(kind: 'spin' | 'win') {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === 'spin') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, now);
      osc.frequency.exponentialRampToValueAtTime(620, now + 0.14);
      gain.gain.setValueAtTime(0.06, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    } else {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        const t = now + idx * 0.075;
        osc.frequency.setValueAtTime(freq, t);
        gain.gain.setValueAtTime(0.07, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.24);
      });
    }
    window.setTimeout(() => {
      ctx.close().catch(() => {});
    }, 600);
  } catch {
    // Audio playback is purely decorative
  }
}

export function CharacterAvatarSvg({
  characterId,
  color,
  accentColor,
  size = 44,
}: {
  characterId: SpinCharacterId;
  color: string;
  accentColor: string;
  size?: number;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 64 64"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      {/* Background medallion */}
      <circle cx="32" cy="32" r="30" fill={color} />
      <circle cx="32" cy="32" r="26" fill={accentColor} fillOpacity="0.22" />

      {/* Shoulders / collar */}
      <path d="M14 55 C16 44, 48 44, 50 55" fill="#1C1917" fillOpacity="0.82" />
      <path d="M25 46 L32 53 L39 46" fill={accentColor} />

      {/* Head */}
      <circle cx="32" cy="31" r="14" fill="#FDE6D0" />
      {/* Rosy cheeks */}
      <circle cx="24" cy="34" r="2.2" fill="#FB7185" fillOpacity="0.55" />
      <circle cx="40" cy="34" r="2.2" fill="#FB7185" fillOpacity="0.55" />

      {/* Eyes */}
      <circle cx="27" cy="30" r="2.1" fill="#1C1917" />
      <circle cx="37" cy="30" r="2.1" fill="#1C1917" />
      <circle cx="27.7" cy="29.3" r="0.7" fill="#FFFFFF" />
      <circle cx="37.7" cy="29.3" r="0.7" fill="#FFFFFF" />

      {/* Happy playful smile */}
      <path
        d="M27.5 36 Q32 40.5 36.5 36"
        stroke="#1C1917"
        strokeWidth="2"
        strokeLinecap="round"
      />

      {/* Distinct Character Headgear & Flair */}
      {characterId === 'momo-samurai' && (
        <>
          <path d="M18 25 C20 15, 44 15, 46 25" fill="#1C1917" />
          <rect x="17" y="21" width="30" height="4.5" rx="2" fill="#FFFFFF" />
          <circle cx="32" cy="23.2" r="2.2" fill="#EA580C" />
          <path d="M46 21 L53 17 L50 24 Z" fill="#FFFFFF" />
        </>
      )}

      {characterId === 'saffron-royal' && (
        <>
          <path d="M19 24 C20 17, 44 17, 45 24" fill="#451A03" />
          <path
            d="M21 20 L23 10 L28 16 L32 8 L36 16 L41 10 L43 20 Z"
            fill="#FACC15"
            stroke="#92400E"
            strokeWidth="1.4"
          />
          <circle cx="32" cy="16" r="1.8" fill="#DC2626" />
        </>
      )}

      {characterId === 'chili-ninja' && (
        <>
          <path d="M18 26 C18 14, 46 14, 46 26" fill="#18181B" />
          <rect x="18" y="21" width="28" height="4" rx="1.5" fill="#EF4444" />
          <path d="M21 35 Q32 38 43 35 L42 43 Q32 46 22 43 Z" fill="#18181B" fillOpacity="0.88" />
        </>
      )}

      {characterId === 'hearth-captain' && (
        <>
          <path d="M16 22 C18 12, 46 12, 48 22 Z" fill="#F8FAFC" stroke="#0F172A" strokeWidth="1.4" />
          <rect x="17" y="21" width="30" height="4" rx="2" fill="#0F172A" />
          <circle cx="32" cy="17" r="2.5" fill="#F59E0B" />
        </>
      )}

      {characterId === 'espresso-fox' && (
        <>
          <path d="M18 26 L16 11 L27 19 Z" fill="#EA580C" />
          <path d="M46 26 L48 11 L37 19 Z" fill="#EA580C" />
          <path d="M19 22 L18 14 L24 19 Z" fill="#FEF3C7" />
          <path d="M45 22 L46 14 L40 19 Z" fill="#FEF3C7" />
          <path d="M26 47 L32 50 L38 47 L38 52 L32 49 L26 52 Z" fill="#7C3AED" />
        </>
      )}

      {characterId === 'thakali-chief' && (
        <>
          {/* Nepali Dhaka Topi inspired geometric cap */}
          <path d="M19 23 L22 11 L43 13 L45 23 Z" fill="#15803D" />
          <path d="M21 17 L27 14 L32 18 L38 14 L43 18" stroke="#FACC15" strokeWidth="1.8" />
          <path d="M20 21 L44 21" stroke="#DC2626" strokeWidth="2.2" />
        </>
      )}

      {characterId === 'laphing-bandit' && (
        <>
          <path d="M18 24 C20 14, 44 14, 46 24" fill="#312E81" />
          <rect x="20" y="26.5" width="10" height="6" rx="2.5" fill="#1C1917" fillOpacity="0.85" />
          <rect x="34" y="26.5" width="10" height="6" rx="2.5" fill="#1C1917" fillOpacity="0.85" />
          <line x1="30" y1="29.5" x2="34" y2="29.5" stroke="#1C1917" strokeWidth="2" />
        </>
      )}

      {characterId === 'ember-bard' && (
        <>
          <path d="M17 24 C21 13, 45 14, 47 24 Z" fill="#1D4ED8" />
          <path d="M41 18 C46 10, 52 9, 54 11 C50 15, 47 18, 44 21 Z" fill="#FB923C" />
          <rect x="17" y="22" width="30" height="3" rx="1.5" fill="#FACC15" />
        </>
      )}
    </svg>
  );
}

export function TableBillSpinWheel({
  defaultPlayerCount,
  tableLabel,
  loggedInUserName,
  billAmountLabel,
  onWinnerSelected,
  onApplyPayer,
}: TableBillSpinWheelProps) {
  const safeInitialCount = clampSpinPlayerCount(defaultPlayerCount);
  const [playerCount, setPlayerCount] = useState<number>(safeInitialCount);
  const [players, setPlayers] = useState<SpinPlayer[]>(() =>
    createDefaultSpinPlayers(safeInitialCount, loggedInUserName),
  );
  const [rotationDeg, setRotationDeg] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(false);
  const [winner, setWinner] = useState<SpinPlayer | null>(null);
  const [appliedWinnerId, setAppliedWinnerId] = useState<string | null>(null);
  const spinTimerRef = useRef<number | null>(null);

  // Automatically resize players when the verified table's seat count changes
  useEffect(() => {
    const nextCount = clampSpinPlayerCount(defaultPlayerCount);
    setPlayerCount(nextCount);
    setPlayers((prev) => resizeSpinPlayers(prev, nextCount, loggedInUserName));
    setWinner(null);
    setAppliedWinnerId(null);
  }, [defaultPlayerCount, loggedInUserName]);

  useEffect(() => {
    return () => {
      if (spinTimerRef.current !== null) {
        window.clearTimeout(spinTimerRef.current);
      }
    };
  }, []);

  const handleCountChange = (nextCount: number) => {
    if (isSpinning) return;
    const clamped = clampSpinPlayerCount(nextCount);
    setPlayerCount(clamped);
    setPlayers((prev) => resizeSpinPlayers(prev, clamped, loggedInUserName));
    setWinner(null);
    setAppliedWinnerId(null);
  };

  const handleNameChange = (index: number, nextName: string) => {
    setPlayers((prev) =>
      prev.map((player, idx) =>
        idx === index ? { ...player, name: nextName } : player,
      ),
    );
  };

  const handleSpin = () => {
    if (isSpinning) return;

    const normalizedPlayers = players.map((p, idx) => ({
      ...p,
      name: p.name.trim() || `Guest ${idx + 1}`,
    }));
    setPlayers(normalizedPlayers);
    setWinner(null);
    setAppliedWinnerId(null);
    setIsSpinning(true);

    const outcome = computeNextSpin(rotationDeg, normalizedPlayers);
    setRotationDeg(outcome.nextRotationDeg);
    playWheelSound('spin');

    if (spinTimerRef.current !== null) {
      window.clearTimeout(spinTimerRef.current);
    }

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const spinDurationMs = prefersReduced ? 120 : 2200;

    spinTimerRef.current = window.setTimeout(() => {
      setIsSpinning(false);
      setWinner(outcome.winner);
      playWheelSound('win');
      onWinnerSelected?.(outcome.winner);
      spinTimerRef.current = null;
    }, spinDurationMs);
  };

  const handleApplyWinner = () => {
    if (!winner) return;
    setAppliedWinnerId(winner.id);
    onApplyPayer?.(winner);
  };

  const sliceAngle = 360 / players.length;

  return (
    <div
      data-testid="table-bill-spin-game"
      className="rounded-2xl bg-gradient-to-br from-[#FFF7ED] via-white to-[#FEF3C7]/45 dark:from-[#221A14] dark:via-[#1C1917] dark:to-[#1E1915] border border-[#EA580C]/30 p-4 space-y-4 shadow-xs"
    >
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0 shadow-xs">
            <Dices className="w-5 h-5" aria-hidden="true" />
          </span>
          <div>
            <p className="text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              Spin the Wheel — Who Pays? (Just for Fun)
            </p>
            <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">
              {tableLabel
                ? `${tableLabel} has ${playerCount} diners — enter names and spin to reveal the lucky payer!`
                : `Matched to ${playerCount} diners at your table — spin to pick tonight's treat hero!`}
            </p>
          </div>
        </div>

        {/* People Count Switcher */}
        <div className="flex items-center gap-1" aria-label="Number of people at the table">
          <Users className="w-3.5 h-3.5 text-[#EA580C] mr-0.5" aria-hidden="true" />
          {QUICK_PARTY_COUNTS.map((count) => {
            const active = playerCount === count;
            return (
              <button
                key={count}
                type="button"
                disabled={isSpinning}
                data-testid={`spin-count-${count}`}
                onClick={() => handleCountChange(count)}
                className={`w-7 h-7 rounded-lg text-xs font-bold border transition-colors cursor-pointer tabular-nums ${
                  active
                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                    : 'bg-white dark:bg-[#12100E] text-[#64748B] dark:text-[#A8A29E] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                }`}
              >
                {count}
              </button>
            );
          })}
        </div>
      </div>

      {/* Player Name Inputs (exact match to table headcount) */}
      <div>
        <p className="text-[11px] font-semibold text-[#64748B] dark:text-[#A8A29E] mb-2">
          {playerCount} Table Names &amp; Characters (Editable)
        </p>
        <div className="grid grid-cols-2 gap-2">
          {players.map((player, index) => (
            <div
              key={player.id}
              className="flex items-center gap-2 rounded-xl bg-white dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/12 px-2 py-1.5"
            >
              <CharacterAvatarSvg
                characterId={player.character.id}
                color={player.character.color}
                accentColor={player.character.accentColor}
                size={28}
              />
              <div className="min-w-0 flex-1">
                <label htmlFor={`spin-player-${index}`} className="sr-only">
                  Diner {index + 1} name
                </label>
                <input
                  id={`spin-player-${index}`}
                  data-testid={`spin-player-input-${index}`}
                  type="text"
                  maxLength={18}
                  disabled={isSpinning}
                  value={player.name}
                  onChange={(e) => handleNameChange(index, e.target.value)}
                  placeholder={`Diner ${index + 1}`}
                  className="w-full bg-transparent text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none truncate"
                />
                <p className="text-[10px] text-[#64748B] dark:text-[#A8A29E] truncate leading-tight">
                  {player.character.title}
                </p>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Interactive Spin Wheel Stage */}
      <div className="flex flex-col sm:flex-row items-center gap-5 pt-1">
        <div className="relative w-52 h-52 sm:w-56 sm:h-56 shrink-0 flex items-center justify-center">
          {/* Top 12-o'clock Pointer Needle */}
          <div
            className="absolute -top-2.5 left-1/2 -translate-x-1/2 z-20 drop-shadow-md pointer-events-none"
            aria-hidden="true"
          >
            <svg width="28" height="30" viewBox="0 0 28 30" fill="none">
              <path
                d="M14 29 L2 5 C1.5 3.5 2.5 2 4 2 L24 2 C25.5 2 26.5 3.5 26 5 L14 29 Z"
                fill="#1C1917"
                stroke="#FACC15"
                strokeWidth="2.5"
              />
              <circle cx="14" cy="9" r="3.2" fill="#FACC15" />
            </svg>
          </div>

          {/* Outer Warm Brass Rim & Rotating Wheel SVG */}
          <div className="w-full h-full rounded-full p-1.5 bg-gradient-to-br from-[#F59E0B] via-[#EA580C] to-[#9A3412] shadow-lg">
            <svg
              viewBox="0 0 240 240"
              data-testid="spin-wheel-svg"
              className="w-full h-full rounded-full bg-[#1C1917]"
              aria-label={`Spin wheel with ${players.length} diners`}
            >
              <g
                style={{
                  transform: `rotate(${rotationDeg}deg)`,
                  transformOrigin: '120px 120px',
                  transition: isSpinning
                    ? 'transform 2.2s cubic-bezier(0.14, 0.86, 0.22, 1)'
                    : 'none',
                }}
              >
                {players.map((player, index) => {
                  const startDeg = index * sliceAngle;
                  const endDeg = (index + 1) * sliceAngle;
                  const midDeg = startDeg + sliceAngle / 2;
                  const pathD = buildWedgePath(120, 120, 114, startDeg, endDeg);
                  const labelPos = polarToCartesian(120, 120, 74, midDeg);
                  const dotPos = polarToCartesian(120, 120, 106, midDeg);
                  const displayName =
                    player.name.trim().length > 10
                      ? `${player.name.trim().slice(0, 9)}…`
                      : player.name.trim() || `P${index + 1}`;

                  return (
                    <g key={player.id}>
                      <path
                        d={pathD}
                        fill={player.character.color}
                        stroke="#FFFBEB"
                        strokeWidth="2"
                      />
                      <circle cx={dotPos.x} cy={dotPos.y} r="3" fill="#FEF3C7" fillOpacity="0.85" />
                      <text
                        x={labelPos.x}
                        y={labelPos.y}
                        fill="#FFFFFF"
                        fontSize={players.length >= 7 ? '10.5' : '12'}
                        fontWeight="800"
                        textAnchor="middle"
                        dominantBaseline="middle"
                        transform={`rotate(${midDeg - 90}, ${labelPos.x.toFixed(1)}, ${labelPos.y.toFixed(1)})`}
                      >
                        {displayName}
                      </text>
                    </g>
                  );
                })}
              </g>

              {/* Center Hub Medallion */}
              <circle cx="120" cy="120" r="24" fill="#1C1917" stroke="#FACC15" strokeWidth="3.5" />
              <text
                x="120"
                y="121"
                fill="#FEF3C7"
                fontSize="10"
                fontWeight="800"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                SPIN
              </text>
            </svg>
          </div>
        </div>

        {/* Action & Character Reveal Side */}
        <div className="flex-1 w-full space-y-3">
          {winner ? (
            <div
              data-testid="spin-winner-card"
              className="rounded-2xl bg-white dark:bg-[#12100E] border-2 border-[#EA580C] p-3.5 shadow-md space-y-2.5"
            >
              <div className="flex items-center gap-3">
                <div className="relative">
                  <CharacterAvatarSvg
                    characterId={winner.character.id}
                    color={winner.character.color}
                    accentColor={winner.character.accentColor}
                    size={54}
                  />
                  <span
                    className="absolute -bottom-1 -right-1 w-5 h-5 rounded-full bg-[#FACC15] text-[#1C1917] flex items-center justify-center shadow-xs"
                    aria-hidden="true"
                  >
                    <Sparkles className="w-3 h-3" />
                  </span>
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] uppercase tracking-wider font-extrabold text-[#EA580C] dark:text-[#FB923C] truncate">
                    {winner.character.title} Selected!
                  </p>
                  <p
                    data-testid="spin-winner-name"
                    className="font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-tight truncate"
                  >
                    {winner.name} pays {billAmountLabel}!
                  </p>
                  <p className="text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80]">
                    Just for fun · {winner.character.badge}
                  </p>
                </div>
              </div>

              <p className="text-xs italic text-[#475569] dark:text-[#D6D3D1] leading-relaxed bg-[#FAF8F5] dark:bg-[#1C1917] rounded-xl px-3 py-2">
                &ldquo;{winner.character.quip}&rdquo;
              </p>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  data-testid="spin-wheel-btn"
                  onClick={handleSpin}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] hover:bg-[#EA580C] hover:text-white px-3 py-2 text-xs font-semibold transition-colors cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Spin Again</span>
                </button>
                {onApplyPayer && (
                  <button
                    type="button"
                    data-testid="apply-spin-payer-btn"
                    onClick={handleApplyWinner}
                    className={`flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                      appliedWinnerId === winner.id
                        ? 'bg-[#15803D] text-white'
                        : 'bg-[#1C1917] dark:bg-[#EA580C] hover:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {appliedWinnerId === winner.id ? 'Tagged on Receipt!' : 'Tag Payer on Receipt'}
                    </span>
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="rounded-2xl bg-white/80 dark:bg-[#12100E]/80 border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3 text-center sm:text-left">
              <p className="text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] leading-relaxed">
                {isSpinning
                  ? 'Spinning the hearth wheel... who is treating the table tonight?'
                  : `All ${playerCount} names are loaded on the wheel! Hit spin and watch a character pop out to cover ${billAmountLabel} (just for fun).`}
              </p>
              <button
                type="button"
                disabled={isSpinning}
                data-testid="spin-wheel-btn"
                onClick={handleSpin}
                className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#EA580C] to-[#D97706] hover:from-[#C2410C] hover:to-[#B45309] disabled:opacity-60 text-white font-bold py-2.5 px-5 text-xs sm:text-sm shadow-sm transition-all cursor-pointer"
              >
                <Dices className={`w-4 h-4 ${isSpinning ? 'animate-spin' : ''}`} aria-hidden="true" />
                <span>{isSpinning ? 'Spinning...' : 'Spin the Wheel!'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
