// SYMBIOTE (request 12 §12; docs/anime/symbiote.md): the registry (the contextual C and V slots, the Awakening WE ARE
// VENOM with empty hands, its contextual C and RAHHHHH, the Zone), the config's evidence tags, the AI hints for every
// move (and what they want in set scenes: the two pulls told apart, no steal into a dribble), the HUD icons, the
// folder's purity, the sounds the presentation plays are defined, the live cinematic, the older Styles-only path and a
// determinism hash.
//   node tools/anime-test.mjs symbiote
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, cooldownKey } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/symbiote/index.js';
import { IDS, DRIB, SNATCH, EVADE, PULL, PARASITE, SWING, RAHHH, AWAKEN } from '../styles/symbiote/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/symbiote/ai.js';
import { ICONS } from '../styles/symbiote/icons.js';

const DIR = fileURLToPath(new URL('../styles/symbiote/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.tendrilDribble, IDS.tendrilSnatch, IDS.tendrilEvade, IDS.tendrilPull, IDS.parasite, IDS.tendrilSwing, IDS.rahhh];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'symbiote', ball, brain: 'idle' } });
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
    const S = getStyle('symbiote'), bad = validateStyle('symbiote') || [], aw = S.awakening;
    const e = (slots, slot, ball) => resolveEntry(slots[slot], { ball: ball ? {} : null });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ok = !bad.length && S.limited === true && e(S.slots, 'a1', true) === IDS.tendrilDribble && e(S.slots, 'a1', false) === IDS.tendrilSnatch
      && e(S.slots, 'a2', true) === IDS.tendrilEvade && e(S.slots, 'a2', false) === IDS.tendrilPull
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.requires?.ball === 'none' && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && e(aw.slots, 'a1', true) === IDS.parasite && e(aw.slots, 'a1', false) === IDS.tendrilSwing && aw.slots.a3 === IDS.rahhh
      && ['tendrilDribble', 'tendrilSnatch', 'tendrilEvade', 'tendrilPull'].every((k) => kinds[IDS[k]] === 'base') && kinds[IDS.parasite] === 'awakened' && kinds[IDS.tendrilSwing] === 'awakened' && kinds[IDS.rahhh] === 'ultimate'
      && getAbility(IDS.rahhh).uses === RAHHH.uses
      && getAbility(IDS.tendrilDribble).cooldown === DRIB.cooldown && getAbility(IDS.tendrilSnatch).cooldown === SNATCH.cooldown && getAbility(IDS.tendrilEvade).cooldown === EVADE.cooldown
      && getAbility(IDS.tendrilPull).cooldown === PULL.cooldown && getAbility(IDS.parasite).cooldown === PARASITE.cooldown && getAbility(IDS.tendrilSwing).cooldown === SWING.cooldown
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { req: aw.requires, hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('symbiote').ai === AI && PLAY_ONLY.includes(IDS.rahhh);
    return { ok, missing };
  },
  // the hints want their moves for reasons: Snatch on a standing holder in reach, never on a dribbling one; Pull on a
  // far holder or a loose ball, not on one in reach; the dribble with a man in front; the Awakening with empty hands
  async aiScenes() {
    const reach = await withCourt({ others: [{ name: 'Car', d: 25, s: 3, ball: true }] }, (o) => ({ snatch: AI[IDS.tendrilSnatch].want(view(o)), pull: AI[IDS.tendrilPull].want(view(o)), awaken: AI.awaken.want(view(o)) > 0 || !o.E.isLive?.() }));
    const drib = await withCourt({ others: [{ name: 'Car', d: 25, s: 3, ball: true }] }, (o) => { o.Car.move = { dribble: { id: 'crossLR' } }; const w = AI[IDS.tendrilSnatch].want(view(o)); o.Car.move = null; return w; });
    const far = await withCourt({ others: [{ name: 'Car', d: 5, s: 3, ball: true }] }, (o) => ({ snatch: AI[IDS.tendrilSnatch].want(view(o)), pull: AI[IDS.tendrilPull].want(view(o)) }));
    const withBall = await withCourt({ ball: true, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => ({ drib: AI[IDS.tendrilDribble].want(view(o)), evade: AI[IDS.tendrilEvade].want(view(o)), awaken: AI.awaken.want(view(o)) }));
    const ok = reach.snatch > 0.5 && reach.pull === 0 && drib === 0 && far.snatch === 0 && far.pull > 0.3 && withBall.drib > 0.3 && withBall.evade > 0.3 && withBall.awaken === 0;
    return { ok, reach, drib, far, withBall };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(symbiote\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(symbiote\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.symbiote, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 12 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },

  liveScript() {
    const sc = SCRIPTS.symbiote;
    const ok = !!sc && sc.id === 'symbiote' && CINE_STYLE[IDS.cine] === 'symbiote' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Tendril Dribble knocks down and drives through the engine; Snatch steals through the engine; RAHHHHH refuses cleanly
  async noPlayLayer() {
    const drib = await withCourt({ play: false, ball: true, others: [{ name: 'Def', d: 23, s: 0 }] }, (o) => {
      const x0 = { x: o.p.pos.x, y: o.p.pos.y };
      const r = o.L.activate(o.p, 'a1', {}); o.run(DRIB.reach + DRIB.latch + DRIB.dash + DRIB.settle + 0.1);
      return { ok: r.ok, moved: +Math.hypot(o.p.pos.x - x0.x, o.p.pos.y - x0.y).toFixed(2), ball: !!o.p.ball, down: !!o.Def.down };
    });
    const snatch = await withCourt({ play: false, others: [{ name: 'Car', d: 26, s: 2, ball: true }] }, (o) => { const r = o.L.activate(o.p, 'a1', {}); o.run(SNATCH.reach + SNATCH.reel + 0.1); return { ok: r.ok, ball: !!o.p.ball }; });
    const rah = await withCourt({ play: false, others: [{ name: 'Mate', d: 31, s: 3, team: 0, ball: true }] }, (o) => {
      o.p.anime.meter.awaken = 1; const aw = o.L.meters.awaken(o.p);
      o.E.steal(o.Mate, o.p, { how: 'handoff', teammate: true }); o.run(0.05);
      const c = o.L.check(o.p, 'a3', {});
      return { aw: aw.ok, ball: !!o.p.ball, reason: c.reason, uses: o.L.abilities.stateOf(o.p, getAbility(IDS.rahhh)).uses };
    });
    const ok = drib.ok && drib.moved > DRIB.dist * 0.6 && drib.ball && snatch.ok && rah.aw && rah.ball && rah.reason === 'play layer only' && rah.uses === RAHHH.uses;
    return { ok, drib, snatch, rah };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, others: [{ name: 'Car', d: 24, s: 1 }, { name: 'Mate', d: 34, s: -6, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(symbiote:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(1.2);
      o.L.activate(o.p, 'a2', {}); o.run(0.5);
      o.sim.play.ball.transfer(o.p, o.Car, 'steal', { force: true }); o.run(0.3);
      o.L.activate(o.p, 'a2', {}); o.run(1.2);
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.2);
      if (o.p.ball) { o.L.activate(o.p, 'a3', {}); o.run(2.5); } else { o.L.activate(o.p, 'a1', {}); o.run(1); }
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 10, a, b };
  },
};
