// Fully synthesized, spatial sound (no audio files). Continuous layers (ocean, wind, rain,
// traffic, crowd murmur, music from the juice kiosk) are mixed by where you are; one-shots
// (bounces, footsteps per surface, squeaks, birds, barks, bells) are panned and attenuated
// by distance. Nothing loops audibly: swells and events are randomised.
import { KIOSK, STREET } from './world.js';
import { SHORE_Y, FOREST } from './config.js';

let ac = null, master = null, muted = false, noise = null;
const layers = {};
let listener = { x: 0, y: 0 };

export function initAudio() {
  if (ac) return;
  try { ac = new AudioContext(); } catch { ac = null; return; }
  master = ac.createGain(); master.gain.value = 0.9; master.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate);
  const d = noise.getChannelData(0);
  let b = 0;
  for (let i = 0; i < d.length; i++) { const w = Math.random() * 2 - 1; b = 0.97 * b + 0.03 * w; d[i] = w * 0.5 + b * 2.5; }   // white + a bit of brown
  const layer = (name, type, freq, q) => {
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true; src.playbackRate.value = 0.7 + Math.random() * 0.6;
    const f = ac.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = ac.createGain(); g.gain.value = 0;
    src.connect(f).connect(g).connect(master); src.start();
    layers[name] = { g, f };
  };
  layer('ocean', 'lowpass', 520, 0.6);
  layer('surf', 'bandpass', 1400, 0.5);
  layer('wind', 'bandpass', 650, 0.7);
  layer('rain', 'highpass', 1800, 0.4);
  layer('traffic', 'lowpass', 170, 0.8);
  layer('crowd', 'bandpass', 950, 1.3);
  musicStart();
}
export function toggleMute() { muted = !muted; if (master) master.gain.setTargetAtTime(muted ? 0 : 0.9, ac.currentTime, 0.1); return muted; }

const set = (name, v, tau = 0.4) => { const l = layers[name]; if (l) l.g.gain.setTargetAtTime(Math.max(0, v), ac.currentTime, tau); };

// Called every frame with where the listener (the player) is and what the world is doing.
export function updateAmbience(state, t) {
  if (!ac) return;
  listener = state.listener;
  if (FOREST) { forestAmbience(state, t); return; }
  const toShore = Math.max(0, SHORE_Y - listener.y);
  const near = 1 / (1 + toShore / 22);
  const swell = 0.6 + 0.4 * Math.sin(t * 0.42) * Math.sin(t * 0.17 + 1);   // irregular rhythm of sets
  set('ocean', 0.32 * near * swell + 0.03, 0.6);
  set('surf', 0.09 * near * Math.max(0, Math.sin(t * 0.55)) ** 3, 0.25);
  set('wind', 0.025 + state.wind * 0.05 * (0.6 + 0.4 * Math.sin(t * 0.7)), 0.5);
  set('rain', state.rain * 0.22, 0.8);
  const toStreet = Math.abs(listener.y - (STREET.y0 + STREET.y1) / 2);
  set('traffic', 0.12 / (1 + toStreet / 12) * (0.5 + 0.5 * state.carsNear), 0.5);
  set('crowd', Math.min(0.12, state.watchers * 0.012) * (0.6 + 0.4 * Math.sin(t * 1.3)) + state.hype * 0.04, 0.3);
  const dk = Math.hypot(listener.x - KIOSK.x1, listener.y - (KIOSK.y0 + KIOSK.y1) / 2);
  if (music) music.g.gain.setTargetAtTime(muted ? 0 : 0.05 / (1 + dk / 14) * (state.rain > 0.5 ? 0.3 : 1), ac.currentTime, 0.5);
  // background birds / gulls now and then
  if (Math.random() < 0.004 * (1 - state.night)) sfx('gull', listener.x + (Math.random() - 0.5) * 80, listener.y + 20 + Math.random() * 30);
  if (Math.random() < 0.006 * (1 - state.night)) sfx('chirp', listener.x + (Math.random() - 0.5) * 60, listener.y + (Math.random() - 0.5) * 40);
  if (Math.random() < 0.0015 * (1 - state.night)) sfx('bell', listener.x + (Math.random() - 0.5) * 70, 42);
}

// the forgotten court: no ocean, no street, no kiosk radio. Wind in the canopy (stronger near the open
// cliff), the valley's far hush, birds in the day, crickets and the odd owl at night; rain louder.
function forestAmbience(state, t) {
  const L = state.listener, edge = 1 / (1 + Math.max(0, 185 - L.x) / 30) + 1 / (1 + Math.max(0, L.y + (L.x - 100) * 0.3 - 150) / 30);
  set('ocean', 0.035 + 0.05 * Math.min(1, edge) * (0.7 + 0.3 * Math.sin(t * 0.13)), 1.2);          // the valley below
  set('surf', 0, 0.5);
  set('wind', 0.04 + state.wind * 0.07 * (0.55 + 0.45 * Math.sin(t * 0.37) * Math.sin(t * 0.11 + 2)), 0.8);
  set('rain', state.rain * 0.26, 0.8);
  set('traffic', 0, 0.5);
  set('crowd', Math.min(0.06, state.watchers * 0.01), 0.3);
  if (music) music.g.gain.setTargetAtTime(0, ac.currentTime, 0.5);
  const day = 1 - state.night, wet = state.rain > 0.3 ? 0.25 : 1;
  if (Math.random() < 0.012 * day * wet) sfx('chirp', L.x + (Math.random() - 0.5) * 70, L.y + (Math.random() - 0.5) * 50);
  if (Math.random() < 0.004 * day * wet) { const x = L.x + (Math.random() - 0.5) * 60, y = L.y - 10 - Math.random() * 30; sfx('chirp', x, y); setTimeout(() => sfx('chirp', x, y), 140); }
  if (state.night > 0.6 && Math.random() < 0.05 * wet) sfx('cricket', L.x + (Math.random() - 0.5) * 30, L.y + (Math.random() - 0.5) * 30, 1);
  if (state.night > 0.7 && Math.random() < 0.0012) { const x = L.x + (Math.random() - 0.5) * 120, y = L.y - 40; sfx('owl', x, y); }
}

// ---------------------------------------------------------------- music: a slow bossa-ish loop from the kiosk speaker
let music = null;
function musicStart() {
  const g = ac.createGain(); g.gain.value = 0; g.connect(master);
  const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 1400; f.connect(g);
  music = { g, f, next: ac.currentTime + 0.5, step: 0 };
  setInterval(scheduleMusic, 200);
}
const CHORDS = [[57, 60, 64, 67], [55, 59, 62, 65], [53, 57, 60, 64], [52, 56, 59, 62]];
const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function scheduleMusic() {
  if (!ac || !music) return;
  while (music.next < ac.currentTime + 0.6) {
    const s = music.step, chord = CHORDS[Math.floor(s / 8) % CHORDS.length], t0 = music.next;
    if (s % 8 === 0 || s % 8 === 3 || s % 8 === 6) for (const n of chord) note(mtof(n), t0, 0.5, 0.06, 'triangle');
    if (s % 2 === 0) note(mtof(chord[0] - 12), t0, 0.3, 0.12, 'sine');
    if (Math.random() < 0.35) note(mtof(chord[Math.floor(Math.random() * 4)] + 12), t0 + 0.05, 0.25, 0.04, 'sine');
    music.next += 0.26; music.step++;
  }
}
function note(freq, t0, dur, v, type) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(v, t0 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(music.f); o.start(t0); o.stop(t0 + dur + 0.05);
}

// ---------------------------------------------------------------- spatial one-shots
function spatial(x, y, vol) {
  const dx = x - listener.x, dy = y - listener.y, d = Math.hypot(dx, dy);
  const g = ac.createGain(); g.gain.value = vol / (1 + d / 12);
  const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, dx / 30));
  g.connect(p).connect(master);
  return { g, out: g, far: d };
}
function tone(out, f0, f1, dur, v, type = 'sine', t0 = ac.currentTime) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t0); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
  g.gain.setValueAtTime(v, t0); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  o.connect(g).connect(out); o.start(t0); o.stop(t0 + dur + 0.02);
}
function hiss(out, type, freq, q, dur, v, t0 = ac.currentTime, attack = 0.005) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(0.0008, t0); g.gain.exponentialRampToValueAtTime(v, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
  s.connect(f).connect(g).connect(out); s.start(t0, Math.random() * 2); s.stop(t0 + dur + 0.05);
}

export function sfx(kind, x, y, v = 1, surface = 'court') {
  if (!ac || muted) return;
  const S = spatial(x ?? listener.x, y ?? listener.y, 1);
  if (S.far > 90) return;
  const o = S.out, t = ac.currentTime;
  switch (kind) {
    case 'bounce': {
      // the same dribble sounds different on each surface
      const p = { court: [150, 50, 0.25], concrete: [170, 60, 0.25], pavers: [190, 70, 0.22], grass: [90, 40, 0.1], sand: [70, 35, 0.06], wood: [120, 55, 0.25], rubber: [110, 45, 0.15], water: [300, 200, 0.03] }[surface] || [150, 50, 0.25];
      tone(o, p[0], p[1], 0.1, p[2] * v);
      if (surface === 'court' || surface === 'concrete' || surface === 'pavers') hiss(o, 'highpass', 3000, 0.5, 0.03, 0.03 * v);
      if (surface === 'water') hiss(o, 'bandpass', 900, 1, 0.25, 0.08);
      break;
    }
    case 'step': {
      const p = { court: ['bandpass', 1800, 0.012], concrete: ['bandpass', 1500, 0.014], pavers: ['bandpass', 1300, 0.014], grass: ['lowpass', 700, 0.012], sand: ['lowpass', 500, 0.018], wood: ['bandpass', 600, 0.03], water: ['bandpass', 1100, 0.04], rubber: ['lowpass', 500, 0.01] }[surface] || ['bandpass', 1400, 0.012];
      hiss(o, p[0], p[1] * (0.85 + Math.random() * 0.3), 0.8, surface === 'water' ? 0.18 : 0.06, p[2] * v);
      if (surface === 'wood') tone(o, 140, 90, 0.06, 0.04 * v);
      break;
    }
    case 'squeak': tone(o, 1900 + Math.random() * 600, 2600, 0.09, 0.05 * v, 'square'); break;
    case 'clang': for (const [f, k] of [[620, 1], [1390, 0.6], [2210, 0.35]]) tone(o, f * (0.97 + Math.random() * 0.06), f, 0.4, 0.13 * k * v, 'triangle'); break;
    case 'swish': hiss(o, 'bandpass', 3800, 0.8, 0.3, 0.18 * v, t, 0.05); break;
    case 'slam': tone(o, 120, 45, 0.25, 0.35 * v); for (const f of [520, 1200]) tone(o, f, f * 0.98, 0.6, 0.12 * v, 'triangle'); break;
    case 'board': tone(o, 180, 120, 0.12, 0.18 * v); hiss(o, 'lowpass', 900, 0.8, 0.06, 0.06 * v); break;
    case 'rimSoft': for (const [f, k] of [[700, 1], [1560, 0.5]]) tone(o, f * (0.98 + Math.random() * 0.04), f * 0.99, 0.12, 0.05 * k * v, 'triangle'); break;
    case 'catch': hiss(o, 'bandpass', 1400, 1.1, 0.05, 0.09 * v); tone(o, 220, 160, 0.05, 0.05 * v); break;
    // defense: a hand on the leather (light slap), a block (a firm thwack), a swat (a big rejection)
    case 'slapBall': hiss(o, 'bandpass', 2300, 1.4, 0.04, 0.1 * v); tone(o, 340, 220, 0.04, 0.05 * v); break;
    case 'block': tone(o, 170, 70, 0.12, 0.22 * v); hiss(o, 'bandpass', 1700, 1.2, 0.07, 0.16 * v); break;
    case 'swat': tone(o, 140, 48, 0.2, 0.32 * v); hiss(o, 'bandpass', 1500, 1, 0.12, 0.2 * v); hiss(o, 'highpass', 3500, 0.6, 0.18, 0.06 * v, t + 0.02); break;
    // dunk layers (each from a real event, scaled by its strength)
    case 'plantBoom': tone(o, 95, 48, 0.16, 0.22 * v); hiss(o, 'lowpass', 500, 0.8, 0.09, 0.12 * v); break;
    case 'dunkSlam': tone(o, 110, 38, 0.3, 0.3 * v); for (const [f, k] of [[480, 1], [1150, 0.7], [1900, 0.4], [2650, 0.25]]) tone(o, f * (0.98 + Math.random() * 0.04), f * 0.97, 0.75 + 0.4 * Math.min(1, v), 0.1 * k * v, 'triangle'); hiss(o, 'bandpass', 2600, 0.7, 0.2, 0.12 * v); break;
    case 'rimSpring': for (let i = 0; i < 4; i++) tone(o, 260 - i * 14, 230 - i * 14, 0.11, 0.06 * v * (1 - i * 0.22), 'triangle', t + i * 0.085); break;
    case 'rimGrab': tone(o, 160, 130, 0.22, 0.07 * v, 'sawtooth'); tone(o, 840, 790, 0.2, 0.04 * v, 'triangle'); break;
    case 'rimCreak': tone(o, 190 + Math.random() * 30, 150, 0.18, 0.035 * v, 'sawtooth'); break;
    case 'netRip': hiss(o, 'bandpass', 3200, 0.6, 0.35, 0.16 * v, t, 0.02); hiss(o, 'highpass', 5000, 0.5, 0.2, 0.06 * v, t + 0.04); break;
    // the iron ringing after a slam: a few inharmonic partials with their own decay (louder, longer for a harder hit)
    case 'rimRing': for (const [f, k, d] of [[930, 1, 0.55], [2150, 0.55, 0.4], [3480, 0.3, 0.3], [5100, 0.15, 0.2]]) tone(o, f * (0.99 + Math.random() * 0.02), f * 0.995, d * (0.6 + 0.5 * Math.min(1.3, v)), 0.05 * k * v, 'sine'); break;
    case 'whoosh': hiss(o, 'bandpass', 700 + 900 * Math.min(1, v), 1.3, 0.2, 0.07 * v, t, 0.06); break;
    case 'bump': tone(o, 110, 60, 0.12, 0.25 * v); hiss(o, 'lowpass', 600, 0.7, 0.12, 0.1 * v); break;
    case 'grunt': tone(o, 180 + Math.random() * 60, 120, 0.15, 0.06 * v, 'sawtooth'); break;
    case 'clap': for (let i = 0; i < 5; i++) hiss(o, 'bandpass', 1500 + Math.random() * 800, 1.2, 0.05, 0.08 * v, t + i * 0.13 + Math.random() * 0.04); break;
    case 'cheer': hiss(o, 'bandpass', 1100, 0.8, 1.2, 0.12 * v, t, 0.2); for (let i = 0; i < 10; i++) hiss(o, 'bandpass', 1800, 1.5, 0.04, 0.05 * v, t + i * 0.1 + Math.random() * 0.06); break;
    case 'ooh': tone(o, 300, 210, 0.7, 0.05 * v, 'sine'); tone(o, 450, 320, 0.7, 0.03 * v, 'sine'); break;
    case 'coo': tone(o, 520, 430, 0.18, 0.03, 'sine'); tone(o, 470, 400, 0.22, 0.03, 'sine', t + 0.22); break;
    case 'flutter': for (let i = 0; i < 6; i++) hiss(o, 'bandpass', 900, 1, 0.03, 0.05, t + i * 0.035); break;
    case 'chirp': for (let i = 0; i < 2 + Math.floor(Math.random() * 3); i++) tone(o, 3000 + Math.random() * 1200, 4200, 0.06, 0.02, 'sine', t + i * 0.09); break;
    case 'owl': tone(o, 420, 380, 0.35, 0.05, 'sine'); tone(o, 400, 360, 0.5, 0.045, 'sine', t + 0.55); break;
    case 'cricket': for (let i = 0; i < 4; i++) tone(o, 4400 + Math.random() * 300, 4500, 0.025, 0.006 * v, 'sine', t + i * 0.05); break;
    case 'gull': tone(o, 1300, 900, 0.25, 0.025, 'sawtooth'); tone(o, 1250, 850, 0.3, 0.02, 'sawtooth', t + 0.3); break;
    case 'bark': hiss(o, 'bandpass', 700, 2, 0.12, 0.12); tone(o, 420, 300, 0.12, 0.08, 'sawtooth'); break;
    case 'bell': tone(o, 2100, 2100, 0.5, 0.04, 'sine'); tone(o, 2100, 2100, 0.4, 0.03, 'sine', t + 0.18); break;
    case 'car': hiss(o, 'lowpass', 400, 0.7, 1.4, 0.12, t, 0.5); break;
  }
}

// ---------------------------------------------------------------- call-out stings (game/callouts.js)
// Short, non-spatial "broadcast" sounds that land with a call-out word: a hype whoosh, a horn for the
// biggest moments, a splash sparkle, a sad trombone for a brick, the "air-ball" chant, a padlock clunk.
export function sting(kind, v = 1) {
  if (!ac || muted) return;
  const g = ac.createGain(); g.gain.value = 0.55 * v; g.connect(master);
  const o = g, t = ac.currentTime;
  const chord = (fs, d, vol, type, t0 = t) => { for (const f of fs) tone(o, f, f, d, vol, type, t0); };
  switch (kind) {
    case 'tick': tone(o, 1400, 1900, 0.06, 0.05, 'triangle'); break;
    case 'hype': hiss(o, 'bandpass', 900, 1.1, 0.25, 0.09, t, 0.12); tone(o, 330, 660, 0.18, 0.06, 'triangle', t + 0.08); tone(o, 660, 990, 0.16, 0.05, 'triangle', t + 0.2); break;
    case 'mega':
      hiss(o, 'bandpass', 700, 0.9, 0.35, 0.14, t, 0.15);
      chord([233, 294, 349], 0.55, 0.05, 'sawtooth', t + 0.12);
      tone(o, 120, 40, 0.4, 0.22, 'sine', t + 0.12);
      break;
    case 'horn': chord([233, 294, 349, 466], 0.7, 0.045, 'sawtooth'); chord([233, 294, 349, 466], 0.5, 0.04, 'sawtooth', t + 0.75); break;
    case 'win': [523, 659, 784, 1047].forEach((f, i) => tone(o, f, f, 0.35 + (i === 3 ? 0.6 : 0), 0.07, 'square', t + i * 0.12)); hiss(o, 'bandpass', 1100, 0.8, 1.4, 0.1, t + 0.3, 0.2); break;
    case 'splash': hiss(o, 'bandpass', 3800, 0.9, 0.35, 0.12, t, 0.02); [1568, 2093, 2637, 3136].forEach((f, i) => tone(o, f, f * 1.01, 0.18, 0.035, 'sine', t + 0.05 + i * 0.05)); break;
    case 'green': tone(o, 880, 880, 0.12, 0.07, 'square', t); tone(o, 1319, 1319, 0.35, 0.07, 'square', t + 0.1); tone(o, 1760, 1760, 0.4, 0.03, 'sine', t + 0.1); break;
    case 'sad': [392, 370, 349, 311].forEach((f, i) => tone(o, f, f * (i === 3 ? 0.92 : 0.99), i === 3 ? 0.7 : 0.22, 0.06, 'sawtooth', t + i * 0.26)); break;
    case 'airball': {
      // the chant: "AIR - BALL" (two notes a minor third apart, sung by a crowd: a buzzy vowel + noise)
      for (const [f, t0, d] of [[392, 0, 0.32], [330, 0.38, 0.5]]) { tone(o, f, f * 0.995, d, 0.07, 'sawtooth', t + t0); tone(o, f * 2, f * 2, d, 0.025, 'triangle', t + t0); hiss(o, 'bandpass', 900, 2, d, 0.07, t + t0, 0.04); }
      break;
    }
    case 'lock': tone(o, 1200, 900, 0.05, 0.08, 'square'); tone(o, 160, 70, 0.25, 0.25, 'sine', t + 0.06); hiss(o, 'highpass', 4000, 0.6, 0.08, 0.06, t + 0.06); break;
    case 'ice': [2637, 3136, 3951, 3520].forEach((f, i) => tone(o, f, f, 0.25, 0.03, 'sine', t + i * 0.07)); break;
    case 'fire': hiss(o, 'lowpass', 1200, 0.7, 0.5, 0.12, t, 0.15); for (let i = 0; i < 6; i++) hiss(o, 'bandpass', 2500 + Math.random() * 1500, 2, 0.02, 0.06, t + 0.1 + i * 0.06 + Math.random() * 0.03); break;
    case 'crack': hiss(o, 'highpass', 2500, 0.8, 0.06, 0.2); tone(o, 220, 55, 0.35, 0.2, 'sine', t + 0.03); tone(o, 600, 150, 0.4, 0.04, 'triangle', t + 0.05); break;
    case 'zip': hiss(o, 'bandpass', 1500, 2, 0.12, 0.12, t, 0.01); tone(o, 500, 1800, 0.12, 0.04, 'triangle'); break;
    case 'thud': tone(o, 140, 50, 0.22, 0.28, 'sine'); hiss(o, 'lowpass', 700, 0.7, 0.1, 0.08); break;
  }
}
