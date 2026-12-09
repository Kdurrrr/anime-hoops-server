// Drawing the wardrobe on the pixel puppet (draw-player.js buildParts / drawHead call in here).
// Garments are extra pieces on top of the plain puppet: each one is depth-sorted with the body (a depth
// just above the piece it covers), outlined only when it grows the silhouette (baggy legs, hood, bags,
// brims), fill-only when it sits inside it (prints, stripes, pockets, zips). Lengths, widths and sleeve
// colours go through the look's override fields instead (dress.js applyOutfit: thighW, shinW, shortsLen,
// shortsW, legCol, upperArm, foreArm, armW, torsoGrow), so the plain puppet draws those itself.
//
// A torso detail is a fill over the same ellipse the body uses: fn(X, F) with X = px across the chest
// (+ = the person's right) and F = px toward the front (+ = chest, - = back). Front details are drawn only
// when the chest faces the camera or the side.
import { PPF } from '../config.js';
import { fwd, rgt } from '../mathx.js';
import { line, disc, ellipse, rect, tri, shade } from '../pixel.js';
import { ITEMS } from './catalog.js';

const lerp = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t });
const mid = (a, b) => lerp(a, b, 0.5);
const off = (j, v, k, dz = 0) => ({ x: j.x + v.x * k, y: j.y + v.y * k, z: j.z + dz });
const legAt = (J, s, t) => (t <= 1 ? lerp(J.hip[s], J.knee[s], Math.max(0, t)) : lerp(J.knee[s], J.ankle[s], Math.min(1, t - 1)));
const hsh = (x, y) => (Math.imul(x + 101, 73856093) ^ Math.imul(y + 37, 19349663)) >>> 0;
const SKIN = (L) => L.skin || '#d39a72';

// the pieces' toolkit for one body this frame
function kit(parts, p, cam, K) {
  const P = (j) => K.proj(j, cam), D = K.depth, OUT = K.OUT;
  const seg = (a, b, w, col, dz = 0, outline = false) => {
    const A = P(a), B = P(b);
    parts.push({ d: D(mid(a, b)) + dz, o: outline ? (c) => line(c, A.x, A.y, B.x, B.y, OUT, w + 2) : null, f: (c) => line(c, A.x, A.y, B.x, B.y, col, w) });
  };
  const at = (j, dz, f, o = null) => parts.push({ d: D(j) + dz, o, f });
  // knee gear sorts with the upper leg (on screen the knee sits inside the shorts' end: a leg is ~13 px)
  const atLeg = (s, dz, f, o = null) => parts.push({ d: D(mid(p.J.hip[s], p.J.knee[s])) + 0.03 + dz, o, f });
  const tf = fwd(p.torsoAng), tr = rgt(p.torsoAng), bf = fwd(p.bodyFacing), br = rgt(p.bodyFacing);
  return { P, D, OUT, seg, at, atLeg, tf, tr, bf, br, front: tf.y > -0.35, back: tf.y < 0.35 };
}

function torsoDetail(k, p, fn, dz = 0.001) {
  const J = p.J, L = p.look, d = p.d, c = k.P(J.chest);
  const g = L.torsoGrow || 0, a = (d.shoulderHalf + 0.16) * PPF + g, bb = 0.58 * PPF + g, ang = p.torsoAng + Math.PI / 2;
  k.at(J.chest, dz, (cx) => ellipse(cx, c.x, c.y, a, bb, ang, (u, v) => fn(u * a, -v * bb, u, v)));
}

// a leg's outward direction on screen (px per px), for side stripes and pockets
function outward(k, J, s, br) {
  const A = k.P(J.hip[s]), B = k.P(off(J.hip[s], br, s * 0.4));
  const dx = B.x - A.x, dy = B.y - A.y, l = Math.hypot(dx, dy) || 1;
  return { x: dx / l, y: dy / l };
}

// ---------------------------------------------------------------- tops and outer layers
function topDetails(k, p, W) {
  const L = p.look, skin = SKIN(L);
  const t = W.top, o = W.outer && !ITEMS[W.outer.id].waist ? W.outer : null;
  const it = t && ITEMS[t.id], c = t?.c || [], oc = o?.c || [];
  const F = k.front;
  // the top, when nothing covers it
  if (it && !o) {
    const c0 = c[0], dk = shade(c0 || '#888888', -0.2), lt = shade(c0 || '#888888', 0.25);
    switch (t.id) {
      case 'graphicTee': if (F) torsoDetail(k, p, (X, Fw) => (Math.abs(X) <= 1.6 && Fw >= 0.6 && Fw <= 3.4 ? (Math.round(X) === 0 && Math.round(Fw) === 2 ? c[2] : c[1]) : null)); break;
      case 'airbrushTee': if (F) torsoDetail(k, p, (X, Fw) => { if (X * X / 10 + (Fw - 1.8) ** 2 / 5 > 1) return null; if (Math.round(X) === -1 && Math.round(Fw) === 1) return '#ffffff'; return Fw > 2.6 ? c[3] : Fw > 1.2 ? c[2] : c[1]; }); break;
      case 'soccerKit': torsoDetail(k, p, (X, Fw) => (Math.abs(Math.abs(X) - 3) < 0.7 ? c[1] : F && Fw < -2.4 && Math.abs(X) < 2 ? c[1] : null)); break;
      case 'polo': if (F) torsoDetail(k, p, (X, Fw) => (Fw < -1.2 && Fw > -3.2 && Math.abs(X) < 2.2 ? lt : Math.abs(X) < 0.6 && Fw >= -1.2 && Fw < 1 ? (Math.round(Fw) === 0 ? '#f5f3ee' : dk) : null)); break;
      case 'campShirt': torsoDetail(k, p, (X, Fw) => {
        if (F && Fw < -0.8 && Math.abs(X) < (-Fw - 0.8) * 0.9) return skin;                 // open collar
        if (F && Fw < -0.8 && Math.abs(X) < (-Fw - 0.8) * 0.9 + 1.2) return lt;              // lapels
        if (t.v?.print) { const h = hsh(Math.round(X), Math.round(Fw)) % 9; return h === 0 ? c[1] : h === 4 ? c[2] : null; }
        return null;
      }); break;
      case 'guayabera': torsoDetail(k, p, (X, Fw) => (Math.abs(Math.abs(X) - 2.6) < 0.5 || Math.abs(Math.abs(X) - 4.2) < 0.5 ? dk : F && Fw < -1.4 && Math.abs(X) < (-Fw - 1.4) * 0.8 ? skin : null)); break;
      case 'buttonUp': if (F) torsoDetail(k, p, (X, Fw) => (Fw < -1.6 && Math.abs(X) < 1.6 ? lt : null)); break;
      case 'scrubsTop': if (F) torsoDetail(k, p, (X, Fw) => (Fw < -0.6 && Math.abs(X) < (-Fw - 0.6) * 0.8 ? skin : Math.abs(X + 3) < 1 && Math.abs(Fw - 1) < 0.6 ? dk : null)); break;
      case 'hoodie': case 'zipHoodie': case 'sleevelessHoodie': torsoDetail(k, p, (X, Fw) => {
        if (!F) return null;
        if (t.id === 'zipHoodie' && Math.abs(X) < 0.5 && Fw > -2) return shade(c0, -0.35);
        if (Fw > 2.4 && Fw < 4.2 && Math.abs(X) < 3.2) return dk;                              // the pocket
        if (Fw < -0.6 && Fw > -2.6 && Math.abs(Math.abs(X) - 1) < 0.5) return '#f5f3ee';       // drawstrings
        return null;
      }); break;
      case 'crewneck': if (F) torsoDetail(k, p, (X, Fw) => (Fw < -1.8 && Fw > -3 && Math.abs(X) < 2.4 ? dk : null)); break;
      case 'cropTop': torsoDetail(k, p, (X, Fw) => (Fw > 2 || (!F && Fw < -2.6) ? skin : null)); break;
      case 'sportsBra': torsoDetail(k, p, (X, Fw, u, v) => (Math.abs(v) < 0.5 && Math.abs(u) < 0.86 ? (Math.abs(v) > 0.38 ? dk : c0) : v > 0 && Math.abs(Math.abs(u) - 0.4) < 0.08 ? c0 : null)); break;
    }
    // elbow-length sleeves (boxy), rolled sleeves (a lighter cuff at the elbow)
    if (it.sleeves === 'elbow') for (const s of [-1, 1]) { const [a, b] = [p.J.elbow[s], lerp(p.J.elbow[s], p.J.hand[s], 0.3)]; k.seg(a, b, L.armW || 3, c0, 0.004); }
    if (it.sleeves === 'rolled') for (const s of [-1, 1]) k.seg(lerp(p.J.sh[s], p.J.elbow[s], 0.82), lerp(p.J.elbow[s], p.J.hand[s], 0.14), L.armW || 3, lt, 0.004);
    if (t.id === 'soccerKit') for (const s of [-1, 1]) k.seg(lerp(p.J.sh[s], p.J.elbow[s], 0.75), lerp(p.J.sh[s], p.J.elbow[s], 0.95), L.armW || 3, c[1], 0.004);
  }
  // an outer layer
  if (o) {
    const oi = ITEMS[o.id], c0 = oc[0], dk = shade(c0, -0.22), lt = shade(c0, 0.25);
    const inner = c[0] || shade(c0, 0.3);
    switch (o.id) {
      case 'overshirt': torsoDetail(k, p, (X, Fw) => {
        if (F && Math.abs(X) < 1.6 && Fw > -2.2) return inner;                                // open: the top shows down the middle
        if (o.v?.print) { const gx = Math.round(X + 40), gy = Math.round(Fw + 40); const a = gx % 3 === 0, b = gy % 3 === 0; return a && b ? oc[2] : a || b ? oc[1] : null; }
        return null;
      }); break;
      case 'windbreaker': torsoDetail(k, p, (X, Fw, u, v) => (F && Math.abs(X) < 0.5 && Fw > -2 ? shade(c0, -0.4) : v > 0.32 ? oc[2] : v > -0.3 ? oc[1] : null)); break;
      case 'trackJacket': torsoDetail(k, p, (X, Fw) => (F && Math.abs(X) < 0.5 ? oc[1] : F && Fw < -2 && Math.abs(X) < 2.2 ? oc[1] : null)); break;
      case 'varsityJacket': torsoDetail(k, p, (X, Fw, u, v) => {
        if (F && Math.round(X) >= -4 && Math.round(X) <= -3 && Math.round(Fw) >= 0 && Math.round(Fw) <= 1) return oc[2];   // the letter
        if (v > 0.8) return Math.round(v * 9) % 2 ? oc[2] : oc[1];                                // striped hem
        if (F && Fw < -2 && Math.abs(X) < 2.4) return oc[2];                                       // knit collar
        if (F && Math.abs(X) < 0.5) return dk;
        return null;
      }); break;
      case 'jacket': torsoDetail(k, p, (X, Fw) => (F && Fw < -1.8 && Math.abs(X) < 2.8 ? dk : F && Math.abs(X) < 0.5 ? shade(c0, -0.35) : F && Math.abs(Math.abs(X) - 3.4) < 0.6 && Math.abs(Fw - 0.6) < 0.6 ? lt : null)); break;
      case 'pufferVest': torsoDetail(k, p, (X, Fw, u, v) => (F && Math.abs(X) < 0.5 ? shade(c0, -0.4) : Math.round(v * 5) % 2 === 0 && Math.abs(v) < 0.9 ? dk : null)); break;
      case 'fleece': torsoDetail(k, p, (X, Fw) => (F && Math.abs(X) < 0.5 ? shade(c0, -0.35) : F && Fw < -2 && Math.abs(X) < 2.6 ? oc[1] : null)); break;
      case 'hiVis': torsoDetail(k, p, (X, Fw, u, v) => (F && Math.abs(X) < 1.2 && Fw > -2 ? inner : Math.abs(v + 0.42) < 0.13 || (Math.abs(Math.abs(u) - 0.42) < 0.08 && v < -0.3) ? oc[1] : null)); break;
    }
    // sleeve trim on jackets
    if (oi.sleeves === 'long' && (o.id === 'trackJacket')) for (const s of [-1, 1]) { k.seg(p.J.sh[s], p.J.elbow[s], 1, oc[1], 0.006); k.seg(p.J.elbow[s], lerp(p.J.elbow[s], p.J.hand[s], 0.85), 1, oc[1], 0.006); }
    if (o.id === 'windbreaker') for (const s of [-1, 1]) k.seg(p.J.elbow[s], lerp(p.J.elbow[s], p.J.hand[s], 0.35), L.armW || 3, oc[1], 0.006);
    if (o.id === 'overshirt' && o.v?.print) for (const s of [-1, 1]) k.seg(lerp(p.J.sh[s], p.J.elbow[s], 0.4), lerp(p.J.sh[s], p.J.elbow[s], 0.55), L.armW || 3, oc[1], 0.006);
  }
  // a hood down on the back
  const hooded = o ? (ITEMS[o.id].hood ? o : null) : it?.hood ? t : null;
  if (hooded && W.head?.id !== 'hood') {
    const J = p.J, A = off(J.shC, k.tf, -0.5, -0.45), a = k.P(A), hc = shade(hooded.c[0], -0.12);
    const ang = Math.atan2(k.tr.y, k.tr.x);
    k.at(A, 0.004, (cx) => { ellipse(cx, a.x, a.y, 3.2, 2.2, ang, hc); rect(cx, a.x - 1, a.y, 2, 1, shade(hooded.c[0], -0.4)); }, (cx) => ellipse(cx, a.x, a.y, 4.2, 3.2, ang, k.OUT));
  }
  // flannel tied around the waist
  if (W.outer && ITEMS[W.outer.id].waist) {
    const J = p.J, d = p.d, w = W.outer.c, hc = k.P({ x: J.hipC.x, y: J.hipC.y, z: J.hipC.z - 0.05 });
    const a = (d.hipHalf + 0.48) * PPF, bb = 0.5 * PPF, ang = p.bodyFacing + Math.PI / 2;
    k.at(J.hipC, 0.008, (cx) => {
      ellipse(cx, hc.x, hc.y, a, bb, ang, (u, v) => { if (Math.abs(v) < 0.55 && Math.abs(u) < 0.9) return null; const gx = Math.round(u * a + 40), gy = Math.round(v * bb + 40); return gx % 3 === 0 ? w[1] : gy % 3 === 0 ? w[2] || w[1] : w[0]; });
      if (k.front) { const f = k.P(off(J.hipC, k.bf, 0.42, -0.45)); line(cx, f.x - 1, f.y - 2, f.x - 2, f.y + 2, w[0], 2); line(cx, f.x + 1, f.y - 2, f.x + 2, f.y + 2, w[0], 2); }
    }, (cx) => ellipse(cx, hc.x, hc.y, a + 1, bb + 1, ang, k.OUT));
  }
}

// ---------------------------------------------------------------- bottoms
function bottomDetails(k, p, W) {
  const L = p.look, J = p.J, b = W.bottom; if (!b) return;
  const it = ITEMS[b.id], c0 = b.c[0], dk = shade(c0, -0.2), lt = shade(c0, 0.3);
  const shorts = it.base.bottom !== 'pants';
  const len = it.len, w0 = it.w[0], w1 = it.w[1] || 4;
  for (const s of [-1, 1]) {
    const ow = outward(k, J, s, k.br);
    // shorts past the knee (jorts, cargo shorts, long mesh shorts)
    if (shorts && len > 1) k.seg(J.knee[s], legAt(J, s, len), w1, c0, 0.026, true);
    const end = shorts ? Math.min(len, 1) : 1.95;
    // a stripe down the outside (mesh shorts, track pants)
    if (it.stripe) {
      const A = k.P(J.hip[s]), B = k.P(legAt(J, s, shorts ? Math.min(len, 1.1) : 1.9)), o2 = (shorts ? w0 : L.thighW || 4) / 2 - 0.5;
      const stripe = b.c[1] && b.c[1] !== c0 ? b.c[1] : lt;
      k.at(legAt(J, s, 0.5), 0.03, (cx) => line(cx, A.x + ow.x * o2, A.y + ow.y * o2, B.x + ow.x * (o2 - (shorts ? 0 : 1)), B.y + ow.y * (o2 - (shorts ? 0 : 1)), stripe, 1));
    }
    // a cargo pocket on the outside of the thigh
    if (it.pocket) { const q = k.P(legAt(J, s, shorts ? Math.min(0.7, len * 0.65) : 0.62)), o2 = (shorts ? w0 : L.thighW || 4) / 2 - 1; k.at(legAt(J, s, 0.6), 0.032, (cx) => { rect(cx, q.x + ow.x * o2 - 1, q.y + ow.y * o2 - 1, 2, 2, dk); rect(cx, q.x + ow.x * o2 - 1, q.y + ow.y * o2 - 1, 2, 1, lt); }); }
    // double-knee panel (work pants)
    if (it.knee) k.seg(legAt(J, s, 0.82), legAt(J, s, 1.18), L.thighW || 4, dk, 0.03);
    // stacked at the ankle, over the top of the shoe (baggy jeans, sweats, cargos)
    if (it.stack) { const a = k.P(legAt(J, s, 1.97)); k.at(J.ankle[s], 0.045, (cx) => { disc(cx, a.x, a.y + 1, (L.shinW || 3) / 2 + 0.9, c0); rect(cx, a.x - 1, a.y, 2, 1, dk); }, (cx) => disc(cx, a.x, a.y + 1, (L.shinW || 3) / 2 + 1.9, k.OUT)); }
    if (it.cuff) k.seg(legAt(J, s, 1.84), J.ankle[s], 3, dk, 0.03);
    if (it.cinch) { k.seg(legAt(J, s, 1.8), J.ankle[s], 3, dk, 0.03); k.seg(legAt(J, s, 0.1), legAt(J, s, 0.75), 1, lt, 0.031); }
    // cropped trousers: the ankle shows
    if (!shorts && len < 1.95) k.seg(legAt(J, s, len), J.ankle[s], L.shinW || 3, L.shoes ? L.socks : SKIN(L), 0.03);
    // frayed hem (cutoffs), pleats (tennis skirt)
    if (it.fray) { const e = k.P(legAt(J, s, end)); k.at(legAt(J, s, end), 0.03, (cx) => { rect(cx, e.x - 2, e.y, 1, 1, lt); rect(cx, e.x, e.y + 1, 1, 1, lt); rect(cx, e.x + 2, e.y, 1, 1, lt); }); }
    if (it.pleats) k.seg(J.hip[s], legAt(J, s, end * 0.9), 1, shade(c0, -0.12), 0.03);
    // a print (swim trunks, camo)
    if (b.v?.print) for (let i = 0; i < 3; i++) { const q = k.P(legAt(J, s, (shorts ? end : 1.9) * (0.2 + i * 0.28))), dx = ((i * 2 + (s > 0 ? 1 : 0)) % 3) - 1; k.at(legAt(J, s, 0.5), 0.031, (cx) => rect(cx, q.x + dx, q.y, 1, 1, b.c[1 + (i % 3)] || lt)); }
  }
}

// ---------------------------------------------------------------- shoes
function shoeDetails(k, p, W) {
  const L = p.look, sh = W.shoes; if (!sh) return;
  const it = ITEMS[sh.id]; if (it.bare) return;
  const c0 = sh.c[0], c1 = sh.c[1] || c0;
  for (const ft of p.feet) {
    const s = ft.side, fa = ft.yaw ?? p.bodyFacing + s * 0.16, c = k.P({ x: ft.x, y: ft.y, z: ft.z });
    const fl = (p.d.footLen || 0.975) / 0.975, a = 0.5 * fl * PPF, bb = 0.24 * fl * PPF;
    const foot = { x: ft.x, y: ft.y, z: ft.z };
    if (it.chunky) k.at(foot, -0.055, (cx) => ellipse(cx, c.x, c.y + 0.5, a + 0.8, bb + 0.6, fa, '#f5f3ee'), (cx) => ellipse(cx, c.x, c.y + 0.5, a + 1.8, bb + 1.6, fa, k.OUT));
    if (it.open) {
      const base = L.socks && L.socks !== L.skin ? L.socks : SKIN(L);
      k.at(foot, -0.049, (cx) => ellipse(cx, c.x, c.y, a, bb, fa, (u) => (it.open === 'slide' ? (Math.abs(u + 0.05) < 0.3 ? c0 : u > 0.7 && base === SKIN(L) ? shade(base, 0.15) : base) : Math.abs(u - 0.25) < 0.12 || Math.abs(u + 0.25) < 0.12 ? c0 : base)));
    }
    if (it.clog) k.at(foot, -0.049, (cx) => ellipse(cx, c.x, c.y, a + 0.5, bb + 0.4, fa, (u, v) => (Math.abs(u - 0.35) < 0.1 && Math.abs(v) < 0.4 ? shade(c0, 0.35) : u < -0.6 ? shade(c0, -0.2) : c0)), (cx) => ellipse(cx, c.x, c.y, a + 1.5, bb + 1.4, fa, k.OUT));
    if (it.boot || it.flat) k.at(foot, -0.049, (cx) => ellipse(cx, c.x, c.y, a, bb, fa, (u, v) => (it.boot && (Math.abs(v) > 0.72 || u > 0.8) ? shade(c0, -0.45) : it.flat && u > 0.55 ? shade(c0, 0.18) : it.boot && Math.abs(v) < 0.18 && u > -0.2 && u < 0.5 ? c1 : c0)));
    // a high collar over the ankle (high-tops, boots)
    if (it.high) { const J = p.J; k.seg(legAt(J, s, it.boot ? 1.76 : 1.84), J.ankle[s], 4, c0, 0.035, true); if (!it.boot) k.seg(legAt(J, s, 1.9), J.ankle[s], 1, c1, 0.036); }
  }
}

// ---------------------------------------------------------------- arms, legs, neck
function gearDetails(k, p, W) {
  const L = p.look, J = p.J, hand = p.d.hand || 1;
  const arm = W.arms, legs = W.legs;
  if (arm?.id === 'wristbands') for (const s of [-1, 1]) k.seg(lerp(J.elbow[s], J.hand[s], 0.66), lerp(J.elbow[s], J.hand[s], 0.84), (L.armW || 3) + 1, arm.c[0], 0.008);
  if (arm?.id === 'armSleeve') { k.seg(J.sh[hand], J.elbow[hand], L.armW || 3, arm.c[0], 0.007); k.seg(J.elbow[hand], lerp(J.elbow[hand], J.hand[hand], 0.86), L.armW || 3, arm.c[0], 0.007); }
  if (legs?.id === 'legSleeve') { const s = -hand; k.seg(legAt(J, s, 0.55), J.knee[s], L.thighW || 4, legs.c[0], 0.006); k.seg(J.knee[s], legAt(J, s, 1.7), L.shinW || 3, legs.c[0], 0.006); }
  if (legs?.id === 'kneeBrace') { const s = hand, A = k.P(legAt(J, s, 0.95)), B = k.P(legAt(J, s, 1.28)), q = k.P(legAt(J, s, 1.1)); k.atLeg(s, 0.004, (cx) => { line(cx, A.x, A.y, B.x, B.y, legs.c[0], 5); rect(cx, q.x, q.y, 1, 1, shade(legs.c[0], 0.4)); }, (cx) => line(cx, A.x, A.y, B.x, B.y, k.OUT, 7)); }
  if (legs?.id === 'kneePads') for (const s of [-1, 1]) { const q = k.P(legAt(J, s, 1.08)); k.atLeg(s, 0.004, (cx) => { disc(cx, q.x, q.y, 2.2, legs.c[0]); rect(cx, q.x - 1, q.y - 1, 1, 1, shade(legs.c[0], 0.35)); }, (cx) => disc(cx, q.x, q.y, 3.2, k.OUT)); }
  // neck: a chain, a lanyard, headphones resting on the collarbones
  const n = W.neck, e = W.ears;
  if (n && k.front) {
    const A = off(J.shC, k.tr, -0.32, -0.12), B = off(off(J.shC, k.tf, 0.28), k.tr, 0, n.id === 'lanyard' ? -1.05 : -0.62), C2 = off(J.shC, k.tr, 0.32, -0.12);
    const a = k.P(A), b = k.P(B), c = k.P(C2);
    k.at(J.chest, 0.05, (cx) => {
      line(cx, a.x, a.y, b.x, b.y, n.c[0], 1); line(cx, c.x, c.y, b.x, b.y, n.c[0], 1);
      if (n.id === 'chain') rect(cx, b.x, b.y, 1, 1, '#fff0a0');
      else { rect(cx, b.x - 1, b.y, 3, 3, n.c[1] || '#f5f3ee'); rect(cx, b.x - 1, b.y, 3, 1, n.c[0]); }
    });
  }
  if (e && ITEMS[e.id].neck) {
    const A = off(J.chest, k.tf, 0.3, 0.2), l = k.P(off(A, k.tr, -0.45)), r = k.P(off(A, k.tr, 0.45)), bk = k.P(off(A, k.tf, -0.4, 0.2));
    k.at(A, 0.06, (cx) => { line(cx, l.x, l.y, bk.x, bk.y, e.c[0], 1); line(cx, r.x, r.y, bk.x, bk.y, e.c[0], 1); for (const q of [l, r]) { rect(cx, q.x - 1, q.y - 1, 2, 2, e.c[0]); rect(cx, q.x - 1, q.y - 1, 1, 1, e.c[1] || e.c[0]); } }, (cx) => { for (const q of [l, r]) rect(cx, q.x - 2, q.y - 2, 4, 4, k.OUT); });
  }
}

// ---------------------------------------------------------------- bags
function bagDetails(k, p, W) {
  const bag = W.bag; if (!bag) return;
  const J = p.J, it = ITEMS[bag.id], c0 = bag.c[0], c1 = bag.c[1] || shade(c0, 0.3), dk = shade(c0, -0.25), strap = shade(c0, -0.35);
  const hand = p.d.hand || 1;
  const straps = (pts, col = strap, w = 1) => { if (k.front) k.at(J.chest, 0.04, (cx) => { for (const [a, b] of pts) { const A = k.P(a), B = k.P(b); line(cx, A.x, A.y, B.x, B.y, col, w); } }); };
  switch (it.id) {
    case 'backpack': case 'miniBackpack': case 'hikingPack': case 'gymSack': case 'oneStrap': {
      const big = it.size === 'big', mini = it.size === 'mini', sack = it.id === 'gymSack', one = it.oneStrap;
      const w = mini ? 5 : big ? 9 : sack ? 7 : 8, h = mini ? 6 : big ? 12 : sack ? 7 : 9;
      let A = off(J.chest, k.tf, -(0.62 + (big ? 0.12 : 0)), big ? -0.15 : -0.45);
      if (one) A = off(off(J.chest, k.tf, -0.55, -0.8), k.tr, -hand * 0.45);
      const a = k.P(A), x0 = Math.round(a.x - w / 2), y0 = Math.round(a.y - h / 2);
      k.at(A, 0, (cx) => {
        if (sack) { rect(cx, x0, y0, w, h, c0); rect(cx, x0, y0, w, 1, dk); rect(cx, x0 + 1, y0 + h - 2, w - 2, 1, c1); return; }
        rect(cx, x0, y0, w, h, c0); rect(cx, x0, y0 + h - 1, w, 1, dk);
        rect(cx, x0, y0, w, mini ? 2 : 3, dk); rect(cx, x0 + 1, y0 + (mini ? 1 : 2), w - 2, 1, c1);          // the flap and its zip
        if (!mini) rect(cx, x0 + 1, y0 + h - 3, w - 2, 1, shade(c0, 0.18));                                  // front pocket
        if (big) { rect(cx, x0, y0 - 2, w, 2, c1); rect(cx, x0 - 1, y0 + 4, 1, 3, '#7fd8d0'); }              // roll top, a bottle on the side
      }, (cx) => rect(cx, x0 - 1, y0 - (big ? 3 : 1), w + 2, h + (big ? 4 : 2), k.OUT));
      // straps over the shoulders (from the front); the gym sack's cords cross to the corners
      const lo = (s) => off(off(J.chest, k.tf, 0.2), k.tr, s * 0.5, -0.75);
      if (sack) straps([[J.sh[-1], off(J.hipC, k.tr, 0.55, 0.2)], [J.sh[1], off(J.hipC, k.tr, -0.55, 0.2)]], '#f5f3ee');
      else if (one) straps([[J.sh[-hand], lo(-hand)]], shade(c0, -0.15), 2);
      else straps([[J.sh[-1], lo(-1)], [J.sh[1], lo(1)]], shade(c0, -0.15), 2);
      // from the front a pack still shows: its top over the shoulders, behind the head
      if (k.front && !mini && !one) { const T = k.P(off(J.shC, k.tf, -0.6, big ? 0.6 : 0.25)); k.at(off(J.shC, k.tf, -0.6), 0.002, (cx) => { rect(cx, T.x - w / 2, T.y - 2, w, 3, big ? c1 : c0); }, (cx) => rect(cx, T.x - w / 2 - 1, T.y - 3, w + 2, 5, k.OUT)); }
      break;
    }
    case 'sling': case 'chestSling': case 'messenger': {
      const s = -hand, chest = it.chest;
      const pouch = chest ? off(J.chest, k.tf, 0.42, -0.15) : off(off(J.hipC, k.br, s * ((p.d.hipHalf || 0.5) + 0.45)), k.bf, 0.1, 0.5);
      const q = k.P(pouch), w = it.id === 'messenger' ? 6 : chest ? 5 : 4, h = it.id === 'messenger' ? 5 : chest ? 3 : 3;
      straps([[J.sh[-s], chest ? pouch : off(J.hipC, k.br, s * 0.4, 0.45)]]);
      if (!k.front || chest) k.at(J.chest, 0.04, (cx) => { const A = k.P(J.sh[-s]), B = k.P(off(J.hipC, k.br, s * 0.4, 0.45)); if (!k.front) line(cx, A.x, A.y, B.x, B.y, strap, 1); });
      if (chest && !k.front) break;
      k.at(pouch, 0.05, (cx) => { rect(cx, q.x - w / 2, q.y - h / 2, w, h, c0); rect(cx, q.x - w / 2, q.y - h / 2, w, 1, it.id === 'messenger' ? dk : c1); if (it.id === 'messenger') rect(cx, q.x - w / 2, q.y - h / 2 + 1, w, 2, dk); }, (cx) => rect(cx, q.x - w / 2 - 1, q.y - h / 2 - 1, w + 2, h + 2, k.OUT));
      break;
    }
    case 'tote': {
      const s = -hand, A = off(off(J.hipC, k.br, s * ((p.d.hipHalf || 0.5) + 0.55)), k.bf, -0.05, 0.4), q = k.P(A), sh = k.P(J.sh[s]);
      k.at(A, 0.05, (cx) => { line(cx, q.x - 1, q.y - 3, sh.x, sh.y, dk, 1); rect(cx, q.x - 2, q.y - 2, 5, 6, c0); rect(cx, q.x - 2, q.y + 1, 5, 1, c1); }, (cx) => rect(cx, q.x - 3, q.y - 3, 7, 8, k.OUT));
      break;
    }
    case 'fannyPack': {
      if (!k.front) { k.at(J.hipC, 0.01, (cx) => { const A = k.P(off(J.hipC, k.br, -0.6, 0.2)), B = k.P(off(J.hipC, k.br, 0.6, 0.2)); line(cx, A.x, A.y, B.x, B.y, strap, 1); }); break; }
      const A = off(J.hipC, k.bf, 0.5, 0.25), q = k.P(A);
      k.at(A, 0.02, (cx) => { rect(cx, q.x - 3, q.y - 1, 6, 3, c0); rect(cx, q.x - 2, q.y - 1, 4, 1, c1); }, (cx) => rect(cx, q.x - 4, q.y - 2, 8, 5, k.OUT));
      break;
    }
    case 'duffel': {
      const s = -(p.look.itemHand || hand), H = J.hand[s], A = off({ x: H.x, y: H.y, z: H.z - 0.6 }, k.br, s * 0.25), q = k.P(A), h = k.P(H);
      const sf = k.P(off(A, k.tf, 1)), ang = Math.atan2(sf.y - q.y, sf.x - q.x);
      k.at(A, 0.03, (cx) => { line(cx, h.x, h.y, q.x, q.y - 1, dk, 1); ellipse(cx, q.x, q.y, 5.5, 2.8, ang, (u, v) => (Math.abs(u) > 0.78 ? c1 : v < -0.5 ? shade(c0, 0.2) : Math.abs(u) < 0.12 ? dk : c0)); }, (cx) => ellipse(cx, q.x, q.y, 6.5, 3.8, ang, k.OUT));
      break;
    }
  }
}

// ---------------------------------------------------------------- carried things (new items; the classic
// phone / cup / camera / towel / board are drawn by draw-player.js itemPart)
function heldDetails(k, p, W) {
  const L = p.look, h0 = W.held; if (!h0) return;
  const it = ITEMS[h0.id]; if (!it || ['phone', 'cup', 'camera', 'towel', 'surfboard'].includes(it.id)) return;
  if (L.item !== it.item) return;                       // (something else took the hand: the menu's phone, a bought cup)
  const J = p.J, s = L.itemHand || 1, H = J.hand[s], q = k.P(H), c0 = h0.c?.[0] || '#1f2030', c1 = h0.c?.[1] || '#f5f3ee';
  const O = k.OUT;
  switch (it.id) {
    case 'bottle': k.at(H, 0.05, (cx) => { rect(cx, q.x - 1, q.y - 4, 2, 6, c0); rect(cx, q.x - 1, q.y - 5, 2, 1, c1); rect(cx, q.x - 1, q.y - 3, 1, 2, shade(c0, 0.35)); }, (cx) => rect(cx, q.x - 2, q.y - 6, 4, 8, O)); break;
    case 'speaker': k.at(H, 0.05, (cx) => { rect(cx, q.x - 4, q.y, 8, 4, c0); rect(cx, q.x - 3, q.y + 1, 2, 2, c1); rect(cx, q.x + 1, q.y + 1, 2, 2, c1); rect(cx, q.x - 4, q.y, 8, 1, shade(c0, 0.3)); }, (cx) => rect(cx, q.x - 5, q.y - 1, 10, 6, O)); break;
    case 'cooler': k.at(H, 0.05, (cx) => { rect(cx, q.x - 3, q.y + 1, 7, 5, c0); rect(cx, q.x - 3, q.y + 1, 7, 1, c1); line(cx, q.x, q.y - 1, q.x, q.y + 1, '#45475a', 1); }, (cx) => rect(cx, q.x - 4, q.y, 9, 7, O)); break;
    case 'chair': k.at(H, 0.05, (cx) => { rect(cx, q.x - 1, q.y, 3, 8, c1); rect(cx, q.x, q.y + 1, 1, 6, c0); }, (cx) => rect(cx, q.x - 2, q.y - 1, 5, 10, O)); break;
    case 'clipboard': k.at(H, 0.05, (cx) => { rect(cx, q.x - 2, q.y - 3, 4, 5, c0); rect(cx, q.x - 1, q.y - 2, 2, 3, c1); rect(cx, q.x - 1, q.y - 3, 2, 1, '#9a9aa6'); }, (cx) => rect(cx, q.x - 3, q.y - 4, 6, 7, O)); break;
    case 'takeout': k.at(H, 0.05, (cx) => { rect(cx, q.x - 2, q.y, 4, 4, c0); rect(cx, q.x - 2, q.y + 1, 4, 1, c1); line(cx, q.x - 1, q.y - 1, q.x + 1, q.y - 1, shade(c0, -0.3), 1); }, (cx) => rect(cx, q.x - 3, q.y - 2, 6, 7, O)); break;
    case 'gimbal': { const t = k.P(off(off(H, k.tf, 0.6), k.tr, 0, 1.2)); k.at(H, 0.3, (cx) => { line(cx, q.x, q.y, t.x, t.y, '#26283a', 1); rect(cx, t.x - 1, t.y - 2, 3, 2, '#3a3550'); rect(cx, t.x, t.y - 2, 1, 1, '#9fe8ff'); }, (cx) => { line(cx, q.x, q.y, t.x, t.y, O, 3); rect(cx, t.x - 2, t.y - 3, 5, 4, O); }); break; }
    case 'skateboard': {
      if (p.npc?.vehicle === 'skate') break;
      const A = k.P(off(off(H, k.tf, 0.9), k.tr, s * 0.25, 0.1)), B = k.P(off(off(H, k.tf, -0.9), k.tr, s * 0.25, 0.1));
      k.at(H, 0.04, (cx) => { line(cx, A.x, A.y, B.x, B.y, c0, 3); line(cx, A.x, A.y, B.x, B.y, shade(c0, -0.35), 1); rect(cx, A.x, A.y + 1, 1, 1, '#f5f3ee'); rect(cx, B.x, B.y + 1, 1, 1, '#f5f3ee'); }, (cx) => line(cx, A.x, A.y, B.x, B.y, O, 5));
      break;
    }
    case 'umbrella': {
      if (h0.v?.open) {
        const T = { x: H.x, y: H.y, z: (J.head?.z || H.z + 2) + 1.4 }, t = k.P(T);
        k.at(J.head || H, 0.6, (cx) => {
          line(cx, q.x, q.y, t.x, t.y + 3, '#26283a', 1);
          ellipse(cx, t.x, t.y, 9, 4.5, 0, (u, v) => (v > 0.55 ? shade(c0, -0.25) : Math.round(Math.atan2(v, u) * 2.2) % 2 ? c1 : c0));
          rect(cx, t.x, t.y - 4, 1, 1, '#26283a');
        }, (cx) => ellipse(cx, t.x, t.y, 10, 5.5, 0, O));
      } else {
        const T = k.P(off(off(H, k.tf, -1.2), k.tr, 0, 1.6));
        k.at(H, 0.04, (cx) => { line(cx, q.x, q.y, T.x, T.y, c0, 2); line(cx, q.x, q.y, (q.x + T.x) / 2, (q.y + T.y) / 2, c1, 1); }, (cx) => line(cx, q.x, q.y, T.x, T.y, O, 4));
      }
      break;
    }
  }
}

// ---------------------------------------------------------------- the body hook
// draw-player.js buildParts: wearParts(parts, p, cam, { proj, depth, OUT }) once the body pieces are in
export function wearParts(parts, p, cam, K) {
  const W = p.look.wear; if (!W || !p.J?.chest) return;
  const k = kit(parts, p, cam, K);
  topDetails(k, p, W);
  bottomDetails(k, p, W);
  shoeDetails(k, p, W);
  gearDetails(k, p, W);
  bagDetails(k, p, W);
  heldDetails(k, p, W);
}

// ---------------------------------------------------------------- the head hook
// draw-player.js drawHead asks headGear(look) once per head: { hideHair, o(...), f(...) }
//   hideHair: don't draw the hair cap / spikes / bangs (durag, beanie, helmet, hood up); long hair and
//             ponytails still fall out from under it
//   o(ctx, p, c, R, hf, hr, H): outlines (brims, tails, helmet, hood), during the outline pass
//   f(ctx, p, c, R, hf, hr, H): fills, after the hair, before the eyes
const NONE = { hideHair: false, o() {}, f() {} };
const cache = new WeakMap();
export function headGear(L) {
  const W = L.wear; if (!W) return null;
  let g = cache.get(W); if (g) return g;
  const head = W.head, eyes = W.eyes, ears = W.ears && !ITEMS[W.ears.id].neck ? W.ears : null;
  if (!head && !eyes && !ears) { cache.set(W, NONE); return NONE; }
  const hi = head ? ITEMS[head.id] : null;
  g = { hideHair: !!hi?.hideHair, o: (ctx, p, c, R, hf, hr, H) => headOutline(ctx, p, c, R, hf, hr, H, head), f: (ctx, p, c, R, hf, hr, H) => headFill(ctx, p, c, R, hf, hr, H, head, eyes, ears) };
  cache.set(W, g);
  return g;
}
const brimAt = (c, R, d, k = 0.95) => ({ x: c.x + d.x * R * k, y: c.y + d.y * R * 0.6 - 1 });
const tails = (p, c, R, hf) => {
  const lag = p.hair || { x: 0, y: 0, z: 0 }, lx = lag.x * PPF * 1.4, ly = lag.y * PPF * 1.4 - lag.z * PPF;
  const tb = { x: c.x - hf.x * R * 0.85, y: c.y - hf.y * R * 0.65 };
  return [[tb, { x: tb.x - hf.x * 6 + lx * 2.2, y: tb.y - hf.y * 5 + ly * 2.2 + 3 }], [{ x: tb.x + 1, y: tb.y }, { x: tb.x - hf.x * 5 + lx * 1.8 + 1, y: tb.y - hf.y * 4 + ly * 1.8 + 4 }]];
};
function headOutline(ctx, p, c, R, hf, hr, H, head) {
  if (!head) return;
  const O = '#2a1c36', ang = Math.atan2(hf.y, hf.x) + Math.PI / 2;
  switch (head.id) {
    case 'cap': case 'trucker': case 'visor': { const b = brimAt(c, R, hf); ellipse(ctx, b.x, b.y, R * 0.7 + 1, R * 0.45 + 1, ang, O); break; }
    case 'capBack': { const b = brimAt(c, R, { x: -hf.x, y: -hf.y }, 1.6); ellipse(ctx, b.x, b.y, R * 0.63 + 1, R * 0.405 + 1, ang, O); break; }
    case 'capSide': { const b = brimAt(c, R, hr, 0.95); ellipse(ctx, b.x, b.y, R * 0.68 + 1, R * 0.42 + 1, Math.atan2(hr.y, hr.x) + Math.PI / 2, O); break; }
    case 'bucket': ellipse(ctx, c.x, c.y - R * 0.3, R * 1.35 + 1, R * 1.05 + 1, 0, O); break;
    case 'sunHat': ellipse(ctx, c.x, c.y - R * 0.35, R * 1.75 + 1, R * 1.3 + 1, 0, O); break;
    case 'panama': ellipse(ctx, c.x, c.y - R * 0.4, R * 1.3 + 1, R * 0.95 + 1, 0, O); break;
    case 'helmet': disc(ctx, H.capX, H.capY + 0.5, R * 1.06 + 1, O); break;
    case 'hood': disc(ctx, c.x, c.y - 0.5, R * 1.14 + 1, O); break;
    case 'durag': case 'bandana': for (const [a, b] of tails(p, c, R, hf).slice(0, head.id === 'durag' ? 2 : 1)) line(ctx, a.x, a.y, b.x, b.y, O, head.id === 'durag' ? 4 : 3); break;
  }
}
function eyesOf(p, c, R, hf, hr) {
  const nod = (p.ov && p.ov.nod) || 0, out = [];
  for (const side of [-1, 1]) {
    const dx = hf.x * 0.8 + hr.x * side * 0.62, dy = hf.y * 0.8 + hr.y * side * 0.62;
    if (dy < -0.12) continue;
    out.push({ side, x: Math.round(c.x + dx * R * 0.6), y: Math.round(c.y + dy * R * 0.45 + 1 + nod * 1.5) });
  }
  return out;
}
function headFill(ctx, p, c, R, hf, hr, H, head, eyes, ears) {
  const L = p.look, ang = Math.atan2(hf.y, hf.x) + Math.PI / 2;
  if (head) {
    const c0 = head.c?.[0] || '#1f2030', c1 = head.c?.[1] || shade(c0, -0.2);
    switch (head.id) {
      case 'cap': case 'capBack': case 'capSide': case 'trucker': {
        const back = head.id === 'capBack', dir = back ? { x: -hf.x, y: -hf.y } : head.id === 'capSide' ? hr : hf;
        const b = brimAt(c, R, dir, back ? 1.6 : 0.95), bang = Math.atan2(dir.y, dir.x) + Math.PI / 2, sm = back ? 0.9 : 1;
        const brim = () => ellipse(ctx, b.x, b.y, R * 0.7 * sm, R * 0.45 * sm, bang, shade(head.id === 'trucker' ? c1 : c1 === c0 ? c0 : c1, -0.1));
        if (back) brim();
        disc(ctx, H.capX, H.capY, R * 0.92, head.id === 'trucker' ? c1 : c0);
        if (head.id === 'trucker' && hf.y > -0.5) disc(ctx, H.capX + hf.x * R * 0.32, H.capY + hf.y * R * 0.22, R * 0.6, c0);
        if (!back) brim();
        rect(ctx, H.capX - 1, H.capY - R * 0.5, 2, 1, shade(head.id === 'trucker' ? c1 : c0, 0.3));
        if (head.id === 'capBack' && hf.y > -0.3) rect(ctx, H.capX + hf.x * R * 0.6 - 1, H.capY + hf.y * R * 0.4, 2, 1, shade(c0, -0.35));   // the snap gap
        break;
      }
      case 'visor': {
        const b = brimAt(c, R, hf);
        line(ctx, c.x - hr.x * R * 0.95, c.y - hr.y * R * 0.6 - 2, c.x + hr.x * R * 0.95, c.y + hr.y * R * 0.6 - 2, c1, 2);
        ellipse(ctx, b.x, b.y, R * 0.7, R * 0.45, ang, c0);
        break;
      }
      case 'bucket': ellipse(ctx, c.x, c.y - R * 0.3, R * 1.35, R * 1.05, 0, c0); disc(ctx, c.x, c.y - R * 0.45, R * 0.8, shade(c0, -0.14)); rect(ctx, c.x - 2, c.y - R * 0.85, 2, 1, shade(c0, 0.3)); break;
      case 'beanie': case 'fisherBeanie': {
        const fish = head.id === 'fisherBeanie', r = fish ? R * 0.74 : R * 0.98, cy = H.capY - (fish ? R * 0.32 : 1);
        disc(ctx, H.capX, cy, r, c0);
        const by = cy + r * 0.55;
        line(ctx, H.capX - r * 0.95, by, H.capX + r * 0.95, by, shade(c0, -0.18), 2);
        for (let x = -3; x <= 3; x += 2) rect(ctx, H.capX + x, by - 1, 1, 1, shade(c0, -0.3));
        rect(ctx, H.capX - 2, cy - r * 0.55, 2, 1, shade(c0, 0.3));
        break;
      }
      case 'durag': {
        for (const [a, b] of tails(p, c, R, hf)) line(ctx, a.x, a.y, b.x, b.y, shade(c0, -0.12), 2);
        disc(ctx, H.capX, H.capY, R * 0.98, c0);
        line(ctx, H.capX - hf.x * R * 0.8, H.capY - hf.y * R * 0.6, H.capX + hf.x * R * 0.6, H.capY + hf.y * R * 0.4, shade(c0, -0.18), 1);   // the seam
        rect(ctx, H.capX - R * 0.45, H.capY - R * 0.5, 2, 1, shade(c0, 0.5)); rect(ctx, H.capX - R * 0.55, H.capY - R * 0.3, 1, 1, shade(c0, 0.5));   // sheen
        if (hf.y > -0.3) line(ctx, c.x - hr.x * R * 0.9, c.y - hr.y * R * 0.6 - 1, c.x + hr.x * R * 0.9, c.y + hr.y * R * 0.6 - 1, shade(c0, -0.25), 1);
        break;
      }
      case 'bandana': {
        const [a, b] = tails(p, c, R, hf)[0]; line(ctx, a.x, a.y, b.x, b.y, c0, 1);
        disc(ctx, H.capX, H.capY, R * 0.95, c0);
        for (const [dx, dy] of [[-2, -2], [2, -1], [0, 1], [-3, 1], [3, 2]]) rect(ctx, H.capX + dx, H.capY + dy, 1, 1, c1);
        disc(ctx, a.x, a.y, 1.2, shade(c0, -0.2));
        break;
      }
      case 'sunHat': ellipse(ctx, c.x, c.y - R * 0.35, R * 1.75, R * 1.3, 0, (u, v) => ((Math.round(u * 9) + Math.round(v * 7)) % 4 === 0 ? shade(c0, -0.12) : c0)); disc(ctx, c.x, c.y - R * 0.55, R * 0.78, shade(c0, -0.08)); ellipse(ctx, c.x, c.y - R * 0.3, R * 0.8, R * 0.5, 0, (u, v) => (v > 0.4 ? c1 : null)); break;
      case 'panama': ellipse(ctx, c.x, c.y - R * 0.4, R * 1.3, R * 0.95, 0, c0); disc(ctx, c.x, c.y - R * 0.6, R * 0.72, shade(c0, -0.1)); ellipse(ctx, c.x, c.y - R * 0.45, R * 0.74, R * 0.5, 0, (u, v) => (v > 0.45 ? c1 : null)); break;
      case 'helmet': {
        disc(ctx, H.capX, H.capY + 0.5, R * 1.06, c0);
        for (const dx of [-2, 0, 2]) line(ctx, H.capX + dx, H.capY - R * 0.6, H.capX + dx, H.capY - R * 0.1, shade(c0, -0.35), 1);
        rect(ctx, H.capX - R * 0.5, H.capY - R * 0.7, 2, 1, shade(c0, 0.4));
        if (hf.y > -0.3) line(ctx, c.x - hr.x * R * 0.95, c.y - hr.y * R * 0.6 - 1, c.x + hr.x * R * 0.95, c.y + hr.y * R * 0.6 - 1, c1, 1);
        break;
      }
      case 'hood': {
        disc(ctx, c.x, c.y - 0.5, R * 1.14, c0);
        if (hf.y > -0.4) { const fx = c.x + hf.x * R * 0.38, fy = c.y + hf.y * R * 0.3 + 1; disc(ctx, fx, fy, R * 0.74, shade(c0, -0.35)); disc(ctx, fx, fy, R * 0.64, L.skin || '#d39a72'); rect(ctx, fx - 2, fy + R * 0.7, 1, 2, '#f5f3ee'); rect(ctx, fx + 1, fy + R * 0.7, 1, 2, '#f5f3ee'); }
        else rect(ctx, c.x - 1, c.y - R * 0.6, 2, 1, shade(c0, 0.3));
        break;
      }
      case 'shadesUp': { const y = H.capY - R * 0.35 + hf.y * R * 0.25, x = H.capX + hf.x * R * 0.3; rect(ctx, x - 4, y, 3, 2, c0); rect(ctx, x + 1, y, 3, 2, c0); rect(ctx, x - 1, y, 2, 1, c1); rect(ctx, x - 3, y, 1, 1, '#6a7aa0'); break; }
    }
  }
  if (ears) {
    const e = ears, retro = e.id === 'retroPhones', band = retro ? '#d8dde8' : e.c[0], pad = retro ? '#ff9a3a' : e.c[0];
    line(ctx, c.x - hr.x * R, c.y - hr.y * R * 0.7 - 2, c.x + hr.x * R, c.y + hr.y * R * 0.7 - 2, band, 1);
    for (const s of [-1, 1]) { const x = c.x + hr.x * s * R, y = c.y + hr.y * s * R * 0.7; if (retro) rect(ctx, x - 1, y - 1, 2, 2, pad); else { rect(ctx, x - 1, y - 1, 3, 3, pad); rect(ctx, x, y, 1, 1, e.c[1] || '#ff6f9a'); } }
  }
  // eyewear the plain puppet doesn't do: a sport band across both lenses, clear frames (the eyes are drawn
  // inside them afterwards); tinted shades are the puppet's own glasses (look.glasses + glassesTint)
  if (eyes && (eyes.id === 'sportShades' || eyes.id === 'glasses')) {
    const E = eyesOf(p, c, R, hf, hr), fc = eyes.id === 'glasses' ? eyes.c[0] : eyes.c[1] || '#1f2030';
    if (eyes.id === 'sportShades') { if (E.length === 2) line(ctx, E[0].x - 2, E[0].y - 1, E[1].x + 1, E[1].y - 1, fc, 2); else for (const q of E) line(ctx, q.x - 3, q.y - 1, q.x + 2, q.y - 1, fc, 2); }
    else for (const q of E) { rect(ctx, q.x - 2, q.y - 2, 4, 1, fc); rect(ctx, q.x - 2, q.y + 2, 4, 1, fc); rect(ctx, q.x - 2, q.y - 2, 1, 5, fc); rect(ctx, q.x + 1, q.y - 2, 1, 5, fc); }
  }
}
