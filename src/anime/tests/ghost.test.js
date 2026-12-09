// GHOST (request 12 §9, the October 31 2026 rework; docs/anime/ghost.md): the registry (the contextual C slot, Out of
// Body on V, the Awakening WAZZZZZUUUUUPPPP!!!! with empty hands and its two awakened moves, the Zone), the config's
// evidence tags, the AI hints for every move (and what they want in a few set scenes), the HUD icons, the folder's
// purity (no randomness or wall clock in the sim files, LF endings), the sounds the presentation plays are defined, the
// live cinematic registered under its cine name, the older Styles-only path (no play layer: the moves that need it
// refuse cleanly, the rest work) and a determinism hash.
//   node tools/anime-test.mjs ghost
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, cooldownKey } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/ghost/index.js';
import { IDS, TOAST, DASH, DEAD, OOB, TWIN, CALL, AWAKEN } from '../styles/ghost/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/ghost/ai.js';
import { ICONS } from '../styles/ghost/icons.js';

const DIR = fileURLToPath(new URL('../styles/ghost/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.ghostDash, IDS.fromTheDead, IDS.outOfBody, IDS.phantomTwin, IDS.incomingCall];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'ghost', ball, brain: 'idle' } });
  try {
    const p = sim.you; p.animeTeam = 0;
    const L = sim.layer, E = L.engine, h = E.attackHoop(p);
    const pos = (o) => ({ x: h.x + h.dir * o.d, y: h.y + (o.s || 0) });
    const out = { sim, p, L, E, h, pos, run: (s) => sim.run(s, null, NO_STOP) };
    for (const o of others) { const a = sim.add({ name: o.name, x: pos(o).x, y: pos(o).y, brain: 'idle', ball: !!o.ball, style: o.style }); a.animeTeam = o.team ?? 1; out[o.name] = a; }
    sim.run(0.1, null, NO_STOP);
    place(sim, p, pos({ d: 30 }).x, pos({ d: 30 }).y, h.dir > 0 ? Math.PI : 0);
    for (const o of others) place(sim, out[o.name], pos(o).x, pos(o).y, 0);
    sim.run(0.05, null, NO_STOP);
    return await fn(out);
  } finally { sim.dispose(); }
}
// the view the driver hands the hints (ai/ - the fields the hints read)
const view = (o, extra = {}) => ({ p: o.p, layer: o.L, engine: o.E, holder: o.E.holderOf(o.p), hoop: o.E.attackHoop(o.p), opps: o.E.opponentsOf(o.p), canSee: () => true, ...extra });

export const tests = {
  // ---------------------------------------------------------------- the registry
  registry() {
    const S = getStyle('ghost'), bad = validateStyle('ghost') || [], aw = S.awakening;
    const onB = resolveEntry(S.slots.a1, { ball: {} }), offB = resolveEntry(S.slots.a1, { ball: null });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ok = !bad.length && S.limited === true && onB === IDS.ghostDash && offB === IDS.fromTheDead && S.slots.a2 === IDS.outOfBody
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.requires?.ball === 'none' && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && aw.slots.a1 === IDS.phantomTwin && aw.slots.a3 === IDS.incomingCall
      && kinds[IDS.ghostDash] === 'base' && kinds[IDS.fromTheDead] === 'base' && kinds[IDS.outOfBody] === 'base'
      && kinds[IDS.phantomTwin] === 'awakened' && kinds[IDS.incomingCall] === 'ultimate'
      && getAbility(IDS.phantomTwin).uses === TWIN.uses && getAbility(IDS.incomingCall).uses === CALL.uses
      && cooldownKey(IDS.ghostDash) !== cooldownKey(IDS.fromTheDead)
      && getAbility(IDS.ghostDash).cooldown === DASH.cooldown && getAbility(IDS.fromTheDead).cooldown === DEAD.cooldown && getAbility(IDS.outOfBody).cooldown === OOB.cooldown
      && S.zones[0] === IDS.spooky && !!getZone(IDS.spooky) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, onB, offB, kinds, aw: { req: aw.requires, hold: aw.hold, cine: aw.cine } };
  },
  // every number in config.js carries an evidence tag on its line or the comment line just above it
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z_]+ = \{/.test(line)) { inTable = !/^export const (IDS|STATUS) /.test(line); continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z0-9]+:\s*(-?[\d.]+|true|false|'[^']*'|Infinity)\s*,/.test(line) && !TAG.test(line) && !TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('ghost').ai === AI && PLAY_ONLY.includes(IDS.phantomTwin);
    return { ok, missing };
  },
  // the hints want their moves for reasons: From the Dead on a standing holder in reach (not a dribbling one, not one
  // out of range); the twin on the attacking half with the ball; the call on an enemy holder from anywhere; the
  // Awakening only with empty hands
  async aiScenes() {
    const stand = await withCourt({ others: [{ name: 'Car', d: 18, s: 4, ball: true }] }, (o) => ({
      dead: AI[IDS.fromTheDead].want(view(o)), call: AI[IDS.incomingCall].want(view(o)), awaken: AI.awaken.want(view(o)) > 0 || !o.E.isLive?.(),
    }));
    const dribbling = await withCourt({ others: [{ name: 'Car', d: 18, s: 4, ball: true }] }, (o) => { o.Car.move = { dribble: { id: 'crossLR' } }; const w = AI[IDS.fromTheDead].want(view(o)); o.Car.move = null; return w; });
    const far = await withCourt({ others: [{ name: 'Car', d: 30 + DEAD.range + 10, s: 0, ball: true }] }, (o) => AI[IDS.fromTheDead].want(view(o)));
    const withBall = await withCourt({ ball: true, others: [{ name: 'Def', d: 24, s: 0 }] }, (o) => ({ twin: AI[IDS.phantomTwin].want(view(o)), dash: AI[IDS.ghostDash].want(view(o)), awaken: AI.awaken.want(view(o)), dead: AI[IDS.fromTheDead].want(view(o)) }));
    const ok = stand.dead > 0.3 && stand.call > 0.5 && dribbling === 0 && far === 0
      && withBall.twin > 0.5 && withBall.dash > 0.3 && withBall.awaken === 0 && withBall.dead === 0;
    return { ok, stand, dribbling, far, withBall };
  },
  icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const noIcon = MOVES.filter((id) => !getAbility(id).icon);
    return { ok: !bad.length && !noIcon.length && !!getZone(IDS.spooky), bad, noIcon };
  },
  // no Math.random anywhere, no wall clock in the sim files, LF endings, the files present
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js', 'cine.js', 'live.js'].includes(f), code = s.replace(/\/\/.*$/gm, '');
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now|setTimeout|setInterval/]) if (re.test(code) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 10, files, hits, crlf };
  },
  // every sound fx.js / cine.js plays is defined in sfx.js; every live sound the script cues is in its own table
  presentationNames() {
    const sfs = readFileSync(DIR + 'sfx.js', 'utf8');
    const defined = new Set([...sfs.matchAll(/defineSfx\('(ghost\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(ghost\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.ghost, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 12 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  // the live cinematic: registered under the Style id and the cine name, as long as the room's hold
  liveScript() {
    const sc = SCRIPTS.ghost;
    const ok = !!sc && sc.id === 'ghost' && CINE_STYLE[IDS.cine] === 'ghost' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Ghost Dash drives through the engine, From the Dead knocks loose through the engine, Phantom Twin refuses cleanly
  // with nothing spent
  async noPlayLayer() {
    const dash = await withCourt({ play: false, ball: true }, (o) => {
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0 } }); o.run(DASH.gather + DASH.dash + DASH.settle + 0.1);
      return { ok: r.ok, moved: +Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y).toFixed(2), ball: !!o.p.ball };
    });
    const dead = await withCourt({ play: false, others: [{ name: 'Car', d: 20, s: 3, ball: true }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', {}); o.run(DEAD.call + DEAD.rise + DEAD.grab + 0.1);
      return { ok: r.ok, ball: !!o.Car.ball };
    });
    const twin = await withCourt({ play: false, others: [{ name: 'Mate', d: 31, s: 3, team: 0, ball: true }] }, (o) => {
      o.p.anime.meter.awaken = 1; const aw = o.L.meters.awaken(o.p);
      o.E.steal(o.Mate, o.p, { how: 'handoff', teammate: true }); o.run(0.05);
      const c = o.L.check(o.p, 'a1', {});
      return { aw: aw.ok, ball: !!o.p.ball, reason: c.reason, uses: o.L.abilities.stateOf(o.p, getAbility(IDS.phantomTwin)).uses };
    });
    const ok = dash.ok && dash.moved > DASH.dist * 0.6 && dash.ball && dead.ok && !dead.ball && twin.aw && twin.ball && twin.reason === 'play layer only' && twin.uses === TWIN.uses;
    return { ok, dash, dead, twin };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, others: [{ name: 'Car', d: 16, s: 4 }, { name: 'Mate', d: 34, s: -6, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(ghost:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', { dir: { x: -o.h.dir, y: 0.3 } }); o.run(1);
      o.L.activate(o.p, 'a2', {}); o.run(OOB.dur + OOB.leave + 0.5);
      o.sim.play.ball.transfer(o.p, o.Car, 'steal', { force: true }); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(1.4);
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.1);
      const H = o.sim.play.holder();
      if (H && H.animeTeam !== 0) { o.L.activate(o.p, 'a3', {}); o.run(2); }
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 10, a, b };
  },
};
void TOAST;
