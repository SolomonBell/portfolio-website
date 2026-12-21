// Provider-independent benchmark return calculation.
//
// An index/ETF has no external cash flows of its own — its own return
// *is* its time-weighted return, trivially, since there's only ever one
// "holder." So no cash-flow simulation is needed here: this is a plain
// rebase of the series to 0% at its first point.
//
//   benchmarkReturn_t = benchmarkValue_t / benchmarkValue_start - 1
//
// The result is whatever kind of return `series` is. Today that's SPY/QQQ
// split-adjusted `Close`, i.e. PRICE return (dividends excluded), which
// matches the portfolio's public `computePriceReturnTWR` metric. Feed it
// a total-return series only together with switching the portfolio to
// `computeTWR` (see twr.ts) — never mix the two.

import type { TWRPoint } from "./twr";

export type BenchmarkPoint = {
  date: string;
  /** Index/ETF level on this date (price or total return; see above). */
  value: number;
};

export function computeBenchmarkReturn(series: BenchmarkPoint[]): TWRPoint[] {
  if (series.length === 0) return [];

  const base = series[0].value;
  if (!(base > 0)) {
    throw new Error("Benchmark series must start from a positive value");
  }

  return series.map((p) => ({
    date: p.date,
    cumulativeReturnPct: (p.value / base - 1) * 100,
  }));
}
