// Says whether the daily training sync has succeeded in the last 24 hours.
// Checked by .github/workflows/training-log-check.yml, whose failure email
// is the alert. Public, so it returns nothing but ok / not ok, and it reads
// the cached log so repeated calls don't hit storage.

import { getCachedLog } from "../../lib/training/view";

export const dynamic = "force-dynamic";

const MAX_AGE_MS = 24 * 60 * 60 * 1000;

export async function GET() {
  let ok = false;
  try {
    const log = await getCachedLog();
    ok = log !== null && Date.now() - Date.parse(log.syncedAt) < MAX_AGE_MS;
  } catch {
    // Reported as not ok.
  }
  return Response.json({ ok }, { status: ok ? 200 : 503 });
}
