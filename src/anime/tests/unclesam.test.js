// UNCLE SAM (request 13 s.15; docs/anime/unclesam.md): the registry (the Style, the Awakening with its cine id, hold and
// no-ball rule, the Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the AI hints for every
// move, the HUD icons, the live script (registered under its cine name, its length = the room's hold), the modules'
// purity, the spot rules (Eagle Drive's arc band, Star Shot's side of the court, the nearest teammate) and the
// Styles-only path (no play layer): it loads and every move refuses cleanly.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';
import { HOOPS } from '../../team/court.js';

await import('../styles/unclesam/index.js');
const C = await import('../styles/unclesam/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/unclesam/ai.js');
const { ICONS } = await import('../styles/unclesam/icons.js');
const T = await import('../styles/unclesam/targets.js');

const DIR = fileURLToPath(new URL('../styles/unclesam/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['unclesam.declaration', 'unclesam.eagleDrive', 'unclesam.starShot', 'unclesam.cannonPass', 'unclesam.freedom'];

export const tests = {
  registry() {
    const S = getStyle('unclesam'), bad = validateStyle('unclesam');
    const aw = S.awakening, cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && S.slots.a1 === 'unclesam.declaration' && S.slots.a2 === 'unclesam.cannonPass'
      && aw.name === 'I WANT YOU FOR BASKETBALL: ZERO' && aw.cine === 'unclesam.iWantYou' && !aw.requires?.ball
      && aw.slots.a1 === 'unclesam.declaration' && aw.slots.a2 === 'unclesam.cannonPass' && aw.slots.a3 === 'unclesam.freedom'
      && S.zones.length === 1 && S.zones[0] === 'unclesam.president' && !!getZone('unclesam.president')
      && cds['unclesam.declaration'] === 70 && cds['unclesam.cannonPass'] === 55
      && getAbility('unclesam.eagleDrive').kind === 'followup' && getAbility('unclesam.starShot').kind === 'followup'
      && getAbility('unclesam.freedom').uses === 1 && [undefined, null, 'any'].includes(getAbility('unclesam.freedom').requires?.ball) && S.limited === true
      && C.FREEDOM.pts === 3 && C.STAR.pts === 3 && C.PRES.meter === 0.2;
    return { ok, bad, cds, aw: aw.requires };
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
    return { ok: missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('unclesam').ai === AI, missing };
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
    const sc = SCRIPTS.unclesam, S = getStyle('unclesam');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'unclesam' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && Math.abs(hold - C.AWAKEN.hold) < 1e-9 && sc.fx.length > 8 && Object.keys(sc.sounds).length >= 3;
    return { ok, dur: sc?.dur, hold };
  },
  // no weapons: the presentation names no gun, rifle, bullet, missile or bomb (the launcher is a basketball prop)
  noWeapons() {
    const hits = [];
    for (const f of readdirSync(DIR).filter((x) => x.endsWith('.js'))) {
      const s = readFileSync(DIR + f, 'utf8').replace(/never a gunshot/g, '');
      for (const re of [/\bgun\b/i, /\brifle\b/i, /\bbullet/i, /\bmissile/i, /\bbomb\b/i, /\bexplod/i]) if (re.test(s)) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length, hits };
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
  // the spot rules on the real court with stand-in players (the targets are pure): distances along the floor from the
  // basket he attacks, toward half court
  spots() {
    const hoop = HOOPS[0], dir = hoop.dir;
    const mate = { name: 'm', pos: { x: 0, y: 0 } }, far = { name: 'f', pos: { x: 0, y: 0 } }, opp = { name: 'o', pos: { x: 0, y: 0 } };
    const p = { name: 'p', pos: { x: 0, y: 0 }, facing: 0 };
    const E = { attackHoop: () => hoop, opponentsOf: () => [opp], teammatesOf: () => [far, mate], inPlay: () => true };
    const X = (d) => hoop.x + dir * d;
    const at = (d) => { p.pos = { x: X(d), y: hoop.y }; return { eagle: T.eagleSpot(p, E), star: T.starSpot(p, E) }; };
    const a = at(24), b = at(40), c = at(10), d = at(60);
    p.pos = { x: X(24), y: hoop.y }; mate.pos = { x: X(30), y: hoop.y }; far.pos = { x: X(44), y: hoop.y }; opp.pos = { x: X(60), y: hoop.y };
    const nm = T.nearestMate(p, E), om = T.openMate(p, E);
    const ok = a.eagle.D !== undefined && a.star.D !== undefined && b.eagle.why === C.EAGLE.toast && b.star.D !== undefined
      && c.eagle.why === C.EAGLE.toast && c.star.why === C.STAR.toastClose && d.star.why === C.STAR.toastSide
      && nm?.q === mate && om?.open === true;
    return { ok, a, b, c, d, nm: nm?.q?.name, om: om?.open };
  },
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'unclesam', ball: true, brain: 'idle' } });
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
