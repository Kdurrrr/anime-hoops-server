// The sim fingerprint of "Play with someone nearby": two pages can only play in lockstep if they run the same simulation,
// and with no game server there is no server build to compare (a downloaded file and the website have different build
// ids for the same game). So each page runs the same short seeded match - every seat the AI, 240 ticks - and hashes
// it: the same sim gives the same fingerprint, whatever the packaging; a different one almost surely does not. The
// pairing refuses two different fingerprints ("different game versions") before anyone plays.
// Computed once a page (about 0.1 s) and kept. It is the `build` both clients send in their hello to the nearby host.
import * as P from '../net/protocol.js';

let cached = null;
export function simprint({ createRoom, STYLE_IDS = [] }) {
  if (cached) return cached;
  let h = P.fnv1a(new TextEncoder().encode(`${P.PROTOCOL_VERSION}|${STYLE_IDS.join(',')}`));
  const room = createRoom({ mode: '1v1', seed: 0x5eed1, difficulty: 'normal', authority: true });
  try {
    for (let i = 0; i < 240; i++) {
      room.apply(room.produce(new Map()));
      if (i % 60 === 59) { const x = room.hash() >>> 0; h = P.fnv1a(new Uint8Array([x & 255, (x >>> 8) & 255, (x >>> 16) & 255, x >>> 24]), h); }
    }
  } finally { try { room.dispose(); } catch { /* (gone) */ } }
  cached = (h >>> 0).toString(36);
  return cached;
}
