// HONORED ONE on the Styles layer (request 11 §22; docs/anime/honoredone.md): the registry and metadata (the C and V
// context tables, the awakened table and B, the Awakening's empty-hands requirement and hold, INFINITY VISION, the
// icons' art rule), the AI hints, the old Styles-only path (every move is a play-layer move: each one refuses
// cleanly). The play-layer behaviour is play-honoredone.test.js.
//   node tools/anime-test.mjs honoredone
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/honoredone/index.js';
import { ICONS } from '../styles/honoredone/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/honoredone/ai.js';
import { LAPSE, LSHOT, PULL, REV, HDASH, AWAKEN, MAXD, HSHOT, IDUNK } from '../styles/honoredone/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/honoredone/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['honoredone.lapseDribble', 'honoredone.lapseShot', 'honoredone.lapsePull', 'honoredone.reversalDribble', 'honoredone.hollowDash', 'honoredone.maximumDribble', 'honoredone.hollowShot', 'honoredone.infinityDunk'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'honoredone', ball, brain: 'idle' } });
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
    const S = getStyle('honoredone');
    const bad = validateStyle('honoredone');
    const A = S?.awakening, ab = (id) => getAbility(id);
    const ok = !!S && bad.length === 0 && S.rarity === 'limited'
      && S.slots.a1.onBall === 'honoredone.lapseDribble' && S.slots.a1.offBall === 'honoredone.lapsePull'
      && S.slots.a2.onBall === 'honoredone.reversalDribble' && S.slots.a2.offBall === 'honoredone.hollowDash'
      && A.slots.a1.onBall === 'honoredone.maximumDribble' && A.slots.a1.offBall === 'honoredone.lapsePull'
      && A.slots.a2.onBall === 'honoredone.hollowShot' && A.slots.a2.offBall === 'honoredone.hollowDash' && A.slots.a3 === 'honoredone.infinityDunk'
      && A.requires?.ball === 'none' && S.zones[0] === 'honoredone.infinityVision' && !!getZone('honoredone.infinityVision') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!ab(id))
      && ab('honoredone.lapseDribble').cooldown === LAPSE.cooldown && ab('honoredone.lapseDribble').followups?.ok === 'honoredone.lapseShot'
      && ab('honoredone.lapseShot').kind === 'followup' && ab('honoredone.lapsePull').cooldown === PULL.cooldown
      && ab('honoredone.reversalDribble').cooldown === REV.cooldown && ab('honoredone.hollowDash').cooldown === HDASH.cooldown
      && ab('honoredone.maximumDribble').uses === MAXD.uses && ab('honoredone.hollowShot').uses === HSHOT.uses && ab('honoredone.infinityDunk').uses === IDUNK.uses
      && SCRIPTS.honoredone?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'honoredone';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.honoredone?.dur, req: A?.requires };
  },
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = IDS.every((id) => getAbility(id).icon === ICONS[id.split('.')[1]]);
    return { ok: bad.length === 0 && used, bad, used };
  },
  // the hints: Lapse Shot only inside its range; the pull never on a man beside us; the Infinity Dunk only on a close
  // man; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: E.teammatesOf(p), holder: [p, A].find((x) => x.ball) || null, hoop: h });
      place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(20, 10).x, o.pos(20, 10).y, 0);
      const shot = AI['honoredone.lapseShot'].want(view());
      place(sim, p, o.pos(10).x, o.pos(10).y, Math.atan2(0, -h.dir));
      const near = AI['honoredone.lapseShot'].want(view());
      place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(26, 1).x, o.pos(26, 1).y, 0);
      const lapse = AI['honoredone.lapseDribble'].want(view());
      place(sim, A, o.pos(5, 20).x, o.pos(5, 20).y, 0);
      const lapseFar = AI['honoredone.lapseDribble'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = shot > 0.3 && near === 0 && lapse > 0.3 && lapseFar === 0 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['honoredone.infinityVision'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.risk > 0;
      return { ok, shot, near, lapse, lapseFar };
    }, { play: true, others: [['A', 20, 10]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason };
    }, { others: [['A', 25, 0]] }));
  },
};
