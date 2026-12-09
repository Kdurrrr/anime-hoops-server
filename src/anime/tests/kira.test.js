// KIRA (request 12 §15; docs/anime/kira.md): the registry (C Written Fate with the ball / Heart Attack without; V
// Death Drive with the ball / Cause of Death without; the Awakening, no ball needed, whose C is New World and whose B is
// Final Judgment, once each; the Zone), the config's evidence tags, the AI hints for every move (and what they want in a
// few set scenes), the HUD icons, the folder's purity, the sounds the presentation plays are defined, the live
// cinematic registered under its cine name, the older Styles-only path (no play layer: Written Fate and Death Drive
// work, the play-only moves refuse cleanly) and a determinism hash.
//   node tools/anime-test.mjs kira
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/kira/index.js';
import { IDS, WRITE, DRIVE, HEART, CAUSE, AWAKEN } from '../styles/kira/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/kira/ai.js';
import { ICONS } from '../styles/kira/icons.js';

const DIR = fileURLToPath(new URL('../styles/kira/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.writtenFate, IDS.heartAttack, IDS.deathDrive, IDS.causeOfDeath, IDS.newWorld, IDS.finalJudgment];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'kira', ball, brain: 'idle' } });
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
    const S = getStyle('kira'), bad = validateStyle('kira') || [], aw = S.awakening;
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const withBall = { ball: {}, anime: {}, vel: { x: 0, y: 0 } }, without = { ball: null, anime: {}, vel: { x: 0, y: 0 } };
    const ok = !bad.length && S.limited === true && S.rarity === 'limited'
      && resolveEntry(S.slots.a1, withBall) === IDS.writtenFate && resolveEntry(S.slots.a1, without) === IDS.heartAttack
      && resolveEntry(S.slots.a2, withBall) === IDS.deathDrive && resolveEntry(S.slots.a2, without) === IDS.causeOfDeath
      && aw.slots.a1 === IDS.newWorld && aw.slots.a3 === IDS.finalJudgment && !aw.requires?.ball
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && ['writtenFate', 'heartAttack', 'deathDrive', 'causeOfDeath'].every((k) => kinds[IDS[k]] === 'base')
      && ['newWorld', 'finalJudgment'].every((k) => kinds[IDS[k]] === 'ultimate' && getAbility(IDS[k]).uses === 1)
      && getAbility(IDS.writtenFate).cooldown === WRITE.cooldown && getAbility(IDS.deathDrive).cooldown === DRIVE.cooldown
      && getAbility(IDS.heartAttack).cooldown === HEART.cooldown && getAbility(IDS.causeOfDeath).cooldown === CAUSE.cooldown
      && getAbility(IDS.newWorld).overlap === true
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('kira').ai === AI && PLAY_ONLY.includes(IDS.heartAttack);
    return { ok, missing };
  },
  // Written Fate with a man in front (never in the open); Death Drive far out with a clear lane (never close in);
  // Heart Attack on an enemy holder; Cause of Death on a standing man; Final Judgment only with the ball
  async aiScenes() {
    const face = await withCourt({ ball: true, at: 34, others: [{ name: 'Def', d: 30, s: 0 }] }, (o) => ({ fate: AI[IDS.writtenFate].want(view(o)), fin: AI[IDS.finalJudgment].want(view(o)) }));
    const open = await withCourt({ ball: true, at: 44 }, (o) => ({ fate: AI[IDS.writtenFate].want(view(o)), drive: AI[IDS.deathDrive].want(view(o)) }));
    const close = await withCourt({ ball: true, at: 10 }, (o) => ({ drive: AI[IDS.deathDrive].want(view(o)) }));
    const def = await withCourt({ at: 20, others: [{ name: 'Car', d: 26, s: 2, ball: true }] }, (o) => ({ heart: AI[IDS.heartAttack].want(view(o)), cause: AI[IDS.causeOfDeath].want(view(o)), fin: AI[IDS.finalJudgment].want(view(o)) }));
    const ok = face.fate > 0.5 && face.fin > 0.5 && open.fate === 0 && open.drive > 0.5 && close.drive === 0 && def.heart > 0.5 && def.cause > 0.5 && def.fin === 0;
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(kira\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(kira\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.kira, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 18 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.kira;
    const ok = !!sc && sc.id === 'kira' && CINE_STYLE[IDS.cine] === 'kira' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },
  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Written Fate drops the man in front through the engine, he keeps the ball; the play-only moves refuse cleanly
  async noPlayLayer() {
    const fate = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', {});
      o.run(1.0);
      return { ok: r.ok, ball: !!o.p.ball, down: !!o.Def.down || !!o.Def.anime?.fallen };
    });
    const off = await withCourt({ play: false, at: 20, others: [{ name: 'Car', d: 26, s: 2, ball: true }] }, (o) => ({ heart: o.L.check(o.p, 'a1', {}), cause: o.L.check(o.p, 'a2', {}) }));
    const ok = fate.ok && fate.ball && fate.down && off.heart.ok === false && off.cause.ok === false;
    return { ok, fate, heart: off.heart.reason ?? off.heart, cause: off.cause.reason ?? off.cause };
  },
  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 34, others: [{ name: 'Def', d: 29, s: 0 }, { name: 'Mate', d: 14, s: 10, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(kira:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(1.0);         // Written Fate
      o.L.activate(o.p, 'a2', {}); o.run(1.0);         // Death Drive
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 6, a, b };
  },
};
