// ui/net/dev.js - the developer panel (directive 09 s.34), off by default, F8: client.stats live, a rolling RTT graph,
// the client's network simulator (client.debug: latency, jitter, loss, reorder) and a forced desync.
//   F8 or Esc close   Up/Down a row   Left/Right change a value   Enter fire the selected action
// client.debug contract used here: numeric properties latency (ms), jitter (ms), loss (0..1), reorder (0..1) that the
// client reads each frame, and a method desync() (or client.forceDesync()) that corrupts the replica's hash once.
import { C, TXT, text, rect, frame, bitmap, GLYPH, button, Zones } from './gfx.js';

const ROWS = [
  { id: 'latency', label: 'LATENCY', unit: 'MS', max: 500, step: 10, show: (v) => `${Math.round(v)} MS` },
  { id: 'jitter', label: 'JITTER', unit: 'MS', max: 200, step: 5, show: (v) => `${Math.round(v)} MS` },
  { id: 'loss', label: 'LOSS', max: 0.5, step: 0.01, show: (v) => `${Math.round(v * 100)}%` },
  { id: 'reorder', label: 'REORDER', max: 0.5, step: 0.01, show: (v) => `${Math.round(v * 100)}%` },
  { id: 'desync', label: 'FORCE DESYNC', action: true },
];
const GRAPH = 90;                                    // samples, 2 pixels each
const kb = (n) => (!Number.isFinite(n) ? '--' : n < 1000 ? `${Math.round(n)} B` : `${(n / 1000).toFixed(1)} K`);
const n0 = (v) => (Number.isFinite(v) ? String(Math.round(v)) : '--');

export function createDev(env) {
  const zones = new Zones();
  const S = { row: 0, rtt: [], acc: 0, hot: null };
  let box = null;

  function sample(dt) {
    S.acc += dt; if (S.acc < 0.25) return; S.acc = 0;
    const r = env.client.state.rtt; S.rtt.push(Number.isFinite(r) ? r : 0); if (S.rtt.length > GRAPH) S.rtt.shift();
  }
  const dbg = () => env.client.debug || {};
  function adjust(d) {
    const r = ROWS[S.row]; if (r.action) return;
    const o = dbg(), v = Number(o[r.id]) || 0, steps = Math.round(r.max / r.step);
    const k = Math.max(0, Math.min(steps, Math.round(v / r.step) + d));
    o[r.id] = r.step < 1 ? Math.round(k * r.step * 100) / 100 : k * r.step;
  }
  function fire() {
    const r = ROWS[S.row]; if (!r.action) return;
    const c = env.client;
    if (typeof c.debug?.desync === 'function') c.debug.desync(); else if (typeof c.forceDesync === 'function') c.forceDesync();
    env.notify('FORCED A DESYNC', 'warn');
  }
  function key(code) {
    if (code === 'F8' || code === 'Escape') { env.close(); return true; }
    if (code === 'ArrowUp') { S.row = (S.row + ROWS.length - 1) % ROWS.length; return true; }
    if (code === 'ArrowDown') { S.row = (S.row + 1) % ROWS.length; return true; }
    if (code === 'ArrowLeft') { adjust(-1); return true; }
    if (code === 'ArrowRight') { adjust(1); return true; }
    if (code === 'Enter' || code === 'NumpadEnter') { fire(); return true; }
    return false;                                   // everything else still plays
  }
  const inPanel = (x, y) => !!box && x >= box.x && y >= box.y && x < box.x + box.w && y < box.y + box.h;
  function mouse(x, y, kind) {
    const z = zones.at(x, y);
    if (kind === 'move') { S.hot = z ? z.data : null; return inPanel(x, y); }
    if (kind === 'down' && z) {
      if (z.id === 'row') { S.row = z.data; if (ROWS[z.data].action) fire(); }
      else if (z.id === 'dec' || z.id === 'inc') { S.row = z.data; adjust(z.id === 'inc' ? 1 : -1); }
      return true;
    }
    return inPanel(x, y);
  }

  function draw(ctx, W, H) {
    zones.clear();
    const st = env.client.state, s = env.client.stats || {};
    const w = 224, h = 178, x = W - w - 6, y = Math.max(34, Math.min(H - h - 6, 30));
    box = { x, y, w, h };
    frame(ctx, x, y, w, h, C.panel, C.edgeHi);
    text(ctx, 'NET DEV', x + 8, y + 6, TXT.gold);
    text(ctx, 'F8 CLOSE', x + w - 8, y + 6, TXT.faint, 'right');
    rect(ctx, C.edge, x + 6, y + 16, w - 12, 1);

    // live numbers, two columns
    const behind = Number.isFinite(st.serverTick) && Number.isFinite(st.tick) ? st.serverTick - st.tick : null;
    const cells = [
      ['RTT', `${n0(st.rtt)} MS`], ['JITTER', `${n0(st.jitter)} MS`], ['IN /S', kb(s.bytesIn)], ['OUT /S', kb(s.bytesOut)],
      ['BUFFERED', `${n0(s.buffered)}/${n0(s.target)}`], ['UNDERRUN', n0(s.underruns)], ['LATE IN', n0(s.late)], ['RESYNCS', n0(s.resyncs)],
      ['REPLICA', n0(st.tick)], ['SERVER', n0(st.serverTick)], ['BEHIND', behind == null ? '--' : `${behind} T`], ['HASH', st.hashOk === false ? 'BAD' : 'OK'],
    ];
    const colW = Math.floor((w - 16) / 2);
    cells.forEach(([k, v], i) => {
      const cx = x + 8 + (i % 2) * colW, cy = y + 21 + Math.floor(i / 2) * 9;
      text(ctx, k, cx, cy, TXT.faint);
      const bad = (k === 'HASH' && v === 'BAD') || (k === 'UNDERRUN' && s.underruns > 0) || (k === 'RESYNCS' && s.resyncs > 0);
      text(ctx, v, cx + colW - 8, cy, bad ? TXT.red : TXT.white, 'right');
    });

    // the RTT graph: 2-pixel columns, scaled to the larger of 100 ms and the biggest sample
    const gy = y + 21 + 6 * 9 + 4, gh = 24, gx = x + 8, gw = w - 16;
    rect(ctx, C.edge, gx, gy, gw, gh + 2); rect(ctx, C.ink, gx + 1, gy + 1, gw - 2, gh);
    const mx = Math.max(100, ...S.rtt);
    S.rtt.forEach((v, i) => {
      const bh = Math.max(1, Math.round((v / mx) * (gh - 1)));
      rect(ctx, v < 90 ? C.green : v < 150 ? C.warn : C.red, gx + 1 + i * 2, gy + 1 + gh - bh, 2, bh);
    });
    text(ctx, `${Math.round(mx)}`, gx + gw - 3, gy + 3, TXT.faint, 'right');

    // the simulator
    const ry0 = gy + gh + 6;
    ROWS.forEach((r, i) => {
      const ry = ry0 + i * 12, on = i === S.row;
      if (on) rect(ctx, C.sel, x + 4, ry - 2, w - 8, 11);
      zones.add(x + 4, ry - 2, w - 8, 11, 'row', i);
      text(ctx, r.label, x + 8, ry, on ? TXT.gold : TXT.dim);
      if (r.action) { text(ctx, 'ENTER', x + w - 8, ry, on ? TXT.gold : TXT.faint, 'right'); return; }
      const v = Number(dbg()[r.id]) || 0, vs = r.show(v), ax = x + w - 8 - 74;
      text(ctx, vs, ax + 37, ry, v > 0 ? TXT.warn : TXT.faint, 'center');
      bitmap(ctx, GLYPH.left, ax, ry + 1, on ? C.gold : C.edgeHi);
      bitmap(ctx, GLYPH.right, ax + 71, ry + 1, on ? C.gold : C.edgeHi);
      zones.add(ax - 3, ry - 2, 12, 11, 'dec', i); zones.add(ax + 68, ry - 2, 12, 11, 'inc', i);
    });
  }
  return { draw, key, mouse, sample, state: S, inPanel };
}
