import { describe, expect, it } from "vitest";
import { groupBySector } from "./sectors";
import { TICKER_NAMES } from "./ticker-names";

const holding = (ticker: string, allocationPct: number) => ({ ticker, allocationPct });

describe("groupBySector", () => {
  it("sums each sector and sorts sectors and holdings largest first", () => {
    const groups = groupBySector([
      holding("XOM", 10),
      holding("NVDA", 20),
      holding("JPM", 30),
      holding("AAPL", 40),
    ]);
    expect(groups.map((g) => [g.sector, g.allocationPct])).toEqual([
      ["Technology", 60],
      ["Financials", 30],
      ["Energy", 10],
    ]);
    expect(groups[0].holdings.map((h) => h.ticker)).toEqual(["AAPL", "NVDA"]);
  });

  it("puts an unknown ticker under Other instead of dropping it", () => {
    expect(groupBySector([holding("ZZZZ", 1)])[0].sector).toBe("Other");
  });

  it("knows the sector of all 66 named holdings, across 11 sectors", () => {
    const groups = groupBySector(Object.keys(TICKER_NAMES).map((t) => holding(t, 1)));
    expect(groups).toHaveLength(11);
    expect(groups.map((g) => g.sector)).not.toContain("Other");
    expect(groups.flatMap((g) => g.holdings)).toHaveLength(66);
  });
});
