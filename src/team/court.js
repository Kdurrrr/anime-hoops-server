// The full court as basketball sees it (nba-01, spec 05 section 9): the two baskets, the halves, the lines, and
// the named tactical spots of a half court - corners, wings, slots, top, elbows, high and low posts, short
// corners, dunker spots - each as a place relative to the basket a team attacks. The court is the park's
// regulation 94 x 50 ft floor (config.js COURT, HOOPS); nothing here is specific to a team or a game.
import { COURT, HOOPS } from '../config.js';

export const MID_X = COURT.x + COURT.w / 2;               // the half-court line
export const THREE_R = 23.75, CORNER_Y = 22;              // NBA arc and corner three (ft from the basket)
export const LANE_HALF = 8, FT_DEPTH = 13.75;             // the paint is 16 ft wide; the free-throw line 15 ft from the backboard

// a point `depth` ft out from this basket toward half court and `side` ft across (+ = the court's +y side)
export const at = (hoop, depth, side = 0) => ({ x: hoop.x + hoop.dir * depth, y: hoop.y + side });
export const otherHoop = (hoop) => HOOPS.find((h) => h !== hoop);
export const hoopById = (i) => HOOPS[i];

// The half-court spots (depth from the basket, side across). Mirror pairs are L (-) / R (+).
// (calibration: the shooters' spots are a step behind the line - the jump into a shot carries a shooter ~1.8 ft
// toward the rim (team/brain.js STEP_IN), and from the old spots, 0.8-1.3 ft out, catch-and-shoot threes left the
// hand as long twos; the corner man stands a foot inside the sideline)
export const SPOTS = {
  cornerL: [1.5, -CORNER_Y - 2.2], cornerR: [1.5, CORNER_Y + 2.2],
  wingL: [16, -20.6], wingR: [16, 20.6],
  slotL: [23.5, -11.5], slotR: [23.5, 11.5],
  top: [26, 0],
  elbowL: [13.5, -8.5], elbowR: [13.5, 8.5],
  highPost: [14, 0],
  lowPostL: [4.5, -7], lowPostR: [4.5, 7],
  shortCornerL: [3, -14], shortCornerR: [3, 14],
  dunkerL: [1, -8.5], dunkerR: [1, 8.5],
};
export function spot(hoop, name) { const s = SPOTS[name]; return at(hoop, s[0], s[1]); }

// Offensive alignments (who stands where without the ball), by how many real shooters a lineup has. Each lists
// the off-ball spots in the order they're filled; the ball handler isn't placed (he is where the ball is).
export const ALIGN = {
  fiveOut: ['cornerL', 'cornerR', 'wingL', 'wingR'],
  fourOutOneIn: ['cornerL', 'cornerR', 'wingR', 'dunkerL'],
  threeOutTwoIn: ['cornerR', 'wingL', 'dunkerL', 'lowPostR'],
};
export const isInside = (name) => /dunker|lowPost|shortCorner|highPost|elbow/.test(name);

// where a point is, for basketball: front / back court for a team attacking `hoop`, distance from the rim,
// inside the arc, in the paint, in the restricted area
export function where(hoop, x, y) {
  const D = Math.hypot(x - hoop.x, y - hoop.y), depth = (x - hoop.x) * hoop.dir, side = y - hoop.y;
  const three = Math.abs(side) >= CORNER_Y && depth < 9 ? true : D >= THREE_R;
  return {
    D, depth, side, three,
    front: (x - MID_X) * hoop.dir < 0,                         // (the attacking half is the basket's half)
    paint: depth > -1.5 && depth < FT_DEPTH + 0.5 && Math.abs(side) < LANE_HALF,
    restricted: D < 4,
    inBounds: x > COURT.x && x < COURT.x + COURT.w && y > COURT.y && y < COURT.y + COURT.h,
  };
}
export const inCourt = (x, y, m = 0) => x > COURT.x - m && x < COURT.x + COURT.w + m && y > COURT.y - m && y < COURT.y + COURT.h + m;
// the nearest point just outside the court to where a ball went out (the inbound spot)
export function outSpot(x, y) {
  const cx = Math.max(COURT.x, Math.min(COURT.x + COURT.w, x)), cy = Math.max(COURT.y, Math.min(COURT.y + COURT.h, y));
  const dl = cx - COURT.x, dr = COURT.x + COURT.w - cx, dt = cy - COURT.y, db = COURT.y + COURT.h - cy, m = Math.min(dl, dr, dt, db);
  if (m === dl) return { x: COURT.x - 1.2, y: cy, side: 'baseline' };
  if (m === dr) return { x: COURT.x + COURT.w + 1.2, y: cy, side: 'baseline' };
  if (m === dt) return { x: cx, y: COURT.y - 1.2, side: 'sideline' };
  return { x: cx, y: COURT.y + COURT.h + 1.2, side: 'sideline' };
}
// behind this basket's baseline (the inbound after a made basket), a little to one side of the backboard
export const baselineSpot = (hoop, side = 1) => ({ x: hoop.x - hoop.dir * 6.6, y: hoop.y + side * 6 });
export { COURT, HOOPS };
