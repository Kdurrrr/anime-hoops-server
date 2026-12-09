// COPYCAT on the Styles layer (directive 08 s.6, s.9.5, s.9.12, s.17 "Copycat"; docs/anime/copycat.md): All Seeing,
// Copy (teammate and opponent targets, the exclusions, no recursion, an independent instance, the original keeps his
// move, the restore policy, i-frames), Flowstep -> BURST and its expiry, Shooter vs Slasher, a mid-move shot,
// Perfect Copy (needs the ball), 100% Copy (the menu's list and restrictions, its edge cases, the AI pick), Copy
// Chain (safe, one ball, one score, fewer defenders) and no inherited Zone. Practice mode, idle athletes, no play layer.
//   node tools/anime-test.mjs copycat
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { COURT } from '../../config.js';
import { getAbility, canCopy, copyRules, setCopyRules, copyInfo } from '../core/ability.js';
import { getStyle, validateStyle } from '../core/style.js';
import { VOL123_IDS } from '../styles/index.js';
import '../styles/jackpot/index.js';
import '../styles/sniper/index.js';
import '../styles/lock/index.js';
import '../styles/flash/index.js';
import { IDS, allSeeing, menu100, choose100, close100, poolOf, classOf } from '../styles/copycat/index.js';
import { COPY, FLOW, BURST, CLASS, FORCE, TOAST, ALL } from '../styles/copycat/config.js';
import { AI, pick100 } from '../styles/copycat/ai.js';
import { hintLookup } from '../ai/index.js';
// (anime-34: STYLE_IDS now lists vol IV's ids too; this suite stays on the twelve of volumes I-III)
const STYLE_IDS = VOL123_IDS;

const NO_STOP = { stopAtOver: false };
const CX = COURT.x + COURT.w / 2, CY = COURT.y + COURT.h / 2;
const r2 = (x) => (x == null ? x : Math.round(x * 100) / 100);
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
async function withSim(opts, fn) { const sim = await makeSim(opts); try { return await fn(sim); } finally { sim.dispose(); } }
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r2(sim.world.time), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
// you = COPYCAT (idle) at x, y facing +x unless told; others idle, named, on teams (you are team 0)
function cast(sim, list, { x = CX, y = CY, face = 0, zone, equip = true } = {}) {
  const L = sim.layer, C = sim.you;
  C.animeTeam = 0;
  if (equip) { L.engine.blink(C, x, y, { anywhere: true, stop: true, face }); L.equip(C, 'copycat', { zone }); }
  const out = { C };
  for (const o of list) {
    const a = sim.add({ name: o.name, x: o.x, y: o.y, brain: 'idle', facing: o.facing ?? Math.PI, ball: o.ball ?? false });
    a.animeTeam = o.team ?? 1;
    L.engine.blink(a, o.x, o.y, { anywhere: true, stop: true, face: o.facing ?? Math.PI });
    if (o.style) L.equip(a, o.style, { zone: o.zone });
    out[o.name] = a;
  }
  sim.run(0.1, null, NO_STOP);
  return out;
}
const at = (x, y) => ({ x, y });
const aimAt = (C, q) => ({ dir: { x: q.pos.x - C.pos.x, y: q.pos.y - C.pos.y } });
const awaken = (L, p) => withDev(() => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); });
// copy q's move (forced pick when given) and let the acquisition finish
async function copyFrom(sim, C, q, pick = null) {
  const L = sim.layer;
  if (pick) await withDev(() => L.dev.force(C, FORCE.pick, pick));
  const r = L.activate(C, 'a1', aimAt(C, q));
  sim.run(0.5, null, NO_STOP);
  return r;
}
// one holder at most, every frame
function guard(sim) {
  const G = { two: 0, frames: 0 };
  sim.hooks.frame.push(() => { G.frames++; if (sim.world.athletes.filter((a) => a.ball).length > 1) G.two++; });
  return G;
}

export const tests = {
  // the Style is registered as data: slots, no Zone of its own, the Awakening's slots, the 8-Style class table
  async styleShape() {
    const S = getStyle('copycat'), bad = validateStyle('copycat');
    const classes = Object.fromEntries(STYLE_IDS.map((id) => [id, CLASS[id] || null]));
    const ok = !!S && bad.length === 0 && S.slots.a1 === IDS.copy && S.slots.a2 === IDS.flow && S.zones.length === 0
      && S.awakening.slots.a1 === IDS.copy100 && S.awakening.slots.a3 === IDS.chain && S.awakening.name === 'PERFECT COPY'
      && STYLE_IDS.every((id) => CLASS[id] === 'shooter' || CLASS[id] === 'slasher')
      && getAbility(IDS.copy).copies && getAbility(IDS.copy100).copies && copyRules().styles.includes('copycat')
      && canCopy(IDS.copy) && canCopy(IDS.flow) === 'style excluded' && !copyInfo(IDS.chain).ok;
    return { ok, bad, classes, rules: copyRules() };
  },

  // an OPPONENT's move: an independent borrowed instance in C; the original keeps his; independent cooldowns and RNG
  async copyOpponentIndependent() {
    return withSim({ seed: 3, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, F } = cast(sim, [{ name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }]);
      const ev = listen(sim, ['copycat:copy', 'borrow:start', 'ability:start']);
      const r = await copyFrom(sim, C, F, 'flash.dash');
      const s1 = L.state(C).slots.a1;
      const copyCd = L.abilities.stateOf(C, getAbility(IDS.copy)).cd;
      // the copied Dash, used by Copycat
      const u = L.activate(C, 'a1', { dir: { x: -1, y: 0 } });
      sim.run(0.8, null, NO_STOP);
      const cRec = C.anime.abil.get('flash.dash'), fRec = F.anime.abil.get('flash.dash');
      const fReady = L.check(F, 'a1', { dir: { x: 1, y: 0 } }).ok;
      // Flash uses his own: Copycat's record doesn't move
      const cdBefore = cRec.cd;
      const fu = L.activate(F, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(0.6, null, NO_STOP);
      const cdAfter = C.anime.abil.get('flash.dash').cd;
      const s2 = L.state(C).slots.a1;
      ev.off();
      const st = ev.find((e) => e.type === 'ability:start' && e.who === C && e.ab.id === 'flash.dash');
      const ok = r.ok && s1.id === 'flash.dash' && s1.name === 'DASH' && s1.borrowed?.origin === 'flash' && s1.borrowed.from === F && s1.borrowed.by === IDS.copy
        && copyCd > 44 && u.ok && st?.borrowed && cRec.charges === 0 && cRec.cd > 40 && (!fRec || fRec.charges === 1) && fReady
        && fu.ok && Math.abs(cdBefore - cdAfter - 0.6) < 0.05 && F.anime.abil.get('flash.dash').charges === 0
        && s2.id === IDS.copy && L.rng.for(F, 'flash.dash').draws === 0;
      return { ok, r: r.ok, s1: { id: s1.id, borrowed: s1.borrowed && { origin: s1.borrowed.origin, by: s1.borrowed.by } }, copyCd: r2(copyCd), u: u.ok, cRec, fRec: fRec || null, fReady, fu: fu.ok, cd: [r2(cdBefore), r2(cdAfter)], s2: s2.id };
    });
  },

  // a TEAMMATE is a valid target too; a random pick from the shared pool (both Sniper base moves can come)
  async copyTeammateRandomPool() {
    return withSim({ seed: 4, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, S } = cast(sim, [{ name: 'S', x: CX + 9, y: CY + 1, style: 'sniper', team: 0 }]);
      const pool = poolOf(L, S, 'base').ids;
      const got = new Set();
      for (let i = 0; i < 8; i++) {
        L.abilities.resetCooldown(C, IDS.copy); C.anime.slots.a1.rejectT = 0;
        if (L.abilities.overrideOf(C, 'a1')) L.abilities.endOverride(C, 'a1', 'test');
        const r = await copyFrom(sim, C, S);
        if (r.ok) got.add(L.state(C).slots.a1.id);
      }
      const ok = pool.join() === 'sniper.perfectArc,sniper.quickRelease' && got.size === 2 && [...got].every((id) => pool.includes(id));
      return { ok, pool, got: [...got] };
    });
  },

  // exclusions: another Copycat (its Style is excluded), a Style excluded by the rules, a single excluded ability,
  // a player without a Style; and the recursion guard (Copy can't take Copy / 100% Copy)
  async exclusionsAndRecursion() {
    return withSim({ seed: 5, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, K, F, N } = cast(sim, [
        { name: 'K', x: CX + 8, y: CY, style: 'copycat', team: 1 }, { name: 'F', x: CX, y: CY + 8, style: 'flash', team: 1 }, { name: 'N', x: CX, y: CY - 8, team: 1 },
      ]);
      const vsCopycat = L.check(C, 'a1', aimAt(C, K)).reason;
      const vsBare = L.check(C, 'a1', aimAt(C, N)).reason;
      const before = copyRules();
      setCopyRules({ excludeStyles: ['flash'] });
      const vsExcluded = L.check(C, 'a1', aimAt(C, F)).reason;
      setCopyRules({ includeStyles: ['flash'], excludeAbilities: ['flash.dash'] });
      const pool1 = poolOf(L, F).ids.join();
      setCopyRules({ includeAbilities: ['flash.dash'] });
      const after = copyRules();
      const rec = [canCopy(IDS.copy, { by: IDS.copy }), canCopy(IDS.copy100, { by: IDS.copy100 }), L.abilities.borrow(C, IDS.copy, { slot: 'a1', by: IDS.copy }).reason, L.abilities.borrow(C, IDS.copy100, { slot: 'a1', by: IDS.copy100 }).reason];
      const ok = vsCopycat === 'style excluded' && vsBare === 'no style' && vsExcluded === 'style excluded' && pool1 === 'flash.quickstep'
        && JSON.stringify(after) === JSON.stringify(before) && rec.every((x) => x === 'style excluded' || x === 'recursive');
      return { ok, vsCopycat, vsBare, vsExcluded, pool1, rec };
    });
  },

  // the restore policy: one use, then C is Copy again (still cooling from the copy); an unused copy expires
  async restorePolicy() {
    return withSim({ seed: 6, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, F } = cast(sim, [{ name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }]);
      const ev = listen(sim, ['borrow:end']);
      await copyFrom(sim, C, F, 'flash.dash');
      L.activate(C, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(0.8, null, NO_STOP);
      const afterUse = L.state(C).slots.a1;
      // a second copy left unused runs out after COPY.window
      L.abilities.resetCooldown(C, IDS.copy); C.anime.slots.a1.rejectT = 0;
      L.engine.blink(C, CX, CY, { anywhere: true, stop: true, face: 0 });
      await copyFrom(sim, C, F, 'flash.quickstep');
      const held = L.state(C).slots.a1.id;
      sim.run(COPY.window + 0.5, null, NO_STOP);
      const expired = L.state(C).slots.a1.id;
      ev.off();
      const whys = ev.map((e) => e.why);
      const ok = afterUse.id === IDS.copy && afterUse.cd > 40 && held === 'flash.quickstep' && expired === IDS.copy && whys.join() === 'used,time' && COPY.uses === 1 && COPY.cooldownFrom === 'copy';
      return { ok, afterUse: { id: afterUse.id, cd: r2(afterUse.cd) }, held, expired, whys };
    });
  },

  // i-frames while the copy is taken: a stun in the acquisition is resisted; afterwards it lands
  async copyIframes() {
    return withSim({ seed: 7, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, F } = cast(sim, [{ name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }]);
      L.activate(C, 'a1', aimAt(C, F));
      sim.run(0.15, null, NO_STOP);
      const during = L.engine.stun(C, 0.5, { by: F });
      sim.run(0.4, null, NO_STOP);
      const copied = L.state(C).slots.a1.id;
      const after = L.engine.stun(C, 0.2, { by: F });
      const ok = !during && copied !== IDS.copy && !!after;
      return { ok, during: !!during, copied, after: !!after };
    });
  },

  // visibility (s.9.12): a hidden player can't be aimed at, copied or labelled; translucent / seen ones can
  async hiddenTargetsAndAllSeeing() {
    return withSim({ seed: 8, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, F, S, J, Lk } = cast(sim, [
        { name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }, { name: 'S', x: CX + 12, y: CY + 3, style: 'sniper', team: 0 },
        { name: 'J', x: CX + 14, y: CY - 3, style: 'jackpot', team: 1 }, { name: 'Lk', x: CX + 16, y: CY + 6, style: 'lock', team: 1 },
      ]);
      const seen0 = allSeeing(L, C, { dir: { x: 1, y: 0 } });
      L.visibility.set(F, 'hidden', { observers: 'opponents', dur: 5, revealOn: [] });
      const seen1 = allSeeing(L, C, { dir: { x: 1, y: 0 } });
      const chk = L.check(C, 'a1', { who: F }).reason;
      const aimed = L.check(C, 'a1', aimAt(C, F));
      const ok = seen0.length === ALL.max && seen0.some((x) => x.who === F) && seen0.every((x) => x.styleName && x.copy === 'copyable' && x.cls === null)
        && seen1.length === ALL.max && !seen1.some((x) => x.who === F) && chk === 'no target' && (!aimed.ok || L.check(C, 'a1', aimAt(C, F)).ab?.id === IDS.copy)
        && seen0.find((x) => x.who === S)?.team === 'mate';
      return { ok, seen0: seen0.map((x) => `${x.name}:${x.styleName}:${x.copy}:${x.team}`), seen1: seen1.map((x) => x.name), chk, aimed: aimed.reason || 'ok' };
    });
  },

  // Flowstep: two steps the way you move, BURST in V for 3 s (All Seeing then shows Shooter / Slasher), then it expires
  async flowstepUnlocksBurstAndExpires() {
    return withSim({ seed: 9, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, { C, F } = cast(sim, [{ name: 'F', x: CX + 30, y: CY + 12, style: 'flash', team: 1 }]);
      const x0 = C.pos.x;
      const ev = listen(sim, ['copycat:flow', 'followup:unlock', 'followup:expire']);
      const r = L.activate(C, 'a2', { dir: { x: 1, y: 0 } });
      sim.run(0.75, null, NO_STOP);
      const moved = C.pos.x - x0;
      const st = L.state(C).slots.a2;
      const labels = allSeeing(L, C, { dir: { x: 1, y: 0 } });
      sim.run(FLOW.burstWindow + 0.2, null, NO_STOP);
      const after = L.state(C).slots.a2;
      ev.off();
      const ok = r.ok && moved > 8 && !!C.ball && st.followup?.id === IDS.burst && st.id === IDS.flow && labels[0]?.cls === 'slasher'
        && after.followup === null && after.id === IDS.flow && after.cd > 40 && ev.some((e) => e.type === 'followup:expire' && e.ab?.id === IDS.burst);
      return { ok, r: r.ok, moved: r2(moved), st: { id: st.id, followup: st.followup?.id, window: r2(st.window) }, labels: labels.map((x) => `${x.name}:${x.cls}`), after: { id: after.id, followup: after.followup, cd: r2(after.cd) } };
    });
  },

  // BURST: a SLASHER target -> through and past him (forward); a SHOOTER target -> sideways. Both stun and displace
  async burstShooterVsSlasher() {
    const one = (style) => withSim({ seed: 10, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, { C, D } = cast(sim, [{ name: 'D', x: CX + 6, y: CY, style, team: 1, facing: Math.PI }]);
      L.abilities.unlockFollowup(C, 'a2', getAbility(IDS.flow), IDS.burst, 3);
      const p0 = { ...C.pos }, d0 = { ...D.pos };
      const ev = listen(sim, ['copycat:burst']);
      const r = L.activate(C, 'a2', { dir: { x: 1, y: 0 } });
      sim.run(0.35, null, NO_STOP);
      ev.off();
      const dx = C.pos.x - p0.x, dy = C.pos.y - p0.y;
      return { r: r.ok, cls: ev[0]?.cls, dx: r2(dx), dy: r2(dy), stunned: L.status.noControl(D), pushed: r2(Math.hypot(D.pos.x - d0.x, D.pos.y - d0.y)), ball: !!C.ball, past: C.pos.x > D.pos.x };
    });
    const sl = await one('flash'), sh = await one('sniper');
    const ok = sl.r && sh.r && sl.cls === 'slasher' && sh.cls === 'shooter' && sl.dx > 7 && Math.abs(sl.dy) < 2 && sl.past
      && Math.abs(sh.dy) > 5 && sh.dx < 1 && sl.stunned && sh.stunned && sl.pushed > 2 && sh.pushed > 2 && sl.ball && sh.ball;
    return { ok, slasher: sl, shooter: sh };
  },

  // the shot mid-move: asked with the press (intent.shoot) it starts in the carry, from where Copycat really is
  async burstMidMoveShot() {
    return withSim({ seed: 11, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, h = sim.hoops[0], c = h.rimCenter();
      const x = c.x + h.dir * 20, y = c.y;
      const { C, D } = cast(sim, [{ name: 'D', x: x - h.dir * 6, y, style: 'sniper', team: 1, facing: h.dir > 0 ? 0 : Math.PI }], { x, y, face: Math.atan2(c.y - y, c.x - x) });
      L.abilities.unlockFollowup(C, 'a2', getAbility(IDS.flow), IDS.burst, 3);
      const ev = listen(sim, ['copycat:burst']);
      const r = L.activate(C, 'a2', { dir: { x: -h.dir, y: 0 }, shoot: true });
      let shotAt = null, rel = null;
      sim.run(1.6, () => {
        if (!shotAt && (C.move?.shot)) shotAt = { x: C.pos.x, y: C.pos.y, t: sim.world.time };
        if (!rel && !C.ball && sim.balls.some((b) => b.why === 'shot')) rel = r2(sim.world.time);
      }, NO_STOP);
      ev.off();
      const shot = ev.find((e) => e.type === 'copycat:burst' && e.stage === 'shot'), carry = ev.find((e) => e.type === 'copycat:burst' && e.stage === 'carry');
      const ok = r.ok && !!shot && !!rel && !!shotAt && Math.hypot(shot.at.x - carry.at.x, shot.at.y - carry.at.y) < 3 && Math.abs(carry.at.y - y) > 4;
      return { ok, r: r.ok, shot: shot?.at, carry: carry?.at, rel, shotAt };
    });
  },

  // Perfect Copy needs the ball (official toast); with it, C = 100% Copy and B = Copy Chain
  async awakeningNeedsBall() {
    return withSim({ seed: 12, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C } = cast(sim, []);
      const no = await awaken(L, C);
      const ball = sim.balls[0] || null;
      if (!C.ball) { const B = sim.add({ name: 'tmp', x: CX + 40, y: CY, brain: 'idle', ball: true }); const b = B.ball; B.ball = null; C.ball = b; b.heldBy = C; sim.world.remove?.(B); }
      const yes = await awaken(L, C);
      const s = L.state(C).slots;
      const ok = !no.ok && no.reason === TOAST.awakenBall && yes.ok && s.a1.id === IDS.copy100 && s.a3.id === IDS.chain && s.a2.id === IDS.flow;
      return { ok, no: no.reason, yes: yes.ok || yes.reason, slots: [s.a1.id, s.a2.id, s.a3.id], ball: !!ball };
    });
  },

  // 100% Copy: the awakened moves of the Styles on the court only (teammates too), never Copycat's own, no recursion;
  // a pick keeps its own rules; incompatible picks are refused; the menu doesn't pause anything
  async copy100ListAndRestrictions() {
    return withSim({ seed: 13, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, { C, F, Lk, K } = cast(sim, [
        { name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }, { name: 'Lk', x: CX + 12, y: CY + 4, style: 'lock', team: 0 }, { name: 'K', x: CX + 12, y: CY - 4, style: 'copycat', team: 1 },
      ]);
      await awaken(L, C);
      const list = menu100(L, C);
      const ids = list.map((e) => `${e.id}:${e.compatible ? 'ok' : e.reason}`);
      const r = L.activate(C, 'a1');
      const t0 = sim.world.time;
      sim.run(0.3, null, NO_STOP);
      const moving = sim.world.time - t0 > 0.29;              // the match isn't paused
      const bad = choose100(C, IDS.chain), bad2 = choose100(C, 'sniper.fullCourt');
      const good = choose100(C, 'flash.alreadyWon');
      sim.run(0.4, null, NO_STOP);
      const s = L.state(C).slots.a1;
      // its own rules: I HAVE ALREADY WON needs an opposing carrier - Copycat has the ball: refused
      const own = L.check(C, 'a1').reason;
      const used = C.anime.abil.get(IDS.copy100)?.uses;
      const ok = list.every((e) => ['flash', 'lock', 'copycat'].includes(e.origin)) && list.some((e) => e.id === 'flash.alreadyWon' && e.compatible)
        && list.some((e) => e.id === 'lock.clamps' && e.compatible) && list.filter((e) => e.origin === 'copycat').every((e) => !e.compatible)
        && !list.some((e) => e.id.startsWith('sniper') || e.id.startsWith('jackpot')) && r.ok && moving && !bad.ok && !bad2.ok && good.ok
        && s.id === 'flash.alreadyWon' && s.borrowed?.by === IDS.copy100 && own === 'no carrier' && used === 0;
      return { ok, ids, r: r.ok, bad: bad.reason, bad2: bad2.reason, good: good.ok, slot: s.id, own, used };
    });
  },

  // edge cases: the Awakening ending with the menu open (no use spent), the menu running out, the source leaving,
  // and the AI's programmatic pick
  async copy100EdgeCases() {
    return withSim({ seed: 14, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, { C, F } = cast(sim, [{ name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }]);
      const ev = listen(sim, ['ability:cancel', 'copycat:menu']);
      await awaken(L, C);
      // 1) Awakening ends with the menu open
      L.activate(C, 'a1'); sim.run(0.2, null, NO_STOP);
      L.meters.endAwaken(C, 'test'); sim.run(0.1, null, NO_STOP);
      const c1 = ev.find((e) => e.type === 'ability:cancel' && e.ab?.id === IDS.copy100)?.why;
      // 2) the menu runs out on its own
      await awaken(L, C);
      L.activate(C, 'a1'); sim.run(8.7, null, NO_STOP);
      const c2 = ev.filter((e) => e.type === 'ability:cancel' && e.ab?.id === IDS.copy100).map((e) => e.why)[1];
      const usesLeft = C.anime.abil.get(IDS.copy100)?.uses;
      // 3) the source leaves the game while the menu is open: his moves go from the list, a pick of them is refused
      C.anime.slots.a1.rejectT = 0;
      L.activate(C, 'a1'); sim.run(0.1, null, NO_STOP);
      sim.world.remove(F);
      sim.run(0.3, null, NO_STOP);
      const gone = choose100(C, 'flash.alreadyWon');
      close100(C); sim.run(0.05, null, NO_STOP);
      // 4) the AI picks with intent.pick (programmatically), from what the hint sees
      const { G } = cast(sim, [{ name: 'G', x: C.pos.x + 8, y: C.pos.y, style: 'lock', team: 1 }], { equip: false });
      C.anime.slots.a1.rejectT = 0;
      const stillAwake = L.state(C).slots.a1.id === IDS.copy100;
      const view = { p: C, layer: L, engine: L.engine, holder: C, hoop: L.engine.attackHoop(C), state: L.state(C) };
      const pick = pick100(view), want = AI[IDS.copy100].want(view);
      const r = L.activate(C, 'a1', AI[IDS.copy100].intent(view));
      sim.run(0.4, null, NO_STOP);
      ev.off();
      const ok = c1 === 'awakening ended' && c2 === 'menu timed out' && usesLeft === 1 && !gone.ok && stillAwake && pick?.id === 'lock.clamps' && want > 0 && r.ok && L.state(C).slots.a1.id === 'lock.clamps';
      return { ok, c1, c2, usesLeft, gone: gone.reason, stillAwake, pick: pick?.id, want, r: r.ok || r.reason, slot: L.state(C).slots.a1.id };
    });
  },

  // Copy Chain: ball + an opponent in front; the fixed cinematic resolves safely, one ball, ONE score; with one
  // defender the sequence is shorter (Jackpot, Clutch, the dunk); its use is spent once
  async copyChainScoresOnce() {
    const one = (n) => withSim({ seed: 15 + n, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, h = sim.hoops[0], c = h.rimCenter();
      const x = c.x + h.dir * 26, y = c.y, toward = h.dir > 0 ? Math.PI : 0;
      const list = [{ name: 'D1', x: x - h.dir * 6, y, style: 'flash', team: 1, facing: h.dir > 0 ? 0 : Math.PI }];
      if (n > 1) list.push({ name: 'D2', x: x - h.dir * 13, y: y + 4, style: 'lock', team: 1, facing: h.dir > 0 ? 0 : Math.PI });
      if (n > 2) list.push({ name: 'D3', x: x - h.dir * 18, y: y - 5, style: 'sniper', team: 1, facing: h.dir > 0 ? 0 : Math.PI });
      const { C } = cast(sim, list, { x, y, face: toward });
      const G = guard(sim);
      await awaken(L, C);
      const ev = listen(sim, ['play:score', 'copycat:chain', 'ability:resolve', 'ball:release']);
      const r = L.activate(C, 'a3', { dir: { x: -h.dir, y: 0 } });
      sim.run(8, null, NO_STOP);
      ev.off();
      const scores = ev.filter((e) => e.type === 'play:score'), beats = ev.filter((e) => e.type === 'copycat:chain' && e.stage === 'beat');
      const res = ev.find((e) => e.type === 'ability:resolve' && e.ab?.id === IDS.chain);
      return { r: r.ok || r.reason, scores: scores.length, pts: scores[0]?.pts, beats: beats.map((e) => e.segment), res: res?.ok, segs: res?.result?.segments?.map((s) => s.id), two: G.two, uses: C.anime.abil.get(IDS.chain)?.uses, again: L.check(C, 'a3').reason };
    });
    const a = await one(3), b = await one(1);
    const ok = a.r === true && a.scores === 1 && a.two === 0 && a.res && a.segs.join() === 'jackpot,ace,clutch' && a.beats.length === 3 && a.uses === 0 && a.again === 'used'
      && b.r === true && b.scores === 1 && b.two === 0 && b.segs.join() === 'jackpot,clutch' && b.beats.length === 1;
    return { ok, three: a, one: b };
  },

  // no Copycat Zone, and a copied move never brings its owner's Zone: Copycat's equipped Zone is the only one
  async noInheritedZone() {
    return withSim({ seed: 18, mode: 'practice', you: { brain: 'idle', ball: false } }, async (sim) => {
      const L = sim.layer, { C, F } = cast(sim, [{ name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }]);
      const z0 = C.anime.zoneId;
      await copyFrom(sim, C, F, 'flash.dash');
      const z1 = C.anime.zoneId, zs = L.state(C).zone;
      // with a Zone equipped (any registered one), that one stays his through a copy
      L.equip(C, 'copycat', { zone: 'lock.unbreakable' });
      await copyFrom(sim, C, F, 'flash.quickstep');
      const z2 = C.anime.zoneId;
      const ok = z0 === null && z1 === null && zs === null && z2 === 'lock.unbreakable' && F.anime.zoneId === 'flash.speedDribble' && L.state(C).slots.a1.id === 'flash.quickstep';
      return { ok, z0, z1, z2, flashZone: F.anime.zoneId };
    });
  },

  // the AI: Copy picks a target it can see and that has moves worth copying; a borrowed move uses its origin's hint
  async aiHints() {
    return withSim({ seed: 19, mode: 'practice', you: { brain: 'idle', ball: true } }, async (sim) => {
      const L = sim.layer, { C, F, K } = cast(sim, [{ name: 'F', x: CX + 10, y: CY, style: 'flash', team: 1 }, { name: 'K', x: CX - 8, y: CY, style: 'copycat', team: 1 }]);
      const view = { p: C, layer: L, engine: L.engine, holder: C, hoop: L.engine.attackHoop(C), state: L.state(C), dist: 30 };
      const want = AI[IDS.copy].want(view), intent = AI[IDS.copy].intent(view);
      await copyFrom(sim, C, F, 'flash.dash');
      const h = hintLookup('copycat', 'flash.dash', getAbility('flash.dash'), 'flash');
      const ok = want > 0 && intent.who === F && h?.source === 'origin' && typeof h.want === 'function';
      return { ok, want: r2(want), who: intent.who?.name, hint: h?.source };
    });
  },
};
