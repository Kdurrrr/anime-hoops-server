// CLUTCH on the Styles layer (request 11 §11; docs/anime/clutch.md): the registry and metadata (slots, the Awakening's
// ball condition and hold, the HUSTLE Zone, the icons' art rule), the AI hints (pure, reasoned, quiet where the move
// can't pay), the old Styles-only path (Jump Stop and Pressure Defense run on the engine recipes, Clutch 3 refuses
// cleanly). The play-layer behaviour is play-clutch.test.js.
//   node tools/anime-test.mjs clutch
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/clutch/index.js';
import { ICONS } from '../styles/clutch/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/clutch/ai.js';
import { JUMP, PRESSURE, AWAKEN, THREE } from '../styles/clutch/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/clutch/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [] } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play: false, you: { style: 'clutch', ball: true, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const o = { sim, p, L, E, h, pos };
    for (const [name, d, s] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = 1; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(18).x, pos(18).y, h.dir > 0 ? Math.PI : 0);
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, 0);
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);                                   // (the page does this from install())
    const S = getStyle('clutch');
    const bad = validateStyle('clutch');
    const ids = ['clutch.jumpStop', 'clutch.pressure', 'clutch.clutch3'];
    const ok = !!S && bad.length === 0 && S.rarity === 'rare' && S.slots.a1 === ids[0] && S.slots.a2 === ids[1] && S.awakening.slots.a3 === ids[2]
      && S.zones.length === 1 && S.zones[0] === 'clutch.hustle' && !!getZone('clutch.hustle') && S.awakening.requires?.ball === 'own'
      && S.awakening.hold === AWAKEN.hold && S.awakening.cine === AWAKEN.cine && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && ids.every((id) => !!getAbility(id))
      && getAbility('clutch.jumpStop').cooldown === JUMP.cooldown && getAbility('clutch.pressure').cooldown === PRESSURE.cooldown && getAbility('clutch.clutch3').uses === THREE.uses
      && getAbility('clutch.jumpStop').requires.ball === 'own' && getAbility('clutch.pressure').requires.ball === 'none'
      && SCRIPTS.clutch?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'clutch';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.clutch?.dur, zones: S?.zones };
  },
  // 9x9, palette keys only (abstract marks: the art rule)
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = ['jumpStop', 'pressure', 'clutch3'].every((k) => getAbility(`clutch.${k}`).icon === ICONS[k]);
    return { ok: bad.length === 0 && used, bad };
  },
  // the hints: every move has a reason; Jump Stop is quiet in close and out of range; Pressure needs a target within
  // reach and never with the ball; Clutch 3 is play-layer only; the Zone hint is keyed by its id
  async aiHints() {
    return oldPath(async (o) => {
      const { p, L, E, h, A } = o;
      const view = { p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p, hoop: h };
      const at18 = AI['clutch.jumpStop'].want(view);
      place(o.sim, p, o.pos(5).x, o.pos(5).y, 0);
      const at5 = AI['clutch.jumpStop'].want(view);
      place(o.sim, p, o.pos(40).x, o.pos(40).y, 0);
      const at40 = AI['clutch.jumpStop'].want(view);
      const pressWithBall = AI['clutch.pressure'].want(view);
      // seen from the opponent A (no ball) with Clutch holding it 6 ft away: pressure wants it; 20 ft away: not
      place(o.sim, p, o.pos(18).x, o.pos(18).y, 0); place(o.sim, A, o.pos(24).x, o.pos(24).y, 0);
      const viewA = { p: A, layer: L, engine: E, opps: E.opponentsOf(A), mates: [], holder: p, hoop: E.attackHoop(A) };
      const pressNear = AI['clutch.pressure'].want(viewA);
      place(o.sim, A, o.pos(38).x, o.pos(38).y, 0);
      const pressFar = AI['clutch.pressure'].want(viewA);
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = at18 > 0.3 && at5 === 0 && at40 === 0 && pressWithBall === 0 && pressNear > 0.3 && pressFar === 0 && whys && PLAY_ONLY.includes('clutch.clutch3')
        && ZONES['clutch.hustle'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.risk < 0.6 && AI['clutch.clutch3'].want(view) === 0;
      return { ok, at18, at5, at40, pressWithBall, pressNear, pressFar };
    }, { others: [['A', 30, 0]] });
  },
  // the Styles-only path: Jump Stop hops forward and shoots on the engine recipe; Pressure Defense slides (no ball);
  // Clutch 3 refuses with a reason (never a half-built move)
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L, E } = o;
      const d0 = Math.hypot(p.pos.x - o.h.x, p.pos.y - o.h.y);
      const r1 = L.activate(p, 'a1', {});
      sim.run(0.6, null, NO_STOP);
      const d1 = Math.hypot(p.pos.x - o.h.x, p.pos.y - o.h.y);
      sim.run(3, null, NO_STOP);
      const b = sim.balls.find((q) => !q.heldBy && !q.test);
      if (p.ball) E.dropBall?.(p);
      const x0 = { ...p.pos };
      const r2 = p.ball ? { ok: false, reason: 'still has the ball' } : L.activate(p, 'a2', {});
      sim.run(1, null, NO_STOP);
      const slid = Math.hypot(p.pos.x - x0.x, p.pos.y - x0.y);
      if (!p.ball && b) sim.layer.engine.grab?.(p, b);
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const r3 = L.activate(p, 'a3', {});
      const ok = r1.ok && d0 - d1 > 2 && r2.ok && slid > 1 && !r3.ok && /play layer|ball|awake/.test(r3.reason);
      return { ok, r1: r1.ok ? 'ok' : r1.reason, hop: d0 - d1, r2: r2.ok ? 'ok' : r2.reason, slid, aw: aw.ok ? 'ok' : aw.reason, r3: r3.reason };
    }, { others: [] }));
  },
};
