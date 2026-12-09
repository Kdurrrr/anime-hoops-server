// The anime game's kits (anime-01): what makes a player Blur or Rainmaker. A kit is a set of changes to the
// athlete's CAPABILITIES (p.d, athlete/capabilities.js), applied as one temporary modifier (athlete.js addMod) and
// taken off whole. So a kit changes how the body does things - a quicker first step, a deeper range, a later
// block - never a hidden bonus anywhere else: every system still reads p.d, the one error model still decides a
// shot, and a kitted athlete plays by the same physics as everyone.
//
//   caps   { capKey: { mul } | { add } }   mul scales a capability; add raises a 0..1 skill, clamped at SKILL_MAX
//   combos dribble moves chained per possession before a reset (the dribble count; wired in a later stage)
//   moves / awakening                     names only for now (anime-03 builds the awakening, anime-04 the moves)
//
// Kit names are ours (docs/research/basketball-zero.md Part B): none comes from another game.
import { CAP_LIST } from '../athlete/capabilities.js';

export const SKILL_MAX = 1;             // (a 0..1 skill never goes past what a 99 gives: 1)
export const MOD_ID = 'anime.kit';

export const KITS = [
  {
    id: 'blur', name: 'Blur', role: 'speed guard', col: '#ff3b5c', combos: 4,
    blurb: 'first step, quick hands, chains moves cheap',
    caps: { runSpeed: { mul: 1.08 }, accel: { mul: 1.15 }, cut: { mul: 1.12 }, reactionTime: { mul: 0.85 }, handSpeed: { mul: 1.12 }, handSpeedLive: { mul: 1.1 }, moveControlSpeed: { mul: 1.12 }, comboK: { mul: 0.8 } },
    moves: ['afterimage cross', 'red line'], awakening: { name: 'Red Line', line: 'you saw me leave. you never saw me arrive.' },
  },
  {
    id: 'rainmaker', name: 'Rainmaker', role: 'shooter', col: '#4fc3ff', combos: 2,
    blurb: 'deep range, quick release, steady through contact',
    caps: { 'shotSkill.mid': { add: 0.06 }, 'shotSkill.three': { add: 0.12 }, 'shotSkill.deep': { add: 0.15 }, shotRange: { mul: 1.18 }, shotVmax: { mul: 1.06 }, shotPrep: { mul: 0.85 }, shotComp: { add: 0.1 } },
    moves: ['quick draw', 'meteor three'], awakening: { name: 'Downpour', line: 'look up. it is already falling.' },
  },
  {
    id: 'wrecker', name: 'Wrecking Ball', role: 'dunker', col: '#ff8a2a', combos: 2,
    blurb: 'bounce, power at the rim, hard to move',
    caps: { jumpVel: { mul: 1.1 }, loadTime: { mul: 0.9 }, dunkSkill: { add: 0.15 }, slamSpeed: { mul: 1.15 }, hangGrip: { mul: 1.5 }, stability: { mul: 1.12 }, 'ct.mass': { mul: 1.12 }, 'ct.brace': { mul: 1.1 } },
    moves: ['shoulder drive', 'posterizer'], awakening: { name: 'Demolition', line: 'the rim was never the limit.' },
  },
  {
    id: 'conductor', name: 'Conductor', role: 'playmaker', col: '#ffd34d', combos: 3,
    blurb: 'sees everything, puts it where it needs to be',
    caps: { 'team.passAcc': { add: 0.15 }, 'team.vision': { add: 0.15 }, handSpeed: { mul: 1.05 }, moveControlSpeed: { mul: 1.08 }, 'shotSkill.layup': { add: 0.06 }, 'off.read': { add: 0.1 } },
    moves: ['needle pass', 'no-look lob'], awakening: { name: 'Overture', line: 'everyone plays my song now.' },
  },
  {
    id: 'wall', name: 'Wall', role: 'defender', col: '#8a7dff', combos: 2,
    blurb: 'reads early, hands everywhere, never gets moved',
    caps: { 'def.contain': { add: 0.12 }, 'def.steal': { add: 0.12 }, 'def.block': { add: 0.12 }, 'def.contest': { add: 0.12 }, 'def.lag': { mul: 0.8 }, 'def.swipe': { mul: 1.1 }, 'ct.brace': { mul: 1.12 } },
    moves: ['clamp', 'no fly zone'], awakening: { name: 'Fortress', line: 'nothing gets through. nothing.' },
  },
  {
    id: 'mirror', name: 'Mirror', role: 'trickster', col: '#3ff0b0', combos: 3,
    blurb: 'a little of everything, learns what you do',
    caps: { comboK: { mul: 0.9 }, cut: { mul: 1.05 }, 'def.lag': { mul: 0.9 }, 'shotSkill.mid': { add: 0.05 }, 'off.read': { add: 0.06 } },
    moves: ['echo step', 'copy'], awakening: { name: 'Reflection', line: 'whatever you are, i am that too.' },
  },
];
export const KIT = Object.fromEntries(KITS.map((k) => [k.id, k]));

// put a kit on an athlete (replaces any other): one modifier, its adds clamped against this athlete's own base so
// a 99 shooter isn't pushed past what a skill can be
export function applyKit(p, id) {
  const kit = KIT[id]; if (!kit || !p?.ath) return null;
  const base = p.ath.base, caps = {};
  for (const [k, e] of Object.entries(kit.caps)) {
    if (typeof base[k] !== 'number') continue;
    caps[k] = e.add != null ? { add: Math.max(0, Math.min(e.add, SKILL_MAX - base[k])) } : { mul: e.mul };
  }
  p.ath.addMod({ id: MOD_ID, source: 'anime', caps });
  p.kit = kit;
  return kit;
}
export function clearKit(p) { if (!p?.ath) return; p.ath.removeMod(MOD_ID); p.kit = null; }
// (a profile change recomputes the base: the clamp follows it)
export function refreshKit(p) { if (p?.kit) applyKit(p, p.kit.id); }

// every kit names real capabilities, each change goes the right way for its kind, nothing is a no-op
export function validateKits() {
  const known = new Set(CAP_LIST.map((c) => c.key)), problems = [];
  for (const k of KITS) {
    if (!k.id || !k.name || !/^#[0-9a-f]{6}$/i.test(k.col)) problems.push(`${k.id}: id, name and colour`);
    for (const [cap, e] of Object.entries(k.caps)) {
      if (!known.has(cap)) problems.push(`${k.id}: unknown capability ${cap}`);
      if ((e.mul == null) === (e.add == null)) problems.push(`${k.id}.${cap}: exactly one of mul / add`);
      if (e.mul != null && (e.mul <= 0 || e.mul === 1 || e.mul > 1.6)) problems.push(`${k.id}.${cap}: mul ${e.mul} out of 0..1.6 or 1`);
      if (e.add != null && (e.add <= 0 || e.add > 0.2)) problems.push(`${k.id}.${cap}: add ${e.add} out of 0..0.2`);
    }
  }
  return { ok: !problems.length, problems };
}
