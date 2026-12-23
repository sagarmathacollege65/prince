import {
  CalendarCheck,
  ChevronDown,
  ChevronUp,
  Download,
  ReceiptText,
  RotateCcw,
  Search,
  ShoppingBag,
  UtensilsCrossed,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import type { MenuItem } from '../data/restaurantData';
import type { CateringInquiryRecord } from '../utils/catering';
import type { CompletedOrderReceipt, PaymentMethodId } from '../utils/checkout';
import { formatPrice } from '../utils/menu';
import type { TableReservationRecord } from '../utils/reservations';
import {
  buildStatementEntries,
  computeStatementSummary,
  filterStatementEntries,
  formatStatementCsv,
  type StatementFilterType,
  type StatementPaymentFilter,
  type UnifiedStatementEntry,
} from '../utils/statement';

interface StatementSectionProps {
  orders: CompletedOrderReceipt[];
  reservations: TableReservationRecord[];
  cateringInquiries: CateringInquiryRecord[];
  menuItems: MenuItem[];
  onReorderReceipt: (receipt: CompletedOrderReceipt) => void;
  onOpenTableBooking: () => void;
  onDownloadNotice: (count: number) => void;
}

const TYPE_TABS: Array<{ id: StatementFilterType; label: string }> = [
  { id: 'all', label: 'All Activity' },
  { id: 'order', label: 'Food Orders' },
  { id: 'reservation', label: 'Table Bookings' },
  { id: 'catering', label: 'Catering' },
];

const PAYMENT_OPTIONS: Array<{ id: StatementPaymentFilter; label: string }> = [
  { id: 'all', label: 'All Payment Methods' },
  { id: 'esewa', label: 'eSewa' },
  { id: 'khalti', label: 'Khalti' },
  { id: 'fonepay', label: 'Fonepay QR' },
  { id: 'card', label: 'Debit / Credit Card' },
  { id: 'cash', label: 'Cash / Table Bill' },
];

export function StatementSection({
  orders,
  reservations,
  cateringInquiries,
  menuItems,
  onReorderReceipt,
  onOpenTableBooking,
  onDownloadNotice,
}: StatementSectionProps) {
  const [typeFilter, setTypeFilter] = useState<StatementFilterType>('all');
  const [paymentFilter, setPaymentFilter] = useState<StatementPaymentFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const dishImageMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of menuItems) {
      map[item.id] = item.image;
    }
    return map;
  }, [menuItems]);

  const allEntries = useMemo(
    () => buildStatementEntries(orders, reservations, cateringInquiries, dishImageMap),
    [orders, reservations, cateringInquiries, dishImageMap],
  );

  const summary = useMemo(
    () => computeStatementSummary(orders, reservations, cateringInquiries),
    [orders, reservations, cateringInquiries],
  );

  const visibleEntries = useMemo(
    () =>
      filterStatementEntries(allEntries, {
        typeFilter,
        paymentFilter,
        query: searchQuery,
      }),
    [allEntries, typeFilter, paymentFilter, searchQuery],
  );

  const handleDownloadCsv = () => {
    const csv = formatStatementCsv(visibleEntries);
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `saffron-hearth-statement-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onDownloadNotice(visibleEntries.length);
  };

  const renderStatusText = (entry: UnifiedStatementEntry) => {
    if (entry.statusTone === 'paid') {
      return (
        <span className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80]">
          {entry.statusLabel}
        </span>
      );
    }
    if (entry.statusTone === 'confirmed') {
      return (
        <span className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C]">
          {entry.statusLabel}
        </span>
      );
    }
    return (
      <span className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E]">
        {entry.statusLabel}
      </span>
    );
  };

  return (
    <section
      id="statement"
      data-testid="statement-section"
      aria-labelledby="statement-heading"
      className="py-20 sm:py-24 bg-[#FAF8F5] dark:bg-[#12100E] border-t border-[#1E293B]/8 dark:border-white/8 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-semibold text-[#EA580C] dark:text-[#FB923C]">
              Payments &amp; Purchase Statement
            </p>
            <h2
              id="statement-heading"
              className="mt-2 font-[family-name:var(--font-display)] text-3xl sm:text-4xl font-bold tracking-tight text-[#1C1917] dark:text-[#FAF8F5] text-balance"
            >
              Everything you bought, paid, and booked—in one clear statement.
            </h2>
            <p className="mt-3 text-base text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
              Review itemized dishes, eSewa, Khalti, Fonepay QR, card, and cash receipts alongside
              your table passes and catering proposals.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={handleDownloadCsv}
              data-testid="download-statement-btn"
              className="inline-flex items-center gap-2 rounded-full border border-[#1E293B]/18 dark:border-white/18 bg-white dark:bg-[#1C1917] text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] dark:hover:text-[#FB923C] px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              <Download className="w-4 h-4" aria-hidden="true" />
              <span>Download CSV</span>
            </button>

            <button
              type="button"
              onClick={onOpenTableBooking}
              className="inline-flex items-center gap-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white px-5 py-2.5 text-xs sm:text-sm font-semibold shadow-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C]"
            >
              <CalendarCheck className="w-4 h-4" aria-hidden="true" />
              <span>Book a Table</span>
            </button>
          </div>
        </div>

        {/* 4-Column Statement Summary Metrics */}
        <dl
          data-testid="statement-summary-strip"
          className="mt-10 grid grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8 py-6 border-y border-[#1E293B]/10 dark:border-white/10"
        >
          <div>
            <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
              Total Paid (Orders &amp; Tables)
            </dt>
            <dd
              data-testid="statement-total-spent"
              className="mt-1.5 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
            >
              {formatPrice(summary.totalFoodSpent)}
            </dd>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
              {summary.foodOrderCount}{' '}
              {summary.foodOrderCount === 1 ? 'order' : 'orders'}
              {summary.reservationCount > 0
                ? ` · ${summary.reservationCount} paid ${summary.reservationCount === 1 ? 'table' : 'tables'}`
                : ''}
            </p>
          </div>

          <div>
            <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
              Dishes Purchased
            </dt>
            <dd
              data-testid="statement-dishes-count"
              className="mt-1.5 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums"
            >
              {summary.totalDishesPurchased}
            </dd>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#A8A29E]">
              Itemized wood-fired dishes
            </p>
          </div>

          <div>
            <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
              Table &amp; Event Passes
            </dt>
            <dd
              data-testid="statement-bookings-count"
              className="mt-1.5 font-[family-name:var(--font-display)] text-2xl sm:text-3xl font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums"
            >
              {summary.reservationCount + summary.cateringCount}
            </dd>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
              {summary.reservationCount} table · {summary.cateringCount} catering
            </p>
          </div>

          <div>
            <dt className="text-xs font-medium text-[#64748B] dark:text-[#A8A29E]">
              Payment Methods Used
            </dt>
            <dd className="mt-1.5 font-[family-name:var(--font-display)] text-xl sm:text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
              {summary.topPaymentMethodLabel}
            </dd>
            <p className="mt-1 text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
              {summary.paymentBreakdown.length > 0
                ? summary.paymentBreakdown
                    .map((item) => `${item.label} (${formatPrice(item.amount)})`)
                    .slice(0, 2)
                    .join(' · ')
                : 'Ready for your first checkout'}
            </p>
          </div>
        </dl>

        {/* Filter & Search Toolbar */}
        <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div
            role="tablist"
            aria-label="Filter statement by activity type"
            className="flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 w-fit"
          >
            {TYPE_TABS.map((tab) => {
              const active = typeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  data-testid={`statement-tab-${tab.id}`}
                  onClick={() => {
                    setTypeFilter(tab.id);
                    if (tab.id === 'catering') {
                      setPaymentFilter('all');
                    }
                  }}
                  className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#1C1917] dark:bg-[#EA580C] text-white shadow-xs'
                      : 'text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
            <div className="relative">
              <label htmlFor="statement-payment-filter" className="sr-only">
                Filter by payment method
              </label>
              <select
                id="statement-payment-filter"
                data-testid="statement-payment-select"
                value={paymentFilter}
                onChange={(e) => setPaymentFilter(e.target.value as StatementPaymentFilter)}
                className="w-full sm:w-48 rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/14 dark:border-white/14 px-3.5 py-2.5 text-xs font-semibold text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
              >
                {PAYMENT_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="relative sm:w-64">
              <label htmlFor="statement-search" className="sr-only">
                Search statement by dish, receipt ID, or payment method
              </label>
              <Search
                className="w-4 h-4 text-[#64748B] dark:text-[#A8A29E] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                id="statement-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search dish, #ID, eSewa, pool..."
                className="w-full rounded-xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/14 dark:border-white/14 pl-9 pr-3.5 py-2.5 text-xs text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/75 dark:placeholder:text-[#A8A29E]/75 focus:outline-none focus:border-[#EA580C]"
              />
            </div>
          </div>
        </div>

        {/* Statement Ledger Container */}
        <div className="mt-6 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 shadow-xs overflow-hidden">
          {/* Desktop Column Labels */}
          <div className="hidden md:grid md:grid-cols-12 gap-4 px-6 py-3.5 bg-[#FAF8F5]/80 dark:bg-[#161412] border-b border-[#1E293B]/8 dark:border-white/10 text-xs font-semibold text-[#64748B] dark:text-[#A8A29E]">
            <div className="col-span-5">What You Bought / Booked</div>
            <div className="col-span-3">Payment &amp; Status</div>
            <div className="col-span-2">Reference &amp; Time</div>
            <div className="col-span-2 text-right">Amount</div>
          </div>

          {visibleEntries.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <ReceiptText
                className="w-10 h-10 mx-auto text-[#64748B]/60 dark:text-[#A8A29E]/60"
                aria-hidden="true"
              />
              <h3 className="mt-3 font-[family-name:var(--font-display)] text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                No matching statement records
              </h3>
              <p className="mt-1.5 text-sm text-[#64748B] dark:text-[#A8A29E]">
                Try clearing your filters or place a new order from our wood-fired menu.
              </p>
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setPaymentFilter('all');
                  setSearchQuery('');
                }}
                className="mt-4 rounded-full border border-[#EA580C] text-[#EA580C] hover:bg-[#EA580C] hover:text-white px-5 py-2 text-xs font-semibold transition-colors cursor-pointer"
              >
                Reset Statement Filters
              </button>
            </div>
          ) : (
            <ul
              data-testid="statement-ledger-list"
              className="divide-y divide-[#1E293B]/8 dark:divide-white/10"
            >
              {visibleEntries.map((entry) => {
                const isExpanded = expandedId === entry.id;
                return (
                  <li key={entry.id} data-testid={`statement-row-${entry.kind}`}>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() => setExpandedId(isExpanded ? null : entry.id)}
                      className="w-full text-left px-5 sm:px-6 py-4 hover:bg-[#FAF8F5]/70 dark:hover:bg-white/[0.03] transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#EA580C]"
                    >
                      <div className="grid grid-cols-1 md:grid-cols-12 gap-3 md:gap-4 items-center">
                        {/* What You Bought / Booked */}
                        <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                          {entry.thumbnailUrl ? (
                            <img
                              src={entry.thumbnailUrl}
                              alt={entry.title}
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-xl object-cover shrink-0 bg-[#1C1917]/10"
                            />
                          ) : (
                            <span className="w-12 h-12 rounded-xl bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                              {entry.kind === 'order' ? (
                                <ShoppingBag className="w-5 h-5" aria-hidden="true" />
                              ) : (
                                <UtensilsCrossed className="w-5 h-5" aria-hidden="true" />
                              )}
                            </span>
                          )}
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                              {entry.title}
                            </p>
                            <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                              {entry.subtitle}
                            </p>
                          </div>
                        </div>

                        {/* Payment Method & Status */}
                        <div className="md:col-span-3 flex flex-wrap md:flex-col gap-x-2 gap-y-0.5 text-xs">
                          <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            {entry.paymentLabel}
                          </span>
                          <span className="md:hidden text-[#64748B]" aria-hidden="true">
                            ·
                          </span>
                          {renderStatusText(entry)}
                        </div>

                        {/* Ref & Date */}
                        <div className="md:col-span-2 flex items-center md:flex-col md:items-start gap-x-2 text-xs text-[#64748B] dark:text-[#A8A29E]">
                          <span className="font-semibold text-[#1C1917] dark:text-[#E7E5E4] tabular-nums">
                            {entry.refCode}
                          </span>
                          <span className="md:hidden" aria-hidden="true">
                            ·
                          </span>
                          <span className="truncate">{entry.dateTimeLabel}</span>
                        </div>

                        {/* Amount + Expand */}
                        <div className="md:col-span-2 flex items-center justify-between md:justify-end gap-3">
                          <span className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
                            {entry.amountLabel}
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#EA580C] dark:text-[#FB923C]">
                            <span>{isExpanded ? 'Hide' : 'Details'}</span>
                            {isExpanded ? (
                              <ChevronUp className="w-4 h-4" aria-hidden="true" />
                            ) : (
                              <ChevronDown className="w-4 h-4" aria-hidden="true" />
                            )}
                          </span>
                        </div>
                      </div>
                    </button>

                    {/* Expanded Itemized Statement Details */}
                    {isExpanded && (
                      <div
                        data-testid="statement-expanded-details"
                        className="px-5 sm:px-6 pb-5 pt-2 bg-[#FAF8F5]/65 dark:bg-[#141210] border-t border-[#1E293B]/6 dark:border-white/8"
                      >
                        {entry.orderReceipt && (
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 pt-2">
                            <div className="lg:col-span-7 space-y-2.5">
                              <p className="text-xs font-bold text-[#64748B] dark:text-[#A8A29E]">
                                Itemized Dishes Purchased
                              </p>
                              <ul className="divide-y divide-[#1E293B]/8 dark:divide-white/8 text-sm">
                                {entry.orderReceipt.items.map((item) => (
                                  <li
                                    key={`${entry.id}-${item.id}`}
                                    className="py-2 flex items-center justify-between gap-4"
                                  >
                                    <span className="text-[#1C1917] dark:text-[#FAF8F5]">
                                      <span className="font-bold text-[#EA580C] dark:text-[#FB923C] mr-2 tabular-nums">
                                        {item.quantity}×
                                      </span>
                                      {item.name}
                                      <span className="ml-2 text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                                        ({formatPrice(item.unitPrice)} each)
                                      </span>
                                    </span>
                                    <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums shrink-0">
                                      {formatPrice(item.unitPrice * item.quantity)}
                                    </span>
                                  </li>
                                ))}
                              </ul>
                              {entry.orderReceipt.complimentaryReward && (
                                <div
                                  data-testid="statement-complimentary-reward"
                                  className="rounded-xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/30 p-3 space-y-1 text-xs"
                                >
                                  <p className="font-bold text-[#15803D] dark:text-[#4ADE80]">
                                    Table Timer Guarantee Reward · Ticket #
                                    {entry.orderReceipt.complimentaryReward.ticketId} (Rs. 0 FREE)
                                  </p>
                                  <p className="text-[#1C1917] dark:text-[#FAF8F5]">
                                    1× {entry.orderReceipt.complimentaryReward.pizzaName} +{' '}
                                    {entry.orderReceipt.complimentaryReward.drinkNames.join(' & ')}
                                  </p>
                                </div>
                              )}
                              {entry.orderReceipt.specialNote && (
                                <p className="text-xs text-[#64748B] dark:text-[#A8A29E]">
                                  <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                                    Note:
                                  </strong>{' '}
                                  {entry.orderReceipt.specialNote}
                                </p>
                              )}
                            </div>

                            <div className="lg:col-span-5 flex flex-col justify-between gap-4 lg:border-l lg:border-[#1E293B]/10 dark:lg:border-white/10 lg:pl-6">
                              <div className="space-y-1.5 text-xs sm:text-sm tabular-nums">
                                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                                  <span>Subtotal</span>
                                  <span>{formatPrice(entry.orderReceipt.totals.subtotal)}</span>
                                </div>
                                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                                  <span>Delivery / Service Fee</span>
                                  <span>
                                    {entry.orderReceipt.totals.deliveryFee === 0
                                      ? 'Free'
                                      : formatPrice(entry.orderReceipt.totals.deliveryFee)}
                                  </span>
                                </div>
                                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                                  <span>Hospitality Tax (8%)</span>
                                  <span>{formatPrice(entry.orderReceipt.totals.tax)}</span>
                                </div>
                                {(entry.orderReceipt.totals.tipAmount ?? 0) > 0 && (
                                  <div className="flex justify-between text-[#EA580C] dark:text-[#FB923C] font-semibold">
                                    <span>Staff Tip</span>
                                    <span>+{formatPrice(entry.orderReceipt.totals.tipAmount)}</span>
                                  </div>
                                )}
                                <div className="pt-2 border-t border-[#1E293B]/10 dark:border-white/10 flex justify-between font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                                  <span>Total ({entry.paymentLabel})</span>
                                  <span>{formatPrice(entry.orderReceipt.totals.total)}</span>
                                </div>
                                {entry.orderReceipt.funPayerName && (
                                  <p className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] pt-1">
                                    Spin-the-Wheel Pick: {entry.orderReceipt.funPayerName}
                                    {entry.orderReceipt.funPayerCharacter
                                      ? ` (${entry.orderReceipt.funPayerCharacter})`
                                      : ''}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => onReorderReceipt(entry.orderReceipt!)}
                                className="inline-flex items-center justify-center gap-2 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white px-4 py-2 text-xs font-semibold transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Reorder These Dishes to Cart</span>
                              </button>
                            </div>
                          </div>
                        )}

                        {entry.reservationRecord && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 text-xs sm:text-sm">
                            <div className="space-y-1">
                              <p className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                Guest: {entry.reservationRecord.guestName} ·{' '}
                                {entry.reservationRecord.guestPhone}
                              </p>
                              <p className="text-[#64748B] dark:text-[#A8A29E]">
                                {entry.itemSummary} · Tables{' '}
                                {entry.reservationRecord.tableIds.join(', ')}
                                {entry.reservationRecord.durationLabel
                                  ? ` · ${entry.reservationRecord.durationLabel}`
                                  : ''}
                                {entry.reservationRecord.specialNote
                                  ? ` · Note: ${entry.reservationRecord.specialNote}`
                                  : ''}
                              </p>
                              {entry.reservationRecord.tablePins &&
                                Object.keys(entry.reservationRecord.tablePins).length > 0 && (
                                  <p className="text-xs font-mono text-[#EA580C] dark:text-[#FB923C]">
                                    Table Ordering PIN:{' '}
                                    {Object.entries(entry.reservationRecord.tablePins)
                                      .map(([tid, pin]) => `${tid} (${pin})`)
                                      .join(' · ')}
                                  </p>
                                )}
                            </div>
                            <span className="text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] shrink-0 tabular-nums">
                              {entry.reservationRecord.bookingFee > 0
                                ? `Request Sent · Paid ${formatPrice(entry.reservationRecord.bookingFee)} (${entry.reservationRecord.paymentLabel})`
                                : 'Instant Floorplan Hold · Zero Fee'}
                            </span>
                          </div>
                        )}

                        {entry.cateringRecord && (
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2 text-xs sm:text-sm">
                            <div className="space-y-1">
                              <p className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                                Contact: {entry.cateringRecord.contactName} (
                                {entry.cateringRecord.contactInfo}) ·{' '}
                                {(entry.cateringRecord.days ?? 1) === 1
                                  ? '1 Day'
                                  : `${entry.cateringRecord.days} Days`}
                              </p>
                              <p className="text-[#64748B] dark:text-[#A8A29E]">
                                {entry.itemSummary}
                              </p>
                            </div>
                            <span className="text-xs font-bold text-[#EA580C] dark:text-[#FB923C] tabular-nums shrink-0">
                              Est. {formatPrice(entry.cateringRecord.estimate.total)}
                            </span>
                          </div>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
