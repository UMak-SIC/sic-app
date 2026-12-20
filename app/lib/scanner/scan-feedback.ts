export type ScanFeedbackKind = "success" | "duplicate" | "refused";

// Vibration patterns in milliseconds (vibrate, pause, vibrate...).
export const VIBRATION_PATTERNS: Record<ScanFeedbackKind, number[]> = {
  success: [120],
  duplicate: [100, 80, 100],
  refused: [350],
};

// Beep tones: frequency in Hz and length in seconds.
export const BEEP_TONES: Record<ScanFeedbackKind, { frequency: number; duration: number }[]> = {
  success: [{ frequency: 880, duration: 0.12 }],
  duplicate: [
    { frequency: 660, duration: 0.09 },
    { frequency: 660, duration: 0.09 },
  ],
  refused: [{ frequency: 220, duration: 0.35 }],
};

export function feedbackKindForStatus(status: string): ScanFeedbackKind {
  if (status === "success") return "success";
  if (status === "duplicate") return "duplicate";
  return "refused";
}

let audioContext: AudioContext | null = null;

function playBeep(kind: ScanFeedbackKind) {
  const Ctor =
    typeof window === "undefined"
      ? undefined
      : (window.AudioContext ??
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext);
  if (!Ctor) return;

  audioContext ??= new Ctor();
  const ctx = audioContext;
  if (ctx.state === "suspended") void ctx.resume().catch(() => undefined);

  let start = ctx.currentTime;
  for (const tone of BEEP_TONES[kind]) {
    const oscillator = ctx.createOscillator();
    const gain = ctx.createGain();
    oscillator.frequency.value = tone.frequency;
    gain.gain.value = 0.15;
    oscillator.connect(gain);
    gain.connect(ctx.destination);
    oscillator.start(start);
    oscillator.stop(start + tone.duration);
    start += tone.duration + 0.06;
  }
}

/** Vibrates (where supported) and beeps. Never throws. */
export function signalScanResult(kind: ScanFeedbackKind): void {
  try {
    if (typeof navigator !== "undefined" && typeof navigator.vibrate === "function") {
      navigator.vibrate(VIBRATION_PATTERNS[kind]);
    }
  } catch {
    // Vibration is a bonus; ignore failures.
  }
  try {
    playBeep(kind);
  } catch {
    // Sound is a bonus; ignore failures.
  }
}
