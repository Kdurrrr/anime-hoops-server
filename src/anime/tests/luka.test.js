// LUKA (request 12 §23; docs/anime/luka.md): the registry (C Isolation with its follow-ups Stepback and, across the
// other slot, Magic Drive -> Floater / Magic Sneak Pass; V Luka Illusion whose pass is the Full Pass or the Bounce
// Pass by court half; the Awakening with the ball whose C is Luka Trick, then by motion Angle Stepback / Fake and
// Stepback, once each, and whose B is Luka Vision, once; the Zone), the config's evidence tags, the AI hints for every
// move (and what they want in a few set scenes), the HUD icons, the folder's purity, the sounds the presentation plays
// are defined, the live cinematic registered under its cine name, the older Styles-only path (no play layer:
// Isolation works, the play-only moves refuse cleanly) and a determinism hash.
//   node tools/anime-test.mjs luka
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry, entryIds } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/luka/index.js';
import { trickSlot } from '../styles/luka/index.js';
import { IDS, TOAST, ISO, ILLUS, AWAKEN, TRICK, VISION } from '../styles/luka/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/luka/ai.js';
import { ICONS } from '../styles/luka/icons.js';
import { P } from '../parity/index.js';

const DIR = fileURLToPath(new URL('../styles/luka/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.isolation, IDS.stepback, IDS.magicDrive, IDS.floater, IDS.sneakPass, IDS.illusion, IDS.fullPass, IDS.bouncePass, IDS.trick, IDS.angleStepback, IDS.fakeStepback, IDS.vision];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'luka', ball, brain: 'idle' } });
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
    const S = getStyle('luka'), bad = validateStyle('luka') || [], aw = S.awakening;
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    // the awakened C by state: Trick first; once it is spent, Angle Stepback while moving / Fake and Stepback standing
    const fresh = { ball: {}, anime: {}, vel: { x: 0, y: 0 } };
    const spent = (ids) => ({ get: (k) => (ids.some((id) => k.includes(id)) ? { uses: 0 } : null) });
    const standing = { ball: {}, vel: { x: 0, y: 0 }, anime: { abil: spent([IDS.trick]) } };
    const moving = { ball: {}, vel: { x: 12, y: 0 }, anime: { abil: spent([IDS.trick]) } };
    const ok = !bad.length && S.limited === true
      && S.slots.a1 === IDS.isolation && S.slots.a2 === IDS.illusion
      && resolveEntry(aw.slots.a1, fresh) === IDS.trick && trickSlot(standing) === IDS.fakeStepback && trickSlot(moving) === IDS.angleStepback
      && entryIds(aw.slots.a1).length === 3 && aw.slots.a3 === IDS.vision && aw.requires?.ball === 'own'
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && kinds[IDS.isolation] === 'base' && kinds[IDS.illusion] === 'base'
      && ['stepback', 'magicDrive', 'floater', 'sneakPass', 'fullPass', 'bouncePass'].every((k) => kinds[IDS[k]] === 'followup')
      && ['trick', 'angleStepback', 'fakeStepback', 'vision'].every((k) => kinds[IDS[k]] === 'ultimate' && getAbility(IDS[k]).uses === 1)
      && getAbility(IDS.isolation).cooldown === ISO.cooldown && getAbility(IDS.illusion).cooldown === ILLUS.cooldown
      && getAbility(IDS.isolation).followups?.ok === IDS.stepback && getAbility(IDS.illusion).overlap === true
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds, aw: { hold: aw.hold, cine: aw.cine } };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('luka').ai === AI && PLAY_ONLY.includes(IDS.illusion);
    return { ok, missing };
  },
  // Isolation with a defender in front (never in the open); the Stepback only when it lands in range; Vision on an
  // enemy holder in reach (never with nobody holding); the Awakening only with the ball
  async aiScenes() {
    const three = P('shoot.range.three');
    const face = await withCourt({ ball: true, at: three - 2, others: [{ name: 'Def', d: three - 7, s: 0 }] }, (o) => ({ iso: AI[IDS.isolation].want(view(o)), aw: AI.awaken.want(view(o)) }));
    const open = await withCourt({ ball: true, at: three - 6 }, (o) => ({ iso: AI[IDS.isolation].want(view(o)), step: AI[IDS.stepback].want(view(o)) }));
    const deep = await withCourt({ ball: true, at: three + 10 }, (o) => ({ step: AI[IDS.stepback].want(view(o)) }));
    const def = await withCourt({ at: 20, others: [{ name: 'Car', d: 26, s: 2, ball: true }] }, (o) => ({ vision: AI[IDS.vision].want(view(o)), aw: AI.awaken.want(view(o)), trick: AI[IDS.trick].want(view(o)) }));
    const none = await withCourt({ at: 20, others: [{ name: 'Def', d: 26, s: 2 }] }, (o) => ({ vision: AI[IDS.vision].want(view(o)) }));
    const ok = face.iso > 0.5 && face.aw > 0 && open.iso === 0 && open.step > 0.5 && deep.step === 0 && def.vision > 0.5 && def.aw === 0 && def.trick > 0.5 && none.vision === 0;
    return { ok, face, open, deep, def, none };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(luka\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(luka\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.luka, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 18 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.luka;
    const ok = !!sc && sc.id === 'luka' && CINE_STYLE[IDS.cine] === 'luka' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },
  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // Isolation moves through the engine and drops the man in front; the play-only moves refuse cleanly
  async noPlayLayer() {
    const iso = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 25, s: 0 }] }, (o) => {
      const r = o.L.activate(o.p, 'a1', {});
      o.run(1.4);
      return { ok: r.ok, ball: !!o.p.ball, down: !!o.Def.down || !!o.Def.anime?.fallen };
    });
    const il = await withCourt({ play: false, ball: true, at: 30 }, (o) => ({ check: o.L.check(o.p, 'a2', {}) }));
    const ok = iso.ok && iso.ball && iso.down && il.check.ok === false;
    return { ok, iso, il: il.check.reason ?? il.check };
  },
  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 34, others: [{ name: 'Def', d: 29, s: 0 }, { name: 'Mate', d: 14, s: 10, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(luka:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a1', {}); o.run(1.4);         // Isolation
      o.L.activate(o.p, 'a2', {}); o.run(1.2);         // Magic Drive (the follow-up in the other slot)
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 8, a, b };
  },
};
void TOAST; void TRICK; void VISION;
