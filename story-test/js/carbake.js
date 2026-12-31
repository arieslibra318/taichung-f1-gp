// TAICHUNG GP — 車輛烘焙：把一台車 60～200 個零件依「會動的節點 × 材質」合併，減少繪製次數。
// 每個原零件在合併網格裡的頂點與索引範圍都留著，凹陷、脫落照樣做得到。
import * as THREE from '../../vendor/three.module.js';

const DYNAMIC = /_Spin$|_Steer$|^EMPTY_DRS_Hinge|^EMPTY_Door/; // 名稱要完整相符：SpineGlow（背脊燈條）不是輪子
const DETACH = /FW_|FWing|FrontSplitter|HammerNose|NoseFence|Mirror(?!less)|AeroWinglets/i;
const NO_DENT = /Wheel|Tire|Brake|Caliper|Seat|Steering|Helmet|Visor|Interior|Engine|Coil|Cockpit|Suspension/i;

export function bakeTemplate(scene) {
  scene.updateWorldMatrix(true, true);
  const inv = new THREE.Matrix4().copy(scene.matrixWorld).invert();
  const nodes = [], nodeOf = new Map(), groups = [], byKey = new Map(), parts = [];
  // 1. 會動的節點（輪軸、轉向、尾翼、車門），保留父子關係
  scene.traverse((o) => {
    if (o === scene || o.isMesh || !DYNAMIC.test(o.name)) return;
    let p = o.parent; while (p && p !== scene && !nodeOf.has(p)) p = p.parent;
    const parent = nodeOf.has(p) ? nodeOf.get(p) : -1;
    const toRoot = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    const local = parent < 0 ? toRoot.clone() : new THREE.Matrix4().copy(nodes[parent].toRoot).invert().multiply(toRoot);
    nodeOf.set(o, nodes.length); nodes.push({ name: o.name, parent, toRoot, local });
  });
  // 2. 分組
  scene.traverse((o) => {
    if (!o.isMesh) return;
    let p = o.parent; while (p && p !== scene && !nodeOf.has(p)) p = p.parent;
    const node = nodeOf.has(p) ? nodeOf.get(p) : -1, mat = Array.isArray(o.material) ? o.material[0] : o.material;
    const key = `${node}|${mat.name}`;
    let g = byKey.get(key); if (!g) { g = { node, material: mat, src: [] }; byKey.set(key, g); groups.push(g); }
    g.src.push(o);
  });
  // 3. 合併幾何
  const M = new THREE.Matrix4(), N3 = new THREE.Matrix3(), v = new THREE.Vector3();
  groups.forEach((g, gi) => {
    let nv = 0, ni = 0;
    for (const o of g.src) { nv += o.geometry.attributes.position.count; ni += o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = nv > 65535 ? new Uint32Array(ni) : new Uint16Array(ni);
    let vo = 0, io = 0;
    const invNode = g.node < 0 ? inv : new THREE.Matrix4().copy(nodes[g.node].toRoot).invert().multiply(inv);
    for (const o of g.src) {
      const G = o.geometry, P = G.attributes.position, Q = G.attributes.normal, U = G.attributes.uv, n = P.count;
      M.multiplyMatrices(invNode, o.matrixWorld); N3.getNormalMatrix(M); const flip = M.determinant() < 0;
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, (vo + i) * 3);
        v.fromBufferAttribute(Q, i).applyMatrix3(N3).normalize().toArray(nor, (vo + i) * 3);
        if (U) { uv[(vo + i) * 2] = U.getX(i); uv[(vo + i) * 2 + 1] = U.getY(i); }
      }
      const c = G.index ? G.index.count : n;
      for (let i = 0; i < c; i += 3) {
        const a = G.index ? G.index.getX(i) : i, b = G.index ? G.index.getX(i + 1) : i + 1, d = G.index ? G.index.getX(i + 2) : i + 2;
        idx[io + i] = vo + a; idx[io + i + 1] = vo + (flip ? d : b); idx[io + i + 2] = vo + (flip ? b : d);
      }
      if (!G.boundingSphere) G.computeBoundingSphere();
      const W = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), wheel = g.node >= 0 && !/DRS/.test(nodes[g.node].name);
      parts.push({ name: o.name, g: gi, v0: vo, vn: n, i0: io, in: c, geo: G, W, S: G.boundingSphere.clone().applyMatrix4(W), dent: !wheel && !NO_DENT.test(o.name), loose: !wheel && DETACH.test(o.name) });
      vo += n; io += c;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    geo.setIndex(new THREE.BufferAttribute(idx, 1)); geo.computeBoundingSphere(); geo.computeBoundingBox();
    g.geo = geo; delete g.src;
  });
  return { nodes, groups, parts, far: new Map() };
}

// 遠景用：整台車一個網格，材質顏色寫進頂點色；同一份幾何也拿來投影
export function farGeometry(bake, key, colorOf) {
  if (bake.far.has(key)) return bake.far.get(key);
  let nv = 0, ni = 0; const use = [];
  bake.groups.forEach((g) => { const c = colorOf(g.material); if (!c) return; use.push([g, c]); nv += g.geo.attributes.position.count; ni += g.geo.index.count; });
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), idx = new Uint32Array(ni), v = new THREE.Vector3(), N3 = new THREE.Matrix3(); let vo = 0, io = 0;
  for (const [g, c] of use) {
    const P = g.geo.attributes.position, Q = g.geo.attributes.normal, I = g.geo.index, M = g.node < 0 ? null : bake.nodes[g.node].toRoot; if (M) N3.getNormalMatrix(M);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i); if (M) v.applyMatrix4(M); v.toArray(pos, (vo + i) * 3);
      v.fromBufferAttribute(Q, i); if (M) v.applyMatrix3(N3).normalize(); v.toArray(nor, (vo + i) * 3);
      c.toArray(col, (vo + i) * 3);
    }
    for (let i = 0; i < I.count; i++) idx[io + i] = I.getX(i) + vo;
    vo += P.count; io += I.count;
  }
  const mk = () => { const G = new THREE.BufferGeometry(); G.setAttribute('position', A); G.setAttribute('normal', B); G.setAttribute('color', C); G.setIndex(X); G.computeBoundingSphere(); return G; };
  const A = new THREE.BufferAttribute(pos, 3), B = new THREE.BufferAttribute(nor, 3), C = new THREE.BufferAttribute(col, 3), X = new THREE.BufferAttribute(idx, 1);
  const out = { lod: mk(), shadow: mk() };
  out.shadow.setDrawRange(0, 0); // 主畫面不畫，只在陰影階段打開
  bake.far.set(key, out);
  return out;
}

const farMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, envMapIntensity: 1.1 });

// 依烘焙結果組出一台車；makeMat(原材質) 回傳升級後的材質（同名只做一次）
export function assemble(bake, makeMat, { shadow = true, far = null, receive = true } = {}) {
  const root = new THREE.Group(), detail = new THREE.Group(), nodes = [], mats = new Map(), groups = [];
  root.name = 'CAR'; detail.name = 'DETAIL'; root.add(detail);
  bake.nodes.forEach((n) => {
    const o = new THREE.Group(); o.name = n.name; n.local.decompose(o.position, o.quaternion, o.scale);
    (n.parent < 0 ? detail : nodes[n.parent]).add(o); nodes.push(o);
  });
  for (const g of bake.groups) {
    if (!mats.has(g.material.name)) mats.set(g.material.name, makeMat(g.material));
    const m = new THREE.Mesh(g.geo, mats.get(g.material.name)); m.name = g.material.name; m.receiveShadow = receive;
    (g.node < 0 ? detail : nodes[g.node]).add(m); groups.push(m);
  }
  let lod = null, caster = null;
  if (far) {
    lod = new THREE.Mesh(far.lod, farMat); lod.castShadow = true; lod.visible = false; root.add(lod);
    if (shadow) {
      caster = new THREE.Mesh(far.shadow, farMat); caster.castShadow = true; root.add(caster);
      caster.onBeforeShadow = () => far.shadow.setDrawRange(0, Infinity);
      caster.onAfterShadow = () => far.shadow.setDrawRange(0, 0);
    }
  }
  return { root, detail, nodes, groups, mats, lod, caster, bake };
}

// 車體損傷：對合併網格的某個範圍做寫入時複製
export class CarBody {
  constructor(rig) {
    this.rig = rig; this.own = new Map(); this.lost = new Set();
    this.parts = rig.bake ? rig.bake.parts : [];
    this.nodeInv = rig.bake ? rig.bake.nodes.map((n) => n.toRoot.clone().invert()) : [];
  }

  _own(gi) {
    if (!this.own.has(gi)) { const m = this.rig.groups[gi], g = m.geometry.clone(); m.geometry = g; this.own.set(gi, g); }
    return this.own.get(gi);
  }

  // p：接觸點（車身座標），d：推擠方向（車身座標），amt：凹陷深度（公尺）
  dent(p, d, amt, radius) {
    const v = new THREE.Vector3(), q = new THREE.Vector3(), o = new THREE.Vector3(), B = this.rig.bake; if (!B) return;
    this.parts.forEach((k, pi) => {
      if (!k.dent || this.lost.has(pi) || k.S.center.distanceTo(p) > k.S.radius + radius) return;
      const node = B.groups[k.g].node, T = node < 0 ? null : B.nodes[node].toRoot, I = node < 0 ? null : this.nodeInv[node];
      const base = B.groups[k.g].geo.attributes.position; let src = this.rig.groups[k.g].geometry.attributes.position, touched = false;
      for (let i = k.v0; i < k.v0 + k.vn; i++) {
        v.fromBufferAttribute(src, i); if (T) v.applyMatrix4(T);
        const dist = Math.hypot(v.x - p.x, (v.y - p.y) * 0.7, v.z - p.z); if (dist > radius) continue;
        const w = (1 - (dist / radius) ** 2) ** 2, crumple = 0.72 + 0.56 * Math.abs(Math.sin(v.x * 17.3 + v.z * 23.1 + v.y * 31.7));
        v.addScaledVector(d, amt * w * crumple); v.y -= amt * w * 0.16;
        q.fromBufferAttribute(base, i); if (T) q.applyMatrix4(T); o.subVectors(v, q); if (o.length() > 0.42) v.copy(q).addScaledVector(o.normalize(), 0.42);
        if (!touched) { touched = true; src = this._own(k.g).attributes.position; }
        if (I) v.applyMatrix4(I); src.setXYZ(i, v.x, v.y, v.z);
      }
      if (touched) { src.needsUpdate = true; this._normals(this._own(k.g), k); }
    });
  }

  // 只重算這個零件的法線
  _normals(g, k) {
    const P = g.attributes.position.array, N = g.attributes.normal.array, I = g.index.array;
    N.fill(0, k.v0 * 3, (k.v0 + k.vn) * 3);
    for (let i = k.i0; i < k.i0 + k.in; i += 3) {
      const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      for (const j of [a, b, c]) { N[j] += x; N[j + 1] += y; N[j + 2] += z; }
    }
    for (let i = k.v0 * 3; i < (k.v0 + k.vn) * 3; i += 3) { const l = Math.hypot(N[i], N[i + 1], N[i + 2]) || 1; N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    g.attributes.normal.needsUpdate = true;
  }

  // 取出靠近撞擊點、可脫落的零件：把它的三角形收成一點，再另外生成一個掉落的零件
  tear(p, radius, max = 3) {
    const out = [];
    this.parts.forEach((k, pi) => {
      if (!k.loose || this.lost.has(pi) || out.length >= max || k.S.center.distanceTo(p) >= k.S.radius + radius) return;
      const g = this._own(k.g); g.index.array.fill(k.v0, k.i0, k.i0 + k.in); g.index.needsUpdate = true; this.lost.add(pi);
      this.rig.root.updateWorldMatrix(true, false);
      out.push({ mesh: { geometry: k.geo, material: this.rig.groups[k.g].material }, world: new THREE.Matrix4().multiplyMatrices(this.rig.root.matrixWorld, k.W), center: k.S.center.clone() });
    });
    return out;
  }

  repair() {
    for (const [gi, g] of this.own) { this.rig.groups[gi].geometry = this.rig.bake.groups[gi].geo; g.dispose(); }
    this.own.clear(); this.lost.clear();
  }
  dispose() { this.repair(); }
}
