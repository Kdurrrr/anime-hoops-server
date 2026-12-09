// The Styles framework (src/anime/core): one import for Style agents, the AI, the HUD and main.js.
// API and examples: docs/anime/core.md. Contracts: docs/anime/CONTRACTS.md.
export { createStylesLayer } from './layer.js';
export { registerStyle, registerZone, getStyle, getZone, listStyles, listZones, validateStyle, equipStyle, unequipStyle, copyPool, STYLE_MOD } from './style.js';
export { registerAbility, getAbility, listAbilities, tryActivate, checkRequires, SLOTS, resolveEntry, entryIds, copyInfo, canCopy, setCopyRules, copyRules, registerChain, getChain, chainOfAbility } from './ability.js';
export { VIS, VIS_DEFAULTS, EFFECT_KINDS, installVisibilityDraw } from './visibility.js';
export { MOVESET } from './moveset.js';
export { applyStatus, removeStatus, hasFlag, statusList, clearStatuses, CONTROL_FLAGS, MOD_ID as STATUS_MOD } from './status.js';
export { createRngBank, stream, hash32, rngFor, force } from './rng.js';
export { createBus } from './bus.js';
export { acquire, revalidate, aimDir, STRATEGIES } from './targeting.js';
export { addCatchRule, addHandFilter, addBodyPairFilter, sweep, FULL_COURT, LIVE_PHASES } from './engine.js';
export { NEUTRAL } from './gate.js';
export { DEV, STACK_CAPS, METERS, AWAKEN, ZONE, FOLLOWUP_WINDOW } from '../balance.js';
