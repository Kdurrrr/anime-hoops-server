// BASKETBALL GOD on the Styles layer (request 11 §21; docs/anime/basketballgod.md): the registry and metadata (C, V,
// the awakened C and B, the Awakening's no-ball requirement and hold, the REAL BASKETBALL Zone, the icons' art rule),
// the AI hints, the old Styles-only path (every move is a play-layer move: each one refuses cleanly). The play-layer
// behaviour is play-basketballgod.test.js.
//   node tools/anime-test.mjs basketballgod
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/basketballgod/index.js';
import { ICONS } from '../styles/basketballgod/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/basketballgod/ai.js';
import { REVERSE, SHAMMGOD, AWAKEN, HEAVEN, GODS3 } from '../styles/basketballgod/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/basketballgod/live.js';
import { jeepMotion } from '../styles/basketballgod/jeep.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['basketballgod.reverseDunk', 'basketballgod.shammgod', 'basketballgod.dunkOverHeaven', 'basketballgod.gods3'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'basketballgod', ball, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    p.animeTeam = 0;
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const o = { sim, p, L, E, h, pos };
    for (const [name, d, s, team = 1] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = team; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(18).x, pos(18).y, Math.atan2(0, -h.dir));
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, Math.atan2(0, h.dir));
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);
    const S = getStyle('basketballgod');
    const bad = validateStyle('basketballgod');
    const A = S?.awakening;
    const ok = !!S && bad.length === 0 && S.rarity === 'limited'
      && S.slots.a1 === 'basketballgod.reverseDunk' && S.slots.a2 === 'basketballgod.shammgod'
      && A.slots.a1 === 'basketballgod.dunkOverHeaven' && A.slots.a2 === 'basketballgod.shammgod' && A.slots.a3 === 'basketballgod.gods3'
      && A.requires?.ball === 'none' && S.zones[0] === 'basketballgod.realBasketball' && !!getZone('basketballgod.realBasketball') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!getAbility(id))
      && getAbility('basketballgod.reverseDunk').cooldown === REVERSE.cooldown
      && getAbility('basketballgod.shammgod').cooldown === SHAMMGOD.cooldown && getAbility('basketballgod.shammgod').charges === SHAMMGOD.charges
      && getAbility('basketballgod.dunkOverHeaven').uses === HEAVEN.uses && getAbility('basketballgod.gods3').uses === GODS3.uses
      && SCRIPTS.basketballgod?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'basketballgod';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.basketballgod?.dur };
  },
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = IDS.every((id) => getAbility(id).icon === ICONS[id.split('.')[1]]);
    return { ok: bad.length === 0 && used, bad };
  },
  // the Jeep's motion (pure): it drives in, settles, stays put, then drives off and fades
  async jeepMotion() {
    const a = jeepMotion(0, { arrive: 0.35, life: 2 }), b = jeepMotion(0.35, { arrive: 0.35, life: 2 }), c = jeepMotion(1.2, { arrive: 0.35, life: 2 }), d = jeepMotion(1.95, { arrive: 0.35, life: 2 });
    const ok = a.along < -10 && Math.abs(b.along) < 1e-9 && b.arrived && Math.abs(c.along) < 1e-9 && c.alpha === 1 && d.along > 0 && d.alpha < 0.5;
    return { ok, a, b, c, d };
  },
  // the hints: the Reverse Dunk only inside the arc; the Shammgod only with a man in front; God's 3 only with one
  // close; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p.ball ? p : null, hoop: h });
      place(sim, A, o.pos(13).x, o.pos(13).y, 0);
      const revIn = AI['basketballgod.reverseDunk'].want(view()), shamIn = AI['basketballgod.shammgod'].want(view());
      place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir));
      const revOut = AI['basketballgod.reverseDunk'].want(view());
      place(sim, p, o.pos(18).x, o.pos(18).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(35, 14).x, o.pos(35, 14).y, 0);
      const shamOut = AI['basketballgod.shammgod'].want(view()), godOut = AI['basketballgod.gods3'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = revIn > 0.2 && revOut === 0 && shamIn > 0.3 && shamOut === 0 && godOut === 0 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['basketballgod.realBasketball'] === AI.zone && typeof COUNTER.threats === 'function' && COUNTER.stealFrom === 'rear' && PERSONALITY.aggression > 0.5;
      return { ok, revIn, revOut, shamIn, shamOut, godOut };
    }, { play: true, others: [['A', 13, 0]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason };
    }, { others: [['A', 13, 0]] }));
  },
};
