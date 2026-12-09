// VALENTINE (request 12 §17; docs/anime/valentine.md): the registry (C by possession: Flag Breaker / Flag Slam, V by
// possession: Inverted World / Sky Block, the Awakening with the ball whose C is Duplication (once) and whose B is
// Dirty Dunks, the Zone), the config's evidence tags, the AI hints for every move (and what they want in a few set
// scenes), the HUD icons, the folder's purity (no randomness or wall clock in the sim files, LF endings), the sounds the
// presentation plays are defined, the live cinematic registered under its cine name, the older Styles-only path (no
// play layer: Flag Breaker works, the actor moves refuse cleanly) and a determinism hash.
//   node tools/anime-test.mjs valentine
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, entryIds } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/valentine/index.js';
import { IDS, TOAST, FLAG, SLAM, INV, SKY, AWAKEN, DUP, DIRTY } from '../styles/valentine/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/valentine/ai.js';
import { ICONS } from '../styles/valentine/icons.js';

const DIR = fileURLToPath(new URL('../styles/valentine/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.flagBreaker, IDS.flagSlam, IDS.invertedWorld, IDS.skyBlock, IDS.duplication, IDS.dirtyDeeds];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'valentine', ball, brain: 'idle' } });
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
    const S = getStyle('valentine'), bad = validateStyle('valentine') || [], aw = S.awakening;
    const c = (entry, ball) => resolveEntry(entry, { ball: ball ? {} : null, anime: {} });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ok = !bad.length && S.limited === true
      && c(S.slots.a1, true) === IDS.flagBreaker && c(S.slots.a1, false) === IDS.flagSlam
      && c(S.slots.a2, true) === IDS.invertedWorld && c(S.slots.a2, false) === IDS.skyBlock
      && aw.slots.a1 === IDS.duplication && aw.slots.a3 === IDS.dirtyDeeds && aw.requires?.ball === 'own'
      && entryIds(S.slots.a2).includes(IDS.skyBlock)
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && kinds[IDS.flagBreaker] === 'base' && kinds[IDS.flagSlam] === 'base' && kinds[IDS.invertedWorld] === 'base' && kinds[IDS.skyBlock] === 'base'
      && kinds[IDS.duplication] === 'ultimate' && kinds[IDS.dirtyDeeds] === 'awakened'
      && getAbility(IDS.flagBreaker).cooldown === FLAG.cooldown && getAbility(IDS.flagSlam).cooldown === SLAM.cooldown
      && getAbility(IDS.invertedWorld).cooldown === INV.cooldown && getAbility(IDS.skyBlock).cooldown === SKY.cooldown
      && getAbility(IDS.duplication).uses === DUP.uses && getAbility(IDS.dirtyDeeds).cooldown === DIRTY.cooldown
      && getAbility(IDS.invertedWorld).overlap === true
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('valentine').ai === AI && PLAY_ONLY.includes(IDS.skyBlock);
    return { ok, missing };
  },
  // the hints want their moves for reasons: Flag Breaker with a defender in his face (never in the open); Inverted
  // World with defenders near; Flag Slam at an enemy holder in range; the Awakening only with the ball
  async aiScenes() {
    const face = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => ({ flag: AI[IDS.flagBreaker].want(view(o)), inv: AI[IDS.invertedWorld].want(view(o)), aw: AI.awaken.want(view(o)) }));
    const open = await withCourt({ ball: true, at: 30 }, (o) => ({ flag: AI[IDS.flagBreaker].want(view(o)), inv: AI[IDS.invertedWorld].want(view(o)) }));
    const def = await withCourt({ at: 30, others: [{ name: 'Car', d: 40, s: 2, ball: true }] }, (o) => ({ slam: AI[IDS.flagSlam].want(view(o)), sky: AI[IDS.skyBlock].want(view(o)), aw: AI.awaken.want(view(o)) }));
    const far = await withCourt({ at: 30, others: [{ name: 'Car', d: 70, s: 2, ball: true }] }, (o) => ({ slam: AI[IDS.flagSlam].want(view(o)) }));
    const ok = face.flag > 0.5 && face.inv > 0 && open.flag === 0 && open.inv === 0 && def.slam > 0.5 && def.sky === 0 && def.aw === 0 && far.slam === 0;
    return { ok, face, open, def, far };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(valentine\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(valentine\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.valentine, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 14 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },

  liveScript() {
    const sc = SCRIPTS.valentine;
    const ok = !!sc && sc.id === 'valentine' && CINE_STYLE[IDS.cine] === 'valentine' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Flag Breaker zigzags and dashes through the engine; the actor moves refuse cleanly
  async noPlayLayer() {
    const fb = await withCourt({ play: false, ball: true, at: 40, others: [{ name: 'Def', d: 30, s: 3 }] }, (o) => {
      const x0 = o.p.pos.x;
      const r = o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } });
      o.run(FLAG.leg * 3 + FLAG.dashT + 0.2);
      return { ok: r.ok, moved: +(Math.abs(o.p.pos.x - x0)).toFixed(2), ball: !!o.p.ball, defDown: !!o.Def.down };
    });
    const nb = await withCourt({ play: false, at: 30, others: [{ name: 'Car', d: 24, s: 0, ball: true }] }, (o) => ({ check: o.L.check(o.p, 'a1', {}) }));
    const ok = fb.ok && fb.moved > 8 && fb.ball && nb.check.ok === false;
    return { ok, fb, nb: nb.check.reason ?? nb.check };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }, { name: 'Two', d: 40, s: 8 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(valentine:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a2', {}); o.run(0.6);                          // Inverted World
      o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } }); o.run(1.2);   // Flag Breaker
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.2);  // DOJYAAAAN!
      o.L.activate(o.p, 'a1', {}); o.run(1.8);                          // Duplication
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 8, a, b };
  },
};
void TOAST;
