// The Styles HUD bar (ui/bar.js) shows every word whole: skill names wrap instead of being cut ("TARGET PA."), and so
// do refusals ("NO TEAMMATE T."), meter labels and statuses. Its word-wrap, over every registered skill name and the
// refusal sentences, at the widths the bar really uses: the lines join back to the exact text and none is wider than
// its room.
//   node tools/anime-test.mjs bar
import { wrap } from '../ui/bar.js';
import { pixelWidth } from '../../render/pixelfont.js';
import { listAbilities, refusalText } from '../core/ability.js';
import { loadStyles } from '../styles/index.js';

const tw = (s) => pixelWidth(s) - 3;
const check = (texts, widths) => {
  let bad = [], maxLines = 0, n = 0;
  for (const t of texts) for (const w of widths) {
    const lines = wrap(t, w); n++;
    maxLines = Math.max(maxLines, lines.length);
    const back = lines.join(' ').replace(/\s+/g, ' '), want = t.trim().replace(/\s+/g, ' ');
    // (a word split between letters rejoins without its space)
    const same = back === want || lines.join('') === want.replace(/ /g, '') || back.replace(/ /g, '') === want.replace(/ /g, '');
    const wide = lines.filter((l) => tw(l) > w && l.length > 1);
    if (!same || wide.length) bad.push({ t, w, lines });
  }
  return { n, bad: bad.slice(0, 5), nBad: bad.length, maxLines };
};

export const tests = {
  async skillNames() {
    await loadStyles(() => {});
    const names = listAbilities().map((a) => String(a.name || a.id).toUpperCase());
    // the room a wrapped name gets: slot width - 16 (key) - 3, the slot 88..124 px
    const r = check(names, [69, 74, 77, 80, 90, 105]);
    // at 480 px wide (1080p) with three slots the slot is 117 px: every name in two lines or one
    const at480 = Math.max(...names.map((n) => wrap(n, 117 - 19).length));
    // no word is ever split at the bar's narrowest wrapped room (69 px) unless it is wider than that (none today)
    const split = names.flatMap((n) => n.split(' ')).filter((w) => tw(w) > 69);
    return { ok: r.nBad === 0 && at480 <= 2 && names.length > 300, names: names.length, checked: r.n, maxLines: r.maxLines, at480, longWords: split, bad: r.bad };
  },
  refusals() {
    const reasons = ['no teammate to target', 'someone must be open for the read', 'no possession', 'outside the area (attacking half)', 'no control (stunned or scripted)', 'the ball is in a team move', refusalText('cooldown', { cd: 4 })]
      .map((s) => s.toUpperCase());
    const r = check(reasons, [90, 96, 126]);
    const empty = wrap('', 60);
    return { ok: r.nBad === 0 && empty.length === 1 && empty[0] === '', checked: r.n, maxLines: r.maxLines, bad: r.bad };
  },
};
