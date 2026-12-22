import { TRAINING_TIME_ZONE } from "./config";

/** The calendar day (YYYY-MM-DD) at a moment, in the athlete's time zone. */
export function localDate(moment: Date): string {
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone: TRAINING_TIME_ZONE }).format(moment);
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);
}
