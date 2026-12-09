// TATLIS V2 on the Styles layer (request 11 §19; docs/anime/tatlis.md): the registry and metadata (C, the V context
// table, the awakened C and B tables, Stare Down, the Awakening's no-ball requirement and hold, the DEATH Zone, the
// icons' art rule), the AI hints, the old Styles-only path (every move is a play-layer move: each one refuses
// cleanly). The play-layer behaviour is play-tatlis.test.js.
//   node tools/anime-test.mjs tatlis
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/tatlis/index.js';
import { ICONS } from '../styles/tatlis/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/tatlis/ai.js';
import { PHANTOM, SOULWALK, SOULCATCH, AWAKEN, PAINT, SCREAM, DEADLY } from '../styles/tatlis/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/tatlis/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['tatlis.phantomStep', 'tatlis.soulWalk', 'tatlis.soulCatch', 'tatlis.stareDown', 'tatlis.deathPainting', 'tatlis.scream', 'tatlis.deadlyDistance'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'tatlis', ball, brain: 'idle' } });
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
    const S = getStyle('tatlis');
    const bad = validateStyle('tatlis');
    const A = S?.awakening;
    const ok = !!S && bad.length === 0 && S.rarity === 'limited' && S.version === 'V2'
      && S.slots.a1 === 'tatlis.phantomStep' && S.slots.a2.onBall === 'tatlis.soulWalk' && S.slots.a2.offBall === 'tatlis.soulCatch'
      && A.slots.a1.onBall === 'tatlis.phantomStep' && A.slots.a1.offBall === 'tatlis.deathPainting'
      && A.slots.a3.onBall === 'tatlis.deadlyDistance' && A.slots.a3.offBall === 'tatlis.scream'
      && A.requires?.ball === 'none' && S.zones[0] === 'tatlis.death' && !!getZone('tatlis.death') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!getAbility(id))
      && getAbility('tatlis.phantomStep').cooldown === PHANTOM.cooldown && getAbility('tatlis.phantomStep').charges === PHANTOM.charges
      && getAbility('tatlis.soulWalk').cooldown === SOULWALK.cooldown && getAbility('tatlis.soulCatch').cooldown === SOULCATCH.cooldown
      && getAbility('tatlis.deathPainting').uses === PAINT.uses && getAbility('tatlis.scream').uses === SCREAM.uses && getAbility('tatlis.deadlyDistance').uses === DEADLY.uses
      && SCRIPTS.tatlis?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'tatlis';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.tatlis?.dur };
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
  // the hints: the step and the walk only with a man in front; the catch only on a close carrier; Deadly Distance never
  // past its reach; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p.ball ? p : A.ball ? A : null, hoop: h });
      place(sim, p, o.pos(20).x, o.pos(20).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(15).x, o.pos(15).y, 0);
      const stepIn = AI['tatlis.phantomStep'].want(view()), walkIn = AI['tatlis.soulWalk'].want(view());
      place(sim, A, o.pos(35, 14).x, o.pos(35, 14).y, 0);
      const stepOut = AI['tatlis.phantomStep'].want(view()), walkOut = AI['tatlis.soulWalk'].want(view()), catchBall = AI['tatlis.soulCatch'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = stepIn > 0.3 && stepOut === 0 && walkIn > 0.3 && walkOut === 0 && catchBall === 0 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['tatlis.death'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.aggression > 0.5;
      return { ok, stepIn, stepOut, walkIn, walkOut, catchBall };
    }, { play: true, others: [['A', 15, 0]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason };
    }, { others: [['A', 5, 0]] }));
  },
};
