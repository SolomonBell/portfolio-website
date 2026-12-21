// Derives the trading dates common to a set of series. The Snapshot
// Builder uses it for the two benchmarks (S&P 500 and NASDAQ-100
// proxies); holdings are then checked only for the dates they're held
// (see app/lib/portfolio/calendar.ts). Together these drive the public
// "Data through ..." date — never today's calendar date, and never a
// date only some required series have reached — and let the builder
// trim around a gap in one symbol's history instead of throwing.

import type { DailyPricePoint } from "./provider";

/**
 * The full set of dates present in every one of `seriesList`, sorted
 * ascending. A date missing from just one series (a single-day gap in
 * one symbol's feed) is simply excluded, not treated as an error — the
 * comparison window only ever covers dates every required series
 * actually has data for.
 */
export function commonDates(seriesList: DailyPricePoint[][]): string[] {
  if (seriesList.length === 0) return [];

  const dateSets = seriesList.map((series) => new Set(series.map((p) => p.date)));
  const [first, ...rest] = dateSets;
  const common = [...first].filter((d) => rest.every((set) => set.has(d)));

  return common.sort();
}

/**
 * The latest date present in every one of `seriesList`, or `null` if
 * there is no such date (e.g. an empty list, or no date shared by all
 * series).
 */
export function latestCommonDate(seriesList: DailyPricePoint[][]): string | null {
  const dates = commonDates(seriesList);
  return dates.length > 0 ? dates[dates.length - 1] : null;
}
