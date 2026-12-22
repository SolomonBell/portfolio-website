// The only fields the training log ever stores or shows. Distance, pace,
// splits, watts, weight, heart rate and comments have no field here on purpose, so there's nothing to leak.

export type TrainingSession = {
  /** Hash of the calendar event id, used to update a session in place. */
  id: string;
  /** YYYY-MM-DD, the training day. */
  date: string;
  /** From a fixed list, e.g. "Erg" (see describe.ts). */
  sport: string;
  /** Time actually trained, in whole minutes. */
  minutes: number;
  /** The workout title with every number that could reveal a split, load or
   * distance removed (see describe.ts); null shows the sport alone. */
  title: string | null;
  /** A race or test: named first on its day, however short. */
  isKey: boolean;
};

export type TrainingLog = {
  /** ISO time of the last successful sync. */
  syncedAt: string;
  /** Newest first. */
  sessions: TrainingSession[];
  /** Days confirmed to have no sessions, newest first. */
  restDays: string[];
};

/** What one card in the strip shows. */
export type TrainingDay = {
  date: string;
  /** All of the day's sessions added up: 0 on a rest day, null when hidden
   * because it would give away the time of a short race or test. */
  minutes: number | null;
  /** Races and tests, then the longest sessions. Empty on a rest day. */
  main: { id: string; title: string }[];
  /** Every session not named above, short ones included. */
  moreCount: number;
};
