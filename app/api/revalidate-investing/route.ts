// Daily refresh hook for the Investing section, called by Vercel Cron
// (see vercel.json) on weekdays after the US market close. It marks the
// homepage stale, so the next request regenerates it with the newest
// closing prices. It returns no portfolio data.

import { revalidatePath } from "next/cache";
import { CRON_SECRET_ENV_VAR, isAuthorizedCronRequest } from "../../lib/cron-auth";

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

  revalidatePath("/");
  return Response.json({ revalidated: true, path: "/" });
}
