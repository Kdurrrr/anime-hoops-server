// anim/hd/index.js - the HD cinematic layer's entry (Agent 12; docs/anime/anim.md s.12). The Styles' cine.js import
// from here: registerScene(name, scene) and the toolkit (compose C, energy E, type TY, the figure art).
export { bindHD, renderFrame, hdSkip, hdActive, hdStats, resetStats, registerScene, sceneFor, sceneNames, shot, panelShot, portrait, makeR, GENERIC, DRAWN } from './render.js';
export { hdSettings, hdSettingsDirty, overlay, overlayOf, makeCanvas, cached, cacheStats, setCanvasFactory, ease, env, span, clamp, lerp, sat, smooth, rgb, rgba, mixHex, darker, lighter, lum, hexOr, shadeOf } from './core.js';
export * as C from './compose.js';
export * as E from './energy.js';
export * as TY from './type.js';
export * as P from './paint.js';
export { drawBust, drawEyeCU, drawHandBall, drawBody, lookPal, boltAcross, BODY_POSES, INK } from './figure.js';
export * as S from './stage.js';
export * as HERO from './hero.js';
import './scenes.js';
