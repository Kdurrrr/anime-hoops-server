// VAMPIRE (request 12 §14; docs/anime/vampire.md): the registry (C by possession: Time Skip Dribble with its Go Back
// follow-up / Time Skip Dash, V Freeze, the Awakening without the ball whose C off the ball is Steam Roller and whose V
// is Time Stop, the Zone), the config's evidence tags, the AI hints for every move (and what they want in a few set
// scenes), the HUD icons, the folder's purity (no randomness or wall clock in the sim files, LF endings), the sounds the
// presentation plays are defined, the live cinematic registered under its cine name, the older Styles-only path (no
// play layer: the skip and the dash work, Time Stop refuses cleanly) and a determinism hash.
//   node tools/anime-test.mjs vampire
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, entryIds } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/vampire/index.js';
import { IDS, TOAST, TSD, BACK, DASH, FREEZE, AWAKEN, ROLLER, STOP } from '../styles/vampire/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/vampire/ai.js';
import { ICONS } from '../styles/vampire/icons.js';

const DIR = fileURLToPath(new URL('../styles/vampire/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.timeSkipDribble, IDS.goBack, IDS.timeSkipDash, IDS.freeze, IDS.steamRoller, IDS.timeStop];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'vampire', ball, brain: 'idle' } });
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
    const S = getStyle('vampire'), bad = validateStyle('vampire') || [], aw = S.awakening;
    const c = (entry, ball) => resolveEntry(entry, { ball: ball ? {} : null, anime: {} });
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const ts = getAbility(IDS.timeSkipDribble);
    const ok = !bad.length && S.limited === true
      && c(S.slots.a1, true) === IDS.timeSkipDribble && c(S.slots.a1, false) === IDS.timeSkipDash && S.slots.a2 === IDS.freeze
      && c(aw.slots.a1, true) === IDS.timeSkipDribble && c(aw.slots.a1, false) === IDS.steamRoller && aw.slots.a2 === IDS.timeStop
      && entryIds(aw.slots.a1).includes(IDS.steamRoller)
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && kinds[IDS.timeSkipDribble] === 'base' && kinds[IDS.goBack] === 'followup' && kinds[IDS.timeSkipDash] === 'base' && kinds[IDS.freeze] === 'base'
      && kinds[IDS.steamRoller] === 'awakened' && kinds[IDS.timeStop] === 'awakened'
      && ts.followups?.ok === IDS.goBack && ts.cooldown === TSD.cooldown && getAbility(IDS.goBack).cooldown === BACK.cooldown
      && getAbility(IDS.timeSkipDash).cooldown === DASH.cooldown && getAbility(IDS.freeze).cooldown === FREEZE.cooldown
      && getAbility(IDS.steamRoller).cooldown === ROLLER.cooldown && getAbility(IDS.timeStop).cooldown === STOP.cooldown
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('vampire').ai === AI && PLAY_ONLY.includes(IDS.timeStop);
    return { ok, missing };
  },
  // the hints want their moves for reasons: the skip with a defender in front (never in the open); Time Skip Dash at
  // a holder standing still close by (never into a dribble); Freeze when someone closes in; the Awakening without the
  // ball (more with an enemy holder in range); Go Back only when the old spot is more open
  async aiScenes() {
    const face = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 24, s: 0 }] }, (o) => ({ skip: AI[IDS.timeSkipDribble].want(view(o)), aw: AI.awaken.want(view(o)) }));
    const open = await withCourt({ ball: true, at: 30 }, (o) => ({ skip: AI[IDS.timeSkipDribble].want(view(o)), back: AI[IDS.goBack].want(view(o)) }));
    const close = await withCourt({ ball: true, at: 30, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => ({ fr: AI[IDS.freeze].want(view(o)) }));
    const def = await withCourt({ at: 30, others: [{ name: 'Car', d: 40, s: 2, ball: true }] }, (o) => {
      const still = AI[IDS.timeSkipDash].want(view(o));
      o.Car.move = { dribble: { id: 'crossLR' } }; const drib = AI[IDS.timeSkipDash].want(view(o)); o.Car.move = null;
      return { still, drib, aw: AI.awaken.want(view(o)) };
    });
    const ok = face.skip > 0.5 && face.aw === 0 && open.skip === 0 && open.back === 0 && close.fr > 0.5 && def.still > 0.5 && def.drib === 0 && def.aw > 0.5;
    return { ok, face, open, close, def };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(vampire\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(vampire\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.vampire, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 14 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.vampire;
    const ok = !!sc && sc.id === 'vampire' && CINE_STYLE[IDS.cine] === 'vampire' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },

  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // the skip lands behind the defender through the engine; Time Skip Dash freezes through the engine's own freeze
  async noPlayLayer() {
    const skip = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 24, s: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', {});
      o.run(TSD.compress + TSD.skip + 0.05);
      const past = (o.p.pos.x - o.Def.pos.x) * o.h.dir;   // behind him = nearer the hoop than he is (toward the baseline)
      return { ok: r.ok, past: +past.toFixed(2), ball: !!o.p.ball };
    });
    const nb = await withCourt({ play: false, at: 30, others: [{ name: 'Car', d: 24, s: 0, ball: true }] }, (o) => ({ check: o.L.check(o.p, 'a1', {}).ok }));
    const ok = skip.ok && skip.past < -1 && skip.ball && nb.check;
    return { ok, skip, nb };
  },

  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 30, others: [{ name: 'Def', d: 24, s: 0 }, { name: 'Two', d: 40, s: 8 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(vampire:|ability:(commit|resolve|end)|time:)/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(0.5);                          // Time Skip Dribble
      o.L.activate(o.p, 'a1', {}); o.run(0.5);                          // Go Back
      o.L.activate(o.p, 'a2', {}); o.run(2.6);                          // Freeze
      o.sim.play.ball.transfer(o.p, o.Def, 'catch', { force: true, anyPhase: true }); o.run(0.1);
      o.p.anime.meter.awaken = 1; o.L.meters.awaken(o.p); o.run(0.2);  // IT WAS ME, BALLER!
      o.L.activate(o.p, 'a2', {}); o.run(1.5);                          // Time Stop
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 10, a, b };
  },
};
void TOAST;
