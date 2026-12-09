// STAR (directive 10 s.7; docs/anime/star.md): the registry (the Style, its contextual slots, the Awakening with its
// cine id and possession rule, the Zone, the frozen ability ids, cooldowns, uses, the shared Star Drive counter, the
// Phantom x Star finisher), the config's evidence tags, the AI hints for every move, the HUD icons, the presentation
// modules' purity (no randomness, no wall clock in the Style folder), and the older Styles-only path: it loads, the
// moves that need the play layer refuse cleanly with nothing spent, Sprint still works.
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeSim } from './harness.js';
import { getStyle, validateStyle, getZone } from '../core/style.js';
import { getAbility, getUseGroup, useGroupOf, resolveEntry } from '../core/ability.js';
import { reactionAvailable } from '../play/reactions.js';
import { AWAKEN_HOLD3 } from '../anim/templates3.js';

const STAR = await import('../styles/star/index.js');
const C = await import('../styles/star/config.js');
const { STAR_REACTION } = await import('../styles/phantom/index.js');
const { AI, COUNTER, PERSONALITY } = await import('../styles/star/ai.js');
const { ICONS } = await import('../styles/star/icons.js');

const DIR = fileURLToPath(new URL('../styles/star/', import.meta.url));
const NO_STOP = { stopAtOver: false };
const IDS = ['star.skyLeap', 'star.superDunk', 'star.sprint', 'star.drive', 'star.meteor', 'star.selfOop', 'star.starDrive', 'star.starPass'];

export const tests = {
  registry() {
    const S = getStyle('star'), bad = validateStyle('star');
    const a1on = resolveEntry(S.slots.a1, { ball: {} }), a1off = resolveEntry(S.slots.a1, { ball: null });
    const a2on = resolveEntry(S.slots.a2, { ball: {} }), a2off = resolveEntry(S.slots.a2, { ball: null });
    const aw = S.awakening, w2on = resolveEntry(aw.slots.a2, { ball: {} }), w2off = resolveEntry(aw.slots.a2, { ball: null });
    const cds = Object.fromEntries(IDS.map((id) => [id, getAbility(id)?.cooldown ?? null]));
    const G = getUseGroup(C.STARDRIVE.group);
    const ok = bad.length === 0 && IDS.every((id) => !!getAbility(id))
      && a1on === 'star.superDunk' && a1off === 'star.skyLeap' && a2on === 'star.drive' && a2off === 'star.sprint'
      && aw.name === 'THE BRIGHTEST STAR' && aw.cine === 'star.brightestStar' && aw.requires?.ball === 'own' && aw.slots.a1 === 'star.meteor' && aw.slots.a3 === 'star.selfOop'
      && w2on === 'star.starDrive' && w2off === 'star.starPass' && AWAKEN_HOLD3['star.brightestStar'] > 0
      && S.zones.length === 1 && S.zones[0] === 'star.animalistic' && !!getZone('star.animalistic')
      && cds['star.skyLeap'] === 65 && cds['star.superDunk'] === 65 && cds['star.sprint'] === 60 && cds['star.drive'] === 60
      && getAbility('star.meteor').uses === 1 && getAbility('star.selfOop').uses === 1
      && !!G && G.uses === 5 && useGroupOf('star.starDrive') === G && G.spend === 'commit' && G.refill === 'awaken'
      && reactionAvailable(STAR_REACTION) === null && STAR_REACTION.partner.ability === 'star.sprint';
    return { ok, bad, slots: { a1on, a1off, a2on, a2off, w2on, w2off }, cds, group: G && { uses: G.uses, abilities: G.abilities }, avail: reactionAvailable(STAR_REACTION) };
  },
  // every number in config.js carries one of the evidence tags (official / observed / community / estimate / unknown /
  // adaptation) on its line
  configTags() {
    const src = readFileSync(DIR + 'config.js', 'utf8').split('\n');
    const TAG = /\/\/.*\b(official|observed|community|estimate|unknown|adaptation)\b/;
    const untagged = [];
    let inTable = false;
    for (const [i, line] of src.entries()) {
      if (/^export const [A-Z]+ = \{/.test(line)) { inTable = true; continue; }
      if (/^\};?/.test(line)) { inTable = false; continue; }
      if (inTable && /^\s+[a-zA-Z]+:\s*(-?[\d.]+|true|false|'[^']*')\s*,/.test(line) && !TAG.test(line)) {
        // (a value whose tag is on the comment line just above it counts as tagged)
        if (!TAG.test(src[i - 1] || '')) untagged.push(`${i + 1}: ${line.trim()}`);
      }
    }
    return { ok: untagged.length === 0, untagged: untagged.slice(0, 12), n: untagged.length };
  },
  aiHints() {
    const need = [...IDS, 'awaken', 'zone', '$wantsBall'];
    const missing = need.filter((k) => !AI[k] || typeof AI[k].want !== 'function' || typeof AI[k].intent !== 'function' || !AI[k].why);
    const ok = missing.length === 0 && typeof COUNTER.threats === 'function' && PERSONALITY && getStyle('star').ai === AI;
    return { ok, missing };
  },
  icons() {
    const bad = [];
    for (const [k, I] of Object.entries(ICONS)) {
      if (I.px.length !== 9 || I.px.some((r) => r.length !== 9)) bad.push(`${k}: size`);
      for (const r of I.px) for (const ch of r) if (ch !== '.' && !I.pal[ch]) bad.push(`${k}: ${ch}`);
    }
    const used = IDS.filter((id) => !getAbility(id).icon);
    return { ok: !bad.length && !used.length, bad, noIcon: used };
  },
  // determinism: no Math.random / Date / performance clock anywhere in the Style's sim files; LF endings everywhere
  purity() {
    const files = readdirSync(DIR).filter((f) => f.endsWith('.js'));
    const hits = [], crlf = [];
    for (const f of files) {
      const s = readFileSync(DIR + f, 'utf8');
      if (s.includes('\r\n')) crlf.push(f);
      const sim = !['fx.js', 'sfx.js', 'cine.js'].includes(f);
      for (const re of [/Math\.random/, /Date\.now|new Date\(/, /performance\.now/]) if (re.test(s.replace(/\/\/.*$/gm, '')) && (sim || re.source.startsWith('Math'))) hits.push(`${f}: ${re.source}`);
    }
    return { ok: !hits.length && !crlf.length && files.length >= 9, files, hits, crlf };
  },
  // the older Styles-only path (no play layer): Star loads and plays; every move that needs the play layer refuses
  // with its reason and spends nothing; Sprint (a speed state on the engine's runSpeed) works
  async stylesOnlyPath() {
    const sim = await makeSim({ seed: 3, mode: 'practice', you: { style: 'star', ball: true, brain: 'idle' } });
    try {
      const p = sim.you, L = sim.layer;
      sim.run(0.2, null, NO_STOP);
      const r1 = L.activate(p, 'a1');                       // Super Dunk (on ball)
      const r2 = L.activate(p, 'a2');                       // Drive (on ball)
      const cd = [L.state(p).slots.a1.cd, L.state(p).slots.a2.cd];
      L.meters.add(p, 'awaken', 1);
      const aw = L.activate(p, 'awaken');
      sim.run(0.1, null, NO_STOP);
      const m = L.activate(p, 'a1');                        // Meteor Strike
      const usesM = L.abilities.usesLeft(p, 'star.meteor');
      const dropped = sim.layer.engine.dropBall?.(p, { vx: 0, vy: 0, vz: 0 }, 'drop');
      sim.run(0.1, null, NO_STOP);
      for (const b of [...sim.balls]) if (!b.heldBy) sim.balls.splice(sim.balls.indexOf(b), 1);
      L.meters.endAwaken(p, 'test');
      const sky = p.ball ? null : L.activate(p, 'a1');      // Sky Leap (off ball)
      const sp = p.ball ? null : L.activate(p, 'a2');       // Sprint (off ball)
      sim.run(0.5, null, NO_STOP);
      const ok = !r1.ok && /play layer/.test(r1.reason) && !r2.ok && /play layer/.test(r2.reason) && cd[0] === 0 && cd[1] === 0
        && aw.ok && !m.ok && usesM === 1 && (!sky || (!sky.ok && /play layer/.test(sky.reason))) && (!sp || sp.ok);
      return { ok, r1: r1.reason, r2: r2.reason, cd, aw: aw.ok || aw.reason, m: m.reason, usesM, dropped: !!dropped?.ok, sky: sky?.reason ?? null, sp: sp ? sp.ok || sp.reason : null };
    } finally { sim.dispose(); }
  },
  // the Sky Leap apex the sim flies is the documented one: G * T^2 / 8 for SKY.airTime, scaled by the athlete's own
  // pp.jump.height modifier only
  apexFormula() {
    const want = (32 * C.SKY.airTime * C.SKY.airTime) / 8;
    const p = { anime: null, play: null };
    const got = STAR.skyApex(p);
    return { ok: Math.abs(got - want) < 1e-9 && Math.abs(want - 7.84) < 1e-9, got, want };
  },
};
