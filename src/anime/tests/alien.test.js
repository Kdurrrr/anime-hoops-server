// ALIEN (request 13 s.11; docs/anime/alien.md): the registry (the Style, its contextual C, the Awakening with its cine id,
// hold and possession rule, the Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the AI hints
// for every move, the HUD icons, the live script (registered under its cine name, its length = the room's hold), the
// presentation modules' purity, and the Styles-only path (no play layer): it loads and every move refuses cleanly.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';
import { ULT, BEATS, registerUlt } from '../live/ult.js';
import { createVfx } from '../live/vfx.js';
import { stubCanvas, body } from './animhd.test.js';

await import('../styles/alien/index.js');
const C = await import('../styles/alien/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/alien/ai.js');
const { ICONS } = await import('../styles/alien/icons.js');
const { ULT_KIT } = await import('../styles/alien/live.js');

const DIR = fileURLToPath(new URL('../styles/alien/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['alien.dribble', 'alien.shift', 'alien.dominance', 'alien.domLayup', 'alien.hotStep', 'alien.reach', 'alien.alley', 'alien.poster'];

export const tests = {
  registry() {
    const S = getStyle('alien'), bad = validateStyle('alien');
    const aw = S.awakening, cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const a2on = resolveEntry(S.slots.a2, { ball: {} }), a2off = resolveEntry(S.slots.a2, { ball: null });
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && S.slots.a1 === 'alien.dribble' && a2on === 'alien.dominance' && a2off === 'alien.reach'
      && ['alien.shift', 'alien.domLayup', 'alien.hotStep'].every((id) => getAbility(id).kind === 'followup')
      && aw.name === 'OUT OF THIS WORLD' && aw.cine === 'alien.outOfThisWorld' && aw.requires?.ball === 'none' && aw.slots.a1 === 'alien.alley' && aw.slots.a3 === 'alien.poster'
      && resolveEntry(aw.slots.a2, { ball: null }) === 'alien.reach' && !!getZone('alien.extraterrestrial') && S.zones.length === 1 && S.zones[0] === 'alien.extraterrestrial'
      && cds['alien.dribble'] === 60 && cds['alien.dominance'] === 60 && cds['alien.reach'] === 60
      && getAbility('alien.alley').uses === 1 && getAbility('alien.poster').uses === 1 && S.limited === true;
    return { ok, bad, a2on, a2off, cds };
  },
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z]+ = \{/.test(line)) { inTable = true; continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z]+:\s*(-?[\d.]+|true|false|'[^']*')\s*,/.test(line) && !TAG.test(line) && !TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  aiHints() {
    const need = [...IDS, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    return { ok: missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('alien').ai === AI, missing };
  },
  icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const noIcon = IDS.filter((id) => !getAbility(id).icon);
    return { ok: !bad.length && !noIcon.length, bad, noIcon };
  },
  // the live Awakening: registered under its cine name; its length is the room's hold (net/hold.js reads the Style)
  liveScript() {
    const sc = SCRIPTS.alien, S = getStyle('alien');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'alien' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && !SCRIPTS.alien.overlay && Math.abs(hold - C.AWAKEN.hold) < 1e-9 && sc.fx.length > 8 && Object.keys(sc.sounds).length >= 3;
    return { ok, dur: sc?.dur, hold };
  },
  // Poster's live ultimate (an a3 overlay): built from ALIEN's kit the way live.test checks the twelve
  ultKit() {
    const off = registerUlt('alien', ULT_KIT), sc = ULT.alien, bad = [];
    try {
      const PASSES = new Set([undefined, 'ground', 'back', 'front', 'split']);
      const TAGS = new Set([undefined, 'aura', 'energy', 'lightning', 'sparks', 'debris', 'dust', 'waves', 'ground', 'crater', 'light', 'mist', 'props']);
      if (sc.id !== 'ult.alien' || !sc.overlay || sc.pal !== SCRIPTS.alien.pal) bad.push('id, overlay or palette');
      if (!(sc.stage?.dark > 0.3 && sc.stage.dark < 0.7) || !(sc.stage.pool >= 30)) bad.push('stage');
      if (!sc.trail?.col || !(sc.aura?.h >= 8) || sc.aura.k != null) bad.push('trail or aura');
      if (sc.impactFrames && sc.impactFrames.some((f) => !f.sil || !f.bg || /^#f/i.test(f.bg))) bad.push('impact frame');
      let n = 0;
      for (const kind of [...BEATS, 'dash']) {
        const list = kind === 'dash' ? sc.dash() : sc.beat(kind);
        if (!Array.isArray(list) || !list.length) { bad.push(`${kind}: no items`); continue; }
        for (const it of list) { n++; if (typeof it.fn !== 'function' || !(it.d > 0 && it.d <= 6) || !(it.t >= 0 && it.t < 1) || !PASSES.has(it.pass) || !TAGS.has(it.tag)) bad.push(`${kind}: item ${it.tag}`); }
      }
      for (const it of sc.fx) if (typeof it.fn !== 'function' || it.d != null || !PASSES.has(it.pass) || !TAGS.has(it.tag)) bad.push('ambient item');
      // every item draws through the real kit, the same twice, with no Math.random
      const anime = { engine: { PPF: 8 }, W: 480, H: 270, layer: { engine: { attackHoop: () => ({ x: 5.25, y: 25, dir: 1 }), opponentsOf: () => [] } } };
      const g = createVfx(anime), hadDoc = typeof document !== 'undefined';
      if (!hadDoc) globalThis.document = { createElement: () => stubCanvas(4, 4) };
      const rnd = Math.random; let rolled = 0, a = null, b = null;
      Math.random = () => { rolled++; return rnd(); };
      try {
        const run = () => {
          const log = [], cv = stubCanvas(480, 270, log), lv = stubCanvas(480, 270, log), who = body('ME', 30, 25);
          anime.world = { athletes: [who] };
          const C = { R: { sc, T: 0, seed: 4242, who, x: 30, y: 25, s: 1, m: 1, st: {} }, T: 0, x: 30, y: 25, hx: 30, hy: 25, hz: 0, who, s: 1, m: 1, P: sc.pal, seed: 4242, own: true, anime, foes: () => [], live: null, env: 1, spd: 12, pu: 0.5 };
          const draw = (item, lt, bb) => { for (const pass of item.pass === 'split' ? ['back', 'front'] : [item.pass || 'front']) { g.begin(cv.getContext('2d'), lv.getContext('2d'), { x: 0, y: 0 }, pass, lt, 1, 1); item.fn(g, lt, C, bb); g.end(); } };
          for (const item of sc.fx) for (const lt of [0, 0.3, 1.1, 2.6]) draw(item, lt, item);
          for (const kind of [...BEATS, 'dash']) for (const z of [0, 6]) for (const item of (kind === 'dash' ? sc.dash() : sc.beat(kind))) { const bb = { ...item, x: 30, y: 25, z, x1: 22, y1: 27, seed: 977, kind }; for (const u of [0, 0.03, 0.3, 0.6, 0.95]) draw(item, u * item.d, bb); }
          return log;
        };
        a = run(); b = run();
      } finally { Math.random = rnd; if (!hadDoc) delete globalThis.document; }
      if (a.length < 200) bad.push(`draws almost nothing (${a.length})`);
      if (JSON.stringify(a) !== JSON.stringify(b)) bad.push('not the same twice');
      if (rolled) bad.push('Math.random');
      return { ok: !bad.length && n >= 15, n, calls: a.length, bad };
    } finally { off(); }
  },
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js', 'cine.js', 'live.js'].includes(f);
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now/]) if (re.test(s.replace(/\/\/.*$/gm, '')) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 11, files, hits, crlf };
  },
  // the Styles-only path (no play layer): Alien loads; every move refuses with its reason and spends nothing
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'alien', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, L = sim.layer;
      sim.run(0.2, null, NO_STOP);
      const r1 = L.activate(p, 'a1'), r2 = L.activate(p, 'a2');
      const cd = [L.state(p).slots.a1.cd, L.state(p).slots.a2.cd];
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && cd[0] === 0 && cd[1] === 0;
      return { ok, r1: r1.reason, r2: r2.reason, cd };
    } finally { sim.dispose(); }
  },
};
