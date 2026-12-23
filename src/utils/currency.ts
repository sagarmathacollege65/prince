export type PaymentCurrency = 'NPR' | 'USD';

/**
 * Fallback Nepal Rastra Bank reference rate (NPR per 1 USD) used before live FX loads
 * or when offline/blocked. Replaced automatically by live exchange rate when available.
 */
export const FALLBACK_NPR_PER_USD = 136.5;

export interface ExchangeRateInfo {
  nprPerUsd: number;
  source: 'live' | 'reference';
  updatedAt: string;
}

export function formatNpr(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  const rounded = Math.round(safe * 100) / 100;
  const hasDecimals = Math.abs(rounded - Math.round(rounded)) > 0.001;
  const formatted = rounded.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: hasDecimals ? 2 : 0,
  });
  return `Rs. ${formatted}`;
}

export function formatUsd(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.max(0, amount) : 0;
  return `$${safe.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function convertNprToUsd(
  nprAmount: number,
  nprPerUsd: number = FALLBACK_NPR_PER_USD,
): number {
  const safeNpr = Number.isFinite(nprAmount) ? Math.max(0, nprAmount) : 0;
  const safeRate =
    Number.isFinite(nprPerUsd) && nprPerUsd > 0 ? nprPerUsd : FALLBACK_NPR_PER_USD;
  return Math.round((safeNpr / safeRate) * 100) / 100;
}

export function convertUsdToNpr(
  usdAmount: number,
  nprPerUsd: number = FALLBACK_NPR_PER_USD,
): number {
  const safeUsd = Number.isFinite(usdAmount) ? Math.max(0, usdAmount) : 0;
  const safeRate =
    Number.isFinite(nprPerUsd) && nprPerUsd > 0 ? nprPerUsd : FALLBACK_NPR_PER_USD;
  return Math.round(safeUsd * safeRate * 100) / 100;
}

export function formatPayableCurrency(
  nprAmount: number,
  currency: PaymentCurrency,
  nprPerUsd: number = FALLBACK_NPR_PER_USD,
): string {
  if (currency === 'USD') {
    return `${formatUsd(convertNprToUsd(nprAmount, nprPerUsd))} USD`;
  }
  return formatNpr(nprAmount);
}

/**
 * Fetches the latest live USD -> NPR exchange rate from the open ExchangeRate API.
 * Gracefully falls back to FALLBACK_NPR_PER_USD if offline or timed out.
 */
export async function fetchLatestNprPerUsd(): Promise<ExchangeRateInfo> {
  const fallback: ExchangeRateInfo = {
    nprPerUsd: FALLBACK_NPR_PER_USD,
    source: 'reference',
    updatedAt: 'Reference rate',
  };

  if (typeof fetch !== 'function') {
    return fallback;
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 5000) : null;

  try {
    const response = await fetch('https://open.er-api.com/v6/latest/USD', {
      method: 'GET',
      signal: controller?.signal,
    });
    if (!response.ok) return fallback;

    const data = (await response.json()) as {
      result?: string;
      rates?: Record<string, number>;
      time_last_update_utc?: string;
    };

    const rate = data?.rates?.NPR;
    if (typeof rate === 'number' && Number.isFinite(rate) && rate > 50 && rate < 500) {
      const updatedStamp = new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });
      return {
        nprPerUsd: Math.round(rate * 100) / 100,
        source: 'live',
        updatedAt: `Live · ${updatedStamp}`,
      };
    }
    return fallback;
  } catch {
    return fallback;
  } finally {
    if (timeoutId !== null) {
      clearTimeout(timeoutId);
    }
  }
}
