// A compact way to write the talk library. Each family file is
//   S({ 'trigger': [emojis, gestures, lines], 'trigger:up': [...], 'trigger:down': [...], 'trigger:close': [...] })
// emojis: space-separated emoji characters (src/render/emoji.js has a pixel sprite for each)
// gestures: space-separated gesture names (src/gesture.js)
// lines: '|'-separated; written the way people talk at the park (lowercase, swears in full - the bleep
//        happens on screen, talk/bleep.js)
// The tone keys: up = winning / riding high, down = losing / rattled, close = neither; plain = any time.
export function S(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    const [trig, tone = 'any'] = k.split(':');
    const [emo, gest, lines] = v;
    (out[trig] ||= {})[tone] = {
      emoji: emo ? emo.split(' ').filter(Boolean) : [],
      gest: gest ? gest.split(' ').filter(Boolean) : [],
      lines: lines ? lines.split('|').map((s) => s.trim()).filter(Boolean) : [],
    };
  }
  return out;
}
