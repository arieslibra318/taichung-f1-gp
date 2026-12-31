// TAICHUNG GP — 路面鏡面：以車子所在的路面為鏡，把世界翻過來再畫一次（低解析度），給路面材質取樣
import * as THREE from '../../vendor/three.module.js';

export const MIRROR = { uMir: { value: null }, uMirM: { value: new THREE.Matrix4() }, uMirOn: { value: 0 }, uWet: { value: 0.5 } };

export class RoadMirror {
  constructor(renderer) { this.r = renderer; this.scale = 0.5; this.on = true; this.cam = new THREE.PerspectiveCamera(); this.plane = new THREE.Plane(); this.hidden = []; this.v = Array.from({ length: 6 }, () => new THREE.Vector3()); this.q = new THREE.Vector4(); this.cp = new THREE.Vector4(); this.sz = new THREE.Vector2(); }

  _target() {
    this.r.getDrawingBufferSize(this.sz); const w = Math.max(64, Math.round(this.sz.x * this.scale)), h = Math.max(64, Math.round(this.sz.y * this.scale));
    if (this.rt && this.rt.width === w && this.rt.height === h) return;
    if (this.rt) this.rt.dispose();
    this.rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter }); MIRROR.uMir.value = this.rt.texture;
  }

  // point 路面上一點、normal 路面法線、hide 不進鏡面的物件（路面、草地、駕駛艙、光暈）
  render(scene, camera, point, normal, hide) {
    if (!this.on) { MIRROR.uMirOn.value = 0; return; }
    this._target(); const [cw, view, look, t, up, p] = this.v, c = this.cam;
    camera.updateMatrixWorld(); cw.setFromMatrixPosition(camera.matrixWorld); view.subVectors(point, cw); if (view.dot(normal) > -0.02) { MIRROR.uMirOn.value = 0; return; }
    view.reflect(normal).negate().add(point); // 鏡中的相機位置
    look.set(0, 0, -1).transformDirection(camera.matrixWorld).add(cw); t.subVectors(point, look).reflect(normal).negate().add(point);
    c.position.copy(view); c.up.copy(up.set(0, 1, 0).applyQuaternion(camera.quaternion).reflect(normal)); c.lookAt(t); c.near = camera.near; c.far = 1100; c.projectionMatrix.copy(camera.projectionMatrix); c.updateMatrixWorld();
    MIRROR.uMirM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
    // 斜近裁面：切掉路面以下的東西
    this.plane.setFromNormalAndCoplanarPoint(normal, p.copy(point).addScaledVector(normal, -0.04)).applyMatrix4(c.matrixWorldInverse); const k = this.cp.set(this.plane.normal.x, this.plane.normal.y, this.plane.normal.z, this.plane.constant), P = c.projectionMatrix.elements, q = this.q;
    q.set((Math.sign(k.x) + P[8]) / P[0], (Math.sign(k.y) + P[9]) / P[5], -1, (1 + P[10]) / P[14]); k.multiplyScalar(2 / k.dot(q)); P[2] = k.x; P[6] = k.y; P[10] = k.z + 1; P[14] = k.w; c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const r = this.r, au = r.shadowMap.autoUpdate, tgt = r.getRenderTarget(); this.hidden.length = 0; for (const o of hide) if (o && o.visible) { o.visible = false; this.hidden.push(o); }
    MIRROR.uMirOn.value = 0; r.shadowMap.autoUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(scene, c); r.setRenderTarget(tgt); r.shadowMap.autoUpdate = au; for (const o of this.hidden) o.visible = true; MIRROR.uMirOn.value = 1;
  }
}
