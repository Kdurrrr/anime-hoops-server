// GOLD (directive 10 §8; docs/anime/gold.md): the registry (the Style, its contextual V, the C chain, the Awakening with
// its cine id and possession rule, the Zone, the frozen ability ids, cooldowns, uses), the config's evidence tags, the
// AI hints for every move, the HUD icons, the Style folder's purity (no randomness, no wall clock in sim files, LF
// endings), the presentation's cue registration (A08's fx3 registry: every impact it names exists in the gold profile,
// every gold:* stage draws through cx.impact / v3 helpers), the cinematic ids, and the older Styles-only path: it loads,
// and each move works through the engine recipes or refuses cleanly with nothing spent.
//   node tools/anime-test.mjs gold
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, getChain, chainOfAbility, resolveEntry, canCopy } from '../core/ability.js';
import { AWAKEN_HOLD3 } from '../anim/templates3.js';
import { profile3 } from '../fx/profiles3.js';
import { createCues } from '../fx/cues.js';

const GOLD = await import('../styles/gold/index.js');
const C = await import('../styles/gold/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/gold/ai.js');
const { ICONS } = await import('../styles/gold/icons.js');

const DIR = fileURLToPath(new URL('../styles/gold/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['gold.streetDribble', 'gold.elbowPass', 'gold.forcePass', 'gold.needlePass', 'gold.pressure', 'gold.catch',
  'gold.chainHandles', 'gold.drive', 'gold.fakeDrive', 'gold.goldenEye', 'gold.imBetter'];

export const tests = {
  registry() {
    const S = getStyle('gold'), bad = validateStyle('gold'), aw = S.awakening;
    const a2on = resolveEntry(S.slots.a2, { ball: {} }), a2off = resolveEntry(S.slots.a2, { ball: null });
    const cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const ch = getChain(C.CHAIN.id);
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id)) && S.rarity === 'miracle'
      && S.slots.a1 === 'gold.streetDribble' && a2on === 'gold.needlePass' && a2off === 'gold.pressure'
      && aw.name === 'ON A DIFFERENT LEVEL' && aw.cine === 'gold.differentLevel' && AWAKEN_HOLD3['gold.differentLevel'] > 0
      && aw.slots.a1 === 'gold.chainHandles' && aw.slots.a2 === 'gold.goldenEye' && aw.slots.a3 === 'gold.imBetter'
      && S.zones.length === 1 && S.zones[0] === 'gold.vision' && !!getZone('gold.vision')
      && !!ch && ch.stages.join() === 'gold.streetDribble,gold.elbowPass,gold.forcePass' && ch.cooldown === 75 && chainOfAbility('gold.forcePass')
      && cds['gold.streetDribble'] === 75 && cds['gold.needlePass'] === 60 && cds['gold.pressure'] === 60
      && getAbility('gold.goldenEye').uses === 1 && getAbility('gold.imBetter').uses === 1 && getAbility('gold.forcePass').name === 'RETURN PASS'
      && getAbility('gold.pressure').followups?.ok === 'gold.catch'
      && canCopy('gold.chainHandles', { by: 'copycat.copy' }) !== null && canCopy('gold.goldenEye', { by: 'copycat.copy' }) !== null;
    return { ok, bad, a2on, a2off, cds, chain: ch && { stages: ch.stages, cooldown: ch.cooldown } };
  },
  // every number in config.js carries one of the evidence tags on its line (or the comment line just above it)
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z_]+ = \{/.test(line)) { inTable = true; continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z]+:\s*(-?[\d.]+|true|false|'[^']*'|"[^"]*")\s*,/.test(line) && !TAG.test(line)) {
        if (!TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
      }
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  // the official toasts are the reference's text
  toasts() {
    const ok = C.PRESSURE.toast === 'Enemy player must have the ball!' && C.CATCH.toast === 'Must be close to the ball!'
      && C.IM_BETTER.toastFront === 'Someone must be infront of you!' && C.IM_BETTER.toastFar === 'Too far away from hoop!'
      && C.GOLDEN_EYE.toastPass === 'Ball must have been just passed by enemy player!' && C.GOLDEN_EYE.toastFar === 'Ball is too far away!'
      && C.FORCE.name === 'RETURN PASS';
    return { ok };
  },
  aiHints() {
    const need = [...IDS, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('gold').ai === AI;
    return { ok, missing };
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
  // determinism: no Math.random / Date / performance clock in the Style's sim files (none in fx either); LF endings
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js', 'cine.js'].includes(f);
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now/]) if (re.test(s.replace(/\/\/.*$/gm, '')) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 9, files, hits, crlf };
  },
  // pure helpers: the branch rule (back = Fake Drive, anything else = Drive) and the segment table
  branchRule() {
    const route = { x: 1, y: 0 };
    const r = { fwd: GOLD.branchOf({ x: 1, y: 0 }, route), side: GOLD.branchOf({ x: 0, y: 1 }, route), back: GOLD.branchOf({ x: -1, y: 0 }, route), none: GOLD.branchOf(null, route) };
    const ok = r.fwd === 'gold.drive' && r.side === 'gold.drive' && r.back === 'gold.fakeDrive' && r.none === 'gold.drive';
    return { ok, ...r };
  },
  // the presentation: fx.js registers 'gold' in A08's cue registry; every gold:* stage it handles draws through
  // cx.impact (names that exist in the gold profile) or the v3 helpers; a borrowed move gets the overlay mode
  async cues() {
    const { installFx } = await import('../styles/gold/fx.js');
    const played = [], calls = [];
    const v2 = { play: (acts, at, who) => played.push({ n: acts.length, at }), burst: () => 1 };
    const listeners = new Map();
    const bus = { on: (ty, fn) => { (listeners.get(ty) || listeners.set(ty, []).get(ty)).push(fn); return () => {}; }, emit() {} };
    const cues = createCues({ v2, styleOf: (p) => p.style });
    const stub = (name) => (...a) => { calls.push(name); return { stop() {}, detach() {}, setLevel() {}, setAwakened() {}, setZone() {}, react() {}, alive: true }; };
    const v3 = { cues, aura: stub('aura'), glint: stub('glint'), goldenEye: stub('goldenEye'), passTrail: stub('passTrail'), ghosts: stub('ghosts'), falseSilhouette: stub('falseSilhouette'), impactFrame: stub('impactFrame'), speedLines: stub('speedLines') };
    const g = { name: 'G', style: 'gold', pos: { x: 10, y: 10 }, z: 0, facing: 0, anime: null };
    const q = { name: 'Q', style: 'ace', pos: { x: 14, y: 12 }, z: 0, facing: 0 };
    const anime = { fx: { v2, v3, sfx: () => {} }, layer: { bus, styleOf: (p) => ({ id: p.style }), report: () => {} }, world: { athletes: [g, q] }, hooks: { frame: [] } };
    const h = installFx(anime);
    const at = { x: 10, y: 10 };
    const evs = [
      ['gold:street', 'cross1'], ['gold:street', 'cross2'], ['gold:street', 'spin'], ['gold:street', 'ankle', { victim: q, ok: true }],
      ['gold:elbow', 'turn', { to: q }], ['gold:elbow', 'release', { to: q, ball: {} }], ['gold:elbow', 'catch', { to: q }],
      ['gold:return', 'throw', { from: q }], ['gold:return', 'catch'],
      ['gold:needle', 'prep', { to: q }], ['gold:needle', 'release', { to: q, ball: {} }], ['gold:needle', 'boost', { to: q }],
      ['gold:pressure', 'close', { victim: q }], ['gold:pressure', 'loose'], ['gold:catch', 'caught'],
      ['gold:handles', 'beat', { seg: 'crossLR', n: 1 }], ['gold:drive', 'start'], ['gold:drive', 'stun', { victim: q, ok: true }],
      ['gold:fake', 'feint', { dir: { x: 1, y: 0 } }], ['gold:fake', 'snatch'], ['gold:fake', 'shot', { hoop: { x: 0, y: 0 } }],
      ['gold:goldenEye', 'lock', { ball: { x: 12, y: 12, z: 5 } }], ['gold:goldenEye', 'catch', { ball: { x: 12, y: 12 } }],
      ['gold:imBetter', 'deception'], ['gold:imBetter', 'gather'], ['gold:imBetter', 'destruction'], ['gold:awaken', 'start'],
    ];
    const silent = [];
    for (const [type, stage, extra] of evs) {
      const n0 = played.length, c0 = calls.length;
      cues.dispatch({ type, stage, who: g, at, ...(extra || {}) });
      if (played.length === n0 && calls.length === c0) silent.push(`${type}.${stage}`);
    }
    // a borrowed Needle (Copycat wearing it): drawn with the borrowed overlay (more actions than own)
    const own0 = played.length; cues.dispatch({ type: 'gold:needle', stage: 'prep', who: g, at, to: q }); const ownN = played[played.length - 1]?.n ?? 0;
    const cc = { ...g, name: 'CC', style: 'copycat' };
    cues.dispatch({ type: 'gold:needle', stage: 'prep', who: cc, at, to: q, borrowed: { origin: 'gold' } }); const borN = played[played.length - 1]?.n ?? 0;
    // every impact name fx.js uses exists in the gold profile
    const src = readFileSync(DIR + 'fx.js', 'utf8');
    const names = [...new Set([...src.matchAll(/cx\.impact\('([a-zA-Z0-9]+)'/g)].map((m) => m[1]))];
    const imp = profile3('gold').impacts, missing = names.filter((n) => !imp[n]);
    h?.stop?.();
    const ok = !!h && cues.has('gold') === false && silent.length === 0 && missing.length === 0 && names.length >= 10 && calls.includes('goldenEye') && borN > ownN && own0 > 0;
    return { ok, silent, missing, names, ownN, borN, helpers: [...new Set(calls)] };
  },
  // the older Styles-only path (no play layer): Gold loads and plays; each move works through the engine recipes or
  // refuses with its reason, nothing throws
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'gold', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, L = sim.layer; p.animeTeam = 0;
      const E = L.engine, h = E.attackHoop(p);
      const M = sim.add({ name: 'M', x: h.x + h.dir * 22, y: h.y + 12, brain: 'idle' }); M.animeTeam = 0;
      const D = sim.add({ name: 'D', x: h.x + h.dir * 20, y: h.y, brain: 'idle' }); D.animeTeam = 1;
      sim.run(0.2, null, NO_STOP);
      E.blink(p, h.x + h.dir * 25, h.y, { anywhere: true, stop: true });
      sim.run(0.05, null, NO_STOP);
      const errs0 = L.errors.length;
      const res = {};
      const act = (k, slot, t = 1.5, intent) => { let r; try { r = L.activate(p, slot, intent); } catch (e) { r = { ok: false, reason: 'THREW ' + e.message }; } res[k] = r.ok ? true : r.reason; sim.run(t, null, NO_STOP); };
      act('street', 'a1', 1.9);
      act('elbow', 'a1', 1.2);
      res.mateHolds = !!M.ball;
      act('force', 'a1', 1.5);
      res.backToGold = !!p.ball;
      if (p.ball) act('needle', 'a2', 1.5);
      if (!p.ball && M.ball) { E.pass(M, p); sim.run(1.2, null, NO_STOP); }
      L.meters.add(p, 'awaken', 1);
      act('awaken', 'awaken', 0.2);
      act('handles', 'a1', 0.4);
      act('branch', 'a1', 2.0);
      act('goldenEye', 'a2', 0.2);
      act('imBetter', 'a3', 0.2);
      L.meters.add(p, 'zone', 1);
      act('zone', 'zone', 0.3);
      sim.run(1, null, NO_STOP);
      const threw = Object.values(res).some((v) => typeof v === 'string' && v.startsWith('THREW'));
      const errs = L.errors.slice(errs0).map((e) => `${e.where}: ${e.error?.message}`);
      const clean = Object.entries(res).every(([, v]) => v === true || v === false || typeof v === 'string');
      const ok = !threw && errs.length === 0 && clean && res.street === true && res.awaken === true && res.goldenEye !== true;   // (no flight records here: Golden Eye always refuses)
      return { ok, res, errs: errs.slice(0, 4) };
    } finally { sim.dispose(); }
  },
};
