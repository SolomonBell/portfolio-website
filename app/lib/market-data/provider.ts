// Common, provider-independent market-data interface. Nothing in the
// portfolio engine (app/lib/portfolio/) imports a provider directly —
// everything goes through this shape, so swapping providers later means
// writing one new adapter file, not touching the engine or the UI.

export type DailyPricePoint = {
  date: string;
  /** Closing price. For APIStocks this is split-ADJUSTED (historical
   * closes are restated in today's share terms) but NOT dividend-
   * adjusted, i.e. a price-return series. Each adapter must document its
   * convention; see MARKET_DATA_PRICE_CONVENTION in config.ts. */
  close: number;
  /** Opening price in the same (split-adjusted) terms as `close`, when the
   * provider supplies a usable one. Only the benchmarks' first day needs it. */
  open?: number;
};

export class MarketDataError extends Error {}

export interface MarketDataProvider {
  /**
   * Daily closes for `symbol` between `dateStart` and `dateEnd`
   * (inclusive, ISO "YYYY-MM-DD"), sorted chronologically ascending.
   * Throws `MarketDataError` on any request failure or malformed
   * response — never returns partial or fabricated data.
   */
  getDailyCloses(symbol: string, dateStart: string, dateEnd: string): Promise<DailyPricePoint[]>;
}
