// The only fields the training log ever stores or shows. Distance, pace,
// splits, watts, weight, heart rate, comments and the original workout
// title have no field here on purpose, so there's nothing to leak.

export type TrainingSession = {
  /** Hash of the calendar event id, used to update a session in place. */
  id: string;
  /** YYYY-MM-DD, the training day. */
  date: string;
  /** From a fixed list, e.g. "Erg" (see describe.ts). */
  sport: string;
  /** Time actually trained, in whole minutes. */
  minutes: number;
  /** From fixed wording, e.g. "3 × 20 min · Steady state"; null if unknown. */
  workout: string | null;
};

export type TrainingLog = {
  /** ISO time of the last successful sync. */
  syncedAt: string;
  /** Newest first. */
  sessions: TrainingSession[];
};
