// Sector of each holding, for grouping the holdings list. A ticker that
// isn't listed here is grouped under "Other".

const SECTOR_TICKERS: Record<string, string> = {
  Technology:
    "AAPL NVDA MSFT AVGO TSM MU AMD ASML CSCO PLTR PANW ANET TXN IBM AMAT LRCX KLAC APH ADI MRVL FTNT",
  Financials: "JPM V MA MS GS WFC AXP C IBKR CB PGR CME",
  Healthcare: "LLY JNJ ABBV MRK AMGN GILD VRTX MCK HCA",
  "Consumer cyclical": "AMZN TJX BKNG MAR",
  Industrials: "GE RTX CAT DE LMT ETN PH",
  Communication: "GOOGL T SPOT",
  "Consumer staples": "WMT COST KO PM MO",
  Energy: "XOM CVX",
  Utilities: "CEG",
  "Real estate": "WELL",
  Materials: "NEM",
};

const SECTOR_BY_TICKER = new Map(
  Object.entries(SECTOR_TICKERS).flatMap(([sector, tickers]) =>
    tickers.split(" ").map((ticker) => [ticker, sector] as const)
  )
);

export type SectorGroup<T> = { sector: string; allocationPct: number; holdings: T[] };

/** Groups holdings by sector, largest sector first and largest holding
 * first within each. */
export function groupBySector<T extends { ticker: string; allocationPct: number }>(
  holdings: readonly T[]
): SectorGroup<T>[] {
  const groups = new Map<string, SectorGroup<T>>();
  for (const h of [...holdings].sort((a, b) => b.allocationPct - a.allocationPct)) {
    const sector = SECTOR_BY_TICKER.get(h.ticker) ?? "Other";
    const group = groups.get(sector) ?? { sector, allocationPct: 0, holdings: [] };
    group.allocationPct += h.allocationPct;
    group.holdings.push(h);
    groups.set(sector, group);
  }
  return [...groups.values()].sort((a, b) => b.allocationPct - a.allocationPct);
}
