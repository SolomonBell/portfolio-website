// Resolves a selected timeframe to its base close — clamped to portfolio
// inception when the portfolio is younger than the requested range — and
// rebases the assembled performance series to 0% at that point.
//
// This intentionally reuses the range-window and rebase helpers from
// ../investing.ts rather than reimplementing them: the client-side range
// logic and this engine helper must agree on what each range means, for
// real or mock data.
//
// 1D/5D are deliberately not modeled here — they're intraday concepts,
// and this engine only produces daily/EOD data (see the approved
// architecture report's recommendation to drop 1D once real data lands).

import { rangeBaseIndex, rebaseSeries, type PerformancePoint } from "../investing";

export type EngineRangeKey = "1M" | "6M" | "YTD" | "1Y" | "5Y" | "Max";

/**
 * `points` must already be a common-dated Portfolio/S&P 500/NASDAQ-100
 * series (e.g. the output of `assemblePerformancePoints`), sorted
 * ascending. The range is measured from its base close — the last close
 * before the window (e.g. the prior year's final close for YTD) — so
 * the window's first trading day's return is included. If that base
 * would fall before `inceptionDate`, the base is clamped to the first
 * point on or after inception instead. All three series are rebased to
 * 0.00% at that common base point.
 */
export function getRangeForPerformance(
  points: PerformancePoint[],
  range: EngineRangeKey,
  asOfDate: string,
  inceptionDate: string
): PerformancePoint[] {
  if (points.length === 0) return [];

  const baseIndex = rangeBaseIndex(points, range, asOfDate);
  const inceptionIndex = points.findIndex((p) => p.date.slice(0, 10) >= inceptionDate);
  if (inceptionIndex === -1) return [];

  return rebaseSeries(points.slice(Math.max(baseIndex, inceptionIndex)));
}
