/** The first training day on the live site. */
export const TRAINING_LOG_START = "2026-12-21";

/** The strip shows this many of the latest training days; older ones stay stored. */
export const MAX_DAYS_SHOWN = 30;

/** Private TrainingPeaks calendar link. Anyone holding it can read the
 * calendar, so it lives only in this server-side variable. */
export const FEED_URL_ENV_VAR = "TRAININGPEAKS_FEED_URL";

export const TRAINING_TAG = "training-log";

/** Used only if the feed gives a workout's start as a UTC time. */
export const TRAINING_TIME_ZONE = "America/Los_Angeles";
