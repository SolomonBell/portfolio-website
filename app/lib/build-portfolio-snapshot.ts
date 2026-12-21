// Orchestrates the full real-data pipeline:
//
//   APIStocks -> normalized market data -> transaction ledger
//   -> trading calendar (benchmark dates where every HELD ticker has a price)
//   -> daily valuations (split-adjusted) -> public price-return TWR
//   -> SPY/QQQ benchmark price return -> latest calendar date
//   -> PortfolioSnapshot (existing frontend contract)
//
// Server-only: called by app/lib/investing-view.ts from the Investing
// server component. It reads the private ledger and dollar values, and
// only its percentage-based PortfolioSnapshot output may reach a client.

import "server-only";

import { loadLedger } from "./ledger-source";
import { ApiStocksProvider } from "./market-data/apistocks";
import { BENCHMARKS, MARKET_DATA_PRICE_CONVENTION } from "./market-data/config";
import { commonDates } from "./market-data/dates";
import type { MarketDataProvider } from "./market-data/provider";
import type { PerformancePoint, PortfolioSnapshot } from "./investing";
import {
  applyTransaction,
  assemblePerformancePoints,
  buildDailyValuations,
  buildHeldTradingCalendar,
  computeBenchmarkReturn,
  computeHoldingsSnapshot,
  computePriceReturnTWR,
  initialLedgerState,
  validateAndSortLedger,
  type PriceHistory,
  type Transaction,
} from "./portfolio";

export class SnapshotBuildError extends Error {}

type FetchWindow = { ticker: string; start: string; end: string };

/**
 * The date range each ticker's prices are actually needed for: from its
 * first BUY/SELL to its last one if the position is closed by the end of
 * the ledger, or through `dateEnd` if it's still held. Clipped to
 * [dateStart, dateEnd]. A ticker only needs prices while it's held (see
 * portfolio/calendar.ts), so fetching outside this window would only
 * spend API quota, and a ticker that didn't trade yet before the window
 * (e.g. a later IPO) is never asked for prices it can't have.
 */
function tickerFetchWindows(
  sorted: Transaction[],
  dateStart: string,
  dateEnd: string
): FetchWindow[] {
  const trades = new Map<string, { first: string; last: string }>();
  let state = initialLedgerState();
  for (const t of sorted) {
    state = applyTransaction(state, t);
    if (t.type !== "BUY" && t.type !== "SELL") continue;
    const window = trades.get(t.ticker);
    if (window) window.last = t.date;
    else trades.set(t.ticker, { first: t.date, last: t.date });
  }

  return [...trades].map(([ticker, { first, last }]) => {
    const stillHeld = (state.shares[ticker] ?? 0) > 1e-9;
    const end = stillHeld || last > dateEnd ? dateEnd : last;
    return { ticker, start: first > dateStart ? first : dateStart, end };
  });
}

export type BuildSnapshotResult =
  | { status: "not-started" }
  | { status: "ready"; snapshot: PortfolioSnapshot };

export type BuildSnapshotOptions = {
  /** Injectable for tests; defaults to a real ApiStocksProvider. */
  provider?: MarketDataProvider;
  /** Injectable for tests; defaults to the private ledger (see ledger-source.ts). */
  transactions?: Transaction[];
  /** Defaults to portfolio inception (the first DEPOSIT date). */
  dateStart?: string;
  /** Defaults to today (UTC, "YYYY-MM-DD"). */
  dateEnd?: string;
  /** ticker -> display company name. APIStocks' daily response has no
   * name field, so this is not derived automatically — supply it once
   * real holdings exist. Missing entries fall back to the ticker itself. */
  tickerNames?: Record<string, string>;
};

function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Builds the real `PortfolioSnapshot`, or reports that the portfolio
 * hasn't started yet.
 *
 * Design note on the return type: "no DEPOSIT yet" is an expected,
 * ordinary, long-lived state for this site (not an exceptional
 * condition), so it's represented as a typed result rather than a
 * thrown error — that keeps it cleanly distinguishable from genuine
 * failures (a bad provider response, a missing price, an invalid
 * ledger), which DO throw and propagate rather than being silently
 * absorbed into the same code path as "not started yet." Never invents
 * a deposit, holdings, or performance data for the not-started case.
 */
export async function buildPortfolioSnapshot(
  options: BuildSnapshotOptions = {}
): Promise<BuildSnapshotResult> {
  const provider = options.provider ?? new ApiStocksProvider();
  const transactions = options.transactions ?? loadLedger();

  const sorted = validateAndSortLedger(transactions);
  const firstDeposit = sorted.find((t) => t.type === "DEPOSIT");
  if (!firstDeposit) {
    return { status: "not-started" };
  }
  const inception = firstDeposit.date;

  const dateStart = options.dateStart ?? inception;
  const dateEnd = options.dateEnd ?? todayISO();

  const [holdingFetches, spyPrices, qqqPrices] = await Promise.all([
    Promise.all(
      tickerFetchWindows(sorted, dateStart, dateEnd).map(async ({ ticker, start, end }) => ({
        ticker,
        prices: start <= end ? await provider.getDailyCloses(ticker, start, end) : [],
      }))
    ),
    provider.getDailyCloses(BENCHMARKS.sp500.symbol, dateStart, dateEnd),
    provider.getDailyCloses(BENCHMARKS.nasdaq100.symbol, dateStart, dateEnd),
  ]);

  const priceHistory: PriceHistory = {};
  for (const { ticker, prices } of holdingFetches) {
    priceHistory[ticker] = prices.map((p) => ({ date: p.date, price: p.close }));
  }

  // Trading calendar = dates both benchmarks have a close for, minus any
  // date where a position actually held at that close has no price. A
  // gap is excluded, never papered over with a fabricated/interpolated
  // price, but a ticker no longer needs prices for dates it wasn't held.
  const benchmarkDates = commonDates([spyPrices, qqqPrices]).filter((d) => d >= inception);
  const activeDates = buildHeldTradingCalendar(sorted, benchmarkDates, priceHistory);

  if (activeDates.length === 0) {
    throw new SnapshotBuildError(
      "No trading date on or after inception where both benchmarks and every held position have a price"
    );
  }

  const asOfDate = activeDates[activeDates.length - 1];
  const activeDateSet = new Set(activeDates);

  const valuations = buildDailyValuations(
    transactions,
    priceHistory,
    activeDates,
    MARKET_DATA_PRICE_CONVENTION
  );
  const portfolioReturn = computePriceReturnTWR(valuations);

  const spyReturn = computeBenchmarkReturn(
    spyPrices
      .filter((p) => activeDateSet.has(p.date))
      .map((p) => ({ date: p.date, value: p.close }))
  );
  const qqqReturn = computeBenchmarkReturn(
    qqqPrices
      .filter((p) => activeDateSet.has(p.date))
      .map((p) => ({ date: p.date, value: p.close }))
  );

  const performance: PerformancePoint[] = assemblePerformancePoints(
    portfolioReturn,
    spyReturn,
    qqqReturn
  );

  const holdings = computeHoldingsSnapshot(transactions, valuations, options.tickerNames);

  const snapshot: PortfolioSnapshot = {
    asOfDate,
    performance,
    holdings,
  };

  return { status: "ready", snapshot };
}
