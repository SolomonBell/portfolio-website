// What the live Investing section is showing. Client-safe: no private data.
//
// PORTFOLIO_KIND drives every label and disclaimer. While it is
// "hypothetical" the section must never read as real holdings or trades.
// Change it to "real" only together with a ledger of actual trades.
//
// PORTFOLIO_START says what the first day is measured from:
// - "open":  the ledger's first-day BUY prices are that day's OPENING
//            prices. The chart starts with a 0% point at the open, and SPY
//            and QQQ are measured from their own opens on the same day.
// - "close": the chart starts at 0% at the first day's close.
// It must match the prices in PORTFOLIO_LEDGER_JSON.

export type PortfolioKind = "hypothetical" | "real";
export type PortfolioStart = "open" | "close";

export const PORTFOLIO_KIND: PortfolioKind = "hypothetical";
export const PORTFOLIO_START: PortfolioStart = "open";
