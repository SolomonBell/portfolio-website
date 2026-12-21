// Shared, client-safe Investing data contract plus the placeholder (mock)
// data shown until the real portfolio starts.
//
// The same shape carries mock or real data, so the chart and summary
// rendering never need to know which one they're showing:
// - `performance` is a daily time series of cumulative % returns.
// - `getPerformanceForRange` slices + rebases it for a comparison window.
// Every range, 5D included, is built from daily closes: the real data
// source only has end-of-day prices, so there is no intraday (1D) view.
//
// This module is imported by client components. Never import anything
// server-only (the ledger, the snapshot builder, market data) from here.

export type RangeKey = "5D" | "1M" | "6M" | "YTD" | "1Y" | "5Y" | "Max";

export const RANGE_OPTIONS: RangeKey[] = [
  "5D",
  "1M",
  "6M",
  "YTD",
  "1Y",
  "5Y",
  "Max",
];

export type PerformancePoint = {
  /** ISO 8601 date or midnight-UTC datetime, e.g. "2026-08-21" or "2026-08-21T00:00:00.000Z" */
  date: string;
  /** Cumulative % return since inception */
  portfolio: number;
  spy: number;
  qqq: number;
};

export type HoldingPerformancePoint = {
  date: string;
  /** Cumulative price-return % since this holding's current open
   * position began — see `getHoldingReturnForRange`. */
  cumulativeReturnPct: number;
};

export type Holding = {
  ticker: string;
  name: string;
  /** Current % of portfolio value — does not change with the selected
   * chart range. */
  allocationPct: number;
  /** Price-return history since the holding's current open-position
   * inception (its most recent buy that started from zero shares).
   * `getHoldingReturnForRange` derives the displayed return for
   * whichever range is selected from this — never a single static
   * number, since "the return" depends on the comparison window. */
  performance: HoldingPerformancePoint[];
};

export type PortfolioSnapshot = {
  /** ISO date of the most recent data point */
  asOfDate: string;
  /** Daily closes, oldest to newest, from inception */
  performance: PerformancePoint[];
  holdings: Holding[];
};

/**
 * What the server hands the Investing section:
 * - "placeholder": the real portfolio hasn't started (no DEPOSIT yet);
 *   the client shows `mockPortfolio` with its placeholder labels.
 * - "awaiting-prices": the portfolio has started but its first prices
 *   aren't published; the snapshot has holdings and no performance.
 * - "live": a real, sanitized snapshot (percentages only).
 * - "unavailable": the real snapshot couldn't be built and there's no
 *   earlier good one to fall back on.
 */
export type InvestingView =
  | { mode: "placeholder" }
  | { mode: "awaiting-prices"; snapshot: PortfolioSnapshot }
  | { mode: "live"; snapshot: PortfolioSnapshot }
  | { mode: "unavailable" };

/**
 * Copies a snapshot keeping ONLY the public, percentage-based fields.
 * The builder already produces this shape; rebuilding it field by field
 * means a field added to the engine later can never reach the browser
 * by accident. Everything passed from a server component to a client
 * component is serialized into the page, so this is the last gate.
 */
export function sanitizeSnapshot(snapshot: PortfolioSnapshot): PortfolioSnapshot {
  return {
    asOfDate: snapshot.asOfDate,
    performance: snapshot.performance.map((p) => ({
      date: p.date,
      portfolio: p.portfolio,
      spy: p.spy,
      qqq: p.qqq,
    })),
    holdings: snapshot.holdings.map((h) => ({
      ticker: h.ticker,
      name: h.name,
      allocationPct: h.allocationPct,
      performance: h.performance.map((p) => ({
        date: p.date,
        cumulativeReturnPct: p.cumulativeReturnPct,
      })),
    })),
  };
}

type SeriesMeta = {
  key: "portfolio" | "spy" | "qqq";
  label: string;
  color: string;
  width: number;
};

/** Series labels while the placeholder (mock) data is shown. */
export const SERIES_META = [
  { key: "portfolio", label: "Placeholder Portfolio", color: "#fafafa", width: 2.5 },
  { key: "spy", label: "S&P 500", color: "#38bdf8", width: 1.75 },
  { key: "qqq", label: "NASDAQ-100", color: "#a78bfa", width: 1.75 },
] as const satisfies readonly SeriesMeta[];

/** Series labels for real data: name the ETF proxies actually used. */
export const LIVE_SERIES_META = [
  { key: "portfolio", label: "Portfolio", color: "#fafafa", width: 2.5 },
  { key: "spy", label: "S&P 500 (SPY)", color: "#38bdf8", width: 1.75 },
  { key: "qqq", label: "Nasdaq-100 (QQQ)", color: "#a78bfa", width: 1.75 },
] as const satisfies readonly SeriesMeta[];

/** Same, while the portfolio is hypothetical (see portfolio-mode.ts). */
export const HYPOTHETICAL_SERIES_META = [
  { ...LIVE_SERIES_META[0], label: "Hypothetical Portfolio" },
  LIVE_SERIES_META[1],
  LIVE_SERIES_META[2],
] as const satisfies readonly SeriesMeta[];

export type SeriesMetaList = readonly SeriesMeta[];

// --- Deterministic mock series generation -----------------------------
// Uses a seeded PRNG (not Math.random) so server and client render the
// same values and the site doesn't hydrate with mismatched data.

function mulberry32(seed: number) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function seededGaussian(rand: () => number) {
  const u = Math.max(rand(), 1e-9);
  const v = Math.max(rand(), 1e-9);
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

function businessDaysEnding(endISO: string, count: number): string[] {
  const end = new Date(`${endISO}T00:00:00Z`);
  const dates: string[] = [];
  const cursor = new Date(end);

  while (dates.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      dates.unshift(cursor.toISOString());
    }
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }

  return dates;
}

/**
 * Generates three cumulative-return series (portfolio/SPY/QQQ) driven by a
 * shared daily market factor plus per-series idiosyncratic noise, so the
 * lines co-move the way real equity/index returns do instead of drifting
 * as unrelated random walks. The portfolio shares extra idiosyncratic
 * correlation with QQQ since its mock holdings are NASDAQ-100 mega-caps.
 */
function generateCorrelatedReturns(
  length: number,
  seed: number
): { portfolio: number[]; spy: number[]; qqq: number[] } {
  const rand = mulberry32(seed);

  const spyMean = 0.00022;
  const spyVol = 0.0072;
  const qqqMean = 0.00032;
  const qqqVol = 0.0095;
  const portfolioMean = 0.00045;
  const portfolioVol = 0.0105;

  const portfolio: number[] = [0];
  const spy: number[] = [0];
  const qqq: number[] = [0];
  let gp = 1;
  let gs = 1;
  let gq = 1;

  for (let i = 1; i < length; i++) {
    const zMkt = seededGaussian(rand);
    const zSpyIdio = seededGaussian(rand);
    const zQqqIdio = seededGaussian(rand);
    const zPortIdio = seededGaussian(rand);

    const spyShock = 0.9 * zMkt + 0.436 * zSpyIdio;
    const qqqShock = 0.8 * zMkt + 0.6 * zQqqIdio;
    const portShock = 0.65 * zMkt + 0.55 * zQqqIdio + 0.52 * zPortIdio;

    gs *= 1 + spyMean + spyVol * spyShock;
    gq *= 1 + qqqMean + qqqVol * qqqShock;
    gp *= 1 + portfolioMean + portfolioVol * portShock;

    spy.push((gs - 1) * 100);
    qqq.push((gq - 1) * 100);
    portfolio.push((gp - 1) * 100);
  }

  return { portfolio, spy, qqq };
}

const AS_OF_DATE = "2026-08-21";
const TRADING_DAYS = 1764; // ~7 years of business days, so 5Y and Max are distinct

const dates = businessDaysEnding(AS_OF_DATE, TRADING_DAYS);
const {
  portfolio: portfolioReturns,
  spy: spyReturns,
  qqq: qqqReturns,
} = generateCorrelatedReturns(TRADING_DAYS, 4903);

const performance: PerformancePoint[] = dates.map((date, i) => ({
  date,
  portfolio: portfolioReturns[i],
  spy: spyReturns[i],
  qqq: qqqReturns[i],
}));

/**
 * Deterministic per-holding price-return series, each starting from a
 * different point in `dates` — this intentionally mirrors real
 * portfolios where holdings are acquired at different times, so
 * switching the chart's range visibly demonstrates the holding-inception
 * clamp: a range longer than a holding's own history is clamped to that
 * holding's actual (mock) inception date rather than showing performance
 * from before it was "owned". NVDA/MSFT/AAPL are long-held (near the
 * full mock history); GOOGL/AMZN are more recent; JPM is a recent
 * addition (~2 months of mock history).
 */
function generateHoldingPerformance(
  datesSlice: string[],
  dailyMean: number,
  dailyVol: number,
  seed: number
): HoldingPerformancePoint[] {
  const rand = mulberry32(seed);
  const points: HoldingPerformancePoint[] = [
    { date: datesSlice[0], cumulativeReturnPct: 0 },
  ];
  let growth = 1;
  for (let i = 1; i < datesSlice.length; i++) {
    const dailyReturn = dailyMean + dailyVol * seededGaussian(rand);
    growth *= 1 + dailyReturn;
    points.push({ date: datesSlice[i], cumulativeReturnPct: (growth - 1) * 100 });
  }
  return points;
}

const HOLDING_CONFIGS = [
  { ticker: "NVDA", name: "NVIDIA Corp.", allocationPct: 24, inceptionIndex: 0, dailyMean: 0.0009, dailyVol: 0.021, seed: 501 },
  { ticker: "MSFT", name: "Microsoft Corp.", allocationPct: 21, inceptionIndex: 40, dailyMean: 0.0006, dailyVol: 0.013, seed: 502 },
  { ticker: "AAPL", name: "Apple Inc.", allocationPct: 18, inceptionIndex: 90, dailyMean: 0.00045, dailyVol: 0.012, seed: 503 },
  { ticker: "GOOGL", name: "Alphabet Inc.", allocationPct: 16, inceptionIndex: TRADING_DAYS - 252, dailyMean: 0.0007, dailyVol: 0.014, seed: 504 },
  { ticker: "AMZN", name: "Amazon.com Inc.", allocationPct: 13, inceptionIndex: TRADING_DAYS - 126, dailyMean: 0.0005, dailyVol: 0.015, seed: 505 },
  { ticker: "JPM", name: "JPMorgan Chase & Co.", allocationPct: 8, inceptionIndex: TRADING_DAYS - 42, dailyMean: 0.0004, dailyVol: 0.009, seed: 506 },
] as const;

const holdings: Holding[] = HOLDING_CONFIGS.map((cfg) => ({
  ticker: cfg.ticker,
  name: cfg.name,
  allocationPct: cfg.allocationPct,
  performance: generateHoldingPerformance(
    dates.slice(cfg.inceptionIndex),
    cfg.dailyMean,
    cfg.dailyVol,
    cfg.seed
  ),
})).sort((a, b) => b.allocationPct - a.allocationPct);

export const mockPortfolio: PortfolioSnapshot = {
  asOfDate: AS_OF_DATE,
  performance,
  holdings,
};

// --- Selectors ----------------------------------------------------------

/** The "YYYY-MM-DD" calendar day of a date-only or full ISO datetime
 * string. Range logic compares days as strings so both the mock data's
 * ISO datetimes and the real engine's date-only values work, without
 * ever building an invalid `Date` from a mixed format. */
function isoDay(date: string): string {
  return date.slice(0, 10);
}

/**
 * Subtracts whole calendar months, clamping to the last day of the
 * target month instead of overflowing into the next one: Mar 31 minus
 * 1 month is Feb 28 (or 29), not Mar 3 as `setUTCMonth` would give.
 * Years are expressed as 12-month steps, so Feb 29 minus 1 year is
 * Feb 28 rather than Mar 1.
 */
export function subtractMonthsClamped(date: Date, months: number): Date {
  const totalMonths = date.getUTCFullYear() * 12 + date.getUTCMonth() - months;
  const year = Math.floor(totalMonths / 12);
  const month = totalMonths - year * 12;
  const lastDayOfTarget = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDayOfTarget)));
}

/**
 * Nominal (pre-inception-clamp) start date for a given range.
 *
 * The window is (start, asOf]. For every range except YTD, `start` is
 * "asOf minus the period"; for YTD it is Jan 1. Which close the window
 * is measured FROM is decided by `rangeBaseDay`/`rangeBaseIndex` below.
 * "5D" here is only a calendar approximation (asOf minus 5 days); the
 * range math itself counts five trading days (see `rangeBaseIndex`).
 *
 * Exported so the main chart, the per-holding returns and the
 * server-side engine (app/lib/portfolio/range.ts) all share exactly one
 * definition of what each range means as a calendar window.
 */
export function rangeStartDate(range: RangeKey, asOfISO: string): Date {
  const asOf = new Date(`${isoDay(asOfISO)}T00:00:00Z`);

  switch (range) {
    case "5D": {
      const start = new Date(asOf);
      start.setUTCDate(start.getUTCDate() - 5);
      return start;
    }
    case "1M":
      return subtractMonthsClamped(asOf, 1);
    case "6M":
      return subtractMonthsClamped(asOf, 6);
    case "YTD":
      return new Date(Date.UTC(asOf.getUTCFullYear(), 0, 1));
    case "1Y":
      return subtractMonthsClamped(asOf, 12);
    case "5Y":
      return subtractMonthsClamped(asOf, 60);
    case "Max":
      return new Date(0);
  }
}

/**
 * The last calendar day whose close a calendar-based range is measured
 * FROM, or `null` for "Max" (measure from inception).
 *
 * A return over a window is "today's close / the close just before the
 * window began". For YTD that's the prior year's last close (Dec 31 or
 * earlier), so the day before Jan 1. For "1M"/"1Y"/etc. it's the close on
 * the same calendar day one period ago, or the most recent close before
 * it when that day wasn't a trading day. ("5D" is counted in trading
 * days instead; see `rangeBaseIndex`.)
 */
export function rangeBaseDay(
  range: Exclude<RangeKey, "5D">,
  asOfISO: string
): string | null {
  if (range === "Max") return null;
  const start = rangeStartDate(range, asOfISO);
  if (range === "YTD") start.setUTCDate(start.getUTCDate() - 1);
  return start.toISOString().slice(0, 10);
}

/**
 * Index of the point a range is measured from, in `points` (sorted
 * ascending, one point per trading day):
 *
 * - "5D": five trading days before the last point on or before asOf, so
 *   the range always spans five daily moves, whatever weekday asOf is
 *   and whether or not the week had a holiday.
 * - other ranges: the last point on or before `rangeBaseDay`.
 *
 * Falls back to the first point (inception) when the series has nothing
 * that early, i.e. the portfolio or holding is younger than the range.
 */
export function rangeBaseIndex(
  points: readonly { date: string }[],
  range: RangeKey,
  asOfISO: string
): number {
  const lastOnOrBefore = (day: string) => {
    let index = -1;
    for (let i = 0; i < points.length; i++) {
      if (isoDay(points[i].date) <= day) index = i;
      else break;
    }
    return index;
  };

  if (range === "5D") {
    return Math.max(0, lastOnOrBefore(isoDay(asOfISO)) - 5);
  }
  const baseDay = rangeBaseDay(range, asOfISO);
  return baseDay === null ? 0 : Math.max(0, lastOnOrBefore(baseDay));
}

/** Shared compounding-rebase step: given a cumulative-%-since-inception
 * value and a new base value, returns the cumulative % relative to that
 * base. Used by both `rebaseSeries` (3 series at once) and
 * `rebaseHoldingSeries` (1 series) so the actual math lives in one place. */
function rebaseCumulativeValue(value: number, baseValue: number): number {
  return ((1 + value / 100) / (1 + baseValue / 100) - 1) * 100;
}

/**
 * Exported so the server-side portfolio engine (app/lib/portfolio/range.ts)
 * can reuse this exact compounding-rebase math for real data instead of
 * reimplementing it — see the approved architecture report ("preserve the
 * existing range/rebase architecture wherever mathematically appropriate").
 * Behavior/signature unchanged; this is purely an added export.
 */
export function rebaseSeries(slice: PerformancePoint[]): PerformancePoint[] {
  if (slice.length === 0) return [];

  const base = slice[0];
  return slice.map((p) => ({
    date: p.date,
    portfolio: rebaseCumulativeValue(p.portfolio, base.portfolio),
    spy: rebaseCumulativeValue(p.spy, base.spy),
    qqq: rebaseCumulativeValue(p.qqq, base.qqq),
  }));
}

/** Same rebase as `rebaseSeries`, for a single-value holding series. */
export function rebaseHoldingSeries(
  slice: HoldingPerformancePoint[]
): HoldingPerformancePoint[] {
  if (slice.length === 0) return [];

  const base = slice[0];
  return slice.map((p) => ({
    date: p.date,
    cumulativeReturnPct: rebaseCumulativeValue(p.cumulativeReturnPct, base.cumulativeReturnPct),
  }));
}

/**
 * Resolves a holding's displayed return for the currently selected chart
 * range, measured from the last close before the range's window (see
 * `rangeBaseDay`), or from the holding's own inception if it is younger
 * than the range — a holding can never show performance from before it
 * was owned (in its current open-position period; see
 * `computeHoldingPerformance` for how the real engine determines that
 * period across a sell/re-entry).
 *
 * Returns `null` for a holding with no performance history
 * at all (not currently held, or genuinely no data) — this never
 * fabricates a value; the UI is expected to render an explicit "—" for
 * `null` rather than falling back to 0% or a stale number.
 */
export function getHoldingReturnForRange(
  holding: Holding,
  range: RangeKey,
  asOfDate: string
): number | null {
  const series = holding.performance;
  if (series.length === 0) return null;

  const startIndex = rangeBaseIndex(series, range, asOfDate);
  const rebased = rebaseHoldingSeries(series.slice(startIndex));
  const last = rebased[rebased.length - 1];
  return last ? last.cumulativeReturnPct : null;
}

/**
 * Slices the mock history to the requested range and rebases every
 * series so it reads 0% at the range's base close — the last close
 * before the window (see `rangeBaseDay`), so the window's first trading
 * day's move is included rather than absorbed into the base. Rebasing
 * compounds the cumulative-from-inception returns rather than naively
 * subtracting, since these are percentage growth figures, not linear
 * values. Every range, 5D included, comes from the daily closes.
 */
export function getPerformanceForRange(
  snapshot: PortfolioSnapshot,
  range: RangeKey
): PerformancePoint[] {
  const points = snapshot.performance;
  const startIndex = rangeBaseIndex(points, range, snapshot.asOfDate);

  return rebaseSeries(points.slice(startIndex));
}

// --- Formatters -----------------------------------------------------------

export function formatPercent(value: number, digits = 2): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(digits)}%`;
}

export function formatPercentagePoints(value: number, digits = 2): string {
  const sign = value > 0 ? "+" : value < 0 ? "-" : "";
  return `${sign}${Math.abs(value).toFixed(digits)} pp`;
}

const AP_MONTHS_ABBR = [
  "Jan.",
  "Feb.",
  "March",
  "April",
  "May",
  "June",
  "July",
  "Aug.",
  "Sept.",
  "Oct.",
  "Nov.",
  "Dec.",
];

const SHORT_MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** e.g. "Aug. 21, 2026" (AP style), for the data-through disclosure line */
export function formatAsOfDate(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  return `${AP_MONTHS_ABBR[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
}

/** e.g. "Aug 10, 2026" for the chart tooltip (a daily close), or
 * "Dec 21, 2026 (open)" for a portfolio's opening point, the only point
 * whose time isn't midnight. */
export function formatTooltipDate(dateISO: string): string {
  const d = new Date(dateISO);
  const day = `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  return d.getUTCHours() > 0 ? `${day} (open)` : day;
}

/** The range whose date labels suit the data actually shown: a portfolio
 * younger than the selected range would otherwise get a single "Dec" or
 * "2026" label. */
export function axisRangeForData(points: PerformancePoint[], range: RangeKey): RangeKey {
  if (points.length === 0 || range === "5D") return range;
  const first = new Date(points[0].date).getTime();
  const last = new Date(points[points.length - 1].date).getTime();
  const days = (last - first) / 86_400_000;
  if (days <= 45) return "1M";
  if (days <= 550 && (range === "5Y" || range === "Max")) return "1Y";
  return range;
}

// --- X-axis tick candidates ------------------------------------------------
// Each range has a fixed label unit (trading day / month / year).
// These functions derive tick candidates from the actual calendar
// boundaries for that unit — never arbitrary evenly-spaced dates then
// formatted down — so two candidates can never collapse to the same
// label. The chart still thins this candidate list for width/collisions,
// but it always thins *within* the correct unit for the selected range.

/** One tick per trading day, for the 5D and 1M ranges. */
export function getTradingDayTicks(points: PerformancePoint[]): string[] {
  const ticks: string[] = [];
  let lastKey = "";
  for (const p of points) {
    const key = p.date.slice(0, 10);
    if (key !== lastKey) {
      ticks.push(p.date);
      lastKey = key;
    }
  }
  return ticks;
}

/**
 * One tick per calendar month, in chronological order, for the 6M / YTD /
 * 1Y ranges — so each month label appears at most once. Recharts' own
 * automatic tick spacing chooses ticks by even pixel/index gaps, not by
 * label content, so it can't guarantee that on its own.
 */
export function getMonthTicks(points: PerformancePoint[]): string[] {
  const ticks: string[] = [];
  let lastKey = "";
  for (const p of points) {
    const d = new Date(p.date);
    const key = `${d.getUTCFullYear()}-${d.getUTCMonth()}`;
    if (key !== lastKey) {
      ticks.push(p.date);
      lastKey = key;
    }
  }
  return ticks;
}

/** Same idea as `getMonthTicks`, but one representative point per year — the
 * coarser scale used for multi-year ranges (5Y, Max). */
export function getYearTicks(points: PerformancePoint[]): string[] {
  const ticks: string[] = [];
  let lastYear = -1;
  for (const p of points) {
    const year = new Date(p.date).getUTCFullYear();
    if (year !== lastYear) {
      ticks.push(p.date);
      lastYear = year;
    }
  }
  return ticks;
}

/** Short axis label, tuned per range so labels stay legible at any width */
export function formatAxisDate(dateISO: string, range: RangeKey): string {
  const d = new Date(dateISO);

  if (range === "5D") return `${WEEKDAYS_SHORT[d.getUTCDay()]} ${d.getUTCDate()}`;
  if (range === "1M") return `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
  if (range === "6M" || range === "YTD" || range === "1Y") {
    return SHORT_MONTHS[d.getUTCMonth()];
  }

  // 5Y, Max
  return `${d.getUTCFullYear()}`;
}
