// What somebody wants when they get to the court, and how they see YOU. Choices only - a person's
// confidence, competitiveness, sociability, age, who they came with, their history with you, and your
// reputation decide what they TRY (challenge you, ask to run, wait for next, shoot around with their
// friends, just watch); none of it changes how good anyone is.
//   intents: challenge | askToRun | waitNext | shootAround | groupRun | practice | watch | passBy | hesitate
import { clamp } from './rng.js';

// how a person reads you: older or younger, your reputation here, and what happened last time
export function readOfYou(person, you = {}) {
  const ageGap = (you.age ?? 24) - person.identity.age;         // > 0: you're older than them
  const rep = you.rep ?? 0;                                     // 0..1: your name at this court
  const m = you.memory?.(person.id) || null;                    // their games against you
  return { ageGap, rep, met: !!m, lostToYou: m ? m.w > m.l : false, beatYou: m ? m.l > m.w : false, games: m?.games || 0 };
}

// the weights of each intent for this person now
export function intentWeights(person, ctx = {}) {
  const T = person.personality, P = T.traits, L = person.life;
  const conf = T.confidence, comp = T.competitive, soc = T.sociable;
  const plays = L.play * (person.companion ? 0 : 1);
  const R = readOfYou(person, ctx.you);
  const inGroup = (ctx.groupSize || 1) > 1, crew = ctx.role === 'crew' || ctx.role === 'fan';
  if (crew || person.companion) return { watch: 1 };
  const w = {};
  // challenge you (one-on-one): confidence and competitiveness; the young and cocky go at older players;
  // a good name makes the confident want you more (and the shy less); somebody you beat wants it back
  w.challenge = plays * (ctx.youThere ? 1 : 0) * (0.05 + 0.9 * conf * conf) * (0.6 + 0.8 * comp)
    * (1 + clamp(R.ageGap / 15, -0.5, 1) * Math.max(0, conf - 0.4) * 1.5) * (1 + R.rep * (conf - 0.35) * 2) * (R.lostToYou ? 2.2 : 1) * (inGroup ? 0.6 : 1);
  // ask to run (polite: "you want to play?"): sociable, not necessarily confident
  w.askToRun = plays * (ctx.youThere ? 1 : 0) * (0.1 + 0.5 * soc) * (0.5 + 0.5 * (1 - Math.abs(conf - 0.5))) * (inGroup ? 0.5 : 1);
  // wait for next: a game's going on and they want in
  w.waitNext = plays * (ctx.gameOn ? 1 : 0.15) * (0.3 + 0.6 * comp);
  // with friends / teammates: they'd rather play among themselves
  w.groupRun = plays * (inGroup ? 2.2 : 0) * (0.5 + 0.5 * soc);
  // shoot around (alone or loosely), or a proper workout
  w.shootAround = plays * 0.6 * (0.6 + 0.4 * (1 - conf));
  w.practice = plays * 0.25 * (P.serious > 0.4 ? 1.6 : 0.6);
  // hesitate: low confidence, unsure of their game: watch first, maybe ask later
  w.hesitate = plays * Math.max(0, 0.45 - conf) * 2.2 * (person.ovr < 25 ? 1.6 : 1);
  // just watch / pass by
  w.watch = (1 - plays) * 1.4 + 0.08 + (ctx.notableHere ? 0.5 : 0);
  w.passBy = L.visitor ? 0.4 : 0.1;
  return w;
}
// a person in a group of friends playing among themselves: whether they'd still take you on
export const willPlayYou = (person, ctx = {}) => {
  const w = intentWeights(person, ctx);
  return (w.challenge + w.askToRun) / Object.values(w).reduce((a, b) => a + b, 0);
};
