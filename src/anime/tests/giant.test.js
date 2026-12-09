// GIANT tests on the Styles layer (directive 08 s.7, s.17 "Giant"; docs/anime/giant.md): `node tools/anime-test.mjs giant`
// (also runs play-giant). Every test is a real headless game through the harness with the play layer OFF (the legacy
// engine adapter path), watching possession on every substep. Plus the parts that are layer-free: registration, the
// config's evidence tags, copy metadata, the variant rule, the hook odds, the AI hints, the displacement spot search.
import { readFileSync } from 'node:fs';
import { makeSim } from './harness.js';
import { DEV } from '../balance.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, copyInfo, canCopy } from '../core/ability.js';
import { AI, postVariant, hookOdds, snatchVolume, ZONE_SPEED, ZONE_DUNK } from '../styles/giant/index.js';
import * as GIANT_AI from '../styles/giant/ai.js';
import { POST, CHARGE, SNATCH, NAM, CONTACT, ZONE, PALETTE_ID, PALETTES } from '../styles/giant/config.js';
import * as DP from '../styles/giant/displace.js';
import { inTwoPoint } from '../styles/giant/court.js';
import { registerHints } from '../ai/index.js';

registerHints('giant', GIANT_AI);

const NO_STOP = { stopAtOver: false };
const r3 = (v) => (v == null ? v : Math.round(v * 1000) / 1000);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const IDS = ['giant.postForm', 'giant.postDunk', 'giant.postHook', 'giant.postStep', 'giant.charge', 'giant.snatch', 'giant.nam', 'giant.contactDunk'];

function watch(sim) {
  const W = { substeps: 0, double: 0, shared: 0, lost: 0, extra: 0, n0: null };
  sim.world.stages.push((w) => {
    W.substeps++;
    const hs = w.athletes.filter((a) => a.ball);
    if (hs.length > 1) W.double++;
    if (new Set(hs.map((a) => a.ball)).size < hs.length) W.shared++;
    const n = sim.balls.filter((b) => !b.test).length + hs.length;
    if (W.n0 == null) W.n0 = n;
    if (n < W.n0) W.lost++; if (n > W.n0) W.extra++;
  });
  W.ok = () => W.double === 0 && W.shared === 0 && W.lost === 0 && W.extra === 0;
  W.sum = () => ({ substeps: W.substeps, double: W.double, shared: W.shared, lost: W.lost, extra: W.extra });
  return W;
}
// you: GIANT alone with the ball (legacy layer, dev on for refills and resets)
async function court(fn, { seed = 7, ball = true } = {}) {
  const was = DEV.on; DEV.on = true;
  const sim = await makeSim({ seed, mode: 'practice', play: false, you: { style: 'giant', ball, brain: () => ({ hold: true }) } });
  sim.you.animeTeam = 0;
  const W = watch(sim);
  try { return await fn({ sim, p: sim.you, L: sim.layer, h: sim.hoops[0], W }); } finally { sim.dispose(); DEV.on = was; }
}
function place(sim, p, D, lat = 0) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat, f = Math.atan2(c.y - y, c.x - x);
  sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face: f });
  p.facing = p.bodyFacing = f; p.vel.x = 0; p.vel.y = 0;
}
function other(sim, D, lat = 0, { name = 'D', team = 1, ball = false } = {}) {
  const h = sim.hoops[0], c = h.rimCenter(), x = c.x + h.dir * D, y = c.y + lat;
  const a = sim.add({ name, x, y, brain: 'idle', ball, facing: Math.atan2(y - c.y, x - c.x) });
  a.animeTeam = team;
  sim.layer.engine.blink(a, x, y, { anywhere: true, stop: true, face: Math.atan2(y - c.y, x - c.x) });
  return a;
}
function listen(sim, types) {
  const got = [];
  const offs = types.map((ty) => sim.layer.bus.on(ty, (e) => got.push({ type: ty, t: r3(sim.world.time), ...e })));
  got.off = () => offs.forEach((o) => o());
  return got;
}
function judged(sim) { const out = []; sim.hooks.events.push((list) => { for (const e of list) if (e.k === 'judged') out.push({ made: e.made, by: e.by?.name ?? e.rec?.by?.name ?? null }); }); return out; }
const usesOf = (L, p, id) => L.abilities.stateOf(p, getAbility(id))?.uses;
const awaken = (L, p) => { L.dev.refill(p, 'awaken'); return L.activate(p, 'awaken'); };
function recovered(sim, bodies) {
  const B = sim.layer.engine.bounds(), out = [];
  for (const q of bodies) {
    const held = [DP.STATUS.posted, DP.STATUS.knock, DP.STATUS.cine, DP.STATUS.slide].filter((id) => sim.layer.status.has(q, id));
    const inside = q.pos.x > B.x0 && q.pos.x < B.x1 && q.pos.y > B.y0 && q.pos.y < B.y1;
    const near = Math.min(...sim.world.athletes.filter((a) => a !== q).map((a) => dist(a.pos, q.pos)));
    out.push({ name: q.name, down: !!q.down, held, inside, sep: r3(near), ok: !q.down && !held.length && inside && near > 1.2 && !DP.displaced(sim.layer, q) });
  }
  return { ok: out.every((o) => o.ok), bodies: out };
}

export const tests = {
  // ---------------------------------------------------------------- the Style is complete
  registered() {
    const S = getStyle('giant'), bad = validateStyle('giant');
    const icons = IDS.every((id) => { const a = getAbility(id); return a?.name && a.icon?.px?.length <= 9 && a.icon.px.every((r) => r.length <= 9); });
    const ai = [...IDS, 'awaken', 'zone'].every((k) => typeof AI[k]?.want === 'function' && typeof AI[k]?.intent === 'function' && AI[k].why);
    const ok = !bad.length && icons && ai && S.rarity === 'mythic' && S.awakening?.name === 'NOTHING AGAINST ME' && S.awakening.requires?.ball === 'own'
      && S.awakening.slots.a1 === 'giant.nam' && S.awakening.slots.a3 === 'giant.contactDunk' && S.slots.a1 === 'giant.postForm'
      && S.slots.a2.onBall === 'giant.charge' && S.slots.a2.offBall === 'giant.snatch' && getZone('giant.posterizer')?.name === 'POSTERIZER'
      && S.dev?.forces?.length === 3 && typeof S.dev.draw === 'function' && S.palette.main === PALETTES[PALETTE_ID].main && PALETTE_ID === 'footage2025' && !!PALETTES.directive;
    return { ok, bad, icons, ai, palette: PALETTE_ID, cooldowns: IDS.map((id) => getAbility(id).cooldown), uses: { nam: getAbility('giant.nam').uses, cd: getAbility('giant.contactDunk').uses } };
  },
  // every number in config.js carries an evidence tag on its line (or the comment block right above it)
  evidenceTags() {
    const src = readFileSync(new URL('../styles/giant/config.js', import.meta.url), 'utf8').split('\n');
    const TAG = /\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const missing = [];
    let lastTag = -99;
    src.forEach((line, i) => {
      if (TAG.test(line)) lastTag = i;
      const code = line.replace(/\/\/.*$/, '');
      if (!/[:=]\s*-?\d|\[\s*-?\d|,\s*-?\d/.test(code) || /^\s*(import|export const (ID|PALETTE_ID))\b/.test(line) || /#[0-9a-f]{3,8}/i.test(code)) return;
      if (!TAG.test(line) && i - lastTag > 3) missing.push(`${i + 1}: ${line.trim().slice(0, 70)}`);
    });
    return { ok: missing.length === 0, missing: missing.slice(0, 10), lines: src.length };
  },
  // copy metadata: Post-Form (with its own finishes), Charge, Snatch, the two awakened dunks are copyable; the
  // finishes are not (only from Post-Form)
  copyMetadata() {
    const info = Object.fromEntries(IDS.map((id) => [id, { can: canCopy(id) ?? 'ok', followups: copyInfo(getAbility(id)).followups ?? null }]));
    const ok = ['giant.postForm', 'giant.charge', 'giant.snatch', 'giant.nam', 'giant.contactDunk'].every((id) => info[id].can === 'ok')
      && ['giant.postDunk', 'giant.postHook', 'giant.postStep'].every((id) => info[id].can !== 'ok') && getAbility('giant.postForm').copy.followups === 'own'
      && IDS.every((id) => getAbility(id).copy?.why);
    return { ok, info };
  },
  // the hook odds fall with the distance; the variant rule is pure (same answer twice) and never random
  pureRules() {
    const odds = [4, 6, 8, 10, 12, 14, 20, 26].map((d) => r3(hookOdds(d)));
    const falling = odds.every((o, i) => i === 0 || o <= odds[i - 1]);
    const v = snatchVolume({ grounded: false, z: 2, pos: { x: 1, y: 2 } }, 0, 1), g = snatchVolume({ grounded: true, z: 0, pos: { x: 1, y: 2 } }, 0, 1);
    const ok = falling && odds[0] > odds[odds.length - 1] && !!v && v.z0 === 2 + SNATCH.z0 && v.z1 === 2 + SNATCH.reach && v.r === SNATCH.r && g === null;
    return { ok, odds, volume: v };
  },
  // the AI hints are pure: the same view, the same answer, and nothing changes
  async aiPure() {
    return court(async ({ sim, p, L }) => {
      place(sim, p, 10); const d = other(sim, 7.5); sim.run(0.3, null, NO_STOP);
      const v = { p, layer: L, engine: L.engine, opps: [d], mates: [], holder: p, ball: p.ball, hoop: sim.hoops[0], state: L.stateOf?.(p) };
      const s0 = JSON.stringify({ p: p.pos, d: d.pos });
      const a = Object.fromEntries(Object.entries(AI).map(([k, h]) => [k, h.want(v)])), b = Object.fromEntries(Object.entries(AI).map(([k, h]) => [k, h.want(v)]));
      const same = JSON.stringify(a) === JSON.stringify(b) && JSON.stringify({ p: p.pos, d: d.pos }) === s0;
      const ok = same && a['giant.postForm'] > 0.5 && a['giant.snatch'] === 0 && a['giant.nam'] > 0 && typeof GIANT_AI.COUNTER.threats(p, {}).length === 'number';
      return { ok, want: Object.fromEntries(Object.entries(a).map(([k, x]) => [k, r3(x)])) };
    });
  },

  // ---------------------------------------------------------------- Post-Form on the Styles layer
  // the back-down (drive + follow), the victim in front, the ball kept, the noStrip guard on GIANT during it, then
  // the hook through the engine's own shot; the victim gets control back in court, apart
  async postFormLegacy() {
    return court(async ({ sim, p, L, W }) => {
      place(sim, p, 13); const d = other(sim, 10.5); sim.run(0.3, null, NO_STOP);
      const c = sim.hoops[0].rimCenter(), d0 = dist(p.pos, c);
      const r = L.activate(p, 'a1', {});
      let guarded = false, ahead = true, minSep = Infinity;
      sim.run(POST.engage + 0.5, () => { if (L.status.has(p, 'giant.guard')) guarded = true; if (dist(d.pos, c) > dist(p.pos, c) + 0.05) ahead = false; minSep = Math.min(minSep, dist(p.pos, d.pos)); }, NO_STOP);
      const fu = L.abilities.current(p, 'a1');
      const moved = d0 - dist(p.pos, c);
      const J = judged(sim), ev = listen(sim, ['ball:release', 'giant:finish']);
      const f = L.activate(p, 'a1', {});
      sim.run(3, null, NO_STOP); ev.off();
      const rec = recovered(sim, [d]);
      const ok = r.ok && guarded && ahead && minSep > 1.6 && moved > 1 && fu === 'giant.postHook' && f.ok && ev.some((e) => e.type === 'giant:finish' && e.stage === 'release') && J.length === 1 && rec.ok && W.ok();
      return { ok, post: r.ok, guarded, ahead, minSep: r3(minSep), moved: r3(moved), followup: fu, finish: f.ok, judged: J, rec, watch: W.sum() };
    });
  },
  // the Post Dunk on the Styles layer: the shove, then the engine's exact dunk; judged once
  async postDunkLegacy() {
    return court(async ({ sim, p, L, W }) => {
      place(sim, p, 8); const d = other(sim, 5.5); sim.run(0.3, null, NO_STOP);
      const J = judged(sim), ev = listen(sim, ['giant:displace']);
      L.activate(p, 'a1', {});
      sim.until(() => L.abilities.current(p, 'a1') === 'giant.postDunk', 2.5);
      const f = L.activate(p, 'a1', {});
      sim.run(3, null, NO_STOP); ev.off();
      const rec = recovered(sim, [d]);
      const ok = f.ok && ev.some((e) => e.kind === 'knockback') && J.length === 1 && rec.ok && W.ok();
      return { ok, finish: f.ok, reason: f.reason, judged: J, rec, watch: W.sum() };
    });
  },
  // the escape on the Styles layer: the defender leaves the floor inside the window -> the post-up ends, no finish
  async postEscapeLegacy() {
    return court(async ({ sim, p, L, W }) => {
      place(sim, p, 16); const d = other(sim, 13.5); sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['giant:post']);
      L.activate(p, 'a1', {});
      sim.run(POST.engage + POST.escape.from + 0.2, null, NO_STOP);
      d.vz = 12; d.grounded = false; d.z = 0.3;                   // (a jump, as the engine starts one)
      sim.run(0.3, null, NO_STOP);
      const esc = ev.some((e) => e.stage === 'escape'), slot = L.abilities.current(p, 'a1');
      sim.run(2, null, NO_STOP); ev.off();
      const rec = recovered(sim, [d]);
      const ok = esc && slot === 'giant.postForm' && !!p.ball && rec.ok && W.ok();
      return { ok, escaped: esc, slot, ball: !!p.ball, rec, watch: W.sum() };
    });
  },

  // ---------------------------------------------------------------- Charge on the Styles layer
  async chargeLegacy() {
    return court(async ({ sim, p, L, W }) => {
      place(sim, p, 24);
      const a = other(sim, 24, 0, { name: 'A' }), off = other(sim, 20, 8, { name: 'Off' });
      sim.layer.engine.blink(a, p.pos.x, p.pos.y - 4, { anywhere: true, stop: true });
      sim.run(0.3, null, NO_STOP);
      const ev = listen(sim, ['giant:charge']);
      const from = { ...p.pos };
      const r = L.activate(p, 'a2', { dir: { x: 0, y: -1 } });
      let aDown = false;
      sim.run(CHARGE.lower + CHARGE.dash + CHARGE.plant + 0.1, () => { if (a.down) aDown = true; }, NO_STOP);
      const hits = ev.filter((e) => e.stage === 'hit').map((e) => e.victim.name); ev.off();
      const moved = dist(from, p.pos);
      sim.run(2.5, null, NO_STOP);
      const rec = recovered(sim, [a, off]);
      const ok = r.ok && hits.length === 1 && hits[0] === 'A' && aDown && !off.down && moved > 5 && !!p.ball && rec.ok && W.ok();
      return { ok, hits, aDown, moved: r3(moved), rec, watch: W.sum() };
    });
  },

  // ---------------------------------------------------------------- Snatch Block on the Styles layer
  // an opponent's shot starting next to him: GIANT jumps and takes the ball (a steal while shooting); with nobody
  // shooting it is refused
  async snatchLegacy() {
    return court(async ({ sim, p, L, W }) => {
      const s = other(sim, 15, 0, { name: 'Shooter', ball: true });
      place(sim, p, 11.5);
      sim.run(0.3, null, NO_STOP);
      const idle = L.activate(p, 'a2', {});          // any time (the user's tuning): no shot, he still jumps
      sim.run(1.6, null, NO_STOP); place(sim, p, 11.5); sim.run(0.2, null, NO_STOP);
      L.dev.resetCooldowns(p);
      const ev = listen(sim, ['giant:snatch']);
      L.engine.shoot(s);
      sim.run(0.05, null, NO_STOP);
      const r = L.activate(p, 'a2', {});
      let heldAtCapture = null;
      sim.run(1.6, () => { if (heldAtCapture == null && ev.some((e) => e.stage === 'capture')) heldAtCapture = !!p.ball; }, NO_STOP); ev.off();
      const cap = ev.find((e) => e.stage === 'capture');
      const ok = idle.ok && r.ok && !!cap && !!p.ball && !s.ball && W.ok();
      return { ok, idle: idle.ok || idle.reason, snatch: r.ok, reason: r.reason, capture: cap?.kind ?? null, heldAtCapture, holds: !!p.ball, shooterHolds: !!s.ball, balls: sim.balls.length, watch: W.sum() };
    }, { ball: false });
  },

  // ---------------------------------------------------------------- the Awakening on the Styles layer
  // needs the ball; NAM once (judged once, pinned, used up); Contact Dunk twice, not restored by a cooldown reset
  async awakenedLegacy() {
    return court(async ({ sim, p, L, W }) => {
      place(sim, p, 14); const d = other(sim, 11.5); sim.run(0.3, null, NO_STOP);
      const aw = awaken(L, p);
      sim.run(4.2, null, NO_STOP);
      place(sim, p, 14); sim.layer.engine.blink(d, sim.hoops[0].rimCenter().x + sim.hoops[0].dir * 11.5, sim.hoops[0].rimCenter().y, { anywhere: true, stop: true });
      sim.run(0.3, null, NO_STOP);
      const J = judged(sim), ev = listen(sim, ['giant:nam', 'giant:cd']);
      const nam = L.activate(p, 'a1', {});
      sim.run(4, null, NO_STOP);
      const namJudged = J.length, pinned = ev.some((e) => e.type === 'giant:nam' && e.stage === 'pin' && e.ok);
      const usesNam = usesOf(L, p, 'giant.nam');
      sim.run(1.5, null, NO_STOP);
      const rec1 = recovered(sim, [d]);
      const cds = [];
      for (let i = 0; i < 3; i++) {
        L.dev.resetCooldowns(p);
        // the ball back to him: stand at the free ball and take it (the engine's grab), then 10 ft out
        const fb = sim.balls.find((b) => !b.heldBy && !b.test);
        if (!p.ball && fb) { sim.layer.engine.blink(p, fb.x, fb.y, { anywhere: true, stop: true }); sim.layer.engine.grab(p, fb, { anyPhase: true }); }
        place(sim, p, 10);
        sim.layer.engine.blink(d, sim.hoops[0].rimCenter().x + sim.hoops[0].dir * 20, sim.hoops[0].rimCenter().y + 10, { anywhere: true, stop: true });
        sim.run(0.3, null, NO_STOP);
        const n0 = J.length, r = L.activate(p, 'a3', {});
        sim.run(3.5, null, NO_STOP);
        cds.push({ ok: r.ok, reason: r.reason, judged: J.length - n0, uses: usesOf(L, p, 'giant.contactDunk'), ball: !!p.ball });
      }
      ev.off();
      const ok = aw.ok && nam.ok && namJudged === 1 && pinned && usesNam === 0 && rec1.ok && cds[0].ok && cds[0].judged === 1 && cds[0].uses === 1
        && cds[1].ok && cds[1].judged === 1 && cds[1].uses === 0 && !cds[2].ok && ['used', 'not awakened'].includes(cds[2].reason) && cds[2].uses === 0 && W.ok();
      return { ok, awaken: aw.ok, nam: nam.ok, namReason: nam.reason, namJudged, pinned, usesNam, rec1, cds, watch: W.sum() };
    });
  },

  // ---------------------------------------------------------------- POSTERIZER on the Styles layer
  // the speed boost on crossing the arc (on, kept, off; one status); a dunk in the air carries a ZONE-sourced noStrip
  // (so LOCK's UNBREAKABLE still counters it)
  async posterizerLegacy() {
    return court(async ({ sim, p, L, W }) => {
      place(sim, p, 30); sim.run(0.2, null, NO_STOP);
      L.dev.refill(p, 'zone'); const z = L.activate(p, 'zone');
      sim.run(0.2, null, NO_STOP);
      const has = () => (L.status.has(p, ZONE_SPEED) ? 1 : 0);
      const outside = has(); place(sim, p, 15); sim.run(0.1, null, NO_STOP);
      const inside = has(); const cap = L.status.get(p, ZONE_SPEED)?.caps?.runSpeed?.mul;
      place(sim, p, 30); sim.run(0.1, null, NO_STOP);
      const outAgain = has();
      place(sim, p, 7); sim.run(0.3, null, NO_STOP);
      let dunkGuard = null;
      const r = L.engine.launchExact(p, sim.hoops[0], { timeout: 1.2 });
      sim.run(1.5, () => { const s = L.status.get(p, ZONE_DUNK); if (s && !dunkGuard) dunkGuard = { source: s.source, noStrip: !!s.flags?.noStrip }; }, NO_STOP);
      const ok = z.ok && outside === 0 && inside === 1 && cap === ZONE.speed && outAgain === 0 && r.ok && dunkGuard?.source === 'giant.posterizer' && dunkGuard.noStrip
        && getZone(dunkGuard.source)?.id === 'giant.posterizer' && W.ok();
      return { ok, zone: z.ok, outside, inside, cap, outAgain, dunk: r.ok, dunkGuard, watch: W.sum() };
    });
  },

  // ---------------------------------------------------------------- displacement rules
  // a safe spot is inside the court and apart from every body; eligibility refuses teammates, the fallen, bodies held
  // by another move; the 2-point test follows the arc
  async displacementRules() {
    return court(async ({ sim, p, L }) => {
      place(sim, p, 10); const d = other(sim, 7.5), m = other(sim, 20, 5, { name: 'Mate', team: 0 });
      sim.run(0.3, null, NO_STOP);
      const B = L.engine.bounds();
      const corner = DP.safeSpot(L, d, B.x0 - 5, B.y0 - 5), onGiant = DP.safeSpot(L, d, p.pos.x, p.pos.y);
      const ctx = { p, layer: L, engine: L.engine, run: null, data: {} };
      const el = { opp: DP.eligible(ctx, d, 'ragdoll'), mate: DP.eligible(ctx, m, 'ragdoll') };
      const h = sim.hoops[0], c = h.rimCenter();
      const two = { rim: inTwoPoint(c.x + h.dir * 5, c.y, h), arc: inTwoPoint(c.x + h.dir * 25, c.y, h), other: inTwoPoint(c.x + h.dir * 60, c.y, h) };
      const inCourt = corner.x >= B.x0 && corner.y >= B.y0;
      const apart = Math.min(...sim.world.athletes.filter((a) => a !== d).map((a) => dist(a.pos, onGiant))) >= 2.2 - 1e-6;
      const ok = inCourt && apart && el.opp === null && el.mate === 'teammate' && two.rim && !two.arc && !two.other;
      return { ok, corner, onGiant, el, two };
    });
  },

  // ---------------------------------------------------------------- determinism
  async deterministic() {
    const once = () => court(async ({ sim, p, L }) => {
      place(sim, p, 13); const d = other(sim, 10.5); sim.run(0.3, null, NO_STOP);
      L.activate(p, 'a1', {}); sim.run(1, null, NO_STOP); L.activate(p, 'a1', {}); sim.run(2.5, null, NO_STOP);
      return JSON.stringify([p.pos, d.pos, sim.balls.map((b) => [b.x, b.y, b.z])].flat());
    });
    const a = await once(), b = await once();
    return { ok: a === b, same: a === b };
  },
};
