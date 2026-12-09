// Personality families (who they are as people - never how good they are). A copy of the stranger
// generator's families (src/athlete/stranger.js stays frozen for its own tests), so the talk voices and
// the expression framework read the same traits. Each person is sampled around a family centre with
// noise, then tilted by age. `comp` is a composure offset (rating points); `iq` an IQ offset for the
// clueless. Weights are the share at an ordinary court; nothing here correlates with skill.
// traits: trash humor respect serious chatty hype erratic | ego temper expressive selfBelief
export const FAMILIES = {
  fair: { w: 22, t: { trash: 0.05, humor: 0.4, respect: 0.92, serious: 0.4, chatty: 0.4, hype: 0.4, ego: -0.25, temper: 0.2, expressive: 0.45, selfBelief: 0.1 }, comp: 8 },
  regular: { w: 15, t: {}, comp: 0 },
  hype: { w: 12, t: { hype: 0.9, expressive: 0.85, chatty: 0.7, respect: 0.7, humor: 0.5, trash: 0.2 }, comp: -4 },
  joker: { w: 10, t: { humor: 0.9, chatty: 0.7, serious: -0.1, respect: 0.6, trash: 0.3, expressive: 0.6 }, comp: 0 },
  trash: { w: 10, t: { trash: 0.85, ego: 0.7, respect: 0.22, chatty: 0.85, temper: 0.5, expressive: 0.7, selfBelief: 0.6, humor: 0.35 }, comp: -2 },
  stoic: { w: 7, t: { expressive: 0.1, chatty: 0.06, temper: 0.15, trash: 0.05, serious: 0.7, hype: 0.1, humor: 0.15 }, comp: 18 },
  tryhard: { w: 6, t: { serious: 0.92, temper: 0.6, chatty: 0.4, trash: 0.3, respect: 0.5, selfBelief: 0.4, humor: 0.1 }, comp: 2 },
  hothead: { w: 6, t: { temper: 0.92, trash: 0.45, respect: 0.32, expressive: 0.75, ego: 0.3, chatty: 0.55 }, comp: -22 },
  goof: { w: 5, t: { serious: -0.85, humor: 0.8, chatty: 0.6, respect: 0.55, hype: 0.5, expressive: 0.7 }, comp: -5 },
  shy: { w: 3, t: { selfBelief: -0.7, chatty: 0.18, expressive: 0.3, respect: 0.8, trash: 0, humor: 0.25 }, comp: -10 },
  wildcard: { w: 2, t: { erratic: 0.9, temper: 0.6, humor: 0.6, chatty: 0.8, expressive: 0.9, respect: 0.4, trash: 0.4 }, comp: -15 },
  clueless: { w: 2, t: { chatty: 0.5, humor: 0.45, serious: -0.1, respect: 0.6, selfBelief: 0.2 }, comp: -8, iq: -20 },
};
export const TRAIT_DEFAULTS = { trash: 0.15, humor: 0.3, respect: 0.6, serious: 0.3, chatty: 0.35, hype: 0.35, erratic: 0, ego: 0, temper: 0.35, expressive: 0.35, selfBelief: 0, petty: 0.3, restless: 0.3 };
// the one-word read other people get of a family (the intro card)
export const FAMILY_WORD = { fair: 'good sport', regular: '', hype: 'loud', joker: 'jokester', trash: 'trash talker', stoic: 'quiet', tryhard: 'tryhard', hothead: 'short fuse', goof: 'not serious', shy: 'nervous', wildcard: 'wildcard', clueless: 'clueless' };
