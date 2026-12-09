// The Basketball: Zero brain (A9; directive 07 §27, §28; docs/anime/play-ai.md). A controller for AI athletes while the
// play layer is on. It plays B:Z's mind game, not simulation basketball, and it acts ONLY through the abstract presses
// a human has (play.input.press: dribble, shoot hold / tap, pass, steal, jump, requestBall; aim through setAim) plus
// the Styles abilities through the Styles AI (src/anime/ai/index.js urgeAbility). It sees only public state through
// reaction delays (observe.js); it never reads anyone else's charges, cooldowns, keys or meters.
//
//   const ai = createPlayAI(play, { difficulty, styles, seed })      one per play layer (playAI(play) finds it)
//   ai.brainFor(a, { team, slot, pos }) -> PlayBrain                   (teams.js spawn's brainFor; AnimeMatch.start)
//   ai.attach(p, opts) -> PlayBrain                                     p.ctrl = a new brain (world.add keeps p); safe at
//                                                                       any tick (opts.recovery: the safe controller)
//   ai.detach(p) -> { ok, had }                                         the brain stops at once (zero presses, zero intent)
//   ai.adapter() -> { attach, detach, isAI, kindOf }                    for the roster (play.roster.useAI)
//   ai.isAI(p)   ai.kindOf(p) -> 'ai' | 'recovery' | 'human' | 'none'   ai.released (WeakSet)
//   ai.setDifficulty(d, p?)   ai.debug(p)   ai.brains   ai.observer   ai.coach   ai.dispose()
//   brain.read(p, world, dt) -> engine input { dir, sprint, moves: [], arrows: [] }   (World.pollInputs calls it)
//   brain.playBrain === true: play/input.js skips the legacy AIBrain bridge for it
//
// One frame: the coach (team roles: matchups, the on-ball and second defender, loose-ball chasers, the rim protector,
// fast breaks) updates once, then each brain moves every frame and decides on its own cadence (parity ai.think).
// Randomness: one seeded stream per brain (play.rng(p, 'ai.brain')); observation jitter is a seeded hash.
//
// Control authority (directive 09 §9-11, §31; docs/anime/ai-control.md). The AI runs on the server only and acts only
// through play.input (press, setAim, holdFor, release) inside read() - the calls the AI tape records - and the
// engine input read() returns. attach / detach change only the AI's own bookkeeping, never the sim: replicas apply the
// same roster event without running any AI. A brain acts only while it has the authority (brain.authority(): attached,
// still this athlete's brain and controller, no human input source on him). Everything it knows of its team (mates,
// opponents, sizes, matchups, slots) is read live every frame (match.teams through the engine), so a team that grows
// 2 -> 3 mid-match plays a three-man shape from the next frame; the coach re-deals matchups at once when the teams or
// the controllers change.
import { P } from '../../parity/index.js';
import { ACT, INPUT, angDiff, norm, approachSide } from '../../play/contracts.js';
import { rimOf } from '../../play/shoot.js';
import { createObserver } from './observe.js';
import { levelOf } from './difficulty.js';
import { urgeAbility } from '../index.js';
import { register, unregister } from './authority.js';

const AIS = new WeakMap();
const CATCH_HOLD = 2.0;     // (s, adaptation) per possession: how long a handler keeps from shooting into a ready Snatch / Reach
const SPHERE_HOLD = 2.5;    // (s, adaptation) per possession: how long he walks the ball out of a sphere before he gives up on it
// (directive 09 §31, adaptation; docs/anime/ai-control.md)
const SETTLE_MIN = 0.1;     // (s) a brain attached in live play presses nothing for max(this, its reaction time): no burst
const HOG_T = 5;            // (s) holding the ball this long with an open human team-mate: he may get it unasked (L.hog / s)
const HUMAN_ON_BALL = 6;    // (ft) a human defender this near the handler is the on-ball defender: no AI is sent there
const HUMAN_COVER = 15;     // (ft) a human defender covers the free opponent nearest him within this (the AI takes the rest)
const HUMAN_CLOSER = 3;     // (ft) a loose ball a human team-mate is this much nearer than me (and within 15 ft) is his
const LOOSE_GIVE = 1.5;     // (s) ...unless it has been loose this long: then the AI goes anyway (no stuck ball)
const HANDLER_LANE = 6;     // (ft) an AI off the ball keeps out of a human handler's drive lane by this much
const STILL_T = 3;          // (s) a human handler seen standing with the ball this long, no dribble seen: he is pressed...
const STILL_PRESS = 1.5;    // (/s) ...with this many more steal reaches a second (an idle or away person: no stuck ball)
// the recovery controller's level overrides (on top of the match difficulty): no premature steal (stealRush 0, a
// dribble window always respected), no wasted dribble, no Style ability, every call for the ball answered
export const RECOVERY = Object.freeze({ stealRush: 0, protRespect: 1, conserve: 1, abilityEff: 0, reqPass: 1, hog: 0.6 });
export const playAI = (play) => AIS.get(play) || null;
const hyp = Math.hypot;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createPlayAI(play, { difficulty = 'normal', styles = null, seed = 1 } = {}) {
  const old = AIS.get(play); if (old) old.dispose();
  const E = play.engine, world = play.world;
  const observer = createObserver(play);
  const brains = new Map();
  const stats = { presses: {}, refused: {}, urges: 0, wallPasses: 0, decisions: 0, attaches: 0, detaches: 0, answered: 0, unasked: 0, denied: 0, freeReads: 0, redeals: 0 };
  // released: athletes a detach handed back (no AI acts on them until attached again: authority.js aiBarred);
  // denied (stats): presses a brain tried without the authority (always 0 - the guard behind the guard)
  const ai = { play, observer, brains, stats, styles, difficulty, disposed: false, released: new WeakSet() };
  const now = () => play.now();

  // ---------------------------------------------------------------- the coach: team roles, once a frame
  const coach = ai.coach = { frameT: -1, holder: null, lastTeam: null, possT: -Infinity, assign: new Map(), help: new Set(), onBall: new Map(), second: new Map(), chasers: new Set(), rebounders: new Set(), rimProt: new Map(), ball: null, free: false, freeT0: null, shotLive: false, assignT: -Infinity, reachT: new Map(), sig: '' };
  const teamKey = (p) => E.teamOf(p);
  const players = () => E.participants().filter((q) => world.athletes.includes(q));
  // a team-mate this AI doesn't drive: a human seat (an input source on him) or one a detach released. All-AI teams
  // (and scripted test athletes) have none, and every rule below then works exactly as before
  const human = (q) => !!play.input?.isHuman?.(q);
  const passive = (q) => human(q) || ai.released.has(q);
  ai.human = human; ai.passive = passive;
  // the teams' shape and who drives whom: a change re-deals the matchups at once (a join, a leave, a takeover)
  const signature = (ps) => ps.map((q) => `${teamKey(q)}.${q.playTeam?.slot ?? '-'}.${human(q) ? 'h' : ai.released.has(q) ? 'r' : 'a'}`).join('|');
  coach.frame = () => {
    const t = world.time;
    if (t === coach.frameT) return;
    coach.frameT = t;
    observer.frame();
    const ps = players(), holder = play.holder();
    const ball = play.gameBall();
    coach.ball = ball;
    coach.holder = holder && ps.includes(holder) ? holder : null;
    coach.free = !coach.holder && !!ball && !ball.heldBy;
    if (!coach.free) coach.freeT0 = null; else coach.freeT0 ??= t;
    coach.shotLive = coach.free && !!ball?.shot && !ball.shot.judged && ball.shot.play?.onTarget !== false;   // (a wall pass is a loose ball to chase)
    if (coach.holder) {
      const k = teamKey(coach.holder);
      if (k !== coach.lastTeam) { coach.lastTeam = k; coach.possT = t; }
    }
    // teams
    const teams = new Map();
    for (const q of ps) { const k = teamKey(q); if (!teams.has(k)) teams.set(k, []); teams.get(k).push(q); }
    // matchups: by slot when both teams have them, else the nearest free opponent; redone every second, and at once
    // when the teams or their controllers change (directive 09 §11.3, §31). A human defender isn't assigned: he covers
    // the free opponent nearest him (if he is near one) and the AI deals the rest; with more AI defenders than
    // opponents left, the extra one helps (coach.help) instead of crowding a man already covered
    const sig = signature(ps);
    if (t - coach.assignT > 1 || sig !== coach.sig || coach.dirty || [...coach.assign.keys()].some((q) => !ps.includes(q))) {
      if ((sig !== coach.sig && coach.sig) || coach.dirty) ai.stats.redeals++;
      coach.sig = sig; coach.dirty = false;
      coach.assignT = t; coach.assign.clear(); coach.help.clear();
      for (const [k, mine] of teams) {
        const opp = ps.filter((q) => teamKey(q) !== k);
        const free = [...opp];
        const order = [...mine].sort((a, b) => (a.playTeam?.slot ?? 99) - (b.playTeam?.slot ?? 99));
        for (const d of order) {
          if (!human(d)) continue;
          let m = null, bd = HUMAN_COVER;
          for (const q of free) { const qp = observer.teamPos(k, q), dd = hyp(qp.x - d.pos.x, qp.y - d.pos.y); if (dd < bd) { bd = dd; m = q; } }
          if (m) free.splice(free.indexOf(m), 1);
        }
        const uneven = order.some(passive) || mine.length > opp.length;
        for (const d of order) {
          if (passive(d)) continue;
          let m = free.find((q) => q.playTeam && d.playTeam && q.playTeam.slot === d.playTeam.slot);
          // (an opponent hidden from this team is matched where it last saw him: observer.teamPos)
          if (!m) { let bd = Infinity; for (const q of free) { const qp = observer.teamPos(k, q), dd = hyp(qp.x - d.pos.x, qp.y - d.pos.y); if (dd < bd) { bd = dd; m = q; } } }
          if (m) { coach.assign.set(d, m); free.splice(free.indexOf(m), 1); }
          else if (opp.length && uneven) coach.help.add(d);
          else if (opp.length) coach.assign.set(d, opp[0]);
        }
      }
    }
    // on the ball: the holder's man, unless a teammate of his is much nearer; a second defender for a double team
    coach.onBall.clear(); coach.second.clear(); coach.rimProt.clear();
    for (const [k, mine] of teams) {
      const h = coach.holder;
      const attackH = (q) => play.attackHoop(q);
      if (h && teamKey(h) !== k) {
        const dist = (q) => hyp(q.pos.x - h.pos.x, q.pos.y - h.pos.y);
        // (a human defender already on the handler is the on-ball one; the AI's roles go to the AI)
        const hum = mine.filter((q) => human(q) && dist(q) < HUMAN_ON_BALL).sort((a, b) => dist(a) - dist(b))[0] || null;
        const own = mine.filter((q) => !passive(q));
        let on = hum || own.find((d) => coach.assign.get(d) === h) || null;
        const nearest = [...own].sort((a, b) => dist(a) - dist(b));
        if (!hum && (!on || (dist(on) > 12 && nearest[0] && dist(nearest[0]) < dist(on) * 0.6))) on = nearest[0] || null;
        if (on) coach.onBall.set(k, on);
        const sec = nearest.find((q) => q !== on && dist(q) < 11);
        if (sec && mine.length > 1) coach.second.set(k, sec);
        // the rim protector: the defender nearest the rim the handler attacks (not the on-ball one)
        const hoop = attackH(h);
        if (hoop) {
          const c = rimOf(hoop);
          const prot = own.filter((q) => q !== on).sort((a, b) => hyp(a.pos.x - c.x, a.pos.y - c.y) - hyp(b.pos.x - c.x, b.pos.y - c.y))[0];
          if (prot) coach.rimProt.set(k, prot);
        }
      }
    }
    // loose balls: at most ai.chasers per team chase (the nearest); a shot in the air: one rebounder per team
    coach.chasers.clear(); coach.rebounders.clear();
    coach.passF = play.ball?.flight?.() || null;
    // (a free pass - thrown to nobody, directive 09 §14.3 - is a loose ball in the making: chase where it is going)
    const freeF = coach.passF && !coach.passF.to && coach.passF.mode === 'free' ? coach.passF : null;
    if (coach.free && ball && (!coach.passF || freeF)) {
      const n = Math.max(1, Math.round(P('ai.chasers')));
      const at = freeF?.T ? { x: freeF.T.x, y: freeF.T.y } : { x: ball.x + (ball.vx || 0) * 0.3, y: ball.y + (ball.vy || 0) * 0.3 };
      for (const [, mine] of teams) {
        // (a seat the AI released with nobody on it doesn't count: he won't go. A human does - only the AI's own are
        // put in the sets)
        const live = mine.filter((q) => !q.down && !play.actions.is(q, ACT.ANKLE) && (human(q) || !ai.released.has(q)));
        if (coach.shotLive) {
          const hoop = ball.shot.hoop, c = hoop ? rimOf(hoop) : at;
          const r = [...live].sort((a, b) => hyp(a.pos.x - c.x, a.pos.y - c.y) - hyp(b.pos.x - c.x, b.pos.y - c.y))[0];
          if (r && !passive(r)) coach.rebounders.add(r);
        } else {
          const dAt = (q) => hyp(q.pos.x - at.x, q.pos.y - at.y);
          live.sort((a, b) => dAt(a) - dAt(b));
          // (directive 09 §31: don't take a human team-mate's loose ball when he is clearly nearer - unless it has been
          // loose LOOSE_GIVE s: then the AI goes. The passer of a free pass doesn't count: he just threw it)
          const by = freeF?.by || null, give = coach.freeT0 != null && t - coach.freeT0 >= LOOSE_GIVE;
          const hums = live.filter((q) => human(q) && q !== by && dAt(q) < 15);
          for (const q of live.slice(0, n)) {
            if (passive(q) || (!give && hums.some((u) => dAt(u) + HUMAN_CLOSER < dAt(q)))) continue;
            coach.chasers.add(q);
          }
          if (give && !live.some((q) => coach.chasers.has(q) && !passive(q))) { const a = live.find((q) => !passive(q)); if (a) coach.chasers.add(a); }
        }
      }
    }
  };

  // ---------------------------------------------------------------- brains
  // directive 11 (W2): no AI ever plays in a lobby (humans only) - an attach there is a bug upstream, refused loudly
  const lobbyGuard = () => { if (play.getMatch?.()?.lobby || play.match?.current?.()?.lobby) { stats.lobbyRefused = (stats.lobbyRefused || 0) + 1; throw new Error('play AI: no AI in a lobby'); } };
  ai.brainFor = (a, info = {}) => {
    lobbyGuard();
    const B = new PlayBrain(ai, a, { ...info, difficulty: info.difficulty ?? ai.difficulty });
    for (const q of [...brains.keys()]) if (q !== a && !play.world.athletes.includes(q)) brains.delete(q);   // (a new game's spawns: drop the old ones)
    brains.set(a, B);
    return B;
  };
  // attach at ANY tick (directive 09 §9, §10): the brain builds its picture from the sim as it is - the ball, the
  // action running, the possession clock - and goes on with the play. Nothing in the sim is touched here (replicas
  // never run this): no reset, no cancel, no drop. opts.takeover (the roster adapter's default; set it for any attach
  // in running play): it presses nothing for its settle time in live play (no burst on the first tick), its possession
  // clock comes from the sim's transfer record, and a held K left by the human it replaces is inherited on its first
  // read (PlayBrain.inheritKeys). Without it (spawn-time and staged attaches, the harness) nothing of that applies
  ai.attach = (p, opts = {}) => {
    lobbyGuard();
    const old = brains.get(p);
    const info = { ...opts, team: opts.team ?? (p.playTeam?.team ?? p.animeTeam), slot: opts.slot ?? p.playTeam?.slot, pos: opts.pos ?? p.playTeam?.pos };
    delete info.ctrl; delete info.takeover;
    const B = ai.brainFor(p, info);
    if (old && old !== B) old.active = false;
    ai.released.delete(p);
    if (opts.ctrl !== false) p.ctrl = B;
    if (opts.takeover) B.attached();
    stats.attaches++;
    coach.dirty = true;
    return B;
  };
  // detach: the brain stops at once - its read() returns no intent and it presses nothing from this tick on (also if
  // the roster leaves p.ctrl on it); everything the AI held about him goes (the brain, his roles, the matchups dealt
  // around him: re-dealt on the next frame). Sim records stay as they are (a key the brain already holds for a shot
  // in its hold is part of that committed shot: the input layer lets it up at its time, at most 0.32 s on)
  ai.detach = (p) => {
    const B = brains.get(p);
    if (B) { B.active = false; B.detachedT = now(); brains.delete(p); }
    ai.released.add(p);
    coach.assign.delete(p); coach.help.delete(p); coach.chasers.delete(p); coach.rebounders.delete(p);
    for (const [k, q] of [...coach.assign]) if (q === p) coach.assign.delete(k);
    for (const M of [coach.onBall, coach.second, coach.rimProt]) for (const [k, q] of [...M]) if (q === p) M.delete(k);
    coach.assignT = -Infinity; coach.dirty = true;
    stats.detaches++;
    return { ok: true, had: !!B };
  };
  ai.isAI = (p) => { const B = brains.get(p); return !!B && B.authority(); };
  ai.kindOf = (p) => (human(p) ? 'human' : ai.isAI(p) ? (brains.get(p).recovery ? 'recovery' : 'ai') : 'none');
  ai.adapter = () => ({ attach: (p, info = {}) => ai.attach(p, { takeover: true, ...info }), detach: (p) => ai.detach(p), isAI: ai.isAI, kindOf: ai.kindOf });
  ai.setDifficulty = (d, p = null) => { if (p) brains.get(p)?.setDifficulty(d); else { ai.difficulty = d; for (const B of brains.values()) B.setDifficulty(d); } };
  ai.debug = (p) => brains.get(p)?.debug() || null;
  ai.count = (kind, what) => { const o = stats[kind] || (stats[kind] = {}); o[what] = (o[what] || 0) + 1; };
  const offReset = play.bus.on('layer:reset', () => { observer.reset(); coach.frameT = -1; coach.lastTeam = null; coach.possT = -Infinity; coach.assignT = -Infinity; for (const B of brains.values()) B.forget(); });
  ai.dispose = () => {
    if (ai.disposed) return;
    ai.disposed = true;
    offReset(); observer.dispose();
    for (const B of brains.values()) B.active = false;
    brains.clear();
    if (AIS.get(play) === ai) AIS.delete(play);
    unregister(play, ai);
  };
  ai.seed = seed;
  AIS.set(play, ai);
  register(play, ai);
  return ai;
}

// ======================================================================== one athlete's brain
export class PlayBrain {
  constructor(ai, p, info = {}) {
    this.ai = ai; this.play = ai.play; this.p = p; this.info = info;
    this.playBrain = true;
    this.active = true;                 // false once detached (or replaced): read() and press() do nothing after that
    this.recovery = !!info.recovery;    // the safe controller for a dropped human's seat (RECOVERY below)
    this.settleUntil = -Infinity;       // a mid-play attach presses nothing before this (sim time)
    this.inherit = false;               // a mid-play attach: look at the held keys on the first read
    this.key = `${p.name || 'p'}#${info.team ?? ''}.${info.slot ?? ''}`;
    this.seed = (ai.seed * 2654435761 + (info.seed ?? 0)) >>> 0;
    this.setDifficulty(info.difficulty ?? 'normal');
    this.forget();
  }
  // recovery (directive 09 §10.2; docs/anime/ai-control.md): no Style ability, Zone or Awakening (the Styles AI is
  // told by authority.js recoveryOf), no pump fake, no wall pass, no premature steal, no double team, a request
  // answered every time - so the human who comes back finds his cooldowns, meters and Awakening as he left them
  setDifficulty(d) { this.L = levelOf(d); this.diff = d; if (this.recovery) Object.assign(this.L, RECOVERY); }
  // the authority: still attached, still this athlete's brain and controller, and no human input source on him
  authority() {
    const p = this.p;
    return this.active && !this.ai.disposed && this.ai.brains.get(p) === this && p.ctrl === this && !this.play.input?.isHuman?.(p);
  }
  // called by ai.attach({ takeover }): the held keys looked at on the first read, and in live play a settle time with
  // no presses
  attached() {
    const play = this.play, t = play.now();
    this.inherit = true;
    if (play.engine.isLive()) {
      this.settleUntil = t + Math.max(SETTLE_MIN, this.L.react);
      this.nextT = this.settleUntil;
      // (his possession as the sim recorded it: the catch reflex belongs to a catch, not to a change of controller)
      if (this.p.ball) {
        const T = play.ball?.transfers, last = T && [...T].reverse().find((x) => x.to === this.p);
        Object.assign(this.mem, { had: true, gotT: last ? last.t : t, catchDone: !last || t - last.t > 0.6 });
      }
    }
  }
  // the first read after a mid-play attach: K left held by the human this brain replaced (his source is gone, so its
  // release never comes). A shot still deciding tap-or-hold keeps it held - he was holding for a shot, and the shot
  // goes (holdFor through the input path, as the AI's own shots do); anything else lets it up now
  inheritKeys() {
    const play = this.play, p = this.p, rec = p.play;
    this.inherit = false;
    if (!rec || rec.held?.[INPUT.SHOOT] == null || rec.holdUntil?.[INPUT.SHOOT] != null) return;
    const run = play.actions.runs(p).find((r) => r.id === ACT.SHOOT);
    if (run && !run.data?.decided) { play.input.holdFor(p, INPUT.SHOOT, 0.32); this.mem.inherited = 'shot'; }
    else { play.input.release(p, INPUT.SHOOT); this.mem.inherited = 'released'; }
  }
  // my slot now (the roster can move it) and my place in my team's formation (by slot among who is on it now)
  slotNow() { return this.p.playTeam?.slot ?? this.info.slot ?? 0; }
  formIndex() {
    const mine = [this.p, ...this.mates()].sort((a, b) => (a.playTeam?.slot ?? 99) - (b.playTeam?.slot ?? 99) || (a === this.p ? -1 : b === this.p ? 1 : 0));
    return Math.max(0, mine.indexOf(this.p));
  }
  forget() {
    this.nextT = -Infinity; this.mem = { rolled: new Map(), gotT: -Infinity, catchDone: true, fakeT: -Infinity, wallT: -Infinity, lastShotSeen: null, jumpFor: null, threat: null, sv: null, holdT: null };
    this.last = null; this.nudge = null; this.steer = null; this._rng = null;
  }
  get rng() { return this._rng || (this._rng = this.play.rng(this.p, `ai.brain.${this.key}`)); }
  // the Styles AI's nudges for this athlete (ai/index.js): a steer out of a field, 'protect' = dribble now
  stylesNudge(n) { this.nudge = { ...n, t: this.play.now() }; }
  // (directive 10, A10) a running Style move the Styles AI steers (GOLD's Chain Handles reads the stick for its segments
  // and its Drive / Fake Drive branch): held with the ball until `until` (sim time)
  stylesSteer(dir, until) { this.steer = dir && (dir.x || dir.y) ? { dir: norm(dir.x, dir.y), until } : null; }
  debug() { return { difficulty: this.L.name, role: this.role, last: this.last, next: Math.max(0, this.nextT - this.play.now()), active: this.active, recovery: this.recovery, settle: Math.max(0, this.settleUntil - this.play.now()) }; }

  // the Styles AI asks before a steal ability (ai/index.js): the steal key's team discipline (teamHold,
  // turnoverCalm) and its respect for a dribble window seen. noteReach: one was used
  allowStealAbility() {
    const C = this.ai.coach, t = this.play.now(), k = this.play.engine.teamOf(this.p);
    if (this.mates().length > 0 && (t - (C.reachT.get(k) ?? -Infinity) < P('ai.teamHold') || t - C.possT < P('ai.turnoverCalm'))) return false;
    const h = C.holder;
    if (!h || this.play.engine.sameTeam(h, this.p)) return true;
    const est = this.ai.observer.dribbles(this, h);
    return !(t < est.protUntil && this.once(`abProt${est.lastBurst}`, this.L.protRespect));
  }
  noteReach() { this.ai.coach.reachT.set(this.play.engine.teamOf(this.p), this.play.now()); }
  // a roll made once per situation key (so a 60 fps loop doesn't re-roll a choice every frame)
  once(key, p) { const m = this.mem.rolled; if (!m.has(key)) { m.set(key, this.rng.next() < p); if (m.size > 64) m.delete(m.keys().next().value); } return m.get(key); }

  press(action, args = {}) {
    // (the guard behind the guard: read() already stops without the authority) and a settle after a mid-play attach
    if (!this.authority()) { this.ai.stats.denied++; return { ok: false, reason: 'not AI' }; }
    if (this.play.now() < this.settleUntil - 1e-9) return { ok: false, reason: 'settling' };
    const r = this.play.input.press(this.p, action, args);
    this.ai.count(r.ok || r.buffered ? 'presses' : 'refused', action);
    this.last = { t: +this.play.now().toFixed(3), action, ok: !!(r.ok || r.buffered), reason: r.reason || null, why: this.why || '' };
    return r;
  }
  can(action, args = {}) { return this.play.actions.can(this.p, action, args).ok; }

  // ---------------------------------------------------------------- the controller entry
  read(p, world, dt) {
    const out = { dir: { x: 0, y: 0 }, moves: [], arrows: [], sprint: false };
    if (this.ai.disposed || p !== this.p || !this.authority()) return out;
    const play = this.play;
    try {
      this.ai.coach.frame();
      if (this.inherit) this.inheritKeys();
      const t = play.now();
      if (!play.engine.isLive() || p.down || play.actions.is(p, ACT.ANKLE) || play.layer?.status?.noControl?.(p)) { this.role = 'idle'; return out; }
      const think = t >= this.nextT - 1e-9;
      if (think) { this.nextT = t + this.L.think * (0.8 + 0.4 * this.rng.next()); this.ai.stats.decisions++; }
      const C = this.ai.coach, h = C.holder;
      if (C.passF && !p.ball && this.laneReact(out)) return out;
      if (C.passF && !p.ball && C.passF.to === p && this.meetPass(out, C.passF)) return out;
      // (directive 10, A10) a running Style move the Styles AI steers with the ball (GOLD's Chain Handles): the move
      // has the ball - no pass, shot or dribble press from here until it lets go
      if (p.ball && this.steer && t < this.steer.until) { this.role = 'style move'; }
      else if (p.ball) this.offenseBall(out, think);
      else if (h && play.engine.sameTeam(h, p)) this.offenseOff(out, think);
      else if (h) this.defense(out, think);
      else this.looseBall(out, think);
      if (this.nudge && t - this.nudge.t < 0.25 && this.nudge.dir && (this.nudge.dir.x || this.nudge.dir.y) && !p.ball) out.dir = norm(out.dir.x * 0.4 + this.nudge.dir.x, out.dir.y * 0.4 + this.nudge.dir.y);
      if (this.steer && t < this.steer.until && p.ball) { out.dir = { x: this.steer.dir.x, y: this.steer.dir.y }; out.sprint = false; }
    } catch (e) { play.report(e, `ai brain ${p.name}`); }
    return out;
  }

  // ---------------------------------------------------------------- helpers
  aimAt(pt) { if (pt) this.play.input.setAim(this.p, { x: pt.x, y: pt.y }); }
  go(out, T, { sprint = false, stop = 0.8, err = true } = {}) {
    if (!T) return;
    let x = T.x, y = T.y;
    if (err && this.L.posErr > 0) {
      // a steady seeded misplacement (changes every ~2 s): poorer positioning at lower difficulty
      const k = Math.floor(this.play.now() / 2), u = ((this.seed ^ Math.imul(k, 0x9e3779b1)) >>> 0) / 4294967296, v = ((this.seed * 31 + k * 7919) >>> 0) % 1000 / 1000;
      x += Math.cos(u * 6.283) * this.L.posErr * v; y += Math.sin(u * 6.283) * this.L.posErr * v;
    }
    const W = this.walls();
    x = clamp(x, W.x0 + 1.5, W.x1 - 1.5); y = clamp(y, W.y0 + 1.5, W.y1 - 1.5);
    const dx = x - this.p.pos.x, dy = y - this.p.pos.y, d = hyp(dx, dy);
    if (d <= stop) return;
    out.dir = { x: dx / d, y: dy / d };
    out.sprint = sprint && d > 4;
  }
  walls() { try { return this.play.loose?.walls?.() || this.play.court.walls(); } catch { return { x0: 0, x1: 200, y0: 0, y1: 200 }; } }
  hoop() { return this.play.attackHoop(this.p); }
  rim(hoop = this.hoop()) { return hoop ? rimOf(hoop) : null; }
  foes() { return this.play.engine.opponentsOf(this.p).filter((q) => this.ai.play.world.athletes.includes(q)); }
  mates() { return this.play.engine.teammatesOf(this.p).filter((q) => this.ai.play.world.athletes.includes(q)); }
  seenBody(q) { return this.ai.observer.body(this, q); }
  dTo(q) { const b = this.seenBody(q); return hyp(b.x - this.p.pos.x, b.y - this.p.pos.y); }
  downOrBroken(q) { return q.down || this.play.actions.is(q, ACT.ANKLE); }
  // a seat the AI let go with nobody on it (no human source): a vacant position - never a receiver (directive 09 §31)
  vacant(q) { return this.ai.released.has(q) && !this.ai.human(q); }
  // q's jump looks spent: in the air, or landed less than his cooldown ago (from the jumps B saw)
  jumpSpent(q) {
    const b = this.seenBody(q);
    if (b.z > 0.3) return true;
    const j = this.ai.observer.last(this, q, 'jump');
    return !!j && this.play.now() - j.t0 < P('jump.load') + P('jump.air') + P('jump.cooldown') - 0.1;
  }
  // a pass lane from a to b is clear of opponents (their seen bodies) by w ft
  laneClear(a, b, w = 3.2, foes = this.foes()) {
    const dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1;
    // (directive 10, A10) a seen interceptor - an awakened GOLD whose Golden Eye looks ready - reads a lazy pass from
    // further off: his lane is wider (th.lane ft)
    const wide = new Map();
    for (const th of this.stylesView()?.threats || []) if (th.kind === 'intercept' && th.ready !== false && th.who) wide.set(th.who, Math.max(w, th.lane ?? w));
    for (const q of foes) {
      if (this.downOrBroken(q)) continue;
      const s = this.seenBody(q), u = ((s.x - a.x) * dx + (s.y - a.y) * dy) / L2;
      if (u < 0.08 || u > 1.02) continue;
      if (hyp(a.x + dx * u - s.x, a.y + dy * u - s.y) < (wide.get(q) ?? w)) return false;
    }
    return true;
  }
  // (directive 08, A10) what the Styles AI sees the opponents' Styles threaten near me - its view (ai/view.js: only
  // seen opponents, estimated cooldowns, my own sphere debuff), read at most every 0.25 s
  stylesView() {
    const S = this.ai.styles, t = this.play.now();
    if (!S || typeof S.view !== 'function') return null;
    if (this.mem.sv && t - this.mem.sv.t < 0.25) return this.mem.sv.v;
    let v = null; try { v = S.view(this.p); } catch (e) { this.play.report?.(e, 'ai brain styles view'); }
    this.mem.sv = { t, v };
    return v;
  }
  // a seen, ready shot-catcher with me in reach: GIANT's Snatch Block ('block', capture) or EMPEROR's Reach ('catch',
  // and he faces me). -> { who, kind, d } | null
  catcher(v = this.stylesView()) {
    if (!v?.threats?.length) return null;
    const p = this.p;
    let best = null;
    for (const th of v.threats) {
      const isSnatch = th.kind === 'block' && th.capture, isReach = th.kind === 'catch';
      if ((!isSnatch && !isReach) || th.ready === false || !th.who) continue;
      const b = this.seenBody(th.who), d = hyp(b.x - p.pos.x, b.y - p.pos.y);
      if (b.z > 0.5) continue;                                                     // (already in the air: spent)
      const reach = isReach ? (th.r ?? 8) + 1 : Math.min(th.r ?? 16, (th.reach ?? 10) + 2);
      if (d > reach) continue;
      if (isReach && th.dir && Math.abs(angDiff(Math.atan2(p.pos.y - b.y, p.pos.x - b.x), Math.atan2(th.dir.y, th.dir.x))) > 0.9) continue;
      if (!best || d < best.d) best = { who: th.who, kind: isSnatch ? 'snatch' : 'reach', d };
    }
    return best;
  }
  openness(q) { let m = Infinity; for (const f of this.play.engine.opponentsOf(q)) { if (this.downOrBroken(f)) continue; const s = this.seenBody(f); m = Math.min(m, hyp(s.x - q.pos.x, s.y - q.pos.y)); } return m; }

  // ================================================================ OFFENSE: the handler
  offenseBall(out, think) {
    const play = this.play, p = this.p, t = play.now(), M = this.mem, L = this.L;
    this.role = 'handler';
    const hoop = this.hoop(), c = this.rim(hoop);
    if (!c) return;
    if (play.inbound?.is?.(p)) { this.inboundBall(c); return; }
    const D = hyp(c.x - p.pos.x, c.y - p.pos.y);
    this.aimAt(c);
    if (!M.had) { M.gotT = t; M.catchDone = false; M.fakeT = -Infinity; M.wallT = -Infinity; M.clearT = null; M.holdT = null; M.sphT = null; }
    M.had = true;
    const foes = this.foes().filter((q) => !this.downOrBroken(q));
    const ds = foes.map((q) => ({ q, d: this.dTo(q), b: this.seenBody(q) })).sort((a, b) => a.d - b.d);
    const near = ds[0] || null;
    const charges = play.dribble?.charges?.(p)?.n ?? 0;        // (his own bar: he sees it)
    const cur = play.actions.current(p);
    const clear = play.match?.canFinish?.(p) || { ok: true };
    const cleared = clear.ok || clear.reason !== 'not cleared';
    // closing speed of the nearest defender toward me (from his seen body)
    const closing = near ? -((near.b.vx || 0) * (near.b.x - p.pos.x) + (near.b.vy || 0) * (near.b.y - p.pos.y)) / Math.max(0.5, near.d) : 0;
    const trapped = ds.filter((x) => x.d < 7).length >= 2 || (near && near.d < 4.5);

    // ---- rooted after a fake: only a shot or a pass gets out
    if (play.shoot?.rooted?.(p)) {
      if (!think) return;
      // situation 3: he bit -> shoot once his block window has passed (his jump seen + load + block window - our
      // prep), while his jump cooldown still holds him; situation 4: he didn't bite -> fade away from him
      const j = near ? this.ai.observer.last(this, near.q, 'jump') : null;
      const bitJ = j && j.t0 >= M.fakeT - 0.05;
      const safe = bitJ && t - j.t0 >= P('jump.load') + P('block.active.to') - Math.max(P('shoot.prep'), P('shoot.tapMax')) + 0.05;
      if (!near || near.d > 6.5) { this.why = 'fake cleared him: shoot'; this.shoot(c, null); }
      else if (bitJ) { if (safe) { this.why = 'fake bit: shoot as he comes down'; this.shoot(c, null); } }
      else if (t - M.fakeT > 0.5) { const away = norm(p.pos.x - near.b.x, p.pos.y - near.b.y); this.why = 'fake did not bite: fadeaway'; this.shoot(c, away); }
      return;
    }
    // busy with an action (a dribble burst, a shot, a pass windup): steer only
    if (cur && cur.id !== ACT.CATCH && cur.id !== ACT.DRIBBLE) return;
    if (cur && cur.id === ACT.DRIBBLE && cur.phase !== 'recovery') return;

    // ---- movement: drive at the rim (half court: clear it first), away from the defenders
    let goal = c;
    if (!cleared) { const s = play.court.place(hoop, 0.3, 0); goal = s; }
    // team modes: bring it up and set up first (QA F4: possessions ~12 s in the footage), unless it's a break (no
    // defender between me and the rim)
    const C = this.ai.coach, team = this.mates().length > 0;
    const back = ds.filter((x) => hyp(x.b.x - c.x, x.b.y - c.y) < D + 2).length;
    const setup = team && cleared && back > 0 && t - C.possT < P('ai.setup');
    if (setup && D > P('ai.setupD')) { const u = norm(p.pos.x - c.x, p.pos.y - c.y); goal = { x: c.x + u.x * P('ai.setupD'), y: c.y + u.y * P('ai.setupD') }; }
    else if (setup) goal = null;
    // 1v1: once cleared, size him up first (walk it in, read him): the window where the dribble / steal exchange
    // happens (QA F1: the duel was a shooting contest)
    if (!cleared) M.clearT = null; else if (M.clearT == null) M.clearT = t;
    const sizeUp = !team && cleared && t - M.clearT < P('ai.sizeUp');
    if (sizeUp) {
      // a jab side to side (a seeded side each 0.6 s), no ground gained: he reads his man
      const side = (Math.floor(t / 0.6) + (this.seed & 1)) % 2 ? 1 : -1, u = norm(c.x - p.pos.x, c.y - p.pos.y);
      goal = { x: p.pos.x - u.y * side * 3, y: p.pos.y + u.x * side * 3 };
    }
    // a sphere on me (EMPEROR's Defense): my shots and passes die inside it - walk the ball out first, the near way
    const sph = this.stylesView()?.sphere || null, inSphere = !!sph?.inside;
    if (inSphere) { const u = norm(p.pos.x - sph.x, p.pos.y - sph.y); goal = { x: sph.x + u.x * (sph.r + 2.5), y: sph.y + u.y * (sph.r + 2.5) }; }
    let dir = goal ? norm(goal.x - p.pos.x, goal.y - p.pos.y) : { x: 0, y: 0 };
    for (const x of ds) {
      if (x.d > 9) break;
      const away = norm(p.pos.x - x.b.x, p.pos.y - x.b.y), k = (9 - x.d) / 9 * 1.2;
      dir = norm(dir.x + away.x * k, dir.y + away.y * k);
    }
    const stopAt = cleared ? Math.max(2, P('layup.maxD') * 0.5) : 2;
    if (goal && hyp(goal.x - p.pos.x, goal.y - p.pos.y) > stopAt) { out.dir = dir; out.sprint = !setup && !sizeUp && (!near || near.d > 6); }

    if (!think) return;
    const canAct = !cur || cur.id === ACT.DRIBBLE;
    if (!canAct) return;

    // ---- situation 1: the catch, a defender rushing in -> dribble at once (rolled once per catch)
    if (!M.catchDone) {
      M.catchDone = t - M.gotT > 0.6;
      if (near && near.d < P('steal.range') + 1.5 && (closing > 5 || near.d < P('steal.range') + 0.5) && charges > 0 && P('ai.meta.catchDribble') && this.once(`catch${M.gotT}`, L.anticipate)) {
        this.why = 'catch with a defender rushing: dribble at once';
        M.catchDone = true;
        return this.evade(near, c);
      }
    }
    // ---- a steal threat: a defender closing into range (or a lunge seen)
    const lunge = near && this.ai.observer.events(this, (ev) => ev.type === 'steal' && ev.who === near.q, 0.5).length > 0;
    const rushing = near && near.d < P('steal.range') + 1.2 && (closing > 7 || lunge) && t - (this.mem.evadeT ?? -Infinity) > P('dribble.interval');
    if (rushing) {
      const key = `rush${near.q.name}${Math.floor(t / P('dribble.interval'))}`;
      if (charges > 0) {
        if (this.once(key, L.anticipate)) { this.why = 'defender rushing: evasive dribble'; return this.evade(near, c); }
      } else if (this.outOfDribbles(near, ds, c, D, trapped, cleared)) return;
    }
    // ---- a human team-mate called for it (E without the ball): the pass is on -> give it to him (L.reqPass, one roll
    // per call); held it a long time with a human open -> him too (L.hog per second)
    if (this.humanTeamPass(ds, c, D, near, cleared)) return;
    // ---- down to the last dribble with a defender on me: move it while it's safe (B:Z: pass after your dribbles; the
    // catcher gets a full bar). QA F4: handlers who burned every charge were picked clean
    if (charges === 1 && near && near.d < 8 && team) {
      const m = this.bestReceiver(ds, c, 0.5);
      if (m && this.once(`low${Math.floor(t * 2)}`, L.passVision)) { this.why = 'last dribble: move it'; return this.pass(m.q); }
    }
    // ---- out of dribbles and pressured (situations 5, 8, 10)
    if (charges === 0 && near && near.d < 6.5 && this.outOfDribbles(near, ds, c, D, trapped, cleared)) return;

    // ---- the Styles AI asked for a protective dribble
    if (this.nudge?.protect && t - this.nudge.t < 0.3 && charges > 1 && near && near.d < P('steal.range') + 1) { this.nudge = null; this.why = 'Styles threat: dribble'; return this.evade(near, c); }
    // ---- inside a sphere on me: no shot, no pass until I'm out (a long stall still shoots: a turnover is worse)
    // (a budget of SPHERE_HOLD s per possession: then the ball moves anyway - a stall is worse than a dead pass)
    if (inSphere) { M.sphT ??= t; if (t - M.sphT < SPHERE_HOLD) { this.why = 'in the sphere: get out before the shot or the pass'; return; } }

    // ---- setting up: swing it around; shoot only a wide-open look
    if (setup) {
      if (this.shotOdds(c, D, ds) >= 0.8 && D <= P('shoot.range.three') && (!near || near.d > 9)) { this.why = 'set-up: wide open'; return this.shoot(c, null); }
      const m = this.bestReceiver(ds, c, 0.8);
      if (m && this.once(`swing${Math.floor(t / 1.5)}`, 0.35 * L.passVision)) { this.why = 'set-up: swing it'; return this.pass(m.q); }
      return;
    }
    // ---- sizing him up (1v1): only a wide-open look
    if (sizeUp) {
      if (D <= P('shoot.range.three') && (!near || near.d > 9) && this.shotOdds(c, D, ds) >= 0.8) { this.why = 'size-up: wide open'; return this.shoot(c, null); }
      return;
    }
    // ---- scoring chances
    if (cleared && this.scoreChance(ds, near, c, D, hoop)) return;
    // ---- a better pass
    if (this.passChance(ds, c, D, near)) return;
    // ---- a defender waiting in range: keep the charges (an easy brain wastes one)
    if (near && near.d < P('steal.range') + 1.2 && charges > 0 && closing <= 5) {
      const k = `wait${near.q.name}${Math.floor(t)}`;
      if (!this.once(k, L.conserve)) { this.why = 'defender waiting: wasted a dribble'; return this.evade(near, c); }
    }
  }
  // directive 09 §31: answer a human team-mate's call for the ball, and don't hog it from him. A call is public (the
  // CALL marker over him, EV.PASS_REQUEST): heard after a team-mate's call-out delay. Declined when the pass isn't on
  // (out of range, a defender in the lane, he is on the floor) or when I have an open finish of my own
  humanTeamPass(ds, c, D, near, cleared) {
    const play = this.play, p = this.p, t = play.now(), L = this.L, A = this.ai;
    const hums = this.mates().filter((q) => A.human(q) && !q.ball && !this.downOrBroken(q));
    if (!hums.length) return false;
    const range = P('pass.range', p);
    const on = (q, w) => { const d = hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y); return d >= 4 && d <= range && this.laneClear(p.pos, q.pos, w); };
    const fk = play.finish?.kind?.(p) || 'jump';
    const ownLook = cleared && ((fk !== 'jump' && (!near || near.d > 6)) || (D <= P('shoot.range.three') && (!near || near.d > 9) && this.shotOdds(c, D, ds) >= 0.8));
    const asked = hums.filter((q) => play.pass?.requested?.(q)).sort((a, b) => (a.playTeam?.slot ?? 9) - (b.playTeam?.slot ?? 9));
    for (const q of asked) {
      const R = q.play.request;
      if (t - R.t0 < L.react * 0.6) continue;                              // (heard after the call-out delay)
      if (!on(q, 2.6) || (ownLook && !this.recovery)) continue;
      if (!this.once(`req${q.name}${R.t0}`, L.reqPass)) continue;
      this.why = `${q.name} called for it`;
      const ok = this.pass(q); if (ok) A.stats.answered++;
      return ok;
    }
    if (t - this.mem.gotT < HOG_T || ownLook) return false;
    const open = hums.filter((q) => this.openness(q) > 8 && on(q, 3.2)).sort((a, b) => this.openness(b) - this.openness(a))[0];
    if (!open || !this.once(`hog${Math.floor(t)}`, L.hog)) return false;
    this.why = `held it ${(t - this.mem.gotT).toFixed(1)} s: ${open.name} is open`;
    const ok = this.pass(open); if (ok) A.stats.unasked++;
    return ok;
  }
  // an evasive dribble away from defender x, toward the goal
  // the inbound after a basket (play/inbound.js): I'm passing it in, rooted under my own basket; I may only pass. Look for
  // match.inbound.aiHold, then pass to the most open team-mate in range with a clear lane; near the time limit, to the
  // nearest one (the rule would pass it for me anyway).
  inboundBall(c) {
    const play = this.play, p = this.p, I = play.inbound.current();
    this.role = 'inbound'; this.mem.had = true;
    const held = play.now() - I.t0, left = play.inbound.left();
    const range = P('pass.range', p);
    let best = null, bs = -Infinity, near = null, nd = Infinity;
    for (const q of this.mates()) {
      if (this.downOrBroken(q) || q.ball || this.vacant(q)) continue;
      const d = hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      if (d < nd) { nd = d; near = q; }
      if (d < 6 || d > range || !this.laneClear(p.pos, q.pos)) continue;
      const open = this.openness(q), s = Math.min(open, 14) / 14 - d / 120 + (hyp(c.x - q.pos.x, c.y - q.pos.y) < hyp(c.x - p.pos.x, c.y - p.pos.y) ? 0.1 : 0);
      if (open >= 4 && s > bs) { bs = s; best = q; }
    }
    // (directive 09 §31: a human team-mate who calls for it gets it, the lane clear)
    for (const q of this.mates()) {
      if (!this.ai.human(q) || q.ball || this.downOrBroken(q) || !play.pass?.requested?.(q)) continue;
      const d = hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      if (d >= 4 && d <= range && this.laneClear(p.pos, q.pos, 2.6)) { best = q; break; }
    }
    this.aimAt((best || near || c).pos || c);
    if (held < P('match.inbound.aiHold') + this.L.think) return;
    const to = best || (left < 1.2 ? near : null);
    if (!to || play.actions.is(p, ACT.PASS)) return;
    this.why = best ? 'inbound: the open man' : 'inbound: time is running out';
    this.pass(to);
  }
  evade(x, goal) {
    const p = this.p;
    const away = norm(p.pos.x - x.b.x, p.pos.y - x.b.y), to = norm(goal.x - p.pos.x, goal.y - p.pos.y);
    // a crossover past him: sideways around him and on toward the goal (B:Z: the dribble beats the reach, then you
    // are by him in the space); the side away from his lean, else the one nearer the goal
    const side = { x: -away.y, y: away.x };
    let s = side.x * to.x + side.y * to.y;
    if (Math.abs(s) < 0.2) { const lean = (x.b.vx || 0) * side.x + (x.b.vy || 0) * side.y; s = lean !== 0 ? -lean : (this.rng.next() < 0.5 ? -1 : 1); }
    s = s >= 0 ? 1 : -1;
    const dir = norm(side.x * s + to.x * 0.7, side.y * s + to.y * 0.7);
    const ok = this.press(ACT.DRIBBLE, { dir, src: 'ai' }).ok;
    if (ok) this.mem.evadeT = this.play.now();
    return ok;
  }
  shoot(c, fadeDir) {
    const p = this.p;
    if (this.play.now() < this.settleUntil - 1e-9) return false;
    this.play.input.holdFor(p, INPUT.SHOOT, 0.32);
    const args = { aim: { x: c.x, y: c.y } };
    if (fadeDir) args.dir = fadeDir;
    const r = this.press(ACT.SHOOT, args);
    if (!r.ok && !r.buffered) this.play.input.release(p, INPUT.SHOOT);
    return r.ok || r.buffered;
  }
  fake() {
    const p = this.p;
    if (this.recovery || this.play.now() < this.settleUntil - 1e-9) return false;
    this.play.input.holdFor(p, INPUT.SHOOT, 0.1);            // a tap: the same shot motion until it is let go
    const r = this.press(ACT.SHOOT, {});
    if (r.ok || r.buffered) { this.mem.fakeT = this.play.now(); return true; }
    this.play.input.release(p, INPUT.SHOOT);
    return false;
  }
  // situations 5 (pass), 8 (a Style ability), 10 (the wall pass); else false
  outOfDribbles(near, ds, c, D, trapped, cleared) {
    const play = this.play, p = this.p, L = this.L, t = play.now();
    // 5: an open teammate (first, unless the steal is already on me: then the ability, 8, comes first)
    const m = this.bestReceiver(ds, c, 0);
    const onMe = near.d < P('steal.range') || this.ai.observer.events(this, (ev) => ev.type === 'steal' && ev.who === near.q, 0.5).length > 0;
    if (m && !onMe) { this.why = 'no dribbles: pass to the open man'; return this.pass(m.q); }
    // 8: an evasive Style ability (through the Styles AI)
    if (!this.recovery && near.d < P('steal.range') + 2 && this.once(`abil${Math.floor(t * 2)}`, L.abilityEff)) {
      const away = norm(p.pos.x - near.b.x, p.pos.y - near.b.y), to = norm(c.x - p.pos.x, c.y - p.pos.y);
      const r = urgeAbility(this.ai.styles || play.layer, p, { cats: ['move', 'dribble', 'evade'], intent: { dir: norm(away.x + to.x * 0.5, away.y + to.y * 0.5) }, why: 'no dribbles left, steal coming' });
      if (r.ok) { this.ai.stats.urges++; this.why = `no dribbles: Style ability ${r.id}`; this.last = { t: +t.toFixed(3), action: `ability:${r.id}`, ok: true, why: this.why }; return true; }
    }
    if (m) { this.why = 'no dribbles: pass to the open man'; return this.pass(m.q); }
    // a makeable shot beats a turnover
    if (cleared && D <= P('shoot.range.three') && (!near || near.d > 3.5 || this.jumpSpent(near.q))) { this.why = 'no dribbles: shoot'; return this.shoot(c, null); }
    // 10: trapped with nothing left: off the wall, then chase it
    if (trapped && !this.recovery && P('ai.meta.wallPass') && t - this.mem.wallT > 2 && t >= this.settleUntil) {
      const w = this.wallSpot(ds);
      if (w) {
        this.why = 'trapped, no dribbles: wall pass';
        this.mem.wallT = t; this.mem.wallAt = w;
        this.play.input.holdFor(p, INPUT.SHOOT, 0.32);
        const r = this.press(ACT.SHOOT, { aim: w });
        if (r.ok || r.buffered) { this.ai.stats.wallPasses++; return true; }
        this.play.input.release(p, INPUT.SHOOT);
      }
    }
    return false;
  }
  // a wall point away from the defenders, near enough to chase
  wallSpot(ds) {
    const p = this.p, W = this.walls();
    let ax = 0, ay = 0;
    for (const x of ds) { if (x.d > 10) break; const u = norm(p.pos.x - x.b.x, p.pos.y - x.b.y); ax += u.x; ay += u.y; }
    const cands = [{ x: W.x0, y: p.pos.y }, { x: W.x1, y: p.pos.y }, { x: p.pos.x, y: W.y0 }, { x: p.pos.x, y: W.y1 }];
    let best = null, bs = -Infinity;
    for (const w of cands) {
      const d = hyp(w.x - p.pos.x, w.y - p.pos.y);
      if (d > 30 || d < 3) continue;
      const u = norm(w.x - p.pos.x, w.y - p.pos.y), s = (u.x * ax + u.y * ay) - d / 15;
      if (s > bs) { bs = s; best = w; }
    }
    if (!best) return null;
    // a little along the wall, so the bounce comes back into open floor
    return { x: best.x, y: best.y };
  }
  bestReceiver(ds, c, need = 1) {
    const p = this.p;
    let best = null, bs = -Infinity;
    const range = P('pass.range', p);
    for (const q of this.mates()) {
      if (this.downOrBroken(q) || q.ball || this.vacant(q)) continue;
      const d = hyp(q.pos.x - p.pos.x, q.pos.y - p.pos.y);
      if (d < 6 || d > range) continue;
      const open = this.openness(q);
      if (open < 5.5) continue;
      if (!this.laneClear(p.pos, q.pos)) continue;
      const qc = hyp(c.x - q.pos.x, c.y - q.pos.y);
      const s = Math.min(open, 14) / 14 + (qc < P('shoot.range.three') ? 0.6 : 0) - qc / 120 - d / 200;
      if (s > bs) { bs = s; best = { q, s, open, qc }; }
    }
    return best && best.s >= need * 0.3 ? best : null;
  }
  pass(q) {
    this.aimAt(q.pos);
    return this.press(ACT.PASS, { to: q }).ok;
  }
  // the make odds of a jumper from here as the public rules give them (parity shoot.make / contest / move: what a player
  // knows of the game), with the defenders where B sees them and his own run speed. dx: a fade's drift away from con
  shotOdds(c, D, ds, fade = null) {
    const p = this.p, close = P('shoot.range.close'), three = P('shoot.range.three'), mx = P('shoot.range.max', p);
    if (D > mx) return 0;
    const mc = P('shoot.make.close'), m3 = P('shoot.make.three'), md = P('shoot.make.deep');
    let base = D <= close ? mc : D <= three ? mc + (m3 - mc) * (D - close) / (three - close) : m3 + (md - m3) * (D - three) / Math.max(1, mx - three);
    const at = fade ? { x: p.pos.x + fade.x * 5, y: p.pos.y + fade.y * 5 } : p.pos;
    const toRim = Math.atan2(c.y - at.y, c.x - at.x), near = P('shoot.contest.near'), far = P('shoot.contest.far'), cone = P('shoot.contest.cone');
    let k = 0;
    for (const x of ds) {
      if (this.jumpSpent(x.q)) continue;
      const d = hyp(x.b.x - at.x, x.b.y - at.y);
      if (d >= far) continue;
      if (Math.abs(angDiff(Math.atan2(x.b.y - at.y, x.b.x - at.x), toRim)) > cone) continue;
      k = Math.max(k, d <= near ? 1 : (far - d) / (far - near));
    }
    base *= 1 - P('shoot.contest.max') * k;
    const sp = hyp(p.vel.x, p.vel.y), mf = P('shoot.move.free'), mF = P('shoot.move.full');
    base *= fade ? 1 - P('shoot.move.fade') : 1 - P('shoot.move.max') * clamp((sp - mf) / (mF - mf), 0, 1);
    return base;
  }
  // a shot, a finish or a fake; true if it pressed something (or chose to keep driving)
  scoreChance(ds, near, c, D, hoop) {
    const play = this.play, p = this.p, L = this.L, t = play.now(), M = this.mem;
    const toRim = Math.atan2(c.y - p.pos.y, c.x - p.pos.x);
    const inFront = (x) => Math.abs(angDiff(Math.atan2(x.b.y - p.pos.y, x.b.x - p.pos.x), toRim)) < 1.1;
    // ---- a ready shot-catcher on me (GIANT's Snatch Block takes the ball out of the air, EMPEROR's Reach catches the
    // shot of whoever he faces): don't feed it. Bait it with a fake, move it to an open man, or keep working - for a
    // while (M.holdT): after CATCH_HOLD s the shot goes anyway
    const cat = this.catcher();
    if (cat && this.once(`respect${cat.kind}${cat.who.name}${M.gotT}`, L.shotSel)) {   // (a weaker brain shoots into it more often)
      M.holdT ??= t;                         // (once per possession: a catcher stepping in and out never restarts it)
      if (t - M.holdT < CATCH_HOLD) {
        if (P('ai.meta.fakeBait') && t - M.fakeT > 1.5 && this.once(`bait${cat.kind}${Math.floor(t)}`, 0.5 * L.shotSel)) { this.why = `${cat.kind} ready: pump fake to bait it`; return this.fake(); }
        const m = this.bestReceiver(ds, c, 0.6);
        if (m && this.once(`dodge${cat.kind}${Math.floor(t)}`, L.passVision)) { this.why = `${cat.kind} ready: move it`; return this.pass(m.q); }
        this.why = `${cat.kind} ready: no shot into it`;
        return false;
      }
    }
    // ---- finishes: Space near the rim (situation 7 from the attacker's side: no dunk into a set front defender)
    const fk = play.finish?.kind?.(p) || 'jump';
    if (fk !== 'jump') {
      const wall = ds.find((x) => x.d < 7 && inFront(x) && !this.jumpSpent(x.q) && hyp(x.b.x - c.x, x.b.y - c.y) < D + 1);
      // some drives go on past dunk range to a layup (QA F5: the footage shows both)
      if (fk === 'dunk' && !wall && this.once(`layupPlan${M.gotT}`, P('ai.layupDrive'))) { this.why = 'drive on to a layup'; return true; }
      if (!wall || !this.once(`finishWall${Math.floor(t * 2)}`, L.shotSel * 0.8)) { this.why = wall ? `${fk} into a defender` : `open ${fk}`; return this.press(fk === 'dunk' ? ACT.DUNK : ACT.LAYUP, {}).ok; }
    }
    if (D > P('shoot.range.three')) return false;
    // ---- jumpers: shoot with separation (QA F1). The odds the public rules give from here decide; a better brain
    // asks for more before it settles, and the longer he holds it, the less he asks (no stalling)
    const odds = this.shotOdds(c, D, ds);
    const held = t - M.gotT;
    const want = (0.55 + 0.28 * L.shotSel) - Math.max(0, held - 5) * 0.06;
    if (odds >= want) { this.why = `open shot (${odds.toFixed(2)})`; return this.shoot(c, null); }
    // contested: the defender making it so
    const con = ds.find((x) => x.d < P('shoot.contest.far') + 1 && !this.jumpSpent(x.q)) || near;
    if (!con) return false;
    const charges = play.dribble?.charges?.(p)?.n ?? 0;
    // situation 3: bait the jump (a fake looks like a shot until the release)
    if (P('ai.meta.fakeBait') && t - M.fakeT > 2.5 && this.once(`fake${Math.floor(t)}`, L.shotSel * 0.6)) { this.why = 'set defender: pump fake'; return this.fake(); }
    // create space first: a crossover past him (the 1v1 mind game: dribble, then the shot or the drive)
    if (charges > 0 && con.d < P('steal.range') + 2 && this.once(`space${Math.floor(t)}`, L.createSpace)) { this.why = 'contested: dribble to create space'; return this.evade(con, c); }
    // situation 4: a fade away from him, if it buys the odds
    const away = norm(p.pos.x - con.b.x, p.pos.y - con.b.y);
    const fo = this.shotOdds(c, D, ds, away);
    if (fo >= want - 0.1 && this.once(`fade${Math.floor(t)}`, 0.15 + 0.25 * L.shotSel)) { this.why = `set defender: fadeaway (${fo.toFixed(2)})`; return this.shoot(c, away); }
    // else: keep working (the movement drives on)
    return false;
  }
  passChance(ds, c, D, near) {
    const L = this.L, t = this.play.now();
    const m = this.bestReceiver(ds, c, 1.2);
    if (!m) return false;
    const mineOpen = !near || near.d > 6;
    if (mineOpen && D <= P('shoot.range.three')) return false;
    if (m.qc > D + 4 && mineOpen) return false;
    if (!this.once(`pass${Math.floor(t * 2)}`, L.passVision * 0.5)) return false;
    this.why = 'swing it to the open man'; return this.pass(m.q);
  }

  // ================================================================ OFFENSE: without the ball
  offenseOff(out, think) {
    const play = this.play, p = this.p, t = play.now(), C = this.ai.coach, L = this.L;
    this.role = 'offball';
    this.mem.had = false;
    const h = C.holder, hoop = this.hoop(), c = this.rim(hoop);
    if (!c) return;
    this.aimAt(h.pos);
    const mates = this.mates();
    const size = mates.length + 1;
    // fast break: just after we got it, run ahead of the ball
    const breakOn = t - C.possT < P('ai.breakT') && hyp(h.pos.x - c.x, h.pos.y - c.y) > 30;
    let spot = this.spotFor(hoop, c, size);
    // the inbound (play/inbound.js): the team-mate nearest the inbounder comes back to meet the pass
    const inb = play.inbound?.is?.(h) ? this.inboundMeet(h, mates, c) : null;
    if (inb) { this.go(out, inb, { sprint: true, stop: 1.5 }); return; }
    if (breakOn) {
      const lane = this.formIndex() % 2 ? 1 : -1;
      spot = { x: c.x - hoop.dir * 9, y: c.y + lane * 10 };
    }
    // keep away from the handler and the others (spacing); a human handler gets more room, and his drive lane to the
    // rim stays clear (directive 09 §31: give a human ball-handler space)
    const hh = this.ai.human(h);
    const sp = P('ai.spacing');
    for (const q of [h, ...mates]) {
      if (q === p) continue;
      const need = q === h && hh ? sp + 3 : sp;
      const d = hyp(spot.x - q.pos.x, spot.y - q.pos.y);
      if (d < need) { const u = norm(spot.x - q.pos.x, spot.y - q.pos.y); spot = { x: spot.x + u.x * (need - d), y: spot.y + u.y * (need - d) }; }
    }
    if (hh) {
      const dx = c.x - h.pos.x, dy = c.y - h.pos.y, L2 = dx * dx + dy * dy || 1, u = clamp(((spot.x - h.pos.x) * dx + (spot.y - h.pos.y) * dy) / L2, 0, 1);
      const px = h.pos.x + dx * u, py = h.pos.y + dy * u, off = hyp(spot.x - px, spot.y - py);
      if (u > 0 && u < 1 && off < HANDLER_LANE) { const n = off > 1e-6 ? norm(spot.x - px, spot.y - py) : norm(-dy, dx); spot = { x: px + n.x * HANDLER_LANE, y: py + n.y * HANDLER_LANE }; }
    }
    // get open: a defender on my hip -> cut toward the rim
    let tight = Infinity; for (const f of this.foes()) tight = Math.min(tight, this.dTo(f));
    if (tight < 3.5) { const cut = this.once(`cut${Math.floor(t / 2)}`, 0.6); if (cut) spot = { x: c.x - hoop.dir * 6, y: c.y + (p.pos.y > c.y ? 6 : -6) }; }
    this.go(out, spot, { sprint: breakOn || hyp(spot.x - p.pos.x, spot.y - p.pos.y) > 12 });
    // call for it when I'm open and he is pressured
    if (think && this.openness(p) > 8) {
      let hp = Infinity; for (const f of play.engine.opponentsOf(h)) { const s = this.seenBody(f); hp = Math.min(hp, hyp(s.x - h.pos.x, s.y - h.pos.y)); }
      if (hp < 5 && this.can(ACT.REQUEST) && this.once(`req${Math.floor(t)}`, 0.35)) { this.why = 'open: call for it'; this.press(ACT.REQUEST, {}); }
    }
  }
  // am I the one who meets the inbound pass? (the nearest team-mate of the inbounder; ties to the lower slot.) Then the
  // spot: match.inbound.meet feet up the court from him, on my side of it, away from the nearest defender
  // (directive 09: only the AI is elected - a human team-mate may or may not come, so the nearest AI always does; a
  // human inbounder is met the same way)
  inboundMeet(h, mates, c) {
    const p = this.p, dMe = hyp(p.pos.x - h.pos.x, p.pos.y - h.pos.y);
    for (const q of mates) {
      if (q === h || q === p || this.downOrBroken(q) || this.ai.passive(q)) continue;
      const d = hyp(q.pos.x - h.pos.x, q.pos.y - h.pos.y);
      if (d < dMe - 1e-6 || (Math.abs(d - dMe) <= 1e-6 && (q.playTeam?.slot ?? 9) < this.slotNow())) return null;
    }
    const u = norm(c.x - h.pos.x, c.y - h.pos.y), r = P('match.inbound.meet');
    const side = p.pos.y >= h.pos.y ? 1 : -1;
    return { x: h.pos.x + u.x * r * 0.85, y: h.pos.y + u.y * r * 0.85 + side * r * 0.45 };
  }
  // the formation spot for my slot: corners, wings, top (mid-range: every shot inside the arc is on target in B:Z)
  spotFor(hoop, c, size) {
    const slot = this.formIndex();
    const ANG = size >= 5 ? [0, -1.2, 1.2, -0.45, 0.45] : size === 3 ? [0, -0.9, 0.9] : size === 2 ? [0, 0.8] : [0];
    const R = size >= 5 ? [20, 18, 18, 19, 19] : [19, 18, 18];
    const a0 = hoop.dir > 0 ? 0 : Math.PI, a = a0 + ANG[slot % ANG.length], r = R[slot % R.length];
    return { x: c.x + Math.cos(a) * r, y: c.y + Math.sin(a) * r };
  }

  // ================================================================ DEFENSE
  defense(out, think) {
    const play = this.play, p = this.p, t = play.now(), C = this.ai.coach, L = this.L, O = this.ai.observer;
    this.mem.had = false;
    const h = C.holder, k = play.engine.teamOf(p);
    const hb = this.seenBody(h);
    const hh = play.attackHoop(h), hc = hh ? rimOf(hh) : null;
    const onBall = C.onBall.get(k) === p, second = C.second.get(k) === p, rimP = C.rimProt.get(k) === p;
    const man = C.assign.get(p) || (C.help.has(p) ? null : h);
    const dH = hyp(hb.x - p.pos.x, hb.y - p.pos.y);
    this.aimAt(hb);

    // ---- reactions first (they don't wait for the cadence: the delay already happened in the observer)
    const shot = O.events(this, (ev) => (ev.type === 'shot' || ev.type === 'finish') && ev.who === h, 0.5)[0];
    if (shot && this.mem.lastShotSeen !== shot.id) {
      this.mem.lastShotSeen = shot.id;
      const near = dH < (shot.type === 'finish' ? 9 : 8);
      if (near && this.can(ACT.JUMP)) {
        let pJump;
        if (shot.type === 'finish') {
          const side = approachSide(hb, p.pos, Math.atan2((hc?.y ?? hb.y) - hb.y, (hc?.x ?? hb.x) - hb.x), P('block.dunk'));
          pJump = side === 'rear' ? 0 : side === 'front' ? 1 : 0.5 + 0.5 * L.fakeAfter;   // (nobody fakes a finish)
        } else {
          const faked = O.events(this, (ev) => ev.type === 'fake' && ev.who === h, 1.6).length > 0;
          pJump = faked ? L.fakeAfter : L.fakeBite;
        }
        // (request 14 §29: the same rules - a finish / shot the block can't touch now, by play.contest, is seen as
        // protected and mostly left alone, by difficulty; a hardened one only from the front)
        const dec = play.contest?.preview?.('block', { defender: p, target: h, held: !!h?.ball, ability: false });
        if (dec?.out === 'refused') pJump *= 1 - (L.protRespect ?? 1);
        else if (dec?.out === 'harden' && approachSide(hb, p.pos, Math.atan2((hc?.y ?? hb.y) - hb.y, (hc?.x ?? hb.x) - hb.x), P('block.dunk')) !== 'front') pJump *= 1 - (L.protRespect ?? 1);
        if (this.once(`jump${shot.id}`, pJump)) { this.why = shot.type === 'finish' ? 'finish: jump to block' : 'shot motion: jump'; this.mem.jumpFor = { id: shot.id, t }; this.press(ACT.JUMP, shot.type === 'finish' ? {} : { toward: { x: hb.x, y: hb.y } }); }   // (a jumper: lunge at the shooter; a finish: straight up in his path)
      }
    }
    // ---- where to stand
    const shooting = O.events(this, (ev) => (ev.type === 'shot' || ev.type === 'finish') && ev.who === h, 0.9).length > 0;
    // a fade seen drifting (the shooter's body moving away during the shot) and I'm still on the floor: run at the
    // spot he will release from and jump so the release falls in my block window (QA F5; fade.blockMul makes it hard)
    if (shooting && !play.actions.is(p, ACT.JUMP) && dH < 12) {
      const sh = O.events(this, (ev) => ev.type === 'shot' && ev.who === h, 0.9)[0];
      const away = ((hb.vx || 0) * (hb.x - p.pos.x) + (hb.vy || 0) * (hb.y - p.pos.y)) / Math.max(0.5, dH);
      if (sh && away > 3 && this.once(`fadeRead${sh.id}`, L.fadeRead)) {
        const tRel = sh.t0 + Math.max(P('shoot.prep'), P('shoot.tapMax')) + P('shoot.release');
        const seenT = t - L.react * 0.5, lead = clamp(tRel - seenT, 0, P('fade.dur'));
        const R = { x: hb.x + (hb.vx || 0) * lead, y: hb.y + (hb.vy || 0) * lead };
        this.role = 'fade'; this.mem.fadeAt = R;
        this.go(out, R, { sprint: true, stop: 0.3, err: false });
        if (t >= tRel - P('jump.load') - P('block.active.from') - 0.05 && this.can(ACT.JUMP) && this.mem.jumpFor?.id !== sh.id) {
          this.why = 'fade read: jump at the release spot'; this.mem.jumpFor = { id: sh.id, t }; this.press(ACT.JUMP, { toward: { x: R.x, y: R.y } });
        }
        return;
      }
    }
    if (play.actions.is(p, ACT.JUMP)) {
      // loading or in the air: at the release spot. A reader leads it by the fade he expects (away from him, the
      // common one) or the drift he already sees
      const u = norm(hb.x - p.pos.x, hb.y - p.pos.y), drift = hyp(hb.vx || 0, hb.vy || 0) > 3;
      const lead = drift ? { x: (hb.vx || 0) * 0.35, y: (hb.vy || 0) * 0.35 } : { x: u.x * P('fade.dist'), y: u.y * P('fade.dist') };
      this.go(out, { x: hb.x + lead.x * L.fadeRead, y: hb.y + lead.y * L.fadeRead }, { stop: 0.3, err: false });
      return;
    }
    const est = O.dribbles(this, h);
    // situation 7: a drive inside dunk range (+ a step) -> the nearest of us to the rim gets in front, at the rim
    const drive = hc && hyp(hb.x - hc.x, hb.y - hc.y) < P('dunk.maxD') + 6 && ((hb.vx || 0) * (hc.x - hb.x) + (hb.vy || 0) * (hc.y - hb.y)) / Math.max(1, hyp(hb.x - hc.x, hb.y - hc.y)) > 4;
    if (drive && P('ai.meta.dunkFront') && (onBall || rimP)) {
      this.role = 'rim';
      const u = norm(hb.x - hc.x, hb.y - hc.y), dd = Math.min(2.6, hyp(hb.x - hc.x, hb.y - hc.y) * 0.5);
      this.go(out, { x: hc.x + u.x * dd, y: hc.y + u.y * dd }, { sprint: true, stop: 0.3, err: false });
      return;
    }
    // (the second defender doubles only once the handler is down to his last dribble; until then he helps: QA F4)
    const doubling = second && !this.recovery && (est.left <= 1 || !P('ai.meta.waitThird'));
    if (onBall || doubling) {
      this.role = onBall ? 'onBall' : 'second';
      if (!hc) return;
      const toRim = norm(hc.x - hb.x, hc.y - hb.y);
      // gap: between him and the rim; out of dribbles (or a steal planned) -> to his side and tighter
      let gap = L.gap, side = 0;
      const exhausted = est.left === 0 && P('ai.meta.waitThird');
      if (exhausted || second) { gap = 2.4; side = P('ai.meta.stealSide') ? (second ? -1 : 1) : 0; }
      const perp = { x: -toRim.y, y: toRim.x };
      const lat = side * 0.85, fw = side ? 0.55 : 1;
      const spot = { x: hb.x + (toRim.x * fw + perp.x * lat) * gap, y: hb.y + (toRim.y * fw + perp.y * lat) * gap };
      this.go(out, spot, { sprint: dH > 8, stop: 0.4, err: false });
      if (think && !shooting) this.considerSteal(h, hb, est, second, dH);
      return;
    }
    if (rimP && hc && hyp(hb.x - hc.x, hb.y - hc.y) < 22) {
      // situation 7: the rim protector gets in front of the drive (between him and the rim)
      this.role = 'rim';
      const u = norm(hb.x - hc.x, hb.y - hc.y), dd = Math.min(4, hyp(hb.x - hc.x, hb.y - hc.y) * 0.4);
      this.go(out, { x: hc.x + u.x * dd, y: hc.y + u.y * dd }, { sprint: true, stop: 0.4, err: false });
      return;
    }
    // ---- no man of my own (more of us than of them, or the humans have them): help - between the ball and the rim
    if (!man) {
      this.role = 'help';
      if (hc) this.go(out, { x: hc.x + (hb.x - hc.x) * 0.4, y: hc.y + (hb.y - hc.y) * 0.4 }, { sprint: hyp(hb.x - p.pos.x, hb.y - p.pos.y) > 14 });
      return;
    }
    // ---- off the ball: deny / the lane (situation 6), sagging toward the ball when he is far
    this.role = 'deny';
    const mb = this.seenBody(man);
    const exhausted = est.left === 0 && P('ai.meta.laneAtThird');
    const pressured = [...C.onBall.values(), ...C.second.values()].some((q) => q !== p && hyp(q.pos.x - hb.x, q.pos.y - hb.y) < 6);
    const lane = exhausted && pressured && this.once(`lane${Math.floor(t)}${man.name}`, L.laneRead);
    const f = lane ? 0.72 : 0.8;
    let spot = { x: hb.x + (mb.x - hb.x) * f, y: hb.y + (mb.y - hb.y) * f };
    // help: a step toward the rim I defend
    if (hc && !lane) { const u = norm(hc.x - spot.x, hc.y - spot.y); spot = { x: spot.x + u.x * 2, y: spot.y + u.y * 2 }; }
    this.go(out, spot, { sprint: hyp(spot.x - p.pos.x, spot.y - p.pos.y) > 10, err: !lane });
  }
  // a pass thrown to him: no homing (directive 09 §14.2). Where his run takes him by its arrival is within reach of
  // the flight's planned point (the catch radius + the correction): he plays on; else he goes to meet it there. (An
  // ability pass that follows him needs nothing.)
  meetPass(out, F) {
    if (!F.T || F.mode !== 'assist') return false;
    const p = this.p, rem = Math.max(0, F.rem ?? 0);
    const at = { x: p.pos.x + (p.vel?.x || 0) * rem, y: p.pos.y + (p.vel?.y || 0) * rem };
    if (hyp(at.x - F.T.x, at.y - F.T.y) <= P('pass.catch.r', p) + P('pass.correct.max') * 0.5) return false;
    this.role = 'receive';
    this.aimAt(F.ball);
    this.go(out, F.T, { sprint: true, stop: 0.3, err: false });
    return true;
  }
  // situation 6: a pass in the air (seen leaving) whose line comes within block reach of me in the window my jump
  // would cover (press + block.active.from .. + block.active.to): jump it. Until then, step onto its line.
  laneReact(out) {
    const play = this.play, p = this.p, F = this.ai.coach.passF, b = F?.ball;
    if (!b || b.heldBy) return false;
    const pe = this.ai.observer.events(this, (ev) => ev.type === 'pass' && !play.engine.sameTeam(ev.who, p), 1.5)[0];
    if (!pe) return false;
    // (directive 09 §14.3: a free pass - to a spot, no receiver - is read by L.freeRead, once per pass)
    const freeP = F.mode === 'free' && !F.to;
    if (freeP) { const k = `free${pe.id}`, first = !this.mem.rolled.has(k); if (!this.once(k, this.L.freeRead)) return false; if (first) this.ai.stats.freeReads++; }
    const vx = b.vx || 0, vy = b.vy || 0, v2 = vx * vx + vy * vy;
    if (v2 < 25) return false;
    const rx = p.pos.x - b.x, ry = p.pos.y - b.y, tc = (rx * vx + ry * vy) / v2;
    if (tc < 0) return false;
    const miss = hyp(rx - vx * tc, ry - vy * tc);
    if (miss > 7 || tc > 1.2) return false;
    this.role = 'lane';
    const from = P('jump.load') + P('block.active.from'), to = P('jump.load') + P('block.active.to');
    if (miss < P('block.r') + 0.5 && tc >= from - 0.05 && tc <= to - 0.05 && this.can(ACT.JUMP) && this.once(`lane${pe.id}`, 0.5 + 0.5 * this.L.laneRead)) {
      this.why = 'pass in my lane: jump it'; this.press(ACT.JUMP, { toward: { x: b.x + vx * tc, y: b.y + vy * tc } });
    }
    // onto the line (the closest point), so the ball meets the jump
    this.go(out, { x: b.x + vx * tc, y: b.y + vy * tc }, { stop: 0.3, err: false });
    return true;
  }
  onLane(a, b, w) {
    const p = this.p.pos, dx = b.x - a.x, dy = b.y - a.y, L2 = dx * dx + dy * dy || 1, u = ((p.x - a.x) * dx + (p.y - a.y) * dy) / L2;
    if (u < 0.15 || u > 1) return false;
    return hyp(a.x + dx * u - p.x, a.y + dy * u - p.y) < w;
  }
  // the steal decision (situations 1, 2, 9): wait out the charges; never reach into a window seen (by difficulty)
  considerSteal(h, hb, est, second, dH) {
    const play = this.play, p = this.p, t = play.now(), L = this.L;
    if (!this.can(ACT.STEAL)) return;
    if (play.inbound?.is?.(h)) return;                                    // (the inbounder can't be stolen from)
    if (hb.z > 0.5) return;                                               // (in the air: that's a block)
    const ang = Math.atan2(hb.y - p.pos.y, hb.x - p.pos.x);
    const g = play.steal?.hitbox?.(p, h, ang);
    const reach = g ? g.d <= g.range + P('steal.lunge') * 0.7 && g.inCone : dH < P('steal.range');
    if (!reach) return;
    // (directive 10, A10) a handler whose SEEN Style move makes a reach a gift - ACE's Athletic Drive (a steal into it
    // breaks the stealer's ankles), GOLD's handles (dribble frames): respected like a dribble window (by difficulty)
    const sv = this.stylesView();
    if (sv?.threats?.some((th) => th.who === h && th.noSteal && th.live) && this.once(`noSteal${Math.floor(t * 2)}`, L.protRespect)) return;
    // (request 14 §29: a holder play.contest says no ordinary steal can touch - a cinematic, a ball shield, a committed
    // score - is respected like a dribble window, by difficulty)
    const cdec = play.contest?.preview?.('steal', { defender: p, target: h, ability: false });
    if (cdec && cdec.out !== 'open' && cdec.cls === 'committed' && this.once(`cine${Math.floor(t * 2)}`, L.protRespect ?? 1)) return;
    const prot = t < est.protUntil;
    // a teammate just reached (no second lunge on his heels), or we just lost the ball (settle first): QA F4
    const C = this.ai.coach, k = play.engine.teamOf(p);
    const hold = this.mates().length > 0 && (t - (C.reachT.get(k) ?? -Infinity) < P('ai.teamHold') || t - C.possT < P('ai.turnoverCalm'));
    let go = false, why = '';
    if (prot) {
      // a dribble seen running: respect it (a weaker brain reaches anyway: an ankle break coming)
      if (!hold && !this.once(`prot${est.lastBurst}`, L.protRespect)) { go = true; why = 'reached into a dribble (premature)'; }
    } else if (est.left === 0) {
      // the third dribble is gone: he has nothing (situation 2). The second defender of a double team waits a beat
      // after the window he saw (situation 9)
      const since = t - (est.protUntil === -Infinity ? -Infinity : est.protUntil);
      if (!second || since > P('ai.meta.duoDelay')) { go = true; why = second ? 'second defender: protection over, steal' : 'no dribbles left: steal'; }
    } else if (!hold) {
      // he still has dribbles: patience. A rush now and then (premature; by difficulty)
      const kk = Math.floor(t / Math.max(0.05, L.think));
      // (alone in a duel there is no help to wait for: the pressure is all his, + ai.duelPress per second)
      let rate = this.recovery ? 0 : L.stealRush + (this.mates().length ? 0 : P('ai.duelPress'));
      // (directive 09 §10: a person who stands with the ball and never dribbles - idle, away - is pressed. Seen: his
      // body still, no dribble or catch seen for STILL_T s. Only a human handler: the AI's own set-up stands on purpose)
      if (!this.recovery && this.ai.human(h) && hyp(hb.vx || 0, hb.vy || 0) < 1.5) {
        const O = this.ai.observer, got = O.last(this, h, 'gotBall');
        const since = t - Math.max(est.lastBurst ?? -Infinity, got ? got.t0 : -Infinity);
        if (since > STILL_T) rate += STILL_PRESS;
      }
      if (this.once(`rush${kk}`, 1 - Math.exp(-rate * L.think))) { go = true; why = 'reached with dribbles left (premature)'; }
    }
    if (!go) return;
    C.reachT.set(k, t);
    this.why = why;
    this.aimAt(hb);
    this.press(ACT.STEAL, {});
  }

  // ================================================================ LOOSE BALLS AND SHOTS IN THE AIR
  looseBall(out, think) {
    const play = this.play, p = this.p, C = this.ai.coach, b = C.ball;
    this.mem.had = false;
    if (!b) return;
    this.aimAt(b);
    if (C.chasers.has(p) || C.rebounders.has(p)) {
      this.role = C.chasers.has(p) ? 'chase' : 'rebound';
      let T;
      if (C.shotLive) { const c = b.shot.hoop ? rimOf(b.shot.hoop) : b; const u = norm(p.pos.x - c.x, p.pos.y - c.y); T = { x: c.x + u.x * 4, y: c.y + u.y * 4 }; }
      else if (C.passF?.T && !C.passF.to) T = C.passF.T;                  // a free pass: where it was thrown
      else {
        const lead = clamp(hyp(b.x - p.pos.x, b.y - p.pos.y) / 25, 0, 0.6);
        T = { x: b.x + (b.vx || 0) * lead, y: b.y + (b.vy || 0) * lead };
      }
      this.go(out, T, { sprint: true, stop: 0.2, err: false });
      // a high loose ball overhead: jump for it
      if (think && !C.shotLive && b.z > 6 && b.z < 11 && hyp(b.x - p.pos.x, b.y - p.pos.y) < 3 && this.can(ACT.JUMP)) { this.why = 'jump for the loose ball'; this.press(ACT.JUMP, { toward: { x: b.x, y: b.y } }); }
      return;
    }
    // the others: back to their spots (the team that last had it spaces, the other gets back)
    this.role = 'hold';
    const mineLast = C.lastTeam != null && C.lastTeam === play.engine.teamOf(p);
    const hoop = this.hoop(), c = this.rim(hoop);
    if (!c) return;
    if (mineLast && !C.shotLive) this.go(out, this.spotFor(hoop, c, this.mates().length + 1));
    else {
      const dh = play.engine.defendHoop?.(p) || null, man = this.ai.coach.assign.get(p);
      const dc = dh ? rimOf(dh) : c;
      const ref = man ? this.seenBody(man) : b;
      this.go(out, { x: (ref.x * 2 + dc.x) / 3, y: (ref.y * 2 + dc.y) / 3 }, { sprint: true });
    }
  }
}
