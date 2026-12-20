export const MAX_WRONG_CODES = 5;
export const LOCKOUT_SECONDS = 30;

export interface LockoutState {
  wrongInARow: number;
  lockedUntil: number | null;
}

export const initialLockoutState: LockoutState = { wrongInARow: 0, lockedUntil: null };

/**
 * Only a refused code counts toward the wait. A lost connection or an entry
 * that is simply not on the list ("unavailable") is not the person guessing.
 */
export function countsAsWrongCode(status: string): boolean {
  return status === "invalid";
}

/** Records one typed code. `wrong` is true only when the code was refused. */
export function recordManualAttempt(state: LockoutState, wrong: boolean, now: number): LockoutState {
  if (!wrong) return initialLockoutState;
  const wrongInARow = state.wrongInARow + 1;
  if (wrongInARow >= MAX_WRONG_CODES) {
    return { wrongInARow: 0, lockedUntil: now + LOCKOUT_SECONDS * 1000 };
  }
  return { wrongInARow, lockedUntil: null };
}

export function secondsLeft(state: LockoutState, now: number): number {
  if (state.lockedUntil === null) return 0;
  return Math.max(0, Math.ceil((state.lockedUntil - now) / 1000));
}
