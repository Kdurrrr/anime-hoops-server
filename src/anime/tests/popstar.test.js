// POPSTAR (request 13 s.17; docs/anime/popstar.md): the registry (the Style, the Awakening with its cine id, hold and
// its no-ball rule, the Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the AI hints for
// every move, the HUD icons, the live script (registered under its cine name, its length = the room's hold, its beats
// on the shared tempo), the shared beat clock, the modules' purity, the spot rules and the Styles-only path.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { awakenHoldOf } from '../net/hold.js';
import { HOOPS } from '../../team/court.js';

await import('../styles/popstar/index.js');
const C = await import('../styles/popstar/config.js');
const { AI, ZONES, COUNTER, PERSONALITY } = await import('../styles/popstar/ai.js');
const { ICONS } = await import('../styles/popstar/icons.js');
const T = await import('../styles/popstar/targets.js');
const BT = await import('../styles/popstar/beat.js');

const DIR = fileURLToPath(new URL('../styles/popstar/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['popstar.flipDunk', 'popstar.musicFling', 'popstar.soulStrings', 'popstar.guitarSlam', 'popstar.beam'];

export const tests = {
  registry() {
    const S = getStyle('popstar'), bad = validateStyle('popstar');
    const aw = S.awakening, cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && S.slots.a1 === 'popstar.flipDunk' && S.slots.a2.onBall === 'popstar.musicFling' && S.slots.a2.offBall === 'popstar.soulStrings'
      && aw.name === 'LONG-AWAITED PERFORMANCE' && aw.cine === 'popstar.longAwaitedPerformance' && aw.requires?.ball === 'none'
      && aw.slots.a1 === 'popstar.guitarSlam' && aw.slots.a3 === 'popstar.beam'
      && S.zones.length === 1 && !!getZone('popstar.melodical')
      && cds['popstar.flipDunk'] === 65 && cds['popstar.musicFling'] === 60 && cds['popstar.soulStrings'] === 60
      && getAbility('popstar.guitarSlam').uses === 1 && getAbility('popstar.beam').uses === 1 && S.limited === true;
    return { ok, bad, cds };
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
    return { ok: missing.length === 0 && !!ZONES['popstar.melodical'] && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('popstar').ai === AI, missing };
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
    const sc = SCRIPTS.popstar, S = getStyle('popstar');
    const hold = awakenHoldOf(C.AWAKEN.cine, S);
    const beats = sc ? sc.dur / BT.BEAT : 0;
    const ok = !!sc && CINE_STYLE[C.AWAKEN.cine] === 'popstar' && Math.abs(sc.dur - C.AWAKEN.hold) < 1e-9 && Math.abs(hold - C.AWAKEN.hold) < 1e-9
      && Math.abs(beats - Math.round(beats)) < 1e-9 && sc.fx.length > 8 && Object.keys(sc.sounds).length >= 3;
    return { ok, dur: sc?.dur, hold, beats };
  },
  // the one tempo: 120 BPM, beats at 0.5 s, the pulse peaks on the beat, nextBeat snaps forward
  beatClock() {
    const a = BT.beatAt(1.25), ok = BT.BPM === 120 && Math.abs(BT.BEAT - 0.5) < 1e-12 && a.n === 2 && Math.abs(a.u - 0.5) < 1e-9
      && Math.abs(BT.pulse(3) - 1) < 1e-9 && BT.pulse(3.49) < 0.05 && Math.abs(BT.nextBeat(1.01) - 1.5) < 1e-9 && Math.abs(BT.nextBeat(1.5) - 1.5) < 1e-9;
    return { ok, a };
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
    return { ok: !hits.length && !crlf.length && files.length >= 12, files, hits, crlf };
  },
  // the spot rules on the real court with stand-in players (the targets are pure)
  spots() {
    const hoop = HOOPS[0], dir = hoop.dir, X = (d) => hoop.x + dir * d;
    const p = { name: 'p', pos: { x: 0, y: 0 }, facing: 0, ball: {} };
    const opps = [{ name: 'a', pos: { x: 0, y: 0 } }, { name: 'b', pos: { x: 0, y: 0 } }, { name: 'c', pos: { x: 0, y: 0 } }];
    let loose = [];
    const E = { attackHoop: () => hoop, opponentsOf: () => opps, teammatesOf: () => [], inPlay: () => true, looseBalls: () => loose };
    const at = (q, d, s = 0) => { q.pos = { x: X(d), y: hoop.y + s }; };
    at(p, 24); const f1 = T.flipSpot(p, E); at(p, 10); const f2 = T.flipSpot(p, E); at(p, 34); const f3 = T.flipSpot(p, E);
    at(p, 60); const s1 = T.slamSpot(p, E); at(p, 20); const s2 = T.slamSpot(p, E);
    p.ball = null; at(p, 60); loose = [{ x: X(63), y: hoop.y, z: 0.5 }]; const s3 = T.slamSpot(p, E); loose = [{ x: X(75), y: hoop.y, z: 0.5 }]; const s4 = T.slamSpot(p, E);
    at(p, 20); at(opps[0], 22); at(opps[1], 30); at(opps[2], 50);
    const st = T.stringsTargets(p, E);
    at(opps[0], 20, 0); at(opps[1], 20, 10); at(opps[2], 20, 30);
    const cv = T.chainVictim(p, opps[0], E); at(opps[1], 20, 20); const cv2 = T.chainVictim(p, opps[0], E);
    const ok = f1.D !== undefined && f2.why === C.FLIP.toast && f3.why === C.FLIP.toast
      && s1.D !== undefined && s2.why === C.SLAM.toast && !!s3.ball && s4.why === C.SLAM.toastBall
      && st.length === 2 && st[0].q === opps[0] && st[0].k > st[1].k && cv === opps[1] && cv2 === null;
    return { ok, f: [f1, f2.why, f3.why], s: [s1.D, s2.why, !!s3.ball, s4.why], st: st.map((x) => [x.q.name, +x.k.toFixed(2)]), cv: cv?.name, cv2: cv2?.name ?? null };
  },
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'popstar', ball: true, brain: 'idle' } });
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
