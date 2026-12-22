"use client";

import { useCallback, useId, useLayoutEffect, useRef, useState } from "react";
import {
  formatPercent,
  getHoldingReturnForRange,
  type Holding,
  type RangeKey,
} from "../../lib/investing";
import { groupBySector, type SectorGroup } from "../../lib/sectors";

/** Companies named under each sector's bar before "+ N more". */
const NAMED_COUNT = 3;

/** Smallest visible bar, for sectors too small to see at their true width. */
const MIN_BAR_PX = 4;

/** An opened sector shows this many rows; longer lists scroll. */
const VISIBLE_ROWS = 4;

/** The holdings list's own background (bg-white/3 over the page's
 * bg-neutral-950) as a solid fill, for the sticky header and the fade. */
const CARD_BG = "bg-neutral-950 bg-[linear-gradient(rgb(255_255_255/0.03),rgb(255_255_255/0.03))]";

/** The heading and counts form one button that shows or hides the whole
 * list (closed by default). One row per sector. Hovering "+ N more" previews
 * the rest in a floating box (nothing moves); clicking, tapping or pressing
 * Enter on the row opens the full list with weights and returns. */
export default function HoldingsList({
  title,
  holdings,
  range,
  asOfDate,
}: {
  title: string;
  holdings: Holding[];
  range: RangeKey;
  asOfDate: string;
}) {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const groups = groupBySector(holdings);

  return (
    <>
      <h3>
        {/* Negative margins let the hover fill reach the sector rows' padding
            without moving the text. */}
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls={listId}
          className="-mx-4 -my-3 block w-[calc(100%+2rem)] cursor-pointer rounded-2xl px-4 py-3 text-left transition-colors hover:bg-white/5 sm:-mx-5 sm:w-[calc(100%+2.5rem)] sm:px-5"
        >
          <span className="flex items-center justify-between gap-3">
            <span className="text-sm font-medium text-neutral-400 tracking-wide uppercase">
              {title}
            </span>
            <svg
              aria-hidden
              viewBox="0 0 12 12"
              className={`h-3 w-3 text-neutral-500 transition-transform ${open ? "rotate-180" : ""}`}
            >
              <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </span>
          <span className="mt-4 block text-sm text-neutral-400">
            {count(holdings.length, "holding")} across {count(groups.length, "sector")}
          </span>
        </button>
      </h3>
      {/* `hidden` removes the closed list from layout, the tab order and
          screen readers, and keeps aria-controls pointing at it. */}
      <div
        id={listId}
        hidden={!open}
        className="mt-3 divide-y divide-white/10 rounded-2xl border border-white/10 bg-white/3"
      >
        {groups.map((group) => (
          <SectorRow
            key={group.sector}
            group={group}
            range={range}
            asOfDate={asOfDate}
          />
        ))}
      </div>
    </>
  );
}

function count(n: number, noun: string) {
  return `${n} ${noun}${n === 1 ? "" : "s"}`;
}

function SectorRow({
  group,
  range,
  asOfDate,
}: {
  group: SectorGroup<Holding>;
  range: RangeKey;
  asOfDate: string;
}) {
  const [open, setOpen] = useState(false);
  const named = group.holdings.slice(0, NAMED_COUNT);
  const more = group.holdings.slice(NAMED_COUNT);

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="block w-full cursor-pointer px-4 py-3 text-left transition-colors hover:bg-white/5 sm:px-5"
      >
        <span className="flex items-baseline justify-between gap-3">
          <span className="font-medium text-white">{group.sector}</span>
          <span className="flex items-baseline gap-3">
            <span className="text-sm tabular-nums text-neutral-200">
              {group.allocationPct.toFixed(1)}%
            </span>
            <svg
              aria-hidden
              viewBox="0 0 12 12"
              className={`h-3 w-3 text-neutral-500 transition-transform ${open ? "rotate-180" : ""}`}
            >
              <path d="M2 4l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </span>
        </span>
        <span className="mt-2 block h-1.5 rounded-full bg-white/10">
          <span
            className="block h-full rounded-full bg-neutral-300"
            // The bar fills the sector's actual share of the portfolio
            // (36.4% fills 36.4% of the track); tiny sectors stay visible.
            style={{ width: `max(${MIN_BAR_PX}px, ${Math.min(Math.max(group.allocationPct, 0), 100)}%)` }}
          />
        </span>
        <span className="mt-2 block text-xs text-neutral-400">
          {named.map((h) => h.name).join(", ")}
          {more.length > 0 && (
            <span className="group/more relative ml-1 inline-block">
              <span className="underline decoration-dotted underline-offset-2">
                + {more.length} more
              </span>
              {!open && (
                <span
                  aria-hidden
                  className="absolute left-0 top-full z-30 hidden w-72 pt-1 group-hover/more:block"
                >
                  <span className="block rounded-lg border border-white/10 bg-neutral-900 p-3 leading-relaxed text-neutral-300 shadow-xl">
                    {more.map((h) => h.name).join(", ")}
                  </span>
                </span>
              )}
            </span>
          )}
        </span>
      </button>

      {open && (
        <div className="px-4 pb-4 sm:px-5">
          <HoldingsTable
            sector={group.sector}
            holdings={group.holdings}
            range={range}
            asOfDate={asOfDate}
          />
        </div>
      )}
    </div>
  );
}

/** The opened stock list. Past VISIBLE_ROWS it scrolls inside the card with
 * a sticky header and a fade at the bottom while more rows are below. The
 * height is measured rather than fixed because long names can wrap on
 * phones. Scrolling chains to the page at either end (no overscroll
 * containment), so the page keeps scrolling normally. */
function HoldingsTable({
  sector,
  holdings,
  range,
  asOfDate,
}: {
  sector: string;
  holdings: Holding[];
  range: RangeKey;
  asOfDate: string;
}) {
  const scrollable = holdings.length > VISIBLE_ROWS;
  const scrollRef = useRef<HTMLDivElement>(null);
  const tableRef = useRef<HTMLTableElement>(null);
  const [maxHeight, setMaxHeight] = useState<number>();
  const [atEnd, setAtEnd] = useState(true);

  const updateFade = useCallback(() => {
    const el = scrollRef.current;
    if (el) setAtEnd(el.scrollTop + el.clientHeight >= el.scrollHeight - 1);
  }, []);

  useLayoutEffect(() => {
    const table = tableRef.current;
    if (!scrollable || !table) return;
    const measure = () => {
      // The container ends where the first hidden row starts: header plus
      // exactly VISIBLE_ROWS full rows.
      const firstHidden = table.tBodies[0]?.rows[VISIBLE_ROWS];
      if (!firstHidden) return;
      const top = firstHidden.getBoundingClientRect().top - table.getBoundingClientRect().top;
      setMaxHeight(Math.floor(top));
      requestAnimationFrame(updateFade);
    };
    measure();
    // Re-measure when the width changes (rotation, resize, scrollbar).
    const observer = new ResizeObserver(measure);
    observer.observe(table);
    return () => observer.disconnect();
  }, [scrollable, updateFade]);

  const headerCell = `sticky top-0 z-10 py-1.5 font-normal ${CARD_BG}`;

  return (
    <div className="relative">
      <div
        ref={scrollRef}
        onScroll={scrollable ? updateFade : undefined}
        style={scrollable ? { maxHeight } : undefined}
        {...(scrollable && {
          tabIndex: 0,
          role: "region",
          "aria-label": `${sector} holdings (scrollable)`,
        })}
        className={
          scrollable
            ? "overflow-y-auto rounded-md pr-2 outline-none focus-visible:ring-1 focus-visible:ring-white/30 [scrollbar-color:var(--color-neutral-700)_transparent] [scrollbar-width:thin] [&::-webkit-scrollbar]:w-1.5 [&::-webkit-scrollbar-thumb]:rounded-full [&::-webkit-scrollbar-thumb]:bg-neutral-700 [&::-webkit-scrollbar-track]:bg-transparent"
            : undefined
        }
      >
        <table ref={tableRef} className="w-full text-sm">
          <thead>
            <tr className="text-xs text-neutral-500">
              <th scope="col" className={`${headerCell} text-left`}>Stock</th>
              <th scope="col" className={`${headerCell} w-16 text-right`}>Weight</th>
              <th scope="col" className={`${headerCell} w-20 text-right`}>Return</th>
            </tr>
          </thead>
          <tbody>
            {holdings.map((h) => (
              <HoldingRow
                key={h.ticker}
                holding={h}
                returnPct={getHoldingReturnForRange(h, range, asOfDate)}
              />
            ))}
          </tbody>
        </table>
      </div>
      {scrollable && !atEnd && (
        <div
          aria-hidden
          className={`pointer-events-none absolute bottom-0 left-0 right-2 h-8 ${CARD_BG} [mask-image:linear-gradient(to_top,black,transparent)]`}
        />
      )}
    </div>
  );
}

function HoldingRow({ holding: h, returnPct }: { holding: Holding; returnPct: number | null }) {
  const color =
    returnPct === null
      ? "text-neutral-500"
      : returnPct >= 0
        ? "text-emerald-400"
        : "text-red-400";

  return (
    <tr className="border-t border-white/5">
      <td className="py-1.5">
        <span className="font-medium text-white">{h.ticker}</span>
        {/* A ticker with no known name falls back to itself; don't print it twice. */}
        {h.name !== h.ticker && <span className="ml-2 text-neutral-400">{h.name}</span>}
      </td>
      <td className="py-1.5 text-right tabular-nums text-neutral-300">
        {h.allocationPct.toFixed(1)}%
      </td>
      <td className={`py-1.5 text-right tabular-nums ${color}`}>
        {returnPct === null ? "—" : formatPercent(returnPct)}
      </td>
    </tr>
  );
}
