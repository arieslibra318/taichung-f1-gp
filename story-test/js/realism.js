// TAICHUNG GP — 寫實風景模組
// 天空與雲、山脈地形、植被、海面、柏油路、建築立面、街屋招牌、消波塊。全部程序生成，不需要額外下載貼圖。
import * as THREE from '../../vendor/three.module.js';
import { mergeGeometries } from '../../vendor/BufferGeometryUtils.js';
import { MIRROR } from './mirror.js?v=pit14';

// ==================== 時段設定（日 / 黃昏 / 夜）====================
export const WORLD_ATMOS = {
  day: {
    top: '#1f5fb4', mid: '#6aa6de', hor: '#c4dbea', ground: '#5d6a62', sun: '#fff1d8', sunGlow: 0.75, disc: 14,
    cloud: 0.555, cloudLit: '#ffffff', cloudDark: '#9fb0c4', wet: 0.50, stars: 0, city: 0,
    fog: 0.00062, key: 4.7, keyColor: '#ffeccb', hemiSky: '#a9cdf5', hemiGround: '#7a745c', hemi: 0.62, amb: 0.08,
    env: 0.72, rim: 0, sunPos: [-44, 58, 34], exposure: 0.80, night: 0, lit: 0.03, glow: 0.10, beam: 0,
    sat: 1.24, contrast: 1.10, tint: [1.02, 1.0, 0.975],
  },
  dusk: {
    top: '#3a5585', mid: '#93889f', hor: '#dba58c', ground: '#4a4443', sun: '#ffa869', sunGlow: 1.35, disc: 26,
    cloud: 0.56, wet: 0.62, cloudLit: '#f2b08c', cloudDark: '#6a647c', stars: 0.04, city: 0.03,
    fog: 0.00072, key: 3.0, keyColor: '#ffb27c', hemiSky: '#b4b5d2', hemiGround: '#6d5c52', hemi: 1.05, amb: 0.16,
    env: 0.72, rim: 0, sunPos: [-62, 23, -36], exposure: 0.92, night: 0.42, lit: 0.24, glow: 0.5, beam: 0.25,
    sat: 1.16, contrast: 1.09, tint: [0.99, 0.99, 1.03],
  },
  night: {
    top: '#050a18', mid: '#0d1a36', hor: '#24344f', ground: '#0c1018', sun: '#b9cdf2', sunGlow: 0.10, disc: 1.6,
    cloud: 0.55, wet: 0.80, cloudLit: '#33425f', cloudDark: '#0b1222', stars: 1, city: 0.30,
    fog: 0.00090, key: 1.05, keyColor: '#a9c2f0', hemiSky: '#7388b4', hemiGround: '#8a6f52', hemi: 1.0, amb: 0.28,
    env: 1.0, rim: 0.12, sunPos: [-34, 52, 28], exposure: 1.22, night: 1, lit: 0.27, glow: 1.0, beam: 1,
    sat: 1.14, contrast: 1.09, tint: [0.98, 1.0, 1.04],
  },
};

// 全部材質共用的 uniform，換時段時只改這裡
export const U = {
  uTime: { value: 0 }, uNight: { value: 1 }, uLit: { value: 0.4 }, uGlow: { value: 1 },
  uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) },
  uNoise: { value: null }, uWaterN: { value: null }, uLampV: { value: 1 },
};

// ==================== 噪聲 ====================
export function rng(seed) {
  let s = (seed * 48271) % 2147483647 || 1;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}
const PERM = (() => {
  const r = rng(1337), p = [...Array(256).keys()];
  for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [p[i], p[j]] = [p[j], p[i]]; }
  return new Uint8Array([...p, ...p]);
})();
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
const grad = (h, x, y) => { const u = (h & 1) ? -x : x, v = (h & 2) ? -y : y; return (h & 4) ? u + v * 0.5 : v + u * 0.5; };
// period > 0 時可無縫拼接
export function perlin(x, y, period = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const w = (v) => (period ? ((v % period) + period) % period : v) & 255;
  const a = PERM[w(x0)] + w(y0), a1 = PERM[w(x0)] + w(y0 + 1), b = PERM[w(x0 + 1)] + w(y0), b1 = PERM[w(x0 + 1)] + w(y0 + 1);
  const u = fade(fx), v = fade(fy);
  const l0 = grad(PERM[a & 511], fx, fy) * (1 - u) + grad(PERM[b & 511], fx - 1, fy) * u;
  const l1 = grad(PERM[a1 & 511], fx, fy - 1) * (1 - u) + grad(PERM[b1 & 511], fx - 1, fy - 1) * u;
  return l0 * (1 - v) + l1 * v;
}
function fbm(x, y, oct, period = 0) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * perlin(x * f, y * f, period ? period * f : 0); a *= 0.5; f *= 2; }
  return s;
}
function ridged(x, y, oct) {
  let s = 0, a = 0.55, f = 1, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(perlin(x * f + 17.3 * i, y * f - 9.1 * i)) * 1.6;
    n = Math.max(0, n); n *= n * w; w = Math.min(1, Math.max(0, n * 1.7));
    s += n * a; a *= 0.5; f *= 2.07;
  }
  return s;
}

// ==================== 貼圖工廠 ====================
function pixels(size, fn) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d'), im = g.createImageData(size, size), d = im.data;
  for (let y = 0, i = 0; y < size; y++) for (let x = 0; x < size; x++, i += 4) {
    const p = fn(x, y); d[i] = p[0]; d[i + 1] = p[1]; d[i + 2] = p[2]; d[i + 3] = p[3] === undefined ? 255 : p[3];
  }
  g.putImageData(im, 0, 0);
  return c;
}
function toTex(canvas, { srgb = false, repeat = true, aniso = 8 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.userData.shared = true;
  return t;
}
function heightToNormal(h, size, k) {
  return pixels(size, (x, y) => {
    const at = (a, b) => h[((b + size) % size) * size + ((a + size) % size)];
    const nx = (at(x - 1, y) - at(x + 1, y)) * k, ny = (at(x, y - 1) - at(x, y + 1)) * k;
    const l = 1 / Math.hypot(nx, ny, 1);
    return [128 + nx * l * 127, 128 - ny * l * 127, 128 + l * 127];
  });
}

const cache = {};
const once = (k, f) => cache[k] || (cache[k] = f());

function noiseTex() {
  return once('noise', () => {
    const r = rng(9), S = 256;
    const t = toTex(pixels(S, (x, y) => {
      const u = x / S, v = y / S;
      return [128 + 235 * fbm(u * 4, v * 4, 5, 4), 128 + 225 * fbm(u * 9 + 5, v * 9, 4, 9), 128 + 215 * fbm(u * 24, v * 24 + 3, 3, 24), r() * 255];
    }));
    return t;
  });
}
function waterNormal() {
  return once('waterN', () => {
    const S = 256, h = new Float32Array(S * S);
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const u = x / S, v = y / S;
      h[y * S + x] = (1 - Math.abs(fbm(u * 5, v * 5, 4, 5)) * 1.7) * 0.7 + fbm(u * 14, v * 14, 3, 14) * 0.6;
    }
    return toTex(heightToNormal(h, S, 9));
  });
}

// 乾燥柏油：骨材顆粒、胎痕、補丁、裂縫、標線磨損
export function roadTextures() {
  return once('road', () => {
    const S = 1024, r = rng(77), grain = new Float32Array(S * S);
    for (let i = 0; i < grain.length; i++) grain[i] = r();
    const white = (x) => (x > 38 && x < 56) || (x > 968 && x < 986);
    const c = pixels(S, (x, y) => {
      const u = x / S, v = y / S, g = grain[y * S + x];
      const big = fbm(u * 6, v * 6, 4, 6), mid = fbm(u * 28, v * 28, 2, 28);
      let b = 62 + (g - 0.5) * 40 + big * 20 + mid * 12;
      const lane = (m, w) => Math.exp(-(((x - m) / w) ** 2));
      b *= 1 - 0.17 * (lane(345, 85) + lane(679, 85)) - 0.10 * lane(512, 190);     // 賽車線上的橡膠
      let R = b * 1.0, G = b * 1.0, B = b * 1.02;
      const wear = Math.max(0, Math.min(1, 1.0 + mid * 1.5 + big * 1.2 - (g < 0.13 ? 0.6 : 0)));
      const paint = (cr, cg, cb, a) => { a *= wear; R += (cr - R) * a; G += (cg - G) * a; B += (cb - B) * a; };
      if (white(x)) paint(236, 236, 230, 0.97);
      const ex = Math.min(x, 1023 - x); if (ex < 35) { // 紅白路緣，每塊 1.5 公尺
        const red = Math.floor(y / (S / 12)) % 2 === 0, seam = y % (S / 12) < 2 || ex > 33 ? 0.55 : 1, k = (0.86 + (g - 0.5) * 0.22 + big * 0.35) * seam; [R, G, B] = red ? [196 * k, 34 * k, 30 * k] : [228 * k, 226 * k, 220 * k];
      }
      if (((x > 344 && x < 356) || (x > 668 && x < 680)) && y % 512 < 205) paint(232, 232, 226, 0.90);
      if ((x > 500 && x < 507) || (x > 517 && x < 524)) paint(232, 172, 30, 0.88);
      return [R, G, B];
    });
    const g = c.getContext('2d');
    g.globalAlpha = 0.5;
    for (let i = 0; i < 9; i++) { // 瀝青補縫
      g.strokeStyle = '#101113'; g.lineWidth = 2 + r() * 4; g.beginPath();
      let x = 80 + r() * 860, y = r() * S; g.moveTo(x, y);
      for (let k = 0; k < 9; k++) { x += (r() - 0.5) * 60; y += 20 + r() * 40; g.lineTo(x, y); }
      g.stroke();
    }
    g.globalAlpha = 0.07; g.fillStyle = '#151617';
    for (let i = 0; i < 2; i++) g.fillRect(110 + r() * 600, r() * 700, 70 + r() * 90, 240 + r() * 200);
    g.globalAlpha = 1;
    const map = toTex(c, { srgb: true, aniso: 16 });

    const N = 512, h = new Float32Array(N * N), r2 = rng(5);
    for (let i = 0; i < h.length; i++) h[i] = r2();
    const bl = new Float32Array(N * N);
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      let s = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) s += h[((y + j + N) % N) * N + ((x + i + N) % N)];
      bl[y * N + x] = s / 9;
    }
    const normal = toTex(heightToNormal(bl, N, 3.0), { aniso: 8 });
    normal.repeat.set(11, 9);
    const rough = toTex(pixels(256, (x, y) => { // G 通道：車道中央略亮，局部積水
      const u = x / 256, v = y / 256;
      const wet = Math.max(0, fbm(u * 5, v * 5, 4, 5) * 2.6 - 0.18);
      const k = 236 - 26 * Math.exp(-(((x - 86) / 17) ** 2)) - 26 * Math.exp(-(((x - 170) / 17) ** 2)) - 120 * Math.min(1, wet);
      return [255, k, 0];
    }), { aniso: 8 });
    return { map, normal, rough };
  });
}

function grassTex() {
  return once('grass', () => {
    const S = 1024, r = rng(31), c = document.createElement('canvas'); c.width = c.height = S;
    const g = c.getContext('2d'); g.fillStyle = '#4d5a30'; g.fillRect(0, 0, S, S);
    const cols = ['#5d6d36', '#6e7d40', '#43552b', '#7d8850', '#52642f', '#8a8a5a', '#3a4a26', '#667a3a'];
    for (let i = 0; i < 26000; i++) {
      const x = r() * S, y = r() * S, a = r() * 6.28, l = 6 + r() * 15;
      g.strokeStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = 0.35 + r() * 0.5; g.lineWidth = 1 + r() * 1.5;
      for (const [ox, oy] of [[0, 0], [x > S - 24 ? -S : 0, 0], [0, y > S - 24 ? -S : 0]]) {
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); g.stroke();
      }
    }
    g.globalAlpha = 1;
    return toTex(c, { srgb: true, aniso: 12 });
  });
}
function canopyTex() { // 遠山森林樹冠
  return once('canopy', () => {
    const S = 512, h = new Float32Array(S * S), r = rng(63);
    for (let i = 0; i < 1500; i++) {
      const cx = r() * S, cy = r() * S, R = 7 + r() * 13, top = 0.45 + r() * 0.55;
      for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) {
        const d = Math.hypot(x, y) / R; if (d > 1) continue;
        const k = ((Math.round(cy + y) + S) % S) * S + ((Math.round(cx + x) + S) % S);
        h[k] = Math.max(h[k], top * Math.sqrt(1 - d * d));
      }
    }
    for (let i = 0; i < h.length; i++) h[i] += (r() - 0.5) * 0.16;
    return {
      map: toTex(pixels(S, (x, y) => { const v = 70 + h[y * S + x] * 175; return [v * 0.98, v, v * 0.92]; }), { srgb: true, aniso: 8 }),
      normal: toTex(heightToNormal(h, S, 4.5), { aniso: 4 }),
    };
  });
}
export function concreteTex() {
  return once('concrete', () => {
    const r = rng(12);
    return toTex(pixels(512, (x, y) => {
      const u = x / 512, v = y / 512;
      let b = 158 + fbm(u * 5, v * 5, 5, 5) * 70 + (r() - 0.5) * 16 - Math.max(0, fbm(u * 18, v * 2, 3, 0) * 60);
      if (x % 256 < 3 || y % 256 < 3) b *= 0.72;
      return [b, b * 0.985, b * 0.95];
    }), { srgb: true });
  });
}

// ==================== 材質注入工具 ====================
const COMMON = /* glsl */`
uniform float uTime, uNight, uLit, uGlow, uLampV; uniform vec3 uSunDir, uSunCol; uniform sampler2D uNoise, uWaterN;
varying vec3 vWP;
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
`;
function inject(mat, key, { uvScale = 0, vDecl = '', vMain = '', begin = '', fDecl = '', map = '', rough = '', normal = '', emissive = '', alpha = '', canopyNormal = false, final = '', uniforms = null } = {}) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U); if (uniforms) Object.assign(sh.uniforms, uniforms);
    const inst = '#ifdef USE_INSTANCING\n W_ = instanceMatrix * W_;\n#endif\n';
    let vs = sh.vertexShader;
    vs = `${COMMON}${vDecl}\n${vs}`;
    if (begin) vs = vs.replace('#include <begin_vertex>', `#include <begin_vertex>\n${begin}`);
    if (uvScale) {
      vs = vs.replace('#include <uv_vertex>', `#include <uv_vertex>\n{ vec4 W_ = vec4(position,1.0);\n${inst} W_ = modelMatrix * W_;
        vec2 wuv_ = vec2(W_.x + W_.y*0.35, W_.z + W_.y*0.55) * ${uvScale.toFixed(6)};
        #ifdef USE_MAP
        vMapUv = wuv_;
        #endif
        #ifdef USE_NORMALMAP
        vNormalMapUv = wuv_;
        #endif
        }`);
    }
    vs = vs.replace('#include <fog_vertex>', `#include <fog_vertex>\n{ vec4 W_ = vec4(transformed,1.0);\n${inst} vWP = (modelMatrix * W_).xyz; }\n${vMain}`);
    sh.vertexShader = vs;
    let fs = `${COMMON}${fDecl}\n${sh.fragmentShader}`;
    if (map) fs = fs.replace('#include <color_fragment>', `#include <color_fragment>\n${map}`);
    if (alpha) fs = fs.replace('#include <alphatest_fragment>', `${alpha}\n#include <alphatest_fragment>`);
    if (rough) fs = fs.replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${rough}`);
    if (canopyNormal) fs = fs.replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize( vNormal ); vec3 nonPerturbedNormal = normal;');
    if (normal) fs = fs.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normal}`);
    if (emissive) fs = fs.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}`);
    if (final) fs = fs.replace('#include <opaque_fragment>', `${final}\n#include <opaque_fragment>`);
    sh.fragmentShader = fs;
  };
  mat.customProgramCacheKey = () => `tgp-${key}`;
  return mat;
}
const ensure = () => { if (!U.uNoise.value) { U.uNoise.value = noiseTex(); U.uWaterN.value = waterNormal(); } };

export function roadMaterial() {
  ensure();
  const t = roadTextures();
  const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.30, 0.30), roughnessMap: t.rough, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
  return inject(m, 'road2', {
    uniforms: MIRROR,
    fDecl: 'uniform sampler2D uMir; uniform mat4 uMirM; uniform float uMirOn, uWet;',
    // wet_：整體濕潤度；pud_：低窪處的薄水膜（邊緣由噪聲決定）
    map: `float mc_ = texture2D(uNoise, vWP.xz*0.0061).r, md_ = texture2D(uNoise, vWP.xz*0.031).g, mf_ = texture2D(uNoise, vWP.xz*0.11).r;
      float ed_ = smoothstep(0.0, 0.045, min(vMapUv.x, 1.0-vMapUv.x));
      float pud_ = smoothstep(0.60-0.26*uWet, 0.70-0.20*uWet, mc_*0.62+md_*0.30+mf_*0.14) * uWet * ed_;
      float wet_ = clamp(uWet*(0.42+0.5*md_) + pud_*0.7, 0.0, 1.0);
      diffuseColor.rgb *= 0.80 + 0.30*mc_ + 0.18*md_;
      diffuseColor.rgb *= mix(1.0, 0.72, uNight) * mix(1.0, 0.60, wet_*ed_);`,
    // 路燈位置沿賽道等距，直接在路面算兩側燈具的照度
    emissive: `if (uNight > 0.05) { float lx_ = (vMapUv.x-0.5)*20.8, ph_ = (fract(vMapUv.y/uLampV+0.5)-0.5)*uLampV*18.0, e_ = 0.0;
      for (int k_=-1;k_<=1;k_++) for (int j_=0;j_<2;j_++) { vec3 q_ = vec3(lx_ - (j_==0?-8.6:8.6), 9.2, ph_ + float(k_)*uLampV*18.0); float d2_ = dot(q_,q_); e_ += 9.2*9.2*9.2/(d2_*sqrt(d2_)) * 9.2/sqrt(d2_); }
      totalEmissiveRadiance += diffuseColor.rgb*vec3(1.0,0.84,0.64)*e_*1.45*uNight; }`,
    rough: `roughnessFactor = clamp(roughnessFactor*mix(1.02, 0.62, wet_) + (texture2D(uNoise, vWP.xz*0.017).r-0.5)*0.16, 0.20, 1.0); roughnessFactor = mix(roughnessFactor, 0.10, pud_*0.85);`,
    normal: 'vec3 gn_ = nonPerturbedNormal; normal = normalize(mix(normal, gn_, pud_*0.92));',
    final: `if (uMirOn > 0.5) { vec4 q_ = uMirM*vec4(vWP,1.0); vec2 mu_ = q_.xy/q_.w; vec2 dn_ = (normal-gn_).xy;
        float nv_ = clamp(dot(gn_, normalize(vViewPosition)), 0.0, 1.0), fr_ = 0.03 + 0.97*pow(1.0-nv_, 4.0);
        float rr_ = mix(4.6, 0.6, pud_); mu_ += dn_*mix(0.035, 0.006, pud_) + vec2(0.0, (mf_-0.5)*0.012*(1.0-pud_));
        vec3 rf_ = textureLod(uMir, mu_, rr_).rgb*0.5 + textureLod(uMir, mu_ - vec2(0.0, 0.022*(1.0-pud_)), rr_+0.8).rgb*0.5; rf_ = rf_/(1.0+max(rf_.r,max(rf_.g,rf_.b))*0.28);
        float k_ = fr_*mix(0.55*wet_, 0.96, pud_)*smoothstep(0.0,0.03,mu_.x)*smoothstep(1.0,0.97,mu_.x)*step(0.0,q_.w);
        outgoingLight = outgoingLight*(1.0-k_) + rf_*k_; }`,
  });
}

export function groundMaterial(kind) {
  ensure();
  if (kind === 'urban') {
    const m = new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0x7d7c78, roughness: 0.92, metalness: 0 });
    return inject(m, 'g-urban', { uvScale: 1 / 9, map: 'diffuseColor.rgb *= 0.62 + 0.75*texture2D(uNoise, vWP.xz*0.0043).r;' });
  }
  const tint = kind === 'coast' ? 0xb9b48c : (kind === 'lawn' ? 0xa5cf8d : 0xb4c89a);
  const m = new THREE.MeshStandardMaterial({ map: grassTex(), color: tint, roughness: 0.96, metalness: 0 });
  return inject(m, `g-${kind}`, {
    uvScale: 1 / 7,
    map: `float ga_ = texture2D(uNoise, vWP.xz*0.0029).r, gb_ = texture2D(uNoise, vWP.xz*0.021).g;
      vec3 far_ = texture2D(map, vMapUv*0.137).rgb;
      diffuseColor.rgb = mix(diffuseColor.rgb, far_*diffuse, 0.42);
      diffuseColor.rgb *= mix(vec3(0.62,0.72,0.55), vec3(1.22,1.12,0.86), smoothstep(0.32,0.68,ga_)) * (0.72+0.56*gb_);`,
  });
}

export function waterMaterial(kind = 'pacific') {
  ensure();
  const c = { pacific: ['#0a3350', '#125a74'], harbor: ['#10303c', '#1d4d57'], coral: ['#0a5f80', '#22b3b0'] }[kind];
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.12, metalness: 0, envMapIntensity: 0.85 });
  const v3 = (h) => { const k = new THREE.Color(h); return `vec3(${k.r.toFixed(4)},${k.g.toFixed(4)},${k.b.toFixed(4)})`; };
  return inject(m, `water-${kind}`, {
    map: `float dw_ = length(vWP - cameraPosition);
      float reef_ = texture2D(uNoise, vWP.xz*0.0021).r*0.65 + texture2D(uNoise, vWP.xz*0.0083).g*0.35;
      diffuseColor.rgb = mix(${v3(c[0])}, ${v3(c[1])}, smoothstep(0.36,0.62,reef_)) * mix(1.0,0.30,uNight);
      float cap_ = texture2D(uNoise, vWP.xz*0.019 + uTime*0.006).r * texture2D(uNoise, vWP.xz*0.062 - uTime*0.011).g;
      diffuseColor.rgb += vec3(0.75)*smoothstep(0.40,0.52,cap_)*0.5*mix(1.0,0.35,uNight);`,
    rough: 'roughnessFactor = mix(0.09, 0.34, smoothstep(20.0, 900.0, dw_));',
    normal: `vec2 wa_ = texture2D(uWaterN, vWP.xz*0.041 + vec2(uTime*0.013, uTime*0.009)).xy
        + texture2D(uWaterN, vWP.xz*0.113 - vec2(uTime*0.021, -uTime*0.016)).xy
        + 0.8*texture2D(uWaterN, vWP.zx*0.0093 + vec2(uTime*0.004)).xy - 1.4;
      float wk_ = 0.42/(1.0 + dw_*0.0042);
      normal = normalize((viewMatrix * vec4(normalize(vec3(wa_.x*wk_, 1.0, wa_.y*wk_)), 0.0)).xyz);`,
  });
}

function mountainMaterial(style) {
  return once(`mt-${style}`, () => {
    ensure();
    const t = canopyTex();
    const m = new THREE.MeshStandardMaterial({ map: t.map, normalMap: t.normal, normalScale: new THREE.Vector2(0.75, 0.75), vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.8 });
    m.userData.shared = true;
    return inject(m, `mt-${style}`, {
      uvScale: 1 / 62,
      map: `float ma_ = texture2D(uNoise, vWP.xz*0.0037 + vWP.y*0.0021).r;
        diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(map, vMapUv*0.21).rgb*vColor.rgb, 0.35) * (0.66 + 0.68*ma_);`,
    });
  });
}

// ==================== 山 ====================
// r / h 沿用原本圓錐的尺寸，footprint 不變，所以不會壓到賽道或地標
export function mountainGeometry(r, h, seed = 1, { style = 'forest', detail = 1 } = {}) {
  const R = Math.round(36 * detail), S = Math.round(80 * detail), n = (R + 1) * S;
  const pos = new Float32Array(n * 3), idx = [];
  const sx = (seed * 13.71) % 97, sy = (seed * 7.39) % 89;
  let top = 0;
  for (let i = 0; i <= R; i++) for (let j = 0; j < S; j++) {
    const rho = i / R, a = (j / S) * Math.PI * 2, cx = Math.cos(a), cz = Math.sin(a);
    const wx = perlin(cx * rho * 1.7 + sx, cz * rho * 1.7 + sy) * 0.42, wz = perlin(cx * rho * 1.7 - sy, cz * rho * 1.7 + sx) * 0.42;
    const px = cx * rho * 1.55 + wx + sx, pz = cz * rho * 1.55 + wz + sy;
    const rd = ridged(px, pz, 5);
    const spur = 1 - Math.abs(perlin(cx * 2.3 + sy + rho * 0.6, cz * 2.3 + sx)) * 1.5;   // 由山頂放射的稜線
    const prof = Math.pow(1 - rho, style === 'marble' ? 0.86 : 1.12);
    const crag = style === 'marble' ? 1 : 0.55, soft = Math.min(1, rho * 2.6);
    let y = prof * (0.44 + (0.52 * rd + (1 - soft) * 0.26 * (1 - crag)) * (crag + (1 - crag) * soft) + 0.22 * spur * soft) + fbm(px * 7, pz * 7, 3) * 0.05 * prof;
    y = Math.max(0, y) * (1 - Math.pow(rho, 7));
    const k = (i * S + j) * 3;
    pos[k] = cx * rho * r; pos[k + 1] = y; pos[k + 2] = cz * rho * r;
    top = Math.max(top, y);
  }
  for (let k = 1; k < pos.length; k += 3) pos[k] = (pos[k] / top) * h - 1.2;
  for (let i = 0; i < R; i++) for (let j = 0; j < S; j++) {
    const a = i * S + j, b = i * S + ((j + 1) % S), c = a + S, d = b + S;
    idx.push(a, b, c, b, d, c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  g.setIndex(idx); g.computeVertexNormals();
  const nor = g.attributes.normal, col = new Float32Array(n * 3);
  const P = style === 'marble'
    ? { f0: [0.10, 0.16, 0.08], f1: [0.20, 0.26, 0.13], rock: [0.46, 0.46, 0.45], lo: 0.80, hi: 0.52 }
    : (style === 'island' ? { f0: [0.10, 0.17, 0.08], f1: [0.21, 0.25, 0.12], rock: [0.20, 0.17, 0.14], lo: 0.62, hi: 0.42 }
      : { f0: [0.060, 0.150, 0.055], f1: [0.15, 0.27, 0.085], rock: [0.23, 0.24, 0.17], lo: 0.40, hi: 0.20 });
  for (let i = 0; i < n; i++) {
    const x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2], ny = nor.getY(i);
    const v = 0.5 + fbm(x / r * 5 + sx, z / r * 5 + sy, 4) * 1.4, band = style === 'marble' ? 0.86 + 0.3 * Math.sin(y * 0.16 + v * 7) * 0.5 : 1;
    let k = (P.lo - ny) / (P.lo - P.hi) + (v - 0.5) * 0.9; k = Math.max(0, Math.min(1, k));
    const f = Math.max(0, Math.min(1, v * 0.8 + (y / h) * 0.3));
    for (let q = 0; q < 3; q++) col[i * 3 + q] = ((P.f0[q] + (P.f1[q] - P.f0[q]) * f) * (1 - k) + P.rock[q] * band * k) * 1.55;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  return g;
}
export function mountainMesh(r, h, seed, opts = {}) {
  const m = new THREE.Mesh(mountainGeometry(r, h, seed, opts), mountainMaterial(opts.style || 'forest'));
  return m;
}
// 山坡上的樹叢與岩石：距離遠，用三片交叉的樹形圖卡，一座山一次繪製
function hillTex() {
  return once('hilltree', () => {
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d'), r = rng(41);
    const leaf = (x, y, L, a, f) => { g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = f; g.beginPath(); g.ellipse(0, 0, L, L * 0.55, 0, 0, 7); g.fill(); g.restore(); };
    const tone = ['#22341a', '#2f4621', '#3f5a2a', '#527034', '#6a8840', '#84a04e'];
    for (let q = 0; q < 4; q++) {
      const ox = (q % 2) * 256 + 128, by = Math.floor(q / 2) * 256 + 252; g.save(); g.beginPath(); g.rect(ox - 126, by - 250, 252, 252); g.clip();
      if (q === 2) { // 針葉
        g.fillStyle = '#4a3a2a'; g.fillRect(ox - 5, by - 60, 10, 60);
        for (let i = 0; i < 1100; i++) { const t = Math.pow(r(), 0.75), y = by - 238 + t * 215, w = (8 + t * 66) * (0.72 + 0.28 * Math.abs(Math.sin(t * 34))), x = ox + (r() * 2 - 1) * w, k = 0.55 - (x - ox) / w * 0.30 - (t * 9 % 1) * 0.35 + r() * 0.3; leaf(x, y, 6 + r() * 6, 0.5 * Math.sign(x - ox) + (r() - 0.5) * 0.6, tone[Math.max(0, Math.min(4, Math.floor(k * 5)))]); }
      } else { // 闊葉（0、1）與灌木（3）
        const bl = []; g.fillStyle = '#54432f'; if (q < 3) { g.fillRect(ox - 6, by - 90, 12, 90); }
        const n = q === 3 ? 6 : 9; for (let i = 0; i < n; i++) { const a = i * 2.4, d = Math.sqrt(i / n); bl.push([ox + Math.cos(a) * d * (q === 3 ? 74 : 66), by - (q === 3 ? 58 : 142) + Math.sin(a) * d * (q === 3 ? 26 : 56), (q === 3 ? 42 : 44) + r() * 14]); }
        bl.sort((a, b) => a[1] - b[1]);
        for (const [bx, cy, R] of bl) for (let i = 0; i < 190; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * R, x = bx + Math.cos(a) * d, y = cy + Math.sin(a) * d * 0.86, k = 0.50 - (y - cy) / R * 0.36 - (x - bx) / R * 0.12 + (r() - 0.5) * 0.34; leaf(x, y, 5 + r() * 6, a + r(), tone[Math.max(0, Math.min(5, Math.floor(k * 6)))]); }
      }
      g.restore();
    }
    return toTex(c, { srgb: true, repeat: false, aniso: 4 });
  });
}
const hillGeo = (q) => once(`hillG-${q}`, () => {
  const pos = [], nor = [], uv = [], col = [], idx = [], u0 = (q % 2) * 0.5, v0 = q < 2 ? 0.5 : 0;
  for (let k = 0; k < 3; k++) { const a = k * 1.047 + 0.3, x = Math.cos(a) * 0.5, z = Math.sin(a) * 0.5, b = pos.length / 3; for (const [i, j] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(x * i, j, z * i); const n = V(x * i * 1.5, 0.35 + j * 0.9, z * i * 1.5).normalize(); nor.push(n.x, n.y, n.z); uv.push(u0 + (i + 1) * 0.247 + 0.003, v0 + 0.003 + j * 0.494); const o = 0.62 + j * 0.5; col.push(o, o, o); } idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
  return geoOf(pos, nor, uv, col, idx);
});
const boulderGeo = (v) => once(`boulder-${v}`, () => {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, q = V(0, 0, 0), col = [];
  for (let i = 0; i < p.count; i++) { q.fromBufferAttribute(p, i); const k = 0.80 + fbm(q.x * 1.3 + v * 7 + 3, q.y * 1.3 + q.z * 1.1 + v, 3) * 0.9; p.setXYZ(i, q.x * k * 1.15, q.y * k * 0.82, q.z * k); const o = 0.62 + q.y * 0.38; col.push(o, o, o); }
  g.computeVertexNormals(); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); return g;
});
export function dressMountain(m, group, { style = 'forest', seed = 1 } = {}) {
  m.updateMatrix(); const g = m.geometry, P = g.attributes.position, N = g.attributes.normal, r = rng(Math.round(seed * 97) + 5), p = V(0, 0, 0), n = V(0, 0, 0), D = new THREE.Object3D(), C = new THREE.Color();
  g.computeBoundingBox(); const H = g.boundingBox.max.y, rad = g.boundingBox.max.x, S = 80, rows = P.count / S - 1, marble = style === 'marble';
  const want = Math.round(Math.min(2200, rad * rad * (marble ? 0.055 : 0.085))), T = [[], [], [], []], K = [[], []], nm = new THREE.Matrix3().getNormalMatrix(m.matrix);
  for (let k = 0, got = 0; k < want * 7 && got < want; k++) {
    const i = Math.sqrt(0.06 + 0.92 * r()) * rows, a = Math.floor(i), f = i - a, j = Math.floor(r() * S), A = a * S + j, B = Math.min(rows, a + 1) * S + j, Q = (A % S === S - 1 ? A - S + 1 : A + 1), t = r();
    p.fromBufferAttribute(P, A).lerp(n.fromBufferAttribute(P, B), f); D.position.fromBufferAttribute(P, Q).lerp(n.fromBufferAttribute(P, Q + (B - A)), f); p.lerp(D.position, t); n.fromBufferAttribute(N, A);
    const steep = 1 - n.y, clump = perlin(p.x * 0.045 + seed, p.z * 0.045), hh = p.y / H; if (p.y < 0.2) continue;
    if (steep > (marble ? 0.40 : 0.62) + clump * 0.35) { // 陡壁：岩石與零星灌木
      if (r() < 0.16) K[r() < 0.5 ? 0 : 1].push([p.x, p.y, p.z, 1.6 + r() * r() * 5.5]); else if (r() < 0.22) { T[3].push([p.x, p.y, p.z, 4.5 + r() * 3, 0.62]); got++; } continue;
    }
    if (clump < -0.22 && r() < 0.75) continue;
    const q = r(), kd = hh > 0.5 && q < 0.55 ? 2 : (q < 0.36 ? 0 : (q < 0.70 ? 1 : (q < 0.82 ? 2 : 3))), s = kd === 2 ? 8 + r() * 7 : (kd === 3 ? 4 + r() * 4 : 7 + r() * 7); T[kd].push([p.x, p.y, p.z, s, kd === 2 ? 0.92 : (kd === 3 ? 0.62 : 0.98)]); got++;
  }
  const w = V(0, 0, 0);
  T.forEach((L, q) => { if (!L.length) return;
    const im = new THREE.InstancedMesh(hillGeo(q), leafMaterial(hillTex(), 'hill', 512, true), L.length);
    L.forEach(([x, y, z, s, asp], i) => { D.position.copy(w.set(x, y, z).applyMatrix4(m.matrix)); D.position.y -= s * (q === 2 ? 0.12 : (q === 3 ? 0.06 : 0.27)); D.rotation.set(0, r() * 6.28, 0); D.scale.set(s * (q === 2 ? 0.62 : 1), s * asp, s * (q === 2 ? 0.62 : 1)); D.updateMatrix(); im.setMatrixAt(i, D.matrix); const k = r(); im.setColorAt(i, C.setRGB(0.30 + k * 0.26, 0.42 + r() * 0.20, 0.20 + k * 0.12)); });
    im.computeBoundingSphere(); im.userData.sharedGeo = true; im.userData.noMirror = true; group.add(im); });
  K.forEach((L, v) => { if (!L.length) return;
    const mat = once(`boulder-${style}`, () => { ensure(); const x = new THREE.MeshStandardMaterial({ map: concreteTex(), color: new THREE.Color(marble ? 0xb9bab6 : 0x9a8f78).multiplyScalar(2.3), vertexColors: true, roughness: 1, envMapIntensity: 0.6 }); x.userData.shared = true; return inject(x, `boulder-${style}`, { uvScale: 1 / 3, map: 'diffuseColor.rgb *= 0.55 + 0.9*texture2D(uNoise, vWP.xz*0.07 + vWP.y*0.05).g;' }); });
    const im = new THREE.InstancedMesh(boulderGeo(v), mat, L.length);
    L.forEach(([x, y, z, s], i) => { D.position.copy(w.set(x, y, z).applyMatrix4(m.matrix)); D.rotation.set(r() * 0.8, r() * 6.28, r() * 0.8); D.scale.set(s, s * (0.8 + r() * 0.5), s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); });
    im.computeBoundingSphere(); im.userData.sharedGeo = true; im.userData.noMirror = true; group.add(im); });
}
// 遠方層疊山脈（中央山脈剪影）。sectors 用角度（度），0 = +X 東，90 = +Z 南，-90 = 北
export function addFarRanges(group, sectors, { h = 210, seed = 3, style = 'forest' } = {}) {
  [[1080, 0.62], [1460, 0.95], [1900, 1.35]].forEach(([rad, hk], layer) => {
    for (const [a0, a1] of sectors) {
      const S = Math.max(24, Math.round((a1 - a0) * 1.3)), rows = 7, pos = [], idx = [], col = [], uv = [];
      for (let i = 0; i <= S; i++) {
        const t = i / S, a = THREE.MathUtils.degToRad(a0 + (a1 - a0) * t);
        const edge = Math.min(1, Math.min(t, 1 - t) * 7), full = a1 - a0 >= 359;
        const crest = h * hk * (0.40 + 0.75 * ridged(a * 3.1 + seed + layer * 9, layer * 4.7, 5) + 0.35 * perlin(a * 2.0 + seed, layer * 2.2)) * (full ? 1 : edge * edge * (3 - 2 * edge));
        for (let k = 0; k <= rows; k++) {
          const q = k / rows, rr = rad + q * 300 + perlin(a * 22, k * 0.9 + layer * 5) * 40;
          const y = crest * Math.pow(q, 0.9) * (0.90 + 0.22 * ridged(a * 11 + seed, q * 2.4, 3)) - 8;
          pos.push(Math.cos(a) * rr, y, Math.sin(a) * rr); uv.push(0, 0);
          const v = 0.8 + perlin(a * 30, q * 5) * 0.5; col.push(0.13 * v, 0.21 * v, 0.10 * v);
        }
      }
      const W = rows + 1;
      for (let i = 0; i < S; i++) for (let k = 0; k < rows; k++) { const a = i * W + k, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
      const n = g.attributes.normal; // 統一朝上，避免背面全黑
      for (let i = 0; i < n.count; i++) if (n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
      const mat = once(`far-${style}`, () => { const x = mountainMaterial(style).clone(); x.side = THREE.DoubleSide; x.onBeforeCompile = mountainMaterial(style).onBeforeCompile; x.customProgramCacheKey = mountainMaterial(style).customProgramCacheKey; x.userData.shared = true; return x; });
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; group.add(m);
    }
  });
}

// ==================== 天空 ====================
export function createSky() {
  ensure();
  const C = () => ({ value: new THREE.Color() });
  const uniforms = { ...U, uTop: C(), uMid: C(), uHor: C(), uGround: C(), uSky: C(), uCL: C(), uCD: C(), uP: { value: new THREE.Vector4() }, uQ: { value: new THREE.Vector4() }, uEnv: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms, side: THREE.BackSide, depthWrite: false, depthTest: true, fog: false,
    vertexShader: `varying vec3 vDir; void main(){ vDir = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position,1.0); gl_Position = vec4(p.xy, p.w*0.99999, p.w); }`,
    fragmentShader: /* glsl */`
      uniform vec3 uTop,uMid,uHor,uGround,uSky,uCL,uCD,uSunDir; uniform vec4 uP,uQ; uniform float uTime,uEnv,uNight; uniform sampler2D uNoise; varying vec3 vDir;
      float fb(vec2 p){ return texture2D(uNoise,p).r*0.52 + texture2D(uNoise,p*2.13+0.31).g*0.26 + texture2D(uNoise,p*4.7+0.13).g*0.14 + texture2D(uNoise,p*7.9).b*0.08; }
      float hh(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        vec3 d = normalize(vDir); float h = max(d.y,0.0);
        vec3 c = mix(uHor,uMid,1.0-exp(-h*6.5)); c = mix(c,uTop,1.0-exp(-h*h*5.0-h*0.9));
        float sd = max(dot(d,uSunDir),0.0);
        c += uSky*uP.x*(pow(sd,5.0)*0.16*exp(-h*2.6) + pow(sd,40.0)*0.22 + pow(sd,400.0)*0.6);
        c += vec3(1.0,0.62,0.34)*uP.w*exp(-h*9.0)*0.35;                       // 城市光害
        if (uP.z > 0.0 && d.y > 0.02) {                                          // 星星
          vec2 sp = vec2(atan(d.z,d.x)*(0.55+0.45*sqrt(1.0-h*h)), asin(d.y))*165.0; vec2 id = floor(sp), f = fract(sp)-0.5; float r = hh(id);
          c += vec3(0.85,0.92,1.0)*step(0.985,r)*smoothstep(0.20,0.0,length(f-(vec2(hh(id+3.1),hh(id+7.7))-0.5)*0.6))*(0.12+0.9*pow(hh(id+1.7),3.0))*uP.z*smoothstep(0.02,0.25,h);
        }
        float disc = uNight > 0.8 ? smoothstep(0.99972,0.99980,sd) : smoothstep(0.99980,0.99992,sd);
        vec3 moon = uSky*(uNight > 0.8 ? 0.72+0.5*texture2D(uNoise,d.xz*7.0).r : 1.0);
        c = mix(c, moon*uP.y, disc*(1.0-uEnv));
        if (d.y > 0.005) {                                                       // 兩層雲，朝太陽方向取樣做自陰影
          vec2 p = d.xz/(d.y+0.13)*0.075; vec2 w = vec2(uTime*0.00042,uTime*0.00018);
          vec2 q = p+w, wv = vec2(texture2D(uNoise,q*3.1).g, texture2D(uNoise,q*3.1+0.37).g)-0.5; wv += (vec2(texture2D(uNoise,q*5.7+0.11).b, texture2D(uNoise,q*5.7+0.63).b)-0.5)*0.42;
          float cov = uQ.x, lo_ = textureLod(uNoise,q*0.86+wv*0.050,3.0).r*0.74+textureLod(uNoise,q*1.9+0.31+wv*0.075,3.6).r*0.26, l2_ = textureLod(uNoise,(q+uSunDir.xz*0.016)*0.86+wv*0.058,3.0).r*0.74+textureLod(uNoise,(q+uSunDir.xz*0.016)*1.9+0.31+wv*0.085,3.6).r*0.26;
          float a = smoothstep(cov-0.015,cov+0.13,lo_), puff_ = texture2D(uNoise,q*4.3+wv*0.10).g*0.6+texture2D(uNoise,q*9.1).b*0.4;
          float sh = clamp((l2_-lo_)*5.0+0.44-(lo_-cov)*0.85+(0.5-puff_)*0.55,0.0,1.0); a *= 0.80+0.20*smoothstep(0.35,0.6,puff_);
          vec3 cc = mix(uCD,uCL,1.0-sh) + uSky*uP.x*pow(sd,10.0)*0.35*(1.0-a);
          float ci = smoothstep(0.50,0.80,fb(p*vec2(0.35,1.5)+w*2.0+0.7))*0.30;
          c = mix(c, uCL, ci*smoothstep(0.03,0.30,h));
          c = mix(c, mix(uHor,cc,smoothstep(0.0,0.20,h)), a*0.93*smoothstep(0.01,0.12,h));
        }
        c = mix(c, uGround, smoothstep(0.0,-0.20,d.y));
        gl_FragColor = vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(10, 48, 32), mat);
  mesh.frustumCulled = false; mesh.renderOrder = 5; // 最後畫，只補空白像素
  mat.userData.shared = true;
  return mesh;
}
export function setSkyAtmos(sky, mode) {
  const a = WORLD_ATMOS[mode] || WORLD_ATMOS.night, u = sky.material.uniforms;
  u.uTop.value.set(a.top); u.uMid.value.set(a.mid); u.uHor.value.set(a.hor); u.uGround.value.set(a.ground); u.uSky.value.set(a.sun);
  u.uCL.value.set(a.cloudLit); u.uCD.value.set(a.cloudDark);
  u.uP.value.set(a.sunGlow, a.disc, a.stars, a.city); u.uQ.value.set(a.cloud, 0, 0, 0);
  U.uNight.value = a.night; U.uLit.value = a.lit; U.uGlow.value = a.glow;
  MIRROR.uWet.value = a.wet; U.uSunDir.value.set(...a.sunPos).normalize(); U.uSunCol.value.set(a.keyColor);
}
export function skyEnvironment(renderer, sky) { // 用同一片天空產生反射，車漆與玻璃才會和場景一致
  const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), k = sky.material.uniforms.uEnv;
  const m = new THREE.Mesh(sky.geometry, sky.material); m.frustumCulled = false; s.add(m);
  if (U.uNight.value > 0.3) { // 夜間補路燈列，車身才有流動高光
    const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(7, 5.6, 3.8).multiplyScalar(U.uNight.value) });
    for (const x of [-7, 7]) for (let z = -36; z <= 36; z += 9) { const q = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.5), lamp); q.position.set(x, 7, z); s.add(q); }
  }
  // 地面與建築剪影：車身上才看得到明暗分界，不會整片都是天空色
  const a = sky.material.uniforms, dim = a.uHor.value.clone().multiplyScalar(0.30), r = rng(77), gd = new THREE.Mesh(new THREE.CircleGeometry(60, 32), new THREE.MeshBasicMaterial({ color: a.uGround.value.clone().multiplyScalar(0.42) }));
  gd.rotation.x = -Math.PI / 2; gd.position.y = -0.9; s.add(gd);
  for (let i = 0; i < 26; i++) { const t = (i / 26) * 6.283, h = 3 + r() * 9, b = new THREE.Mesh(new THREE.BoxGeometry(5 + r() * 5, h, 4), new THREE.MeshBasicMaterial({ color: dim.clone().multiplyScalar(0.6 + r() * 0.8) })); b.position.set(Math.cos(t) * 34, h / 2 - 0.9, Math.sin(t) * 34); b.lookAt(0, b.position.y, 0); s.add(b); }
  k.value = 1; const rt = pm.fromScene(s, 0.01, 0.1, 200); k.value = 0; pm.dispose();
  return rt;
}

// ==================== 植被 ====================
function leafAtlas() { // 2x2：三種葉叢 + 針葉
  return once('leaf', () => {
    const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), r = rng(204);
    const tone = ['#33491f', '#415a26', '#506c2e', '#647f38', '#7b9446', '#93a655'];
    for (let q = 0; q < 4; q++) {
      const ox = (q % 2) * 256 + 128, oy = Math.floor(q / 2) * 256 + 128;
      g.save(); g.beginPath(); g.rect(ox - 126, oy - 126, 252, 252); g.clip();
      if (q < 3) {
        for (let i = 0; i < 330; i++) {
          const a = r() * 6.283, d = Math.sqrt(r()) * (96 - 16 * Math.sin(a * 3 + q)), x = ox + Math.cos(a) * d, y = oy + Math.sin(a) * d * 0.88;
          const k = Math.min(5, Math.floor((i / 330) * 4.2 + r() * 1.9)), L = 9 + r() * 10;
          g.save(); g.translate(x, y); g.rotate(a + (r() - 0.5) * 2.2); g.fillStyle = tone[k];
          g.beginPath(); g.moveTo(-L, 0); g.quadraticCurveTo(0, -L * 0.52, L, 0); g.quadraticCurveTo(0, L * 0.52, -L, 0); g.fill();
          g.strokeStyle = 'rgba(230,240,190,0.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-L, 0); g.lineTo(L, 0); g.stroke(); g.restore();
        }
      } else {
        g.lineCap = 'round';
        for (let b = 0; b < 9; b++) {
          const a0 = -1.57 + (b - 4) * 0.33, len = 105 - Math.abs(b - 4) * 9;
          for (let t = 0.05; t < 1; t += 0.018) for (const s of [-1, 1]) {
            const x = ox + Math.cos(a0) * len * t, y = oy + 62 + Math.sin(a0) * len * t * 1.35, aa = a0 + s * 0.9, l = 17 * (1 - t * 0.5);
            g.strokeStyle = tone[Math.min(4, Math.floor(r() * 3.2 + t * 1.6))]; g.lineWidth = 2;
            g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(aa) * l, y + Math.sin(aa) * l); g.stroke();
          }
        }
      }
      g.restore();
    }
    return toTex(c, { srgb: true, repeat: false, aniso: 4 });
  });
}
function frondTex() {
  return once('frond', () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 512; const g = c.getContext('2d'), r = rng(8);
    for (let i = 0; i < 92; i++) for (const s of [-1, 1]) {
      const y = 505 - i * 5.4, w = 60 * Math.sin(Math.min(1, (i + 6) / 52) * 1.57) * (1 - Math.max(0, i - 52) / 52);
      g.strokeStyle = ['#48612a', '#5a7634', '#6e8a3f', '#3b5022'][Math.floor(r() * 4)]; g.lineWidth = 4.2; g.beginPath(); g.moveTo(64, y); g.quadraticCurveTo(64 + s * w * 0.6, y - 12, 64 + s * w, y - 26 - r() * 8); g.stroke();
    }
    g.strokeStyle = '#8c9150'; g.lineWidth = 5; g.beginPath(); g.moveTo(64, 511); g.lineTo(64, 10); g.stroke();
    return toTex(c, { srgb: true, repeat: false, aniso: 4 });
  });
}
function barkTex() {
  return once('bark', () => { const r = rng(4); return toTex(pixels(128, (x, y) => { const v = 92 + fbm(x / 128 * 14, y / 128 * 3, 4, 0) * 110 + (r() - 0.5) * 24; return [v, v * 0.86, v * 0.72]; }), { srgb: true }); });
}
const WIND = (k) => `#ifdef USE_INSTANCING
  { vec3 ip_ = vec3(instanceMatrix[3]); float sw_ = max(0.0, position.y-1.0)*${k};
    transformed.x += sin(uTime*1.25 + ip_.x*0.21 + position.y*0.5)*sw_; transformed.z += cos(uTime*1.05 + ip_.z*0.19 + position.x*0.7)*sw_*0.7; }
#endif`;
function leafMaterial(tex, key, texels, matte = false) {
  return once(`lm-${key}`, () => {
    ensure();
    const m = matte ? new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.40, side: THREE.DoubleSide, vertexColors: true }) // 遠景樹叢不反光，迎光時才不會泛白
      : new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.40, side: THREE.DoubleSide, vertexColors: true, roughness: 0.78, metalness: 0, envMapIntensity: 0.55 });
    m.userData.shared = true;
    return inject(m, `leaf-${key}`, {
      begin: WIND('0.012'), canopyNormal: true,
      alpha: `{ vec2 tc_ = vMapUv*${texels}.0; float md_ = 0.5*log2(max(dot(dFdx(tc_),dFdx(tc_)),dot(dFdy(tc_),dFdy(tc_)))); diffuseColor.a *= 1.0 + max(0.0,md_)*0.28; }`,
      map: 'diffuseColor.rgb *= 0.82 + 0.5*texture2D(uNoise, vWP.xz*0.013).r;',
      // 逆光透葉
      emissive: `{ vec3 sv_ = (viewMatrix*vec4(uSunDir,0.0)).xyz; totalEmissiveRadiance += diffuseColor.rgb*uSunCol*(max(0.0,dot(-normal,sv_))*0.30 + pow(max(0.0,dot(-normalize(vViewPosition),sv_)),6.0)*0.5)*(1.0-uNight*0.92); }`,
    });
  });
}
const barkMat = () => once('barkM', () => { const m = new THREE.MeshStandardMaterial({ map: barkTex(), roughness: 0.95 }); m.userData.shared = true; return m; });

function cards(list) { // list: {p, n, s, q(atlas), ao, roll}
  const pos = [], nor = [], uv = [], col = [], idx = [], X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), v = new THREE.Vector3();
  for (const c of list) {
    Z.copy(c.f).normalize(); X.set(-Z.z, 0, Z.x); if (X.lengthSq() < 0.01) X.set(1, 0, 0); X.normalize(); Y.crossVectors(Z, X);
    const cr = Math.cos(c.roll), sr = Math.sin(c.roll), b = pos.length / 3, u0 = (c.q % 2) * 0.5, v0 = c.q < 2 ? 0.5 : 0;
    for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      const a = i * cr - j * sr, d = i * sr + j * cr;
      v.copy(c.p).addScaledVector(X, a * c.s).addScaledVector(Y, d * c.s * (c.t || 1));
      pos.push(v.x, v.y, v.z); nor.push(c.n.x, c.n.y, c.n.z); col.push(c.ao, c.ao, c.ao * 0.94);
      uv.push(u0 + (i + 1) * 0.2475 + 0.0025, v0 + (j + 1) * 0.2475 + 0.0025);
    }
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  return geoOf(pos, nor, uv, col, idx);
}
function geoOf(pos, nor, uv, col, idx) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); return g;
}
function limb(a, b, r0, r1, seg = 6) {
  const d = b.clone().sub(a), g = new THREE.CylinderGeometry(r1, r0, d.length(), seg, 1, true);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}
const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function treeGeometry(kind, variant = 0) {
  return once(`tree-${kind}-${variant}`, () => {
    const r = rng(500 + variant * 71 + kind.length * 13), L = [], T = [];
    if (kind === 'broad') { // 樟樹、小葉欖仁：主幹分叉，數個葉團
      const H = 2.5 + r() * 0.7, blobs = [];
      T.push(limb(V(0, -0.2, 0), V(0.08, H, 0.05), 0.23, 0.15, 7));
      const nb = 5 + Math.floor(r() * 2);
      for (let i = 0; i < nb; i++) {
        const a = (i / nb) * 6.283 + r() * 0.7, d = 1.0 + r() * 0.9, y = H + 1.2 + r() * 1.6, e = V(Math.cos(a) * d, y, Math.sin(a) * d);
        T.push(limb(V(0.08, H - 0.15, 0.05), e, 0.10, 0.035, 5)); blobs.push([e, 1.05 + r() * 0.45]);
      }
      blobs.push([V(0, H + 3.0 + r() * 0.5, 0), 1.35]);
      const C = V(0, H + 1.7, 0);
      for (const [b, R] of blobs) for (let i = 0; i < 13; i++) {
        const u = r() * 2 - 1, a = r() * 6.283, q = Math.sqrt(1 - u * u), dir = V(q * Math.cos(a), u * 0.75, q * Math.sin(a)), p = b.clone().addScaledVector(dir, R * (0.55 + 0.45 * r()));
        const n = p.clone().sub(C).normalize().multiplyScalar(0.8).add(dir.clone().multiplyScalar(0.45)).add(V(0, 0.25, 0)).normalize();
        L.push({ p, n, f: dir.clone().add(V((r() - 0.5) * 1.3, (r() - 0.5) * 1.1, (r() - 0.5) * 1.3)), s: 0.66 + r() * 0.36, q: Math.floor(r() * 3), roll: r() * 6.28, ao: Math.max(0.42, Math.min(1.3, 0.62 + 0.20 * (p.y - H - 0.6) * 0.8 + 0.16 * dir.y)) });
      }
    } else if (kind === 'cedar') { // 柳杉
      const H = 9 + r() * 2;
      T.push(limb(V(0, -0.3, 0), V(0, H * 0.92, 0), 0.24, 0.05, 6));
      for (let k = 0; k < 15; k++) {
        const t = k / 14, y = 1.7 + t * (H - 1.6), R = (1 - t) * 1.75 + 0.18, m = k > 11 ? 4 : 6;
        for (let i = 0; i < m; i++) {
          const a = (i / m) * 6.283 + k * 0.9 + r() * 0.4, dir = V(Math.cos(a), 0, Math.sin(a));
          L.push({ p: V(dir.x * R * 0.55, y, dir.z * R * 0.55), n: V(dir.x, 0.55, dir.z).normalize(), f: V(dir.x * 0.55, 0.95, dir.z * 0.55), s: R * 0.62 + 0.20, t: 0.95, q: 3, roll: Math.atan2(dir.x, dir.z) * 0 + (r() - 0.5) * 0.4 + 3.14, ao: 0.55 + t * 0.55 + r() * 0.12 });
        }
      }
    } else { // palm 可可椰、大王椰子
      const H = 6.6 + r() * 2.2, lean = 0.5 + r() * 0.7, a0 = r() * 6.28; let p0 = V(0, -0.2, 0);
      for (let i = 1; i <= 6; i++) { const t = i / 6, p1 = V(Math.cos(a0) * lean * t * t, H * t, Math.sin(a0) * lean * t * t); T.push(limb(p0, p1, 0.22 - 0.09 * (t - 0.17), 0.22 - 0.09 * t, 7)); p0 = p1; }
      const pos = [], nor = [], uv = [], col = [], idx = [];
      for (let f = 0; f < 17; f++) {
        const a = f * 2.399, up = 0.95 - (f / 17) * 1.35, len = 2.9 + r() * 0.8, ca = Math.cos(a), sa = Math.sin(a), b0 = pos.length / 3;
        for (let k = 0; k <= 5; k++) {
          const t = k / 5, R = len * t * (0.94 - 0.18 * t), y = up * len * t * 0.72 - 1.5 * t * t * (1.15 - up * 0.3), w = 0.52 * (1 - 0.3 * t);
          for (const s of [-1, 0, 1]) {
            pos.push(p0.x + ca * R - sa * s * w, p0.y + y - Math.abs(s) * 0.17, p0.z + sa * R + ca * s * w);
            const n = V(ca * 0.35 - sa * s * 0.5, 0.85, sa * 0.35 + ca * s * 0.5).normalize(); nor.push(n.x, n.y, n.z); uv.push(0.5 + s * 0.48, 0.01 + t * 0.97);
            const q = 0.72 + t * 0.4 + up * 0.12; col.push(q, q, q * 0.9);
          }
          if (k) for (const s of [0, 1]) { const q = b0 + (k - 1) * 3 + s; idx.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
        }
      }
      return { leaf: geoOf(pos, nor, uv, col, idx), trunk: mergeGeometries(T), mat: 'palm' };
    }
    return { leaf: cards(L), trunk: mergeGeometries(T), mat: 'leaf' };
  });
}
const leafMat = (k) => (k === 'palm' ? leafMaterial(frondTex(), 'palm', 256) : leafMaterial(leafAtlas(), 'leaf', 512));

export function plant(group, spots) { // spots: {x,y,z,s,ry,kind,v}
  const D = new THREE.Object3D(), by = {};
  for (const t of spots) (by[`${t.kind}|${t.v}`] ||= []).push(t);
  for (const [k, list] of Object.entries(by)) {
    const [kind, v] = k.split('|'), g = treeGeometry(kind, +v), col = new THREE.Color();
    const A = new THREE.InstancedMesh(g.leaf, leafMat(g.mat), list.length), B = new THREE.InstancedMesh(g.trunk, barkMat(), list.length);
    list.forEach((t, i) => {
      D.position.set(t.x, t.y, t.z); D.rotation.set(0, t.ry, 0); D.scale.set(t.s, t.s * (t.sy || 1), t.s); D.updateMatrix(); A.setMatrixAt(i, D.matrix); B.setMatrixAt(i, D.matrix);
      const q = (i * 0.618) % 1; A.setColorAt(i, col.setRGB(0.86 + q * 0.30, 0.90 + ((i * 0.37) % 1) * 0.22, 0.78 + q * 0.16));
    });
    A.castShadow = B.castShadow = true; A.receiveShadow = true; A.userData.sharedGeo = B.userData.sharedGeo = true;
    group.add(A, B);
  }
}
export function plantGrass(group, spots) {
  if (!spots.length) return;
  const tex = once('blade', () => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), r = rng(3);
    for (let i = 0; i < 46; i++) { const x = 14 + r() * 100, h = 50 + r() * 70, b = (r() - 0.5) * 46; g.strokeStyle = ['#5f7034', '#7a8646', '#4b5c28', '#958f5c', '#6d8039'][Math.floor(r() * 5)]; g.lineWidth = 2.6 + r() * 2; g.beginPath(); g.moveTo(x, 128); g.quadraticCurveTo(x + b * 0.2, 128 - h * 0.6, x + b, 128 - h); g.stroke(); }
    return toTex(c, { srgb: true, repeat: false });
  });
  const geo = once('bladeG', () => {
    const pos = [], nor = [], uv = [], col = [], idx = [];
    for (let k = 0; k < 3; k++) { const a = k * 1.047, x = Math.cos(a) * 0.7, z = Math.sin(a) * 0.7, b = pos.length / 3; pos.push(-x, 0, -z, x, 0, z, x, 0.85, z, -x, 0.85, -z); for (let i = 0; i < 4; i++) { nor.push(0, 1, 0); const q = i < 2 ? 0.6 : 1.1; col.push(q, q, q); } uv.push(0, 0, 1, 0, 1, 1, 0, 1); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    return geoOf(pos, nor, uv, col, idx);
  });
  const im = new THREE.InstancedMesh(geo, leafMaterial(tex, 'blade', 128), spots.length), D = new THREE.Object3D();
  spots.forEach((t, i) => { D.position.set(t.x, t.y, t.z); D.rotation.set(0, t.ry, 0); D.scale.set(t.s, t.s * t.h, t.s); D.updateMatrix(); im.setMatrixAt(i, D.matrix); });
  im.receiveShadow = true; im.userData.sharedGeo = true; im.userData.noMirror = true; group.add(im);
}

// ==================== 建築 ====================
// 一樓店面：每格 5.2 m 寬，含店招、櫥窗與店內；16 種（12 開店、2 鐵捲門、2 大樓門廳）
function shopAtlas() {
  return once('shops', () => {
    const c = document.createElement('canvas'); c.width = 2048; c.height = 1536; const g = c.getContext('2d'), r = rng(77), F = '"Noto Sans TC","Microsoft JhengHei",sans-serif';
    const A = [['阿明牛肉麵', '#b3201b', '#fff3d6', 'w'], ['平安藥局', '#0e7a46', '#ffffff', 's'], ['晨光早餐店', '#f0b323', '#7a1712', 'w'], ['小巷咖啡', '#2f2622', '#f1dcc0', 'c'], ['午後珍珠奶茶', '#e9e2d3', '#6a3b1c', 'c'], ['古早味便當', '#f3f1ea', '#c1271d', 'w'], ['文心書局', '#1d4f91', '#ffffff', 's'], ['順發機車行', '#e4e6e8', '#1c3f94', 'g'],
      ['亮亮眼鏡', '#f6f6f3', '#0b57a4', 's'], ['老街火鍋', '#8f1414', '#ffd86b', 'w'], ['豐原水果行', '#2f7d32', '#f8efc6', 'f'], ['永興五金', '#1a5fb0', '#ffe14d', 's'], ['吉屋出租', '#c9c6bd', '#a02820', 'x'], ['金龍熱炒', '#c62a16', '#fff2c8', 'x'], ['', '#3a4046', '#e8e6df', 'l'], ['', '#4a443c', '#e8e6df', 'l']];
    A.forEach(([t, bg, fg, k], i) => {
      g.save(); g.translate((i % 4) * 512, Math.floor(i / 4) * 384); g.beginPath(); g.rect(0, 0, 512, 384); g.clip();
      const box = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); }, warm = i % 3 !== 1, W = warm ? '#ffe2b0' : '#e9f3fb', T = 92;
      box(0, 0, 512, 384, '#4c4a46'); box(6, 0, 500, T, bg);
      if (t) { g.fillStyle = fg; g.font = `900 ${Math.min(66, 440 / t.length)}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 256, 49); g.strokeStyle = fg; g.globalAlpha = 0.5; g.lineWidth = 3; g.strokeRect(13, 7, 486, 78); g.globalAlpha = 1; } else { box(6, 0, 500, 6, '#8b9299'); box(6, 82, 500, 6, '#20242a'); }
      if (k === 'x') { for (let y = T + 6; y < 384; y += 9) { box(14, y, 484, 5, '#8f9290'); box(14, y + 5, 484, 4, '#686b6a'); } box(190, 330, 130, 8, '#4b4d4d'); if (i === 12) { box(200, 190, 112, 70, '#f4efe0'); g.fillStyle = '#b0241c'; g.font = `900 46px ${F}`; g.textAlign = 'center'; g.fillText('租', 256, 226); } g.restore(); return; }
      const gr = g.createLinearGradient(0, T, 0, 384); gr.addColorStop(0, W); gr.addColorStop(0.35, warm ? '#d9a869' : '#b9cbd6'); gr.addColorStop(1, warm ? '#6b4527' : '#55646e'); g.fillStyle = gr; g.fillRect(14, T + 8, 484, 292);
      for (let n = 0; n < 3; n++) { const lx = 90 + n * 166, lg = g.createRadialGradient(lx, T + 22, 2, lx, T + 22, 90); lg.addColorStop(0, 'rgba(255,255,255,.95)'); lg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = lg; g.fillRect(lx - 90, T + 8, 180, 110); box(lx - 26, T + 12, 52, 7, '#fff'); }
      const cols = ['#b43a2e', '#e2b13c', '#3f7f5a', '#2f5f97', '#e9e4d6', '#8a5a3a', '#c9763d'], pick = () => cols[Math.floor(r() * cols.length)];
      if (k === 's' || k === 'f') for (let y = 0; y < 3; y++) { const Y = 172 + y * 62; box(26, Y + 40, 300, 5, '#5b4a3a'); for (let x = 30; x < 318;) { const w = 9 + r() * 16, h = k === 'f' ? 16 : 18 + r() * 20; if (k === 'f') { g.fillStyle = pick(); g.beginPath(); g.arc(x + 8, Y + 32, 8, 0, 7); g.fill(); x += 17; } else { box(x, Y + 40 - h, w, h, pick()); x += w + 3; } } }
      if (k === 'w' || k === 'c') { box(30, 128, 220, 46, '#3a2a20'); for (let n = 0; n < 6; n++) { g.fillStyle = '#f3e6c8'; g.fillRect(40 + n * 34, 136, 22, 3); g.fillRect(40 + n * 34, 146, 18, 3); g.fillRect(40 + n * 34, 156, 22, 3); } box(26, 262, 200, 100, k === 'c' ? '#4a3323' : '#9a9c9a'); box(26, 256, 200, 9, '#d8d2c4'); for (let n = 0; n < 3; n++) { box(250 + n * 34, 300, 26, 5, '#d5c7a4'); box(261 + n * 34, 305, 4, 50, '#3a2f26'); } }
      if (k === 'g') for (let n = 0; n < 3; n++) { const x = 60 + n * 95; g.strokeStyle = '#17191b'; g.lineWidth = 8; for (const o of [0, 58]) { g.beginPath(); g.arc(x + o, 342, 17, 0, 7); g.stroke(); } g.fillStyle = pick(); g.beginPath(); g.moveTo(x - 6, 326); g.lineTo(x + 20, 304); g.lineTo(x + 62, 300); g.lineTo(x + 56, 330); g.closePath(); g.fill(); }
      if (k === 'l') { box(60, 250, 180, 100, '#6b5a48'); box(56, 244, 188, 8, '#e8dfcf'); box(300, 160, 60, 190, '#9aa3a8'); box(329, 160, 2, 190, '#3b4146'); }
      for (let n = 0; n < (k === 'l' ? 1 : 2 + Math.floor(r() * 2)); n++) { const x = 60 + r() * 380, h = 118 + r() * 18, y = 384 - 14; g.fillStyle = ['#2a2623', '#3b3f4a', '#4a2f2a'][n % 3]; g.beginPath(); g.arc(x, y - h, 10, 0, 7); g.fill(); g.beginPath(); g.moveTo(x - 17, y - h + 16); g.quadraticCurveTo(x, y - h + 6, x + 17, y - h + 16); g.lineTo(x + 13, y - 56); g.lineTo(x + 10, y); g.lineTo(x - 10, y); g.lineTo(x - 13, y - 56); g.closePath(); g.fill(); }
      for (const x of [14, 176, 338, 492]) box(x, T, 7, 292, '#2a2c2e'); box(8, T, 496, 9, '#2a2c2e'); box(8, 372, 496, 12, '#3b3a37'); box(326, 236, 4, 60, '#cfd2d3');
      g.restore();
    });
    const t = toTex(c, { srgb: true, repeat: false, aniso: 8 }); return t;
  });
}
export function facadeMaterial() { // 以公尺計算樓層與窗格，高樓不會再被拉伸
  return once('facade', () => {
    ensure();
    const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, metalness: 0, envMapIntensity: 1.1 });
    m.userData.shared = true;
    return inject(m, 'facade', { uniforms: { uShop: { value: shopAtlas() } },
      vDecl: 'varying vec3 vBL, vBN; flat varying vec3 vBS; flat varying vec2 vSeed;',
      vMain: `vBL = position + 0.5; vBN = normal;
        #ifdef USE_INSTANCING
        vBS = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); vSeed = fract(instanceMatrix[3].xz*vec2(0.1373,0.0917));
        #else
        vBS = vec3(1.0); vSeed = vec2(0.3);
        #endif`,
      fDecl: 'uniform sampler2D uShop; varying vec3 vBL, vBN; flat varying vec3 vBS; flat varying vec2 vSeed;',
      map: `vec3 an_ = abs(vBN); float side_ = 1.0-step(0.5,an_.y);
        float uu_ = an_.x>0.5 ? vBL.z*vBS.z : vBL.x*vBS.x, vv_ = vBL.y*vBS.y, W_ = an_.x>0.5 ? vBS.z : vBS.x;
        float s1_ = h21(vSeed*91.7), s2_ = h21(vSeed*37.1+2.0), s3_ = h21(vSeed*17.9+5.0), tall_ = step(46.0, vBS.y);
        float curt_ = step(0.56, s1_)*tall_;                                       // 玻璃帷幕 or 磁磚集合住宅
        float ww_ = W_/max(1.0,floor(W_/mix(mix(2.6,3.6,s2_),1.55,curt_))), fh_ = mix(3.3,3.9,curt_);
        vec2 ce_ = vec2(uu_/ww_, vv_/fh_), id_ = floor(ce_), f_ = fract(ce_), fw_ = fwidth(ce_)+1e-4;
        vec2 lo_ = mix(vec2(0.20,0.30),vec2(0.035,0.13),curt_), hi_ = mix(vec2(0.80,0.84),vec2(0.965,0.97),curt_);
        vec2 e_ = smoothstep(lo_-fw_,lo_+fw_,f_)*(1.0-smoothstep(hi_-fw_,hi_+fw_,f_));
        float area_ = (hi_.x-lo_.x)*(hi_.y-lo_.y), far_ = clamp(max(fw_.x,fw_.y)*1.5-0.25,0.0,1.0);
        float win_ = mix(e_.x*e_.y, area_, far_)*side_;
        vec3 wall_ = s3_<0.22?vec3(0.56,0.50,0.42):s3_<0.42?vec3(0.62,0.61,0.58):s3_<0.58?vec3(0.38,0.27,0.21):s3_<0.76?vec3(0.50,0.52,0.54):s3_<0.9?vec3(0.62,0.52,0.46):vec3(0.33,0.36,0.39);
        wall_ = mix(wall_, vec3(0.24,0.27,0.30), curt_);
        float led_ = (1.0-curt_)*(1.0-far_)*side_;                                // 陽台樓板與其陰影
        wall_ *= 1.0 + led_*(0.22*(1.0-smoothstep(0.09,0.12,f_.y)) - 0.34*smoothstep(0.12,0.13,f_.y)*(1.0-smoothstep(0.17,0.24,f_.y)));
        float dirt_ = texture2D(uNoise, vec2(uu_*0.021+s1_, vv_*0.006+s2_)).r;
        wall_ *= 0.66 + 0.62*dirt_; wall_ *= mix(0.72,1.0,smoothstep(0.0,9.0,vv_));
        float rnd_ = h21(id_+vSeed*311.0), lit_ = mix(step(1.0-uLit, rnd_), uLit, far_)*win_;
        float shop_ = side_*step(0.5,vv_)*(1.0-step(4.24,vv_)), flip_ = (vBN.x>0.5||vBN.z<-0.5) ? 1.0 : 0.0;   // 一樓店面（文字一律由街上讀得順）
        float bw_ = W_/max(1.0,floor(W_/5.2+0.5)), ub_ = mix(uu_, W_-uu_, flip_)/bw_, bay_ = floor(ub_), vb_ = (vv_-0.5)/3.74;
        float ax_ = step(0.5,an_.x)+flip_*2.0, h_ = h21(vec2(bay_+0.5+floor(s1_*64.0), floor(s2_*64.0)+ax_*7.0)), ix_ = curt_>0.5 ? 14.0+step(0.5,s2_) : floor(mod(bay_*5.0+floor(s1_*97.0)+ax_*3.0+step(0.6,h_), 14.0)+0.5);
        vec3 sf_ = shop_>0.5 ? textureGrad(uShop, vec2((mod(ix_,4.0)+clamp(fract(ub_),0.004,0.996))*0.25, 1.0-(floor(ix_/4.0)+1.0-clamp(vb_,0.004,0.996))*0.25), vec2(dFdx(uu_)/bw_, dFdx(vb_))*0.25, vec2(dFdy(uu_)/bw_, dFdy(vb_))*0.25).rgb : vec3(0.0);
        float sb_ = shop_*step(0.760,vb_), shopw_ = shop_*(1.0-sb_)*(1.0-step(11.5,ix_)*step(ix_,13.5)), open_ = shopw_*step(0.14,h_);
        win_ = mix(win_, shopw_, shop_); lit_ = mix(lit_, open_*smoothstep(0.1,0.6,uNight), shop_);
        float ac_ = led_*step(0.62,h21(id_+vSeed*53.0))*step(0.54,f_.x)*(1.0-step(0.54+0.86/ww_,f_.x))*step(0.115,f_.y)*(1.0-step(0.115+0.62/fh_,f_.y)); // 冷氣室外機
        vec3 glass_ = mix(mix(vec3(0.11,0.15,0.18),vec3(0.045,0.06,0.075),uNight), mix(vec3(0.20,0.30,0.38),vec3(0.26,0.31,0.30),s2_), curt_)*(0.75+0.5*rnd_*(1.0-far_));
        diffuseColor.rgb = mix(wall_, glass_, win_); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62,0.62,0.59)*(0.55+0.45*step(0.5,fract(vv_*11.0)))*(0.7+0.3*dirt_), ac_); diffuseColor.rgb = mix(diffuseColor.rgb, sf_*mix(0.75+0.4*dirt_, 0.30, shopw_), shop_); diffuseColor.rgb = mix(vec3(0.27,0.27,0.26)*(0.7+0.6*dirt_), diffuseColor.rgb, side_);`,
      rough: 'roughnessFactor = mix(0.86, 0.07+0.10*rnd_, win_); metalnessFactor = win_*mix(0.25,0.82,curt_);',
      emissive: `{ float tn_ = h21(id_*1.7+vSeed*77.0); vec3 lc_ = tn_<0.72?vec3(1.0,0.64,0.32):vec3(0.80,0.90,1.0); float in_ = 0.55+0.65*smoothstep(0.15,0.95,f_.y);
        totalEmissiveRadiance += (1.0-shop_)*lc_*lit_*in_*(0.16+0.62*tn_*tn_)*mix(0.22,1.0,uNight);
        totalEmissiveRadiance += sf_*uNight*(sb_*step(0.14,h_)*(1.0-curt_)*0.62 + lit_*0.95) + sf_*open_*(1.0-uNight)*0.10; }`,
    });
  });
}
const plainMat = (key, opts) => once(key, () => { const m = new THREE.MeshStandardMaterial(opts); m.userData.shared = true; return m; });
export function instanced(group, geo, mat, list, { cast = false, receive = false } = {}) {
  if (!list.length) return null;
  const im = new THREE.InstancedMesh(geo, mat, list.length);
  list.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = cast; im.receiveShadow = receive; group.add(im); return im;
}

function signAtlas() {
  return once('signs', () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
    const A = [['牛肉麵', '#b3201b', '#fff'], ['藥局', '#0e7a46', '#fff'], ['早餐店', '#f0b323', '#7a1712'], ['咖啡', '#2f2622', '#f1dcc0'], ['珍珠奶茶', '#e9e2d3', '#6a3b1c'], ['便當', '#f3f1ea', '#c1271d'], ['書局', '#1d4f91', '#fff'], ['機車行', '#e4e6e8', '#1c3f94'],
      ['眼鏡', '#f6f6f3', '#0b57a4'], ['火鍋', '#8f1414', '#ffd86b'], ['水果行', '#f8efc6', '#2f7d32'], ['五金', '#1a5fb0', '#ffe14d'], ['洗衣', '#dff0f7', '#0c5a80'], ['熱炒', '#c62a16', '#fff2c8'], ['診所', '#fdfdfb', '#0d8a6a'], ['銀行', '#123a63', '#f2c14e']];
    A.forEach(([t, bg, fg], i) => {
      const x = (i % 8) * 128, y = Math.floor(i / 8) * 512; g.fillStyle = bg; g.fillRect(x, y, 128, 512); g.strokeStyle = fg; g.lineWidth = 6; g.strokeRect(x + 9, y + 9, 110, 494);
      g.fillStyle = fg; const n = t.length, fs = Math.min(100, 440 / n); g.font = `900 ${fs}px "Noto Sans TC","Microsoft JhengHei",sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
      [...t].forEach((ch, k) => g.fillText(ch, x + 64, y + 256 + (k - (n - 1) / 2) * Math.min(128, 450 / n)));
    });
    return toTex(c, { srgb: true, repeat: false, aniso: 8 });
  });
}
// 街屋（透天厝）：補上人行道和高樓之間的空地
export function addShophouses(circuit, clear) {
  const g = circuit.group, D = new THREE.Object3D(), r = rng(circuit.circuitId.length * 31 + 5), B = [], T = [], K = [], S = [];
  const N = circuit.sampleCount, step = circuit.totalLength / N, p = circuit.pitLane;
  for (const side of [-1, 1]) for (let s = 6; s < circuit.totalLength - 8;) {
    const w = 7 + r() * 9, d = 11 + r() * 5, h = 3.3 * (3 + Math.floor(r() * 4)) + 1, smp = circuit.samples[Math.floor((s + w / 2) / step) % N];
    s += w + (r() < 0.12 ? 7 + r() * 14 : 0.25);
    if (side === 1 && smp.u > p.entryStart - 0.012 && smp.u < p.exitEnd + 0.012) continue;
    if (circuit.isInTunnel(smp.u, 0.02) || Math.abs(smp.curvature) > 0.006) continue;
    const lat = side * (circuit.halfWidth + 15.5 + d / 2), x = smp.pos.x + smp.right.x * lat, z = smp.pos.z + smp.right.z * lat;
    if (!clear(x, z, Math.max(w, d) * 0.62, circuit.halfWidth + 13)) continue;
    const yaw = Math.atan2(smp.tan.x, smp.tan.z);
    D.rotation.set(0, yaw + Math.PI / 2, 0); D.position.set(x, h / 2 - 0.1, z); D.scale.set(w, h, d); D.updateMatrix(); B.push(D.matrix.clone());
    const off = (a, b, y, sx, sy, sz, arr) => { D.position.set(x + smp.tan.x * a + smp.right.x * b, y, z + smp.tan.z * a + smp.right.z * b); D.scale.set(sx, sy, sz); D.updateMatrix(); arr.push(D.matrix.clone()); };
    off((r() - 0.5) * w * 0.4, 0, h + 1.3, 3.2, 2.8, 3.4, K);                                 // 樓梯間
    if (r() < 0.75) off((r() - 0.5) * w * 0.5, side * d * 0.2, h + 1.7, 1, 1, 1, T);           // 不鏽鋼水塔
    const ns = r() < 0.8 ? 1 + (r() < 0.45 ? 1 : 0) : 0;
    for (let k = 0; k < ns; k++) {                                                             // 直式招牌，朝向賽道兩端
      const a = (k ? 1 : -1) * (w * 0.5 - 0.5), b = -side * (d / 2 + 0.75), sh = 3.2 + r() * 1.8;
      D.rotation.set(0, yaw, 0); off(a, b, 4.4 + sh / 2 + r() * 1.5, 1.25, sh, 0.22, S);
    }
  }
  const box = once('ubox', () => new THREE.BoxGeometry(1, 1, 1));
  const mark = (m) => { if (m) m.userData.sharedGeo = true; };
  mark(instanced(g, box, facadeMaterial(), B, { cast: true, receive: true }));
  mark(instanced(g, box, plainMat('stairM', { color: 0x8b8780, roughness: 0.9 }), K, { cast: true }));
  mark(instanced(g, once('tank', () => new THREE.CylinderGeometry(0.75, 0.75, 2.1, 12)), plainMat('tankM', { color: 0xb9c0c6, roughness: 0.28, metalness: 0.9 }), T, { cast: true }));
  if (S.length) {
    const sg = box.clone(), id = new Float32Array(S.length); for (let i = 0; i < id.length; i++) id[i] = Math.floor(r() * 16); sg.setAttribute('aSign', new THREE.InstancedBufferAttribute(id, 1));
    const m = once('signM', () => {
      const q = new THREE.MeshStandardMaterial({ map: signAtlas(), roughness: 0.55 }); q.userData.shared = true;
      return inject(q, 'sign', { vDecl: 'attribute float aSign;', begin: 'vMapUv = (uv + vec2(mod(aSign,8.0), 1.0-floor(aSign/8.0)))*vec2(0.125,0.5);', emissive: 'totalEmissiveRadiance += diffuseColor.rgb*smoothstep(0.2,0.9,uNight)*1.15;' });
    });
    instanced(g, sg, m, S, { cast: true });
  }
}

// ==================== 護欄、輪胎牆、消波塊 ====================
export function barrierMaterial() {
  return once('barrier', () => {
    ensure();
    const c = document.createElement('canvas'); c.width = 1024; c.height = 512; const g = c.getContext('2d'), r = rng(21);
    const R = [['TAICHUNG GP', '#e9e9e4', '#b51f1b'], ['台灣大獎賽', '#123e78', '#f3f3ee'], ['FORMOSA RACING', '#15171a', '#e8b52c'], ['環島 8 站 ・ 安全第一', '#0f6b48', '#f3f3ee']];
    R.forEach(([t, bg, fg], i) => {
      const y = i * 128; g.fillStyle = '#a9a69e'; g.fillRect(0, y, 1024, 128); g.fillStyle = bg; g.fillRect(0, y + 12, 1024, 92); g.fillStyle = fg;
      g.font = '900 62px "Arial Black","Noto Sans TC","Microsoft JhengHei",sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 512, y + 60);
    });
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${r() < 0.6 ? '30,28,26' : '190,186,176'},${0.04 + r() * 0.13})`; g.fillRect(r() * 1024, r() * 512, 10 + r() * 90, 1 + r() * 4); }
    const m = new THREE.MeshStandardMaterial({ map: toTex(c, { srgb: true, repeat: false }), roughness: 0.72, metalness: 0 }); m.userData.shared = true;
    return inject(m, 'barrier', { vDecl: 'attribute float aRow;', begin: `vMapUv = vec2(uv.x, (uv.y + 3.0 - aRow)*0.25); if (abs(normal.y) > 0.5) vMapUv = vec2(uv.x*0.02, 0.002);`,
      map: 'diffuseColor.rgb *= (0.66 + 0.6*texture2D(uNoise, vWP.xz*0.05 + vWP.y*0.1).r);' });
  });
}
export function tyreStackGeometry() {
  return once('tyreG', () => {
    const pts = []; for (let k = 0; k < 4; k++) { const y = k * 0.23; pts.push([0.27, y], [0.34, y + 0.055], [0.34, y + 0.175]); }
    pts.push([0.27, 0.92], [0.18, 0.86]);
    return new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 10);
  });
}
export function addTetrapods(group, zLine, dir, x0, x1, skip = () => false) { // 消波塊
  const arm = (d) => { const g = new THREE.CylinderGeometry(0.42, 0.72, 1.9, 8); g.translate(0, 0.95, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())); return g; };
  const geo = once('tetra', () => mergeGeometries([arm(V(0, 1, 0)), arm(V(0.943, -0.333, 0)), arm(V(-0.471, -0.333, 0.816)), arm(V(-0.471, -0.333, -0.816))]));
  const mat = once('tetraM', () => { const m = new THREE.MeshStandardMaterial({ color: 0x85837b, roughness: 0.95 }); m.userData.shared = true; ensure(); return inject(m, 'tetra', { map: 'diffuseColor.rgb *= (0.45+0.9*texture2D(uNoise, vWP.xz*0.09+vWP.y*0.07).r)*mix(0.42,1.0,smoothstep(-0.2,1.3,vWP.y));' }); });
  const D = new THREE.Object3D(), r = rng(88), L = [];
  for (let x = x0; x < x1; x += 2.5) for (let k = 0; k < 2; k++) {
    if (skip(x)) continue;
    D.position.set(x + r() * 1.6, -0.25 + r() * 0.35, zLine + dir * (k * 2.1 + r() * 1.2)); D.rotation.set(r() * 6, r() * 6, r() * 6); D.scale.setScalar(0.72 + r() * 0.25); D.updateMatrix(); L.push(D.matrix.clone());
  }
  const m = instanced(group, geo, mat, L, { receive: true }); if (m) m.userData.sharedGeo = true;
}

// 單棟地標量體也套用同一套立面（百貨、辦公樓）
export function facadeBox(w, h, d, seed = 0.31) {
  const m = new THREE.InstancedMesh(once('ubox', () => new THREE.BoxGeometry(1, 1, 1)), facadeMaterial(), 1);
  m.setMatrixAt(0, new THREE.Matrix4().makeScale(w, h, d).setPosition(seed, 0, seed * 1.7)); m.userData.sharedGeo = true; m.castShadow = m.receiveShadow = true;
  return m;
}

// 山道雲霧：鏡頭靠近或同高時淡出，避免平面切過路面的硬邊
export function mistMaterial(map) {
  ensure();
  const m = new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  return inject(m, 'mist', { alpha: 'diffuseColor.a *= smoothstep(3.0, 14.0, abs(cameraPosition.y - vWP.y))*smoothstep(30.0, 160.0, length(cameraPosition - vWP))*mix(0.9,0.35,uNight);' });
}

// ==================== 賽道旗 ====================
function flagTex() {
  return once('flagTex', () => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 1024; const g = c.getContext('2d');
    [['#00694a', '#f4f5ef', 'TAICHUNG GP'], ['#c9242b', '#f4f5ef', '台灣大獎賽'], ['#f2bf00', '#16180f', 'TAICHUNG GP'], ['#17324f', '#f4f5ef', '環島接力']].forEach(([bg, fg, t], i) => {
      const x = i * 256; g.fillStyle = bg; g.fillRect(x, 0, 256, 1024); g.fillStyle = fg; for (let a = 0; a < 6; a++) for (let b = 0; b < 4; b++) if ((a + b) % 2) g.fillRect(x + a * 43, 852 + b * 43, 43, 43);
      g.save(); g.translate(x + 134, 440); g.rotate(-Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 italic ${/[A-Z]/.test(t) ? 122 : 150}px Overpass, "Noto Sans TC", "Microsoft JhengHei", sans-serif`; g.fillText(t, 0, 6, 780); g.restore();
    });
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  });
}
export function addFlags(circuit) {
  const N = circuit.sampleCount, step = circuit.totalLength / N, p = circuit.pitLane, D = new THREE.Object3D(), L = []; let last = -999;
  for (let i = 0; i < N; i++) {
    const s = circuit.samples[i], n = circuit.samples[(i + Math.round(10 / step)) % N], enter = Math.abs(s.curvature) < 0.005 && Math.abs(n.curvature) >= 0.005; if (!(enter || (i - last) * step > 230) || (i - last) * step < 70) continue; last = i;
    for (const side of [-1, 1]) for (let k = 0; k < 5; k++) {
      const f = circuit.getFrameAtS(((i * step + k * 6.5) % circuit.totalLength)), u = f.u; if (circuit.isInTunnel(u, 0.012) || (side === 1 && u > p.entryStart - 0.02 && u < p.exitEnd + 0.02)) continue;
      const q = f.pos.clone().addScaledVector(f.right, side * (circuit.halfWidth + 2.3)); D.position.set(q.x, f.pos.y || 0, q.z); D.rotation.set(0, Math.atan2(f.tan.x, f.tan.z) + Math.PI + side * 0.35, 0); D.updateMatrix(); L.push([D.matrix.clone(), (k + i) % 4]);
    }
  }
  if (!L.length) return;
  const geo = once('flagGeo', () => { const g = new THREE.PlaneGeometry(1.05, 4.0, 5, 8); g.translate(0.55, 3.3, 0); return g; }).clone(), id = new Float32Array(L.map((x) => x[1])); geo.setAttribute('aF', new THREE.InstancedBufferAttribute(id, 1));
  const mat = once('flagMat', () => {
    const m = new THREE.MeshStandardMaterial({ map: flagTex(), side: THREE.DoubleSide, roughness: 0.75, envMapIntensity: 0.6 }); m.userData.shared = true;
    return inject(m, 'flag', { vDecl: 'attribute float aF;', begin: `float fx_ = uv.x, fy_ = uv.y; vMapUv = vec2((uv.x+aF)*0.25, uv.y); transformed.x *= 1.0 - 0.38*smoothstep(0.80,1.0,fy_)*fx_; float ph_ = uTime*7.5 + instanceMatrix[3].x*0.7 + instanceMatrix[3].z; transformed.z += (sin(ph_ - fx_*3.2 + fy_*2.2)*0.16 + sin(ph_*1.7 + fy_*5.0)*0.05)*fx_; transformed.x -= 0.10*fx_*(0.5+0.5*sin(ph_*0.5));`, map: 'if(!gl_FrontFacing){ float c4_ = vMapUv.x*4.0, k_ = floor(c4_); vec2 q_ = vec2((k_+1.0-(c4_-k_))*0.25, vMapUv.y); diffuseColor.rgb = textureGrad(map, q_, dFdx(vMapUv)*vec2(-1.0,1.0), dFdy(vMapUv)*vec2(-1.0,1.0)).rgb; } diffuseColor.rgb *= 0.92;', emissive: 'totalEmissiveRadiance += diffuseColor.rgb*0.16*uNight;' });
  });
  instanced(circuit.group, geo, mat, L.map((x) => x[0]), { cast: true });
  const pole = once('flagPole', () => { const g = new THREE.CylinderGeometry(0.022, 0.035, 5.5, 6); g.translate(0, 2.75, 0); return g; }), pm = instanced(circuit.group, pole, plainMat('poleM', { color: 0xc4cacc, roughness: 0.35, metalness: 0.7 }), L.map((x) => x[0]), {}); if (pm) pm.userData.sharedGeo = true;
}
