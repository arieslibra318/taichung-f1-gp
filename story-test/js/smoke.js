// TAICHUNG GP — 煙與粉塵：一次繪製畫完全部粒子。噪聲侵蝕邊緣、會翻滾擴散，亮度跟著時段
import * as THREE from '../../vendor/three.module.js';
import { U } from './realism.js?v=pit11';

export class SmokeFX {
  constructor(scene, max = 190) {
    this.N = max; this.i = 0; this.P = Array.from({ length: max }, () => ({ t: 0, T: 1, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, r0: 0, r1: 1, a: 0, w: 0, rot: 0, seed: 0, c: [1, 1, 1] }));
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    this.A = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.B = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); this.C = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('iA', this.A); g.setAttribute('iB', this.B); g.setAttribute('iC', this.C); g.instanceCount = 0;
    this.light = { value: 1 };
    const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uNoise: U.uNoise, uL: this.light },
      vertexShader: `attribute vec4 iA; attribute vec4 iB; attribute vec4 iC; varying vec2 vP; varying float vH; varying vec2 vS; varying vec3 vC; varying float vA; varying float vK;
        void main(){ vP = position.xy; float c = cos(iB.x), s = sin(iB.x); mat4 cameraMatrixInv_ = inverse(viewMatrix); vec4 v = viewMatrix*vec4(iA.xyz,1.0); v.xy += mat2(c,s,-s,c)*position.xy*iA.w*vec2(1.0,0.86); vA = iB.y * smoothstep(0.4,1.8,-v.z); vS = vec2(iB.z, iB.z*1.7); vK = iB.w; vC = iC.rgb; vH = (cameraMatrixInv_*v).y - iC.a; gl_Position = projectionMatrix*v; }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uL; varying vec2 vP; varying float vH; varying vec2 vS; varying vec3 vC; varying float vA; varying float vK;
        void main(){ float r = dot(vP,vP); if (r > 1.0) discard; float n = texture2D(uNoise, vP*0.16+vS+vK*0.05).r*0.62 + texture2D(uNoise, vP*0.44-vS*1.3-vK*0.09).g*0.38;
          float d = (1.0-r)*(0.55+0.9*n) - 0.30 - vK*0.22; float a = smoothstep(0.0,0.42,d)*vA*smoothstep(0.0,0.55,vH); if (a < 0.004) discard;
          gl_FragColor = vec4(vC*uL*(0.72+0.42*vP.y*0.5+0.35*(n-0.4)), a);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }` });
    m.userData.shared = true; this.mesh = new THREE.Mesh(g, m); this.mesh.frustumCulled = false; this.mesh.renderOrder = 6; scene.add(this.mesh);
  }

  emit(x, y, z, vx, vy, vz, { T = 1, r0 = 0.5, r1 = 3, a = 0.5, c = [0.8, 0.81, 0.83] } = {}) {
    const p = this.P[this.i]; this.i = (this.i + 1) % this.N;
    Object.assign(p, { t: T, T, x, y, z, vx, vy, vz, r0, r1, a, rot: Math.random() * 6.28, w: (Math.random() - 0.5) * 1.5, seed: Math.random() * 7, c, g: y - 0.2 });
  }

  clear() { for (const p of this.P) p.t = 0; this.mesh.geometry.instanceCount = 0; }

  update(dt) {
    let n = 0; const A = this.A.array, B = this.B.array, C = this.C.array;
    for (const p of this.P) {
      if (p.t <= 0) continue; p.t -= dt; const k = 1 - Math.max(0, p.t / p.T), dr = Math.exp(-dt * 1.9); p.vx *= dr; p.vz *= dr; p.vy = p.vy * dr + 0.35 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.rot += p.w * dt;
      const r = p.r0 + (p.r1 - p.r0) * Math.sqrt(k); A.set([p.x, p.y, p.z, r], n * 4); B.set([p.rot, p.a * Math.min(1, k * 9) * (1 - k) ** 1.15, p.seed, k], n * 4); C.set(p.c, n * 4); C[n * 4 + 3] = p.g; n++;
    }
    this.mesh.geometry.instanceCount = n; if (n) { this.A.needsUpdate = this.B.needsUpdate = this.C.needsUpdate = true; } this.mesh.visible = n > 0;
  }
}
