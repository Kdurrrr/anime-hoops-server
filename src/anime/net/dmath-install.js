// Side-effect entry: install the deterministic Math (net/dmath.js) over globalThis.Math. Import it FIRST - before any
// sim module - on the server's room worker, on every client page and in tools that compare runs:
//   import './net/dmath-install.js';        (main.js: the first import; Node: node --import ./src/anime/net/dmath-install.js)
import { install } from './dmath.js';

install();
