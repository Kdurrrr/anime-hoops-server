// QUICK on the Styles layer (request 11 §12; docs/anime/quick.md): the registry and metadata (slots, the Awakening
// with no condition and its hold, the SPRINTER Zone, the icons' art rule), the AI hints (pure, reasoned, quiet where
// the move can't pay), the old Styles-only path (Dash on the engine's drive, Boost and Speed as statuses). The
// play-layer behaviour is play-quick.test.js.
//   node tools/anime-test.mjs quick
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/quick/index.js';
import { ICONS } from '../styles/quick/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/quick/ai.js';
import { DASH, BOOST, AWAKEN, SPEED } from '../styles/quick/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/quick/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], ball = false } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play: false, you: { style: 'quick', ball, brain: 'idle' } });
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
    const S = getStyle('quick');
    const bad = validateStyle('quick');
    const ids = ['quick.dash', 'quick.boost', 'quick.speed'];
    const ok = !!S && bad.length === 0 && S.rarity === 'rare' && S.slots.a1 === ids[0] && S.slots.a2 === ids[1] && S.awakening.slots.a3 === ids[2]
      && S.zones.length === 1 && S.zones[0] === 'quick.sprinter' && !!getZone('quick.sprinter') && S.awakening.requires == null
      && S.awakening.hold === AWAKEN.hold && S.awakening.cine === AWAKEN.cine && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && ids.every((id) => !!getAbility(id))
      && getAbility('quick.dash').cooldown === DASH.cooldown && getAbility('quick.boost').cooldown === BOOST.cooldown && getAbility('quick.speed').uses === SPEED.uses
      && getAbility('quick.dash').requires.ball === 'none' && SCRIPTS.quick?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'quick';
    return { ok, bad, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.quick?.dur, zones: S?.zones };
  },
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = ['dash', 'boost', 'speed'].every((k) => getAbility(`quick.${k}`).icon === ICONS[k]);
    return { ok: bad.length === 0 && used, bad };
  },
  // the hints: a dash for a race (a loose ball in reach, never one at his feet), Boost never when slowed, the Zone keyed
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E } = o;
      E.dropBall?.(p); sim.run(0.05, null, NO_STOP);
      const view = { p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: null, hoop: o.h };
      // a loose ball 15 ft away: dash at it; 3 ft away: no
      const b = sim.balls.find((q) => !q.heldBy && !q.test) || null;
      const putBall = (dx) => { if (b) { b.x = p.pos.x + dx; b.y = p.pos.y; b.z = 0.5; b.vx = b.vy = b.vz = 0; } };
      putBall(15); const far = AI['quick.dash'].want(view), to = AI['quick.dash'].intent(view).to;
      putBall(3); const near = AI['quick.dash'].want(view);
      L.status.apply(p, { id: 't.slow', cat: 'slow', caps: { runSpeed: { mul: 0.7 } }, dur: 2 });
      putBall(15); const boostSlowed = AI['quick.boost'].want(view);
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = !!b && far > 0.5 && !!to && near === 0 && boostSlowed === 0 && whys && ZONES['quick.sprinter'] === AI.zone && typeof COUNTER.threats === 'function' && PLAY_ONLY.length === 0;
      return { ok, far, near, boostSlowed, to };
    }, { ball: true });
  },
  // the Styles-only path: Dash runs on the engine's drive (far, off the ball); Boost and Speed are statuses
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L } = o;
      const x0 = { ...p.pos };
      const r1 = L.activate(p, 'a1', { dir: { x: 0, y: 1 } });
      sim.run(1.2, null, NO_STOP);
      const moved = Math.hypot(p.pos.x - x0.x, p.pos.y - x0.y);
      const r2 = L.activate(p, 'a2', {});
      sim.run(0.2, null, NO_STOP);
      const boosted = L.status.has(p, 'quick.boost');
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(AWAKEN.hold + 0.2, null, NO_STOP);
      const r3 = L.activate(p, 'a3', {});
      sim.run(0.3, null, NO_STOP);
      const fast = L.status.has(p, 'quick.speed');
      const ok = r1.ok && moved > 12 && r2.ok && boosted && aw.ok && r3.ok && fast;
      return { ok, r1: r1.ok ? 'ok' : r1.reason, moved, r2: r2.ok ? 'ok' : r2.reason, boosted, aw: aw.ok ? 'ok' : aw.reason, r3: r3.ok ? 'ok' : r3.reason, fast };
    }));
  },
};
