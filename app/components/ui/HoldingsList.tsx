"use client";

import { useState } from "react";
import {
  formatPercent,
  getHoldingReturnForRange,
  type Holding,
  type RangeKey,
} from "../../lib/investing";

/** Longer lists start collapsed to this many (the largest positions). */
const COLLAPSED_COUNT = 12;

export default function HoldingsList({
  holdings,
  range,
  asOfDate,
}: {
  holdings: Holding[];
  range: RangeKey;
  asOfDate: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const visible = expanded ? holdings : holdings.slice(0, COLLAPSED_COUNT);

  return (
    <>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visible.map((h) => {
          const returnPct = getHoldingReturnForRange(h, range, asOfDate);
          const positive = returnPct !== null && returnPct >= 0;
          return (
            <div
              key={h.ticker}
              className="rounded-xl border border-white/10 bg-white/5 px-4 py-3"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="font-medium text-white">{h.ticker}</span>
                <span
                  className={`text-sm tabular-nums ${
                    returnPct === null
                      ? "text-neutral-500"
                      : positive
                        ? "text-emerald-400"
                        : "text-red-400"
                  }`}
                >
                  {returnPct === null ? "—" : formatPercent(returnPct)}
                </span>
              </div>
              {/* Real holdings have no company-name source and fall back to
                  the ticker; don't print the same symbol twice. */}
              {h.name !== h.ticker && (
                <p className="mt-0.5 truncate text-sm text-neutral-400">{h.name}</p>
              )}
              <p className="mt-2 text-xs text-neutral-500">
                {h.allocationPct.toFixed(1)}% of portfolio
              </p>
            </div>
          );
        })}
      </div>
      {holdings.length > COLLAPSED_COUNT && (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          className="mx-auto mt-4 block text-sm text-neutral-400 underline underline-offset-4 decoration-white/30 hover:text-white transition-colors"
        >
          {expanded ? "Show fewer" : `Show all ${holdings.length} holdings`}
        </button>
      )}
    </>
  );
}
