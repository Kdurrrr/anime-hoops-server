// CURSE KING on the Styles layer (request 11 §23; docs/anime/curseking.md): the registry and metadata (the C and V
// context tables, the awakened table and B, the Awakening's ball requirement and hold, MALEVOLENT VISION, the icons'
// art rule), the AI hints, the old Styles-only path (every move is a play-layer move: each one refuses
// cleanly). The play-layer behaviour is play-curseking.test.js.
//   node tools/anime-test.mjs curseking
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/curseking/index.js';
import { ICONS } from '../styles/curseking/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/curseking/ai.js';
import { REBOUND, WSLASH, DISMANTLE, RLD, AWAKEN, KING, CLEAVE, MDUNK } from '../styles/curseking/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/curseking/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['curseking.rebound', 'curseking.slashLayup', 'curseking.worldSlash', 'curseking.dismantle', 'curseking.redLineDribble', 'curseking.redLineShot', 'curseking.kingOfCurses', 'curseking.cleaveThrow', 'curseking.malevolentDunk'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'curseking', ball, brain: 'idle' } });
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
    const S = getStyle('curseking');
    const bad = validateStyle('curseking');
    const A = S?.awakening, ab = (id) => getAbility(id);
    const ok = !!S && bad.length === 0 && S.rarity === 'limited'
      && S.slots.a1.onBall === 'curseking.worldSlash' && S.slots.a1.offBall === 'curseking.rebound'
      && S.slots.a2.onBall === 'curseking.redLineDribble' && S.slots.a2.offBall === 'curseking.dismantle'
      && A.slots.a1.onBall === 'curseking.kingOfCurses' && A.slots.a1.offBall === 'curseking.rebound'
      && A.slots.a2.onBall === 'curseking.cleaveThrow' && A.slots.a2.offBall === 'curseking.dismantle' && A.slots.a3 === 'curseking.malevolentDunk'
      && A.requires?.ball === 'own' && S.zones[0] === 'curseking.malevolentVision' && !!getZone('curseking.malevolentVision') && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!ab(id))
      && ab('curseking.rebound').cooldown === REBOUND.cooldown && ab('curseking.rebound').followups?.ok === 'curseking.slashLayup'
      && ab('curseking.redLineDribble').cooldown === RLD.cooldown && ab('curseking.redLineDribble').followups?.ok === 'curseking.redLineShot'
      && ab('curseking.slashLayup').kind === 'followup' && ab('curseking.redLineShot').kind === 'followup'
      && ab('curseking.worldSlash').cooldown === WSLASH.cooldown && ab('curseking.dismantle').cooldown === DISMANTLE.cooldown
      && ab('curseking.kingOfCurses').uses === KING.uses && ab('curseking.cleaveThrow').uses === CLEAVE.uses && ab('curseking.malevolentDunk').uses === MDUNK.uses
      && SCRIPTS.curseking?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'curseking';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.curseking?.dur, req: A?.requires };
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
  // the hints: World Red Slash when men crowd him, not when nobody is near; Malevolent Dunk only on a close man;
  // every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: E.teammatesOf(p), holder: [p, A].find((x) => x.ball) || null, hoop: h });
      place(sim, p, o.pos(30).x, o.pos(30).y, Math.atan2(0, -h.dir)); place(sim, A, o.pos(27, 1).x, o.pos(27, 1).y, 0);
      const slash = AI['curseking.worldSlash'].want(view());
      place(sim, A, o.pos(5, 20).x, o.pos(5, 20).y, 0);
      const slashFar = AI['curseking.worldSlash'].want(view());
      const dunkFar = AI['curseking.malevolentDunk'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = slash > 0.3 && slashFar === 0 && dunkFar === 0 && whys
        && PLAY_ONLY.length === IDS.length && ZONES['curseking.malevolentVision'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.risk > 0;
      return { ok, slash, slashFar, dunkFar };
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
