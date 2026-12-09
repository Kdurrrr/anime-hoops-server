// Timing, repetition and behavioural constraints for the expression framework - one place to tune how
// much athletes express, how often, and how it stays out of the way of basketball (docs/EXPRESSION.md).
export const RULES = {
  // restraint: the weight of doing nothing at all, next to the intents a scenario offers (x how quiet the
  // person is). Nobody is ever obligated to react; most small moments pass in silence.
  restraint: 1.1,
  // per-athlete cooldowns (seconds) after something of that size
  cooldown: { words: 2.4, gesture: 1.6, emote: 1.0, head: 0.6 },
  // a beat between two people speaking (unless one is answering the other)
  turnGap: 0.9,
  // repetition memory: the same item (a line, a gesture, an emoji, an intent) again within `short` seconds
  // is weighted down by `shortK`, within `long` by `longK`
  repeat: { short: 20, shortK: 0.12, long: 75, longK: 0.5, intentShortK: 0.45 },
  // words never during live play; a sentence about a live moment waits up to this long for a dead ball
  holdWords: 6,
  // downtime: how often someone might fill a wait (per second, x restlessness), and after how long a wait
  idle: { after: 2.5, rate: 0.12 },
  // exchanges (expr/exchange.js): how deep a back-and-forth can go, how heat builds and fades
  exchange: { maxDepth: 3, heatUp: { retort: 0.15, escalate: 0.35, mirror: 0.25 }, heatDown: { deescalate: 0.35, ignore: 0.1, laughOff: 0.2, acknowledge: 0.15 }, decay: 0.05, replyDelay: [0.8, 1.6] },
  // grudges between the two (beef): unanswered stings add up and fade (half-life, seconds)
  beef: { halfLife: 120, surface: 0.6 },
  // league rules (menu): taunting is what a referee would call - provocation is dialled down
  league: { provoke: 0.55 },
  // how loud a group may be by window (multiplies the intent weight): no celebrating at length during play
  windowK: { live: { provoke: 0.6, celebrate: 0.8 }, justAfter: {}, dead: {}, check: { celebrate: 0.6 }, over: {} },
};
