// Highlight recognition: what just happened that anyone watching would remember - read only from what
// physically happened (the world's events and the bodies themselves), never from anyone's intent, and
// never changing any of it (flashy handoff 25/26: recognition is separate from generation; presentation
// never alters physics; impressiveness needs success; most plays are ordinary).
//   rejection / block   a shot or dunk sent back (by impulse; a dunk stuffed, a chase-down, a smaller
//                        blocker are worth more)
//   ankles              a defender's committed body gave way to a change of direction by the ball
//                        handler (a fall, or a big stagger) - from contact/commit.js, nothing scripted
//   poster              a dunk finished over / through a defender who was in the air or in the body
//   and one             a make through a foul on the shooter
//   tough               a make against heavy / smothered coverage
//   picked              a strip or poke that the defender then took for himself
//   answered            a make by the one who was just embarrassed, on the one who did it
//   heating up          three in a row
// Each gets a score (how big: physics first, then context - game point, novelty, size mismatch) and
// feeds: the crowd (in proportion), the athletes' moods (game/mood.js: choices only), a gesture now and
// then (gesture.js, by personality), the HUD's call-out, and a log for tests.
import { moodOf } from './mood.js';
import { startGesture } from '../gesture.js';
import { mulberry32 } from '../ai/rng.js';
import { CALLOUTS, TIER, LinePicker, fill } from './callouts.js';
import { Situations } from './situations.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
// ordinary misses and small turnovers: a word over the head, never the banner (airball, a missed dunk, brick
// city keep theirs)
const QUIET = new Set(['inAndOut', 'brick', 'backIron', 'glassMiss', 'openMiss', 'layupMiss', 'heatCheckMiss', 'releaseEarly', 'releaseLate', 'deadLegs', 'coolOff', 'fumble', 'noCount', 'oob']);
// (the moments' names in the log; what the call-out SAYS comes from game/callouts.js)
const LABEL = { rejection: 'REJECTED', block: 'BLOCKED', ankles: 'ANKLES', stagger: 'SHOOK HIM', poster: 'POSTERIZED', andOne: 'AND ONE', tough: 'TOUGH BUCKET', picked: 'PICKED HIS POCKET', answered: 'ANSWERED', heating: 'HEATING UP', chase: 'CHASE-DOWN' };

export class Highlights {
  constructor() { this.reset(); }
  reset() {
    this.log = []; this.label = null; this.kinds = {}; this.t = 0; this.rng = mulberry32(1913);
    this.shotFoul = new Map();      // shooter -> time of a foul on them during their shot
    this.lastContact = new Map();   // athlete -> { t, other, grade }
    this.commitSeen = new Map();    // athlete -> commit hits already looked at
    this.balSeen = new Map();       // athlete -> last balance state
    this.strip = null;              // { by, t } a strip / poke waiting to see who gets the ball
    // the call-outs (presentation only: game/situations.js recognises, game/callouts.js has the words)
    this.sit = new Situations();
    this.picker = new LinePicker(mulberry32(4242));
    this.cands = [];                // this frame's candidates: one banner wins, the rest become chips
    this.tags = [];                 // small words over an athlete's head
    this.calls = [];                // everything shown (tests)
    this.seen = {};                 // how often each situation has been shown (novelty)
    this.shownAt = {};              // when each situation was last shown, per side (no repeats on screen)
    this.chainBy = { side: null, n: 0, t: -9 };
    this.nid = 0;
  }

  // events: this frame's world events; fx: { crowdEvent, sfx } (presentation only)
  update(world, events, dt, fx = {}) {
    this.t += dt;
    const m = world.match, ath = m?.players || world.athletes;
    for (const a of world.athletes) moodOf(a).update(dt);
    if (!m || m.phase === 'over' && !events.length) { this.tickLabel(dt); return; }
    this.env = fx.env?.() || {};
    const other = (p) => ath.find((q) => q !== p) || null;
    for (const e of events) {
      if (m.involves && !m.involves(e)) continue;
      if (e.k === 'contact') { for (const [p, q] of [[e.a, e.b], [e.b, e.a]]) this.lastContact.set(p, { t: this.t, other: q, grade: e.grade, airborne: e.airborne }); }
      else if (e.k === 'foul') {
        if (e.victim && e.shooting) this.shotFoul.set(e.victim, this.t);
        if (e.victim && e.severity && e.severity !== 'light') moodOf(e.victim).feel('fouledHard', 1, this.t);
      } else if (e.k === 'touch' && e.by && e.b) {
        const kind = e.kind;
        if (kind === 'block') this.block(e, other, fx);
        else if ((kind === 'strip' || kind === 'poke') && e.holder !== e.by) this.strip = { by: e.by, from: e.holder || e.b.by || other(e.by), t: this.t };
      } else if (e.k === 'catch' && this.strip && this.t - this.strip.t < 2) {
        if (e.p === this.strip.by && this.strip.from) this.emit('picked', e.p, this.strip.from, 0.55, fx);
        if (this.strip.from && e.p !== this.strip.from) moodOf(this.strip.from).feel('lostBall', 1, this.t);
        this.strip = null;
      } else if (e.k === 'possession' && e.why === 'defensive rebound') moodOf(e.off).feel('stop', 1, this.t);
      else if (e.k === 'judged' && e.by && !e.rec?.test) this.judged(e, other, fx);
    }
    // play is live and it's coming to me: whatever I was showing, I'm playing again
    const live = m.phase === 'live' || m.phase === 'shot' || m.phase === 'rebound' || m.phase === 'loose' || m.phase === 'clear';
    if (live) for (const a of ath) if (a.gesture && a.gesture.t > 0.5) {
      const bp = ath.find((q) => q.ball)?.pos || world.balls[0];
      if (bp && Math.hypot(bp.x - a.pos.x, bp.y - a.pos.y) < 12) a.gesture = null;
    }
    // the bodies: a defender's committed weight giving way to the ball handler's change of direction
    for (const p of ath) {
      const q = other(p); if (!q) continue;
      const hits = p.commit?.hits || 0, seen = this.commitSeen.get(p) ?? hits;
      const state = p.bal?.state || 'ok', was = this.balSeen.get(p) || 'ok';
      this.commitSeen.set(p, hits); this.balSeen.set(p, state);
      const handler = q.ball && Math.hypot(q.pos.x - p.pos.x, q.pos.y - p.pos.y) < 9 && !p.ball;
      if (!handler) continue;
      const recent = p.commit && p.time - (p.commit.hitT ?? -9) < 0.9;
      // (a fall right after a committed reversal - not a collision, not a trip over a bench)
      const bumped = this.lastContact.get(p), contact = bumped && this.t - bumped.t < 0.5 && bumped.grade !== 'light';
      if (state === 'fall' && was !== 'fall' && recent && !contact) this.emit('ankles', q, p, 1.25, fx);
      else if (hits > seen && (p.commit.last || 0) > 0.42 && state === 'ok') this.emit('stagger', q, p, 0.45 + clamp(p.commit.last - 0.42, 0, 0.5), fx);
    }
    // everything else people would shout about (presentation only), then what shows this frame
    this.sit.frame(world, events, dt, this, this.env);
    this.flush();
    this.tickLabel(dt);
  }
  tickLabel(dt) {
    if (this.label) { this.label.t += dt; if (this.label.t > this.label.dur) this.label = null; }
    for (const g of this.tags) g.t += dt;
    // (novelty fades: a move nobody has seen for a minute or two is worth a banner again)
    const k = Math.pow(0.5, dt / 75); for (const key in this.seen) this.seen[key] *= k;
    if (this.tags.length) this.tags = this.tags.filter((g) => g.t < g.dur);
  }

  // ---------------------------------------------------------------- call-outs
  // a situation happened: a candidate for this frame (how big: the library's pri, less for the tenth time)
  call(key, by, on, ctx = {}) {
    const C = CALLOUTS[key]; if (!C || !by) return;
    const n = this.seen[key] || 0;
    let eff = C.pri * Math.max(0.62, 1 - 0.06 * n);
    if (ctx.boost) eff += ctx.boost;
    this.cands.push({ key, C, by, on, ctx, eff });
  }
  // a line that isn't a play (the rules switch): shown as it is
  say(text, sub = '', { style = 'pop', sting = 'tick', by = 'you', dur = 1.8 } = {}) {
    this.label = { id: ++this.nid, key: 'say', text, sub, style, sting, side: by, who: null, chips: [], tier: 'big', eff: 50, chain: 0, t: 0, dur };
  }
  ctxFor(c) {
    const by = c.by, on = c.on;
    return { by: by.isPlayer ? 'you' : 'the AI', on: on ? (on.isPlayer ? 'you' : 'the AI') : 'them', byS: by.isPlayer ? 'your' : "the AI's", onS: on ? (on.isPlayer ? 'your' : "the AI's") : 'their', ...c.ctx };
  }
  // one banner per moment: the biggest; the others ride along as chips; small things are tags
  flush() {
    if (!this.cands.length) return;
    const byKey = new Map();
    for (const c of this.cands) { const o = byKey.get(c.key); if (!o || o.eff < c.eff) byKey.set(c.key, c); }
    const list = [...byKey.values()].sort((a, b) => b.eff - a.eff);
    this.cands = [];
    this.onCalls?.(list);                    // (the talk director hears every situation: src/talk/director.js)
    const top = list[0], tier = top.C.tier === 'tag' ? 'tag' : TIER(top.eff);
    const ctx = this.ctxFor(top);
    const chips = [];
    for (const c of list.slice(1)) {
      if (c.by !== top.by && c.C.tier === 'tag') continue;
      const txt = fill(c.C.chip, this.ctxFor(c));
      if (!chips.includes(txt) && chips.length < 4) chips.push(txt);
    }
    for (const c of list) this.seen[c.key] = (this.seen[c.key] || 0) + 1;
    const text = top.C.fixed ? top.C.lines[clamp(top.ctx.lineIdx ?? 0, 0, top.C.lines.length - 1)] : fill(this.picker.pick(top.key), ctx);
    const side = top.by.isPlayer ? 'you' : 'ai';
    const log = { t: +this.t.toFixed(1), key: top.key, text, by: side, tier, chips: chips.slice() };
    this.calls.push(log); if (this.calls.length > 300) this.calls.shift();
    // (calmer on screen - what's logged above is unchanged: the same call on the same player again within
    // 12 s isn't shown at all (the third missed putback); an ordinary miss is a small word over the shooter,
    // not the banner (an airball, a missed dunk, brick city still are); and a smaller moment right after a
    // bigger banner is a word over the head, not a new banner)
    const rep = `${top.key}:${side}`;
    if (this.t - (this.shownAt[rep] ?? -99) < 12) return;
    this.shownAt[rep] = this.t;
    const quiet = QUIET.has(top.key) || (!this.label && tier !== 'mega' && this.lastBig && this.t - this.lastBig.t < 2.5 && this.lastBig.eff > top.eff && top.by === this.lastBig.by);
    if (tier === 'tag' || quiet) {
      const at = top.C.at === 'on' && top.on ? top.on : top.by;
      this.tags.push({ id: ++this.nid, key: top.key, text, style: top.C.style, sting: top.C.sting, side, who: at, t: 0, dur: 1.25 });
      if (this.tags.length > 5) this.tags.shift();
      return;
    }
    // a bigger moment already on screen: this one joins it as a chip
    const L = this.label;
    if (L && L.t < 0.9 && L.eff > top.eff) {
      for (const c of [fill(top.C.chip, ctx), ...chips]) if (!L.chips.includes(c) && L.chips.length < 5) L.chips.push(c);
      L.rev = (L.rev || 0) + 1;
      return;
    }
    const sub = this.picker.pick(top.key, 'subs');
    // the combo counter: one player stringing good moments together (a miss or a turnover ends it)
    const ch = this.chainBy;
    if (top.C.neg) { if (ch.side === side) ch.n = 0; }
    else { if (ch.side === side && ch.n > 0 && this.t - ch.t < 8) ch.n++; else { ch.side = side; ch.n = 1; } ch.t = this.t; }
    const dur = top.C.style === 'confetti' ? 4.2 : tier === 'mega' ? 2.5 : 1.8;
    this.lastBig = { t: this.t, eff: top.eff, by: top.by };
    this.label = { id: ++this.nid, key: top.key, text, sub: sub ? fill(sub, ctx) : ctx.by, style: top.C.style, sting: top.C.sting, side, who: top.by, on: top.on, chips, tier, eff: top.eff, chain: top.C.neg ? 0 : ch.n, t: 0, dur };
  }
  badges(p) { return this.sit.badges(p); }

  block(e, other, fx) {
    const b = e.b, shooter = b.shot?.by || e.holder || other(e.by);
    if (!shooter || shooter === e.by) return;
    const dunk = e.holder?.move?.plan?.family === 'dunk' || b.shot?.dunk;
    const chase = shooter && e.by.vel && shooter.vel && Math.hypot(e.by.vel.x, e.by.vel.y) > 8 && (e.by.vel.x * shooter.vel.x + e.by.vel.y * shooter.vel.y) > 0.6 * Math.hypot(e.by.vel.x, e.by.vel.y) * Math.max(1, Math.hypot(shooter.vel.x, shooter.vel.y));
    const smaller = clamp((shooter.d.H - e.by.d.H) / 0.5, 0, 0.6);
    const s = 0.35 + 0.55 * clamp((e.dv || 0) / 26, 0, 1.2) + (dunk ? 0.5 : 0) + (chase ? 0.3 : 0) + 0.25 * smaller;
    moodOf(e.by).feel('stop', 1, this.t);
    if (s < 0.55) return;                                           // (a fingertip: a stop, not a moment)
    this.emit(chase && s > 0.8 ? 'chase' : s > 0.85 ? 'rejection' : 'block', e.by, shooter, s, fx);
    this.sit.note('block', e.by, shooter, this.t, { b });
    if (dunk) this.call('stuffed', e.by, shooter, {});
    if (smaller > 0.2) this.call('smallBlock', e.by, shooter, {});
  }

  judged(e, other, fx) {
    const by = e.by, on = other(by), rec = e.rec, mb = moodOf(by);
    const P = by.d.persona || {}, ex = P.expressive ?? 0.35, ego = P.ego ?? 0;
    if (!e.made) { mb.feel('miss', 1, this.t); if (this.rng() < 0.3 * ex * (0.4 + mb.frustration * 2)) startGesture(by, mb.frustration > 0.3 ? (this.rng() < 0.5 ? 'head' : 'hips') : 'clap', { delay: 0.4 }); return; }
    const tough = rec.coverage?.cat === 'heavy' || rec.coverage?.cat === 'smothered';
    const wow = rec.wow ?? 0;
    const tag = mb.feel('make', tough ? 1 : 0.4 + 0.3 * wow, this.t);
    if (on) moodOf(on).feel('scoredOn', 1, this.t);
    const fouled = this.t - (this.shotFoul.get(by) ?? -9) < 2.2;
    // the dunk over somebody: the defender in the air or in the body at the finish
    let poster = false;
    if (rec.cat === 'dunk' && on) {
      const c = this.lastContact.get(by), near = Math.hypot(on.pos.x - by.pos.x, on.pos.y - by.pos.y) < 4.5;
      poster = near && (!on.grounded || (on.z || 0) > 0.3 || (c && c.other === on && this.t - c.t < 0.8 && c.grade !== 'light'));
    }
    const three = rec.pts === 3;
    if (poster) { this.emit('poster', by, on, 1.1 + 0.3 * wow + (fouled ? 0.2 : 0), fx); if (fouled) this.call('posterAndOne', by, on, {}); }
    else if (fouled) this.emit('andOne', by, on, 0.75 + (tough ? 0.2 : 0), fx);
    else if (tag === 'answered') this.emit('answered', by, on, 0.6, fx);
    else if (tough) this.emit('tough', by, on, 0.55 + (rec.coverage.cat === 'smothered' ? 0.2 : 0) + (three ? 0.15 : 0), fx);
    else if (mb.makes === 3) this.emit('heating', by, on, 0.45, fx);
    // an ordinary make: a showman shows it (a stare, a shrug, a point), an expressive one pumps a fist, a
    // stoic one just jogs back
    else if (this.rng() < (0.15 + 0.5 * Math.max(0, ego)) * ex * (0.6 + mb.excitement + mb.pride)) startGesture(by, ego > 0.4 ? ['stare', 'shrug', 'point'][Math.floor(this.rng() * 3)] : this.rng() < 0.5 ? 'fist' : 'clap', { at: on?.pos ? { x: on.pos.x, y: on.pos.y } : null, delay: 0.3 });
  }

  // a highlight: score in context, log it, tell the crowd, the moods, maybe a gesture, the HUD
  emit(kind, by, on, s, fx) {
    const m = by.world?.match || null;
    const n = (this.kinds[kind] = (this.kinds[kind] || 0) + 1);
    let score = s / (1 + 0.2 * (n - 1));                                    // (the fifth one is less of a moment)
    const sc = fx.score?.();
    if (sc && Math.max(sc.a, sc.b) >= sc.to - 1) score *= 1.2;            // game point
    score = +score.toFixed(2);
    const rec = { t: +this.t.toFixed(1), kind, label: LABEL[kind] || kind, by: by.isPlayer ? 'you' : 'ai', on: on ? (on.isPlayer ? 'you' : 'ai') : '-', score };
    this.log.push(rec); if (this.log.length > 80) this.log.shift();
    moodOf(by).feel('highlightFor', Math.min(1.2, score), this.t);
    if (on) moodOf(on).feel('highlightOn', Math.min(1.2, score), this.t);
    this.sit.note(kind, by, on, this.t);
    this.call(kind, by, on, { boost: score > 1.1 ? 8 : 0, move: this.sit.moveName(by), n: moodOf(by).makes });
    fx.crowdEvent?.(score > 0.9 ? 'dunk' : 'combo', score > 0.9 ? 0.6 + score * 0.5 : 1, by.pos);
    this.react(kind, by, on, score);
    return rec;
  }

  // body language after a moment (personality decides who shows what; the human's athlete too, but
  // only ever on the arms and head, and gone the moment they do anything - gesture.js)
  react(kind, by, on, score) {
    const P = by.d.persona || {}, ex = P.expressive ?? 0.35, ego = P.ego ?? 0;
    const pShow = clamp(ex * 0.9 + Math.max(0, ego) * 0.4, 0, 1) * clamp(score, 0.3, 1.2) * (by.isPlayer ? 0.6 : 1);
    if (this.rng() < pShow) {
      const big = score > 0.9;
      const pick = ego > 0.4 ? (big ? (this.rng() < 0.5 ? 'point' : 'stare') : 'shrug') : big ? (this.rng() < 0.5 ? 'flex' : 'roar') : 'fist';
      startGesture(by, kind === 'ankles' && ego > 0.2 ? 'stare' : pick, { at: on?.pos ? { x: on.pos.x, y: on.pos.y } : null, delay: kind === 'ankles' || kind === 'stagger' ? 0.15 : 0.35 });
    }
    if (on) {
      const Q = on.d.persona || {}, mo = moodOf(on);
      const pDown = clamp((Q.expressive ?? 0.35) * (0.4 + mo.embarrassment + mo.frustration), 0, 0.9) * (on.isPlayer ? 0.5 : 1);
      if (this.rng() < pDown) startGesture(on, mo.frustration > 0.35 ? 'hips' : score > 0.9 ? 'head' : 'down', { delay: 0.6 });
    }
  }
}
