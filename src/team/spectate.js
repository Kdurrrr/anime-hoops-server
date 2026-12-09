// Watching a team game (nba-06, spec 05 sections 39-41). Open the game with ?nba=1 (two generic teams) or
// ?nba=finals2016 (the 2016 Finals Game 7 teams, team/real.js) and a full-court game starts on the park's court:
//   the camera     follows the ball (whoever has it, or where it is), leaning ahead toward the basket being attacked
//   1 / 2 / 3 / 4  speed: 1x, 2x, 4x, 8x (the same simulation, more of it per frame)
//   P              pause
//   X              the box score and the play-by-play (ui/boxscore.js); the score bug is always on
//   F              the camera: following the game, or your own view (follow / game / free, C) and back
// You stand beyond the far sideline; the park's own pickup games stay off the court while it's on. Everything the
// players do is the same game the tests run (team/game.js): nothing is staged for the camera.
import { TeamGame } from './game.js';
import { genericTeams } from './roster.js';
import { game7Teams } from './real.js';
import { COURT, MID_X } from './court.js';

export function startSpectate(kind, { world, hoops, env, player, surfaceAt, fx, ui, seed = Math.floor(Math.random() * 1e5) }) {
  const teams = kind === 'finals2016' ? game7Teams() : genericTeams(seed);
  const game = new TeamGame(world, { hoops, env, surfaceAt, hooks: { fx }, seed, rules: {} });
  game.start(teams);
  // (you: beyond the far sideline, watching)
  player.pos.x = MID_X; player.pos.y = COURT.y - 14; player.vel.x = player.vel.y = 0;
  for (const f of player.feet || []) { f.x = player.pos.x + (f.side || 0) * 0.5; f.y = player.pos.y; }
  const S = { game, kind, speed: 1, paused: false, box: false, follow: true, cam: null };
  window.addEventListener('keydown', (e) => {
    if (e.repeat || /INPUT|TEXTAREA/.test(e.target?.tagName || '')) return;
    if (/^Digit[1-4]$/.test(e.code)) S.speed = [1, 2, 4, 8][+e.code.slice(5) - 1];
    else if (e.code === 'KeyP') S.paused = !S.paused;
    else if (e.code === 'KeyX') S.box = !S.box;
    else if (e.code === 'KeyF') S.follow = !S.follow;
  });
  // how much simulated time a frame gets
  S.timeK = () => (S.paused ? 0 : S.speed);
  // where the camera looks: the ball, a quarter of the way to the basket it's going at (eased)
  S.focus = () => {
    if (!S.follow || game.state === 'over' && game.t > 6) return null;
    const h = game.holder;
    let x = MID_X, y = COURT.y + COURT.h / 2;
    if (h) { const atk = game.attack[h.rec.team]; x = h.pos.x + (atk.x - h.pos.x) * 0.25; y = h.pos.y + (atk.y - h.pos.y) * 0.15; }
    else { const b = world.balls.find((q) => q.scene === game.scene); if (b) { x = b.x; y = b.y - (b.z || 0) * 0.3; } else if (game.fts) { const H = game.fts.hoop; x = H.x + H.dir * 10; y = H.y; } }
    const c = S.cam || (S.cam = { x, y });
    c.x += (x - c.x) * 0.06; c.y += (y - c.y) * 0.06;
    return { x: c.x, y: c.y };
  };
  S.update = (dt) => ui?.update(game.state === 'pre' ? null : game, S, dt);
  window.game.spectate = S;
  return S;
}
