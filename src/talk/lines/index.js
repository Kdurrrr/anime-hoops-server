// The talk library: 13 voices (one file each) and the Miami layer. talk/director.js picks from here;
// tools/talk-doc.mjs writes docs/TALK.md from it.
import trash from './trash.js';
import hothead from './hothead.js';
import joker from './joker.js';
import fair from './fair.js';
import hype from './hype.js';
import stoic from './stoic.js';
import oldhead from './oldhead.js';
import young from './young.js';
import goof from './goof.js';
import tryhard from './tryhard.js';
import shy from './shy.js';
import wildcard from './wildcard.js';
import clueless from './clueless.js';
export { MIAMI, INTERJ } from './miami.js';

import more, { GEST } from './more.js';
import dual from './dual.js';

export const LIB = { trash, hothead, joker, fair, hype, stoic, oldhead, young, goof, tryhard, shy, wildcard, clueless };
// (the second pass: new moments and tones join each voice; the same moment and tone adds its lines)
// (and the one-gesture-many-meanings pass: dual.js)
for (const [fam, byTrig] of [...Object.entries(more), ...Object.entries(dual)]) {
  const V = LIB[fam];
  for (const [trig, tones] of Object.entries(byTrig)) for (const [tone, e] of Object.entries(tones)) {
    const cur = ((V[trig] ||= {})[tone]);
    if (!cur) V[trig][tone] = e;
    else { cur.lines.push(...e.lines); for (const x of e.emoji) if (!cur.emoji.includes(x)) cur.emoji.push(x); for (const x of e.gest) if (!cur.gest.includes(x)) cur.gest.push(x); }
  }
}
for (const [fam, byTrig] of Object.entries(GEST)) for (const [trig, g] of Object.entries(byTrig)) {
  const tones = LIB[fam]?.[trig]; if (!tones) continue;
  for (const e of Object.values(tones)) for (const x of g.split(' ')) if (x && !e.gest.includes(x)) e.gest.push(x);
}

// how big it is: scenarios (a voice x a moment x a tone) and lines
export function libStats(MIAMI = null) {
  let scenarios = 0, lines = 0; const emoji = new Set(), gest = new Set(), perFam = {};
  for (const [f, byTrig] of Object.entries(LIB)) {
    let n = 0;
    for (const tones of Object.values(byTrig)) for (const e of Object.values(tones)) {
      scenarios++; n++; lines += e.lines.length; e.emoji.forEach((x) => emoji.add(x)); e.gest.forEach((x) => gest.add(x));
    }
    perFam[f] = n;
  }
  let miami = 0;
  if (MIAMI) for (const tones of Object.values(MIAMI)) for (const l of Object.values(tones)) { scenarios++; miami += l.length; }
  return { scenarios, lines: lines + miami, miamiLines: miami, perFam, emoji: [...emoji], gestures: [...gest] };
}
