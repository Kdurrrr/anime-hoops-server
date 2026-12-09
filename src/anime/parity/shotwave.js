// Parity: the made-shot wave (lead; the user's request 2026-12-05: "3 point shots or mid range shots when scored also
// have cool fx ... a wind ghost type thing that knocks enemies back"; drawn as a lightning bolt). An original adaptation (B:Z has none of it):
// every entry is tagged 'adaptation'. The knockback itself reuses the dunk's ragdoll and its tables (parity dunk.knock,
// dunk.falloff, dunk.victimOrder: play/impact.js resolve, play/ragdoll.js). Quality settings never change these (they
// are the sim's; the fx read the event). Format and rules: parity/index.js.
const a = (v, unit, note) => ({ v, unit, ev: 'adaptation', src: 'user request 2026-12-05 (made-shot wave)', note });

export default {
  'shotwave.on':     a(true, 'bool', 'a made mid-range shot or three sends out a wind wave'),
  // which shots: a jump shot or fadeaway (and a Style's shot), never a dunk or a layup, from at least this far
  'shotwave.minDist': a(8, 'ft', 'the close band (shoot.range.close) gets no wave: a wave is for a real jump shot'),
  'shotwave.deepDist': a(26.5, 'ft', 'a three from this far is a deep three: the biggest wave'),
  // per class: the wave from the floor under the rim (the swish) and the gust around the shooter (his aura), each
  // { radius ft, top: the strongest victim tier (dunk.victimOrder) }, and i: the base intensity 0..1
  'shotwave.class': a({
    mid:   { rim: { radius: 8, top: 'medium' },  aura: { radius: 5.5, top: 'light' },  i: 0.3 },
    three: { rim: { radius: 11, top: 'medium' }, aura: { radius: 7, top: 'medium' },   i: 0.55 },
    deep:  { rim: { radius: 13, top: 'heavy' },  aura: { radius: 8.5, top: 'medium' }, i: 0.75 },
  }, 'table', 'mid: a stumble around the rim; three: the paint is blown back and the man in his face goes down; deep: the dunk-sized one'),
  'shotwave.bonus':  a({ fade: 0.08, zone: 0.1, awaken: 0.15, clutch: 0.25 }, 'table', 'added intensity: a fadeaway, the shooter in his Zone, Awakened, a shot at the buzzer'),
  // the buzzer: a make in the last seconds (or after 0:00, in the air) is one class bigger (mid -> three -> deep)
  'shotwave.clutch': a({ window: 2.0, up: 1 }, 'table', 'the same window as the buzzer beater (anim/buzzer.js CFG.window)'),
  // teammates of the shooter: 'none' | 'cosmetic' | 'reduced' | 'full' (the dunk's meaning: dunk.knock.friendly)
  'shotwave.friendly': a({ mode: 'none', mul: 0, maxTier: 'light' }, 'table', 'his own team is never blown back'),
  'shotwave.life':   a(2.5, 's', 'recent(): how long a wave is listed for a client that joins late'),
};
