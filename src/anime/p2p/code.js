// The short pairing code of "Play with someone nearby" (docs/anime/PUBLIC.md, "Nearby play"): 6 characters of
// Crockford base32, typed by hand from one screen to another. Crockford's alphabet has no I, L, O or U, so nothing
// looks like anything else; what a person types anyway is read the Crockford way (O -> 0, I and L -> 1), lower case
// is upper case, and spaces and dashes are ignored. 32^6 = about a billion codes for a code that lives 3 minutes.
// Pure: the page (p2p/pair.js) and the Worker (deploy/cloudflare/rv-core.js) both use it.

export const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export const CODE_LEN = 6;

/** A fresh code from 6 random bytes (crypto.getRandomValues, or the `bytes` given: tests). */
export function newCode(bytes) {
  const b = bytes || globalThis.crypto.getRandomValues(new Uint8Array(CODE_LEN));
  let s = '';
  for (let i = 0; i < CODE_LEN; i++) s += ALPHABET[b[i] & 31];
  return s;
}

/** What someone typed -> the code, or '' if it cannot be one (wrong length, a character that is in no reading). */
export function normalizeCode(input) {
  let s = '';
  for (const ch of String(input || '').toUpperCase()) {
    if (ch === ' ' || ch === '-' || ch === '_' || ch === '.') continue;
    const c = ch === 'O' ? '0' : ch === 'I' || ch === 'L' ? '1' : ch;
    if (!ALPHABET.includes(c)) return '';
    s += c;
    if (s.length > CODE_LEN) return '';
  }
  return s.length === CODE_LEN ? s : '';
}

/** One typed key -> the character it adds to a code being typed, or '' (the screen's text field). */
export function codeChar(key) {
  if (typeof key !== 'string' || key.length !== 1) return '';
  const c = key.toUpperCase(), r = c === 'O' ? '0' : c === 'I' || c === 'L' ? '1' : c;
  return ALPHABET.includes(r) ? r : '';
}

/** As shown on screen: "K7M 2QX" (two groups of three, easier to read across a room). */
export const showCode = (code) => (code && code.length === CODE_LEN ? `${code.slice(0, 3)} ${code.slice(3)}` : code || '');
