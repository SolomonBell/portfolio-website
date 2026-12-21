// Daily refresh hook for the Investing section, called by Vercel Cron
// (see vercel.json) at 11:00 UTC Tuesday to Saturday: the morning after
// each trading day, once APIStocks has published that day's prices (it
// hadn't two hours after the close). It marks the
// price data stale, which marks the homepage stale too: the next visitor
// still gets the existing page instantly while Next.js rebuilds it in the
// background. (revalidatePath would instead make that visitor wait for the
// whole rebuild, over a minute with 60+ holdings.) It returns no
// portfolio data.

import { revalidateTag } from "next/cache";
import { CRON_SECRET_ENV_VAR, isAuthorizedCronRequest } from "../../lib/cron-auth";
import { MARKET_DATA_TAG } from "../../lib/market-data/config";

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

  revalidateTag(MARKET_DATA_TAG, "max");
  return Response.json({ revalidated: true });
}
