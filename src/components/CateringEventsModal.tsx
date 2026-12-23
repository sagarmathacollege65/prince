import {
  CalendarDays,
  Check,
  CheckCircle2,
  ChefHat,
  HeartHandshake,
  Minus,
  PartyPopper,
  Plus,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  BULK_DISCOUNT_MIN_GUESTS,
  CATERING_ADDONS,
  CATERING_EVENT_TYPES,
  CATERING_PACKAGES,
  CATERING_QUICK_DAYS,
  CATERING_TIP_PRESETS,
  MAX_CATERING_DAYS,
  MIN_CATERING_DAYS,
  computeCateringEndDate,
  computeCateringEstimate,
  generateCateringId,
  validateCateringInput,
  type CateringEventType,
  type CateringInquiryRecord,
  type CateringPackageId,
  type CateringValidationErrors,
} from '../utils/catering';
import { formatPrice } from '../utils/menu';

interface CateringEventsModalProps {
  isOpen: boolean;
  user: { name: string; email: string } | null;
  onClose: () => void;
  onSubmitInquiry: (inquiry: CateringInquiryRecord) => void;
}

const QUICK_GUEST_COUNTS = [20, 35, 60, 100, 150] as const;

export function CateringEventsModal({
  isOpen,
  user,
  onClose,
  onSubmitInquiry,
}: CateringEventsModalProps) {
  const [eventType, setEventType] = useState<CateringEventType>(CATERING_EVENT_TYPES[0]);
  const [guestCount, setGuestCount] = useState<number>(35);
  const [days, setDays] = useState<number>(1);
  const [packageId, setPackageId] = useState<CateringPackageId>('signature');
  const [addonIds, setAddonIds] = useState<string[]>(['servers-setup']);
  const [tipMode, setTipMode] = useState<'percent' | 'custom'>('percent');
  const [tipPercent, setTipPercent] = useState<number>(0);
  const [customTipRaw, setCustomTipRaw] = useState<string>('');
  const [eventDate, setEventDate] = useState('2026-12-28');
  const [venue, setVenue] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactInfo, setContactInfo] = useState('');
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState<CateringValidationErrors>({});
  const [confirmedInquiry, setConfirmedInquiry] = useState<CateringInquiryRecord | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    if (user?.name && !contactName) {
      setContactName(user.name);
    }
    if (user?.email && !contactInfo) {
      setContactInfo(user.email);
    }
  }, [isOpen, user?.name, user?.email]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const parsedCustomTip = useMemo(() => {
    const val = Number(customTipRaw.replace(/[^\d.]/g, ''));
    return Number.isFinite(val) && val > 0 ? Math.min(200000, Math.round(val)) : 0;
  }, [customTipRaw]);

  const estimate = useMemo(
    () =>
      computeCateringEstimate({
        guestCount,
        days,
        packageId,
        addonIds,
        tipPercent: tipMode === 'percent' ? tipPercent : undefined,
        customTipAmount: tipMode === 'custom' ? parsedCustomTip : undefined,
      }),
    [guestCount, days, packageId, addonIds, tipMode, tipPercent, parsedCustomTip],
  );

  const endDate = useMemo(() => computeCateringEndDate(eventDate, days), [eventDate, days]);

  if (!isOpen) return null;

  const selectedPackage =
    CATERING_PACKAGES.find((item) => item.id === packageId) ?? CATERING_PACKAGES[1];

  const handleToggleAddon = (id: string) => {
    setAddonIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validation = validateCateringInput({
      eventDate,
      venue,
      contactName,
      contactInfo,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const inquiry: CateringInquiryRecord = {
      inquiryId: generateCateringId(),
      eventType,
      guestCount: estimate.guestCount,
      days: estimate.days,
      endDate: estimate.days > 1 ? endDate : undefined,
      packageId,
      packageName: selectedPackage.name,
      addonNames: CATERING_ADDONS.filter((a) => addonIds.includes(a.id)).map(
        (a) => a.name,
      ),
      eventDate,
      venue: venue.trim(),
      contactName: contactName.trim(),
      contactInfo: contactInfo.trim(),
      notes: notes.trim(),
      tipAmount: estimate.tipAmount,
      estimate,
      createdAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    setConfirmedInquiry(inquiry);
    setErrors({});
    onSubmitInquiry(inquiry);
  };

  const handleCloseModal = () => {
    setConfirmedInquiry(null);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-5 bg-[#1C1917]/75"
      onClick={handleCloseModal}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="catering-modal-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-5xl max-h-[92vh] rounded-3xl bg-[#FAF8F5] dark:bg-[#171412] text-[#1E293B] dark:text-[#FAF8F5] shadow-2xl border border-[#1E293B]/12 dark:border-white/12 flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 sm:px-7 py-4 bg-white dark:bg-[#1C1917] border-b border-[#1E293B]/10 dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-xl bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
              <ChefHat className="w-5 h-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <h2
                id="catering-modal-title"
                className="font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate"
              >
                {confirmedInquiry
                  ? 'Catering Proposal Locked!'
                  : 'Custom Catering & Events Planner'}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                {confirmedInquiry
                  ? `Proposal #${confirmedInquiry.inquiryId} · Our events chef responds within 2 hours`
                  : 'Build your menu for 12–150 guests and preview live pricing instantly.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseModal}
            aria-label="Close catering planner"
            className="w-9 h-9 rounded-full text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] hover:bg-[#1E293B]/6 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Confirmation Proposal State */}
        {confirmedInquiry ? (
          <div
            data-testid="catering-confirmation-card"
            className="flex-1 overflow-y-auto p-6 sm:p-8 flex flex-col items-center justify-center"
          >
            <div className="w-full max-w-xl rounded-3xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/12 shadow-lg p-6 sm:p-7 space-y-5">
              <div className="flex items-start gap-3.5 rounded-2xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/25 p-4">
                <span className="w-10 h-10 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                  <PartyPopper className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    Proposal #{confirmedInquiry.inquiryId} Received!
                  </h3>
                  <p className="mt-1 text-xs sm:text-sm text-[#1E293B]/85 dark:text-[#E7E5E4] leading-relaxed">
                    Thank you, <strong>{confirmedInquiry.contactName}</strong>! Our events lead
                    has your custom quote for{' '}
                    <strong>{confirmedInquiry.guestCount} guests</strong> and will confirm tasting
                    samples via {confirmedInquiry.contactInfo}.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#A8A29E]">
                    Event &amp; Duration
                  </p>
                  <p className="mt-0.5 font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    {confirmedInquiry.eventType} ·{' '}
                    {confirmedInquiry.days === 1 ? '1 Day' : `${confirmedInquiry.days} Days`}
                  </p>
                  <p className="text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                    {confirmedInquiry.days > 1 && confirmedInquiry.endDate
                      ? `${confirmedInquiry.eventDate} → ${confirmedInquiry.endDate}`
                      : confirmedInquiry.eventDate}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#A8A29E]">
                    Venue / Location
                  </p>
                  <p className="mt-0.5 font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                    {confirmedInquiry.venue}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#A8A29E]">
                    Selected Package
                  </p>
                  <p className="mt-0.5 font-bold text-[#EA580C] dark:text-[#FB923C]">
                    {confirmedInquiry.packageName}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#A8A29E]">
                    Estimated Total
                  </p>
                  <p className="mt-0.5 font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                    {formatPrice(confirmedInquiry.estimate.total)} (
                    {formatPrice(confirmedInquiry.estimate.perGuestPerDay)}/guest/day)
                  </p>
                  {confirmedInquiry.estimate.tipAmount > 0 && (
                    <p className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                      Includes {formatPrice(confirmedInquiry.estimate.tipAmount)} catering team tip
                    </p>
                  )}
                </div>
              </div>

              {confirmedInquiry.addonNames.length > 0 && (
                <div className="pt-3 border-t border-[#1E293B]/8 dark:border-white/10">
                  <p className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] mb-1.5">
                    Included Upgrades
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {confirmedInquiry.addonNames.map((name) => (
                      <span
                        key={name}
                        className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10 px-3 py-1 text-xs font-medium"
                      >
                        <CheckCircle2 className="w-3 h-3 text-[#15803D]" aria-hidden="true" />
                        <span>{name}</span>
                      </span>
                    ))}
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleCloseModal}
                className="w-full rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold py-3 px-6 text-sm shadow-sm transition-colors cursor-pointer"
              >
                Return to Saffron &amp; Hearth
              </button>
            </div>
          </div>
        ) : (
          /* Interactive Configurator + Quote Form */
          <div className="flex-1 overflow-y-auto lg:overflow-hidden flex flex-col lg:flex-row min-h-0">
            {/* Left Builder Pane */}
            <div className="lg:w-[58%] lg:overflow-y-auto p-5 sm:p-6 space-y-6 border-b lg:border-b-0 lg:border-r border-[#1E293B]/10 dark:border-white/10">
              {/* 1. Event Type */}
              <div>
                <p className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] mb-2.5">
                  1. Event Type
                </p>
                <div className="flex flex-wrap gap-2">
                  {CATERING_EVENT_TYPES.map((type) => {
                    const active = eventType === type;
                    return (
                      <button
                        key={type}
                        type="button"
                        onClick={() => setEventType(type)}
                        className={`px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                            : 'bg-white dark:bg-[#1C1917] text-[#1E293B] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                        }`}
                      >
                        {type}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 2. Guest Count Slider & Quick Chips */}
              <div className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="catering-guest-slider"
                    className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1.5"
                  >
                    <Users className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>2. Guest Count</span>
                  </label>
                  <span
                    data-testid="catering-guest-count-label"
                    className="text-base font-extrabold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
                  >
                    {guestCount} guests
                  </span>
                </div>

                <input
                  id="catering-guest-slider"
                  type="range"
                  min={12}
                  max={150}
                  step={1}
                  value={guestCount}
                  onChange={(e) => setGuestCount(Number(e.target.value))}
                  className="w-full accent-[#EA580C] cursor-pointer"
                />

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_GUEST_COUNTS.map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setGuestCount(count)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                          guestCount === count
                            ? 'bg-[#1C1917] dark:bg-[#FAF8F5] text-white dark:text-[#1C1917] border-transparent'
                            : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#64748B] dark:text-[#A8A29E] border-[#1E293B]/10 dark:border-white/10 hover:border-[#EA580C]'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80]">
                    {estimate.discountApplied
                      ? '10% Bulk Group Savings Unlocked!'
                      : `50+ guests save 10% automatically`}
                  </span>
                </div>
              </div>

              {/* 2B. Booking Duration: How Many Days */}
              <div
                data-testid="catering-days-selector"
                className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1.5">
                    <CalendarDays className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>Booking Duration (How Many Days?)</span>
                  </span>
                  <div className="inline-flex items-center gap-1.5 rounded-full bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/12 p-1">
                    <button
                      type="button"
                      disabled={days <= MIN_CATERING_DAYS}
                      data-testid="catering-days-minus"
                      onClick={() => setDays((d) => Math.max(MIN_CATERING_DAYS, d - 1))}
                      aria-label="Decrease booking days"
                      className="w-6 h-6 rounded-full hover:bg-[#1E293B]/8 dark:hover:bg-white/10 disabled:opacity-40 flex items-center justify-center cursor-pointer"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span
                      data-testid="catering-days-label"
                      className="min-w-[60px] text-center text-xs font-extrabold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
                    >
                      {days === 1 ? '1 Day' : `${days} Days`}
                    </span>
                    <button
                      type="button"
                      disabled={days >= MAX_CATERING_DAYS}
                      data-testid="catering-days-plus"
                      onClick={() => setDays((d) => Math.min(MAX_CATERING_DAYS, d + 1))}
                      aria-label="Increase booking days"
                      className="w-6 h-6 rounded-full bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-40 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {CATERING_QUICK_DAYS.map((dayCount) => (
                      <button
                        key={dayCount}
                        type="button"
                        data-testid={`catering-day-chip-${dayCount}`}
                        onClick={() => setDays(dayCount)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                          days === dayCount
                            ? 'bg-[#EA580C] text-white border-[#EA580C]'
                            : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#64748B] dark:text-[#A8A29E] border-[#1E293B]/10 dark:border-white/10 hover:border-[#EA580C]'
                        }`}
                      >
                        {dayCount === 1 ? '1 Day' : `${dayCount} Days`}
                      </button>
                    ))}
                  </div>
                  <span className="text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                    {days > 1 ? `Dates: ${eventDate} → ${endDate}` : `Single-day event (${eventDate})`}
                  </span>
                </div>
              </div>

              {/* 3. Catering Packages */}
              <div>
                <p className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] mb-2.5">
                  3. Select Menu Package
                </p>
                <div className="grid grid-cols-1 gap-3">
                  {CATERING_PACKAGES.map((pkg) => {
                    const selected = packageId === pkg.id;
                    return (
                      <button
                        key={pkg.id}
                        type="button"
                        data-testid={`catering-pkg-${pkg.id}`}
                        onClick={() => setPackageId(pkg.id)}
                        className={`orange-orbit-card rounded-2xl p-4 text-left border transition-all duration-200 cursor-pointer ${
                          selected
                            ? 'bg-[#EA580C]/8 dark:bg-[#EA580C]/16 border-[#EA580C] shadow-xs'
                            : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/10'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-[family-name:var(--font-display)] text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                {pkg.name}
                              </span>
                              {pkg.popular && (
                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-[#15803D] text-white">
                                  Most Popular
                                </span>
                              )}
                            </div>
                            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#A8A29E]">
                              {pkg.tagline}
                            </p>
                          </div>
                          <div className="text-right shrink-0">
                            <span className="text-base font-extrabold text-[#EA580C] dark:text-[#FB923C] tabular-nums">
                              {formatPrice(pkg.pricePerGuest)}
                            </span>
                            <span className="block text-[10px] text-[#64748B] dark:text-[#A8A29E]">
                              per guest / day
                            </span>
                          </div>
                        </div>

                        <ul className="mt-2.5 grid grid-cols-1 sm:grid-cols-3 gap-1.5 text-[11px] text-[#1E293B]/80 dark:text-[#E7E5E4]/80">
                          {pkg.highlights.map((line) => (
                            <li key={line} className="flex items-start gap-1.5">
                              <span
                                className="w-1.5 h-1.5 rounded-full bg-[#15803D] dark:bg-[#4ADE80] mt-1 shrink-0"
                                aria-hidden="true"
                              />
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 4. Optional Event Add-Ons */}
              <div>
                <p className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] mb-2.5">
                  4. Optional Upgrades &amp; Live Stations
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CATERING_ADDONS.map((addon) => {
                    const checked = addonIds.includes(addon.id);
                    return (
                      <button
                        key={addon.id}
                        type="button"
                        role="checkbox"
                        aria-checked={checked}
                        data-testid={`catering-addon-${addon.id}`}
                        onClick={() => handleToggleAddon(addon.id)}
                        className={`rounded-2xl p-3.5 text-left border transition-all cursor-pointer flex items-start gap-2.5 ${
                          checked
                            ? 'bg-[#15803D]/8 dark:bg-[#15803D]/18 border-[#15803D] dark:border-[#4ADE80]'
                            : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/10 hover:border-[#EA580C]/50'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-md flex items-center justify-center shrink-0 mt-0.5 border ${
                            checked
                              ? 'bg-[#15803D] border-[#15803D] text-white'
                              : 'border-[#CBD5E1] dark:border-white/25'
                          }`}
                        >
                          {checked && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-snug">
                              {addon.name}
                            </p>
                            <span className="text-xs font-bold text-[#EA580C] dark:text-[#FB923C] tabular-nums shrink-0">
                              +{formatPrice(addon.price)}
                              {addon.pricingMode === 'per-guest' ? '/p' : '/day'}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#A8A29E] leading-snug">
                            {addon.description}
                          </p>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* 5. Staff & Chefs Tip System */}
              <div
                data-testid="catering-tip-selector"
                className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1.5">
                    <HeartHandshake className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>5. Tip for Catering Chefs &amp; Crew (Optional)</span>
                  </span>
                  <span className="text-xs font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                    {estimate.tipAmount > 0 ? `+${formatPrice(estimate.tipAmount)}` : 'No tip'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {CATERING_TIP_PRESETS.map((pct) => {
                    const active = tipMode === 'percent' && tipPercent === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        data-testid={`catering-tip-${pct}`}
                        onClick={() => {
                          setTipMode('percent');
                          setTipPercent(pct);
                        }}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer tabular-nums ${
                          active
                            ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                            : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#1C1917] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                        }`}
                      >
                        {pct === 0 ? 'No Tip' : `${pct}%`}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    data-testid="catering-tip-custom-btn"
                    onClick={() => setTipMode('custom')}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      tipMode === 'custom'
                        ? 'bg-[#EA580C] text-white border-[#EA580C] shadow-xs'
                        : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#1C1917] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                    }`}
                  >
                    Custom Rs.
                  </button>
                </div>

                {tipMode === 'custom' && (
                  <div className="flex items-center gap-2">
                    <label htmlFor="catering-custom-tip" className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] shrink-0">
                      Custom Tip (Rs.):
                    </label>
                    <input
                      id="catering-custom-tip"
                      data-testid="catering-custom-tip-input"
                      type="number"
                      min={0}
                      max={200000}
                      step={100}
                      value={customTipRaw}
                      onChange={(e) => setCustomTipRaw(e.target.value)}
                      placeholder="e.g. 2500"
                      className="w-36 rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-1.5 text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C] tabular-nums"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right Instant Live Quote & Proposal Form Pane */}
            <form
              onSubmit={handleSubmit}
              noValidate
              className="lg:w-[42%] lg:h-full lg:overflow-y-auto p-5 sm:p-6 flex flex-col gap-5 bg-white dark:bg-[#1C1917]"
            >
              <div className="space-y-4">
                {/* Live Instant Quote Card */}
                <div
                  data-testid="catering-estimate-summary"
                  className="rounded-2xl bg-[#1C1917] dark:bg-[#24201D] text-[#FAF8F5] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FB923C]">
                      <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Live Event Estimate</span>
                    </span>
                    <span className="text-xs text-[#FAF8F5]/75 tabular-nums">
                      {estimate.guestCount} guests · {estimate.days === 1 ? '1 day' : `${estimate.days} days`}
                    </span>
                  </div>

                  <div className="space-y-1 text-xs text-[#FAF8F5]/80 tabular-nums">
                    <div className="flex justify-between gap-2">
                      <span>
                        {selectedPackage.name} ({formatPrice(selectedPackage.pricePerGuest)} ×{' '}
                        {estimate.guestCount}
                        {estimate.days > 1 ? ` × ${estimate.days}d` : ''})
                      </span>
                      <span className="shrink-0">{formatPrice(estimate.packageSubtotal)}</span>
                    </div>
                    <div className="flex justify-between gap-2">
                      <span>
                        Selected Upgrades ({addonIds.length}
                        {estimate.days > 1 ? ` × ${estimate.days}d` : ''})
                      </span>
                      <span className="shrink-0">{formatPrice(estimate.addonsTotal)}</span>
                    </div>
                    {estimate.discountApplied && (
                      <div className="flex justify-between text-[#4ADE80] font-semibold">
                        <span>Bulk Savings ({BULK_DISCOUNT_MIN_GUESTS}+ guests · 10%)</span>
                        <span>-{formatPrice(estimate.bulkDiscount)}</span>
                      </div>
                    )}
                    {estimate.tipAmount > 0 && (
                      <div
                        data-testid="catering-estimate-tip-row"
                        className="flex justify-between text-[#FDBA74] font-semibold"
                      >
                        <span>
                          Catering Staff Tip{tipMode === 'percent' && tipPercent > 0 ? ` (${tipPercent}%)` : ''}
                        </span>
                        <span>+{formatPrice(estimate.tipAmount)}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-2.5 border-t border-white/15 flex items-baseline justify-between tabular-nums">
                    <div>
                      <p className="text-xs text-[#FAF8F5]/70">
                        Estimated Total ({estimate.days === 1 ? '1 Day' : `${estimate.days} Days`})
                      </p>
                      <p className="text-[11px] text-[#4ADE80]">
                        ~{formatPrice(estimate.perGuestPerDay)} / guest / day
                      </p>
                    </div>
                    <span
                      data-testid="catering-total-amount"
                      className="text-2xl font-extrabold text-white"
                    >
                      {formatPrice(estimate.total)}
                    </span>
                  </div>
                </div>

                {/* Contact & Event Form */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="catering-date"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Event Date
                    </label>
                    <input
                      id="catering-date"
                      type="date"
                      value={eventDate}
                      onChange={(e) => {
                        setEventDate(e.target.value);
                        if (errors.eventDate) {
                          setErrors((prev) => ({ ...prev, eventDate: undefined }));
                        }
                      }}
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                    />
                    {errors.eventDate && (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                        {errors.eventDate}
                      </p>
                    )}
                  </div>

                  <div>
                    <label
                      htmlFor="catering-name"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Your Name
                    </label>
                    <input
                      id="catering-name"
                      type="text"
                      value={contactName}
                      onChange={(e) => {
                        setContactName(e.target.value);
                        if (errors.contactName) {
                          setErrors((prev) => ({ ...prev, contactName: undefined }));
                        }
                      }}
                      placeholder="Devon Brooks"
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                    />
                    {errors.contactName && (
                      <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                        {errors.contactName}
                      </p>
                    )}
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="catering-venue"
                    className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                  >
                    Event Venue or Office Address
                  </label>
                  <input
                    id="catering-venue"
                    type="text"
                    value={venue}
                    onChange={(e) => {
                      setVenue(e.target.value);
                      if (errors.venue) {
                        setErrors((prev) => ({ ...prev, venue: undefined }));
                      }
                    }}
                    placeholder="e.g. Northline Studio Rooftop / Hyatt Banquet"
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                  />
                  {errors.venue && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      {errors.venue}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="catering-contact"
                    className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                  >
                    Phone Number or Email
                  </label>
                  <input
                    id="catering-contact"
                    type="text"
                    value={contactInfo}
                    onChange={(e) => {
                      setContactInfo(e.target.value);
                      if (errors.contactInfo) {
                        setErrors((prev) => ({ ...prev, contactInfo: undefined }));
                      }
                    }}
                    placeholder="e.g. 9841234567 or events@company.com"
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                  />
                  {errors.contactInfo && (
                    <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                      {errors.contactInfo}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="catering-notes"
                    className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                  >
                    Dietary &amp; Event Notes (Optional)
                  </label>
                  <input
                    id="catering-notes"
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g. 40% vegetarian, nut-free dessert table"
                    className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-[#1E293B]/8 dark:border-white/10 space-y-2">
                <button
                  type="submit"
                  data-testid="submit-catering-btn"
                  className="btn-shine w-full rounded-full bg-gradient-to-r from-[#EA580C] to-[#D9480F] hover:from-[#C2410C] hover:to-[#B43C08] text-white font-semibold py-3.5 px-6 text-sm shadow-md hover:shadow-lg transition-all cursor-pointer"
                >
                  Lock Estimate &amp; Request Proposal · {formatPrice(estimate.total)}
                </button>
                <p className="text-[11px] text-center text-[#64748B] dark:text-[#A8A29E]">
                  No upfront deposit required · Complimentary chef tasting available
                </p>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
