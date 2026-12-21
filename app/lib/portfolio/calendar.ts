// Trading-calendar helpers shared by the valuation layer and the
// Snapshot Builder.
//
// Two rules live here:
//
// 1. A transaction dated on a day the calendar doesn't contain (a
//    weekend, a market holiday, or a day missing from the price data)
//    takes effect on the NEXT available trading date. It is never
//    dropped onto an earlier date, so it can't change a valuation from
//    before it happened.
//
// 2. A ticker only needs prices while it's actually held. A date is
//    part of the portfolio calendar when the benchmarks trade AND every
//    position open at that day's close has a price for it. A ticker that
//    IPO'd after inception, or was sold and later stopped trading, no
//    longer truncates or freezes the whole portfolio's history. A date
//    where a held ticker genuinely has no price is still skipped, never
//    filled in with a made-up price.

import { applyTransaction, initialLedgerState, validateAndSortLedger } from "./ledger";
import type { PriceHistory, Transaction } from "./types";

/**
 * The first date in `tradingDates` (sorted ascending, "YYYY-MM-DD") on
 * or after `date`, or `null` when `date` is later than every trading
 * date (i.e. it hasn't "happened yet" as far as the price data knows).
 */
export function snapToTradingDate(date: string, tradingDates: readonly string[]): string | null {
  let lo = 0;
  let hi = tradingDates.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (tradingDates[mid] < date) lo = mid + 1;
    else hi = mid;
  }
  return lo < tradingDates.length ? tradingDates[lo] : null;
}

/**
 * Filters `candidateDates` (sorted ascending, typically the dates every
 * benchmark has a close for) down to the dates on which every position
 * open at that day's close has a price in `priceHistory`.
 *
 * "Open at that day's close" means after applying every transaction
 * dated on or before that day, which is exactly what the valuation layer
 * will have applied once it snaps transactions forward onto this
 * calendar (see `snapToTradingDate`), so the two always agree.
 */
export function buildHeldTradingCalendar(
  transactions: Transaction[],
  candidateDates: readonly string[],
  priceHistory: PriceHistory
): string[] {
  const sorted = validateAndSortLedger(transactions);
  const priceDates: Record<string, Set<string>> = {};
  for (const [ticker, series] of Object.entries(priceHistory)) {
    priceDates[ticker] = new Set(series.map((p) => p.date));
  }

  const calendar: string[] = [];
  let state = initialLedgerState();
  let next = 0;

  for (const date of candidateDates) {
    while (next < sorted.length && sorted[next].date <= date) {
      state = applyTransaction(state, sorted[next]);
      next++;
    }

    const everyHeldTickerPriced = Object.entries(state.shares).every(
      ([ticker, shares]) => shares <= 1e-9 || priceDates[ticker]?.has(date) === true
    );
    if (everyHeldTickerPriced) calendar.push(date);
  }

  return calendar;
}
