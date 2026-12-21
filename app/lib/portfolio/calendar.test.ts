import { describe, expect, it } from "vitest";
import { buildHeldTradingCalendar, snapToTradingDate } from "./calendar";
import type { PriceHistory, Transaction } from "./types";

const calendar = ["2026-01-02", "2026-01-05", "2026-01-06", "2026-01-07"];

describe("fix 3 — snapToTradingDate", () => {
  it("keeps a date that is a trading day", () => {
    expect(snapToTradingDate("2026-01-05", calendar)).toBe("2026-01-05");
  });

  it("moves a weekend date to the next trading day", () => {
    expect(snapToTradingDate("2026-01-03", calendar)).toBe("2026-01-05"); // Saturday
    expect(snapToTradingDate("2026-01-04", calendar)).toBe("2026-01-05"); // Sunday
  });

  it("moves a date before the calendar to its first day", () => {
    expect(snapToTradingDate("2025-12-31", calendar)).toBe("2026-01-02");
  });

  it("returns null for a date after the last trading day", () => {
    expect(snapToTradingDate("2026-01-08", calendar)).toBeNull();
  });
});

describe("fix 4 — buildHeldTradingCalendar only requires prices while a ticker is held", () => {
  const benchmarkDates = ["2026-01-02", "2026-01-05", "2026-01-06", "2026-01-07"];

  it("a ticker bought later (e.g. a recent IPO) does not remove earlier dates", () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-01-02", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-01-06", type: "BUY", ticker: "IPO", shares: 1, price: 100 },
    ];
    const prices: PriceHistory = {
      IPO: [
        { date: "2026-01-06", price: 100 },
        { date: "2026-01-07", price: 101 },
      ],
    };
    expect(buildHeldTradingCalendar(transactions, benchmarkDates, prices)).toEqual(benchmarkDates);
  });

  it("a ticker sold and then delisted does not freeze later dates", () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-01-02", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-01-02", type: "BUY", ticker: "GONE", shares: 1, price: 100 },
      { id: "s1", date: "2026-01-05", type: "SELL", ticker: "GONE", shares: 1, price: 100 },
    ];
    const prices: PriceHistory = {
      GONE: [{ date: "2026-01-02", price: 100 }], // no prices after the sale
    };
    expect(buildHeldTradingCalendar(transactions, benchmarkDates, prices)).toEqual(benchmarkDates);
  });

  it("still skips a date where a HELD ticker has no price (never fabricates one)", () => {
    const transactions: Transaction[] = [
      { id: "d1", date: "2026-01-02", type: "DEPOSIT", amount: 1000 },
      { id: "b1", date: "2026-01-02", type: "BUY", ticker: "XYZ", shares: 1, price: 100 },
    ];
    const prices: PriceHistory = {
      XYZ: [
        { date: "2026-01-02", price: 100 },
        { date: "2026-01-06", price: 100 },
        { date: "2026-01-07", price: 100 },
      ],
    };
    expect(buildHeldTradingCalendar(transactions, benchmarkDates, prices)).toEqual([
      "2026-01-02",
      "2026-01-06",
      "2026-01-07",
    ]);
  });
});
