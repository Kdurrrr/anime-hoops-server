// PERFECTION V2 on the Styles layer (request 11 §18; docs/anime/perfection.md): the registry and metadata (the C and
// V context tables, the follow-ups, the awakened C table and B, the Awakening's no-ball requirement and hold, the
// EVOLVED Zone, the icons' art rule), V2 only (none of V1's Blink, Evolution, Perfect Play), the AI hints, the old
// Styles-only path (every move is a play-layer move: each one refuses cleanly). The play-layer behaviour is
// play-perfection.test.js.
//   node tools/anime-test.mjs perfection
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, listAbilities } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/perfection/index.js';
import { ICONS } from '../styles/perfection/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/perfection/ai.js';
import { DRIB, SHOT, GRAB, DEF, AWAKEN, UNW, ALLEY } from '../styles/perfection/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/perfection/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['perfection.perfectDribble', 'perfection.perfectMove', 'perfection.perfectSlam', 'perfection.perfectShot', 'perfection.instantGrab', 'perfection.perfectDefense', 'perfection.unwillingRun', 'perfection.unwillingAssist', 'perfection.selfAlley'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'perfection', ball, brain: 'idle' } });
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
    const S = getStyle('perfection');
    const bad = validateStyle('perfection');
    const A = S?.awakening;
    // V2 only: nothing of V1 (Blink, Evolution, Perfect Play) is registered under the Style
    const v1 = listAbilities().map((a) => a.id).filter((id) => /^perfection\.(blink|evolution|perfectPlay)/i.test(id));
    const ok = !!S && bad.length === 0 && S.rarity === 'limited' && S.version === 'V2' && v1.length === 0
      && S.slots.a1.onBall === 'perfection.perfectDribble' && S.slots.a1.offBall === 'perfection.instantGrab'
      && S.slots.a2.onBall === 'perfection.perfectShot' && S.slots.a2.offBall === 'perfection.perfectDefense'
      && A.slots.a1.onBall === 'perfection.perfectDribble' && A.slots.a1.offBall === 'perfection.unwillingRun'
      && A.slots.a2.offBall === 'perfection.perfectDefense' && A.slots.a3 === 'perfection.selfAlley'
      && A.requires?.ball === 'none' && S.zones[0] === 'perfection.evolved' && !!getZone('perfection.evolved') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!getAbility(id))
      && getAbility('perfection.perfectDribble').cooldown === DRIB.cooldown && getAbility('perfection.perfectShot').cooldown === SHOT.cooldown
      && getAbility('perfection.instantGrab').cooldown === GRAB.cooldown && getAbility('perfection.perfectDefense').cooldown === DEF.cooldown
      && getAbility('perfection.unwillingRun').uses === UNW.uses && getAbility('perfection.selfAlley').uses === ALLEY.uses
      && getAbility('perfection.unwillingRun').followups?.ok === 'perfection.unwillingAssist'
      && ['perfection.perfectMove', 'perfection.perfectSlam', 'perfection.unwillingAssist'].every((id) => getAbility(id).kind === 'followup')
      && SCRIPTS.perfection?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'perfection';
    return { ok, bad, v1, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.perfection?.dur };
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
  // the hints: the shot in range with room, never past its reach; the dribble on a crowding defender; the grab only
  // with a loose ball; the defense only near an enemy set to shoot; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p.ball ? p : A.ball ? A : null, hoop: h });
      place(sim, p, o.pos(20).x, o.pos(20).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(30, 12).x, o.pos(30, 12).y, 0);
      const shotIn = AI['perfection.perfectShot'].want(view()), dribOpen = AI['perfection.perfectDribble'].want(view());
      place(sim, A, o.pos(15).x, o.pos(15).y, 0);
      const dribCrowd = AI['perfection.perfectDribble'].want(view());
      place(sim, p, o.pos(SHOT.maxD + 5).x, o.pos(SHOT.maxD + 5).y, Math.atan2(0, -h.dir));
      const shotOut = AI['perfection.perfectShot'].want(view());
      const grabNone = AI['perfection.instantGrab'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = shotIn > 0.3 && shotOut === 0 && dribCrowd > dribOpen && grabNone === 0 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['perfection.evolved'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.patience > 0.5;
      return { ok, shotIn, shotOut, dribOpen, dribCrowd, grabNone };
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
