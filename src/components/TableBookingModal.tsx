import {
  ArrowLeft,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Dices,
  Eye,
  Flame,
  KeyRound,
  Lock,
  MapPin,
  Music,
  QrCode,
  ReceiptText,
  Send,
  ShieldCheck,
  Sparkles,
  Ticket,
  Trees,
  Users,
  Waves,
  Wine,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  convertNprToUsd,
  formatPayableCurrency,
  formatUsd,
  type PaymentCurrency,
} from '../utils/currency';
import { formatPrice } from '../utils/menu';
import { PaymentCurrencyConverter, useLiveExchangeRate } from './PaymentCurrencyConverter';
import { TableBillSpinWheel } from './TableBillSpinWheel';
import {
  BOOKING_DURATION_OPTIONS,
  FLOOR_TABLES,
  NO_SHOW_GRACE_HOURS,
  NO_SHOW_GRACE_MS,
  OCCASION_OPTIONS,
  RESERVATION_TIME_SLOTS,
  VENUE_ZONES,
  buildTableQrToken,
  buildUpcomingDatePresets,
  computeAutoReleaseTimeLabel,
  computeTableBookingTotal,
  generateBookingId,
  getBookedTablesForSlot,
  getReservationPaymentLabel,
  getSelectedSeatCapacity,
  getTableById,
  getZoneMeta,
  getZonesForTableIds,
  normalizeCustomTimeInput,
  parseBookingStartMs,
  toggleTableSelection,
  validateReservationInput,
  validateReservationPaymentInput,
  type BookingDurationOption,
  type DiningZone,
  type FloorTable,
  type ReservationPaymentMethodId,
  type ReservationPaymentValidationErrors,
  type ReservationValidationErrors,
  type TableReservationRecord,
  type VenueZoneMeta,
} from '../utils/reservations';

interface TableBookingModalProps {
  isOpen: boolean;
  user: { name: string; email: string } | null;
  reservations: TableReservationRecord[];
  onClose: () => void;
  onConfirmReservation: (record: TableReservationRecord) => void;
  onViewStatement?: () => void;
}

const PARTY_SIZES = [2, 4, 6, 8] as const;

function ZoneIcon({ zone, className = 'w-4 h-4' }: { zone: DiningZone; className?: string }) {
  switch (zone) {
    case 'bar':
      return <Wine className={className} aria-hidden="true" />;
    case 'garden':
      return <Trees className={className} aria-hidden="true" />;
    case 'pool':
      return <Waves className={className} aria-hidden="true" />;
    case 'stage':
      return <Music className={className} aria-hidden="true" />;
    case 'hearth':
      return <Flame className={className} aria-hidden="true" />;
  }
}

function TableSeatGraphic({
  table,
  isSelected,
  isBooked,
}: {
  table: FloorTable;
  isSelected: boolean;
  isBooked: boolean;
}) {
  const topDots = Math.ceil(table.seats / 2);
  const bottomDots = Math.floor(table.seats / 2);

  const dotClass = isBooked
    ? 'bg-[#94A3B8]/40 dark:bg-white/15'
    : isSelected
      ? 'bg-white/90'
      : 'bg-[#EA580C]/55 dark:bg-[#FB923C]/65';

  return (
    <div className="flex flex-col items-center gap-1" aria-hidden="true">
      <div className="flex items-center gap-1">
        {Array.from({ length: topDots }).map((_, i) => (
          <span key={`t-${i}`} className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
        ))}
      </div>
      <div
        className={`min-w-[46px] px-2 py-1 rounded-lg text-xs font-extrabold tracking-tight flex items-center justify-center gap-1 border ${
          isBooked
            ? 'bg-[#E2E8F0]/70 dark:bg-white/8 border-[#CBD5E1] dark:border-white/10 text-[#94A3B8] dark:text-[#78716C]'
            : isSelected
              ? 'bg-white/20 border-white/40 text-white'
              : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/15 dark:border-white/15 text-[#1C1917] dark:text-[#FAF8F5]'
        }`}
      >
        <span>{table.label}</span>
        {isBooked && <Lock className="w-2.5 h-2.5" />}
        {isSelected && <Check className="w-3 h-3" />}
      </div>
      <div className="flex items-center gap-1">
        {Array.from({ length: bottomDots }).map((_, i) => (
          <span key={`b-${i}`} className={`w-1.5 h-1.5 rounded-full ${dotClass}`} />
        ))}
      </div>
    </div>
  );
}

export function TableBookingModal({
  isOpen,
  user,
  reservations,
  onClose,
  onConfirmReservation,
  onViewStatement,
}: TableBookingModalProps) {
  const datePresets = useMemo(() => buildUpcomingDatePresets(), [isOpen]);
  const [step, setStep] = useState<'select' | 'payment'>('select');
  const [dateKey, setDateKey] = useState<string>(() => buildUpcomingDatePresets()[0].key);
  const [timeSlot, setTimeSlot] = useState<string>('7:30 PM');
  const [customTimeInput, setCustomTimeInput] = useState<string>('');
  const [customTimeError, setCustomTimeError] = useState<string | null>(null);
  const [durationId, setDurationId] = useState<BookingDurationOption['id']>('90m');
  const [partySize, setPartySize] = useState<number>(4);
  const [activeZoneFilter, setActiveZoneFilter] = useState<'all' | DiningZone>('all');
  const [previewZone, setPreviewZone] = useState<DiningZone>('pool');
  const [focusedTableId, setFocusedTableId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [selectedTableIds, setSelectedTableIds] = useState<string[]>([]);
  const [occasion, setOccasion] = useState<string>(OCCASION_OPTIONS[0]);
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [specialNote, setSpecialNote] = useState('');
  const [errors, setErrors] = useState<ReservationValidationErrors>({});

  // Payment step state
  const [paymentMethod, setPaymentMethod] = useState<ReservationPaymentMethodId>('esewa');
  const [payCurrency, setPayCurrency] = useState<PaymentCurrency>('NPR');
  const [showBookingSpinGame, setShowBookingSpinGame] = useState<boolean>(false);
  const [funPayerName, setFunPayerName] = useState<string | undefined>(undefined);
  const [funPayerCharacter, setFunPayerCharacter] = useState<string | undefined>(undefined);
  const [walletNumber, setWalletNumber] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [paymentErrors, setPaymentErrors] = useState<ReservationPaymentValidationErrors>({});

  const [confirmedTicket, setConfirmedTicket] = useState<TableReservationRecord | null>(null);
  const { rateInfo, isRefreshing, refreshRate } = useLiveExchangeRate(isOpen && step === 'payment');

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setPaymentErrors({});
    if (user?.name && !guestName) {
      setGuestName(user.name);
    }
    if (user?.name && !cardholderName) {
      setCardholderName(user.name);
    }
  }, [isOpen, user?.name]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        handleCloseModal();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const bookedSet = useMemo(
    () => getBookedTablesForSlot(dateKey, timeSlot, reservations),
    [dateKey, timeSlot, reservations],
  );

  // Drop any selected tables that become occupied when switching date or time slot
  useEffect(() => {
    setSelectedTableIds((prev) => prev.filter((id) => !bookedSet.has(id)));
  }, [bookedSet]);

  if (!isOpen) return null;

  const selectedSeats = getSelectedSeatCapacity(selectedTableIds);
  const pricing = computeTableBookingTotal(selectedTableIds, durationId);
  const activeDuration =
    BOOKING_DURATION_OPTIONS.find((opt) => opt.id === durationId) ?? BOOKING_DURATION_OPTIONS[0];
  const activeDatePreset =
    datePresets.find((d) => d.key === dateKey) ?? datePresets[0];
  const autoReleasePreviewLabel = computeAutoReleaseTimeLabel(timeSlot);

  const focusedTable = focusedTableId ? getTableById(focusedTableId) : undefined;
  const activePreviewMeta: VenueZoneMeta = focusedTable
    ? getZoneMeta(focusedTable.zone)
    : getZoneMeta(previewZone);

  const selectedZones = getZonesForTableIds(selectedTableIds);
  const visibleZones =
    activeZoneFilter === 'all'
      ? VENUE_ZONES
      : VENUE_ZONES.filter((zone) => zone.id === activeZoneFilter);

  const handleCloseModal = () => {
    setConfirmedTicket(null);
    setStep('select');
    setPayCurrency('NPR');
    setPaymentErrors({});
    onClose();
  };

  const handleSelectZoneTab = (zone: 'all' | DiningZone) => {
    setActiveZoneFilter(zone);
    if (zone !== 'all') {
      setPreviewZone(zone);
      setFocusedTableId(null);
    }
  };

  const handleToggleTable = (table: FloorTable) => {
    setPreviewZone(table.zone);
    setFocusedTableId(table.id);
    setSelectedTableIds((prev) => toggleTableSelection(prev, table.id, bookedSet));
    if (errors.tables) {
      setErrors((prev) => ({ ...prev, tables: undefined }));
    }
  };

  const handleProceedToPayment = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateReservationInput({
      selectedTableIds,
      timeSlot,
      guestName,
      guestPhone,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    setErrors({});
    setPaymentErrors({});
    if (!walletNumber && guestPhone.replace(/\D/g, '').length === 10) {
      setWalletNumber(guestPhone.replace(/\D/g, ''));
    }
    if (!cardholderName && guestName.trim()) {
      setCardholderName(guestName.trim());
    }
    setStep('payment');
  };

  const handlePayAndSendRequest = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const payCheck = validateReservationPaymentInput({
      paymentMethod,
      walletNumber,
      cardholderName,
      cardLast4,
    });

    if (!payCheck.valid) {
      setPaymentErrors(payCheck.errors);
      return;
    }

    const bookedZones = getZonesForTableIds(selectedTableIds);
    const primaryZone = bookedZones[0]?.id ?? previewZone;
    const tablePins: Record<string, string> = {};
    for (const id of selectedTableIds) {
      const t = getTableById(id);
      if (t) {
        tablePins[t.id] = t.pinCode;
      }
    }

    const convertedUsdTotal = convertNprToUsd(pricing.total, rateInfo.nprPerUsd);
    const bookedForMs = parseBookingStartMs(dateKey, timeSlot) ?? undefined;
    const autoReleaseAtMs = bookedForMs !== undefined ? bookedForMs + NO_SHOW_GRACE_MS : undefined;

    const record: TableReservationRecord = {
      bookingId: generateBookingId(),
      dateKey,
      dateLabel: `${activeDatePreset.label} (${activeDatePreset.sub})`,
      timeSlot,
      durationLabel: activeDuration.label,
      tableIds: [...selectedTableIds],
      totalSeats: selectedSeats,
      partySize,
      occasion,
      guestName: guestName.trim(),
      guestPhone: guestPhone.trim(),
      specialNote: specialNote.trim(),
      createdAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      primaryZone,
      zoneNames: bookedZones.map((z) => z.name),
      bookingFee: pricing.total,
      paymentMethod,
      paymentLabel: getReservationPaymentLabel(paymentMethod),
      paidCurrency: payCurrency,
      exchangeRateNprPerUsd: payCurrency === 'USD' ? rateInfo.nprPerUsd : undefined,
      paidUsdTotal: payCurrency === 'USD' ? convertedUsdTotal : undefined,
      funPayerName,
      funPayerCharacter,
      requestStatus: 'request_sent',
      bookedForMs,
      autoReleaseAtMs,
      tablePins,
    };

    setConfirmedTicket(record);
    setStep('select');
    setPayCurrency('NPR');
    setShowBookingSpinGame(false);
    setFunPayerName(undefined);
    setFunPayerCharacter(undefined);
    setSelectedTableIds([]);
    setFocusedTableId(null);
    setSpecialNote('');
    setErrors({});
    setPaymentErrors({});
    onConfirmReservation(record);
  };

  const renderTableButton = (table: FloorTable) => {
    const isBooked = bookedSet.has(table.id);
    const isSelected = selectedTableIds.includes(table.id);
    const isPreviewing = focusedTableId === table.id;

    return (
      <button
        key={table.id}
        type="button"
        disabled={isBooked}
        aria-pressed={isSelected}
        data-testid={`floor-table-${table.id}`}
        aria-label={`Table ${table.label}, ${getZoneMeta(table.zone).name}, ${table.seats} seats, ${formatPrice(table.price)}, ${table.feature}, ${
          isBooked ? 'Reserved' : isSelected ? 'Selected' : 'Available'
        }`}
        onMouseEnter={() => {
          setPreviewZone(table.zone);
          setFocusedTableId(table.id);
        }}
        onFocus={() => {
          setPreviewZone(table.zone);
          setFocusedTableId(table.id);
        }}
        onClick={() => handleToggleTable(table)}
        className={`relative rounded-xl p-2.5 border transition-all duration-200 flex flex-col items-center justify-center gap-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
          isBooked
            ? 'bg-[#E2E8F0]/45 dark:bg-white/[0.04] border-[#CBD5E1]/70 dark:border-white/10 cursor-not-allowed opacity-65'
            : isSelected
              ? 'bg-[#EA580C] border-[#EA580C] text-white shadow-md scale-[1.03] cursor-pointer'
              : isPreviewing
                ? 'bg-[#EA580C]/[0.07] dark:bg-[#EA580C]/15 border-[#EA580C] -translate-y-0.5 shadow-sm cursor-pointer'
                : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C] hover:-translate-y-0.5 hover:shadow-sm cursor-pointer'
        }`}
      >
        <TableSeatGraphic table={table} isSelected={isSelected} isBooked={isBooked} />
        <div className="flex items-center gap-1 text-[11px] font-semibold tabular-nums">
          {isBooked ? (
            <span className="text-[#94A3B8] dark:text-[#78716C]">Booked</span>
          ) : (
            <>
              <span className={isSelected ? 'text-white/90' : 'text-[#64748B] dark:text-[#A8A29E]'}>
                {table.seats}p
              </span>
              <span className={isSelected ? 'text-white/60' : 'text-[#64748B]/60'}>·</span>
              <span
                className={
                  isSelected
                    ? 'text-white font-bold'
                    : 'text-[#EA580C] dark:text-[#FB923C] font-bold'
                }
              >
                {formatPrice(table.price)}
              </span>
            </>
          )}
        </div>
      </button>
    );
  };

  const confirmedZoneMeta = confirmedTicket
    ? getZoneMeta(
        confirmedTicket.primaryZone ??
          getZonesForTableIds(confirmedTicket.tableIds)[0]?.id ??
          'pool',
      )
    : null;

  const primarySelectedZoneMeta = selectedZones[0] ?? activePreviewMeta;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/75"
      onClick={handleCloseModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="table-booking-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-6xl max-h-[93vh] rounded-3xl bg-[#FAF8F5] dark:bg-[#171412] text-[#1E293B] dark:text-[#FAF8F5] shadow-2xl border border-[#1E293B]/12 dark:border-white/12 flex flex-col overflow-hidden"
      >
        {/* Top Modal Header */}
        <div className="px-5 sm:px-7 py-4 bg-white dark:bg-[#1C1917] border-b border-[#1E293B]/10 dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
              {confirmedTicket ? (
                <Send className="w-5 h-5 text-[#15803D] dark:text-[#4ADE80]" aria-hidden="true" />
              ) : (
                <Ticket className="w-5 h-5" aria-hidden="true" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="table-booking-title"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate"
              >
                {confirmedTicket
                  ? 'Booking Request Sent!'
                  : step === 'payment'
                    ? 'Complete Payment to Send Booking Request'
                    : 'Choose Your Exact Area, Table & Time'}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                {confirmedTicket
                  ? `Request #${confirmedTicket.bookingId} · Deposit paid via ${confirmedTicket.paymentLabel}`
                  : step === 'payment'
                    ? 'Step 2 of 2 · Pay your table deposit to submit your reservation request to our host desk'
                    : 'Step 1 of 2 · Table prices vary by area & seating capacity—select your time and table first.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close table booking map"
            className="w-9 h-9 rounded-full text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] hover:bg-[#1E293B]/6 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 3. REQUEST SENT Confirmation Pass with Paid Status & Table PIN/QR */}
        {confirmedTicket && confirmedZoneMeta ? (
          <div
            data-testid="reservation-ticket-pass"
            className="flex-1 overflow-y-auto p-6 sm:p-8 flex flex-col items-center justify-center"
          >
            <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/12 shadow-lg overflow-hidden">
              {/* Booked Area Visual Banner */}
              <div className="relative h-44 sm:h-48 w-full bg-[#1C1917] overflow-hidden">
                {!failedImages[confirmedZoneMeta.id] ? (
                  <img
                    src={confirmedZoneMeta.image}
                    alt={confirmedZoneMeta.imageAlt}
                    referrerPolicy="no-referrer"
                    onError={() =>
                      setFailedImages((prev) => ({ ...prev, [confirmedZoneMeta.id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-[#FAF8F5]/70 text-sm">
                    {confirmedZoneMeta.name}
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-black/15" />
                <div className="absolute inset-x-0 bottom-0 p-5 flex items-end justify-between gap-4 text-[#FAF8F5]">
                  <div>
                    <p className="text-xs font-medium text-[#FB923C]">
                      Saffron &amp; Hearth Estate ·{' '}
                      {confirmedTicket.zoneNames?.join(' & ') || confirmedZoneMeta.name}
                    </p>
                    <h3 className="mt-0.5 font-[family-name:var(--font-display)] text-2xl font-bold">
                      Tables {confirmedTicket.tableIds.join(', ')}
                    </h3>
                  </div>
                  <span
                    data-testid="booking-request-sent-badge"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#15803D] text-white px-3 py-1 text-xs font-semibold shrink-0"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Request Sent · Paid</span>
                  </span>
                </div>
              </div>

              {/* Request Sent Body */}
              <div className="p-6 space-y-4">
                <div className="rounded-2xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/25 dark:border-[#4ADE80]/30 p-3.5 flex items-start gap-3">
                  <Send className="w-4.5 h-4.5 text-[#15803D] dark:text-[#4ADE80] shrink-0 mt-0.5" aria-hidden="true" />
                  <p className="text-xs sm:text-sm text-[#1C1917] dark:text-[#FAF8F5] leading-relaxed">
                    <strong>Booking request sent to our host desk!</strong> Your deposit of{' '}
                    <strong className="text-[#15803D] dark:text-[#4ADE80]">
                      {formatPrice(confirmedTicket.bookingFee)}
                    </strong>{' '}
                    via <strong>{confirmedTicket.paymentLabel}</strong> is received and credited to
                    your dining bill.
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">Request Reference</p>
                    <p className="mt-0.5 font-bold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                      #{confirmedTicket.bookingId}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">Booked Date &amp; Time</p>
                    <p className="mt-0.5 font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      {confirmedTicket.dateLabel} · {confirmedTicket.timeSlot}
                      {confirmedTicket.durationLabel ? ` (${confirmedTicket.durationLabel})` : ''}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">Guest &amp; Party</p>
                    <p className="mt-0.5 font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      {confirmedTicket.guestName} ({confirmedTicket.partySize} guests)
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">Table Fee Paid</p>
                    <p className="mt-0.5 font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                      {formatPrice(confirmedTicket.bookingFee)}
                      {confirmedTicket.paidCurrency === 'USD' &&
                        typeof confirmedTicket.paidUsdTotal === 'number' &&
                        ` (${formatUsd(confirmedTicket.paidUsdTotal)} USD)`}{' '}
                      · {confirmedTicket.paymentLabel}
                    </p>
                  </div>
                </div>

                {/* 2-Hour No-Show Auto-Release Policy Notice */}
                <div
                  data-testid="booking-receipt-autorelease-notice"
                  className="rounded-xl bg-[#FEF3C7]/60 dark:bg-[#78350F]/25 border border-[#D97706]/30 px-3.5 py-2.5 flex items-start gap-2.5 text-xs text-[#92400E] dark:text-[#FDE68A]"
                >
                  <Clock className="w-4 h-4 shrink-0 mt-0.5 text-[#D97706] dark:text-[#FBBF24]" aria-hidden="true" />
                  <p className="leading-relaxed">
                    <strong>2-Hour Arrival Hold:</strong> Table held from{' '}
                    <span className="font-semibold tabular-nums">{confirmedTicket.timeSlot}</span>
                    {computeAutoReleaseTimeLabel(confirmedTicket.timeSlot)
                      ? ` until ${computeAutoReleaseTimeLabel(confirmedTicket.timeSlot)}`
                      : ''}
                    . If not checked in within {NO_SHOW_GRACE_HOURS} hours, the table is automatically released.
                  </p>
                </div>

                {/* Table Check-In PIN & QR for Dine-In Ordering */}
                <div
                  data-testid="booking-table-pin-card"
                  className="rounded-2xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-2"
                >
                  <div className="flex items-center gap-2 text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    <KeyRound className="w-4 h-4 text-[#EA580C]" aria-hidden="true" />
                    <span>Your Table Ordering PIN &amp; QR Code</span>
                  </div>
                  <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">
                    When ordering food directly to your table, verify with this 4-digit PIN or scan
                    your Table QR:
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    {confirmedTicket.tableIds.map((tid) => {
                      const t = getTableById(tid);
                      const pin = confirmedTicket.tablePins?.[tid] ?? t?.pinCode ?? '4822';
                      const qr = buildTableQrToken(tid);
                      return (
                        <div
                          key={tid}
                          className="rounded-xl bg-white dark:bg-[#1C1917] border border-[#EA580C]/30 px-3 py-2 text-xs"
                        >
                          <span className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                            Table {tid}
                          </span>
                          <span className="mx-1.5 text-[#64748B]">·</span>
                          <span className="font-mono font-bold text-[#EA580C] dark:text-[#FB923C]">
                            PIN {pin}
                          </span>
                          {qr && (
                            <p className="mt-0.5 font-mono text-[10px] text-[#64748B] dark:text-[#A8A29E]">
                              QR: {qr}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Perforated Divider */}
                <div className="border-t-2 border-dashed border-[#1E293B]/15 dark:border-white/15 pt-4 flex items-center justify-between gap-4">
                  <p className="text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                    Your paid table request is saved in{' '}
                    <strong className="text-[#1C1917] dark:text-[#FAF8F5]">My Statement</strong>.
                    Present{' '}
                    <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                      #{confirmedTicket.bookingId}
                    </strong>{' '}
                    when you arrive.
                  </p>
                  <Sparkles className="w-7 h-7 text-[#EA580C] shrink-0" aria-hidden="true" />
                </div>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {onViewStatement && (
                <button
                  type="button"
                  onClick={() => {
                    handleCloseModal();
                    onViewStatement();
                  }}
                  className="inline-flex items-center gap-2 rounded-full border border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] hover:bg-[#EA580C] hover:text-white px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
                >
                  <ReceiptText className="w-4 h-4" aria-hidden="true" />
                  <span>View in My Statement</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setConfirmedTicket(null);
                  setStep('select');
                }}
                className="rounded-full border border-[#1E293B]/20 dark:border-white/20 text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] px-5 py-2.5 text-sm font-semibold transition-colors cursor-pointer"
              >
                Book Another Table
              </button>
              <button
                type="button"
                onClick={handleCloseModal}
                className="rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white px-7 py-2.5 text-sm font-semibold shadow-sm transition-colors cursor-pointer"
              >
                Done
              </button>
            </div>
          </div>
        ) : step === 'payment' ? (
          /* 2. STEP 2: PAYMENT STEP TO SEND BOOKING REQUEST */
          <form
            onSubmit={handlePayAndSendRequest}
            noValidate
            data-testid="table-booking-payment-step"
            className="flex-1 overflow-y-auto p-5 sm:p-7"
          >
            <div className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 5 Cols: Booking Summary & Dynamic Price Breakdown */}
              <div className="lg:col-span-5 space-y-4">
                <button
                  type="button"
                  onClick={() => setStep('select')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Back to Table &amp; Time Selection</span>
                </button>

                <div className="rounded-2xl overflow-hidden bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 shadow-xs">
                  <div className="relative aspect-[16/9] w-full bg-[#1C1917]">
                    <img
                      src={primarySelectedZoneMeta.image}
                      alt={primarySelectedZoneMeta.imageAlt}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/25 to-transparent" />
                    <div className="absolute inset-x-0 bottom-0 p-3.5 text-[#FAF8F5]">
                      <p className="text-[11px] font-semibold text-[#FB923C]">
                        {selectedZones.map((z) => z.name).join(' & ')}
                      </p>
                      <p className="font-[family-name:var(--font-display)] text-lg font-bold">
                        Tables {selectedTableIds.join(', ')}
                      </p>
                    </div>
                  </div>

                  <div className="p-4 space-y-3 text-xs sm:text-sm">
                    <div className="space-y-1 pb-3 border-b border-[#1E293B]/8 dark:border-white/10">
                      <div className="flex justify-between gap-2">
                        <span className="text-[#64748B] dark:text-[#A8A29E]">Booked For</span>
                        <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] text-right">
                          {activeDatePreset.label} ({activeDatePreset.sub}) · {timeSlot}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#64748B] dark:text-[#A8A29E]">Stay Duration</span>
                        <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                          {activeDuration.label}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-[#64748B] dark:text-[#A8A29E]">Guest</span>
                        <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                          {guestName} ({partySize} guests)
                        </span>
                      </div>
                    </div>

                    <div className="space-y-1.5 tabular-nums">
                      <p className="text-[11px] uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E]">
                        Price by Table
                      </p>
                      {pricing.breakdown.map((row) => (
                        <div key={row.id} className="flex justify-between text-xs">
                          <span className="text-[#1C1917] dark:text-[#E7E5E4]">
                            Table {row.id} ({row.zoneName} · {row.seats} seats)
                          </span>
                          <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            {formatPrice(row.price)}
                          </span>
                        </div>
                      ))}
                      {pricing.durationSurcharge > 0 && (
                        <div className="flex justify-between text-xs">
                          <span className="text-[#64748B] dark:text-[#A8A29E]">
                            Extended Seating ({activeDuration.label})
                          </span>
                          <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            +{formatPrice(pricing.durationSurcharge)}
                          </span>
                        </div>
                      )}
                      <div className="pt-2.5 border-t border-[#1E293B]/10 dark:border-white/10 flex items-baseline justify-between text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        <span>Deposit to Send Request</span>
                        <div className="text-right">
                          <span data-testid="booking-payment-total" className="text-[#EA580C] dark:text-[#FB923C]">
                            {formatPayableCurrency(pricing.total, payCurrency, rateInfo.nprPerUsd)}
                          </span>
                          {payCurrency === 'USD' && (
                            <span className="block text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E]">
                              ({formatPrice(pricing.total)})
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right 7 Cols: Payment Method Selector & Verification */}
              <div className="lg:col-span-7 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-5 sm:p-6 space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                      Pay Table Deposit First to Send Request
                    </h3>
                    <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#A8A29E]">
                      100% refundable if the host desk cannot accommodate your time slot, and
                      applied toward your final food bill.
                    </p>
                  </div>
                  <ShieldCheck className="w-5 h-5 text-[#15803D] dark:text-[#4ADE80] shrink-0" aria-hidden="true" />
                </div>

                {/* Payment Methods Grid */}
                <div
                  role="radiogroup"
                  aria-label="Table booking payment method"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'esewa'}
                    data-testid="booking-pay-esewa"
                    onClick={() => {
                      setPaymentMethod('esewa');
                      setPaymentErrors({});
                    }}
                    className={`rounded-2xl p-3.5 text-left border transition-all flex items-center gap-3 cursor-pointer ${
                      paymentMethod === 'esewa'
                        ? 'bg-[#60BB46]/10 dark:bg-[#60BB46]/20 border-[#60BB46]'
                        : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/10 dark:border-white/12 hover:border-[#60BB46]/60'
                    }`}
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#60BB46] text-white font-extrabold flex items-center justify-center shrink-0">
                      e
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">eSewa</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">Instant Wallet</p>
                    </div>
                    {paymentMethod === 'esewa' && (
                      <Check className="w-4 h-4 text-[#60BB46] shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'khalti'}
                    data-testid="booking-pay-khalti"
                    onClick={() => {
                      setPaymentMethod('khalti');
                      setPaymentErrors({});
                    }}
                    className={`rounded-2xl p-3.5 text-left border transition-all flex items-center gap-3 cursor-pointer ${
                      paymentMethod === 'khalti'
                        ? 'bg-[#5C2D91]/10 dark:bg-[#5C2D91]/25 border-[#5C2D91] dark:border-[#A855F7]'
                        : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/10 dark:border-white/12 hover:border-[#5C2D91]/60'
                    }`}
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#5C2D91] text-white font-extrabold flex items-center justify-center shrink-0">
                      K
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">Khalti</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">Wallet &amp; Bank</p>
                    </div>
                    {paymentMethod === 'khalti' && (
                      <Check className="w-4 h-4 text-[#5C2D91] dark:text-[#C084FC] shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'fonepay'}
                    data-testid="booking-pay-fonepay"
                    onClick={() => {
                      setPaymentMethod('fonepay');
                      setPaymentErrors({});
                    }}
                    className={`rounded-2xl p-3.5 text-left border transition-all flex items-center gap-3 cursor-pointer ${
                      paymentMethod === 'fonepay'
                        ? 'bg-[#D9232E]/10 dark:bg-[#D9232E]/20 border-[#D9232E]'
                        : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/10 dark:border-white/12 hover:border-[#D9232E]/60'
                    }`}
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#D9232E] text-white flex items-center justify-center shrink-0">
                      <QrCode className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">Fonepay QR</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">Bank QR Scan</p>
                    </div>
                    {paymentMethod === 'fonepay' && (
                      <Check className="w-4 h-4 text-[#D9232E] shrink-0" aria-hidden="true" />
                    )}
                  </button>

                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'card'}
                    data-testid="booking-pay-card"
                    onClick={() => {
                      setPaymentMethod('card');
                      setPaymentErrors({});
                    }}
                    className={`rounded-2xl p-3.5 text-left border transition-all flex items-center gap-3 cursor-pointer ${
                      paymentMethod === 'card'
                        ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/20 border-[#EA580C]'
                        : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/10 dark:border-white/12 hover:border-[#EA580C]/60'
                    }`}
                  >
                    <span className="w-9 h-9 rounded-xl bg-[#1E293B] dark:bg-[#334155] text-white flex items-center justify-center shrink-0">
                      <CreditCard className="w-4.5 h-4.5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">Debit / Credit Card</p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">Visa &amp; Mastercard</p>
                    </div>
                    {paymentMethod === 'card' && (
                      <Check className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                    )}
                  </button>
                </div>

                {/* Method-Specific Inputs */}
                <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3">
                  {(paymentMethod === 'esewa' || paymentMethod === 'khalti') && (
                    <div>
                      <label
                        htmlFor="booking-wallet-number"
                        className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                      >
                        {paymentMethod === 'esewa' ? 'eSewa' : 'Khalti'} Registered Mobile Number (10 digits)
                      </label>
                      <input
                        id="booking-wallet-number"
                        type="tel"
                        inputMode="numeric"
                        maxLength={10}
                        value={walletNumber}
                        onChange={(e) => {
                          setWalletNumber(e.target.value);
                          if (paymentErrors.walletNumber) {
                            setPaymentErrors((prev) => ({ ...prev, walletNumber: undefined }));
                          }
                        }}
                        placeholder="98XXXXXXXX"
                        className="w-full rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                      />
                      {paymentErrors.walletNumber && (
                        <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                          {paymentErrors.walletNumber}
                        </p>
                      )}
                    </div>
                  )}

                  {paymentMethod === 'fonepay' && (
                    <div className="flex items-center gap-4">
                      <div className="w-20 h-20 rounded-xl bg-white p-2 border border-[#1E293B]/12 flex items-center justify-center shrink-0">
                        <QrCode className="w-14 h-14 text-[#1C1917]" aria-hidden="true" />
                      </div>
                      <div className="text-xs text-[#64748B] dark:text-[#A8A29E] space-y-1">
                        <p className="font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          Saffron &amp; Hearth Table Deposit QR
                        </p>
                        <p>
                          Scan with any Fonepay-enabled mobile banking app for{' '}
                          <strong className="text-[#EA580C]">
                            {formatPayableCurrency(pricing.total, payCurrency, rateInfo.nprPerUsd)}
                          </strong>
                          , then tap the button below to submit your request.
                        </p>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'card' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="booking-card-name"
                          className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                        >
                          Cardholder Name
                        </label>
                        <input
                          id="booking-card-name"
                          type="text"
                          value={cardholderName}
                          onChange={(e) => {
                            setCardholderName(e.target.value);
                            if (paymentErrors.cardholderName) {
                              setPaymentErrors((prev) => ({ ...prev, cardholderName: undefined }));
                            }
                          }}
                          placeholder="Full name on card"
                          className="w-full rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                        />
                        {paymentErrors.cardholderName && (
                          <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                            {paymentErrors.cardholderName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="booking-card-last4"
                          className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                        >
                          Card Last 4 Digits
                        </label>
                        <input
                          id="booking-card-last4"
                          type="text"
                          inputMode="numeric"
                          maxLength={4}
                          value={cardLast4}
                          onChange={(e) => {
                            setCardLast4(e.target.value);
                            if (paymentErrors.cardLast4) {
                              setPaymentErrors((prev) => ({ ...prev, cardLast4: undefined }));
                            }
                          }}
                          placeholder="4242"
                          className="w-full rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                        />
                        {paymentErrors.cardLast4 && (
                          <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                            {paymentErrors.cardLast4}
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                {/* Fun Table Deposit Spin Game */}
                <div className="space-y-3">
                  <div className="rounded-2xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#EA580C]/30 p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="w-8 h-8 rounded-xl bg-[#EA580C]/15 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                        <Dices className="w-4.5 h-4.5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          Spin to See Who Pays the Deposit! ({partySize} guests)
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] truncate">
                          Just for fun — spin {partySize} names and reveal a playful character.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="booking-toggle-spin-btn"
                      onClick={() => setShowBookingSpinGame((prev) => !prev)}
                      className="rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white px-3.5 py-1.5 text-xs font-bold shrink-0 transition-colors cursor-pointer"
                    >
                      {showBookingSpinGame ? 'Hide Wheel' : 'Spin Wheel'}
                    </button>
                  </div>

                  {showBookingSpinGame && (
                    <TableBillSpinWheel
                      defaultPlayerCount={partySize}
                      tableLabel={`Tables ${selectedTableIds.join(', ')}`}
                      loggedInUserName={guestName || user?.name}
                      billAmountLabel={formatPayableCurrency(
                        pricing.total,
                        payCurrency,
                        rateInfo.nprPerUsd,
                      )}
                      onWinnerSelected={(winner) => {
                        setFunPayerName(winner.name);
                        setFunPayerCharacter(winner.character.title);
                      }}
                      onApplyPayer={(winner) => {
                        setFunPayerName(winner.name);
                        setFunPayerCharacter(winner.character.title);
                        setCardholderName(winner.name);
                      }}
                    />
                  )}
                </div>

                {/* Payment-Step-Only Live NPR -> USD Currency Converter */}
                <PaymentCurrencyConverter
                  nprAmount={pricing.total}
                  currency={payCurrency}
                  rateInfo={rateInfo}
                  isRefreshing={isRefreshing}
                  onCurrencyChange={setPayCurrency}
                  onRefreshRate={refreshRate}
                />

                <button
                  type="submit"
                  data-testid="pay-and-send-booking-btn"
                  className="btn-shine w-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] hover:from-[#C2410C] hover:to-[#B43C08] text-white font-semibold py-3.5 px-6 text-sm shadow-md hover:shadow-lg transition-all flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Send className="w-4 h-4" aria-hidden="true" />
                  <span>
                    Pay {formatPayableCurrency(pricing.total, payCurrency, rateInfo.nprPerUsd)} &amp; Send Booking Request
                  </span>
                </button>
              </div>
            </div>
          </form>
        ) : (
          /* 1. STEP 1: AREA EXPLORER + FLOORPLAN WITH PER-TABLE PRICES + BOOKING TIME + GUEST DETAILS */
          <div className="flex-1 overflow-y-auto lg:overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-0">
            {/* Left 7 Cols: Date/Time + 5-Location Visual Strip + Cinema-Hall Seat Map */}
            <div className="lg:col-span-7 lg:overflow-y-auto p-5 sm:p-6 space-y-4 border-b lg:border-b-0 lg:border-r border-[#1E293B]/10 dark:border-white/10">
              {/* Interactive 5-Location Visual Selector Strip (Same Saffron & Hearth Estate) */}
              <div className="rounded-2xl p-3 bg-[#161311] border border-[#1E293B]/12 dark:border-white/12">
                <div className="flex items-center justify-between gap-2 mb-2.5 px-0.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#FAF8F5]">
                    <Eye className="w-3.5 h-3.5 text-[#FB923C]" aria-hidden="true" />
                    <span>Explore All 5 Areas of Saffron &amp; Hearth</span>
                  </span>
                  {activeZoneFilter !== 'all' && (
                    <button
                      type="button"
                      onClick={() => handleSelectZoneTab('all')}
                      className="text-[11px] font-semibold text-[#FB923C] hover:underline cursor-pointer"
                    >
                      Show All 5 Areas
                    </button>
                  )}
                </div>
                <div className="grid grid-cols-5 gap-1.5 sm:gap-2">
                  {VENUE_ZONES.map((zone) => {
                    const isShowing = activePreviewMeta.id === zone.id;
                    const isFiltered = activeZoneFilter === zone.id;
                    const zoneSelectedCount = selectedTableIds.filter(
                      (id) => getTableById(id)?.zone === zone.id,
                    ).length;

                    return (
                      <button
                        key={zone.id}
                        type="button"
                        data-testid={`zone-thumb-${zone.id}`}
                        onClick={() => {
                          setPreviewZone(zone.id);
                          setFocusedTableId(null);
                          setActiveZoneFilter((prev) => (prev === zone.id ? 'all' : zone.id));
                        }}
                        className={`group relative rounded-xl overflow-hidden text-left border transition-all cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C] ${
                          isShowing
                            ? 'border-[#EA580C] ring-1 ring-[#EA580C]'
                            : 'border-white/12 hover:border-white/35'
                        }`}
                      >
                        <div className="aspect-[16/10] w-full bg-[#24201D] overflow-hidden">
                          {!failedImages[zone.id] ? (
                            <img
                              src={zone.image}
                              alt={zone.name}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [zone.id]: true }))
                              }
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-white/60">
                              <ZoneIcon zone={zone.id} className="w-4 h-4" />
                            </div>
                          )}
                        </div>
                        <div className="px-1.5 py-1 bg-[#1C1917] flex items-center justify-between gap-1">
                          <span
                            className={`text-[10px] sm:text-[11px] font-semibold truncate ${
                              isShowing ? 'text-[#FB923C]' : 'text-[#FAF8F5]/85'
                            }`}
                          >
                            {zone.shortLabel}
                          </span>
                          {zoneSelectedCount > 0 ? (
                            <span className="text-[10px] font-bold text-[#4ADE80] tabular-nums shrink-0">
                              {zoneSelectedCount}
                            </span>
                          ) : (
                            <span className="text-[9px] text-[#FAF8F5]/65 tabular-nums shrink-0">
                              {isFiltered ? 'Only' : `${formatPrice(zone.basePriceFrom)}+`}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Filter Bar + Legend */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleSelectZoneTab('all')}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      activeZoneFilter === 'all'
                        ? 'bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917]'
                        : 'bg-white dark:bg-[#1C1917] text-[#64748B] dark:text-[#A8A29E] border border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                    }`}
                  >
                    All 5 Areas
                  </button>
                  {VENUE_ZONES.map((zone) => {
                    const active = activeZoneFilter === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => handleSelectZoneTab(zone.id)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                          active
                            ? 'bg-[#EA580C] text-white'
                            : 'bg-white dark:bg-[#1C1917] text-[#1E293B] dark:text-[#E7E5E4] border border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                        }`}
                      >
                        <ZoneIcon zone={zone.id} className="w-3.5 h-3.5" />
                        <span>{zone.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-3 text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-white dark:bg-[#1C1917] border border-[#1E293B]/25 dark:border-white/25" />
                    Available
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-[#EA580C]" />
                    Selected
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-3 h-3 rounded bg-[#CBD5E1] dark:bg-white/15" />
                    Booked
                  </span>
                </div>
              </div>

              {/* Cinema-Hall Style Dining Areas with Dynamic Table Prices */}
              <div className="space-y-3">
                {visibleZones.map((zone) => {
                  const zoneTables = FLOOR_TABLES.filter((t) => t.zone === zone.id);
                  const isActiveZone = activePreviewMeta.id === zone.id;

                  return (
                    <div
                      key={zone.id}
                      onMouseEnter={() => {
                        if (!focusedTableId || getTableById(focusedTableId)?.zone !== zone.id) {
                          setPreviewZone(zone.id);
                        }
                      }}
                      className={`rounded-2xl border p-3.5 transition-colors ${
                        isActiveZone
                          ? 'bg-white dark:bg-[#1C1917] border-[#EA580C]/45 shadow-xs'
                          : 'bg-white/75 dark:bg-[#1C1917]/65 border-[#1E293B]/8 dark:border-white/10'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
                        <button
                          type="button"
                          onClick={() => {
                            setPreviewZone(zone.id);
                            setFocusedTableId(null);
                          }}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] hover:text-[#EA580C] dark:hover:text-[#FB923C] transition-colors cursor-pointer"
                        >
                          <ZoneIcon zone={zone.id} className="w-3.5 h-3.5 text-[#EA580C]" />
                          <span>{zone.rowLabel}</span>
                        </button>
                        <span className="text-[11px] font-semibold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                          From {formatPrice(zone.basePriceFrom)} / table
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {zoneTables.map(renderTableButton)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Right 5 Cols: Live Location Photo + Explicit Booking Time + Selected Table Pricing + Guest Form */}
            <form
              onSubmit={handleProceedToPayment}
              noValidate
              className="lg:col-span-5 lg:overflow-y-auto p-5 sm:p-6 flex flex-col justify-between gap-4 bg-white dark:bg-[#1C1917]"
            >
              <div className="space-y-4">
                {/* Live Unified-Venue Seating Preview Card (Pinned at top of right column) */}
                <div
                  data-testid="venue-location-preview"
                  data-zone={activePreviewMeta.id}
                  className="rounded-2xl overflow-hidden bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/12 shadow-sm"
                >
                  <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#1C1917]">
                    {!failedImages[activePreviewMeta.id] ? (
                      <img
                        key={activePreviewMeta.id}
                        src={activePreviewMeta.image}
                        alt={activePreviewMeta.imageAlt}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setFailedImages((prev) => ({ ...prev, [activePreviewMeta.id]: true }))
                        }
                        className="w-full h-full object-cover transition-opacity duration-300"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-[#FAF8F5]/80 p-6 text-center">
                        <ZoneIcon zone={activePreviewMeta.id} className="w-8 h-8 text-[#FB923C]" />
                        <p className="text-sm font-semibold">{activePreviewMeta.name}</p>
                      </div>
                    )}

                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/10 pointer-events-none" />

                    <div className="absolute top-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2 pointer-events-none">
                      <span className="rounded-lg bg-black/55 backdrop-blur-sm px-2.5 py-1 text-[11px] font-medium text-[#FAF8F5]">
                        {activePreviewMeta.vibeTag}
                      </span>
                      {focusedTable ? (
                        <span className="rounded-lg bg-[#EA580C] px-2.5 py-1 text-[11px] font-semibold text-white tabular-nums">
                          Table {focusedTable.label} · {focusedTable.seats}p · {formatPrice(focusedTable.price)}
                        </span>
                      ) : (
                        <span className="rounded-lg bg-black/55 backdrop-blur-sm px-2.5 py-1 text-[11px] font-semibold text-[#FB923C] tabular-nums">
                          From {formatPrice(activePreviewMeta.basePriceFrom)}
                        </span>
                      )}
                    </div>

                    <div className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 text-[#FAF8F5]">
                      <h3
                        data-testid="venue-preview-title"
                        className="font-[family-name:var(--font-display)] text-lg font-bold leading-snug"
                      >
                        {activePreviewMeta.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#FAF8F5]/85 leading-relaxed">
                        {focusedTable ? focusedTable.feature : activePreviewMeta.ambience}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Explicit "What Time Do You Want to Book?" Card */}
                <div
                  data-testid="booking-time-selector"
                  className="rounded-2xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 p-3.5 space-y-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>What time do you want to book?</span>
                    </p>
                    <span className="text-[11px] font-semibold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                      {activeDatePreset.label} · {timeSlot}
                    </span>
                  </div>

                  {/* Date Chips */}
                  <div className="flex flex-wrap gap-1.5">
                    {datePresets.map((preset) => {
                      const active = dateKey === preset.key;
                      return (
                        <button
                          key={preset.key}
                          type="button"
                          onClick={() => setDateKey(preset.key)}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition-colors cursor-pointer ${
                            active
                              ? 'bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] border-transparent'
                              : 'bg-white dark:bg-[#1C1917] text-[#1E293B] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                          }`}
                        >
                          {preset.label} ({preset.sub})
                        </button>
                      );
                    })}
                  </div>

                  {/* Arrival Time Slots */}
                  <div className="space-y-2">
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1">
                      <Calendar className="w-3 h-3" aria-hidden="true" />
                      <span>Select Arrival Time (or enter exact time)</span>
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {RESERVATION_TIME_SLOTS.map((slot) => {
                        const active = timeSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            data-testid={`slot-${slot.replace(/\s+/g, '-')}`}
                            onClick={() => {
                              setTimeSlot(slot);
                              setCustomTimeInput('');
                              setCustomTimeError(null);
                            }}
                            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                              active
                                ? 'bg-[#EA580C] text-white border-[#EA580C]'
                                : 'bg-white dark:bg-[#1C1917] text-[#1E293B] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>

                    {/* Exact Custom Time Input (supports e.g. "5 40pm", "5:40 PM", "17:40") */}
                    <div className="flex items-center gap-2 pt-0.5">
                      <input
                        type="text"
                        aria-label="Custom arrival time"
                        data-testid="custom-time-input"
                        value={customTimeInput}
                        onChange={(e) => {
                          setCustomTimeInput(e.target.value);
                          if (customTimeError) setCustomTimeError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const parsed = normalizeCustomTimeInput(customTimeInput);
                            if (!parsed) {
                              setCustomTimeError('Try a format like 5:40 PM, 5 40pm, or 17:40');
                              return;
                            }
                            setTimeSlot(parsed);
                            setCustomTimeInput(parsed);
                            setCustomTimeError(null);
                          }
                        }}
                        placeholder="Custom time (e.g. 5:40 PM or 17:40)"
                        className="flex-1 min-w-0 rounded-lg bg-white dark:bg-[#1C1917] border border-[#1E293B]/15 dark:border-white/15 px-2.5 py-1.5 text-xs text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C] tabular-nums"
                      />
                      <button
                        type="button"
                        data-testid="apply-custom-time-btn"
                        onClick={() => {
                          const parsed = normalizeCustomTimeInput(customTimeInput);
                          if (!parsed) {
                            setCustomTimeError('Try a format like 5:40 PM, 5 40pm, or 17:40');
                            return;
                          }
                          setTimeSlot(parsed);
                          setCustomTimeInput(parsed);
                          setCustomTimeError(null);
                        }}
                        className="rounded-lg bg-[#1C1917] dark:bg-white/15 hover:bg-[#EA580C] text-white px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer shrink-0"
                      >
                        Set Time
                      </button>
                    </div>
                    {customTimeError && (
                      <p role="alert" className="text-[11px] font-medium text-[#DC2626] dark:text-[#F87171]">
                        {customTimeError}
                      </p>
                    )}

                    {/* Small 2-Hour No-Show Auto-Release Notice */}
                    <p
                      data-testid="booking-autorelease-notice"
                      className="text-[11px] leading-snug rounded-lg bg-[#FEF3C7]/65 dark:bg-[#78350F]/25 border border-[#D97706]/25 px-2.5 py-1.5 text-[#92400E] dark:text-[#FDE68A]"
                    >
                      <strong className="font-semibold">Small notice:</strong> Your table is held for{' '}
                      <span className="font-semibold">{NO_SHOW_GRACE_HOURS} hrs</span>
                      {autoReleasePreviewLabel ? (
                        <span className="tabular-nums">
                          {' '}({timeSlot} → {autoReleasePreviewLabel})
                        </span>
                      ) : null}
                      . If unavailable after 2 hrs, the table automatically frees up.
                    </p>
                  </div>

                  {/* Stay Duration */}
                  <div>
                    <p className="text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E] mb-1.5">
                      Stay Duration
                    </p>
                    <div className="grid grid-cols-3 gap-1.5">
                      {BOOKING_DURATION_OPTIONS.map((opt) => {
                        const active = durationId === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            data-testid={`duration-${opt.id}`}
                            onClick={() => setDurationId(opt.id)}
                            className={`px-2 py-1.5 rounded-lg text-[11px] font-semibold border text-center transition-colors cursor-pointer ${
                              active
                                ? 'bg-[#1C1917] dark:bg-[#EA580C] text-white border-transparent'
                                : 'bg-white dark:bg-[#1C1917] text-[#1E293B] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                            }`}
                          >
                            <span className="block truncate">{opt.label.split(' (')[0]}</span>
                            <span className="block text-[10px] opacity-80">
                              {opt.surcharge === 0 ? 'Standard' : `+${formatPrice(opt.surcharge)}`}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* Selection Summary Card with Dynamic Table Pricing */}
                <div
                  data-testid="selected-tables-summary"
                  className="rounded-2xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 p-3.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>Selected Tables &amp; Fee</span>
                    </p>
                    {selectedTableIds.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setSelectedTableIds([])}
                        className="text-xs font-medium text-[#EA580C] hover:underline cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  {selectedTableIds.length > 0 ? (
                    <div className="mt-2.5 space-y-2">
                      <div className="flex flex-wrap gap-1.5">
                        {pricing.breakdown.map((item) => (
                          <span
                            key={item.id}
                            className="inline-flex items-center gap-1 rounded-lg bg-[#EA580C] text-white px-2.5 py-1 text-xs font-semibold tabular-nums"
                          >
                            <span>{item.id}</span>
                            <span className="text-white/85 font-normal">
                              · {item.zoneName} · {formatPrice(item.price)}
                            </span>
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-between text-xs pt-1 border-t border-[#1E293B]/8 dark:border-white/8 tabular-nums">
                        <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                          {selectedSeats} seats · {activeDuration.label.split(' (')[0]}
                        </span>
                        <span
                          data-testid="dynamic-table-total"
                          className="font-bold text-[#1C1917] dark:text-[#FAF8F5]"
                        >
                          Total Deposit: {formatPrice(pricing.total)}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <p className="mt-1.5 text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                      Tap any table on the left to see its photo and table deposit price (Rs. 1,000–Rs. 4,500
                      depending on area &amp; size).
                    </p>
                  )}

                  {errors.tables && (
                    <p role="alert" className="mt-2 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      {errors.tables}
                    </p>
                  )}
                </div>

                {/* Party Size & Occasion */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <p className="text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5 flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                      <span>Party Size</span>
                    </p>
                    <div className="grid grid-cols-4 gap-1.5">
                      {PARTY_SIZES.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setPartySize(size)}
                          className={`py-2 rounded-lg text-xs font-bold border transition-colors cursor-pointer ${
                            partySize === size
                              ? 'bg-[#EA580C] text-white border-[#EA580C]'
                              : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#1C1917] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                          }`}
                        >
                          {size === 8 ? '8+' : size}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="table-occasion"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Occasion
                    </label>
                    <select
                      id="table-occasion"
                      value={occasion}
                      onChange={(e) => setOccasion(e.target.value)}
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-xs sm:text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                    >
                      {OCCASION_OPTIONS.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Guest Details */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="table-guest-name"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Guest Name
                    </label>
                    <input
                      id="table-guest-name"
                      type="text"
                      value={guestName}
                      onChange={(e) => {
                        setGuestName(e.target.value);
                        if (errors.guestName) {
                          setErrors((prev) => ({ ...prev, guestName: undefined }));
                        }
                      }}
                      placeholder="e.g. Maya Chen"
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                    />
                    {errors.guestName && (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                        {errors.guestName}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="table-guest-phone"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Contact Phone
                    </label>
                    <input
                      id="table-guest-phone"
                      type="tel"
                      value={guestPhone}
                      onChange={(e) => {
                        setGuestPhone(e.target.value);
                        if (errors.guestPhone) {
                          setErrors((prev) => ({ ...prev, guestPhone: undefined }));
                        }
                      }}
                      placeholder="e.g. 9841234567"
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                    />
                    {errors.guestPhone && (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                        {errors.guestPhone}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="table-special-note"
                    className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                  >
                    Special Request (Optional)
                  </label>
                  <input
                    id="table-special-note"
                    type="text"
                    value={specialNote}
                    onChange={(e) => setSpecialNote(e.target.value)}
                    placeholder="Poolside candles, birthday dessert, near acoustic stage..."
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#1E293B]/8 dark:border-white/10 space-y-2">
                <button
                  type="submit"
                  data-testid="confirm-table-booking-btn"
                  className="btn-shine w-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] hover:from-[#C2410C] hover:to-[#B43C08] text-white font-semibold py-3.5 px-6 text-sm shadow-md hover:shadow-lg transition-all cursor-pointer tabular-nums"
                >
                  {selectedTableIds.length > 0
                    ? `Continue to Payment · ${formatPrice(pricing.total)}`
                    : 'Select a Table to Continue'}
                </button>
                <p className="text-[11px] text-center text-[#64748B] dark:text-[#A8A29E]">
                  Payment required to send booking request · Credited toward your dining bill
                </p>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
