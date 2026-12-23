// APIStocks adapter (via RapidAPI). This is the ONLY file in the codebase
// that knows APIStocks' request/response shape — everything downstream
// consumes the normalized `DailyPricePoint[]` shape from provider.ts.
//
// IMPORTANT — use `Close`, never `AdjClose`: a manual test against SPY
// around a known dividend date showed AdjClose === Close on both the
// day before and the day of the distribution, so we have no evidence
// AdjClose reflects dividend adjustment. Treating it as total return
// would be presenting price return as total return, which we don't do
// anywhere in this codebase. See config.ts and ../portfolio/twr.ts for
// the resulting price-return methodology.
//
// IMPORTANT — split-adjusted history: a manual AAPL test around its 2020
// 4-for-1 split showed pre-split `Close` values already in post-split
// terms (~$125, not ~$500). APIStocks' daily history is therefore
// split-adjusted, not raw. The portfolio engine's valuation layer has a
// dedicated "split-adjusted" price convention (see
// ../portfolio/valuation.ts) specifically to consume data in this shape
// without double-counting a ledger SPLIT transaction on top of it.

// Server-only: it reads RAPIDAPI_KEY. Importing it from a client
// component is a build error, so the key can never reach the browser.
import "server-only";
import { unstable_cache } from "next/cache";

import {
  MARKET_DATA_TAG,
  RAPIDAPI_HOST,
  RAPIDAPI_KEY_ENV_VAR,
  REQUESTS_PER_WINDOW,
  REQUEST_WINDOW_MS,
} from "./config";
import { MarketDataError, type DailyPricePoint, type MarketDataProvider } from "./provider";
import { createRateLimiter } from "./rate-limit";

/** Shared by every request in this server process. */
const waitForSlot = createRateLimiter(REQUESTS_PER_WINDOW, REQUEST_WINDOW_MS);

/** Extra attempts after a 429 (e.g. a deploy and a refresh overlapping). */
const MAX_RATE_LIMIT_RETRIES = 2;

type ApiStocksResult = {
  Date: string;
  Open: number;
  Close: number;
  High: number;
  Low: number;
  Volume: number;
  AdjClose: number;
};

type ApiStocksResponse = {
  Metadata: { Symbol: string; Interval: string; Timezone: string };
  Results: ApiStocksResult[];
};

/** Reads the server-only RapidAPI key. Never log or return this value. */
export function getRapidApiKey(): string {
  const key = process.env[RAPIDAPI_KEY_ENV_VAR];
  if (!key) {
    throw new MarketDataError(
      `${RAPIDAPI_KEY_ENV_VAR} environment variable is not set (server-only; see .env.local / Vercel project settings)`
    );
  }
  return key;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

/**
 * Pure normalization of an APIStocks `/daily` response body into sorted,
 * validated `DailyPricePoint[]` valued on `Close` (never
 * `AdjClose`), carrying `Open` along when it's usable. Exported separately
 * from the network call so tests can exercise it with fixtures, without
 * making a live HTTP request.
 */
export function normalizeApiStocksResponse(symbol: string, body: unknown): DailyPricePoint[] {
  if (
    typeof body !== "object" ||
    body === null ||
    !("Results" in body) ||
    !Array.isArray((body as { Results: unknown }).Results)
  ) {
    throw new MarketDataError(`APIStocks response for ${symbol} is missing a "Results" array`);
  }

  const results = (body as ApiStocksResponse).Results;
  const points: DailyPricePoint[] = [];
  results.forEach((row, i) => {
    if (typeof row?.Date !== "string" || row.Date.length === 0) {
      throw new MarketDataError(`APIStocks result ${i} for ${symbol} has an invalid Date field`);
    }
    if (!isFiniteNumber(row.Close)) {
      throw new MarketDataError(
        `APIStocks result ${i} for ${symbol} (${row.Date}) has an invalid Close field`
      );
    }
    // APIStocks has returned rows with Close = 0 for a day it hadn't
    // priced yet (Dec 22, 2026), which valued everything at -100%. Drop
    // them: the day is treated as not published, like a missing row.
    if (row.Close <= 0) return;
    points.push({
      date: row.Date,
      close: row.Close,
      ...(isFiniteNumber(row.Open) && row.Open > 0 ? { open: row.Open } : {}),
    });
  });

  return [...points].sort((a, b) => a.date.localeCompare(b.date));
}

/** A successful response with no rows, e.g. today's bar isn't published yet. */
class NoPricesError extends Error {}

/** One uncached request. Throws `NoPricesError` rather than returning []. */
async function fetchDailyCloses(
  symbol: string,
  dateStart: string,
  dateEnd: string
): Promise<DailyPricePoint[]> {
  const url = new URL(`https://${RAPIDAPI_HOST}/daily`);
  url.searchParams.set("symbol", symbol);
  url.searchParams.set("dateStart", dateStart);
  url.searchParams.set("dateEnd", dateEnd);

  const request = async () => {
    await waitForSlot();
    return fetch(url, {
      headers: {
        "x-rapidapi-host": RAPIDAPI_HOST,
        "x-rapidapi-key": getRapidApiKey(),
      },
      cache: "no-store", // cached below instead, once we know it has prices
    });
  };

  let res = await request();
  for (let retry = 0; res.status === 429 && retry < MAX_RATE_LIMIT_RETRIES; retry++) {
    await new Promise((resolve) => setTimeout(resolve, REQUEST_WINDOW_MS));
    res = await request();
  }

  if (!res.ok) {
    throw new MarketDataError(
      `APIStocks request failed for ${symbol}: ${res.status} ${res.statusText}`
    );
  }

  let body: unknown;
  try {
    body = await res.json();
  } catch {
    throw new MarketDataError(`APIStocks returned a non-JSON response for ${symbol}`);
  }

  const prices = normalizeApiStocksResponse(symbol, body);
  if (prices.length === 0) throw new NoPricesError(symbol);
  return prices;
}

/**
 * Daily/EOD data, refreshed at most once a day rather than on every request
 * (see "Caching" in the README). `unstable_cache` never stores a result that
 * throws, so an empty response is asked for again on the next build instead
 * of being reused for 24 hours. Cache hits also skip the rate limiter.
 */
// "-v2" since Dec 23, 2026: a new key so the responses with $0 closes
// cached under "apistocks-daily" aren't reused after the deploy.
const cachedDailyCloses = unstable_cache(fetchDailyCloses, ["apistocks-daily-v2"], {
  revalidate: 86400,
  tags: [MARKET_DATA_TAG],
});

export class ApiStocksProvider implements MarketDataProvider {
  async getDailyCloses(
    symbol: string,
    dateStart: string,
    dateEnd: string
  ): Promise<DailyPricePoint[]> {
    try {
      return await cachedDailyCloses(symbol, dateStart, dateEnd);
    } catch (error) {
      if (error instanceof NoPricesError) return [];
      throw error;
    }
  }
}
