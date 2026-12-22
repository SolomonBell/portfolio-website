import { DAYS_SHOWN, MIN_NAMED_MINUTES, REST_DAY_CHECK } from "./config";
import { addDays, localDate } from "./dates";
import type { FeedContents } from "./feed";
import { isWarmUpOrCoolDown } from "./key-session";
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
 *
 * Empty days are recorded as rest days here, rather than worked out from gaps
 * when the page is drawn, so that days missed during an outage are left out
 * instead of being shown as rest.
 */
export function mergeLog(
  stored: Pick<TrainingLog, "sessions" | "restDays"> | null,
  feed: FeedContents,
  startDate: string,
  now: Date
): TrainingLog {
  const byId = new Map(
    (stored?.sessions ?? [])
      .filter((s) => s.date <= feed.firstDate || feed.eventIds.has(s.id))
      .map((s) => [s.id, s])
  );
  for (const session of feed.sessions) byId.set(session.id, session);
  const sessions = sortSessions([...byId.values()].filter((s) => s.date >= startDate));

  const today = localDate(now);
  const trained = new Set(sessions.map((s) => s.date));
  const restDays = new Set(stored?.restDays ?? []);
  for (let ago = REST_DAY_CHECK.from; ago >= REST_DAY_CHECK.to; ago--) {
    restDays.add(addDays(today, -ago));
  }

  return {
    syncedAt: now.toISOString(),
    sessions,
    restDays: [...restDays].filter((d) => d >= startDate && !trained.has(d)).sort().reverse(),
  };
}

/** Named on each day's card. */
const TITLES_PER_DAY = 2;

function summarizeDay(date: string, day: TrainingSession[]): TrainingDay {
  const ranked = [...day].sort(
    (a, b) => Number(b.isKey) - Number(a.isKey) || b.minutes - a.minutes
  );
  const main = ranked.filter((s) => !isWarmUpOrCoolDown(s.title));
  const worthNaming = main.filter((s) => s.isKey || s.minutes > MIN_NAMED_MINUTES);
  // A day of short sessions only still names its longest one.
  const fallback = (main.length > 0 ? main : ranked).slice(0, 1);
  const named = (worthNaming.length > 0 ? worthNaming : fallback).slice(0, TITLES_PER_DAY);

  return {
    date,
    minutes: day.reduce((sum, s) => sum + s.minutes, 0),
    main: named.map((s) => ({ id: s.id, title: s.title })),
    more: ranked.filter((s) => !named.includes(s)).map((s) => s.title),
  };
}

/** Drops days that are too old to show, by calendar date, so that gaps in the
 * log don't stretch it further back. */
export function recentDays(days: TrainingDay[], now: Date): TrainingDay[] {
  const oldest = addDays(localDate(now), -DAYS_SHOWN);
  return days.filter((d) => d.date >= oldest);
}

/** One entry per training day or confirmed rest day, newest first. */
export function groupByDay({
  sessions,
  restDays,
}: Pick<TrainingLog, "sessions" | "restDays">): TrainingDay[] {
  const byDate = new Map<string, TrainingSession[]>(restDays.map((d) => [d, []]));
  for (const s of sessions) byDate.set(s.date, [...(byDate.get(s.date) ?? []), s]);

  return [...byDate]
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, day]) => summarizeDay(date, day));
}
