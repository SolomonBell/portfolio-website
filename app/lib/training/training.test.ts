import { describe, expect, it, vi } from "vitest";
import { describeSport, keySessionLabel, publicTitle } from "./describe";
import { fetchFeed, parseFeed } from "./feed";
import { groupByDay, mergeLog } from "./log";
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

const group = (sessions: TrainingSession[], restDays: string[] = []) =>
  groupByDay({ sessions, restDays });

const session = (id: string, date: string, extra: Partial<TrainingSession> = {}) => ({
  id, date, sport: "Erg", minutes: 60, title: null, isKey: false, ...extra,
});

describe("publicTitle", () => {
  it.each([
    ["Lower Body Lift", "Lower Body Lift"],
    ["Low-Intensity Row", "Low-Intensity Row"],
    ["Dynamic Stretching & Core Activation", "Dynamic Stretching & Core Activation"],
    ["Rowing: 3x20min steady state", "3 × 20 min steady state"],
    ["3 x 20' @ 1:58 r18", "3 × 20 min"],
    ['8 × 40" sprints', "8 × 40 sec sprints"],
    ["90' UT2 @ 2:05 200w", "UT2"],
    ["Steady state 60min 2:05 split r18", "Steady state"],
    ["4x2k @ 1:45", "Intervals"],
    ["4x2k threshold 1:45", "Threshold"],
    ["8x500m/2:00r 1:32", "Intervals"],
    ["3x20m", "Intervals"],
    ["4x1'45", "Intervals"],
    ["Long row 18 km", "Long row"],
    ["Hold 310 watts", "Hold"],
    ["Hold 310W, 1:45.2", "Hold"],
    ["AT pieces (1:42-1:44)", "Pieces"],
    ["10k 36:12", null],
    ["2k test 6:05.3", "Test"],
    ["2k Erg Test @ 1:31", "Erg Test"],
    ["Race: 1000m 3:02", "Race: 1000m"],
    ["Fall Speed Order", "Fall Speed Order"],
    ["Rowing: Fall Speed Order 2 - 7:12.4", "Fall Speed Order 2"],
    ["2027 Winter Speed Order (2k) 6:05.3 @ 1:31", "2027 Winter Speed Order (2k)"],
    ["Spring Race 2,000m 6'05\" 410w r34", "Spring Race 2000m"],
    ["Race 36.21 avg split 1:45", "Race"],
    ["Fall Regatta (7:01)", "Fall Regatta"],
    ["Half Marathon Race 82 kg", "Half Marathon Race"],
    ["Race pace 4x500m 1:30", "Race pace"],
    ["Half marathon test", "Test"],
    ["Half marathon erg", null],
    ["Weigh-in 82.4kg", null],
    ["", null],
  ])("%s -> %s", (title, expected) => {
    expect(publicTitle(title)).toBe(expected);
  });

  it("shortens very long titles", () => {
    expect(publicTitle("steady ".repeat(30))!.length).toBeLessThan(50);
  });
});

describe("keySessionLabel", () => {
  it.each([
    ["2k Test", "Test"],
    ["10' TT", "Test"],
    ["Race Day", "Race"],
    ["Fall Speed Order", "Race"],
    ["Speed Order Warm-Up", null],
    ["Race pace intervals", null],
    ["Test Warm-Up", null],
    ["Latest contest row", null],
  ])("%s -> %s", (title, expected) => {
    expect(keySessionLabel(title)).toBe(expected);
  });
});

describe("groupByDay", () => {
  it("names a short race or test first", () => {
    const [day] = group([
      session("a", "2026-12-28", { minutes: 60, title: "Easy ride" }),
      session("b", "2026-12-28", { minutes: 7, title: "Test", isKey: true }),
      session("c", "2026-12-28", { minutes: 40, title: "Easy run" }),
    ]);
    expect(day).toMatchObject({ minutes: 107, moreCount: 1 });
    expect(day.main.map((m) => m.title)).toEqual(["Test", "Easy ride"]);
  });

  it("hides the total when it would be a test result", () => {
    const [day] = group([session("a", "2026-12-28", { minutes: 7, title: "Test", isKey: true })]);
    expect(day.minutes).toBeNull();
  });

  it("puts rest days in order", () => {
    const days = group([session("a", "2026-12-28"), session("b", "2026-12-30")], ["2026-12-29"]);
    expect(days.map((d) => [d.date, d.main.length])).toEqual([
      ["2026-12-30", 1], ["2026-12-29", 0], ["2026-12-28", 1],
    ]);
  });

  it("totals and counts every session but names only those over 25 minutes", () => {
    const days = group([
      session("a", "2026-12-28", { minutes: 24, title: "Static Stretching" }),
      session("b", "2026-12-28", { minutes: 90, title: "Steady state" }),
      session("c", "2026-12-28", { minutes: 45 }),
      session("d", "2026-12-28", { minutes: 26, title: "Easy run" }),
      session("e", "2026-12-28", { minutes: 25, title: "Core" }),
      session("f", "2026-12-30", { minutes: 60, title: "UT2" }),
      session("g", "2026-12-30", { minutes: 24, title: "Static Stretching" }),
    ]);
    expect(days.map((d) => [d.date, d.minutes, d.main.map((m) => m.title), d.moreCount])).toEqual([
      ["2026-12-30", 84, ["UT2"], 1],
      ["2026-12-28", 210, ["Steady state", "Erg"], 3],
    ]);
  });

  it("names the longest session on a day with only short ones", () => {
    const [day] = group([
      session("a", "2026-12-28", { minutes: 10, title: "Core" }),
      session("b", "2026-12-28", { minutes: 24, title: "Static Stretching" }),
    ]);
    expect([day.main.map((m) => m.title), day.moreCount]).toEqual([["Static Stretching"], 1]);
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
      { id: expect.stringMatching(/^[0-9a-f]{16}$/), date: "2026-12-21", sport: "Rowing", minutes: 84, title: "Intervals", isKey: false },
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
    const log = mergeLog({ sessions: stored, restDays: [] }, feed, "2026-12-28", now);
    expect(log.sessions.map((s) => s.id)).toEqual(["new", "edited", "unmarked", "edge", "old"]);
    expect(log.sessions[1].minutes).toBe(75);
    expect(log.syncedAt).toBe("2027-01-05T10:00:00.000Z");
  });

  it("records settled empty days as rest, keeps earlier ones, and undoes one that fills in", () => {
    const log = mergeLog(
      { sessions: [], restDays: ["2027-01-03", "2026-12-29"] }, feed, "2026-12-28", now
    );
    // Jan 5 sync: Jan 1-3 are settled and Jan 3 now has a session. Jan 4 and
    // 5 are too recent, and Dec 30-31 are too old to be sure about.
    expect(log.restDays).toEqual(["2027-01-02", "2027-01-01", "2026-12-29"]);
  });

  it("ignores sessions before the start date", () => {
    expect(mergeLog(null, feed, "2027-01-04", now).sessions.map((s) => s.id)).toEqual(["new"]);
  });
});
