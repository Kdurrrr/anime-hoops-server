// An athlete = a profile (attributes, measurements, style) + the capabilities derived from it +
// temporary modifiers. Systems read `athlete.d` (the effective capabilities); nothing else.
//
//   base attributes / measurements / style  -> profile.attrs       (persistent, from JSON files)
//   derived capabilities                    -> athlete.base        (recomputed when attributes change)
//   temporary modifiers                     -> athlete.mods        (fatigue, discomfort... none built in yet)
//   effective view                          -> athlete.d           (base x modifiers; same object forever)
//   contextual state (speed, feet, ball...) -> lives in the rig / dribble brain, not here
import { deriveCaps, CAP_LIST, resolveAttrs } from './capabilities.js';
import { SCHEMA, MOVE_NAMES, SHOT_TECHS, SHOT_CATS, FINISH_TECHS, DUNK_TECHS } from './schema.js';

export class Athlete {
  constructor(profile = {}) {
    this.d = {};
    this.mods = [];
    this.load(profile);
  }

  load(profile) {
    this.profile = { id: profile.id || 'custom', name: profile.name || 'Athlete', notes: profile.notes || '', attrs: { ...(profile.attrs || {}) } };
    this.recompute();
  }

  set(id, value) { this.profile.attrs[id] = value; this.recompute(); }
  unset(id) { delete this.profile.attrs[id]; this.recompute(); }

  recompute() {
    const { attrs, values, deps } = deriveCaps(this.profile.attrs);
    this.attrs = attrs; this.base = values; this.deps = deps;
    this.apply();
  }

  // ------------------------------------------------------------ temporary modifiers
  // { id, source, caps: { capKey: { mul, add } }, life (s, optional) }
  addMod(mod) { this.mods = this.mods.filter((m) => m.id !== mod.id); this.mods.push({ ...mod }); this.apply(); }
  removeMod(id) { const n = this.mods.length; this.mods = this.mods.filter((m) => m.id !== id); if (this.mods.length !== n) this.apply(); }
  update(dt) {
    if (!this.mods.length) return;
    let changed = false;
    for (const m of this.mods) if (m.life != null) { m.life -= dt; if (m.life <= 0) changed = true; }
    if (changed) { this.mods = this.mods.filter((m) => m.life == null || m.life > 0); this.apply(); }
  }

  // effective capabilities: base x modifiers, assembled into the shapes systems use
  apply() {
    const v = { ...this.base };
    for (const m of this.mods) for (const [k, e] of Object.entries(m.caps || {})) {
      if (typeof v[k] !== 'number') continue;
      v[k] = v[k] * (e.mul ?? 1) + (e.add ?? 0);
    }
    const d = this.d;
    for (const k of Object.keys(d)) delete d[k];
    for (const [k, x] of Object.entries(v)) if (!k.includes('.')) d[k] = x;
    d.tier = { walk: v.walkSpeed, jog: v.tierJog, run: v.tierRun, sprint: v.tierSprint };
    // defense, rebounding and contact capabilities: d.def.lag, d.reb.read, d.ct.mass, ...
    for (const g of ['def', 'reb', 'ct', 'off', 'cond', 'team']) d[g] = {};
    for (const [k, x] of Object.entries(v)) { const i = k.indexOf('.'); if (i > 0 && (k.startsWith('def.') || k.startsWith('reb.') || k.startsWith('ct.') || k.startsWith('off.') || k.startsWith('cond.') || k.startsWith('team.'))) d[k.slice(0, i)][k.slice(i + 1)] = x; }
    d.tend = { ...(this.attrs.tendencies || {}) };            // (team-play tendencies as given; team/roster.js fills the rest)
    d.moves = {};
    for (const m of MOVE_NAMES) {
      const o = {};
      for (const f of ['skill', 'tempo', 'precision', 'width', 'sell', 'exit', 'demand', 'recover', 'comfort']) o[f] = v[`mv.${m}.${f}`];
      d.moves[m] = o;
    }
    d.moves.go = { ...d.moves.hesitation };          // the release out of a hesitation
    d.style = { tempo: this.attrs.tempo, width: this.attrs.width, height: this.attrs.dribbleHeight, aggression: this.attrs.aggression, flair: this.attrs.flair, risk: this.attrs.risk, stance: this.attrs.stance, favored: this.attrs.favored || {} };
    // personality (choices and body language only): ego, temper, expressiveness, self-belief - and the
    // composure rating that keeps feelings out of decisions
    const A = this.attrs;
    d.persona = { ego: A.ego ?? 0, temper: A.temper ?? 0.35, expressive: A.expressive ?? 0.35, selfBelief: A.selfBelief ?? 0, flair: A.flair ?? 0, composure: (A.composure ?? 60) / 100,
      // how they talk (src/talk) and who they are
      trash: A.trash ?? 0.15, humor: A.humor ?? 0.3, respect: A.respect ?? 0.6, serious: A.serious ?? 0.3, chatty: A.chatty ?? 0.35, hype: A.hype ?? 0.35,
      erratic: A.erratic ?? 0, spanglish: A.spanglish ?? 0, petty: A.petty ?? 0.3, restless: A.restless ?? 0.3, age: A.age ?? 27, iq: ((A.anticipation ?? 60) + (A.defIQ ?? 60) + (A.discipline ?? 60)) / 300,
      // effort personality (athlete/pacing.js): what they choose to spend, never what the body can do
      motor: A.motor ?? 0.5, reckless: A.reckless ?? 0.15, motivation: A.motivation ?? 0.2 };
    // shooting: category skills, situational capabilities, per-technique execution factors
    d.shot = { skill: {}, tech: {}, range: v.shotRange, vmax: v.shotVmax, comp: v.shotComp, balance: v.shotBalance, prep: v.shotPrep, touch: v.shotSpin, combo: v.shotCombo, fadePush: v.fadePush, hopPush: v.hopPush, turn: v.shotTurn,
      weakFinish: v.weakFinish, wrongFoot: v.wrongFoot, jumpOne: v.jumpOne, convert: v.jumpConvert, euroPush: v.euroPush, contestK: v['sh.contestK'] };
    for (const c of SHOT_CATS) d.shot.skill[c] = v[`shotSkill.${c}`];
    for (const t of [...Object.keys(SHOT_TECHS), ...Object.keys(FINISH_TECHS)]) {
      const o = {};
      for (const f of ['skill', 'sig', 'prep', 'demand', 'comfort']) o[f] = v[`sh.${t}.${f}`];
      d.shot.tech[t] = o;
    }
    // dunking: physical-skill capabilities, per-technique factors, tendencies (how they like to dunk)
    d.dunk = { skill: v.dunkSkill, reach: v.standReach, palm: v.palmGrip, slam: v.slamSpeed, windUp: v.windUp, hangGrip: v.hangGrip, tech: {} };
    for (const t of Object.keys(DUNK_TECHS)) {
      const o = {};
      for (const f of ['skill', 'sig', 'time', 'demand', 'comfort']) o[f] = v[`dk.${t}.${f}`];
      d.dunk.tech[t] = o;
    }
    d.dunkStyle = { tendency: this.attrs.dunkTendency, power: this.attrs.dunkPower, flash: this.attrs.dunkFlash, hands: this.attrs.dunkHands, rimHang: this.attrs.rimHang, favored: this.attrs.favoredDunk || {}, risk: this.attrs.risk, flair: this.attrs.flair };
    // shooting FORM: how the shot looks (style), never how well it goes in
    const a = this.attrs;
    d.form = { motion: a.formMotion, setPoint: a.setPoint, timing: a.releaseTiming, arc: a.arc, tempo: a.shotTempo, dip: a.dip, elbow: a.elbowFlare, stagger: a.stagger, drift: a.drift, legKick: a.legKick, follow: a.followHold, bank: a.bank, takeoff: a.takeoffPref, favoredShot: a.favoredShot || {}, favoredFinish: a.favoredFinish || {} };
  }

  // which raw attributes a capability depends on (for the inspector)
  inputsOf(capKey) { return [...(this.deps[capKey] || [])]; }
  // attributes in the profile the current capability set doesn't use (ready for the future index)
  unusedAttrs() {
    const used = new Set(); for (const s of Object.values(this.deps)) for (const id of s) used.add(id);
    return Object.keys(this.attrs).filter((id) => !used.has(id));
  }
  toJSON() { return { id: this.profile.id, name: this.profile.name, notes: this.profile.notes, attrs: this.profile.attrs }; }
}

// validation: warnings only (a profile with odd values still loads)
export function validate(profile) {
  const out = [];
  for (const [id, v] of Object.entries(profile.attrs || {})) {
    const def = SCHEMA[id];
    if (!def) { out.push(`unknown attribute "${id}" (kept, unused)`); continue; }
    if (def.range && typeof v === 'number' && (v < def.range[0] || v > def.range[1])) out.push(`${id}=${v} outside provisional range ${def.range.join('..')}`);
  }
  return out;
}

export { CAP_LIST, resolveAttrs };
