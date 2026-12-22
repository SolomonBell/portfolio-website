import { describe, expect, it, vi } from "vitest";
import { fetchFeed, parseFeed } from "./feed";
import { isKeySession } from "./key-session";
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
  id, date, minutes: 60, title: "Erg", isKey: false, ...extra,
});

describe("isKeySession", () => {
  it.each([
    ["2k Erg Test", true],
    ["Fall Speed Order", true],
    ["Race Day", true],
    ["Race pace intervals", false],
    ["Speed Order Warm-Up", false],
    ["Latest contest row", false],
  ])("%s -> %s", (title, expected) => {
    expect(isKeySession(title)).toBe(expected);
  });
});

describe("groupByDay", () => {
  it("names a short race or test first", () => {
    const [day] = group([
      session("a", "2026-12-28", { minutes: 60, title: "Easy ride" }),
      session("b", "2026-12-28", { minutes: 7, title: "Test", isKey: true }),
      session("c", "2026-12-28", { minutes: 40, title: "Easy run" }),
    ]);
    expect(day).toMatchObject({ minutes: 107, more: ["Easy run"] });
    expect(day.main.map((m) => m.title)).toEqual(["Test", "Easy ride"]);
  });

  it("counts long warm-ups and cool-downs but never names them", () => {
    const [day] = group([
      session("a", "2026-12-28", { minutes: 40, title: "Erg Warm-Up" }),
      session("b", "2026-12-28", { minutes: 20, title: "Fall Speed Order", isKey: true }),
      session("c", "2026-12-28", { minutes: 30, title: "Cool Down" }),
    ]);
    expect(day).toMatchObject({ minutes: 90, more: ["Erg Warm-Up", "Cool Down"] });
    expect(day.main.map((m) => m.title)).toEqual(["Fall Speed Order"]);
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
    expect(days.map((d) => [d.date, d.minutes, d.main.map((m) => m.title), d.more.length])).toEqual([
      ["2026-12-30", 84, ["UT2"], 1],
      ["2026-12-28", 210, ["Steady state", "Erg"], 3],
    ]);
  });

  it("names the longest session on a day with only short ones", () => {
    const [day] = group([
      session("a", "2026-12-28", { minutes: 10, title: "Core" }),
      session("b", "2026-12-28", { minutes: 24, title: "Static Stretching" }),
    ]);
    expect([day.main.map((m) => m.title), day.more.length]).toEqual([["Static Stretching"], 1]);
  });
});

describe("parseFeed", () => {
  it("keeps finished workouts only, with nothing but the public fields", () => {
    const { sessions, eventDates, firstDate } = parseFeed(
      calendar(
        event("a", "20261221", "2k Erg Test\\, Fall",
          "Coach: hold 1:45\\, 310w\\nPlanned Time: 1:30\\nActual Time: 1:2\r\n 4\\nActual Distance: 17.91 km"),
        event("b", "20261222", "Run: easy", "Planned Time: 0:40")
      )
    );
    expect(sessions).toEqual([
      { id: "2026-12-21-0", date: "2026-12-21", minutes: 84, title: "2k Erg Test, Fall", isKey: true },
    ]);
    expect(eventDates.size).toBe(2);
    expect(firstDate).toBe("2026-12-21");
  });

  it.each([
    ["Rowing: Low-Intensity Row", "Low-Intensity Row", false],
    ["Strength: Strength Training", "Strength Training", false],
    ["Race: Fall Classic", "Fall Classic", true],
    ["Part 2: Long Row", "Part 2: Long Row", false],
    ["Low-Intensity Row", "Low-Intensity Row", false],
  ])("shows the athlete's own title: %s", (summary, title, isKey) => {
    const { sessions } = parseFeed(calendar(event("a", "20261221", summary, "Actual Time: 1:00")));
    expect(sessions[0]).toMatchObject({ title, isKey });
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
    eventDates: new Set(["2027-01-04", "2027-01-03", "2027-01-01"]),
    firstDate: "2026-12-31",
  };

  const merge = (stored: TrainingSession[]) =>
    mergeLog({ sessions: stored, restDays: [] }, feed, "2026-12-28", now);

  it("doesn't count a day twice when the feed's ids change", () => {
    const first = merge([]);
    const renamed = { ...feed, sessions: feed.sessions.map((s) => ({ ...s, id: `${s.id}-x` })) };
    const second = mergeLog(first, renamed, "2026-12-28", now);
    expect(second.sessions.map((s) => s.minutes)).toEqual([60, 75]);
  });

  it("repairs a recent day that was stored twice, even at the start of the feed", () => {
    const log = mergeLog(
      { sessions: [session("a", "2027-01-03"), session("b", "2027-01-03")], restDays: [] },
      { ...feed, firstDate: "2027-01-03" }, "2026-12-28", now
    );
    expect(log.sessions.map((s) => s.id)).toEqual(["new", "edited"]);
  });

  it("updates recent days, keeps older ones and drops deleted ones", () => {
    const log = merge([
      session("before edit", "2027-01-03"),
      session("deleted", "2027-01-02"),
      session("unmarked", "2027-01-01"),
      session("old", "2026-12-28"),
    ]);
    expect(log.sessions.map((s) => s.id)).toEqual(["new", "edited", "unmarked", "old"]);
    expect(log.syncedAt).toBe("2027-01-05T10:00:00.000Z");
  });

  it("keeps a stored older day whole when the feed has only part of it", () => {
    const log = mergeLog(
      { sessions: [session("a", "2026-12-31"), session("b", "2026-12-31")], restDays: [] },
      { ...feed, sessions: [session("part", "2026-12-31")] }, "2026-12-28", now
    );
    expect(log.sessions.map((s) => s.id)).toEqual(["a", "b"]);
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
