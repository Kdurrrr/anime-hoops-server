// CHUCK on the Styles layer (request 11 §10; docs/anime/chuck.md): the registry and metadata (slots, the Awakening's
// condition and hold, no Zone, the icons' art rule), the AI hints (pure, reasoned, quiet where the move can't pay),
// the old Styles-only path (Heat Check and Dribble King run on the engine recipes, Let Me Cook! refuses cleanly), the
// Heat Check record reset by a new Style. The play-layer behaviour is play-chuck.test.js.
//   node tools/anime-test.mjs chuck
import { makeSim } from './harness.js';
import { getStyle, validateStyle } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/chuck/index.js';
import { ICONS } from '../styles/chuck/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY } from '../styles/chuck/ai.js';
import { HEAT, KING, AWAKEN, FORCE } from '../styles/chuck/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/chuck/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [] } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play: false, you: { style: 'chuck', ball: true, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const o = { sim, p, L, E, h, pos };
    for (const [name, d, s] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = 1; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(16).x, pos(16).y, h.dir > 0 ? Math.PI : 0);
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, 0);
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);                                   // (the page does this from install())
    const S = getStyle('chuck');
    const bad = validateStyle('chuck');
    const ids = ['chuck.heatCheck', 'chuck.dribbleKing', 'chuck.letMeCook'];
    const ok = !!S && bad.length === 0 && S.rarity === 'rare' && S.slots.a1 === ids[0] && S.slots.a2 === ids[1] && S.awakening.slots.a3 === ids[2]
      && (S.zones || []).length === 0 && S.awakening.requires == null && S.awakening.hold === AWAKEN.hold && S.awakening.cine === AWAKEN.cine
      && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && ids.every((id) => !!getAbility(id))
      && getAbility('chuck.heatCheck').cooldown === HEAT.cooldown && getAbility('chuck.dribbleKing').cooldown === KING.cooldown && getAbility('chuck.letMeCook').uses === 1
      && SCRIPTS.chuck?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'chuck';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.chuck?.dur };
  },
  // 9x9, palette keys only, and few colours (abstract marks: the art rule)
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = ['heatCheck', 'dribbleKing', 'letMeCook'].every((k) => getAbility(`chuck.${k}`).icon === ICONS[k]);
    return { ok: bad.length === 0 && used, bad };
  },
  // the hints: every move has a reason; Heat Check is quiet in close and out of range; Dribble King needs a man in
  // front; Let Me Cook! is play-layer only
  async aiHints() {
    return oldPath(async (o) => {
      const { p, L, E, h } = o;
      const view = { p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: p, hoop: h };
      const at16 = AI['chuck.heatCheck'].want(view);
      place(o.sim, p, o.pos(5).x, o.pos(5).y, 0);
      const at5 = AI['chuck.heatCheck'].want(view);
      place(o.sim, p, o.pos(26).x, o.pos(26).y, 0);
      const at26 = AI['chuck.heatCheck'].want(view);
      const king = AI['chuck.dribbleKing'].want(view);
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = at16 > 0.3 && at5 === 0 && at26 === 0 && king === 0 && whys && PLAY_ONLY.includes('chuck.letMeCook')
        && typeof COUNTER.threats === 'function' && PERSONALITY.risk > 0.5 && AI['chuck.letMeCook'].want(view) === 0;
      return { ok, at16, at5, at26, king };
    }, { others: [] });
  },
  // the Styles-only path: Heat Check hops and shoots on the engine recipe; Dribble King rolls and plays; Let Me Cook!
  // refuses with a reason (never a half-built move)
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L } = o;
      const x0 = { ...p.pos };
      const r1 = L.activate(p, 'a1', {});
      sim.run(3.5, null, NO_STOP);
      const moved = Math.hypot(p.pos.x - x0.x, p.pos.y - x0.y);
      if (!p.ball) { const b = sim.balls.find((q) => !q.heldBy && !q.test); if (b) sim.layer.engine.grab?.(p, b); }
      L.rng.force(p, FORCE.king, 'win');
      const r2 = L.activate(p, 'a2', {});
      sim.run(1.5, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const r3 = L.activate(p, 'a3', {});
      const ok = r1.ok && moved > 3 && r2.ok && !r3.ok && /play layer|ball/.test(r3.reason);
      return { ok, r1: r1.ok ? 'ok' : r1.reason, moved, r2: r2.ok ? 'ok' : r2.reason, r3: r3.reason };
    }, { others: [['A', 12, 0]] }));
  },
  // the Heat Check range lives on the ability's per-athlete record: a new Style starts it over
  async heatResetOnStyle() {
    return oldPath(async (o) => {
      const { p, L } = o;
      const st = L.abilities.stateOf(p, getAbility('chuck.heatCheck')); st.heat = 2;
      L.equip(p, 'ace'); L.equip(p, 'chuck');
      const st2 = L.abilities.stateOf(p, getAbility('chuck.heatCheck'));
      return { ok: (st2.heat || 0) === 0, after: st2.heat || 0 };
    });
  },
};
