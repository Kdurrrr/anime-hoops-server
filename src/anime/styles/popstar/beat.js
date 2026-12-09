// POPSTAR's one tempo (request 13 s.17: "beat-synced visuals from a shared timing source"). Every pulse fx.js draws,
// every loop sfx.js plays and the live Awakening's beats read this, so the stage, the sound and the moves stay on one
// grid. Pure: a function of time only (sim time on the court, the cinematic's own clock in live.js).
import { TEMPO } from './config.js';

export const BPM = TEMPO.bpm;
export const BEAT = 60 / BPM;                 // s per beat
export const BAR = BEAT * 4;                  // s per bar (4/4)
// where in the beat t falls: { n (whole beats since t0), u (0..1 inside the beat), bar (whole bars), inBar (0..3) }
export function beatAt(t, t0 = 0) {
  const x = Math.max(0, t - t0) / BEAT, n = Math.floor(x);
  return { n, u: x - n, bar: Math.floor(n / 4), inBar: n % 4 };
}
// a pulse that peaks on every beat and decays inside it (1 on the beat, ~0 by its end)
export const pulse = (t, t0 = 0, sharp = 4) => Math.exp(-sharp * beatAt(t, t0).u);
// the next beat at or after t (s)
export const nextBeat = (t, t0 = 0) => t0 + Math.ceil(Math.max(0, t - t0) / BEAT - 1e-9) * BEAT;
