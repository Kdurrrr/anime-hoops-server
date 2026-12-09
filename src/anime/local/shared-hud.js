// local/shared-hud.js - what two players on one screen need to see (P1, docs/portable/SHARED-DEVICE.md): each
// player's ability bar (P1 on the bottom edge, P2's row just above it) with their own key labels, player 2's
// green shot meter (player 1's is the play view's own), a P1 / P2 tag over each player and, for a player the camera
// can't fit, a marker at the screen edge pointing at them. Presentation only: it reads layer and play state and draws.
//
//   const hud = createSharedHud({ play, anime, createBar, createMeterView })
//   hud.bars(ctx, W, H, [{ st, keys }, { st, keys }], t, dt)       screen space, in place of the single bar
//   hud.meter(ctx, athlete)                                         the air layer (camera transform on)
//   hud.tags(ctx, W, H, cam, [{ athlete, label }], ballScreen)     screen space
import { C, text, tw, rect, bitmap, GLYPH } from '../ui/net/gfx.js';

export const PLAYER_COL = Object.freeze(['#ffd34d', '#5ef0c8']);
const PAL = [['#fff6c8', '#ffd34d'], ['#d4fff2', '#5ef0c8']];
const BW = 440;                     // each bar is drawn on a canvas this wide, then placed
const ROW = 16;                     // player 2's row sits this far above the top of player 1's slots (its refusal line)

export function createSharedHud({ play, anime, createBar, createMeterView }) {
  const keysNow = [null, null];
  const bars = [0, 1].map((i) => createBar({ keys: () => keysNow[i] }));
  const cvs = [null, null];
  let p2 = null;
  const meterView = createMeterView(play, { get player() { return p2; }, get engine() { return anime.engine; }, get anim() { return anime.anim; }, get live() { return anime.live; } });
  const canvasFor = (i, H) => {
    if (typeof document === 'undefined') return null;
    let c = cvs[i];
    if (!c || c.height !== H) { c = cvs[i] = document.createElement('canvas'); c.width = BW; c.height = H; }
    return c;
  };
  return {
    bars(ctx, W, H, list, t, dt) {
      // two rows, both centred: player 1 on the bottom edge where the bar always is, player 2 just above. (Side by side
      // does not fit: a bar with its meters and statuses is ~330 px and the shared view is ~640 px wide.)
      let lift = 0;                   // (player 1's slots grow taller with a two-line name: player 2's row moves up with them)
      list.forEach((e, i) => {
        if (!e || !e.st) return;
        keysNow[i] = e.keys || null;
        const c = canvasFor(i, H); if (!c) return;
        const g = c.getContext('2d'); g.imageSmoothingEnabled = false;
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, BW, H);
        const Lo = bars[i].draw(g, BW, H, e.st, t, dt);
        const dy = -lift, cx = Math.round(W / 2);
        if (Lo) lift += Lo.slotH + ROW;
        ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(c, cx - BW / 2, dy); ctx.restore();
        // whose row it is: a tag left of the meters (the bar's own layout: meters 70 px left of the slots)
        if (!Lo) return;
        const lx = cx - BW / 2 + Lo.x0 - 70 - 18, ly = Lo.y0 + dy + 5;
        rect(ctx, C.ink, lx - 2, ly - 2, 16, 11);
        rect(ctx, PLAYER_COL[i], lx - 2, ly + 9, 16, 1);
        text(ctx, `P${i + 1}`, lx + 6, ly, PAL[i], 'center');
      });
    },
    meter(ctx, athlete) { p2 = athlete || null; if (p2) meterView.draw(ctx); },
    tags(ctx, W, H, cam, list, ballScreen) {
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      list.forEach((e, i) => {
        const a = e.athlete; if (!a) return;
        const P = ballScreen({ x: a.pos.x, y: a.pos.y, z: (a.z || 0) + 7.8 });
        const x = Math.round(P.x - cam.x), y = Math.round(P.y - cam.y) - 6, lab = e.label || `P${i + 1}`, w = tw(lab) + 6;
        const inside = x > 6 && x < W - 6 && y > 6 && y < H - 30;
        if (inside) {
          rect(ctx, C.ink, x - Math.floor(w / 2), y - 1, w, 9);
          text(ctx, lab, x, y, PAL[i % 2], 'center');
          rect(ctx, PLAYER_COL[i % 2], x - 1, y + 8, 3, 1);
          return;
        }
        // off screen: a marker on the edge toward them
        const mx = Math.max(10, Math.min(W - 10, x)), my = Math.max(10, Math.min(H - 34, y));
        rect(ctx, C.ink, mx - Math.floor(w / 2) - 1, my - 1, w + 2, 9);
        text(ctx, lab, mx, my, PAL[i % 2], 'center');
        const gl = x <= 6 ? GLYPH.left : x >= W - 6 ? GLYPH.right : y <= 6 ? GLYPH.up : GLYPH.down;
        const gx = x <= 6 ? mx - Math.floor(w / 2) - 5 : x >= W - 6 ? mx + Math.ceil(w / 2) + 2 : mx - 2;
        const gy = y <= 6 ? my - 5 : y >= H - 30 ? my + 9 : my + 1;
        bitmap(ctx, gl, gx, gy, PLAYER_COL[i % 2]);
      });
      ctx.restore();
    },
  };
}
