import { afterEach, describe, expect, it, vi } from "vitest";
import { getInvestingView } from "./investing-view";
import type { BuildSnapshotResult } from "./build-portfolio-snapshot";
import type { PortfolioSnapshot } from "./investing";

vi.mock("next/cache", () => ({ unstable_cache: (fn: () => unknown) => fn }));

const snapshot: PortfolioSnapshot = {
  asOfDate: "2026-08-19",
  performance: [
    { date: "2026-08-18", portfolio: 0, spy: 0, qqq: 0 },
    { date: "2026-08-19", portfolio: 10, spy: 1, qqq: 2 },
  ],
  holdings: [
    {
      ticker: "AAPL",
      name: "AAPL",
      allocationPct: 100,
      performance: [{ date: "2026-08-18", cumulativeReturnPct: 0 }],
    },
  ],
};

const ok = (result: BuildSnapshotResult) => async () => result;
const failing = async (): Promise<BuildSnapshotResult> => {
  throw new Error("APIStocks request failed for SPY: 503");
};

describe("getInvestingView", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("not started (no DEPOSIT) -> placeholder mode", async () => {
    const view = await getInvestingView({ build: ok({ status: "not-started" }) });
    expect(view).toEqual({ mode: "placeholder" });
  });

  it("ready -> live mode with a sanitized snapshot", async () => {
    const leaky = { ...snapshot, totalValue: 5000 } as unknown as PortfolioSnapshot;
    const view = await getInvestingView({ build: ok({ status: "ready", snapshot: leaky }) });
    expect(view).toEqual({ mode: "live", snapshot });
    expect(JSON.stringify(view)).not.toContain("5000");
  });

  it("first prices not published -> awaiting-prices mode with holdings", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const waiting = { ...snapshot, performance: [] };
    const view = await getInvestingView({
      build: ok({ status: "awaiting-prices", snapshot: waiting, missing: ["SPY"] }),
    });
    expect(view).toEqual({ mode: "awaiting-prices", snapshot: waiting });
  });

  it("failure during `next build` -> unavailable (doesn't fail the deployment)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await getInvestingView({
      build: failing,
      nextPhase: "phase-production-build",
      nodeEnv: "production",
    });
    expect(view).toEqual({ mode: "unavailable" });
  });

  it("failure during a production regeneration -> rethrows so ISR keeps the last good page", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await expect(
      getInvestingView({ build: failing, nextPhase: undefined, nodeEnv: "production" })
    ).rejects.toThrow(/503/);
  });

  it("failure in local development -> unavailable", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const view = await getInvestingView({ build: failing, nodeEnv: "development" });
    expect(view).toEqual({ mode: "unavailable" });
  });
});
