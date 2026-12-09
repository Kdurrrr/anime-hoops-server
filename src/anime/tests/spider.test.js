// SPIDER (request 12 §11; docs/anime/spider.md): the registry (the contextual C and V slots, the Awakening IMMA DO MY
// OWN THING. with the ball and its two awakened moves, the Zone), the config's evidence tags, the AI hints for every
// move (and what they want in a few set scenes), the HUD icons, the folder's purity (no randomness or wall clock in the
// sim files, LF endings), the sounds the presentation plays are defined, the live cinematic registered under its cine
// name, the older Styles-only path (no play layer: the moves that need it refuse cleanly, the rest work) and a
// determinism hash.
//   node tools/anime-test.mjs spider
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, cooldownKey } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/spider/index.js';
import { IDS, ROLL, SENSE, HI, TEAM, SENSES, CATCH, AWAKEN } from '../styles/spider/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/spider/ai.js';
import { ICONS } from '../styles/spider/icons.js';

const DIR = fileURLToPath(new URL('../styles/spider/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.rollAway, IDS.shotSense, IDS.sayHi, IDS.teamwork, IDS.senses, IDS.catch];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'spider', ball, brain: 'idle' } });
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
    const S = getStyle('spider'), bad = validateStyle('spider') || [], aw = S.awakening;
    const e = (slot, ball) => resolveEntry(S.slots[slot], { ball: ball ? {} : null });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ok = !bad.length && S.limited === true && e('a1', true) === IDS.rollAway && e('a1', false) === IDS.shotSense && e('a2', true) === IDS.sayHi && e('a2', false) === IDS.teamwork
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.requires?.ball === 'own' && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && aw.slots.a1 === IDS.senses && aw.slots.a3 === IDS.catch
      && ['rollAway', 'shotSense', 'sayHi', 'teamwork'].every((k) => kinds[IDS[k]] === 'base') && kinds[IDS.senses] === 'awakened' && kinds[IDS.catch] === 'ultimate'
      && getAbility(IDS.rollAway).charges === ROLL.charges && getAbility(IDS.catch).uses === CATCH.uses
      && cooldownKey(IDS.rollAway) !== cooldownKey(IDS.shotSense) && cooldownKey(IDS.sayHi) !== cooldownKey(IDS.teamwork)
      && getAbility(IDS.rollAway).cooldown === ROLL.cooldown && getAbility(IDS.shotSense).cooldown === SENSE.cooldown && getAbility(IDS.sayHi).cooldown === HI.cooldown
      && getAbility(IDS.teamwork).cooldown === TEAM.cooldown && getAbility(IDS.senses).cooldown === SENSES.cooldown
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { req: aw.requires, hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('spider').ai === AI && PLAY_ONLY.includes(IDS.catch);
    return { ok, missing };
  },
  // the hints want their moves for reasons: Roll Away with a man in his face (or inside the arc), not alone outside it;
  // Say Hi only with a defender on the floor next to him; Teamwork on a holder who isn't dribbling with a teammate
  // close; Shot Sense with an enemy holder near; the Awakening only with the ball
  async aiScenes() {
    const face = await withCourt({ ball: true, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => ({ roll: AI[IDS.rollAway].want(view(o)), hi: AI[IDS.sayHi].want(view(o)), awaken: AI.awaken.want(view(o)) > 0 || !o.E.isLive?.() }));
    const alone = await withCourt({ ball: true }, (o) => AI[IDS.rollAway].want(view(o)));
    const fallen = await withCourt({ ball: true, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => { o.E.knockdown(o.Def, 1.5, { x: 0, y: 1 }, { by: o.p, source: 'test', ankle: false }); o.run(0.05); return AI[IDS.sayHi].want(view(o)); });
    const team = await withCourt({ others: [{ name: 'Mate', d: 30, s: 5, team: 0 }, { name: 'Car', d: 18, s: 2, ball: true }] }, (o) => ({ tw: AI[IDS.teamwork].want(view(o)), sense: AI[IDS.shotSense].want(view(o)), awaken: AI.awaken.want(view(o)) }));
    const drib = await withCourt({ others: [{ name: 'Mate', d: 30, s: 5, team: 0 }, { name: 'Car', d: 18, s: 2, ball: true }] }, (o) => { o.Car.move = { dribble: { id: 'crossLR' } }; const w = AI[IDS.teamwork].want(view(o)); o.Car.move = null; return w; });
    const ok = face.roll > 0.3 && face.hi === 0 && alone === 0 && fallen > 0.5 && team.tw > 0.3 && team.awaken === 0 && drib === 0;
    return { ok, face, alone, fallen, team, drib };
  },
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(spider\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(spider\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.spider, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 12 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },

  liveScript() {
    const sc = SCRIPTS.spider;
    const ok = !!sc && sc.id === 'spider' && CINE_STYLE[IDS.cine] === 'spider' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Roll Away drives through the engine; Teamwork's swipe steals through the engine; Catch refuses cleanly, nothing spent
  async noPlayLayer() {
    const roll = await withCourt({ play: false, ball: true }, (o) => {
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {}); o.run(ROLL.tuck + ROLL.roll + ROLL.settle + 0.1);
      return { ok: r.ok, moved: +Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y).toFixed(2), ball: !!o.p.ball };
    });
    const sense = await withCourt({ play: false }, (o) => { const r = o.L.activate(o.p, 'a1', {}); o.run(0.3); return { ok: r.ok }; });
    const cat = await withCourt({ play: false, ball: true, others: [{ name: 'Car', d: 20, s: 3 }] }, (o) => {
      o.p.anime.meter.awaken = 1; const aw = o.L.meters.awaken(o.p);
      o.E.steal(o.p, o.Car, { how: 'steal' }); o.run(0.05);
      const c = o.L.check(o.p, 'a3', {});
      return { aw: aw.ok, reason: c.reason, uses: o.L.abilities.stateOf(o.p, getAbility(IDS.catch)).uses };
    });
    const ok = roll.ok && roll.moved > ROLL.dist * 0.6 && roll.ball && sense.ok && cat.aw && cat.reason === 'play layer only' && cat.uses === CATCH.uses;
    return { ok, roll, sense, cat };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, others: [{ name: 'Car', d: 26, s: 2 }, { name: 'Mate', d: 34, s: -6, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(spider:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(1);
      o.E.knockdown(o.Car, 1.2, { x: 0, y: 1 }, { by: o.p, source: 'test', ankle: false }); o.run(0.05);
      o.L.activate(o.p, 'a2', {}); o.run(1.5);
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.1);
      o.L.activate(o.p, 'a1', {}); o.run(1);
      o.sim.play.ball.transfer(o.p, o.Car, 'steal', { force: true }); o.run(2);
      o.L.activate(o.p, 'a2', {}); o.run(1.2);
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 10, a, b };
  },
};
