// WebGL lighting pass. The game draws three low-res 2D buffers:
//   scene  - unlit colours (albedo)
//   shadow - solid mask of everything the sun/moon can't reach
//   light  - additive coloured light (lamps, floodlights, fireflies, glints)
// This shader combines them: ambient sky + direct sun (minus shadow) + banded lamp light,
// a soft bloom from the light buffer, colour grade and vignette. It runs at the low
// resolution, so the result stays pixel art when the canvas is scaled up.

const VS = `
attribute vec2 aPos;
varying vec2 vUv;
void main() { vUv = aPos * 0.5 + 0.5; gl_Position = vec4(aPos, 0.0, 1.0); }`;

const FS = `
precision mediump float;
varying vec2 vUv;
uniform sampler2D uScene, uShadow, uLight;
// volumetric light shafts (the forest: src/maps/forest/rays.js). uRays.r: where light reaches the ground
// under / at the edge of a canopy, uRays.g: the crowns themselves (shafts pass behind them). uRayDir: one
// march step (uv) along the direction the light travels on screen. uRayStr 0: no shafts (the beach).
uniform sampler2D uRays;
uniform vec2 uRayDir, uRayPerp, uCam;
uniform float uRayStr;
uniform vec3 uRayCol;
uniform vec2 uRes;
uniform vec3 uAmbient, uDirect;
uniform float uShadowDepth, uNight, uGolden, uTime;
uniform float uPulse, uPulseR;
uniform vec2 uPulseAt;

float bayer4(vec2 p) {
  vec2 q = mod(floor(p), 4.0);
  float i = q.x + q.y * 4.0;
  // 4x4 Bayer matrix, unrolled for GLSL ES 1.0
  if (i < 0.5) return 0.0/16.0;  if (i < 1.5) return 8.0/16.0;  if (i < 2.5) return 2.0/16.0;  if (i < 3.5) return 10.0/16.0;
  if (i < 4.5) return 12.0/16.0; if (i < 5.5) return 4.0/16.0;  if (i < 6.5) return 14.0/16.0; if (i < 7.5) return 6.0/16.0;
  if (i < 8.5) return 3.0/16.0;  if (i < 9.5) return 11.0/16.0; if (i < 10.5) return 1.0/16.0; if (i < 11.5) return 9.0/16.0;
  if (i < 12.5) return 15.0/16.0; if (i < 13.5) return 7.0/16.0; if (i < 14.5) return 13.0/16.0; return 5.0/16.0;
}

float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
// a ray source: sunlit ground inside a canopy's footprint (a fleck of light through the leaves), in a
// beam pattern fixed to the world and constant along the light's direction - distinct shafts, not haze
vec2 raySrc(vec2 p) {
  vec4 m = texture2D(uRays, p);
  float lit = m.r * (1.0 - m.g) * (1.0 - texture2D(uShadow, p).a);
  vec2 wp = vec2(p.x, 1.0 - p.y) * uRes + uCam;              // world pixels
  float s = dot(wp, uRayPerp);
  // broad beams, slowly breathing, with a finer grain inside them
  float beam = 0.5 + 0.5 * sin(s * 0.085 + sin(s * 0.023 + uTime * 0.13) * 2.4 + uTime * 0.09);
  beam *= 0.82 + 0.18 * sin(s * 0.31 - uTime * 0.21);
  return vec2(lit * beam * beam, lit);                       // (the beam, and the lit air around it)
}

void main() {
  vec3 albedo = texture2D(uScene, vUv).rgb;
  float sh = texture2D(uShadow, vUv).a;
  vec3 L = texture2D(uLight, vUv).rgb;

  vec2 px = 1.0 / uRes;
  vec3 glow = vec3(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854;
    vec2 o = vec2(cos(a), sin(a));
    glow += texture2D(uLight, vUv + o * px * 3.0).rgb;
    glow += texture2D(uLight, vUv + o * px * 8.0).rgb * 0.7;
  }
  glow /= 13.6;

  float d = bayer4(gl_FragCoord.xy);
  vec3 Lq = floor(L * 9.0 + d * 0.7 + 0.15) / 9.0;        // banded, lightly dithered lamp light

  vec3 direct = uDirect * (1.0 - sh * uShadowDepth);
  vec3 light = uAmbient + direct + Lq * 1.5;
  vec3 col = albedo * light;
  col += glow * (0.25 + 0.55 * uNight);

  // light shafts: walk down the light's path from this pixel; every fleck of lit ground the path lands on
  // means this bit of air is in a beam. Nearer flecks count more (the beam thins toward the leaves).
  if (uRayStr > 0.001) {
    vec2 acc = vec2(0.0); float w = 1.0, ws = 0.0;
    for (int i = 1; i <= 36; i++) {
      acc += raySrc(vUv + uRayDir * float(i)) * w;
      ws += w; w *= 0.94;
    }
    acc /= ws;
    float ray = (acc.x * 3.6 + acc.y * 0.9) * uRayStr * (1.0 - 0.85 * texture2D(uRays, vUv).g);
    ray = 0.8 * (1.0 - exp(-ray * 1.35));                    // (a soft shoulder: bright beams never clip to white)
    // dust and pollen turning in the beams, drifting with the air
    vec2 wp = vec2(vUv.x, 1.0 - vUv.y) * uRes + uCam;
    float mote = step(0.9965, h21(floor(wp + vec2(uTime * 2.3, uTime * 0.9 + sin(uTime * 0.7 + wp.x * 0.05) * 3.0))));
    ray += mote * ray * 6.0;
    float rq = floor(ray * 11.0 + d * 0.9) / 11.0;          // banded and dithered: pixel-art light
    col += uRayCol * rq * 0.9;
    col = mix(col, col * (1.0 + uRayCol * 0.35), clamp(rq * 1.5, 0.0, 1.0));   // and what it passes over glows a little
  }

  // grade: a little extra saturation, warm highlights at golden hour, cool lows at night
  float lum = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(lum), col, 1.07);
  col += vec3(0.06, 0.02, -0.03) * uGolden * smoothstep(0.35, 0.9, lum);
  col = mix(col, col * vec3(0.85, 0.92, 1.15), uNight * (1.0 - smoothstep(0.0, 0.5, lum)) * 0.6);

  vec2 q = vUv - 0.5;
  col *= 1.0 - dot(q * vec2(1.0, 1.3), q * vec2(1.0, 1.3)) * (0.55 + 0.35 * uNight);
  // impact pulse (a dunk's slam, dunk/cine.js): a flash of light and contrast, the frame's edges
  // pulled in, a thin shock ring running out from the rim
  if (uPulse > 0.001) {
    float dist = length(gl_FragCoord.xy - uPulseAt);
    float ring = (1.0 - smoothstep(0.0, 2.5, abs(dist - uPulseR))) * (1.0 - smoothstep(30.0, 200.0, uPulseR));
    col = mix(col, col * 1.22 + vec3(0.035, 0.03, 0.02), uPulse * 0.7);
    col *= 1.0 - dot(q, q) * uPulse * 1.1;
    col += vec3(1.0, 0.9, 0.75) * ring * uPulse * 0.25;
  }
  col = floor(col * 64.0 + 0.25 + d * 0.5) / 64.0;        // keep a limited, pixel-art palette feel
  gl_FragColor = vec4(col, 1.0);
}`;

function compile(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
  return s;
}

export class Compositor {
  constructor(canvas) {
    const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: false, preserveDrawingBuffer: true });
    if (!gl) throw new Error('WebGL unavailable');
    this.gl = gl;
    const prog = gl.createProgram();
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VS));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FS));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    gl.useProgram(prog);
    this.prog = prog;

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);

    this.tex = ['uScene', 'uShadow', 'uLight', 'uRays'].map((name, i) => {
      const t = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.uniform1i(gl.getUniformLocation(prog, name), i);
      return t;
    });
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.u = {};
    for (const n of ['uRes', 'uAmbient', 'uDirect', 'uShadowDepth', 'uNight', 'uGolden', 'uTime', 'uPulse', 'uPulseR', 'uPulseAt', 'uRayDir', 'uRayPerp', 'uCam', 'uRayStr', 'uRayCol']) this.u[n] = gl.getUniformLocation(prog, n);
    // (no shafts by default: a 1x1 empty ray texture; a map that wants them sets this.rays each frame)
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tex[3]);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    this.rays = null;
  }

  render(scene, shadow, light, sky, t, pulse = null) {
    const gl = this.gl;
    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight);
    [scene, shadow, light].forEach((cv, i) => {
      gl.activeTexture(gl.TEXTURE0 + i);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[i]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
    });
    gl.uniform2f(this.u.uRes, scene.width, scene.height);
    gl.uniform3fv(this.u.uAmbient, sky.ambient);
    gl.uniform3fv(this.u.uDirect, sky.direct);
    gl.uniform1f(this.u.uShadowDepth, sky.shadowDepth);
    gl.uniform1f(this.u.uNight, sky.night);
    gl.uniform1f(this.u.uGolden, sky.golden);
    gl.uniform1f(this.u.uTime, t);
    gl.uniform1f(this.u.uPulse, pulse?.k || 0);
    gl.uniform1f(this.u.uPulseR, pulse?.r || 0);
    gl.uniform2f(this.u.uPulseAt, pulse?.x || 0, pulse?.y || 0);
    const R = this.rays;
    if (R && R.str > 0.001) {
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, this.tex[3]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, R.cv);
      gl.uniform2f(this.u.uRayDir, R.dir[0], R.dir[1]); gl.uniform2f(this.u.uRayPerp, R.perp[0], R.perp[1]);
      gl.uniform2f(this.u.uCam, R.cam[0], R.cam[1]); gl.uniform3fv(this.u.uRayCol, R.col);
    }
    gl.uniform1f(this.u.uRayStr, R ? R.str : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
}

// Soft coloured light blob into the light buffer (additive). Coordinates in world pixels.
export function glow(lctx, x, y, r, rgb, intensity) {
  if (intensity <= 0.002 || r <= 0) return;
  const g = lctx.createRadialGradient(x, y, 0, x, y, r);
  const [cr, cg, cb] = rgb;
  g.addColorStop(0, `rgba(${cr},${cg},${cb},${Math.min(1, intensity)})`);
  g.addColorStop(0.45, `rgba(${cr},${cg},${cb},${Math.min(1, intensity) * 0.45})`);
  g.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
  lctx.fillStyle = g;
  lctx.fillRect(x - r, y - r, r * 2, r * 2);
}

// Elliptical pool (for light cast on the ground from a raised source).
export function pool(lctx, x, y, rx, ry, rgb, intensity) {
  lctx.save();
  lctx.translate(x, y);
  lctx.scale(1, ry / rx);
  glow(lctx, 0, 0, rx, rgb, intensity);
  lctx.restore();
}
