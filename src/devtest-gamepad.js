// The controller (pad-01 ...): gate part 'gamepad'
//   const { T } = await import('/src/devtest-def.js'); await T.regress('gamepad')
// A fake pad (window.__fakePad: what navigator.getGamepads() would give) drives the REAL path: control/gamepad.js
// presses keys on window, main.js's keyboard handler and readInput() read them - window.__input stays null (the
// test shortcut that skips readInput). Button indices are the standard mapping.
const H0 = { x: 71.25, y: 91 };
const B = { cross: 0, circle: 1, square: 2, triangle: 3, L1: 4, R1: 5, L2: 6, R2: 7, options: 9, R3: 11, up: 12, down: 13, left: 14, right: 15, touch: 17 };

function fakePad() {
  const p = { id: 'DualSense Wireless Controller (STANDARD GAMEPAD Vendor: 054c Product: 0ce6)', connected: true, buttons: Array.from({ length: 18 }, () => ({ pressed: false, value: 0 })), axes: [0, 0, 0, 0] };
  p.press = (name, on = true) => { const b = p.buttons[B[name]]; b.pressed = on; b.value = on ? 1 : 0; };
  p.stick = (which, x, y) => { const k = which === 'left' ? 0 : 2; p.axes[k] = x; p.axes[k + 1] = y; };
  p.clear = () => { for (const b of p.buttons) { b.pressed = false; b.value = 0; } p.axes.fill(0); };
  return p;
}

export function gamepadParts(T) {
  const P = () => window.player;
  // run `secs` of real frames with the fake pad set by fn(t, pad) each frame (no window.__input: readInput reads)
  const drive = (secs, fn, each) => {
    const pad = window.__fakePad;
    for (let i = 0, n = Math.round(secs * 60); i < n; i++) { fn?.(i / 60, pad); window.__input = null; window.__step(1); each?.(i / 60); }
    pad.clear(); window.__input = null; window.__step(2);
  };
  const setup = (ball = true) => { T.clearOpp(); T.useProfile('baseline'); T.reset(H0.x + 18, H0.y, Math.PI, ball); const p = P(); p.pickedUp = false; window.__fakePad.clear(); window.__input = null; window.__step(2); return p; };
  T.gamepadTests = () => {
    const out = {}, was = window.__fakePad;
    window.__fakePad = fakePad();
    try {
      // ---- the left stick: walk, jog, run - and R2 sprints
      const speedAt = (mag, r2 = false) => {
        const p = setup(false); let top = 0;
        drive(1.6, (t, pad) => { pad.stick('left', 0, -mag); if (r2) pad.press('R2'); }, (t) => { if (t > 1.2) top = Math.max(top, Math.hypot(p.vel.x, p.vel.y)); });
        return +top.toFixed(1);
      };
      const d = P().d;
      out.stick = { walk: speedAt(0.38), jog: speedAt(0.7), run: speedAt(1), sprint: speedAt(1, true), walkSpeed: +d.walkSpeed.toFixed(1), runSpeed: +d.runSpeed.toFixed(1) };
      // ---- square: shoot (a tap), held: hang
      {
        // (the shot log is capped: count what came after its last entry, not by its length)
        const p = setup(); const L0 = p.sc.log || [], last0 = L0[L0.length - 1]; let held = false;
        drive(2.6, (t, pad) => { pad.press('square', t >= 0.3 && t < 0.8); }, () => { if (p.sc.held && p.move?.shot) held = true; });
        const L = p.sc.log || [];
        out.square = { shots: L.length - 1 - L.lastIndexOf(last0), heldWhileDown: held };
      }
      // ---- the left stick's direction at square picks the shot (away from the rim = a fade)
      {
        const p = setup(); let tech = null;
        drive(2.6, (t, pad) => { if (t >= 0.3 && t < 0.5) pad.stick('left', 1, 0); else pad.stick('left', 0, 0); pad.press('square', t >= 0.32 && t < 0.36); }, () => { if (p.move?.shot && !tech) tech = p.move.plan.tech; });
        out.stickChoosesTheShot = tech;
      }
      // ---- L2 while dribbling: the fake (a hesitation)
      {
        const p = setup(); p.lastFake = null;
        drive(1.6, (t, pad) => { pad.stick('left', -1, 0); pad.press('L2', t >= 0.8 && t < 0.86); });
        out.L2 = p.lastFake?.name || null;
      }
      // ---- the right stick: a flick is one arrow tap (a dribble move); released, no key stays down
      {
        const p = setup(); const h0 = p.db?.hist?.length ?? 0;
        drive(1.6, (t, pad) => { pad.stick('left', -0.6, 0); pad.stick('right', t >= 0.6 && t < 0.68 ? 1 : 0, 0); });
        const moves = (p.db?.hist || []).slice(h0).map((m) => m.name);
        out.rightStick = { moves, arrowsLeftDown: window.game.pad.arrows.size };
      }
      // ---- triangle: Enter (here, with the test opponent: a game starts) - and only once
      {
        setup(); window.game.stopMatch?.();
        let starts = 0, had = !!window.game.match;
        drive(1.0, (t, pad) => { pad.press('triangle', t >= 0.2 && t < 0.5); }, () => { if (!!window.game.match && !had) starts++; had = !!window.game.match; });
        out.triangle = { gameStarted: starts };
        window.game.stopMatch?.(); T.clearOpp();
      }
      // ---- the phone (pad-02): options opens it, the d-pad moves the highlight, cross opens an app, circle backs out
      {
        setup(); const M = window.game.menu;
        const seq = [];
        drive(0.2, (t, pad) => pad.press('options', t < 0.05)); seq.push(['opened', M.isOpen]);
        drive(0.15, (t, pad) => pad.press('right', t < 0.05)); const f1 = document.querySelector('#menu .pad-focus');
        drive(0.15, (t, pad) => pad.press('right', t < 0.05)); const f2 = document.querySelector('#menu .pad-focus');
        seq.push(['moved', !!f1 && !!f2 && f1 !== f2]);
        drive(0.2, (t, pad) => pad.press('cross', t < 0.05)); seq.push(['app', M.app]);
        drive(0.2, (t, pad) => pad.press('circle', t < 0.05)); seq.push(['home', M.app]);
        drive(0.2, (t, pad) => pad.press('circle', t < 0.05)); seq.push(['closed', !M.isOpen]);
        if (M.isOpen) M.close();
        out.phone = Object.fromEntries(seq);
      }
      // ---- the glyphs (pad-02): the pad in use, the HUD and prompts show its buttons
      {
        setup(); drive(0.2, (t, pad) => pad.stick('left', 0.6, 0));
        const S = window.game.ui.hud(), pf = window.game.pad;
        out.glyphs = { usingPad: pf.usingPad, hudPad: !!S.pad, sony: pf.sony, name: pf.name };
      }
      // ---- rumble (pad-03): your shot on the rim, your bucket - and nothing with the switch off
      {
        setup(); const pf = window.game.pad, calls = [];
        window.__fakePad.vibrationActuator = { playEffect: (type, o) => { calls.push(type + ':' + o.duration); return Promise.resolve('complete'); } };
        const b = { by: P(), x: H0.x, y: H0.y, z: 10 };
        pf.busyUntil = 0; window.game.world.fx.ball.rim(b, 6); pf.busyUntil = 0;
        window.game.world.fx.judged({ by: P(), cat: 'mid' }, { made: true, kind: 'swish' });
        const on = calls.length;
        pf.rumbleOn = false; pf.busyUntil = 0; window.game.world.fx.ball.rim(b, 6); pf.rumbleOn = true;
        out.rumble = { played: on, offPlayed: calls.length - on };
        delete window.__fakePad.vibrationActuator;
      }
    } finally { window.__fakePad = was || null; window.__input = null; T.clearOpp(); T.useProfile('baseline'); }
    const S = out.stick;
    out.checks = {
      lightTiltWalks: Math.abs(S.walk - S.walkSpeed) < 0.6,
      halfTiltJogs: S.jog > S.walk + 1 && S.jog < S.run - 1,
      fullTiltRuns: S.run >= S.runSpeed * 0.9,
      r2Sprints: S.sprint > S.run + 1,
      squareShoots: out.square.shots === 1 && out.square.heldWhileDown,
      stickAwayFades: out.stickChoosesTheShot === 'fade',
      l2Fakes: out.L2 === 'hesitation',
      rightStickFlickIsAMove: out.rightStick.moves.length >= 1 && out.rightStick.arrowsLeftDown === 0,
      triangleIsOneEnter: out.triangle.gameStarted === 1,
      phoneOnThePad: out.phone.opened && out.phone.moved && !!out.phone.app && out.phone.home === null && out.phone.closed,
      glyphsWhileOnThePad: out.glyphs.usingPad && out.glyphs.hudPad && out.glyphs.sony,
      rumbleOnTheRimAndABucket: out.rumble.played >= 3 && out.rumble.offPlayed === 0,
    };
    out.ok = Object.values(out.checks).every(Boolean);
    return out;
  };
  return { gamepad: () => { const r = T.gamepadTests(); return { ok: !!r.ok, ...r.checks }; } };
}
