// Authorization for Vercel Cron requests.
//
// Vercel sends `Authorization: Bearer <CRON_SECRET>` on every cron
// invocation when the CRON_SECRET environment variable is set. Anyone can
// call the URL, so the route rejects everything else. If CRON_SECRET is
// missing the check fails closed rather than leaving the route open.

import { timingSafeEqual } from "node:crypto";

export const CRON_SECRET_ENV_VAR = "CRON_SECRET";

export function isAuthorizedCronRequest(
  authorizationHeader: string | null,
  secret: string | undefined
): boolean {
  if (!secret || !authorizationHeader) return false;
  const expected = Buffer.from(`Bearer ${secret}`);
  const actual = Buffer.from(authorizationHeader);
  // Constant-time comparison, so response timing can't reveal how much
  // of a guessed secret was right.
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}
