import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
const get = vi.fn();
const put = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag }));
vi.mock("@vercel/blob", () => ({ get, put }));

const { GET } = await import("./route");

const request = (secret?: string) =>
  new Request("https://example.test/api/sync-training", {
    headers: secret ? { authorization: `Bearer ${secret}` } : {},
  });

const ICS = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:1
DTSTART;VALUE=DATE:20261228
SUMMARY:Low-Intensity Row
DESCRIPTION:3 x 20:00 @ 1:55\\nActual Time: 1:15\\nActual Distance: 16 km
END:VEVENT
END:VCALENDAR`;

describe("GET /api/sync-training", () => {
  beforeEach(() => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    vi.stubEnv("TRAININGPEAKS_FEED_URL", "webcal://tp.test/ical/x");
    vi.stubGlobal("fetch", vi.fn(async () => new Response(ICS)));
    vi.spyOn(console, "error").mockImplementation(() => {});
    get.mockResolvedValue(null);
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.clearAllMocks();
  });

  it("401 without the secret, touching nothing", async () => {
    expect((await GET(request())).status).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
    expect(put).not.toHaveBeenCalled();
  });

  it("saves finished sessions with nothing from the description", async () => {
    const response = await GET(request("s3cret"));
    expect(await response.json()).toEqual({ finishedInFeed: 1, stored: 1 });
    const [, body, options] = put.mock.calls[0];
    expect(JSON.parse(body).sessions[0]).toMatchObject({ minutes: 75, title: "Low-Intensity Row" });
    expect(body).not.toMatch(/1:55|16 km/);
    expect(options.access).toBe("private");
    expect(revalidateTag).toHaveBeenCalledWith("training-log", "max");
  });

  it("never overwrites the log when the stored copy can't be read", async () => {
    get.mockRejectedValue(new Error("storage down"));
    expect((await GET(request("s3cret"))).status).toBe(500);
    expect(put).not.toHaveBeenCalled();
    expect(revalidateTag).not.toHaveBeenCalled();
  });
});
