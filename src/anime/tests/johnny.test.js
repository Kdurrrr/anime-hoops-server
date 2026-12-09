// JOHNNY (request 12 §19; docs/anime/johnny.md): the registry (C by possession: Wormhole Dribble with its follow-up
// Wormhole Pass / Underground Wormhole with its follow-up Emerge, V by possession: Wormhole Shot / Horse Launch, the
// Awakening with the ball whose C is Tusk Dribble / CHIMIMIN! (once each) and whose B is Golden Rotation (once), the
// Zone), the config's evidence tags, the AI hints for every move (and what they want in a few set scenes), the HUD
// icons, the folder's purity (no randomness or wall clock in the sim files, LF endings), the sounds the presentation
// plays are defined, the live cinematic registered under its cine name, the older Styles-only path (no play layer:
// Wormhole Dribble works, the play-only moves refuse cleanly), the GoldenSpin cap and a determinism hash.
//   node tools/anime-test.mjs johnny
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, entryIds } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/johnny/index.js';
import { spinCaps } from '../styles/johnny/index.js';
import { IDS, TOAST, WORM, UNDER, SHOT, HORSE, AWAKEN, TUSK, CHIM, GOLD, ZONE } from '../styles/johnny/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/johnny/ai.js';
import { ICONS } from '../styles/johnny/icons.js';
import { P } from '../parity/index.js';

const DIR = fileURLToPath(new URL('../styles/johnny/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.wormholeDribble, IDS.wormholePass, IDS.undergroundWormhole, IDS.emerge, IDS.wormholeShot, IDS.horseLaunch, IDS.tuskDribble, IDS.chimimin, IDS.goldenRotation];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'johnny', ball, brain: 'idle' } });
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
const view = (o, extra = {}) => ({ p: o.p, layer: o.L, engine: o.E, holder: o.E.holderOf(o.p), hoop: o.E.attackHoop(o.p), opps: o.E.opponentsOf(o.p), canSee: () => true, ...extra });

export const tests = {
  // ---------------------------------------------------------------- the registry
  registry() {
    const S = getStyle('johnny'), bad = validateStyle('johnny') || [], aw = S.awakening;
    const c = (entry, ball) => resolveEntry(entry, { ball: ball ? {} : null, anime: {} });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ok = !bad.length && S.limited === true
      && c(S.slots.a1, true) === IDS.wormholeDribble && c(S.slots.a1, false) === IDS.undergroundWormhole
      && c(S.slots.a2, true) === IDS.wormholeShot && c(S.slots.a2, false) === IDS.horseLaunch
      && c(aw.slots.a1, true) === IDS.tuskDribble && c(aw.slots.a1, false) === IDS.chimimin && aw.slots.a3 === IDS.goldenRotation && aw.requires?.ball === 'own'
      && entryIds(S.slots.a1).includes(IDS.undergroundWormhole)
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && ['wormholeDribble', 'undergroundWormhole', 'wormholeShot', 'horseLaunch'].every((k) => kinds[IDS[k]] === 'base')
      && kinds[IDS.wormholePass] === 'followup' && kinds[IDS.emerge] === 'followup'
      && ['tuskDribble', 'chimimin', 'goldenRotation'].every((k) => kinds[IDS[k]] === 'ultimate' && getAbility(IDS[k]).uses === 1)
      && getAbility(IDS.wormholeDribble).cooldown === WORM.cooldown && getAbility(IDS.undergroundWormhole).cooldown === UNDER.cooldown
      && getAbility(IDS.wormholeShot).cooldown === SHOT.cooldown && getAbility(IDS.horseLaunch).cooldown === HORSE.cooldown
      && getAbility(IDS.wormholeDribble).followups?.ok === IDS.wormholePass && getAbility(IDS.undergroundWormhole).followups?.ok === IDS.emerge
      && getAbility(IDS.undergroundWormhole).overlap === true && getAbility(IDS.chimimin).overlap === true
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('johnny').ai === AI && PLAY_ONLY.includes(IDS.emerge);
    return { ok, missing };
  },
  // the hints want their moves for reasons: Wormhole Dribble with a defender ahead (never in the open); Wormhole Shot
  // on the band with room (never with a man on him, never at the rim); Underground at a holder in range; the
  // Awakening only with the ball
  async aiScenes() {
    const three = P('shoot.range.three');
    const face = await withCourt({ ball: true, at: 34, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => ({ worm: AI[IDS.wormholeDribble].want(view(o)), aw: AI.awaken.want(view(o)) }));
    const open = await withCourt({ ball: true, at: three + 1 }, (o) => ({ worm: AI[IDS.wormholeDribble].want(view(o)), shot: AI[IDS.wormholeShot].want(view(o)) }));
    const rim = await withCourt({ ball: true, at: 8 }, (o) => ({ shot: AI[IDS.wormholeShot].want(view(o)) }));
    const def = await withCourt({ at: 30, others: [{ name: 'Car', d: 45, s: 2, ball: true }] }, (o) => ({ under: AI[IDS.undergroundWormhole].want(view(o)), aw: AI.awaken.want(view(o)), emerge: AI[IDS.emerge].want(view(o)) }));
    const ok = face.worm > 0.5 && face.aw > 0 && open.worm === 0 && open.shot > 0.5 && rim.shot === 0 && def.under > 0.4 && def.aw === 0 && def.emerge === 0;
    return { ok, face, open, rim, def };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(johnny\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(johnny\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.johnny, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 18 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },

  liveScript() {
    const sc = SCRIPTS.johnny;
    const ok = !!sc && sc.id === 'johnny' && CINE_STYLE[IDS.cine] === 'johnny' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // the GoldenSpin multiplier: 1.618 per stack, capped at ZONE.maxStacks, the pass never past ZONE.passMax, the shot
  // timing never under ZONE.shotFloor (the cap is ours, documented as not canonical)
  spinCap() {
    const c1 = spinCaps(1), c2 = spinCaps(2), c9 = spinCaps(9), base = P('pass.speed');
    const ok = Math.abs(c1.pass - Math.min(ZONE.phi, ZONE.passMax / base)) < 1e-9 && Math.abs(c1.shot - 1 / ZONE.phi) < 1e-9
      && c9.pass === c2.pass && c9.shot === c2.shot && c2.pass * base <= ZONE.passMax + 1e-9 && c2.shot >= ZONE.shotFloor - 1e-9 && ZONE.maxStacks === 2;
    return { ok, c1, c2, c9, base };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Wormhole Dribble moves through the engine; the play-only moves refuse cleanly
  async noPlayLayer() {
    const wd = await withCourt({ play: false, ball: true, at: 40, others: [{ name: 'Def', d: 30, s: 3 }] }, (o) => {
      const x0 = o.p.pos.x;
      const r = o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } });
      o.run(WORM.stance + WORM.hopT * WORM.hops + 0.3);
      return { ok: r.ok, moved: +(Math.abs(o.p.pos.x - x0)).toFixed(2), ball: !!o.p.ball };
    });
    const nb = await withCourt({ play: false, at: 30, others: [{ name: 'Car', d: 24, s: 0, ball: true }] }, (o) => ({ check: o.L.check(o.p, 'a1', {}) }));
    const ok = wd.ok && wd.moved > 10 && wd.ball && nb.check.ok === false;
    return { ok, wd, nb: nb.check.reason ?? nb.check };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 40, others: [{ name: 'Def', d: 32, s: 0 }, { name: 'Mate', d: 20, s: 8, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(johnny:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } }); o.run(0.7);   // Wormhole Dribble
      o.L.activate(o.p, 'a1', {}); o.run(0.6);                           // Wormhole Pass
      o.L.activate(o.p, 'a2', { dir: { x: -o.h.dir, y: 0 } }); o.run(1);    // Horse Launch
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 8, a, b };
  },
};
void TOAST; void TUSK; void CHIM; void GOLD;
