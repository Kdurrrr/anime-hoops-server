// What two nearby devices hand each other to connect: the WebRTC offer (from the host) or answer (from the guest),
// with what the other side checks before it plays. One line of text: "AH1." + base64url(deflate-raw(JSON)).
// It travels through the rendezvous (/rv, a short code), or by hand: copied and pasted, or as a QR code.
//
//   { v: 1, k: 'o' | 'a', sdp, sp, name?, mode?, kit? }
//     k     'o' the host's offer, 'a' the guest's answer
//     sdp   the complete session description (non-trickle: every ICE candidate is in it)
//     sp    the sim fingerprint (p2p/simprint.js): two builds that would not stay in lockstep refuse each other
//     name  the player's display name; mode the match ('1v1' ...); kit the guest's Style for the host's room
//
// Pure: CompressionStream / DecompressionStream, TextEncoder, btoa / atob (a browser and Node 18+ have them all).

export const PREFIX = 'AH1.';
export const MAX_TEXT = 12000;            // characters of envelope text accepted (the rendezvous caps the same)
const MAX_JSON = 32768;

async function pipeBytes(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
export function b64url(u8) {
  let s = '';
  for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function unb64url(s) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  const u = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
  return u;
}

/** The envelope object -> its text. */
export async function pack(obj) {
  const json = new TextEncoder().encode(JSON.stringify({ v: 1, ...obj }));
  return PREFIX + b64url(await pipeBytes(json, new CompressionStream('deflate-raw')));
}

/** Does this text look like an envelope (cheap: the prefix and the alphabet)? Surrounding spaces are allowed. */
export function looksLikeEnvelope(text) {
  const t = String(text || '').trim();
  return t.length > PREFIX.length + 8 && t.length <= MAX_TEXT && t.startsWith(PREFIX) && /^[A-Za-z0-9_-]+$/.test(t.slice(PREFIX.length));
}

/** Text -> the envelope object, or throws Error('envelope: ...'). `kind` ('o' | 'a') must match when given. */
export async function unpack(text, kind) {
  const t = String(text || '').trim();
  if (!looksLikeEnvelope(t)) throw new Error('envelope: not one');
  let obj;
  try {
    const raw = await pipeBytes(unb64url(t.slice(PREFIX.length)), new DecompressionStream('deflate-raw'));
    if (raw.length > MAX_JSON) throw new Error('too big');
    obj = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(raw));
  } catch (e) { throw new Error('envelope: unreadable'); }
  if (!obj || typeof obj !== 'object' || obj.v !== 1) throw new Error('envelope: version');
  if (obj.k !== 'o' && obj.k !== 'a') throw new Error('envelope: kind');
  if (kind && obj.k !== kind) throw new Error(kind === 'o' ? 'envelope: that is an answer, not a host code' : 'envelope: that is a host code, not an answer');
  if (typeof obj.sdp !== 'string' || !obj.sdp.startsWith('v=0') || obj.sdp.length > MAX_JSON) throw new Error('envelope: sdp');
  if (typeof obj.sp !== 'string' || !/^[0-9a-z]{1,32}$/.test(obj.sp)) throw new Error('envelope: fingerprint');
  return obj;
}
