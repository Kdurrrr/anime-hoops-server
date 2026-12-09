// IZURE on the Styles layer (request 11 §15; docs/anime/izure.md): the registry and metadata (the Instinct slot, the
// V table, the Awakening's own meter and hold, the TOMOWARE Zone, the icons' art rule), the AI hints, the old
// Styles-only path (every move is a play-layer move: each one refuses cleanly). The play-layer behaviour is
// play-izure.test.js.
//   node tools/anime-test.mjs izure
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, cooldownKey } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/izure/index.js';
import { ICONS } from '../styles/izure/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/izure/ai.js';
import { CHAIN, AWAKEN, TRY } from '../styles/izure/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/izure/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['izure.instinct1', 'izure.instinct2', 'izure.instinct3', 'izure.fastStep', 'izure.lastPush', 'izure.fakeout', 'izure.tryHarder'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'izure', ball: true, brain: 'idle' } });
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
    const S = getStyle('izure');
    const bad = validateStyle('izure');
    const ok = !!S && bad.length === 0 && S.rarity === 'mythic' && typeof S.slots.a1 === 'function' && S.slots.a2.onBall === 'izure.lastPush' && S.slots.a2.offBall === 'izure.fastStep'
      && S.awakening.slots.a1 === 'izure.fakeout' && S.awakening.slots.a3 === 'izure.tryHarder' && S.awakening.meter === 'own' && !S.awakening.requires
      && S.zones[0] === 'izure.tomoware' && !!getZone('izure.tomoware') && S.awakening.hold === AWAKEN.hold && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold
      && IDS.every((id) => !!getAbility(id)) && IDS.slice(0, 3).every((id) => getAbility(id).cooldown === CHAIN.cooldown && cooldownKey(id) === '#cd:izure.instinct')
      && getAbility('izure.tryHarder').uses === TRY.uses && SCRIPTS.izure?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'izure';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.izure?.dur };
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
  // the hints: the slot's own Instinct only (the other two are 0); III only when it blinds somebody; Last Push when
  // pressed; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p, hoop: h });
      const i1 = AI['izure.instinct1'].want(view()), i2 = AI['izure.instinct2'].want(view()), i3 = AI['izure.instinct3'].want(view());
      const lastNear = AI['izure.lastPush'].want(view());
      place(sim, A, o.pos(40, 14).x, o.pos(40, 14).y, 0);
      const lastFar = AI['izure.lastPush'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = i1 > 0.3 && i2 === 0 && i3 === 0 && lastNear > 0.3 && lastFar === 0 && whys && PLAY_ONLY.length === IDS.length
        && ZONES['izure.tomoware'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.aggression > 0.5;
      return { ok, i1, i2, i3, lastNear, lastFar };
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
    }, { others: [['A', 15, 0]] }));
  },
};
