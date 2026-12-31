// TAICHUNG GP — Physical-Modeling Onboard F1 Acoustic Engine (V10 / V12 / V8 / V6 Hybrid / EV)
// Modeled on Ferrari F1-2000 onboard helmet-cam audio: exact cylinder firing harmonics,
// twin-bank combustion roughness, asymmetric exhaust header saturation, 3-band titanium formant resonators,
// ignition-cut upshift cracks, rapid sequential downshift auto-blips, straight-cut gearbox whine,
// overrun exhaust pops, tunnel vault reverb & tactile kerb chatter!

const ENGINE_PROFILES = {
  v10_scream: {
    // 3.0L Naturally Aspirated Ferrari F1-2000 / F2004 V10 (warm broadcast helmet-cam harmonics, zero shrill!)
    pulsesPerRev: 5.0,
    idleRpm: 4200,
    maxRpm: 16200,
    bankDetune: 1.0045,
    subRatio: 0.40,
    harmonics: [0, 1.0, 0.72, 0.48, 0.30, 0.19, 0.12, 0.07, 0.04],
    drive: 3.1,
    formants: [
      { freq: 290,  q: 1.2, gain: 5.5 },  // Warm chassis chest punch
      { freq: 920,  q: 1.4, gain: 4.0 },  // Carbon airbox mid-growl
      { freq: 1850, q: 1.3, gain: 3.2 },  // Smooth musical V10 upper tone (non-piercing!)
    ],
    level: 1.25, body: [[415, 2.6, 6], [930, 3.0, 8], [1780, 2.4, 5]], top: 3300,
    turboLevel: 0.0,
    gearWhine: 0.028,
    crackleProb: 0.38,
    isEV: false,
  },
  v6_hybrid: {
    // Modern 1.6L V6 Turbo-Hybrid F1 (deep punchy mid-low growl + gentle turbine hum)
    pulsesPerRev: 3.0,
    idleRpm: 3500,
    maxRpm: 12600,
    bankDetune: 1.006,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.78, 0.46, 0.28, 0.17, 0.10, 0.05],
    drive: 2.8,
    formants: [
      { freq: 215,  q: 1.2, gain: 6.2 },
      { freq: 720,  q: 1.3, gain: 3.8 },
      { freq: 1520, q: 1.3, gain: 2.6 },
    ],
    // 每半轉一根的諧波（dB），與固定車體共鳴 [Hz, Q, dB]：依 F1 車載聲量測的特徵設定
    orders: [-6.3, -0.5, -0.9, -0.7, -6.2, 0, -6.0, -14.9, -7.0, -14.2, -13.6, -10.3, -18.2, -15.5, -17.4, -17.9, -21.1, -20.5, -24, -25, -25, -25, -28, -28],
    level: 1.45, body: [[390, 3.9, 10.2], [738, 0.92, -18], [869, 4.5, 14], [1578, 3.0, 10.5]], top: 1560, steep: true,
    turboLevel: 0.010,
    gearWhine: 0.026,
    crackleProb: 0.32,
    isEV: false,
  },
  ferrari_v12: {
    // 5.5L Ferrari 550 Maranello GTS V12 (silky rich Le Mans GT1 symphony!)
    pulsesPerRev: 6.0,
    idleRpm: 1500,
    maxRpm: 8400,
    bankDetune: 1.0035,
    subRatio: 0.333,
    harmonics: [0, 1.0, 0.82, 0.54, 0.30, 0.18, 0.11, 0.06],
    drive: 3.0,
    formants: [
      { freq: 250,  q: 1.2, gain: 5.8 },
      { freq: 840,  q: 1.4, gain: 4.2 },
      { freq: 1750, q: 1.3, gain: 3.4 },
    ],
    body: [[330, 2.4, 7], [860, 2.8, 7], [1700, 2.2, 4]], top: 3000,
    turboLevel: 0.0,
    gearWhine: 0.034,
    crackleProb: 0.42,
    isEV: false,
  },
  cosworth_v8: {
    // 1970s 3.0L Naturally Aspirated Cosworth DFV V8 (Lotus 79 / Tyrrell P34 warm vintage bark!)
    pulsesPerRev: 4.0,
    idleRpm: 2500,
    maxRpm: 10500,
    bankDetune: 1.0085,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.70, 0.56, 0.36, 0.22, 0.13, 0.07],
    drive: 3.5,
    formants: [
      { freq: 235,  q: 1.2, gain: 6.4 },
      { freq: 780,  q: 1.5, gain: 4.4 },
      { freq: 1620, q: 1.4, gain: 3.0 },
    ],
    body: [[270, 2.0, 7], [780, 2.6, 7], [1620, 2.2, 4]], top: 2800,
    turboLevel: 0.0,
    gearWhine: 0.024,
    crackleProb: 0.46,
    isEV: false,
  },
  i4_16v: {
    // 1.6L 自然進氣直四：清脆、偏中高頻，進氣共鳴明顯（KAZE 1600）
    pulsesPerRev: 2.0,
    idleRpm: 1300,
    maxRpm: 9200,
    bankDetune: 1.004,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.88, 0.62, 0.50, 0.30, 0.20, 0.11],
    drive: 3.3,
    formants: [
      { freq: 270,  q: 1.2, gain: 5.6 },
      { freq: 920,  q: 1.5, gain: 5.0 },
      { freq: 1900, q: 1.4, gain: 3.2 },
    ],
    body: [[340, 2.2, 7], [940, 2.8, 8], [1900, 2.2, 5]], top: 3200,
    turboLevel: 0.0,
    gearWhine: 0.030,
    crackleProb: 0.44,
    isEV: false,
  },
  i6_turbo: {
    // 直六渦輪：厚而滑順，帶渦輪哨音（AKATSUKI GT-T）
    pulsesPerRev: 3.0,
    idleRpm: 1100,
    maxRpm: 8600,
    bankDetune: 1.003,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.84, 0.58, 0.34, 0.20, 0.12, 0.06],
    drive: 3.1,
    formants: [
      { freq: 205,  q: 1.1, gain: 6.6 },
      { freq: 700,  q: 1.4, gain: 4.4 },
      { freq: 1600, q: 1.3, gain: 2.8 },
    ],
    body: [[230, 1.8, 7], [700, 2.4, 7], [1500, 2.2, 4]], top: 2600,
    turboLevel: 0.044,
    gearWhine: 0.022,
    crackleProb: 0.48,
    isEV: false,
  },
  v8_tt: {
    // 4.0L Flat-Plane Twin-Turbo V8 (McLaren 720S Spider — deep smooth rumble!)
    pulsesPerRev: 4.0,
    idleRpm: 1300,
    maxRpm: 8600,
    bankDetune: 1.007,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.76, 0.44, 0.26, 0.15, 0.08],
    drive: 2.9,
    formants: [
      { freq: 185,  q: 1.1, gain: 6.8 },
      { freq: 640,  q: 1.3, gain: 3.8 },
      { freq: 1420, q: 1.3, gain: 2.2 },
    ],
    body: [[200, 1.7, 7], [640, 2.2, 6], [1420, 2.2, 3]], top: 2400,
    turboLevel: 0.028,
    gearWhine: 0.018,
    crackleProb: 0.40,
    isEV: false,
  },
  ev_hyper: {
    // Quad-Motor Pure Electric Hypercar (FFZERO1 — silky low-fatigue Formula-E electric hum!)
    pulsesPerRev: 3.0,
    idleRpm: 800,
    maxRpm: 12000,
    bankDetune: 1.002,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.32, 0.16, 0.07],
    drive: 1.2,
    formants: [
      { freq: 340,  q: 1.3, gain: 3.2 },
      { freq: 980,  q: 1.5, gain: 2.8 },
      { freq: 1850, q: 1.5, gain: 1.6 },
    ],
    turboLevel: 0.036,
    gearWhine: 0.036,
    crackleProb: 0.0,
    isEV: true,
  },
  cyber_turbine: {
    // Future 2035 Electric-Turbine Aero Prototype (NEON-X 2035 — smooth futuristic turbine!)
    pulsesPerRev: 3.2,
    idleRpm: 1000,
    maxRpm: 12800,
    bankDetune: 1.003,
    subRatio: 0.50,
    harmonics: [0, 1.0, 0.38, 0.20, 0.09],
    drive: 1.4,
    formants: [
      { freq: 380,  q: 1.3, gain: 3.6 },
      { freq: 1100, q: 1.6, gain: 3.0 },
      { freq: 1950, q: 1.5, gain: 2.0 },
    ],
    turboLevel: 0.042,
    gearWhine: 0.040,
    crackleProb: 0.0,
    isEV: true,
  },
};

// 音色：使用者試聽後選定。沉穩低吼＝轉速範圍下移、低頻加厚、上緣收掉；
// 高轉＝前段像十缸 F1 一樣高亢，速度上來後（tame）音高壓低、上緣收掉、補低音，變圓變厚
const VOICES = {
  // 手機喇叭放不出 300 Hz 以下，低吼要改用中低頻撐起來，不然會變得很小聲
  growl: (c, lite) => ({ maxRpm: c.maxRpm * 0.70, idleRpm: c.idleRpm * 0.8, body: lite ? [[260, 1.4, 5], [560, 1.5, 9], [980, 1.8, 7]] : [[125, 1.1, 8], [250, 1.6, 7], [520, 2.2, 6], [1050, 2.4, 2]], top: lite ? 1900 : 1450, turboLevel: c.turboLevel * 0.4, gearWhine: c.gearWhine * 0.3, crackleProb: 0, sub: 0.30 }),
  howl: (c) => { const n = Math.max(4, c.pulsesPerRev === 3 ? 5 : c.pulsesPerRev); return { pulsesPerRev: n, idleRpm: n === 5 ? 5200 : 4400, maxRpm: n === 5 ? 17600 : 15400, orders: null, steep: false, harmonics: [0, 1.0, 0.80, 0.46, 0.30, 0.17, 0.10], body: [[430, 2.0, 6], [1180, 2.4, 6], [2400, 1.8, 4]], top: 4300, warm: 4200, deh: -3, turboLevel: 0, gearWhine: 0.010, crackleProb: 0, tame: { from: 0.40, to: 0.92, pitch: 0.27, lp: 1450, cut: -6, sub: 0.26 } }; },
};
const VOICE_OF = { v6_hybrid: 'howl', v10_scream: 'howl', cosworth_v8: 'howl', ferrari_v12: 'growl', v8_tt: 'growl', i4_16v: 'growl', i6_turbo: 'growl' };
const NOISE = { wind: 0, road: 0, intake: 0, tyre: 0, brake: 0 }; // 使用者不要沙沙的雜音：風切、路噪、進氣關掉，過彎與煞車的摩擦沙沙聲也關掉（甩尾、鎖死的胎叫聲還在）
const LEVEL = { 'v6_hybrid:howl': 1.01, 'v6_hybrid:growl': 0.63, 'i4_16v:growl': 0.76, 'i4_16v:howl': 1.03, 'v10_scream:howl': 1.00, 'v10_scream:growl': 0.98, 'cosworth_v8:howl': 0.99, 'cosworth_v8:growl': 0.78, 'ferrari_v12:growl': 0.79, 'ferrari_v12:howl': 0.90, 'v8_tt:growl': 0.73, 'v8_tt:howl': 1.01, 'i6_turbo:growl': 0.53, 'i6_turbo:howl': 0.99, 'ferrari_v12:growl:m': 0.55, 'v8_tt:growl:m': 0.66 }; // 音量補償：每台車聽起來差不多大聲
const voiced = new Map();
function engineCfg(profile, voice = VOICE_OF[profile], lite = false) {
  const k = `${profile}:${voice || ''}`, id = k + (lite ? ':m' : ''); if (!voiced.has(id)) { const c = ENGINE_PROFILES[profile] || ENGINE_PROFILES.v10_scream; voiced.set(id, voice ? { ...c, ...VOICES[voice](c, lite), level: LEVEL[id] ?? LEVEL[k] ?? 0.8 } : c); } return voiced.get(id);
}

export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.compressor = null;
    // Default bgm OFF so raw onboard F1 engine acoustics shine cleanly (toggleable in Pause!)
    this.flags = { engine: true, sfx: true, bgm: false, radio: true };
    this.masterVol = 0.68; // Comfortable warm default (adjustable 0-100% in Pause!)
    this.engineVol = 0.72; // Comfortable non-fatiguing engine balance (adjustable 0-100% in Pause!)
    this.running = false;
    this.profile = 'v10_scream';
    this.cfg = ENGINE_PROFILES.v10_scream;
    this.nodes = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
    this._noiseBuf = null;
    this._lastThrottle = 0;
    this._overrunTimer = 0;
    this._shiftCutUntil = 0;
    this._blipBoost = 0;
    // 手機：緩衝加長、效果精簡，並濾掉小喇叭放不出來的低頻
    this.lite = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
    this._dt = 1 / 60; this._tLast = 0; this._gl = new Map(); this._tg = new Map(); this._popAt = -9; this._ersAt = -9; this._bovAt = -9;
    if (typeof document !== 'undefined') {
      // 切到別的 App 就停、回來再接上；iPhone 來電或鎖定後要等下一次觸碰才能恢復
      const wake = () => { if (this.ctx && !document.hidden && this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {}); };
      document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend().catch(() => {}); } else wake(); });
      for (const e of ['pointerup', 'touchend', 'keydown']) window.addEventListener(e, wake, { passive: true });
    }
  }

  // 平滑時鐘：緩衝加長後 currentTime 是一大塊一大塊跳的，用系統時鐘補成連續
  _clock() {
    const ct = this.ctx.currentTime, p = performance.now() / 1000, d = ct - p;
    if (this._off === undefined || Math.abs(d - this._off) > 0.15) this._off = d; else this._off += (d - this._off) * 0.02;
    return Math.max(ct, p + this._off);
  }

  // 音高：從上一個目標直線滑到下一個，長度跟著畫面更新間隔走，30 格也不會聽到階梯
  _glide(param, v, now) {
    const q = this._gl.get(param), T = now + Math.min(0.10, Math.max(0.018, this._dt * 1.45));
    if (!q) { param.setValueAtTime(v, now); this._gl.set(param, { v, t: now }); return; }
    if (Math.abs(v - q.v) < Math.abs(v) * 0.0006 && q.t < now) return;
    if (q.t < now) param.setValueAtTime(q.v, now);
    const t = Math.max(T, q.t + 0.004); param.linearRampToValueAtTime(v, t); q.v = v; q.t = t;
  }

  // 音量與濾波：沒變就不重送，時間常數不短於一格畫面
  _to(param, v, now, tau) {
    const o = this._tg.get(param); if (o !== undefined && Math.abs(v - o) < 0.0002 + Math.abs(v) * 0.004) return;
    this._tg.set(param, v); param.setTargetAtTime(v, now, Math.max(tau, this._dt * 0.75));
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state !== 'running' && this.ctx.state !== 'closed') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { this.ctx = this.lite ? new AC({ latencyHint: 0.06 }) : new AC(); } catch (_) { this.ctx = new AC(); }
    this._buildMaster();
    return this.ctx;
  }

  _buildMaster() {

    // Master Broadcast Dynamics Compressor -> glues raw F1 scream, pops & wind cleanly with ZERO harsh clipping!
    this.compressor = this.ctx.createDynamicsCompressor();
    this.compressor.threshold.value = -14;
    this.compressor.knee.value = 12;
    this.compressor.ratio.value = 5.5;
    this.compressor.attack.value = 0.003;
    this.compressor.release.value = 0.09;
    if (this.lite) { this.compressor.threshold.value = -11; this.compressor.ratio.value = 3.2; this.compressor.attack.value = 0.006; this.compressor.release.value = 0.22; }

    this.master = this.ctx.createGain();
    this.master.gain.value = Math.max(0.0001, this.masterVol * 0.60);
    if (this.lite) { // 手機喇叭放不出 120 Hz 以下，卻會觸發壓縮把引擎聲壓下去：先濾掉
      const hp = this.ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 125; hp.Q.value = 0.6; this.master.connect(hp); hp.connect(this.compressor);
    } else this.master.connect(this.compressor);
    if (this.lite) { const up = this.ctx.createGain(); up.gain.value = 1.35; this.compressor.connect(up); up.connect(this.ctx.destination); } else this.compressor.connect(this.ctx.destination);

    // Shared 2-second white noise buffer for airbox intake, wind, tire scrub & exhaust cracks
    const nb = this.ctx.createBuffer(1, this.ctx.sampleRate * 2, this.ctx.sampleRate);
    const nd = nb.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    this._noiseBuf = nb;
  }

  _makeSaturationCurve(amount = 4.0) {
    const n = 1024;
    const curve = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const x = (i * 2) / n - 1;
      // Asymmetric tube/exhaust manifold waveshaper -> generates realistic even + odd exhaust grit!
      const asym = x + 0.14 * x * x;
      curve[i] = Math.tanh(asym * amount) / Math.tanh(amount);
    }
    return curve;
  }

  _makeEngineWave(ctx, harmonics) {
    const real = new Float32Array(harmonics.length);
    const imag = new Float32Array(harmonics.length);
    for (let i = 1; i < harmonics.length; i++) {
      // Slight phase staggering between cylinder harmonics produces organic mechanical roar (not buzz!)
      real[i] = harmonics[i] * Math.cos(i * 0.72);
      imag[i] = harmonics[i] * Math.sin(i * 0.72);
    }
    return ctx.createPeriodicWave(real, imag, { disableNormalization: false });
  }

  // 以「每半轉」為基頻的諧波組：點火階最強，其餘各階填滿空隙，才有顆粒感而不是單音
  _orderWave(ctx, cfg, off = false) {
    const p2 = cfg.pulsesPerRev * 2, n = cfg.orders ? cfg.orders.length : Math.min(56, Math.max(p2 * 5, Math.ceil(3400 / (cfg.maxRpm / 120)))), H = cfg.harmonics, re = new Float32Array(n + 1), im = new Float32Array(n + 1);
    for (let k = 1; k <= n; k++) {
      let d; if (cfg.orders) d = cfg.orders[k - 1]; else {
        const h = k / p2, hb = 2 * k / p2; d = -11 - 3.4 * Math.log2(k) - ((k * 7) % 5) * 0.9; // 缸與缸的差異
        if (Number.isInteger(h)) d = 20 * Math.log10(H[h] || H[H.length - 1] * 0.74 ** (h - H.length + 1)); else if (Number.isInteger(hb)) d = Math.max(d, -7 - 5 * h); if (k <= 3) d = Math.max(d, -9);
      }
      if (off) d += k % 2 ? 2.5 - k * 0.16 : -2 - k * 0.16; // 收油：主階變弱、奇數階浮出來
      const a = 10 ** (d / 20), ph = k * k * 0.71; re[k] = a * Math.cos(ph); im[k] = a * Math.sin(ph);
    }
    return ctx.createPeriodicWave(re, im, { disableNormalization: false });
  }

  setVolume(kind, val01) {
    const v = Math.max(0, Math.min(1, Number(val01))); this._tg.clear();
    if (kind === 'master') {
      this.masterVol = v;
      if (this.master && this.ctx) {
        this.master.gain.setTargetAtTime(Math.max(0.0001, v * 0.60), this.ctx.currentTime, 0.03);
      }
    } else if (kind === 'engine') {
      this.engineVol = v;
      if (this.nodes && this.nodes.outGain && this.ctx && this.flags.engine && this.running) {
        this.nodes.outGain.gain.setTargetAtTime(Math.max(0.0001, 0.17 * (v / 0.72)), this.ctx.currentTime, 0.04);
      }
    }
  }

  setFlag(key, val) {
    this.flags[key] = !!val; this._tg.clear();
    if (key === 'engine' && this.nodes && this.ctx) {
      this.nodes.outGain.gain.setTargetAtTime(this.flags.engine && this.running ? 0.34 : 0.0001, this.ctx.currentTime, 0.05);
    }
    if (key === 'bgm') {
      if (this.flags.bgm && this.running) this.startBGM();
      else this.stopBGM();
    }
  }

  startEngine(profile = 'v6_hybrid', softStart = false) {
    const ctx = this.ensure();
    if (!ctx) return;
    this.profile = profile;
    this.cfg = engineCfg(profile, this.voice, this.lite);
    if (this.nodes) this.stopEngine();

    const cfg = this.cfg;
    const outGain = ctx.createGain();
    outGain.gain.value = 0.0001;
    outGain.connect(this.master);

    // 1. Engine Bus: Twin V-Banks + Crankshaft Sub-Order -> Nonlinear Exhaust Shaper -> 3-Band Acoustic Formant Stack
    const preMix = ctx.createGain();
    preMix.gain.value = 0.85;

    const shaper = ctx.createWaveShaper();
    shaper.curve = this._makeSaturationCurve(cfg.isEV ? cfg.drive : 1.35);
    shaper.oversample = this.lite ? 'none' : '2x';

    // 3-Band Exhaust Manifold & Carbon Airbox Formant Resonators
    const f1 = ctx.createBiquadFilter();
    f1.type = 'peaking'; f1.frequency.value = cfg.formants[0].freq; f1.Q.value = cfg.formants[0].q; f1.gain.value = cfg.formants[0].gain;
    const f2 = ctx.createBiquadFilter();
    f2.type = 'peaking'; f2.frequency.value = cfg.formants[1].freq; f2.Q.value = cfg.formants[1].q; f2.gain.value = cfg.formants[1].gain;
    const f3 = ctx.createBiquadFilter();
    f3.type = 'peaking'; f3.frequency.value = cfg.formants[2].freq; f3.Q.value = cfg.formants[2].q; f3.gain.value = cfg.formants[2].gain;

    const toneLP = ctx.createBiquadFilter();
    toneLP.type = 'lowpass';
    toneLP.frequency.value = 1750;
    toneLP.Q.value = 0.72;

    // Warm Broadcast De-Harshing Filter: gently dips ear-fatiguing 3.1 kHz harshness & rolls off shrill fizz!
    const deHarsh = ctx.createBiquadFilter();
    deHarsh.type = 'peaking';
    deHarsh.frequency.value = 3100;
    deHarsh.Q.value = 1.05;
    deHarsh.gain.value = cfg.deh ?? -5.5;

    const warmLP = ctx.createBiquadFilter();
    warmLP.type = 'lowpass';
    warmLP.frequency.value = cfg.warm || 2750;
    warmLP.Q.value = 0.65;

    // Slight stereo/body highpass removes muddy DC sub-rumble below 48 Hz
    const hpCut = ctx.createBiquadFilter();
    hpCut.type = 'highpass';
    hpCut.frequency.value = 48;

    preMix.connect(shaper);
    shaper.connect(f1);
    f1.connect(f2);
    f2.connect(f3);
    let tail = f3;
    if (cfg.body) { // 固定車體共鳴：音高會變，這幾個共鳴點不變
      f1.gain.value = f2.gain.value = f3.gain.value = 0;
      for (const [f, q, g] of cfg.body) { const b = ctx.createBiquadFilter(); b.type = 'peaking'; b.frequency.value = f; b.Q.value = q; b.gain.value = g; this._kRate(b); tail.connect(b); tail = b; }
      for (let i = 0; i < (cfg.steep ? 2 : 1); i++) { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = cfg.top * (i ? 1.06 : 1); b.Q.value = cfg.steep ? -3 : 0.5; this._kRate(b); tail.connect(b); tail = b; }
    }
    tail.connect(toneLP);
    toneLP.connect(deHarsh);
    deHarsh.connect(warmLP);
    warmLP.connect(hpCut);
    // 視角音色：艙內悶一點、車外亮一點
    const cabin = ctx.createBiquadFilter(); cabin.type = 'highshelf'; cabin.frequency.value = 1300; cabin.gain.value = 0;

    // Custom Cylinder Firing PeriodicWave Oscillators (Bank L, Bank R, Crank Sub-Order, Warm Upper Harmonic)
    const wave = cfg.isEV ? this._makeEngineWave(ctx, cfg.harmonics) : this._orderWave(ctx, cfg);
    const oscA = ctx.createOscillator(); oscA.setPeriodicWave(wave);
    const oscB = ctx.createOscillator(); oscB.setPeriodicWave(wave);
    const oscSub = ctx.createOscillator(); oscSub.type = cfg.isEV ? 'sine' : 'triangle';
    const oscTop = ctx.createOscillator(); oscTop.type = 'triangle';

    const gA = ctx.createGain(); gA.gain.value = 0.42;
    const gB = ctx.createGain(); gB.gain.value = 0.38;
    const gSub = ctx.createGain(); gSub.gain.value = cfg.isEV ? 0.22 : 0;
    const gTop = ctx.createGain(); gTop.gain.value = cfg.isEV ? 0.04 : 0;

    // Micro-Combustion Cycle Jitter (low-passed noise lightly FM-modulating Bank B & Sub -> organic vibration!)
    const jitSrc = ctx.createBufferSource();
    jitSrc.buffer = this._noiseBuf; jitSrc.loop = true;
    const jitLP = ctx.createBiquadFilter();
    jitLP.type = 'lowpass'; jitLP.frequency.value = 95;
    const jitGain = ctx.createGain();
    jitGain.gain.value = cfg.isEV ? 1.5 : 0.5; // Subtle pitch vibration in Hz
    jitSrc.connect(jitLP); jitLP.connect(jitGain);
    jitGain.connect(oscB.frequency);
    jitGain.connect(oscTop.frequency);
    jitSrc.start();

    oscA.connect(gA); gA.connect(preMix);
    oscB.connect(gB); gB.connect(preMix);
    oscSub.connect(gSub); gSub.connect(preMix);
    oscTop.connect(gTop); gTop.connect(preMix);
    oscA.start(); oscB.start(); oscSub.start(); oscTop.start();

    // 1b. 收油時的空洞聲（半階諧波），和補油時的聲音交叉淡化
    const offWave = cfg.isEV ? this._makeEngineWave(ctx, [0, 1, 0.1]) : this._orderWave(ctx, cfg, true);
    const oscOff = ctx.createOscillator(); oscOff.setPeriodicWave(offWave); const gOff = ctx.createGain(); gOff.gain.value = 0; oscOff.connect(gOff); gOff.connect(f1); oscOff.start();
    // 1c. 每缸爆發力不同造成的粗糙感：低轉明顯、高轉糊成一片
    const rough = ctx.createGain(); rough.gain.value = 1; const roughOsc = ctx.createOscillator(); roughOsc.type = 'triangle'; const roughG = ctx.createGain(); roughG.gain.value = 0; roughOsc.connect(roughG); roughG.connect(rough.gain); roughOsc.start();
    // 1d. 排氣氣流：噪聲被點火脈衝開關，才有「撕裂」感
    const rasp = ctx.createBufferSource(); rasp.buffer = this._noiseBuf; rasp.loop = true; const raspBP = ctx.createBiquadFilter(); raspBP.type = 'bandpass'; raspBP.Q.value = 0.8; raspBP.frequency.value = 1400;
    const raspGate = ctx.createGain(); raspGate.gain.value = 0.0; const raspMod = ctx.createGain(); raspMod.gain.value = 0.5; oscSub.connect(raspMod); raspMod.connect(raspGate.gain); const gRasp = ctx.createGain(); gRasp.gain.value = 0;
    rasp.connect(raspBP); raspBP.connect(raspGate); raspGate.connect(gRasp); rasp.start();

    const cut = ctx.createGain(); // 換檔斷油：直接排在聲音時間軸上，長度不受畫面格數影響
    hpCut.connect(rough); gRasp.connect(rough); rough.connect(cut); cut.connect(cabin);
    let subA = null, subB = null, subG = null, tameLP = null, tamePk = null;
    if (cfg.sub || cfg.tame) { subA = ctx.createOscillator(); subA.type = 'sine'; subB = ctx.createOscillator(); subB.type = 'triangle'; const h = ctx.createGain(); h.gain.value = 0.5; subG = ctx.createGain(); subG.gain.value = 0; subA.connect(subG); subB.connect(h); h.connect(subG); subG.connect(rough); subA.start(); subB.start(); } // 低音層
    if (cfg.tame) { tameLP = ctx.createBiquadFilter(); tameLP.type = 'lowpass'; tameLP.Q.value = 0.5; tameLP.frequency.value = 6000; tamePk = ctx.createBiquadFilter(); tamePk.type = 'peaking'; tamePk.frequency.value = 1250; tamePk.Q.value = 0.8; cabin.connect(tameLP); tameLP.connect(tamePk); tamePk.connect(outGain); } else cabin.connect(outGain);

    // 2. Carbon Airbox Induction Throat Noise (opens wide directly with throttle behind helmet!)
    const intakeSrc = ctx.createBufferSource();
    intakeSrc.buffer = this._noiseBuf; intakeSrc.loop = true;
    const intakeBP = ctx.createBiquadFilter();
    intakeBP.type = 'bandpass'; intakeBP.frequency.value = 780; intakeBP.Q.value = 2.4;
    const intakeGain = ctx.createGain();
    intakeGain.gain.value = 0.0001;
    intakeSrc.connect(intakeBP); intakeBP.connect(intakeGain); intakeGain.connect(outGain);
    intakeSrc.start();

    // 3. Straight-Cut Sequential Gearbox Whine (authentic motorsport transmission whine tied to wheel speed!)
    const gearOsc = ctx.createOscillator();
    gearOsc.type = 'triangle';
    gearOsc.frequency.value = 420;
    const gearBP = ctx.createBiquadFilter();
    gearBP.type = 'bandpass'; gearBP.frequency.value = 950; gearBP.Q.value = 2.4;
    const gearGain = ctx.createGain();
    gearGain.gain.value = 0.0001;
    gearOsc.connect(gearBP); gearBP.connect(gearGain); gearGain.connect(outGain);
    gearOsc.start();

    // 4. Turbo / MGU-K High-Frequency Spool Whistle (active only on V6 Hybrid / 720S TT / EVs; 0 on NA V10/V12/Cosworth!)
    const turboOsc = ctx.createOscillator();
    turboOsc.type = 'sine';
    turboOsc.frequency.value = 2200;
    const turboGain = ctx.createGain();
    turboGain.gain.value = 0.0001;
    turboOsc.connect(turboGain); turboGain.connect(outGain);
    turboOsc.start();

    // 5. Onboard Helmet-Cam Aerodynamic Wind Rush & Road Spray Layer
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = this._noiseBuf; windSrc.loop = true;
    const windFilt = ctx.createBiquadFilter();
    windFilt.type = 'bandpass'; windFilt.frequency.value = 420; windFilt.Q.value = 0.9;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    const airF = ctx.createBiquadFilter(); airF.type = 'bandpass'; airF.frequency.value = 3600; airF.Q.value = 0.7; const airGain = ctx.createGain(); airGain.gain.value = 0.0001; windSrc.connect(airF); airF.connect(airGain); airGain.connect(this.master); this._kRate(airF);
    windSrc.connect(windFilt); windFilt.connect(windGain); windGain.connect(this.master);
    windSrc.start();

    // 6. Cornering Tire Load Friction Scrub Layer
    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = this._noiseBuf; tireSrc.loop = true;
    const tireFilt = ctx.createBiquadFilter();
    tireFilt.type = 'bandpass'; tireFilt.frequency.value = 1150; tireFilt.Q.value = 4.2;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0.0001;
    tireSrc.connect(tireFilt); tireFilt.connect(tireGain); tireGain.connect(this.master);
    tireSrc.start();

    // 7. Procedural Concrete/Marble Tunnel Vault Convolver Reverb Bus (booms inside all 5 tunnels!)
    const irLen = Math.floor(ctx.sampleRate * (this.lite ? 0.62 : 1.18));
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chd = irBuf.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const tFrac = i / irLen;
        const early = (i === Math.floor(ctx.sampleRate * 0.028) || i === Math.floor(ctx.sampleRate * 0.062)) ? 0.9 : 0;
        chd[i] = ((Math.random() * 2 - 1) * Math.pow(1 - tFrac, 2.2) * 0.50) + early;
      }
    }
    const tunnelConv = ctx.createConvolver();
    tunnelConv.buffer = irBuf;
    const tunnelRes = ctx.createBiquadFilter();
    tunnelRes.type = 'peaking'; tunnelRes.frequency.value = 280; tunnelRes.Q.value = 1.5; tunnelRes.gain.value = 7.5;
    const tunnelGain = ctx.createGain();
    tunnelGain.gain.value = 0.0001;
    // 回音很吃運算，進隧道才接上（見 updateEngine）
    tunnelConv.connect(tunnelRes);
    tunnelRes.connect(tunnelGain);
    tunnelGain.connect(this.master);

    // 8. Tactile FIA Kerb Strip Rumble Chatter
    const kerbOsc = ctx.createOscillator();
    kerbOsc.type = 'sawtooth'; kerbOsc.frequency.value = 34;
    const kerbFilt = ctx.createBiquadFilter();
    kerbFilt.type = 'lowpass'; kerbFilt.frequency.value = 215; kerbFilt.Q.value = 2.4;
    const kerbGain = ctx.createGain();
    kerbGain.gain.value = 0.0001;
    kerbOsc.connect(kerbFilt); kerbFilt.connect(kerbGain); kerbGain.connect(this.master);
    kerbOsc.start();

    // 9. Weighty Carbon-Ceramic Disc Brake Friction & Pad-Bite Layer (warm mechanical roar, zero shrill squeal!)
    const brakeSrc = ctx.createBufferSource();
    brakeSrc.buffer = this._noiseBuf; brakeSrc.loop = true;
    const brakeBP = ctx.createBiquadFilter();
    brakeBP.type = 'bandpass'; brakeBP.frequency.value = 540; brakeBP.Q.value = 1.6;
    const brakeLP = ctx.createBiquadFilter();
    brakeLP.type = 'lowpass'; brakeLP.frequency.value = 1450; brakeLP.Q.value = 0.8;
    const brakeGain = ctx.createGain();
    brakeGain.gain.value = 0.0001;
    brakeSrc.connect(brakeBP); brakeBP.connect(brakeLP); brakeLP.connect(brakeGain); brakeGain.connect(this.master);
    brakeSrc.start();

    const jitSrc2 = ctx.createBufferSource(); jitSrc2.buffer = this._noiseBuf; jitSrc2.loop = true; jitSrc2.playbackRate.value = 0.35; const jitLP2 = ctx.createBiquadFilter(); jitLP2.type = 'lowpass'; jitLP2.frequency.value = 38; const jitGain2 = ctx.createGain(); jitGain2.gain.value = 420; jitSrc2.connect(jitLP2); jitLP2.connect(jitGain2); jitSrc2.start();
    // 10. 輪胎：高頻尖叫（側滑／鎖死）＋低頻摩擦；路面滾動聲
    const sq = [0, 1].map((i) => { const o = ctx.createOscillator(); o.type = i ? 'triangle' : 'sawtooth'; o.frequency.value = 760; const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.Q.value = i ? 5 : 9; b.frequency.value = 900; const g = ctx.createGain(); g.gain.value = 0.0001; o.connect(b); b.connect(g); g.connect(this.master); o.start(); jitGain2.connect(o.frequency); return { o, b, g }; });
    const roadSrc = ctx.createBufferSource(); roadSrc.buffer = this._noiseBuf; roadSrc.loop = true; roadSrc.playbackRate.value = 0.6; const roadLP = ctx.createBiquadFilter(); roadLP.type = 'lowpass'; roadLP.frequency.value = 180; const roadGain = ctx.createGain(); roadGain.gain.value = 0.0001; roadSrc.connect(roadLP); roadLP.connect(roadGain); roadGain.connect(this.master); roadSrc.start();

    this.nodes = {
      subA, subB, subG, tameLP, tamePk,
      cut, oscOff, gOff, rough, roughOsc, roughG, rasp, raspBP, gRasp, cabin, sq, jitSrc2, roadSrc, roadLP, roadGain,
      oscA, oscB, oscSub, oscTop, gA, gB, gSub, gTop, jitSrc, jitGain,
      preMix, shaper, f1, f2, f3, toneLP, hpCut, outGain,
      intakeSrc, intakeBP, intakeGain,
      gearOsc, gearBP, gearGain,
      turboOsc, turboGain,
      windSrc, windFilt, windGain, airGain,
      tireSrc, tireFilt, tireGain,
      tunnelConv, tunnelRes, tunnelGain,
      kerbOsc, kerbFilt, kerbGain,
      brakeSrc, brakeBP, brakeLP, brakeGain,
    };
    // 濾波器係數每 128 個取樣算一次就夠，不必每個取樣重算
    for (const k in this.nodes) { const v = this.nodes[k]; if (v && v instanceof BiquadFilterNode) this._kRate(v); }
    for (const f of [deHarsh, warmLP, jitLP, jitLP2, sq[0].b, sq[1].b]) this._kRate(f);
    this._gl.clear(); this._tg.clear(); this._tLast = 0; this._tm = this._thS = this._rS = undefined; this._sf = 0; this._revOn = false; this._revOff = 0;
    this.running = true;
    this._blipBoost = 0;
    this._shiftCutUntil = 0;
    if (this.flags.engine) {
      const initG = Math.max(0.0001, (softStart ? 0.055 : 0.16) * (this.engineVol / 0.72));
      outGain.gain.setTargetAtTime(initG, ctx.currentTime, softStart ? 0.28 : 0.10);
    }
    if (this.flags.bgm) this.startBGM();
  }

  _kRate(f) { for (const k of ['frequency', 'Q', 'gain', 'detune']) { try { f[k].automationRate = 'k-rate'; } catch (_) {} } }

  updateEngine(rpmRatio, throttle, ersActive, drsActive, speedRatio, tireLoad = 0, slipstream = 0, tunnelBlend = 0, kerbIntensity = 0, gainScale = 1.0, pitLimiter = false, brakeAmount = 0) {
    if (!this.ctx || !this.nodes || !this.running) return;
    const now = this._clock(), dt = this._tLast ? Math.min(0.12, Math.max(0.001, now - this._tLast)) : this._dt; this._tLast = now;
    this._dt += (Math.min(0.07, dt) - this._dt) * 0.12; const fr = dt * 60; // 以每秒 60 格為準換算
    const cfg = this.cfg;
    const n = this.nodes;
    // 引擎有慣性：觸控的油門只有踩／放，直接套用會一直跳。補油稍慢、收油更慢，轉速也不瞬間跳動
    const raw = throttle, ease = (tau) => 1 - Math.exp(-dt / tau); this._thS = this._thS ?? throttle; this._thS += (throttle - this._thS) * ease(throttle > this._thS ? 0.09 : 0.26); throttle = this._thS;
    if (this._sf > rpmRatio) { rpmRatio = this._sf; this._sf -= dt * 0.16; } else this._sf = 0; // 升檔後音高只落一階，不會整個掉下去
    this._rS = this._rS ?? rpmRatio; this._rS += (rpmRatio - this._rS) * ease(rpmRatio > this._rS ? 0.075 : 0.055); rpmRatio = this._rS;

    // Decay transient downshift rev-match blip smoothly
    this._blipBoost = Math.max(0, this._blipBoost * Math.pow(0.84, fr) - 0.006 * fr);
    const r = Math.max(0.04, Math.min(1.06, rpmRatio + this._blipBoost));
    let rpm = cfg.idleRpm + r * (cfg.maxRpm - cfg.idleRpm);
    if (cfg.tame) { const m = cfg.tame, u = Math.max(0, Math.min(1, (speedRatio - m.from) / (m.to - m.from))), goal = Math.max(u * u * (3 - 2 * u), 0.62 * (1 - throttle) * Math.min(1, speedRatio * 6)); /* 收油、降檔時也不尖 */ this._tm = this._tm === undefined ? goal : this._tm + (goal - this._tm) * ease(0.18); const k = this._tm; rpm *= 1 - m.pitch * k; this._to(n.tameLP.frequency, 6000 * (m.lp / 6000) ** k, now, 0.05); this._to(n.tamePk.gain, m.cut * k, now, 0.05); }

    // Authentic Cylinder Firing Fundamental: f = (cylinders / 2) * (RPM / 60)
    // Example: Ferrari F1-2000 V10 @ 18,500 RPM => 5 * (18500 / 60) = 1,541.7 Hz banshee scream!
    const fFire = (cfg.pulsesPerRev * rpm) / 60.0;

    // Ignition-cut brief dip right during upshift spark-cut (45ms crisp "BRAAAP-[cut]-BRAAAP!")
    const load = 0.38 + throttle * 0.62;

    // Subtle rev-limiter flutter only right at redline (smooth steady hum on Pit Limiter — zero harsh chop!)
    const lim = !cfg.isEV && r > 1.018, limiterChop = lim ? 0.84 : 1.0; // 紅線的抖動改由 roughOsc 產生，不受畫面格數影響

    // Master Engine Output Gain (warm, comfortable loudness — never shrill or blaring!)
    const standstillIdle = (speedRatio < 0.02 && throttle < 0.06) ? 0.52 : 1.0;
    const pitCalm = pitLimiter ? 0.80 : 1.0;
    const engScale = this.engineVol / 0.72;
    const targetGain = this.flags.engine
      ? Math.max(0.0001, (0.105 + 0.105 * load + (ersActive ? 0.02 : 0)) * limiterChop * standstillIdle * pitCalm * Math.max(0.15, gainScale) * engScale * (cfg.isEV ? 1.7 : 2.5 * (cfg.level || 1)))
      : 0.0001;
    this._to(n.outGain.gain, targetGain, now, 0.028);

    // Smooth exhaust saturation under full throttle (warm rounded warmth, never brittle clipping!)
    this._to(n.preMix.gain, 0.48 + throttle * 0.44, now, 0.028);

    // Update exact multi-order engine frequencies (razor-fast 14ms response for instant downshift blips!)
    const half = rpm / 120, base = cfg.isEV ? fFire : half; // 內燃機以半轉為基頻
    this._glide(n.oscA.frequency, base, now);
    this._glide(n.oscB.frequency, base * (cfg.isEV ? cfg.bankDetune : 1.0022), now);
    this._glide(n.oscSub.frequency, fFire * cfg.subRatio, now);
    this._glide(n.oscTop.frequency, fFire * 1.998, now);

    if (n.subG) { const k = cfg.tame ? cfg.tame.sub * this._tm : cfg.sub; this._glide(n.subA.frequency, fFire * 0.5, now); this._glide(n.subB.frequency, fFire * 0.25, now); this._to(n.subG.gain, k * (0.35 + 0.65 * throttle) * (ersActive ? 1.35 : 1), now, 0.04); }

    // 負載層次：補油飽滿、收油空洞；低轉粗糙；排氣撕裂聲隨油門與轉速
    const ld = this._ld = (this._ld ?? 0) + (throttle - (this._ld ?? 0)) * (1 - Math.pow(0.65, fr));
    this._to(n.gA.gain, 0.16 + 0.27 * ld, now, 0.03); this._to(n.gB.gain, (cfg.isEV ? 0.13 + 0.26 * ld : 0.08 + 0.13 * ld), now, 0.03);
    this._glide(n.oscOff.frequency, cfg.isEV ? fFire * 0.5 : half, now); this._to(n.gOff.gain, cfg.isEV ? 0 : (1 - ld) * (0.10 + 0.18 * r), now, 0.05);
    this._glide(n.roughOsc.frequency, lim ? 21 : rpm / 120, now); this._to(n.roughG.gain, cfg.isEV ? 0 : lim ? 0.30 : (0.34 - 0.27 * Math.min(1, r * 1.15)) * (1.15 - 0.45 * ld), now, 0.05);
    this._to(n.gRasp.gain, 0, now, 0.03); this._to(n.raspBP.frequency, Math.min(3000, 700 + fFire * 1.7), now, 0.03);
    this._to(n.cabin.gain, this.view === 'cockpit' ? -9 : (this.view === 'chase' || this.view === 'rear' ? 2.5 : 0), now, 0.1);
    // 渦輪車收油洩壓
    if (NOISE.wind && cfg.turboLevel > 0 && !cfg.isEV && this.flags.sfx && throttle < 0.1 && this._lastThrottle > 0.6 && r > 0.5 && now - this._bovAt > 0.7) { this._bovAt = now; this._noise(now, 0.26, { f: 3400, f1: 900, q: 1.1, gain: 0.10, attack: 0.01, out: this.master }); }

    // Gentle warm upper harmonic swell (never piercing!)
    const screamZone = Math.pow(Math.max(0, r - 0.40) / 0.60, 1.5);
    this._to(n.gTop.gain, cfg.isEV ? 0.035 * (0.55 + throttle * 0.45) : 0, now, 0.028);
    this._to(n.jitGain.gain, cfg.isEV ? 1.2 : 0.35 + r * 0.5, now, 0.04);

    // Warm Dynamic Low-Pass Exhaust Filter capped at 3.5 kHz for silky fatigue-free listening!
    const cutoff = cfg.isEV ? Math.min(3500, 1150 + fFire * (1.75 + throttle * 1.35) + screamZone * 850) : Math.min(cfg.warm ? 9000 : 5200, (1500 + r * 2300 + throttle * 1400) * (cfg.warm ? cfg.warm / 2750 : 1));
    this._to(n.toneLP.frequency, cutoff, now, 0.025);

    // Carbon Airbox Induction Throat Roar (warm chest-mid resonance)
    const intakeLvl = (NOISE.intake && !cfg.isEV && this.flags.engine)
      ? Math.max(0.0001, (0.012 + throttle * 0.055) * (0.4 + r * 0.7) * (cfg.steep ? 0.45 : 0.8))
      : 0.0001;
    this._to(n.intakeGain.gain, intakeLvl, now, 0.03);
    this._to(n.intakeBP.frequency, Math.min(1450, 420 + fFire * 0.82), now, 0.03);

    // Subtle Straight-Cut Sequential Gearbox Whine (warm mid-band, capped <= 1.65 kHz!)
    const spd = Math.max(0, Math.min(1.2, speedRatio));
    if (spd > 0.04 && this.flags.engine) {
      const gFreq = Math.min(1650, 340 + spd * 1180);
      const gVol = cfg.gearWhine * Math.min(1.0, spd * 1.5) * (throttle < 0.2 ? 1.15 : 0.80);
      this._glide(n.gearOsc.frequency, gFreq, now);
      this._to(n.gearBP.frequency, gFreq, now, 0.028);
      this._to(n.gearGain.gain, Math.max(0.0001, gVol), now, 0.04);
    } else {
      this._to(n.gearGain.gain, 0.0001, now, 0.04);
    }

    // Gentle Turbo / MGU-K Spool Hum (kept below 2.8 kHz so never piercing!)
    if (cfg.turboLevel > 0 && this.flags.engine) {
      const tFreq = Math.min(2800, 1250 + r * 1250 + (ersActive ? 280 : 0) + spd * 260);
      const tVol = cfg.turboLevel * (0.25 + throttle * 0.75 + (ersActive ? 0.35 : 0)) * Math.min(1, r * 1.2);
      this._glide(n.turboOsc.frequency, tFreq, now);
      this._to(n.turboGain.gain, Math.max(0.0001, tVol), now, 0.05);
    } else {
      this._to(n.turboGain.gain, 0.0001, now, 0.05);
    }

    // Throttle-Off Exhaust Overrun Burble & Crackles (authentic F1 off-throttle header pops!)
    if (raw >= 0.28) this._liftAt = now;
    if (!cfg.isEV && this.flags.sfx && raw < 0.12 && r > 0.44 && speedRatio > 0.25) {
      if (this._lastThrottle >= 0.28) {
        if (now - this._popAt > 1.8 && r > 0.7 && !cfg.sub && !cfg.tame) this._playExhaustPop(cfg.steep ? 0.16 : 0.34); // 收油偶爾一聲，不連發
      }
      this._overrunTimer -= dt;
      if (this._overrunTimer <= 0) {
        this._overrunTimer = 0.30 + Math.random() * 0.45;
        if (!cfg.steep && now - (this._liftAt || 0) < 1.2 && Math.random() < cfg.crackleProb && now - this._popAt > 0.28) {
          this._playExhaustPop(0.14 + Math.random() * 0.14);
        }
      }
    }
    this._lastThrottle = raw;

    // Onboard Helmet-Cam Wind Rush (gentle aerodynamic whisper, never harsh)
    const wGain = NOISE.wind && this.flags.sfx
      ? Math.max(0.0001, Math.pow(Math.max(0, spd - 0.28), 1.65) * (0.14 + (drsActive ? 0.04 : 0) + slipstream * 0.06))
      : 0.0001;
    this._to(n.windGain.gain, wGain, now, 0.05);
    this._to(n.windFilt.frequency, 260 + spd * 1050 + (drsActive ? 200 : 0), now, 0.05);

    const sp1 = Math.min(1, spd); this._to(n.roadGain.gain, NOISE.road && this.flags.sfx ? Math.max(0.0001, sp1 * 1.25) : 0.0001, now, 0.06); this._to(n.roadLP.frequency, 80 + spd * 95, now, 0.06); this._to(n.airGain.gain, NOISE.wind && this.flags.sfx ? Math.max(0.0001, sp1 * sp1 * 0.075) : 0.0001, now, 0.08);
    // Tire Load Friction Scrub
    const tl = Math.max(0, Math.min(1, tireLoad));
    this._to(n.tireGain.gain, this.flags.sfx ? Math.max(0.0001, tl * NOISE.tyre) : 0.0001, now, 0.035);
    this._to(n.tireFilt.frequency, 980 + tl * 680, now, 0.045);

    // Concrete/Marble Tunnel Vault Reverb Resonance (booms realistically inside all 5 tunnels!)
    const tb = Math.max(0, Math.min(1, tunnelBlend));
    const revGain = this.flags.engine ? Math.max(0.0001, tb * (0.34 + 0.36 * load) * engScale) : 0.0001;
    this._to(n.tunnelGain.gain, revGain, now, 0.06);

    if (tb > 0.01) { this._revOff = now + 1.3; if (!this._revOn) { this._revOn = true; n.hpCut.connect(n.tunnelConv); } } else if (this._revOn && now > this._revOff) { this._revOn = false; try { n.hpCut.disconnect(n.tunnelConv); } catch (_) {} }

    // Tactile Kerb Chatter Rumble
    const ki = Math.max(0, Math.min(1, kerbIntensity));
    this._to(n.kerbGain.gain, this.flags.sfx ? Math.max(0.0001, ki * 0.25) : 0.0001, now, 0.02);
    this._to(n.kerbOsc.frequency, 24 + spd * 44, now, 0.025);

    // Weighty Carbon-Ceramic Brake Disc Bite Friction (strong tactile braking feedback without shrillness!)
    if (n.brakeGain && n.brakeBP) {
      const bAmt = Math.max(0, Math.min(1, brakeAmount));
      const bForce = (bAmt > 0.08 && spd > 0.06) ? bAmt * Math.min(1.0, spd * 1.8) : 0;
      const bVol = this.flags.sfx ? Math.max(0.0001, bForce * NOISE.brake) : 0.0001;
      this._to(n.brakeGain.gain, bVol, now, 0.025);
      this._to(n.brakeBP.frequency, 340 + spd * 520 + bAmt * 140, now, 0.03);
    }
  }

  // 輪胎聲：slide 側滑、lock 鎖死、spin 空轉、scrub 推頭（皆 0..1）、v 車速 m/s
  setTyres({ slide = 0, lock = 0, spin = 0, scrub = 0, v = 0 } = {}) {
    if (!this.nodes || !this.ctx) return;
    const t = this._clock(), on = this.flags.sfx ? 1 : 0, mv = Math.min(1, v / 14), [a, b] = this.nodes.sq;
    const howl = Math.min(1, Math.max(slide * 0.95, scrub * 0.55, spin * 0.75)) * Math.max(mv, spin * 0.8), lk = lock * mv;
    const base = 560 + 190 * Math.min(1, v / 60) + 90 * slide;
    this._to(a.o.frequency, lk > 0.2 ? 980 + v * 3.5 : base, t, 0.05); this._to(a.b.frequency, lk > 0.2 ? 1500 : base * 1.9, t, 0.05);
    this._to(b.o.frequency, base * 1.31, t, 0.06); this._to(b.b.frequency, base * 1.31, t, 0.06);
    this._to(a.g.gain, Math.max(0.0001, on * (howl * 0.13 + lk * 0.30)), t, howl + lk > 0.05 ? 0.03 : 0.09);
    this._to(b.g.gain, Math.max(0.0001, on * howl * 0.15), t, howl > 0.05 ? 0.04 : 0.10);
  }

  // 對手引擎：最近的三台，含距離衰減、左右聲道與都卜勒
  setRivals(list) {
    const ctx = this.ctx; if (!ctx || !this.nodes) return; const t = this._clock();
    if (!this._riv) this._riv = [];
    for (let i = 0; i < (this.lite ? 2 : 3); i++) {
      const q = list[i]; let v = this._riv[i];
      if (q && (!v || v.prof !== q.profile)) {
        if (v) this._killRival(v); const cfg = engineCfg(q.profile), o = ctx.createOscillator(), lp = ctx.createBiquadFilter(), g = ctx.createGain(), sp = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
        o.setPeriodicWave(cfg.isEV ? this._makeEngineWave(ctx, cfg.harmonics) : this._orderWave(ctx, cfg)); lp.type = 'lowpass'; lp.Q.value = 0.6; lp.frequency.value = 900; this._kRate(lp); g.gain.value = 0.0001; o.connect(lp); lp.connect(g); if (sp) { g.connect(sp); sp.connect(this.master); } else g.connect(this.master); o.start();
        v = this._riv[i] = { o, lp, g, sp, cfg, prof: q.profile };
      }
      if (!v) continue;
      if (!q) { this._to(v.g.gain, 0.0001, t, 0.12); continue; }
      const rpm = v.cfg.idleRpm + q.rpm * (v.cfg.maxRpm - v.cfg.idleRpm), dop = 340 / Math.max(200, 340 + q.vr); // vr：遠離為正
      this._glide(v.o.frequency, (v.cfg.isEV ? v.cfg.pulsesPerRev * rpm / 60 : rpm / 120) * dop, t); this._to(v.lp.frequency, Math.max(380, 2600 - q.dist * 34), t, 0.05);
      this._to(v.g.gain, this.flags.engine ? Math.max(0.0001, 0.17 * (0.55 + 0.45 * q.throttle) / (1 + (q.dist / 7) ** 1.7) * (this.engineVol / 0.72)) : 0.0001, t, 0.05); if (v.sp) this._to(v.sp.pan, q.pan, t, 0.05);
    }
  }
  _killRival(v) { this._gl.delete(v.o.frequency); try { v.o.stop(); v.g.disconnect(); } catch (_) {} }
  _stopRivals() { for (const v of this._riv || []) if (v) this._killRival(v); this._riv = []; }

  _playExhaustPop(strength = 0.5) {
    if (!this.flags.sfx || !this.ctx || !this._noiseBuf) return;
    const ctx = this.ctx;
    const now = ctx.currentTime;
    const amp = Math.max(0.12, Math.min(1.0, strength)); this._popAt = this._clock();

    // Dry crisp titanium exhaust crack (band-passed impulse noise + low-mid thump!)
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 340 + Math.random() * 520;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18 * amp, now + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.048 + Math.random() * 0.028);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(now, Math.random() * 1.4, 0.09);

    // Punchy low header thump
    const th = ctx.createOscillator();
    th.type = 'triangle';
    th.frequency.setValueAtTime(165 + Math.random() * 55, now);
    th.frequency.exponentialRampToValueAtTime(52, now + 0.045);
    const thG = ctx.createGain();
    thG.gain.setValueAtTime(0.20 * amp, now);
    thG.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    th.connect(thG); thG.connect(this.master);
    th.start(now); th.stop(now + 0.055);
  }

  playShift(up = true, rpmRatio = 0.8) {
    // Authentic F1 Sequential Paddle Shift:
    //  - Upshift: 45ms ignition-cut torque interrupt + sharp unburnt-fuel exhaust BANG!
    //  - Downshift: rapid auto-blip rev-matching spike ("BAP-BAP-BAP-BAP!") + mechanical dog-ring snap!
    if (!this.ctx || !this.running) return;
    const now = this._clock();
    if (this.cfg && this.cfg.isEV) {
      // Subtle clean mechanical shift click for EVs
      this.playTone(up ? 520 : 380, 0.035, 'triangle', 0.06, up ? 740 : 260);
      return;
    }
    if (up) {
      this._sf = (this._rS ?? rpmRatio) * 0.80;
      const n = this.nodes; if (n && now > this._shiftCutUntil) { const g = n.cut.gain, d = this.lite ? 0.76 : 0.66; g.cancelScheduledValues(now); g.setValueAtTime(1, now); g.linearRampToValueAtTime(d, now + 0.008); g.setValueAtTime(d, now + 0.034); g.linearRampToValueAtTime(1, now + 0.066); this._shiftCutUntil = now + 0.09; }
      if (this.flags.sfx) {
        this._playExhaustPop(this.cfg.isEV ? 0.24 : 0.12);
      }
    } else {
      // Crisp Ferrari F1-2000 rapid sequential downshift rev-match throttle blip!
      this._blipBoost = Math.min(0.05, this._blipBoost + 0.03);
      if (this.flags.sfx) {
        this._playExhaustPop(0.12);
        // Subtle metallic sequential gearbox dog-ring clunk
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'triangle';
        o.frequency.setValueAtTime(240, now);
        o.frequency.exponentialRampToValueAtTime(92, now + 0.032);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.036);
        o.connect(g); g.connect(this.master);
        o.start(now); o.stop(now + 0.04);
      }
    }
  }

  fadeOutAndStopEngine(fadeSec = 0.32) {
    // Smoothly silence engine, wind, tire, kerb & tunnel buses so ZERO lingering drone remains on Finish!
    this.running = false;
    this.stopBGM(); this._stopRivals();
    if (!this.nodes) return;
    const n = this.nodes;
    this.nodes = null;
    if (this.ctx) {
      const now = this.ctx.currentTime;
      for (const gn of [n.outGain, n.windGain, n.tireGain, n.kerbGain, n.tunnelGain, n.brakeGain, n.roadGain, n.sq[0].g, n.sq[1].g]) {
        if (!gn) continue;
        try {
          gn.gain.cancelScheduledValues(now);
          gn.gain.setValueAtTime(Math.max(0.0001, gn.gain.value), now);
          gn.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
        } catch (_) {}
      }
    }
    setTimeout(() => {
      try {
        for (const s of [n.oscA, n.oscB, n.oscSub, n.oscTop, n.jitSrc, n.intakeSrc, n.gearOsc, n.turboOsc, n.windSrc, n.tireSrc, n.kerbOsc, n.brakeSrc, n.oscOff, n.roughOsc, n.rasp, n.jitSrc2, n.roadSrc, n.sq[0].o, n.sq[1].o, n.subA, n.subB]) {
          if (s) s.stop();
        }
        for (const gn of [n.outGain, n.windGain, n.tireGain, n.kerbGain, n.tunnelGain, n.brakeGain, n.roadGain, n.sq[0].g, n.sq[1].g]) {
          if (gn) gn.disconnect();
        }
      } catch (_) {}
    }, Math.round((fadeSec + 0.06) * 1000));
  }

  setPaused(paused) {
    this._gl.forEach((q) => { q.t = Math.min(q.t, 0); }); this._tg.clear(); this._tLast = 0;
    this.setScrape(0); if (paused) this.setRivals([]);
    if (!this.ctx || !this.nodes) return;
    const now = this.ctx.currentTime;
    const n = this.nodes;
    if (paused) {
      for (const gn of [n.outGain, n.windGain, n.tireGain, n.kerbGain, n.tunnelGain, n.brakeGain, n.roadGain, n.sq[0].g, n.sq[1].g]) {
        if (!gn) continue;
        try { gn.gain.setTargetAtTime(0.0001, now, 0.03); } catch (_) {}
      }
      this.stopBGM();
    } else if (this.running) {
      if (this.flags.engine && n.outGain) n.outGain.gain.setTargetAtTime(Math.max(0.0001, 0.16 * (this.engineVol / 0.72)), now, 0.05);
      if (this.flags.bgm) this.startBGM();
    }
  }

  stopEngine() {
    this.setScrape(0);
    this.running = false;
    this.stopBGM(); this._stopRivals();
    if (!this.nodes) return;
    const n = this.nodes;
    this.nodes = null;
    try {
      for (const s of [n.oscA, n.oscB, n.oscSub, n.oscTop, n.jitSrc, n.intakeSrc, n.gearOsc, n.turboOsc, n.windSrc, n.tireSrc, n.kerbOsc, n.brakeSrc, n.oscOff, n.roughOsc, n.rasp, n.jitSrc2, n.roadSrc, n.sq[0].o, n.sq[1].o, n.subA, n.subB]) {
        if (s) s.stop();
      }
      for (const gn of [n.outGain, n.windGain, n.tireGain, n.kerbGain, n.tunnelGain, n.brakeGain, n.roadGain, n.sq[0].g, n.sq[1].g]) {
        if (gn) gn.disconnect();
      }
    } catch (_) {}
  }

  playPitStopSFX() {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const wheelGun = (delay, baseFreq) => {
      setTimeout(() => {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        const o = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        o.type = 'sawtooth';
        o.frequency.setValueAtTime(baseFreq, now);
        o.frequency.exponentialRampToValueAtTime(baseFreq * 1.65, now + 0.14);
        o.frequency.exponentialRampToValueAtTime(baseFreq * 0.72, now + 0.24);
        g.gain.setValueAtTime(0.001, now);
        g.gain.linearRampToValueAtTime(0.18, now + 0.02);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.26);
        o.connect(g); g.connect(this.master);
        o.start(now); o.stop(now + 0.28);
      }, delay);
    };
    wheelGun(220, 620);
    wheelGun(520, 680);
    wheelGun(1180, 740);
    wheelGun(1520, 810);
    setTimeout(() => this.playStartBeep(true), 2150);
  }

  playTone(freq, dur, type = 'sine', gainVal = 0.14, slideTo = null) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    // Soft 8ms attack prevents harsh piercing digital click!
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gainVal, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(this.master);
    o.start(now); o.stop(now + dur + 0.02);
  }

  playStartBeep(isGo = false) {
    // Gentle, comfortable F1 broadcast start-light tones (~10 dB softer so never jarring!)
    if (isGo) {
      this.playTone(880, 0.24, 'sine', 0.070);
      setTimeout(() => this.playTone(1174.66, 0.20, 'sine', 0.048), 55);
    } else {
      this.playTone(440, 0.11, 'sine', 0.052);
    }
  }

  playDRS(opening) {
    // Crisp pneumatic hydraulic DRS flap actuator click + subtle airflow shift (not arcade laser!)
    if (!this.flags.sfx) return;
    this.playTone(opening ? 760 : 540, 0.055, 'triangle', 0.055, opening ? 1120 : 380);
  }

  playERS() {
    if (this.ctx) { const t = this._clock(); if (t - this._ersAt < 0.5) return; this._ersAt = t; }
    this.playTone(420, 0.15, 'sine', 0.065, 1280);
  }

  playTireScreech(intensity = 0.25) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx || !this._noiseBuf) return;
    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this._noiseBuf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1480 + Math.random() * 280;
    bp.Q.value = 6.5;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(Math.min(0.16, intensity * 0.40), now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(now, Math.random() * 1.2, 0.15);
  }

  _noise(now, dur, { type = 'bandpass', f = 1000, f1 = null, q = 1, gain = 0.3, attack = 0.002, out, offset = Math.random() * 1.3 }) {
    const ctx = this.ctx, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = this._noiseBuf; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, now); if (f1) b.frequency.exponentialRampToValueAtTime(f1, now + dur);
    g.gain.setValueAtTime(0.0001, now); g.gain.linearRampToValueAtTime(gain, now + attack); g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    n.connect(b); b.connect(g); g.connect(out); n.start(now, offset, dur + 0.05);
  }

  // 撞擊聲分層：低頻重擊、鈑金擠壓、碳纖斷裂、碎片落地。材質決定各層比例
  playCrash(dv, material = 'concrete', pan = 0) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure(); if (!ctx || !this._noiseBuf) return;
    const now = ctx.currentTime + 0.001, a = Math.min(1, Math.max(0.12, dv / 20)), soft = material === 'tyre_wall', metal = material === 'car';
    const bus = ctx.createGain(), sp = ctx.createStereoPanner ? ctx.createStereoPanner() : null; bus.gain.value = 0.95;
    if (sp) { sp.pan.value = pan; bus.connect(sp); sp.connect(this.master); } else bus.connect(this.master);
    const o = ctx.createOscillator(), og = ctx.createGain(); o.type = 'sine';
    o.frequency.setValueAtTime(soft ? 92 : 128 - a * 30, now); o.frequency.exponentialRampToValueAtTime(soft ? 38 : 30, now + 0.16 + a * 0.16);
    og.gain.setValueAtTime(0.0001, now); og.gain.linearRampToValueAtTime(0.95 * a, now + 0.004); og.gain.exponentialRampToValueAtTime(0.0001, now + 0.24 + a * 0.26);
    o.connect(og); og.connect(bus); o.start(now); o.stop(now + 0.6);
    this._noise(now, 0.10 + a * 0.12, { type: 'lowpass', f: soft ? 420 : 2400, f1: soft ? 120 : 240, q: 0.7, gain: 0.85 * a, out: bus });
    if (!soft) {
      this._noise(now + 0.004, 0.16 + a * 0.30, { f: metal ? 1250 : 820, f1: metal ? 520 : 340, q: 1.8, gain: 0.55 * a, out: bus });
      for (let i = 0, n = Math.round((2 + a * 7) * (this.lite ? 0.6 : 1)); i < n; i++) this._noise(now + 0.012 + Math.random() * (0.05 + a * 0.20), 0.018 + Math.random() * 0.03, { type: 'highpass', f: 2600 + Math.random() * 3200, q: 0.8, gain: (0.16 + Math.random() * 0.3) * a, attack: 0.001, out: bus });
      if (metal) for (const f of [410, 677, 1130]) { const r = ctx.createOscillator(), g = ctx.createGain(); r.type = 'triangle'; r.frequency.value = f * (0.94 + Math.random() * 0.12); g.gain.setValueAtTime(0.10 * a, now); g.gain.exponentialRampToValueAtTime(0.0001, now + 0.10 + Math.random() * 0.16); r.connect(g); g.connect(bus); r.start(now); r.stop(now + 0.3); }
    }
    if (dv > 6) for (let i = 0, n = Math.round((4 + a * 12) * (this.lite ? 0.5 : 1)); i < n; i++) this._noise(now + 0.20 + Math.random() * 1.15, 0.012 + Math.random() * 0.03, { f: 1900 + Math.random() * 4600, q: 7, gain: (0.05 + Math.random() * 0.11) * a, attack: 0.001, out: bus });
  }

  // 連續摩擦聲：貼牆多久就響多久，音高隨滑動速度
  setScrape(level, pan = 0, material = 'concrete') {
    const ctx = this.ctx; if (!ctx || !this._noiseBuf) return;
    if (!this._scr) {
      if (level < 0.02) return;
      const n = ctx.createBufferSource(), b1 = ctx.createBiquadFilter(), b2 = ctx.createBiquadFilter(), g = ctx.createGain(), sp = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
      n.buffer = this._noiseBuf; n.loop = true; b1.type = 'bandpass'; b1.Q.value = 1.3; b2.type = 'peaking'; b2.Q.value = 9; b2.gain.value = 17; g.gain.value = 0.0001;
      n.connect(b1); b1.connect(b2); b2.connect(g); if (sp) { g.connect(sp); sp.connect(this.master); } else g.connect(this.master); n.start(); this._scr = { n, b1, b2, g, sp };
    }
    const q = this._scr, t = ctx.currentTime, soft = material === 'tyre_wall', on = this.flags.sfx ? level : 0;
    q.g.gain.setTargetAtTime(Math.max(0.0001, on * (soft ? 0.16 : 0.24)), t, on > 0.02 ? 0.012 : 0.05);
    q.b1.frequency.setTargetAtTime(soft ? 420 : 900 + level * 1500, t, 0.03); q.b2.frequency.setTargetAtTime(soft ? 300 : 2100 + level * 1700 + Math.random() * 320, t, 0.02); if (q.sp) q.sp.pan.setTargetAtTime(pan, t, 0.02);
  }

  playCone(k = 0.5) { this.playTone(210 + Math.random() * 60, 0.09, 'triangle', 0.10 + k * 0.10, 110); if (this.ctx && this._noiseBuf && this.flags.sfx) this._noise(this.ctx.currentTime, 0.05, { f: 950, q: 2, gain: 0.12 + k * 0.12, out: this.master }); }

  playLapChime(isBest = false) {
    const notes = isBest ? [523.25, 659.25, 783.99, 1046.5] : [440, 554.37, 659.25];
    notes.forEach((f, idx) => {
      setTimeout(() => this.playTone(f, 0.15, 'sine', 0.065), idx * 75);
    });
  }

  startBGM() {
    if (this.bgmTimer || !this.flags.bgm) return;
    const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42];
    this.bgmTimer = setInterval(() => {
      if (!this.running || !this.flags.bgm || !this.ctx) return;
      const now = this.ctx.currentTime;
      const freq = bassNotes[this.bgmStep % bassNotes.length];
      this.bgmStep++;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(freq, now);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(240, now);
      g.gain.setValueAtTime(0.055, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.22);
    }, 240);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
