// The talk director: carries out the expression framework (src/expr, docs/EXPRESSION.md) on the court.
// It hears what happens - every recognised situation (game/situations.js + highlights.js hand it every
// frame's candidates), the moments between plays (the greeting, the check, the ball handed back, holding
// it forever, a ball fetched from far away, waiting around, tired legs, rain, somebody on the floor, the
// handshake), the shot leaving the hand, and the human's Q / E - turns each into a SCENARIO
// (expr/scenarios.js) for the one who did it and the one it happened to, and asks the engine
// (expr/engine.js) whether they express anything and what: an intent, realised as words (the voice's
// lines for this moment - talk/lines - or the intent's own: expr/verbal.js), a gesture, an emoji, a head
// move. Exchanges (expr/exchange.js) give the back-and-forth its continuity and grudges.
//
// Subtle by rule (expr/rules.js): while the ball is live only an emoji / a head move (words wait for the
// dead ball, up to a few seconds, or are dropped); one bubble per athlete; cooldowns; a beat between two
// people talking; nobody is obligated to react. The menu sets full / emojis only / off and the bleep.
// What it changes on the court: nothing directly. A line with an edge aimed at somebody feels like one
// (game/mood.js 'taunted': temper lets it in, composure keeps it out); respect cools them down.
import { mulberry32 } from '../ai/rng.js';
import { moodOf } from '../game/mood.js';
import { startGesture, startMicro, startPosture } from '../gesture.js';
import { voiceMix, toneOf, FAMILIES, dominant, voiceBlend } from './voice.js';
import { LIB, MIAMI, INTERJ } from './lines/index.js';
import { INTENTS } from '../expr/taxonomy.js';
import { SCENARIOS, KEY_TO_SCENARIO, TRIGGER_TO_SCENARIO } from '../expr/scenarios.js';
import { chooseIntent, realize, intentLine, voiceFits, ExprMemory } from '../expr/engine.js';
import { Exchanges } from '../expr/exchange.js';
import { dimsOf, sizeOf } from '../expr/traits.js';
import { RULES } from '../expr/rules.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const LIVE = new Set(['live', 'shot', 'rebound', 'loose', 'clear']);
// the moments' weights for the talk lines (scenario rel lives in expr/scenarios.js; this keeps the line
// triggers' own weights for the tests and docs)
export const REL = {};
for (const s of Object.values(SCENARIOS)) { if (s.talk.doer) REL[s.talk.doer] = Math.max(REL[s.talk.doer] || 0, s.rel); if (s.talk.target) REL[s.talk.target] = Math.max(REL[s.talk.target] || 0, s.rel); }
for (const k of ['qAfterMine', 'qAfterTheirMiss', 'qWinning', 'qLosing', 'qNeutral', 'eRespect', 'eNicePlay', 'giveBackHard', 'giveBackRoll', 'giveBackLob', 'idleBall', 'tired', 'rain', 'selfTalk', 'checkOff', 'checkDef', 'gamePointCheck', 'greet', 'greetBack', 'tauntedBy', 'respectedBy', 'theySaved', 'goaltended', 'offBoard', 'firstBucket']) REL[k] = REL[k] || 0.5;
export const TRIGGERS = Object.keys(REL);
// the line trigger of a scenario role, and the scenario of a line trigger
const Q_TRIG = { qAfterMine: 1, qAfterTheirMiss: 1, qWinning: 1, qLosing: 1, qNeutral: 1 };
const TAUNTY = new Set(['trash', 'hothead', 'joker', 'hype', 'goof', 'young', 'oldhead', 'tryhard', 'wildcard']);
const KIND = new Set(['fair', 'hype', 'joker', 'oldhead', 'stoic', 'young', 'shy', 'tryhard', 'goof', 'clueless']);
// moments that pay off the one who did it / were bad for them (Q after one of these)
const MINE = new Set(['make', 'splash', 'dunk', 'poster', 'tough', 'andOne', 'ankles', 'stagger', 'crossAndScore', 'pumpFakeBite', 'fakeAndScore', 'block', 'chaseDown', 'steal', 'lockdown', 'run', 'leadChange', 'answered']);
const PAIR_MOVES = new Set(['dap', 'fistBump', 'highFive', 'chestBump']);
const BAD = new Set(['airball', 'miss', 'missedDunk', 'coldStreak', 'outOfBounds', 'noCount', 'fumble']);

export class Talk {
  constructor(seed = 777) { this.level = 'full'; this.bleepOn = true; this.reset(seed); }
  reset(seed = 777) {
    this.rng = mulberry32(seed >>> 0 || 1); this.t = 0;
    this.st = new Map();          // athlete -> state (cooldowns, memory, queued words, flags)
    this.out = [];                // what's showing: { id, who, to, trig, scenario, intent, fam, emoji, text, gest, head, t, dur, live }
    this.log = []; this.nid = 0; this.pending = []; this.lastText = -9;
    this.started = false; this.idleT = 0; this.overT = -1; this.deadT = 0;
    this.ex = new Exchanges();
    this.det = { score: null, blowout: 0, crowdT: -99, crowdWas: 0, nightWas: null, fetched: new Set(), rematch: false, lay: false };
  }
  S(p) {
    let s = this.st.get(p);
    if (!s) this.st.set(p, (s = { cool: 0, emoCool: 0, gestCool: 0, manualT: -99, queue: [], flags: {}, tauntN: [], lastMine: null, lastTheirBad: null, mem: new ExprMemory(), waitT: 0, lastGest: null, wasDown: false }));
    return s;
  }
  on(world) { const m = world?.match; return !!m && m.talk !== false && this.level !== 'off'; }
  lead(p, m) { const me = p.isPlayer ? 'human' : 'ai'; return m.score[me] - m.score[me === 'human' ? 'ai' : 'human']; }
  // what the engine needs to know about the moment, from this athlete's side
  ctx(who, to, world, extra = {}) {
    const m = world.match, live = LIVE.has(m.phase);
    const d = to?.pos ? Math.hypot(to.pos.x - who.pos.x, to.pos.y - who.pos.y) : 99;
    const window = m.phase === 'over' ? 'over' : live ? 'live' : m.phase === 'check' ? 'check' : extra.justAfter ? 'justAfter' : 'dead';
    return {
      t: this.t, window, live, league: m.rules?.fouls === 'call', lead: this.lead(who, m), gamePoint: Math.max(m.score.human, m.score.ai) >= m.rules.to - 1,
      ballInHands: !!who.ball, moving: Math.hypot(who.vel.x, who.vel.y) > 6, partnerClose: d < 4.5, dist: d,
      beef: to ? this.ex.beefOf(who, to, this.t) : 0, dims: dimsOf(who), boost: extra.boost || 0,
    };
  }

  // ---------------------------------------------------------------- inputs
  // this frame's recognised situations (Highlights.flush): the doer and the one it happened to may react
  onCalls(list, world) {
    if (!this.on(world)) return;
    const seen = new Set();
    for (const c of list) {
      const sid = KEY_TO_SCENARIO[c.key]; if (!sid) continue;
      const S = SCENARIOS[sid];
      for (const [who, to, role] of [[c.by, c.on, 'doer'], [c.on, c.by, 'target']]) {
        if (!who || seen.has(who) || !Object.keys(S[role]).length) continue;
        seen.add(who);                     // (one reaction per person per moment: the biggest)
        const s = this.S(who);
        if (role === 'doer' && MINE.has(sid)) s.lastMine = { sid, t: this.t };
        if (role === 'doer' && BAD.has(sid) && to) this.S(to).lastTheirBad = { sid, t: this.t };
        if (sid === 'answered' && to) this.ex.settle(who, to, this.t, 0.3);
        // a moment that embarrassed somebody: a grudge for them (fades: expr/exchange.js)
        if (role === 'target' && to && (sid === 'ankles' || sid === 'poster' || sid === 'block' || sid === 'chaseDown' || sid === 'crossAndScore' || sid === 'winSkunk')) this.ex.beefAdd(who, to, 0.5 * S.rel, this.t);
        this.consider(who, to, sid, role, world, { boost: c.eff > 80 ? 0.15 : 0, justAfter: S.window === 'justAfter' });
      }
    }
  }
  // the human's keys: Q taunt / E respect (taking over from the automatic talk for 30 s)
  human(kind, world) {
    const m = world?.match; if (!m || this.level === 'off') return null;
    const p = m.human, q = m.opponent; if (!p || !q) return null;
    const s = this.S(p);
    if (this.t - (s.pressT ?? -9) < 1.1) return null;
    s.pressT = this.t; s.manualT = this.t;
    let trig;
    if (kind === 'respect') trig = this.S(q).lastMine && this.t - this.S(q).lastMine.t < 8 ? 'eNicePlay' : 'eRespect';
    else {
      const lead = this.lead(p, m);
      trig = s.lastMine && this.t - s.lastMine.t < 7 ? 'qAfterMine' : this.S(q).lastTheirBad && this.t - this.S(q).lastTheirBad.t < 7 ? 'qAfterTheirMiss' : lead >= 2 ? 'qWinning' : lead <= -2 ? 'qLosing' : 'qNeutral';
    }
    const sid = kind === 'respect' ? 'humanRespect' : 'humanTaunt';
    return this.say(p, q, trig, world, { scenario: sid, role: 'doer', force: true, families: kind === 'respect' ? KIND : TAUNTY, manual: true });
  }

  // ---------------------------------------------------------------- the frame
  update(world, events, dt, env = {}) {
    this.t += dt;
    for (const u of this.out) u.t += dt;
    this.out = this.out.filter((u) => u.t < u.dur);
    if (!this.on(world)) return;
    const m = world.match, ath = m.players || world.athletes, phase = m.phase, live = LIVE.has(phase);
    const other = (p) => ath.find((q) => q !== p);
    for (const a of ath) { const s = this.S(a); s.cool -= dt; s.emoCool -= dt; s.gestCool -= dt; }
    this.ex.update(this.t);
    // the greeting, the rules talk (after the intro card)
    if (!this.started) {
      this.started = true;
      this.pending.push({ at: this.t + 1.6, who: m.opponent, to: m.human, sid: 'arrive', role: 'doer' }, { at: this.t + 3.2, who: m.human, to: m.opponent, sid: 'arrive', role: 'target' });
      this.pending.push({ at: this.t + 5.2, who: this.rng() < 0.5 ? m.opponent : m.human, to: null, sid: 'rulesTalk', role: 'doer' });
    }
    // events between plays
    for (const e of events) {
      if (m.involves && !m.involves(e)) continue;
      if (e.k === 'possession') {
        if (e.state === 'check' && e.why === 'take it to the top') {
          const off = e.off, def = other(off), gp = Math.max(m.score.human, m.score.ai) >= m.rules.to - 1;
          const sid = gp ? 'gamePointCheck' : 'walkUp';
          const who = this.rng() < 0.5 ? off : def;
          this.pending.push({ at: this.t + 0.8 + this.rng() * 0.8, who, to: other(who), sid, role: who === off ? 'doer' : 'target' });
          // an old grudge comes back at the check
          for (const a of [off, def]) if (this.ex.beefOf(a, other(a), this.t) > RULES.beef.surface && this.rng() < 0.5) this.pending.push({ at: this.t + 2 + this.rng(), who: a, to: other(a), sid: 'beef', role: 'doer' });
          this.idleT = 0;
        }
      } else if (e.k === 'free' && e.why === 'pass' && e.by && (phase === 'dead' || phase === 'check')) {
        const st = e.b?.passStyle;
        if (st === 'slam' || st === 'bat') { this.consider(e.by, other(e.by), 'ballSlam', 'doer', world, { boost: 0.4 }); this.consider(other(e.by), e.by, 'ballSlam', 'target', world, { boost: 0.2 }); }
        if (st === 'hard' || st === 'roll' || st === 'lob') this.say(e.by, other(e.by), st === 'hard' ? 'giveBackHard' : st === 'roll' ? 'giveBackRoll' : 'giveBackLob', world, { scenario: 'checkPass', role: 'doer', intent: st === 'hard' ? 'dismiss' : st === 'roll' ? 'dismiss' : 'tease', chance: 0.6 });
      } else if (e.k === 'free' && e.why === 'shot' && e.by) {
        // the shot leaves the hand: the shooter may already know (a head move), the defender turns to look
        const C = this.ctx(e.by, other(e.by), world);
        if (C.dims.confidence > 0.6 && this.rng() < 0.3 * C.dims.showmanship) this.express(e.by, other(e.by), 'release', 'doer', world, { only: { cool: 1 } });
      }
    }
    this.detect(world, events, dt, env, live);
    // somebody holding it at the top forever
    if (phase === 'check' && m.poss.off?.ball && !m.poss.checkStage) {
      this.idleT += dt;
      if (this.idleT > 6.5 && !this.S(m.poss.off).flags.idleT) { this.S(m.poss.off).flags.idleT = true; this.consider(other(m.poss.off), m.poss.off, 'holdingBall', 'target', world, { boost: 0.3 }); }
    } else { this.idleT = 0; if (m.poss.off) this.S(m.poss.off).flags.idleT = false; }
    // bodies: somebody hits the floor (help them up, or stand over them), gets back up
    for (const a of ath) {
      const s = this.S(a), down = !!a.down || a.bal?.state === 'fall';
      if (down && !s.wasDown) { s.fallN = (s.fallN || 0) + 1; const q = other(a); if (q && !q.down) this.pending.push({ at: this.t + 0.5, who: q, to: a, sid: 'opponentDown', role: 'doer' }); this.pending.push({ at: this.t + 0.7, who: a, to: q, sid: 'opponentDown', role: 'target' }); }
      if (!down && s.wasDown && !live) this.consider(a, other(a), 'gotUp', 'doer', world);
      s.wasDown = down;
    }
    // downtime: tired legs, rain, a ball fetched from far away, waiting around, a wildcard talking to itself
    if (!live && phase !== 'over') {
      this.deadT += dt;
      const ball = world.balls?.[0], far = ball && !ball.heldBy && ath.every((a) => Math.hypot(ball.x - a.pos.x, ball.y - a.pos.y) > 22);
      for (const a of ath) {
        const s = this.S(a), P = a.d.persona || {};
        if (!s.flags.tired && (a.fatigue?.energy ?? 1) < 0.36) { s.flags.tired = true; this.consider(a, null, 'tired', 'doer', world); }
        if (!s.flags.rain && env.raining && this.rng() < dt * 0.05) { s.flags.rain = true; this.consider(a, null, 'rain', 'doer', world); }
        if (far && !s.flags.fetch && this.rng() < dt * 0.3) { s.flags.fetch = true; this.consider(a, other(a), 'fetchBall', 'doer', world); }
        if ((P.erratic || 0) > 0.4 && this.rng() < dt * 0.03 * P.erratic) { moodOf(a).feel('swing', this.rng() < 0.5 ? 1 : -1, this.t); this.consider(a, null, 'selfTalk', 'doer', world, { boost: 0.2 }); }
        // waiting around: fill it now and then (restless people more), mostly with the body, rarely words
        s.waitT += dt;
        if (this.deadT > RULES.idle.after && s.waitT > 2 && this.rng() < dt * RULES.idle.rate * (0.5 + (P.restless ?? 0.3) * 1.5)) { s.waitT = 0; this.express(a, other(a), 'deadWait', 'doer', world, { wordsK: 0.25 }); }
      }
      if (!far) for (const a of ath) this.S(a).flags.fetch = false;
    } else { this.deadT = 0; for (const a of ath) this.S(a).waitT = 0; }
    // the end: a handshake (or not)
    if (phase === 'over' && this.overT < 0) { this.overT = this.t; this.pending.push({ at: this.t + 2.6, who: m.opponent, to: m.human, sid: 'handshake', role: 'doer' }, { at: this.t + 3.6, who: m.human, to: m.opponent, sid: 'handshake', role: 'target' }); }
    // scheduled things, and words that waited for the dead ball
    const due = this.pending.filter((x) => x.at <= this.t); this.pending = this.pending.filter((x) => x.at > this.t);
    for (const x of due) {
      if (x.pair) this.pairReply(x, world);
      else if (x.reply) this.reply(x, world);
      else if (x.sid) this.consider(x.who, x.to, x.sid, x.role, world, { boost: 0.5 });
    }
    if (!live) for (const a of ath) {
      const s = this.S(a);
      s.queue = s.queue.filter((x) => this.t - x.t < RULES.holdWords);
      if (s.queue.length && s.cool <= 0) { const x = s.queue.pop(); s.queue = []; this.say(a, x.to, x.trig, world, { scenario: x.sid, role: x.role, intent: x.intent, fam: x.fam, text: x.text, held: true }); }
    }
  }

  // ---------------------------------------------------------------- the moments nobody calls a play
  // (every one a scenario in expr/scenarios.js; read from the bodies, the ball, the score, the park)
  detect(world, events, dt, env, live) {
    const m = world.match, ath = m.players || world.athletes, D = this.det, other = (p) => ath.find((q) => q !== p);
    const dist = (a, b) => Math.hypot(a.pos.x - b.pos.x, a.pos.y - b.pos.y);
    for (const a of ath) {
      const s = this.S(a), q = other(a); if (!q) continue;
      const F = s.flags;
      // live, with the ball: sizing them up (holding it, still, the defender close) / a hard drive at the rim
      if (live && a.ball && a.grounded && !a.move) {
        const holding = a.dr?.phase === 'gather' && Math.hypot(a.vel.x, a.vel.y) < 2 && dist(a, q) < 8;
        F.holdT = holding ? (F.holdT || 0) + dt : 0;
        if (F.holdT > 1.2 && !F.jab) { F.jab = true; this.express(a, q, 'jabStep', 'doer', world); this.express(q, a, 'jabStep', 'target', world); }
        // a travel: holding it and walking (feet coming down while the ball isn't being dribbled)
        const planted = (a.feet || []).map((ft) => !!ft.planted);
        if (a.dr?.phase === 'gather' && !a.move?.shot) { F.plants = (F.plants || 0) + planted.filter((v, i) => v && !(F.lastPlanted || [])[i]).length; } else F.plants = 0;
        F.lastPlanted = planted;
        if (F.plants >= 4 && !F.travel && Math.hypot(a.vel.x, a.vel.y) > 3) { F.travel = true; this.consider(q, a, 'travel', 'target', world, { boost: 0.4 }); this.consider(a, q, 'travel', 'doer', world); }
        const hp = m.hoop, sp = Math.hypot(a.vel.x, a.vel.y), toward = hp ? ((hp.x - a.pos.x) * a.vel.x + (hp.y - a.pos.y) * a.vel.y) / Math.max(0.1, sp * Math.hypot(hp.x - a.pos.x, hp.y - a.pos.y)) : 0;
        if (hp && sp > 0.75 * (a.d.runSpeed || 13) && toward > 0.8 && Math.hypot(hp.x - a.pos.x, hp.y - a.pos.y) < 22 && !F.drive) { F.drive = true; this.express(a, q, 'drive', 'doer', world); this.express(q, a, 'drive', 'target', world); }
      } else { F.holdT = 0; F.plants = 0; }
      if (!live) { F.jab = false; F.travel = false; F.drive = false; }
      // a dribble move at a defender who didn't go for it
      const hist = a.db?.hist, last = hist?.[hist.length - 1];
      if (live && a.ball && last && last.t !== F.moveT && dist(a, q) < 8) { F.moveT = last.t; F.moveCheck = { t: this.t, hits: q.commit?.hits || 0 }; }
      if (F.moveCheck && this.t - F.moveCheck.t > 0.75) { const held = (q.commit?.hits || 0) === F.moveCheck.hits && !q.down && q.bal?.state === 'ok'; F.moveCheck = null; if (held && live) { this.express(a, q, 'moveAttempt', 'doer', world); this.express(q, a, 'moveAttempt', 'target', world); } }
      // a pump fake the defender didn't bite on
      if (a.move?.name === 'pumpFake' && !F.fake) F.fake = { t: this.t, bit: false };
      if (F.fake) { if (!q.grounded) F.fake.bit = true; if (this.t - F.fake.t > 0.85) { if (!F.fake.bit && live) { this.consider(q, a, 'pumpFakeHeld', 'target', world); this.consider(a, q, 'pumpFakeHeld', 'doer', world); } F.fake = null; } }
      // the walk-away: shot in the air, the shooter already turned for home
      if (F.shotT != null && this.t - F.shotT < 1.6 && !F.walked && m.hoop && world.balls?.some((b) => b.shot && !b.shot.judged && b.shot.by === a)) {
        const hp = m.hoop, away = Math.cos(a.facing) * (hp.x - a.pos.x) + Math.sin(a.facing) * (hp.y - a.pos.y) < 0;
        if (away && this.t - F.shotT > 0.4 && a.grounded) { F.walked = true; this.consider(a, q, 'walkawayShot', 'doer', world, { boost: 0.4 }); if (this.rng() < 0.6) startPosture(a, 'strut', 2.5); }
      }
      // helping up / standing over: they walked over (ai/brain.js) and the other one is still down
      const qn = this.S(q).fallN || 0;
      // (once they've actually arrived - a hand down or a stare is done standing - and for the reason they
      // came: the same persona rule the walk-over uses)
      if (q.down && !a.down && dist(a, q) < 3.4 && Math.hypot(a.vel.x, a.vel.y) < 3 && !live && F.helped !== qn) {
        F.helped = qn; this.S(a).cool = 0; this.S(a).emoCool = 0; this.S(a).gestCool = 0;
        const P = a.d.persona || {}, help = (P.respect ?? 0.6) >= 0.65 && (P.trash ?? 0.15) < 0.5, over = (P.trash ?? 0.15) >= 0.6 && (P.respect ?? 0.6) < 0.45;
        this.consider(a, q, 'opponentDown', 'doer', world, { boost: 0.6, only: help ? { helpUp: 1 } : over ? { rubIn: 1, dominate: 0.6 } : null, must: help || over });
      }
    }
    for (const e of events) if (e.k === 'free' && e.why === 'shot' && e.by && (!m.involves || m.involves(e))) { const F = this.S(e.by).flags; F.shotT = this.t; F.walked = false; }
    // the score: a blowout
    const sc = m.score, lead = sc.human - sc.ai, big = Math.abs(lead);
    if (m.phase !== 'over' && big >= 6 && big >= D.blowout + 2) { D.blowout = big; const leader = lead > 0 ? m.human : m.opponent; this.consider(leader, other(leader), 'blowout', 'doer', world); this.consider(other(leader), leader, 'blowout', 'target', world); }
    if (big < 5) D.blowout = 0;
    // a passer-by bringing the ball back
    for (const b of world.balls || []) {
      const f = b.fetcher;
      if (f && f.fetch && f.fetch.stage !== 'go' && !D.fetched.has(b)) { D.fetched.add(b); for (const a of ath) this.pending.push({ at: this.t + 0.4 + this.rng() * 0.8, who: a, to: null, sid: 'strangerFetch', role: 'doer' }); }
      if (!f) D.fetched.delete(b);
    }
    // the park: the crowd getting loud, the lights coming on
    const hype = env.crowd ?? 0;
    if (hype > 0.9 && D.crowdWas <= 0.9 && this.t - D.crowdT > 25) {
      D.crowdT = this.t;
      const star = ath.slice().sort((x, y) => (this.S(y).lastMine?.t ?? -99) - (this.S(x).lastMine?.t ?? -99))[0];
      if (star) { this.consider(star, other(star), 'crowdLoud', 'doer', world, { boost: 0.3 }); this.consider(other(star), star, 'crowdLoud', 'target', world); }
    }
    D.crowdWas = hype;
    if (env.night != null) { if (D.nightWas != null && D.nightWas < 0.5 && env.night >= 0.5) for (const a of ath) this.pending.push({ at: this.t + 0.5 + this.rng(), who: a, to: null, sid: 'nightLights', role: 'doer' }); D.nightWas = env.night; }
    // how they carry themselves between plays: a strut after something good, a slump after something bad
    if (!live && m.phase !== 'over') for (const a of ath) {
      const s = this.S(a), M = moodOf(a), P = a.d.persona || {};
      if (a.posture || a.gesture || s.flags.postured === this.deadKey) continue;
      if (Math.hypot(a.vel.x, a.vel.y) < 2) continue;
      s.flags.postured = this.deadKey;
      const proud = M.pride + Math.max(0, M.confidence), low = M.embarrassment + M.frustration * 0.6;
      if (proud > 0.35 && this.rng() < proud * (0.4 + 0.5 * Math.max(0, P.ego ?? 0) + 0.3 * (P.expressive ?? 0.35))) startPosture(a, 'strut', 3 + this.rng() * 2);
      else if (low > 0.35 && this.rng() < low * (1.1 - (P.composure ?? 0.6)) * (0.5 + (P.expressive ?? 0.35))) startPosture(a, 'slump', 3 + this.rng() * 2);
    }
    if (live) { for (const a of ath) if (a.posture) a.posture = null; } else if (!this.wasDead) this.deadKey = (this.deadKey || 0) + 1;
    this.wasDead = !live;
    // the end: lying down on the court (a dramatic loser - the real fall and get-up, just slower), and the
    // rematch talk
    if (m.phase === 'over') {
      const tOver = this.t - this.overT;
      if (!D.lay && tOver > 1.2) {
        D.lay = true;
        const loser = m.winner?.() === 'human' ? m.opponent : m.human;
        const P = loser?.d.persona || {}, drama = (P.expressive ?? 0.35) * (0.4 * (P.humor ?? 0.3) + 0.5 * (P.erratic ?? 0) + 0.3 * (P.hype ?? 0.35) + 0.3 * Math.max(0, -(P.serious ?? 0.3)));
        if (loser && !loser.down && !loser.ball && (loser !== m.human || this.t - this.S(loser).manualT > 30) && this.rng() < drama) {
          const back = { x: -Math.cos(loser.facing), y: -Math.sin(loser.facing) };
          loser.fall?.(back); if (loser.bal) loser.bal.downT = 2.6 + this.rng();
          this.log.push({ t: +this.t.toFixed(1), who: loser.isPlayer ? 'you' : 'ai', scenario: 'win', intent: 'dejected', gest: 'lieDown' });
        }
      }
      if (!D.rematch && tOver > 6.5) { D.rematch = true; const loser = m.winner?.() === 'human' ? m.opponent : m.human; this.consider(loser, other(loser), 'rematch', 'doer', world, { boost: 0.5 }); this.pending.push({ at: this.t + 1.6, who: other(loser), to: loser, sid: 'rematch', role: 'target' }); }
    }
  }

  // ---------------------------------------------------------------- deciding
  // does this person react to this scenario at all? (the engine decides: an intent, or nothing)
  consider(who, to, sid, role, world, opt = {}) {
    if (!who || !SCENARIOS[sid]) return null;
    const m = world.match, s = this.S(who);
    // the human's side reacts on its own only while they haven't taken over with Q / E
    if (who === m.human && this.t - s.manualT < 30) return null;
    if (s.cool > 0 && s.emoCool > 0) return null;
    const C = this.ctx(who, to, world, opt);
    const intent = chooseIntent(sid, role, who, C, this.rng, s.mem, opt.only || opt.must ? { only: opt.only || null, force: !!opt.must } : undefined);
    if (!intent) return null;
    const trig = SCENARIOS[sid].talk[role] || null;
    return this.say(who, to, trig, world, { scenario: sid, role, intent, ...opt });
  }
  // a non-verbal reaction only (waiting around, the shot leaving the hand)
  express(who, to, sid, role, world, opt = {}) {
    const m = world.match, s = this.S(who);
    if (who === m.human && this.t - s.manualT < 30) return null;
    if (s.emoCool > 0) return null;
    const C = this.ctx(who, to, world, opt);
    const intent = chooseIntent(sid, role, who, C, this.rng, s.mem, { only: opt.only });
    if (!intent) return null;
    return this.say(who, to, SCENARIOS[sid]?.talk[role] || null, world, { scenario: sid, role, intent, wordsK: opt.wordsK ?? 0, ...opt });
  }
  // pick a voice and a line, realise the intent, and put it on screen
  say(who, to, trig, world, opt = {}) {
    const m = world.match, s = this.S(who), P = who.d.persona || {}, mood = moodOf(who);
    const C = this.ctx(who, to, world, opt);
    const lead = this.lead(who, m), tone = toneOf(lead, mood, m.rules.to);
    // the scenario and the intent (a line trigger alone: its scenario's intents)
    const map = TRIGGER_TO_SCENARIO[trig];
    const sid = opt.scenario || map?.id || null, role = opt.role || map?.role || 'doer';
    let intent = opt.intent;
    if (!intent && sid) intent = chooseIntent(sid, role, who, C, this.rng, s.mem, { force: true });
    // the voice: the person's blend, the voices with lines for this moment, and that fit the intent
    const mix = voiceMix(P, mood, tone, this.rng);
    let fam = opt.fam, entry = null;
    if (!fam && trig) {
      const cands = FAMILIES.filter((f) => LIB[f]?.[trig] && (!opt.families || opt.families.has(f)));
      if (cands.length) {
        let tot = 0; const w = cands.map((f) => { const v = ((mix[f] || 0) + (opt.families ? 0.04 : 0.002)) * (intent && !opt.families ? (voiceFits(f, intent) ? 1 : 0.12) : 1); tot += v; return v; });
        let x = this.rng() * tot; fam = cands[cands.length - 1];
        for (let i = 0; i < cands.length; i++) { x -= w[i]; if (x <= 0) { fam = cands[i]; break; } }
      }
    }
    const set = fam && trig ? LIB[fam]?.[trig] : null;
    if (set) entry = (set[tone] && (this.rng() < 0.75 || !set.any)) ? set[tone] : set.any || set.up || set.down || set.close;
    if (!fam) fam = dominant(voiceBlend(P));
    if (!intent && !entry) return null;
    // realise
    const live = LIVE.has(m.phase);
    const R = realize(intent || 'acknowledge', who, C, this.rng, s.mem, { entry, wantWords: !opt.emojiOnly && this.level !== 'emoji', sizeK: opt.manual ? 1.5 : 1 });
    if (opt.manual) R.words = this.level !== 'emoji';
    if (opt.wordsK != null && R.words && this.rng() > opt.wordsK) R.words = false;
    if (opt.chance != null && this.rng() > opt.chance && !opt.manual) return null;
    let text = null;
    if (R.words || opt.text) {
      // (a voice's lines for a moment say that moment's main things; a side intent - the winner's goodbye - in its own words)
      const main = !intent || !sid || this.primary(sid, role).has(intent);
      text = opt.text || (entry && (opt.fam || opt.families || (main && voiceFits(fam, intent))) ? this.line(fam, trig, tone, entry, P) : intent ? intentLine(intent, fam, this.rng, s.mem, this.t) : null);
      if (text && s.cool > 0 && !opt.force && !opt.manual && !opt.reply && !opt.held) text = null;
      // a sentence waits for the dead ball (the face goes up now)
      if (text && live && !opt.force && !opt.manual) { s.queue.push({ t: this.t, to, trig, sid, role, intent, fam, text }); text = null; }
    }
    let emoji = R.emoji; const gest = s.gestCool > 0 && !opt.manual ? null : R.gesture; const head = R.head;
    if (opt.emojiOnly && !emoji) emoji = entry?.emoji?.[0] || null;
    if (!text && !emoji && !gest && !head) return null;
    if (text && this.t - this.lastText < RULES.turnGap && !opt.force && !opt.reply && !opt.manual) { this.pending.push({ at: this.lastText + RULES.turnGap + 0.2, who, to, sid, role, reply: true, intent, trig }); text = null; if (!emoji && !gest && !head) return null; }
    // on screen (one bubble per person: a new one replaces the old)
    this.out = this.out.filter((u) => u.who !== who);
    const u = { id: ++this.nid, who, to, trig, scenario: sid, intent, fam, tone, emoji, text, gest, head, t: 0, dur: text ? clamp(1.6 + text.length * 0.045, 1.8, 3.6) : 1.2, live };
    this.out.push(u);
    if (text) { this.lastText = this.t; s.cool = RULES.cooldown.words + 2 * (1 - (P.chatty ?? 0.35)); s.mem.mark('l:' + text, this.t); }
    s.emoCool = RULES.cooldown.emote;
    if (emoji) s.mem.mark('e:' + emoji, this.t);
    if (intent) s.mem.mark('i:' + intent, this.t);
    if (gest && !who.ball) { if (who.gesture && who.gesture.kind !== gest) who.gesture = null; if (startGesture(who, gest, { at: to?.pos ? to : null, delay: 0.1 })) { s.gestCool = RULES.cooldown.gesture; s.lastGest = gest; s.mem.mark('g:' + gest, this.t); } }
    if (head) { startMicro(who, head, { at: to || null }); s.mem.mark('h:' + head, this.t); }
    // a two-person move offered: the other one takes it or leaves them hanging (their call)
    if (u.gest && PAIR_MOVES.has(u.gest) && to && Math.hypot(to.pos.x - who.pos.x, to.pos.y - who.pos.y) < 4.6) this.pending.push({ at: this.t + 0.25 + this.rng() * 0.3, pair: u.gest, who: to, to: who });
    this.log.push({ t: +this.t.toFixed(1), who: who.isPlayer ? 'you' : 'ai', trig, scenario: sid, intent, fam, tone, emoji, text, gest, head, live, manual: !!opt.manual });
    if (this.log.length > 400) this.log.shift();
    this.landed(who, to, u, world, opt);
    return u;
  }
  // what it does to the other one: a sting opens / continues an exchange (and they may answer); warmth
  // cools them down
  landed(who, to, u, world, opt) {
    if (!to) return;
    const I = INTENTS[u.intent] || {}, isQ = Q_TRIG[u.trig];
    const edge = opt.manual && isQ ? Math.max(0.5, I.edge || 0.5) : I.aim ? I.edge || 0 : 0;
    const m = world.match;
    if (edge > 0 && (u.text || u.gest)) {
      const ts = this.S(to); ts.tauntN = ts.tauntN.filter((x) => this.t - x < 30); ts.tauntN.push(this.t);
      const fresh = 1 / ts.tauntN.length;                         // (the fifth taunt in half a minute is noise)
      moodOf(to).feel('taunted', edge * fresh * (u.text ? 1 : 0.5), this.t);
      const th = this.ex.thread(who, to, this.t);
      this.ex.record(th, who, u.intent || 'retort', edge, this.t);
      if (!th.closed) this.ex.beefAdd(to, who, 0.25 * edge * fresh, this.t);
      // the answer (or not): the human's side answers on its own only while they leave it to it
      const auto = to !== m.human || this.t - this.S(to).manualT > 30;
      if (auto && this.ex.canReply(th) && (!opt.replyDepth || opt.replyDepth < RULES.exchange.maxDepth)) {
        const [a, b] = RULES.exchange.replyDelay;
        this.pending.push({ at: this.t + a + this.rng() * (b - a), who: to, to: who, sid: 'tauntedBy', role: 'target', reply: true, thread: th, depth: (opt.replyDepth || 0) + 1, theirGest: u.gest });
      }
    } else if (I.kind || u.trig === 'eRespect' || u.trig === 'eNicePlay') {
      moodOf(to).feel('respected', 1, this.t);
      this.ex.settle(to, who, this.t, 0.7);
      const auto = to !== m.human || this.t - this.S(to).manualT > 30;
      if (auto && !opt.replyDepth && (I.kind && u.text) && this.rng() < 0.45 + 0.4 * ((to.d.persona?.respect) ?? 0.6)) this.pending.push({ at: this.t + 0.8 + this.rng() * 0.6, who: to, to: who, sid: 'respected', role: 'target', reply: true, depth: 1 });
    }
  }
  // the other half of a two-person move: dap / fist bump / high five back (respect), a chest bump back (the
  // hype ones, or squaring up); or leave them hanging
  pairReply(x, world) {
    const who = x.who, P = who.d.persona || {}, d = Math.hypot(x.to.pos.x - who.pos.x, x.to.pos.y - who.pos.y);
    if (who.ball || who.down || d > 4.8) return;
    const take = x.pair === 'chestBump' ? 0.15 + 0.5 * (P.hype ?? 0.35) + 0.3 * (P.trash ?? 0.15) : 0.25 + 0.65 * (P.respect ?? 0.6) - 0.2 * Math.max(0, P.ego ?? 0);
    if (this.rng() < take) { who.gesture = null; startGesture(who, x.pair, { at: x.to }); this.log.push({ t: +this.t.toFixed(1), who: who.isPlayer ? 'you' : 'ai', trig: null, scenario: 'pair', intent: 'acknowledge', gest: x.pair }); }
    else if (this.rng() < 0.5) { const u = this.say(who, x.to, null, world, { scenario: 'ignored', role: 'doer', intent: 'dismiss', emojiOnly: true }); void u; }
  }
  // an answer in an exchange: retort, escalate, laugh it off, cool it, ignore it, or mirror it back
  reply(x, world) {
    const who = x.who, to = x.to, th = x.thread;
    const S = SCENARIOS[x.sid];
    let only = null;
    if (x.sid === 'tauntedBy') {
      only = { ...S.target };
      if (th && this.ex.cooling(th)) only = { deescalate: 1, ignore: 1, laughOff: 1, acknowledge: 0.6 };
      if (th) { const heat = th.heat; only.escalate = (only.escalate || 0) * (0.4 + heat); only.deescalate = (only.deescalate || 0) * (0.6 + heat * 0.8); }
      if (!x.theirGest) delete only.mirror;
    }
    const C = this.ctx(who, to, world);
    const intent = x.intent || chooseIntent(x.sid, x.role || 'target', who, C, this.rng, this.S(who).mem, { force: true, only });
    if (!intent) return null;
    if (intent === 'ignore') {
      if (th) this.ex.record(th, who, 'ignore', 0, this.t);
      // being ignored can get to the one who started it
      if (to && this.rng() < 0.35) this.pending.push({ at: this.t + 1.2, who: to, to: who, sid: 'ignored', role: 'doer' });
      return this.rng() < 0.5 ? this.say(who, to, null, world, { scenario: x.sid, role: 'target', intent: 'ignore', emojiOnly: true, reply: true }) : null;
    }
    if (intent === 'mirror' && x.theirGest && !who.ball) {
      // their own celebration, right back at them
      const u = this.say(who, to, null, world, { scenario: x.sid, role: 'target', intent: 'mirror', reply: true, replyDepth: x.depth });
      if (who.gesture?.kind !== x.theirGest) { who.gesture = null; startGesture(who, x.theirGest, { at: to, delay: 0.1 }); }
      if (u) u.gest = x.theirGest;
      this.pending.push({ at: this.t + 1.4, who: to, to: who, sid: 'mirrored', role: 'target' });
      if (th) this.ex.record(th, who, 'mirror', 0.7, this.t);
      return u;
    }
    const trig = intent === 'retort' || intent === 'escalate' ? x.trig || 'tauntedBy' : x.sid === 'respected' ? 'respectedBy' : x.trig || null;
    const u = this.say(who, to, trig, world, { scenario: x.sid, role: x.role || 'target', intent, reply: true, replyDepth: x.depth });
    if (u && th && intent !== 'retort' && intent !== 'escalate') this.ex.record(th, who, intent, 0, this.t);
    return u;
  }
  // a scenario role's main intents (its strongest two, plus the response intents a retort is made of)
  primary(sid, role) {
    const k = sid + ':' + role; if (this._prim?.[k]) return this._prim[k];
    const o = SCENARIOS[sid]?.[role] || {}, top = Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, 2).map(([i]) => i);
    if (sid === 'tauntedBy') top.push('retort', 'escalate');
    return ((this._prim ||= {})[k] = new Set(top));
  }
  // the words: the voice's line for this moment, sometimes in Miami Spanglish (their own line, or a word thrown in)
  line(fam, trig, tone, entry, P) {
    const pick = (a) => a[Math.floor(this.rng() * a.length)];
    let text = pick(entry.lines);
    const sp = P.spanglish || 0;
    if (sp > 0 && this.rng() < sp * 0.45) {
      const mi = MIAMI[trig];
      const pool = mi ? (mi[tone] || mi.any) : null;
      if (pool && this.rng() < 0.6) text = pick(pool);
      else if (this.rng() < 0.6) { const w = pick(INTERJ); text = this.rng() < 0.6 ? `${w.pre} ${text}` : `${text} ${w.post}`; }
    }
    return text;
  }
}
