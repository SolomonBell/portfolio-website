// Centralized provider/symbol configuration. The public benchmark labels
// ("S&P 500", "NASDAQ-100") and the ETF symbols currently proxying them
// (SPY, QQQ) are configured here, and ONLY here — nothing else in the
// codebase should hardcode the literal strings "SPY"/"QQQ".
//
// These are ETF PRICE-RETURN proxies, not the actual indices, and not
// total-return series. APIStocks' `AdjClose` field has not been verified
// to include dividend/distribution adjustments (a manual test around a
// known SPY dividend date showed AdjClose === Close), so this
// implementation deliberately uses `Close` only — see apistocks.ts and
// the price-return methodology note in ../portfolio/twr.ts.

export const RAPIDAPI_HOST = "apistocks.p.rapidapi.com";

/**
 * How APIStocks' `Close` history treats stock splits: it is
 * SPLIT-ADJUSTED (a manual AAPL test around its 2020 4-for-1 split
 * showed pre-split closes already divided by 4). The Snapshot Builder
 * passes this to the valuation layer so the ledger's SPLIT transactions
 * are reconciled against adjusted prices rather than double-applied.
 * If the provider changes, re-verify this before trusting any chart.
 * Ledger rule that follows from it: DO record every SPLIT exactly as the
 * brokerage reports it — see data/transactions.ts.
 */
export const MARKET_DATA_PRICE_CONVENTION = "split-adjusted" as const;

/**
 * APIStocks' free plan allows 5,000 requests a month and 60 a minute
 * (https://apistocks.com/pricing). One page rebuild needs one request per
 * holding plus SPY and QQQ, which can be more than 60, so the adapter
 * starts at most this many per window and waits for the next window.
 */
export const REQUESTS_PER_WINDOW = 50;
export const REQUEST_WINDOW_MS = 61_000;

/** Cache tag on every price request; the daily cron marks it stale. */
export const MARKET_DATA_TAG = "market-data";

/** Name of the server-only environment variable holding the RapidAPI key. */
export const RAPIDAPI_KEY_ENV_VAR = "RAPIDAPI_KEY";

export type BenchmarkKey = "sp500" | "nasdaq100";

export const BENCHMARKS: Record<BenchmarkKey, { label: string; symbol: string }> = {
  sp500: { label: "S&P 500", symbol: "SPY" },
  nasdaq100: { label: "NASDAQ-100", symbol: "QQQ" },
};
