// IZURE's Instinct chain state (pure reads; shared by the moves, the slot and the AI).
import { CHAIN } from './config.js';

export function chainOf(p) { const rec = p?.anime; if (!rec) return null; return rec.izure || (rec.izure = { stage: 0, level: 0, last: -1e9, n: 0 }); }
export function stageOf(p, layer) {
  const rec = p?.anime, c = rec?.izure;
  if (!c) return 0;
  const m = rec.meter?.awaken ?? 0;
  if (m < c.level - 1e-9) return 0;
  if (c.level < 1 && layer && layer.now() - c.last > CHAIN.expire) return 0;
  return c.stage;
}
