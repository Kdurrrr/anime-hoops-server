// The anime game (anime-01): gate part 'anime', run on the STREET page like every part
//   const { T } = await import('/src/devtest-def.js'); await T.regress('anime')
//   - the street page loads nothing from src/anime (anything there came in with this test harness, after it)
//   - the engine's two switches are off here: the park's benches still stand, a ball on the sand still dies
//   - kits: real capabilities, each the right way, on and off without a trace, clamped at a skill's ceiling
// (tools/anime-check.mjs checks the same from Node: main.js's import graph never reaches src/anime.)
import { Athlete } from './athlete/athlete.js';
import { resolveCircle } from './collide.js';
import { FreeBall, stepBall } from './hoop.js';
import { surfaceAt } from './world.js';
import { KITS, KIT, applyKit, clearKit, validateKits, SKILL_MAX } from './anime/kits.js';
import { PROFILES, profileClone } from './athlete/profiles.js';

// first bounce off the floor from 6 ft: how high it comes back (ft/s up)
function rebound(x, y) {
  const b = new FreeBall(x, y, 6, 0, 0, 0);
  for (let i = 0; i < 600; i++) { const v0 = b.vz; stepBall(b, 1 / 240, [], {}); if (v0 < -1 && b.vz > 0) return +b.vz.toFixed(2); }
  return 0;
}
const snap = (a) => JSON.stringify(a.d);

export function animeParts(T) {
  T.animeTests = () => {
    const out = {};
    // ---- the street page: no anime code before the harness
    // (the browser keeps the first 250 resources only and the street page loads more: when the harness isn't in the
    // list, nothing after it is either - so any anime file in it came first)
    const res = performance.getEntriesByType('resource'), harness = res.find((e) => e.name.includes('/src/devtest-def.js'));
    const anime = res.filter((e) => e.name.includes('/src/anime/'));
    out.streetLoadsNoAnime = !window.anime && !document.querySelector('script[src*="anime"]') && (harness ? anime.every((e) => e.startTime >= harness.startTime) : anime.length === 0);
    // ---- the engine's switches, off: a park bench is solid; sand kills a bounce the court gives back
    const bench = resolveCircle(86, 120.6, 0.5);
    out.parkColliders = !!bench.hit?.bench;
    let sand = null; for (let y = 120; y < 184 && !sand; y += 2) for (let x = 20; x < 200 && !sand; x += 4) if (surfaceAt(x, y) === 'sand') sand = { x, y };
    const onCourt = rebound(100, 91), onSand = sand ? rebound(sand.x, sand.y) : -1;
    out.parkBallSurface = onSand >= 0 && onSand < onCourt * 0.5;
    // ---- the kits
    out.kitsValid = validateKits().ok;
    const prof = PROFILES.byId[PROFILES.defaultId];
    const fresh = () => ({ ath: new Athlete(prof ? profileClone(prof) : {}) });
    out.roundTrip = {}; out.effect = {};
    for (const k of KITS) {
      const p = fresh(); p.d = p.ath.d;
      const before = snap(p), d0 = JSON.parse(before);
      applyKit(p, k.id);
      const changed = snap(p) !== before;
      const d1 = JSON.parse(snap(p));
      clearKit(p);
      out.roundTrip[k.id] = changed && snap(p) === before;
      // what it does, as ratios on the capabilities it's about
      const r = (a, b) => +(b / a).toFixed(3);
      out.effect[k.id] = {
        blur: () => ({ run: r(d0.runSpeed, d1.runSpeed), accel: r(d0.accel, d1.accel), react: r(d0.reactionTime, d1.reactionTime) }),
        rainmaker: () => ({ three: r(d0.shot.skill.three, d1.shot.skill.three), range: r(d0.shot.range, d1.shot.range), prep: r(d0.shot.prep, d1.shot.prep) }),
        wrecker: () => ({ jump: r(d0.jumpVel, d1.jumpVel), dunk: r(d0.dunk.skill, d1.dunk.skill), mass: r(d0.ct.mass, d1.ct.mass) }),
        conductor: () => ({ pass: r(d0.team.passAcc, d1.team.passAcc), vision: r(d0.team.vision, d1.team.vision) }),
        wall: () => ({ lag: r(d0.def.lag, d1.def.lag), steal: r(d0.def.steal, d1.def.steal), block: r(d0.def.block, d1.def.block) }),
        mirror: () => ({ combo: r(d0.comboK, d1.comboK), lag: r(d0.def.lag, d1.def.lag) }),
      }[k.id]();
    }
    // the right way: faster, longer, quicker, later-seen
    const E = out.effect;
    out.directions = E.blur.run > 1 && E.blur.react < 1 && E.rainmaker.three > 1 && E.rainmaker.range > 1 && E.rainmaker.prep < 1 && E.wrecker.jump > 1 && E.wrecker.dunk > 1 && E.conductor.pass > 1 && E.wall.lag < 1 && E.wall.steal > 1 && E.mirror.combo < 1;
    // a 92 shooter: the kit lifts the skills, but none past its ceiling (what a 99 gives)
    const star = { ath: new Athlete({ attrs: Object.fromEntries(['shotThree', 'shotDeep', 'shotMid', 'shotClose', 'shotConsistency', 'shotTouch', 'layup', 'finishConsistency'].map((a) => [a, 92])) }) }; star.d = star.ath.d;
    const s0 = { ...star.d.shot.skill }; applyKit(star, 'rainmaker');
    out.clamped = Object.values(star.d.shot.skill).every((v) => v <= SKILL_MAX + 1e-9) && star.d.shot.skill.three > s0.three && star.d.shot.skill.three === SKILL_MAX;
    clearKit(star);
    // a kit on its athlete only: putting one on somebody else leaves you alone
    const a = fresh(), b = fresh(); a.d = a.ath.d; b.d = b.ath.d;
    const bBefore = snap(b); applyKit(a, 'blur'); out.ownAthleteOnly = snap(b) === bBefore && !!KIT.blur;
    out.ok = out.streetLoadsNoAnime && out.parkColliders && out.parkBallSurface && out.kitsValid && Object.values(out.roundTrip).every(Boolean) && out.directions && out.clamped && out.ownAthleteOnly;
    return out;
  };
  return { anime: () => T.animeTests() };
}
