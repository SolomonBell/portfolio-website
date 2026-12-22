import type { TrainingSession } from "../../lib/training/types";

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

/** Sideways-scrolling training log, newest session first. */
export default function TrainingStrip({
  sessions,
  isSample,
}: {
  sessions: TrainingSession[];
  isSample: boolean;
}) {
  if (sessions.length === 0) return null;

  return (
    <div className="mt-12">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-medium text-white">Training Log</h3>
        <p className="text-sm text-neutral-400">
          {isSample ? "Sample sessions, not real data" : "Updated daily from TrainingPeaks"}
        </p>
      </div>
      <div
        role="region"
        aria-label="Training log (scrolls sideways)"
        tabIndex={0}
        className="mt-4 overflow-x-auto rounded-2xl pb-3 outline-none focus-visible:ring-1 focus-visible:ring-white/30 [scrollbar-color:var(--color-neutral-700)_transparent] [scrollbar-width:thin]"
      >
        <ul className="flex w-max gap-3">
          {sessions.map((s) => (
            <li
              key={s.id}
              className="flex w-44 shrink-0 flex-col rounded-2xl border border-white/10 bg-white/3 p-4"
            >
              <time dateTime={s.date} className="text-xs text-neutral-400">
                {formatDate(s.date)}
              </time>
              <span className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-white">
                {formatDuration(s.minutes)}
              </span>
              <span className="mt-1 text-sm text-neutral-200">{s.sport}</span>
              {s.workout && <span className="mt-1 text-sm text-neutral-400">{s.workout}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
