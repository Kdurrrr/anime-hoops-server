// GENIUS (request 12 §22; docs/anime/genius.md): the registry (C and V by ball, the awakened moves, the Zone), the AI
// hints for every move (and what they want in a few set scenes), the shield polygon, the HUD icons, the folder's purity,
// the sounds the presentation plays are defined, the live cinematic registered under its cine name, the older
// Styles-only path (no play layer: every move refuses cleanly) and a determinism hash.
//   node tools/anime-test.mjs genius
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import { inHex, hexCorners } from '../styles/genius/index.js';
import { IDS, TARGET, LOCK, SLOWIQ, SCREEN, AWAKEN } from '../styles/genius/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/genius/ai.js';
import { ICONS } from '../styles/genius/icons.js';

const DIR = fileURLToPath(new URL('../styles/genius/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.targetPass, IDS.lockdownTarget, IDS.slowIq, IDS.screen, IDS.disable, IDS.decline];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'genius', ball, brain: 'idle' } });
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
    const S = getStyle('genius'), bad = validateStyle('genius') || [], aw = S.awakening;
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const withBall = { ball: {}, anime: {}, vel: { x: 0, y: 0 } }, without = { ball: null, anime: {}, vel: { x: 0, y: 0 } };
    const ok = !bad.length && S.limited === true && S.rarity === 'limited'
      && resolveEntry(S.slots.a1, withBall) === IDS.targetPass && resolveEntry(S.slots.a1, without) === IDS.lockdownTarget
      && resolveEntry(S.slots.a2, withBall) === IDS.slowIq && resolveEntry(S.slots.a2, without) === IDS.screen
      && aw.slots.a1 === IDS.disable && aw.slots.a3 === IDS.decline && aw.requires?.ball === undefined
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && ['targetPass', 'lockdownTarget', 'slowIq', 'screen'].every((k) => kinds[IDS[k]] === 'base' && getAbility(IDS[k]).cooldown === 70)
      && kinds[IDS.disable] === 'ultimate' && getAbility(IDS.disable).uses === 1 && kinds[IDS.decline] === 'ultimate' && getAbility(IDS.decline).uses === 1
      && getAbility(IDS.disable).overlap === true
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('genius').ai === AI && PLAY_ONLY.includes(IDS.disable);
    return { ok, missing };
  },
  // Target Pass to an open teammate (a charge long enough to knock through a man in the lane); Lockdown on a holder in
  // range; Slow IQ with a man right in front, not without; Screen only for a driver coming at him; Disable on an
  // awakened opponent; Decline on a holder in range
  async aiScenes() {
    const pass = await withCourt({ ball: true, at: 30, others: [{ name: 'Mate', d: 14, s: 16, team: 0 }] }, (o) => ({ w: AI[IDS.targetPass].want(view(o)), i: AI[IDS.targetPass].intent(view(o)) }));
    const lane = await withCourt({ ball: true, at: 30, others: [{ name: 'Mate', d: 10, s: 0, team: 0 }, { name: 'Def', d: 20, s: 0 }] }, (o) => ({ w: AI[IDS.targetPass].want(view(o)), i: AI[IDS.targetPass].intent(view(o)) }));
    const lock = await withCourt({ at: 20, others: [{ name: 'Car', d: 30, s: 2, ball: true }] }, (o) => AI[IDS.lockdownTarget].want(view(o)));
    const iq = await withCourt({ ball: true, at: 26, others: [{ name: 'Def', d: 21, s: 0 }] }, (o) => AI[IDS.slowIq].want(view(o)));
    const iqNone = await withCourt({ ball: true, at: 26, others: [{ name: 'Def', d: 40, s: 0 }] }, (o) => AI[IDS.slowIq].want(view(o)));
    const scr = await withCourt({ at: 20, others: [{ name: 'Drv', d: 27, s: 0, ball: true }] }, (o) => { o.Drv.vel.x = -o.h.dir * 14; o.Drv.vel.y = 0; return AI[IDS.screen].want(view(o)); });
    const scrIdle = await withCourt({ at: 20, others: [{ name: 'Drv', d: 27, s: 0, ball: true }] }, (o) => AI[IDS.screen].want(view(o)));
    const dis = await withCourt({ at: 20, others: [{ name: 'Aw', d: 40, s: 0 }] }, (o) => { o.Aw.anime.awaken = { ...(o.Aw.anime.awaken || {}), active: true }; return AI[IDS.disable].want(view(o)); });
    const dec = await withCourt({ at: 20, others: [{ name: 'Car', d: 34, s: 2, ball: true }] }, (o) => AI[IDS.decline].want(view(o)));
    const ok = pass.w > 0.3 && !!pass.i.dir && pass.i.charge > 0 && lane.w > pass.w && lane.i.charge >= (TARGET.knockFrom * (TARGET.maxCharge - TARGET.minCharge) + TARGET.minCharge)
      && lock > 0.3 && iq > 0.5 && iqNone === 0 && scr > 0.3 && scrIdle === 0 && dis > 0.7 && dec > 0.5;
    return { ok, pass, lane, lock, iq, iqNone, scr, scrIdle, dis, dec };
  },
  // the Screen's hexagon: the polygon drawn is the one tested (corners on the radius; inside / outside / the body margin)
  hexagon() {
    const c = { x: 10, y: 10 }, V = hexCorners(c, SCREEN.r, 0.3);
    const onR = V.every((v) => Math.abs(Math.hypot(v.x - c.x, v.y - c.y) - SCREEN.r) < 1e-9);
    const ok = onR && inHex({ x: 10.5, y: 10.2 }, c, SCREEN.r, 0.3) && !inHex({ x: 10 + SCREEN.r + 0.5, y: 10 }, c, SCREEN.r, 0.3) && inHex({ x: 10 + SCREEN.r + 0.5, y: 10 }, c, SCREEN.r, 0.3, 0.9) && !inHex({ x: 10 + SCREEN.r + 2, y: 10 }, c, SCREEN.r, 0.3, 0.9);
    return { ok, onR };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(genius\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(genius\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.genius, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 15 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.genius;
    const ok = !!sc && sc.id === 'genius' && CINE_STYLE[IDS.cine] === 'genius' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },
  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Tri-Slash runs through the engine and he keeps the ball; the play-only moves refuse
  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // every Genius move needs the play layer: each refuses cleanly
  async noPlayLayer() {
    const a = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Mate', d: 14, s: 12, team: 0 }, { name: 'Def', d: 26, s: 0 }] }, (o) => [o.L.check(o.p, 'a1', {}), o.L.check(o.p, 'a2', {})]);
    const b = await withCourt({ play: false, at: 20, others: [{ name: 'Car', d: 26, s: 0, ball: true }] }, (o) => [o.L.check(o.p, 'a1', {}), o.L.check(o.p, 'a2', {})]);
    const all = [...a, ...b];
    return { ok: all.every((r) => r.ok === false && r.reason === 'needs the play layer'), reasons: all.map((r) => r.reason) };
  },
  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 26, others: [{ name: 'Def', d: 21, s: 0 }, { name: 'Mate', d: 14, s: 14, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(genius:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a2', {}); o.run(1.6);          // Slow IQ
      if (o.p.ball) { o.L.activate(o.p, 'a1', { charge: 0.8, dir: { x: o.Mate.pos.x - o.p.pos.x, y: o.Mate.pos.y - o.p.pos.y } }); o.run(2.2); }
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 6, a, b };
  },
};
