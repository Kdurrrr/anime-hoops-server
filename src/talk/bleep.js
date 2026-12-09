// Bleeping, TikTok-caption style: the lines are written the way people actually talk at the park, and
// the strong words are shown with a grawlix (f#@k, sh*t) unless the player turns the bleep off (U).
// Mild ones (damn, hell) are never bleeped. Spanish street swears get the same treatment.
// Accents are folded for the pixel font (qué -> que, coño -> cono) after bleeping.
const STRONG = [
  // [pattern, how many letters to keep at the start, at the end]
  [/\b(motherf)(u)(ck)(\w*)/gi, 'mf'],
  [/\bf+u+c+k+\w*/gi, 'f'],
  [/\bsh+i+t+\w*/gi, 's'],
  [/\bbullsh+i+t+\w*/gi, 'bs'],
  [/\bass(hole|holes|es)?\b/gi, 'a'],
  [/\bdumbass\w*/gi, 'da'],
  [/\bco[ñn]o\b/gi, 'c'],
  [/\bcarajo\b/gi, 'c'],
  [/\bmierda\b/gi, 'm'],
  [/\bcomemierda\w*/gi, 'cm'],
  [/\bpinga\b/gi, 'p'],
  [/\bcabr[oó]n\b/gi, 'c'],
  [/\bpendej\w*/gi, 'p'],
];
const GRAWLIX = '#@$%*!&';

function mask(word, seed) {
  const w = [...word];
  if (w.length <= 2) return w[0] + '*';
  // keep the first letter (two for 'sh'), the last letter, and the word's ending (-ing, -s); grawlix the middle
  const lower = word.toLowerCase();
  let keepA = lower.startsWith('sh') || lower.startsWith('bs') ? 2 : 1;
  let end = '';
  for (const suf of ['holes', 'hole', 'ing', 'ers', 'er', 'ed', 'es', 'in', 's']) if (lower.length > suf.length + 2 && lower.endsWith(suf)) { end = word.slice(-suf.length); break; }
  const core = w.slice(0, w.length - end.length);
  const keepZ = core.length > 3 ? 1 : 0;
  let out = core.slice(0, keepA).join('');
  for (let i = keepA; i < core.length - keepZ; i++) out += GRAWLIX[(seed + i * 3) % GRAWLIX.length];
  return out + core.slice(core.length - keepZ).join('') + end;
}

export function bleep(text, on = true) {
  if (!on) return text;
  let s = text, n = 0;
  for (const [re] of STRONG) s = s.replace(re, (m) => mask(m, n++ + m.length));
  return s;
}
// does a line contain anything that would get bleeped?
export function hasStrong(text) { return STRONG.some(([re]) => { re.lastIndex = 0; const r = re.test(text); re.lastIndex = 0; return r; }); }
// fold accents for the pixel font (after bleeping, so the patterns still see ñ)
export function fold(text) { return text.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[¿¡]/g, ''); }
