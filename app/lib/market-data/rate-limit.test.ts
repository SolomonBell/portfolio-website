import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createRateLimiter } from "./rate-limit";

describe("createRateLimiter", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("starts 68 requests as 50 now and 18 after the window, never more than 50 per window", async () => {
    const acquire = createRateLimiter(50, 61_000);
    const startedAt: number[] = [];
    const t0 = Date.now();
    const all = Promise.all(
      Array.from({ length: 68 }, () => acquire().then(() => startedAt.push(Date.now() - t0)))
    );

    await vi.advanceTimersByTimeAsync(60_999);
    expect(startedAt).toHaveLength(50);
    await vi.advanceTimersByTimeAsync(1);
    await all;
    expect(startedAt).toHaveLength(68);
    expect(startedAt[50]).toBe(61_000);
  });
});
