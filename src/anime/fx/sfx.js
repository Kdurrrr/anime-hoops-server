// fx/sfx.js - the anime game's own audio engine (CONTRACTS s.11): its own AudioContext, created on the first user
// gesture, its own master gain (volume/mute from quality.js 'anime.fx'), a cheap feedback "room", and synth helpers.
// Original synthesized sounds only. Positions are in feet, heard relative to setEar(x, y) (main.js's `ear`).
//
//   defineSfx('jackpot.reel', (s) => { s.osc('square', 1200, 900, 0.03, { gain: 0.2 }); s.noise(0.02, { f0: 6000 }); return 0.05; })
//   playSfx('jackpot.reel', x, y, { v: 1, pitch: 1, verb: 0.2 })      x == null -> centred (UI / broadcast)
//   setEar(x, y)   initSfx() (call from a user gesture; install() hooks the first keydown/pointerdown)
// Recipe helpers on `s` (times are seconds after the sound starts: opts.at):
//   s.osc(type, f0, f1, dur, { gain, attack, at, glide, lp, hp, detune, out })      pitch envelope f0 -> f1
//   s.noise(dur, { type: 'bandpass', f0, f1, q, gain, attack, at })                 filtered noise (f0 -> f1 sweep)
//   s.bell(f, dur, { ratio: 3.5, index: 3, gain, at })                              FM bell
//   s.metal(f, dur, { gain, at })                                                   inharmonic metallic hit
//   s.crackle(dur, { rate: 60, gain, f0, at })                                       electric crackle (noise ticks)
//   s.sweep(f0, f1, dur, { q, gain, at })                                           a whoosh / riser (noise through a moving band)
//   s.arp(freqs, step, { type, dur, gain, at })                                     an arpeggio
//   s.trem(node, rate, depth)                                                       tremolo on a helper's gain
//   s.p (pitch multiplier), s.v (volume), s.t (start time); return the sound's length in seconds
import { Q, onFx } from './quality.js';
import { prng, seedOf } from './prng.js';

let ac = null, master = null, verbIn = null, NOISE = null, dunkBus = null;
const ear = { x: 0, y: 0 };
const recipes = new Map();
const ends = [];
const MAXV = 28;
export function setEar(x, y) { ear.x = x; ear.y = y; }
export const audioReady = () => !!ac && ac.state === 'running';

export function initSfx() {
  if (ac) { if (ac.state === 'suspended') ac.resume().catch(() => {}); return ac; }
  try { ac = new (window.AudioContext || window.webkitAudioContext)(); } catch { ac = null; return null; }
  master = ac.createGain();
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  master.connect(comp); comp.connect(ac.destination);
  // a small feedback room: two cross-fed delays through a lowpass
  verbIn = ac.createGain(); verbIn.gain.value = 1;
  const d1 = ac.createDelay(0.5), d2 = ac.createDelay(0.5), lp = ac.createBiquadFilter(), fb1 = ac.createGain(), fb2 = ac.createGain(), wet = ac.createGain();
  d1.delayTime.value = 0.083; d2.delayTime.value = 0.127; lp.type = 'lowpass'; lp.frequency.value = 2600; fb1.gain.value = 0.42; fb2.gain.value = 0.38; wet.gain.value = 0.55;
  verbIn.connect(lp); lp.connect(d1); lp.connect(d2); d1.connect(fb1); fb1.connect(d2); d2.connect(fb2); fb2.connect(d1); d1.connect(wet); d2.connect(wet); wet.connect(master);
  NOISE = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
  const ch = NOISE.getChannelData(0); for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
  applyVolume();
  return ac;
}
export function applyVolume() {
  if (master) master.gain.setTargetAtTime(Q.mute ? 0 : Math.max(0, Math.min(1, +Q.volume || 0)), ac.currentTime, 0.02);
  if (dunkBus) dunkBus.gain.setTargetAtTime(Q.mute ? 0 : Math.max(0, Math.min(1.25, +(Q.dunkVolume ?? 1))), ac.currentTime, 0.02);
}
onFx(applyVolume);
let gestureHooked = false;
export function hookGesture() {
  if (gestureHooked || typeof addEventListener === 'undefined') return;
  gestureHooked = true;
  const go = () => { initSfx(); if (ac && ac.state === 'running') { removeEventListener('keydown', go, true); removeEventListener('pointerdown', go, true); } };
  addEventListener('keydown', go, true); addEventListener('pointerdown', go, true);
}

// ---------------------------------------------------------------- helpers (bound to one playing sound)
function envGain(g, t, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + Math.max(0.001, attack));
  g.gain.exponentialRampToValueAtTime(0.0001, t + Math.max(attack + 0.005, dur));
}
function filt(type, f, q = 0.7) { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
function chain(src, nodes, out) { let n = src; for (const x of nodes) if (x) { n.connect(x); n = x; } n.connect(out); }
function makeVoice(out, p, v, t) {
  const s = {
    t, p, v, out,
    osc(type, f0, f1, dur, o = {}) {
      const t0 = t + (o.at || 0), src = ac.createOscillator(), g = ac.createGain();
      src.type = type; src.frequency.setValueAtTime(Math.max(20, f0 * p), t0);
      if (f1 && f1 !== f0) src.frequency.exponentialRampToValueAtTime(Math.max(20, f1 * p), t0 + (o.glide ?? dur));
      if (o.detune) src.detune.value = o.detune;
      envGain(g, t0, (o.gain ?? 0.25) * v, o.attack ?? 0.004, dur);
      chain(src, [o.hp ? filt('highpass', o.hp) : null, o.lp ? filt('lowpass', o.lp) : null, g], o.out || out);
      src.start(t0); src.stop(t0 + dur + 0.05);
      return { src, g };
    },
    noise(dur, o = {}) {
      const t0 = t + (o.at || 0), src = ac.createBufferSource(), g = ac.createGain(), f = filt(o.type || 'bandpass', o.f0 || 1200, o.q ?? 1);
      src.buffer = NOISE; src.loop = true;
      if (o.f1) f.frequency.exponentialRampToValueAtTime(Math.max(30, o.f1), t0 + dur);
      envGain(g, t0, (o.gain ?? 0.25) * v, o.attack ?? 0.003, dur);
      chain(src, [f, g], o.out || out);
      src.start(t0, Math.random() * 0.8); src.stop(t0 + dur + 0.05);
      return { src, g, f };
    },
    bell(f, dur, o = {}) {
      const t0 = t + (o.at || 0), car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
      const fr = f * p, idx = (o.index ?? 3) * fr;
      car.frequency.value = fr; mod.frequency.value = fr * (o.ratio ?? 3.5);
      mg.gain.setValueAtTime(idx, t0); mg.gain.exponentialRampToValueAtTime(Math.max(1, idx * 0.04), t0 + dur * 0.6);
      mod.connect(mg); mg.connect(car.frequency);
      envGain(g, t0, (o.gain ?? 0.2) * v, o.attack ?? 0.002, dur);
      car.connect(g); g.connect(o.out || out);
      car.start(t0); mod.start(t0); car.stop(t0 + dur + 0.05); mod.stop(t0 + dur + 0.05);
      return { g };
    },
    metal(f, dur, o = {}) {
      const t0 = t + (o.at || 0), g = ac.createGain(), hp = filt('highpass', o.hp || 1800);
      for (const r of [1, 2.76, 5.4, 8.93]) { const s2 = ac.createOscillator(); s2.type = 'square'; s2.frequency.value = f * p * r; s2.connect(hp); s2.start(t0); s2.stop(t0 + dur + 0.05); }
      envGain(g, t0, (o.gain ?? 0.12) * v, 0.001, dur);
      hp.connect(g); g.connect(o.out || out);
      return { g };
    },
    crackle(dur, o = {}) {
      const n = Math.min(40, Math.round(dur * (o.rate || 60)));
      for (let i = 0; i < n; i++) s.noise(0.004 + Math.random() * 0.01, { at: (o.at || 0) + Math.random() * dur, type: 'highpass', f0: (o.f0 || 3000) * (0.7 + Math.random() * 0.8), q: 0.5, gain: (o.gain ?? 0.25) * (0.4 + Math.random() * 0.6), attack: 0.0008 });
    },
    sweep(f0, f1, dur, o = {}) { return s.noise(dur, { ...o, type: 'bandpass', f0, f1, q: o.q ?? 2.5, attack: o.attack ?? dur * 0.35 }); },
    arp(freqs, step, o = {}) { freqs.forEach((f, i) => s.osc(o.type || 'square', f, f, o.dur || step * 1.6, { gain: o.gain ?? 0.12, at: (o.at || 0) + i * step, lp: o.lp })); },
    trem(node, rate = 14, depth = 0.5) {
      const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rate; lg.gain.value = depth * 0.2;
      l.connect(lg); lg.connect(node.g.gain); l.start(t); l.stop(t + 3);
    },
  };
  return s;
}
export function defineSfx(name, recipe) { recipes.set(name, recipe); }
export function playSfx(name, x = null, y = null, o = {}) {
  if (!ac || ac.state !== 'running' || Q.mute || !(Q.volume > 0)) return false;
  const r = recipes.get(name);
  if (!r) { console.warn(`fx: no sfx '${name}'`); return false; }
  const now = ac.currentTime;
  for (let i = ends.length - 1; i >= 0; i--) if (ends[i] < now) ends.splice(i, 1);
  if (ends.length >= MAXV) return false;
  let gain = o.v ?? 1, pan = o.pan ?? 0;
  if (x != null && y != null) {
    const dx = x - ear.x, dy = y - ear.y, d = Math.hypot(dx, dy);
    if (d > 140) return false;
    gain /= 1 + d / 14; pan = Math.max(-0.9, Math.min(0.9, dx / 32));
  }
  const out = ac.createGain(), pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
  out.gain.value = 1;
  if (pn) { pn.pan.value = pan; out.connect(pn); pn.connect(master); } else out.connect(master);
  const send = o.verb ?? 0.15;
  if (send > 0) { const sg = ac.createGain(); sg.gain.value = send; out.connect(sg); sg.connect(verbIn); }
  const s = makeVoice(out, o.pitch ?? 1, gain, now + 0.004);
  let len = 0.5;
  try { len = r(s, o) || 0.5; } catch (e) { console.warn('fx sfx', name, e); }
  ends.push(now + len);
  return true;
}

// ---------------------------------------------------------------- base recipes (Style agents add their own)
defineSfx('whoosh', (s) => { s.sweep(380, 2600, 0.24, { gain: 0.32 }); s.noise(0.18, { type: 'lowpass', f0: 600, gain: 0.08, at: 0.05 }); return 0.3; });
defineSfx('impact', (s) => {
  s.osc('sine', 150, 42, 0.2, { gain: 0.6 });
  s.noise(0.07, { type: 'lowpass', f0: 1400, f1: 300, gain: 0.4 });
  s.metal(420, 0.06, { gain: 0.05 });
  return 0.25;
});
defineSfx('chime', (s) => { s.bell(1318, 1.0, { gain: 0.16, index: 2 }); s.bell(1976, 0.9, { gain: 0.1, at: 0.045, index: 2 }); s.bell(2637, 0.6, { gain: 0.06, at: 0.09, index: 1.5 }); return 1.1; });
defineSfx('zap', (s) => {
  s.osc('sawtooth', 2200, 260, 0.1, { gain: 0.14, lp: 5000 });
  s.crackle(0.13, { rate: 160, gain: 0.3, f0: 3500 });
  s.noise(0.05, { type: 'highpass', f0: 5000, gain: 0.15 });
  return 0.16;
});
defineSfx('thud', (s) => { s.osc('sine', 90, 34, 0.38, { gain: 0.75 }); s.osc('triangle', 180, 60, 0.12, { gain: 0.2 }); s.noise(0.12, { type: 'lowpass', f0: 380, gain: 0.35 }); return 0.4; });
defineSfx('shatter', (s) => {
  for (let i = 0; i < 7; i++) s.metal(900 + Math.random() * 2400, 0.08 + Math.random() * 0.2, { gain: 0.05, at: Math.random() * 0.12, hp: 2500 });
  s.noise(0.35, { type: 'highpass', f0: 4200, f1: 1800, gain: 0.22 });
  s.osc('sine', 120, 60, 0.12, { gain: 0.25 });
  return 0.45;
});
defineSfx('coin', (s) => { s.osc('square', 1976, 1976, 0.06, { gain: 0.1, lp: 7000 }); s.osc('square', 2637, 2637, 0.32, { gain: 0.1, at: 0.06, lp: 7000 }); s.bell(2637, 0.4, { gain: 0.05, at: 0.06, index: 1 }); return 0.42; });
defineSfx('cardFlick', (s) => { s.noise(0.03, { type: 'bandpass', f0: 3200, f1: 1800, q: 2.2, gain: 0.4 }); s.osc('triangle', 900, 500, 0.02, { gain: 0.06 }); return 0.05; });
defineSfx('reelTick', (s) => { s.osc('square', 1250, 900, 0.018, { gain: 0.09, lp: 4000 }); s.noise(0.012, { type: 'highpass', f0: 6000, gain: 0.12 }); return 0.03; });
defineSfx('charge', (s) => {
  const o = s.osc('sawtooth', 160, 980, 0.85, { gain: 0.1, attack: 0.5, lp: 2600 });
  s.trem(o, 16, 0.6);
  s.sweep(300, 4200, 0.85, { gain: 0.16 });
  s.bell(1760, 0.5, { gain: 0.06, at: 0.8 });
  return 1.3;
});

// ================================================================ the dunk impact (directive 09 s.25)
// One layered boom, six layers, through its OWN bus: dunk volume (quality.js Q.dunkVolume) -> a hard limiter -> master.
// So it is loud without clipping, and the dunk volume is separate from the effects volume.
//   A sub-bass hit   B rim slam + net snap   C court destruction (wood / concrete / stone)   D air pressure whoosh with a
//   short stereo move   E a Style accent (jackpot chime, sniper crystal, lock purple burst, flash thunder, emperor
//   crimson hit, copycat gold chime, giant extreme bass, phantom compressed air)   F an environmental tail
// Spatial: nearer the basket is louder and brighter (a lowpass closes with distance, it is never silent), panned by
// where the impact is relative to the ear. Deduplicated by the event id: the same id never plays twice.
//
//   playDunkImpact({ id, x, y, tier, intensity, mat, style, gold, seed, dirx }) -> true if it played
//   playDunkRise(x, y, key)             the rising takeoff sound (deduplicated by key)
//   dunkSfxStats()                       { played, deduped, dropped }
const dunkSeen = new Map(), dunkLive = [], dunkStat = { played: 0, deduped: 0, dropped: 0 };
export const dunkSfxStats = () => ({ ...dunkStat, seen: dunkSeen.size });
export function resetDunkSfx() { dunkSeen.clear(); dunkLive.length = 0; dunkStat.played = dunkStat.deduped = dunkStat.dropped = 0; riseSeen.clear(); }
const markSeen = (id) => {
  if (id == null) return true;
  if (dunkSeen.has(id)) { dunkStat.deduped++; return false; }
  dunkSeen.set(id, 1);
  if (dunkSeen.size > 128) dunkSeen.delete(dunkSeen.keys().next().value);
  return true;
};
function ensureDunkBus() {
  if (dunkBus || !ac) return;
  const lim = ac.createDynamicsCompressor();
  lim.threshold.value = -5; lim.knee.value = 0; lim.ratio.value = 20; lim.attack.value = 0.001; lim.release.value = 0.14;
  dunkBus = ac.createGain();
  dunkBus.connect(lim); lim.connect(master);
  applyVolume();
}
const TIER_G = { ordinary: 0.55, power: 0.78, super: 1, ultimate: 1.2 }, TIER_L = { ordinary: 0.8, power: 1, super: 1.2, ultimate: 1.5 };
const nm = (t) => ({ ordinary: 0, power: 1, super: 2, ultimate: 3 }[t] ?? 0);

function layerSub(s, k, bass, L) {
  s.osc('sine', 112, 36, 0.55 * L, { gain: 0.95 * k * bass, attack: 0.002, glide: 0.4 });
  s.osc('sine', 62, 29, 0.95 * L, { gain: 0.7 * k * bass, attack: 0.004, at: 0.012 });
  s.osc('triangle', 210, 72, 0.14, { gain: 0.34 * k });
  s.noise(0.05, { type: 'lowpass', f0: 900, f1: 150, gain: 0.5 * k });
}
function layerRim(s, k) {
  s.metal(430, 0.55, { gain: 0.12 * k, hp: 1500 }); s.metal(690, 0.4, { gain: 0.08 * k, at: 0.012 });
  s.osc('triangle', 165, 82, 0.1, { gain: 0.26 * k, at: 0.006 });
  s.noise(0.12, { type: 'highpass', f0: 5200, f1: 2400, gain: 0.2 * k, at: 0.03 });
  s.noise(0.22, { type: 'bandpass', f0: 3000, f1: 1500, q: 1.5, gain: 0.12 * k, at: 0.07 });
}
function layerFloor(s, k, mat, tn, r) {
  if (mat === 'wood') {
    s.noise(0.1, { type: 'bandpass', f0: 3400, f1: 1100, q: 2.5, gain: 0.5 * k });
    s.osc('sawtooth', 260, 70, 0.08, { gain: 0.2 * k, lp: 1800 });
    for (let i = 0; i < 5 + tn * 2; i++) s.noise(0.012, { type: 'bandpass', f0: 2500 + r() * 2600, q: 4, gain: 0.18 * k, at: 0.03 + r() * 0.3, attack: 0.001 });
  } else if (mat === 'concrete') {
    s.noise(0.32, { type: 'lowpass', f0: 1600, f1: 300, gain: 0.5 * k });
    s.crackle(0.5, { rate: 70, f0: 1400, gain: 0.28 * k, at: 0.03 });
    s.noise(0.05, { type: 'highpass', f0: 2500, gain: 0.3 * k });
  } else {
    s.noise(0.36, { type: 'bandpass', f0: 900, f1: 300, q: 1.1, gain: 0.5 * k });
    s.osc('sine', 82, 44, 0.2, { gain: 0.3 * k });
    s.crackle(0.45, { rate: 40, f0: 900, gain: 0.25 * k, at: 0.04 });
    s.noise(0.45, { type: 'highpass', f0: 4800, gain: 0.06 * k, at: 0.1, attack: 0.1 });         // leaves
  }
}
function layerAir(s, k, out) {
  s.sweep(2600, 240, 0.4, { gain: 0.3 * k, out, attack: 0.02 });
  s.noise(0.26, { type: 'highpass', f0: 1800, f1: 600, gain: 0.12 * k, out, at: 0.02 });
}
const ACCENT = {
  neutral: (s, k) => { s.noise(0.18, { type: 'bandpass', f0: 1800, f1: 500, q: 1, gain: 0.2 * k }); },
  jackpot: (s, k) => { s.bell(1318, 1.1, { gain: 0.16 * k, index: 2 }); s.bell(1976, 0.9, { gain: 0.1 * k, at: 0.05, index: 2 }); s.osc('square', 2637, 2637, 0.2, { gain: 0.05 * k, at: 0.09, lp: 7000 }); s.noise(0.3, { type: 'bandpass', f0: 400, f1: 1400, q: 1.2, gain: 0.16 * k }); },
  sniper: (s, k) => { s.bell(3520, 1.2, { gain: 0.12 * k, index: 1.2 }); s.bell(4698, 0.9, { gain: 0.08 * k, at: 0.04, index: 1 }); s.bell(5274, 0.6, { gain: 0.05 * k, at: 0.08, index: 0.8 }); s.osc('triangle', 2637, 2637, 0.25, { gain: 0.07 * k }); },
  lock: (s, k) => { s.osc('sawtooth', 90, 38, 0.6, { gain: 0.34 * k, lp: 420, detune: 9 }); s.osc('sawtooth', 90, 38, 0.6, { gain: 0.34 * k, lp: 420, detune: -9 }); s.noise(0.42, { type: 'lowpass', f0: 1800, f1: 120, gain: 0.34 * k }); s.bell(220, 0.8, { gain: 0.12 * k, index: 4, ratio: 1.41 }); },
  flash: (s, k) => { s.crackle(0.28, { rate: 200, f0: 3500, gain: 0.5 * k }); s.osc('sawtooth', 2800, 200, 0.12, { gain: 0.22 * k, lp: 6000 }); s.noise(1.0, { type: 'lowpass', f0: 700, f1: 90, gain: 0.5 * k, attack: 0.06, at: 0.08 }); },
  emperor: (s, k) => { s.osc('sine', 72, 44, 0.65, { gain: 0.55 * k }); s.osc('square', 144, 88, 0.4, { gain: 0.18 * k, lp: 380 }); s.noise(0.3, { type: 'lowpass', f0: 520, gain: 0.25 * k }); s.bell(1568, 0.5, { gain: 0.05 * k, at: 0.08 }); },
  copycat: (s, k) => { s.bell(1760, 1.2, { gain: 0.14 * k, index: 2 }); s.bell(2349, 1.0, { gain: 0.1 * k, at: 0.04, index: 2 }); s.bell(2960, 0.8, { gain: 0.06 * k, at: 0.08, index: 1.5 }); s.bell(1760, 0.8, { gain: 0.06 * k, at: 0.11, index: 2 }); },
  giant: (s, k) => { s.osc('sine', 46, 24, 1.5, { gain: 1.1 * k }); s.osc('sine', 92, 38, 0.95, { gain: 0.6 * k }); s.noise(1.2, { type: 'lowpass', f0: 160, gain: 0.5 * k, attack: 0.02 }); s.osc('sine', 70, 30, 0.7, { gain: 0.6 * k, at: 0.12 }); },
  phantom: (s, k) => { s.noise(0.13, { type: 'highpass', f0: 6000, f1: 1500, gain: 0.35 * k }); s.bell(2400, 0.6, { gain: 0.08 * k, index: 0.8 }); s.sweep(5200, 700, 0.4, { gain: 0.2 * k }); s.osc('sine', 1800, 300, 0.15, { gain: 0.15 * k }); },
  // fx3 (directive 10): ACE electric crack over a low hit; STAR a falling roar; GOLD metallic bells over a hard knock;
  // THIEF an inward suck (rising sweep) over a dark growl
  ace: (s, k) => { s.crackle(0.22, { rate: 240, f0: 4200, gain: 0.42 * k }); s.osc('sine', 60, 32, 0.55, { gain: 0.5 * k }); s.osc('sawtooth', 2200, 260, 0.14, { gain: 0.16 * k, lp: 5200 }); },
  star: (s, k) => { s.noise(0.5, { type: 'lowpass', f0: 1400, f1: 180, gain: 0.45 * k }); s.osc('sine', 54, 28, 0.9, { gain: 0.7 * k }); s.sweep(2600, 300, 0.3, { gain: 0.14 * k }); s.bell(1568, 0.7, { gain: 0.06 * k, at: 0.06, index: 1.5 }); },
  gold: (s, k) => { s.bell(1046, 1.1, { gain: 0.14 * k, index: 3 }); s.bell(1568, 0.8, { gain: 0.09 * k, at: 0.03, index: 3 }); s.osc('square', 98, 49, 0.35, { gain: 0.22 * k, lp: 420 }); s.noise(0.08, { type: 'highpass', f0: 5000, gain: 0.2 * k }); },
  thief: (s, k) => { s.sweep(300, 2400, 0.28, { gain: 0.14 * k }); s.osc('sawtooth', 70, 36, 0.7, { gain: 0.3 * k, lp: 360, detune: 12 }); s.noise(0.4, { type: 'lowpass', f0: 420, gain: 0.25 * k, attack: 0.03 }); },
};
function layerTail(s, k, mat, tn, tl, r) {
  s.noise(1.3 * tl, { type: 'lowpass', f0: 900, f1: 180, gain: 0.16 * k, attack: 0.05, at: 0.12 });
  const hz = mat === 'wood' ? 2200 : mat === 'concrete' ? 3200 : 1600;
  for (let i = 0; i < 4 + tn * 3; i++) s.noise(0.015, { type: 'bandpass', f0: hz * (0.6 + r() * 1.1), q: 5, gain: 0.07 * k, at: 0.25 + r() * 1.0, attack: 0.001 });       // debris settling
  s.noise(0.7, { type: 'highpass', f0: 5000, gain: 0.025 * k, at: 0.5, attack: 0.3 });                                                                            // dust settling
}

export function playDunkImpact(o = {}) {
  if (!ac || ac.state !== 'running' || Q.mute || !(Q.volume > 0)) return false;
  const vol = Math.max(0, Math.min(1.25, +(Q.dunkVolume ?? 1)));
  if (!(vol > 0)) return false;
  if (!markSeen(o.id)) return false;
  const now = ac.currentTime;
  for (let i = dunkLive.length - 1; i >= 0; i--) if (dunkLive[i] < now) dunkLive.splice(i, 1);
  if (dunkLive.length >= 3) { dunkStat.dropped++; return false; }
  ensureDunkBus();
  const tier = TIER_G[o.tier] ? o.tier : 'ordinary', tn = nm(tier), k = TIER_G[tier] * (0.85 + 0.3 * (o.intensity ?? 0.5)), L = TIER_L[tier];
  const r = prng(seedOf(o.seed ?? 1, 'snd')), mat = o.mat || 'wood', style = ACCENT[o.style] ? o.style : 'neutral';
  const bass = style === 'giant' ? 1.5 : style === 'lock' ? 1.25 : 1;
  // spatial: louder and brighter near the basket, never silent anywhere on the court
  let near = 1, pan = 0;
  if (o.x != null && o.y != null) { const dx = o.x - ear.x, dy = o.y - ear.y, d = Math.hypot(dx, dy); near = 1 / (1 + d / 20); pan = Math.max(-0.9, Math.min(0.9, dx / 32)); }
  const out = ac.createGain(); out.gain.value = 0.3 + 0.7 * near;
  const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900 + 19000 * near * near; lp.Q.value = 0.5;
  const pn = ac.createStereoPanner ? ac.createStereoPanner() : null;
  out.connect(lp);
  if (pn) { pn.pan.value = pan; lp.connect(pn); pn.connect(dunkBus); } else lp.connect(dunkBus);
  const sg = ac.createGain(); sg.gain.value = 0.35; lp.connect(sg); sg.connect(verbIn);
  // the air layer travels across the stereo field (toward the side the dunk was driven)
  const airG = ac.createGain(); airG.gain.value = 1; const airPan = ac.createStereoPanner ? ac.createStereoPanner() : null;
  if (airPan) { const dir = o.dirx > 0 ? 1 : -1; airPan.pan.setValueAtTime(pan - dir * 0.45, now); airPan.pan.linearRampToValueAtTime(Math.max(-0.95, Math.min(0.95, pan + dir * 0.45)), now + 0.35); airG.connect(airPan); airPan.connect(lp); } else airG.connect(lp);
  const s = makeVoice(out, 1, 1, now + 0.003);
  try {
    layerSub(s, k, bass, L); layerRim(s, k); layerFloor(s, k, mat, tn, r); layerAir(s, k, airG);
    ACCENT[style](s, k * (style === 'giant' ? 1 : 0.9));
    if (o.gold) ACCENT.copycat(s, k * 0.55);
    layerTail(s, k, mat, tn, L, r);
  } catch (e) { console.warn('fx dunk sfx', e); }
  dunkLive.push(now + 1.4 + 0.5 * L);
  dunkStat.played++;
  return true;
}

defineSfx('dunk.rise', (s) => { s.sweep(180, 1900, 0.34, { gain: 0.16, attack: 0.28 }); s.osc('sawtooth', 110, 420, 0.34, { gain: 0.06, attack: 0.3, lp: 1400 }); return 0.4; });
const riseSeen = new Set();
export function playDunkRise(x, y, key) {
  if (key != null) { if (riseSeen.has(key)) return false; riseSeen.add(key); if (riseSeen.size > 64) riseSeen.delete(riseSeen.values().next().value); }
  return playSfx('dunk.rise', x, y, { v: 0.8, verb: 0.1 });
}
