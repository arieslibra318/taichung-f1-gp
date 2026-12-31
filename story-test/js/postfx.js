// TAICHUNG GP — 後製：HDR 場景 -> 柔光 bloom -> 速度徑向模糊 / 撞擊色散 / 調色 / 暗角
import * as THREE from '../../vendor/three.module.js';

const VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';

export class PostFX {
  constructor(renderer) {
    this.r = renderer;
    this.enabled = true;
    this.bloom = true;
    this.samples = 4;
    this.w = this.h = 0;
    this.cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.quad.frustumCulled = false;
    this.scene = new THREE.Scene(); this.scene.add(this.quad);
    const mk = (fragmentShader, uniforms, extra = {}) => new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
    this.mBright = mk(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      vec3 s(vec2 o){ vec3 c = min(texture2D(t, vUv+o*px).rgb, vec3(24.0)); return c/(1.0+max(c.r,max(c.g,c.b))*0.35); }
      void main(){ vec3 c = (s(vec2(-1))+s(vec2(1,-1))+s(vec2(-1,1))+s(vec2(1)))*0.25; float l = max(c.r,max(c.g,c.b)); gl_FragColor = vec4(c*smoothstep(0.78,1.5,l), 1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mDown = mk(`uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t,vUv).rgb*0.25; for(int i=0;i<4;i++){ vec2 o = vec2(i<2?-1.0:1.0, (i==0||i==2)?-1.0:1.0); c += texture2D(t,vUv+o*px).rgb*0.125; c += texture2D(t,vUv+vec2(o.x*step(1.5,float(i))*2.0-0.0, o.y*step(float(i),1.5)*2.0)*px).rgb*0.0625; } gl_FragColor = vec4(c,1.0); }`, { t: { value: null }, px: { value: new THREE.Vector2() } });
    this.mUp = mk(`uniform sampler2D t; uniform vec2 px; uniform float k; varying vec2 vUv;
      void main(){ vec3 c = texture2D(t,vUv).rgb*4.0; c += (texture2D(t,vUv+vec2(px.x,0)).rgb+texture2D(t,vUv-vec2(px.x,0)).rgb+texture2D(t,vUv+vec2(0,px.y)).rgb+texture2D(t,vUv-vec2(0,px.y)).rgb)*2.0;
        c += texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb; gl_FragColor = vec4(c/16.0*k,1.0); }`,
      { t: { value: null }, px: { value: new THREE.Vector2() }, k: { value: 1 } }, { blending: THREE.AdditiveBlending, transparent: true });
    this.mOut = mk(`uniform sampler2D t, b; uniform float uBloom, uSpeed, uHit, uTime, uSat, uCon, uVig; uniform vec3 uTint; uniform vec2 uC, uHitDir; varying vec2 vUv;
      float n(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*7.0)*43758.5453); }
      void main(){
        vec2 d = vUv-uC; float r = length(d*vec2(1.25,1.0)), edge = smoothstep(0.20,0.85,r);
        vec3 c; float bl = uSpeed*edge*0.075 + uHit*0.040; vec2 dir = d*bl + uHitDir*uHit*0.018;
        if (bl > 0.002) { float j = n(vUv)*0.9; c = vec3(0.0); for(int i=0;i<7;i++){ c += texture2D(t, vUv - dir*((float(i)+j)/7.0)).rgb; } c /= 7.0; } else c = texture2D(t,vUv).rgb;
        if (uHit > 0.01) { vec2 o = d*uHit*0.011; c.r = mix(c.r, texture2D(t,vUv+o).r, 0.75); c.b = mix(c.b, texture2D(t,vUv-o).b, 0.75); }
        c += texture2D(b,vUv).rgb*uBloom;
        c *= uTint; float l = dot(c, vec3(0.2126,0.7152,0.0722)); c = max(mix(vec3(l), c, uSat*(1.0-uHit*0.35)), 0.0);
        c = pow(c/0.18, vec3(uCon))*0.18;
        c *= 1.0 - uVig*smoothstep(0.35,1.05,r);
        gl_FragColor = vec4(c,1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (n(vUv+0.37)-0.5)*0.007;
      }`, { t: { value: null }, b: { value: null }, uBloom: { value: 0.5 }, uSpeed: { value: 0 }, uHit: { value: 0 }, uTime: { value: 0 }, uSat: { value: 1.06 }, uCon: { value: 1.04 }, uVig: { value: 0.32 }, uTint: { value: new THREE.Vector3(1, 1, 1) }, uC: { value: new THREE.Vector2(0.5, 0.52) }, uHitDir: { value: new THREE.Vector2() } });
    // 全黑貼圖：關掉 bloom 時使用
    this.black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); this.black.needsUpdate = true;
  }

  dispose() { if (this.main) { this.main.dispose(); this.mips.forEach((m) => m.dispose()); this.main = null; } }

  _size() {
    const v = this.r.getDrawingBufferSize(new THREE.Vector2());
    if (this.main && v.x === this.w && v.y === this.h && this.main.samples === this.samples) return;
    this.dispose();
    this.w = v.x; this.h = v.y;
    this.main = new THREE.WebGLRenderTarget(v.x, v.y, { type: THREE.HalfFloatType, samples: this.samples });
    this.mips = [];
    let w = v.x >> 1, h = v.y >> 1;
    for (let i = 0; i < 6 && w > 8 && h > 8; i++) { this.mips.push(new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, depthBuffer: false })); w >>= 1; h >>= 1; }
  }

  _pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }

  render(scene, camera, fx) {
    const r = this.r;
    if (!this.enabled) { r.render(scene, camera); return; }
    this._size();
    r.setRenderTarget(this.main); r.render(scene, camera);
    const auto = r.autoClear, M = this.mips;
    if (this.bloom) {
      this.mBright.uniforms.t.value = this.main.texture; this.mBright.uniforms.px.value.set(1 / this.w, 1 / this.h); this._pass(this.mBright, M[0]);
      for (let i = 1; i < M.length; i++) { this.mDown.uniforms.t.value = M[i - 1].texture; this.mDown.uniforms.px.value.set(1 / M[i - 1].width, 1 / M[i - 1].height); this._pass(this.mDown, M[i]); }
      r.autoClear = false;
      for (let i = M.length - 1; i > 0; i--) { this.mUp.uniforms.t.value = M[i].texture; this.mUp.uniforms.px.value.set(1 / M[i].width, 1 / M[i].height); this.mUp.uniforms.k.value = 0.85; this._pass(this.mUp, M[i - 1]); }
      r.autoClear = auto;
    }
    const u = this.mOut.uniforms;
    u.t.value = this.main.texture; u.b.value = this.bloom ? M[0].texture : this.black;
    u.uBloom.value = fx.bloom; u.uSpeed.value = fx.speed; u.uHit.value = fx.hit; u.uTime.value = (u.uTime.value + 0.017) % 10; u.uSat.value = fx.sat; u.uCon.value = fx.contrast; u.uTint.value.set(...fx.tint); u.uHitDir.value.set(fx.hx || 0, fx.hy || 0);
    this._pass(this.mOut, null);
  }
}
