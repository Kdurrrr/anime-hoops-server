// ui/net/backdrop.js - LAB ONLY: a flat stand-in for the running match behind the screens (a floor, court lines, six
// blocks where players stand, and boxes where the game's own HUD sits) so the translucency and the layout against the
// real HUD can be judged. Not shipped into the game.
export function backdrop(ctx, W, H, athletes = []) {
  const r = (c, x, y, w, h) => { ctx.fillStyle = c; ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); };
  r('#7a5a3a', 0, 0, W, H);
  for (let y = 0; y < H; y += 12) r(y % 24 ? '#7f5e3d' : '#775737', 0, y, W, 12);
  const cx = Math.round(W / 2);
  r('#d8d0c0', 14, 20, W - 28, 1); r('#d8d0c0', 14, H - 30, W - 28, 1); r('#d8d0c0', 14, 20, 1, H - 50); r('#d8d0c0', W - 15, 20, 1, H - 50); r('#d8d0c0', cx, 20, 1, H - 50);
  r('#6a4a2e', 14, Math.round(H / 2) - 26, 60, 52); r('#6a4a2e', W - 74, Math.round(H / 2) - 26, 60, 52);
  athletes.forEach((a, i) => { r(i < 3 ? '#b8392e' : '#2f66b8', a.x - 3, a.y - 8, 7, 16); r('#e8c8a0', a.x - 2, a.y - 12, 5, 5); });
  r('#d86a1a', cx - 2, Math.round(H / 2) + 4, 5, 5);
  // the game's scoreboard (play/view/hud.js: 106 x 16 at the top centre) and the bottom HUD
  r('#0b0a14', cx - 54, 3, 108, 16); r('#e2483a', cx - 52, 4, 34, 14); r('#191630', cx - 18, 4, 36, 14); r('#3a7fe2', cx + 18, 4, 34, 14);
  r('#0b0a14', 5, H - 70, 50, 28); r('#191630', 6, H - 69, 48, 26);
  for (let i = 0; i < 3; i++) { r('#0b0a14', Math.round(W / 2) - 140 + i * 94, H - 24, 90, 22); r('#191630', Math.round(W / 2) - 139 + i * 94, H - 23, 88, 20); }
}
