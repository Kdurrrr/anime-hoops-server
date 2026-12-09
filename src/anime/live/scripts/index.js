// live/scripts/index.js - the live cinematic scripts, by Style id, and which of the Styles' own cinematic names (and
// the room's hold names, net/hold.js AWAKEN_HOLD) each one answers to.
import giant from './giant.js';
import flash from './flash.js';
import phantom from './phantom.js';
import emperor from './emperor.js';
import ace from './ace.js';
import star from './star.js';
import gold from './gold.js';
import thief from './thief.js';
import jackpot from './jackpot.js';
import sniper from './sniper.js';
import lock from './lock.js';
import copycat from './copycat.js';

export const SCRIPTS = { jackpot, sniper, lock, flash, emperor, copycat, giant, phantom, ace, star, gold, thief };

// (not frozen since anime-34: registerLiveScript adds rows)
export const CINE_STYLE = {
  'giant.nothingAgainstMe': 'giant', 'giant.awaken': 'giant',
  'flash.iAmSpeed': 'flash',
  'lock.onlyDefender': 'lock',
  'sniper.starAlignment': 'sniper',
  'jackpot.allIn': 'jackpot',
  'copycat.awakening': 'copycat', 'copycat.perfectCopy': 'copycat',
  'phantom.awakening': 'phantom', 'phantom.vanishingPoint': 'phantom',
  'emperor.awakening': 'emperor', 'emperor.awaken': 'emperor',
  'ace.bestOfTheBest': 'ace', 'star.brightestStar': 'star', 'gold.differentLevel': 'gold', 'thief.usurpation': 'thief',
};
// anime-34 (Styles vol IV, docs/anime/styles4-core.md s.14): a Style registers its live cinematic from its own files -
// registerLiveScript(script, ['cine.name', ...]) - no edit of this file. script.id is the Style id. Register at module
// load (the Style's index.js), before live/index.js installs: its sounds are defined then. Returns an off().
export function registerLiveScript(sc, names = []) {
  if (!sc?.id) throw new Error('registerLiveScript: the script needs an id (the Style id)');
  SCRIPTS[sc.id] = sc;
  for (const n of [sc.name, ...names]) if (n) CINE_STYLE[n] = sc.id;
  return () => { if (SCRIPTS[sc.id] === sc) delete SCRIPTS[sc.id]; for (const [n, id] of Object.entries(CINE_STYLE)) if (id === sc.id) delete CINE_STYLE[n]; };
}
