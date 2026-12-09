// SWITCHER on the Styles layer (request 11 §25; docs/anime/switcher.md): the registry and metadata (C and V, the
// awakened table, the Awakening's empty-hands requirement and hold, no personalized Zone, the icons' art rule), the AI
// hints, the old Styles-only path (every move is a play-layer move: each one refuses cleanly). The play-layer
// behaviour is play-switcher.test.js.
//   node tools/anime-test.mjs switcher
import { makeSim } from './harness.js';
import { getStyle, validateStyle } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/switcher/index.js';
import { ICONS } from '../styles/switcher/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/switcher/ai.js';
import { CDASH, SWITCH, AWAKEN, BROTHERS, IMAGINE } from '../styles/switcher/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/switcher/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const IDS = ['switcher.cursedDash', 'switcher.switch', 'switcher.brothers', 'switcher.imagination'];
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false, ball = true } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'switcher', ball, brain: 'idle' } });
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
    const S = getStyle('switcher');
    const bad = validateStyle('switcher');
    const A = S?.awakening, ab = (id) => getAbility(id);
    const ok = !!S && bad.length === 0 && S.rarity === 'limited'
      && S.slots.a1 === 'switcher.cursedDash' && S.slots.a2 === 'switcher.switch'
      && A.slots.a1.onBall === 'switcher.brothers' && A.slots.a1.offBall === 'switcher.cursedDash'
      && A.slots.a2.onBall === 'switcher.imagination' && A.slots.a2.offBall === 'switcher.switch'
      && A.requires?.ball === 'none' && S.zones.length === 0 && A.hold === AWAKEN.hold
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && IDS.every((id) => !!ab(id))
      && ab('switcher.cursedDash').cooldown === CDASH.cooldown && ab('switcher.switch').cooldown === SWITCH.cooldown
      && ab('switcher.brothers').uses === BROTHERS.uses && ab('switcher.imagination').uses === IMAGINE.uses
      && ab('switcher.brothers').kind === 'awakened' && ab('switcher.imagination').kind === 'awakened'
      && SCRIPTS.switcher?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'switcher';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.switcher?.dur, req: A?.requires };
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
  // the hints: Switch when a teammate is open under the rim in his look, not when the mate is covered or behind him;
  // the Awakening with empty hands only; every hint has a reason
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, M, A } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: E.teammatesOf(p), holder: [p, M, A].find((x) => x.ball) || null, hoop: h });
      p.facing = p.bodyFacing = Math.atan2(M.pos.y - p.pos.y, M.pos.x - p.pos.x);
      const open = AI['switcher.switch'].want(view());
      place(sim, A, M.pos.x + 2, M.pos.y, 0);
      const covered = AI['switcher.switch'].want(view());
      const awBall = AI.awaken.want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = open > 0.3 && covered === 0 && awBall === 0 && whys
        && PLAY_ONLY.length === IDS.length && Object.keys(ZONES).length === 0 && typeof COUNTER.threats === 'function' && PERSONALITY.teamwork > 0.5;
      return { ok, open, covered, awBall };
    }, { play: true, others: [['M', 6, -4, 0], ['A', 30, 25]] });
  },
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { p, L } = o;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason };
    }, { others: [['A', 25, 0], ['M', 10, 4, 0]] }));
  },
};
