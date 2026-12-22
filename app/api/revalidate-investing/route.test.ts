import { afterEach, describe, expect, it, vi } from "vitest";

const revalidateTag = vi.fn();
vi.mock("next/cache", () => ({ revalidateTag }));

const { GET } = await import("./route");
const { isAuthorizedCronRequest } = await import("../../lib/cron-auth");

function request(authorization?: string) {
  return new Request("https://example.test/api/revalidate-investing", {
    headers: authorization ? { authorization } : {},
  });
}

describe("isAuthorizedCronRequest", () => {
  it("accepts only the exact Bearer secret", () => {
    expect(isAuthorizedCronRequest("Bearer s3cret", "s3cret")).toBe(true);
    expect(isAuthorizedCronRequest("Bearer wrong!", "s3cret")).toBe(false);
    expect(isAuthorizedCronRequest("s3cret", "s3cret")).toBe(false);
    expect(isAuthorizedCronRequest(null, "s3cret")).toBe(false);
  });

  it("fails closed when CRON_SECRET is not configured", () => {
    expect(isAuthorizedCronRequest("Bearer ", "")).toBe(false);
    expect(isAuthorizedCronRequest("Bearer undefined", undefined)).toBe(false);
  });
});

describe("GET /api/revalidate-investing", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    revalidateTag.mockClear();
  });

  it("401 without the cron secret, and nothing is revalidated", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("Bearer nope"))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("401 when CRON_SECRET is unset, even with a header", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request("Bearer "))).status).toBe(401);
    expect(revalidateTag).not.toHaveBeenCalled();
  });

  it("marks the price data stale with the right secret", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    const response = await GET(request("Bearer s3cret"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: true });
    expect(revalidateTag).toHaveBeenCalledWith("market-data", "max");
  });
});

describe("vercel.json cron", () => {
  it("calls the route at 11:00 UTC Tuesday to Saturday, the morning after each weekday (Hobby allows once a day)", async () => {
    const { readFile } = await import("node:fs/promises");
    const config = JSON.parse(await readFile(new URL("../../../vercel.json", import.meta.url), "utf8"));
    expect(config.crons).toContainEqual({
      path: "/api/revalidate-investing",
      schedule: "0 11 * * 2-6",
    });
  });
});
