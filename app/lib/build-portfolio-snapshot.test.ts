import { afterEach, describe, expect, it, vi } from "vitest";
import { buildPortfolioSnapshot, SnapshotBuildError } from "./build-portfolio-snapshot";
import { normalizeApiStocksResponse } from "./market-data/apistocks";
import type { DailyPricePoint, MarketDataProvider } from "./market-data/provider";
import type { Transaction } from "./portfolio";

function mockProvider(data: Record<string, DailyPricePoint[]>): MarketDataProvider {
  return {
    getDailyCloses: vi.fn(async (symbol: string) => {
      const series = data[symbol];
      if (!series) throw new Error(`no fixture data for ${symbol}`);
      return series;
    }),
  };
}

function series(prices: Record<string, number>): DailyPricePoint[] {
  return Object.entries(prices).map(([date, close]) => ({ date, close }));
}

describe("1 — empty ledger -> controlled not-started behavior", () => {
  it("returns a not-started result without invoking the provider", async () => {
    const provider = mockProvider({});
    const result = await buildPortfolioSnapshot({ transactions: [], provider });

    expect(result).toEqual({ status: "not-started" });
    expect(provider.getDailyCloses).not.toHaveBeenCalled();
  });
});

describe("2 — one funded portfolio", () => {
  const transactions: Transaction[] = [
    { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
    { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
  ];
  const provider = mockProvider({
    AAPL: series({ "2026-08-18": 200, "2026-08-19": 210, "2026-08-20": 220 }),
    SPY: series({ "2026-08-18": 450, "2026-08-19": 452, "2026-08-20": 454 }),
    QQQ: series({ "2026-08-18": 380, "2026-08-19": 382, "2026-08-20": 384 }),
  });

  it("builds a ready snapshot with correct portfolio return and one holding", async () => {
    const result = await buildPortfolioSnapshot({
      transactions,
      provider,
      dateEnd: "2026-08-20",
      tickerNames: { AAPL: "Apple Inc." },
    });

    expect(result.status).toBe("ready");
    if (result.status !== "ready") throw new Error("expected ready");

    expect(result.snapshot.performance).toHaveLength(3);
    expect(result.snapshot.performance[0].portfolio).toBeCloseTo(0, 6);
    expect(result.snapshot.performance[2].portfolio).toBeCloseTo(10, 6); // 200 -> 220

    expect(result.snapshot.holdings).toHaveLength(1);
    expect(result.snapshot.holdings[0]).toMatchObject({
      ticker: "AAPL",
      name: "Apple Inc.",
      allocationPct: 100,
    });
    expect(result.snapshot.holdings[0].performance).toHaveLength(3);
    expect(result.snapshot.holdings[0].performance[0].cumulativeReturnPct).toBeCloseTo(0, 6);
    expect(result.snapshot.holdings[0].performance[2].cumulativeReturnPct).toBeCloseTo(10, 6);
  });
});

describe("3 — multiple holdings", () => {
  it("computes allocation percentages that sum to ~100 across holdings", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 2000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
      { id: "b2", date: "2026-08-18", type: "BUY", ticker: "MSFT", shares: 2, price: 500 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 200 }),
      MSFT: series({ "2026-08-18": 500, "2026-08-19": 500 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 450 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 380 }),
    });

    const result = await buildPortfolioSnapshot({
      transactions,
      provider,
      dateEnd: "2026-08-19",
    });
    if (result.status !== "ready") throw new Error("expected ready");

    expect(result.snapshot.holdings).toHaveLength(2);
    const totalAllocation = result.snapshot.holdings.reduce(
      (sum, h) => sum + h.allocationPct,
      0
    );
    expect(totalAllocation).toBeCloseTo(100, 6);
  });
});

describe("4 — benchmark assembly", () => {
  it("includes correctly rebased SPY and QQQ series alongside the portfolio", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 200 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 459 }), // +2%
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 372.4 }), // -2%
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-19" });
    if (result.status !== "ready") throw new Error("expected ready");

    expect(result.snapshot.performance[1].spy).toBeCloseTo(2, 6);
    expect(result.snapshot.performance[1].qqq).toBeCloseTo(-2, 6);
  });
});

describe("5 — latest-common-date trimming", () => {
  it("trims to the common floor rather than the longest series' range", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 205 }), // stops at 08-19
      SPY: series({ "2026-08-18": 450, "2026-08-19": 452, "2026-08-20": 454 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 382, "2026-08-20": 384 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-20" });
    if (result.status !== "ready") throw new Error("expected ready");

    expect(result.snapshot.asOfDate).toBe("2026-08-19");
    expect(result.snapshot.performance).toHaveLength(2);
  });
});

describe("6 — missing holding price data (single-day gap)", () => {
  it("excludes the gapped date instead of throwing", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      // AAPL is missing 08-19 entirely (a gap), present again on 08-20
      AAPL: series({ "2026-08-18": 200, "2026-08-20": 210 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 451, "2026-08-20": 454 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 381, "2026-08-20": 384 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-20" });
    if (result.status !== "ready") throw new Error("expected ready");

    expect(result.snapshot.performance.map((p) => p.date)).toEqual([
      "2026-08-18",
      "2026-08-20",
    ]);
  });
});

describe("7 — missing benchmark price data (single-day gap)", () => {
  it("excludes a date QQQ is missing, even though the holding and SPY have it", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 205, "2026-08-20": 210 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 451, "2026-08-20": 454 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-20": 384 }), // missing 08-19
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-20" });
    if (result.status !== "ready") throw new Error("expected ready");

    expect(result.snapshot.performance.map((p) => p.date)).toEqual([
      "2026-08-18",
      "2026-08-20",
    ]);
  });
});

describe("8 — provider error propagation", () => {
  it("rejects rather than silently falling back when a required fetch fails", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider: MarketDataProvider = {
      getDailyCloses: vi.fn(async (symbol: string) => {
        if (symbol === "QQQ") throw new Error("APIStocks request failed: 503");
        return series({ "2026-08-18": 200, "2026-08-19": 200 });
      }),
    };

    await expect(
      buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-19" })
    ).rejects.toThrow(/503/);
  });
});

describe("9 — public snapshot contains no dollar/share/private values", () => {
  it("holdings objects contain exactly ticker, name, allocationPct, performance", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 200 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 450 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 380 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-19" });
    if (result.status !== "ready") throw new Error("expected ready");

    for (const holding of result.snapshot.holdings) {
      expect(Object.keys(holding).sort()).toEqual(
        ["allocationPct", "name", "performance", "ticker"].sort()
      );
      for (const point of holding.performance) {
        expect(Object.keys(point).sort()).toEqual(["cumulativeReturnPct", "date"].sort());
      }
    }
    for (const point of result.snapshot.performance) {
      expect(Object.keys(point).sort()).toEqual(["date", "portfolio", "qqq", "spy"].sort());
    }
  });
});

describe("10 — correct asOfDate", () => {
  it("matches the latest common trading date, not today's calendar date", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 205 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 452 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 382 }),
    });

    const result = await buildPortfolioSnapshot({
      transactions,
      provider,
      dateEnd: "2026-08-19",
    });
    if (result.status !== "ready") throw new Error("expected ready");
    expect(result.snapshot.asOfDate).toBe("2026-08-19");
  });

  it("throws SnapshotBuildError when there is no common date at all", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200 }),
      SPY: series({ "2026-08-19": 450 }), // no overlapping date
      QQQ: series({ "2026-08-19": 380 }),
    });

    await expect(
      buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-19" })
    ).rejects.toThrow(SnapshotBuildError);
  });
});

describe("11 — real-series shape matches existing PortfolioSnapshot", () => {
  it("returns the exact PortfolioSnapshot shape (asOfDate, performance, holdings)", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 200 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 450 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 380 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-19" });
    if (result.status !== "ready") throw new Error("expected ready");

    expect(typeof result.snapshot.asOfDate).toBe("string");
    expect(Array.isArray(result.snapshot.performance)).toBe(true);
    expect(Array.isArray(result.snapshot.holdings)).toBe(true);
    for (const p of result.snapshot.performance) {
      expect(typeof p.date).toBe("string");
      expect(typeof p.portfolio).toBe("number");
      expect(typeof p.spy).toBe("number");
      expect(typeof p.qqq).toBe("number");
    }
  });
});

describe("12 — split-adjusted valuation path is used", () => {
  it("stays economically continuous through a split, proving split-adjusted mode is active", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 5000 },
      { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 10, price: 500 },
      { id: "sp1", date: "2026-08-20", type: "SPLIT", ticker: "AAPL", ratio: [4, 1] },
    ];
    // Split-adjusted-style fixture: pre-split prices already divided by 4.
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 125, "2026-08-19": 125, "2026-08-20": 125 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 450, "2026-08-20": 450 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 380, "2026-08-20": 380 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-20" });
    if (result.status !== "ready") throw new Error("expected ready");

    // Flat adjusted prices the whole way through (no real price move) and
    // a split in the middle: if split-adjusted mode were NOT active, the
    // raw pre-split share count (10) against these already-divided
    // prices would show as if the position had lost 75% of its value
    // before the split. Instead, it must read exactly 0% throughout.
    for (const point of result.snapshot.performance) {
      expect(point.portfolio).toBeCloseTo(0, 6);
    }
  });
});

describe("fix 3 — weekend inception deposit", () => {
  it("builds from the next trading day instead of throwing", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-15", type: "DEPOSIT", amount: 1000 }, // Saturday
      { id: "b1", date: "2026-08-17", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-17": 200, "2026-08-18": 210 }),
      SPY: series({ "2026-08-17": 450, "2026-08-18": 452 }),
      QQQ: series({ "2026-08-17": 380, "2026-08-18": 382 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-18" });
    if (result.status !== "ready") throw new Error("expected ready");
    expect(result.snapshot.performance.map((p) => p.date)).toEqual(["2026-08-17", "2026-08-18"]);
    expect(result.snapshot.performance[1].portfolio).toBeCloseTo(5, 6);
  });
});

describe("fix 4 — each ticker needs prices only while it's held", () => {
  it("a ticker bought after inception (e.g. a later IPO) keeps the earlier history", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-17", type: "DEPOSIT", amount: 2000 },
      { id: "b1", date: "2026-08-17", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
      { id: "b2", date: "2026-08-19", type: "BUY", ticker: "NEWCO", shares: 10, price: 100 },
    ];
    const provider = mockProvider({
      AAPL: series({ "2026-08-17": 200, "2026-08-18": 220, "2026-08-19": 220, "2026-08-20": 220 }),
      NEWCO: series({ "2026-08-19": 100, "2026-08-20": 100 }), // first trading day 08-19
      SPY: series({ "2026-08-17": 450, "2026-08-18": 450, "2026-08-19": 450, "2026-08-20": 450 }),
      QQQ: series({ "2026-08-17": 380, "2026-08-18": 380, "2026-08-19": 380, "2026-08-20": 380 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-20" });
    if (result.status !== "ready") throw new Error("expected ready");
    expect(result.snapshot.performance.map((p) => p.date)).toEqual([
      "2026-08-17",
      "2026-08-18",
      "2026-08-19",
      "2026-08-20",
    ]);
    // 2000 -> 2100 on 08-18 (AAPL +10% on half the account), flat after.
    expect(result.snapshot.performance[3].portfolio).toBeCloseTo(5, 6);
  });

  it("a ticker sold and later delisted does not freeze asOfDate", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-17", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-08-17", type: "BUY", ticker: "GONE", shares: 5, price: 200 },
      { id: "s1", date: "2026-08-18", type: "SELL", ticker: "GONE", shares: 5, price: 200 },
    ];
    const provider = mockProvider({
      GONE: series({ "2026-08-17": 200 }), // feed ends; the sale filled before the close
      SPY: series({ "2026-08-17": 450, "2026-08-18": 450, "2026-08-19": 450, "2026-08-20": 450 }),
      QQQ: series({ "2026-08-17": 380, "2026-08-18": 380, "2026-08-19": 380, "2026-08-20": 380 }),
    });

    const result = await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-20" });
    if (result.status !== "ready") throw new Error("expected ready");
    expect(result.snapshot.asOfDate).toBe("2026-08-20"); // was frozen at 08-17
    expect(result.snapshot.holdings).toEqual([]);
  });

  it("fetches each ticker only from its first trade, and a closed one only to its last", async () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-08-03", type: "DEPOSIT", amount: 5000 },
      { id: "b1", date: "2026-08-05", type: "BUY", ticker: "HELD", shares: 1, price: 100 },
      { id: "b2", date: "2026-08-10", type: "BUY", ticker: "SOLD", shares: 1, price: 100 },
      { id: "s2", date: "2026-08-12", type: "SELL", ticker: "SOLD", shares: 1, price: 100 },
    ];
    const flat = (from: string, to: string) =>
      series(
        Object.fromEntries(
          ["2026-08-03", "2026-08-04", "2026-08-05", "2026-08-06", "2026-08-07",
           "2026-08-10", "2026-08-11", "2026-08-12", "2026-08-13", "2026-08-14"]
            .filter((d) => d >= from && d <= to)
            .map((d) => [d, 100])
        )
      );
    const provider = mockProvider({
      HELD: flat("2026-08-05", "2026-08-14"),
      SOLD: flat("2026-08-10", "2026-08-12"),
      SPY: flat("2026-08-03", "2026-08-14"),
      QQQ: flat("2026-08-03", "2026-08-14"),
    });

    await buildPortfolioSnapshot({ transactions, provider, dateEnd: "2026-08-14" });
    expect(provider.getDailyCloses).toHaveBeenCalledWith("HELD", "2026-08-05", "2026-08-14");
    expect(provider.getDailyCloses).toHaveBeenCalledWith("SOLD", "2026-08-10", "2026-08-12");
    expect(provider.getDailyCloses).toHaveBeenCalledWith("SPY", "2026-08-03", "2026-08-14");
  });
});

describe("step 2 — default ledger comes from PORTFOLIO_LEDGER_JSON", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("uses the env ledger when no transactions are injected", async () => {
    vi.stubEnv(
      "PORTFOLIO_LEDGER_JSON",
      JSON.stringify([
        { id: "d1", date: "2026-08-18", type: "DEPOSIT", amount: 1000 },
        { id: "b1", date: "2026-08-18", type: "BUY", ticker: "AAPL", shares: 5, price: 200 },
      ])
    );
    const provider = mockProvider({
      AAPL: series({ "2026-08-18": 200, "2026-08-19": 220 }),
      SPY: series({ "2026-08-18": 450, "2026-08-19": 450 }),
      QQQ: series({ "2026-08-18": 380, "2026-08-19": 380 }),
    });

    const result = await buildPortfolioSnapshot({ provider, dateEnd: "2026-08-19" });
    if (result.status !== "ready") throw new Error("expected ready");
    expect(result.snapshot.performance[1].portfolio).toBeCloseTo(10, 6);
  });

  it("falls back to the committed empty ledger (not-started) when the env var is unset", async () => {
    vi.stubEnv("PORTFOLIO_LEDGER_JSON", "");
    const provider = mockProvider({});
    await expect(buildPortfolioSnapshot({ provider })).resolves.toEqual({ status: "not-started" });
    expect(provider.getDailyCloses).not.toHaveBeenCalled();
  });
});

describe("starting at the market open", () => {
  // 100 of AAPL and 100 of MSFT at the open; AAPL closes +10%, MSFT flat.
  const transactions: Transaction[] = [
    { id: "d1", date: "2026-12-21", type: "DEPOSIT", amount: 200 },
    { id: "b1", date: "2026-12-21", type: "BUY", ticker: "AAPL", shares: 1, price: 100 },
    { id: "b2", date: "2026-12-21", type: "BUY", ticker: "MSFT", shares: 2, price: 50 },
  ];
  const benchmark = (open: number, closes: Record<string, number>) =>
    series(closes).map((p, i) => (i === 0 ? { ...p, open } : p));
  const prices = () => ({
    AAPL: series({ "2026-12-21": 110, "2026-12-22": 110 }),
    MSFT: series({ "2026-12-21": 50, "2026-12-22": 60 }),
    SPY: benchmark(400, { "2026-12-21": 404, "2026-12-22": 408 }),
    QQQ: benchmark(300, { "2026-12-21": 297, "2026-12-22": 303 }),
  });
  const build = (data: Record<string, DailyPricePoint[]>, start?: "open" | "close") =>
    buildPortfolioSnapshot({
      transactions,
      provider: mockProvider(data),
      dateEnd: "2026-12-22",
      start,
    });

  it("measures day one from open to close for the portfolio and both benchmarks", async () => {
    const result = await build(prices(), "open");
    if (result.status !== "ready") throw new Error("expected ready");
    const { performance, asOfDate } = result.snapshot;

    expect(performance.map((p) => p.date)).toEqual([
      "2026-12-21T14:30:00.000Z",
      "2026-12-21",
      "2026-12-22",
    ]);
    expect(performance[0]).toMatchObject({ portfolio: 0, spy: 0, qqq: 0 });
    expect(performance[1].portfolio).toBeCloseTo(5, 6);
    expect(performance[1].spy).toBeCloseTo(1, 6);
    expect(performance[1].qqq).toBeCloseTo(-1, 6);
    expect(performance[2].portfolio).toBeCloseTo(15, 6); // 230 / 200
    expect(performance[2].spy).toBeCloseTo(2, 6);
    expect(asOfDate).toBe("2026-12-22");
  });

  it("measures each holding from its opening price too", async () => {
    const result = await build(prices(), "open");
    if (result.status !== "ready") throw new Error("expected ready");
    const returns = Object.fromEntries(
      result.snapshot.holdings.map((h) => [
        h.ticker,
        h.performance.map((p) => Math.round(p.cumulativeReturnPct * 1e6) / 1e6),
      ])
    );
    expect(returns).toEqual({ AAPL: [0, 10, 10], MSFT: [0, 0, 20] });
  });

  it("still measures from the first close by default", async () => {
    const result = await build(prices());
    if (result.status !== "ready") throw new Error("expected ready");
    expect(result.snapshot.performance.map((p) => p.date)).toEqual(["2026-12-21", "2026-12-22"]);
    expect(result.snapshot.performance[0].portfolio).toBe(0);
  });

  it("fails rather than guessing when a benchmark has no opening price", async () => {
    const data = { ...prices(), SPY: series({ "2026-12-21": 404, "2026-12-22": 408 }) };
    await expect(build(data, "open")).rejects.toThrow(/No opening price for SPY/);
  });

  it("waits, after one request, while the feed has no prices at all yet", async () => {
    const provider = mockProvider({ SPY: [] });
    const result = await buildPortfolioSnapshot({
      transactions,
      provider,
      dateEnd: "2026-12-22",
      start: "open",
    });
    expect(result).toEqual({
      status: "awaiting-prices",
      missing: ["SPY"],
      snapshot: {
        asOfDate: "2026-12-21",
        performance: [],
        holdings: [
          { ticker: "AAPL", name: "AAPL", allocationPct: 50, performance: [] },
          { ticker: "MSFT", name: "MSFT", allocationPct: 50, performance: [] },
        ],
      },
    });
    expect(provider.getDailyCloses).toHaveBeenCalledTimes(1);
  });

  it("waits, naming the ticker, when one holding has no first-day price yet", async () => {
    const result = await build({ ...prices(), MSFT: [] }, "open");
    expect(result).toMatchObject({ status: "awaiting-prices", missing: ["MSFT"] });
  });

  it("fails, naming the ticker, if a first-day price is still missing days later", async () => {
    await expect(
      buildPortfolioSnapshot({
        transactions,
        provider: mockProvider({ ...prices(), MSFT: series({ "2026-12-22": 60 }) }),
        dateEnd: "2026-12-28",
        start: "open",
      })
    ).rejects.toThrow(/2026-12-21; missing: MSFT/);
  });
});

describe("APIStocks rows with a zero close", () => {
  it("ends on the last good day, with normal returns and allocations", async () => {
    // As on Dec 22, 2026: a good Dec 21 (opening and closing prices), then
    // Dec 22 rows with Close = 0 for every symbol. Fed through the real
    // APIStocks normalization.
    const raw = (open: number, close: number) =>
      normalizeApiStocksResponse("X", {
        Results: [
          { Date: "2026-12-21", Open: open, Close: close },
          { Date: "2026-12-22", Open: 0, Close: 0 },
        ],
      });
    const result = await buildPortfolioSnapshot({
      transactions: [
        { id: "d1", date: "2026-12-21", type: "DEPOSIT", amount: 200 },
        { id: "b1", date: "2026-12-21", type: "BUY", ticker: "AAPL", shares: 1, price: 100 },
        { id: "b2", date: "2026-12-21", type: "BUY", ticker: "MSFT", shares: 2, price: 50 },
      ],
      provider: mockProvider({
        AAPL: raw(100, 110),
        MSFT: raw(50, 50),
        SPY: raw(400, 404),
        QQQ: raw(300, 297),
      }),
      dateEnd: "2026-12-22",
      start: "open",
    });

    if (result.status !== "ready") throw new Error("expected ready");
    const { asOfDate, performance, holdings } = result.snapshot;
    expect(asOfDate).toBe("2026-12-21");
    expect(performance.map((p) => p.date)).toEqual(["2026-12-21T14:30:00.000Z", "2026-12-21"]);
    expect(performance[1].portfolio).toBeCloseTo(5, 6); // 210 / 200
    expect(performance[1].spy).toBeCloseTo(1, 6);
    expect(performance[1].qqq).toBeCloseTo(-1, 6);
    expect(holdings.map((h) => [h.ticker, Math.round(h.allocationPct * 100) / 100])).toEqual([
      ["AAPL", 52.38], // 110 / 210
      ["MSFT", 47.62], // 100 / 210
    ]);
  });
});
