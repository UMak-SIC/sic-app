"use client";

import * as React from "react";
import { Key, CircleNotch, CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { normalizeTicketCode } from "@/lib/security/ticket-code";
import {
  countsAsWrongCode,
  initialLockoutState,
  recordManualAttempt,
  secondsLeft,
  type LockoutState,
} from "@/lib/scanner/manual-entry-lockout";
import { cn } from "@/lib/utils";
import type { CheckInResponse } from "@/lib/services/checkin-service";

interface ManualTicketEntryProps {
  eventName?: string;
  onValidate: (code: string) => Promise<CheckInResponse>;
  onSwitchToCamera?: () => void;
  className?: string;
}

export function ManualTicketEntry({
  onValidate,
  className,
}: ManualTicketEntryProps) {
  const [ticketCode, setTicketCode] = React.useState("");
  const [isLoading, setIsLoading] = React.useState(false);
  const [result, setResult] = React.useState<CheckInResponse | null>(null);

  const [lockout, setLockout] = React.useState<LockoutState>(initialLockoutState);
  const [now, setNow] = React.useState(() => Date.now());
  const waitSeconds = secondsLeft(lockout, now);
  const isWaiting = waitSeconds > 0;

  React.useEffect(() => {
    if (lockout.lockedUntil === null) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (current >= (lockout.lockedUntil ?? 0)) {
        setLockout(initialLockoutState);
      }
    }, 500);
    return () => clearInterval(timer);
  }, [lockout.lockedUntil]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    const formatted = normalizeTicketCode(raw);
    setTicketCode(formatted);
    if (result) setResult(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = ticketCode.trim();
    if (!cleanCode || isLoading || isWaiting) return;

    setIsLoading(true);
    setResult(null);

    try {
      const res = await onValidate(cleanCode);
      setResult(res);
      const attemptTime = Date.now();
      setNow(attemptTime);
      setLockout((prev) => recordManualAttempt(prev, countsAsWrongCode(res.status), attemptTime));
    } catch {
      setResult({
        status: "invalid",
        message: "Unable to validate ticket code. Please try again.",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className={cn(
        "flex w-full flex-col items-center justify-center rounded-2xl bg-white p-6 sm:p-8 border border-slate-200/80 shadow-xs",
        className
      )}
    >
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-4">
        <div className="space-y-2">
          <label
            htmlFor="ticketCodeInput"
            className="block text-xs font-semibold text-slate-700 font-sans"
          >
            Ticket Code
          </label>
          <div className="relative">
            <input
              id="ticketCodeInput"
              type="text"
              value={ticketCode}
              onChange={handleInputChange}
              placeholder="SIC-XXXX-XXXX"
              autoComplete="off"
              autoFocus
              disabled={isWaiting}
              className="w-full rounded-xl border border-slate-300 bg-slate-50/70 px-4 py-3.5 pr-11 font-mono text-base font-bold tracking-wider text-slate-900 shadow-inner transition-all placeholder:text-slate-400 placeholder:font-normal placeholder:tracking-normal focus:border-cyan focus:bg-white focus:ring-2 focus:ring-cyan/20 focus:outline-hidden"
            />
            <Key
              size={20}
              weight="bold"
              className="pointer-events-none absolute top-1/2 right-3.5 -translate-y-1/2 text-slate-400"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={isLoading || isWaiting || !ticketCode.trim()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-cyan py-3 font-sans text-sm font-bold text-white shadow-xs transition-all hover:bg-cyan-dark active:scale-[0.99] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
        >
          {isLoading ? (
            <CircleNotch size={18} weight="bold" className="animate-spin" />
          ) : null}
          Validate Ticket
        </button>

        {isWaiting && (
          <p
            role="status"
            className="rounded-[9px] border border-amber/30 bg-amber-soft p-3 font-sans text-xs leading-snug text-ink"
          >
            Too many codes did not match. Please wait {waitSeconds} {waitSeconds === 1 ? "second" : "seconds"} before trying again.
          </p>
        )}

        {/* Dynamic validation feedback if an error or notice occurs */}
        {result && result.status !== "duplicate" && (
          <div
            className={cn(
              "rounded-xl p-3 text-xs leading-snug font-sans transition-all",
              result.status === "success"
                ? "border border-emerald-200 bg-emerald-50 text-emerald-900"
                : "border border-red-200 bg-red-50 text-red-900"
            )}
          >
            <div className="flex items-start gap-2">
              {result.status === "success" ? (
                <CheckCircle size={16} weight="bold" className="mt-0.5 shrink-0 text-emerald-700" />
              ) : (
                <WarningCircle size={16} weight="bold" className="mt-0.5 shrink-0 text-red-600" />
              )}
              <span>{result.message}</span>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
