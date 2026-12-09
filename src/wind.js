// One shared wind field. Gusts travel across the world as waves, so grass, palm fronds,
// bushes, banners, particles and the nets all sway in the same rolling pattern (the
// "traveling wave" trick). WIND.mul is raised by the weather on blustery days and in squalls.
export const WIND_DIR = { x: 0.94, y: 0.34 };
export const WIND = { mul: 1 };

export function windAt(x, y, t) {
  const along = x * WIND_DIR.x + y * WIND_DIR.y;
  const gust = Math.sin(along * 0.11 - t * 1.25) * 0.55 + Math.sin(along * 0.037 - t * 0.55 + 1.3) * 0.35;
  const flutter = Math.sin(x * 0.9 + t * 4.1) * Math.sin(y * 0.7 - t * 3.3) * 0.12;
  return (0.35 + Math.max(-0.2, gust) + flutter) * WIND.mul;
}
