// Which shot this becomes. The situation proposes techniques (how well each FITS what the body is
// physically doing), the athlete's comfort with each weighs in, the best one wins. Deterministic,
// and every choice says why (debug overlay / log). Provisional rules: the stats index and the
// layup stage will add more.
// want.dir: the WASD held when K went down (controls-01). Away from the rim: a fadeaway (drifting to a side
// too, if you held one). Sideways: a side-step jumper that way - or the drifting jumper you're already in.
// Toward the rim, or nothing held: the situation decides, exactly as before. Asking doesn't make you good
// at it: the athlete's comfort with the technique still weighs in, and the release error is their own.
export function selectShot(ctx, p, want = null) {
  const sh = p.d.shot, R = ctx.run, cands = [];
  const add = (tech, fit, why) => { if (fit > 0) cands.push({ tech, fit, why, score: fit * (sh.tech[tech]?.comfort ?? 1) }); };
  if (ctx.airborne) return { tech: 'air', why: 'already in the air', cands: 'air' };
  const back = Math.abs(ctx.faceOff) > 1.9;
  const lateral = Math.abs(ctx.vL), away = -ctx.vA;
  const fresh = (n, t = 0.9) => ctx.recent === n && ctx.recentAgo < t;
  // (what you asked for wins outright - comfort shows in how it goes, not in whether you get it)
  let side = 0, fadeAsked = false;
  const asked = (tech, why) => { cands.push({ tech, fit: 2, why, score: 99 }); if (tech === 'fade' && back) { cands[cands.length - 1].tech = 'turnaround'; cands[cands.length - 1].why = 'you turned and faded away'; } fadeAsked = tech === 'fade'; };
  const w = want?.dir, wl = w ? Math.hypot(w.x, w.y) : 0;
  if (wl > 0.5) {
    const along = (w.x * ctx.u.x + w.y * ctx.u.y) / wl, across = (w.x * ctx.perp.x + w.y * ctx.perp.y) / wl;
    const latMove = fresh('crossover', 0.7) || fresh('inout', 0.7) || fresh('betweenLegs', 0.7) || fresh('behindBack', 0.7);
    // (straight out of a step-back dribble, holding away IS the step-back: that one stays)
    if (along < -0.5 && !fresh('retreat')) { side = Math.abs(across) > 0.4 ? Math.sign(across) : 0; asked('fade', side ? 'you faded away, drifting to the side' : 'you faded away'); }
    else if (Math.abs(across) > 0.6 && along < 0.5) {
      // (sideways out of a lateral dribble move: the side-step off it; already drifting that way: the drift)
      side = Math.sign(across);
      const drifting = !latMove && lateral > 3.5 && Math.sign(ctx.vL) === side;
      asked(drifting ? 'moving' : 'sideStep', drifting ? 'you drifted into it' : 'you side-stepped');
    }
  }
  // rotating out of a spin (a long move: it started a while ago), or starting with the back to the rim
  if (fresh('spin', 1.5) && ctx.D > 6) add('turnaround', 1.2, 'out of a spin dribble');
  if (back && ctx.sp < 0.55 * R) add('turnaround', 1.1, 'back to the basket');
  // creating space backwards
  if (fresh('retreat')) add('stepback', 1.15, 'out of a retreat dribble');
  if (away > 2.5) add('fade', 0.6 + Math.min(0.6, away / 8), `moving away from the rim (${away.toFixed(1)} ft/s)`);
  else if (ctx.D < 18 && (p.d.form.favoredShot?.fade || 0) > 0.3) add('fade', 0.5, 'likes to fade');
  // sideways
  const lat = fresh('crossover', 0.7) || fresh('inout', 0.7) || fresh('betweenLegs', 0.7) || fresh('behindBack', 0.7);
  if (lateral > 3.5 && lateral > Math.abs(ctx.vA)) add(lat ? 'sideStep' : 'moving', 0.5 + Math.min(0.6, lateral / 10), lat ? 'out of a lateral move' : `drifting sideways (${lateral.toFixed(1)} ft/s)`);
  else if (lat && ctx.sp < 0.6 * R && ctx.recentAgo < 0.45) add('sideStep', 0.62, 'side-step out of the move');
  // on the move toward the rim, or coming out of a dribble move going forward: pull up
  // (a jumper taken straight out of a dribble move is a pull-up - shooting off the dribble - however
  // much speed is left; a retreat makes it a step-back instead)
  const offMove = ctx.recent && ctx.recentAgo < 0.9 && ctx.recent !== 'retreat' && ctx.recent !== 'spin' && ctx.vA > -1;
  if (ctx.vA > 0.33 * R || offMove) add('pullUp', 0.6 + Math.min(0.5, Math.max(ctx.vA, 4) / R), offMove ? `pull-up out of the ${ctx.recent}` : `pulling up at ${ctx.vA.toFixed(1)} ft/s`);
  // a defender right in the shooter's face (what the shooter sees): create space away from the hand
  if (ctx.contest > 0.45 && ctx.D > 9) {
    add('fade', 0.45 + 0.4 * ctx.contest, 'contested: fade away from the hand');
    if (ctx.sp < 0.5 * R) add('stepback', 0.4 + 0.35 * ctx.contest, 'contested: step back into space');
  }
  // the default: square up and shoot
  add('set', 0.55 + (ctx.sp < 3 ? 0.1 : 0), 'squared up');
  cands.sort((a, b) => b.score - a.score);
  const b = cands[0];
  // (asked for what the body was already doing: say why the way it always did)
  if (b.score === 99) { const same = cands.find((c) => c !== b && c.tech === b.tech); if (same) b.why = same.why; }
  return { tech: b.tech, why: b.why, side: side || null, fade: fadeAsked && b.score === 99, cands: cands.map((c) => `${c.tech} ${c.score.toFixed(2)}`).join(', ') };
}
