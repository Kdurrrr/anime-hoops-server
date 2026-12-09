// Your default player for real play: a solid local hooper - a varsity starter / competitive local on the
// population's scale (config/anchors.js `you`: ~21% open threes, ~34% from 15 ft, ~86% open layups).
// Same body as before (the gray 6'6" mannequin the controls were tuned on); the skills sit where most
// of the park is beatable, prospects and college players are a real fight and an NBA player is a
// different world. The tests keep the all-60 'baseline' (it is the calibration reference).
//   node tools/make-you.mjs   writes athletes/you.json from this
import { SCHEMA } from '../athlete/schema.js';
import { centresOf } from './anchors.js';
import { DOMAIN_OF, OWN_DOMAIN, JUMP } from './config/skills.js';

export function makeYouProfile() {
  const C = centresOf('you'), A = {}, ath = 54;
  for (const [id, d] of Object.entries(SCHEMA)) {
    if (d.kind !== 'rating') continue;
    const dom = OWN_DOMAIN[id] || DOMAIN_OF[d.group] || 'skill';
    let v = dom === 'ath' ? (JUMP.ids.includes(id) ? JUMP.k * ath + JUMP.b + 8 : ath) : dom === 'three' ? C.three : dom === 'mid' ? C.mid : dom === 'shoot' ? C.shoot : dom === 'close' ? C.close : dom === 'finish' ? C.finish
      : dom === 'dunk' ? C.finish * 0.5 + 22 : dom === 'iq' ? 46 : dom === 'composure' ? 52 : dom === 'motor' ? 56 : C.skill;
    if (id === 'weakHand' || id === 'finishWeak') v -= 10;
    if (id === 'stamina') v = 58;
    A[id] = Math.round(v);
  }
  A.reactionMs = 226;
  return { id: 'you', name: 'You', notes: 'your default player: a solid local hooper (varsity starter / competitive local level) - src/population/you.js', attrs: A };
}
