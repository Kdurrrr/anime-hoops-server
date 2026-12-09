// The one defensive resolution (request 14 §15, §28, §29; docs/anime/play-defense.md §8). Every way a defender's
// action can move SOMEONE ELSE's ball is decided here, once, against the target's state now: the ordinary jump block
// and the airborne steal "deflect" (block.js, steal.js), the ordinary and ability steal (steal.js), the ability pull
// (loose.js), every Style's knock / rip / capture (play.ball.loose and play.ball.transfer are gated in play/index.js:
// a Style call without a decision goes through attempt() there), the AI (it presses the same actions; preview() is
// its read). The engine's own hand contact and catches never touch the game ball while the play layer is on (steal.js
// vetoes every hand through addHandFilter, ball.js every catch of the live ball through addCatchRule): there is no
// second, generic handler that could award a contradictory outcome.
//
//   install(play) -> play.contest
//     attempt(kind, { defender, target, ball, held, ability, attack, counter, tier, pierce, quiet }) -> decision
//         kind: 'block' (a block volume: ordinary jump or ability), 'tip' (a ball in the air, the block rules),
//               'deflect' (an ordinary steal at an airborne holder: the ordinary block rules), 'steal' (a steal at a
//               grounded holder), 'knock' / 'take' (a Style ability knocking the ball out / taking it: an airborne
//               finisher is protected by his ability-block windows, anyone by knock.ball; a take off a grounded holder
//               by his steal.ability windows too), 'pull' (Lucky Pull); a steal into a reserved ball: 'reserved'
//         target: the athlete whose protection counts (the holder, or the shooter of a released shot); ball: the free
//         ball (its release's ctx.protect counts too); attack: a play/guard.js attack id (its 'pass' rules and tier
//         apply); counter: the special counter's id (a block volume's source - else the defender's running ability
//         and Zone ids are tried); tier >= DEV_TIER: the developer-authorised exception, nothing stops it
//         -> { out: 'open' | 'refused' | 'punish' | 'harden', why, window, harden: { mul, needApex, needSide }, cls }
//            cls: the interaction class that decided (CONTEST_CLASS below)
//     preview(kind, o) -> the same decision, not counted (the AI's read, overlays)
//     classOf(p) -> the class protecting p against an ordinary block right now
//     stats() -> { attempts, open, refused, punish, harden, protectedLoss, refunds }, log (the last 32 non-open)
//   Events: 'play:contest' { who: target, by: defender, kind, out, why, cls } (refused / punished, not quiet),
//           EV.INTEGRITY { kind: 'protectedLoss' } and 'ability:refund' when a protected holder lost the ball on a
//           path that skipped this resolution (the engine called directly): the protected move is refunded.
//
// The six classes (spec §15) are windows + rules, never one invulnerable flag:
//   ordinary      no window                              a legitimate ordinary block / steal lands
//   hardened      PROT.BLOCK, kind PROT_KIND.HARDEN       an ordinary block lands only from the front, near its apex,
//                                                         with a smaller reach (w.harden); ability blocks as usual
//   protected     a window of the attack's category      ordinary (or ability) interactions of that category refused
//   counterOnly   protected + w.counters                 only the listed special counters go through
//   committed     PROT.CINE / score.cine / PROT.BALL, or a committed score transaction: nothing below DEV_TIER
//   dev           an attack with tier >= DEV_TIER         (Skarp's Thunder Clap) goes through everything
import { P } from '../parity/index.js';
import { ACT, EV, PROT, PROT_KIND, CAUSE, approachSide } from './contracts.js';
import { GUARD_CATS, guardRule, attackOf } from './guard.js';

export const DEV_TIER = 9;
export const CONTEST_CLASS = Object.freeze({ ORDINARY: 'ordinary', HARDENED: 'hardened', PROTECTED: 'protected', COUNTER: 'counterOnly', COMMITTED: 'committed', DEV: 'dev' });
// a hardened window without its own numbers: 60% of the reach, the front only, within 25% of the apex
export const HARDEN_DEFAULT = Object.freeze({ mul: 0.6, needApex: 0.75, needSide: 'front' });
const HARD = Object.freeze([PROT.BALL, PROT.CINE, GUARD_CATS.SCORE_CINE]);
const covers = (wcat, cat) => wcat === cat || wcat === '*' || (wcat.endsWith('.*') && cat.startsWith(wcat.slice(0, -1)));
const mergeHarden = (a, w) => {
  const h = { ...HARDEN_DEFAULT, ...(w.harden || {}) };
  return a ? { mul: Math.min(a.mul, h.mul), needApex: Math.max(a.needApex, h.needApex), needSide: a.needSide === 'front' || h.needSide === 'front' ? 'front' : h.needSide } : h;
};

export function install(play) {
  const E = play.engine, now = () => play.now();
  const counts = { attempts: 0, open: 0, refused: 0, punish: 0, harden: 0, protectedLoss: 0, refunds: 0 };
  const log = [];
  const isAthlete = (x) => !!x && !!x.pos && 'ball' in x;
  const finishing = (q) => play.actions.is(q, ACT.DUNK) || play.actions.is(q, ACT.LAYUP);
  const airborne = (q) => q.grounded === false || (q.z || 0) > 0.3;

  function catsFor(kind, o, q) {
    switch (kind) {
      case 'block': case 'tip': return [o.ability ? PROT.BLOCK_ABILITY : PROT.BLOCK];
      // (an ordinary steal at an airborne holder: the block rules - and, when he is not shooting or finishing (a
      // scripted drive / leap with the ball), his steal frames too: the steal key never goes round them)
      case 'deflect': return q && !finishing(q) && !play.actions.is(q, ACT.SHOOT) ? [PROT.BLOCK, PROT.STEAL] : [PROT.BLOCK];
      case 'steal': return [o.ability ? PROT.STEAL_ABILITY : PROT.STEAL];
      case 'pull': return [PROT.RECOVER_ABILITY];
      // (q14-protect3: a Style TAKING the ball off a grounded holder is an ability steal - his steal.ability frames
      // refuse it, as they refuse steal.resolveAbility; a knock only knocks)
      case 'knock': return q && (finishing(q) || airborne(q)) ? [PROT.BLOCK_ABILITY, GUARD_CATS.KNOCK] : [GUARD_CATS.KNOCK];
      case 'take': return q && (finishing(q) || airborne(q)) ? [PROT.BLOCK_ABILITY, GUARD_CATS.KNOCK] : [GUARD_CATS.KNOCK, PROT.STEAL_ABILITY];
      default: return [];
    }
  }
  // the defender's counter ids: the volume's own, the attack, his running abilities and his Zone
  function counterIds(o, by) {
    const out = [];
    if (o.counter) out.push(o.counter);
    if (o.attack) out.push(o.attack);
    const L = play.layer;
    if (by && L) {
      try { for (const r of L.abilities?.running?.(by) || []) out.push(r.ab.id); } catch { /* (no runtime) */ }
      if (by.anime?.zone?.active && by.anime.zoneId) out.push(by.anime.zoneId);
    }
    return out;
  }
  function decide(kind, o = {}) {
    const q = o.target || null, by = o.defender || null, t = o.at ?? now();
    const A = o.attack ? attackOf(o.attack) : null;
    const res = { out: 'open', why: null, window: null, harden: null, cls: CONTEST_CLASS.ORDINARY, kind };
    if ((o.tier ?? A?.tier ?? 0) >= DEV_TIER) { res.cls = CONTEST_CLASS.DEV; return res; }
    const T = q ? play.score?.committedOf?.(q) : null;
    if (T) return { ...res, out: 'refused', why: 'committed', cls: CONTEST_CLASS.COMMITTED };
    // (q14-protect3: a steal into a ball held by a reservation that guards it - the transfer would be refused by the
    // reserve's ball gate: the steal is refused HERE, once, and answers 'reserved' instead of failing silently)
    if (kind === 'steal' && q?.ball && by && !E.sameTeam(by, q) && play.reserve?.ballGate?.(q, by, 'steal', {})) return { ...res, out: 'refused', why: 'reserved', cls: CONTEST_CLASS.COMMITTED };
    const cats = catsFor(kind, o, q), steal = kind === 'steal';
    let cset = null;
    let hard = null, soft = null, punish = null, harden = null;
    for (const w of q?.play?.prot || []) {
      if (!(t >= w.t0 - 1e-12 && t < w.t1 - 1e-12)) continue;
      const hc = HARD.find((c) => covers(w.cat, c)) || null, cc = hc ? null : cats.find((c) => covers(w.cat, c)) || null;
      if (!hc && !cc) continue;
      if (o.pierce && (o.pierce.includes(w.kind) || o.pierce.includes(w.cat))) continue;
      if (w.counters) { cset ||= counterIds(o, by); if (cset.some((c) => w.counters.includes(c))) continue; }
      const rule = o.attack ? guardRule(o.attack, w.cat) || guardRule(o.attack, w.kind) : null;
      if (rule === 'pass') continue;
      if (hc) { hard ||= w; continue; }
      if (steal && w.exposed && by?.pos && q?.pos && w.exposed.includes(approachSide(q.pos, by.pos, q.facing ?? 0, P('steal.sides')))) continue;
      if (w.kind === PROT_KIND.HARDEN) {
        if (!o.ability && (kind === 'block' || kind === 'tip')) harden = mergeHarden(harden, w);
        else soft ||= w;
        continue;
      }
      if (rule === 'punish' || (steal && w.kind === PROT_KIND.DRIBBLE)) { punish ||= w; continue; }
      soft ||= w;
    }
    if (hard) return { ...res, out: 'refused', why: hard.cat, window: hard, cls: hard.cat === PROT.BALL ? CONTEST_CLASS.PROTECTED : CONTEST_CLASS.COMMITTED };
    if (punish) {
      if (play.protect.immune(by, CAUSE.FAILED_STEAL_ANKLE)) return { ...res, out: 'refused', why: punish.kind, window: punish, cls: CONTEST_CLASS.PROTECTED };
      return { ...res, out: 'punish', why: punish.kind, window: punish, cls: CONTEST_CLASS.PROTECTED };
    }
    if (soft) return { ...res, out: 'refused', why: soft.kind || 'protected', window: soft, cls: soft.counters ? CONTEST_CLASS.COUNTER : CONTEST_CLASS.PROTECTED };
    // a released ball: its release's own protection (a protected shot's ball)
    if (o.ball && !o.held) {
      const st = play.ball?.state?.();
      const pr = st?.ball === o.ball ? st.ctx?.protect : null;
      if (pr && (pr.has(PROT.BALL) || cats.some((c) => pr.has(c)))) return { ...res, out: 'refused', why: 'ball', cls: CONTEST_CLASS.PROTECTED };
    }
    if (harden) return { ...res, out: 'harden', why: 'hardened', harden, cls: CONTEST_CLASS.HARDENED };
    return res;
  }
  function attempt(kind, o = {}) {
    const d = decide(kind, o);
    counts.attempts++; counts[d.out] = (counts[d.out] || 0) + 1;
    if ((d.out === 'refused' || d.out === 'punish') && !o.quiet) {
      log.push({ t: now(), kind, out: d.out, why: d.why, cls: d.cls, who: o.target?.name ?? null, by: o.defender?.name ?? null }); if (log.length > 32) log.shift();
      play.emit('play:contest', { who: o.target || null, by: o.defender || null, kind, out: d.out, why: d.why, cls: d.cls });
    }
    return d;
  }
  function classOf(p) { return decide('block', { target: p, ability: false }).cls; }

  // ---------------------------------------------------------------- the ball gates (play/index.js wraps loose / transfer)
  // A Style's call that comes without a decision (opts.contest) is decided here; an allowed one leaves a pass token so
  // the safety net below knows it was legitimate.
  let pass = null;
  const allow = (who) => { pass = { who, t: now() }; return null; };
  const COLLECT = new Set(['recover', 'rebound', 'collect', 'wall', 'catch', 'restart', 'handoff']);
  function holderOf(ball) {
    if (isAthlete(ball)) return ball.ball ? ball : null;
    if (ball && !play.world.balls.includes(ball)) return play.world.athletes.find((a) => a.ball === ball) || null;
    return null;
  }
  function gateLoose(ball, opts = {}) {
    const by = opts.by || null;
    const holder = holderOf(ball);
    if (opts.contest || !by) return allow(holder);
    if (holder) {
      if (by === holder || E.sameTeam(by, holder)) return allow(holder);
      const d = attempt('knock', { defender: by, target: holder, ability: true, attack: opts.attack || null, counter: opts.counter || null });
      return d.out === 'open' || d.out === 'harden' ? allow(holder) : 'protected';
    }
    const free = () => { try { return E.gameBalls().filter((x) => !x.heldBy); } catch { return []; } };
    const fb = ball && play.world.balls.includes(ball) ? ball : !ball ? free().slice(-1)[0] || null : null;
    const sh = fb?.shot && !fb.shot.judged ? fb.shot.by : null;
    if (sh && isAthlete(sh) && sh !== by && !E.sameTeam(by, sh)) {
      const d = attempt('tip', { defender: by, target: sh, ball: fb, held: false, ability: true, attack: opts.attack || null, counter: opts.counter || null });
      if (d.out !== 'open' && d.out !== 'harden') return 'protected';
    }
    return allow(null);
  }
  function gateTransfer(from, to, how, opts = {}) {
    if (opts.contest || how === 'restart' || !isAthlete(to)) return allow(isAthlete(from) ? from : null);
    if (isAthlete(from)) {
      if (!from.ball || from === to || E.sameTeam(from, to)) return allow(from);
      // (a reservation that holds the victim decided at its take: its own transfers are its transaction)
      if (opts.reservation?.who?.includes?.(from)) return allow(from);
      const d = attempt('take', { defender: to, target: from, ability: true, attack: opts.attack || null, counter: opts.counter || null });
      return d.out === 'open' || d.out === 'harden' ? allow(from) : 'protected';
    }
    const fb = from && play.world.balls.includes(from) ? from : null;
    const sh = fb?.shot && !fb.shot.judged ? fb.shot.by : null;
    if (sh && isAthlete(sh) && !COLLECT.has(how) && !E.sameTeam(to, sh)) {
      const d = attempt('tip', { defender: to, target: sh, ball: fb, held: false, ability: true, attack: opts.attack || null, counter: opts.counter || null });
      if (d.out !== 'open' && d.out !== 'harden') return 'protected';
    }
    return allow(null);
  }
  const clearPass = () => { pass = null; };

  // ---------------------------------------------------------------- the safety net: a protected loss
  // The engine reports every change of hands ('possession'). A holder who loses the ball from his hands to an
  // opponent on a path that skipped the gates above, while a window refuses that very attack, lost it illegitimately:
  // the integrity record counts it and his protected move (a committed one-use / awakened / ultimate run) is refunded.
  function refundRuns(p, why) {
    const L = play.layer; let n = 0;
    for (const run of L?.abilities?.running?.(p) || []) {
      const ab = run.ab;
      if (!run.committed || run.refunded) continue;
      if (!(Number.isFinite(ab.uses) || ['awakened', 'ultimate'].includes(ab.kind))) continue;
      const st = L.abilities.stateOf(p, ab);
      st.charges = Math.min(st.chargesMax, st.charges + 1);
      if (Number.isFinite(st.usesMax)) st.uses = Math.min(st.usesMax, st.uses + 1);
      if (st.charges >= st.chargesMax) st.cd = 0;
      run.refunded = true; n++; counts.refunds++;
      play.bus.emit('ability:refund', { who: p, ab, slot: run.slot, why });
    }
    return n;
  }
  const offPoss = play.bus.on('possession', (e) => {
    const from = e.from;
    if (!isAthlete(from) || !e.who || e.who === from || E.sameTeam(e.who, from)) return;
    if (play.ball?.state?.().owner !== from) return;                      // (a free ball grabbed: not a hand loss)
    if (pass && pass.who === from && Math.abs(pass.t - now()) < 1e-9) return;
    const d = decide('knock', { target: from, defender: e.who, ability: true });
    if (d.out !== 'refused') return;
    counts.protectedLoss++;
    play.emit(EV.INTEGRITY, { who: from, kind: 'protectedLoss', by: e.who, how: e.how || null, cat: d.window?.cat ?? d.why });
    refundRuns(from, 'protectedLoss');
  });

  return {
    attempt, preview: decide, classOf, gateLoose, gateTransfer, clearPass, refundRuns, HARDEN_DEFAULT, DEV_TIER,
    stats: () => ({ ...counts }), log,
    reset() { pass = null; log.length = 0; for (const k of Object.keys(counts)) counts[k] = 0; },
    dispose() { offPoss(); },
  };
}
