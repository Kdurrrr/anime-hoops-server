// JACKPOT sounds (directive s.11 "Jackpot"; brief s.4): a casino floor in a park - dice rattling in a cup, slot reels
// ticking and clunking to a stop, coins chiming and showering, cards flicked and snapped, chips clacking; the win is a
// bright bell fanfare, the bust a falling "wah". All synthesized here from fx/sfx.js helpers (original sounds only).
// Every ability and every outcome has its own voice. Presentation only: nothing here is read by the sim.
import { defineSfx } from '../../fx/index.js';

let done = false;
export function installSfx() {
  if (done) return;
  done = true;
  // ---------------------------------------------------------------- the slot machine
  // one reel tick (the reels spinning: many of these, faster then slower)
  defineSfx('jackpot.tick', (s) => { s.osc('square', 1500, 1100, 0.018, { gain: 0.09, lp: 5000 }); s.noise(0.012, { type: 'highpass', f0: 5200, gain: 0.12, attack: 0.0005 }); return 0.03; });
  // a reel landing: a mechanical clunk with a little bell on it
  defineSfx('jackpot.stop', (s) => {
    s.osc('sine', 180, 70, 0.08, { gain: 0.35 });
    s.noise(0.04, { type: 'bandpass', f0: 1400, f1: 500, q: 2, gain: 0.3 });
    s.metal(640, 0.07, { gain: 0.05 });
    s.bell(1568, 0.25, { gain: 0.05, at: 0.02, index: 1.2 });
    return 0.28;
  });
  // the lever: a ratchet down and a spring back
  defineSfx('jackpot.lever', (s) => {
    for (let i = 0; i < 6; i++) s.noise(0.008, { type: 'bandpass', f0: 2600 - i * 180, q: 4, gain: 0.25, at: i * 0.022, attack: 0.0006 });
    s.osc('triangle', 220, 520, 0.12, { gain: 0.06, at: 0.14 });
    s.osc('sine', 110, 60, 0.06, { gain: 0.25, at: 0.13 });
    return 0.28;
  });
  // the win: a rising bell fanfare over a coin shower
  defineSfx('jackpot.win', (s) => {
    s.arp([1047, 1319, 1568, 2093], 0.075, { type: 'square', gain: 0.07, lp: 6000 });
    s.bell(2093, 1.0, { gain: 0.12, at: 0.3, index: 2 });
    s.bell(2637, 0.9, { gain: 0.08, at: 0.36, index: 1.6 });
    s.bell(3136, 0.8, { gain: 0.06, at: 0.42, index: 1.4 });
    for (let i = 0; i < 14; i++) s.bell(2400 + (i % 5) * 260, 0.18, { gain: 0.035, at: 0.32 + i * 0.045, index: 1 });
    return 1.3;
  });
  // the bust: a falling square "wah wah" and a dull thud
  defineSfx('jackpot.lose', (s) => {
    s.osc('square', 392, 370, 0.22, { gain: 0.07, lp: 1800 });
    s.osc('square', 349, 330, 0.22, { gain: 0.07, at: 0.24, lp: 1600 });
    s.osc('square', 311, 196, 0.55, { gain: 0.07, at: 0.48, lp: 1200 });
    s.osc('sine', 90, 45, 0.25, { gain: 0.3, at: 0.5 });
    return 1.05;
  });
  // ---------------------------------------------------------------- dice, coins, cards, chips
  // dice rattled in a cup and thrown: many small knocks, then two bounces
  defineSfx('jackpot.rattle', (s) => {
    for (let i = 0; i < 10; i++) s.noise(0.01, { type: 'bandpass', f0: 1800 + Math.random() * 1600, q: 5, gain: 0.22, at: i * 0.026 + Math.random() * 0.01, attack: 0.0005 });
    s.osc('triangle', 900, 700, 0.03, { gain: 0.06, at: 0.3 });
    s.noise(0.015, { type: 'bandpass', f0: 2200, q: 4, gain: 0.25, at: 0.3 });
    s.noise(0.012, { type: 'bandpass', f0: 2500, q: 4, gain: 0.18, at: 0.4 });
    return 0.48;
  });
  // one coin
  defineSfx('jackpot.coin', (s) => { s.osc('square', 1976, 1976, 0.05, { gain: 0.07, lp: 7000 }); s.osc('square', 2637, 2637, 0.22, { gain: 0.07, at: 0.05, lp: 7000 }); return 0.28; });
  // a shower of coins
  defineSfx('jackpot.coins', (s) => { for (let i = 0; i < 10; i++) s.bell(2200 + ((i * 7) % 9) * 140, 0.16, { gain: 0.04, at: i * 0.035, index: 1.1 }); s.noise(0.3, { type: 'highpass', f0: 7000, gain: 0.04 }); return 0.5; });
  // a card flicked
  defineSfx('jackpot.card', (s) => { s.noise(0.03, { type: 'bandpass', f0: 3400, f1: 1800, q: 2.2, gain: 0.4 }); s.osc('triangle', 900, 500, 0.02, { gain: 0.05 }); return 0.05; });
  // the card seal snapping onto the Lucky Pass, then the throw
  defineSfx('jackpot.seal', (s) => {
    s.noise(0.02, { type: 'bandpass', f0: 3000, q: 3, gain: 0.4, attack: 0.0005 });
    s.bell(1760, 0.2, { gain: 0.06, at: 0.01, index: 1.5 });
    s.sweep(1200, 5200, 0.14, { gain: 0.25, at: 0.05, q: 2 });
    return 0.22;
  });
  // chips clacking (the Bounce's stun, the ankle break)
  defineSfx('jackpot.chips', (s) => { for (let i = 0; i < 5; i++) s.noise(0.012, { type: 'bandpass', f0: 2900 - i * 120, q: 6, gain: 0.28, at: i * 0.04, attack: 0.0006 }); s.osc('sine', 140, 70, 0.08, { gain: 0.2 }); return 0.25; });
  // a pass picked off by an Intercept: the seal shatters
  defineSfx('jackpot.shatter', (s) => { s.noise(0.18, { type: 'highpass', f0: 3800, gain: 0.35, attack: 0.001 }); for (let i = 0; i < 6; i++) s.bell(2800 + i * 330, 0.12, { gain: 0.03, at: 0.01 + i * 0.02, index: 3 }); s.osc('square', 600, 180, 0.2, { gain: 0.04, lp: 1500 }); return 0.3; });
  // ---------------------------------------------------------------- the abilities
  // Lucky Bounce: a springy ball slap on the floor with a coin ring on it
  defineSfx('jackpot.bounce', (s) => { s.osc('sine', 260, 90, 0.09, { gain: 0.4 }); s.noise(0.03, { type: 'lowpass', f0: 1800, gain: 0.25 }); s.bell(1976, 0.3, { gain: 0.06, at: 0.03, index: 1.4 }); return 0.33; });
  // the bypass: a quick swish past him
  defineSfx('jackpot.swish', (s) => { s.sweep(500, 3800, 0.16, { gain: 0.3 }); s.osc('triangle', 1200, 1900, 0.05, { gain: 0.03, at: 0.05 }); return 0.2; });
  // Jackpot Steal: the snatch (a quick grab, a coin flipped)
  defineSfx('jackpot.snatch', (s) => {
    s.noise(0.02, { type: 'highpass', f0: 4200, gain: 0.45, attack: 0.0005 });
    s.osc('sine', 160, 60, 0.08, { gain: 0.35 });
    s.osc('square', 1568, 2093, 0.07, { gain: 0.05, at: 0.03, lp: 6000 });
    s.bell(2637, 0.3, { gain: 0.06, at: 0.08, index: 1.3 });
    return 0.4;
  });
  // a steal that comes up empty: a dull clack and a falling note
  defineSfx('jackpot.whiff', (s) => { s.noise(0.02, { type: 'bandpass', f0: 900, q: 2, gain: 0.25 }); s.osc('triangle', 520, 260, 0.16, { gain: 0.05 }); return 0.2; });
  // Lucky Dash: coins kicked up and a long gust
  defineSfx('jackpot.dash', (s) => { s.noise(0.015, { type: 'highpass', f0: 5000, gain: 0.4, attack: 0.0005 }); s.sweep(700, 4200, 0.35, { gain: 0.3, q: 1.6 }); for (let i = 0; i < 4; i++) s.bell(2300 + i * 200, 0.12, { gain: 0.03, at: 0.05 + i * 0.06, index: 1 }); return 0.42; });
  // Lucky Stun: a dark curse - a low detuned bell and a shimmer
  defineSfx('jackpot.curse', (s) => { s.bell(220, 0.9, { gain: 0.14, index: 4 }); s.bell(233, 0.8, { gain: 0.1, at: 0.02, index: 3 }); s.noise(0.5, { type: 'bandpass', f0: 5200, q: 8, gain: 0.05, at: 0.05 }); s.osc('sawtooth', 110, 82, 0.4, { gain: 0.04, lp: 700 }); return 0.95; });
  // Lucky Shot: a clean "ding" as it leaves, sure as a bell
  defineSfx('jackpot.ding', (s) => { s.bell(2093, 0.7, { gain: 0.14, index: 1.6 }); s.bell(3136, 0.5, { gain: 0.06, at: 0.02, index: 1 }); s.noise(0.02, { type: 'highpass', f0: 6000, gain: 0.2 }); return 0.7; });
  // Lucky Pull: a magnetic hum rising as the ball comes
  defineSfx('jackpot.pull', (s) => { s.osc('sawtooth', 90, 260, 0.6, { gain: 0.05, lp: 900, attack: 0.2 }); s.sweep(400, 2600, 0.6, { gain: 0.18, q: 6 }); s.bell(1319, 0.3, { gain: 0.05, at: 0.55, index: 1.2 }); return 0.85; });
  // a follow-up unlocked: two coins, up
  defineSfx('jackpot.ready', (s) => { s.osc('square', 1319, 1319, 0.06, { gain: 0.06, lp: 7000 }); s.osc('square', 1976, 1976, 0.18, { gain: 0.06, at: 0.06, lp: 7000 }); return 0.26; });
  // the 777 Zone: lever, three bells
  defineSfx('jackpot.zone', (s) => { s.bell(1568, 0.5, { gain: 0.1, index: 2 }); s.bell(1568, 0.5, { gain: 0.1, at: 0.12, index: 2 }); s.bell(2093, 0.8, { gain: 0.12, at: 0.24, index: 2 }); return 1.05; });
  // ALL IN: chips pushed across the felt (a long rumble of clacks) and a low hit
  defineSfx('jackpot.allIn', (s) => {
    for (let i = 0; i < 16; i++) s.noise(0.01, { type: 'bandpass', f0: 2400 + (i % 4) * 220, q: 6, gain: 0.2, at: i * 0.03, attack: 0.0006 });
    s.osc('sine', 120, 40, 0.5, { gain: 0.5, at: 0.5 });
    s.noise(0.25, { type: 'lowpass', f0: 900, gain: 0.25, at: 0.5 });
    s.bell(1047, 1.0, { gain: 0.1, at: 0.52, index: 2 });
    return 1.5;
  });
  // the end of an effect / a refusal: a soft chip drop
  defineSfx('jackpot.fizzle', (s) => { s.noise(0.015, { type: 'bandpass', f0: 1500, q: 3, gain: 0.2 }); s.osc('triangle', 440, 300, 0.12, { gain: 0.04 }); return 0.14; });
}
export const install = installSfx;
