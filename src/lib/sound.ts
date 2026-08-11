"use client";

/**
 * Sound effects, synthesised — no audio files to ship or fail to load.
 *
 *   click   soft thunk when a pick lands
 *   tick    dry blip under the final ten seconds
 *   reveal  short rising tone when the board opens
 *   buzzer  the clock ran out and the system picked for you
 *
 * Deliberately quiet. There is a mute toggle in the header.
 */

const MUTE_KEY = "ww:muted";

let ctx: AudioContext | null = null;
let muted = false;
const listeners = new Set<() => void>();

if (typeof window !== "undefined") {
  try {
    muted = localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    muted = false;
  }
}

function audio(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

/** Browsers need a gesture before audio will play. Call from a click. */
export function primeAudio() {
  audio();
}

export function isMuted() {
  return muted;
}

export function setMuted(next: boolean) {
  muted = next;
  try {
    localStorage.setItem(MUTE_KEY, next ? "1" : "0");
  } catch {
    /* ignore */
  }
  listeners.forEach((l) => l());
}

/** Subscribe shape for useSyncExternalStore. */
export function onMuteChange(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

interface ToneOpts {
  freq: number;
  to?: number;
  duration: number;
  type?: OscillatorType;
  gain?: number;
  delay?: number;
}

function tone({
  freq,
  to,
  duration,
  type = "sine",
  gain = 0.08,
  delay = 0,
}: ToneOpts) {
  const ac = audio();
  if (!ac || muted) return;

  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to && to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t0 + duration);

  // quick attack, exponential tail — reads as a physical knock, not a beep
  amp.gain.setValueAtTime(0.0001, t0);
  amp.gain.exponentialRampToValueAtTime(gain, t0 + 0.008);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);

  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + duration + 0.02);
}

export const sfx = {
  /** A pick landed. */
  click() {
    tone({ freq: 320, to: 180, duration: 0.09, type: "triangle", gain: 0.1 });
    tone({ freq: 900, duration: 0.03, type: "sine", gain: 0.035 });
  },
  /** Final ten seconds. */
  tick() {
    tone({ freq: 1180, duration: 0.028, type: "square", gain: 0.024 });
  },
  /** Last three seconds — a shade more urgent. */
  tickUrgent() {
    tone({ freq: 1480, duration: 0.035, type: "square", gain: 0.04 });
  },
  /** The board opens. */
  reveal() {
    tone({ freq: 392, duration: 0.5, type: "sine", gain: 0.06 });
    tone({ freq: 587.33, duration: 0.5, type: "sine", gain: 0.05, delay: 0.08 });
    tone({ freq: 783.99, duration: 0.6, type: "sine", gain: 0.045, delay: 0.16 });
  },
  /** The clock beat you. */
  buzzer() {
    tone({ freq: 180, to: 110, duration: 0.38, type: "sawtooth", gain: 0.07 });
  },
  /** You are on the clock. */
  yourTurn() {
    tone({ freq: 660, duration: 0.14, type: "sine", gain: 0.07 });
    tone({ freq: 990, duration: 0.18, type: "sine", gain: 0.055, delay: 0.12 });
  },
};
