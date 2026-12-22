// The saved training log: one small JSON file in a private Vercel Blob
// store. Needed because the TrainingPeaks feed forgets sessions after about
// 5 days. Connecting the store to the Vercel project supplies the credentials.

import "server-only";

import { get, put } from "@vercel/blob";
import type { TrainingLog } from "./types";

const PATHNAME = "training/log.json";

/** The stored log, or null if nothing has been saved yet. Throws if the file
 * can't be read, so that a sync can never overwrite history it didn't see. */
export async function readLog(): Promise<TrainingLog | null> {
  const result = await get(PATHNAME, { access: "private", useCache: false });
  if (!result) return null;
  const log = (await new Response(result.stream).json()) as TrainingLog;
  if (typeof log?.syncedAt !== "string" || !Array.isArray(log.sessions) || !Array.isArray(log.restDays)) {
    throw new Error("the stored training log is malformed");
  }
  return log;
}

export async function writeLog(log: TrainingLog): Promise<void> {
  await put(PATHNAME, JSON.stringify(log), {
    access: "private",
    allowOverwrite: true,
    contentType: "application/json",
  });
}
