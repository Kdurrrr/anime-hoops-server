// PLAYMAKER on the Styles layer (request 11 §14; docs/anime/playmaker.md): the registry and metadata (slots, the
// Awakening with no condition and its hold, the LOCKDOWN Zone, the icons' art rule), the AI hints (pure, reasoned,
// quiet where the move can't pay), the old Styles-only path (every move is a play-layer ball transaction: each one
// refuses cleanly). The play-layer behaviour is play-playmaker.test.js.
//   node tools/anime-test.mjs playmaker
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { DEV } from '../balance.js';
import '../styles/playmaker/index.js';
import { ICONS } from '../styles/playmaker/icons.js';
import { AI, PLAY_ONLY, COUNTER, PERSONALITY, ZONES } from '../styles/playmaker/ai.js';
import { NUTMEG, OOP, AWAKEN, PUSH } from '../styles/playmaker/config.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { registerLive } from '../styles/playmaker/live.js';
import { awakenHoldOf } from '../net/hold.js';

const NO_STOP = { stopAtOver: false };
const withDev = async (fn) => { const was = DEV.on; DEV.on = true; try { return await fn(); } finally { DEV.on = was; } };
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };
async function oldPath(fn, { others = [], play = false } = {}) {
  const sim = await makeSim({ seed: 9, mode: 'practice', play, you: { style: 'playmaker', ball: true, brain: 'idle' } });
  try {
    const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
    p.animeTeam = 0;
    const pos = (d, s = 0) => ({ x: h.x + h.dir * d, y: h.y + s });
    const face = Math.atan2(0, -h.dir);
    const o = { sim, p, L, E, h, pos, face };
    for (const [name, d, s, team = 1] of others) { const a = sim.add({ name, x: pos(d, s).x, y: pos(d, s).y, brain: 'idle', ball: false, facing: 0 }); a.animeTeam = team; o[name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos(20).x, pos(20).y, face);
    for (const [name, d, s] of others) place(sim, o[name], pos(d, s).x, pos(d, s).y, Math.atan2(0, h.dir));
    sim.run(0.05, null, NO_STOP);
    return await fn(o);
  } finally { sim.dispose(); }
}

export const tests = {
  async registry() {
    registerLive(null);                                   // (the page does this from install())
    const S = getStyle('playmaker');
    const bad = validateStyle('playmaker');
    const ids = ['playmaker.nutmeg', 'playmaker.alleyOop', 'playmaker.pushOff'];
    const ok = !!S && bad.length === 0 && S.rarity === 'epic' && S.slots.a1 === ids[0] && S.slots.a2 === ids[1] && S.awakening.slots.a3 === ids[2]
      && S.zones.length === 1 && S.zones[0] === 'playmaker.lockdown' && !!getZone('playmaker.lockdown') && !S.awakening.requires
      && S.awakening.hold === AWAKEN.hold && S.awakening.cine === AWAKEN.cine && awakenHoldOf(AWAKEN.cine, S) === AWAKEN.hold && ids.every((id) => !!getAbility(id))
      && getAbility(ids[0]).cooldown === NUTMEG.cooldown && getAbility(ids[1]).cooldown === OOP.cooldown && getAbility(ids[2]).uses === PUSH.uses
      && ids.every((id) => getAbility(id).requires.ball === 'own')
      && SCRIPTS.playmaker?.dur === AWAKEN.hold && CINE_STYLE[AWAKEN.cine] === 'playmaker';
    return { ok, bad, rarity: S?.rarity, hold: awakenHoldOf(AWAKEN.cine, S), live: SCRIPTS.playmaker?.dur, zones: S?.zones };
  },
  // 9x9, palette keys only (abstract marks: the art rule)
  async icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = ['nutmeg', 'alleyOop', 'pushOff'].every((k) => getAbility(`playmaker.${k}`).icon === ICONS[k]);
    return { ok: bad.length === 0 && used, bad };
  },
  // the hints: Nutmeg wants a defender squared up close in front and is quiet with nobody there; Alley Oop wants an
  // open team-mate inside the arc (quiet with none, low with his man on him); the Zone hint is keyed by its id
  async aiHints() {
    return oldPath(async (o) => {
      const { sim, p, L, E, h, A, M } = o;
      const view = () => ({ p, layer: L, engine: E, opps: E.opponentsOf(p), mates: E.teammatesOf(p), holder: p, hoop: h });
      const nutClose = AI['playmaker.nutmeg'].want(view());
      place(sim, A, o.pos(40, 12).x, o.pos(40, 12).y, 0);
      const nutNone = AI['playmaker.nutmeg'].want(view());
      const oopOpen = AI['playmaker.alleyOop'].want(view());
      place(sim, A, o.pos(8, 3.5).x, o.pos(8, 3.5).y, 0);
      const oopGuarded = AI['playmaker.alleyOop'].want(view());
      place(sim, M, o.pos(30, 20).x, o.pos(30, 20).y, 0);
      const oopNone = AI['playmaker.alleyOop'].want(view());
      const pushAsleep = AI['playmaker.pushOff'].want(view());
      const whys = Object.values(AI).every((a) => typeof a.why === 'string' && a.why.length > 10);
      const ok = nutClose > 0.3 && nutNone === 0 && oopOpen > 0.4 && oopGuarded < oopOpen && oopNone === 0 && whys
        && PLAY_ONLY.length === 3 && ZONES['playmaker.lockdown'] === AI.zone && typeof COUNTER.threats === 'function' && PERSONALITY.teamwork > 0.6 && pushAsleep >= 0;
      return { ok, nutClose, nutNone, oopOpen, oopGuarded, oopNone };
    }, { play: true, others: [['A', 16, 0], ['M', 8, 4, 0]] });
  },
  // the Styles-only path: every move refuses cleanly with the reason (never a half-built move)
  async oldPathMoves() {
    return withDev(() => oldPath(async (o) => {
      const { sim, p, L } = o;
      const r1 = L.activate(p, 'a1', {});
      const r2 = L.activate(p, 'a2', {});
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const r3 = L.activate(p, 'a3', {});
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && aw.ok && !r3.ok && /play layer/.test(r3.reason) && !!p.ball;
      return { ok, r1: r1.reason, r2: r2.reason, aw: aw.ok ? 'ok' : aw.reason, r3: r3.reason };
    }, { others: [['A', 16, 0], ['M', 8, 4, 0]] }));
  },
};
