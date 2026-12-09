// The stride signature of each kind of movement, for a SPECIFIC body (one shared table; the rig and
// the ball system both read it). Speeds are relative to the athlete's own speed tiers and
// distances scale with their leg length / hip width, so a long-legged or slower athlete strides
// like themselves instead of like the reference body. Values are provisional.
//   [cadence (cycles/s, before d.cadence), duty (stance share), knee lift (ft), strike (ft), track width (ft)]
export function gaitParams(type, sp, d) {
  const t = d.tier || { jog: 5.6, run: 11, sprint: 15.3 }, L = d.legScale || 1, W = (d.hipScale || 1) * (d.stanceK || 1);
  switch (type) {
    case 'walk': return [1.55 + sp * 0.12, 0.62, 0.16 * L, 0.32 * L, 0.36 * W];
    case 'jog': return [2.35 + (sp - t.jog) * 0.08, 0.44, 0.36 * L, 0.26 * L, 0.28 * W];
    case 'run': return [2.8 + (sp - t.run) * 0.1, 0.37, 0.58 * L, 0.2 * L, 0.22 * W];
    case 'sprint': return [3.25 + (sp - t.sprint) * 0.14, 0.31, 0.82 * L, 0.12 * L, 0.17 * W];
    case 'drive': return [2.9 + sp * 0.05, Math.max(0.34, Math.min(0.5, 0.5 - sp * 0.013)), 0.42 * L, 0.02 * L, 0.26 * W];
    case 'chop': return [4.0, 0.56, 0.12 * L, 0, 0.36 * W];
    case 'slide': return [2.4 + sp * 0.07, 0.58, 0.1 * L, 0, 0.72 * W];
    case 'backpedal': return [2.5 + sp * 0.09, 0.5, 0.22 * L, 0.08 * L, 0.34 * W];
    default: return [2.35, 0.44, 0.36 * L, 0.26 * L, 0.28 * W];
  }
}
export const dutyOf = (type, sp, d) => gaitParams(type, sp, d)[1];
