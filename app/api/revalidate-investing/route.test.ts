import { afterEach, describe, expect, it, vi } from "vitest";

const revalidatePath = vi.fn();
vi.mock("next/cache", () => ({ revalidatePath }));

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
    revalidatePath.mockClear();
  });

  it("401 without the cron secret, and nothing is revalidated", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    expect((await GET(request())).status).toBe(401);
    expect((await GET(request("Bearer nope"))).status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("401 when CRON_SECRET is unset, even with a header", async () => {
    vi.stubEnv("CRON_SECRET", "");
    expect((await GET(request("Bearer "))).status).toBe(401);
    expect(revalidatePath).not.toHaveBeenCalled();
  });

  it("revalidates the homepage with the right secret", async () => {
    vi.stubEnv("CRON_SECRET", "s3cret");
    const response = await GET(request("Bearer s3cret"));
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revalidated: true, path: "/" });
    expect(revalidatePath).toHaveBeenCalledWith("/");
  });
});

describe("vercel.json cron", () => {
  it("calls the route once per weekday at 23:30 UTC (Hobby allows once a day)", async () => {
    const { readFile } = await import("node:fs/promises");
    const config = JSON.parse(await readFile(new URL("../../../vercel.json", import.meta.url), "utf8"));
    expect(config.crons).toEqual([
      { path: "/api/revalidate-investing", schedule: "30 23 * * 1-5" },
    ]);
  });
});
