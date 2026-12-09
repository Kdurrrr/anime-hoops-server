// NINJA (request 13 s.19; docs/anime/ninja.md): the registry (the Style, its contextual C and V, the Awakening with
// its cine id, hold and no-ball rule, the Zone, the frozen ability ids), the config's evidence tags, the AI hints for
// every move, the HUD icons, the live script (registered under its cine name, its length = the room's hold), the
// presentation modules' purity, and the Styles-only path (no play layer): it loads and every move refuses cleanly.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';

await import('../styles/ninja/index.js');
const C = await import('../styles/ninja/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/ninja/ai.js');
const { ICONS } = await import('../styles/ninja/icons.js');

const DIR = fileURLToPath(new URL('../styles/ninja/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['ninja.cloneBlitz', 'ninja.ninjaStep', 'ninja.shadowBlock', 'ninja.shadowRelay', 'ninja.ninjaFade', 'ninja.shadowLaunch', 'ninja.ninjaRun',
  'ninja.stealCutscene', 'ninja.tailDribble', 'ninja.nineTails', 'ninja.tailBomb'];

export const tests = {
  registry() {
    const S = getStyle('ninja'), bad = validateStyle('ninja'), aw = S.awakening;
    const on = { ball: {} }, off = { ball: null };
    const e = { a1on: resolveEntry(S.slots.a1, on), a1off: resolveEntry(S.slots.a1, off), a2on: resolveEntry(S.slots.a2, on), a2off: resolveEntry(S.slots.a2, off),
      w1on: resolveEntry(aw.slots.a1, on), w1off: resolveEntry(aw.slots.a1, off), w2on: resolveEntry(aw.slots.a2, on), w2off: resolveEntry(aw.slots.a2, off), w3: aw.slots.a3 };
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && e.a1on === 'ninja.cloneBlitz' && e.a1off === 'ninja.shadowBlock' && e.a2on === 'ninja.shadowRelay' && e.a2off === 'ninja.ninjaRun'
      && e.w1on === 'ninja.tailDribble' && e.w1off === 'ninja.stealCutscene' && e.w2on === 'ninja.shadowRelay' && e.w2off === 'ninja.ninjaRun' && e.w3 === 'ninja.nineTails'
      && aw.cine === 'ninja.awaken' && aw.requires?.ball === 'none' && S.zones.length === 1 && S.zones[0] === 'ninja.clone' && !!getZone('ninja.clone')
      && ['ninja.ninjaStep', 'ninja.ninjaFade', 'ninja.shadowLaunch'].every((id) => getAbility(id).kind === 'followup') && S.limited === true;
    return { ok, bad, e };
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
    return { ok: missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('ninja').ai === AI, missing };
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
  liveScript() {
    const sc = SCRIPTS.ninja, S = getStyle('ninja');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'ninja' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && Math.abs(hold - C.AWAKEN.hold) < 1e-9 && sc.fx.length >= 8 && Object.keys(sc.sounds).length >= 2;
    return { ok, dur: sc?.dur, hold };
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
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'ninja', ball: true, brain: 'idle' } });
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
