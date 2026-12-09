// LAZY WORKER (request 13 s.16; docs/anime/lazyworker.md): the registry (the Style, the Awakening with its cine id, hold
// and its ball rule, NO Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the AI hints for every
// move, the HUD icons, the live script (registered under its cine name, its length = the room's hold), the modules'
// purity, the spot rules (Trap's flying ball, Catch Me's arc, the toss's arc) and the Styles-only path (no play layer).
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';
import { HOOPS } from '../../team/court.js';

await import('../styles/lazyworker/index.js');
const C = await import('../styles/lazyworker/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/lazyworker/ai.js');
const { ICONS } = await import('../styles/lazyworker/icons.js');
const T = await import('../styles/lazyworker/targets.js');

const DIR = fileURLToPath(new URL('../styles/lazyworker/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['lazyworker.trap', 'lazyworker.catchMe', 'lazyworker.cook', 'lazyworker.nextGame'];

export const tests = {
  registry() {
    const S = getStyle('lazyworker'), bad = validateStyle('lazyworker');
    const aw = S.awakening, cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && S.slots.a1 === 'lazyworker.trap' && S.slots.a2 === 'lazyworker.catchMe'
      && aw.name === 'EMPLOYEE OF THE MONTH' && aw.cine === 'lazyworker.employeeOfTheMonth' && aw.requires?.ball === 'own'
      && aw.slots.a1 === 'lazyworker.cook' && aw.slots.a2 === 'lazyworker.catchMe' && aw.slots.a3 === 'lazyworker.nextGame'
      && S.zones.length === 0 && !getZone('lazyworker.zone')
      && cds['lazyworker.trap'] === 70 && cds['lazyworker.catchMe'] === 60
      && getAbility('lazyworker.cook').uses === 1 && getAbility('lazyworker.nextGame').uses === 2 && C.NEXT.pts === 2 && S.limited === true;
    return { ok, bad, cds, zones: S.zones };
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
    return { ok: missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('lazyworker').ai === AI, missing };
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
    const sc = SCRIPTS.lazyworker, S = getStyle('lazyworker');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'lazyworker' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && Math.abs(hold - C.AWAKEN.hold) < 1e-9 && sc.fx.length > 8 && Object.keys(sc.sounds).length >= 3;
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
  // the spot rules on the real court with stand-in players and a stand-in play layer (the targets are pure)
  spots() {
    const hoop = HOOPS[0], dir = hoop.dir, X = (d) => hoop.x + dir * d;
    const opp = { name: 'o', pos: { x: 0, y: 0 } }, p = { name: 'p', pos: { x: 0, y: 0 }, facing: 0, ball: null };
    let loose = [], F = null;
    const E = { attackHoop: () => hoop, opponentsOf: () => [opp], teammatesOf: () => [], inPlay: () => true, looseBalls: () => loose };
    const pl = { ball: { flight: () => F } };
    const ball = (d, z, s = 0) => ({ x: X(d), y: hoop.y + s, z, vx: 0, vy: 0, vz: 0 });
    const tr = (pd, b, f = null) => { p.pos = { x: X(pd), y: hoop.y }; loose = b && !f ? [b] : []; F = f; return T.trapSpot(p, E, pl).why || 'ok'; };
    const out = {
      none: tr(15, null),
      floor: tr(15, ball(16, 0.3)),
      loose: tr(15, ball(18, 5)),
      high: tr(15, ball(18, 12)),
      farHoop: tr(30, ball(32, 5)),
      farMe: tr(5, ball(18, 5)),
      pass: tr(24, null, { ball: ball(26, 6), by: opp, from: opp, done: false }),
      ownPass: tr(24, null, { ball: ball(26, 6), by: p, from: p, done: false }),
    };
    p.ball = {}; out.withBall = T.trapSpot(p, E, pl).why; p.ball = null;
    const ok = out.none === C.TRAP.toastAir && out.floor === C.TRAP.toastAir && out.loose === 'ok' && out.high === C.TRAP.toastHigh
      && out.farHoop === C.TRAP.toastFar && out.farMe === C.TRAP.toastFar && out.pass === 'ok' && out.ownPass === C.TRAP.toastAir && out.withBall === C.TRAP.toastBall;
    p.pos = { x: X(24), y: hoop.y }; const c1 = T.catchSpot(p, E); p.pos = { x: X(12), y: hoop.y }; const c2 = T.catchSpot(p, E);
    p.pos = { x: X(24), y: hoop.y }; loose = [ball(30, 6)]; F = null; const n1 = T.nextSpot(p, E, pl); loose = []; const n2 = T.nextSpot(p, E, pl);
    const ok2 = c1.D !== undefined && c2.why === C.CATCH.toast && n1.kind === 'loose' && n2.why === C.NEXT.toastAir;
    return { ok: ok && ok2, out, c: [c1, c2], n: [n1.kind ?? n1.why, n2.why] };
  },
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'lazyworker', ball: true, brain: 'idle' } });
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
