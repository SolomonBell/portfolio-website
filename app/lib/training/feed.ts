// Reads the TrainingPeaks calendar (.ics) feed. It lists roughly the past
// 5 days and the next 14; finished workouts carry an "Actual Time: h:mm"
// line in their description, and only those become sessions.

import "server-only";

import { createHash } from "node:crypto";
import { FEED_URL_ENV_VAR } from "./config";
import { localDate } from "./dates";
import { isKeySession } from "./key-session";
import type { TrainingSession } from "./types";

/** Messages never include the feed link or any workout text. */
export class TrainingFeedError extends Error {}

export type FeedContents = {
  /** Finished workouts only. */
  sessions: TrainingSession[];
  /** Ids of every event, finished or not. */
  eventIds: Set<string>;
  /** Earliest day the feed covers. */
  firstDate: string;
};

type Property = { params: string; value: string };

function unescapeText(value: string): string {
  return value.replace(/\\([\\;,nN])/g, (_, c: string) => (c === "n" || c === "N" ? "\n" : c));
}

function parseEvents(ics: string): Map<string, Property>[] {
  // Long lines are folded: a line break followed by a space or tab.
  const lines = ics.replace(/\r?\n[ \t]/g, "").split(/\r?\n/);
  const events: Map<string, Property>[] = [];
  let current: Map<string, Property> | null = null;
  let nested = 0; // inside e.g. a VALARM, which has its own DESCRIPTION

  for (const line of lines) {
    if (line === "BEGIN:VEVENT") {
      current = new Map();
      nested = 0;
    } else if (line === "END:VEVENT") {
      if (current) events.push(current);
      current = null;
    } else if (current) {
      if (line.startsWith("BEGIN:")) nested++;
      else if (line.startsWith("END:")) nested--;
      else if (nested === 0) {
        const m = /^([A-Za-z-]+)((?:;[^:;=]+=(?:"[^"]*"|[^:;]*))*):(.*)$/.exec(line);
        if (m) current.set(m[1].toUpperCase(), { params: m[2], value: m[3] });
      }
    }
  }
  return events;
}

/** The feed puts the workout type in front of the athlete's own title, as in
 * "Rowing: Low-Intensity Row". Only TrainingPeaks' own types are removed. */
const TYPE_PREFIX =
  /^(swim|bike|run|brick|cross-?\s?train(ing)?|x-?train|race|day ?off|mtb|mtn ?bike|mountain ?bike|strength|custom|xc-?\s?ski|rowing|walk|other|workout|note):\s+(?=\S)/i;

function parseDate(start: Property | undefined): string | null {
  const m = /^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2})(\d{2})(Z)?)?$/.exec(start?.value.trim() ?? "");
  if (!m) return null;
  if (!m[7]) return `${m[1]}-${m[2]}-${m[3]}`;
  const utc = new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4]}:${m[5]}:${m[6]}Z`);
  return localDate(utc);
}

function parseActualMinutes(description: string): number | null {
  // The workout's own stats come after any notes, so the last match wins.
  const m = [...description.matchAll(/^\s*Actual Time:\s*(\d{1,2}):(\d{2})(?::(\d{2}))?\s*$/gim)].at(-1);
  if (!m) return null;
  const minutes = Math.round(Number(m[1]) * 60 + Number(m[2]) + Number(m[3] ?? 0) / 60);
  return minutes > 0 ? minutes : null;
}

export function parseFeed(ics: string): FeedContents {
  if (!ics.includes("BEGIN:VCALENDAR")) {
    throw new TrainingFeedError("the feed did not return a calendar");
  }
  const sessions: TrainingSession[] = [];
  const eventIds = new Set<string>();
  let firstDate: string | null = null;

  for (const event of parseEvents(ics)) {
    const uid = event.get("UID")?.value.trim();
    const date = parseDate(event.get("DTSTART"));
    if (!uid || !date) continue;

    const id = createHash("sha256").update(uid).digest("hex").slice(0, 16);
    eventIds.add(id);
    if (!firstDate || date < firstDate) firstDate = date;

    const minutes = parseActualMinutes(unescapeText(event.get("DESCRIPTION")?.value ?? ""));
    if (minutes === null) continue;
    const summary = unescapeText(event.get("SUMMARY")?.value ?? "").trim();
    sessions.push({
      id,
      date,
      minutes,
      title: summary.replace(TYPE_PREFIX, "") || "Workout",
      // Checked with the type still on, since "Race" is one of the types.
      isKey: isKeySession(summary),
    });
  }

  // Nothing at all in 19 days is far more likely a lapsed subscription or a
  // changed format than a real calendar, so report it.
  if (!firstDate) throw new TrainingFeedError("the feed has no readable workouts");
  return { sessions, eventIds, firstDate };
}

export async function fetchFeed(url = process.env[FEED_URL_ENV_VAR]): Promise<FeedContents> {
  if (!url?.trim()) throw new TrainingFeedError(`${FEED_URL_ENV_VAR} is not set`);
  const httpsUrl = url.trim().replace(/^webcals?:\/\//i, "https://");
  if (!/^https:\/\//i.test(httpsUrl)) {
    throw new TrainingFeedError(`${FEED_URL_ENV_VAR} must be a webcal:// or https:// link`);
  }

  let response: Response;
  let body: string;
  try {
    response = await fetch(httpsUrl, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    body = await response.text();
  } catch {
    // The original error can quote the private link.
    throw new TrainingFeedError("could not reach the feed");
  }
  if (!response.ok) throw new TrainingFeedError(`the feed answered with HTTP ${response.status}`);
  return parseFeed(body);
}
