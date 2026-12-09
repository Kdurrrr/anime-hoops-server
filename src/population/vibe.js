// What YOU could know about someone when they walk up - never their ratings. You can see roughly how old
// they are, how tall, how they carry themselves; you know their reputation only if it reaches you (or
// you've met them); you hear about their team only if they're the type to say it. The full truth is in
// the inspector (dev panel).
//   knows: { met, recognized, told }   (the encounter layer fills these in; without it: what's visible)
import { FAMILY_WORD } from './config/personality.js';

export const ft = (h) => { const i = Math.round(h); return `${Math.floor(i / 12)}'${i % 12}"`; };
export function personVibe(person, knows = {}) {
  const id = person.identity, b = person.body, H = person.history, pr = person.prospect, bits = [];
  bits.push(`${id.age}`);
  bits.push(ft(b.heightIn));
  if (id.age >= 45) bits.push('old head'); else if (id.age < 18) bits.push('high schooler');
  const word = FAMILY_WORD[person.personality.family]; if (word) bits.push(word);
  if (person.personality.traits.chatty > 0.75 && person.personality.family !== 'trash') bits.push('talks a lot');
  if (!id.hood) bits.push('not from here');
  // what you'd know: their reputation (recognised / met), or what they tell you
  const known = knows.met || knows.recognized;
  if (known) bits.push(person.class.label + (pr?.school ? ` at ${pr.school}` : H.school && H.college ? ` at ${H.school}` : ''));
  else if (knows.told) {
    if (pr?.team) bits.push(`plays ${pr.team === 'jv' ? 'JV' : 'varsity'} at ${pr.school}`);
    else if (H.college) bits.push(`plays at ${H.school}`);
    else if (H.peakCollege) bits.push(`played at ${H.school}`);
    else if (H.peakPro) bits.push(H.peakPro === 'overseas' ? `played overseas` : 'used to play pro');
  }
  if (person.notable && (knows.recognized || knows.met)) bits.push(person.notable.label);
  return bits.join(', ');
}
// does this person mention their team / past on their own? (chatty, egos and the proud do)
export const tellsYou = (person) => (person.personality.traits.chatty + Math.max(0, person.personality.traits.ego) * 0.6) > 0.7;
