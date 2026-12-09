// DEALER (request 12 §20; docs/anime/dealer.md): the registry (slots by ball, False Deal's two follow-ups, the
// awakened moves, the Zone), the AI hints for every move (and what they want in a few set scenes), the HUD icons, the
// folder's purity, the sounds the presentation plays are defined, the live cinematic registered under its cine name,
// the older Styles-only path (no play layer: False Deal works, the play-only moves refuse cleanly) and a determinism
// hash.
//   node tools/anime-test.mjs dealer
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, resolveEntry } from '../core/ability.js';
import { SCRIPTS, CINE_STYLE } from '../live/scripts/index.js';
import '../styles/dealer/index.js';
import { IDS, FALSE, HIGH, NOLOOK, DECK, BLINK, AWAKEN } from '../styles/dealer/config.js';
import { AI, COUNTER, PERSONALITY, PLAY_ONLY } from '../styles/dealer/ai.js';
import { ICONS } from '../styles/dealer/icons.js';

const DIR = fileURLToPath(new URL('../styles/dealer/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const MOVES = [IDS.falseDeal, IDS.highStakes, IDS.noLookDeal, IDS.deckBreak, IDS.blinkDeal, IDS.finalCut, IDS.cardFlick];
const place = (sim, p, x, y, face = 0) => { sim.layer.engine.blink(p, x, y, { anywhere: true, stop: true, face }); p.vel.x = p.vel.y = 0; p.facing = p.bodyFacing = face; };

async function withCourt({ seed = 5, play = true, ball = false, at = 30, others = [] } = {}, fn) {
  const sim = await makeSim({ seed, mode: 'practice', play, you: { style: 'dealer', ball, brain: 'idle' } });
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
    const S = getStyle('dealer'), bad = validateStyle('dealer') || [], aw = S.awakening;
    const kinds = Object.fromEntries(MOVES.map((id) => [id, getAbility(id)?.kind]));
    const withBall = { ball: {}, anime: {}, vel: { x: 0, y: 0 } }, without = { ball: null, anime: {}, vel: { x: 0, y: 0 } };
    const ok = !bad.length && S.limited === true && S.rarity === 'limited'
      && resolveEntry(S.slots.a1, withBall) === IDS.falseDeal && resolveEntry(S.slots.a1, without) === null
      && resolveEntry(S.slots.a2, withBall) === IDS.deckBreak && resolveEntry(S.slots.a2, without) === IDS.blinkDeal
      && aw.slots.a1 === IDS.finalCut && aw.slots.a3 === IDS.cardFlick && aw.requires?.ball === 'own'
      && aw.id === IDS.awaken && aw.name === AWAKEN.name && aw.hold === AWAKEN.hold && aw.cine === IDS.cine
      && ['falseDeal', 'deckBreak', 'blinkDeal'].every((k) => kinds[IDS[k]] === 'base')
      && kinds[IDS.highStakes] === 'followup' && kinds[IDS.noLookDeal] === 'followup' && getAbility(IDS.falseDeal).followups?.ok === IDS.highStakes
      && kinds[IDS.finalCut] === 'ultimate' && getAbility(IDS.finalCut).uses === 1 && kinds[IDS.cardFlick] === 'ultimate' && getAbility(IDS.cardFlick).uses === 1
      && getAbility(IDS.falseDeal).cooldown === FALSE.cooldown && getAbility(IDS.highStakes).cooldown === HIGH.cooldown && getAbility(IDS.noLookDeal).cooldown === NOLOOK.cooldown
      && getAbility(IDS.deckBreak).cooldown === DECK.cooldown && getAbility(IDS.blinkDeal).cooldown === BLINK.cooldown
      && S.zones[0] === IDS.zone && !!getZone(IDS.zone) && MOVES.every((id) => getAbility(id).desc && getAbility(id).copy);
    return { ok, bad, kinds };
  },
  aiHints() {
    const need = [...MOVES, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && !!PERSONALITY && getStyle('dealer').ai === AI && PLAY_ONLY.includes(IDS.finalCut);
    return { ok, missing };
  },
  // High Stakes with room at the arc (never with a man in his face: the long windup); No-Look Deal wants more under
  // pressure; Deck Break with a man close; Blink Deal on a holder in reach; Final Cut at the arc with a defender in front
  async aiScenes() {
    const open = await withCourt({ ball: true, at: 25, others: [{ name: 'Mate', d: 14, s: 12, team: 0 }] }, (o) => ({ high: AI[IDS.highStakes].want(view(o)), nolook: AI[IDS.noLookDeal].want(view(o)), cut: AI[IDS.finalCut].want(view(o)) }));
    const tight = await withCourt({ ball: true, at: 25, others: [{ name: 'Def', d: 21, s: 1 }, { name: 'Mate', d: 14, s: 12, team: 0 }] }, (o) => ({ high: AI[IDS.highStakes].want(view(o)), nolook: AI[IDS.noLookDeal].want(view(o)), deck: AI[IDS.deckBreak].want(view(o)), cut: AI[IDS.finalCut].want(view(o)) }));
    const def = await withCourt({ at: 20, others: [{ name: 'Car', d: 28, s: 2, ball: true }] }, (o) => ({ blink: AI[IDS.blinkDeal].want(view(o)) }));
    const ok = open.high > 0.5 && tight.high < 0.2 && tight.nolook > open.nolook && tight.deck > 0.4 && def.blink > 0.4 && open.cut === 0 && tight.cut > 0.5;
    return { ok, open, tight, def };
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
    const defined = new Set([...sfs.matchAll(/defineSfx\('(dealer\.[a-zA-Z]+)'/g)].map((m) => m[1]));
    const played = new Set();
    for (const f of ['fx.js', 'cine.js']) for (const m of readFileSync(DIR + f, 'utf8').matchAll(/sfx\('(dealer\.[a-zA-Z]+)'/g)) played.add(m[1]);
    const noSound = [...played].filter((n) => !defined.has(n));
    const sc = SCRIPTS.dealer, cues = (sc?.cues || []).filter((c) => c.sfx).map((c) => c.sfx);
    const noLive = cues.filter((n) => !sc.sounds?.[n]);
    return { ok: played.size >= 15 && !noSound.length && !noLive.length, played: played.size, noSound, noLive };
  },
  liveScript() {
    const sc = SCRIPTS.dealer;
    const ok = !!sc && sc.id === 'dealer' && CINE_STYLE[IDS.cine] === 'dealer' && Math.abs(sc.dur - AWAKEN.hold) < 1e-9 && sc.title && Array.isArray(sc.fx) && sc.fx.length > 0;
    return { ok, id: sc?.id, name: sc?.name, dur: sc?.dur, cine: CINE_STYLE[IDS.cine] };
  },
  // ---------------------------------------------------------------- the older Styles-only path (no play layer)
  // False Deal pulls him back through the engine and he keeps the ball; the play-only moves refuse
  async noPlayLayer() {
    const fd = await withCourt({ play: false, ball: true, at: 30, others: [{ name: 'Def', d: 26, s: 0 }] }, (o) => {
      const x0 = o.p.pos.x, y0 = o.p.pos.y, r = o.L.activate(o.p, 'a1', {});
      o.run(0.8);
      return { ok: r.ok, ball: !!o.p.ball, moved: +Math.hypot(o.p.pos.x - x0, o.p.pos.y - y0).toFixed(2) };
    });
    const blink = await withCourt({ play: false, at: 20, others: [{ name: 'Car', d: 26, s: 0, ball: true }] }, (o) => o.L.check(o.p, 'a2', {}));
    const ok = fd.ok && fd.ball && fd.moved > 2 && blink.ok === false;
    return { ok, fd, blink: blink.reason ?? blink };
  },
  // ---------------------------------------------------------------- determinism: the same seed twice -> the same hash
  async determinism() {
    const once = () => withCourt({ seed: 31, ball: true, at: 30, others: [{ name: 'Def', d: 26, s: 1 }, { name: 'Mate', d: 14, s: 10, team: 0 }] }, (o) => {
      const log = [];
      o.L.bus.on('*', (e) => { const ty = e.type; if (typeof ty === 'string' && /^(dealer:|ability:(commit|resolve|end))/.test(ty)) log.push(`${ty}:${e.stage || ''}`); });
      const h = () => o.sim.world.athletes.map((a) => `${a.name}:${a.pos.x.toFixed(4)},${a.pos.y.toFixed(4)},${a.ball ? 1 : 0}`).join('|');
      o.L.activate(o.p, 'a2', {}); o.run(1.4);          // Deck Break
      o.L.activate(o.p, 'a1', {}); o.run(0.8);          // False Deal
      o.L.activate(o.p, 'a2', {}); o.run(0.8);          // No-Look Deal
      const s = `${h()}#${log.join(',')}`;
      let x = 2166136261; for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619) >>> 0; }
      return { hash: x.toString(16), n: log.length };
    });
    const a = await once(), b = await once();
    return { ok: a.hash === b.hash && a.n > 6, a, b };
  },
};
