// JACKPOT's slot machine (directive s.6.9 / 6.4 / 6.7 / 6.10: "every roll visible to both players"). Presentation only:
// every outcome here was rolled ONCE by the gameplay (core: ctx.rng / meters.zone) and arrives on the bus as
// 'slot:roll' { who, key, value }. The reels only ever land on that stored value; nothing here draws a random number
// that matters (the blur strips are a fixed hash of the roll's index).
//
//   the mini slot   every Jackpot roll that isn't the ultimate (the steal's follow-up, Loaded Dice, the 777 Zone):
//                   a 3-reel window over the roller's head (world layer 'air', real time), the reels stop one by one
//                   on the result, a label names it
//   the JACKPOT     the ultimate's own cinematic (anim.playCine, ~2.9 s, skippable): a full slot machine on screen,
//                   the lever pulled, three big reels, WIN = 7 7 7 + JACKPOT!!, LOSE = 7 7 $ (the last reel teases a 7
//                   and slips past it) + BUST
import { PPF, HZ } from '../../../config.js';
import { PAL } from './config.js';

const hsh = (n) => { n = (n ^ 61) ^ (n >>> 16); n = (n + (n << 3)) | 0; n ^= n >>> 4; n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15; return (n >>> 0) / 4294967296; };
const clamp01 = (v) => Math.max(0, Math.min(1, v));

// ---------------------------------------------------------------- the symbols (7 x 7, '.' = transparent; original art)
const INK = PAL.ink;
export const SYMBOLS = {
  seven: { px: ['kkkkkkk', 'kYYYYYk', 'kkkkYYk', '...kYk.', '..kYk..', '..kYk..', '..kkk..'], pal: { k: '#7a1010', Y: PAL.gold } },
  dollar: { px: ['...g...', '.ggggg.', 'gg.g...', '.ggggg.', '...g.gg', '.ggggg.', '...g...'], pal: { g: PAL.green } },
  coin: { px: ['..ccc..', '.cYYYc.', 'cYYkYYc', 'cYkYYYc', 'cYYkYYc', '.cYYYc.', '..ccc..'], pal: { c: PAL.coinRim, Y: PAL.coin, k: '#7a5a10' } },
  curse: { px: ['.ppppp.', 'pwwwwwp', 'pwkkkwp', 'pwkPkwp', 'pwkkkwp', 'pwwwwwp', '.ppppp.'], pal: { p: PAL.purple, w: '#f4f0ff', k: INK, P: PAL.violet } },
  card: { px: ['GGGGGG.', 'GwwwwG.', 'GwrrwG.', 'GrrrrG.', 'GwrrwG.', 'GwwwwG.', 'GGGGGG.'], pal: { G: PAL.gold, w: '#fff8e8', r: PAL.red } },
  ball: { px: ['..ooo..', '.oOooo.', 'ooOoooo', 'OOOOOOO', 'ooooOoo', '.oooOo.', '..ooo..'], pal: { o: '#e8761c', O: '#7a3a10' } },
  magnet: { px: ['rr...rr', 'rr...rr', 'rr...rr', 'rr...rr', 'rrr.rrr', '.rrrrr.', '..rrr..'], pal: { r: PAL.red } },
  bolt: { px: ['...bb..', '..bb...', '.bbbbb.', '...bb..', '..bb...', '.bb....', 'b......'], pal: { b: PAL.blue } },
  ycard: { px: ['.yyyyy.', '.yyyyy.', '.yyyyy.', '.yyyyy.', '.yyyyy.', '.yyyyy.', '.yyyyy.'], pal: { y: PAL.yellow } },
  cherry: { px: ['....gg.', '...g...', '..g.g..', '.g...g.', 'rr..rr.', 'rrr.rrr', '.r...r.'], pal: { g: PAL.green, r: PAL.red } },
  die: { px: ['kkkkkkk', 'kwwwwwk', 'kwkwwwk', 'kwwkwwk', 'kwwwkwk', 'kwwwwwk', 'kkkkkkk'], pal: { k: '#2a1c36', w: '#f4f0ff' } },
};
const FILL = ['cherry', 'coin', 'card', 'die', 'seven', 'dollar', 'curse', 'ball'];
// what each rolled value shows on the reels, and the word that names it
export const FACES = {
  'jackpot.jackpotSteal': { dash: ['coin', 'LUCKY DASH'], stun: ['curse', 'LUCKY STUN'], pass: ['card', 'LUCKY PASS'] },
  'jackpot.loadedDice': { shot: ['ball', 'LUCKY SHOT'], pull: ['magnet', 'LUCKY PULL'] },
  'jackpot.777': { blue: ['bolt', 'BLUE FLASH'], yellow: ['ycard', 'YELLOW CARD'], triple: ['seven', '777'] },
};

// a symbol at (x, y) top-left, scale k (whole pixels)
export function drawSymbol(ctx, name, x, y, k = 1, clipTop = -Infinity, clipBot = Infinity) {
  const S = SYMBOLS[name]; if (!S) return;
  for (let r = 0; r < S.px.length; r++) {
    const yy = y + r * k;
    if (yy + k <= clipTop || yy >= clipBot) continue;
    const row = S.px[r];
    for (let c = 0; c < row.length; c++) {
      const ch = row[c]; if (ch === '.') continue;
      ctx.fillStyle = S.pal[ch] || INK;
      const y0 = Math.max(yy, clipTop), y1 = Math.min(yy + k, clipBot);
      if (y1 > y0) ctx.fillRect(x + c * k, Math.round(y0), k, Math.round(y1 - y0));
    }
  }
}

// one reel: a strip of symbols scrolling down a window, landing on `land` at time `stopT` (eased into place)
// t = time since the spin started; cell = px per symbol (7k + gap); returns true once it has landed
function drawReel(ctx, x, y, k, t, stopT, land, seed, opts = {}) {
  const cell = 7 * k + 2 * k, top = y, bot = y + cell;
  const speed = opts.speed ?? 22;                              // symbols per second at full spin
  const N = 24;
  // the landing symbol sits at strip index 0; the strip scrolls from far up to 0, slowing over the last `ease` s
  const ease = opts.ease ?? 0.35, tease = opts.tease ?? null;
  let pos;                                                     // strip position in symbols (0 = landed)
  if (t >= stopT) pos = 0;
  else {
    const left = stopT - t;
    pos = left > ease ? (ease * speed * 0.5) + (left - ease) * speed : (left * left / ease) * speed * 0.5;
    if (tease && left < tease.dur) pos = Math.max(pos, 0) - Math.sin((1 - left / tease.dur) * Math.PI) * 0.35;   // a 7 nearly lands
  }
  const fi = Math.floor(pos), fr = pos - fi;
  for (let j = -1; j <= 1; j++) {
    const idx = fi + j;
    const name = idx === 0 ? land : idx === 1 && tease ? tease.sym : FILL[Math.floor(hsh(seed * 131 + idx * 17) * FILL.length) % FILL.length];
    const sy = top + k + Math.round((fr - j) * cell);
    drawSymbol(ctx, name, x + k, sy, k, top, bot);
  }
  return t >= stopT;
}

// the window round the reels: gold frame, felt-green back
function drawFrame(ctx, x, y, w, h, k = 1) {
  ctx.fillStyle = INK; ctx.fillRect(x - 2 * k, y - 2 * k, w + 4 * k, h + 4 * k);
  ctx.fillStyle = PAL.gold2; ctx.fillRect(x - k, y - k, w + 2 * k, h + 2 * k);
  ctx.fillStyle = '#fff6e8'; ctx.fillRect(x, y, w, h);
}

export function installSlot(anime) {
  const layer = anime.layer, fx = anime.fx, bus = layer?.bus;
  if (!bus) return null;
  const rt = () => anime.t ?? performance.now() / 1000;
  const minis = [];               // { who, key, value, t0, faces: [sym x3], word, landed }
  let count = 0;
  const sfx = (name, x, y, o) => fx?.sfx?.(name, x, y, o);

  bus.on('slot:roll', (e) => {
    try {
      if (!e.who || !String(e.key).startsWith('jackpot.')) return;
      if (e.key === 'jackpot.jackpot') { playJackpot(e.who, e.value); return; }
      const F = FACES[e.key]?.[e.value];
      if (!F) return;
      minis.push({ who: e.who, key: e.key, value: e.value, t0: rt(), sym: F[0], word: F[1], seed: ++count, stops: 0 });
      if (minis.length > 6) minis.shift();
      sfx('jackpot.lever', e.who.pos.x, e.who.pos.y, { v: 0.5 });
    } catch (err) { layer.report?.(err, 'jackpot slot roll'); }
  });

  // ---------------------------------------------------------------- the mini slot (air layer, world pixels)
  const STOPS = [0.32, 0.48, 0.66], LIFE = 1.35;
  anime.hooks.draw.air.push((ctx) => {
    try {
      const t = rt();
      for (let i = minis.length - 1; i >= 0; i--) {
        const m = minis[i], u = t - m.t0;
        if (u > LIFE || !anime.world.athletes.includes(m.who)) { minis.splice(i, 1); continue; }
        const p = m.who, k = 1, cell = 9 * k, w = cell * 3 + 2, h = cell;
        const X = Math.round(p.pos.x * PPF) - (w >> 1), Y = Math.round((p.pos.y - ((p.z || 0) + 8.6) * HZ) * PPF) - h;
        const a = u > LIFE - 0.25 ? clamp01((LIFE - u) / 0.25) : 1;
        ctx.globalAlpha = a;
        drawFrame(ctx, X, Y, w, h, k);
        for (let r = 0; r < 3; r++) {
          const landed = drawReel(ctx, X + r * (cell + 1), Y, k, u, STOPS[r], m.sym, m.seed * 3 + r);
          if (landed && m.stops <= r) { m.stops = r + 1; sfx(r === 2 ? 'jackpot.stop' : 'jackpot.tick', p.pos.x, p.pos.y, { v: r === 2 ? 0.6 : 0.4 }); if (r === 2) fx?.label?.(m.word, p.pos.x, p.pos.y, 11.2, { pal: ['#fff6e8', m.key === 'jackpot.777' && m.value === 'blue' ? PAL.blue : m.key === 'jackpot.777' && m.value === 'yellow' ? PAL.yellow : PAL.gold] }); }
          if (r < 2) { ctx.fillStyle = PAL.gold2; ctx.fillRect(X + (r + 1) * (cell + 1) - 1, Y, 1, h); }
        }
        // the win line flashes once all three are in
        if (m.stops === 3 && ((u * 10) | 0) % 2 === 0) { ctx.fillStyle = PAL.red; ctx.fillRect(X - 3, Y + (h >> 1), 2, 1); ctx.fillRect(X + w + 1, Y + (h >> 1), 2, 1); }
        ctx.globalAlpha = 1;
      }
    } catch (err) { layer.report?.(err, 'jackpot mini slot'); }
  });

  // ---------------------------------------------------------------- the JACKPOT cinematic
  function playJackpot(p, value) {
    const A = anime.anim;
    if (!A?.playCine) return;
    const win = value === 'win', D = 2.9, T0 = 0.35, STOP = [1.05, 1.45, win ? 1.9 : 2.05];
    const lands = win ? ['seven', 'seven', 'seven'] : ['seven', 'seven', 'dollar'];
    const seed = ++count;
    let stops = 0;
    const machine = (ctx, W, H, t) => {
      const k = Math.max(2, Math.floor(H / 70)), cell = 9 * k, gap = k;
      const w = cell * 3 + gap * 2, h = cell, X = Math.round(W / 2 - w / 2), Y = Math.round(H * 0.42 - h / 2);
      // the cabinet: red body, gold trim, a marquee of chasing bulbs, the lever on the right
      const bx = X - 6 * k, by = Y - 12 * k, bw = w + 12 * k, bh = h + 22 * k;
      ctx.fillStyle = INK; ctx.fillRect(bx - k, by - k, bw + 2 * k, bh + 2 * k);
      ctx.fillStyle = PAL.red; ctx.fillRect(bx, by, bw, bh);
      ctx.fillStyle = '#8a0c0c'; ctx.fillRect(bx, by + bh - 4 * k, bw, 4 * k);
      ctx.fillStyle = PAL.gold2; ctx.fillRect(bx, by, bw, k); ctx.fillRect(bx, by + 9 * k, bw, k);
      const nb = 12, ph = (t * 10) | 0;
      for (let i = 0; i < nb; i++) { ctx.fillStyle = (i + ph) % 3 === 0 ? '#fff6c8' : PAL.gold2; ctx.fillRect(bx + 2 * k + Math.round(i * (bw - 5 * k) / (nb - 1)), by + 3 * k, 2 * k, 2 * k); }
      ctx.fillStyle = PAL.deep; ctx.fillRect(bx + 2 * k, by + bh - 9 * k, bw - 4 * k, 3 * k);          // the felt tray
      // the lever: pulled down at T0 - 0.2 .. T0, then springs back
      const lu = t < T0 - 0.2 ? 0 : t < T0 ? (t - (T0 - 0.2)) / 0.2 : Math.max(0, 1 - (t - T0) / 0.25);
      const lx = bx + bw + 2 * k, ly = by + 8 * k + Math.round(lu * 14 * k);
      ctx.fillStyle = '#9a9a9a'; ctx.fillRect(lx, Math.min(ly, by + 14 * k), k, Math.abs(by + 14 * k - ly) + k);
      ctx.fillStyle = INK; ctx.fillRect(lx - 2 * k, ly - 2 * k, 5 * k, 5 * k);
      ctx.fillStyle = PAL.red; ctx.fillRect(lx - k, ly - k, 3 * k, 3 * k);
      // the reels
      drawFrame(ctx, X, Y, w, h, k);
      for (let r = 0; r < 3; r++) {
        const tease = !win && r === 2 ? { sym: 'seven', dur: 0.4 } : null;
        const landed = drawReel(ctx, X + r * (cell + gap), Y, k, Math.max(0, t - T0), STOP[r] - T0, lands[r], seed * 3 + r, { speed: 18, ease: r === 2 ? 0.6 : 0.35, tease });
        if (r < 2) { ctx.fillStyle = PAL.gold2; ctx.fillRect(X + (r + 1) * (cell + gap) - gap, Y, gap, h); }
        if (landed && stops <= r) { stops = r + 1; }
      }
      // the pay line, and once landed: the win line blinking gold, or a dull red cross-out
      const done = t >= STOP[2];
      ctx.fillStyle = done ? (win ? (((t * 8) | 0) % 2 ? '#fff6c8' : PAL.gold) : PAL.lose) : PAL.red;
      ctx.fillRect(X - 4 * k, Y + (h >> 1), 3 * k, k); ctx.fillRect(X + w + k, Y + (h >> 1), 3 * k, k);
      if (done && win) {                         // coins spilling into the tray
        const n = Math.min(18, Math.floor((t - STOP[2]) * 30));
        for (let i = 0; i < n; i++) { const cx = bx + 3 * k + Math.floor(hsh(seed * 7 + i) * (bw - 8 * k)), cy = by + bh - 9 * k + Math.floor(hsh(seed * 11 + i) * 2 * k); drawSymbol(ctx, 'coin', cx, cy - 2 * k, 1); }
      }
    };
    const shots = [
      { type: 'letterbox', at: 0, dur: D, ease: 0.2 },
      { type: 'focus', at: 0, dur: D, on: p, ease: 0.5 },
      { type: 'dim', at: 0, dur: D, alpha: 0.7, ease: 0.2 },
      { type: 'draw', layer: 'top', at: 0, dur: D, draw: machine },
      { type: 'call', at: T0 - 0.2, fn: () => sfx('jackpot.lever', null, null, { v: 0.9 }) },
    ];
    // the reels tick, slower as each one comes in; a clunk as each lands
    let tt = T0;
    while (tt < STOP[2] - 0.05) { const left = STOP[2] - tt; shots.push({ type: 'call', at: tt, fn: () => sfx('jackpot.tick', null, null, { v: 0.5 }) }); tt += left > 0.8 ? 0.05 : left > 0.4 ? 0.08 : 0.12; }
    STOP.forEach((s, i) => shots.push({ type: 'call', at: s, fn: () => sfx('jackpot.stop', null, null, { v: i === 2 ? 1 : 0.7 }) }));
    if (win) {
      shots.push({ type: 'flash', at: STOP[2], dur: 0.05, col: '#fff6c8' },
        { type: 'impulse', at: STOP[2], dy: 5 },
        { type: 'title', at: STOP[2] + 0.05, dur: D - STOP[2] - 0.05, text: 'JACKPOT!!', pal: ['#fff6c8', PAL.gold], scale: 4, y: 0.78 },
        { type: 'call', at: STOP[2], fn: () => sfx('jackpot.win', null, null, { v: 1 }) });
    } else {
      shots.push({ type: 'flood', at: STOP[2], dur: D - STOP[2], col: PAL.lose, mode: 'tint', alpha: 0.35, ease: 0.1 },
        { type: 'title', at: STOP[2] + 0.05, dur: D - STOP[2] - 0.05, text: 'BUST', pal: ['#ffd0d0', PAL.lose], scale: 4, y: 0.78 },
        { type: 'call', at: STOP[2], fn: () => sfx('jackpot.lose', null, null, { v: 1 }) });
    }
    try { A.playCine({ name: 'jackpot.slot', who: p, dur: D, freeze: 0, skippable: true, minSkip: 0.25, shots }); }
    catch (err) { layer.report?.(err, 'jackpot slot cine'); }
  }

  return { minis, playJackpot };
}
export const install = installSlot;
