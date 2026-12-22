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
};

export type TrainingLog = {
  /** ISO time of the last successful sync. */
  syncedAt: string;
  /** Newest first. */
  sessions: TrainingSession[];
};

/** What one card in the strip shows. */
export type TrainingDay = {
  date: string;
  /** All of the day's sessions added up. */
  minutes: number;
  /** The longest sessions, longest first. */
  main: { id: string; title: string }[];
  /** Every session not named above, short ones included. */
  moreCount: number;
};
