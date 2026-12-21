// Decides what the Investing section shows, on the server.
//
//   no DEPOSIT in the ledger  -> "placeholder" (mock data + placeholder copy)
//   first prices not out yet  -> "awaiting-prices" (rebuilt hourly)
//   snapshot built            -> "live" (sanitized, percentages only)
//   snapshot build failed     -> keep the last good page, else "unavailable"
//
// "Keep the last good page" uses Incremental Static Regeneration itself
// rather than a separate store: when a background regeneration throws,
// Next.js keeps serving the previously generated page and retries on a
// later request. So at runtime a failure is RE-THROWN on purpose. The
// exceptions are `next build` (a failure there would fail the whole
// deployment and there's no earlier page yet) and local development,
// where it renders the quiet "unavailable" state instead.

import "server-only";

import { unstable_cache } from "next/cache";
import { buildPortfolioSnapshot, type BuildSnapshotResult } from "./build-portfolio-snapshot";
import { sanitizeSnapshot, type InvestingView } from "./investing";
import { MARKET_DATA_TAG } from "./market-data/config";
import { PORTFOLIO_START } from "./portfolio-mode";
import { TICKER_NAMES } from "./ticker-names";

/** Caching nothing for an hour makes the page that awaits it expire after an
 * hour instead of a day (Next.js uses the shortest lifetime on the page). */
const retryWithinTheHour = unstable_cache(async () => null, ["awaiting-prices"], {
  revalidate: 3600,
  tags: [MARKET_DATA_TAG],
});

export type InvestingViewOptions = {
  /** Injectable for tests; defaults to the real builder. */
  build?: () => Promise<BuildSnapshotResult>;
  /** Defaults to process.env.NEXT_PHASE / process.env.NODE_ENV. */
  nextPhase?: string;
  nodeEnv?: string;
};

export async function getInvestingView(options: InvestingViewOptions = {}): Promise<InvestingView> {
  const build = options.build ??
    (() => buildPortfolioSnapshot({ start: PORTFOLIO_START, tickerNames: TICKER_NAMES }));
  const nextPhase = options.nextPhase ?? process.env.NEXT_PHASE;
  const nodeEnv = options.nodeEnv ?? process.env.NODE_ENV;

  try {
    const result = await build();
    if (result.status === "not-started") return { mode: "placeholder" };
    if (result.status === "awaiting-prices") {
      console.warn(`[investing] waiting for first prices: ${result.missing.join(", ")}`);
      await retryWithinTheHour();
      return { mode: "awaiting-prices", snapshot: sanitizeSnapshot(result.snapshot) };
    }
    return { mode: "live", snapshot: sanitizeSnapshot(result.snapshot) };
  } catch (error) {
    const isBuild = nextPhase === "phase-production-build";
    // Server logs only (Vercel's are private to the project). Never
    // returned to the page.
    console.error(
      `[investing] snapshot build failed${isBuild ? " during next build" : ""}:`,
      error instanceof Error ? `${error.name}: ${error.message}` : String(error)
    );
    if (isBuild || nodeEnv !== "production") return { mode: "unavailable" };
    throw error; // ISR keeps serving the last successfully generated page.
  }
}
