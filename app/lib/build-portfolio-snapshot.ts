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
import type { DailyPricePoint, MarketDataProvider } from "./market-data/provider";
import type { Holding, PerformancePoint, PortfolioSnapshot } from "./investing";
import type { PortfolioStart } from "./portfolio-mode";
import {
  addOpeningValuation,
  applyTransaction,
  assemblePerformancePoints,
  buildDailyValuations,
  buildHeldTradingCalendar,
  computeBenchmarkReturn,
  computeHoldingsSnapshot,
  computePriceReturnTWR,
  initialLedgerState,
  openingPointDate,
  validateAndSortLedger,
  type BenchmarkPoint,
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
  /** Started, but the feed hasn't published the first day's prices yet.
   * The snapshot has the starting allocations and no performance. */
  | { status: "awaiting-prices"; snapshot: PortfolioSnapshot; missing: string[] }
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
  /** What the first day is measured from (see portfolio-mode.ts). "open"
   * requires the ledger's first-day BUYs to be at that day's opening
   * prices. Defaults to "close". */
  start?: PortfolioStart;
};

/** A benchmark's closes on the active dates, led by its own first-day
 * opening price when the portfolio starts at the open. */
function benchmarkSeries(
  symbol: string,
  prices: DailyPricePoint[],
  activeDates: Set<string>,
  startAtOpen: boolean
): BenchmarkPoint[] {
  const active = prices.filter((p) => activeDates.has(p.date));
  const closes = active.map((p) => ({ date: p.date, value: p.close }));
  if (!startAtOpen) return closes;

  const { date, open } = active[0];
  if (open === undefined) {
    throw new SnapshotBuildError(`No opening price for ${symbol} on ${date}`);
  }
  return [{ date: openingPointDate(date), value: open }, ...closes];
}

/** How long after the start missing first-day prices still count as "not
 * published yet" rather than as an error. */
const FIRST_PRICES_GRACE_DAYS = 4;

/** Each holding's share of the first day's purchases, with no returns yet. */
function startingHoldings(
  sorted: Transaction[],
  inception: string,
  tickerNames: Record<string, string> = {}
): Holding[] {
  const cost: Record<string, number> = {};
  for (const t of sorted) {
    if (t.type !== "BUY" || t.date !== inception) continue;
    cost[t.ticker] = (cost[t.ticker] ?? 0) + t.shares * t.price;
  }
  const total = Object.values(cost).reduce((sum, c) => sum + c, 0);
  return Object.entries(cost)
    .map(([ticker, c]) => ({
      ticker,
      name: tickerNames[ticker] ?? ticker,
      allocationPct: (c / total) * 100,
      performance: [],
    }))
    .sort((a, b) => b.allocationPct - a.allocationPct);
}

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

  const startAtOpen = options.start === "open";
  const daysSinceStart = (Date.parse(dateEnd) - Date.parse(inception)) / 86_400_000;
  const mayAwaitPrices = startAtOpen && daysSinceStart <= FIRST_PRICES_GRACE_DAYS;
  const awaitingPrices = (missing: string[]): BuildSnapshotResult => ({
    status: "awaiting-prices",
    snapshot: {
      asOfDate: inception,
      performance: [],
      holdings: startingHoldings(sorted, inception, options.tickerNames),
    },
    missing,
  });

  // One request first: if the feed has nothing for S&P 500 yet, it has
  // nothing for the holdings either, so don't spend a request on each.
  const spyPrices = await provider.getDailyCloses(BENCHMARKS.sp500.symbol, dateStart, dateEnd);
  if (mayAwaitPrices && spyPrices.length === 0) {
    return awaitingPrices([BENCHMARKS.sp500.symbol]);
  }

  const [holdingFetches, qqqPrices] = await Promise.all([
    Promise.all(
      tickerFetchWindows(sorted, dateStart, dateEnd).map(async ({ ticker, start, end }) => ({
        ticker,
        prices: start <= end ? await provider.getDailyCloses(ticker, start, end) : [],
      }))
    ),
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

  if (mayAwaitPrices && activeDates[0] !== inception) {
    const series = [
      ...holdingFetches,
      { ticker: BENCHMARKS.sp500.symbol, prices: spyPrices },
      { ticker: BENCHMARKS.nasdaq100.symbol, prices: qqqPrices },
    ];
    return awaitingPrices(
      series.filter((s) => !s.prices.some((p) => p.date === inception)).map((s) => s.ticker)
    );
  }

  if (activeDates.length === 0) {
    const noPrices = holdingFetches.filter((h) => h.prices.length === 0).map((h) => h.ticker);
    throw new SnapshotBuildError(
      "No trading date on or after inception where both benchmarks and every held position have a price" +
        (noPrices.length > 0 ? ` (no prices at all for: ${noPrices.join(", ")})` : "")
    );
  }

  if (startAtOpen && activeDates[0] !== inception) {
    // Measuring a later day's close against the first day's opening
    // prices would skew the comparison, so fail instead.
    const missing = holdingFetches
      .filter((h) => !h.prices.some((p) => p.date === inception))
      .map((h) => h.ticker);
    throw new SnapshotBuildError(
      `Starting at the open needs every price on ${inception}; missing: ${missing.join(", ") || "a benchmark"}`
    );
  }

  const asOfDate = activeDates[activeDates.length - 1];
  const activeDateSet = new Set(activeDates);

  const closeValuations = buildDailyValuations(
    transactions,
    priceHistory,
    activeDates,
    MARKET_DATA_PRICE_CONVENTION
  );
  const valuations = startAtOpen
    ? addOpeningValuation(transactions, closeValuations)
    : closeValuations;
  const portfolioReturn = computePriceReturnTWR(valuations);

  const spyReturn = computeBenchmarkReturn(
    benchmarkSeries(BENCHMARKS.sp500.symbol, spyPrices, activeDateSet, startAtOpen)
  );
  const qqqReturn = computeBenchmarkReturn(
    benchmarkSeries(BENCHMARKS.nasdaq100.symbol, qqqPrices, activeDateSet, startAtOpen)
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
