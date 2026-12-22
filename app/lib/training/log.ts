import { MIN_NAMED_MINUTES, REST_DAY_CHECK } from "./config";
import { addDays, localDate } from "./dates";
import type { FeedContents } from "./feed";
import { isWarmUpOrCoolDown } from "./key-session";
import type { TrainingDay, TrainingLog, TrainingSession } from "./types";

/** Newest first; same-day sessions keep their order. */
export function sortSessions(sessions: TrainingSession[]): TrainingSession[] {
  return [...sessions].sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * Combines the feed with the stored sessions one whole day at a time. The
 * feed's event ids can't be used to match sessions, because they change
 * between syncs and matching on them counted a day twice.
 *
 * - Recent days: the feed replaces what's stored, so edits and deletions in
 *   TrainingPeaks carry over.
 * - Older days: what's stored stays, because the feed may have dropped part of
 *   the day already.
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
  const today = localDate(now);
  const firstRecentDay = addDays(today, -REST_DAY_CHECK.from);
  const inFeed = new Set(feed.sessions.map((s) => s.date));

  const kept = (stored?.sessions ?? []).filter(({ date }) => {
    if (date < firstRecentDay) return true;
    if (inFeed.has(date)) return false;
    // Nothing finished in the feed. Only a day the feed covers but lists no
    // events for was really deleted; anything else could be a feed problem.
    return feed.eventDates.has(date) || date <= feed.firstDate;
  });
  const keptDates = new Set(kept.map((s) => s.date));
  const sessions = sortSessions(
    [...kept, ...feed.sessions.filter((s) => !keptDates.has(s.date))].filter(
      (s) => s.date >= startDate
    )
  );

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
