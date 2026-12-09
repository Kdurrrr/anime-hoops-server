// Anime-style pixel puppet on top of the procedural skeleton (player and pedestrians).
// Every body part is its own primitive placed on its joints, depth-sorted per frame and
// drawn in two passes (outline, then fill) so only the outer silhouette is outlined.
import { PPF, HZ, SUN } from './config.js';
import { BALL_R, fwd, rgt } from './rig.js';
import { line, disc, ellipse, rect, ring, tri, shade } from './pixel.js';
import { pixelText } from './court.js';
import { drawBike } from './structures.js';
import { wearParts, headGear } from './wardrobe/draw.js';

const OUT = '#2a1c36';
const LIGHT = { x: -0.6, y: -0.8 };

const proj = (j, cam) => ({ x: j.x * PPF - cam.x, y: (j.y - j.z * HZ) * PPF - cam.y });
const depth = (j) => j.z + HZ * j.y;
const mid = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 });
const sub = (a, b, t0, t1) => { const p = (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }); return [p(t0), p(t1)]; };
const headR = (p) => (p.look.mannequin ? p.d.headR : p.look.chibi || 0.82);
const WK = { proj, depth, OUT };                  // (what the wardrobe's pieces need from here)

function seg(parts, a, b, w, color, cam, dz = 0) {
  const A = proj(a, cam), B = proj(b, cam);
  parts.push({ d: depth(mid(a, b)) + dz, o: (c) => line(c, A.x, A.y, B.x, B.y, OUT, w + 2), f: (c) => line(c, A.x, A.y, B.x, B.y, color, w) });
}
function headCentre(p) { return p.look.mannequin ? p.J.head : { x: p.J.head.x, y: p.J.head.y, z: p.J.head.z + 0.5 }; }

// ---------------------------------------------------------------- grey development mannequin
// Neutral grey, every segment readable on its own: pelvis and chest are separate shells (so
// hip/shoulder twist shows), ball joints at shoulders/elbows/wrists/hips/knees/ankles, mitt
// hands aligned to the forearm, wedge feet that point where the foot points, and a visor band
// on the head so the facing direction is always obvious.
const MQ_GRAY = { base: '#a3a5b0', lit: '#cdcfd8', mid: '#8d8f9b', dark: '#70727e', joint: '#545663', visor: '#353742', face: '#bcbec8', out: '#262732', edge: '#4b4d59', limb: '#979aa6', limb2: '#adafba', pelvis: '#7d7f8b' };
// the palette in use while one mannequin's pieces are built or drawn (a tinted mannequin - the
// opponent - gets its own: look.tint blends every shade toward that colour)
let MQ = MQ_GRAY;
const tints = new Map();
const hex = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
const mixHex = (a, b, k) => '#' + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * k).toString(16).padStart(2, '0')).join('');
function mqPalette(look) {
  if (!look.tint) return MQ_GRAY;
  const key = look.tint + (look.tintK ?? 0.3);
  if (!tints.has(key)) tints.set(key, Object.fromEntries(Object.entries(MQ_GRAY).map(([k, v]) => [k, k === 'out' ? v : mixHex(v, look.tint, look.tintK ?? 0.3)])));
  return tints.get(key);
}

function mqSeg(parts, a, b, w, cam, dz = 0, col = MQ.base) {
  const A = proj(a, cam), B = proj(b, cam);
  parts.push({
    d: depth(mid(a, b)) + dz,
    o: (c) => line(c, A.x, A.y, B.x, B.y, MQ.out, w + 2),
    f: (c) => { line(c, A.x, A.y, B.x, B.y, MQ.edge, w + 2); line(c, A.x, A.y, B.x, B.y, col, w); if (w >= 3) line(c, A.x - 1, A.y, B.x - 1, B.y, shade(col, 0.2), 1); },
  });
}
function mqJoint(parts, j, r, cam, dz = 0.03) {
  const c = proj(j, cam);
  parts.push({ d: depth(j) + dz, o: (cx) => disc(cx, c.x, c.y, r + 1, MQ.out), f: (cx) => { disc(cx, c.x, c.y, r, MQ.joint); if (r >= 1.5) rect(cx, c.x - 1, c.y - 1, 1, 1, MQ.mid); } });
}
function mqShell(parts, j, a, b, ang, cam, col, dz = 0, frontAng = null) {
  const c = proj(j, cam), hi = shade(col, 0.22), lo = shade(col, -0.25);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  parts.push({
    d: depth(j) + dz,
    o: (cx) => ellipse(cx, c.x, c.y, a + 1, b + 1, ang, MQ.out),
    f: (cx) => {
      ellipse(cx, c.x, c.y, a + 1, b + 1, ang, MQ.edge);
      ellipse(cx, c.x, c.y, a, b, ang, (u, v) => {
        const nx = u * ca - v * sa, ny = u * sa + v * ca, lit = nx * LIGHT.x + ny * LIGHT.y;
        return lit > 0.45 ? hi : lit < -0.45 ? lo : col;
      });
      if (frontAng != null) { const fx = Math.cos(frontAng), fy = Math.sin(frontAng); rect(cx, c.x + fx * b * 0.55, c.y + fy * b * 0.55 - 1, 1, 2, MQ.lit); }
    },
  });
}

function buildMannequinParts(p, cam) {
  const pal = mqPalette(p.look);
  MQ = pal;
  const parts = buildMannequin(p, cam);
  MQ = MQ_GRAY;
  // (pieces of several athletes can be interleaved when drawn: each draws with its own palette)
  if (pal !== MQ_GRAY) for (const q of parts) {
    const o = q.o, f = q.f;
    if (o) q.o = (cx) => { MQ = pal; o(cx); MQ = MQ_GRAY; };
    q.f = (cx) => { MQ = pal; f(cx); MQ = MQ_GRAY; };
  }
  return parts;
}
function buildMannequin(p, cam) {
  const J = p.J, d = p.d, parts = [];
  // limb thickness follows build (weight for height); hands follow hand size
  const build = Math.sqrt(d.mass / (d.kH * d.kH)), T = (px) => Math.max(1, Math.round(px * (0.7 + 0.3 * build))), hs = d.handScale || 1;
  for (const ft of p.feet) {
    const ankle = J.ankle[ft.side], fa = ft.yaw;
    const c = proj({ x: ft.x + Math.cos(fa) * 0.08, y: ft.y + Math.sin(fa) * 0.08, z: ft.z + 0.08 }, cam);
    const a = d.footLen * 0.5 * PPF, bb = 0.2 * PPF;
    parts.push({
      d: depth(ft) - 0.05,
      o: (cx) => ellipse(cx, c.x, c.y, a + 1, bb + 1, fa, MQ.out),
      f: (cx) => ellipse(cx, c.x, c.y, a, bb, fa, (u, v) => (u > 0.45 ? MQ.lit : u < -0.55 ? MQ.dark : v > 0.4 ? MQ.mid : MQ.base)),
    });
    mqJoint(parts, ankle, 1.3, cam);
  }
  for (const s of [-1, 1]) {
    mqSeg(parts, J.hip[s], J.knee[s], T(4), cam, 0, MQ.limb);
    mqSeg(parts, J.knee[s], J.ankle[s], T(3), cam, 0, MQ.limb2);
    mqJoint(parts, J.knee[s], 1.8, cam);
  }
  // pelvis follows the hips, chest follows the shoulders: the gap between them shows the twist
  mqShell(parts, { x: J.hipC.x, y: J.hipC.y, z: J.hipC.z - 0.1 }, (d.hipHalf + 0.2) * PPF, 0.4 * PPF, p.bodyFacing + Math.PI / 2, cam, MQ.pelvis);
  const abd = { x: (J.hipC.x + J.chest.x) / 2, y: (J.hipC.y + J.chest.y) / 2, z: (J.hipC.z + J.chest.z) / 2 };
  mqShell(parts, abd, 0.36 * PPF, 0.28 * PPF, (p.bodyFacing + p.torsoAng) / 2 + Math.PI / 2, cam, MQ.dark, 0.01);
  mqShell(parts, J.chest, d.shoulderHalf * 0.95 * PPF, 0.46 * PPF, p.torsoAng + Math.PI / 2, cam, MQ.base, 0.02, p.torsoAng);
  mqSeg(parts, J.shC, J.head, 3, cam, -0.05, MQ.dark);
  for (const s of [-1, 1]) {
    mqSeg(parts, J.sh[s], J.elbow[s], T(3), cam, 0, MQ.limb);
    mqSeg(parts, J.elbow[s], J.hand[s], T(2), cam, 0, MQ.limb2);
    mqJoint(parts, J.sh[s], 2.2, cam, 0.02);
    mqJoint(parts, J.elbow[s], 1.6, cam);
    // mitt hand along the forearm, thumb toward the body's front
    const e = J.elbow[s], h = J.hand[s];
    let dx = h.x - e.x, dy = h.y - e.y, dz = h.z - e.z, L = Math.hypot(dx, dy, dz) || 1;
    // wrist flex (a shooter's follow-through): the hand folds down over the wrist
    const wf = p.wrist?.[s] || 0;
    if (wf > 0) {
      const hl = Math.hypot(dx, dy) || 1, tx = (dx / hl) * 0.45, ty = (dy / hl) * 0.45, tz = -0.89;
      dx = dx / L + (tx - dx / L) * wf; dy = dy / L + (ty - dy / L) * wf; dz = dz / L + (tz - dz / L) * wf; L = Math.hypot(dx, dy, dz) || 1;
    }
    const palm = { x: h.x + (dx / L) * 0.22 * hs, y: h.y + (dy / L) * 0.22 * hs, z: h.z + (dz / L) * 0.22 * hs };
    const A = proj(h, cam), B = proj(palm, cam), ang = Math.atan2(B.y - A.y, B.x - A.x), c = proj(palm, cam);
    parts.push({
      d: depth(palm) + 0.04,
      o: (cx) => ellipse(cx, c.x, c.y, 0.28 * hs * PPF + 1, 0.19 * hs * PPF + 1, ang, MQ.out),
      f: (cx) => { ellipse(cx, c.x, c.y, 0.28 * hs * PPF, 0.19 * hs * PPF, ang, (u) => (u > 0.3 ? MQ.lit : MQ.base)); rect(cx, c.x - Math.sin(ang) * s * 2, c.y + Math.cos(ang) * s * 2, 1, 1, MQ.dark); },
    });
    mqJoint(parts, h, 1.1, cam, 0.035);
  }
  // head: grey sphere, lighter face plate + dark visor band on the side it's facing
  {
    const c = proj(J.head, cam), R = d.headR * PPF, hf = fwd(p.headAng), hr = rgt(p.headAng);
    parts.push({
      d: depth(J.head) + 0.2,
      o: (cx) => disc(cx, c.x, c.y, R + 1, MQ.out),
      f: (cx) => {
        disc(cx, c.x, c.y, R, MQ.base);
        disc(cx, c.x - 1, c.y - 1, R * 0.55, MQ.lit);
        const visible = hf.y > -0.55;
        const fx = c.x + hf.x * R * 0.55, fy = c.y + hf.y * R * 0.4;
        disc(cx, fx, fy, R * 0.55, visible ? MQ.face : MQ.mid);
        if (visible) line(cx, fx - hr.x * R * 0.55, fy - hr.y * R * 0.4 - 1, fx + hr.x * R * 0.55, fy + hr.y * R * 0.4 - 1, MQ.visor, 1);
        rect(cx, c.x + hf.x * R, c.y + hf.y * R * 0.8, 1, 1, MQ.lit);
      },
    });
  }
  if (p.ball) ballPart(parts, p.ball, cam);
  if (p.look.item) itemPart(parts, p, cam);        // (your phone, while the menu is open: main.js phoneStep)
  return parts;
}

function ballPart(parts, b, cam) {
  parts.push({ d: depth(b), o: () => {}, f: (cx) => drawBallSprite(cx, b, proj(b, cam)) });
}

// The ball sprite: squashes for a moment on each bounce, smears a little when moving fast,
// seams rotate with its spin, a lit highlight on the upper-left.
export function drawBallSprite(cx, b, c) {
  const R = BALL_R * PPF, sq = b.squash || 0;
  const sp = Math.hypot(b.vx || 0, b.vy || 0, b.vz || 0);
  if (sp > 11) {
    cx.globalAlpha = Math.min(0.35, (sp - 11) * 0.03);
    const k = 0.022 * PPF;
    disc(cx, c.x - (b.vx || 0) * k, c.y - ((b.vy || 0) - (b.vz || 0) * HZ) * k, R, '#e8742c');
    cx.globalAlpha = 1;
  }
  const a = R * (1 + sq * 0.35), bb = R * (1 - sq * 0.35);
  ellipse(cx, c.x, c.y + sq * 1.2, a + 1, bb + 1, 0, '#3b1a0c');
  ellipse(cx, c.x, c.y + sq * 1.2, a, bb, 0, (u, v) => (u * -0.6 + v * -0.8 > 0.55 ? '#ffa45e' : u * 0.6 + v * 0.8 > 0.6 ? '#c45a1e' : '#e8742c'));
  const s0 = b.spin || 0;
  line(cx, c.x - Math.cos(s0) * a, c.y - Math.sin(s0) * bb, c.x + Math.cos(s0) * a, c.y + Math.sin(s0) * bb, '#5a2a12', 1);
  const s1 = s0 + Math.PI / 2, w = Math.cos(s0 * 0.5) * 0.6;
  line(cx, c.x - Math.cos(s1) * a * w, c.y - Math.sin(s1) * bb, c.x + Math.cos(s1) * a * w, c.y + Math.sin(s1) * bb, '#6a3215', 1);
  rect(cx, c.x - 1, c.y - 2, 1, 1, '#ffd2a8');
}

// Shadow straight below the ball on the ground: shrinks and fades as the ball rises, so
// height reads instantly (low dribble / waist / held / overhead / in the air).
export function ballGroundShadow(ctx, b, cam, groundZ = 0) {
  const h = Math.max(0, b.z - BALL_R - groundZ);
  const k = Math.min(1, h / 12);
  const g = proj({ x: b.x, y: b.y, z: groundZ }, cam);
  ctx.globalAlpha = 0.5 * (1 - k * 0.75);
  ellipse(ctx, g.x, g.y + 1, BALL_R * PPF * (1.15 - k * 0.45), BALL_R * PPF * (0.6 - k * 0.25), 0, '#1a1424');
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- head
function hairShapes(p, c, R, hf, hr) {
  const L = p.look, lag = p.hair || { x: 0, y: 0, z: 0 };
  const lx = lag.x * PPF * 1.4, ly = lag.y * PPF * 1.4 - lag.z * PPF;
  const back = Math.atan2(-hf.y, -hf.x);
  const tris = [], discs = [];
  const capX = c.x - hf.x * R * 0.28, capY = c.y - hf.y * R * 0.22 - 1;
  const style = L.hairStyle || 'short';
  const capR = style === 'buzz' ? R * 0.9 : style === 'afro' ? R * 1.22 : R * 0.98;
  discs.push([capX, capY - (style === 'afro' ? 2 : 0), capR]);
  if (style === 'spiky') {
    for (let i = 0; i < 7; i++) {
      const a = back + (i / 6 - 0.5) * 3.6, len = R * (0.75 + ((i * 7) % 3) * 0.18);
      const bx = c.x + Math.cos(a) * R * 0.7, by = c.y + Math.sin(a) * R * 0.62 - 1;
      const tx = c.x + Math.cos(a) * (R + len) + lx * (0.6 + 0.2 * (i % 2)), ty = c.y + Math.sin(a) * (R + len) * 0.75 - R * 0.55 + ly;
      const wx = -Math.sin(a) * R * 0.42, wy = Math.cos(a) * R * 0.42;
      tris.push([bx - wx, by - wy, bx + wx, by + wy, tx, ty]);
    }
  } else if (style === 'long' || style === 'ponytail') {
    if (style === 'long') {
      // hair falls behind the head and down the back, swinging with the lag spring
      const bx = c.x - hf.x * R * 0.6, by = c.y - hf.y * R * 0.4;
      for (const s of [-1, 1]) tris.push([bx + hr.x * s * R * 0.95, by + hr.y * s * R * 0.7, bx - hr.x * s * R * 0.2, by - hr.y * s * R * 0.2, bx + hr.x * s * R * 0.7 + lx * 1.5, by + R * 1.9 + ly * 1.5]);
    } else {
      const bx = c.x - hf.x * R * 0.95, by = c.y - hf.y * R * 0.7 - 1;
      const sw = Math.sin((p.time || 0) * 6) * 2 * Math.min(1, Math.hypot(p.vel.x, p.vel.y) / 4);
      tris.push([bx - 2, by, bx + 2, by, bx - hf.x * R * 1.4 + lx * 2 + sw, by - hf.y * R * 1.0 + ly * 2 + R]);
      discs.push([bx, by, 2]);
    }
  } else if (style === 'bun') discs.push([capX - hf.x * R * 0.5, capY - R * 0.75, R * 0.45]);
  return { tris, discs, capX, capY };
}

function drawHead(ctx, p, c, R, hf, hr, outline) {
  const L = p.look, hair = L.hair, hairHi = shade(hair, 0.35), hairLo = shade(hair, -0.3);
  const H = hairShapes(p, c, R, hf, hr);
  // (a dressed look's headwear, ears and eyewear: src/wardrobe/draw.js; it can hide the hair under a durag,
  // beanie, helmet or hood - long hair and ponytails still fall out from under it)
  const WH = L.wear ? headGear(L) : null, hat = WH ? null : L.hat;
  const hairOn = !WH?.hideHair, tailsOn = hairOn || L.hairStyle === 'long' || L.hairStyle === 'ponytail';
  const capHat = hat && hat !== 'bucket';
  const tb = { x: c.x - hf.x * R * 0.9, y: c.y - hf.y * R * 0.7 };
  const lag = p.hair || { x: 0, y: 0, z: 0 };
  const lx = lag.x * PPF * 1.4, ly = lag.y * PPF * 1.4 - lag.z * PPF;
  if (outline) {
    disc(ctx, c.x, c.y, R + 1, OUT);
    if (hairOn) for (const [x, y, r] of H.discs) disc(ctx, x, y, r + 1, OUT);
    if (tailsOn) for (const s of H.tris) { tri(ctx, s[0], s[1] - 1, s[2], s[3] - 1, s[4], s[5] - 1, OUT); tri(ctx, s[0] - 1, s[1], s[2] + 1, s[3], s[4] + (s[4] > c.x ? 1 : -1), s[5], OUT); }
    if (L.headband) line(ctx, tb.x, tb.y, tb.x - hf.x * 6 + lx * 2.2, tb.y - hf.y * 5 + ly * 2.2 + 2, OUT, 4);
    if (hat === 'bucket') ellipse(ctx, c.x, c.y - R * 0.3, R * 1.35 + 1, R * 1.05 + 1, 0, OUT);
    if (capHat) ellipse(ctx, c.x + hf.x * R * 0.95, c.y + hf.y * R * 0.6 - 1, R * 0.7 + 1, R * 0.45 + 1, Math.atan2(hf.y, hf.x) + Math.PI / 2, OUT);
    if (WH) WH.o(ctx, p, c, R, hf, hr, H);
    return;
  }
  disc(ctx, c.x, c.y, R, L.skin);
  if (L.headband) {
    const t1 = { x: tb.x - hf.x * 6 + lx * 2.2, y: tb.y - hf.y * 5 + ly * 2.2 + 2 };
    line(ctx, tb.x, tb.y, t1.x, t1.y, L.headband, 2);
  }
  if (tailsOn) for (const s of H.tris) tri(ctx, s[0], s[1], s[2], s[3], s[4], s[5], hair);
  if (hairOn) for (const [x, y, r] of H.discs) disc(ctx, x, y, r, hair);
  if (tailsOn) for (const s of H.tris) tri(ctx, s[0], s[1], (s[0] + s[2]) / 2, (s[1] + s[3]) / 2, s[4], s[5], hairLo);
  if (hairOn && L.hairStyle === 'afro') for (let i = 0; i < 8; i++) rect(ctx, H.capX + Math.cos(i * 2.4) * R * 0.8, H.capY - 2 + Math.sin(i * 2.4) * R * 0.7, 1, 1, hairLo);
  const hx = H.capX - R * 0.35, hy = H.capY - R * 0.45;
  if (hairOn) { rect(ctx, hx, hy, 3, 1, hairHi); rect(ctx, hx - 1, hy + 1, 2, 1, hairHi); }
  const fb = { x: c.x + hf.x * R * 0.32, y: c.y + hf.y * R * 0.2 - 1 };
  if (L.headband) line(ctx, fb.x - hr.x * R * 0.95, fb.y - hr.y * R * 0.7, fb.x + hr.x * R * 0.95, fb.y + hr.y * R * 0.7, L.headband, 2);
  if (hairOn && hf.y > -0.35 && L.hairStyle !== 'buzz') {
    for (const s of [-0.5, 0, 0.5]) {
      const bx = fb.x + hr.x * R * s, by = fb.y + hr.y * R * s * 0.7 - 1;
      tri(ctx, bx - 2, by - 2, bx + 2, by - 2, bx + hf.x * 3 + s, by + 2 + hf.y * 2, hair);
    }
  }
  // hats sit over the hair
  if (hat === 'bucket') { ellipse(ctx, c.x, c.y - R * 0.3, R * 1.35, R * 1.05, 0, '#e8dcc0'); disc(ctx, c.x, c.y - R * 0.45, R * 0.8, '#d9c9a2'); }
  if (capHat) {
    disc(ctx, H.capX, H.capY, R * 0.92, L.hat);
    ellipse(ctx, c.x + hf.x * R * 0.95, c.y + hf.y * R * 0.6 - 1, R * 0.7, R * 0.45, Math.atan2(hf.y, hf.x) + Math.PI / 2, shade(L.hat, -0.2));
    rect(ctx, H.capX - 1, H.capY - R * 0.5, 2, 1, shade(L.hat, 0.3));
  }
  if (WH) WH.f(ctx, p, c, R, hf, hr, H);
  if (L.headphones && !WH) {
    line(ctx, c.x - hr.x * R, c.y - hr.y * R * 0.7 - 2, c.x + hr.x * R, c.y + hr.y * R * 0.7 - 2, '#1f2030', 1);
    for (const s of [-1, 1]) { rect(ctx, c.x + hr.x * s * R - 1, c.y + hr.y * s * R * 0.7 - 1, 3, 3, '#1f2030'); rect(ctx, c.x + hr.x * s * R, c.y + hr.y * s * R * 0.7, 1, 1, '#ff6f9a'); }
  }
  // eyes: only the ones pointing toward the camera are visible
  const blink = ((p.time || 0) + (p.look.blinkOff || 0)) % 3.3 < 0.12;
  const fierce = !!p.move;
  const nod = (p.ov && p.ov.nod) || 0;
  for (const side of [-1, 1]) {
    const dx = hf.x * 0.8 + hr.x * side * 0.62, dy = hf.y * 0.8 + hr.y * side * 0.62;
    if (dy < -0.12) continue;
    const ex = Math.round(c.x + dx * R * 0.6), ey = Math.round(c.y + dy * R * 0.45 + 1 + nod * 1.5);
    if (L.glasses) { rect(ctx, ex - 2, ey - 1, 4, 2, L.glassesTint || '#1a1424'); rect(ctx, ex - 1, ey - 1, 1, 1, '#6a7aa0'); continue; }
    if (blink || nod > 0.5) { rect(ctx, ex - 1, ey + 1, 2, 1, OUT); continue; }
    rect(ctx, ex - 1, ey - 1, 2, 1, OUT);
    rect(ctx, ex - 1, ey, 2, fierce ? 1 : 2, L.eyes);
    rect(ctx, ex - 1, ey, 1, 1, '#ffffff');
    rect(ctx, ex - 1 + (side > 0 ? 2 : -1), ey + 2, 1, 1, '#ff9aa8');
  }
  if (hf.y > 0.25) {
    const mx = Math.round(c.x + hf.x * R * 0.5), my = Math.round(c.y + hf.y * R * 0.72 + 1);
    const open = fierce || !p.grounded || p.mouthOpen;
    rect(ctx, mx, my, open ? 2 : 1, open ? 2 : 1, open ? '#7a2030' : OUT);
  }
}

// ---------------------------------------------------------------- held items
function itemPart(parts, p, cam) {
  const it = p.look.item, J = p.J;
  if (!it) return;
  const h = J.hand[p.look.itemHand || 1], hc = proj(h, cam);
  const f = fwd(p.facing);
  if (it === 'phone') parts.push({ d: depth(h) + 0.05, o: (c) => rect(c, hc.x - 2, hc.y - 3, 4, 5, OUT), f: (c) => { rect(c, hc.x - 1, hc.y - 2, 2, 3, p.npc?.usingPhone || (p.ov && p.ov.nod) ? '#9fe8ff' : '#3a3550'); } });
  if (it === 'cup') parts.push({ d: depth(h) + 0.05, o: (c) => rect(c, hc.x - 2, hc.y - 4, 4, 5, OUT), f: (c) => { rect(c, hc.x - 1, hc.y - 3, 2, 3, '#ffffff'); rect(c, hc.x - 1, hc.y - 3, 2, 1, '#ff6f9a'); rect(c, hc.x, hc.y - 5, 1, 2, '#ff9a4d'); } });
  if (it === 'bag') { const hp = proj({ x: J.hipC.x + rgt(p.torsoAng).x * 0.8, y: J.hipC.y + rgt(p.torsoAng).y * 0.8, z: J.hipC.z }, cam); parts.push({ d: depth(J.hipC) + 0.2, o: (c) => rect(c, hp.x - 3, hp.y - 3, 7, 7, OUT), f: (c) => { rect(c, hp.x - 2, hp.y - 2, 5, 5, '#c9a77a'); line(c, hp.x, hp.y - 2, hc.x, hc.y, '#7a5a3a', 1); } }); }
  if (it === 'camera') { const cc = p.ov && p.ov.hands ? hc : proj({ x: J.chest.x + f.x * 0.45, y: J.chest.y + f.y * 0.45, z: J.chest.z - 0.2 }, cam); parts.push({ d: depth(J.chest) + 0.4, o: (c) => rect(c, cc.x - 3, cc.y - 2, 6, 5, OUT), f: (c) => { rect(c, cc.x - 2, cc.y - 1, 4, 3, '#2a2a34'); rect(c, cc.x, cc.y, 1, 1, '#9fd4ff'); } }); }
  if (it === 'towel') { const sh = proj(J.sh[-1], cam); parts.push({ d: depth(J.sh[-1]) + 0.1, o: () => {}, f: (c) => { rect(c, sh.x - 2, sh.y - 1, 4, 8, '#ff6f9a'); rect(c, sh.x - 2, sh.y + 2, 4, 1, '#ffffff'); } }); }
  if (it === 'board') {
    const r = rgt(p.torsoAng), a0 = { x: h.x + f.x * 2.4 + r.x * 0.1, y: h.y + f.y * 2.4 + r.y * 0.1, z: h.z + 0.2 }, a1 = { x: h.x - f.x * 2.6, y: h.y - f.y * 2.6, z: h.z - 0.2 };
    const A = proj(a0, cam), B = proj(a1, cam);
    parts.push({ d: depth(h) + 0.1, o: (c) => line(c, A.x, A.y, B.x, B.y, OUT, 6), f: (c) => { line(c, A.x, A.y, B.x, B.y, '#7fe0d0', 4); line(c, A.x, A.y, B.x, B.y, '#ffffff', 1); } });
  }
}

// ---------------------------------------------------------------- full puppet
function buildParts(p, cam) {
  const J = p.J, L = p.look, d = p.d;
  const parts = [];
  const skin = L.skin, skinD = shade(L.skin, -0.22), skinL = shade(L.skin, 0.2);
  const top = L.top || 'jersey', bottom = L.bottom || 'shorts';
  // (a dressed look - src/wardrobe/dress.js - sets the optional fields: upperArm / foreArm sleeve colours,
  // thighW / shinW / armW widths, shortsLen / shortsW, legCol under shorts, torsoGrow)
  const upperArm = L.upperArm || (top === 'tee' || top === 'shirt' ? L.jersey : top === 'hoodie' ? L.jersey : skin);
  const foreArm = L.foreArm || (top === 'hoodie' ? L.jersey : skin);
  const torsoCol = top === 'none' ? skin : L.jersey;

  for (const ft of p.feet) {
    const s = ft.side, fa = ft.yaw ?? p.bodyFacing + s * 0.16;
    const c = proj({ x: ft.x, y: ft.y, z: ft.z }, cam);
    const fl = (p.d.footLen || 0.975) / 0.975, a = (L.shoes ? 0.5 : 0.42) * fl * PPF, bb = (L.shoes ? 0.24 : 0.2) * fl * PPF;
    const sh = L.shoes || skin;
    parts.push({
      d: depth(ft) - 0.05,
      o: (cx) => ellipse(cx, c.x, c.y, a + 1, bb + 1, fa, OUT),
      f: (cx) => ellipse(cx, c.x, c.y, a, bb, fa, (u, v) => (!L.shoes ? (u > 0.6 ? skinL : sh) : u > 0.55 ? '#ffffff' : u < -0.5 ? L.shoeAccent : Math.abs(v) > 0.6 ? shade(sh, -0.15) : sh)),
    });
  }
  const pants = bottom === 'pants';
  for (const s of [-1, 1]) {
    const hip = J.hip[s], knee = J.knee[s], ank = J.ankle[s];
    const [t0, t1] = sub(hip, knee, 0.5, 1);
    seg(parts, t0, t1, L.thighW || 4, pants ? L.shorts : L.legCol || skin, cam);
    seg(parts, hip, sub(hip, knee, 0, L.shortsLen ?? (bottom === 'skirt' ? 0.45 : 0.62))[1], L.shortsW ?? (bottom === 'skirt' ? 7 : 6), L.shorts, cam, 0.02);
    const [s0, s1] = sub(knee, ank, 0, 0.62);
    seg(parts, s0, s1, L.shinW || 3, pants ? L.shorts : L.legCol || skin, cam);
    const [k0, k1] = sub(knee, ank, 0.62, 1);
    seg(parts, k0, k1, L.shinW || 3, pants ? L.shorts : L.shoes ? L.socks : skin, cam);
  }
  {
    const c = proj({ x: J.hipC.x, y: J.hipC.y, z: J.hipC.z - 0.25 }, cam);
    const a = (d.hipHalf + (bottom === 'skirt' ? 0.5 : 0.36)) * PPF, bb = 0.45 * PPF, ang = p.bodyFacing + Math.PI / 2;
    parts.push({ d: depth(J.hipC), o: (cx) => ellipse(cx, c.x, c.y, a + 1, bb + 1, ang, OUT), f: (cx) => ellipse(cx, c.x, c.y, a, bb, ang, (u) => (Math.abs(u) > 0.78 && !pants ? L.trim : L.shorts)) });
  }
  {
    const c = proj(J.chest, cam);
    const tr = rgt(p.torsoAng), tf = fwd(p.torsoAng);
    const a = (d.shoulderHalf + 0.16) * PPF + (L.torsoGrow || 0), bb = 0.58 * PPF + (L.torsoGrow || 0), ang = p.torsoAng + Math.PI / 2;
    const hi = shade(torsoCol, 0.25), lo = shade(torsoCol, -0.3);
    const showNum = L.number != null && fwd(p.headAng).y < -0.2;
    parts.push({
      d: depth(J.chest),
      o: (cx) => ellipse(cx, c.x, c.y, a + 1, bb + 1, ang, OUT),
      f: (cx) => {
        ellipse(cx, c.x, c.y, a, bb, ang, (u, v) => {
          const nx = u * tr.x - v * tf.x, ny = u * tr.y - v * tf.y, lit = nx * LIGHT.x + ny * LIGHT.y;
          if (top === 'bikini') return Math.abs(v) < 0.35 && Math.abs(u) < 0.75 ? L.jersey : lit > 0.5 ? skinL : skin;
          if (top === 'jersey' || top === 'tank') { if (Math.abs(u) > 0.84) return L.trim; }
          if (top === 'shirt' && Math.abs(u) < 0.08) return shade(torsoCol, -0.2);
          return lit > 0.5 ? hi : lit < -0.45 ? lo : torsoCol;
        });
        if (showNum) pixelText(cx, String(L.number), Math.round(c.x - (String(L.number).length * 4 - 1) / 2), Math.round(c.y - 2), 1, L.trim);
      },
    });
    for (const s of [-1, 1]) {
      const sc = proj(J.sh[s], cam);
      parts.push({ d: depth(J.sh[s]) + 0.01, o: (cx) => disc(cx, sc.x, sc.y, 3, OUT), f: (cx) => disc(cx, sc.x, sc.y, 2, upperArm === skin ? skinL : upperArm) });
    }
  }
  for (const s of [-1, 1]) {
    seg(parts, J.sh[s], J.elbow[s], L.armW || 3, upperArm, cam);
    seg(parts, J.elbow[s], J.hand[s], L.armW || 3, foreArm, cam);
    if (L.headband && p.isPlayer) { const [w0, w1] = sub(J.elbow[s], J.hand[s], 0.68, 0.82); seg(parts, w0, w1, 3, L.headband, cam, 0.01); }
    // wrist flex (a shooter's follow-through, as on the mannequin): the hand folds down past the wrist
    const wf = p.wrist?.[s] || 0;
    let hw = J.hand[s];
    if (wf > 0) { const e = J.elbow[s], dx = hw.x - e.x, dy = hw.y - e.y, hl = Math.hypot(dx, dy) || 1; hw = { x: hw.x + (dx / hl) * 0.2 * wf, y: hw.y + (dy / hl) * 0.2 * wf, z: hw.z - 0.3 * wf }; }
    const hc = proj(hw, cam);
    parts.push({ d: depth(hw) + 0.02, o: (cx) => disc(cx, hc.x, hc.y, 3, OUT), f: (cx) => { disc(cx, hc.x, hc.y, 2, skin); rect(cx, hc.x - 1, hc.y - 1, 1, 1, skinL); } });
  }
  {
    const hcw = headCentre(p), c = proj(hcw, cam);
    const hf = fwd(p.headAng), hr = rgt(p.headAng), R = headR(p) * PPF;
    parts.push({ d: depth(hcw) + 0.3, o: (cx) => drawHead(cx, p, c, R, hf, hr, true), f: (cx) => drawHead(cx, p, c, R, hf, hr, false) });
  }
  if (L.wear) wearParts(parts, p, cam, WK);          // clothes and gear (src/wardrobe/draw.js)
  itemPart(parts, p, cam);
  if (p.ball) {
    const b = p.ball, c = proj(b, cam), R = BALL_R * PPF;
    parts.push({ d: depth(b), o: (cx) => disc(cx, c.x, c.y, R + 1, '#3b1a0c'), f: (cx) => { disc(cx, c.x, c.y, R, '#e8742c'); line(cx, c.x - Math.cos(b.spin) * R, c.y - Math.sin(b.spin) * R, c.x + Math.cos(b.spin) * R, c.y + Math.sin(b.spin) * R, '#5a2a12', 1); rect(cx, c.x - 1, c.y - 2, 1, 1, '#ffb27a'); } });
  }
  return parts;
}

// `extra`: world pieces to depth-sort WITH the body (the hoop when the athlete is at the rim): each
// { d, f(ctx) } drawing in camera space.
export function drawPlayer(ctx, p, cam, debug, extra = null) {
  drawPlayers(ctx, [p], cam, debug ? p : null, extra);
}
// Several athletes close together (in contact, or at the same rim) drawn as ONE depth-sorted set of
// pieces, so an arm reaching across a body, a hand over the other's head or over the front of the rim
// all layer correctly. Each athlete keeps its own outline: the sorted pieces are drawn in runs that
// belong to one body (outline then fill), so where two bodies overlap the front one is outlined.
export function drawPlayers(ctx, ps, cam, debugRig = null, extra = null) {
  ps = ps.filter((p) => p.J?.hip);       // (not posed yet)
  if (!ps.length) return;
  const parts = [];
  for (const p of ps) {
    underBody(ctx, p, cam);
    for (const q of p.look.mannequin ? buildMannequinParts(p, cam) : buildParts(p, cam)) { q.who = p; parts.push(q); }
  }
  if (extra) for (const e of extra) parts.push({ d: e.d, world: true, who: null, o: null, f: (cx) => { cx.setTransform(1, 0, 0, 1, -cam.x, -cam.y); e.f(cx); cx.setTransform(1, 0, 0, 1, 0, 0); } });
  parts.sort((a, b) => a.d - b.d);
  if (ps.length === 1) {
    for (const q of parts) q.o?.(ctx);
    for (const q of parts) q.f(ctx);
  } else {
    for (let i = 0; i < parts.length;) {
      let j = i; while (j < parts.length && parts[j].who === parts[i].who) j++;
      for (let k = i; k < j; k++) parts[k].o?.(ctx);
      for (let k = i; k < j; k++) parts[k].f(ctx);
      i = j;
    }
  }
  for (const p of ps) { if (p.npc?.emote) drawEmote(ctx, p, cam, p.npc.emote); if (p === debugRig) drawRigDebug(ctx, p, cam); }
}
// what's drawn under a body before its pieces: afterimages, a bike or board, the contact shadow
function underBody(ctx, p, cam) {
  if (p.ghosts && (!p.look.mannequin || p.ghostForce)) drawGhosts(ctx, p, cam);
  const npc = p.npc;
  if (npc?.vehicle === 'bike') { ctx.setTransform(1, 0, 0, 1, -cam.x, -cam.y); drawBike(ctx, p.pos.x, p.pos.y, p.facing, p.look.jersey, npc.ped || 0); ctx.setTransform(1, 0, 0, 1, 0, 0); }
  if (npc?.vehicle === 'skate') {
    const f = fwd(p.facing), a = proj({ x: p.pos.x + f.x * 1.1, y: p.pos.y + f.y * 1.1, z: 0.25 }, cam), b = proj({ x: p.pos.x - f.x * 1.1, y: p.pos.y - f.y * 1.1, z: 0.25 }, cam);
    line(ctx, a.x, a.y, b.x, b.y, OUT, 5); line(ctx, a.x, a.y, b.x, b.y, '#ff9a4d', 3);
  }
  // contact shadow under the body: shrinks/fades with jump height so leaving the ground reads
  const g = proj({ x: p.pos.x, y: p.pos.y, z: p.baseZ || 0 }, cam), hz = Math.max(0, p.z);
  ctx.globalAlpha = Math.max(0.12, 0.34 - hz * 0.05);
  ellipse(ctx, g.x, g.y + 1, Math.max(3, 8 - hz * 1.2), Math.max(1.5, 3.5 - hz * 0.55), 0, '#191223');
  ctx.globalAlpha = 1;
  if (p.ball) ballGroundShadow(ctx, p.ball, cam, p.baseZ || 0);
}

function drawEmote(ctx, p, cam, e) {
  const h = proj(headCentre(p), cam), x = Math.round(h.x + 6), y = Math.round(h.y - headR(p) * PPF - 12 - Math.max(0, (e.t - 1.2) * 6));
  rect(ctx, x - 1, y - 1, 11, 10, OUT); rect(ctx, x, y, 9, 8, '#fff8ec'); rect(ctx, x + 1, y + 8, 2, 2, '#fff8ec'); rect(ctx, x + 1, y + 10, 1, 1, OUT);
  const c = e.icon === 'angry' ? '#e8304a' : e.icon === 'heart' ? '#ff4f7a' : '#2a1c36';
  if (e.icon === '!') { rect(ctx, x + 4, y + 1, 1, 4, c); rect(ctx, x + 4, y + 6, 1, 1, c); }
  else if (e.icon === '?') { rect(ctx, x + 3, y + 1, 3, 1, c); rect(ctx, x + 5, y + 2, 1, 2, c); rect(ctx, x + 4, y + 4, 1, 1, c); rect(ctx, x + 4, y + 6, 1, 1, c); }
  else if (e.icon === 'angry') { rect(ctx, x + 2, y + 2, 2, 1, c); rect(ctx, x + 5, y + 2, 2, 1, c); rect(ctx, x + 3, y + 5, 3, 1, c); rect(ctx, x + 2, y + 6, 1, 1, c); rect(ctx, x + 6, y + 6, 1, 1, c); }
  else if (e.icon === 'heart') { rect(ctx, x + 2, y + 2, 2, 2, c); rect(ctx, x + 5, y + 2, 2, 2, c); rect(ctx, x + 2, y + 4, 5, 1, c); rect(ctx, x + 3, y + 5, 3, 1, c); rect(ctx, x + 4, y + 6, 1, 1, c); }
  else if (e.icon === 'note') { rect(ctx, x + 5, y + 1, 1, 5, c); rect(ctx, x + 3, y + 5, 3, 2, c); rect(ctx, x + 6, y + 1, 2, 1, c); }
  else { for (let i = 0; i < 3; i++) rect(ctx, x + 2 + i * 2, y + 4, 1, 1, c); }
}

// ---------------------------------------------------------------- afterimages (player only)
export function recordGhosts(p, dt) {
  p.ghosts = p.ghosts || [];
  for (const g of p.ghosts) g.age += dt;
  p.ghosts = p.ghosts.filter((g) => g.age < 0.22);
  p.ghostT = (p.ghostT || 0) + dt;
  if ((p.move || p.sprinting) && p.ghostT > 0.035) {
    p.ghostT = 0;
    const J = p.J, c = (o) => ({ x: o.x, y: o.y, z: o.z });
    p.ghosts.push({ age: 0, sprint: !p.move, dunk: !!p.ghostForce, pts: [J.hipC, J.chest, J.shC, ...[-1, 1].flatMap((s) => [J.hip[s], J.knee[s], J.ankle[s], J.sh[s], J.elbow[s], J.hand[s]])].map(c), head: c(headCentre(p)) });
  }
}
function drawGhosts(ctx, p, cam) {
  for (const g of p.ghosts) {
    if (p.look.mannequin && !g.dunk) continue;          // (the mannequin only shows a big dunk's afterimages)
    ctx.globalAlpha = (1 - g.age / 0.22) * (g.dunk ? 0.3 : g.sprint ? 0.16 : 0.4);
    // (a big dunk's afterimages: warm)
    const col = g.dunk ? '#ffd9a0' : g.sprint ? '#ffffff' : '#7fe8ff', P = g.pts.map((j) => proj(j, cam));
    line(ctx, P[0].x, P[0].y, P[2].x, P[2].y, col, 7);
    for (let s = 0; s < 2; s++) {
      const o = 3 + s * 6;
      line(ctx, P[o].x, P[o].y, P[o + 1].x, P[o + 1].y, col, 4); line(ctx, P[o + 1].x, P[o + 1].y, P[o + 2].x, P[o + 2].y, col, 3);
      line(ctx, P[o + 3].x, P[o + 3].y, P[o + 4].x, P[o + 4].y, col, 3); line(ctx, P[o + 4].x, P[o + 4].y, P[o + 5].x, P[o + 5].y, col, 3);
    }
    const h = proj(g.head, cam); disc(ctx, h.x, h.y, headR(p) * PPF + 1, col);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------- shadow, marker, debug
export function drawPlayerShadow(sctx, p, cam, color) {
  const J = p.J;
  if (!J?.hip || !J.knee || !J.sh || !J.elbow || !J.hand || !J.chest) return;     // (not posed yet: an athlete who just stepped on mid-frame)
  const g = (j) => ({ x: (j.x + j.z * SUN.x) * PPF - cam.x, y: (j.y + j.z * SUN.y) * PPF - cam.y });
  const Ln = (a, b, w) => { const A = g(a), B = g(b); line(sctx, A.x, A.y, B.x, B.y, color, w); };
  for (const s of [-1, 1]) { Ln(J.hip[s], J.knee[s], 5); Ln(J.knee[s], J.ankle[s], 4); Ln(J.sh[s], J.elbow[s], 3); Ln(J.elbow[s], J.hand[s], 3); }
  for (const ft of p.feet) { const c = g(ft); ellipse(sctx, c.x, c.y, 0.5 * PPF, 0.25 * PPF, ft.yaw ?? p.bodyFacing, color); }
  const hc = g(J.hipC), cc = g(J.chest), sc = g(J.shC), h = g(headCentre(p));
  line(sctx, hc.x, hc.y, sc.x, sc.y, color, 7);
  ellipse(sctx, cc.x, cc.y, (p.d.shoulderHalf + 0.15) * PPF, 0.5 * PPF, p.torsoAng + Math.PI / 2, color);
  disc(sctx, h.x, h.y, headR(p) * PPF + 2, color);
  if (p.ball) { const b = g(p.ball); disc(sctx, b.x, b.y, BALL_R * PPF * 0.9, color); }
}

// the dotted ring under an athlete (yellow: you; the opponent gets its own colour, fainter)
export function drawPlayerMarker(ctx, p, cam, t, color = '#ffe14d', alpha = 1) {
  const x = p.pos.x * PPF - cam.x, y = p.pos.y * PPF - cam.y;
  const R = 9 + 2 * Math.min(1.3, (p.d?.H || 6.5) / 6.5);        // (a bigger athlete, a bigger ring)
  ctx.globalAlpha = alpha;
  for (let i = 0; i < 22; i++) {
    if ((i + Math.floor(t * 8)) % 4 === 0) continue;
    const a = (i / 22) * Math.PI * 2;
    rect(ctx, x + Math.cos(a) * R, y + Math.sin(a) * R * 0.59, 1, 1, color);
  }
  ctx.globalAlpha = 1;
}

function drawRigDebug(ctx, p, cam) {
  const J = p.J, P = (j) => proj(j, cam);
  const bone = (a, b, c) => { const A = P(a), B = P(b); line(ctx, A.x, A.y, B.x, B.y, c, 1); };
  for (const s of [-1, 1]) {
    bone(J.hip[s], J.knee[s], '#7dffb0'); bone(J.knee[s], J.ankle[s], '#7dffb0');
    bone(J.sh[s], J.elbow[s], '#7fd7ff'); bone(J.elbow[s], J.hand[s], '#7fd7ff');
    bone(J.hipC, J.hip[s], '#ffffff'); bone(J.shC, J.sh[s], '#ffffff');
  }
  bone(J.hipC, J.shC, '#ffffff'); bone(J.shC, J.head, '#ffffff');
  // balance: support line between planted feet, body (COM) and capture point
  const G0 = (x, y) => P({ x, y, z: p.baseZ || 0 });
  const pf = p.feet.filter((f) => f.planted);
  if (pf.length === 2) { const A = G0(pf[0].x, pf[0].y), B = G0(pf[1].x, pf[1].y); line(ctx, A.x, A.y, B.x, B.y, '#7dffb0', 1); }
  for (const ft of p.feet) { const F = G0(ft.x, ft.y); rect(ctx, F.x - 1, F.y - 1, 3, 3, ft.planted ? '#7dffb0' : '#ff5a7a'); if (ft.stepping) { const T = G0(ft.tx, ft.ty); ring(ctx, T.x, T.y, 2, '#ff9a4d'); } }
  const C = G0(p.pos.x, p.pos.y), CP = G0(p.cp.x, p.cp.y);
  rect(ctx, C.x - 1, C.y - 1, 3, 3, '#ffe14d');
  line(ctx, CP.x - 2, CP.y - 2, CP.x + 2, CP.y + 2, '#ff9a4d'); line(ctx, CP.x - 2, CP.y + 2, CP.x + 2, CP.y - 2, '#ff9a4d');
  line(ctx, C.x, C.y, C.x + p.vd.x * 0.8, C.y + p.vd.y * 0.8, '#7fd7ff', 1);           // what you asked for
  line(ctx, C.x, C.y, C.x + p.vel.x * 0.8, C.y + p.vel.y * 0.8, '#ffe14d', 1);         // what the body is doing
  // dribble: where the ball is going to bounce (X) and where the hand will meet it (o)
  if (p.ball && p.dr.phase === 'flight') {
    if (!p.dr.bounced && p.dr.B) { const B = G0(p.dr.B.x, p.dr.B.y), c = p.dr.risky ? '#ff5a7a' : '#ffe14d'; line(ctx, B.x - 2, B.y - 2, B.x + 2, B.y + 2, c); line(ctx, B.x - 2, B.y + 2, B.x + 2, B.y - 2, c); }
    if (p.dr.C) { const Cc = P({ x: p.dr.C.x, y: p.dr.C.y, z: p.dr.C.z }); ring(ctx, Cc.x, Cc.y, 2, '#7fd7ff'); }
  }
  // footwork a move asked for (which foot, highlighted)
  if (p.footReq) for (const k of Object.keys(p.footReq)) { const ft = p.feet[+k > 0 ? 1 : 0], F = G0(ft.x, ft.y); ring(ctx, F.x, F.y, 3, '#ff9a4d'); }
  // balance meter over the head
  const h = P(J.head), w = 16, st = Math.min(1, p.bal.stumble);
  rect(ctx, h.x - w / 2 - 1, h.y - 14, w + 2, 4, '#1a1424');
  rect(ctx, h.x - w / 2, h.y - 13, Math.round(w * (1 - st)), 2, st < 0.35 ? '#7dffb0' : st < 0.7 ? '#ffd25a' : '#ff5a7a');
}
