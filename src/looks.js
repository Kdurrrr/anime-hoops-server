// Random but coherent outfits/bodies for the people in the park.
// What they wear comes from the wardrobe (src/wardrobe, docs/WARDROBE.md): the look built here is the body
// (skin, hair, eyes, head size), and dressPerson / dressPasser put an outfit on it that fits who they are,
// the place, the hour and the weather.
import { dressPerson, dressPasser } from './wardrobe/dress.js';
import { FOREST } from './config.js';
import { sky } from './sky.js';
import { weather } from './weather.js';
const pick = (a) => a[Math.floor(Math.random() * a.length)];

// the dev panel's switch: you and the athletes as the grey mannequin again (animation work); people stay dressed
export const dressing = { mannequin: false };
// what the day is like, for what people put on (src/wardrobe/fits.js reads it)
export const wearCtx = (extra = {}) => ({ map: FOREST ? 'forest' : 'beach', hour: sky.hour, raining: weather.rain > 0.35, day: sky.day ?? 0, ...extra });
const SKIN = ['#f6d2b5', '#eab896', '#d39a72', '#b77c55', '#8f5a3a', '#6a4028', '#ffdcc2'];
const HAIR = ['#1d1714', '#2b2a4a', '#4a2f22', '#7a4a2a', '#c99a4a', '#e8c25a', '#f4efe6', '#ff6f9a', '#36b5ad', '#7a2f2f', '#9a9aa2'];
const TOPS = ['#ff6f9a', '#36b5ad', '#ffc65a', '#fff6e8', '#5a4a8e', '#ff9a4d', '#2f6fd6', '#7fd36c', '#e8e4dc', '#1f2030', '#ff4f5a', '#9fd4ff'];
const BOTTOMS = ['#2858b8', '#3a3550', '#e8e4dc', '#7a6a4a', '#1f2030', '#5a8a6a', '#c9a77a', '#ff9a4d'];
const SHOES = ['#f5f3ee', '#1f2030', '#ff6f9a', '#36b5ad', '#ffc65a', '#c9a77a'];

export function randomLook(kind) {
  const femme = Math.random() < 0.5;
  const style = femme ? pick(['long', 'ponytail', 'bun', 'long', 'short', 'afro', 'cap']) : pick(['short', 'buzz', 'spiky', 'afro', 'cap', 'short', 'long']);
  const beach = kind === 'beachgoer';
  const sporty = kind === 'jogger' || kind === 'exerciser';
  const top = beach ? pick(femme ? ['bikini', 'tank'] : ['none', 'tank', 'tee']) : sporty ? pick(['tank', 'tee']) : pick(['tee', 'tee', 'tank', 'shirt', 'hoodie']);
  const base = {
    skin: pick(SKIN), hair: pick(HAIR), hairStyle: style, eyes: pick(['#2a3f8f', '#3a2a1a', '#2f7a4a', '#5a3a8a', '#1d1714']),
    headband: sporty && Math.random() < 0.4 ? pick(['#ff5a7a', '#36b5ad', '#ffffff']) : null,
    top, jersey: pick(TOPS), trim: pick(['#ffffff', '#1f2030', '#ffc65a']),
    bottom: beach ? 'shorts' : pick(['shorts', 'shorts', 'pants', femme ? 'skirt' : 'pants']),
    shorts: pick(BOTTOMS), shoes: beach ? null : pick(SHOES), shoeAccent: pick(SHOES), socks: '#ffffff',
    hat: style === 'cap' ? pick(TOPS) : Math.random() < 0.08 ? 'bucket' : null,
    glasses: Math.random() < (beach ? 0.5 : 0.22), headphones: kind === 'jogger' ? Math.random() < 0.8 : Math.random() < 0.08,
    number: null, chibi: 0.74 + Math.random() * 0.1, mannequin: false,
  };
  // (the outfit's seed comes from the look's own last draw, so the park's random stream takes no extra draws)
  return dressPasser(base, kind, wearCtx(), Math.floor((base.chibi - 0.74) * 1e10) >>> 0, { sex: femme ? 'f' : 'm' });
}

// A random person's body and abilities (provisional ranges). Every measurement varies on its own:
// tall isn't automatically slow, heavy isn't automatically weak; it all goes through the same rig.
export function randomBody() {
  const r = (a, b) => a + Math.random() * (b - a);
  const g = () => (Math.random() + Math.random() + Math.random() - 1.5) / 1.5;      // ~normal-ish, -1..1
  const heightIn = Math.round(Math.max(58, Math.min(80, 67 + g() * 6)));
  const bmi = Math.max(18.5, Math.min(34, 24 + g() * 5));
  return {
    heightIn, weightLb: Math.round((bmi * heightIn * heightIn) / 703),
    wingspanIn: +(heightIn * r(0.96, 1.08)).toFixed(1), legRatio: +r(0.49, 0.545).toFixed(3),
    shoulderWidthIn: +(heightIn * r(0.235, 0.28)).toFixed(1), hipWidthIn: +(heightIn * r(0.14, 0.165)).toFixed(1),
    handSpanIn: +(heightIn * r(0.108, 0.125)).toFixed(1),
    dominantHand: Math.random() < 0.11 ? 'L' : 'R',
    speed: r(30, 70), accel: r(35, 65), agility: r(35, 70), balance: r(40, 75), coordination: r(35, 70),
    strength: r(30, 70), reactionMs: Math.round(r(180, 320)), ballHandle: 20, vertical: 30,
  };
}

export const ARCHETYPES = [
  // kind, weight by time of day [night, morning, day, evening], walking speed range
  { kind: 'walker', w: [2, 3, 4, 4], speed: [3.6, 5] },
  { kind: 'jogger', w: [0.4, 4, 1.5, 3], speed: [8.5, 11] },
  { kind: 'dogwalker', w: [0.6, 3, 1.5, 3], speed: [3.4, 4.6] },
  { kind: 'cyclist', w: [0.4, 1.5, 2, 1.5], speed: [12, 16] },
  { kind: 'skater', w: [0.3, 0.6, 1.5, 1.5], speed: [10, 13] },
  { kind: 'friends', w: [1.5, 1, 3, 3], speed: [3.3, 4.4] },
  { kind: 'sitter', w: [1, 1.5, 2, 2], speed: [3.4, 4.6] },
  { kind: 'photographer', w: [0, 0.6, 1.2, 1.6], speed: [3.4, 4.4] },
  { kind: 'exerciser', w: [0, 2.5, 1, 1.5], speed: [4, 5.5] },
  { kind: 'beachgoer', w: [0, 0.6, 3, 1], speed: [3.6, 4.8] },
  { kind: 'foodie', w: [0.5, 1, 2.5, 2], speed: [3.6, 4.8] },
];

export function pickArchetype(hour, raining) {
  const slot = hour < 5.5 || hour > 21.5 ? 0 : hour < 10 ? 1 : hour < 17 ? 2 : 3;
  const list = ARCHETYPES.map((a) => ({ a, w: a.w[slot] * (raining && ['beachgoer', 'photographer', 'sitter', 'skater'].includes(a.kind) ? 0.1 : 1) }));
  let r = Math.random() * list.reduce((s, x) => s + x.w, 0);
  for (const x of list) { r -= x.w; if (r <= 0) return x.a; }
  return ARCHETYPES[0];
}

// A generated person's look (src/population): seeded, so the same regular shows up in the same kind of
// clothes, and coherent with who they are - hoop clothes for people who came to play (shorts, a tank or a
// tee, sneakers), gray hair on the old heads, a camera on a creator's crew, small bodies for the kids.
// (never Math.random: the park's own random stream stays untouched)
// ctx: their visit's details for the wardrobe ({ intent }), on top of the place, hour and weather; false: the
// body only, undressed (a base for dressYou)
export function lookFor(person, role = 'player', ctx = {}) {
  let s = ((person.seed ?? 1) * 2654435761 + 977) >>> 0;
  const R = () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pk = (a) => a[Math.floor(R() * a.length)];
  const id = person.identity || {}, age = id.age ?? 25, femme = id.sex === 'f';
  const old = age >= 50, kid = age < 14, plays = role === 'player';
  const style = old ? pk(['buzz', 'short', 'cap', 'short']) : femme ? pk(['ponytail', 'bun', 'long', 'short', 'afro', 'ponytail']) : pk(['short', 'buzz', 'spiky', 'afro', 'cap', 'short', 'long']);
  const top = plays ? pk(['tank', 'tee', 'tank', 'tee', 'hoodie']) : pk(['tee', 'tee', 'tank', 'shirt', 'hoodie']);
  const base = {
    skin: pk(SKIN), hair: old ? pk(['#9a9aa2', '#f4efe6', '#4a2f22']) : pk(HAIR.slice(0, 7)), hairStyle: style, eyes: pk(['#2a3f8f', '#3a2a1a', '#2f7a4a', '#5a3a8a', '#1d1714']),
    headband: plays && R() < 0.15 ? pk(['#ff5a7a', '#36b5ad', '#ffffff', '#1f2030']) : null,
    top, jersey: pk(TOPS), trim: pk(['#ffffff', '#1f2030', '#ffc65a']),
    bottom: plays || kid ? 'shorts' : pk(['shorts', 'pants']),
    shorts: pk(BOTTOMS), shoes: pk(SHOES), shoeAccent: pk(SHOES), socks: '#ffffff',
    hat: style === 'cap' ? pk(TOPS) : null,
    glasses: R() < (old ? 0.3 : 0.08), headphones: R() < 0.06,
    number: plays && R() < 0.25 ? 1 + Math.floor(R() * 34) : null, chibi: kid ? 0.86 : 0.74 + R() * 0.1, mannequin: false,
    item: role === 'crew' ? 'camera' : role === 'fan' && R() < 0.6 ? 'phone' : null,
  };
  return ctx === false ? base : dressPerson(base, person, role, wearCtx(ctx));
}
// a generated person's body for the walking rig (the same measurements as their athlete profile)
export function bodyFor(person) {
  const A = person.profile?.attrs;
  if (!A) return { heightIn: Math.round(person.body?.heightIn ?? ((person.identity?.age ?? 30) < 14 ? 54 : 68)), weightLb: 80, wingspanIn: Math.round(person.body?.heightIn ?? 54), legRatio: 0.5, dominantHand: 'R', speed: 50, accel: 50, agility: 55, balance: 55, coordination: 50, strength: 30, reactionMs: 240, ballHandle: 20, vertical: 30 };
  return { ...A };
}
