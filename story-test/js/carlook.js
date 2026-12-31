// TAICHUNG GP — 車輛外觀細節：車漆髒污與刮痕、輪胎胎壁字、輪圈動態模糊、可動駕駛艙
import * as THREE from '../../vendor/three.module.js';
import { U } from './realism.js?v=pit14';

// ==================== 車漆 ====================
// 邊緣加深（清漆厚度感）；下半部會累積胎屑與灰塵；耐久越低刮痕越多。wear.value = (髒污, 刮痕, 亂數)
export function paintify(mat, wear, key = 'paint') {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = U.uNoise; sh.uniforms.uWear = wear;
    sh.vertexShader = 'varying vec3 vCP;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCP = position;');
    sh.fragmentShader = 'varying vec3 vCP; uniform sampler2D uNoise; uniform vec3 uWear;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float nv_ = clamp(abs(dot(normalize(vNormal), normalize(vViewPosition))), 0.0, 1.0);
        diffuseColor.rgb *= mix(0.60, 1.0, smoothstep(0.0, 0.72, nv_));
        float n1_ = texture2D(uNoise, vCP.zy*0.9 + vCP.x*0.4 + uWear.z).r, n2_ = texture2D(uNoise, vCP.zy*vec2(0.55, 9.0) + uWear.z*3.0).g;
        float gr_ = uWear.x * smoothstep(0.66, 0.10, vCP.y) * smoothstep(0.30, 0.72, n1_ + 0.18) ;
        float sc_ = uWear.y * smoothstep(0.60, 0.66, n2_) * smoothstep(0.42, 0.60, texture2D(uNoise, vCP.zy*0.55 - uWear.z).b);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.078, 0.070), gr_*0.72);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.34, 0.33, 0.32), sc_*0.85);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
        roughnessFactor = mix(roughnessFactor, 0.82, max(gr_, sc_)); metalnessFactor *= 1.0 - max(gr_, sc_)*0.8;`)
      .replace('#include <lights_physical_fragment>', `#include <lights_physical_fragment>
        #ifdef USE_CLEARCOAT
        material.clearcoat *= 1.0 - max(gr_*0.9, sc_);
        #endif`);
  };
  mat.customProgramCacheKey = () => `tgp-car-${key}`;
  return mat;
}

// ==================== 輪胎 ====================
// 胎面偏灰有顆粒，胎壁較黑帶同心細紋
export function tyreMaterial(name, normalMap) {
  const m = new THREE.MeshStandardMaterial({ name, color: 0x191a1e, normalMap, normalScale: new THREE.Vector2(0.30, 0.30), roughness: 0.86, metalness: 0, envMapIntensity: 0.55 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uNoise = U.uNoise;
    sh.vertexShader = 'varying vec3 vCP; varying vec3 vCN;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCP = position; vCN = normal;');
    sh.fragmentShader = 'varying vec3 vCP; varying vec3 vCN; uniform sampler2D uNoise;\n' + sh.fragmentShader
      .replace('#include <color_fragment>', /* glsl */`#include <color_fragment>
        float side_ = smoothstep(0.35, 0.80, abs(vCN.x)), rr_ = length(vCP.yz), an_ = atan(vCP.y, vCP.z);
        float gn_ = texture2D(uNoise, vec2(vCP.x*6.0, an_*1.6)).b;
        vec3 tread_ = diffuseColor.rgb*(0.72 + 0.70*gn_) + vec3(0.004,0.003,0.002);
        float rib_ = 0.5 + 0.5*sin(rr_*620.0); rib_ = mix(0.5, rib_, clamp(1.2 - fwidth(rr_)*260.0, 0.0, 1.0));
        diffuseColor.rgb = mix(tread_, diffuseColor.rgb*(0.62 + 0.30*rib_), side_);`)
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n roughnessFactor = mix(0.97, 0.56 + 0.2*rib_, side_);');
  };
  m.customProgramCacheKey = () => 'tgp-tyre';
  return m;
}

const wallTex = new Map();
function sidewallTexture(tire) { // 上半：胎壁字；下半：輪圈轉動時的殘影
  if (wallTex.has(tire.id)) return wallTex.get(tire.id);
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const g = c.getContext('2d');
  g.clearRect(0, 0, 2048, 128); g.fillStyle = tire.color; g.textBaseline = 'middle'; g.textAlign = 'center';
  const word = { soft: 'SOFT', medium: 'MEDIUM', hard: 'HARD' }[tire.id] || 'SLICK';
  for (const k of [0, 1]) {
    g.font = '900 italic 52px Overpass, Arial Black, Arial, sans-serif'; g.fillText('TAICHUNG  GP', 320 + k * 1024, 33);
    g.font = '800 44px Overpass, Arial, sans-serif'; g.fillText(word, 800 + k * 1024, 33);
    g.fillRect(600 + k * 1024, 29, 56, 7); g.fillRect(944 + k * 1024, 29, 56, 7);
  }
  for (let y = 64; y < 128; y++) { const t = (y - 64) / 63; const l = Math.round(70 + 60 * Math.abs(Math.sin(t * 21)) * (0.4 + t * 0.6)); g.fillStyle = `rgb(${l},${l},${l + 5})`; g.fillRect(0, y, 2048, 1); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.wrapS = THREE.RepeatWrapping;
  wallTex.set(tire.id, t); return t;
}

function sidewallMaterial(tire, blur) {
  const m = new THREE.MeshStandardMaterial({ map: sidewallTexture(tire), transparent: true, depthWrite: false, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, envMapIntensity: 0.6 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uBlur = blur;
    sh.fragmentShader = 'uniform float uBlur;\n' + sh.fragmentShader.replace('#include <map_fragment>', /* glsl */`
      vec4 tx_ = texture2D(map, vMapUv); float hub_ = step(vMapUv.y, 0.5);
      float av_ = 0.34*smoothstep(0.52,0.62,vMapUv.y)*smoothstep(0.98,0.88,vMapUv.y);
      vec3 ac_ = texture2D(map, vec2(0.302, 0.75)).rgb;
      diffuseColor *= mix(vec4(mix(tx_.rgb, ac_, uBlur), mix(tx_.a, av_, uBlur)), vec4(tx_.rgb*0.8, uBlur*0.62), hub_);`);
  };
  m.customProgramCacheKey = () => 'tgp-sidewall';
  return m;
}

// 依輪胎實際剖面貼合一圈字；烘焙結果共用，因此每款車只算一次
function wheelOverlays(bake, stripeRe) {
  if (bake.overlays) return bake.overlays;
  const out = []; const v = new THREE.Vector3(), M = new THREE.Matrix4();
  bake.nodes.forEach((n, ni) => {
    if (!/_Spin/.test(n.name)) return;
    const inv = n.toRoot.clone().invert(), pts = [], stripe = []; let R = 0, rim = 0;
    for (const p of bake.parts) {
      const g = bake.groups[p.g]; if (g.node !== ni) continue;
      const mn = g.material.name, isTyre = /Tire/i.test(mn) && !/White|Red/i.test(mn), isStripe = stripeRe.test(mn);
      const P = g.geo.attributes.position;
      for (let i = p.v0; i < p.v0 + p.vn; i++) { const x = P.getX(i), r = Math.hypot(P.getY(i), P.getZ(i)); if (isTyre) { pts.push([r, x]); R = Math.max(R, r); } else if (isStripe) stripe.push(r); else rim = Math.max(rim, r); }
    }
    if (!pts.length) return;
    const outer = Math.sign(n.toRoot.elements[12]) || 1, xs = (r) => { // 該半徑處最外側的 x（線性內插）
      let a = null, b = null; for (const [q, x] of pts) { if (x * outer < 0.01) continue; if (q <= r && (!a || q > a[0] + 1e-4 || (Math.abs(q - a[0]) < 1e-4 && x * outer > a[1] * outer))) a = [q, x]; if (q >= r && (!b || q < b[0] - 1e-4 || (Math.abs(q - b[0]) < 1e-4 && x * outer > b[1] * outer))) b = [q, x]; }
      if (!a) a = b; if (!b) b = a; const t = b[0] > a[0] ? (r - a[0]) / (b[0] - a[0]) : 0; return a[1] + (b[1] - a[1]) * t;
    };
    const lo = Math.max(rim, Math.min(...pts.filter(([, x]) => x * outer > 0.01).map(([r]) => r))) + 0.006, hi = R * 0.955; let r0 = lo, r1 = hi;
    if (stripe.length) { const a = stripe.reduce((m, q) => Math.min(m, q), 9), b = stripe.reduce((m, q) => Math.max(m, q), 0); if (a - lo > hi - b) { r0 = lo; r1 = a - 0.004; } else { r0 = b + 0.004; r1 = hi; } }
    const mid = (r0 + r1) / 2, hgt = Math.min(r1 - r0, 0.062); r0 = mid - hgt / 2; r1 = mid + hgt / 2;
    const SEG = 48, pos = [], uv = [], nor = [], idx = [];
    const ring = (ra, rb, va, vb, xf, steps, rep) => {
      const base = pos.length / 3;
      for (let j = 0; j <= steps; j++) for (let i = 0; i <= SEG; i++) { const a = (i / SEG) * 6.2831853, r = ra + (rb - ra) * j / steps; pos.push(xf(r), Math.sin(a) * r, Math.cos(a) * r); nor.push(outer, 0, 0); uv.push(outer * a / 6.2831853 * rep, va + (vb - va) * j / steps); }
      for (let j = 0; j < steps; j++) for (let i = 0; i < SEG; i++) { const a = base + j * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1; if (outer > 0) idx.push(a, b, c, b, d, c); else idx.push(a, c, b, b, c, d); }
    };
    if (hgt > 0.020) ring(r0, r1, 0.52, 0.98, (r) => xs(r) + outer * 0.0022, 3, 1);
    let face = 0; for (const p of bake.parts) { const g = bake.groups[p.g]; if (g.node !== ni || /Tire/i.test(g.material.name)) continue; const P = g.geo.attributes.position; for (let i = p.v0; i < p.v0 + p.vn; i++) face = Math.max(face, P.getX(i) * outer); }
    if (rim > 0.05) ring(rim * 0.30, rim * 0.96, 0.02, 0.48, () => outer * (face * 0.55 + Math.abs(xs(lo)) * 0.45 + 0.004), 1, 1);
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); G.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); G.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); G.setIndex(idx);
    out.push({ node: ni, geo: G });
  });
  bake.overlays = out; return out;
}
export function addWheelOverlays(rig, bake, tire, stripeRe) {
  rig.wheelBlur = { value: 0 }; const m = sidewallMaterial(tire, rig.wheelBlur);
  for (const o of wheelOverlays(bake, stripeRe)) { const w = new THREE.Mesh(o.geo, m); w.name = 'SIDEWALL'; w.renderOrder = 1; rig.nodes[o.node].add(w); }
}

// ==================== 駕駛艙 ====================
const COL = (h) => new THREE.Color(h);
class Kit { // 把許多小零件合成一個帶頂點色的網格
  constructor() { this.list = []; }
  add(geo, color, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) {
    const g = geo.index ? geo.toNonIndexed() : geo, M = new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...(Array.isArray(s) ? s : [s, s, s])));
    g.applyMatrix4(M); this.list.push([g, COL(color)]); return this;
  }
  mesh(mat) {
    let n = 0; for (const [g] of this.list) n += g.attributes.position.count;
    const P = new Float32Array(n * 3), N = new Float32Array(n * 3), C = new Float32Array(n * 3); let o = 0;
    for (const [g, c] of this.list) { P.set(g.attributes.position.array, o * 3); N.set(g.attributes.normal.array, o * 3); for (let i = 0; i < g.attributes.position.count; i++) c.toArray(C, (o + i) * 3); o += g.attributes.position.count; g.dispose(); }
    const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.BufferAttribute(P, 3)); G.setAttribute('normal', new THREE.BufferAttribute(N, 3)); G.setAttribute('color', new THREE.BufferAttribute(C, 3));
    const m = new THREE.Mesh(G, mat); m.frustumCulled = false; m.receiveShadow = false; return m;
  }
}
// 把深度壓到最前面的一小段，駕駛艙不會和車身模型互相穿插
const near = (m, key) => { m.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n gl_Position.z = gl_Position.z*0.04 - gl_Position.w*0.96;'); }; m.customProgramCacheKey = () => `tgp-near-${key}`; return m; };
const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), cyl = (a, b, h, n = 14) => new THREE.CylinderGeometry(a, b, h, n), cap = (r, l) => new THREE.CapsuleGeometry(r, l, 5, 10), sph = (r) => new THREE.SphereGeometry(r, 16, 12);

const KIND = { tc26: 'modern', f2004: 'modern', neonx: 'modern', lotus79: 'classic', tyrrell_p34: 'classic', mclaren720s: 'gt', ferrari550: 'gt', ffzero1: 'gt' };

export class Cockpit {
  constructor(spec, livery) {
    this.kind = spec.kind || KIND[spec.id] || 'modern'; this.spec = spec; this.t = 0;
    const root = this.root = new THREE.Group(); root.position.set(...spec.cockpitCam); root.visible = false; root.name = 'COCKPIT';
    const matte = near(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.05, envMapIntensity: 0.6 }), 'm'), gloss = near(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.24, metalness: 0.35, envMapIntensity: 0.9 }), 'g');
    const paint = livery.color, glove = '#17191d', cuff = livery.badge || '#d8232a', suit = '#23262c', carbon = '#191b1f';
    // 螢幕
    const c = this.cv = document.createElement('canvas'); c.width = 512; c.height = 288; this.g = c.getContext('2d'); this.tex = new THREE.CanvasTexture(c); this.tex.colorSpace = THREE.SRGBColorSpace;
    const screen = near(new THREE.MeshBasicMaterial({ map: this.tex, toneMapped: false }), 's'); this.screenMat = screen;
    const wheel = this.wheel = new THREE.Group(), col = new THREE.Group(); col.position.set(0, this.kind === 'gt' ? -0.245 : -0.205, -0.47); col.rotation.x = this.kind === 'gt' ? -0.30 : -0.24; col.add(wheel); root.add(col);
    const K = new Kit(), Kg = new Kit();
    if (this.kind === 'modern') {
      const s = new THREE.Shape(); s.moveTo(-0.075, 0.060); s.quadraticCurveTo(0, 0.074, 0.075, 0.060); s.lineTo(0.122, 0.050); s.quadraticCurveTo(0.146, 0.030, 0.138, -0.030); s.quadraticCurveTo(0.130, -0.070, 0.100, -0.066); s.lineTo(0.082, -0.040); s.lineTo(0.052, -0.060); s.lineTo(-0.052, -0.060); s.lineTo(-0.082, -0.040); s.lineTo(-0.100, -0.066); s.quadraticCurveTo(-0.130, -0.070, -0.138, -0.030); s.quadraticCurveTo(-0.146, 0.030, -0.122, 0.050); s.closePath();
      K.add(new THREE.ExtrudeGeometry(s, { depth: 0.022, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.005, bevelSegments: 2, curveSegments: 10 }), carbon, [0, 0, -0.018]);
      for (const x of [-1, 1]) { K.add(cap(0.0165, 0.082), '#0e0f12', [x * 0.128, -0.006, 0.0], [0, 0, x * 0.10]); for (const [i, h] of [[0, '#f7c600'], [1, '#00704a'], [2, '#d8232a']]) Kg.add(cyl(0.0068, 0.0068, 0.010), h, [x * (0.090), 0.036 - i * 0.022, 0.014], [Math.PI / 2, 0, 0]); Kg.add(cyl(0.0105, 0.0115, 0.013, 18), '#3a3e46', [x * 0.040, -0.043, 0.014], [Math.PI / 2, 0, 0]); Kg.add(box(0.0022, 0.009, 0.003), '#f2f4ef', [x * 0.040, -0.040, 0.0215]); }
      const p = new THREE.Mesh(new THREE.PlaneGeometry(0.128, 0.072), screen); p.position.set(0, 0.013, 0.0125); p.frustumCulled = false; wheel.add(p);
      K.add(cyl(0.020, 0.028, 0.10), '#2a2d33', [0, 0, -0.07], [Math.PI / 2, 0, 0]);
    } else {
      const R = this.kind === 'gt' ? 0.150 : 0.132;
      K.add(new THREE.TorusGeometry(R, 0.0135, 12, 44), this.kind === 'gt' ? '#141518' : '#241a14'); for (const a of this.kind === 'gt' ? [Math.PI, 0, -Math.PI / 2] : [Math.PI * 0.96, Math.PI * 0.04, -Math.PI / 2]) Kg.add(box(R - 0.02, 0.020, 0.0055), this.kind === 'gt' ? '#26292f' : '#a9adb3', [Math.cos(a) * R * 0.52, Math.sin(a) * R * 0.52, -0.004], [0, 0, a]);
      Kg.add(cyl(0.032, 0.036, 0.014, 24), this.kind === 'gt' ? '#1b1d22' : '#c7cace', [0, 0, 0.002], [Math.PI / 2, 0, 0]); Kg.add(cyl(0.016, 0.016, 0.004, 24), cuff, [0, 0, 0.0105], [Math.PI / 2, 0, 0]); K.add(box(0.018, 0.015, 0.029), '#f7c600', [0, R, 0]); K.add(cyl(0.022, 0.030, 0.12), '#1a1c20', [0, 0, -0.07], [Math.PI / 2, 0, 0]);
    }
    // 手套握在 3 點與 9 點
    const gx = this.kind === 'modern' ? 0.128 : (this.kind === 'gt' ? 0.150 : 0.132); this.gripX = gx; this.arms = [];
    for (const x of [-1, 1]) {
      K.add(sph(0.030), glove, [x * (gx + 0.012), -0.004, 0.016], [0, 0, x * 0.1], [0.82, 1.35, 0.80]);
      for (let i = 0; i < 4; i++) K.add(cap(0.0088, 0.026), glove, [x * (gx - 0.010), 0.026 - i * 0.0185, -0.013], [0, x * 0.55, Math.PI / 2]);
      for (let i = 0; i < 4; i++) K.add(sph(0.0098), '#20232a', [x * (gx + 0.016), 0.027 - i * 0.0185, -0.004]);
      K.add(cap(0.0095, 0.030), glove, [x * (gx - 0.012), 0.024, 0.021], [0.3, 0, x * 1.05]); K.add(box(0.022, 0.012, 0.010), cuff, [x * (gx + 0.018), -0.022, 0.034], [0.3, 0, x * 0.2]);
      const a = new Kit(); a.add(cyl(0.028, 0.041, 1, 16), suit, [0, 0, 0]); a.add(cyl(0.0300, 0.0315, 0.10, 16), cuff, [0, 0.44, 0]); const arm = a.mesh(matte); root.add(arm); this.arms.push([x, arm]);
    }
    wheel.add(K.mesh(matte), Kg.mesh(gloss));
    // 座艙
    const B = new Kit(), Bg = new Kit();
    if (this.kind === 'gt') {
      B.add(box(1.30, 0.11, 0.30), '#24262c', [0, -0.330, -0.66], [0.16, 0, 0]); B.add(box(1.30, 0.03, 0.26), '#2b2e34', [0, -0.272, -0.69], [0.20, 0, 0]); Bg.add(box(1.28, 0.006, 0.012), cuff, [0, -0.288, -0.545], [0.2, 0, 0]);
      B.add(box(0.215, 0.105, 0.030), '#0e0f12', [0, -0.215, -0.600], [-0.20, 0, 0]); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.195, 0.090), screen); p.position.set(0, -0.212, -0.583); p.rotation.x = -0.20; p.frustumCulled = false; root.add(p);
      for (const x of [-1, 1]) { B.add(box(0.040, 1.05, 0.050), '#202227', [x * 0.60, 0.10, -0.66], [-0.52, 0, x * 0.20]); B.add(box(0.05, 0.18, 0.60), '#17181c', [x * 0.66, -0.36, -0.40]); Bg.add(cyl(0.030, 0.030, 0.01, 20), '#2c3037', [x * 0.34, -0.262, -0.565], [1.1, 0, 0]); }
      B.add(box(1.24, 0.05, 0.10), '#131417', [0, 0.355, -0.50], [0.3, 0, 0]); B.add(box(0.150, 0.045, 0.014), '#0c0d10', [0, 0.292, -0.56]);
    } else {
      const rim = new THREE.TorusGeometry(0.345, 0.030, 10, 40, Math.PI); // 座艙邊緣
      B.add(rim, paint, [0, -0.285, -0.18], [-Math.PI / 2, 0, 0], [1, 1.45, 1]); B.add(new THREE.TorusGeometry(0.305, 0.022, 10, 40, Math.PI), '#1b1c20', [0, -0.292, -0.16], [-Math.PI / 2, 0, 0], [1, 1.40, 1]);
      B.add(box(0.50, 0.03, 0.12), carbon, [0, -0.330, -0.60], [0.2, 0, 0]);
      for (const x of [-1, 1]) { B.add(box(0.05, 0.10, 0.36), '#26282d', [x * 0.315, -0.30, 0.02]); if (this.kind === 'modern') { Bg.add(cyl(0.006, 0.006, 0.17), carbon, [x * 0.405, -0.215, -0.40], [0, 0, x * -0.7]); Bg.add(box(0.125, 0.048, 0.035), paint, [x * 0.480, -0.150, -0.41], [0, x * 0.2, 0]); Bg.add(box(0.110, 0.036, 0.004), '#8fa0b0', [x * 0.478, -0.150, -0.390], [0, x * 0.2, 0]); } }
      if (this.kind === 'classic') { // 圓形指針儀表
        B.add(box(0.235, 0.115, 0.020), '#202226', [0, -0.142, -0.595], [-0.2, 0, 0]); const p = new THREE.Mesh(new THREE.PlaneGeometry(0.205, 0.105), screen); p.position.set(0, -0.139, -0.582); p.rotation.x = -0.2; p.frustumCulled = false; root.add(p);
        B.add(new THREE.TorusGeometry(0.30, 0.006, 6, 40, Math.PI), '#3a4048', [0, -0.190, -0.45], [-0.75, 0, 0], [1, 0.42, 1]);
      }
      if (this.spec.id === 'tc26') { // Halo
        const h = new THREE.TorusGeometry(0.375, 0.021, 10, 44, Math.PI); B.add(h, '#141518', [0, 0.195, -0.10], [-Math.PI / 2 + 0.10, 0, 0], [1, 1.40, 1]);
        const pm = near(new THREE.MeshStandardMaterial({ color: 0x141518, roughness: 0.5, transparent: true, opacity: 0.34 }), 'h'), pl = new THREE.Mesh(cyl(0.010, 0.013, 0.40), pm); pl.position.set(0, -0.005, -0.625); pl.rotation.x = 0.06; pl.frustumCulled = false; root.add(pl);
      }
    }
    root.add(B.mesh(matte)); if (Bg.list.length) root.add(Bg.mesh(gloss));
    root.traverse((o) => { o.castShadow = false; });
    this.va = new THREE.Vector3(); this.vb = new THREE.Vector3(); this.up = new THREE.Vector3(0, 1, 0);
    this.draw({ kmh: 0, gear: 1, rpm: 0.2, maxRpm: spec.maxRpm, delta: null, ers: 100, tyre: 100, pos: 1, lap: 1, laps: 1 });
  }

  update(dt, steer, data) {
    const ang = steer * (this.kind === 'modern' ? 1.55 : 1.85); this.wheel.rotation.z = ang; this.wheel.updateWorldMatrix(true, false);
    for (const [x, arm] of this.arms) { // 前臂：手腕跟著方向盤，手肘固定
      const a = this.va.set(x * (this.gripX + 0.018), -0.026, 0.028).applyMatrix4(this.wheel.matrixWorld); this.root.worldToLocal(a);
      const b = this.vb.set(x * 0.285, -0.52, 0.02), L = a.distanceTo(b); arm.position.addVectors(a, b).multiplyScalar(0.5); arm.scale.set(1, L, 1); arm.quaternion.setFromUnitVectors(this.up, a.sub(b).normalize());
    }
    this.t -= dt; if (this.t <= 0 && data) { this.t = 0.075; this.draw(data); }
  }

  draw(d) {
    const g = this.g, W = 512, H = 288; g.fillStyle = '#05070a'; g.fillRect(0, 0, W, H); g.textBaseline = 'alphabetic';
    const F = (px, w = 800) => `${w} ${px}px Overpass, "Arial Narrow", Arial, sans-serif`;
    if (this.kind === 'classic') {
      const dial = (x, r, frac, lab, val, red) => {
        g.fillStyle = '#0c0e11'; g.beginPath(); g.arc(x, 144, r, 0, 7); g.fill(); g.strokeStyle = '#8b9097'; g.lineWidth = 5; g.stroke();
        for (let i = 0; i <= 10; i++) { const a = 2.36 + i * 0.471; g.strokeStyle = i / 10 >= red ? '#e23b34' : '#eef0ea'; g.lineWidth = i % 5 ? 3 : 6; g.beginPath(); g.moveTo(x + Math.cos(a) * r * 0.80, 144 + Math.sin(a) * r * 0.80); g.lineTo(x + Math.cos(a) * r * 0.93, 144 + Math.sin(a) * r * 0.93); g.stroke(); }
        const a = 2.36 + Math.min(1.03, frac) * 4.71; g.strokeStyle = '#ffd21c'; g.lineWidth = 6; g.beginPath(); g.moveTo(x - Math.cos(a) * r * 0.16, 144 - Math.sin(a) * r * 0.16); g.lineTo(x + Math.cos(a) * r * 0.78, 144 + Math.sin(a) * r * 0.78); g.stroke(); g.fillStyle = '#d8dbd6'; g.beginPath(); g.arc(x, 144, 9, 0, 7); g.fill();
        g.textAlign = 'center'; g.fillStyle = '#eef0ea'; g.font = F(38); g.fillText(val, x, 144 + r * 0.62); g.font = F(17, 700); g.fillStyle = '#9ba1a8'; g.fillText(lab, x, 144 + r * 0.34 - 60 + 24);
      };
      dial(148, 132, d.rpm, 'x1000 rpm', (d.rpm * d.maxRpm / 1000).toFixed(1), 0.9); dial(400, 98, d.kmh / 340, 'km/h', Math.round(d.kmh), 2);
      g.fillStyle = '#ffd21c'; g.font = F(46, 900); g.fillText(d.gear === 0 ? 'R' : d.gear, 274, 270); this.tex.needsUpdate = true; return;
    }
    const lit = Math.round(d.rpm * 15); for (let i = 0; i < 15; i++) { g.fillStyle = i < lit ? (i < 5 ? '#19c37d' : i < 10 ? '#ff3a30' : '#4aa3ff') : '#1c2229'; g.beginPath(); g.arc(26 + i * 32.8, 26, 12, 0, 7); g.fill(); }
    g.textAlign = 'center'; g.fillStyle = d.rpm > 0.96 ? '#ff3a30' : '#ffffff'; g.font = F(168, 900); g.fillText(d.gear === 0 ? 'R' : d.gear, 256, 196);
    g.font = F(66); g.fillStyle = '#ffffff'; g.fillText(Math.round(d.kmh), 92, 122); g.font = F(20, 700); g.fillStyle = '#8b96a3'; g.fillText('km/h', 92, 148);
    g.font = F(48); if (d.delta === null || d.delta === undefined) { g.fillStyle = '#8b96a3'; g.fillText(`P${d.pos}`, 420, 118); } else { g.fillStyle = d.delta <= 0 ? '#2fe08f' : '#ff5a50'; g.fillText(`${d.delta <= 0 ? '−' : '+'}${Math.abs(d.delta).toFixed(2)}`, 420, 118); }
    g.font = F(20, 700); g.fillStyle = '#8b96a3'; g.fillText(`LAP ${d.lap}/${d.laps}`, 420, 148);
    const bar = (x, w, f, c, l) => { g.fillStyle = '#1c2229'; g.fillRect(x, 232, w, 20); g.fillStyle = c; g.fillRect(x, 232, w * Math.max(0, Math.min(1, f)), 20); g.textAlign = 'left'; g.fillStyle = '#c6ced6'; g.font = F(20, 700); g.fillText(l, x, 276); };
    bar(20, 220, d.ers / 100, '#4aa3ff', `ERS ${Math.round(d.ers)}`); bar(272, 220, d.tyre / 100, d.tyre < 32 ? '#ff3a30' : (d.tyre < 60 ? '#f7c600' : '#19c37d'), `TYRE ${Math.round(d.tyre)}`);
    this.tex.needsUpdate = true;
  }

  dispose() { this.root.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); this.tex.dispose(); if (this.root.parent) this.root.parent.remove(this.root); }
}

// ==================== ERS 尾焰 ====================
export function makeBoost(points) {
  const pos = [], uv = [], idx = [], R = 10; let b = 0;
  for (const [x, y, z] of points) for (const rot of [0, Math.PI / 2]) { // 十字交叉面片
    for (let i = 0; i <= R; i++) { const t = i / R, w = 0.13 * (1 - 0.35 * t); pos.push(x - Math.cos(rot) * w, y - Math.sin(rot) * w, z + t, x + Math.cos(rot) * w, y + Math.sin(rot) * w, z + t); uv.push(0, t, 1, t); if (i < R) { const a = b + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } b += (R + 1) * 2;
  }
  const cx = points.reduce((s, q) => s + q[0], 0) / points.length, z0 = points[0][2]; pos.push(cx - 1.7, 0.05, z0 - 0.5, cx + 1.7, 0.05, z0 - 0.5, cx - 1.7, 0.05, z0 + 1.6, cx + 1.7, 0.05, z0 + 1.6); uv.push(2, 0, 3, 0, 2, 1, 3, 1); idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); // 地面反光
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uP: { value: 0 }, uTime: U.uTime, uNoise: U.uNoise, uZ: { value: z0 } },
    vertexShader: 'varying vec2 vU; uniform float uP,uZ; void main(){ vU = uv; vec3 p = position; float t = max(0.0,p.z-uZ); if (uv.x < 1.5) p.z = uZ + t*(0.4+1.0*uP); gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
    fragmentShader: `varying vec2 vU; uniform float uP,uTime; uniform sampler2D uNoise;
      void main(){ vec3 c; if (vU.x > 1.5) { vec2 q = vec2(vU.x-2.5, vU.y-0.42)*2.0; c = vec3(0.10,0.34,1.0)*1.5*smoothstep(1.0,0.0,length(q*vec2(1.0,1.05))); }
        else { float x = abs(vU.x-0.5)*2.0, t = vU.y, n = texture2D(uNoise, vec2(vU.x*0.25, t*0.35-uTime*2.6)).r; float w = mix(0.95,0.18,pow(t,0.7))*(0.75+0.5*n), core = smoothstep(w*0.42,0.0,x)*(1.0-smoothstep(0.30,0.85,t)), body = smoothstep(w,0.0,x)*(1.0-smoothstep(0.55,1.0,t+(n-0.5)*0.4)), dia = 0.75+0.35*sin(t*26.0-uTime*20.0); c = vec3(0.06,0.28,1.0)*2.4*body*dia + vec3(1.0,1.6,2.4)*1.3*core; }
        gl_FragColor = vec4(c*uP,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
  const o = new THREE.Mesh(g, m); o.visible = false; o.renderOrder = 7; o.frustumCulled = false; return o;
}
