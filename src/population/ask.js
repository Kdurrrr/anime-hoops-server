// Asking somebody who's just passing through the park - not one of the people who came to play - to run
// one with you. Most say no: they're busy, they're walking the dog, they're in flip flops. Somebody who
// stopped to watch is likelier to; a friend of somebody playing more so; anybody on their phone, eating
// or with their hands full less. Pure (the dice come in), so the odds can be measured: T.askTests.
//   pedestrianAnswer(who, ctx, R) -> { yes, line, why }
//   who: { kind, item, dog, watching, friendOfPlayer, knowsYou, askedBefore, kid, crew }
//   ctx: { raining, night, rep }

// how likely each kind of passer-by is to say yes (before anything else)
export const BASE_YES = {
  walker: 0.06, jogger: 0.01, dogwalker: 0.03, cyclist: 0.02, skater: 0.05, sitter: 0.08, friends: 0.07,
  photographer: 0.02, exerciser: 0.1, beachgoer: 0.05, foodie: 0.03, hooper: 0.4, fan: 0.12,
};
// and what moves it
export const ASK_MODS = { watching: 2.5, friendOfPlayer: 3, distracted: 0.4, raining: 0.3, night: 0.7 };

const NO = {
  dog: ['nah, I got the dog', "can't, I'm walking him", 'he needs his walk, sorry'],
  run: ["can't stop, I'm running", 'nah, mid-run', 'next time, I gotta keep my pace'],
  ride: ["I'm riding, bro", 'nah, on the bike', 'nah I\'m good'],
  phone: ["I'm on the phone", 'hold on - nah, sorry', 'busy, sorry'],
  food: ["I'm eating", 'nah, food first', 'my hands are full'],
  beach: ["I'm in flip flops", "I'm headed to the water", 'nah, beach day'],
  work: ['working, sorry', "can't, I'm on the clock"],
  watch: ["nah, I'm just watching", "I'm good, I'll watch", 'nah, you go ahead'],
  busy: ["nah I'm good", 'maybe later', "I don't really play", "can't, I got somewhere to be", 'nah, not today', 'I\'m good, thanks'],
  again: ['I said no', 'still no, bro', 'nah. stop asking'],
};
const YES = ['aight, one game', "bet, let's run it", 'say less', "I'm rusty but ok", "why not, let's go", 'ok ok, one'];

export function pedestrianAnswer(who, ctx = {}, R = Math.random) {
  const pick = (a) => a[Math.floor(R() * a.length)];
  if (who.kid) return { yes: false, line: 'he can\'t, he\'s with me', why: 'kid' };
  if (who.crew) return { yes: false, line: pick(NO.work), why: 'working' };
  if (who.askedBefore) return { yes: false, line: pick(NO.again), why: 'asked' };
  let p = BASE_YES[who.kind] ?? 0.05;
  const distracted = who.item === 'phone' || who.item === 'cup' || who.item === 'board' || !!who.dog;
  if (who.watching) p *= ASK_MODS.watching;
  if (who.friendOfPlayer) p *= ASK_MODS.friendOfPlayer;
  if (who.knowsYou) p *= 1 + Math.max(0, ctx.rep ?? 0);
  if (distracted) p *= ASK_MODS.distracted;
  if (ctx.raining) p *= ASK_MODS.raining;
  if (ctx.night) p *= ASK_MODS.night;
  p = Math.min(0.9, p);
  if (R() < p) return { yes: true, line: pick(YES), why: 'yes', p };
  const why = who.dog ? 'dog' : who.kind === 'jogger' ? 'run' : who.kind === 'cyclist' || who.kind === 'skater' ? 'ride' : who.item === 'phone' ? 'phone' : who.item === 'cup' ? 'food'
    : who.kind === 'beachgoer' ? 'beach' : who.kind === 'photographer' ? 'work' : who.watching ? 'watch' : 'busy';
  return { yes: false, line: pick(NO[why]), why, p };
}
