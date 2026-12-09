// What somebody brings to the court and puts down while they play: a bag, a bottle, their phone, their
// headphones... Pure and seeded by the person (the same regular always brings the same backpack). The
// game (population/embody.js) puts it on a bench seat - spot.stuff, which nobody sits on - or on the floor
// just off the court where there's no seat (and on maps with no benches at all), and they pick it up when
// they go. Drawn by render/stuff-draw.js.
import { stream } from './rng.js';

// colours a bag can be (a few loud, most not)
const BAG = ['#2a2d3a', '#1f3a5a', '#5a1f2a', '#3a3a3a', '#d03a3a', '#2f6fd0', '#ff8a2a', '#3aa05a', '#7a3ad0', '#e0c040', '#ececec'];
const BOTTLE = ['#3fd6c0', '#ff5f6b', '#2f8fe0', '#ececec', '#ffd36b', '#5fe08a'];

// role: 'player' | 'kid' | 'parent' | 'creator' | 'walkin' (a pedestrian who said yes: what they carried)
export function kitFor(person, { role = 'player', carried = null } = {}) {
  const r = stream((person?.seed ?? 1) >>> 0, 91), R = r.R, pick = (a) => a[Math.floor(R() * a.length)];
  const T = person?.personality?.traits || {}, age = person?.identity?.age ?? 25;
  const items = [];
  if (role === 'walkin') {
    // a pedestrian talked into a game: whatever was in their hands, and the phone from their pocket
    if (carried === 'bag') items.push({ kind: 'tote', color: pick(BAG) });
    if (carried === 'cup') items.push({ kind: 'cup' });
    if (carried === 'board') items.push({ kind: 'board', color: pick(BAG) });
    if (carried === 'towel') items.push({ kind: 'towel', color: pick(BOTTLE) });
    items.push({ kind: 'phone' });
    if (R() < 0.3) items.push({ kind: 'keys' });
    return items;
  }
  if (role === 'kid') { items.push({ kind: 'backpack', color: pick(BAG), small: true }); if (R() < 0.5) items.push({ kind: 'bottle', color: pick(BOTTLE) }); return items; }
  if (role === 'parent') { items.push({ kind: R() < 0.5 ? 'cooler' : 'tote', color: pick(BAG) }); if (R() < 0.6) items.push({ kind: 'bottle', color: pick(BOTTLE) }); items.push({ kind: 'phone' }); return items; }
  if (role === 'creator') { items.push({ kind: 'camerabag', color: '#2a2d3a' }, { kind: 'tripod' }, { kind: 'phone' }); return items; }
  // somebody who came to hoop: a bag (a gym bag more often the more serious they are), water, the phone,
  // maybe headphones, a towel, slides, a speaker (the streetball types)
  const serious = person?.class?.group === 'pro' || person?.class?.group === 'college' || /prospect|varsity|college|pro/.test(person?.pathway || '');
  items.push({ kind: R() < (serious ? 0.6 : 0.35) ? 'duffel' : 'backpack', color: pick(BAG) });
  items.push(R() < 0.25 ? { kind: 'jug', color: pick(BOTTLE) } : { kind: 'bottle', color: pick(BOTTLE) });
  items.push({ kind: 'phone' });
  if (R() < (age < 30 ? 0.55 : 0.3)) items.push({ kind: 'headphones', color: R() < 0.5 ? '#ececec' : '#1b1b22' });
  if (R() < 0.25) items.push({ kind: 'towel', color: pick(BOTTLE) });
  if (R() < 0.2) items.push({ kind: 'slides' });
  if ((T.trash ?? 0) > 0.55 && R() < 0.35) items.push({ kind: 'speaker' });
  return items;
}
