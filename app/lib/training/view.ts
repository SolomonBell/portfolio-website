// Decides which sessions the Athletics section shows, on the server.
//
//   live site             -> the stored log (filled by the daily sync)
//   preview / local, link -> read straight from the feed, nothing stored
//   preview / local       -> made-up samples, labeled as such
//
// If the log can't be read, the last good copy is reused (unstable_cache
// keeps it when a refresh fails). With no earlier copy the strip is hidden;
// a training problem must never hold up the rest of the page.

import "server-only";

import { unstable_cache } from "next/cache";
import { FEED_URL_ENV_VAR, MAX_SESSIONS_SHOWN, TRAINING_TAG } from "./config";
import { fetchFeed } from "./feed";
import { sortSessions } from "./log";
import { SAMPLE_SESSIONS } from "./samples";
import { readLog } from "./store";
import type { TrainingLog, TrainingSession } from "./types";

const cacheOptions = { revalidate: 86400, tags: [TRAINING_TAG] };

export const getCachedLog: () => Promise<TrainingLog | null> = unstable_cache(
  readLog,
  ["training-log"],
  cacheOptions
);

const getFeedSessions = unstable_cache(
  async () => sortSessions((await fetchFeed()).sessions),
  ["training-feed-preview"],
  cacheOptions
);

export type TrainingView = { sessions: TrainingSession[]; isSample: boolean };

export async function getTrainingView(): Promise<TrainingView> {
  try {
    if (process.env.VERCEL_ENV === "production") {
      const log = await getCachedLog();
      return { sessions: (log?.sessions ?? []).slice(0, MAX_SESSIONS_SHOWN), isSample: false };
    }
    if (process.env[FEED_URL_ENV_VAR]) {
      return { sessions: await getFeedSessions(), isSample: false };
    }
    return { sessions: SAMPLE_SESSIONS, isSample: true };
  } catch (error) {
    console.error("[training] could not load sessions:", error instanceof Error ? error.message : "unknown");
    return { sessions: [], isSample: false };
  }
}
