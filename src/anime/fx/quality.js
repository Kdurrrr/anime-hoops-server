// fx/quality.js - the anime page's visual + audio settings, one localStorage key 'anime.fx' (CONTRACTS s.8, s.11).
// Everything in fx/ reads these; gameplay never does (the match plays identically at every setting).
//
//   Q                       the live settings + the budgets of the current quality (read-only for callers)
//   setFx(patch)            change settings (saved), e.g. setFx({ quality: 'low' }), setFx({ reducedFlash: true })
//   onFx(fn) -> off()       listen for changes
//   BUDGETS                 per-quality limits (tune here)
//   DEVFX, devFx(k)         the dev panel's presentation switches (request 14 s.22): all on unless the dev panel says
const KEY = 'anime.fx';
// fx2 (directive 08: prims.js, pathtrail.js, aura3.js, mist.js): v2Particles = the fx2 pool, v2PerOwner = live fx2
// particles one aura may own, v2Rate = emission rate x (low spawns fewer), v2Detail = components below this detail
// are skipped, trailPts = samples per path trail, distort = distorted-silhouette canvases (0 = no distortion: low
// keeps only the essential telegraphs), mistCell = mist field cell (px, bigger = cheaper), mistLayers = noise octaves
const V2 = {
  low: { v2Particles: 350, v2PerOwner: 40, v2Rate: 0.4, v2Detail: 0.5, trailPts: 16, distort: 0, mistCell: 8, mistLayers: 1 },
  medium: { v2Particles: 800, v2PerOwner: 90, v2Rate: 0.7, v2Detail: 0.8, trailPts: 32, distort: 2, mistCell: 6, mistLayers: 2 },
  high: { v2Particles: 1400, v2PerOwner: 150, v2Rate: 1, v2Detail: 1, trailPts: 48, distort: 4, mistCell: 4, mistLayers: 3 },
};
// dunk impacts (directive 09 s.33, fx/dunk/): dunkParts = the dunk particle pool, dunkRecs = craters drawn at once,
// dunkMul = a particle-count multiplier the quality level applies on top of the player's own density setting
const DK = {
  low: { dunkParts: 160, dunkRecs: 3, dunkMul: 0.45 },
  medium: { dunkParts: 340, dunkRecs: 4, dunkMul: 0.75 },
  high: { dunkParts: 640, dunkRecs: 6, dunkMul: 1 },
};
// fx3 (directive 10 s.17, v3.js): v3Ghosts = afterimages in one ghost sequence (route, drive), routeDots = particles
// travelling along a route ribbon, cosmicStars = stars in the cosmic backdrop, v3Marks = status marks at once,
// v3Drive = motion-drive emission x (stretch / tear / meteor envelope extras; the shape stays, the count drops)
const V3 = {
  low: { v3Ghosts: 2, routeDots: 6, cosmicStars: 40, v3Marks: 6, v3Drive: 0.4 },
  medium: { v3Ghosts: 4, routeDots: 12, cosmicStars: 90, v3Marks: 12, v3Drive: 0.7 },
  high: { v3Ghosts: 6, routeDots: 20, cosmicStars: 160, v3Marks: 24, v3Drive: 1 },
};
export const BUDGETS = {
  //          aura particles per player, all live particles, afterimage canvases, silhouette snapshots per frame,
  //          bolts, bolt subdivision depth, tongues per aura, outline tones, trail layers, ground detail 0..1,
  //          rings, decals, glow on/off
  low: { auraParticles: 30, particles: 500, afterimages: 4, snapsPerFrame: 1, bolts: 16, boltDepth: 3, tongues: 5, outlineTones: 1, trailLayers: 1, ground: 0.5, rings: 48, decals: 24, glow: true, ...V2.low, ...DK.low, ...V3.low },
  medium: { auraParticles: 60, particles: 1000, afterimages: 8, snapsPerFrame: 2, bolts: 32, boltDepth: 4, tongues: 9, outlineTones: 2, trailLayers: 2, ground: 0.8, rings: 96, decals: 48, glow: true, ...V2.medium, ...DK.medium, ...V3.medium },
  high: { auraParticles: 120, particles: 1500, afterimages: 14, snapsPerFrame: 3, bolts: 64, boltDepth: 5, tongues: 14, outlineTones: 2, trailLayers: 3, ground: 1, rings: 160, decals: 80, glow: true, ...V2.high, ...DK.high, ...V3.high },
};
const prefersReduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
// reducedCine (directive 08 s.13): cinematic intensity down (cinematic particles, mist fields, screen overlays x ~0.5)
// dunk impacts (directive 09 s.33): dunkFx = the whole visual system 0..1 (0 = no dunk visuals at all), particleDensity,
// debris (fragments and small debris), craterDetail (0 = a flat depression only), envReact (leaves, light flash),
// dunkVolume (its own volume on top of `volume`, through a limiter). None of them is read by gameplay.
// request 14 s.32: reducedDistort (no warped silhouettes, refraction, ripples or chromatic splits), fxVolume and
// musicVolume (0..1, under the master `volume`: effects vs the musical layers - fx/sfx.js markMusic)
const DEFAULTS = () => ({ quality: 'high', reducedMotion: prefersReduced(), reducedFlash: false, reducedCine: false, shake: 1, afterimages: true, trails: true, volume: 0.8, mute: false,
  reducedDistort: false, fxVolume: 1, musicVolume: 1,
  dunkFx: 1, particleDensity: 1, debris: 1, craterDetail: 1, envReact: true, dunkVolume: 1,
  cineCam: 1 });      // cineCam 0..1: how far the live cinematics' camera moves in (0 = it stays where it is)

export const Q = { ...DEFAULTS(), budget: BUDGETS.high };
// (request 14 s.22) the dev panel's presentation switches (dev/devlab.js fx): never saved, never read by gameplay, and
// all on by default, so a game nobody touched draws and sounds exactly as before. Only the single-player dev panel
// turns one off; presentation code asks devFx(k) at its draw / play call: aura, particles, trails, lighting,
// distortion, camera (cinematic camera, punch-ins and shake), sound, debris, craters.
export const DEVFX = { aura: true, particles: true, trails: true, lighting: true, distortion: true, camera: true, sound: true, debris: true, craters: true };
export const devFx = (k) => DEVFX[k] !== false;
// distortion canvases allowed right now (the budget's count, 0 with reduced distortion; every distortion drawer asks)
export const distortN = () => (Q.reducedDistort || DEVFX.distortion === false ? 0 : Q.budget.distort | 0);
const listeners = new Set();
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s === 'object') for (const k of Object.keys(DEFAULTS())) if (k in s) Q[k] = s[k];
  } catch { /* (no storage, bad JSON: defaults) */ }
  if (!BUDGETS[Q.quality]) Q.quality = Q.quality === 'med' ? 'medium' : 'high';
  Q.budget = BUDGETS[Q.quality];
}
load();
// shake may be stored as a boolean (on/off) or a 0..1 scale
export const shakeScale = () => (Q.reducedMotion || DEVFX.camera === false ? 0 : Q.shake === true ? 1 : Q.shake === false ? 0 : +Q.shake || 0);

// cinematic intensity 0.5..1 (fx2 and anim/ cinematics read it); motion scale for spins, wobble and distortion
export const cineScale = () => (Q.reducedCine ? 0.5 : 1);
export const motionScale = () => (Q.reducedMotion ? 0.35 : 1);

// the dunk fx's view of the settings, one reused object: vis 0..1 (master), part / debris 0..1.x counts, crater detail
// 0..1, env on/off, vol 0..1.25, cap (particle pool), recs (craters at once), flash (reduced-flash scale), motion
const DQ = { vis: 1, part: 1, debris: 1, crater: 1, env: true, vol: 1, cap: 640, recs: 6, flash: 1, motion: 1, shake: 1, distort: true };
const unit = (v, d = 1) => (v === true ? 1 : v === false ? 0 : Number.isFinite(+v) ? Math.max(0, Math.min(1, +v)) : d);
export function dunkQ() {
  const b = Q.budget, vis = unit(Q.dunkFx);
  DQ.vis = vis; DQ.part = unit(Q.particleDensity) * (b.dunkMul ?? 1) * vis; DQ.debris = unit(Q.debris) * (b.dunkMul ?? 1) * vis; DQ.crater = unit(Q.craterDetail) * vis;
  DQ.env = !!Q.envReact && vis > 0; DQ.vol = Q.mute ? 0 : Math.max(0, Math.min(1.25, +Q.dunkVolume || 0)); DQ.cap = b.dunkParts ?? 640; DQ.recs = b.dunkRecs ?? 6;
  DQ.flash = Q.reducedFlash ? 0.35 : 1; DQ.motion = Q.reducedMotion ? 0.35 : 1; DQ.shake = shakeScale(); DQ.distort = !Q.reducedDistort && DEVFX.distortion !== false;
  if (DEVFX.debris === false) DQ.debris = 0;
  if (DEVFX.particles === false) DQ.part = 0;
  return DQ;
}

export function setFx(patch) {
  Object.assign(Q, patch);
  if (!BUDGETS[Q.quality]) Q.quality = 'high';
  Q.budget = BUDGETS[Q.quality];
  try { const o = {}; for (const k of Object.keys(DEFAULTS())) o[k] = Q[k]; localStorage.setItem(KEY, JSON.stringify(o)); } catch { /* (fine) */ }
  for (const f of listeners) f(Q);
  return Q;
}
export function onFx(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export const QUALITIES = ['low', 'medium', 'high'];
export const cycleQuality = () => setFx({ quality: QUALITIES[(QUALITIES.indexOf(Q.quality) + 1) % 3] }).quality;
