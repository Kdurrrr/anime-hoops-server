// THIEF on the Styles layer (directive 10 §9, §20 "Thief"; docs/anime/thief.md): the registry and metadata, the Move
// Viewer (the X, only opponents, only what was used), Pillage (an independent stolen instance; a source-specific
// suppression that keeps the victim's cooldown underneath and expires; teammates never; unused moves never; awakened
// moves never; Limited Styles refused unless Devour / Total Theft; the exclusion tables; recursion), its cooldown rule,
// cleanup on unequip / disconnect / match end, two Thieves on one victim, Rough Play (whiff, hit, loose ball), Stolen
// Dribble -> Stolen Drive (the 3-7 ft stun rule; the burst with nobody there), Total Theft (<= 15 s, ends with the
// Awakening, no cooldown, Limited allowed, nothing stays), It's Mine (its requirements, the take), Devour (the meters
// once, the configured gain), the AI hints, a determinism hash and the no-leak sweep. Every sim test watches possession.
//   node tools/anime-test.mjs thief
import { makeSim } from './harness.js';
import { HOOPS } from '../../config.js';
import { getStyle, validateStyle, getZone, registerStyle } from '../core/style.js';
import { getAbility, registerAbility, cooldownKey, resolveEntry } from '../core/ability.js';
import { canSteal, getTheftPolicy } from '../core/theft.js';
import * as TH from '../styles/thief/index.js';
import { IDS, TOAST, PILLAGE, ROUGH, DRIBBLE, DRIVE, TOTAL_THEFT, ITS_MINE, DEVOUR, POLICY, AWAKEN } from '../styles/thief/config.js';
import { AI, COUNTER, PERSONALITY } from '../styles/thief/ai.js';

const NO_STOP = { stopAtOver: false };
const H0 = HOOPS[0];
const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);
const D2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// ---------------------------------------------------------------- two hidden victim Styles (this file only)
// thvt: an ordinary Style - jab (base, 10 s) with a follow-up jab2, long (a 2 s base move), big (awakened)
// thvl: a LIMITED Style - its jab
registerAbility({ id: 'thvt.jab', name: 'THVT JAB', kind: 'base', cooldown: 10, phases: [['go', 0.1]], followups: { ok: 'thvt.jab2' }, followupWindow: 3 });
registerAbility({ id: 'thvt.jab2', name: 'THVT JAB 2', kind: 'followup', cooldown: 0, phases: [['go', 0.1]] });
registerAbility({ id: 'thvt.long', name: 'THVT LONG', kind: 'base', cooldown: 20, overlap: true, phases: [['go', 2]] });
registerAbility({ id: 'thvt.big', name: 'THVT BIG', kind: 'awakened', cooldown: 0, uses: 1, phases: [['go', 0.1]] });
registerStyle({ id: 'thvt', name: 'THVT', hidden: true, slots: { a1: 'thvt.jab', a2: 'thvt.long' }, zones: [], awakening: { id: 'thvt.awaken', name: 'THVT', requires: null, dur: 30, slots: { a3: 'thvt.big' } } });
registerAbility({ id: 'thvl.jab', name: 'THVL JAB', kind: 'base', cooldown: 12, phases: [['go', 0.1]] });
registerStyle({ id: 'thvl', name: 'THVL', hidden: true, limited: true, slots: { a1: 'thvl.jab' }, zones: [] });

function watch(sim) {
  const W = { substeps: 0, double: 0, lost: 0, extra: 0, n0: null };
  sim.world.stages.push((w) => {
    W.substeps++;
    const hs = w.athletes.filter((a) => a.ball);
    if (hs.length > 1) W.double++;
    const n = sim.balls.filter((b) => !b.test).length + hs.length;
    if (W.n0 == null) W.n0 = n;
    if (n < W.n0) W.lost++; if (n > W.n0) W.extra++;
  });
  W.ok = () => W.double === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ substeps: W.substeps, double: W.double, lost: W.lost, extra: W.extra });
  return W;
}
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: sim.layer.now(), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// a practice court: you (THIEF, team 0) at `at`, and the listed athletes [{ name, x, y, team, ball, face, style }]
async function court({ seed = 7, ball = false, at = null, face = 0, others = [], play = false, style = 'thief' } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style, ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const out = { sim, p, L: sim.layer, E: sim.layer.engine };
    for (const o of others) {
      const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', ball: !!o.ball, facing: o.face ?? 0, style: o.style });
      a.animeTeam = o.team ?? 1; out[o.name] = a;
    }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, at?.x ?? H0.x + 25, at?.y ?? H0.y, face);
    for (const o of others) place(sim, out[o.name], o.x, o.y, o.face ?? Math.PI);
    sim.run(0.05, null, NO_STOP);
    out.W = watch(sim);
    out.run = (s) => sim.run(s, null, NO_STOP);
    return await fn(out);
  } finally { sim.dispose(); }
}
const X0 = H0.x + 25, Y0 = H0.y;
const cd = (L, q, id) => { const st = q.anime.abil.get(cooldownKey(id)); return st ? r3(st.charges < st.chargesMax ? st.cd : 0) : 0; };
const awaken = (o, who = o.p) => { who.anime.meter.awaken = 1; return o.L.meters.awaken(who); };
const zoneOn = (o, who = o.p) => { who.anime.meter.zone = 1; return o.L.meters.zone(who); };
// a victim uses a slot and the move plays out
const use = (o, q, slot = 'a1', s = 0.25) => { const r = o.L.activate(q, slot, {}); o.run(s); return r; };
// Thief pillages (aimed at q)
const pillage = (o, q, s = 0.6) => { const r = o.L.activate(o.p, 'a1', { who: q }); o.run(s); return r; };

export const tests = {
  // ---------------------------------------------------------------- the registry, slots, metadata
  async registry() {
    const S = getStyle('thief'), bad = validateStyle('thief');
    const ids = [IDS.pillage, IDS.roughPlay, IDS.stolenDribble, IDS.stolenDrive, IDS.totalTheft, IDS.itsMine];
    const abs = Object.fromEntries(ids.map((id) => { const a = getAbility(id); return [id, a ? { kind: a.kind, cd: a.cooldown, icon: !!a.icon, desc: !!a.desc } : null]; }));
    const onB = resolveEntry(S.slots.a2, { ball: {} }), offB = resolveEntry(S.slots.a2, { ball: null });
    const shared = cooldownKey(IDS.roughPlay) === cooldownKey(IDS.stolenDribble) && cooldownKey(IDS.roughPlay) === `#cd:${IDS.sharedV}`;
    const steals = getAbility(IDS.pillage).steals === true && getAbility(IDS.totalTheft).steals === true;
    const policies = Object.values(POLICY).every((id) => !!getTheftPolicy(id));
    const rec = canSteal(IDS.pillage, { policy: POLICY.totalTheft, expand: ['on'] }) === 'recursive' && canSteal(IDS.totalTheft, { policy: POLICY.totalTheft, expand: ['on'] }) === 'recursive';
    const ok = !!S && (!bad || !bad.length) && S.awakening?.cine === IDS.cine && S.awakening.requires?.ball === 'own' && S.awakening.dur === AWAKEN.dur
      && S.slots.a1 === IDS.pillage && onB === IDS.stolenDribble && offB === IDS.roughPlay && S.awakening.slots.a3 === IDS.itsMine
      && typeof S.awakening.slots.a1 === 'function' && !!getZone(IDS.devour) && S.zones[0] === IDS.devour
      && ids.every((id) => abs[id] && abs[id].icon && abs[id].desc) && abs[IDS.stolenDrive].kind === 'followup'
      && abs[IDS.totalTheft].kind === 'awakened' && abs[IDS.itsMine].kind === 'ultimate' && shared && steals && policies && rec
      && ids.every((id) => AI[id]) && !!AI.awaken && !!AI.zone && typeof COUNTER.threats === 'function' && !!PERSONALITY;
    return { ok, bad, abs, onB, offB, shared, steals, policies, rec };
  },

  // ---------------------------------------------------------------- MOVE VIEWER: the X, only opponents, only used moves
  async moveViewer() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }, { name: 'Mate', x: X0, y: Y0 + 8, style: 'thvt', team: 0 }] }, (o) => {
      const before = TH.moveViewer(o.L, o.p).map((x) => ({ who: x.who.name, x: x.x, toast: x.toast }));
      use(o, o.Mate);                                  // a teammate's move: never listed
      use(o, o.Vic);
      const after = TH.moveViewer(o.L, o.p).map((x) => ({ who: x.who.name, x: x.x, name: x.name, stealable: x.stealable }));
      const ok = before.length === 1 && before[0].who === 'Vic' && before[0].x && before[0].toast === TOAST.noMove
        && after.length === 1 && !after[0].x && after[0].name === 'THVT JAB' && after[0].stealable && o.W.ok();
      return { ok, before, after };
    });
  },

  // ---------------------------------------------------------------- Pillage: refusals with the official toasts
  async pillageRefusals() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }, { name: 'Mate', x: X0 + 6, y: Y0, style: 'thvt', team: 0 }, { name: 'Lim', x: X0 + 12, y: Y0 + 6, style: 'thvl' }] }, (o) => {
      const fails = listen(o.sim, ['ability:fail']);
      const noMove = o.L.activate(o.p, 'a1', { who: o.Vic });
      use(o, o.Mate);
      const mate = o.L.activate(o.p, 'a1', { who: o.Mate });     // (a teammate is never a target: the aim picks Vic)
      o.run(0.6);
      const stoleFromMate = !!o.L.theft.stolenIn(o.p, 'a1');
      use(o, o.Lim);
      const lim = o.L.activate(o.p, 'a1', { who: o.Lim });
      const texts = fails.filter((e) => e.who === o.p).map((e) => e.text || e.reason);
      const ok = !noMove.ok && noMove.reason === TOAST.noMove && !mate.ok && !stoleFromMate && !lim.ok && lim.reason === TOAST.limited;
      return { ok, noMove: noMove.reason, mate: mate.reason, lim: lim.reason, texts };
    });
  },

  // ---------------------------------------------------------------- Pillage: the stolen instance and the suppression
  async pillageSteals() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      const q = o.Vic;
      use(o, q);
      o.run(3.2);                                         // (past jab2's follow-up window: C is jab again)
      const vcd0 = cd(o.L, q, 'thvt.jab');
      const ev = listen(o.sim, ['thief:stolen', 'ability:suppress', 'ability:restore']);
      const r = pillage(o, q);
      const held = o.L.theft.stolenIn(o.p, 'a1');
      const vCheck = o.L.abilities.check(q, 'a1');
      const vLong = o.L.abilities.check(q, 'a2');                 // unrelated moves stay
      const vcd1 = cd(o.L, q, 'thvt.jab');
      const sup = o.L.abilities.suppressedOf(q, 'thvt.jab');
      const pcd0 = cd(o.L, o.p, IDS.pillage);
      // the stolen instance is independent: ready on Thief while the victim's own record still cools
      const tcd = cd(o.L, o.p, 'thvt.jab');
      const u = o.L.activate(o.p, 'a1', {});
      o.run(0.3);
      const pcd1 = cd(o.L, o.p, IDS.pillage);
      const f = o.L.abilities.current(o.p, 'a1');                 // its own follow-up came with it
      const vcd2 = cd(o.L, q, 'thvt.jab');
      // the suppression runs out (the victim's cooldown kept underneath, + suppressExtra)
      o.run(sup.left + 0.2);
      const after = o.L.abilities.suppressedOf(q, 'thvt.jab');
      const vReady = o.L.abilities.check(q, 'a1');
      const ok = r.ok && held?.id === 'thvt.jab' && held.from === q && !vCheck.ok && vCheck.reason === 'stolen' && vLong.ok
        && Math.abs(vcd1 - vcd0) < 0.7 && sup && Math.abs(sup.left - (vcd0 + PILLAGE.suppressExtra)) < 1 && pcd0 === 0 && tcd === 0
        && u.ok && Math.abs(pcd1 - PILLAGE.cooldown) < 0.5 && f === 'thvt.jab2' && vcd2 < vcd1 && !after && vReady.ok
        && ev.some((e) => e.type === 'ability:restore' && e.why === 'time') && o.W.ok();
      return { ok, r: r.reason, held: held && { id: held.id, from: held.from?.name }, vCheck: vCheck.reason, vLong: vLong.ok, vcd0, vcd1, vcd2, sup: sup && r3(sup.left), pcd0, pcd1, tcd, f, after: !!after, vReady: vReady.ok || vReady.reason };
    });
  },

  // ---------------------------------------------------------------- Pillage: follow-up -> its origin, never the follow-up itself
  async followupRoot() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      use(o, o.Vic); use(o, o.Vic);                       // jab, then its follow-up jab2
      const last = o.L.history.last(o.Vic)?.abilityId;
      const j = TH.judge(o.L, o.p, o.Vic);
      const ok = last === 'thvt.jab2' && j.ok && j.root === 'thvt.jab';
      return { ok, last, root: j.root };
    });
  },

  // ---------------------------------------------------------------- restrictions: awakened, Limited (+ the expansions), exclusions, recursion
  async restrictions() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }, { name: 'Lim', x: X0 + 12, y: Y0 + 6, style: 'thvl' }, { name: 'Thf', x: X0 + 10, y: Y0 - 6, style: 'thief' }] }, (o) => {
      awaken(o, o.Vic); o.run(0.1);
      use(o, o.Vic, 'a3');
      const aw = TH.judge(o.L, o.p, o.Vic);
      use(o, o.Lim);
      const lim0 = TH.judge(o.L, o.p, o.Lim);
      zoneOn(o); o.run(0.05);
      const limDev = TH.judge(o.L, o.p, o.Lim);
      // another Thief: excluded in every table
      use(o, o.Thf, 'a2', 0.9);
      const thf = TH.judge(o.L, o.p, o.Thf);
      // Devour's own table is longer (the wiki's list): a Style named there is refused only in that mode
      const devCopy = canSteal('copycat.flowstep', { policy: POLICY.devour, expand: ['on'] });
      const ttCopy = canSteal('copycat.flowstep', { policy: POLICY.totalTheft, expand: ['on'] });
      const ordFlash = canSteal('flash.dash', { policy: POLICY.ordinary });
      const ok = !aw.ok && aw.toast === TOAST.awakened && !lim0.ok && lim0.toast === TOAST.limited && limDev.ok
        && !thf.ok && thf.toast === TOAST.excluded && devCopy === 'style excluded' && ttCopy === 'style excluded' && ordFlash === null;
      return { ok, aw: aw.toast, lim0: lim0.toast, limDev: limDev.ok, thf: thf.toast || thf.reason, devCopy, ttCopy, ordFlash };
    });
  },

  // ---------------------------------------------------------------- a stolen instance is never stolen again
  async noRecursion() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      use(o, o.Vic);
      pillage(o, o.Vic);
      o.L.activate(o.p, 'a1', {}); o.run(0.3);            // Thief uses the stolen jab: his history has a stolen entry
      const e = o.L.history.last(o.p, { filter: (x) => x.abilityId === 'thvt.jab' });
      // straight through the core: the stolen instance is refused for anyone
      const r = o.L.theft.steal(o.Vic, o.p, 'thvt.jab', { policy: POLICY.totalTheft, expand: ['on'] });
      const ok = e?.lineage?.acquiredBy === 'steal' && !r.ok && r.reason === 'stolen instance';
      return { ok, lineage: e?.lineage, r: r.reason };
    });
  },

  // ---------------------------------------------------------------- an unused stolen move runs out (and Pillage's short cooldown)
  async unusedExpires() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      use(o, o.Vic);
      pillage(o, o.Vic);
      const held = !!o.L.theft.stolenIn(o.p, 'a1');
      o.run(PILLAGE.hold + 0.3);
      const after = o.L.theft.stolenIn(o.p, 'a1'), cur = o.L.abilities.current(o.p, 'a1'), pcd = cd(o.L, o.p, IDS.pillage);
      const ok = held && !after && cur === IDS.pillage && Math.abs(pcd - (PILLAGE.unusedCooldown - 0.3)) < 0.5;
      return { ok, held, after: !!after, cur, pcd };
    });
  },

  // ---------------------------------------------------------------- cleanup: unequip, disconnect (leave), match end
  async cleanup() {
    const one = (how) => court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      use(o, o.Vic); pillage(o, o.Vic);
      const sup0 = !!o.L.abilities.suppressedOf(o.Vic, 'thvt.jab');
      if (how === 'unequip') o.L.unequip(o.p);
      else o.L.cleanupSource(o.p, how);
      const sup1 = o.L.abilities.suppressedOf(o.Vic, 'thvt.jab'), c = o.L.abilities.check(o.Vic, 'a1');
      return { sup0, sup1: !!sup1, vic: c.ok || c.reason };
    });
    const res = { unequip: await one('unequip'), leave: await one('leave'), matchEnd: await one('matchEnd') };
    const ok = Object.values(res).every((x) => x.sup0 && !x.sup1 && x.vic !== 'stolen');
    return { ok, res };
  },

  // ---------------------------------------------------------------- two Thieves, one victim: two identifiable sources, nobody left locked
  async multipleThieves() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }, { name: 'T2', x: X0, y: Y0 + 6, style: 'thief', team: 0 }] }, (o) => {
      use(o, o.Vic);
      const a = pillage(o, o.Vic);
      const b = o.L.activate(o.T2, 'a1', { who: o.Vic }); o.run(0.6);
      const sups = o.L.abilities.suppressions(o.Vic).map((e) => ({ by: e.by?.name, source: e.source, left: r3(e.left) }));
      o.L.unequip(o.p);
      const mid = o.L.abilities.suppressions(o.Vic).map((e) => e.by?.name);
      o.L.unequip(o.T2);
      const end = o.L.abilities.suppressions(o.Vic).length;
      const ok = a.ok && b.ok && sups.length === 2 && new Set(sups.map((s) => s.by)).size === 2 && sups.every((s) => s.left <= 45 + 1e-6)
        && mid.length === 1 && mid[0] === 'T2' && end === 0 && o.L.abilities.check(o.Vic, 'a1').reason !== 'stolen';
      return { ok, a: a.ok, b: b.ok || b.reason, sups, mid, end };
    });
  },

  // ---------------------------------------------------------------- Rough Play: whiff (full shared cooldown), hit, loose ball
  async roughWhiff() {
    return court({}, (o) => {
      const ev = listen(o.sim, ['thief:rough', 'ability:resolve']);
      const r = o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } });
      o.run(ROUGH.lower + ROUGH.charge + ROUGH.recover + 0.1);
      const res = ev.find((e) => e.type === 'ability:resolve');
      const c1 = cd(o.L, o.p, IDS.roughPlay), c2 = cd(o.L, o.p, IDS.stolenDribble);
      const ok = r.ok && res && !res.ok && ev.some((e) => e.stage === 'whiff') && c1 > ROUGH.cooldown - 2 && c1 === c2;
      return { ok, r: r.ok, c1, c2, stages: ev.filter((e) => e.type === 'thief:rough').map((e) => e.stage) };
    });
  },
  async roughHit() {
    return court({ face: 0, others: [{ name: 'Car', x: X0 + 7, y: Y0, style: 'thvt', ball: true }] }, (o) => {
      const ev = listen(o.sim, ['thief:rough']);
      const r = o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } });
      o.run(ROUGH.lower + ROUGH.charge + 0.05);
      const contact = ev.find((e) => e.stage === 'contact');
      const stunned = o.L.status.hasFlag(o.Car, 'stunned');
      const ok = r.ok && contact?.knocked && !o.Car.ball && stunned && o.W.ok();
      return { ok, r: r.ok, contact: contact && { knocked: contact.knocked, stunned: contact.stunned }, ball: !!o.Car.ball, stunned, W: o.W.sum() };
    });
  },

  // ---------------------------------------------------------------- Stolen Dribble unlocks Stolen Drive; the distance rule
  async dribbleThenDrive() {
    // the defender is set d ft ahead of where the nutmeg resolves (after the dribbles and the spin's drift)
    const one = (d) => court({ ball: true, face: 0, others: d == null ? [] : [{ name: 'Def', x: X0 + 60, y: Y0 + 30, style: 'thvt' }] }, (o) => {
      const ev = listen(o.sim, ['thief:drive']);
      const r = o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } });
      o.run(DRIBBLE.gather + DRIBBLE.btw1 + DRIBBLE.btw2 + DRIBBLE.settle + 0.05);
      const fu = o.L.abilities.current(o.p, 'a2');
      if (o.Def) place(o.sim, o.Def, o.p.pos.x + DRIVE.spinSpeed * DRIVE.spin + d, o.p.pos.y, Math.PI);
      const r2 = o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } });
      o.run(DRIVE.spin + DRIVE.nutmeg + DRIVE.recover + 0.1);
      const e = ev.find((x) => x.stage === 'nutmeg' || x.stage === 'burst');
      const past = o.Def ? o.p.pos.x > o.Def.pos.x : null;
      return { r: r.ok, fu, r2: r2.ok || r2.reason, stage: e?.stage, d: e?.d, stunned: !!e?.stunned, defStunned: o.Def ? o.L.status.hasFlag(o.Def, 'stunned') : null, past, ball: !!o.p.ball, W: o.W.ok() };
    });
    const res = { inRange: await one(5), tooFar: await one(9), none: await one(null) };
    const ok = Object.values(res).every((x) => x.r && x.fu === IDS.stolenDrive && x.r2 === true && x.ball && x.W)
      && res.inRange.stage === 'nutmeg' && res.inRange.stunned && res.inRange.defStunned && res.inRange.past
      && res.tooFar.stage === 'nutmeg' && !res.tooFar.stunned && !res.tooFar.defStunned
      && res.none.stage === 'burst' && !res.none.stunned;
    return { ok, res };
  },

  // ---------------------------------------------------------------- Total Theft
  async totalTheft() {
    return court({ ball: true, others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }, { name: 'Lim', x: X0 + 10, y: Y0 + 6, style: 'thvl' }] }, (o) => {
      const ev = listen(o.sim, ['thief:totalTheft']);
      use(o, o.Vic); use(o, o.Lim);
      o.L.abilities.startCooldown(o.p, IDS.pillage, 40);        // a running Pillage cooldown: paused, then resumed
      const aw = awaken(o); o.run(0.05);
      const c0 = o.L.abilities.current(o.p, 'a1');
      o.L.abilities.startCooldown(o.p, IDS.pillage, 30);        // (the Awakening reset it; set one again)
      const r = o.L.activate(o.p, 'a1', { who: o.Lim }); o.run(0.4);
      const held1 = o.L.theft.stolenIn(o.p, 'a1');              // a Limited move: allowed in the window
      o.L.activate(o.p, 'a1', {}); o.run(0.3);                   // used -> Pillage again, no cooldown
      const c1 = o.L.abilities.current(o.p, 'a1'), pcd1 = cd(o.L, o.p, IDS.pillage);
      const p2 = o.L.activate(o.p, 'a1', { who: o.Vic }); o.run(0.6);
      const held2 = o.L.theft.stolenIn(o.p, 'a1');
      // the pick replaces the unused one (lead decision 'replace')
      const pk = o.L.pick(o.p, 2);
      const held3 = o.L.theft.stolenIn(o.p, 'a1');
      const t0 = o.L.now();
      o.run(TOTAL_THEFT.window + 0.5);
      const end = ev.find((e) => e.stage === 'end'), counts = ev.filter((e) => e.stage === 'count').map((e) => e.n);
      const after = o.L.theft.stolenIn(o.p, 'a1'), c2 = o.L.abilities.current(o.p, 'a1'), pcd2 = cd(o.L, o.p, IDS.pillage);
      const ok = aw.ok && c0 === IDS.totalTheft && r.ok && held1?.id === 'thvl.jab' && c1 === IDS.pillage && pcd1 === 0 && p2.ok && held2?.id === 'thvt.jab'
        && pk.ok && held3?.id === 'thvl.jab' && end && end.t - t0 <= TOTAL_THEFT.window + 0.3 && !after && c2 === IDS.pillage && pcd2 > 10
        && counts.join(',') === '4,3,2,1,0';
      return { ok, aw: aw.ok, c0, r: r.ok || r.reason, held1: held1?.id, c1, pcd1, p2: p2.ok || p2.reason, held2: held2?.id, pk, held3: held3?.id, endT: end && r3(end.t - t0), after: !!after, c2, pcd2, counts };
    });
  },
  async totalTheftEndsWithAwakening() {
    return court({ ball: true, others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      use(o, o.Vic);
      awaken(o); o.run(0.05);
      o.L.activate(o.p, 'a1', { who: o.Vic }); o.run(0.4);
      const held = !!o.L.theft.stolenIn(o.p, 'a1'), open = !!TH.totalTheftRun(o.L, o.p);
      o.L.meters.endAwaken(o.p, 'test');
      const after = !!o.L.theft.stolenIn(o.p, 'a1'), open2 = !!TH.totalTheftRun(o.L, o.p), cur = o.L.abilities.current(o.p, 'a1');
      const ok = held && open && !after && !open2 && cur === IDS.pillage;
      return { ok, held, open, after, open2, cur };
    });
  },

  // ---------------------------------------------------------------- It's Mine
  async itsMine() {
    return court({ ball: true, others: [{ name: 'Vic', x: X0 + 14, y: Y0, style: 'thvt' }, { name: 'Mate', x: X0 + 4, y: Y0 + 6, style: 'thvt', team: 0 }] }, (o) => {
      awaken(o); o.run(0.05);
      const withBall = o.L.activate(o.p, 'a3', {});
      // the ball goes to the victim (engine path: hand it over)
      o.E.steal(o.p, o.Vic, { how: 'test' }); o.run(0.1);
      const noMove = o.L.activate(o.p, 'a3', {});
      use(o, o.Vic, 'a2', 0.2);                                  // his 2 s move is running
      const ev = listen(o.sim, ['thief:itsMine']);
      const r = o.L.activate(o.p, 'a3', {});
      o.run(ITS_MINE.observe + ITS_MINE.blackout + ITS_MINE.appear + ITS_MINE.take + 0.1);
      const got = !!o.p.ball, stunned = o.L.status.hasFlag(o.Vic, 'stunned'), near = r3(D2(o.p.pos, o.Vic.pos));
      // a teammate holding the ball: never taken
      const uses = o.L.abilities.usesLeft(o.p, IDS.itsMine);
      const ok = !withBall.ok && withBall.reason === TOAST.itsMineBall && !noMove.ok && noMove.reason === TOAST.itsMineNoMove && r.ok && got && stunned
        && near < ITS_MINE.side + 2 && uses === 0 && ev.some((e) => e.stage === 'theft') && o.W.ok();
      return { ok, withBall: withBall.reason, noMove: noMove.reason, r: r.ok || r.reason, got, stunned, near, uses, stages: ev.map((e) => e.stage) };
    });
  },
  async itsMineNeverFromTeammate() {
    return court({ ball: true, others: [{ name: 'Vic', x: X0 + 14, y: Y0, style: 'thvt' }, { name: 'Mate', x: X0 + 4, y: Y0 + 6, style: 'thvt', team: 0 }] }, (o) => {
      awaken(o); o.run(0.05);
      o.E.steal(o.p, o.Mate, { how: 'test', teammate: true }); o.run(0.1);
      use(o, o.Vic, 'a2', 0.2);
      const r = o.L.activate(o.p, 'a3', {});
      const ok = o.p.anime.awaken.active && !r.ok && r.reason === TOAST.itsMineNoBall && !!o.Mate.ball;
      return { ok, r: r.reason, mate: !!o.Mate.ball };
    });
  },

  // ---------------------------------------------------------------- Devour: the meters once, the gain rule, Limited on
  async devour() {
    return court({ others: [{ name: 'A', x: X0 + 10, y: Y0, style: 'thvt' }, { name: 'B', x: X0 + 10, y: Y0 + 6, style: 'thvt' }] }, (o) => {
      o.A.anime.meter.zone = 0.5; o.B.anime.meter.zone = 0.05;
      const ev = listen(o.sim, ['meter:drain', 'meter:add', 'thief:devour']);
      const z = zoneOn(o);
      const a1 = r3(o.A.anime.meter.zone), b1 = r3(o.B.anime.meter.zone), me = r3(o.p.anime.meter.zone);
      o.run(2);
      const drains = ev.filter((e) => e.type === 'meter:drain').length, adds = ev.filter((e) => e.type === 'meter:add' && e.forced).length;
      const on = ev.find((e) => e.type === 'thief:devour' && e.stage === 'on');
      const gains = [0, 1, 2, 5, 8, 12].map((n) => r3(TH.devourGain(n)));
      const ok = z.ok && a1 === 0.4 && b1 === 0 && me === r3(TH.devourGain(2)) && drains === 2 && adds === 1 && on?.toast === TOAST.devoured(Math.round(TH.devourGain(2) * 100))
        && gains.join(',') === '0,0.12,0.12,0.12,0.16,0.2' && TH.modeOf(o.L, o.p) === 'devour';
      return { ok, a1, b1, me, drains, adds, toast: on?.toast, gains };
    });
  },

  // ---------------------------------------------------------------- AI hints read the situation (and never pillage the X)
  async aiHints() {
    return court({ others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt', ball: true }] }, (o) => {
      const view = () => ({ p: o.p, layer: o.L, engine: o.E, holder: o.E.holderOf(), opps: o.E.opponentsOf(o.p), mates: [], hoop: o.E.attackHoop(o.p) });
      const w0 = AI[IDS.pillage].want(view());
      use(o, o.Vic);
      const v1 = view(), w1 = AI[IDS.pillage].want(v1), i1 = AI[IDS.pillage].intent(v1);
      const rough = AI[IDS.roughPlay].want(view());
      const threats = COUNTER.threats(o.p, {});
      const ok = w0 === 0 && w1 > 0.3 && i1.who === o.Vic && rough > 0 && threats.length > 0;
      return { ok, w0, w1: r3(w1), who: i1.who?.name, rough, threats: threats.map((t) => t.kind) };
    });
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const runOnce = () => court({ seed: 21, ball: true, others: [{ name: 'Vic', x: X0 + 9, y: Y0, style: 'thvt' }, { name: 'Lim', x: X0 + 12, y: Y0 + 5, style: 'thvl' }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const type = e.type; if (typeof type === 'string' && /^(thief:|ability:(commit|resolve|end)|theft:)/.test(type)) log.push(type); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      use(o, o.Vic); use(o, o.Lim);
      o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } }); o.run(0.8);
      o.L.activate(o.p, 'a2', { dir: { x: 1, y: 0 } }); o.run(0.8);
      zoneOn(o); o.run(0.2);
      o.L.activate(o.p, 'a1', { who: o.Lim }); o.run(0.8);
      o.L.activate(o.p, 'a1', {}); o.run(0.5);
      const s = `${h()}#${o.p.anime.meter.zone.toFixed(5)}#${o.L.abilities.suppressions(o.Lim).length}#${log.length}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), log: log.length };
    });
    const a = await runOnce(), b = await runOnce();
    return { ok: a.hash === b.hash, a, b };
  },

  // ---------------------------------------------------------------- no leak after the Awakening, the Zone, a disconnect, the match end
  async noLeak() {
    return court({ ball: true, others: [{ name: 'Vic', x: X0 + 10, y: Y0, style: 'thvt' }] }, (o) => {
      const mine = (q) => o.L.status.list ? o.L.status.list(q).filter((s) => String(s.source || '').startsWith('thief.') || String(s.id || '').startsWith('thief.')) : [];
      use(o, o.Vic);
      awaken(o); o.run(0.05);
      o.L.activate(o.p, 'a1', { who: o.Vic }); o.run(0.4);
      zoneOn(o); o.run(0.1);
      o.L.meters.endAwaken(o.p, 'test'); o.L.meters.endZone(o.p, 'test');
      o.run(0.1);
      const afterAZ = { stolen: !!o.L.theft.stolenIn(o.p, 'a1'), tt: !!TH.totalTheftRun(o.L, o.p), st: mine(o.Vic).length + mine(o.p).length };
      // disconnect + match end: what Thief placed goes
      o.L.cleanupSource(o.p, 'leave');
      const sup = o.L.abilities.suppressions(o.Vic).length;
      o.L.unequip(o.p);
      const end = { runs: o.L.abilities.running(o.p).length, sup: o.L.abilities.suppressions(o.Vic).length, st: mine(o.Vic).length + mine(o.p).length };
      const ok = !afterAZ.stolen && !afterAZ.tt && afterAZ.st === 0 && sup === 0 && end.runs === 0 && end.sup === 0 && end.st === 0;
      return { ok, afterAZ, sup, end };
    });
  },
};
void TOTAL_THEFT; void DEVOUR;
