// The only fields the training log ever stores or shows. Distance, pace,
// splits, watts, heart rate and everything in a workout's description have no
// field here on purpose. The title is published exactly as written.

export type TrainingSession = {
  /** Unique within its day. Not a lasting identity: the feed gives the same
   * workout a new id from one day to the next. */
  id: string;
  /** YYYY-MM-DD, the training day. */
  date: string;
  /** Time actually trained, in whole minutes. */
  minutes: number;
  /** The workout title, exactly as written in TrainingPeaks (the feed's own
   * "Rowing: " style prefix is removed). */
  title: string;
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
  /** All of the day's sessions added up; 0 on a rest day. */
  minutes: number;
  /** Races and tests, then the longest sessions. Empty on a rest day. */
  main: { id: string; title: string }[];
  /** Titles of every session not named above, short ones included. */
  more: string[];
};
