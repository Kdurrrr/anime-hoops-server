// What an anime athlete looks like (directive 11, W4; docs/anime/zones.md "Appearance"). Presentation only: a look is
// never sim state (it is not in the tick frames or the room hash).
//
// Three layers, kept apart on the athlete (p.dress) and put together into p.look:
//   body     skin, hair, eyes, head: seeded (looks.js lookFor, undressed), the seed from the player's name
//   outfit   their own clothes: the Closet's format ({ wear, socks, number }, src/wardrobe/closet.js), worn through
//            src/wardrobe/dress.js applyOutfit exactly as the street game puts it on you
//   jersey   a match-only override { col, trim, number, shorts? }: top and bottom become the team kit and the number
//            (no outer layer, no hood); hair, skin, shoes, socks, hats, glasses, ears, neck, arms, legs and bags stay.
//            It is a layer: the outfit underneath is never changed, and taking it off gives back the very same look.
// An athlete with no outfit (the AI, a human who never opened the Closet when no default is wanted) wears today's kit
// uniform (modes/team.js teamUniform's fields) in the jersey colour.
//
//   dressAthlete(p, { outfit, bodySeed, jersey: null | { col, trim, number } }) -> p.look   (sets p.dress)
//   setJersey(p, jersey | null) -> p.look                    the override on / off (p must have been dressed here)
//   lookFrom({ body, outfit, jersey }) -> look               the pure composition
//   bodyLook(seed) -> body look;  jerseyOutfit(outfit, jersey) -> outfit with the kit on;  kitLook(body, jersey)
//   usualOutfit(body, profile) -> the outfit the street game gives you before you pick one (wardrobe dressYou, playing)
//   teamAccent(p, cols) -> { col, ring, nameplate }          the team colour for a ground ring / nameplate accent when
//                                                            jerseys are off (play/view/readability.js already rings
//                                                            every athlete in its team colour on the play layer)
import { applyOutfit, dressYou, playingLook } from '../../wardrobe/dress.js';
import { ITEMS } from '../../wardrobe/catalog.js';
import { outfitOf } from '../../wardrobe/closet.js';
import { lookFor } from '../../looks.js';
import { BASE_LOOK } from '../../stats.js';
import { mixHex } from '../../ui/pixkit.js';
import { validOutfit } from './outfit.js';

export const seedOf = (s) => [...String(s)].reduce((h, c) => (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0, 11);
// the body (the same call modes/team.js teamUniform makes, so a name gives the body it always had)
export function bodyLook(bodySeed = 'you') {
  const seed = typeof bodySeed === 'number' ? bodySeed >>> 0 : seedOf(bodySeed);
  const body = lookFor({ seed, identity: { age: 21, sex: 'm' } }, 'player', false) || {};
  return { ...BASE_LOOK, ...body, mannequin: false };
}
// the kit uniform on a body (teamUniform's fields): what AI and anyone without an outfit wear
export function kitLook(body, { col = '#9aa0c8', trim = '#ffffff', number = null, shorts = null } = {}) {
  const look = { ...body, jersey: col, trim, shorts: shorts || mixHex(col, '#000000', 0.45), socks: '#f2f0f6', shoes: '#1a1824', shoeAccent: col, number };
  delete look.wear; delete look.outfit; delete look.fit;
  return look;
}
// the team kit over an outfit: a mesh jersey and mesh shorts in the team colours, the number; no outer layer, no hood
export function jerseyOutfit(outfit, { col = '#9aa0c8', trim = '#ffffff', number = null, shorts = null } = {}) {
  const W = { ...outfit.wear };
  delete W.outer;
  if (W.head && ITEMS[W.head.id]?.needsHood) delete W.head;
  W.top = { id: 'jersey', c: [col, trim], v: {} };
  W.bottom = { id: 'meshShorts', c: [shorts || mixHex(col, '#000000', 0.45), trim], v: {} };
  return { ...outfit, wear: W, number: number ?? outfit.number ?? null };
}
export function lookFrom({ body, outfit = null, jersey = null }) {
  if (outfit) return applyOutfit(body, { fit: 'yours', ...(jersey ? jerseyOutfit(outfit, jersey) : outfit) });
  return kitLook(body, jersey || {});
}
export function dressAthlete(p, { outfit = null, bodySeed = null, jersey = null } = {}) {
  const seed = bodySeed ?? p.name ?? 'you';
  const o = outfit ? validOutfit(outfit) : null;
  p.dress = { bodySeed: seed, body: bodyLook(seed), outfit: o, jersey: jersey ? { ...jersey } : null };
  p.look = lookFrom(p.dress);
  return p.look;
}
export function setJersey(p, jersey = null) {
  if (!p?.dress) return null;
  p.dress.jersey = jersey ? { ...jersey } : null;
  p.look = lookFrom(p.dress);
  return p.look;
}
// the street game's default "you" before the Closet was ever used (src/main.js youLook without a saved outfit), as an
// outfit: a hooper fit, ready to play
export function usualOutfit(body, profile = {}, ctx = { map: 'beach' }) {
  return outfitOf(playingLook(dressYou(body, profile, ctx)));
}
export function teamAccent(p, cols = []) {
  const t = p?.playTeam?.team ?? p?.animeTeam ?? p?.teamIdx ?? null;
  const col = p?.dress?.jersey?.col ?? (t != null ? cols[t] ?? null : null);
  return { col, ring: !!col, nameplate: !!col, jersey: !!p?.dress?.jersey };
}
