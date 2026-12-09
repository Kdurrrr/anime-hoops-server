// A small DOM for running the phone headless (src/anime/tests/world-phone.test.js): elements with classList, dataset,
// style, children, events that bubble, click(), querySelectorAll for simple compound selectors ('.a.b:not(.c)', comma
// lists), getElementById; canvases whose 2d context accepts every call and draws nothing (getImageData returns zeros).
// No layout: getBoundingClientRect() is all zeros and offsetParent is undefined.
// installDom() -> restore(): sets globalThis.document (and window/localStorage if missing) until restore() is called.
const noop = () => {};

function ctx2d(c) {
  const target = {
    canvas: c,
    getImageData: (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4)) }),
    createImageData: (w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(Math.max(0, w * h * 4)) }),
    measureText: (s) => ({ width: String(s).length * 4 }),
    createPattern: () => ({}), createLinearGradient: () => ({ addColorStop: noop }), createRadialGradient: () => ({ addColorStop: noop }),
    getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  };
  return new Proxy(target, { get: (t, k) => (k in t ? t[k] : noop), set: (t, k, v) => { t[k] = v; return true; } });
}

class ClassList {
  constructor(e) { this.e = e; }
  get _s() { return new Set(this.e._cls.split(/\s+/).filter(Boolean)); }
  _w(s) { this.e._cls = [...s].join(' '); }
  add(...c) { const s = this._s; for (const x of c) s.add(x); this._w(s); }
  remove(...c) { const s = this._s; for (const x of c) s.delete(x); this._w(s); }
  toggle(c, on) { const s = this._s, want = on === undefined ? !s.has(c) : !!on; if (want) s.add(c); else s.delete(c); this._w(s); return want; }
  contains(c) { return this._s.has(c); }
}

// '.a.b:not(.c)' and descendant lists ('.act .pk-btn') -> test(e)
function compound(one) {
  const nots = [], m = one.replace(/:not\(([^)]*)\)/g, (_, x) => { nots.push(x); return ''; });
  const tag = (m.match(/^[a-z]+/i) || [null])[0];
  const id = (m.match(/#([\w-]+)/) || [null, null])[1];
  const cls = [...m.matchAll(/\.([\w-]+)/g)].map((x) => x[1]);
  const notT = nots.map(compile);
  return (e) => (!tag || e.tagName === tag.toUpperCase()) && (!id || e.id === id) && cls.every((c) => e.classList?.contains(c)) && notT.every((t) => !t(e));
}
function compile(sel) {
  const alts = sel.split(',').map((s) => s.trim()).filter(Boolean).map((alt) => {
    const parts = alt.split(/\s+(?![^(]*\))/).map(compound);
    return (e) => {
      if (!parts[parts.length - 1](e)) return false;
      let k = parts.length - 2, a = e.parentNode;
      while (k >= 0 && a) { if (a.classList && parts[k](a)) k--; a = a.parentNode; }
      return k < 0;
    };
  });
  return (e) => alts.some((f) => f(e));
}

export class El {
  constructor(tag, doc) {
    this.tagName = String(tag).toUpperCase(); this.ownerDocument = doc; this._cls = ''; this.classList = new ClassList(this);
    this.childNodes = []; this.parentNode = null; this.dataset = {}; this._l = new Map(); this.id = ''; this.title = ''; this.textContent = '';
    this.scrollTop = 0; this.nodeType = 1;
    const st = { setProperty(k, v) { st[k] = v; }, removeProperty(k) { delete st[k]; } };
    this.style = st;
    if (this.tagName === 'CANVAS') { this.width = 300; this.height = 150; let cx = null; this.getContext = () => (cx || (cx = ctx2d(this))); this.toDataURL = () => 'data:image/png;base64,'; }
  }
  get className() { return this._cls; } set className(v) { this._cls = String(v); }
  get children() { return this.childNodes.filter((n) => n.nodeType === 1); }
  get firstChild() { return this.childNodes[0] || null; }
  get lastChild() { return this.childNodes[this.childNodes.length - 1] || null; }
  get nextSibling() { const p = this.parentNode; if (!p) return null; return p.childNodes[p.childNodes.indexOf(this) + 1] || null; }
  get isConnected() { let e = this; while (e.parentNode) e = e.parentNode; return e === this.ownerDocument?.documentElement; }
  get offsetParent() { return undefined; }
  _adopt(n) { if (typeof n === 'string') n = this.ownerDocument.createTextNode(n); if (n.parentNode) n.parentNode._drop(n); n.parentNode = this; return n; }
  _drop(n) { const i = this.childNodes.indexOf(n); if (i >= 0) this.childNodes.splice(i, 1); n.parentNode = null; }
  append(...ns) { for (const n of ns) if (n != null) this.childNodes.push(this._adopt(n)); }
  appendChild(n) { this.append(n); return n; }
  prepend(...ns) { for (const n of ns.reverse()) if (n != null) this.childNodes.unshift(this._adopt(n)); }
  insertBefore(n, ref) { if (!ref) return this.appendChild(n); n = this._adopt(n); const i = this.childNodes.indexOf(ref); this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); return n; }
  removeChild(n) { this._drop(n); return n; }
  replaceChildren(...ns) { for (const c of [...this.childNodes]) this._drop(c); this.append(...ns); }
  remove() { this.parentNode?._drop(this); }
  contains(n) { while (n) { if (n === this) return true; n = n.parentNode; } return false; }
  addEventListener(t, f, o) { const cap = o === true || !!o?.capture; if (!this._l.has(t)) this._l.set(t, []); this._l.get(t).push({ f, cap }); }
  removeEventListener(t, f) { const L = this._l.get(t); if (L) this._l.set(t, L.filter((x) => x.f !== f)); }
  dispatchEvent(ev) {
    ev.target = ev.target || this; let stop = false;
    ev.stopPropagation = () => { stop = true; }; ev.preventDefault = () => { ev.defaultPrevented = true; };
    const path = []; for (let e = this; e; e = e.parentNode) path.push(e);
    for (const e of [...path].reverse()) { if (stop) break; for (const l of e._l.get(ev.type) || []) if (l.cap) { ev.currentTarget = e; l.f(ev); } }
    for (const e of path) { if (stop) break; for (const l of e._l.get(ev.type) || []) if (!l.cap) { ev.currentTarget = e; l.f(ev); } }
    return !ev.defaultPrevented;
  }
  click() { this.dispatchEvent({ type: 'mousedown' }); this.dispatchEvent({ type: 'click' }); }
  getBoundingClientRect() { return { left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0, x: 0, y: 0 }; }
  scrollIntoView() {}
  setAttribute(k, v) { if (k === 'class') this._cls = String(v); else if (k === 'id') this.id = String(v); else this[k] = v; }
  getAttribute(k) { return k === 'class' ? this._cls : this[k] ?? null; }
  querySelectorAll(sel) { const t = compile(sel), out = []; const walk = (e) => { for (const c of e.children) { if (t(c)) out.push(c); walk(c); } }; walk(this); return out; }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  // (tests) every text drawn under this element is a canvas; this finds elements by class
  all(cls) { return this.querySelectorAll('.' + cls); }
}

export function installDom() {
  const was = { document: globalThis.document, localStorage: globalThis.localStorage, window: globalThis.window };
  const doc = {
    createElement: (t) => new El(t, doc),
    createTextNode: (s) => ({ nodeType: 3, textContent: String(s), parentNode: null }),
    getElementById: (id) => { const walk = (e) => { if (e.id === id) return e; for (const c of e.children || []) { const r = walk(c); if (r) return r; } return null; }; return walk(doc.documentElement); },
    addEventListener() {}, removeEventListener() {},
  };
  doc.documentElement = new El('html', doc); doc.head = new El('head', doc); doc.body = new El('body', doc);
  doc.documentElement.append(doc.head, doc.body);
  globalThis.document = doc;
  if (!globalThis.localStorage) { const m = new Map(); globalThis.localStorage = { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), clear: () => m.clear() }; }
  return () => { globalThis.document = was.document; globalThis.localStorage = was.localStorage; };
}
