// ECLIPSE (request 12 §21; docs/anime/eclipse.md): the registry (C one move, V by ball: Tri-Slash on / Blade Dash off,
// the awakened moves, the Zone), the AI hints for every move (and what they want in a few set scenes), the HUD icons, the
// folder's purity, the sounds the presentation plays are defined, the live cinematic registered under its cine name,
// the older Styles-only path (no play layer: Tri-Slash works, the play-only moves refuse cleanly) and a determinism hash.
//   node tools/anime-test.mjs eclipse
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/eclipse/index.js';
import { IDS, SKY, TRI, BLADE, AWAKEN } from '../styles/eclipse/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/eclipse/ai.js';
import { ICONS } from '../styles/eclipse/icons.js';
import { inTri } from '../styles/eclipse/court.js';

const DIR = fileURLToPath(new URL('../styles/eclipse/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.skyKatana, IDS.triSlash, IDS.bladeDash, IDS.spiritShot, IDS.cloneSteal];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'eclipse', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p);
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pos, run: (s) => sim.run(s, null, NO_STOP) };
    for (const o of others) { const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: 'idle', ball: !!o.ball, style: o.style }); a.animeTeam = o.team ?? 1; out[o.name] = a; }
    sim.run(0.1, null, NO_STOP);
    const me = pos({ d: at });
    place(sim, p, me.x, me.y, Math.atan2(h.y - me.y, h.x - me.x));
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, Math.atan2(me.y - pos(o).y, me.x - pos(o).x));
    sim.run(0.05, null, NO_STOP);
    return await fn(out);
  } finally { sim.dispose(); }
}
const view = (o, extra = {}) => ({ p: o.p, layer: o.L, engine: o.E, holder: o.E.holderOf(o.p), hoop: o.E.attackHoop(o.p), opps: o.E.opponentsOf(o.p), mates: o.E.teammatesOf(o.p), canSee: () => true, ...extra });

export const tests = {
  // ---------------------------------------------------------------- the registry
  registry() {
    const S = getStyle('eclipse'), bad = validateStyle('eclipse') || [], aw = S.awakening;
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const withBall = { ball: {}, anime: {}, vel: { x: 0, y: 0 } }, without = { ball: null, anime: {}, vel: { x: 0, y: 0 } };
    const ok = !bad.length && S.limited === true && S.rarity === 'limited'
      && resolveEntry(S.slots.a1, withBall) === IDS.skyKatana
      && resolveEntry(S.slots.a2, withBall) === IDS.triSlash && resolveEntry(S.slots.a2, without) === IDS.bladeDash
      && aw.slots.a1 === IDS.spiritShot && aw.slots.a3 === IDS.cloneSteal && aw.requires?.ball === 'none'
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && ['skyKatana', 'triSlash', 'bladeDash'].every((k) => kinds[IDS[k]] === 'base')
      && kinds[IDS.spiritShot] === 'ultimate' && getAbility(IDS.spiritShot).uses === 1 && kinds[IDS.cloneSteal] === 'ultimate' && getAbility(IDS.cloneSteal).uses === 1
      && getAbility(IDS.skyKatana).cooldown === SKY.cooldown && getAbility(IDS.triSlash).cooldown === TRI.cooldown && getAbility(IDS.bladeDash).cooldown === BLADE.cooldown
      && getAbility(IDS.triSlash).overlap === true
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('eclipse').ai === AI && PLAY_ONLY.includes(IDS.skyKatana);
    return { ok, missing };
  },
  // Sky Katana only with a man in the paint (less with help at the rim); Tri-Slash with men crowding him (its first leg
  // through them); Blade Dash on a holder in reach, not from far; Spirit Shot at the arc only; Clone Steal on a holder
  async aiScenes() {
    const sky = await withCourt({ ball: true, at: 24, others: [{ name: 'Def', d: 8, s: 1 }] }, (o) => AI[IDS.skyKatana].want(view(o)));
    const help = await withCourt({ ball: true, at: 24, others: [{ name: 'Def', d: 8, s: 1 }, { name: 'Help', d: 2, s: -2 }] }, (o) => AI[IDS.skyKatana].want(view(o)));
    const empty = await withCourt({ ball: true, at: 24, others: [{ name: 'Def', d: 21, s: 1 }] }, (o) => AI[IDS.skyKatana].want(view(o)));
    const tri = await withCourt({ ball: true, at: 26, others: [{ name: 'D1', d: 22, s: 3 }, { name: 'D2', d: 23, s: -4 }] }, (o) => ({ w: AI[IDS.triSlash].want(view(o)), dir: AI[IDS.triSlash].intent(view(o)).dir }));
    const blade = await withCourt({ at: 20, others: [{ name: 'Car', d: 30, s: 2, ball: true }] }, (o) => AI[IDS.bladeDash].want(view(o)));
    const far = await withCourt({ at: 10, others: [{ name: 'Car', d: 45, s: 2, ball: true }] }, (o) => AI[IDS.bladeDash].want(view(o)));
    const arc = await withCourt({ ball: true, at: 24 }, (o) => AI[IDS.spiritShot].want(view(o)));
    const close = await withCourt({ ball: true, at: 12 }, (o) => AI[IDS.spiritShot].want(view(o)));
    const clone = await withCourt({ at: 20, others: [{ name: 'Car', d: 40, s: 2, ball: true }] }, (o) => AI[IDS.cloneSteal].want(view(o)));
    const ok = sky > 0.5 && help < 0.3 && empty === 0 && tri.w > 0.5 && !!tri.dir && blade > 0.4 && far < 0.1 && arc > 0.5 && close === 0 && clone > 0.5;
    return { ok, sky, help, empty, tri, blade, far, arc, close, clone };
  },
  // the field's test: inside, on the edge band and outside of a triangle
  inTri() {
    const A = { x: 0, y: 0 }, B = { x: 13, y: 0 }, C = { x: 6.5, y: 11 };
    const ok = inTri({ x: 6.5, y: 4 }, A, B, C, 0) && !inTri({ x: 6.5, y: -1 }, A, B, C, 0) && inTri({ x: 6.5, y: -0.2 }, A, B, C, 0.3) && !inTri({ x: 20, y: 5 }, A, B, C, 0.3) && inTri({ x: 6.5, y: 4 }, A, C, B, 0);
    return { ok };
  },
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z_]+ = \{/.test(line)) { inTable = !/^export const (IDS|STATUS) /.test(line); continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z0-9]+:\s*(-?[\d.]+|true|false|'[^']*'|"[^"]*"|Infinity|\[[^\]]*\]|\{[^}]*\})\s*,/.test(line) && !TAG.test(line) && !TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const noIcon = MOVES.filter((id) => !getAbility(id).icon);
    return { ok: !bad.length && !noIcon.length && !!getZone(IDS.zone), bad, noIcon };
  },
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js', 'cine.js', 'live.js'].includes(f), code = s.replace(/\/\/.*$/gm, '');
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now|setTimeout|setInterval/]) if (re.test(code) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
      if (/\*\*/.test(code)) hits.push(`${f}: **`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 10, files, hits, crlf };
  },
  presentationNames() {
    const sfs = readFileSync(DIR + 'sfx.js', 'utf8');
    const defined = new Set([...sfs.matchAll(/defineSfx\('(eclipse\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(eclipse\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.eclipse, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 15 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.eclipse;
    const ok = !!sc && sc.id === 'eclipse' && CINE_STYLE[IDS.cine] === 'eclipse' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },
  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Tri-Slash runs through the engine and he keeps the ball; the play-only moves refuse
  async noPlayLayer() {
    const tri = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 40, s: 0 }] }, (o) => {
      const x0 = o.p.pos.x, y0 = o.p.pos.y, r = o.L.activate(o.p, 'a2', {});
      o.run(TRI.leg * 2 + 0.05);
      const moved = Math.hypot(o.p.pos.x - x0, o.p.pos.y - y0);
      o.run(TRI.leg + TRI.settle + 0.3);
      return { ok: r.ok, ball: !!o.p.ball, moved: +moved.toFixed(2) };
    });
    const blade = await withCourt({ play: false, at: 20, others: [{ name: 'Car', d: 26, s: 0, ball: true }] }, (o) => o.L.check(o.p, 'a2', {}));
    const sky = await withCourt({ play: false, ball: true, at: 24, others: [{ name: 'Def', d: 8, s: 0 }] }, (o) => o.L.check(o.p, 'a1', {}));
    const ok = tri.ok && tri.ball && tri.moved > 4 && blade.ok === false && sky.ok === false;
    return { ok, tri, blade: blade.reason ?? blade, sky: sky.reason ?? sky };
  },
  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 26, others: [{ name: 'Def', d: 22, s: 1 }, { name: 'Mate', d: 14, s: 10, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(eclipse:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a2', {}); o.run(2.5);          // Tri-Slash, the field open
      o.p.anime.meter.zone = 1; o.L.meters.zone(o.p); o.run(0.5);
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 6, a, b };
  },
};
