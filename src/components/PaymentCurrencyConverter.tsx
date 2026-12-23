import { ArrowRightLeft, Check, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  FALLBACK_NPR_PER_USD,
  convertNprToUsd,
  fetchLatestNprPerUsd,
  formatNpr,
  formatUsd,
  type ExchangeRateInfo,
  type PaymentCurrency,
} from '../utils/currency';

const DEFAULT_RATE_INFO: ExchangeRateInfo = {
  nprPerUsd: FALLBACK_NPR_PER_USD,
  source: 'reference',
  updatedAt: 'Reference rate',
};

export function useLiveExchangeRate(active: boolean) {
  const [rateInfo, setRateInfo] = useState<ExchangeRateInfo>(DEFAULT_RATE_INFO);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshRate = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const latest = await fetchLatestNprPerUsd();
      setRateInfo(latest);
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    if (!active) return;
    let cancelled = false;
    setIsRefreshing(true);
    fetchLatestNprPerUsd()
      .then((latest) => {
        if (!cancelled) {
          setRateInfo(latest);
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsRefreshing(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [active]);

  return { rateInfo, isRefreshing, refreshRate };
}

interface PaymentCurrencyConverterProps {
  nprAmount: number;
  currency: PaymentCurrency;
  rateInfo: ExchangeRateInfo;
  isRefreshing: boolean;
  onCurrencyChange: (next: PaymentCurrency) => void;
  onRefreshRate: () => void;
}

export function PaymentCurrencyConverter({
  nprAmount,
  currency,
  rateInfo,
  isRefreshing,
  onCurrencyChange,
  onRefreshRate,
}: PaymentCurrencyConverterProps) {
  const usdAmount = convertNprToUsd(nprAmount, rateInfo.nprPerUsd);

  return (
    <div
      data-testid="payment-currency-converter"
      className="rounded-2xl bg-[#FFF7ED]/75 dark:bg-[#221A14] border border-[#EA580C]/25 dark:border-[#FB923C]/25 p-4 space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            className="w-7 h-7 rounded-lg bg-[#EA580C]/15 dark:bg-[#EA580C]/25 text-[#EA580C] dark:text-[#FB923C] flex items-center justify-center shrink-0"
            aria-hidden="true"
          >
            <ArrowRightLeft className="w-3.5 h-3.5" />
          </span>
          <div className="min-w-0">
            <p className="text-xs font-bold text-[#1C1917] dark:text-[#FAF8F5] leading-tight">
              Payment Currency Converter (NPR ⇄ USD)
            </p>
            <p
              data-testid="fx-rate-caption"
              className="text-[11px] text-[#64748B] dark:text-[#D6D3D1] tabular-nums"
            >
              1 USD = Rs. {rateInfo.nprPerUsd.toFixed(2)} ·{' '}
              <span
                className={
                  rateInfo.source === 'live'
                    ? 'font-semibold text-[#15803D] dark:text-[#4ADE80]'
                    : 'font-medium'
                }
              >
                {rateInfo.updatedAt}
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          data-testid="refresh-fx-rate-btn"
          onClick={onRefreshRate}
          disabled={isRefreshing}
          className="inline-flex items-center gap-1 rounded-lg bg-white dark:bg-[#1C1917] border border-[#1E293B]/12 dark:border-white/15 hover:border-[#EA580C] px-2.5 py-1 text-[11px] font-semibold text-[#1C1917] dark:text-[#FAF8F5] transition-colors cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3 h-3 text-[#EA580C] ${isRefreshing ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isRefreshing ? 'Updating…' : 'Latest Rate'}</span>
        </button>
      </div>

      <div
        role="radiogroup"
        aria-label="Choose currency to pay in"
        className="grid grid-cols-2 gap-2"
      >
        <button
          type="button"
          role="radio"
          aria-checked={currency === 'NPR'}
          data-testid="pay-currency-npr"
          onClick={() => onCurrencyChange('NPR')}
          className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer ${
            currency === 'NPR'
              ? 'bg-white dark:bg-[#1C1917] border-[#EA580C] ring-1 ring-[#EA580C]/40 shadow-xs'
              : 'bg-white/60 dark:bg-[#171412]/70 border-[#1E293B]/10 dark:border-white/10 hover:border-[#EA580C]/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A8A29E]">
              Nepali Rupee (NPR)
            </span>
            {currency === 'NPR' && (
              <span className="w-4 h-4 rounded-full bg-[#EA580C] text-white flex items-center justify-center shrink-0">
                <Check className="w-2.5 h-2.5" aria-hidden="true" />
              </span>
            )}
          </div>
          <p className="mt-1 text-sm font-bold text-[#1C1917] dark:text-[#FAF8F5] tabular-nums">
            {formatNpr(nprAmount)}
          </p>
        </button>

        <button
          type="button"
          role="radio"
          aria-checked={currency === 'USD'}
          data-testid="pay-currency-usd"
          onClick={() => onCurrencyChange('USD')}
          className={`rounded-xl p-2.5 text-left border transition-all cursor-pointer ${
            currency === 'USD'
              ? 'bg-white dark:bg-[#1C1917] border-[#15803D] dark:border-[#4ADE80] ring-1 ring-[#15803D]/35 shadow-xs'
              : 'bg-white/60 dark:bg-[#171412]/70 border-[#1E293B]/10 dark:border-white/10 hover:border-[#15803D]/50'
          }`}
        >
          <div className="flex items-center justify-between gap-1">
            <span className="text-[11px] font-semibold text-[#64748B] dark:text-[#A8A29E]">
              Convert to USD ($)
            </span>
            {currency === 'USD' && (
              <span className="w-4 h-4 rounded-full bg-[#15803D] text-white flex items-center justify-center shrink-0">
                <Check className="w-2.5 h-2.5" aria-hidden="true" />
              </span>
            )}
          </div>
          <p className="mt-1 text-sm font-bold text-[#15803D] dark:text-[#4ADE80] tabular-nums">
            {formatUsd(usdAmount)} USD
          </p>
        </button>
      </div>

      {currency === 'USD' && (
        <p
          data-testid="fx-conversion-summary"
          className="text-[11px] text-[#15803D] dark:text-[#4ADE80] font-semibold leading-snug tabular-nums"
        >
          Converted at checkout: {formatNpr(nprAmount)} → {formatUsd(usdAmount)} USD (1 USD = Rs.{' '}
          {rateInfo.nprPerUsd.toFixed(2)})
        </p>
      )}
    </div>
  );
}
