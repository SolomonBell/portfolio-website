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
const LIVE_TITLE = HYPOTHETICAL ? "Hypothetical Equity Portfolio" : "Personal Equity Portfolio";

const PLACEHOLDER_DISCLAIMER =
  "Placeholder portfolio — holdings and performance shown are illustrative sample data for demonstration purposes, and the S&P 500 and NASDAQ-100 lines are simulated, not actual index returns. No live investment portfolio currently exists. This is not investment advice and does not reflect actual results.";

const LIVE_DISCLAIMER =
  "Returns are time-weighted price returns of my personal portfolio, excluding dividends, compared with the SPY and QQQ ETFs' price returns as proxies for the S&P 500 and Nasdaq-100. Holdings and returns are shown as percentages only. This is not investment advice, and past performance does not guarantee future results.";

const HYPOTHETICAL_START =
  PORTFOLIO_START === "open"
    ? "It assumes every stock was bought at its opening price on Dec. 21, 2026. The stocks and weights were finalized after the market closed that day, so the first day's result was already known."
    : "It assumes every stock was bought at its closing price on Dec. 21, 2026.";

const HYPOTHETICAL_DISCLAIMER = `This portfolio is hypothetical. No real money is invested and no trades were placed. ${HYPOTHETICAL_START} It uses fractional shares and ignores trading costs and taxes. Returns are price returns, excluding dividends, compared with the SPY and QQQ ETFs over the same period as proxies for the S&P 500 and Nasdaq-100. This is not investment advice, and hypothetical or past performance does not guarantee future results.`;

export default function InvestingClient({ view }: { view: InvestingView }) {
  if (view.mode === "unavailable") {
    return (
      <InvestingSection title={LIVE_TITLE}>
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6">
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
        <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6">
          <p className="pt-8 text-center text-lg font-medium text-white">
            Tracking starts {formatAsOfDate(asOfDate)}
          </p>
          <p className="mt-2 pb-8 text-center text-sm text-neutral-400">
            First results against the S&P 500 and Nasdaq-100 appear once that day&apos;s
            prices are published.
          </p>
          <div className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-xs text-neutral-500">
            {HYPOTHETICAL && (
              <>
                <span>Hypothetical portfolio, no real money invested</span>
                <span>·</span>
              </>
            )}
            <DisclaimerControl text={HYPOTHETICAL ? HYPOTHETICAL_DISCLAIMER : LIVE_DISCLAIMER} />
          </div>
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
      <div className="mt-10 space-y-4 text-neutral-300 leading-relaxed">
        <p className="indent-8">
          This section is currently under development. No investments have been
          purchased, and the portfolio is not yet active. Any charts or performance
          data displayed are placeholders and do not represent actual investment
          returns.
        </p>
      </div>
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

  const liveDisclaimer = HYPOTHETICAL ? HYPOTHETICAL_DISCLAIMER : LIVE_DISCLAIMER;

  const data = useMemo(() => getPerformanceForRange(snapshot, range), [snapshot, range]);

  // A return needs a start and an end point. With fewer than two (e.g. on
  // the portfolio's first day) show "—" rather than a made-up +0.0%.
  const latest = data.length >= 2 ? data[data.length - 1] : undefined;
  const vsSpy = latest ? latest.portfolio - latest.spy : null;

  return (
    <>
      <div className="mt-10 rounded-2xl border border-white/10 bg-white/3 p-5 sm:p-6">
        <h3 className="text-center text-lg font-medium text-white">
          {live ? "Performance vs. Benchmarks" : "Draft Placeholder Portfolio"}
        </h3>

        <div className="mt-4 flex gap-4 overflow-x-auto border-b border-white/10 sm:gap-6">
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

        {vsSpy !== null && (
          <p className="mt-2 text-center text-xs text-neutral-500">
            vs. S&P 500 {formatPercentagePoints(vsSpy)}
          </p>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-center text-xs text-neutral-500">
          {live ? (
            <>
              {HYPOTHETICAL && (
                <>
                  <span>Hypothetical portfolio, no real money invested</span>
                  <span>·</span>
                </>
              )}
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
          <DisclaimerControl text={live ? liveDisclaimer : PLACEHOLDER_DISCLAIMER} />
        </div>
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

/** The real-portfolio description (previously commented out in
 * Investing.tsx with "Restore Winter Break 2026"); shown only once real
 * data is live. */
function PortfolioDescription() {
  const linkClass =
    "text-white underline underline-offset-4 decoration-white/30 hover:decoration-white/70 transition";
  const spiva = "https://www.spglobal.com/spdji/en/documents/spiva/spiva-us-year-end-2025.pdf";

  return (
    <div className="mt-10 space-y-4 text-neutral-300 leading-relaxed">
      {HYPOTHETICAL ? (
        <p className="indent-8">
          This is a hypothetical portfolio I built to test my stock selection against
          the broader market. No real money is invested. It tracks how these
          stocks would have performed since Dec. 21, 2026, against major market
          benchmarks.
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
        My investment approach focuses on identifying companies that I believe have
        the potential to outperform the market over the long term. I look for
        durable competitive advantages, strong opportunities for sustained growth,
        and businesses whose long-term prospects I believe are not fully reflected
        in their current valuation. Sustained market outperformance is a difficult
        benchmark: according to S&P Dow Jones Indices, just{" "}
        <a href={spiva} target="_blank" rel="noopener noreferrer" className={linkClass}>
          14.41%
        </a>{" "}
        of actively managed U.S. large-cap funds beat the S&P 500 over the 10
        years ending in 2025, and only{" "}
        <a href={spiva} target="_blank" rel="noopener noreferrer" className={linkClass}>
          10.07%
        </a>{" "}
        did so over 15 years. My goal is to achieve that kind of sustained
        outperformance over the long term.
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
            className="absolute bottom-full right-0 z-50 mb-2 w-64 rounded-lg border border-white/10 bg-neutral-900 p-3 text-left text-xs leading-relaxed text-neutral-300 shadow-xl"
          >
            {text}
          </div>
        </>
      )}
    </span>
  );
}
