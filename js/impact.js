// TAICHUNG GP — 碰撞模組
// 單位一律 m、kg、s。車身是 2D 剛體（前進、側滑、自轉），再疊一組懸吊彈簧做俯仰、側傾、彈跳。
import * as THREE from '../vendor/three.module.js';

// 材質值採 SimReady 的欄位（staticFriction / dynamicFriction / restitution），數值為模擬起始值，非量測
export const SURFACES = {
  concrete:  { zh: '混凝土護牆', dynamicFriction: 0.36, restitution: 0.16, crush: 0.35, spark: 1.0, dust: [0.74, 0.72, 0.68] },
  tyre_wall: { zh: '輪胎牆',     dynamicFriction: 0.62, restitution: 0.06, crush: 0.10, spark: 0.0, dust: [0.20, 0.20, 0.20] },
  car:       { zh: '車對車',     dynamicFriction: 0.32, restitution: 0.14, crush: 0.45, spark: 0.9, dust: [0.30, 0.30, 0.32] },
};
// 後備質量；正式數值來自 models/asset_manifest.json（由 3D 資產管理 skill 產生）
const MASS = { tc26: 768, ffzero1: 1050, mclaren720s: 1360, f2004: 605, neonx: 760, lotus79: 620, tyrrell_p34: 660, ferrari550: 1180 };
export async function loadMasses(url = './models/asset_manifest.json') {
  try {
    const m = await (await fetch(url)).json();
    for (const a of Object.values(m.assets)) if (a.game_id && a.mass_kg > 0) MASS[a.game_id] = a.mass_kg;
  } catch (_) { /* 讀不到就用後備值 */ }
}
export const HALF_W = 1.02, HALF_L = 2.34;

const wrapPi = (a) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a; };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function initBody(r) {
  r.mass = MASS[r.spec.id] || 800;
  r.inertia = r.mass * ((2 * HALF_L) ** 2 + (2 * HALF_W) ** 2) / 12 * 1.15;
  resetBody(r);
}
export function resetBody(r) {
  r.yawVel = 0;        // 撞擊造成的自轉（rad/s），和方向盤轉向分開
  r.loose = 0;         // 失去抓地的程度 0..1
  r.steerPull = 0;     // 懸吊歪掉後的偏向
  r.frontDamage = 0; r.stuckT = 0; r.wallContact = 0;
  r.sus = { h: 0, vh: 0, p: 0, vp: 0, r: 0, vr: 0 };
}

const vel = (r) => { // 世界速度 (x, z)
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw);
  return [-s * r.speed + c * r.lateralSlip, -c * r.speed - s * r.lateralSlip];
};
const setVel = (r, vx, vz) => {
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw);
  r.speed = -s * vx - c * vz; r.lateralSlip = clamp(c * vx - s * vz, -80, 80);
};
// 在世界座標施加衝量；(ox, oz) 是接觸點相對車心
function impulse(r, jx, jz, ox, oz) {
  const [vx, vz] = vel(r), dvx = jx / r.mass, dvz = jz / r.mass;
  setVel(r, vx + dvx, vz + dvz);
  r.yawVel = clamp(r.yawVel + (oz * jx - ox * jz) / r.inertia, -5.5, 5.5);
  const s = Math.sin(r.yaw), c = Math.cos(r.yaw), f = -s * dvx - c * dvz, l = c * dvx - s * dvz, S = r.sus;
  // 接觸點在重心下方：正撞點頭、側撞側傾，並有一點彈跳
  S.vp = clamp(S.vp + f * 0.115, -2.6, 2.6); S.vr = clamp(S.vr + l * 0.125, -2.8, 2.8); S.vh = clamp(S.vh + Math.hypot(dvx, dvz) * 0.075, 0, 1.9);
  return Math.hypot(dvx, dvz);
}
const pointVel = (r, ox, oz) => { const [vx, vz] = vel(r); return [vx + r.yawVel * oz, vz - r.yawVel * ox]; };

// 每步更新：自轉衰減、輪胎回正、懸吊
export function stepBody(r, dt) {
  const v = Math.abs(r.speed), grip = 1 - 0.80 * r.loose;
  // 自轉只改車頭朝向，行進方向靠慣性維持；抓地力回來才會把側滑拉掉
  if (Math.abs(r.yawVel) > 0.002) { const [vx, vz] = vel(r); r.yaw += r.yawVel * dt; setVel(r, vx, vz); }
  r.yawVel *= Math.exp(-dt * (1.7 + 4.2 * grip));
  // 側滑時輪胎拉回車頭方向（像真車甩尾後的回正力矩）
  if (Math.abs(r.lateralSlip) > 1.2 && v > 4) r.yawVel += clamp(-Math.atan2(r.lateralSlip, v), -0.7, 0.7) * (1.4 + 2.6 * grip) * dt;
  // 橫著滑行會磨掉速度
  if (Math.abs(r.lateralSlip) > 3) { const k = Math.min(v, Math.abs(r.lateralSlip) * 0.55 * dt); r.speed -= Math.sign(r.speed) * k; }
  r.loose = Math.max(0, r.loose - dt * (r.loose > 0.5 ? 0.75 : 1.15));
  const S = r.sus, n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
  for (let i = 0; i < n; i++) {
    S.vp += (-190 * S.p - 11 * S.vp) * h; S.p = clamp(S.p + S.vp * h, -0.13, 0.13);
    S.vr += (-170 * S.r - 10 * S.vr) * h; S.r = clamp(S.r + S.vr * h, -0.17, 0.17);
    if (S.h > 0.0001 || S.vh > 0) { S.vh -= 9.81 * h; S.h += S.vh * h; if (S.h < 0) { S.h = 0; S.vh = S.vh < -0.5 ? -S.vh * 0.28 : 0; } }
  }
}

const CORNERS = [[-1, 1], [1, 1], [-1, -1], [1, -1]]; // [右, 前]
// 護牆：用四個車角找接觸點，斜撞會自然把車頭推開、尾巴甩向牆面
export function collideWall(r, track, proj, dt) {
  const f = proj.frame, s = Math.sin(r.yaw), c = Math.cos(r.yaw), rx = f.right.x, rz = f.right.z;
  let out = null;
  for (const side of [-1, 1]) {
    const face = track.barrierFace(proj.u, side, r.lateral);
    let w = 0, ox = 0, oz = 0, deep = 0;
    for (const [a, b] of CORNERS) {
      const px = c * HALF_W * a - s * HALF_L * b, pz = -s * HALF_W * a - c * HALF_L * b;
      const pen = side * (proj.lateral + px * rx + pz * rz - face.lat);
      if (pen > 0) { w += pen; ox += px * pen; oz += pz * pen; deep = Math.max(deep, pen); }
    }
    if (!w) continue;
    ox /= w; oz /= w;
    const nx = -side * rx, nz = -side * rz, surf = SURFACES[face.material];
    r.pos.x += nx * deep; r.pos.z += nz * deep; proj.lateral -= side * deep;
    const [vx, vz] = pointVel(r, ox, oz), vn = vx * nx + vz * nz;
    r.wallContact = 0.12;
    if (vn >= 0) continue;
    const tx = -nz, tz = nx, vt = vx * tx + vz * tz, rn = oz * nx - ox * nz, rt = oz * tx - ox * tz;
    const e = -vn < 2.0 ? 0 : surf.restitution;
    let jn = -(1 + e) * vn / (1 / r.mass + rn * rn / r.inertia);
    const jt = clamp(-vt / (1 / r.mass + rt * rt / r.inertia), -surf.dynamicFriction * jn, surf.dynamicFriction * jn);
    const dv = impulse(r, nx * jn + tx * jt, nz * jn + tz * jt, ox, oz);
    if (!out || dv > out.dv) out = { dv, vn: -vn, vt: Math.abs(vt), nx, nz, ox, oz, side, material: face.material };
  }
  r.wallContact = Math.max(0, r.wallContact - dt);
  return out;
}

// 車對車：SAT 找法線，取互相侵入的車角當接觸點，再做帶摩擦的衝量
export function collideCars(a, b) {
  const dx = b.pos.x - a.pos.x, dz = b.pos.z - a.pos.z;
  if (dx * dx + dz * dz > 27 || Math.abs((a.pos.y || 0) - (b.pos.y || 0)) > 1.6) return null;
  const ax = (r) => { const s = Math.sin(r.yaw), c = Math.cos(r.yaw); return [[c, -s], [-s, -c]]; };
  const A = ax(a), B = ax(b); let min = Infinity, nx = 0, nz = 0;
  for (const [ux, uz] of [...A, ...B]) {
    const ext = (M) => Math.abs(M[0][0] * ux + M[0][1] * uz) * HALF_W + Math.abs(M[1][0] * ux + M[1][1] * uz) * HALF_L;
    const d = dx * ux + dz * uz, o = ext(A) + ext(B) - Math.abs(d);
    if (o <= 0) return null;
    if (o < min) { min = o; const k = d >= 0 ? 1 : -1; nx = ux * k; nz = uz * k; }
  }
  let px = 0, pz = 0, n = 0;
  const inside = (P, M, x, z) => Math.abs((x - P.pos.x) * M[0][0] + (z - P.pos.z) * M[0][1]) <= HALF_W + 0.04 && Math.abs((x - P.pos.x) * M[1][0] + (z - P.pos.z) * M[1][1]) <= HALF_L + 0.04;
  for (const [P, M, Q, O] of [[a, A, b, B], [b, B, a, A]]) for (const [u, v] of CORNERS) {
    const x = P.pos.x + M[0][0] * HALF_W * u + M[1][0] * HALF_L * v, z = P.pos.z + M[0][1] * HALF_W * u + M[1][1] * HALF_L * v;
    if (inside(Q, O, x, z)) { px += x; pz += z; n++; }
  }
  if (n) { px /= n; pz /= n; } else { px = (a.pos.x + b.pos.x) / 2; pz = (a.pos.z + b.pos.z) / 2; }
  const ma = b.mass / (a.mass + b.mass), sep = min + 0.004;
  a.pos.x -= nx * sep * ma; a.pos.z -= nz * sep * ma; b.pos.x += nx * sep * (1 - ma); b.pos.z += nz * sep * (1 - ma);
  const oa = [px - a.pos.x, pz - a.pos.z], ob = [px - b.pos.x, pz - b.pos.z];
  const va = pointVel(a, ...oa), vb = pointVel(b, ...ob), rvx = va[0] - vb[0], rvz = va[1] - vb[1], vn = rvx * nx + rvz * nz;
  const info = { px, pz, nx, nz, oa, ob, vn: Math.max(0, vn), dva: 0, dvb: 0, vt: 0 };
  if (vn <= 0) return info;
  const tx = -nz, tz = nx, vt = rvx * tx + rvz * tz, S = SURFACES.car, e = vn < 2 ? 0 : S.restitution;
  const cr = (o, x, z) => o[1] * x - o[0] * z, im = 1 / a.mass + 1 / b.mass;
  const jn = (1 + e) * vn / (im + cr(oa, nx, nz) ** 2 / a.inertia + cr(ob, nx, nz) ** 2 / b.inertia);
  const jt = clamp(vt / (im + cr(oa, tx, tz) ** 2 / a.inertia + cr(ob, tx, tz) ** 2 / b.inertia), -S.dynamicFriction * jn, S.dynamicFriction * jn);
  const jx = nx * jn + tx * jt, jz = nz * jn + tz * jt;
  info.dva = impulse(a, -jx, -jz, ...oa); info.dvb = impulse(b, jx, jz, ...ob); info.vt = Math.abs(vt);
  return info;
}

// 卡牆或逆向時溫和扶正，AI 與玩家都適用，避免撞完就結束比賽
export function recover(r, frame, wantsGo, dt) {
  const err = wrapPi(Math.atan2(-frame.tan.x, -frame.tan.z) - r.yaw);
  const bad = Math.abs(r.speed) < 6 && Math.abs(err) > 0.55 && wantsGo;
  r.stuckT = bad ? r.stuckT + dt : Math.max(0, r.stuckT - dt * 3);
  if (r.stuckT > 0.55) {
    r.yaw += clamp(err, -1, 1) * Math.min(1, dt * 2.4); r.yawVel *= 0.9;
    r.pos.addScaledVector(frame.right, -Math.sign(r.lateral) * Math.min(2.2, Math.abs(r.lateral)) * dt * 1.1);
  }
}

// ==================== 車體變形與零件脫落 ====================
const DETACH = /FW_|FWing|FrontSplitter|HammerNose|NoseFence|Mirror(?!less)|AeroWinglets/i;
const NO_DENT = /Wheel|Tire|Brake|Caliper|Seat|Steering|Helmet|Visor|Interior|Engine|Coil|Cockpit|Suspension/i;

export class CarBody {
  constructor(rig) {
    this.rig = rig; this.parts = []; this.lost = [];
    const inv = new THREE.Matrix4(); rig.root.updateWorldMatrix(true, true); inv.copy(rig.root.matrixWorld).invert();
    rig.root.traverse((o) => {
      if (!o.isMesh || !o.name) return;
      let p = o, wheel = false; while (p && p !== rig.root) { if (/Wheel|_Spin|_Steer|Door_/.test(p.name)) wheel = true; p = p.parent; }
      const M = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
      if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
      const S = o.geometry.boundingSphere.clone().applyMatrix4(M);
      this.parts.push({ mesh: o, M, I: M.clone().invert(), S, geo0: o.geometry, own: null, dent: !wheel && !NO_DENT.test(o.name), loose: !wheel && DETACH.test(o.name) });
    });
  }

  // p：接觸點（車身座標），d：推擠方向（車身座標），amt：凹陷深度（公尺）
  dent(p, d, amt, radius) {
    const v = new THREE.Vector3(), q = new THREE.Vector3(), o = new THREE.Vector3();
    for (const k of this.parts) {
      if (!k.dent || k.mesh.visible === false || k.S.center.distanceTo(p) > k.S.radius + radius) continue;
      const src = (k.own || k.geo0).attributes.position, base = k.geo0.attributes.position; let touched = false;
      for (let i = 0; i < src.count; i++) {
        v.fromBufferAttribute(src, i).applyMatrix4(k.M);
        const dist = Math.hypot(v.x - p.x, (v.y - p.y) * 0.7, v.z - p.z); if (dist > radius) continue;
        const w = (1 - (dist / radius) ** 2) ** 2, crumple = 0.72 + 0.56 * Math.abs(Math.sin(v.x * 17.3 + v.z * 23.1 + v.y * 31.7));
        v.addScaledVector(d, amt * w * crumple); v.y -= amt * w * 0.16;
        q.fromBufferAttribute(base, i).applyMatrix4(k.M); o.subVectors(v, q); if (o.length() > 0.42) v.copy(q).addScaledVector(o.normalize(), 0.42);
        if (!touched) { touched = true; if (!k.own) { k.own = k.geo0.clone(); k.mesh.geometry = k.own; } }
        v.applyMatrix4(k.I); k.own.attributes.position.setXYZ(i, v.x, v.y, v.z);
      }
      if (touched) { k.own.attributes.position.needsUpdate = true; k.own.computeVertexNormals(); }
    }
  }

  // 取出靠近撞擊點、可脫落的零件
  tear(p, radius, max = 3) {
    const out = [];
    for (const k of this.parts) if (k.loose && k.mesh.visible && out.length < max && k.S.center.distanceTo(p) < k.S.radius + radius) { k.mesh.updateWorldMatrix(true, false); out.push({ mesh: k.mesh, world: k.mesh.matrixWorld.clone(), center: k.S.center.clone() }); k.mesh.visible = false; this.lost.push(k); }
    return out;
  }

  repair() {
    for (const k of this.parts) if (k.own) { k.mesh.geometry = k.geo0; k.own.dispose(); k.own = null; }
    for (const k of this.lost) k.mesh.visible = true;
    this.lost = [];
  }
  dispose() { for (const k of this.parts) if (k.own) k.own.dispose(); }
}

// ==================== 碎片、粉塵、刮痕、三角錐 ====================
const N_SHARD = 220, N_PUFF = 70, N_SCAR = 140;
export class ImpactFX {
  constructor(scene) {
    this.scene = scene; this.D = new THREE.Object3D(); this.gravity = 9.81;
    const tri = new THREE.BufferGeometry();
    tri.setAttribute('position', new THREE.Float32BufferAttribute([-0.5, 0, -0.35, 0.6, 0.05, -0.1, -0.05, -0.03, 0.55, 0.15, 0.12, 0.1], 3)); tri.setIndex([0, 1, 3, 1, 2, 3, 2, 0, 3, 0, 2, 1]);
    const flat = tri.toNonIndexed(); flat.computeVertexNormals();
    this.shards = new THREE.InstancedMesh(flat, new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.15, side: THREE.DoubleSide }), N_SHARD);
    this.shards.frustumCulled = false; this.shards.castShadow = true; this.S = []; this.si = 0;
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < N_SHARD; i++) { this.S.push({ t: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1, g: 0 }); this.shards.setMatrixAt(i, zero); this.shards.setColorAt(i, new THREE.Color(0.02, 0.02, 0.022)); }
    // 粉塵與輪胎煙：受光的柔邊粒子
    const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
    for (let i = 0; i < 26; i++) { const x = 64 + (Math.random() - 0.5) * 58, y = 64 + (Math.random() - 0.5) * 58, r = 16 + Math.random() * 24, k = g.createRadialGradient(x, y, 1, x, y, r); k.addColorStop(0, 'rgba(255,255,255,0.20)'); k.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = k; g.fillRect(0, 0, 128, 128); }
    const tex = new THREE.CanvasTexture(c); this.P = []; this.pi = 0;
    for (let i = 0; i < N_PUFF; i++) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, opacity: 0 })); s.visible = false; scene.add(s); this.P.push({ s, t: 0, T: 1, v: new THREE.Vector3(), a: 0.5, r0: 0.5, r1: 3 }); }
    // 護牆刮痕
    this.scars = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: 0x0c0c0d, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide }), N_SCAR);
    this.scars.frustumCulled = false; this.ci = 0; for (let i = 0; i < N_SCAR; i++) this.scars.setMatrixAt(i, zero);
    this.loose = []; scene.add(this.shards, this.scars);
    this.cones = []; this.coneMesh = null; this.light = 1;
  }

  setLight(v) { this.light = v; }

  clear() {
    const z = new THREE.Matrix4().makeScale(0, 0, 0);
    this.S.forEach((s, i) => { s.t = 0; this.shards.setMatrixAt(i, z); }); this.shards.instanceMatrix.needsUpdate = true;
    this.P.forEach((p) => { p.t = 0; p.s.visible = false; });
    for (let i = 0; i < N_SCAR; i++) this.scars.setMatrixAt(i, z); this.scars.instanceMatrix.needsUpdate = true;
    this.loose.forEach((l) => this.scene.remove(l.o)); this.loose = [];
  }

  // 碳纖碎片帶著車速往前飛，落地彈跳後留在路面
  burst(p, vx, vz, nx, nz, n, color, groundY) {
    const col = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const s = this.S[this.si], id = this.si; this.si = (this.si + 1) % N_SHARD;
      s.t = 9 + Math.random() * 5; s.g = groundY; s.s = 0.06 + Math.random() ** 2.2 * 0.34;
      s.p.set(p.x + (Math.random() - 0.5) * 0.5, p.y + Math.random() * 0.35, p.z + (Math.random() - 0.5) * 0.5);
      const k = 0.35 + Math.random() * 0.6, o = 1.5 + Math.random() * 6;
      s.v.set(vx * k + nx * o + (Math.random() - 0.5) * 5, 1.2 + Math.random() * 5.4, vz * k + nz * o + (Math.random() - 0.5) * 5);
      s.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); s.w.set((Math.random() - 0.5) * 34, (Math.random() - 0.5) * 34, (Math.random() - 0.5) * 34);
      this.shards.setColorAt(id, Math.random() < 0.42 ? col.set(color).multiplyScalar(0.8) : col.setRGB(0.018, 0.018, 0.02));
    }
    this.shards.instanceColor.needsUpdate = true;
  }

  puff(p, vx, vz, n, rgb, size = 1, alpha = 0.5) {
    for (let i = 0; i < n; i++) {
      const q = this.P[this.pi]; this.pi = (this.pi + 1) % N_PUFF;
      q.T = q.t = 0.55 + Math.random() * 0.8 * size; q.a = alpha * (0.6 + Math.random() * 0.4); q.r0 = 0.5 * size; q.r1 = (1.8 + Math.random() * 2.2) * size;
      q.s.position.set(p.x + (Math.random() - 0.5) * 0.7, p.y + Math.random() * 0.4, p.z + (Math.random() - 0.5) * 0.7);
      q.v.set(vx * 0.22 + (Math.random() - 0.5) * 3, 0.7 + Math.random() * 1.6, vz * 0.22 + (Math.random() - 0.5) * 3);
      q.s.material.color.setRGB(rgb[0], rgb[1], rgb[2]).multiplyScalar(this.light); q.s.material.rotation = Math.random() * 6.28; q.s.visible = true;
    }
  }

  scar(x, y, z, nx, nz, len, h) {
    this.D.position.set(x + nx * 0.012, y, z + nz * 0.012); this.D.rotation.set(0, Math.atan2(nx, nz), (Math.random() - 0.5) * 0.05); this.D.scale.set(len, h, 1); this.D.updateMatrix();
    this.scars.setMatrixAt(this.ci, this.D.matrix); this.ci = (this.ci + 1) % N_SCAR; this.scars.instanceMatrix.needsUpdate = true;
  }

  part(t, vx, vz, groundY) { // 脫落的前翼、後照鏡
    const o = new THREE.Group(), m = new THREE.Mesh(t.mesh.geometry, t.mesh.material);
    m.geometry.computeBoundingBox(); const c = m.geometry.boundingBox.getCenter(new THREE.Vector3()), w = c.clone().applyMatrix4(t.world), q = new THREE.Quaternion(), s = new THREE.Vector3(), p = new THREE.Vector3();
    t.world.decompose(p, q, s); m.position.copy(c).multiply(s).negate(); m.scale.copy(s); m.castShadow = true; o.add(m); o.position.copy(w); o.quaternion.copy(q); this.scene.add(o);
    this.loose.push({ o, g: groundY, t: 16, v: new THREE.Vector3(vx * (0.6 + Math.random() * 0.3) + (Math.random() - 0.5) * 4, 2.4 + Math.random() * 3.4, vz * (0.6 + Math.random() * 0.3) + (Math.random() - 0.5) * 4), w: new THREE.Vector3((Math.random() - 0.5) * 12, (Math.random() - 0.5) * 14, (Math.random() - 0.5) * 12) });
    if (this.loose.length > 14) this.scene.remove(this.loose.shift().o);
  }

  // 可撞飛的三角錐：放在急彎出口白線外側
  buildCones(track) {
    if (this.coneMesh) { this.scene.remove(this.coneMesh); this.coneMesh.dispose(); }
    this.cones = [];
    const pts = [[0.24, 0], [0.24, 0.035], [0.165, 0.04], [0.045, 0.68], [0.03, 0.70], [0, 0.70]].map(([x, y]) => new THREE.Vector2(x, y));
    if (!this.coneGeo) {
      this.coneGeo = new THREE.LatheGeometry(pts, 14); const P = this.coneGeo.attributes.position, C = new Float32Array(P.count * 3);
      for (let i = 0; i < P.count; i++) { const w = P.getY(i) > 0.3 && P.getY(i) < 0.5; C.set([0.85, 0.13, 0.03], i * 3); if (w) C.set([0.8, 0.8, 0.78], i * 3); }
      this.coneGeo.setAttribute('color', new THREE.BufferAttribute(C, 3)); this.coneMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 });
    }
    const N = track.sampleCount, p = track.pitLane; let last = -99;
    for (let i = 0; i < N; i++) {
      const s = track.samples[i], nx = track.samples[(i + 6) % N];
      if (Math.abs(s.curvature) > 0.0075 && Math.abs(nx.curvature) <= 0.0075 && i - last > 24) {
        last = i; const side = s.curvature > 0 ? 1 : -1; // 彎道內側出口
        for (let k = 0; k < 5; k++) {
          const f = track.getFrameAtS(((i + 6 + k * 1.1) / N) * track.totalLength);
          if (side === 1 && f.u > p.entryStart - 0.01 && f.u < p.exitEnd + 0.01) continue;
          const q = f.pos.clone().addScaledVector(f.right, side * (track.halfWidth + 0.75));
          this.cones.push({ home: q.clone(), p: q, v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), g: f.pos.y || 0, live: false, t: 0, s: f.s });
        }
      }
    }
    if (!this.cones.length) { this.coneMesh = null; return; }
    this.coneMesh = new THREE.InstancedMesh(this.coneGeo, this.coneMat, this.cones.length); this.coneMesh.castShadow = true; this.coneMesh.frustumCulled = false; this.scene.add(this.coneMesh); this._cones(0, []);
  }

  _cones(dt, racers) {
    if (!this.coneMesh) return 0;
    let hit = 0;
    this.cones.forEach((c, i) => {
      for (const r of racers) {
        const dx = c.p.x - r.pos.x, dz = c.p.z - r.pos.z; if (dx * dx + dz * dz > 7.5) continue;
        const s = Math.sin(r.yaw), k = Math.cos(r.yaw), a = dx * k - dz * s, b = -dx * s - dz * k;
        if (Math.abs(a) < HALF_W + 0.2 && Math.abs(b) < HALF_L + 0.2 && c.p.y - c.g < 0.7 && c.t < 7.6) {
          const [vx, vz] = vel(r), sp = Math.hypot(vx, vz); if (sp < 1.5) continue;
          const o = Math.sign(a) || 1; c.v.set(vx * 1.05 + k * o * (1 + sp * 0.10), 1.4 + sp * (0.05 + Math.random() * 0.07), vz * 1.05 - s * o * (1 + sp * 0.10));
          c.w.set((Math.random() - 0.5) * sp * 0.6, (Math.random() - 0.5) * 10, (Math.random() - 0.5) * sp * 0.6); c.live = true; c.t = 8; if (r.isPlayer) hit = Math.max(hit, Math.min(1, sp / 60));
        }
      }
      if (c.live) {
        c.t -= dt; c.v.y -= this.gravity * dt; c.p.addScaledVector(c.v, dt); c.r.x += c.w.x * dt; c.r.y += c.w.y * dt; c.r.z += c.w.z * dt;
        if (c.p.y < c.g + 0.16) { c.p.y = c.g + 0.16; c.v.y = Math.abs(c.v.y) > 1 ? Math.abs(c.v.y) * 0.42 : 0; const f = Math.exp(-dt * 2.6); c.v.x *= f; c.v.z *= f; c.w.multiplyScalar(Math.exp(-dt * 3.2)); }
        if (c.t <= 0 && !racers.some((r) => r.pos.distanceToSquared(c.home) < 14000)) { c.live = false; c.p.copy(c.home); c.r.set(0, 0, 0); } // 離開視線後由賽道人員擺回
      }
      this.D.position.copy(c.p); this.D.rotation.copy(c.r); this.D.scale.setScalar(1); this.D.updateMatrix(); this.coneMesh.setMatrixAt(i, this.D.matrix);
    });
    this.coneMesh.instanceMatrix.needsUpdate = true;
    return hit;
  }

  update(dt, racers = []) {
    let any = false;
    for (let i = 0; i < N_SHARD; i++) {
      const s = this.S[i]; if (s.t <= 0) continue; any = true; s.t -= dt;
      if (s.v.lengthSq() > 0.01 || s.p.y > s.g + 0.04) {
        s.v.y -= this.gravity * dt; s.v.multiplyScalar(Math.exp(-dt * 0.5)); s.p.addScaledVector(s.v, dt); s.r.x += s.w.x * dt; s.r.y += s.w.y * dt; s.r.z += s.w.z * dt;
        if (s.p.y < s.g + 0.035) { s.p.y = s.g + 0.035; s.v.y = Math.abs(s.v.y) > 0.9 ? Math.abs(s.v.y) * 0.34 : 0; s.v.x *= 0.72; s.v.z *= 0.72; s.w.multiplyScalar(0.55); if (s.v.lengthSq() < 0.3) { s.v.set(0, 0, 0); s.r.x *= 0.1; s.r.z *= 0.1; } }
      }
      const k = s.s * Math.min(1, s.t); this.D.position.copy(s.p); this.D.rotation.copy(s.r); this.D.scale.set(k, k, k); this.D.updateMatrix(); this.shards.setMatrixAt(i, this.D.matrix);
    }
    if (any) this.shards.instanceMatrix.needsUpdate = true;
    for (const q of this.P) if (q.t > 0) {
      q.t -= dt; const k = 1 - Math.max(0, q.t / q.T); q.v.multiplyScalar(Math.exp(-dt * 2.2)); q.s.position.addScaledVector(q.v, dt);
      const r = q.r0 + (q.r1 - q.r0) * Math.sqrt(k); q.s.scale.set(r, r, 1); q.s.material.opacity = q.a * (1 - k) ** 1.5; if (q.t <= 0) q.s.visible = false;
    }
    for (let i = this.loose.length - 1; i >= 0; i--) {
      const l = this.loose[i]; l.t -= dt; l.v.y -= this.gravity * dt; l.o.position.addScaledVector(l.v, dt); l.o.rotation.x += l.w.x * dt; l.o.rotation.y += l.w.y * dt; l.o.rotation.z += l.w.z * dt;
      if (l.o.position.y < l.g + 0.11) { l.o.position.y = l.g + 0.11; l.v.y = Math.abs(l.v.y) > 1 ? Math.abs(l.v.y) * 0.3 : 0; const f = Math.exp(-dt * 3); l.v.x *= f; l.v.z *= f; l.w.multiplyScalar(Math.exp(-dt * 7)); }
      if (l.t <= 0) { this.scene.remove(l.o); this.loose.splice(i, 1); }
    }
    return this._cones(dt, racers);
  }
}
