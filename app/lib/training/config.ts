/** The first training day on the live site. */
export const TRAINING_LOG_START = "2026-12-21";

/** The strip shows this many of the latest training days; older ones stay stored. */
export const MAX_DAYS_SHOWN = 30;

/** Only sessions longer than this are named, so daily stretching and core
 * work stay unnamed (races and tests are always named). They still count toward "+ N more" and the day's total
 * time. */
export const MIN_NAMED_MINUTES = 25;

/** Private TrainingPeaks calendar link. Anyone holding it can read the
 * calendar, so it lives only in this server-side variable. */
export const FEED_URL_ENV_VAR = "TRAININGPEAKS_FEED_URL";

export const TRAINING_TAG = "training-log";

/** Days ago, counted from the sync, on which an empty day is recorded as a
 * rest day. Not sooner, because TrainingPeaks can take a day to update the
 * feed; not later, because the feed forgets sessions after about 5 days. */
export const REST_DAY_CHECK = { from: 4, to: 2 };

/** Decides which day "today" is, and the day of any workout whose start the
 * feed gives in UTC. */
export const TRAINING_TIME_ZONE = "America/Los_Angeles";
