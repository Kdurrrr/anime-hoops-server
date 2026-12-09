// Arrow keys (Layer B): "the ball goes where you point".
// Presses are stored as WORLD (screen) directions; they are only turned into a move at the next
// hand contact, against the athlete's body frame and ball hand at that moment.
//   - two arrows within TUNE.chord form a diagonal
//   - an arrow pressed while another is still held remembers it (hold back + tap side = spin)
//   - a quick back-tap then side-tap also counts as that roll
//   - entries wait for a hand contact, but never longer than TUNE.bufferLife / bufferSeen contacts
import { TUNE } from './tuning.js';

export const ARROWS = { ArrowUp: { x: 0, y: -1 }, ArrowDown: { x: 0, y: 1 }, ArrowLeft: { x: -1, y: 0 }, ArrowRight: { x: 1, y: 0 } };

const norm = (v) => { const l = Math.hypot(v.x, v.y); return l > 1e-6 ? { x: v.x / l, y: v.y / l } : null; };
const sumDir = (codes) => norm(codes.reduce((a, c) => ({ x: a.x + ARROWS[c].x, y: a.y + ARROWS[c].y }), { x: 0, y: 0 }));

// J (the fake key, controls-02): an explicit request too, waiting for the next hand contact like an arrow.
// It carries the WASD direction held at the press and the body's facing then (dribble/brain.js reads it:
// none / forward = hesitation, sideways = shoulder fake, away = step-back dribble). A second J within
// FAKE_ROCK of the first makes it a rocker. Kept apart from the arrow buffer: the shot and dunk code read
// arrow entries (their directions) and never see these.
export const FAKE_ROCK = 0.3;

export class Gestures {
  constructor() {
    this.held = new Map();      // code -> press time
    this.buffer = [];           // pending gestures, oldest first
    this.last = null;           // newest entry (for chords / sequences)
    this.fakes = [];            // pending J presses, oldest first
    this.lastFake = null;
    this.log = [];
  }

  // `codes` = arrows currently down (plus any tapped since the last frame)
  input(codes, t) {
    const now = new Set(codes || []);
    for (const c of [...this.held.keys()]) if (!now.has(c)) this.held.delete(c);
    for (const c of now) {
      if (this.held.has(c) || !ARROWS[c]) continue;
      this.held.set(c, t);
      this.press(c, t);
    }
    // expire
    this.buffer = this.buffer.filter((e) => !e.used && t - e.t <= TUNE.bufferLife && e.seen < TUNE.bufferSeen);
    if (this.fakes.length) this.fakes = this.fakes.filter((e) => !e.used && t - e.t <= TUNE.bufferLife && e.seen < TUNE.bufferSeen);
  }

  // J pressed: `wdir` = the WASD direction held (world, may be zero), `face` = the body's facing at the press
  fake(wdir, face, t) {
    const L = this.lastFake;
    // the second J of a double tap makes the first one a rocker (still waiting, or already started: the brain
    // turns what it started into one)
    if (L && !L.rocker && t - L.t <= FAKE_ROCK) { L.rocker = true; L.t2 = t; return L; }
    const e = { kind: 'fake', keys: ['KeyJ'], wdir: wdir && (wdir.x || wdir.y) ? { x: wdir.x, y: wdir.y } : null, face, t, seen: 0, used: false };
    this.lastFake = e;
    this.fakes.push(e);
    if (this.fakes.length > 3) this.fakes.shift();
    return e;
  }

  press(code, t) {
    const L = this.last;
    // a second key inside the chord window joins the first (diagonal), even if that press was already used
    if (L && t - L.t <= TUNE.chord && !L.keys.includes(code)) {
      const keys = [...L.keys, code], dir = sumDir(keys);
      if (!dir) { L.used = true; L.cancelled = true; return; }            // left + right together: nothing
      L.keys = keys; L.dir = dir;
      if (L.used) L.late = true;                                          // already acted on: don't double up
      return;
    }
    // other arrows still held from before: this press is a roll off of them (spin gesture)
    const others = [...this.held.keys()].filter((c) => c !== code && t - this.held.get(c) > TUNE.chord);
    const anchor = others.length ? sumDir(others) : null;
    // quick sequence: the previous press was very recent and its keys are released
    const prev = L && !anchor && t - L.t <= TUNE.rollSeq && !L.keys.some((k) => this.held.has(k)) ? L.dir : null;
    const e = { keys: [code], dir: { ...ARROWS[code] }, t, anchor, prev, prevEntry: prev ? L : null, seen: 0, used: false };
    this.last = e;
    this.buffer.push(e);
    if (this.buffer.length > 3) this.buffer.shift();
  }

  // is the gesture that started this entry still being held?
  isHeld(e) { return !!e && e.keys.every((k) => this.held.has(k)); }
  heldDir() { return this.held.size ? sumDir([...this.held.keys()]) : null; }
  peek() { return this.buffer.find((e) => !e.used) || null; }
  peekFake() { return this.fakes.find((e) => !e.used) || null; }
  pending() { return this.buffer.some((e) => !e.used) || this.fakes.some((e) => !e.used); }
}
