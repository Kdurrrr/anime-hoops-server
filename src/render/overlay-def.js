// Debug overlay for defense and one-on-one (shown with the rig debug, G): body contact columns and
// sessions, and (later stages) the AI's state, target, perceived opponent, coverage and reach.
import { PPF, HZ } from '../config.js';
import { line, ellipse, rect } from '../pixel.js';
import { pixelText } from '../court.js';

const GCOL = { light: '#7dffb0', moderate: '#ffe14d', heavy: '#ff5a7a' };

export function drawDefOverlay(ctx, world) {
  // (camera transform set by the caller)
  for (const p of world.athletes) {
    if (!p.J?.hip) continue;
    const d = p.d, k = Math.sqrt(d.mass), a = 0.5 * d.kH * Math.sqrt(k) + 0.05, b = d.shoulderHalf + 0.12;
    const ang = p.torsoAng ?? p.facing, z = (p.z || 0) + (p.baseZ || 0);
    ctx.globalAlpha = 0.5;
    ellipse(ctx, p.pos.x * PPF, (p.pos.y - z * HZ) * PPF, a * PPF, b * PPF, ang, (u, v) => (u * u + v * v > 0.72 ? '#9fe8ff' : null));
    ctx.globalAlpha = 1;
    const info = p.ctrl?.info;
    if (info && p !== world.athletes[0]) pixelText(ctx, `${info.role || ''} ${info.state || ''}`.slice(0, 28), Math.round(p.pos.x * PPF - 30), Math.round((p.pos.y - (z + d.H + 1.2) * HZ) * PPF), 1, '#9fe8ff');
    // where the AI is trying to go
    if (info?.target) { const t = info.target; line(ctx, p.pos.x * PPF, p.pos.y * PPF, t.x * PPF, t.y * PPF, '#9fe8ff', 1); rect(ctx, t.x * PPF - 1, t.y * PPF - 1, 3, 3, '#9fe8ff'); }
  }
  for (const s of world.contacts?.values() || []) {
    const c = GCOL[s.grade] || '#fff', A = s.a.pos, B = s.b.pos;
    line(ctx, A.x * PPF, A.y * PPF, B.x * PPF, B.y * PPF, c, s.grade === 'heavy' ? 2 : 1);
    const mx = (A.x + B.x) / 2, my = (A.y + B.y) / 2;
    pixelText(ctx, `${s.grade} ${s.peak.toFixed(1)}`, Math.round(mx * PPF - 12), Math.round(my * PPF + 4), 1, c);
  }
}
