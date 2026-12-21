// Loads the PRIVATE transaction ledger.
//
// The repository is public, so real transactions never live in git. In
// production the ledger comes from the server-only environment variable
// PORTFOLIO_LEDGER_JSON (set in Vercel project settings): a JSON array in
// the exact `Transaction` format from ./portfolio/types.ts. When that
// variable is unset or empty, it falls back to the committed
// data/transactions.ts, which stays an empty array, so the site shows
// its placeholder state.
//
// `server-only` makes any attempt to import this module from a client
// component a build error, so the ledger can never be bundled into the
// browser.

import "server-only";

import { transactions as committedTransactions } from "../../data/transactions";
import { validateAndSortLedger, type Transaction } from "./portfolio";

export const LEDGER_ENV_VAR = "PORTFOLIO_LEDGER_JSON";

export class LedgerConfigError extends Error {}

const TYPES = ["DEPOSIT", "WITHDRAWAL", "BUY", "SELL", "DIVIDEND", "SPLIT"] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isISODate(value: unknown): value is string {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/**
 * Checks one entry's structure (field presence and types) and returns
 * a clean `Transaction` holding only the known fields. Error messages
 * name the entry index and field, never a value, so a malformed ledger
 * can't leak amounts into logs.
 */
function parseEntry(entry: unknown, index: number): Transaction {
  const where = `${LEDGER_ENV_VAR} entry ${index}`;
  const fail = (problem: string): never => {
    throw new LedgerConfigError(`${where}: ${problem}`);
  };
  const num = (key: string, optional = false): number | undefined => {
    const value = (entry as Record<string, unknown>)[key];
    if (value === undefined && optional) return undefined;
    if (typeof value !== "number" || !Number.isFinite(value)) {
      return fail(`"${key}" must be a finite number`);
    }
    return value;
  };
  const ticker = (): string => {
    const value = (entry as Record<string, unknown>).ticker;
    if (typeof value !== "string" || !/^[A-Z0-9.\-]{1,10}$/.test(value)) {
      return fail(`"ticker" must be an uppercase symbol such as "AAPL"`);
    }
    return value;
  };

  if (!isRecord(entry)) return fail("must be an object");
  const { id, date, type } = entry;
  if (typeof id !== "string" || id.length === 0) return fail(`"id" must be a non-empty string`);
  if (!isISODate(date)) return fail(`"date" must be a real date in YYYY-MM-DD format`);
  if (typeof type !== "string" || !(TYPES as readonly string[]).includes(type)) {
    return fail(`"type" must be one of ${TYPES.join(", ")}`);
  }

  switch (type as (typeof TYPES)[number]) {
    case "DEPOSIT":
    case "WITHDRAWAL":
      return { id, date, type: type as "DEPOSIT" | "WITHDRAWAL", amount: num("amount")! };
    case "DIVIDEND":
      return { id, date, type: "DIVIDEND", ticker: ticker(), amount: num("amount")! };
    case "BUY":
    case "SELL": {
      const fee = num("fee", true);
      return {
        id,
        date,
        type: type as "BUY" | "SELL",
        ticker: ticker(),
        shares: num("shares")!,
        price: num("price")!,
        ...(fee === undefined ? {} : { fee }),
      };
    }
    case "SPLIT": {
      const ratio = entry.ratio;
      if (
        !Array.isArray(ratio) ||
        ratio.length !== 2 ||
        !ratio.every((n) => typeof n === "number" && Number.isFinite(n))
      ) {
        return fail(`"ratio" must be [newShares, oldShares], e.g. [2, 1]`);
      }
      return { id, date, type: "SPLIT", ticker: ticker(), ratio: [ratio[0], ratio[1]] };
    }
  }
}

/**
 * Parses and validates a ledger JSON string: structure first, then the
 * engine's own ledger rules (begins with a DEPOSIT, unique ids, no
 * overdraft or oversell, ...) via `validateAndSortLedger`. Throws on
 * any problem; never returns a partially valid ledger.
 */
export function parseLedgerJson(raw: string): Transaction[] {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    // Deliberately not including the parser's message: it can quote the
    // surrounding text, which would put ledger contents in the logs.
    throw new LedgerConfigError(`${LEDGER_ENV_VAR} is not valid JSON`);
  }
  if (!Array.isArray(parsed)) {
    throw new LedgerConfigError(`${LEDGER_ENV_VAR} must be a JSON array of transactions`);
  }

  const transactions = parsed.map(parseEntry);
  return validateAndSortLedger(transactions);
}

/**
 * The ledger the site should use: PORTFOLIO_LEDGER_JSON when it's set
 * to anything non-blank, otherwise the committed (empty) fallback.
 */
export function loadLedger(env: Record<string, string | undefined> = process.env): Transaction[] {
  const raw = env[LEDGER_ENV_VAR];
  if (raw === undefined || raw.trim() === "") {
    return validateAndSortLedger(committedTransactions);
  }
  return parseLedgerJson(raw);
}
