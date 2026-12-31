"use client";

/** Tiny synthesized chimes (Web Audio, no files). Off unless the learner turns sound on in Settings. */
export type SoundKind = "correct" | "combo" | "level" | "badge" | "gentle";

const NOTES: Record<SoundKind, number[]> = {
  correct: [660, 880],
  combo: [660, 880, 1100],
  level: [523, 659, 784, 1047],
  badge: [784, 988, 1175],
  gentle: [440, 392],
};

let ctx: AudioContext | null = null;

export function playSound(kind: SoundKind) {
  try {
    ctx ??= new AudioContext();
    const start = ctx.currentTime;
    NOTES[kind].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      osc.type = kind === "gentle" ? "sine" : "triangle";
      osc.frequency.value = freq;
      const t = start + i * 0.09;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(t);
      osc.stop(t + 0.25);
    });
  } catch {
    /* audio unavailable: stay silent */
  }
}
