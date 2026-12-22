import Image from "next/image";
import type { TrainingDay } from "../../lib/training/types";
import MoreSessions from "./MoreSessions";

function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

function formatDate(date: string): string {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  });
}

/** The Athletics photo as a fixed first box, with the training log (newest day
 * first: the day's total time and its longest sessions) scrolling past it.
 * Every day card is a 176px square (h-44 w-44), the size of the About
 * headshot, however busy the day: at most two titles, one line each (a lone
 * title may take two), with the rest under "+ N more". The photo is the same
 * square from sm up, cropped by object-cover, and 96px wide on phones so a
 * whole day card still fits beside it. */
export default function TrainingStrip({
  days,
  isSample,
}: {
  days: TrainingDay[];
  isSample: boolean;
}) {
  const photo = (
    <div className="relative h-44 w-24 overflow-hidden rounded-2xl border border-white/10 sm:w-44">
      <Image
        src="/images/rowing.jpg"
        alt="Rowing training"
        fill
        sizes="(min-width: 640px) 176px, 96px"
        className="object-cover object-[55%_42%]"
      />
    </div>
  );

  // No log to show: the photo still belongs to the section.
  if (days.length === 0) return <div className="mt-8 flex justify-center">{photo}</div>;

  return (
    <div className="mt-8">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-medium text-white">Training Log</h3>
        {isSample && (
          <p className="text-sm text-neutral-400">Sample sessions, not real data</p>
        )}
      </div>
      <div
        role="region"
        aria-label="Training log (scrolls sideways)"
        tabIndex={0}
        className="mt-4 overflow-x-auto rounded-2xl pb-3 outline-none focus-visible:ring-1 focus-visible:ring-white/30 [scrollbar-color:var(--color-neutral-700)_transparent] [scrollbar-width:thin]"
      >
        <div className="flex w-max">
          {/* Page-colored backing hides the cards as they pass behind the photo. */}
          <div className="sticky left-0 z-10 shrink-0 bg-neutral-950 pr-3">{photo}</div>
          <ul className="flex gap-3">
            {days.map((day) => (
              <li
                key={day.date}
                className="flex h-44 w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-white/10 bg-white/3 p-3"
              >
                <time dateTime={day.date} className="text-xs text-neutral-400">
                  {formatDate(day.date)}
                </time>
                {day.main.length === 0 ? (
                  <span className="mt-1 text-2xl font-semibold tracking-tight text-neutral-400">
                    Rest Day
                  </span>
                ) : (
                  <>
                    <span className="mt-1 text-2xl font-semibold tracking-tight tabular-nums text-white">
                      {formatDuration(day.minutes)}
                    </span>
                    <ul className="mt-2 space-y-1 border-t border-white/10 pt-2 text-sm leading-snug">
                      {day.main.map((s) => (
                        <li
                          key={s.id}
                          title={s.title}
                          className={`text-neutral-200 ${
                            day.main.length === 1 ? "line-clamp-2 wrap-break-word" : "truncate"
                          }`}
                        >
                          {s.title}
                        </li>
                      ))}
                    </ul>
                  </>
                )}
                {day.more.length > 0 && <MoreSessions titles={day.more} />}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
