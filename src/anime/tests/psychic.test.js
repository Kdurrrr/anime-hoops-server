// PSYCHIC on the Styles layer (request 11 §24; docs/anime/psychic.md): the registry and metadata (the C and V context
// tables, the awakened C table and B, the Awakening's ball requirement and hold, the ORDINARY Zone, the icons' art
// rule), the AI hints, the old Styles-only path (every move is a play-layer move: each one refuses cleanly). The
// play-layer behaviour is play-psychic.test.js.
//   node tools/anime-test.mjs psychic
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/psychic/index.js';
import { ICONS } from '../styles/psychic/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/psychic/ai.js';
import { SHOT, TELE, TPASS, CONF, AWAKEN, BLITZ, SELF, TRUE } from '../styles/psychic/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/psychic/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['psychic.ordinaryShot', 'psychic.teleport', 'psychic.teleportPass', 'psychic.confusion', 'psychic.blitz', 'psychic.selfPass', 'psychic.truePower'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'psychic', ball, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    p.animeTeam = 0;
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const o = { sim, p, L, E, h, pos };
    for (const [name, d, s, team = 1] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = team; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(30).x, pos(30).y, Math.atan2(0, -h.dir));
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, Math.atan2(0, h.dir));
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);
    const S = getStyle('psychic');
    const bad = validateStyle('psychic');
    const A = S?.awakening, ab = (id) => getAbility(id);
    const ok = !!S && bad.length === 0 && S.rarity === 'limited'
      && S.slots.a1.onBall === 'psychic.ordinaryShot' && S.slots.a1.offBall === 'psychic.teleport'
      && S.slots.a2.onBall === 'psychic.teleportPass' && S.slots.a2.offBall === 'psychic.confusion'
      && A.slots.a1.onBall === 'psychic.selfPass' && A.slots.a1.offBall === 'psychic.blitz' && A.slots.a3 === 'psychic.truePower'
      && A.requires?.ball === 'own' && S.zones[0] === 'psychic.ordinary' && !!getZone('psychic.ordinary') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!ab(id))
      && ab('psychic.ordinaryShot').cooldown === SHOT.cooldown && ab('psychic.teleport').cooldown === TELE.cooldown
      && ab('psychic.teleportPass').cooldown === TPASS.cooldown && ab('psychic.confusion').cooldown === CONF.cooldown
      && ab('psychic.blitz').cooldown === BLITZ.cooldown && ab('psychic.selfPass').cooldown === SELF.cooldown && ab('psychic.selfPass').charges === SELF.charges
      && ab('psychic.truePower').uses === TRUE.uses
      && SCRIPTS.psychic?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'psychic';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.psychic?.dur };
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
  // the hints: the deep shot only deep and free; Confusion never on the carrier; True Power only on a close carrier on
  // our half; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A, M } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: E.teammatesOf(p), holder: [p, A, M].find((x) => x.ball) || null, hoop: h });
      place(sim, p, o.pos(38).x, o.pos(38).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(20, 10).x, o.pos(20, 10).y, 0);
      const deepFree = AI['psychic.ordinaryShot'].want(view());
      place(sim, p, o.pos(14).x, o.pos(14).y, Math.atan2(0, -h.dir));
      const close = AI['psychic.ordinaryShot'].want(view());
      // the teleport pass: M open near the rim
      place(sim, M, o.pos(8, -6).x, o.pos(8, -6).y, 0); place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir));
      const pass = AI['psychic.teleportPass'].want(view());
      // off the ball: A holds it right in front - no Confusion on him
      o.sim.play.ball.restart(A, { why: 'test' }); sim.run(0.05, null, NO_STOP);
      place(sim, A, o.pos(24).x, o.pos(24).y, 0); place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir));
      const confCarrier = AI['psychic.confusion'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = deepFree > 0.3 && close === 0 && pass > 0.3 && confCarrier === 0 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['psychic.ordinary'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.teamwork > 0.5;
      return { ok, deepFree, close, pass, confCarrier };
    }, { play: true, others: [['A', 20, 10], ['M', 8, -6, 0]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason };
    }, { others: [['A', 25, 0], ['M', 10, 5, 0]] }));
  },
};
