import { MIN_LISTED_MINUTES } from "./config";
import type { FeedContents } from "./feed";
import type { TrainingDay, TrainingLog, TrainingSession } from "./types";

/** Newest first; same-day sessions in a stable order. */
export function sortSessions(sessions: TrainingSession[]): TrainingSession[] {
  return [...sessions].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

/**
 * Adds the feed's finished workouts to the stored ones. A workout that's
 * already stored is updated. One that has disappeared from the feed is
 * removed only if its day is still well inside the feed's window, meaning it
 * was deleted in TrainingPeaks; older sessions have simply aged out and stay.
 */
export function mergeLog(
  stored: TrainingSession[],
  feed: FeedContents,
  startDate: string,
  now: Date
): TrainingLog {
  const byId = new Map(
    stored.filter((s) => s.date <= feed.firstDate || feed.eventIds.has(s.id)).map((s) => [s.id, s])
  );
  for (const session of feed.sessions) byId.set(session.id, session);
  return {
    syncedAt: now.toISOString(),
    sessions: sortSessions([...byId.values()].filter((s) => s.date >= startDate)),
  };
}

/** Named on each day's card, longest first. */
const TITLES_PER_DAY = 2;

/** One entry per day trained, newest first. Rest days are left out. */
export function groupByDay(sessions: TrainingSession[]): TrainingDay[] {
  const byDate = new Map<string, TrainingSession[]>();
  for (const s of sessions) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);

  return [...byDate]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, day]) => {
      const longestFirst = [...day].sort((a, b) => b.minutes - a.minutes);
      const long = longestFirst.filter((s) => s.minutes > MIN_LISTED_MINUTES);
      // A day of short sessions only still names its longest one.
      const listed = long.length > 0 ? long : longestFirst.slice(0, 1);
      return {
        date,
        minutes: day.reduce((sum, s) => sum + s.minutes, 0),
        main: listed.slice(0, TITLES_PER_DAY).map((s) => ({ id: s.id, title: s.title ?? s.sport })),
        moreCount: Math.max(listed.length - TITLES_PER_DAY, 0),
      };
    });
}
