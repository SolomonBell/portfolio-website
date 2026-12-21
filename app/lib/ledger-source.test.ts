import { describe, expect, it } from "vitest";
import { LedgerConfigError, loadLedger, parseLedgerJson } from "./ledger-source";
import { LedgerValidationError } from "./portfolio";

const valid = [
  { id: "b1", date: "2026-09-02", type: "BUY", ticker: "AAPL", shares: 10, price: 220.5, fee: 0 },
  { id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: 5000 },
  { id: "v1", date: "2026-09-15", type: "DIVIDEND", ticker: "AAPL", amount: 2.6 },
  { id: "s1", date: "2027-01-15", type: "SPLIT", ticker: "AAPL", ratio: [2, 1] },
];

describe("loadLedger — source selection", () => {
  it("falls back to the committed (empty) ledger when the env var is unset", () => {
    expect(loadLedger({})).toEqual([]);
  });

  it("falls back when the env var is empty or whitespace", () => {
    expect(loadLedger({ PORTFOLIO_LEDGER_JSON: "" })).toEqual([]);
    expect(loadLedger({ PORTFOLIO_LEDGER_JSON: "  \n " })).toEqual([]);
  });

  it("uses the env var when set, validated and sorted chronologically", () => {
    const ledger = loadLedger({ PORTFOLIO_LEDGER_JSON: JSON.stringify(valid) });
    expect(ledger.map((t) => t.id)).toEqual(["d1", "b1", "v1", "s1"]);
    expect(ledger[1]).toEqual({
      id: "b1",
      date: "2026-09-02",
      type: "BUY",
      ticker: "AAPL",
      shares: 10,
      price: 220.5,
      fee: 0,
    });
  });
});

describe("parseLedgerJson — rejects bad input without echoing values", () => {
  it("rejects invalid JSON, without quoting the input", () => {
    const secretish = '[{"id":"d1","amount": 98765,}]';
    expect(() => parseLedgerJson(secretish)).toThrow(LedgerConfigError);
    expect(() => parseLedgerJson(secretish)).not.toThrow(/98765/);
  });

  it("rejects a non-array", () => {
    expect(() => parseLedgerJson('{"id":"d1"}')).toThrow(/JSON array/);
  });

  it("rejects structural errors, naming the entry and field", () => {
    const cases: [unknown, RegExp][] = [
      [{ id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: "5000" }, /entry 0: "amount"/],
      [{ id: "d1", date: "09/01/2026", type: "DEPOSIT", amount: 5000 }, /entry 0: "date"/],
      [{ id: "d1", date: "2026-02-30", type: "DEPOSIT", amount: 5000 }, /entry 0: "date"/],
      [{ id: "d1", date: "2026-09-01", type: "TRANSFER", amount: 5000 }, /entry 0: "type"/],
      [{ date: "2026-09-01", type: "DEPOSIT", amount: 5000 }, /entry 0: "id"/],
    ];
    for (const [entry, message] of cases) {
      expect(() => parseLedgerJson(JSON.stringify([entry]))).toThrow(message);
    }
    expect(() =>
      parseLedgerJson(
        JSON.stringify([
          { id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: 5000 },
          { id: "b1", date: "2026-09-01", type: "BUY", ticker: "aapl", shares: 1, price: 1 },
        ])
      )
    ).toThrow(/entry 1: "ticker"/);
    expect(() =>
      parseLedgerJson(
        JSON.stringify([
          { id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: 5000 },
          { id: "b1", date: "2026-09-01", type: "BUY", ticker: "AAPL", shares: 1, price: 1 },
          { id: "s1", date: "2026-09-02", type: "SPLIT", ticker: "AAPL", ratio: "2:1" },
        ])
      )
    ).toThrow(/entry 2: "ratio"/);
  });

  it("applies the engine's ledger rules (e.g. no buying with cash you don't have)", () => {
    const overdraft = [
      { id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: 100 },
      { id: "b1", date: "2026-09-01", type: "BUY", ticker: "AAPL", shares: 10, price: 220 },
    ];
    expect(() => parseLedgerJson(JSON.stringify(overdraft))).toThrow(LedgerValidationError);
  });

  it("drops unknown fields instead of carrying them along", () => {
    const [deposit] = parseLedgerJson(
      JSON.stringify([{ id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: 100, note: "x" }])
    );
    expect(deposit).toEqual({ id: "d1", date: "2026-09-01", type: "DEPOSIT", amount: 100 });
  });
});
