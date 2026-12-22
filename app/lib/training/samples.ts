import type { TrainingSession } from "./types";

/** Made-up sessions for local development and previews without a feed link.
 * Never shown on the live site. */
export const SAMPLE_SESSIONS: TrainingSession[] = [
  { id: "s1", date: "2026-12-21", sport: "Erg", minutes: 90, workout: "3 × 30 min · Steady state" },
  { id: "s2", date: "2026-12-21", sport: "Strength", minutes: 55, workout: null },
  { id: "s3", date: "2026-12-20", sport: "On the water", minutes: 104, workout: "Technique" },
  { id: "s4", date: "2026-12-19", sport: "Erg", minutes: 72, workout: "Intervals" },
  { id: "s5", date: "2026-12-18", sport: "Bike", minutes: 120, workout: "Endurance" },
  { id: "s6", date: "2026-12-17", sport: "Erg", minutes: 60, workout: "UT2" },
  { id: "s7", date: "2026-12-16", sport: "Run", minutes: 45, workout: "Recovery" },
];
