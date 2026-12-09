// ui/net/softcanvas.js - a tiny software canvas for headless runs (the tests, the PNG renderer). It implements only
// what the pixel UI uses (fillStyle, globalAlpha, fillRect, drawImage, createPattern) and records the calls, so a test
// can prove "whole pixels only, nothing outside the canvas, nothing curved". Any other canvas call is counted in `bad`.
const parse = (c) => {
  if (c[0] === '#') {
    const h = c.length === 4 ? [...c.slice(1)].map((x) => x + x).join('') : c.slice(1);
    return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16), h.length >= 8 ? parseInt(h.slice(6, 8), 16) : 255];
  }
  const m = String(c).match(/[\d.]+/g) || [0, 0, 0];
  return [+m[0] || 0, +m[1] || 0, +m[2] || 0, m[3] != null ? Math.round(+m[3] * 255) : 255];
};
const colCache = new Map();
const rgba = (c) => { let v = colCache.get(c); if (!v) { v = parse(c); colCache.set(c, v); } return v; };

export class SoftCanvas {
  constructor(w = 1, h = 1) {
    this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4);
    this.fillStyle = '#000000'; this.globalAlpha = 1; this.log = null; this.bad = []; this.saves = 0;
    for (const n of ['arc', 'stroke', 'fill', 'fillText', 'strokeText', 'strokeRect', 'createLinearGradient', 'createRadialGradient', 'beginPath', 'moveTo', 'lineTo',
      'ellipse', 'quadraticCurveTo', 'bezierCurveTo', 'clip', 'rotate', 'scale', 'translate', 'clearRect', 'putImageData', 'measureText']) this[n] = () => { this.bad.push(n); };
  }
  getContext() { return this; }
  save() { this.saves++; } restore() { this.saves--; } setTransform() {}
  createPattern(src) { return { src }; }
  record() { this.log = []; return this; }
  _px(x, y, c, a) {
    const i = (y * this.width + x) * 4, d = this.data, k = (c[3] / 255) * a;
    if (k >= 0.999) { d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255; return; }
    d[i] = d[i] + (c[0] - d[i]) * k; d[i + 1] = d[i + 1] + (c[1] - d[i + 1]) * k; d[i + 2] = d[i + 2] + (c[2] - d[i + 2]) * k; d[i + 3] = Math.max(d[i + 3], k * 255);
  }
  fillRect(x, y, w, h) {
    if (this.log) this.log.push({ op: 'rect', x, y, w, h });
    const fs = this.fillStyle, a = this.globalAlpha;
    const x0 = Math.max(0, Math.floor(x)), y0 = Math.max(0, Math.floor(y)), x1 = Math.min(this.width, Math.ceil(x + w)), y1 = Math.min(this.height, Math.ceil(y + h));
    if (typeof fs === 'object' && fs && fs.src) {
      const s = fs.src;
      for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) {
        const si = ((j % s.height) * s.width + (i % s.width)) * 4;
        if (s.data[si + 3]) this._px(i, j, [s.data[si], s.data[si + 1], s.data[si + 2], s.data[si + 3]], a);
      }
      return;
    }
    const c = rgba(String(fs));
    for (let j = y0; j < y1; j++) for (let i = x0; i < x1; i++) this._px(i, j, c, a);
  }
  drawImage(src, dx, dy, dw, dh) {
    if (this.log) this.log.push({ op: 'img', x: dx, y: dy, w: dw ?? src.width, h: dh ?? src.height });
    if (!src.data) return;
    const w = src.width, h = src.height, a = this.globalAlpha;
    for (let j = 0; j < h; j++) {
      const Y = dy + j; if (Y < 0 || Y >= this.height) continue;
      for (let i = 0; i < w; i++) {
        const X = dx + i; if (X < 0 || X >= this.width) continue;
        const si = (j * w + i) * 4; if (!src.data[si + 3]) continue;
        this._px(X, Y, [src.data[si], src.data[si + 1], src.data[si + 2], src.data[si + 3]], a);
      }
    }
  }
}

// a fake document whose canvases are software canvases (the pixel font and the dither patterns make canvases through it)
export function installSoftDocument() {
  const was = globalThis.document;
  globalThis.document = { createElement: () => new SoftCanvas(1, 1), head: { appendChild() {} }, body: { appendChild() {} } };
  // canvases made by createElement get their size from the caller; make width/height setters reallocate
  const mk = () => {
    const c = new SoftCanvas(1, 1); let w = 1, h = 1;
    Object.defineProperty(c, 'width', { get: () => w, set: (v) => { w = v; c.data = new Uint8ClampedArray(w * h * 4); } });
    Object.defineProperty(c, 'height', { get: () => h, set: (v) => { h = v; c.data = new Uint8ClampedArray(w * h * 4); } });
    return c;
  };
  globalThis.document.createElement = mk;
  return () => { globalThis.document = was; };
}
