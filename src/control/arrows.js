// The arrow key(s) that point a body-relative way, for a heading and a ball hand (what a player
// pressing arrows does): f (ahead), b (behind), o (toward the off hand), s (toward the ball hand),
// fo, bo, fs, bs. Shared by tests and the AI offense, which drive dribble moves exactly like a player.
export function arrowFor(heading, hand, rel) {
  // body-frame angle: 0 = ahead; +pi/2 = the athlete's right, so the off hand is at -hand*pi/2
  const sideOf = (c) => (c === 'o' ? -hand : hand);
  const fb = rel[0] === 'f' ? 1 : rel[0] === 'b' ? -1 : 0, sc = rel.length === 2 ? rel[1] : fb === 0 ? rel[0] : null;
  const ang = sc == null ? (fb > 0 ? heading : heading + Math.PI) : fb === 0 ? heading + sideOf(sc) * Math.PI / 2 : heading + sideOf(sc) * (fb > 0 ? Math.PI / 4 : 3 * Math.PI / 4);
  const x = Math.cos(ang), y = Math.sin(ang), k = [];
  if (x > 0.38) k.push('ArrowRight'); if (x < -0.38) k.push('ArrowLeft'); if (y > 0.38) k.push('ArrowDown'); if (y < -0.38) k.push('ArrowUp');
  return k;
}
