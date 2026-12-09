// mulberry32: a small, well-mixed seeded random stream (every AI decision and misjudgement is
// repeatable for a given seed)
export function mulberry32(seed) {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const gauss = (rng) => (rng() + rng() + rng() + rng() - 2) * 1.73;
