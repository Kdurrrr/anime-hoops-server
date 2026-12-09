// What you can see about somebody, for the info card (court-06): only what YOU could know (population/vibe.js) -
// how old they are, how tall, how they come across, what they're here for, who they came with or run with, and
// your games with them. Never their ratings.
import { personVibe, ft } from './vibe.js';

const DOING = {
  challenge: 'came to call somebody out', askToRun: 'looking for a run', waitNext: 'got next', watch: 'watching the games',
  shootAround: 'shooting around', groupRun: 'here to run with the guys', practice: 'getting shots up', hangOut: 'hanging out by the court',
  passBy: 'passing through', hesitate: 'thinking about playing',
};
// somebody passing through the park (no person behind them: what they're doing is all you see)
const PED = {
  walker: 'out for a walk', jogger: 'on a run', dogwalker: 'walking the dog', cyclist: 'riding through', skater: 'skating by', sitter: 'sitting in the shade',
  friends: 'out with friends', kid: 'here with family', crew: 'filming', fan: 'here to watch', photographer: 'taking photos', exerciser: 'working out', beachgoer: 'on the way to the beach', foodie: 'grabbing food', hooper: 'carrying a ball',
};

// person: a population person. ctx: { visit, mem (area memory: met, games, w, l), cameWith: [names], friends: [names],
// known: { met, recognized, told }, playing: 'vs X' }
export function cardOf(person, ctx = {}) {
  const id = person.identity || {}, v = ctx.visit;
  const name = person.profile?.name || id.display || id.first || 'somebody';
  // (personVibe starts with the age and the height: the top line has those)
  const vibe = personVibe(person, ctx.known || {}).split(', ').slice(2).join(', ');
  const lines = [];
  lines.push({ t: `${id.age ?? '?'}, ${person.body ? ft(person.body.heightIn) : '?'}${!id.hood ? ', not from here' : ', from here'}`, k: 'dim' });
  if (vibe) lines.push({ t: vibe, k: 'dim' });
  const doing = ctx.playing || (v?.rematch ? 'wants it back' : DOING[v?.intent]);
  if (doing) lines.push({ t: doing, k: 'white' });
  if (ctx.cameWith?.length) lines.push({ t: `came with ${list(ctx.cameWith)}`, k: 'teal' });
  else if (ctx.friends?.length) lines.push({ t: `friends with ${list(ctx.friends)}`, k: 'teal' });
  const m = ctx.mem;
  lines.push(m?.games ? { t: `you're ${m.w}-${m.l} against them`, k: m.w >= m.l ? 'gold' : 'red' } : m?.met ? { t: "you've seen them around", k: 'faint' } : { t: 'never played them', k: 'faint' });
  return { name, lines, short: `${id.first || name.split(' ')[0]}, ${id.age ?? '?'}` };
}
export function pedCard(npc, label) {
  const k = npc.role === 'kid' ? 'kid' : npc.role === 'crew' ? 'crew' : npc.role === 'fan' ? 'fan' : npc.kind;
  return { name: (label || 'passer-by').toLowerCase(), lines: [{ t: PED[k] || 'passing through', k: 'dim' }], short: (label || 'passer-by').toLowerCase() };
}
const list = (a) => (a.length <= 1 ? a[0] : a.length === 2 && (a[0] + a[1]).length < 18 ? a.join(' and ') : `${a[0]} and ${a.length - 1} more`);
