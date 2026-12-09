// GHOUL's kagune as pure pixel drawing (q14): one tendril is a tapering, segmented, rigid-jointed limb of red and black
// ROOTED on the real player's lower back - no head, no eyes, no mouth, nothing that reads as an animal. It is drawn
// from its geometry alone (a pure function of its options and a clock), so the live cinematic, the ultimate overlay
// and the in-game prop share one look and a paused frame is always the same picture.
//
//   tendril(c, map, o)   c: a 2D context in world pixels; map(dx, dy, dz) -> [X, Y] maps feet offsets from the root
//                        to pixels. o: { n (segments, 7), L (ft), grow (0..1.2: how much of it is out), side (+1 / -1:
//                        to the root's screen right or left), elev (rad above the screen's horizontal at the root), curl (rad
//                        over its length: + bends the tip up and in), back (ft it leans away from the camera), t (s),
//                        f (Hz of its sway), ph, sway (rad), aim ({ dx, dy, dz } from the root) + aimK (0..1: the tip
//                        drawn toward it), w0 (px at the root), a (alpha), cols }
// Determinism: nothing random, no state.
export const KCOL = { out: '#100b12', core: '#b50932', hi: '#ff6f8f', plate: '#43091b', tip: '#ff325a' };
const TAU = Math.PI * 2;
// a snappy sway: it lingers near the extremes and whips across (tense, not a soft sine)
const snap = (x) => { const s = Math.sin(x); return Math.sign(s) * Math.pow(Math.abs(s), 0.4); };
function line(c, x0, y0, x1, y1, w) {
  const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0))), r = Math.max(1, Math.round(w)), h = r / 2;
  for (let i = 0; i <= n; i++) { const k = i / n; c.fillRect(Math.round(x0 + (x1 - x0) * k - h), Math.round(y0 + (y1 - y0) * k - h), r, r); }
}
const PTS = Array.from({ length: 16 }, () => [0, 0, 0, 0]);
export function tendril(c, map, o) {
  const n = Math.min(14, o.n || 7), grow = Math.max(0, o.grow ?? 1), a = o.a ?? 1;
  if (grow <= 0.01 || a <= 0.02) return;
  const K = o.cols || KCOL, L = (o.L ?? 3.4) * Math.min(1, grow), l = L / n, side = o.side || 1, back = o.back ?? 0.25;
  const t = o.t || 0, f = o.f ?? 0.7, ph = o.ph || 0, sway = o.sway ?? 0.22, curl = o.curl ?? 0.9, elev = o.elev ?? 0.6;
  // over-grown (grow > 1): the whole limb is thrown a little further out on the burst, then settles
  const over = Math.max(0, grow - 1);
  let x = 0, y = 0, z = 0;
  PTS[0][0] = 0; PTS[0][1] = 0; PTS[0][2] = 0;
  for (let i = 1; i <= n; i++) {
    const u = i / n, ang = elev + curl * u * u - over * 0.6 * u + sway * u * snap(t * f * TAU + ph - i * 0.55);
    // seen from the game's high camera a rise in z is foreshortened (HZ), so 'up' is laid mostly AWAY from the camera
    // (-y, straight up the screen) and a little up in z: a limb keeps its length on screen whichever way it points
    const up = Math.sin(ang) * l;
    x += side * Math.cos(ang) * l; y -= up * 0.75 + (back / n) * (1 - u * 0.5); z += up * 0.6;
    let px = x, py = y, pz = z;
    if (o.aim && o.aimK > 0) {                                  // the tip is drawn toward a point (a strike, an aim)
      const k = o.aimK * Math.pow(u, 0.8), r = Math.min(1, grow) * u;
      px += (o.aim.dx * r - px) * k; py += (o.aim.dy * r - py) * k; pz += (o.aim.dz * r - pz) * k;
    }
    PTS[i][0] = px; PTS[i][1] = py; PTS[i][2] = pz;
  }
  const w0 = o.w0 ?? 4;
  c.globalAlpha = Math.min(1, a);
  // the dark outline first (one pass for the whole limb), then the red core, the plates and the lit edge
  for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i <= n; i++) {
      const [X0, Y0] = map(PTS[i - 1][0], PTS[i - 1][1], PTS[i - 1][2]), [X1, Y1] = map(PTS[i][0], PTS[i][1], PTS[i][2]);
      const u = (i - 1) / n, w = i === n ? 1 : Math.max(1, w0 * Math.pow(1 - u, 0.85));
      if (pass === 0) { c.fillStyle = K.out; line(c, X0, Y0, X1, Y1, w + 2); }
      else if (pass === 1) { c.fillStyle = i >= n - 1 ? K.tip : K.core; line(c, X0, Y0, X1, Y1, w); }
      else {
        if (i < n - 1 && w >= 2) { c.fillStyle = K.hi; line(c, X0, Y0 - Math.floor(w / 2), X1, Y1 - Math.floor(w / 2), 1); }
        if (i < n) { const r = Math.max(2, Math.round(w + 1)); c.fillStyle = K.plate; c.fillRect(Math.round(X1 - r / 2), Math.round(Y1 - r / 2), r, r); c.fillStyle = K.out; c.fillRect(Math.round(X1 - r / 2), Math.round(Y1 + r / 2) - 1, r, 1); }
      }
    }
  }
  c.globalAlpha = 1;
}
// the four of the Awakening: two low pairs spreading sideways, two high rising, each on its own clock
export const FOUR = [
  { side: -1, elev: -0.08, curl: 1.0, f: 0.62, ph: 0.4, L: 1.0 },
  { side: -1, elev: 0.72, curl: 0.75, f: 0.8, ph: 2.1, L: 1.1 },
  { side: 1, elev: -0.08, curl: 1.0, f: 0.7, ph: 4.0, L: 1.0 },
  { side: 1, elev: 0.72, curl: 0.75, f: 0.9, ph: 5.3, L: 1.1 },
];
