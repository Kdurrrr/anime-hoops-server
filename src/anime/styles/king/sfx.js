// KING sounds (request 13 s.9; q14 s.21 timbre family: THE COURT - brass, timpani and stamping feet). Every royal
// moment is a brass voice (detuned sawtooth pairs through a low-pass: a horn section), every weight a timpani
// (a pitched membrane that falls a little, a felt mallet), every contact a stamp on hardwood. No bells, no sweeps of
// air on their own: that is the shooters'. All synthesized (fx/sfx.js helpers): original sounds only.
import { defineSfx } from '../../fx/index.js';

// a brass note: two detuned saws through a low-pass (bright = higher cut), a soft attack
const brass = (s, f, dur, o = {}) => { for (const d of [-7, 7]) s.osc('sawtooth', f, o.f1 || f, dur, { gain: (o.gain ?? 0.04) * 0.5, lp: o.lp ?? 1800, attack: o.attack ?? 0.03, at: o.at || 0, detune: d }); };
// a timpani stroke: the membrane (falls a few Hz), its overtone, the felt mallet
const timp = (s, f, dur, o = {}) => { s.osc('sine', f, f * 0.93, dur, { gain: o.gain ?? 0.35, attack: 0.003, at: o.at || 0 }); s.osc('sine', f * 1.5, f * 1.42, dur * 0.5, { gain: (o.gain ?? 0.35) * 0.22, attack: 0.003, at: o.at || 0 }); s.noise(0.04, { type: 'lowpass', f0: 450, gain: (o.gain ?? 0.35) * 0.4, attack: 0.001, at: o.at || 0 }); };
// a stamp on hardwood: the heel, the board
const stamp = (s, o = {}) => { s.osc('sine', 120, 55, 0.13, { gain: o.gain ?? 0.3, attack: 0.002, at: o.at || 0 }); s.noise(0.035, { type: 'bandpass', f0: 1100, q: 1.4, gain: (o.gain ?? 0.3) * 0.5, attack: 0.0008, at: o.at || 0 }); };

export function installSfx() {
  // the look away: a muted horn, one short note falling (the false cue)
  defineSfx('king.look', (s) => { brass(s, 330, 0.14, { f1: 294, gain: 0.04, lp: 1100, attack: 0.02 }); return 0.16; });
  // the pass: a leather snap and a brass stab a fifth up
  defineSfx('king.pass', (s) => { s.noise(0.02, { type: 'bandpass', f0: 1300, q: 2.2, gain: 0.45, attack: 0.0005 }); brass(s, 392, 0.12, { gain: 0.05, lp: 2400, attack: 0.008, at: 0.01 }); return 0.15; });
  // the catch at the receiver: a soft leather slap
  defineSfx('king.catch', (s) => { s.noise(0.018, { type: 'bandpass', f0: 1500, q: 2.5, gain: 0.3, attack: 0.0006 }); return 0.04; });
  // the brace: both feet stamped down
  defineSfx('king.brace', (s) => { stamp(s, { gain: 0.25 }); stamp(s, { gain: 0.2, at: 0.06 }); return 0.2; });
  // the flop contact: a body thump, a timpani under it, a sneaker squeal
  defineSfx('king.contact', (s) => {
    s.noise(0.04, { type: 'lowpass', f0: 600, gain: 0.45, attack: 0.001 });
    timp(s, 82, 0.35, { gain: 0.4 });
    s.osc('square', 2200, 2900, 0.2, { gain: 0.02, lp: 3800, at: 0.05 });
    return 0.36;
  });
  // the fail: a soft fall on the boards and a sagging horn
  defineSfx('king.fail', (s) => { s.noise(0.15, { type: 'lowpass', f0: 400, gain: 0.16 }); brass(s, 220, 0.3, { f1: 185, gain: 0.03, lp: 900 }); return 0.32; });
  // the drive: heavy stamping steps on a timpani pulse
  defineSfx('king.drive', (s) => { stamp(s, { gain: 0.26 }); stamp(s, { gain: 0.22, at: 0.12 }); timp(s, 73.4, 0.3, { gain: 0.22 }); return 0.3; });
  // the toss up: a brass glide up a fourth
  defineSfx('king.toss', (s) => { brass(s, 262, 0.32, { f1: 349, gain: 0.05, lp: 1700 }); s.noise(0.2, { type: 'bandpass', f0: 900, f1: 2200, q: 1.5, gain: 0.04, attack: 0.08 }); return 0.34; });
  // the leap: a two-foot stamp and a timpani
  defineSfx('king.leap', (s) => { stamp(s, { gain: 0.34 }); timp(s, 98, 0.32, { gain: 0.3, at: 0.02 }); return 0.34; });
  // the block: a hand slap, a timpani hit and a brass stab (a royal 'no')
  defineSfx('king.block', (s) => {
    s.noise(0.03, { type: 'bandpass', f0: 1500, q: 2, gain: 0.6, attack: 0.0005 });
    timp(s, 65.4, 0.55, { gain: 0.55 });
    brass(s, 196, 0.35, { gain: 0.06, lp: 2200, attack: 0.006, at: 0.01 }); brass(s, 294, 0.35, { gain: 0.05, lp: 2400, attack: 0.006, at: 0.01 });
    return 0.58;
  });
  // the lock-down: a timpani roll and a low held horn
  defineSfx('king.lock', (s) => { for (let i = 0; i < 6; i++) timp(s, 61.7, 0.1, { gain: 0.06 + i * 0.02, at: i * 0.05 }); brass(s, 110, 0.45, { gain: 0.04, lp: 600, attack: 0.08 }); return 0.5; });
  // the royal swell: a herald (two notes) for the Awakening, the Zone, the made baskets
  defineSfx('king.royal', (s) => {
    brass(s, 392, 0.14, { gain: 0.05, lp: 2200, attack: 0.015 });
    brass(s, 523.3, 0.5, { gain: 0.055, lp: 2400, attack: 0.02, at: 0.16 }); brass(s, 261.6, 0.5, { gain: 0.035, lp: 1400, attack: 0.03, at: 0.16 });
    timp(s, 98, 0.4, { gain: 0.25, at: 0.16 });
    return 0.7;
  });
  // a miss: a dull puff
  defineSfx('king.whiff', (s) => { s.noise(0.12, { type: 'lowpass', f0: 600, gain: 0.06 }); return 0.14; });
}
