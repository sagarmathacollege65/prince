import {
  Banknote,
  BedDouble,
  Check,
  CheckCircle2,
  Clock,
  CreditCard,
  Dices,
  Gift,
  HeartHandshake,
  Home,
  KeyRound,
  MapPin,
  Minus,
  Navigation,
  Pizza,
  Plus,
  QrCode,
  ScanLine,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Trash2,
  Truck,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { MenuItem } from '../data/restaurantData';
import {
  DEFAULT_PROMO_CODES,
  evaluatePromoDiscountWithList,
  type AdminPromoCode,
  type StoreSettings,
} from '../utils/admin';
import type { SignedInUser } from '../utils/auth';
import {
  CHECKOUT_TIP_PRESETS,
  FREE_DELIVERY_THRESHOLD,
  QUICK_ROOM_NUMBERS,
  QUICK_TABLE_NUMBERS,
  computeCheckoutTip,
  computeOrderTotals,
  formatFulfillmentSummary,
  generateOrderId,
  getPaymentDisplayLabel,
  isUsingSavedHomeLocation,
  requiresLiveGoogleLocationForCod,
  validateCheckoutInput,
  type CheckoutValidationErrors,
  type CompletedOrderReceipt,
  type DeliveryLocationMode,
  type FulfillmentType,
  type LiveGoogleLocation,
  type PaymentMethodId,
  type TableVerificationMethod,
} from '../utils/checkout';
import {
  convertNprToUsd,
  formatPayableCurrency,
  formatUsd,
  type PaymentCurrency,
} from '../utils/currency';
import { formatPrice, type TastingTray } from '../utils/menu';
import {
  buildTableQrToken,
  getTableById,
  getZoneMeta,
  verifyTableByPin,
  verifyTableByQrToken,
  type TableReservationRecord,
} from '../utils/reservations';
import {
  SANTA_GIFT_OFFER,
  computePromoDiscount,
  validatePromoCode,
} from '../utils/santaOffer';
import { computeTableTimerAllocation, formatMmSs } from '../utils/tableTimer';
import { LiveGoogleLocationPicker } from './LiveGoogleLocationPicker';
import { PaymentCurrencyConverter, useLiveExchangeRate } from './PaymentCurrencyConverter';
import { TableBillSpinWheel } from './TableBillSpinWheel';

interface CartCheckoutModalProps {
  isOpen: boolean;
  tray: TastingTray;
  menuItems: MenuItem[];
  user: SignedInUser | null;
  reservations?: TableReservationRecord[];
  lastReceipt: CompletedOrderReceipt | null;
  appliedPromoCode?: string | null;
  promoCodes?: AdminPromoCode[];
  storeSettings?: StoreSettings;
  onChangePromoCode?: (code: string | null) => void;
  onClose: () => void;
  onAddDish: (item: MenuItem) => void;
  onRemoveDish: (item: MenuItem) => void;
  onClearTray: () => void;
  onPlaceOrder: (receipt: CompletedOrderReceipt) => void;
  onViewStatement?: () => void;
  onRequestLogin?: () => void;
}

const FULFILLMENT_OPTIONS: {
  id: FulfillmentType;
  label: string;
  subtitle: string;
}[] = [
  { id: 'delivery', label: 'Food Delivery', subtitle: 'Doorstep · 25–30 min' },
  { id: 'table', label: 'Table Number', subtitle: 'Dine-in service' },
  { id: 'room', label: 'Room Service', subtitle: 'Hotel room tray' },
];

export function CartCheckoutModal({
  isOpen,
  tray,
  menuItems,
  user,
  reservations = [],
  lastReceipt,
  appliedPromoCode = null,
  promoCodes,
  storeSettings,
  onChangePromoCode,
  onClose,
  onAddDish,
  onRemoveDish,
  onClearTray,
  onPlaceOrder,
  onViewStatement,
  onRequestLogin,
}: CartCheckoutModalProps) {
  const [fulfillmentType, setFulfillmentType] = useState<FulfillmentType>('delivery');
  const [deliveryLocationMode, setDeliveryLocationMode] = useState<DeliveryLocationMode>(
    user?.homeLocation ? 'home' : 'outside',
  );
  const [liveGoogleLocation, setLiveGoogleLocation] = useState<LiveGoogleLocation | null>(null);
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [deliveryPhone, setDeliveryPhone] = useState('');
  const [tableNumber, setTableNumber] = useState('');
  const [tableVerifyMode, setTableVerifyMode] = useState<TableVerificationMethod>('qr');
  const [tablePinInput, setTablePinInput] = useState('');
  const [tableQrInput, setTableQrInput] = useState('');
  const [tableVerified, setTableVerified] = useState(false);
  const [verifiedMethod, setVerifiedMethod] = useState<TableVerificationMethod | undefined>(
    undefined,
  );
  const [tableVerifyFeedback, setTableVerifyFeedback] = useState<string | null>(null);
  const [roomNumber, setRoomNumber] = useState('');
  const [specialNote, setSpecialNote] = useState('');

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethodId>('esewa');
  const [payCurrency, setPayCurrency] = useState<PaymentCurrency>('NPR');
  const [tipMode, setTipMode] = useState<'percent' | 'custom'>('percent');
  const [tipPercent, setTipPercent] = useState<number>(0);
  const [customTipRaw, setCustomTipRaw] = useState<string>('');
  const [showTableSpinGame, setShowTableSpinGame] = useState<boolean>(false);
  const [funPayerName, setFunPayerName] = useState<string | undefined>(undefined);
  const [funPayerCharacter, setFunPayerCharacter] = useState<string | undefined>(undefined);
  const [walletNumber, setWalletNumber] = useState('');
  const [cardholderName, setCardholderName] = useState('');
  const [cardLast4, setCardLast4] = useState('');
  const [errors, setErrors] = useState<CheckoutValidationErrors>({});
  const [activeReceipt, setActiveReceipt] = useState<CompletedOrderReceipt | null>(null);
  const [promoInput, setPromoInput] = useState('');
  const [promoError, setPromoError] = useState<string | null>(null);

  const { rateInfo, isRefreshing, refreshRate } = useLiveExchangeRate(isOpen);

  const savedHomeLocation = user?.homeLocation?.trim() ?? '';

  const suggestedTables = useMemo(() => {
    const bookedIds = reservations.flatMap((r) => r.tableIds);
    const merged = Array.from(new Set([...bookedIds, ...QUICK_TABLE_NUMBERS]));
    return merged.slice(0, 8);
  }, [reservations]);

  useEffect(() => {
    if (!isOpen) return;
    setErrors({});
    setPayCurrency('NPR');
    if (user?.name && !cardholderName) {
      setCardholderName(user.name);
    }
    if (user?.homeLocation?.trim()) {
      setDeliveryLocationMode('home');
    }
  }, [isOpen, user?.name, user?.homeLocation]);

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

  if (!isOpen) return null;

  const cartLines = menuItems
    .filter((item) => (tray[item.id] ?? 0) > 0)
    .map((item) => ({
      item,
      quantity: tray[item.id] ?? 0,
      lineTotal: Math.round(item.price * (tray[item.id] ?? 0) * 100) / 100,
    }));

  const totalItemCount = cartLines.reduce((sum, line) => sum + line.quantity, 0);
  const subtotal = Math.round(
    cartLines.reduce((sum, line) => sum + line.lineTotal, 0) * 100,
  ) / 100;
  const activePromoList = promoCodes && promoCodes.length > 0 ? promoCodes : DEFAULT_PROMO_CODES;
  const activeFreeThreshold = storeSettings?.freeDeliveryThreshold ?? FREE_DELIVERY_THRESHOLD;
  const activeDeliveryFee = storeSettings?.standardDeliveryFee;
  const kitchenClosed = storeSettings?.kitchenStatus === 'closed';

  const computedTip = computeCheckoutTip(subtotal, tipMode, tipPercent, customTipRaw);
  const promoEval = appliedPromoCode
    ? evaluatePromoDiscountWithList(subtotal, appliedPromoCode, activePromoList)
    : null;
  const promoDiscount = promoEval ? promoEval.discount : computePromoDiscount(subtotal, appliedPromoCode);
  const totals = computeOrderTotals(subtotal, fulfillmentType, computedTip, promoDiscount, {
    deliveryFeeOverride: activeDeliveryFee,
    freeDeliveryThresholdOverride: activeFreeThreshold,
  });
  const remainingForFreeDelivery = Math.max(
    0,
    Math.round((activeFreeThreshold - subtotal) * 100) / 100,
  );
  const activeVerifiedTable = tableNumber ? getTableById(tableNumber) : undefined;
  const tableTimerAllocation = computeTableTimerAllocation(
    cartLines.map((line) => ({
      id: line.item.id,
      name: line.item.name,
      quantity: line.quantity,
      timerMinutes: line.item.timerMinutes,
    })),
  );

  const usingSavedHome = isUsingSavedHomeLocation({
    fulfillmentType,
    deliveryLocationMode,
    savedHomeLocation,
  });

  const needsCodLiveLocation = requiresLiveGoogleLocationForCod({
    fulfillmentType,
    paymentMethod,
    deliveryLocationMode,
    savedHomeLocation,
  });

  const handleFulfillmentChange = (next: FulfillmentType) => {
    setFulfillmentType(next);
    setTableVerifyFeedback(null);
    setErrors((prev) => ({
      ...prev,
      deliveryAddress: undefined,
      deliveryPhone: undefined,
      liveGoogleLocation: undefined,
      tableNumber: undefined,
      tableVerification: undefined,
      roomNumber: undefined,
    }));
  };

  const handleDeliveryLocationModeChange = (next: DeliveryLocationMode) => {
    setDeliveryLocationMode(next);
    setErrors((prev) => ({
      ...prev,
      deliveryAddress: undefined,
      liveGoogleLocation: undefined,
    }));
  };

  const handleSelectTableForPin = (nextTableId: string) => {
    setTableNumber(nextTableId);
    setTableVerified(false);
    setVerifiedMethod(undefined);
    setTableVerifyFeedback(null);
    setTablePinInput('');
    setErrors((prev) => ({ ...prev, tableNumber: undefined, tableVerification: undefined }));
  };

  const handleVerifyPin = () => {
    const check = verifyTableByPin(tableNumber, tablePinInput);
    if (!check.valid || !check.table) {
      setTableVerified(false);
      setVerifiedMethod(undefined);
      setTableVerifyFeedback(check.error ?? 'Could not verify table PIN.');
      return;
    }
    setTableNumber(check.table.id);
    setTableVerified(true);
    setVerifiedMethod('pin');
    setTableVerifyFeedback(null);
    setErrors((prev) => ({ ...prev, tableNumber: undefined, tableVerification: undefined }));
  };

  const handleVerifyQr = (tokenOverride?: string) => {
    const token = tokenOverride ?? tableQrInput;
    const check = verifyTableByQrToken(token);
    if (!check.valid || !check.table) {
      setTableVerified(false);
      setVerifiedMethod(undefined);
      setTableVerifyFeedback(check.error ?? 'Invalid Table QR code.');
      return;
    }
    setTableQrInput(token);
    setTableNumber(check.table.id);
    setTableVerified(true);
    setVerifiedMethod('qr');
    setTableVerifyFeedback(null);
    setErrors((prev) => ({ ...prev, tableNumber: undefined, tableVerification: undefined }));
  };

  const handleResetTableVerification = () => {
    setTableVerified(false);
    setVerifiedMethod(undefined);
    setTablePinInput('');
    setTableQrInput('');
    setTableVerifyFeedback(null);
  };

  const handlePaymentChange = (next: PaymentMethodId) => {
    setPaymentMethod(next);
    setErrors((prev) => ({
      ...prev,
      walletNumber: undefined,
      cardholderName: undefined,
      cardLast4: undefined,
      liveGoogleLocation: undefined,
    }));
  };

  const handleSubmitOrder = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (cartLines.length === 0 || kitchenClosed) return;

    const validation = validateCheckoutInput({
      fulfillmentType,
      deliveryLocationMode,
      savedHomeLocation,
      liveGoogleLocation,
      deliveryAddress,
      deliveryPhone,
      tableNumber,
      tableVerified,
      tableVerificationMethod: verifiedMethod,
      roomNumber,
      specialNote,
      paymentMethod,
      walletNumber,
      cardholderName,
      cardLast4,
    });

    if (!validation.valid) {
      setErrors(validation.errors);
      return;
    }

    const convertedUsdTotal = convertNprToUsd(totals.total, rateInfo.nprPerUsd);

    const receipt: CompletedOrderReceipt = {
      orderId: generateOrderId(),
      placedAt: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      items: cartLines.map((line) => ({
        id: line.item.id,
        name: line.item.name,
        quantity: line.quantity,
        unitPrice: line.item.price,
        timerMinutes: line.item.timerMinutes,
      })),
      fulfillmentType,
      fulfillmentLabel: formatFulfillmentSummary({
        fulfillmentType,
        deliveryLocationMode,
        savedHomeLocation,
        liveGoogleLocation: needsCodLiveLocation ? liveGoogleLocation : null,
        deliveryAddress,
        tableNumber,
        roomNumber,
        tableVerificationMethod: verifiedMethod,
      }),
      deliveryLocationMode: fulfillmentType === 'delivery' ? deliveryLocationMode : undefined,
      liveGoogleLocation: needsCodLiveLocation ? liveGoogleLocation : undefined,
      tableVerificationMethod: fulfillmentType === 'table' ? verifiedMethod : undefined,
      paymentMethod,
      paymentLabel: getPaymentDisplayLabel(paymentMethod, fulfillmentType),
      paidCurrency: payCurrency,
      exchangeRateNprPerUsd: payCurrency === 'USD' ? rateInfo.nprPerUsd : undefined,
      paidUsdTotal: payCurrency === 'USD' ? convertedUsdTotal : undefined,
      funPayerName: fulfillmentType === 'table' ? funPayerName : undefined,
      funPayerCharacter: fulfillmentType === 'table' ? funPayerCharacter : undefined,
      promoCode: promoDiscount > 0 && appliedPromoCode ? appliedPromoCode : undefined,
      totals,
      specialNote: specialNote.trim(),
      orderStatus: 'new',
      customerName: user?.name || cardholderName.trim() || undefined,
      customerPhone: deliveryPhone.trim() || walletNumber.trim() || undefined,
    };

    setErrors({});
    setActiveReceipt(receipt);
    onPlaceOrder(receipt);
  };

  const payableTotalLabel = formatPayableCurrency(totals.total, payCurrency, rateInfo.nprPerUsd);

  const getCtaLabel = () => {
    const amount = payableTotalLabel;
    switch (paymentMethod) {
      case 'esewa':
        return `Pay with eSewa · ${amount}`;
      case 'khalti':
        return `Pay with Khalti · ${amount}`;
      case 'fonepay':
        return `Confirm Fonepay QR · ${amount}`;
      case 'card':
        return `Pay by Card · ${amount}`;
      case 'cash':
        if (fulfillmentType === 'table') return `Place Table Order · ${amount}`;
        if (fulfillmentType === 'room') return `Place Room Order · ${amount}`;
        return `Place Delivery Order · ${amount}`;
    }
  };

  const cashLabel =
    fulfillmentType === 'table'
      ? 'Pay at Table'
      : fulfillmentType === 'room'
        ? 'Room Bill / Cash'
        : 'Cash on Delivery';

  const cashSubtitle =
    fulfillmentType === 'table'
      ? 'Cash or card machine at table'
      : fulfillmentType === 'room'
        ? 'Add to hotel folio or pay cash'
        : 'Pay cash or POS at your doorstep';

  const handleCloseDrawer = () => {
    setActiveReceipt(null);
    onClose();
  };

  const showingReceipt = activeReceipt !== null;

  return (
    <div
      className="fixed inset-0 z-[60] flex justify-end bg-[#1C1917]/75"
      onClick={handleCloseDrawer}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="cart-checkout-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-xl h-full bg-[#FAF8F5] dark:bg-[#171412] text-[#1E293B] dark:text-[#FAF8F5] shadow-2xl border-l border-[#1E293B]/10 dark:border-white/12 flex flex-col overflow-hidden"
      >
        {/* Drawer Header */}
        <div className="px-5 sm:px-6 py-4 bg-white dark:bg-[#1C1917] border-b border-[#1E293B]/10 dark:border-white/10 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span
              className="w-10 h-10 rounded-xl bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0"
              aria-hidden="true"
            >
              {showingReceipt ? (
                <CheckCircle2 className="w-5 h-5 text-[#15803D] dark:text-[#4ADE80]" />
              ) : (
                <ShoppingBag className="w-5 h-5" />
              )}
            </span>
            <div className="min-w-0">
              <h2
                id="cart-checkout-title"
                className="font-[family-name:var(--font-display)] text-xl font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate"
              >
                {showingReceipt ? 'Order Confirmed!' : 'Your Order & Checkout'}
              </h2>
              <p className="text-xs text-[#64748B] dark:text-[#A8A29E] truncate">
                {showingReceipt
                  ? `Ticket #${activeReceipt.orderId} · Sent live to the wood-fired hearth`
                  : user
                    ? `Ordering as ${user.name} · Choose delivery, table, or room`
                    : 'Choose food delivery, table number, or room service'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseDrawer}
            aria-label="Close order cart"
            className="w-9 h-9 rounded-full text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5] hover:bg-[#1E293B]/6 dark:hover:bg-white/10 flex items-center justify-center transition-colors shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Receipt View */}
        {showingReceipt && activeReceipt ? (
          <div
            data-testid="order-confirmation-receipt"
            className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-5"
          >
            <div className="rounded-2xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/25 dark:border-[#4ADE80]/30 p-5 flex items-start gap-3.5">
              <span className="w-10 h-10 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                <Sparkles className="w-5 h-5" aria-hidden="true" />
              </span>
              <div>
                <h3 className="font-[family-name:var(--font-display)] text-lg font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  Thank you{user ? `, ${user.name.split(' ')[0]}` : ''}! Your feast is on the fire.
                </h3>
                <p className="mt-1 text-sm text-[#1E293B]/85 dark:text-[#E7E5E4] leading-relaxed">
                  Our chefs just received ticket{' '}
                  <strong className="text-[#15803D] dark:text-[#4ADE80]">
                    #{activeReceipt.orderId}
                  </strong>{' '}
                  at {activeReceipt.placedAt}. Sit back, smile, and get ready for warm wood-fired
                  flavors.
                </p>
              </div>
            </div>

            {activeReceipt.fulfillmentType === 'table' && (() => {
              const receiptTimerAllocation = computeTableTimerAllocation(activeReceipt.items);
              return (
                <div
                  data-testid="receipt-table-timer-callout"
                  className="rounded-2xl bg-[#FFF7ED] dark:bg-[#261B13] border border-[#EA580C]/35 p-4 flex items-start justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <span className="w-9 h-9 rounded-xl bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                      <Clock className="w-4.5 h-4.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        {receiptTimerAllocation.totalMinutes}-Minute Table Timer Started!
                      </p>
                      <p className="mt-0.5 text-xs text-[#64748B] dark:text-[#D6D3D1] leading-relaxed">
                        Calculated for {receiptTimerAllocation.totalItems}{' '}
                        {receiptTimerAllocation.totalItems === 1 ? 'dish' : 'dishes'}. If your food
                        takes more than{' '}
                        <strong className="tabular-nums">
                          {formatMmSs(receiptTimerAllocation.durationMs)}
                        </strong>
                        , you automatically unlock a{' '}
                        <strong className="text-[#15803D] dark:text-[#4ADE80]">
                          FREE Wood-Fired Pizza &amp; Chilled Drinks
                        </strong>
                        !
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    data-testid="receipt-track-table-timer-btn"
                    onClick={handleCloseDrawer}
                    className="rounded-xl bg-[#EA580C] hover:bg-[#C2410C] text-white px-3 py-2 text-xs font-semibold shrink-0 transition-colors cursor-pointer"
                  >
                    Track Timer
                  </button>
                </div>
              );
            })()}

            <div className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-[#1E293B]/8 dark:border-white/10">
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#A8A29E]">
                    Fulfillment
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                    {activeReceipt.fulfillmentLabel}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] uppercase tracking-wider font-semibold text-[#64748B] dark:text-[#A8A29E]">
                    Payment Method
                  </p>
                  <p className="mt-1 text-sm font-semibold text-[#15803D] dark:text-[#4ADE80]">
                    {activeReceipt.paymentLabel}
                  </p>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] mb-2.5">
                  Order Items
                </p>
                <ul className="space-y-2 text-sm">
                  {activeReceipt.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex items-center justify-between gap-3 text-[#1C1917] dark:text-[#FAF8F5]"
                    >
                      <span>
                        <span className="font-semibold text-[#EA580C] dark:text-[#FB923C] mr-2">
                          {item.quantity}×
                        </span>
                        {item.name}
                      </span>
                      <span className="font-semibold tabular-nums shrink-0">
                        {formatPrice(item.unitPrice * item.quantity)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              {activeReceipt.specialNote && (
                <div className="rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] px-3.5 py-2.5 text-xs text-[#64748B] dark:text-[#A8A29E]">
                  <strong className="text-[#1C1917] dark:text-[#FAF8F5]">Kitchen note:</strong>{' '}
                  {activeReceipt.specialNote}
                </div>
              )}

              {activeReceipt.funPayerName && (
                <div
                  data-testid="receipt-fun-payer-badge"
                  className="rounded-xl bg-[#FFF7ED] dark:bg-[#261B13] border border-[#EA580C]/30 px-3.5 py-2.5 text-xs text-[#1C1917] dark:text-[#FAF8F5] flex items-center gap-2"
                >
                  <Dices className="w-4 h-4 text-[#EA580C] shrink-0" aria-hidden="true" />
                  <span>
                    <strong>Spin-the-Wheel Hero:</strong> {activeReceipt.funPayerName}
                    {activeReceipt.funPayerCharacter
                      ? ` (${activeReceipt.funPayerCharacter})`
                      : ''}{' '}
                    — tonight&apos;s lucky treat payer (just for fun!)
                  </span>
                </div>
              )}

              <div className="pt-3 border-t border-[#1E293B]/8 dark:border-white/10 space-y-1.5 text-sm tabular-nums">
                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                  <span>Subtotal</span>
                  <span>{formatPrice(activeReceipt.totals.subtotal)}</span>
                </div>
                {(activeReceipt.totals.discountAmount ?? 0) > 0 && (
                  <div
                    data-testid="receipt-promo-row"
                    className="flex justify-between text-[#15803D] dark:text-[#4ADE80] font-semibold"
                  >
                    <span>
                      Santa&apos;s Gift{activeReceipt.promoCode ? ` (${activeReceipt.promoCode})` : ''}
                    </span>
                    <span>-{formatPrice(activeReceipt.totals.discountAmount ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                  <span>Delivery / Service Fee</span>
                  <span className={activeReceipt.totals.deliveryFee === 0 ? 'text-[#15803D] dark:text-[#4ADE80] font-semibold' : ''}>
                    {activeReceipt.totals.deliveryFee === 0
                      ? 'Free'
                      : formatPrice(activeReceipt.totals.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                  <span>Hospitality Tax (8%)</span>
                  <span>{formatPrice(activeReceipt.totals.tax)}</span>
                </div>
                {activeReceipt.totals.tipAmount > 0 && (
                  <div
                    data-testid="receipt-tip-row"
                    className="flex justify-between text-[#EA580C] dark:text-[#FB923C] font-semibold"
                  >
                    <span>Staff Tip</span>
                    <span>+{formatPrice(activeReceipt.totals.tipAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between pt-2 border-t border-[#1E293B]/8 dark:border-white/10 text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  <span>Total</span>
                  <span>{formatPrice(activeReceipt.totals.total)}</span>
                </div>
                {activeReceipt.paidCurrency === 'USD' &&
                  typeof activeReceipt.paidUsdTotal === 'number' && (
                    <div
                      data-testid="receipt-usd-conversion"
                      className="flex justify-between text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] pt-1"
                    >
                      <span>
                        Paid in USD (1 USD = Rs.{' '}
                        {(activeReceipt.exchangeRateNprPerUsd ?? rateInfo.nprPerUsd).toFixed(2)})
                      </span>
                      <span>{formatUsd(activeReceipt.paidUsdTotal)} USD</span>
                    </div>
                  )}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3">
              {onViewStatement && (
                <button
                  type="button"
                  onClick={() => {
                    handleCloseDrawer();
                    onViewStatement();
                  }}
                  className="w-full sm:flex-1 rounded-full border border-[#EA580C] text-[#EA580C] dark:text-[#FB923C] hover:bg-[#EA580C] hover:text-white font-semibold py-3 px-5 text-sm transition-colors cursor-pointer"
                >
                  View Full Statement
                </button>
              )}
              <button
                type="button"
                onClick={handleCloseDrawer}
                className="w-full sm:flex-1 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold py-3 px-6 text-sm shadow-md transition-colors cursor-pointer"
              >
                Back to Menu
              </button>
            </div>
          </div>
        ) : cartLines.length === 0 ? (
          /* Empty Cart View */
          <div className="flex-1 flex flex-col items-center justify-center p-8 text-center">
            <span className="w-16 h-16 rounded-2xl bg-[#EA580C]/10 dark:bg-[#EA580C]/20 text-[#EA580C] flex items-center justify-center mb-4">
              <ShoppingBag className="w-8 h-8" aria-hidden="true" />
            </span>
            <h3 className="font-[family-name:var(--font-display)] text-2xl font-bold text-[#1C1917] dark:text-[#FAF8F5]">
              Your cart is empty
            </h3>
            <p className="mt-2 text-sm text-[#64748B] dark:text-[#A8A29E] max-w-xs leading-relaxed">
              Add wood-fired pizzas, saffron risotto, or starters from the menu to order for
              delivery, your dining table, or your hotel room.
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => {
                  handleCloseDrawer();
                  document.getElementById('explore-menu')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white font-semibold px-6 py-2.5 text-sm shadow-sm transition-colors cursor-pointer"
              >
                Explore Menu
              </button>
              {onViewStatement && (
                <button
                  type="button"
                  onClick={() => {
                    handleCloseDrawer();
                    onViewStatement();
                  }}
                  className="rounded-full border border-[#1E293B]/18 dark:border-white/18 text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
                >
                  View My Statement
                </button>
              )}
              {lastReceipt && (
                <button
                  type="button"
                  onClick={() => setActiveReceipt(lastReceipt)}
                  className="rounded-full border border-[#1E293B]/18 dark:border-white/18 text-[#1C1917] dark:text-[#FAF8F5] hover:border-[#EA580C] hover:text-[#EA580C] font-semibold px-5 py-2.5 text-sm transition-colors cursor-pointer"
                >
                  View Last Order (#{lastReceipt.orderId})
                </button>
              )}
            </div>
          </div>
        ) : (
          /* Active Cart + Fulfillment + Payment Form */
          <form onSubmit={handleSubmitOrder} noValidate className="flex-1 flex flex-col min-h-0">
            <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6">
              {/* 1. Cart Items List */}
              <section aria-label="Selected dishes">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E]">
                    1. Your Dishes ({totalItemCount})
                  </h3>
                  <button
                    type="button"
                    onClick={onClearTray}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#64748B] dark:text-[#A8A29E] hover:text-[#DC2626] dark:hover:text-[#F87171] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Clear all</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {cartLines.map(({ item, quantity, lineTotal }) => (
                    <div
                      key={item.id}
                      data-testid="cart-line-item"
                      className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/8 dark:border-white/10 p-3 flex items-center gap-3"
                    >
                      <img
                        src={item.image}
                        alt={item.name}
                        referrerPolicy="no-referrer"
                        className="w-14 h-14 rounded-xl object-cover shrink-0 bg-[#1C1917]/10"
                      />
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                          {item.name}
                        </p>
                        <p className="text-xs text-[#64748B] dark:text-[#A8A29E] tabular-nums">
                          {formatPrice(item.price)} each ·{' '}
                          <span className="font-semibold text-[#1C1917] dark:text-[#FAF8F5]">
                            {formatPrice(lineTotal)}
                          </span>
                        </p>
                      </div>

                      <div className="inline-flex items-center gap-1 rounded-full bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/12 dark:border-white/12 p-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => onRemoveDish(item)}
                          aria-label={`Decrease quantity of ${item.name}`}
                          className="w-7 h-7 rounded-full hover:bg-[#1E293B]/8 dark:hover:bg-white/10 flex items-center justify-center text-[#1C1917] dark:text-[#FAF8F5] cursor-pointer"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[20px] text-center text-xs font-bold tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onAddDish(item)}
                          aria-label={`Increase quantity of ${item.name}`}
                          className="w-7 h-7 rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white flex items-center justify-center cursor-pointer"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* 2. Order Type: Food Delivery / Table Number / Room Service */}
              <section aria-label="Order fulfillment options">
                <h3 className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] mb-3">
                  2. How Should We Serve You?
                </h3>

                <div
                  role="radiogroup"
                  aria-label="Order fulfillment type"
                  className="grid grid-cols-3 gap-2.5"
                >
                  {FULFILLMENT_OPTIONS.map((option) => {
                    const selected = fulfillmentType === option.id;
                    const Icon =
                      option.id === 'delivery'
                        ? Truck
                        : option.id === 'table'
                          ? UtensilsCrossed
                          : BedDouble;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        data-testid={`fulfillment-${option.id}`}
                        onClick={() => handleFulfillmentChange(option.id)}
                        className={`rounded-2xl p-3 text-left border transition-all duration-200 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C] ${
                          selected
                            ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/18 border-[#EA580C] shadow-xs'
                            : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/12 hover:border-[#EA580C]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <Icon
                            className={`w-4.5 h-4.5 ${
                              selected
                                ? 'text-[#EA580C] dark:text-[#FB923C]'
                                : 'text-[#64748B] dark:text-[#A8A29E]'
                            }`}
                            aria-hidden="true"
                          />
                          {selected && (
                            <span className="w-4 h-4 rounded-full bg-[#EA580C] text-white flex items-center justify-center">
                              <Check className="w-2.5 h-2.5" aria-hidden="true" />
                            </span>
                          )}
                        </div>
                        <p className="mt-2 text-xs sm:text-[13px] font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-tight">
                          {option.label}
                        </p>
                        <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#A8A29E] leading-snug">
                          {option.subtitle}
                        </p>
                      </button>
                    );
                  })}
                </div>

                {/* Conditional Fulfillment Details Panel */}
                <div className="mt-3 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3.5">
                  {fulfillmentType === 'delivery' && (
                    <>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                          {totals.freeDeliveryApplied
                            ? 'Free doorstep delivery unlocked!'
                            : `Add ${formatPrice(remainingForFreeDelivery)} more for free delivery`}
                        </span>
                        <span className="text-[#64748B] dark:text-[#A8A29E]">Est. 25–30 min</span>
                      </div>

                      {/* Are you at home or outside of home? */}
                      <div className="space-y-2">
                        <p className="text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4]">
                          Are you at home or outside of home right now?
                        </p>
                        <div
                          role="radiogroup"
                          aria-label="Current delivery location status"
                          className="grid grid-cols-2 gap-2"
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={deliveryLocationMode === 'home'}
                            data-testid="delivery-mode-home"
                            onClick={() => handleDeliveryLocationModeChange('home')}
                            className={`rounded-xl p-3 text-left border transition-all cursor-pointer ${
                              deliveryLocationMode === 'home'
                                ? 'bg-[#15803D]/10 dark:bg-[#15803D]/20 border-[#15803D] dark:border-[#4ADE80] shadow-xs'
                                : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/12 dark:border-white/12 hover:border-[#15803D]/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <Home
                                className={`w-4 h-4 ${
                                  deliveryLocationMode === 'home'
                                    ? 'text-[#15803D] dark:text-[#4ADE80]'
                                    : 'text-[#64748B] dark:text-[#A8A29E]'
                                }`}
                                aria-hidden="true"
                              />
                              {deliveryLocationMode === 'home' && (
                                <span className="w-4 h-4 rounded-full bg-[#15803D] text-white flex items-center justify-center">
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                              I&apos;m at Home
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#A8A29E] leading-snug">
                              {savedHomeLocation
                                ? 'Use saved login location'
                                : 'Use or enter home address'}
                            </p>
                          </button>

                          <button
                            type="button"
                            role="radio"
                            aria-checked={deliveryLocationMode === 'outside'}
                            data-testid="delivery-mode-outside"
                            onClick={() => handleDeliveryLocationModeChange('outside')}
                            className={`rounded-xl p-3 text-left border transition-all cursor-pointer ${
                              deliveryLocationMode === 'outside'
                                ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/18 border-[#EA580C] shadow-xs'
                                : 'bg-[#FAF8F5] dark:bg-[#12100E] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]/50'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1.5">
                              <Navigation
                                className={`w-4 h-4 ${
                                  deliveryLocationMode === 'outside'
                                    ? 'text-[#EA580C] dark:text-[#FB923C]'
                                    : 'text-[#64748B] dark:text-[#A8A29E]'
                                }`}
                                aria-hidden="true"
                              />
                              {deliveryLocationMode === 'outside' && (
                                <span className="w-4 h-4 rounded-full bg-[#EA580C] text-white flex items-center justify-center">
                                  <Check className="w-2.5 h-2.5" aria-hidden="true" />
                                </span>
                              )}
                            </div>
                            <p className="mt-1.5 text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                              Outside of Home
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#64748B] dark:text-[#A8A29E] leading-snug">
                              Office, café, or another spot
                            </p>
                          </button>
                        </div>
                      </div>

                      {usingSavedHome ? (
                        /* Saved Home Location from Login — skip address & live location prompts */
                        <div
                          data-testid="saved-home-location-card"
                          className="rounded-xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/30 dark:border-[#4ADE80]/35 p-3.5 flex items-start gap-3"
                        >
                          <span
                            className="w-9 h-9 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0 mt-0.5"
                            aria-hidden="true"
                          >
                            <ShieldCheck className="w-5 h-5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                              Saved Home Location on File
                            </p>
                            <p className="mt-0.5 text-xs font-semibold text-[#15803D] dark:text-[#4ADE80] break-words">
                              {savedHomeLocation}
                            </p>
                            <p className="mt-1 text-[11px] text-[#64748B] dark:text-[#D6D3D1] leading-relaxed">
                              We already have your home location from login—no need to enter an
                              address or share live GPS, even for Cash on Delivery.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <>
                          {deliveryLocationMode === 'home' && !savedHomeLocation && (
                            <div className="rounded-xl bg-[#FFF7ED] dark:bg-[#261B13] border border-[#EA580C]/25 px-3.5 py-2.5 flex items-center justify-between gap-2.5">
                              <p className="text-[11px] text-[#1E293B] dark:text-[#E7E5E4] leading-snug">
                                Sign in once with your home address so future home orders skip
                                location checks automatically.
                              </p>
                              {onRequestLogin && (
                                <button
                                  type="button"
                                  data-testid="checkout-signin-for-home-btn"
                                  onClick={onRequestLogin}
                                  className="rounded-lg bg-[#EA580C] hover:bg-[#C2410C] text-white px-2.5 py-1.5 text-[11px] font-semibold shrink-0 transition-colors cursor-pointer"
                                >
                                  Sign In
                                </button>
                              )}
                            </div>
                          )}

                          <div>
                            <label
                              htmlFor="checkout-delivery-address"
                              className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                            >
                              {deliveryLocationMode === 'outside'
                                ? 'Current Outside Location & Landmark'
                                : 'Delivery Address & Landmark'}
                            </label>
                            <input
                              id="checkout-delivery-address"
                              type="text"
                              value={deliveryAddress}
                              onChange={(e) => {
                                setDeliveryAddress(e.target.value);
                                if (errors.deliveryAddress) {
                                  setErrors((prev) => ({ ...prev, deliveryAddress: undefined }));
                                }
                              }}
                              placeholder={
                                deliveryLocationMode === 'outside'
                                  ? 'e.g. Durbar Marg Office Tower, Gate 2'
                                  : 'e.g. Lazimpat Rd, Near Radisson / 418 Alder Grove'
                              }
                              className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                            />
                            {errors.deliveryAddress && (
                              <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                                {errors.deliveryAddress}
                              </p>
                            )}
                          </div>

                          {deliveryLocationMode === 'outside' && (
                            <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1.5">
                              <MapPin className="w-3.5 h-3.5 text-[#EA580C] shrink-0" aria-hidden="true" />
                              <span>
                                Paying by Cash on Delivery while outside? We&apos;ll ask for your
                                live Google Maps pin below for security.
                              </span>
                            </p>
                          )}
                        </>
                      )}

                      <div>
                        <label
                          htmlFor="checkout-delivery-phone"
                          className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                        >
                          Contact Phone Number
                        </label>
                        <input
                          id="checkout-delivery-phone"
                          type="tel"
                          value={deliveryPhone}
                          onChange={(e) => {
                            setDeliveryPhone(e.target.value);
                            if (errors.deliveryPhone) {
                              setErrors((prev) => ({ ...prev, deliveryPhone: undefined }));
                            }
                          }}
                          placeholder="e.g. 9841234567"
                          className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                        />
                        {errors.deliveryPhone && (
                          <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                            {errors.deliveryPhone}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {fulfillmentType === 'table' && (() => {
                    const matchedTable = tableNumber ? getTableById(tableNumber) : undefined;
                    const matchedZone = matchedTable ? getZoneMeta(matchedTable.zone) : undefined;

                    return (
                      <div className="space-y-3.5" data-testid="table-verification-panel">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                            Zero delivery fee · Verify table via QR or PIN to order
                          </span>
                        </div>

                        <div
                          data-testid="table-ten-min-guarantee-banner"
                          className="rounded-xl bg-[#FFF7ED] dark:bg-[#261B13] border border-[#EA580C]/30 px-3.5 py-3 space-y-2"
                        >
                          <div className="flex items-start gap-2.5">
                            <Pizza
                              className="w-4 h-4 text-[#EA580C] dark:text-[#FB923C] shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                            <p className="text-[11px] text-[#1E293B] dark:text-[#E7E5E4] leading-snug">
                              <strong className="text-[#EA580C] dark:text-[#FB923C]">
                                {tableTimerAllocation.totalMinutes}-Min Table Timer Guarantee:
                              </strong>{' '}
                              A live{' '}
                              <strong className="tabular-nums">
                                {formatMmSs(tableTimerAllocation.durationMs)}
                              </strong>{' '}
                              countdown starts when you order (5 min per standard dish
                              {tableTimerAllocation.hasSlowCookItems
                                ? ' + extra hearth time for slow-fired dishes'
                                : ''}
                              ). Over {tableTimerAllocation.totalMinutes} minutes? Enjoy a{' '}
                              <strong>FREE Wood-Fired Pizza &amp; Chilled Drinks</strong>!
                            </p>
                          </div>

                          {tableTimerAllocation.breakdown.length > 0 && (
                            <div
                              data-testid="table-timer-dish-breakdown"
                              className="flex flex-wrap gap-1.5 pl-6"
                            >
                              {tableTimerAllocation.breakdown.map((entry) => (
                                <span
                                  key={entry.id}
                                  className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold tabular-nums ${
                                    entry.isSlowCook
                                      ? 'bg-[#EA580C]/15 text-[#C2410C] dark:bg-[#EA580C]/25 dark:text-[#FDBA74]'
                                      : 'bg-white/90 dark:bg-[#1C1917] text-[#475569] dark:text-[#D6D3D1] border border-[#1E293B]/10 dark:border-white/10'
                                  }`}
                                >
                                  <span>
                                    {entry.quantity}× {entry.name}
                                  </span>
                                  <span>· {entry.totalMinutes}m</span>
                                  {entry.isSlowCook && entry.reason && (
                                    <span className="opacity-80">({entry.reason})</span>
                                  )}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        {tableVerified && matchedTable ? (
                          /* Verified Table Confirmation Banner */
                          <div
                            data-testid="verified-table-badge"
                            className="rounded-xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/30 dark:border-[#4ADE80]/35 p-3.5 flex items-center justify-between gap-3"
                          >
                            <div className="flex items-center gap-3 min-w-0">
                              <span className="w-9 h-9 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0">
                                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                              </span>
                              <div className="min-w-0">
                                <p className="text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                                  Table {matchedTable.label} · {matchedZone?.name} Verified
                                </p>
                                <p className="text-[11px] font-semibold text-[#15803D] dark:text-[#4ADE80]">
                                  {verifiedMethod === 'qr'
                                    ? 'Verified via Table QR Scan'
                                    : 'Verified via 4-Digit Table PIN'}{' '}
                                  · Ready for live kitchen service
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={handleResetTableVerification}
                              className="text-xs font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline shrink-0 cursor-pointer"
                            >
                              Change
                            </button>
                          </div>
                        ) : (
                          /* Unverified State: Switch between QR Scan & 4-Digit Table PIN */
                          <div className="space-y-3">
                            <div
                              role="tablist"
                              aria-label="Table verification method"
                              className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/10 dark:border-white/10"
                            >
                              <button
                                type="button"
                                role="tab"
                                aria-selected={tableVerifyMode === 'qr'}
                                data-testid="table-verify-tab-qr"
                                onClick={() => {
                                  setTableVerifyMode('qr');
                                  setTableVerifyFeedback(null);
                                }}
                                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  tableVerifyMode === 'qr'
                                    ? 'bg-[#EA580C] text-white shadow-xs'
                                    : 'text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                                }`}
                              >
                                <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Scan Table QR</span>
                              </button>
                              <button
                                type="button"
                                role="tab"
                                aria-selected={tableVerifyMode === 'pin'}
                                data-testid="table-verify-tab-pin"
                                onClick={() => {
                                  setTableVerifyMode('pin');
                                  setTableVerifyFeedback(null);
                                }}
                                className={`inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                                  tableVerifyMode === 'pin'
                                    ? 'bg-[#EA580C] text-white shadow-xs'
                                    : 'text-[#64748B] dark:text-[#A8A29E] hover:text-[#1C1917] dark:hover:text-[#FAF8F5]'
                                }`}
                              >
                                <KeyRound className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>Verify Table PIN</span>
                              </button>
                            </div>

                            {tableVerifyMode === 'qr' ? (
                              <div className="space-y-3">
                                {/* Interactive QR Viewfinder */}
                                <div className="rounded-xl bg-[#161311] text-[#FAF8F5] p-3.5 border border-[#EA580C]/30 space-y-3">
                                  <div className="flex items-center gap-3">
                                    <div className="relative w-16 h-16 rounded-xl bg-[#24201D] border border-[#EA580C]/60 flex items-center justify-center shrink-0 overflow-hidden">
                                      <QrCode className="w-9 h-9 text-[#FAF8F5]/85" aria-hidden="true" />
                                      <ScanLine
                                        className="w-12 h-12 text-[#FB923C] absolute animate-pulse"
                                        aria-hidden="true"
                                      />
                                    </div>
                                    <div className="min-w-0">
                                      <p className="text-xs font-bold text-[#FAF8F5]">
                                        Scan the QR Code on Your Table Tent
                                      </p>
                                      <p className="mt-0.5 text-[11px] text-[#FAF8F5]/75 leading-relaxed">
                                        Tap your table below to scan its live QR code, or paste the
                                        QR token printed on your table pass.
                                      </p>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5">
                                    {suggestedTables.slice(0, 6).map((tid) => {
                                      const tbl = getTableById(tid);
                                      const token = buildTableQrToken(tid);
                                      if (!tbl || !token) return null;
                                      return (
                                        <button
                                          key={`qr-${tid}`}
                                          type="button"
                                          data-testid={`scan-qr-table-${tid}`}
                                          onClick={() => handleVerifyQr(token)}
                                          className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-[#EA580C] text-[#FAF8F5] px-2.5 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer"
                                        >
                                          <QrCode className="w-3 h-3" aria-hidden="true" />
                                          <span>
                                            Scan {tbl.label} ({getZoneMeta(tbl.zone).shortLabel})
                                          </span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="flex gap-2">
                                  <label htmlFor="checkout-table-qr-input" className="sr-only">
                                    Enter Table QR Token
                                  </label>
                                  <input
                                    id="checkout-table-qr-input"
                                    type="text"
                                    value={tableQrInput}
                                    onChange={(e) => {
                                      setTableQrInput(e.target.value);
                                      setTableVerifyFeedback(null);
                                    }}
                                    placeholder="Or enter QR code (e.g. SH-TABLE:P2:4822)"
                                    className="flex-1 rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-xs font-mono text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                                  />
                                  <button
                                    type="button"
                                    data-testid="verify-table-qr-btn"
                                    onClick={() => handleVerifyQr()}
                                    className="rounded-xl bg-[#1C1917] dark:bg-[#EA580C] hover:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white px-3.5 py-2 text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                                  >
                                    Verify QR
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <div className="space-y-3">
                                <div>
                                  <p className="text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5">
                                    1. Choose Your Table Number
                                  </p>
                                  <div className="flex flex-wrap gap-1.5">
                                    {suggestedTables.map((tid) => {
                                      const active = tableNumber.toUpperCase() === tid.toUpperCase();
                                      return (
                                        <button
                                          key={`pin-${tid}`}
                                          type="button"
                                          data-testid={`select-pin-table-${tid}`}
                                          onClick={() => handleSelectTableForPin(tid)}
                                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                            active
                                              ? 'bg-[#EA580C] text-white border-[#EA580C]'
                                              : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#1C1917] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                                          }`}
                                        >
                                          {tid}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                  <div>
                                    <label
                                      htmlFor="checkout-table-number"
                                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1"
                                    >
                                      Table Code
                                    </label>
                                    <input
                                      id="checkout-table-number"
                                      type="text"
                                      value={tableNumber}
                                      onChange={(e) => handleSelectTableForPin(e.target.value)}
                                      placeholder="e.g. P2, BR2, S1"
                                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm uppercase text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                                    />
                                  </div>

                                  <div>
                                    <label
                                      htmlFor="checkout-table-pin"
                                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1"
                                    >
                                      2. 4-Digit Table PIN
                                    </label>
                                    <div className="flex gap-1.5">
                                      <input
                                        id="checkout-table-pin"
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={4}
                                        value={tablePinInput}
                                        onChange={(e) => {
                                          setTablePinInput(e.target.value.replace(/\D/g, ''));
                                          setTableVerifyFeedback(null);
                                        }}
                                        placeholder="4-digit PIN"
                                        className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm font-mono tracking-widest text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                                      />
                                      <button
                                        type="button"
                                        data-testid="verify-table-pin-btn"
                                        onClick={handleVerifyPin}
                                        className="rounded-xl bg-[#1C1917] dark:bg-[#EA580C] hover:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white px-3 py-2 text-xs font-semibold transition-colors shrink-0 cursor-pointer"
                                      >
                                        Verify
                                      </button>
                                    </div>
                                  </div>
                                </div>

                                {matchedTable && (
                                  <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                                    Table tent code for{' '}
                                    <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                                      Table {matchedTable.label} ({matchedZone?.shortLabel})
                                    </strong>
                                    : PIN{' '}
                                    <span className="font-mono font-bold text-[#EA580C] dark:text-[#FB923C]">
                                      {matchedTable.pinCode}
                                    </span>
                                  </p>
                                )}
                              </div>
                            )}
                          </div>
                        )}

                        {(tableVerifyFeedback || errors.tableVerification || errors.tableNumber) && (
                          <p
                            role="alert"
                            data-testid="table-verification-error"
                            className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]"
                          >
                            {tableVerifyFeedback ?? errors.tableVerification ?? errors.tableNumber}
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {fulfillmentType === 'room' && (
                    <>
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-[#15803D] dark:text-[#4ADE80]">
                          Zero delivery fee · Direct to your hotel room door
                        </span>
                      </div>

                      <div>
                        <p className="text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-2">
                          Quick Select Room Number
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {QUICK_ROOM_NUMBERS.map((room) => {
                            const active = roomNumber === room;
                            return (
                              <button
                                key={room}
                                type="button"
                                onClick={() => {
                                  setRoomNumber(room);
                                  if (errors.roomNumber) {
                                    setErrors((prev) => ({ ...prev, roomNumber: undefined }));
                                  }
                                }}
                                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                                  active
                                    ? 'bg-[#EA580C] text-white border-[#EA580C]'
                                    : 'bg-[#FAF8F5] dark:bg-[#12100E] text-[#1C1917] dark:text-[#E7E5E4] border-[#1E293B]/12 dark:border-white/12 hover:border-[#EA580C]'
                                }`}
                              >
                                {room.startsWith('Suite') ? room : `Room ${room}`}
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="checkout-room-number"
                          className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                        >
                          Or Enter Your Room Number
                        </label>
                        <input
                          id="checkout-room-number"
                          type="text"
                          value={roomNumber}
                          onChange={(e) => {
                            setRoomNumber(e.target.value);
                            if (errors.roomNumber) {
                              setErrors((prev) => ({ ...prev, roomNumber: undefined }));
                            }
                          }}
                          placeholder="e.g. Room 204 or Deluxe Suite 501"
                          className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                        />
                        {errors.roomNumber && (
                          <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                            {errors.roomNumber}
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  <div>
                    <label
                      htmlFor="checkout-special-note"
                      className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                    >
                      Special Kitchen or Serving Note (Optional)
                    </label>
                    <input
                      id="checkout-special-note"
                      type="text"
                      value={specialNote}
                      onChange={(e) => setSpecialNote(e.target.value)}
                      placeholder={
                        fulfillmentType === 'room'
                          ? 'e.g. Extra cutlery, please knock softly'
                          : fulfillmentType === 'table'
                            ? 'e.g. Serve starters first, less chili'
                            : 'e.g. Call at gate, extra chili flakes'
                      }
                      className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                    />
                  </div>
                </div>
              </section>

              {/* Table Fun Payment Game: Spin the Wheel — Who Pays? */}
              {fulfillmentType === 'table' && (
                <section aria-label="Who pays spin the wheel game" className="space-y-3">
                  <div className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#EA580C]/30 p-3.5 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-xl bg-[#EA580C]/12 dark:bg-[#EA580C]/20 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0">
                        <Dices className="w-5 h-5" aria-hidden="true" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                          Can&apos;t decide who pays at the table?
                        </p>
                        <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] truncate">
                          {activeVerifiedTable
                            ? `Table ${activeVerifiedTable.label} seats ${activeVerifiedTable.seats} — spin ${activeVerifiedTable.seats} names & reveal a character!`
                            : 'Spin the wheel with your table friends (just for fun)!'}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      data-testid="open-table-spin-game-btn"
                      onClick={() => setShowTableSpinGame((prev) => !prev)}
                      className="rounded-full bg-[#EA580C] hover:bg-[#C2410C] text-white px-3.5 py-2 text-xs font-bold shrink-0 transition-colors cursor-pointer"
                    >
                      {showTableSpinGame ? 'Hide Wheel' : 'Play Spin Wheel'}
                    </button>
                  </div>

                  {showTableSpinGame && (
                    <TableBillSpinWheel
                      defaultPlayerCount={activeVerifiedTable?.seats ?? 4}
                      tableLabel={
                        activeVerifiedTable ? `Table ${activeVerifiedTable.label}` : undefined
                      }
                      loggedInUserName={user?.name}
                      billAmountLabel={payableTotalLabel}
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
                </section>
              )}

              {/* Tip for Kitchen, Server or Rider */}
              <section
                aria-label="Staff tip options"
                data-testid="checkout-tip-selector"
                className="rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E] flex items-center gap-1.5">
                    <HeartHandshake className="w-3.5 h-3.5 text-[#EA580C]" aria-hidden="true" />
                    <span>
                      Tip for{' '}
                      {fulfillmentType === 'delivery'
                        ? 'Kitchen & Rider'
                        : fulfillmentType === 'table'
                          ? 'Kitchen & Table Server'
                          : 'Kitchen & Room Team'}
                    </span>
                  </h3>
                  <span className="text-xs font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
                    {totals.tipAmount > 0 ? `+${formatPrice(totals.tipAmount)}` : 'Optional'}
                  </span>
                </div>

                <div className="flex flex-wrap gap-2">
                  {CHECKOUT_TIP_PRESETS.map((pct) => {
                    const active = tipMode === 'percent' && tipPercent === pct;
                    return (
                      <button
                        key={pct}
                        type="button"
                        data-testid={`checkout-tip-${pct}`}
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
                    data-testid="checkout-tip-custom-btn"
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
                    <label
                      htmlFor="checkout-custom-tip"
                      className="text-xs font-semibold text-[#64748B] dark:text-[#A8A29E] shrink-0"
                    >
                      Custom Tip (Rs.):
                    </label>
                    <input
                      id="checkout-custom-tip"
                      data-testid="checkout-custom-tip-input"
                      type="number"
                      min={0}
                      max={50000}
                      step={50}
                      value={customTipRaw}
                      onChange={(e) => setCustomTipRaw(e.target.value)}
                      placeholder="e.g. 200"
                      className="w-32 rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-1.5 text-sm font-semibold text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C] tabular-nums"
                    />
                  </div>
                )}
              </section>

              {/* 3. Payment Method (eSewa, Khalti, Fonepay QR, Card, Cash) */}
              <section aria-label="Payment methods">
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h3 className="text-xs uppercase tracking-wider font-bold text-[#64748B] dark:text-[#A8A29E]">
                    3. Choose Payment Method
                  </h3>
                  <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#15803D] dark:text-[#4ADE80]">
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Instant &amp; Secure</span>
                  </span>
                </div>

                <div
                  role="radiogroup"
                  aria-label="Payment method"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                >
                  {/* eSewa */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'esewa'}
                    data-testid="payment-esewa"
                    onClick={() => handlePaymentChange('esewa')}
                    className={`rounded-2xl p-3.5 text-left border transition-all duration-200 flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#60BB46] ${
                      paymentMethod === 'esewa'
                        ? 'bg-[#60BB46]/10 dark:bg-[#60BB46]/18 border-[#60BB46] shadow-xs'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/12 hover:border-[#60BB46]/60'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl bg-[#60BB46] text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-xs"
                      aria-hidden="true"
                    >
                      e
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        eSewa
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] truncate">
                        Nepal Digital Wallet
                      </p>
                    </div>
                    {paymentMethod === 'esewa' && (
                      <span className="w-5 h-5 rounded-full bg-[#60BB46] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>

                  {/* Khalti */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'khalti'}
                    data-testid="payment-khalti"
                    onClick={() => handlePaymentChange('khalti')}
                    className={`rounded-2xl p-3.5 text-left border transition-all duration-200 flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#5C2D91] ${
                      paymentMethod === 'khalti'
                        ? 'bg-[#5C2D91]/10 dark:bg-[#5C2D91]/25 border-[#5C2D91] dark:border-[#A855F7] shadow-xs'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/12 hover:border-[#5C2D91]/60'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl bg-[#5C2D91] text-white font-extrabold text-lg flex items-center justify-center shrink-0 shadow-xs"
                      aria-hidden="true"
                    >
                      K
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        Khalti
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] truncate">
                        Wallet &amp; Bank Pay
                      </p>
                    </div>
                    {paymentMethod === 'khalti' && (
                      <span className="w-5 h-5 rounded-full bg-[#5C2D91] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>

                  {/* Fonepay QR */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'fonepay'}
                    data-testid="payment-fonepay"
                    onClick={() => handlePaymentChange('fonepay')}
                    className={`rounded-2xl p-3.5 text-left border transition-all duration-200 flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#D9232E] ${
                      paymentMethod === 'fonepay'
                        ? 'bg-[#D9232E]/10 dark:bg-[#D9232E]/20 border-[#D9232E] shadow-xs'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/12 hover:border-[#D9232E]/60'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl bg-[#D9232E] text-white flex items-center justify-center shrink-0 shadow-xs"
                      aria-hidden="true"
                    >
                      <QrCode className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        Fonepay QR
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] truncate">
                        Mobile Banking Scan
                      </p>
                    </div>
                    {paymentMethod === 'fonepay' && (
                      <span className="w-5 h-5 rounded-full bg-[#D9232E] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>

                  {/* Credit / Debit Card */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'card'}
                    data-testid="payment-card"
                    onClick={() => handlePaymentChange('card')}
                    className={`rounded-2xl p-3.5 text-left border transition-all duration-200 flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C] ${
                      paymentMethod === 'card'
                        ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/18 border-[#EA580C] shadow-xs'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/12 hover:border-[#EA580C]/50'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl bg-[#1E293B] dark:bg-[#334155] text-white flex items-center justify-center shrink-0 shadow-xs"
                      aria-hidden="true"
                    >
                      <CreditCard className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        Debit / Credit Card
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E] truncate">
                        Visa, Mastercard &amp; SCT
                      </p>
                    </div>
                    {paymentMethod === 'card' && (
                      <span className="w-5 h-5 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>

                  {/* Cash / Pay at Table / Room Bill */}
                  <button
                    type="button"
                    role="radio"
                    aria-checked={paymentMethod === 'cash'}
                    data-testid="payment-cash"
                    onClick={() => handlePaymentChange('cash')}
                    className={`sm:col-span-2 rounded-2xl p-3.5 text-left border transition-all duration-200 flex items-center gap-3 cursor-pointer focus-visible:outline-2 focus-visible:outline-[#EA580C] ${
                      paymentMethod === 'cash'
                        ? 'bg-[#EA580C]/10 dark:bg-[#EA580C]/18 border-[#EA580C] shadow-xs'
                        : 'bg-white dark:bg-[#1C1917] border-[#1E293B]/10 dark:border-white/12 hover:border-[#EA580C]/50'
                    }`}
                  >
                    <span
                      className="w-10 h-10 rounded-xl bg-[#15803D] text-white flex items-center justify-center shrink-0 shadow-xs"
                      aria-hidden="true"
                    >
                      <Banknote className="w-5 h-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                        {cashLabel}
                      </p>
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                        {cashSubtitle}
                      </p>
                    </div>
                    {paymentMethod === 'cash' && (
                      <span className="w-5 h-5 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                      </span>
                    )}
                  </button>
                </div>

                {/* Payment Provider Detail Card */}
                <div className="mt-3 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-4">
                  {(paymentMethod === 'esewa' || paymentMethod === 'khalti') && (
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <label
                          htmlFor="checkout-wallet-number"
                          className="text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4]"
                        >
                          {paymentMethod === 'esewa'
                            ? 'eSewa ID / Mobile Number'
                            : 'Khalti Mobile Number'}
                        </label>
                        <span
                          className={`text-[11px] font-bold px-2 py-0.5 rounded-md text-white ${
                            paymentMethod === 'esewa' ? 'bg-[#60BB46]' : 'bg-[#5C2D91]'
                          }`}
                        >
                          {paymentMethod === 'esewa' ? 'eSewa Verified' : 'Khalti Instant'}
                        </span>
                      </div>
                      <input
                        id="checkout-wallet-number"
                        type="tel"
                        value={walletNumber}
                        onChange={(e) => {
                          setWalletNumber(e.target.value);
                          if (errors.walletNumber) {
                            setErrors((prev) => ({ ...prev, walletNumber: undefined }));
                          }
                        }}
                        placeholder="98XXXXXXXX (10-digit wallet ID)"
                        className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3.5 py-2.5 text-sm text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                      />
                      {errors.walletNumber && (
                        <p role="alert" className="text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                          {errors.walletNumber}
                        </p>
                      )}
                      <p className="text-[11px] text-[#64748B] dark:text-[#A8A29E]">
                        {paymentMethod === 'esewa'
                          ? 'You will receive an instant eSewa confirmation prompt for this order total.'
                          : 'Confirm with your Khalti MPIN or biometric approval right after placing your order.'}
                      </p>
                    </div>
                  )}

                  {paymentMethod === 'fonepay' && (
                    <div
                      data-testid="fonepay-qr-panel"
                      className="flex flex-col sm:flex-row items-center gap-4"
                    >
                      <div className="w-24 h-24 rounded-xl bg-white p-2 border-2 border-[#D9232E]/30 flex items-center justify-center shrink-0 shadow-xs">
                        {/* Clean geometric QR graphic */}
                        <svg
                          viewBox="0 0 64 64"
                          className="w-full h-full text-[#1C1917]"
                          aria-label="Fonepay merchant QR code"
                        >
                          <rect x="4" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
                          <rect x="10" y="10" width="6" height="6" fill="currentColor" />
                          <rect x="42" y="4" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
                          <rect x="48" y="10" width="6" height="6" fill="currentColor" />
                          <rect x="4" y="42" width="18" height="18" rx="2" fill="none" stroke="currentColor" strokeWidth="4" />
                          <rect x="10" y="48" width="6" height="6" fill="currentColor" />
                          <rect x="28" y="8" width="6" height="6" fill="currentColor" />
                          <rect x="28" y="20" width="6" height="12" fill="currentColor" />
                          <rect x="8" y="28" width="12" height="6" fill="currentColor" />
                          <rect x="38" y="28" width="10" height="6" fill="#D9232E" />
                          <rect x="52" y="28" width="8" height="8" fill="currentColor" />
                          <rect x="28" y="38" width="8" height="8" fill="currentColor" />
                          <rect x="42" y="42" width="18" height="6" fill="currentColor" />
                          <rect x="28" y="52" width="12" height="8" fill="currentColor" />
                          <rect x="46" y="52" width="14" height="8" fill="currentColor" />
                        </svg>
                      </div>
                      <div className="text-center sm:text-left">
                        <p className="text-xs font-bold text-[#D9232E] dark:text-[#F87171]">
                          Fonepay Merchant QR · SAFFRON-HEARTH-01
                        </p>
                        <p className="mt-1 text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                          Scan with any Nepali mobile banking app, eSewa, or Khalti for{' '}
                          <strong className="text-[#1C1917] dark:text-[#FAF8F5]">
                            {payableTotalLabel}
                          </strong>
                          , then tap Confirm Fonepay QR below.
                        </p>
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'card' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="checkout-card-name"
                          className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                        >
                          Cardholder Name
                        </label>
                        <input
                          id="checkout-card-name"
                          type="text"
                          value={cardholderName}
                          onChange={(e) => {
                            setCardholderName(e.target.value);
                            if (errors.cardholderName) {
                              setErrors((prev) => ({ ...prev, cardholderName: undefined }));
                            }
                          }}
                          placeholder="Maya Chen"
                          className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                        />
                        {errors.cardholderName && (
                          <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                            {errors.cardholderName}
                          </p>
                        )}
                      </div>
                      <div>
                        <label
                          htmlFor="checkout-card-last4"
                          className="block text-xs font-semibold text-[#1E293B] dark:text-[#E7E5E4] mb-1.5"
                        >
                          Card Reference (Last 4)
                        </label>
                        <input
                          id="checkout-card-last4"
                          type="text"
                          inputMode="numeric"
                          maxLength={19}
                          value={cardLast4}
                          onChange={(e) => {
                            setCardLast4(e.target.value);
                            if (errors.cardLast4) {
                              setErrors((prev) => ({ ...prev, cardLast4: undefined }));
                            }
                          }}
                          placeholder="•••• 4242"
                          className="w-full rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-sm text-[#1C1917] dark:text-[#FAF8F5] focus:outline-none focus:border-[#EA580C]"
                        />
                        {errors.cardLast4 && (
                          <p role="alert" className="mt-1 text-xs font-medium text-[#DC2626] dark:text-[#F87171]">
                            {errors.cardLast4}
                          </p>
                        )}
                      </div>
                    </div>
                  )}

                  {paymentMethod === 'cash' && (
                    <div className="space-y-3">
                      <p className="text-xs text-[#64748B] dark:text-[#A8A29E] leading-relaxed">
                        <strong className="text-[#15803D] dark:text-[#4ADE80]">{cashLabel}:</strong>{' '}
                        No online payment required right now. Our team brings a portable QR/card
                        terminal and change directly to your{' '}
                        {fulfillmentType === 'table'
                          ? 'table'
                          : fulfillmentType === 'room'
                            ? 'hotel room'
                            : 'doorstep'}
                        .
                      </p>

                      {fulfillmentType === 'delivery' && usingSavedHome && (
                        <div
                          data-testid="cod-saved-home-verified"
                          className="rounded-xl bg-[#15803D]/10 dark:bg-[#15803D]/20 border border-[#15803D]/25 px-3 py-2.5 flex items-center gap-2 text-xs text-[#15803D] dark:text-[#4ADE80] font-semibold"
                        >
                          <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            Saved Home Location verified from login—no live GPS check needed for
                            Cash on Delivery.
                          </span>
                        </div>
                      )}

                      {needsCodLiveLocation && (
                        <LiveGoogleLocationPicker
                          value={liveGoogleLocation}
                          onChange={(nextLoc) => {
                            setLiveGoogleLocation(nextLoc);
                            if (nextLoc && errors.liveGoogleLocation) {
                              setErrors((prev) => ({ ...prev, liveGoogleLocation: undefined }));
                            }
                          }}
                          error={errors.liveGoogleLocation}
                        />
                      )}
                    </div>
                  )}
                </div>

                {/* Checkout-Only Live NPR -> USD Currency Converter */}
                <div className="mt-3">
                  <PaymentCurrencyConverter
                    nprAmount={totals.total}
                    currency={payCurrency}
                    rateInfo={rateInfo}
                    isRefreshing={isRefreshing}
                    onCurrencyChange={setPayCurrency}
                    onRefreshRate={refreshRate}
                  />
                </div>

                {/* Santa Gift Promo Offer Strip */}
                {onChangePromoCode && (
                  <div
                    data-testid="checkout-promo-panel"
                    className="mt-3 rounded-2xl bg-white dark:bg-[#1C1917] border border-[#1E293B]/10 dark:border-white/10 p-3.5"
                  >
                    {appliedPromoCode ? (
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-8 h-8 rounded-xl bg-[#B91C1C]/10 dark:bg-[#DC2626]/20 text-[#B91C1C] dark:text-[#FCA5A5] flex items-center justify-center shrink-0">
                            <Gift className="w-4 h-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] truncate">
                              {promoEval?.offer?.title ?? "Santa's Gift"} · {appliedPromoCode}
                            </p>
                            <p className="text-[11px] text-[#15803D] dark:text-[#4ADE80] font-medium">
                              {promoDiscount > 0
                                ? `Saving ${formatPrice(promoDiscount)} (${promoEval?.offer?.percentOff ?? 10}% off)`
                                : promoEval?.error ??
                                  `Add ${formatPrice(Math.max(0, SANTA_GIFT_OFFER.minSubtotalNpr - subtotal))} more to unlock 10% off`}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            onChangePromoCode(null);
                            setPromoError(null);
                          }}
                          className="text-xs font-semibold text-[#64748B] hover:text-[#DC2626] dark:text-[#A8A29E] dark:hover:text-[#F87171] transition-colors cursor-pointer shrink-0"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            aria-label="Gift promo code"
                            value={promoInput}
                            onChange={(e) => {
                              setPromoInput(e.target.value);
                              if (promoError) setPromoError(null);
                            }}
                            placeholder={`Have a promo code? Try ${activePromoList.find((p) => p.active)?.code ?? SANTA_GIFT_OFFER.code}`}
                            className="flex-1 min-w-0 rounded-xl bg-[#FAF8F5] dark:bg-[#12100E] border border-[#1E293B]/15 dark:border-white/15 px-3 py-2 text-xs text-[#1C1917] dark:text-[#FAF8F5] placeholder:text-[#64748B]/70 focus:outline-none focus:border-[#EA580C]"
                          />
                          <button
                            type="button"
                            data-testid="checkout-apply-promo-btn"
                            onClick={() => {
                              const candidate = (promoInput || activePromoList.find((p) => p.active)?.code || SANTA_GIFT_OFFER.code).trim();
                              const dynamicCheck = evaluatePromoDiscountWithList(subtotal, candidate, activePromoList);
                              if (dynamicCheck.offer) {
                                onChangePromoCode(dynamicCheck.offer.code);
                                setPromoInput('');
                                setPromoError(null);
                                return;
                              }
                              const legacyCheck = validatePromoCode(candidate);
                              if (!legacyCheck.valid || !legacyCheck.offer) {
                                setPromoError(dynamicCheck.error ?? legacyCheck.error ?? 'Invalid promo code.');
                                return;
                              }
                              onChangePromoCode(legacyCheck.offer.code);
                              setPromoInput('');
                              setPromoError(null);
                            }}
                            className="rounded-xl bg-[#1C1917] dark:bg-[#EA580C] hover:bg-[#EA580C] dark:hover:bg-[#C2410C] text-white px-3.5 py-2 text-xs font-semibold transition-colors cursor-pointer shrink-0"
                          >
                            Apply
                          </button>
                        </div>
                        {activePromoList.some((p) => p.code.toUpperCase() === SANTA_GIFT_OFFER.code && p.active) && (
                          <div className="flex items-center justify-between gap-2 pt-0.5 text-[11px]">
                            <span className="text-[#64748B] dark:text-[#A8A29E]">
                              Removed Santa&apos;s gift offer?
                            </span>
                            <button
                              type="button"
                              data-testid="checkout-restore-santa-btn"
                              onClick={() => {
                                onChangePromoCode(SANTA_GIFT_OFFER.code);
                                setPromoInput('');
                                setPromoError(null);
                              }}
                              className="inline-flex items-center gap-1 font-semibold text-[#EA580C] dark:text-[#FB923C] hover:underline cursor-pointer"
                            >
                              <Gift className="w-3 h-3" aria-hidden="true" />
                              <span>Restore {SANTA_GIFT_OFFER.code}</span>
                            </button>
                          </div>
                        )}
                        {promoError && (
                          <p role="alert" className="text-[11px] font-medium text-[#DC2626] dark:text-[#F87171]">
                            {promoError}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                )}
              </section>
            </div>

            {/* Sticky Totals & Checkout CTA Footer */}
            <div className="px-5 sm:px-6 py-4 bg-white dark:bg-[#1C1917] border-t border-[#1E293B]/10 dark:border-white/10 space-y-3 shrink-0">
              {kitchenClosed && (
                <div
                  role="alert"
                  className="rounded-xl bg-[#DC2626]/10 border border-[#DC2626]/30 px-3.5 py-2.5 text-xs font-medium text-[#B91C1C] dark:text-[#FCA5A5]"
                >
                  The kitchen is currently closed for new orders. Please check back soon or reserve a table for later.
                </div>
              )}
              <div className="space-y-1 text-xs sm:text-sm tabular-nums">
                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                  <span>Subtotal</span>
                  <span>{formatPrice(totals.subtotal)}</span>
                </div>
                {(totals.discountAmount ?? 0) > 0 && (
                  <div
                    data-testid="checkout-promo-summary-row"
                    className="flex justify-between text-[#15803D] dark:text-[#4ADE80] font-semibold"
                  >
                    <span>Promo Discount ({appliedPromoCode})</span>
                    <span>-{formatPrice(totals.discountAmount ?? 0)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                  <span>
                    {fulfillmentType === 'delivery'
                      ? 'Delivery Fee'
                      : fulfillmentType === 'table'
                        ? 'Table Service'
                        : 'Room Service'}
                  </span>
                  <span
                    className={
                      totals.deliveryFee === 0
                        ? 'font-semibold text-[#15803D] dark:text-[#4ADE80]'
                        : ''
                    }
                  >
                    {totals.deliveryFee === 0 ? 'Free' : formatPrice(totals.deliveryFee)}
                  </span>
                </div>
                <div className="flex justify-between text-[#64748B] dark:text-[#A8A29E]">
                  <span>Hospitality Tax (8%)</span>
                  <span>{formatPrice(totals.tax)}</span>
                </div>
                {totals.tipAmount > 0 && (
                  <div
                    data-testid="checkout-tip-summary-row"
                    className="flex justify-between text-[#EA580C] dark:text-[#FB923C] font-semibold"
                  >
                    <span>
                      Staff Tip{tipMode === 'percent' && tipPercent > 0 ? ` (${tipPercent}%)` : ''}
                    </span>
                    <span>+{formatPrice(totals.tipAmount)}</span>
                  </div>
                )}
                <div className="flex items-baseline justify-between pt-2 border-t border-[#1E293B]/8 dark:border-white/10 text-base font-bold text-[#1C1917] dark:text-[#FAF8F5]">
                  <span>Total Payable</span>
                  <div className="text-right">
                    <span data-testid="checkout-total-amount">{payableTotalLabel}</span>
                    {payCurrency === 'USD' && (
                      <span className="block text-[11px] font-medium text-[#64748B] dark:text-[#A8A29E]">
                        ({formatPrice(totals.total)} · 1 USD = Rs. {rateInfo.nprPerUsd.toFixed(2)})
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <button
                type="submit"
                disabled={kitchenClosed}
                data-testid="checkout-submit-btn"
                className={`w-full rounded-full font-semibold py-3.5 px-6 text-sm shadow-md transition-all duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#EA580C] ${
                  kitchenClosed
                    ? 'bg-[#64748B]/40 text-white/80 cursor-not-allowed'
                    : 'btn-shine bg-gradient-to-r from-[#EA580C] to-[#D9480F] hover:from-[#C2410C] hover:to-[#B43C08] text-white hover:shadow-lg cursor-pointer'
                }`}
              >
                {kitchenClosed ? 'Kitchen Currently Closed' : getCtaLabel()}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
