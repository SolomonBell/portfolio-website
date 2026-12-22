// Daily training sync, called by Vercel Cron (see vercel.json). Reads the
// TrainingPeaks feed, saves new finished sessions, and marks the homepage
// stale so it's rebuilt in the background. Returns counts only.

import { revalidateTag } from "next/cache";
import { CRON_SECRET_ENV_VAR, isAuthorizedCronRequest } from "../../lib/cron-auth";
import { TRAINING_LOG_START, TRAINING_TAG } from "../../lib/training/config";
import { fetchFeed } from "../../lib/training/feed";
import { mergeLog } from "../../lib/training/log";
import { readLog, writeLog } from "../../lib/training/store";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  if (
    !isAuthorizedCronRequest(
      request.headers.get("authorization"),
      process.env[CRON_SECRET_ENV_VAR]
    )
  ) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const feed = await fetchFeed();
    const stored = await readLog();
    const log = mergeLog(stored?.sessions ?? [], feed, TRAINING_LOG_START, new Date());
    await writeLog(log);
    revalidateTag(TRAINING_TAG, "max");
    return Response.json({ finishedInFeed: feed.sessions.length, stored: log.sessions.length });
  } catch (error) {
    // Details go to Vercel's private logs, never into the response.
    console.error("[training] sync failed:", error instanceof Error ? error.message : "unknown");
    return Response.json({ error: "Sync failed" }, { status: 500 });
  }
}
