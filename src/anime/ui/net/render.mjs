// ui/net/render.mjs - renders every scenario headlessly (a software canvas, fillRect only) to PNG, upscaled with
// nearest-neighbour, to LOOK at them.   node src/anime/ui/net/render.mjs <outDir> [scale=3] [scenarioFilter] [WxH,...]
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';
import { SoftCanvas, installSoftDocument } from './softcanvas.js';
import { SCENARIOS, SIZES, drawScenario } from './scenarios.js';
import { backdrop } from './backdrop.js';
import { resetPatterns } from './gfx.js';

const crcT = new Int32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = crcT[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
function chunk(type, data) {
  const t = Buffer.from(type), len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const cr = Buffer.alloc(4); cr.writeUInt32BE(crc(Buffer.concat([t, data])));
  return Buffer.concat([len, t, data, cr]);
}
export function png(cv, k = 1) {
  const W = cv.width * k, H = cv.height * k, raw = Buffer.alloc((W * 3 + 1) * H);
  for (let y = 0; y < H; y++) {
    raw[y * (W * 3 + 1)] = 0;
    for (let x = 0; x < W; x++) { const s = (Math.floor(y / k) * cv.width + Math.floor(x / k)) * 4, o = y * (W * 3 + 1) + 1 + x * 3; raw[o] = cv.data[s]; raw[o + 1] = cv.data[s + 1]; raw[o + 2] = cv.data[s + 2]; }
  }
  const ih = Buffer.alloc(13); ih.writeUInt32BE(W, 0); ih.writeUInt32BE(H, 4); ih[8] = 8; ih[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ih), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

if (process.argv[1] && process.argv[1].endsWith('render.mjs')) {
  const [out = '.', scale = '3', filter = '', sizes = ''] = process.argv.slice(2);
  mkdirSync(out, { recursive: true });
  const restore = installSoftDocument();
  const want = sizes ? sizes.split(',').map((s) => s.split('x').map(Number)) : SIZES;
  let n = 0;
  for (const sc of SCENARIOS) {
    if (filter && !sc.id.includes(filter)) continue;
    for (const [W, H] of want) {
      resetPatterns();
      const cv = new SoftCanvas(W, H);
      drawScenario(sc, W, H, cv, backdrop);
      writeFileSync(`${out}/${sc.id}-${W}x${H}.png`, png(cv, +scale)); n++;
    }
  }
  restore();
  console.log(`${n} frames in ${out}`);
}
