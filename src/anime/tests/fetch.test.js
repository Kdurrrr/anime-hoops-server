// FETCH on the Styles layer (request 11 §13; docs/anime/fetch.md): the registry and metadata (slots, the Awakening
// that needs the ball and makes C into Catch, its hold, no Zone, the icons' art rule), the AI hints (pure, reasoned,
// quiet where the move can't pay: never a dive at a ball in somebody's hands, never one at his feet), the old
// Styles-only path (Dive on the engine's drive and grab; the Floater refuses). The play-layer behaviour is
// play-fetch.test.js.
//   node tools/anime-test.mjs fetch
import { makeSim } from './harness.js';
import { getStyle, validateStyle } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/fetch/index.js';
import { ICONS } from '../styles/fetch/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/fetch/ai.js';
import { DIVE, FLOATER, AWAKEN, CATCH } from '../styles/fetch/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/fetch/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], ball = false } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play: false, you: { style: 'fetch', ball, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const o = { sim, p, L, E, h, pos };
    for (const [name, d, s] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = 1; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(18).x, pos(18).y, h.dir > 0 ? Math.PI : 0);
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, 0);
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);                                   // (the page does this from install())
    const S = getStyle('fetch');
    const bad = validateStyle('fetch');
    const ids = ['fetch.dive', 'fetch.floater', 'fetch.catch'];
    const ok = !!S && bad.length === 0 && S.rarity === 'epic' && S.slots.a1 === ids[0] && S.slots.a2 === ids[1] && S.awakening.slots.a1 === ids[2] && S.awakening.slots.a2 === ids[1]
      && S.zones.length === 0 && S.awakening.requires?.ball === 'own'
      && S.awakening.hold === AWAKEN.hold && S.awakening.cine === AWAKEN.cine && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && ids.every((id) => !!getAbility(id))
      && getAbility('fetch.dive').cooldown === DIVE.cooldown && getAbility('fetch.floater').cooldown === FLOATER.cooldown && getAbility('fetch.catch').uses === CATCH.uses
      && getAbility('fetch.dive').requires.ball === 'none' && getAbility('fetch.catch').requires.ball === 'none' && getAbility('fetch.floater').requires.ball === 'own'
      && SCRIPTS.fetch?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'fetch';
    return { ok, bad, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.fetch?.dur };
  },
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = ['dive', 'floater', 'catch'].every((k) => getAbility(`fetch.${k}`).icon === ICONS[k]);
    return { ok: bad.length === 0 && used, bad };
  },
  // the hints: a dive at a loose ball he can reach (not one at his feet, not one too high), never at a held ball
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E } = o;
      E.dropBall?.(p); sim.run(0.05, null, NO_STOP);
      const view = { p, layer: L, engine: E, opps: E.opponentsOf(p), mates: [], holder: null, hoop: o.h };
      const b = sim.balls.find((q) => !q.heldBy && !q.test) || null;
      const putBall = (dx, z = 0.5, vz = 0) => { if (b) { b.x = p.pos.x + dx; b.y = p.pos.y; b.z = z; b.vx = b.vy = 0; b.vz = vz; } };
      putBall(12); const far = AI['fetch.dive'].want(view);
      putBall(3); const near = AI['fetch.dive'].want(view);
      putBall(12, 13, 12); const high = AI['fetch.dive'].want(view);
      putBall(12); const held = AI['fetch.dive'].want({ ...view, holder: o.A || p });
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = !!b && far > 0.5 && near === 0 && high === 0 && held === 0 && whys && Object.keys(ZONES).length === 0 && typeof COUNTER.threats === 'function' && PLAY_ONLY.includes('fetch.floater') && PERSONALITY.aggression > 0;
      return { ok, far, near, high, held };
    }, { ball: true });
  },
  // the Styles-only path: Dive on the engine (it gets there and takes the ball); the Floater refuses
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L, E } = o;
      E.dropBall?.(p); sim.run(0.05, null, NO_STOP);
      const b = sim.balls.find((q) => !q.heldBy && !q.test) || null;
      if (b) { b.x = p.pos.x + 11; b.y = p.pos.y + 2; b.z = 0.5; b.vx = b.vy = b.vz = 0; }
      place(sim, p, p.pos.x, p.pos.y, 0);
      sim.run(0.05, null, NO_STOP);
      const r1 = L.activate(p, 'a1', {});
      sim.run(1.6, null, NO_STOP);
      const got = !!p.ball;
      const r2 = L.activate(p, 'a2', {});
      const ok = r1.ok && got && !r2.ok;
      return { ok, r1: r1.ok ? 'ok' : r1.reason, got, r2: r2.reason };
    }, { ball: true }));
  },
};
