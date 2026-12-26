// TAICHUNG GP — Multi-Era Procedural Web Audio Engine & Race SFX Synthesizer
export class RaceAudio {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.flags = { engine: true, sfx: true, bgm: true, radio: true };
    this.running = false;
    this.profile = 'v6_hybrid';
    this.nodes = null;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      return this.ctx;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.42;
    this.master.connect(this.ctx.destination);
    return this.ctx;
  }

  setFlag(key, val) {
    this.flags[key] = !!val;
    if (key === 'engine' && this.nodes) {
      this.nodes.outGain.gain.setTargetAtTime(this.flags.engine && this.running ? 0.24 : 0.0001, this.ctx.currentTime, 0.06);
    }
    if (key === 'bgm') {
      if (this.flags.bgm && this.running) this.startBGM();
      else this.stopBGM();
    }
  }

  startEngine(profile = 'v6_hybrid') {
    const ctx = this.ensure();
    if (!ctx) return;
    this.profile = profile;
    if (this.nodes) this.stopEngine();

    const outGain = ctx.createGain();
    outGain.gain.value = this.flags.engine ? 0.001 : 0.0001;
    outGain.connect(this.master);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 950;
    filter.Q.value = 2.8;
    filter.connect(outGain);

    // Primary harmonic oscillator
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const osc3 = ctx.createOscillator(); // ERS / turbo / V10 upper harmonic
    const g1 = ctx.createGain();
    const g2 = ctx.createGain();
    const g3 = ctx.createGain();

    if (profile === 'v10_scream') {
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc3.type = 'triangle';
      g1.gain.value = 0.42;
      g2.gain.value = 0.30;
      g3.gain.value = 0.26;
      filter.Q.value = 4.2;
    } else if (profile === 'v8_tt') {
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc3.type = 'sine';
      g1.gain.value = 0.46;
      g2.gain.value = 0.22;
      g3.gain.value = 0.14;
      filter.Q.value = 2.2;
    } else if (profile === 'cosworth_v8') {
      // 1970s 3.0L Naturally Aspirated Cosworth DFV V8 raw metallic bark!
      osc1.type = 'sawtooth';
      osc2.type = 'square';
      osc3.type = 'sawtooth';
      g1.gain.value = 0.44;
      g2.gain.value = 0.24;
      g3.gain.value = 0.22;
      filter.Q.value = 3.4;
    } else if (profile === 'ferrari_v12') {
      // 5.5L Ferrari V12 Le Mans GT1 howling musical symphony!
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc3.type = 'triangle';
      g1.gain.value = 0.40;
      g2.gain.value = 0.32;
      g3.gain.value = 0.26;
      filter.Q.value = 3.8;
    } else if (profile === 'ev_hyper' || profile === 'cyber_turbine') {
      osc1.type = 'sine';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      g1.gain.value = 0.30;
      g2.gain.value = 0.24;
      g3.gain.value = 0.34;
      filter.Q.value = 5.5;
    } else {
      // v6_hybrid
      osc1.type = 'sawtooth';
      osc2.type = 'triangle';
      osc3.type = 'sine';
      g1.gain.value = 0.44;
      g2.gain.value = 0.26;
      g3.gain.value = 0.18;
      filter.Q.value = 3.0;
    }

    osc1.connect(g1); g1.connect(filter);
    osc2.connect(g2); g2.connect(filter);
    osc3.connect(g3); g3.connect(filter);

    osc1.start();
    osc2.start();
    osc3.start();

    // Continuous Filtered Wind-Rush & Cornering Tire-Load Noise (visceral speed & G-force resistance feel!)
    const nBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const nd = nBuf.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = nBuf; windSrc.loop = true;
    const windFilt = ctx.createBiquadFilter();
    windFilt.type = 'bandpass'; windFilt.frequency.value = 420; windFilt.Q.value = 1.2;
    const windGain = ctx.createGain();
    windGain.gain.value = 0.0001;
    windSrc.connect(windFilt); windFilt.connect(windGain); windGain.connect(this.master);
    windSrc.start();

    const tireSrc = ctx.createBufferSource();
    tireSrc.buffer = nBuf; tireSrc.loop = true;
    const tireFilt = ctx.createBiquadFilter();
    tireFilt.type = 'bandpass'; tireFilt.frequency.value = 1150; tireFilt.Q.value = 4.5;
    const tireGain = ctx.createGain();
    tireGain.gain.value = 0.0001;
    tireSrc.connect(tireFilt); tireFilt.connect(tireGain); tireGain.connect(this.master);
    tireSrc.start();

    // Tunnel Metallic Concrete Vault Reverb (Procedural Convolver IR + Low-Mid Resonance!)
    const irLen = Math.floor(ctx.sampleRate * 1.15);
    const irBuf = ctx.createBuffer(2, irLen, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const chd = irBuf.getChannelData(ch);
      for (let i = 0; i < irLen; i++) {
        const tFrac = i / irLen;
        const early = (i === Math.floor(ctx.sampleRate * 0.032) || i === Math.floor(ctx.sampleRate * 0.068)) ? 0.85 : 0;
        chd[i] = ((Math.random() * 2 - 1) * Math.pow(1 - tFrac, 2.3) * 0.48) + early;
      }
    }
    const tunnelConv = ctx.createConvolver();
    tunnelConv.buffer = irBuf;
    const tunnelRes = ctx.createBiquadFilter();
    tunnelRes.type = 'peaking'; tunnelRes.frequency.value = 260; tunnelRes.Q.value = 1.6; tunnelRes.gain.value = 7.5;
    const tunnelGain = ctx.createGain();
    tunnelGain.gain.value = 0.0001;
    filter.connect(tunnelConv);
    tunnelConv.connect(tunnelRes);
    tunnelRes.connect(tunnelGain);
    tunnelGain.connect(this.master);

    // Tactile FIA Kerb Strip Rumble Generator ("Brrr-Da-Da-Da" speed-synced low-frequency chatter!)
    const kerbOsc = ctx.createOscillator();
    kerbOsc.type = 'sawtooth'; kerbOsc.frequency.value = 34;
    const kerbFilt = ctx.createBiquadFilter();
    kerbFilt.type = 'lowpass'; kerbFilt.frequency.value = 210; kerbFilt.Q.value = 2.4;
    const kerbGain = ctx.createGain();
    kerbGain.gain.value = 0.0001;
    kerbOsc.connect(kerbFilt); kerbFilt.connect(kerbGain); kerbGain.connect(this.master);
    kerbOsc.start();

    this.nodes = {
      osc1, osc2, osc3, g1, g2, g3, filter, outGain,
      windSrc, windFilt, windGain, tireSrc, tireFilt, tireGain,
      tunnelConv, tunnelRes, tunnelGain, kerbOsc, kerbFilt, kerbGain,
    };
    this.running = true;
    if (this.flags.engine) {
      outGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.12);
    }
    if (this.flags.bgm) this.startBGM();
  }

  updateEngine(rpmRatio, throttle, ersActive, drsActive, speedRatio, tireLoad = 0, slipstream = 0, tunnelBlend = 0, kerbIntensity = 0) {
    if (!this.ctx || !this.nodes || !this.running) return;
    const now = this.ctx.currentTime;
    const r = Math.max(0.05, Math.min(1.12, rpmRatio));
    const load = 0.55 + throttle * 0.45;
    const targetGain = this.flags.engine ? (0.14 + 0.13 * load + (ersActive ? 0.04 : 0)) : 0.0001;
    this.nodes.outGain.gain.setTargetAtTime(targetGain, now, 0.05);

    // Tunnel Echo / Reverb Resonance (dramatic reverberating exhaust scream inside all 5 tunnels!)
    if (this.nodes.tunnelGain) {
      const tb = Math.max(0, Math.min(1, tunnelBlend));
      const revGain = this.flags.engine ? Math.max(0.0001, tb * (0.28 + 0.32 * load)) : 0.0001;
      this.nodes.tunnelGain.gain.setTargetAtTime(revGain, now, 0.07);
    }
    // Kerb Rumble Sound (speed-modulated tactile chatter over red-white apex kerbs!)
    if (this.nodes.kerbGain && this.nodes.kerbOsc) {
      const ki = Math.max(0, Math.min(1, kerbIntensity));
      const kGain = this.flags.sfx ? Math.max(0.0001, ki * 0.24) : 0.0001;
      this.nodes.kerbGain.gain.setTargetAtTime(kGain, now, 0.025);
      this.nodes.kerbOsc.frequency.setTargetAtTime(22 + Math.max(0, speedRatio) * 44, now, 0.03);
    }

    // High-speed aerodynamic wind rush rising strongly past 180 km/h (with DRS / Slipstream roar!)
    if (this.nodes.windGain) {
      const spd = Math.max(0, Math.min(1.2, speedRatio));
      const wGain = this.flags.sfx ? Math.max(0.0001, Math.pow(Math.max(0, spd - 0.32), 1.8) * (0.19 + (drsActive ? 0.06 : 0) + slipstream * 0.08)) : 0.0001;
      this.nodes.windGain.gain.setTargetAtTime(wGain, now, 0.06);
      this.nodes.windFilt.frequency.setTargetAtTime(280 + spd * 1450 + (drsActive ? 320 : 0), now, 0.06);
    }
    // Cornering G-force tire load friction hiss/rumble
    if (this.nodes.tireGain) {
      const tl = Math.max(0, Math.min(1, tireLoad));
      const tGain = this.flags.sfx ? Math.max(0.0001, tl * 0.14) : 0.0001;
      this.nodes.tireGain.gain.setTargetAtTime(tGain, now, 0.04);
      this.nodes.tireFilt.frequency.setTargetAtTime(980 + tl * 680, now, 0.05);
    }

    if (this.profile === 'v10_scream') {
      const f = 145 + r * 540;
      this.nodes.osc1.frequency.setTargetAtTime(f, now, 0.03);
      this.nodes.osc2.frequency.setTargetAtTime(f * 1.502, now, 0.03);
      this.nodes.osc3.frequency.setTargetAtTime(f * 2.5, now, 0.03);
      this.nodes.filter.frequency.setTargetAtTime(900 + r * 3600 * load, now, 0.04);
    } else if (this.profile === 'v8_tt') {
      const f = 58 + r * 205;
      this.nodes.osc1.frequency.setTargetAtTime(f, now, 0.03);
      this.nodes.osc2.frequency.setTargetAtTime(f * 0.5, now, 0.03);
      this.nodes.osc3.frequency.setTargetAtTime(520 + r * 1450 + (ersActive ? 260 : 0), now, 0.04);
      this.nodes.filter.frequency.setTargetAtTime(480 + r * 1800 * load, now, 0.04);
    } else if (this.profile === 'cosworth_v8') {
      const f = 92 + r * 310;
      this.nodes.osc1.frequency.setTargetAtTime(f, now, 0.03);
      this.nodes.osc2.frequency.setTargetAtTime(f * 0.502, now, 0.03);
      this.nodes.osc3.frequency.setTargetAtTime(f * 1.335, now, 0.03);
      this.nodes.filter.frequency.setTargetAtTime(720 + r * 2650 * load, now, 0.04);
    } else if (this.profile === 'ferrari_v12') {
      const f = 112 + r * 390;
      this.nodes.osc1.frequency.setTargetAtTime(f, now, 0.03);
      this.nodes.osc2.frequency.setTargetAtTime(f * 1.50, now, 0.03);
      this.nodes.osc3.frequency.setTargetAtTime(f * 2.002, now, 0.03);
      this.nodes.filter.frequency.setTargetAtTime(840 + r * 3200 * load, now, 0.04);
    } else if (this.profile === 'ev_hyper' || this.profile === 'cyber_turbine') {
      const base = this.profile === 'cyber_turbine' ? 210 : 160;
      const f = base + speedRatio * 520 + r * 380;
      this.nodes.osc1.frequency.setTargetAtTime(f, now, 0.03);
      this.nodes.osc2.frequency.setTargetAtTime(f * 1.498, now, 0.03);
      this.nodes.osc3.frequency.setTargetAtTime(f * 2.25 + (ersActive ? 340 : 0), now, 0.03);
      this.nodes.filter.frequency.setTargetAtTime(1100 + speedRatio * 3400, now, 0.04);
    } else {
      // v6_hybrid
      const f = 88 + r * 295;
      this.nodes.osc1.frequency.setTargetAtTime(f, now, 0.03);
      this.nodes.osc2.frequency.setTargetAtTime(f * 1.5, now, 0.03);
      this.nodes.osc3.frequency.setTargetAtTime(420 + r * 1380 + (ersActive ? 420 : 0) + (drsActive ? 140 : 0), now, 0.04);
      this.nodes.filter.frequency.setTargetAtTime(620 + r * 2400 * load, now, 0.04);
    }
  }

  stopEngine() {
    this.running = false;
    this.stopBGM();
    if (!this.nodes) return;
    try {
      this.nodes.osc1.stop();
      this.nodes.osc2.stop();
      this.nodes.osc3.stop();
      if (this.nodes.windSrc) this.nodes.windSrc.stop();
      if (this.nodes.tireSrc) this.nodes.tireSrc.stop();
      if (this.nodes.kerbOsc) this.nodes.kerbOsc.stop();
      if (this.nodes.tunnelGain) this.nodes.tunnelGain.disconnect();
      this.nodes.outGain.disconnect();
    } catch (_) {}
    this.nodes = null;
  }

  playPitStopSFX() {
    // Authentic F1 2.2s Pneumatic Air-Wrench Tire Change Sequence (Zzzt-Zzzt! ... Zzzt-Zzzt! -> Release!)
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
    wheelGun(220, 620);  // Unbolt old tires
    wheelGun(520, 680);
    wheelGun(1180, 740); // Bolt new tires
    wheelGun(1520, 810);
    setTimeout(() => this.playStartBeep(true), 2150); // Green release light!
  }

  playTone(freq, dur, type = 'sine', gainVal = 0.22, slideTo = null) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, now);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    g.gain.setValueAtTime(gainVal, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(this.master);
    o.start(now); o.stop(now + dur + 0.02);
  }

  playStartBeep(isGo = false) {
    if (isGo) {
      this.playTone(987.77, 0.34, 'triangle', 0.30);
      setTimeout(() => this.playTone(1318.5, 0.26, 'sine', 0.22), 55);
    } else {
      this.playTone(440, 0.16, 'square', 0.16);
    }
  }

  playDRS(opening) {
    this.playTone(opening ? 520 : 720, 0.18, 'triangle', 0.16, opening ? 1180 : 420);
  }

  playERS() {
    this.playTone(320, 0.24, 'sine', 0.18, 1280);
  }

  playShift(up = true) {
    this.playTone(up ? 280 : 190, 0.065, 'sawtooth', 0.12, up ? 420 : 120);
  }

  playTireScreech(intensity = 0.25) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.14;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 1480 + Math.random() * 280;
    bp.Q.value = 6.5;
    const g = ctx.createGain();
    g.gain.value = Math.min(0.16, intensity * 0.4);
    src.connect(bp); bp.connect(g); g.connect(this.master);
    src.start(now);
  }

  playCollision(intensity = 0.6) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const amp = Math.max(0.25, Math.min(1.0, intensity));

    // 1. Sub-bass physical chassis thud (gives real weight & punch on impact!)
    const sub = ctx.createOscillator();
    const subG = ctx.createGain();
    sub.type = 'triangle';
    sub.frequency.setValueAtTime(118 + amp * 42, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 0.19);
    subG.gain.setValueAtTime(0.45 * amp, now);
    subG.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    sub.connect(subG); subG.connect(this.master);
    sub.start(now); sub.stop(now + 0.24);

    // 2. Carbon-fiber & steel crunch burst
    const dur = 0.24;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (ctx.sampleRate * 0.055));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filt = ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.frequency.value = 680 + amp * 540;
    filt.Q.value = 1.4;
    const g = ctx.createGain();
    g.gain.value = Math.min(0.55, 0.24 + amp * 0.34);
    src.connect(filt); filt.connect(g); g.connect(this.master);
    src.start(now);
  }

  playMetalScrape(intensity = 0.5) {
    if (!this.flags.sfx) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const now = ctx.currentTime;
    const dur = 0.11;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.sin((i / data.length) * Math.PI);
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const hp = ctx.createBiquadFilter();
    hp.type = 'bandpass';
    hp.frequency.value = 2100 + Math.random() * 900;
    hp.Q.value = 3.2;
    const g = ctx.createGain();
    g.gain.value = Math.min(0.24, 0.08 + intensity * 0.18);
    src.connect(hp); hp.connect(g); g.connect(this.master);
    src.start(now);
  }

  playLapChime(isPurple = false) {
    const notes = isPurple ? [587.3, 880, 1174.6] : [523.2, 659.2, 784.0];
    notes.forEach((f, idx) => setTimeout(() => this.playTone(f, 0.18, 'triangle', 0.18), idx * 75));
  }

  startBGM() {
    if (this.bgmTimer || !this.flags.bgm) return;
    const bassSeq = [55, 55, 65.4, 55, 73.4, 73.4, 65.4, 49.0];
    const arpSeq  = [220, 261.6, 329.6, 392.0, 329.6, 261.6, 293.6, 246.9];
    this.bgmTimer = setInterval(() => {
      if (!this.flags.bgm || !this.running || !this.ctx || this.ctx.state !== 'running') return;
      const now = this.ctx.currentTime;
      const step = this.bgmStep++ % 8;
      // Pulsing motorsport synth bass
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(bassSeq[step], now);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(340, now);
      f.frequency.exponentialRampToValueAtTime(140, now + 0.16);
      g.gain.setValueAtTime(0.085, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      o.connect(f); f.connect(g); g.connect(this.master);
      o.start(now); o.stop(now + 0.19);

      if (step % 2 === 0) {
        const a = this.ctx.createOscillator();
        const ag = this.ctx.createGain();
        a.type = 'triangle';
        a.frequency.setValueAtTime(arpSeq[step], now);
        ag.gain.setValueAtTime(0.04, now);
        ag.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        a.connect(ag); ag.connect(this.master);
        a.start(now); a.stop(now + 0.15);
      }
    }, 215);
  }

  stopBGM() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
