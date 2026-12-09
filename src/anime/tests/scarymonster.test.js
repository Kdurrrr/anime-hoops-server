// SCARY MONSTER (request 12 §16; docs/anime/scarymonster.md): the registry (C Time Skip with its Revolver Pass
// follow-up, V by possession, the Awakening without the ball whose B is The World / Time Skip, the Zone), the config's
// evidence tags, the AI hints for every move (and what they want in a few set scenes), the HUD icons, the folder's purity
// (no randomness or wall clock in the sim files, LF endings), the sounds the presentation plays are defined, the live
// cinematic registered under its cine name, the older Styles-only path (no play layer: Time Skip works, the moves that
// need the play layer refuse cleanly) and a determinism hash.
//   node tools/anime-test.mjs scarymonster
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, entryIds } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/scarymonster/index.js';
import { IDS, TOAST, TSKIP, REV, LEG, BULLET, AWAKEN, WORLD } from '../styles/scarymonster/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/scarymonster/ai.js';
import { ICONS } from '../styles/scarymonster/icons.js';

const DIR = fileURLToPath(new URL('../styles/scarymonster/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.timeSkipCrossover, IDS.revolverPass, IDS.legShot, IDS.bulletPressure, IDS.theWorld];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'scarymonster', ball, brain: 'idle' } });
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
// the view the driver hands the hints (ai/ - the fields the hints read)
const view = (o, extra = {}) => ({ p: o.p, layer: o.L, engine: o.E, holder: o.E.holderOf(o.p), hoop: o.E.attackHoop(o.p), opps: o.E.opponentsOf(o.p), canSee: () => true, ...extra });

export const tests = {
  // ---------------------------------------------------------------- the registry
  registry() {
    const S = getStyle('scarymonster'), bad = validateStyle('scarymonster') || [], aw = S.awakening;
    const v = (ball) => resolveEntry(S.slots.a2, { ball: ball ? {} : null, anime: {} });
    const b3 = (world) => resolveEntry(aw.slots.a3, { anime: { scarymonster: { world } } });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ts = getAbility(IDS.timeSkipCrossover);
    const ok = !bad.length && S.limited === true && S.slots.a1 === IDS.timeSkipCrossover
      && entryIds(S.slots.a2).includes(IDS.legShot) && entryIds(S.slots.a2).includes(IDS.bulletPressure)
      && b3(false) === IDS.theWorld && b3(true) === IDS.timeSkipCrossover && entryIds(aw.slots.a3).length === 2
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && !aw.requires?.ball && aw.hold === AWAKEN.hold && aw.cine === IDS.cine && aw.passive === IDS.tailForm
      && kinds[IDS.timeSkipCrossover] === 'base' && kinds[IDS.revolverPass] === 'followup' && kinds[IDS.legShot] === 'base' && kinds[IDS.bulletPressure] === 'base' && kinds[IDS.theWorld] === 'ultimate'
      && ts.followups?.ok === IDS.revolverPass && typeof ts.cooldown === 'function' && ts.cooldown({ anime: {} }) === TSKIP.cooldown && ts.cooldown({ anime: { scarymonster: { world: true } } }) === 0
      && getAbility(IDS.revolverPass).cooldown === REV.cooldown && getAbility(IDS.legShot).cooldown === LEG.cooldown && getAbility(IDS.bulletPressure).cooldown === BULLET.cooldown
      && getAbility(IDS.theWorld).uses === WORLD.uses && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && S.passiveInfo?.id === IDS.predatorsReach
      && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, v: [v(true), v(false)], aw: { req: aw.requires, hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('scarymonster').ai === AI && PLAY_ONLY.includes(IDS.bulletPressure);
    return { ok, missing };
  },
  // the hints want their moves for reasons: Time Skip with a defender in his face (not in the open); Leg Shot at
  // someone between him and the hoop; Bullet Pressure at a holder standing still (never into a dribble or a run);
  // the Awakening at once with an enemy holder close (the transformation's steal), never with the ball
  async aiScenes() {
    const face = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => ({
      skip: AI[IDS.timeSkipCrossover].want(view(o)), leg: AI[IDS.legShot].want(view(o)), aw: AI.awaken.want(view(o)),
    }));
    const open = await withCourt({ ball: true, at: 30 }, (o) => ({ skip: AI[IDS.timeSkipCrossover].want(view(o)), leg: AI[IDS.legShot].want(view(o)) }));
    const mid = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 16, s: 0 }] }, (o) => ({ skip: AI[IDS.timeSkipCrossover].want(view(o)), leg: AI[IDS.legShot].want(view(o)) }));
    const def = await withCourt({ at: 30, others: [{ name: 'Car', d: 60, s: 4, ball: true }] }, (o) => {
      const still = AI[IDS.bulletPressure].want(view(o));
      o.Car.move = { dribble: { id: 'crossLR' } }; const drib = AI[IDS.bulletPressure].want(view(o)); o.Car.move = null;
      o.Car.vel.x = 14; const runs = AI[IDS.bulletPressure].want(view(o)); o.Car.vel.x = 0;
      return { still, drib, runs, aw: AI.awaken.want(view(o)) };
    });
    const close = await withCourt({ at: 30, others: [{ name: 'Car', d: 36, s: 2, ball: true }] }, (o) => AI.awaken.want(view(o)));
    const ok = face.skip > 0.5 && face.leg === 0 && face.aw === 0 && open.skip === 0 && open.leg === 0 && mid.leg > 0.3 && mid.skip === 0 && def.still > 0.5 && def.drib === 0 && def.runs === 0 && def.aw > 0 && def.aw < close && close > 0.8;
    return { ok, face, open, mid, def, close };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(scarymonster\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(scarymonster\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.scarymonster, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 14 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.scarymonster;
    const ok = !!sc && sc.id === 'scarymonster' && CINE_STYLE[IDS.cine] === 'scarymonster' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Time Skip works through the engine (the skip, the stun); Leg Shot and Bullet Pressure refuse cleanly, nothing spent
  async noPlayLayer() {
    const skip = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => {
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {});
      o.run(TSKIP.skip + TSKIP.flick + TSKIP.recover + 0.1);
      return { ok: r.ok, moved: +Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y).toFixed(2), stunned: !!o.L.status.noControl(o.Def), ball: !!o.p.ball };
    });
    const leg = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const bul = await withCourt({ play: false, at: 30, others: [{ name: 'Car', d: 45, s: 0, ball: true }] }, (o) => o.L.check(o.p, 'a2', {}).reason);
    const ok = skip.ok && skip.moved > TSKIP.shift * 0.6 && skip.stunned && skip.ball && leg === 'play layer only' && bul === 'play layer only';
    return { ok, skip, leg, bul, toast: TOAST.noBall };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }, { name: 'Mate', d: 34, s: -10, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(scarymonster:|ability:(commit|resolve|end)|time:)/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(0.5);                          // Time Skip
      o.L.activate(o.p, 'a1', {}); o.run(1);                            // Revolver Pass
      o.sim.play.ball.transfer(o.sim.play.holder() || o.p, o.p, 'catch', { force: true, anyPhase: true }); o.run(0.1);
      o.L.activate(o.p, 'a2', {}); o.run(0.6);                          // Leg Shot
      o.sim.play.ball.transfer(o.p, o.Def, 'catch', { force: true, anyPhase: true }); o.run(0.1);
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.2);  // SCARY MONSTERS (the steal)
      o.L.activate(o.p, 'a3', {}); o.run(1.5);                          // The World
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 10, a, b };
  },
};
