// CYBER (request 12 §10; docs/anime/cyber.md): the registry (C Implants, V and B by possession, the Awakening without
// the ball whose C is The Moon and B Hyperthought, the Zone, Projectile and Dash Through on one shared cooldown), the
// config's evidence tags, the AI hints for every move (and what they want in a few set scenes: implants only when
// nobody is close, Mine never into a dribble, Try Me with a defender close, the Projectile from deep and unguarded, the
// meter's brake near 100), the HUD icons, the folder's purity (no randomness or wall clock in the sim files, LF), the
// sounds the presentation plays are defined, the live cinematic registered under its cine name, the older Styles-only
// path (no play layer: Implants works, the moves that need the play layer refuse cleanly) and a determinism hash.
//   node tools/anime-test.mjs cyber
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, entryIds, cooldownKey } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/cyber/index.js';
import { cyberRec } from '../styles/cyber/index.js';
import { IDS, TOAST, PSY, IMPLANT, PROJ, DASH, TRY, MINE, AWAKEN, MOON, HYPER } from '../styles/cyber/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/cyber/ai.js';
import { ICONS } from '../styles/cyber/icons.js';

const DIR = fileURLToPath(new URL('../styles/cyber/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.implant, IDS.projectile, IDS.dashThrough, IDS.tryMe, IDS.mine, IDS.theMoon, IDS.hyperthought];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'cyber', ball, brain: 'idle' } });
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
    const S = getStyle('cyber'), bad = validateStyle('cyber') || [], aw = S.awakening;
    const ctx = (ball) => ({ ball: ball ? {} : null, anime: {} });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ok = !bad.length && S.limited === true && S.slots.a1 === IDS.implant
      && resolveEntry(S.slots.a2, ctx(true)) === IDS.projectile && resolveEntry(S.slots.a2, ctx(false)) === IDS.dashThrough
      && resolveEntry(S.slots.a3, ctx(true)) === IDS.tryMe && resolveEntry(S.slots.a3, ctx(false)) === IDS.mine
      && entryIds(S.slots.a3).length === 2 && aw.slots.a1 === IDS.theMoon && aw.slots.a3 === IDS.hyperthought
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && !aw.requires?.ball && aw.hold === AWAKEN.hold && aw.cine === IDS.cine && typeof aw.check === 'function'
      && kinds[IDS.implant] === 'base' && kinds[IDS.theMoon] === 'ultimate' && kinds[IDS.hyperthought] === 'awakened'
      && getAbility(IDS.implant).cooldown === IMPLANT.cooldown && getAbility(IDS.projectile).cooldown === PROJ.cooldown && getAbility(IDS.dashThrough).cooldown === DASH.cooldown
      && getAbility(IDS.tryMe).cooldown === TRY.cooldown && getAbility(IDS.mine).cooldown === MINE.cooldown && getAbility(IDS.hyperthought).cooldown === HYPER.cooldown
      && getAbility(IDS.theMoon).uses === MOON.uses && cooldownKey(IDS.projectile) === cooldownKey(IDS.dashThrough) && cooldownKey(IDS.projectile) !== IDS.projectile
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && typeof S.onEquip === 'function'
      && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, shared: cooldownKey(IDS.projectile) };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('cyber').ai === AI && PLAY_ONLY.includes(IDS.mine);
    return { ok, missing };
  },
  // the hints want their moves for reasons
  async aiScenes() {
    // implants: alone, yes; a defender close, no; the meter one move from 100, braked
    const [alone, brink] = await withCourt({ at: 30 }, (o) => { const a = AI[IDS.implant].want(view(o)); cyberRec(o.p, o.L).psycho = PSY.max - PSY.gain + 1; return [a, AI[IDS.implant].want(view(o))]; });
    const close = await withCourt({ at: 30, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => AI[IDS.implant].want(view(o)));
    // Mine: a still holder in range, yes; into a dribble, no (a sure steal is not braked by the meter)
    const mine = await withCourt({ at: 30, others: [{ name: 'Car', d: 50, s: 4, ball: true }] }, (o) => {
      const still = AI[IDS.mine].want(view(o));
      o.Car.move = { dribble: { id: 'crossLR' } }; const drib = AI[IDS.mine].want(view(o)); o.Car.move = null;
      return { still, drib };
    });
    // Try Me: a defender in reach, yes; open court, no.  Projectile: needs an arm, deep and unguarded
    const tryNear = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => AI[IDS.tryMe].want(view(o)));
    const tryOpen = await withCourt({ ball: true, at: 30 }, (o) => AI[IDS.tryMe].want(view(o)));
    const proj = await withCourt({ ball: true, at: 36 }, (o) => {
      const none = AI[IDS.projectile].want(view(o));
      cyberRec(o.p, o.L).implants.armR = true; const arm = AI[IDS.projectile].want(view(o));
      return { none, arm };
    });
    const ok = alone > 0.5 && close === 0 && mine.still > 0.5 && mine.drib === 0 && brink < alone * 0.5 && tryNear > 0.4 && tryOpen === 0 && proj.none === 0 && proj.arm > 0.4;
    return { ok, alone, brink, close, mine, tryNear, tryOpen, proj };
  },
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z_]+ = \{/.test(line)) { inTable = !/^export const (IDS|STATUS|RNG) /.test(line); continue; }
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(cyber\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(cyber\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.cyber, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 16 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.cyber;
    const ok = !!sc && sc.id === 'cyber' && CINE_STYLE[IDS.cine] === 'cyber' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Implants works (the scan, an implant, the meter); the moves that need the play layer refuse cleanly
  async noPlayLayer() {
    const imp = await withCourt({ play: false, at: 30 }, (o) => {
      const r = o.L.activate(o.p, 'a1', {});
      o.run(IMPLANT.brace + IMPLANT.scan + IMPLANT.attach + IMPLANT.stand + 0.1);
      const R = o.p.anime.cyber;
      return { ok: r.ok, n: R ? Object.values(R.implants).filter(Boolean).length : 0, psycho: R?.psycho ?? null };
    });
    const ball = await withCourt({ play: false, ball: true, at: 30 }, (o) => o.L.check(o.p, 'a1', {}).reason);
    const mine = await withCourt({ play: false, at: 30, others: [{ name: 'Car', d: 45, s: 0, ball: true }] }, (o) => o.L.check(o.p, 'a3', {}).reason);
    const ok = imp.ok && imp.n === 1 && imp.psycho === PSY.gain && ball === TOAST.noBall && mine === 'play layer only';
    return { ok, imp, ball, mine };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, at: 30, others: [{ name: 'Car', d: 50, s: 4, ball: true }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(cyber:|ability:(commit|resolve|end)|time:)/.test(ty)) log.push(`${ty}:${e.stage || ''}:${e.limb || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(1.6);                          // Implants (a seeded limb)
      o.L.activate(o.p, 'a3', {}); o.run(0.8);                          // Mine
      o.L.activate(o.p, 'a2', {}); o.run(0.6);                          // Projectile / Dash Through
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.2);  // THE BIG LEAGUES
      o.L.activate(o.p, 'a3', {}); o.run(1.5);                          // Hyperthought
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 8, a, b };
  },
};
