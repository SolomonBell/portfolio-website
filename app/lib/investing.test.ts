import { describe, expect, it } from "vitest";
import {
  getHoldingReturnForRange,
  getPerformanceForRange,
  mockPortfolio,
  RANGE_OPTIONS,
  rangeStartDate,
  sanitizeSnapshot,
  subtractMonthsClamped,
  type Holding,
  type HoldingPerformancePoint,
  type PortfolioSnapshot,
} from "./investing";

function holdingWith(performance: HoldingPerformancePoint[]): Holding {
  return { ticker: "TEST", name: "Test Co.", allocationPct: 12.5, performance };
}

describe("1 — holding owned before the selected window", () => {
  it("clamps to the range's nominal start, not the holding's full history", () => {
    // Two consecutive +10% compounding steps, so a correct rebase from
    // the later point gives +10% (not the naive-subtraction 11%, and
    // not the full-history +21%).
    const holding = holdingWith([
      { date: "2026-01-01", cumulativeReturnPct: 0 }, // holding inception, well before the window
      { date: "2026-07-21", cumulativeReturnPct: 10 }, // "1M" range's nominal start
      { date: "2026-08-21", cumulativeReturnPct: 21 }, // asOfDate
    ]);

    const result = getHoldingReturnForRange(holding, "1M", "2026-08-21");
    expect(result).toBeCloseTo(10, 6);
  });
});

describe("2 — holding purchased during the selected window", () => {
  const holding = holdingWith([
    { date: "2026-06-01", cumulativeReturnPct: 0 }, // purchased ~2.5 months before asOfDate
    { date: "2026-08-21", cumulativeReturnPct: 8 },
  ]);

  it("returns since the holding's own inception, not a full 1Y", () => {
    // Selecting 1Y (nominal start ~2025-08-21) must not pretend the
    // holding was owned for the full year — matches the AAPL example.
    expect(getHoldingReturnForRange(holding, "1Y", "2026-08-21")).toBeCloseTo(8, 6);
  });
});

describe("3 — Max starts at holding inception", () => {
  it("gives the same result as any range whose nominal start predates the holding", () => {
    const holding = holdingWith([
      { date: "2026-06-01", cumulativeReturnPct: 0 },
      { date: "2026-08-21", cumulativeReturnPct: 8 },
    ]);
    expect(getHoldingReturnForRange(holding, "Max", "2026-08-21")).toBeCloseTo(8, 6);
  });
});

describe("8 — different selected ranges return different correct values", () => {
  const holding = holdingWith([
    { date: "2026-01-01", cumulativeReturnPct: 0 },
    { date: "2026-07-21", cumulativeReturnPct: 10 },
    { date: "2026-08-21", cumulativeReturnPct: 21 },
  ]);

  it("1M and Max resolve to different, individually correct values", () => {
    expect(getHoldingReturnForRange(holding, "1M", "2026-08-21")).toBeCloseTo(10, 6);
    expect(getHoldingReturnForRange(holding, "Max", "2026-08-21")).toBeCloseTo(21, 6);
  });
});

describe("9 — allocation is unaffected by the selected timeframe", () => {
  it("holding.allocationPct never changes across getHoldingReturnForRange calls", () => {
    const holding = holdingWith([
      { date: "2026-01-01", cumulativeReturnPct: 0 },
      { date: "2026-08-21", cumulativeReturnPct: 12 },
    ]);
    const before = holding.allocationPct;
    for (const range of ["5D", "1M", "6M", "YTD", "1Y", "5Y", "Max"] as const) {
      getHoldingReturnForRange(holding, range, "2026-08-21");
      expect(holding.allocationPct).toBe(before);
    }
  });
});

describe("10 — placeholder (mock) holdings update deterministically with the selected range", () => {
  it("a long-held mock holding (NVDA) differs across ranges, deterministically", () => {
    const nvda = mockPortfolio.holdings.find((h) => h.ticker === "NVDA");
    expect(nvda).toBeDefined();
    if (!nvda) return;

    const oneMonth = getHoldingReturnForRange(nvda, "1M", mockPortfolio.asOfDate);
    const oneYear = getHoldingReturnForRange(nvda, "1Y", mockPortfolio.asOfDate);
    expect(oneMonth).not.toBeNull();
    expect(oneYear).not.toBeNull();
    expect(oneMonth).not.toBeCloseTo(oneYear as number, 3);

    // Calling again with the same range gives the identical value — no
    // per-render randomness.
    expect(getHoldingReturnForRange(nvda, "1M", mockPortfolio.asOfDate)).toBe(oneMonth);
  });

  it("a recently-added mock holding (JPM) clamps 1Y and Max to the same value", () => {
    const jpm = mockPortfolio.holdings.find((h) => h.ticker === "JPM");
    expect(jpm).toBeDefined();
    if (!jpm) return;

    // JPM's mock inception is only ~2 months before asOfDate, so both a
    // 1Y and a Max request should clamp to that same actual inception
    // date and produce the identical return.
    const oneYear = getHoldingReturnForRange(jpm, "1Y", mockPortfolio.asOfDate);
    const max = getHoldingReturnForRange(jpm, "Max", mockPortfolio.asOfDate);
    expect(oneYear).toBeCloseTo(max as number, 6);
  });
});

describe("11 — no 1D range: every range comes from daily closes", () => {
  it("RANGE_OPTIONS no longer offers 1D", () => {
    expect(RANGE_OPTIONS).toEqual(["5D", "1M", "6M", "YTD", "1Y", "5Y", "Max"]);
  });

  it("5D on the main chart is the last five daily moves, from the daily series", () => {
    const fiveDay = getPerformanceForRange(mockPortfolio, "5D");
    const daily = mockPortfolio.performance;
    expect(fiveDay).toHaveLength(6); // base close + 5 trading days
    expect(fiveDay.map((p) => p.date)).toEqual(daily.slice(-6).map((p) => p.date));
    expect(fiveDay[0].portfolio).toBeCloseTo(0, 6);
    const base = daily[daily.length - 6];
    const last = daily[daily.length - 1];
    const expected = ((1 + last.portfolio / 100) / (1 + base.portfolio / 100) - 1) * 100;
    expect(fiveDay[5].portfolio).toBeCloseTo(expected, 6);
  });
});

// --- Audit fixes -----------------------------------------------------------

/** One point per weekday from `start` to `end` (inclusive), compounding
 * +1% per trading day, so a window of n daily moves is (1.01^n - 1). */
function dailyHolding(start: string, end: string, dateFormat: "day" | "datetime" = "day"): Holding {
  const performance: HoldingPerformancePoint[] = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  let growth = 1;
  while (cursor.toISOString().slice(0, 10) <= end) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) {
      if (performance.length > 0) growth *= 1.01;
      performance.push({
        date: dateFormat === "day" ? cursor.toISOString().slice(0, 10) : cursor.toISOString(),
        cumulativeReturnPct: (growth - 1) * 100,
      });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return holdingWith(performance);
}

const nMoves = (n: number) => (1.01 ** n - 1) * 100;

describe("fix 1 — a range is measured from the last close before its window", () => {
  it("YTD includes the year's first trading day (base = prior year's last close)", () => {
    const snapshot: PortfolioSnapshot = {
      asOfDate: "2026-01-05",
      performance: [
        { date: "2025-12-31", portfolio: 0, spy: 0, qqq: 0 },
        { date: "2026-01-02", portfolio: 10, spy: 5, qqq: 8 }, // first trading day of 2026
        { date: "2026-01-05", portfolio: 10, spy: 5, qqq: 8 },
      ],
      holdings: [],
    };

    const ytd = getPerformanceForRange(snapshot, "YTD");
    expect(ytd[0].date).toBe("2025-12-31");
    expect(ytd[ytd.length - 1].portfolio).toBeCloseTo(10, 6); // was 0 before the fix
    expect(ytd[ytd.length - 1].spy).toBeCloseTo(5, 6);
  });

  it("holding YTD also includes the first trading day", () => {
    const holding = dailyHolding("2025-12-29", "2026-01-09");
    // 2026 trading days through Jan 9: Jan 1 (no holiday calendar in this
    // fixture), 2, 5, 6, 7, 8, 9 = 7 daily moves since the Dec 31 close.
    expect(getHoldingReturnForRange(holding, "YTD", "2026-01-09")).toBeCloseTo(nMoves(7), 6);
  });

  it("5D spans five daily moves when asOf is a Friday (was four)", () => {
    const holding = dailyHolding("2026-08-03", "2026-08-21"); // 2026-08-21 is a Friday
    expect(getHoldingReturnForRange(holding, "5D", "2026-08-21")).toBeCloseTo(nMoves(5), 6);
  });

  it("5D spans five daily moves when asOf is mid-week too", () => {
    const holding = dailyHolding("2026-08-03", "2026-08-19"); // Wednesday
    expect(getHoldingReturnForRange(holding, "5D", "2026-08-19")).toBeCloseTo(nMoves(5), 6);
  });

  it("1M is measured from the close one month earlier", () => {
    const holding = dailyHolding("2026-06-01", "2026-08-21");
    // Base = Tue 2026-07-21 close; Jul 22..Aug 21 = 23 weekday moves.
    expect(getHoldingReturnForRange(holding, "1M", "2026-08-21")).toBeCloseTo(nMoves(23), 6);
  });

  it("falls back to inception when the base would be before it", () => {
    const holding = dailyHolding("2026-08-17", "2026-08-21"); // only 4 moves of history
    expect(getHoldingReturnForRange(holding, "5D", "2026-08-21")).toBeCloseTo(nMoves(4), 6);
    expect(getHoldingReturnForRange(holding, "1Y", "2026-08-21")).toBeCloseTo(nMoves(4), 6);
  });
});

describe("fix 2 — month subtraction clamps to the end of the target month", () => {
  const day = (d: Date) => d.toISOString().slice(0, 10);

  it("Mar 31 minus 1 month is Feb 28, not Mar 3", () => {
    expect(day(subtractMonthsClamped(new Date("2026-03-31T00:00:00Z"), 1))).toBe("2026-02-28");
    expect(day(rangeStartDate("1M", "2026-03-31"))).toBe("2026-02-28");
  });

  it("handles leap years, 6M and year boundaries", () => {
    expect(day(subtractMonthsClamped(new Date("2028-03-31T00:00:00Z"), 1))).toBe("2028-02-29");
    expect(day(rangeStartDate("6M", "2026-08-31"))).toBe("2026-02-28");
    expect(day(rangeStartDate("1M", "2026-01-15"))).toBe("2025-12-15");
  });

  it("1Y from Feb 29 is Feb 28 of the prior year, not Mar 1", () => {
    expect(day(rangeStartDate("1Y", "2028-02-29"))).toBe("2027-02-28");
    expect(day(rangeStartDate("5Y", "2028-02-29"))).toBe("2023-02-28");
  });

  it("a 1M range on Mar 31 is measured from the Feb 27 close (last close by Feb 28)", () => {
    const holding = dailyHolding("2026-02-02", "2026-03-31");
    // Feb 28 2026 is a Saturday, so the base is Fri Feb 27; Mar 2..31 = 22 moves.
    // Before the fix the base was Mar 3, giving only 20 moves.
    expect(getHoldingReturnForRange(holding, "1M", "2026-03-31")).toBeCloseTo(nMoves(22), 6);
  });
});

describe("fix 6 — mock holdings with ISO datetime dates", () => {
  it("clamps to the holding's inception without building an Invalid Date", () => {
    const holding = dailyHolding("2026-08-10", "2026-08-21", "datetime");
    expect(holding.performance[0].date).toBe("2026-08-10T00:00:00.000Z");
    expect(getHoldingReturnForRange(holding, "1Y", "2026-08-21")).toBeCloseTo(nMoves(9), 6);
    expect(getHoldingReturnForRange(holding, "5D", "2026-08-21")).toBeCloseTo(nMoves(5), 6);
  });

  it("every real mock holding gets a finite return for every daily range", () => {
    for (const holding of mockPortfolio.holdings) {
      for (const range of ["5D", "1M", "6M", "YTD", "1Y", "5Y", "Max"] as const) {
        const value = getHoldingReturnForRange(holding, range, mockPortfolio.asOfDate);
        expect(Number.isFinite(value)).toBe(true);
      }
    }
  });
});

describe("sanitizeSnapshot — only public percentage fields reach the client", () => {
  it("drops any extra field at every level", () => {
    const leaky = {
      asOfDate: "2026-08-21",
      totalValue: 12345, // the kind of field that must never be serialized to the page
      performance: [{ date: "2026-08-21", portfolio: 1, spy: 2, qqq: 3, cash: 500 }],
      holdings: [
        {
          ticker: "AAPL",
          name: "Apple Inc.",
          allocationPct: 100,
          shares: 10,
          costBasis: 2000,
          performance: [{ date: "2026-08-21", cumulativeReturnPct: 4, value: 2080 }],
        },
      ],
    } as unknown as PortfolioSnapshot;

    expect(sanitizeSnapshot(leaky)).toEqual({
      asOfDate: "2026-08-21",
      performance: [{ date: "2026-08-21", portfolio: 1, spy: 2, qqq: 3 }],
      holdings: [
        {
          ticker: "AAPL",
          name: "Apple Inc.",
          allocationPct: 100,
          performance: [{ date: "2026-08-21", cumulativeReturnPct: 4 }],
        },
      ],
    });
  });
});
