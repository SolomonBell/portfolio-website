"use client";

// Interactive half of the Investing section. It receives only an
// `InvestingView` from the server component (./Investing.tsx): a mode
// plus, for real data, a sanitized percentages-only snapshot. Nothing in
// this file can reach the ledger, dollar values, or the API key.

import { useMemo, useState, type ReactNode } from "react";
import HoldingsList from "../components/ui/HoldingsList";
import PerformanceChart from "../components/ui/PerformanceChart";
import {
  HYPOTHETICAL_SERIES_META,
  LIVE_SERIES_META,
  RANGE_OPTIONS,
  SERIES_META,
  formatAsOfDate,
  formatPercent,
  formatPercentagePoints,
  getPerformanceForRange,
  mockPortfolio,
  type InvestingView,
  type PortfolioSnapshot,
  type RangeKey,
} from "../lib/investing";
import { PORTFOLIO_KIND, PORTFOLIO_START } from "../lib/portfolio-mode";

const HYPOTHETICAL = PORTFOLIO_KIND === "hypothetical";
const LIVE_TITLE = HYPOTHETICAL ? "Model Equity Portfolio" : "Personal Equity Portfolio";

const PLACEHOLDER_DISCLAIMER =
  "Placeholder portfolio — holdings and performance shown are illustrative sample data for demonstration purposes, and the S&P 500 and NASDAQ-100 lines are simulated, not actual index returns. No live investment portfolio currently exists. This is not investment advice and does not reflect actual results.";

const LIVE_DISCLAIMER =
  "Returns are time-weighted price returns of my personal portfolio, excluding dividends, compared with the SPY and QQQ ETFs' price returns as proxies for the S&P 500 and Nasdaq-100. Holdings and returns are shown as percentages only. This is not investment advice, and past performance does not guarantee future results.";

const HYPOTHETICAL_RETURNS_NOTE = `${
  PORTFOLIO_START === "open"
    ? "Returns start from opening prices on Dec. 21, 2026 and exclude dividends; I finalized the picks after that day's close."
    : "Returns start from closing prices on Dec. 21, 2026 and exclude dividends."
} Market data: APIStocks. Not investment advice.`;

export default function InvestingClient({ view }: { view: InvestingView }) {
  if (view.mode === "unavailable") {
    return (
      <InvestingSection title={LIVE_TITLE}>
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6">
          <p className="py-10 text-center text-sm text-neutral-500">
            Portfolio data is temporarily unavailable. Please check back later.
          </p>
        </div>
        <PortfolioDescription />
      </InvestingSection>
    );
  }

  if (view.mode === "awaiting-prices") {
    const { asOfDate, holdings } = view.snapshot;
    return (
      <InvestingSection title={LIVE_TITLE}>
        <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6">
          <p className="pt-8 text-center text-lg font-medium text-white">
            Tracking starts {formatAsOfDate(asOfDate)}
          </p>
          <p className="mt-2 pb-8 text-center text-sm text-neutral-400">
            First results against the S&P 500 and Nasdaq-100 appear once that day&apos;s
            prices are published.
          </p>
          {!HYPOTHETICAL && (
            <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-xs text-neutral-500">
              <DisclaimerControl text={LIVE_DISCLAIMER} />
            </div>
          )}
        </div>
        <div className="mt-10">
          <h3 className="text-sm font-medium text-neutral-400 tracking-wide uppercase">
            {HYPOTHETICAL ? "Hypothetical Holdings" : "Holdings"}
          </h3>
          <div className="mt-4">
            <HoldingsList holdings={holdings} range="Max" asOfDate={asOfDate} />
          </div>
        </div>
        <PortfolioDescription />
      </InvestingSection>
    );
  }

  return view.mode === "live" ? (
    <InvestingSection title={LIVE_TITLE}>
      <PortfolioPanel snapshot={view.snapshot} live />
      <PortfolioDescription />
    </InvestingSection>
  ) : (
    <InvestingSection title="Personal Equity Portfolio (Coming Soon)">
      <PortfolioPanel snapshot={mockPortfolio} live={false} />
    </InvestingSection>
  );
}

function InvestingSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      id="investing"
      className="mx-auto max-w-5xl px-6 py-16 border-t border-white/10"
    >
      <h2 className="text-2xl font-semibold tracking-tight text-center">{title}</h2>
      {children}
    </section>
  );
}

function PortfolioPanel({ snapshot, live }: { snapshot: PortfolioSnapshot; live: boolean }) {
  const [range, setRange] = useState<RangeKey>("1Y");
  const liveSeries = HYPOTHETICAL ? HYPOTHETICAL_SERIES_META : LIVE_SERIES_META;
  const series = live ? liveSeries : SERIES_META;
  // The hypothetical portfolio puts its notes in the description instead.
  const showCaption = !(live && HYPOTHETICAL);

  const data = useMemo(() => getPerformanceForRange(snapshot, range), [snapshot, range]);

  // A return needs a start and an end point. With fewer than two (e.g. on
  // the portfolio's first day) show "—" rather than a made-up +0.0%.
  const latest = data.length >= 2 ? data[data.length - 1] : undefined;
  const vsSpy = latest ? latest.portfolio - latest.spy : null;

  return (
    <>
      <div className="mt-8 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6">
        {!live && (
          <h3 className="mb-4 text-center text-lg font-medium text-white">
            Draft Placeholder Portfolio
          </h3>
        )}

        <div className="flex gap-4 overflow-x-auto border-b border-white/10 sm:gap-6">
          {RANGE_OPTIONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              aria-pressed={range === r}
              className={`shrink-0 border-b-2 pb-2 text-sm font-medium transition-colors ${
                range === r
                  ? "border-white text-white"
                  : "border-transparent text-neutral-500 hover:text-neutral-300"
              }`}
            >
              {r}
            </button>
          ))}
        </div>

        <div className="mt-6">
          <PerformanceChart data={data} range={range} series={series} />
        </div>

        <div className="mt-6 grid grid-cols-3 gap-4 border-t border-white/10 pt-5 text-center">
          {series.map((s) => (
            <div key={s.key}>
              <p className="flex items-center justify-center gap-1.5 text-xs text-neutral-400">
                <span
                  className="h-1.5 w-1.5 rounded-full"
                  style={{ backgroundColor: s.color }}
                />
                {s.label}
              </p>
              <p
                className={`mt-1 tabular-nums ${
                  s.key === "portfolio"
                    ? "text-xl font-semibold text-white"
                    : "text-lg text-neutral-200"
                }`}
              >
                {latest ? formatPercent(latest[s.key]) : "—"}
              </p>
            </div>
          ))}
        </div>

        {showCaption && vsSpy !== null && (
          <p className="mt-2 text-center text-xs text-neutral-500">
            vs. S&P 500 {formatPercentagePoints(vsSpy)}
          </p>
        )}

        {showCaption && (
          <div className="mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-xs text-neutral-500">
            {live ? (
              <>
                <span>Data through {formatAsOfDate(snapshot.asOfDate)}</span>
                <span>·</span>
                <span>Price returns, excluding dividends. Updated the morning after each trading day.</span>
                <span>·</span>
                <span>Market data: APIStocks</span>
              </>
            ) : (
              <span>Placeholder data — for demonstration only</span>
            )}
            <span>·</span>
            <DisclaimerControl text={live ? LIVE_DISCLAIMER : PLACEHOLDER_DISCLAIMER} />
          </div>
        )}
      </div>

      <div className="mt-10">
        <h3 className="text-sm font-medium text-neutral-400 tracking-wide uppercase">
          {live ? (HYPOTHETICAL ? "Hypothetical Holdings" : "Holdings") : "Placeholder Holdings"}
        </h3>
        <div className="mt-4">
          <HoldingsList holdings={snapshot.holdings} range={range} asOfDate={snapshot.asOfDate} />
        </div>
      </div>
    </>
  );
}

/** The description under the live, awaiting-prices and unavailable views
 * (not the placeholder): the hypothetical or real first paragraph, then
 * the shared investment-approach paragraph. */
function PortfolioDescription() {
  const linkClass =
    "text-white underline underline-offset-4 decoration-white/30 hover:decoration-white/70 transition";
  const spiva = "https://www.spglobal.com/spdji/en/documents/spiva/spiva-us-year-end-2025.pdf";

  return (
    <div className="mt-10 space-y-4 text-neutral-300 leading-relaxed">
      {HYPOTHETICAL ? (
        <p className="indent-8">
          This is a hypothetical portfolio I built to test my stock picks against
          the broader market. No real money is invested. {HYPOTHETICAL_RETURNS_NOTE}
        </p>
      ) : (
        <p className="indent-8">
          I actively manage a personal equity portfolio with the goal of outperforming
          the broader market over the long term. The chart above tracks my
          portfolio&apos;s performance against major market benchmarks across different
          time horizons.
        </p>
      )}
      <p className="indent-8">
        I look for companies with durable competitive advantages, room to grow, and
        long-term prospects I believe their valuations don&apos;t fully reflect.
        Beating the market is hard: according to S&P Dow Jones Indices, just{" "}
        <a href={spiva} target="_blank" rel="noopener noreferrer" className={linkClass}>
          14.41%
        </a>{" "}
        of actively managed U.S. large-cap funds beat the S&P 500 over the 10
        years ending in 2025, and only{" "}
        <a href={spiva} target="_blank" rel="noopener noreferrer" className={linkClass}>
          10.07%
        </a>{" "}
        did so over 15 years. My goal is to be in that group.
      </p>
    </div>
  );
}

function DisclaimerControl({ text }: { text: string }) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-block">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="underline decoration-dotted underline-offset-2 hover:text-neutral-300 transition-colors"
      >
        Disclaimer
      </button>

      {open && (
        <>
          <button
            type="button"
            aria-label="Close disclaimer"
            tabIndex={-1}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            role="dialog"
            aria-label="Disclaimer"
            className="fixed inset-x-6 bottom-6 z-50 rounded-lg sm:absolute sm:inset-x-auto sm:bottom-full sm:right-0 sm:mb-2 sm:w-64 border border-white/10 bg-neutral-900 p-3 text-left text-xs leading-relaxed text-neutral-300 shadow-xl"
          >
            {text}
          </div>
        </>
      )}
    </span>
  );
}
