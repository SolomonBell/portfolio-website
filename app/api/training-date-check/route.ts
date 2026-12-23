// TEMPORARY: finds out how the TrainingPeaks feed dates finished workouts,
// after one was filed a day early. Returns only counts per date and date
// format: no titles, times, durations, ids or link. Remove once answered.

import { unstable_cache } from "next/cache";
import { FEED_URL_ENV_VAR } from "../../lib/training/config";

export const dynamic = "force-dynamic";

const countDates = unstable_cache(
  async () => {
    const url = process.env[FEED_URL_ENV_VAR]?.trim().replace(/^webcals?:\/\//i, "https://");
    if (!url) return null;
    const response = await fetch(url, { cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!response.ok) return null;
    const ics = (await response.text()).replace(/\r?\n[ \t]/g, "");

    const counts: Record<string, number> = {};
    for (const event of ics.split("BEGIN:VEVENT").slice(1)) {
      if (!/Actual Time:\s*\d/i.test(event)) continue;
      const start = /^DTSTART([^:\r\n]*):(\d{4})(\d{2})(\d{2})(T\d{6})?(Z)?/m.exec(event);
      if (!start) continue;
      const [, params, y, m, d, time, utc] = start;
      const format = !time ? "day only" : utc ? "UTC time" : /TZID/.test(params) ? "zoned time" : "local time";
      const key = `${y}-${m}-${d} ${format}`;
      counts[key] = (counts[key] ?? 0) + 1;
    }
    return counts;
  },
  ["training-date-check"],
  { revalidate: 3600 }
);

export async function GET() {
  try {
    return Response.json({ finished: await countDates() });
  } catch {
    // The original error can quote the private link.
    return Response.json({ error: "Check failed" }, { status: 502 });
  }
}
