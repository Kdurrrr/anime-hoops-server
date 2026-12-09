// BASKETBALL UNC on the Styles layer (request 11 §16; docs/anime/basketballunc.md): the registry and metadata (the
// C and V tables, the awakened C table and B, the Awakening's ball requirement and hold, the OLDSCHOOL Zone, the icons'
// art rule), the AI hints, the old Styles-only path (every move is a play-layer move: each one refuses cleanly). The
// play-layer behaviour is play-basketballunc.test.js.
//   node tools/anime-test.mjs basketballunc
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, cooldownKey } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/basketballunc/index.js';
import { ICONS } from '../styles/basketballunc/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/basketballunc/ai.js';
import { CANE, RELAY, WHEEL, AWAKEN, STILL, UBLOCK } from '../styles/basketballunc/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/basketballunc/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['basketballunc.caneEffect', 'basketballunc.uncRelay', 'basketballunc.wheelchairDash', 'basketballunc.uncBlock', 'basketballunc.stillGotIt'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'basketballunc', ball: true, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    p.animeTeam = 0;
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const o = { sim, p, L, E, h, pos };
    for (const [name, d, s, team = 1] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = team; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(20).x, pos(20).y, Math.atan2(0, -h.dir));
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, Math.atan2(0, h.dir));
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);
    const S = getStyle('basketballunc');
    const bad = validateStyle('basketballunc');
    const A = S?.awakening;
    const ok = !!S && bad.length === 0 && S.rarity === 'miracle' && S.slots.a1 === 'basketballunc.caneEffect'
      && S.slots.a2.onBall === 'basketballunc.uncRelay' && S.slots.a2.offBall === 'basketballunc.wheelchairDash'
      && A.slots.a1.onBall === 'basketballunc.caneEffect' && A.slots.a1.offBall === 'basketballunc.uncBlock' && A.slots.a3 === 'basketballunc.stillGotIt'
      && A.requires?.ball === 'own' && S.zones[0] === 'basketballunc.oldschool' && !!getZone('basketballunc.oldschool') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!getAbility(id))
      && getAbility('basketballunc.caneEffect').cooldown === CANE.cooldown && getAbility('basketballunc.uncRelay').cooldown === RELAY.cooldown
      && getAbility('basketballunc.wheelchairDash').cooldown === WHEEL.cooldown && getAbility('basketballunc.stillGotIt').uses === STILL.uses
      && getAbility('basketballunc.uncBlock').uses === UBLOCK.uses && SCRIPTS.basketballunc?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'basketballunc';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.basketballunc?.dur };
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
  // the hints: the cane on a crowding defender, the solo relay near the rim, the car dunk only with a man in front at
  // the arc; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p, hoop: h });
      const caneNear = AI['basketballunc.caneEffect'].want(view()), soloFar = AI['basketballunc.uncRelay'].want(view());
      const stillOff = AI['basketballunc.stillGotIt'].want(view());
      place(sim, p, o.pos(22).x, o.pos(22).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(17).x, o.pos(17).y, 0);
      const stillOn = AI['basketballunc.stillGotIt'].want(view());
      place(sim, A, o.pos(40, 14).x, o.pos(40, 14).y, 0);
      const caneFar = AI['basketballunc.caneEffect'].want(view());
      place(sim, p, o.pos(12).x, o.pos(12).y, Math.atan2(0, -h.dir));
      const soloNear = AI['basketballunc.uncRelay'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = caneNear > 0.3 && caneFar === 0 && soloNear > 0.3 && stillOn > 0.3 && whys && PLAY_ONLY.length === IDS.length
        && ZONES['basketballunc.oldschool'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.patience > 0.5;
      return { ok, caneNear, caneFar, soloFar, soloNear, stillOff, stillOn };
    }, { play: true, others: [['A', 15, 0]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const r3 = L.activate(p, 'a3', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && aw.ok && !r3.ok && /play layer/.test(r3.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason, aw: aw.ok ? 'ok' : aw.reason, r3: r3.reason };
    }, { others: [['A', 5, 0]] }));
  },
};
