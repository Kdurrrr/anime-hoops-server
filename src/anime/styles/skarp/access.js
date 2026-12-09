// SKARP's access policy (request 13 s.18 "Access policy"; docs/anime/skarp.md "Who may play it"). Skarp and its Zone
// PapayaVision are a developer / staff kit in the reference: here they are a RESTRICTED Style.
//
//   - Never dealt and never listed: registered hidden (core/style.js listStyles, validLoadout and every picker skip
//     it) and taken out of STYLE_IDS (the list rooms deal from, menus list and the server's loadout check reads) the
//     moment this folder loads. An AI is never handed it by a deal.
//   - A room takes it only when its rules name it: rules.special (net/room.js cleanLoadout). The SERVER writes those
//     rules, never a client: a world room's host enables it with room.create / room.config { special: ['skarp'] },
//     only in a PRIVATE room, under the server's policy (server/config.js SPECIAL_POLICY: 'off' | 'host' | 'admin';
//     SPECIAL_STYLES lists the restricted ids it knows). 'admin' asks for an admin session (the HELLO admin token, the
//     server's own authentication). A public room never takes it; making a room public turns it off.
//   - The room's sim is the authority: a client that sets its own loadout or edits its own copy of the rules changes
//     nothing (the server refuses the loadout; a replica's world only follows the authority's frames).
//   - The single-player page (anime.html?play=1) has no server: it is the local sandbox, where the dev console
//     (anime.setStyle('skarp')) may wear it. Nothing there reaches another player.
// Pure helpers (no state); the tests and docs read them.
export const RESTRICTED = Object.freeze({ styles: Object.freeze(['skarp']), zones: Object.freeze(['skarp.papayaVision']) });
export const POLICIES = Object.freeze(['off', 'host', 'admin']);

// take the restricted ids out of a deal list IN PLACE (styles/index.js's STYLE_IDS: every module sees the pruned list)
export function pullFromDeal(ids) {
  let n = 0;
  for (let i = ids.length - 1; i >= 0; i--) if (RESTRICTED.styles.includes(ids[i])) { ids.splice(i, 1); n++; }
  return n;
}
// does a room's rules let a seat wear this Style? (net/room.js reads rules.special the same way)
export const allowedBy = (rules, styleId) => Array.isArray(rules?.special) && rules.special.includes(styleId);
// may this member turn a restricted Style on in this room? (server/world.mjs specialRefusal is the server's copy)
//   room: { kind, isPublic }, who: { host, admin } -> null (yes) | the reason
export function refusal(policy, room, who) {
  if (!POLICIES.includes(policy) || policy === 'off') return 'restricted Styles are off on this server';
  if (room?.kind !== 'world') return 'only in a world room';
  if (room.isPublic) return 'only in a private room';
  if (policy === 'admin' && !who?.admin) return 'needs an authenticated developer session';
  if (!who?.host && !who?.admin) return 'only the room host';
  return null;
}
