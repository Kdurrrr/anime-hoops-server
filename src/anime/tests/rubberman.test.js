// RUBBERMAN (request 12 §13; docs/anime/rubberman.md): the registry (the gear slots V and B that follow the gear, the
// Awakening LIBERATION with the ball and its two awakened moves, the Zone), the config's evidence tags, the AI hints
// for every move (and what they want in a few set scenes), the HUD icons, the folder's purity (no randomness or wall
// clock in the sim files, LF endings), the sounds the presentation plays are defined, the live cinematic registered
// under its cine name, the older Styles-only path (no play layer: the moves that need it refuse cleanly, the rest
// work) and a determinism hash.
//   node tools/anime-test.mjs rubberman
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, cooldownKey, entryIds } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/rubberman/index.js';
import { gearOf } from '../styles/rubberman/index.js';
import { IDS, TOAST, GEAR, BLOCK, SLAP, OBSERVE, USHOT, LIB, DRUMS, AWAKEN } from '../styles/rubberman/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/rubberman/ai.js';
import { ICONS } from '../styles/rubberman/icons.js';

const DIR = fileURLToPath(new URL('../styles/rubberman/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.gearSwitch, IDS.gumBlock, IDS.gumSlap, IDS.observe, IDS.undeterminedShot, IDS.liberationDribble, IDS.drums];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'rubberman', ball, brain: 'idle' } });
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
    const S = getStyle('rubberman'), bad = validateStyle('rubberman') || [], aw = S.awakening;
    const at = (slot, gear) => resolveEntry(S.slots[slot], { anime: { rubberman: { gear } } });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const keys = new Set([IDS.gumBlock, IDS.gumSlap, IDS.observe, IDS.undeterminedShot].map(cooldownKey));
    const ok = !bad.length && S.limited === true && S.slots.a1 === IDS.gearSwitch
      && at('a2', 'defense') === IDS.gumBlock && at('a3', 'defense') === IDS.gumSlap && at('a2', 'offense') === IDS.observe && at('a3', 'offense') === IDS.undeterminedShot
      && entryIds(S.slots.a2).length === 2 && entryIds(S.slots.a3).length === 2 && gearOf({ anime: {} }) === GEAR.start
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.requires?.ball === 'own' && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && aw.slots.a1 === IDS.liberationDribble && aw.slots.a2 === IDS.drums
      && MOVES.slice(0, 5).every((id) => kinds[id] === 'base') && kinds[IDS.liberationDribble] === 'awakened' && kinds[IDS.drums] === 'ultimate'
      && keys.size === 4 && getAbility(IDS.drums).uses === DRUMS.uses
      && getAbility(IDS.gearSwitch).cooldown === GEAR.cooldown && getAbility(IDS.gumBlock).cooldown === BLOCK.cooldown && getAbility(IDS.gumSlap).cooldown === SLAP.cooldown
      && getAbility(IDS.observe).cooldown === OBSERVE.cooldown && getAbility(IDS.undeterminedShot).cooldown === USHOT.cooldown && getAbility(IDS.liberationDribble).cooldown === LIB.cooldown
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { req: aw.requires, hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('rubberman').ai === AI && PLAY_ONLY.includes(IDS.drums);
    return { ok, missing };
  },
  // the hints want their moves for reasons: the gear follows possession; Gum Block at an enemy shot in the air (not
  // with nothing in the air); Gum Slap at a holder standing still (not into a dribble); Observe with a man on him;
  // Undetermined Shot from deep with room (not with a man in his face); Liberation's intent carries the difficulty
  async aiScenes() {
    const withBall = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => ({
      gear: AI[IDS.gearSwitch].want(view(o)), observe: AI[IDS.observe].want(view(o)), shot: AI[IDS.undeterminedShot].want(view(o)),
      lib: AI[IDS.liberationDribble].intent(view(o, { difficulty: 'hard' })).difficulty,
    }));
    const open = await withCourt({ ball: true, at: 30 }, (o) => ({ shot: AI[IDS.undeterminedShot].want(view(o)), observe: AI[IDS.observe].want(view(o)) }));
    const def = await withCourt({ at: 30, others: [{ name: 'Car', d: 36, s: 2, ball: true }] }, (o) => {
      const still = AI[IDS.gumSlap].want(view(o)), gear = AI[IDS.gearSwitch].want(view(o)), block = AI[IDS.gumBlock].want(view(o));
      o.Car.move = { dribble: { id: 'crossLR' } }; const drib = AI[IDS.gumSlap].want(view(o)); o.Car.move = null;
      return { still, drib, gear, block };
    });
    const shot = await withCourt({ at: 20, others: [{ name: 'Sho', d: 30, s: 4, ball: true }] }, (o) => {
      const c = o.h.rimCenter ? o.h.rimCenter() : { x: o.h.x, y: o.h.y };
      o.sim.play.shoot.begin(o.Sho, { aim: { x: c.x, y: c.y }, hold: true, dir: { x: 0, y: 0 } });
      let w = 0; for (let i = 0; i < 40 && !w; i++) { o.run(0.05); w = AI[IDS.gumBlock].want(view(o)); }
      return w;
    });
    const ok = withBall.gear > 0.5 && withBall.observe > 0.3 && withBall.shot === 0 && withBall.lib === 'hard' && open.shot > 0.3 && open.observe === 0
      && def.still > 0.3 && def.drib === 0 && def.gear === 0 && def.block === 0 && shot > 0.5;
    return { ok, withBall, open, def, shot };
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
    }
    return { ok: !hits.length && !crlf.length && files.length >= 10, files, hits, crlf };
  },

  presentationNames() {
    const sfs = readFileSync(DIR + 'sfx.js', 'utf8');
    const defined = new Set([...sfs.matchAll(/defineSfx\('(rubberman\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(rubberman\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.rubberman, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 12 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },

  liveScript() {
    const sc = SCRIPTS.rubberman;
    const ok = !!sc && sc.id === 'rubberman' && CINE_STYLE[IDS.cine] === 'rubberman' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // the gear switches; Gum Slap knocks the ball loose through the engine; Undetermined Shot refuses cleanly, nothing spent
  async noPlayLayer() {
    const gear = await withCourt({ play: false }, (o) => { const r = o.L.activate(o.p, 'a1', {}); o.run(GEAR.shift + 0.1); return { ok: r.ok, gear: gearOf(o.p) }; });
    const slap = await withCourt({ play: false, at: 30, others: [{ name: 'Car', d: 36, s: 0, ball: true }] }, (o) => {
      const r = o.L.activate(o.p, 'a3', { dir: { x: o.Car.pos.x - o.p.pos.x, y: o.Car.pos.y - o.p.pos.y } });
      o.run(SLAP.twist + SLAP.swipe + SLAP.snap + 0.2);
      return { ok: r.ok, carBall: !!o.Car.ball };
    });
    const shot = await withCourt({ play: false, ball: true, at: 30 }, (o) => {
      o.L.activate(o.p, 'a1', {}); o.run(GEAR.shift + 0.1);
      const c = o.L.check(o.p, 'a3', {});
      return { reason: c.reason, gear: gearOf(o.p), cd: o.L.abilities.stateOf(o.p, getAbility(IDS.undeterminedShot)).cd ?? 0 };
    });
    const ok = gear.ok && gear.gear === 'offense' && slap.ok && !slap.carBall && shot.gear === 'offense' && shot.reason === 'play layer only' && !shot.cd;
    return { ok, gear, slap, shot, toast: TOAST.hoopFar };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 30, others: [{ name: 'Car', d: 36, s: 2 }, { name: 'Mate', d: 34, s: -6, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(rubberman:|ability:(commit|resolve|end)|challenge:beat)/.test(ty)) log.push(`${ty}:${e.stage || e.grade || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(0.5);                          // offense
      o.L.activate(o.p, 'a2', {}); o.run(1);                            // Observe
      o.L.activate(o.p, 'a3', {}); o.run(2.5);                          // Undetermined Shot
      o.sim.play.ball.transfer(o.sim.play.holder() || o.p, o.p, 'catch', { force: true, anyPhase: true }); o.run(0.1);
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.1);
      o.L.activate(o.p, 'a1', { difficulty: 'normal' }); o.run(3.6);   // Liberation (the seeded AI policy: the test athlete is no human)
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 10, a, b };
  },
};
