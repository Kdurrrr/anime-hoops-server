// The protection / counter matrix (Styles vol IV, anime-34; docs/anime/styles4-core.md §9). Instead of one
// "invulnerable" flag: every special move is an ATTACK of a category, every protection is a WINDOW of a category
// (play.protect.open, as before), and one table says what each attack does against each protection: 'stop' (the
// attack fails), 'punish' (it fails and the attacker pays: a steal into dribble frames), or 'pass' (this attack goes
// through that protection). A Style registers its own attacks and the rows that differ from the defaults; anything
// not in the table falls back to "a window covering one of the attack's categories stops it".
//
//   registerAttack(id, { family, against: [protection categories that can stop it], tier = 0 }) -> off
//   registerGuardRule(attackId, protCat, 'stop' | 'punish' | 'pass') -> off    (protCat may be a window kind too:
//       contracts.js PROT_KIND.DRIBBLE / IFRAME, matched against the window's kind)
//   attackOf(id) ; guardRule(attackId, protCat) ; guardMatrix() -> [{ attack, family, against, rules }]
//   install(play) -> play.guard
//     check(target, attackId, { attacker, at = now, pierce: [cats | kinds] }) -> { out: 'open' | 'refused' | 'punish',
//         window, rule, attack }      (decides nothing: the caller applies it; unknown attack ids are 'open')
//     grant(p, protCat, { dur, from, to, kind, source }) -> window          (play.protect.open, named for readers)
//     immune(p, cause) -> bool                                              (play.protect.immune: statuses)
//   Events: 'guard:check' { who: target, attack, out, by: attacker } (only when refused / punished)
// The categories are strings: the old PROT ones (steal.ordinary, steal.ability, recover.ability, block.ordinary,
// block.ability, intercept.ordinary, intercept.ability, ball.touch, cine) plus vol IV's GUARD_CATS below.
import { PROT, PROT_KIND } from './contracts.js';

export const GUARD_CATS = Object.freeze({
  EVADE: 'evade.auto',            // automatic evasion (Quick Speed's auto dribble, Izure's Last Push)
  DRIBBLE: 'dribble.protected',   // a protected dribble (its own category, separate from the dribble-frames KIND)
  KNOCK: 'knock.ball',            // knocking the ball off a holder without taking it
  BLOCK_ENHANCED: 'block.enhanced',
  PASS_SPATIAL: 'pass.spatial',   // a teleporting / wormhole pass
  SCORE_CINE: 'score.cine',       // a cinematic score in progress
  SUPPRESS: 'suppress',           // ability suppression / disable
  DISPLACE: 'displace',           // knockback, pull, push, swap, forced movement
  TIME: 'time',                   // slow / freeze
  CONTROL: 'control',             // forced actions, control reversal
});

const ATTACKS = new Map(), RULES = new Map();
const rk = (a, c) => `${a}|${c}`;
export function registerAttack(id, spec = {}) {
  const A = { id, family: spec.family || id.split('.')[0], against: [...(spec.against || [id])], tier: spec.tier ?? 0 };
  ATTACKS.set(id, A);
  return () => { if (ATTACKS.get(id) === A) ATTACKS.delete(id); };
}
export function registerGuardRule(attack, protCat, out) {
  if (!['stop', 'punish', 'pass'].includes(out)) throw new Error(`registerGuardRule: '${out}' is not stop | punish | pass`);
  RULES.set(rk(attack, protCat), out);
  return () => { if (RULES.get(rk(attack, protCat)) === out) RULES.delete(rk(attack, protCat)); };
}
export const attackOf = (id) => ATTACKS.get(id) || null;
export const guardRule = (a, c) => RULES.get(rk(a, c)) || null;
export function guardMatrix() {
  return [...ATTACKS.values()].map((A) => ({ attack: A.id, family: A.family, against: [...A.against], tier: A.tier,
    rules: Object.fromEntries([...RULES].filter(([k]) => k.startsWith(A.id + '|')).map(([k, v]) => [k.slice(A.id.length + 1), v])) }));
}

// the defaults: the old categories as attacks, and vol IV's. Request 14 (play/contest.js): a cinematic window
// (PROT.CINE) and a cinematic score in progress (score.cine) stop every ball attack - the steal, block, knock, recover
// and intercept families - not only displace / time / control: PROT.CINE is a real category, decided here
const HARD = [PROT.BALL, PROT.CINE, GUARD_CATS.SCORE_CINE];
registerAttack(PROT.STEAL, { family: 'steal', against: [PROT.STEAL, GUARD_CATS.EVADE, GUARD_CATS.DRIBBLE, ...HARD] });
registerAttack(PROT.STEAL_ABILITY, { family: 'steal', against: [PROT.STEAL_ABILITY, GUARD_CATS.EVADE, GUARD_CATS.DRIBBLE, ...HARD] });
registerAttack(PROT.RECOVER_ABILITY, { family: 'recover', against: [PROT.RECOVER_ABILITY, ...HARD] });
registerAttack(PROT.BLOCK, { family: 'block', against: [PROT.BLOCK, ...HARD] });
registerAttack(PROT.BLOCK_ABILITY, { family: 'block', against: [PROT.BLOCK_ABILITY, ...HARD] });
registerAttack(GUARD_CATS.BLOCK_ENHANCED, { family: 'block', against: [GUARD_CATS.BLOCK_ENHANCED, PROT.BLOCK_ABILITY, ...HARD] });
registerAttack(PROT.INTERCEPT, { family: 'intercept', against: [PROT.INTERCEPT, PROT.CINE] });
registerAttack(PROT.INTERCEPT_ABILITY, { family: 'intercept', against: [PROT.INTERCEPT_ABILITY, PROT.CINE] });
registerAttack(GUARD_CATS.KNOCK, { family: 'knock', against: [GUARD_CATS.KNOCK, GUARD_CATS.EVADE, ...HARD] });
registerAttack(GUARD_CATS.SUPPRESS, { family: 'suppress', against: [GUARD_CATS.SUPPRESS] });
registerAttack(GUARD_CATS.DISPLACE, { family: 'displace', against: [GUARD_CATS.DISPLACE, PROT.CINE] });
registerAttack(GUARD_CATS.TIME, { family: 'time', against: [GUARD_CATS.TIME, PROT.CINE] });
registerAttack(GUARD_CATS.CONTROL, { family: 'control', against: [GUARD_CATS.CONTROL, PROT.CINE] });
// a steal into dribble frames punishes (the engine rule since anime-05); an ordinary steal can't beat an evasion
registerGuardRule(PROT.STEAL, PROT_KIND.DRIBBLE, 'punish');
registerGuardRule(PROT.STEAL_ABILITY, PROT_KIND.DRIBBLE, 'punish');

const covers = (wcat, cat) => wcat === cat || wcat === '*' || (wcat.endsWith('.*') && cat.startsWith(wcat.slice(0, -1)));

export function install(play) {
  const now = () => play.now();
  function check(target, attackId, o = {}) {
    const A = ATTACKS.get(attackId) || null;
    if (!A || !target) return { out: 'open', window: null, rule: null, attack: attackId };
    const t = o.at ?? now(), pierce = o.pierce || [];
    let best = null;
    for (const w of target.play?.prot || []) {
      if (!(t >= w.t0 - 1e-12 && t < w.t1 - 1e-12)) continue;
      if (!A.against.some((c) => covers(w.cat, c))) continue;
      if (pierce.includes(w.cat) || pierce.includes(w.kind)) continue;
      // the table: by the window's category first, then its kind; default stop
      const out = RULES.get(rk(A.id, w.cat)) || RULES.get(rk(A.id, w.kind)) || 'stop';
      if (out === 'pass') continue;
      if (out === 'punish') { best = { out: 'punish', window: w, rule: out }; break; }
      best ||= { out: 'refused', window: w, rule: out };
    }
    if (!best) return { out: 'open', window: null, rule: null, attack: A.id };
    play.emit('guard:check', { who: target, attack: A.id, out: best.out, by: o.attacker || null, cat: best.window.cat });
    return { ...best, attack: A.id };
  }
  return {
    check, GUARD_CATS,
    grant: (p, cat, o = {}) => play.protect.open(p, cat, o),
    immune: (p, cause) => play.protect.immune(p, cause),
    reset() {}, dispose() {},
  };
}
