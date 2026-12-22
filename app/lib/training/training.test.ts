import { describe, expect, it, vi } from "vitest";
import { describeSport, describeWorkout } from "./describe";
import { fetchFeed, parseFeed } from "./feed";
import { mergeLog } from "./log";
import type { TrainingSession } from "./types";

function event(uid: string, date: string, summary: string, description: string) {
  return [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTART;VALUE=DATE:${date}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    "BEGIN:VALARM",
    "DESCRIPTION:Actual Time: 9:59",
    "END:VALARM",
    "END:VEVENT",
  ].join("\r\n");
}
const calendar = (...events: string[]) =>
  ["BEGIN:VCALENDAR", ...events, "END:VCALENDAR"].join("\r\n");

const session = (id: string, date: string, extra: Partial<TrainingSession> = {}) => ({
  id, date, sport: "Erg", minutes: 60, workout: null, ...extra,
});

describe("describeWorkout", () => {
  it.each([
    ["3x20min steady", "3 × 20 min · Steady state"],
    ["3 x 20' @ 1:58 r18", "3 × 20 min"],
    ['8 × 40" sprints', "8 × 40 sec · Sprints"],
    ["90' UT2 @ 2:05 200w", "UT2"],
    ["4x2k @ 1:45", "Intervals"],
    ["8x500m/2:00r 1:32", "Intervals"],
    ["3x20m", "Intervals"],
    ["4x1'45", "Intervals"],
    ["10k 36:12", null],
    ["2k test 6:05.3", null],
    ["Weigh-in 82.4kg, knee sore", null],
  ])("%s -> %s", (title, expected) => {
    expect(describeWorkout(title)).toBe(expected);
  });
});

describe("describeSport", () => {
  it.each([
    ["Run: easy, then erg", "Run"],
    ["C2 steady", "Erg"],
    ["Bike erg 60'", "Bike"],
    ["Rowing", "Rowing"],
    ["Lift A", "Strength"],
    ["Secret plan 1:45", "Training"],
  ])("%s -> %s", (title, expected) => {
    expect(describeSport(title)).toBe(expected);
  });
});

describe("parseFeed", () => {
  it("keeps finished workouts only, with nothing but the public fields", () => {
    const { sessions, eventIds, firstDate } = parseFeed(
      calendar(
        event("a", "20261221", "Rowing: 4x2k @ 1:45",
          "Coach: hold 1:45\\, 310w\\nPlanned Time: 1:30\\nActual Time: 1:2\r\n 4\\nActual Distance: 17.91 km"),
        event("b", "20261222", "Run: easy", "Planned Time: 0:40")
      )
    );
    expect(sessions).toEqual([
      { id: expect.stringMatching(/^[0-9a-f]{16}$/), date: "2026-12-21", sport: "Rowing", minutes: 84, workout: "Intervals" },
    ]);
    expect(eventIds.size).toBe(2);
    expect(firstDate).toBe("2026-12-21");
  });

  it("rejects a page that isn't a calendar, and an empty calendar", () => {
    expect(() => parseFeed("<html>Sign in</html>")).toThrow("did not return a calendar");
    expect(() => parseFeed(calendar())).toThrow("no readable workouts");
  });
});

describe("fetchFeed", () => {
  it("turns webcal into https and never puts the link in an error", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("failed: https://tp.test/ical/SECRET"));
    vi.stubGlobal("fetch", fetchMock);
    const error = await fetchFeed("webcal://tp.test/ical/SECRET").catch((e: Error) => e);
    expect(fetchMock.mock.calls[0][0]).toBe("https://tp.test/ical/SECRET");
    expect(String(error)).not.toContain("SECRET");
    vi.unstubAllGlobals();
  });
});

describe("mergeLog", () => {
  const now = new Date("2027-01-05T10:00:00Z");
  const feed = {
    sessions: [session("new", "2027-01-04"), session("edited", "2027-01-03", { minutes: 75 })],
    eventIds: new Set(["new", "edited", "unmarked"]),
    firstDate: "2026-12-31",
  };

  it("adds, updates, keeps aged-out sessions and drops deleted ones", () => {
    const stored = [
      session("edited", "2027-01-03"),
      session("deleted", "2027-01-02"),
      session("unmarked", "2027-01-01"),
      session("edge", "2026-12-31"),
      session("old", "2026-12-28"),
    ];
    const log = mergeLog(stored, feed, "2026-12-28", now);
    expect(log.sessions.map((s) => s.id)).toEqual(["new", "edited", "unmarked", "edge", "old"]);
    expect(log.sessions[1].minutes).toBe(75);
    expect(log.syncedAt).toBe("2027-01-05T10:00:00.000Z");
  });

  it("ignores sessions before the start date", () => {
    expect(mergeLog([], feed, "2027-01-04", now).sessions.map((s) => s.id)).toEqual(["new"]);
  });
});
