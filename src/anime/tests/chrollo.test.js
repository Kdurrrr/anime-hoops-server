// CHROLLO (V2) unit tests: the registry (every frozen id, the Style, the Zone, the Awakening's slots), the icons (9x9,
// palette-only), the AI hints (pure), and the old path (no play layer: every move refuses cleanly).
//   node tools/anime-test.mjs chrollo
import { makeSim } from './harness.js';
import { getAbility } from '../core/ability.js';
import { getStyle } from '../core/style.js';
import '../styles/chrollo/index.js';
import { ICONS } from '../styles/chrollo/icons.js';
import { AI } from '../styles/chrollo/ai.js';

const IDS = ['chrollo.creatorsDribble', 'chrollo.creatorsCut', 'chrollo.cutBack', 'chrollo.creatorCloak', 'chrollo.snatchback', 'chrollo.delayedFloater', 'chrollo.creatorIntercept', 'chrollo.timeErasure', 'chrollo.timeSkip', 'chrollo.creatorCounter', 'chrollo.creatorsSecret'];

export const tests = {
  async registry() {
    const S = getStyle('chrollo');
    const missing = IDS.filter((id) => !getAbility(id));
    const A = S?.awakening;
    const ok = !!S && missing.length === 0 && S.zones?.includes('chrollo.crimson') && A?.cine === 'chrollo.creator' && A?.requires?.ball === 'none'
      && A.slots.a1 === 'chrollo.timeErasure' && A.slots.a2 === 'chrollo.creatorCounter' && A.slots.a3 === 'chrollo.creatorsSecret' && A.endOnSpent === false
      && getAbility('chrollo.creatorsDribble').charges === 2 && IDS.slice(0, 7).filter((id) => !id.match(/cutBack|snatchback|delayedFloater/)).every((id) => getAbility(id).cooldown === 65);
    return { ok, missing, zones: S?.zones };
  },
  async icons() {
    const bad = [];
    for (const id of IDS) {
      const k = id.split('.')[1], I = ICONS[k];
      if (!I || I.px.length !== 9 || I.px.some((r) => r.length !== 9) || I.px.join('').split('').some((ch) => ch !== '.' && !I.pal[ch]) || getAbility(id).icon !== I) bad.push(id);
    }
    return { ok: bad.length === 0, bad };
  },
  async aiHints() {
    const sim = await makeSim({ seed: 3, mode: 'practice', play: true, you: { style: 'chrollo', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, E = sim.layer.engine;
      const v = { p, layer: sim.layer, engine: E, opps: [], mates: [], holder: p, t: 0 };
      const out = {};
      for (const [id, h] of Object.entries(AI)) { const a = h.want(v), b = h.want(v); if (a !== b || !(a >= 0 && a <= 1)) out[id] = a; }
      return { ok: Object.keys(out).length === 0 && typeof AI.awaken.want === 'function', bad: out };
    } finally { sim.dispose(); }
  },
  async oldPathMoves() {
    const sim = await makeSim({ seed: 3, mode: 'practice', play: false, you: { style: 'chrollo', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, L = sim.layer;
      const r1 = L.activate(p, 'a1', {}), r2 = L.activate(p, 'a2', {});
      sim.run(0.5);
      return { ok: !r1.ok && !r2.ok && !!r1.reason && !!r2.reason, r1: r1.reason, r2: r2.reason };
    } finally { sim.dispose(); }
  },
};
