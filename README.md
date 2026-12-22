# Personal Portfolio Website

## Overview

A personal portfolio website for **[solomonbell.com](https://solomonbell.com)**, built with Next.js (App Router), React, TypeScript, and Tailwind CSS. The site presents projects, certificates, athletics, and contact information through a cohesive dark-themed UI with an interactive flip-card system, alongside a **Personal Investment Portfolio** showcase section built on a fully custom, tested financial engine.

**Important:** the Investing section shows a **hypothetical portfolio**. No real money is invested and no trades were placed; it is labeled that way on the page. See [Investing / Portfolio Section](#investing--portfolio-section) below.

The site is deployed on Vercel with the custom domain managed through Cloudflare DNS, and tracked with Google Analytics.

## Tech Stack

| Layer | Technology |
|---|---|
| Framework | Next.js 16 (App Router) |
| UI Library | React 19 |
| Language | TypeScript 5 |
| Styling | Tailwind CSS v4 |
| Charting | Recharts |
| Testing | Vitest |
| Deployment | Vercel |
| DNS | Cloudflare |
| Market Data | APIStocks (via RapidAPI) |
| Analytics | Google Analytics (gtag.js) |

## Features

- **Interactive flip cards** — project and certificate cards reveal detail on hover (desktop) or tap (mobile), using pointer-type detection to drive distinct interaction modes
- **Horizontal scroll carousels** — projects and certificates browse naturally on any screen size without pagination
- **Personal Investment Portfolio showcase** — an interactive performance chart, benchmark comparison, and holdings display; see [below](#investing--portfolio-section) for full detail
- **Responsive, mobile-first layout** — consistent experience across phones, tablets, and desktops
- **Single-page navigation** — anchor-linked sections (About, Projects, Investing, Certificates, Athletics, Contact) with a sticky navbar
- **Resume link** — direct link to a hosted resume from the Contact section
- **Google Analytics** — page-view tracking injected conditionally via environment variable, with no client-side bundle cost when the ID is absent
- **Vercel deployment** — zero-config CI/CD on every push to `main`

## Project Structure

```text
app/
├── layout.tsx                  # Root layout — metadata, GA script injection, global styles
├── page.tsx                    # Single-page composition of all sections
├── globals.css                 # Tailwind base styles
│
├── components/
│   ├── Navbar.tsx               # Sticky nav with anchor links
│   └── ui/
│       ├── ProjectFlipCard.tsx       # Project variant — image front, skills + links back
│       ├── CertFlipCard.tsx          # Certificate variant — image front, skills back
│       ├── PerformanceChart.tsx      # Recharts line chart + hover tooltip for Investing
│       ├── TrainingStrip.tsx         # Sideways-scrolling training log for Athletics
│       ├── MoreSessions.tsx          # "+ N more" session popup on a training day card
│       └── HoldingsList.tsx          # Investing holdings: a closed-by-default dropdown of expandable sector bars
│
├── sections/
│   ├── Hero.tsx                 # Name, degree, school
│   ├── About.tsx                 # Photo and short introduction
│   ├── Projects.tsx              # Horizontal scroll of ProjectFlipCards
│   ├── Investing.tsx             # Investing section — server component (loads the snapshot)
│   ├── InvestingClient.tsx       # Investing section — interactive client UI (chart, ranges, holdings)
│   ├── Certificates.tsx          # Horizontal scroll of CertFlipCards
│   ├── Athletics.tsx             # Rowing background and training
│   └── Contact.tsx               # Email, LinkedIn, GitHub, Resume links
│
├── lib/
│   ├── constants.ts              # Centralised site metadata, nav links, external URLs
│   ├── investing.ts              # Client-safe PortfolioSnapshot contract, range math + placeholder data
│   ├── investing-view.ts         # Server-only: placeholder / live / unavailable decision
│   ├── build-portfolio-snapshot.ts  # Server-only: orchestrates the real-data pipeline
│   ├── ledger-source.ts          # Server-only: loads + validates the private ledger (PORTFOLIO_LEDGER_JSON)
│   ├── cron-auth.ts              # CRON_SECRET check for the daily refresh route
│   ├── training/                 # TrainingPeaks feed reader, storage and view for the training log
│   ├── portfolio/                # Provider-independent financial engine — see below
│   └── market-data/              # APIStocks adapter + config — the only provider-aware code
│
├── api/
│   ├── sync-training/            # Daily cron target: saves new finished TrainingPeaks sessions
│   ├── training-status/          # ok / not ok: did the last sync work? (checked by GitHub Actions)
│   └── revalidate-investing/     # Daily cron target: refreshes the homepage the morning after each trading day
│
└── dev/
    └── market-data-check/        # Local-only live-data verification page (404s outside development)

data/
└── transactions.ts               # Empty fallback ledger — real transactions live in PORTFOLIO_LEDGER_JSON

vercel.json                       # 11:00 UTC Tue–Sat cron for the daily refresh; 10:00 UTC daily for the training sync

public/
└── images/                       # Project and certificate preview images
```

**Server vs. client boundary:** most components (layout, page, and static sections) are React Server Components. Components with interactivity — the flip cards, the Investing section's range controls and chart tooltip — are marked `"use client"`, keeping the client-side JavaScript bundle minimal elsewhere.

## Local Development

**Prerequisites:** Node.js 18+, npm

```bash
git clone https://github.com/SolomonBell/portfolio-website.git
cd portfolio-website
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

**Available scripts** (from `package.json`):

```bash
npm run dev      # Development server with Fast Refresh
npm run build    # Production build
npm run start    # Serve the production build locally
npm run lint     # Run ESLint
npm run test     # Run the Vitest suite (single run, not watch mode)
```

## Environment Variables

Create a `.env.local` file at the project root (this file is gitignored and must never be committed):

```env
NEXT_PUBLIC_GA_ID=
RAPIDAPI_KEY=
PORTFOLIO_LEDGER_JSON=
CRON_SECRET=
TRAININGPEAKS_FEED_URL=
```

| Variable | Needed for | Visibility |
|---|---|---|
| `NEXT_PUBLIC_GA_ID` | Google Analytics (optional) | Browser (intentionally public) |
| `RAPIDAPI_KEY` | Fetching daily prices once the real portfolio is live | Server only |
| `PORTFOLIO_LEDGER_JSON` | The real, private transaction ledger. Unset or empty means the site shows placeholder data | Server only |
| `CRON_SECRET` | Authorizing the daily refresh cron (Vercel sends it as `Authorization: Bearer …`) | Server only |
| `TRAININGPEAKS_FEED_URL` | The private TrainingPeaks calendar feed for the Athletics training log | Server only |

In Vercel, set the four server-only variables for the **Production** environment (Project → Settings → Environment Variables). They are available both at build time and when the page regenerates.

### `NEXT_PUBLIC_GA_ID`

Client-visible Google Analytics measurement ID (e.g. `G-XXXXXXXXXX`). The `NEXT_PUBLIC_` prefix is intentional here — this value is meant to reach the browser. Analytics are skipped entirely when it's unset, so local development produces no analytics noise.

### `RAPIDAPI_KEY`

Server-only credential for the APIStocks market-data API (accessed via RapidAPI). Required only when `PORTFOLIO_LEDGER_JSON` holds a ledger — the placeholder mode doesn't need it at all, and the site runs fine without it set.

**Security rules for this key:**

- **Never** prefix it with `NEXT_PUBLIC_` — it must stay server-only.
- **Never** commit `.env.local`.
- **Never** reference it from a client component (`"use client"` file).
- **Never** put a real key value in this README or any other committed file — examples above are intentionally blank.

> **Rotation note:** a development RapidAPI credential was exposed during initial setup of the market-data integration. The credential currently used for local development must be **rotated** (regenerated on RapidAPI) before real portfolio data is ever deployed publicly. Do not reuse the exposed credential in Vercel.

### `PORTFOLIO_LEDGER_JSON` — updating the private ledger

The repository is public, so real transactions are **never** committed. The ledger lives in this one server-only environment variable instead; `app/lib/ledger-source.ts` reads it, checks its structure, and runs the engine's ledger validation on it. If anything is wrong, the snapshot build fails and the site keeps showing the last good version (see [Display states](#display-states)).

To add or change transactions:

1. Edit the JSON (keep a private copy, e.g. in a password manager — not in this repo).
2. In Vercel: Project → Settings → Environment Variables → `PORTFOLIO_LEDGER_JSON` (Production) → paste the whole array → Save.
3. **Redeploy** (Deployments → latest production deployment → ⋯ → Redeploy). Vercel only applies changed environment variables to new deployments; the daily refresh alone won't pick up the edit.

Format: a JSON array of transactions in the `Transaction` format from `app/lib/portfolio/types.ts`. Dates are `YYYY-MM-DD`; a weekend or holiday date takes effect on the next trading day. The first transaction must be a `DEPOSIT`. Record every `SPLIT` as your brokerage reports it, and `BUY`/`SELL` rows with the shares and prices actually traded. **Example (fake data):**

```json
[
  { "id": "2030-01-02-deposit", "date": "2030-01-02", "type": "DEPOSIT", "amount": 1000 },
  { "id": "2030-01-02-buy-xyz", "date": "2030-01-02", "type": "BUY", "ticker": "XYZ", "shares": 5, "price": 100, "fee": 0 },
  { "id": "2030-02-15-div-xyz", "date": "2030-02-15", "type": "DIVIDEND", "ticker": "XYZ", "amount": 1.25 },
  { "id": "2030-03-01-split-xyz", "date": "2030-03-01", "type": "SPLIT", "ticker": "XYZ", "ratio": [2, 1] },
  { "id": "2030-04-01-sell-xyz", "date": "2030-04-01", "type": "SELL", "ticker": "XYZ", "shares": 4, "price": 60 }
]
```

`id` must be unique. `fee` is optional. Locally, put the same JSON on one line in `.env.local` as `PORTFOLIO_LEDGER_JSON='[...]'`.

### `CRON_SECRET`

A long random string (e.g. `openssl rand -hex 32`). When it is set, Vercel Cron sends `Authorization: Bearer <CRON_SECRET>` to `/api/revalidate-investing`; the route rejects every other request with `401`, and fails closed (rejects everything) if the variable is missing.

### `TRAININGPEAKS_FEED_URL`

The private TrainingPeaks calendar link (Settings > Account > Calendar), server only. Anyone holding it can read the calendar, so never commit it. Set it for **Production** and, to see real sessions in previews, **Preview**. See [Training Log](#training-log).

## Testing

The project uses [Vitest](https://vitest.dev/) for the financial engine and market-data adapter. As of this writing, the suite is **178/178 tests passing**, lint is clean, and type-checking is clean — but treat those exact numbers as a snapshot, not a permanent guarantee; run the commands yourself for the current state.

```bash
npm run test        # run once
npx vitest           # watch mode
```

Coverage focuses on the parts of the codebase where a bug would produce a wrong number rather than a wrong pixel:

- Transaction ledger validation (chronological sorting, duplicate IDs, insufficient cash/shares, invalid fields)
- Daily valuation and time-weighted return (deposits, withdrawals, buys, sells, dividends, fees, splits, idle cash)
- Benchmark rebasing and selected-range rebasing
- APIStocks response normalization (parsing, chronological sorting, `Close` vs. `AdjClose`, malformed responses)
- Market-data date synchronization across multiple series
- The Snapshot Builder end to end, including the empty-portfolio state

**None of the automated tests make live HTTP calls.** The market-data and Snapshot Builder tests run entirely against mocked/fixture provider responses, so the suite is fast, deterministic, and doesn't consume API quota.

### Development-only market-data verification

`app/dev/market-data-check/page.tsx` is a small Server Component page that exercises the *real* APIStocks connection — useful for confirming the live pipeline works before wiring it to the public UI.

- Route: `http://localhost:3000/dev/market-data-check`
- **Available only when `NODE_ENV === "development"`** — it calls `notFound()` otherwise, so it returns a genuine `404` in any built/deployed environment (Vercel preview and production both set `NODE_ENV=production`). This is not "security by obscurity" — it's an explicit runtime guard, verified against a real production build.
- Fetches real SPY and QQQ daily data for a recent (default 45-day) window and reports: first/last date, observation count, latest close, cumulative price return over the window, and the latest common date between the two series.
- Requires `RAPIDAPI_KEY` to be set; fails closed with a clear (key-value-free) error message if it isn't.
- Never renders or logs the API key.
- This page is **not** part of the public site — it isn't linked from navigation and isn't intended for anyone but a developer running the project locally.

## Investing / Portfolio Section

The `Investing` section (`app/sections/Investing.tsx`) is a Personal Investment Portfolio showcase: an interactive chart comparing portfolio performance against major market benchmarks, plus a holdings breakdown.

### Hypothetical portfolio

`app/lib/portfolio-mode.ts` holds two switches:

- `PORTFOLIO_KIND` (`"hypothetical"` or `"real"`) drives the title, labels, description and disclaimer. Change it to `"real"` only together with a ledger of actual trades.
- `PORTFOLIO_START` (`"open"` or `"close"`) says what the first day is measured from. With `"open"`, the ledger's first-day `BUY` prices are that day's opening prices; the chart gets a 0% point at the open, and SPY and QQQ are measured from their own opens. It must match the prices in `PORTFOLIO_LEDGER_JSON`.

The ledger uses a notional $100,000 that never reaches the page. Record a `SPLIT` for any holding that splits, as with a real portfolio.

### Display states

`app/sections/Investing.tsx` is a **server component**. It calls `getInvestingView()` (`app/lib/investing-view.ts`), which runs the Snapshot Builder, and passes the interactive client component (`InvestingClient.tsx`) only a mode plus, for real data, a sanitized percentage-only snapshot:

| State | When | What visitors see |
|---|---|---|
| Placeholder | The ledger has no `DEPOSIT` (`PORTFOLIO_LEDGER_JSON` unset or empty) | Deterministic mock data (`mockPortfolio`), "Placeholder" labels, and a disclaimer saying the holdings, performance **and** benchmark lines are simulated |
| Awaiting prices | The portfolio has started (`PORTFOLIO_START = "open"`), but the feed hasn't published the first day's prices yet, for up to 4 days after the start | "Tracking starts {date}", the starting holdings and allocations with "—" for returns, and (for a real portfolio) the disclaimer. The build checks SPY first, so an empty feed costs 1 request instead of 68, and the page is rebuilt at most hourly until the prices arrive. Past the 4 days, missing first-day prices are an error |
| Live | The snapshot builds | Real percentages and benchmarks labelled "S&P 500 (SPY)" and "Nasdaq-100 (QQQ)". A real portfolio adds a "vs. S&P 500" line and a caption ("Data through …" date, "Price returns, excluding dividends. Updated the morning after each trading day.", market data source, disclaimer); the hypothetical portfolio has no caption and instead ends its first description paragraph with a note on dividends, the start prices, the data source and "Not investment advice." |
| Last good | A daily rebuild fails (API error, bad ledger) | The previously generated page, unchanged — Next.js ISR keeps serving it and retries on a later request |
| Unavailable | The build fails and there is no earlier good page (e.g. during the first `next build` of a deployment) | A quiet "Portfolio data is temporarily unavailable" message; never a fabricated `+0.0%` |

A return with fewer than two data points shows "—", not `+0.0%`.

### Public UI

At a high level, the Investing section includes:

- An interactive performance chart (cumulative % return, not dollar value)
- Comparison against the **S&P 500**
- Comparison against the **NASDAQ-100**
- Selectable time ranges (`5D`, `1M`, `6M`, `YTD`, `1Y`, `5Y`, `Max`), all built from daily closes
- A hover tooltip whose rows are dynamically re-ranked highest-to-lowest return for whichever date is hovered
- Return summaries for the selected range
- A holdings allocation display (ticker, company name, allocation %, return % — never dollar values or share counts)
- A disclosure/disclaimer control (placeholder and real portfolio; the hypothetical portfolio states its notes in the description)
- Explanatory text on investment philosophy

Exact styling isn't documented here — it changes independently of the underlying architecture; read the component source for current visual details.

## Real Portfolio Architecture

The real-data pipeline is wired to the public section and takes over automatically once the private ledger has a `DEPOSIT`. Conceptually:

```text
Transaction Ledger  (private: PORTFOLIO_LEDGER_JSON)
        ↓
Portfolio Engine  (valuation, TWR, splits, benchmarks, range rebasing)
        ↓
APIStocks Market Data  (daily prices for holdings + SPY/QQQ)
        ↓
Snapshot Builder  (orchestrates the above into one result)
        ↓
Investing server component → sanitized snapshot → client chart/holdings
```

In practice, the ledger and the market-data adapter are both inputs to the portfolio engine (the ledger determines *which* symbols to fetch; the fetched prices determine *value*) — the diagram above is a simplified read order, not a strict call sequence. The sections below walk through each piece.

### Transaction ledger

The **private** `PORTFOLIO_LEDGER_JSON` environment variable is the authoritative record of everything that has happened in the real portfolio (see [updating the private ledger](#portfolio_ledger_json--updating-the-private-ledger)); `data/transactions.ts` is only an empty fallback and must stay empty. Its type (`Transaction`, defined in `app/lib/portfolio/types.ts`) supports six transaction types:

| Type | Meaning |
|---|---|
| `DEPOSIT` | External cash added to the account |
| `WITHDRAWAL` | External cash removed from the account |
| `BUY` | Cash converted into shares of a security |
| `SELL` | Shares converted back into cash |
| `DIVIDEND` | Cash credited from a held security — investment return, not a deposit |
| `SPLIT` | A prospective share-count adjustment for a ticker (see [Split handling](#split-handling)) |

`DEPOSIT` and `WITHDRAWAL` are the only *external* cash flows — `BUY`/`SELL` are internal reallocations and `DIVIDEND` is investment return, which matters directly for the return methodology below. The first transaction must be a `DEPOSIT`, of whatever amount is actually deposited — nothing about the amount is hard-coded anywhere in the engine.

### Portfolio engine (`app/lib/portfolio/`)

A provider-independent financial engine — it has no knowledge of APIStocks or any other market-data source, only of transactions and price series handed to it.

- **Ledger validation** (`ledger.ts`) — sorts transactions chronologically (with a deterministic same-day tie-break), rejects duplicate IDs, insufficient cash/shares, invalid quantities, and a ledger that doesn't begin with a `DEPOSIT`.
- **Daily valuation** (`valuation.ts`) — walks the ledger day by day, computing `cash + market value of open positions` for each date. Supports a `"raw"` vs. `"split-adjusted"` price convention (see below).
- **Time-weighted return** (`twr.ts`) — the account's true daily-linked TWR, and a second "price-return" variant used for the public comparison (see [TWR methodology](#twr-methodology)).
- **Benchmark calculation** (`benchmark.ts`) — rebases a benchmark price series to a cumulative % return from its first point.
- **Range rebasing** (`getPerformanceForRange` in `app/lib/investing.ts`, shared with the client chart) — slices a full-history series to a selected timeframe and rebases it to 0% at the range's base close: the last close *before* the window (e.g. the prior year's final close for YTD; five trading days back for 5D), clamped so it never generates performance before portfolio inception. Month and year subtraction clamps to the end of the target month (Mar 31 − 1M = Feb 28).
- **Trading calendar** (`calendar.ts`) — a transaction dated on a weekend, holiday, or price-data gap takes effect on the next trading date; each ticker only needs prices on the dates it is actually held.
- **Holdings snapshot** (`holdings.ts`) — computes the percentage-only public holdings view (ticker, name, allocation %, return %) from the latest valuation — never share counts or dollar values.
- **Performance assembly** (`assemble.ts`) — zips a portfolio return series and two benchmark return series into the exact `PerformancePoint[]` shape the existing chart component already consumes.

### TWR methodology

Two distinct return metrics are computed, deliberately kept separate:

**Account TWR** (`computeTWR`) is the account's actual, true performance — dividends count as investment return, exactly as they should for genuine portfolio accounting.

**Public price-return comparison** (`computePriceReturnTWR`) is what the Investing chart is designed to eventually display. Because the current market-data source doesn't provide verified dividend/distribution-adjusted (total-return) benchmark data for SPY/QQQ, comparing a dividend-inclusive portfolio number against a dividend-excluded benchmark would be an unfair, apples-to-oranges comparison. So the public metric excludes dividend income from the *return calculation* the same way a deposit is excluded — the dividend cash itself is still real and still counted in the account's value, only this specific comparison metric discounts it, to stay consistent with the price-only benchmark series.

**This means the current public comparison is price return, not total return — that distinction is intentional and should not be blurred in any UI copy or documentation.** The two calculations are kept structurally separate specifically so that if a verified total-return benchmark source is added later, switching the public chart over is a small, localized change (use `computeTWR` instead of `computePriceReturnTWR`, and feed `computeBenchmarkReturn` a total-return series) rather than a rewrite.

### Split handling

APIStocks' historical daily prices behave as **split-normalized** for every case tested (a historical price from before a stock split is already expressed in post-split terms). Rather than mutate the immutable transaction ledger to match, the valuation layer has a dedicated `"split-adjusted"` price convention: actual share counts and the ledger's real `SPLIT` transactions are left completely untouched, and only the *valuation math* retroactively rescales historical share counts to line up with the already-adjusted price series. This avoids double-counting a split (once from the ledger, once from the data provider) without ever rewriting historical `BUY`/`SELL` records.

**Ledger rule:** always record every real `SPLIT` exactly as the brokerage reports it, and enter `BUY`/`SELL` rows with the share counts and prices actually traded. The convention is declared once as `MARKET_DATA_PRICE_CONVENTION` in `app/lib/market-data/config.ts`. Leaving a split out is not an alternative mode: it misvalues the position, and a post-split sale of the new share count is rejected as an oversell.

## Market Data Provider: APIStocks

[APIStocks](https://apistocks.com/) (accessed through [RapidAPI](https://rapidapi.com/)) is the current market-data provider, isolated entirely behind `app/lib/market-data/`:

- `provider.ts` — the provider-agnostic interface (`MarketDataProvider`). Nothing outside this folder knows which provider is in use.
- `apistocks.ts` — the concrete APIStocks adapter. **Server-side only** — this module is never imported by a client component.
- `config.ts` — centralized configuration, including the benchmark symbol mapping: the public `S&P 500` label is proxied internally by **SPY**, and the public `NASDAQ-100` label is proxied internally by **QQQ**. These are ETF *price-return* proxies, not the actual indices, and nothing in the codebase hardcodes those ticker strings outside this file.
- `dates.ts` — derives the trading dates common to a set of series (used for the SPY/QQQ benchmark calendar).

The adapter calls APIStocks' `Daily` endpoint, which returns daily OHLC-style data. The implementation intentionally uses the response's `Close` field. **`AdjClose` is not used** — a manual test around a known SPY dividend date showed `AdjClose` identical to `Close`, so there is no verified evidence it reflects dividend adjustment, and treating it as total return would misrepresent price return as total return.

### Caching

Each APIStocks request is made with `cache: "no-store"` and its result is cached with Next.js's `unstable_cache` instead:

```ts
unstable_cache(fetchDailyCloses, ["apistocks-daily"], { revalidate: 86400, tags: ["market-data"] })
```

Market data is fetched server-side and cached for roughly 24 hours — it is not re-fetched on every visitor request. A response with no rows (for example, today's bar isn't published yet) is **never cached**: `fetchDailyCloses` throws for it, `unstable_cache` doesn't store a result that throws, and the provider then returns `[]`. The next build asks again instead of reusing the empty answer for 24 hours. Cache hits skip the rate limiter. No additional cache layer (Redis, a database, a Cloudflare Worker) is used or currently needed.

### Request limits

The free APIStocks plan allows 5,000 requests a month and 60 a minute. A rebuild makes one request per holding plus SPY and QQQ: 68 with 66 holdings, or roughly 2,100 a month at one rebuild a day, plus 68 per production deploy. Because 68 is over the per-minute limit, `rate-limit.ts` starts at most 50 per 61 seconds and a 429 is retried after the window. A rebuild therefore takes about a minute, which is why `next.config.ts` raises `staticPageGenerationTimeout` and `app/page.tsx` sets `maxDuration`.

`next dev` waits the same way on each page load, so leave `PORTFOLIO_LEDGER_JSON` out of `.env.local` unless you're testing the live section.

### Daily refresh ($0 on Vercel Hobby)

- **ISR:** `app/page.tsx` exports `revalidate = 86400`. The homepage is static HTML that Next.js regenerates at most once a day, in the background, on a visit after it goes stale.
- **Cron:** `vercel.json` calls `/api/revalidate-investing` at 11:00 UTC Tuesday to Saturday (6 a.m. EST / 7 a.m. EDT), the morning after each trading day. APIStocks publishes a day's bar some hours after the close (it had none for Dec 21, 2026 at 6:07 p.m. ET), so an evening refresh could find nothing new. The route checks `CRON_SECRET`, then marks the `market-data` tag stale. The next visitor gets the existing page instantly and triggers a background rebuild with the previous trading day's closes; visitors after that see the new page. On the Hobby plan crons run once a day and may fire at any point within the scheduled hour.
- If a rebuild fails, the previous page stays up (see [Display states](#display-states)).

With real data live, the as-of date (shown publicly as `Data through ...` for a real portfolio) is the **latest trading date on which SPY, QQQ and every held position all have a close** — never today's calendar date, and never a date only some of those series have reached.

## Snapshot Builder

`app/lib/build-portfolio-snapshot.ts` orchestrates the full pipeline into `buildPortfolioSnapshot()`:

1. Reads the transaction ledger (`PORTFOLIO_LEDGER_JSON`, falling back to the empty `data/transactions.ts`; injectable for tests).
2. Determines portfolio inception from the first `DEPOSIT`.
3. Determines every ticker the ledger trades, and the window each one is needed for (first trade → last trade, or → today if still held).
4. Fetches daily price history for each holding over its own window, plus SPY and QQQ, in parallel.
5. Builds the trading calendar: dates both benchmarks have, minus any date where a position held at that close has no price (a gap is skipped, never filled in). A ticker bought after inception or sold before a delisting no longer truncates or freezes the history.
6. Builds daily valuations using the `"split-adjusted"` price convention.
7. Computes the public price-return TWR for the portfolio.
8. Computes SPY and QQQ benchmark price returns.
9. Builds the percentage-only holdings snapshot.
10. Assembles everything into the existing `PortfolioSnapshot` frontend contract.
11. Sets `asOfDate` to the latest calendar date found in step 5.

**Empty-ledger behavior:** if there's no `DEPOSIT` in the ledger, `buildPortfolioSnapshot()` returns `{ status: "not-started" }` immediately, **before making any market-data request at all**. This is a typed, expected result, not a thrown error — it's deliberately kept distinct from genuine failures (a bad provider response, a missing price), which do throw and propagate rather than being silently absorbed.

## Placeholder → Real Portfolio Transition

The wiring is done; going live is configuration:

1. Rotate the development RapidAPI key and set the new `RAPIDAPI_KEY` in Vercel (Production).
2. Set `CRON_SECRET` in Vercel (Production).
3. Put the real ledger in `PORTFOLIO_LEDGER_JSON` (see [updating the private ledger](#portfolio_ledger_json--updating-the-private-ledger)). Never in `data/transactions.ts`.
4. Check the result locally first (same variables in `.env.local`, then `npm run build && npm run start`), and compare the returns against the brokerage account.
5. Redeploy. The section switches from placeholder to live automatically.

## Ranges: daily data only

APIStocks provides end-of-day closes only, so there is no `1D` range and no intraday data, real or simulated. `5D` is the last five daily moves (measured from the close five trading days earlier).

## Training Log

The Athletics section shows a sideways-scrolling strip of finished TrainingPeaks sessions, starting from `TRAINING_LOG_START` in `app/lib/training/config.ts`.

- **Sync:** `vercel.json` calls `/api/sync-training` daily at 10:00 UTC. It reads the calendar feed, keeps workouts that have an `Actual Time`, and saves them to one JSON file in a **private Vercel Blob store** connected to the project (the feed itself forgets sessions after about 5 days).
- **What is shown:** one card per day trained, with the day's total time and the titles of its two longest sessions. Warm-ups and cool-downs are never named either. A race (any title with Race, Speed Order, Regatta or Championship) or test is always named first, however short. Sessions of 25 minutes or less count toward the total and "+ N more" but are not named (`MIN_NAMED_MINUTES` in `config.ts`).
- **What is kept:** date, session time and title. **Titles are published exactly as written in TrainingPeaks**, so don't put splits, results or private notes in them. Everything else in the feed (distance, heart rate, the workout description, comments) is never saved, logged or sent to the browser.
- **Rest days:** a day with no finished sessions is recorded as a "Rest Day" two days later, once the feed has had time to catch up, and corrected if a session arrives within the feed's window. A failed sync never creates one.
- **Previews and local development** read the feed directly and save nothing. Without `TRAININGPEAKS_FEED_URL` they show labeled sample sessions.
- **Alert:** `.github/workflows/training-log-check.yml` checks `/api/training-status` daily and fails, which emails the owner, if the last sync is over 24 hours old. GitHub pauses scheduled workflows after 60 days without repo activity.

## Deployment

```text
GitHub → Vercel → solomonbell.com
```

- **Vercel** builds and hosts the Next.js application (both the static marketing pages and any server-side execution the market-data integration needs) and provides zero-config CI/CD on every push to `main`.
- **Cloudflare** manages DNS/domain routing for `solomonbell.com` only — it does not host the application itself.
- No Cloudflare Worker, KV, D1, Redis, or separate market-data backend is required by the current architecture. Vercel's built-in server-side execution and data cache are sufficient for the once-daily market-data refresh described above.

## Security Considerations

- `RAPIDAPI_KEY` is server-only, never reaches client JavaScript, and is never logged — see [Environment Variables](#environment-variables) above, including the required key rotation before production use.
- There are no brokerage credentials anywhere in this architecture. The transaction ledger is manually maintained in the server-only `PORTFOLIO_LEDGER_JSON` variable — never in the public repository — not a live brokerage API/OAuth connection.
- The ledger loader, the Snapshot Builder, the market-data adapter and the view logic all `import "server-only"`, so importing any of them from a client component fails the build. The client component receives only `sanitizeSnapshot()` output.
- The refresh route `/api/revalidate-investing` requires `CRON_SECRET` and returns no portfolio data.
- The public data contract (`PortfolioSnapshot`, `Holding`) is percentage-only by construction — it has no fields for dollar portfolio value, dollar amounts invested, cash balance, or share counts, so there's nothing to accidentally leak.
- The dev-only market-data verification page is hard-blocked outside local development via a runtime `NODE_ENV` check, verified against an actual production build — not left to depend on the URL being unguessable.

## Future Improvements

- Add project detail pages with full write-ups, architecture diagrams, and lessons learned
- Integrate a lightweight CMS (e.g. Contentlayer or MDX) to manage project and certificate data without touching component code
- Expand the Certificates section with additional coursework and professional certifications
- Add scroll-triggered entrance animations using the Intersection Observer API
- Improve accessibility with ARIA labels on interactive cards and skip-to-content navigation

## Author

**Solomon Bell**
Computer Science & Engineering + Mathematical Economics — Bucknell University
[LinkedIn](https://www.linkedin.com/in/solomonbell) · [GitHub](https://github.com/SolomonBell)
