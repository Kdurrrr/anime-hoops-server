// JOKER (request 13 s.13; docs/anime/joker.md): the registry (the Style, its contextual C, the Awakening with its cine id,
// hold and possession rule, the Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the AI hints
// for every move, the HUD icons, the live script (registered under its cine name, its length = the room's hold), the
// presentation modules' purity, the mirror's geometry, and the Styles-only path (no play layer): it loads and every move
// refuses cleanly.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';

await import('../styles/joker/index.js');
const C = await import('../styles/joker/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/joker/ai.js');
const { ICONS } = await import('../styles/joker/icons.js');

const DIR = fileURLToPath(new URL('../styles/joker/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['joker.smokeTrick', 'joker.wildCard', 'joker.laughBreaker', 'joker.trickMirror', 'joker.ducky'];
const J = await import('../styles/joker/index.js');

export const tests = {
  registry() {
    const S = getStyle('joker'), bad = validateStyle('joker');
    const a1on = resolveEntry(S.slots.a1, { ball: {} }), a1off = resolveEntry(S.slots.a1, { ball: null });
    const aw = S.awakening, cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && a1on === 'joker.smokeTrick' && a1off === 'joker.wildCard' && S.slots.a2 === 'joker.laughBreaker'
      && aw.name === 'ONE HELL OF A TIME' && aw.cine === 'joker.oneHellOfATime' && aw.requires?.ball === 'own'
      && aw.slots.a1 === 'joker.trickMirror' && aw.slots.a2 === 'joker.laughBreaker' && aw.slots.a3 === 'joker.ducky'
      && S.zones.length === 1 && S.zones[0] === 'joker.haha' && !!getZone('joker.haha')
      && cds['joker.smokeTrick'] === 60 && cds['joker.wildCard'] === 60 && cds['joker.laughBreaker'] === 60 && cds['joker.trickMirror'] === 50
      && getAbility('joker.ducky').uses === 1 && S.limited === true;
    return { ok, bad, a1on, a1off, cds };
  },
  // the mirror: across the line through M along F - along F the clone goes the same way, across it the other way; the
  // facing reflected the same way; a reflection twice is the identity
  mirrorGeometry() {
    const M = { x: 10, y: 5 }, F = { x: 0.6, y: 0.8 }, R = { x: -0.8, y: 0.6 };
    const p0 = { x: M.x - R.x * 2.5, y: M.y - R.y * 2.5 }, c0 = J.mirrorPoint(M, F, R, p0.x, p0.y);
    const fwd = J.mirrorPoint(M, F, R, p0.x + F.x * 3, p0.y + F.y * 3), side = J.mirrorPoint(M, F, R, p0.x + R.x * 2, p0.y + R.y * 2);
    const dot = (a, b) => a.x * b.x + a.y * b.y, sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y });
    const twice = J.mirrorPoint(M, F, R, c0.x, c0.y);
    const fa = J.mirrorFacing(F, R, Math.atan2(F.y, F.x)), fr = J.mirrorFacing(F, R, Math.atan2(R.y, R.x));
    const r6 = (x) => Math.round(x * 1e6) / 1e6;
    const ok = r6(Math.hypot(c0.x - p0.x, c0.y - p0.y)) === 5 && r6(dot(sub(fwd, c0), F)) === 3 && r6(dot(sub(side, c0), R)) === -2
      && r6(twice.x) === r6(p0.x) && r6(twice.y) === r6(p0.y) && r6(Math.cos(fa - Math.atan2(F.y, F.x))) === 1 && r6(Math.cos(fr - Math.atan2(-R.y, -R.x))) === 1;
    return { ok, c0, fwd, side };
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
    return { ok: missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('joker').ai === AI, missing };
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
    const sc = SCRIPTS.joker, S = getStyle('joker');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'joker' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && Math.abs(hold - C.AWAKEN.hold) < 1e-9 && sc.fx.length > 8 && Object.keys(sc.sounds).length >= 3;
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
  // the Styles-only path (no play layer): Joker loads; every move refuses with its reason and spends nothing
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'joker', ball: true, brain: 'idle' } });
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
