import { describe, expect, test } from "vitest";

import {
  countsAsWrongCode,
  initialLockoutState,
  LOCKOUT_SECONDS,
  MAX_WRONG_CODES,
  recordManualAttempt,
  secondsLeft,
} from "@/lib/scanner/manual-entry-lockout";

function attempt(statuses: string[], now = 1_000_000) {
  return statuses.reduce(
    (state, status) => recordManualAttempt(state, countsAsWrongCode(status), now),
    initialLockoutState,
  );
}

describe("manual entry wait", () => {
  test("only a refused code counts as wrong", () => {
    expect(countsAsWrongCode("invalid")).toBe(true);
    expect(countsAsWrongCode("unavailable")).toBe(false);
    expect(countsAsWrongCode("success")).toBe(false);
    expect(countsAsWrongCode("duplicate")).toBe(false);
  });

  test("asks the person to wait after five refused codes in a row", () => {
    const state = attempt(Array(MAX_WRONG_CODES).fill("invalid"));

    expect(secondsLeft(state, 1_000_000)).toBe(LOCKOUT_SECONDS);
    expect(secondsLeft(state, 1_000_000 + LOCKOUT_SECONDS * 1000)).toBe(0);
  });

  test("does not lock out someone whose connection keeps dropping", () => {
    const state = attempt(Array(MAX_WRONG_CODES * 2).fill("unavailable"));

    expect(secondsLeft(state, 1_000_000)).toBe(0);
  });

  test("a correct code starts the count again", () => {
    const state = attempt([...Array(MAX_WRONG_CODES - 1).fill("invalid"), "success", "invalid"]);

    expect(state.wrongInARow).toBe(1);
    expect(secondsLeft(state, 1_000_000)).toBe(0);
  });
});
