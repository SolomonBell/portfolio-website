import type { FeedContents } from "./feed";
import type { TrainingLog, TrainingSession } from "./types";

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
