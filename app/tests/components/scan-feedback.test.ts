import { afterEach, expect, test, vi } from "vitest";

import {
  feedbackKindForStatus,
  signalScanResult,
  VIBRATION_PATTERNS,
} from "@/lib/scanner/scan-feedback";
import {
  initialLockoutState,
  LOCKOUT_SECONDS,
  MAX_WRONG_CODES,
  recordManualAttempt,
  secondsLeft,
} from "@/lib/scanner/manual-entry-lockout";
import { normalizeTicketCode } from "@/lib/security/ticket-code";

afterEach(() => vi.unstubAllGlobals());

test("maps statuses to feedback kinds", () => {
  expect(feedbackKindForStatus("success")).toBe("success");
  expect(feedbackKindForStatus("duplicate")).toBe("duplicate");
  expect(feedbackKindForStatus("invalid")).toBe("refused");
  expect(feedbackKindForStatus("unavailable")).toBe("refused");
});

test("uses different vibration patterns and never throws without support", () => {
  const vibrate = vi.fn();
  vi.stubGlobal("navigator", { vibrate });
  signalScanResult("success");
  signalScanResult("duplicate");
  signalScanResult("refused");
  expect(vibrate.mock.calls.map((c) => c[0])).toEqual([
    VIBRATION_PATTERNS.success,
    VIBRATION_PATTERNS.duplicate,
    VIBRATION_PATTERNS.refused,
  ]);
  expect(new Set(vibrate.mock.calls.map((c) => JSON.stringify(c[0]))).size).toBe(3);

  vi.stubGlobal("navigator", {});
  expect(() => signalScanResult("success")).not.toThrow();
  vi.stubGlobal("navigator", {
    vibrate: () => {
      throw new Error("blocked");
    },
  });
  expect(() => signalScanResult("refused")).not.toThrow();
});

test("locks after five wrong codes and a correct code resets the count", () => {
  let state = initialLockoutState;
  for (let i = 0; i < MAX_WRONG_CODES - 1; i++) state = recordManualAttempt(state, true, 0);
  expect(secondsLeft(state, 0)).toBe(0);
  state = recordManualAttempt(state, false, 0);
  expect(state).toEqual(initialLockoutState);

  for (let i = 0; i < MAX_WRONG_CODES; i++) state = recordManualAttempt(state, true, 1000);
  expect(secondsLeft(state, 1000)).toBe(LOCKOUT_SECONDS);
  expect(secondsLeft(state, 1000 + 10_000)).toBe(LOCKOUT_SECONDS - 10);
  expect(secondsLeft(state, 1000 + LOCKOUT_SECONDS * 1000)).toBe(0);
});

test("ticket codes ignore case, spaces and dashes", () => {
  const expected = "SIC-9F2K-7QRM";
  expect(normalizeTicketCode("sic9f2k7qrm")).toBe(expected);
  expect(normalizeTicketCode(" sic 9f2k - 7qrm ")).toBe(expected);
  expect(normalizeTicketCode("SIC-9F2K-7QRM")).toBe(expected);
});
