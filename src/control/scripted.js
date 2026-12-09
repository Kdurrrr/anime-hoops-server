// A scripted controller for tests: either a list of timed steps
//   [{ t: 0, dir: {x: 1, y: 0}, sprint: true }, { t: 0.8, moves: ['jump'] }, ...]
// (each step's input holds until the next one; one-shot `moves` / `arrows` fire once, on the step's
// first frame), or a function (time, athlete, world) -> input. Same input object as the keyboard.
export class ScriptedController {
  constructor(script) {
    this.script = script; this.t = 0; this.idx = -1; this.info = { role: '-', state: 'scripted' };
  }
  read(p, world, dt) {
    const t = this.t; this.t += dt;
    if (typeof this.script === 'function') return { dir: { x: 0, y: 0 }, moves: [], arrows: [], ...this.script(t, p, world) };
    let i = this.idx;
    while (i + 1 < this.script.length && this.script[i + 1].t <= t + 1e-9) i++;
    const step = i >= 0 ? this.script[i] : {};
    const fresh = i !== this.idx; this.idx = i;
    const { t: _t, ...inp } = step;
    return { dir: { x: 0, y: 0 }, ...inp, moves: fresh ? [...(inp.moves || [])] : [], arrows: fresh || inp.holdArrows ? [...(inp.arrows || [])] : [] };
  }
}
