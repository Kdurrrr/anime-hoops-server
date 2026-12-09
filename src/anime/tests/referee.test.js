// REFEREE (request 13 s.14; docs/anime/referee.md): the registry (the Style, its contextual a1, the Awakening with its
// cine id, hold and its no-ball rule, the Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the
// AI hints for every move, the HUD icons, the live script (registered under its cine name, its length = the room's
// hold), the presentation modules' purity, the Foul sphere's geometry (the drawn floor circle is the same radius as the
// volume it checks) and the Styles-only path (no play layer): it loads and every move refuses cleanly.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';

await import('../styles/referee/index.js');
const C = await import('../styles/referee/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/referee/ai.js');
const { ICONS } = await import('../styles/referee/icons.js');
const T = await import('../styles/referee/targets.js');

const DIR = fileURLToPath(new URL('../styles/referee/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['referee.bookDunk', 'referee.foul', 'referee.bench', 'referee.youLadiesAlright', 'referee.threeStepShot'];

export const tests = {
  registry() {
    const S = getStyle('referee'), bad = validateStyle('referee');
    const a1on = resolveEntry(S.slots.a1, { ball: {} }), a1off = resolveEntry(S.slots.a1, { ball: null });
    const aw = S.awakening, cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const aon = resolveEntry(aw.slots.a1, { ball: {} }), aoff = resolveEntry(aw.slots.a1, { ball: null });
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && a1on === 'referee.bookDunk' && a1off === 'referee.foul' && S.slots.a2 === 'referee.bench'
      && aw.name === 'REF DO SOMETHING!' && aw.cine === 'referee.refDoSomething' && aw.requires?.ball === 'none'
      && aon === 'referee.youLadiesAlright' && aoff === 'referee.foul' && aw.slots.a2 === 'referee.bench' && aw.slots.a3 === 'referee.threeStepShot'
      && S.zones.length === 1 && S.zones[0] === 'referee.technical' && !!getZone('referee.technical')
      && cds['referee.bookDunk'] === 60 && cds['referee.foul'] === 60 && cds['referee.bench'] === 60
      && getAbility('referee.youLadiesAlright').uses === 1 && getAbility('referee.threeStepShot').uses === 1 && S.limited === true;
    return { ok, bad, a1on, a1off, aon, aoff, cds };
  },
  // FOUL is a real volume: who is inside is a plain distance check at FOUL.r, and the floor circle fx.js draws reads the
  // same FOUL.r (no separate visual radius)
  foulGeometry() {
    const p = { pos: { x: 0, y: 0 } };
    const at = (x, y) => T.insideFoul(p, { pos: { x, y } });
    const r = C.FOUL.r, d = r / Math.SQRT2;
    const fx = readFileSync(DIR + 'fx.js', 'utf8');
    const drawsR = /FOUL\.r/.test(fx) && !/foulR\s*[:=]\s*\d/.test(fx);
    const ok = at(r - 0.01, 0) && at(d - 0.01, d - 0.01) && !at(r + 0.01, 0) && !at(0, r + 0.5) && at(0, 0) && drawsR && r >= 6 && r <= 14;
    return { ok, r, drawsR };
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
    return { ok: missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('referee').ai === AI, missing };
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
    const sc = SCRIPTS.referee, S = getStyle('referee');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'referee' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && Math.abs(hold - C.AWAKEN.hold) < 1e-9 && sc.fx.length > 8 && Object.keys(sc.sounds).length >= 3;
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
  // the Styles-only path (no play layer): Referee loads; every move refuses with its reason and spends nothing
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'referee', ball: true, brain: 'idle' } });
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
