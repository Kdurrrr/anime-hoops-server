// ACE (directive 10 s.6; docs/anime/ace.md): the registry (the Style, its contextual slots, the shared C cooldown, the
// Awakening with its cine id and possession rule, the Zones with Formless hidden and off by default), the config's
// evidence tags, the AI hints for every move, the HUD icons, the Style folder's purity (no randomness or wall clock in
// the sim files, LF endings), the presentation's names (every impact it asks for is in A08's 'ace' profile, every
// sound it plays is defined here), the cinematics wiring on a real run, and the older Styles-only path: it loads, the
// moves that need the play layer refuse cleanly with nothing spent, the rest work.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, cooldownKey } from '../core/ability.js';
import { AWAKEN_HOLD3 } from '../anim/templates3.js';
import * as T3 from '../anim/templates3.js';
import { profile3 } from '../fx/profiles3.js';
import { rimOf } from '../play/shoot.js';
import { createV2 } from '../fx/v2.js';
import { createV3 } from '../fx/v3.js';
import { Q } from '../fx/quality.js';
import { createBus } from '../core/bus.js';

await import('../styles/ace/index.js');
const C = await import('../styles/ace/config.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/ace/ai.js');
const { ICONS } = await import('../styles/ace/icons.js');
const { installFx } = await import('../styles/ace/fx.js');
const { installCine } = await import('../styles/ace/cine.js');

const DIR = fileURLToPath(new URL('../styles/ace/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['ace.drive', 'ace.instinct', 'ace.fade', 'ace.hundred', 'ace.tooEasy', 'ace.missile'];


// ---------------------------------------------------------------- a real fx3 on a stub canvas (fx3.test.js's rig)
function mockCtx() {
  const calls = { fillRect: 0 };
  const c = {
    calls, globalAlpha: 1, fillStyle: '#000', globalCompositeOperation: 'source-over', canvas: { width: 480, height: 270 },
    fillRect() { calls.fillRect++; }, setTransform() {}, save() {}, restore() {}, beginPath() {}, rect() {}, clip() {},
    drawImage() {}, translate() {}, scale() {}, clearRect() {}, getContext() { return c; }, createPattern() { return {}; },
  };
  return c;
}
const J2 = (x, y, z) => ({ x, y, z });
function rigged(name, x, y) {
  const p = { name, pos: { x, y }, vel: { x: 0, y: 0 }, facing: 0, z: 0, d: { shoulderHalf: 0.75, chestZ: 4.5 }, J: {}, feet: [{ side: -1, planted: true, x, y }, { side: 1, planted: true, x, y }] };
  const J = p.J;
  J.hipC = J2(x, y, 3.2); J.chest = J2(x, y, 4.5); J.head = J2(x, y, 5.8); J.shC = J2(x, y, 5);
  J.sh = { [-1]: J2(x - 0.7, y, 5), 1: J2(x + 0.7, y, 5) }; J.elbow = { [-1]: J2(x - 0.9, y, 4), 1: J2(x + 0.9, y, 4) };
  J.hand = { [-1]: J2(x - 1, y, 3.2), 1: J2(x + 1, y, 3.2) }; J.knee = { [-1]: J2(x - 0.3, y, 1.6), 1: J2(x + 0.3, y, 1.6) }; J.hip = { [-1]: J2(x - 0.3, y, 3), 1: J2(x + 0.3, y, 3) };
  return p;
}
const LAYERS = ['env', 'decal', 'shadow', 'groundAura', 'lower', 'body', 'ball', 'bodyAura', 'fore', 'air', 'screen', 'ui'];

export const tests = {
  registry() {
    const S = getStyle('ace'), bad = validateStyle('ace');
    const a1on = resolveEntry(S.slots.a1, { ball: {} }), a1off = resolveEntry(S.slots.a1, { ball: null });
    const aw = S.awakening, w1on = resolveEntry(aw.slots.a1, { ball: {} }), w1off = resolveEntry(aw.slots.a1, { ball: null });
    const cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const zf = getZone('ace.formless');
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && a1on === 'ace.drive' && a1off === 'ace.instinct' && S.slots.a2 === 'ace.fade'
      && aw.cine === 'ace.bestOfTheBest' && aw.requires?.ball === 'own' && AWAKEN_HOLD3['ace.bestOfTheBest'] > 0
      && w1on === 'ace.hundred' && w1off === 'ace.instinct' && aw.slots.a2 === 'ace.tooEasy' && aw.slots.a3 === 'ace.missile'
      && cooldownKey('ace.drive') === cooldownKey('ace.instinct') && /ace\.c$/.test(cooldownKey('ace.drive')) && cooldownKey('ace.fade') !== cooldownKey('ace.drive')
      && cds['ace.drive'] === 60 && cds['ace.instinct'] === 60 && cds['ace.fade'] === 50
      && getAbility('ace.hundred').uses === 1 && getAbility('ace.tooEasy').uses === 1 && getAbility('ace.missile').uses === 1
      && S.zones.includes('ace.streetDribbler') && !!getZone('ace.streetDribbler')
      && !!zf && zf.hidden === true && C.FORMLESS.enabled === false && !S.zones.includes('ace.formless');
    return { ok, bad, slots: { a1on, a1off, w1on, w1off }, cds, zones: S.zones, formless: zf && { hidden: zf.hidden, limited: zf.limited } };
  },
  // every number in config.js carries an evidence tag (official / observed / community / estimate / unknown /
  // adaptation) on its line or the comment line just above it (the id tables FORCE / RNG / STATUS are names, not values)
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z_]+ = \{/.test(line)) { inTable = !/^export const (FORCE|RNG|STATUS) /.test(line); continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z]+:\s*(-?[\d.]+|true|false|'[^']*')\s*,/.test(line) && !TAG.test(line) && !TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  aiHints() {
    const need = [...IDS, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || (k !== '$wantsBall' && typeof AI[k].intent !== 'function') || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('ace').ai === AI;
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
  // no Math.random anywhere, no wall clock in the sim files, LF endings, the nine files present
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js', 'cine.js'].includes(f), code = s.replace(/\/\/.*$/gm, '');
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now|setTimeout|setInterval/]) if (re.test(code) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 9, files, hits, crlf };
  },
  // the presentation asks only for names that exist: every cx.impact name is in the 'ace' profile's impact list, every
  // sfx name fx.js plays is defined in sfx.js
  presentationNames() {
    const fxs = readFileSync(DIR + 'fx.js', 'utf8'), sfs = readFileSync(DIR + 'sfx.js', 'utf8');
    const imp = profile3('ace').impacts || {};
    const asked = new Set([...fxs.matchAll(/cx\.impact\('([a-zA-Z0-9]+)'/g)].map((m) => m[1]));
    for (const m of fxs.matchAll(/\? '(cross[12])' : '(cross[12])'/g)) { asked.add(m[1]); asked.add(m[2]); }
    const sounds = new Set([...fxs.matchAll(/sfx\('(ace\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    for (const m of fxs.matchAll(/'(ace\.(?:formlessOn|zoneOn))'/g)) sounds.add(m[1]);
    const defined = new Set([...sfs.matchAll(/defineSfx\('(ace\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const noImpact = [...asked].filter((n) => !imp[n]), noSound = [...sounds].filter((n) => !defined.has(n));
    return { ok: asked.size >= 15 && !noImpact.length && !noSound.length, impacts: asked.size, sounds: sounds.size, noImpact, noSound };
  },
  // fx.js on a stub v3: the handler registers on 'ace', and every stage of every ace:* event draws without throwing;
  // the route ribbon is made on the plan, set on the commit, executed on the run, ended on the dunk
  async fxHandlerStages() {
    const sim = await makeSim({ seed: 4, mode: 'practice', play: true, you: { style: 'ace', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, calls = [], route = { state: 'plan', set: () => { calls.push('route.set'); return route; }, execute: () => { route.state = 'run'; calls.push('route.exec'); return route; }, end: () => { calls.push('route.end'); route.state = 'fade'; } };
      let handler = null;
      const v3 = {
        cues: { register: (pre, h) => { calls.push(`reg:${pre}`); handler = h; return () => {}; } },
        aura: () => ({ alive: true, setAwakened() {}, setZone() {}, setLevel() {}, react() {}, detach() {} }),
        route: () => route, ghosts: () => ({ stop() {} }), glint: () => calls.push('glint'), speedLines: () => {}, impactFrame: () => {}, passTrail: () => ({ stop() { calls.push('trail.stop'); } }),
      };
      const anime = { fx: { v3, sfx: () => {} }, layer: sim.layer, world: sim.world, hooks: { frame: [] }, anim: null };
      const inst = installFx(anime);
      const impacts = [];
      const cx = (e) => ({ mode: 'own', ability: false, name: e.type.slice(4), at: { x: p.pos.x, y: p.pos.y, z: 0, dir: 0 }, impact: (n) => impacts.push(n) });
      const at = { x: p.pos.x, y: p.pos.y };
      const evs = [
        ['drive', ['loose', 'step', 'drive', 'knock', 'ankle', 'dunk', 'end']], ['instinct', ['prep', 'dash', 'turn', 'reach', 'jump', 'whiff', 'dribbled']],
        ['fade', ['cross1', 'cross2', 'dash', 'release']], ['hundred', ['plan', 'commit', 'run', 'knock', 'dunk']],
        ['tooEasy', ['lock', 'cross', 'takeoff', 'leap', 'end']], ['missile', ['hop', 'windup', 'release', 'score', 'blocked', 'end']],
        ['awaken', ['start', 'end']], ['zone', ['on', 'off']],
      ];
      let thrown = null;
      for (const [k, stages] of evs) for (const st of stages) {
        const e = { type: `ace:${k}`, who: p, stage: st, at, eid: `t.${k}`, heading: { x: 1, y: 0 }, victim: p, victimAt: at, ok: true, route: [at, { x: at.x + 10, y: at.y }], eligible: true, runDur: 2, ball: p.ball || sim.balls[0] || { x: at.x, y: at.y, z: 4 }, beat: 3, level: 0.5, zone: 'ace.streetDribbler', toward: at, defAt: at, rim: at };
        try { handler(e, cx(e)); } catch (err) { thrown = `${k}.${st}: ${err.message}`; break; }
      }
      inst?.stop?.();
      const ok = !thrown && calls[0] === 'reg:ace' && calls.includes('route.set') && calls.includes('route.exec') && calls.includes('route.end') && calls.includes('glint') && calls.includes('trail.stop') && impacts.length >= 20;
      return { ok, thrown, impacts: impacts.length, calls: [...new Set(calls)] };
    } finally { sim.dispose(); }
  },
  // cine.js on a real run with a recording director: the Fadeaway and the Missile each start a picture keyed on the
  // sim's event id; the Missile's score gate opens on the sim's score; nothing throws
  async cineWiring() {
    const sim = await makeSim({ seed: 7, mode: 'practice', play: true, you: { style: 'ace', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p);
      const log = [];
      const sync = { play: (k, def) => { log.push(['play', k, def?.ok !== false]); return { ok: true }; }, open: (k, g) => { log.push(['open', k, g]); return true; }, cancel: (k, w) => { log.push(['cancel', k, w]); return true; }, clear() {} };
      const inst = installCine({ layer: L, anim: { templates3: T3, cineSync: () => sync } });
      sim.run(0.1, null, NO_STOP);
      E.blink(p, h.x + h.dir * 18, h.y + 4, { anywhere: true, stop: true });
      sim.run(0.05, null, NO_STOP);
      const f = L.activate(p, 'a2', {});
      sim.run(2.0, null, NO_STOP);
      if (!p.ball) { sim.play.ball.restart?.(p, { why: 'test' }); sim.run(0.1, null, NO_STOP); }
      E.blink(p, h.x + h.dir * 18, h.y + 4, { anywhere: true, stop: true });
      sim.run(0.05, null, NO_STOP);
      L.meters.add(p, 'awaken', 1); const aw = L.activate(p, 'awaken'); sim.run(0.05, null, NO_STOP);
      const m = L.activate(p, 'a3', {});
      sim.run(2.2, null, NO_STOP);
      inst?.off?.();
      const plays = log.filter((x) => x[0] === 'play');
      const fade = plays.find((x) => /^ace\.fade@/.test(x[1])), mis = plays.find((x) => /^ace\.missile@/.test(x[1]));
      const awk = plays.find((x) => /^ace\.bestOfTheBest:/.test(x[1]));
      const score = log.find((x) => x[0] === 'open' && x[2] === 'score' && mis && x[1] === mis[1]);
      const ok = f.ok && aw.ok && m.ok && !!fade?.[2] && !!mis?.[2] && !!awk?.[2] && !!score;
      return { ok, fade: f.ok || f.reason, aw: aw.ok || aw.reason, m: m.ok || m.reason, log: log.slice(0, 10) };
    } finally { sim.dispose(); }
  },
  // the older Styles-only path (no play layer): Ace loads and plays; Drive, Instinct Dash and the Fadeaway work on the
  // engine; 100% Drive and Too Easy refuse with their reason and spend nothing; Missile throws through the engine
  // (a fresh sim per case: the harness hands the ball out only at the start)
  async stylesOnlyPath() {
    const fresh = async (ball, fn) => {
      const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'ace', ball, brain: 'idle' } });
      try {
        const p = sim.you, L = sim.layer, E = L.engine, h = E.attackHoop(p), c = rimOf(h);
        sim.run(0.2, null, NO_STOP);
        const spot = (dx, dy = 0) => { E.blink(p, c.x + h.dir * dx, c.y + dy, { anywhere: true, stop: true }); sim.run(0.05, null, NO_STOP); };
        return await fn({ sim, p, L, E, h, c, spot });
      } finally { sim.dispose(); }
    };
    const fade = await fresh(true, ({ sim, L, p, spot }) => { spot(22, 3); const r = L.activate(p, 'a2', {}); sim.run(1.6, null, NO_STOP); return r.ok || r.reason; });
    const drive = await fresh(true, ({ sim, L, p, h, spot }) => { spot(30); const r = L.activate(p, 'a1', { dir: { x: 0, y: 1 } }); const id = L.abilities.current(p, 'a1'); sim.run(2.4, null, NO_STOP); return r.ok ? id : r.reason; });
    const aw = await fresh(true, ({ sim, L, p, spot }) => {
      L.meters.add(p, 'awaken', 1);
      const a = L.activate(p, 'awaken'); sim.run(0.1, null, NO_STOP);
      const hd = L.activate(p, 'a1', {}), te = L.activate(p, 'a2', {});
      const uses = [L.abilities.usesLeft(p, 'ace.hundred'), L.abilities.usesLeft(p, 'ace.tooEasy')];
      spot(18, 4);
      const m = L.activate(p, 'a3', {}); sim.run(2.0, null, NO_STOP);
      return { a: a.ok || a.reason, hd: hd.ok || hd.reason, te: te.ok || te.reason, uses, m: m.ok || m.reason };
    });
    const inst = await fresh(false, ({ sim, L, p }) => { const id = L.abilities.current(p, 'a1'); const r = L.activate(p, 'a1', {}); sim.run(0.6, null, NO_STOP); return r.ok ? id : r.reason; });
    const ok = fade === true && drive === 'ace.drive' && aw.a === true && /play layer/.test(aw.hd) && /play layer/.test(aw.te)
      && aw.uses[0] === 1 && aw.uses[1] === 1 && aw.m === true && inst === 'ace.instinct';
    return { ok, fade, drive, aw, inst };
  },
  // fx.js on A08's real fx3 (stub canvas, the real cue registry bound to a bus): an Ace wearer gets the aura, every
  // stage of every ace:* event draws through the registry without throwing, pixels land, the route ribbon lives through
  // plan / run / dunk, and not one Math.random call is made
  realFx3() {
    const cam = { x: 0, y: 0 }, core = { PPF: 8, HZ: 0.42, Q, get cam() { return cam; } }, balls = [];
    const v2 = createV2(core, { seed: 7, getW: () => 480, getH: () => 270, getBalls: () => balls, afterimage: () => {} });
    const v3 = createV3(v2, core, { afterimage: () => {} });
    let t = 0;
    const bus = createBus(() => t), p = rigged('Ace', 20, 10), q = rigged('Def', 26, 10);
    const ball = { x: 21, y: 10, z: 4, vx: 0, vy: 0, vz: 0 }; balls.push(ball);
    const frame = [];
    const layer = { bus, now: () => t, styleOf: (a) => (a === p ? { id: 'ace' } : null), visibility: null, report: (e) => { throw e; } };
    const offBind = v3.cues.bind(bus, (a) => layer.styleOf(a)?.id ?? null);
    const inst = installFx({ fx: { v3, v2, sfx: () => {} }, layer, world: { athletes: [p, q] }, hooks: { frame }, anim: null });
    const rnd = Math.random; let nRand = 0; Math.random = () => { nRand++; return rnd(); };
    let thrown = null, px = 0, routeAlive = false;
    try {
      const at = { x: p.pos.x, y: p.pos.y }, route = [at, { x: 30, y: 14 }, { x: 40, y: 10 }];
      const seq = [
        ['drive', 'loose'], ['drive', 'step'], ['drive', 'drive'], ['drive', 'knock'], ['drive', 'end'],
        ['instinct', 'prep'], ['instinct', 'dash'], ['instinct', 'turn'], ['instinct', 'reach'],
        ['fade', 'cross1'], ['fade', 'cross2'], ['fade', 'dash'], ['fade', 'release'],
        ['awaken', 'start'], ['hundred', 'plan'], ['hundred', 'commit'], ['hundred', 'run'], ['hundred', 'knock'],
        ['tooEasy', 'lock'], ['tooEasy', 'cross'], ['tooEasy', 'leap'], ['tooEasy', 'end'],
        ['missile', 'hop'], ['missile', 'windup'], ['missile', 'release'], ['missile', 'score'], ['missile', 'end'],
        ['zone', 'on'], ['hundred', 'dunk'],
      ];
      for (const [k, st] of seq) {
        bus.emit(`ace:${k}`, { who: p, stage: st, at, eid: `x.${k}`, heading: { x: 1, y: 0 }, victim: q, victimAt: { ...q.pos }, ok: true, route, eligible: true, runDur: 1, ball, beat: 4, level: 0.6, zone: 'ace.streetDribbler', toward: { ...q.pos }, defAt: { ...q.pos }, def: q, rim: { x: 41, y: 10 } });
        for (let i = 0; i < 6; i++) { t += 1 / 60; for (const f of frame) f(); v2.update(1 / 60, 1 / 60); }
        if (k === 'hundred' && st === 'run') routeAlive = [...inst.live.values()].some((s) => s.route && s.route.state === 'run');
        const c = mockCtx(); for (const L of LAYERS) v2.draw(L, c, null, false); px += c.calls.fillRect;
      }
    } catch (e) { thrown = String(e?.stack || e).slice(0, 300); } finally { Math.random = rnd; }
    const au = inst?.recs.get(p)?.au;
    inst?.stop?.(); offBind?.();
    const ok = !thrown && nRand === 0 && px > 1000 && !!au && routeAlive;
    return { ok, thrown, nRand, px, aura: !!au, routeAlive };
  },
};
