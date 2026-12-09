// SILVER on the Styles layer (request 11 §17, the July 2026 rework; docs/anime/silver.md): the registry and metadata
// (the C and V context tables, the follow-ups, the awakened C table and B, the Awakening's no-ball requirement and
// hold, the MONSTER Zone, the icons' art rule), the AI hints, the old Styles-only path (every move is a play-layer move:
// each one refuses cleanly). The play-layer behaviour is play-silver.test.js.
//   node tools/anime-test.mjs silver
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/silver/index.js';
import { ICONS } from '../styles/silver/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/silver/ai.js';
import { SKY, PUSH, SHOVE, TITAN, AWAKEN, EARTH, ASCEND, POSTER } from '../styles/silver/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/silver/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['silver.skyhand', 'silver.juggernaut', 'silver.silverPush', 'silver.pushFade', 'silver.dribblePush', 'silver.dirtyShove', 'silver.titanSmash', 'silver.earthshake', 'silver.monsterAscend', 'silver.posterizer'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'silver', ball, brain: 'idle' } });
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
    const S = getStyle('silver');
    const bad = validateStyle('silver');
    const A = S?.awakening;
    const ok = !!S && bad.length === 0 && S.rarity === 'miracle'
      && S.slots.a1.onBall === 'silver.silverPush' && S.slots.a1.offBall === 'silver.skyhand'
      && S.slots.a2.onBall === 'silver.titanSmash' && S.slots.a2.offBall === 'silver.dirtyShove'
      && A.slots.a1.onBall === 'silver.monsterAscend' && A.slots.a1.offBall === 'silver.earthshake' && A.slots.a3 === 'silver.posterizer'
      && A.requires?.ball === 'none' && S.zones[0] === 'silver.monster' && !!getZone('silver.monster') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!getAbility(id))
      && getAbility('silver.skyhand').cooldown === SKY.cooldown && getAbility('silver.skyhand').followups?.ok === 'silver.juggernaut'
      && getAbility('silver.silverPush').cooldown === PUSH.cooldown && getAbility('silver.dirtyShove').cooldown === SHOVE.cooldown
      && getAbility('silver.titanSmash').cooldown === TITAN.cooldown && getAbility('silver.earthshake').uses === EARTH.uses
      && getAbility('silver.monsterAscend').uses === ASCEND.uses && getAbility('silver.posterizer').uses === POSTER.uses
      && ['silver.juggernaut', 'silver.pushFade', 'silver.dribblePush'].every((id) => getAbility(id).kind === 'followup')
      && SCRIPTS.silver?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'silver';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.silver?.dur };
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
  // the hints: Titan Smash only inside the free-throw line, the push on a crowding defender, the posterizer with a man
  // in front, Monster Ascend only from deep; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p, hoop: h });
      place(sim, p, o.pos(12).x, o.pos(12).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(7).x, o.pos(7).y, 0);
      const titanIn = AI['silver.titanSmash'].want(view()), pushIn = AI['silver.silverPush'].want(view()), posterIn = AI['silver.posterizer'].want(view());
      const ascendIn = AI['silver.monsterAscend'].want(view());
      place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(45, 14).x, o.pos(45, 14).y, 0);
      const titanOut = AI['silver.titanSmash'].want(view()), pushOut = AI['silver.silverPush'].want(view()), ascendOut = AI['silver.monsterAscend'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = titanIn > 0.3 && titanOut === 0 && pushIn > 0.3 && pushOut === 0 && posterIn > 0.3 && ascendIn === 0 && ascendOut > 0.2 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['silver.monster'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.aggression > 0.5;
      return { ok, titanIn, titanOut, pushIn, pushOut, posterIn, ascendIn, ascendOut };
    }, { play: true, others: [['A', 15, 0]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason };
    }, { others: [['A', 5, 0]] }));
  },
};
