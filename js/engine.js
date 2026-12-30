// TAICHUNG GP — Main 3D WebGL Engine, 360° Interactive Paddock Garage, Split-Screen & Broadcast HUD
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { VEHICLES, TIRES, AI_ROSTER, CAM_MODES, ATMOSPHERES, DIFFICULTIES, CIRCUITS, RELAY_ORDER, RELAY_POINTS } from './config.js?v=ai2';
import { TaichungCircuit } from './track.js?v=real1';
import { ModelBank, RaceVFX, Racer } from './car.js?v=real1';
import { RaceAudio } from './audio.js?v=real1';
import { WORLD_ATMOS, skyEnvironment } from './realism.js?v=real1';
import { PostFX } from './postfx.js?v=real1';
import { collideCars, loadMasses } from './impact.js?v=real1';

const PB_KEY = 'taichung_gp_pb_v1';
const RELAY_PB_KEY = 'taichung_gp_relay_pb_v2';
const RELAY_SAVE_KEY = 'taichung_gp_relay_save_v2';
const RACING_LINE_KEY = 'taichung_gp_racing_line_v1';
const VOL_KEY = 'taichung_gp_vol_v2';
const DELTA_KEY = 'taichung_gp_delta_v1';
const DELTA_BUCKETS = 200;
const QUALITY_KEY = 'taichung_gp_quality_v1';

function fmtTime(sec) {
  if (sec === null || sec === undefined || !isFinite(sec)) return '--:--.---';
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const ms = Math.floor((sec - Math.floor(sec)) * 1000);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

class TaichungGPGame {
  constructor() {
    this.canvas = document.getElementById('gl-canvas');
    this.fxCanvas = document.getElementById('speedfx-canvas');
    this.fxCtx = this.fxCanvas ? this.fxCanvas.getContext('2d') : null;
    if (this.fxCanvas) {
      this.fxCanvas.width = window.innerWidth;
      this.fxCanvas.height = window.innerHeight;
    }
    this._camShakePhase = 0;
    this._camGBack = 0;
    this._camGLat = 0;
    this._camRoll = 0;
    this._impactFlash = 0;
    this._hitFx = 0; this._hitDx = 0; this._slowmo = 0; this._kick = new THREE.Vector3(); this._kickV = new THREE.Vector3(); this._trauma = 0;
    this._tunnelBlend = 0;
    this._wasInTunnel = false;
    this._tunnelExitFlash = 0;
    this._splashAngle = 0.62;
    this.renderer = new THREE.WebGLRenderer({ canvas: this.canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.post = new PostFX(this.renderer);
    this.quality = 'auto';
    this._resScale = 1;
    this._perf = { t: 0, n: 0, step: 0 };
    this.scene = new THREE.Scene();
    this.cameraP1 = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 3200);
    this.cameraP2 = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 0.2, 2800);
    this.garageCam = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 150);
    const narrow = (window.innerWidth / Math.max(1, window.innerHeight)) < 1.38;
    this.garageCam.position.set(narrow ? 5.9 : 4.8, narrow ? 2.35 : 2.05, narrow ? 6.4 : 5.2);

    this.controls = new OrbitControls(this.garageCam, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.target.set(0, 0.55, 0);
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 12.5;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.autoRotate = true;
    this.controls.autoRotateSpeed = 1.1;

    this.loader = new GLTFLoader();
    this.models = new ModelBank(this.loader);
    this.audio = new RaceAudio();
    this.vfx = new RaceVFX(this.scene);

    // State
    this.screen = 'splash'; // splash | garage | countdown | racing | paused | finished
    this.selectedVehicleId = 'tc26';
    this.selectedLiveryIdx = 0;
    this.selectedTireId = 'soft';
    this.selectedMode = 'gp'; // gp | tt | split
    this.selectedLaps = 3;
    this.selectedGrid = 6;
    this.selectedDiff = 'strong';
    this.selectedAtmos = 'night';
    this.selectedCircuitId = 'taichung';
    this.p2VehicleId = 'mclaren720s';
    this.relay = null; // Active 6-Stage Taiwan Relay Championship state

    this.garageDRSOpen = false;
    this.garageDoorsOpen = false;
    this.garageDoorsAnim = 0;
    this.garageDRSAnim = 0;
    this.garageRig = null;

    this.camModeIdx = 0; // T-Cam default
    this.racers = [];
    this.p1 = null;
    this.p2 = null;
    this.raceTime = 0;
    this.countdownTimer = 0;
    this.countdownLit = 0;

    // Ghost recording & playback (Time Trial)
    this.ghostRig = null;
    this.ghostSamples = [];
    this.curGhostRec = [];
    this.ghostRecTimer = 0;

    // Input state (Keyboard + Interactive On-Screen Wheel/Pedals + Automatic Hardware Gamepad/Wheel API)
    this.keys = {};
    this.simCtrl = { throttle: 0, brake: 0, steerLeft: 0, steerRight: 0, dragSteer: 0, dragging: false, drs: false, ers: false };

    loadMasses();
    this._setupLighting();
    this._setupShowroomIBL();
    this._setupGarageShowroom();
    this.track = new TaichungCircuit(this.scene, this.loader);
    this.track.group.visible = false;
    this.applyAtmosphere('night');

    this._bindUI();
    this._bindRaceUI();
    this._bindKeys();
    this._refreshRelayResumeUI();
    this._initShowroomCar();

    window.addEventListener('resize', () => this._onResize());
    this.clock = new THREE.Clock();
    this._loop();
  }

  _setupLighting() {
    this.ambLight = new THREE.AmbientLight(0x5d82c2, 0.42);
    this.scene.add(this.ambLight);
    this.hemiLight = new THREE.HemisphereLight(0x6296e8, 0x0d1220, 0.52);
    this.scene.add(this.hemiLight);

    // Primary Shadow-Casting Key Light (tight 44m frustum tracks P1 for razor-sharp car & wing self-shadows!)
    this.sunLight = new THREE.DirectionalLight(0xdcecff, 2.35);
    this.sunLight.position.set(-32, 48, 26);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.set(1024, 1024);
    this.sunLight.shadow.camera.near = 4;
    this.sunLight.shadow.camera.far = 140;
    const d = 22;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);
    this._sunOffset = new THREE.Vector3(-32, 48, 26);

    // Crisp Cool Rim Light opposing key light (sculpts sharp automotive body creases, diffusers & chrome rims!)
    this.rimLight = new THREE.DirectionalLight(0x7cc8ff, 1.35);
    this.rimLight.position.set(42, 22, -36);
    this.scene.add(this.rimLight);

    // Subtle forward road grazing lamp (never washes out car crevices!)
    this.carFloodLight = new THREE.PointLight(0xeef6ff, 18, 65, 1.5);
    this.carFloodLight.position.set(0, 10, 0);
    this.scene.add(this.carFloodLight);

    // 真正會照亮路面與護牆的頭燈（只給 P1，夜間與隧道開啟）
    this.headSpot = new THREE.SpotLight(0xfff1dc, 0, 110, 0.46, 1.0, 1.15);
    this.scene.add(this.headSpot, this.headSpot.target);

    // Dynamic Crimson Wet-Road Brake Light Glow right behind Player 1's rear diffuser!
    this.brakeGlowLight = new THREE.PointLight(0xff1408, 0, 11, 1.8);
    this.brakeGlowLight.position.set(0, 0.65, 0);
    this.scene.add(this.brakeGlowLight);
  }

  applyAtmosphere(id) {
    this.selectedAtmos = id;
    if (this.track && this.track.setAtmosphere) this.track.setAtmosphere(id);
    if (this.showroomEnv) this._setWorldLighting(!!this._worldRace && !!this.track);
  }

  // 車庫維持攝影棚光；上賽道時換成和天空一致的光線、霧與反射
  _setWorldLighting(race) {
    this._worldRace = race;
    if (!race) {
      const a = ATMOSPHERES[this.selectedAtmos] || ATMOSPHERES.night;
      this.scene.environment = this.showroomEnv; this.scene.environmentIntensity = 1.28;
      this.scene.background = new THREE.Color(a.skyTop);
      this.scene.fog = null;
      this.ambLight.color.setHex(a.ambientColor); this.ambLight.intensity = a.ambientIntensity;
      this.hemiLight.color.setHex(a.hemiSky); this.hemiLight.groundColor.setHex(a.hemiGround); this.hemiLight.intensity = a.hemiIntensity;
      this.sunLight.color.setHex(a.sunColor); this.sunLight.intensity = a.sunIntensity;
      this.rimLight.intensity = 1.35; this.carFloodLight.intensity = 18; this.headSpot.intensity = 0;
      this.renderer.toneMappingExposure = a.exposure;
      this._setShadowRange(22);
      return;
    }
    const w = WORLD_ATMOS[this.selectedAtmos] || WORLD_ATMOS.night;
    this.scene.background = null;
    this.scene.fog = new THREE.FogExp2(new THREE.Color(w.hor), w.fog);
    if (this._raceEnv) this._raceEnv.dispose();
    this._raceEnv = skyEnvironment(this.renderer, this.track.sky);
    this.scene.environment = this._raceEnv.texture; this.scene.environmentIntensity = w.env;
    this.vfx.impact.setLight(1 - 0.72 * w.night);
    this.ambLight.color.set(w.hemiSky); this.ambLight.intensity = w.amb;
    this.hemiLight.color.set(w.hemiSky); this.hemiLight.groundColor.set(w.hemiGround); this.hemiLight.intensity = w.hemi;
    this.sunLight.color.set(w.keyColor); this.sunLight.intensity = w.key;
    this.rimLight.intensity = w.rim; this.carFloodLight.intensity = 0;
    this.renderer.toneMappingExposure = w.exposure;
    this._sunOffset.set(...w.sunPos).normalize().multiplyScalar(110);
    this._setShadowRange(this.quality === 'low' ? 30 : 58);
  }

  _setShadowRange(d) {
    const s = this.sunLight.shadow, c = s.camera, want = this.quality === 'low' ? 1024 : 2048;
    c.left = -d; c.right = d; c.top = d; c.bottom = -d; c.near = 2; c.far = 260; c.updateProjectionMatrix();
    s.normalBias = d > 30 ? 0.06 : 0.025; s.bias = -0.0004;
    if (s.mapSize.x !== want) { s.mapSize.set(want, want); if (s.map) { s.map.dispose(); s.map = null; } }
    this._shadowD = d;
  }

  // 陰影範圍往車頭方向推，並對齊貼圖格點避免邊緣抖動
  _aimSun(pos, yaw) {
    const d = this._shadowD || 22, k = d > 25 ? d * 0.55 : 0, t = this.sunLight.target.position, g = (2 * d) / this.sunLight.shadow.mapSize.x * 4;
    t.set(Math.round((pos.x - Math.sin(yaw) * k) / g) * g, pos.y || 0, Math.round((pos.z - Math.cos(yaw) * k) / g) * g);
    this.sunLight.position.copy(t).add(this._sunOffset);
    this.sunLight.target.updateMatrixWorld();
  }

  setQuality(q) {
    this.quality = q;
    this._resScale = 1; this._perf = { t: 0, n: 0, step: 0 };
    this._applyQuality();
    try { localStorage.setItem(QUALITY_KEY, q); } catch (_) {}
  }

  _applyQuality() {
    const q = this.quality, cap = q === 'low' ? 1 : (q === 'high' ? 2 : 1.5);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, cap) * this._resScale);
    this.post.enabled = q !== 'low';
    this.post.samples = q === 'low' || this._perf.step >= 4 ? 0 : 4;
    this.post.bloom = this._perf.step < 5;
    if (this._worldRace !== undefined) this._setShadowRange(this._worldRace ? (q === 'low' ? 30 : 58) : 22);
  }

  // 自動畫質：連續 1.5 秒低於約 42 FPS 就降一級，不會自己升回去以免畫面跳動
  _watchPerf(rawDt) {
    if (this.quality !== 'auto' || this._perfHold || document.hidden) return;
    const p = this._perf; p.t += rawDt; p.n++;
    if (p.t < 1.5) return;
    const avg = p.t / p.n; p.t = 0; p.n = 0;
    if (avg > 0.024 && p.step < 6) {
      p.step++; this._resScale = [1, 0.85, 0.72, 0.62, 0.62, 0.55, 0.5][p.step]; this._applyQuality();
    }
  }

  _setupShowroomIBL() {
    // High-Contrast HDR-Style Automotive Reflection Dome (PMREMGenerator)
    // Deep velvety obsidian sky contrasting with intense unclamped linear HDR light arches & city horizon ribbons —
    // THE secret behind liquid metallic clearcoat reflections instead of dull toy plastic!
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x04070f);

    // Dark atmospheric horizon band dome
    const domeGeo = new THREE.SphereGeometry(48, 24, 16);
    const dc = document.createElement('canvas'); dc.width = 512; dc.height = 256;
    const dg = dc.getContext('2d');
    const gr = dg.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0.00, '#02040a');
    gr.addColorStop(0.38, '#081226');
    gr.addColorStop(0.49, '#1b3158');
    gr.addColorStop(0.52, '#101828');
    gr.addColorStop(1.00, '#05070c');
    dg.fillStyle = gr; dg.fillRect(0, 0, 512, 256);
    // Distant Taichung 7th-District skyline reflection bokeh dashes along the equator
    for (let i = 0; i < 90; i++) {
      const bx = Math.random() * 512;
      const by = 114 + Math.random() * 20;
      const warm = Math.random() > 0.42;
      dg.fillStyle = warm ? 'rgba(255,210,130,0.85)' : 'rgba(110,225,255,0.85)';
      dg.fillRect(bx, by, 3 + Math.random() * 9, 2 + Math.random() * 6);
    }
    const dTex = new THREE.CanvasTexture(dc);
    dTex.colorSpace = THREE.SRGBColorSpace;
    envScene.add(new THREE.Mesh(domeGeo, new THREE.MeshBasicMaterial({ map: dTex, side: THREE.BackSide })));

    // Unclamped Linear HDR Motorsport Light Strips & Overhead Light Arches (produces crisp liquid white highlight ribbons!)
    const addHDRStrip = (rgb, pos, scale, rot = [0, 0, 0]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(1, 1),
        new THREE.MeshBasicMaterial({ color: new THREE.Color(rgb[0], rgb[1], rgb[2]), side: THREE.DoubleSide })
      );
      m.position.set(...pos);
      m.scale.set(...scale);
      m.rotation.set(...rot);
      envScene.add(m);
    };
    // Crisp narrow overhead stadium/showroom light tubes (carves liquid specular lines across curved fenders & roof!)
    addHDRStrip([4.8, 5.2, 5.8], [0, 14, 0],       [28, 1.8, 1], [Math.PI / 2, 0, 0]);
    addHDRStrip([3.8, 4.4, 5.2], [0, 12, -9],      [24, 1.3, 1], [Math.PI / 2.8, 0, 0]);
    addHDRStrip([4.2, 4.0, 3.6], [0, 12,  9],      [24, 1.3, 1], [-Math.PI / 2.8, 0, 0]);
    // Dramatic diagonal automotive studio side light-bars (creates glossy S-curve reflections on doors & sidepods!)
    addHDRStrip([0.9, 3.4, 4.6], [-18, 4.8, 0],    [30, 1.6, 1], [0, Math.PI / 2, 0.08]);
    addHDRStrip([3.6, 2.5, 1.4], [ 18, 4.6, 0],    [30, 1.4, 1], [0, -Math.PI / 2, -0.08]);
    // Thin horizon specular rim accents
    addHDRStrip([2.6, 3.2, 4.2], [0, 2.2, -20],    [26, 0.9, 1], [0, 0, 0]);
    addHDRStrip([2.4, 2.8, 3.8], [0, 2.2,  20],    [26, 0.9, 1], [0, Math.PI, 0]);

    const envRT = pmrem.fromScene(envScene, 0.025);
    this.showroomEnv = envRT.texture;
    this.scene.environment = envRT.texture;
    this.scene.environmentIntensity = 1.28;
    pmrem.dispose();
  }

  _setupGarageShowroom() {
    this.garageGroup = new THREE.Group();
    this.scene.add(this.garageGroup);

    // Reflective dark motorsport showroom floor & illuminated cyan turntable ring!
    const floor = new THREE.Mesh(
      new THREE.CircleGeometry(28, 48),
      new THREE.MeshStandardMaterial({ color: 0x090e18, roughness: 0.24, metalness: 0.48 })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.garageGroup.add(floor);

    const plinth = new THREE.Mesh(
      new THREE.CylinderGeometry(3.7, 3.9, 0.14, 48),
      new THREE.MeshStandardMaterial({ color: 0x101622, roughness: 0.20, metalness: 0.62 })
    );
    plinth.position.y = 0.07;
    plinth.receiveShadow = true;
    this.garageGroup.add(plinth);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(3.72, 0.035, 10, 64),
      new THREE.MeshBasicMaterial({ color: 0x00e5ff })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.145;
    this.garageGroup.add(ring);

    const ring2 = new THREE.Mesh(
      new THREE.TorusGeometry(4.35, 0.025, 8, 64),
      new THREE.MeshBasicMaterial({ color: 0xe10600 })
    );
    ring2.rotation.x = Math.PI / 2;
    ring2.position.y = 0.03;
    this.garageGroup.add(ring2);

    // Dedicated Showroom Studio 3-Point Lights
    const key = new THREE.SpotLight(0xffffff, 85, 28, Math.PI * 0.35, 0.45);
    key.position.set(4, 9, 5);
    this.garageGroup.add(key);

    const rimCyan = new THREE.PointLight(0x00e5ff, 34, 18);
    rimCyan.position.set(-5.5, 2.8, 3.5);
    this.garageGroup.add(rimCyan);

    const rimRed = new THREE.PointLight(0xff3818, 28, 18);
    rimRed.position.set(5.5, 2.4, -4.5);
    this.garageGroup.add(rimRed);

    this.carStageHolder = new THREE.Group();
    this.carStageHolder.position.y = 0.14;
    this.garageGroup.add(this.carStageHolder);
  }

  async _initShowroomCar() {
    await this._showGarageVehicle(this.selectedVehicleId, this.selectedLiveryIdx, this.selectedTireId);
    // Background preload other 4 Blender GLBs so switching is instantaneous!
    this.models.preloadAll().catch(() => {});
  }

  async _showGarageVehicle(vehicleId, liveryIdx, tireId) {
    const reqId = (this._garageReqId = (this._garageReqId || 0) + 1);
    this.selectedVehicleId = vehicleId;
    this.selectedLiveryIdx = liveryIdx;
    this.selectedTireId = tireId;
    const spec = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];

    // Update UI immediately so swatch highlight responds instantaneously!
    this._renderGarageUI(spec);

    const rig = await this.models.instantiate(vehicleId, liveryIdx, tireId, false, true);
    if (reqId !== this._garageReqId) return; // Discard stale async load on fast clicks!

    while (this.carStageHolder.children.length) {
      this.carStageHolder.remove(this.carStageHolder.children[0]);
    }
    this.garageDRSOpen = false;
    this.garageDoorsOpen = false;
    this.garageDRSAnim = 0;
    this.garageDoorsAnim = 0;

    this.garageRig = rig;
    this.carStageHolder.add(rig.root);
  }

  _renderGarageUI(spec) {
    // Highlight selected car card
    document.querySelectorAll('.car-card').forEach((el) => {
      el.classList.toggle('selected', el.dataset.id === spec.id);
    });
    document.getElementById('car-desc').textContent = spec.desc;
    document.getElementById('stat-speed').style.width = `${spec.stats.speed}%`;
    document.getElementById('stat-speed-v').textContent = spec.stats.speed;
    document.getElementById('stat-accel').style.width = `${spec.stats.accel}%`;
    document.getElementById('stat-accel-v').textContent = spec.stats.accel;
    document.getElementById('stat-hand').style.width = `${spec.stats.handling}%`;
    document.getElementById('stat-hand-v').textContent = spec.stats.handling;
    document.getElementById('stat-aero').style.width = `${spec.stats.aero}%`;
    document.getElementById('stat-aero-v').textContent = spec.stats.aero;

    // Livery swatches
    const swWrap = document.getElementById('livery-swatches');
    swWrap.innerHTML = '';
    spec.liveries.forEach((liv, idx) => {
      const btn = document.createElement('button');
      btn.className = `swatch ${idx === this.selectedLiveryIdx ? 'active' : ''}`;
      btn.title = liv.name;
      btn.style.background = liv.glow
        ? `linear-gradient(135deg, ${liv.color} 45%, ${liv.glow} 100%)`
        : liv.color;
      btn.onclick = () => this._showGarageVehicle(spec.id, idx, this.selectedTireId);
      swWrap.appendChild(btn);
    });
    document.getElementById('livery-name').textContent = (spec.liveries[this.selectedLiveryIdx] || spec.liveries[0]).name;

    // Show or hide Butterfly Doors button (McLaren 720S Spider)
    const doorsBtn = document.getElementById('btn-toggle-doors');
    doorsBtn.classList.toggle('hidden', !spec.hasDoors);
    doorsBtn.classList.remove('active');
    document.getElementById('btn-toggle-drs').classList.remove('active');

    // Personal Best display
    const pb = this._loadPB();
    document.getElementById('pb-display').textContent = pb ? `個人最速圈：${fmtTime(pb.bestLap)} (${pb.car})` : '個人最速圈：尚無紀錄';
  }

  _bindUI() {
    // Build 6-Track Taiwan Grand Prix Selector with Miniature Artwork Thumbnails & Featured Preview Banner!
    const circuitList = document.getElementById('circuit-list');
    if (circuitList) {
      CIRCUITS.forEach((ct) => {
        const card = document.createElement('div');
        card.className = `circuit-card ${ct.id === this.selectedCircuitId ? 'selected' : ''}`;
        card.dataset.circuit = ct.id;
        const regCls = ct.region === '花東' ? 'east' : (ct.region === '中部' ? 'mid' : (ct.region === '南部' ? 'south' : ''));
        card.innerHTML = `
          <img class="circuit-thumb" src="${ct.thumbUrl}?v=relay1" alt="${ct.name}" />
          <div class="circuit-info">
            <div class="circuit-top">
              <span class="circuit-name">${ct.name}</span>
              <span class="circuit-reg ${regCls}">${ct.region}</span>
            </div>
            <div class="circuit-sub">${ct.subtitle}</div>
          </div>
        `;
        card.onclick = () => this.selectCircuit(ct.id);
        circuitList.appendChild(card);
      });
      this._updateCircuitPreview(CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0]);
    }

    // Build Vehicle Cards
    const carList = document.getElementById('car-list');
    const p2Sel = document.getElementById('p2-car-select');
    const relayCarSel = document.getElementById('relay-next-car');
    VEHICLES.forEach((v) => {
      const card = document.createElement('div');
      card.className = 'car-card';
      card.dataset.id = v.id;
      card.innerHTML = `
        <div class="car-card-top">
          <span class="car-card-name">${v.name}</span>
          <span class="car-card-era">${v.era}</span>
        </div>
        <div class="car-card-sub">${v.subtitle}</div>
      `;
      card.onclick = () => this._showGarageVehicle(v.id, 0, this.selectedTireId);
      carList.appendChild(card);

      const opt = document.createElement('option');
      opt.value = v.id;
      opt.textContent = `${v.name} — ${v.subtitle}`;
      if (v.id === this.p2VehicleId) opt.selected = true;
      p2Sel.appendChild(opt);

      if (relayCarSel) {
        const ropt = document.createElement('option');
        ropt.value = v.id;
        ropt.textContent = `${v.name} — ${v.subtitle}`;
        relayCarSel.appendChild(ropt);
      }
    });
    p2Sel.onchange = () => { this.p2VehicleId = p2Sel.value; };

    // Splash buttons
    document.getElementById('btn-enter-garage').onclick = () => {
      this.audio.ensure();
      this.showScreen('garage');
    };
    document.getElementById('btn-open-promo').onclick = () => this.openPromoModal();
    document.getElementById('btn-garage-promo').onclick = () => this.openPromoModal();
    document.getElementById('btn-close-promo').onclick = () => this.closePromoModal();

    // Garage Top Utility Bar
    const cleanBtn = document.getElementById('btn-clean-view');
    if (cleanBtn) {
      cleanBtn.onclick = () => {
        const on = document.getElementById('garage').classList.toggle('clean-view');
        cleanBtn.classList.toggle('active', on);
        cleanBtn.textContent = on ? '👁 顯示選單' : '👁 純淨賞車';
      };
    }
    document.getElementById('btn-back-splash').onclick = () => this.showScreen('splash');
    document.getElementById('btn-help').onclick = () => document.getElementById('modal-help').classList.add('show');
    document.getElementById('btn-close-help').onclick = () => document.getElementById('modal-help').classList.remove('show');

    // Interactive Showroom Dock
    document.getElementById('btn-toggle-drs').onclick = (e) => {
      this.garageDRSOpen = !this.garageDRSOpen;
      e.currentTarget.classList.toggle('active', this.garageDRSOpen);
      this.audio.playDRS(this.garageDRSOpen);
    };
    document.getElementById('btn-toggle-doors').onclick = (e) => {
      this.garageDoorsOpen = !this.garageDoorsOpen;
      e.currentTarget.classList.toggle('active', this.garageDoorsOpen);
      this.audio.playTone(this.garageDoorsOpen ? 460 : 320, 0.2, 'sine', 0.14, this.garageDoorsOpen ? 680 : 210);
    };
    document.getElementById('btn-auto-orbit').onclick = (e) => {
      this.controls.autoRotate = !this.controls.autoRotate;
      e.currentTarget.classList.toggle('active', this.controls.autoRotate);
    };

    // Mode, Laps, Grid, Difficulty, Tire, Atmosphere Selectors
    const bindPills = (selector, onPick) => {
      document.querySelectorAll(selector).forEach((el) => {
        el.onclick = () => {
          document.querySelectorAll(selector).forEach((x) => x.classList.remove('active'));
          el.classList.add('active');
          onPick(el.dataset.val);
        };
      });
    };
    bindPills('[data-group="mode"]', (v) => {
      this.selectedMode = v;
      document.getElementById('p2-select-box').classList.toggle('show', v === 'split');
      const relayBox = document.getElementById('relay-info-box');
      if (relayBox) relayBox.classList.toggle('show', v === 'relay');
      const startBtn = document.getElementById('btn-start-race');
      if (startBtn) {
        startBtn.textContent = v === 'relay' ? `啟動台灣 ${RELAY_ORDER.length} 站接力賽 🏁` : 'LIGHTS OUT · 立即發車 🏁';
      }
      if (v === 'relay') {
        this.selectCircuit(RELAY_ORDER[0]);
        this.selectedLaps = 1;
        document.querySelectorAll('[data-group="laps"]').forEach((el) => {
          el.classList.toggle('active', el.dataset.val === '1');
        });
        this._refreshRelayResumeUI();
      }
    });
    bindPills('[data-group="laps"]', (v) => { this.selectedLaps = parseInt(v, 10); });
    bindPills('[data-group="grid"]', (v) => { this.selectedGrid = parseInt(v, 10); });
    bindPills('[data-group="diff"]', (v) => { this.selectedDiff = v; });
    bindPills('[data-group="tire"]', (v) => {
      this.selectedTireId = v;
      this._showGarageVehicle(this.selectedVehicleId, this.selectedLiveryIdx, v);
    });
    bindPills('[data-group="atmos"]', (v) => { this.applyAtmosphere(v); });

    // Start Race CTA
    document.getElementById('btn-start-race').onclick = () => this.startRace();
  }

  _updateCircuitPreview(ct) {
    const img = document.getElementById('circuit-preview-img');
    const nameEl = document.getElementById('circuit-preview-name');
    const subEl = document.getElementById('circuit-preview-sub');
    const svgEl = document.getElementById('circuit-preview-svg');
    if (img && ct.thumbUrl) img.src = `${ct.thumbUrl}?v=relay1`;
    if (nameEl) nameEl.textContent = ct.name;
    if (subEl) subEl.textContent = ct.subtitle;
    if (svgEl && ct.svgPath) {
      svgEl.innerHTML = `
        <path d="${ct.svgPath}" fill="none" stroke="rgba(0,229,255,0.35)" stroke-width="5" stroke-linejoin="round"/>
        <path d="${ct.svgPath}" fill="none" stroke="#e2f7ff" stroke-width="2.2" stroke-linejoin="round"/>
        <circle cx="14" cy="11" r="2.6" fill="#ff2424"/>
      `;
    }
  }

  selectCircuit(circuitId) {
    const ct = CIRCUITS.find((c) => c.id === circuitId) || CIRCUITS[0];
    this.selectedCircuitId = ct.id;
    document.querySelectorAll('.circuit-card').forEach((el) => {
      el.classList.toggle('selected', el.dataset.circuit === ct.id);
    });
    const rTag = document.getElementById('circuit-region-tag');
    if (rTag) rTag.textContent = ct.region;
    this._updateCircuitPreview(ct);
    // Sync recommended atmosphere pill cleanly (user can still override anytime!)
    if (ct.defaultAtmos) {
      document.querySelectorAll('[data-group="atmos"]').forEach((el) => {
        el.classList.toggle('active', el.dataset.val === ct.defaultAtmos);
      });
      this.applyAtmosphere(ct.defaultAtmos);
    }
    if (this.track) {
      this.track.setCircuit(ct.id);
      if (this._worldRace) this._setWorldLighting(true);
    }
  }

  _bindRaceUI() {

    // In-Race HUD Quick Controls (always blur buttons so Space never misfires them!)
    document.getElementById('btn-cam-cycle').onclick = (e) => { this.cycleCamera(); e.currentTarget.blur(); };
    document.getElementById('btn-pause').onclick = (e) => { this.togglePause(); e.currentTarget.blur(); };
    this._bindSimControls();
    document.getElementById('btn-resume').onclick = (e) => { this.togglePause(); e.currentTarget.blur(); };
    document.getElementById('btn-restart').onclick = (e) => {
      const keepRelay = this.selectedMode === 'relay' && !!this.relay;
      this.startRace(keepRelay);
      e.currentTarget.blur();
    };
    document.getElementById('btn-to-garage').onclick = (e) => { this.exitToGarage(); e.currentTarget.blur(); };
    const nextStageBtn = document.getElementById('btn-res-next-stage');
    if (nextStageBtn) {
      nextStageBtn.onclick = (e) => { this.advanceRelayStage(); e.currentTarget.blur(); };
    }
    document.getElementById('btn-res-restart').onclick = (e) => {
      const midRelay = this.selectedMode === 'relay' && this.relay && this.relay.stageIdx < RELAY_ORDER.length - 1;
      this.startRace(midRelay);
      e.currentTarget.blur();
    };
    document.getElementById('btn-res-garage').onclick = (e) => { this.exitToGarage(); e.currentTarget.blur(); };
    const resSpecBtn = document.getElementById('btn-res-spectate');
    if (resSpecBtn) resSpecBtn.onclick = (e) => { this._returnToSpectate(); e.currentTarget.blur(); };

    // Post-Race Live Spectator Bar controls
    const specPrev = document.getElementById('btn-spec-prev');
    const specNext = document.getElementById('btn-spec-next');
    const specResults = document.getElementById('btn-spec-results');
    if (specPrev) specPrev.onclick = (e) => { this._cycleSpectateDriver(-1); e.currentTarget.blur(); };
    if (specNext) specNext.onclick = (e) => { this._cycleSpectateDriver(1); e.currentTarget.blur(); };
    if (specResults) specResults.onclick = (e) => { this._openResultsModal(); e.currentTarget.blur(); };

    // Audio toggles, Volume Sliders & Dynamic Braking Racing Line toggle inside Pause modal
    ['engine', 'sfx', 'bgm', 'radio'].forEach((k) => {
      const cb = document.getElementById(`aud-${k}`);
      if (cb) cb.onchange = () => this.audio.setFlag(k, cb.checked);
    });
    const volMasterEl = document.getElementById('vol-master');
    const volEngineEl = document.getElementById('vol-engine');
    const volMasterVal = document.getElementById('vol-master-val');
    const volEngineVal = document.getElementById('vol-engine-val');
    let savedVol = { master: 68, engine: 72 };
    try {
      const raw = JSON.parse(localStorage.getItem(VOL_KEY) || 'null');
      if (raw && typeof raw.master === 'number') savedVol.master = Math.max(0, Math.min(100, Math.round(raw.master)));
      if (raw && typeof raw.engine === 'number') savedVol.engine = Math.max(0, Math.min(100, Math.round(raw.engine)));
    } catch (_) {}
    const syncVolumes = () => {
      const m = volMasterEl ? parseInt(volMasterEl.value, 10) : savedVol.master;
      const e = volEngineEl ? parseInt(volEngineEl.value, 10) : savedVol.engine;
      if (volMasterVal) volMasterVal.textContent = `${m}%`;
      if (volEngineVal) volEngineVal.textContent = `${e}%`;
      this.audio.setVolume('master', m / 100);
      this.audio.setVolume('engine', e / 100);
      try { localStorage.setItem(VOL_KEY, JSON.stringify({ master: m, engine: e })); } catch (_) {}
    };
    if (volMasterEl) { volMasterEl.value = String(savedVol.master); volMasterEl.oninput = syncVolumes; }
    if (volEngineEl) { volEngineEl.value = String(savedVol.engine); volEngineEl.oninput = syncVolumes; }
    syncVolumes();
    const qSel = document.getElementById('opt-quality');
    if (qSel) {
      let q = 'auto';
      try { q = localStorage.getItem(QUALITY_KEY) || 'auto'; } catch (_) {}
      if (!['auto', 'high', 'medium', 'low'].includes(q)) q = 'auto';
      qSel.value = q; this.quality = q; this._applyQuality();
      qSel.onchange = () => { this.setQuality(qSel.value); qSel.blur(); };
    }
    const rlCb = document.getElementById('opt-racing-line');
    if (rlCb) {
      let savedRL = true;
      try {
        const raw = localStorage.getItem(RACING_LINE_KEY);
        if (raw !== null) savedRL = raw === '1';
      } catch (_) {}
      rlCb.checked = savedRL;
      if (this.track) this.track.setRacingLineVisible(savedRL);
      rlCb.onchange = () => {
        if (this.track) this.track.setRacingLineVisible(rlCb.checked);
        try { localStorage.setItem(RACING_LINE_KEY, rlCb.checked ? '1' : '0'); } catch (_) {}
      };
    }
  }

  _bindSimControls() {
    const hold = (id, key) => {
      const el = document.getElementById(id);
      if (!el) return;
      const on = (e) => {
        e.preventDefault();
        this.simCtrl[key] = (typeof this.simCtrl[key] === 'boolean') ? true : 1;
        el.classList.add('pressed');
      };
      const off = () => {
        this.simCtrl[key] = (typeof this.simCtrl[key] === 'boolean') ? false : 0;
        el.classList.remove('pressed');
        if (el.blur) el.blur();
      };
      el.addEventListener('pointerdown', on);
      el.addEventListener('pointerup', off);
      el.addEventListener('pointerleave', off);
      el.addEventListener('pointercancel', off);
    };
    hold('ctrl-gas', 'throttle');
    hold('ctrl-brake', 'brake');
    hold('ctrl-left', 'steerLeft');
    hold('ctrl-right', 'steerRight');
    hold('flag-drs', 'drs');
    hold('flag-ers', 'ers');

    // Draggable F1 Steering Wheel (horizontal drag = proportional analog steering!)
    const dragEl = document.getElementById('sim-wheel-drag');
    if (dragEl) {
      let startX = 0;
      dragEl.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        dragEl.setPointerCapture(e.pointerId);
        this.simCtrl.dragging = true;
        startX = e.clientX;
      });
      dragEl.addEventListener('pointermove', (e) => {
        if (!this.simCtrl.dragging) return;
        const dx = e.clientX - startX;
        this.simCtrl.dragSteer = Math.max(-1, Math.min(1, -dx / 65)); // left = +1, right = -1
      });
      const endDrag = () => { this.simCtrl.dragging = false; this.simCtrl.dragSteer = 0; };
      dragEl.addEventListener('pointerup', endDrag);
      dragEl.addEventListener('pointercancel', endDrag);
    }
  }

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (this.screen === 'racing' || this.screen === 'countdown') {
        // Prevent Space/Arrows from activating focused HUD buttons or scrolling!
        if (e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
        if (e.code === 'KeyC') this.cycleCamera();
        if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause();
        if (e.code === 'KeyR') this.startRace();
      } else if (this.screen === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        this.togglePause();
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
  }

  showScreen(name) {
    this.screen = name;
    document.getElementById('splash').classList.toggle('hidden', name !== 'splash');
    document.getElementById('garage').classList.toggle('active', name === 'garage');
    const inRace = name === 'countdown' || name === 'racing' || name === 'paused' || name === 'finished';
    document.getElementById('hud').classList.toggle('active', inRace);
    this.garageGroup.visible = !inRace;
    this.track.group.visible = inRace;
    this.controls.enabled = name === 'garage';
    if (name === 'garage') {
      const narrow = (window.innerWidth / Math.max(1, window.innerHeight)) < 1.38;
      this.controls.target.set(0, 0.55, 0);
      this.garageCam.position.set(narrow ? 5.9 : 4.8, narrow ? 2.35 : 2.05, narrow ? 6.4 : 5.2);
      this.controls.update();
      this._refreshRelayResumeUI();
    }
  }

  openPromoModal() {
    const modal = document.getElementById('modal-promo');
    const vid = document.getElementById('promo-video');
    modal.classList.add('show');
    if (!vid.getAttribute('src')) {
      vid.src = './video/taichung_gp_promo_30s.mp4';
    }
    vid.currentTime = 0;
    vid.play().catch(() => {});
  }

  closePromoModal() {
    const vid = document.getElementById('promo-video');
    vid.pause();
    document.getElementById('modal-promo').classList.remove('show');
  }

  async startRace(keepRelay = false) {
    this.audio.ensure();
    document.getElementById('modal-pause').classList.remove('show');
    document.getElementById('modal-results').classList.remove('show');

    // Initialize or continue 6-Stage Taiwan Relay Championship
    if (this.selectedMode === 'relay') {
      if (!keepRelay || !this.relay) {
        this.relay = { stageIdx: 0, stages: [] };
        this._clearRelaySave();
      }
      const targetCircuit = RELAY_ORDER[this.relay.stageIdx] || RELAY_ORDER[0];
      if (this.selectedCircuitId !== targetCircuit || !this.track || this.track.circuitId !== targetCircuit) {
        this.selectCircuit(targetCircuit);
      }
    } else {
      this.relay = null;
    }

    // Clear previous race cars & old tarmac skid marks
    if (this.vfx && this.vfx.clearSkids) this.vfx.clearSkids();
    this.vfx.impact.clear(); this.vfx.impact.buildCones(this.track);
    this._hitFx = this._trauma = this._slowmo = 0; this._kick.set(0, 0, 0); this._kickV.set(0, 0, 0);
    for (const r of this.racers) r.body.dispose();
    this._tunnelBlend = 0;
    this._wasInTunnel = false;
    this._tunnelExitFlash = 0;
    for (const r of this.racers) this.scene.remove(r.mesh);
    if (this.ghostRig) { this.scene.remove(this.ghostRig.root); this.ghostRig = null; }
    this.racers = [];
    this.p1 = null;
    this.p2 = null;

    const specP1 = VEHICLES.find((v) => v.id === this.selectedVehicleId) || VEHICLES[0];
    const rigP1 = await this.models.instantiate(specP1.id, this.selectedLiveryIdx, this.selectedTireId, false);
    this.scene.add(rigP1.root);

    this.p1 = new Racer({
      id: 'p1', code: 'P1', name: '你 (P1)', isPlayer: true, playerIndex: 1,
      spec: specP1, liveryIdx: this.selectedLiveryIdx, tireId: this.selectedTireId, rig: rigP1,
    });
    this.racers.push(this.p1);

    if (this.selectedMode === 'split') {
      const specP2 = VEHICLES.find((v) => v.id === this.p2VehicleId) || VEHICLES[2];
      const rigP2 = await this.models.instantiate(specP2.id, 0, this.selectedTireId, false);
      this.scene.add(rigP2.root);
      this.p2 = new Racer({
        id: 'p2', code: 'P2', name: '挑戰者 (P2)', isPlayer: true, playerIndex: 2,
        spec: specP2, liveryIdx: 0, tireId: this.selectedTireId, rig: rigP2,
      });
      this.racers.push(this.p2);
    }

    // Spawn AI Grid for Grand Prix, 6-Stage Taiwan Relay & Split-Screen
    if (this.selectedMode === 'gp' || this.selectedMode === 'relay' || this.selectedMode === 'split') {
      const targetAI = this.selectedMode === 'split' ? 4 : Math.max(1, this.selectedGrid - 1);
      for (let i = 0; i < targetAI && i < AI_ROSTER.length; i++) {
        const ai = AI_ROSTER[i];
        const spec = VEHICLES.find((v) => v.id === ai.vehicleId) || VEHICLES[0];
        const rig = await this.models.instantiate(spec.id, ai.liveryIdx, i % 2 === 0 ? 'soft' : 'medium', false);
        this.scene.add(rig.root);
        this.racers.push(new Racer({
          id: `ai_${i}`, code: ai.code, name: ai.name, isPlayer: false,
          spec, liveryIdx: ai.liveryIdx, tireId: i % 2 === 0 ? 'soft' : 'medium',
          aiSkill: ai.skill, rig,
        }));
      }
    }

    // Time Trial PB Ghost
    this.curGhostRec = [];
    this.ghostSamples = [];
    if (this.selectedMode === 'tt') {
      const pb = this._loadPB();
      if (pb && pb.samples && pb.samples.length > 5) {
        this.ghostSamples = pb.samples;
        this.ghostRig = await this.models.instantiate(specP1.id, 0, 'soft', true);
        this.scene.add(this.ghostRig.root);
      }
    }

    // Place grid: P1 starts near front-mid (or P1 Pole in TT/Split) for exciting overtakes!
    if (this.selectedMode === 'gp' || this.selectedMode === 'relay') {
      // Put AI ahead + behind so P1 launches from P4 for instant action!
      const ordered = [...this.racers];
      const p1Obj = ordered.shift();
      const insertAt = Math.min(3, ordered.length);
      ordered.splice(insertAt, 0, p1Obj);
      ordered.forEach((r, slot) => r.placeOnGrid(this.track, slot));
    } else {
      this.racers.forEach((r, slot) => r.placeOnGrid(this.track, slot));
    }

    // Configure Split-Screen HUD visibility & reset post-race spectator bar!
    const isSplit = this.selectedMode === 'split';
    document.getElementById('hud').classList.remove('spectate-active');
    const specBar = document.getElementById('spectate-bar');
    if (specBar) specBar.classList.remove('show');
    this.spectateIdx = 0;
    document.getElementById('hud').classList.toggle('split-active', isSplit);
    document.getElementById('split-divider').classList.toggle('show', isSplit);
    document.getElementById('hud-p2').classList.toggle('show', isSplit);
    document.getElementById('p1-split-tag').classList.toggle('show', isSplit);
    document.getElementById('p2-split-tag').classList.toggle('show', isSplit);
    document.querySelector('.hud-minimap').style.display = isSplit ? 'none' : 'block';
    document.querySelector('.hud-tower').style.display = isSplit ? 'none' : 'block';
    if (isSplit && this.camModeIdx === 3) {
      // Avoid dark closed-canopy cockpit view by default in split-screen
      this.camModeIdx = 0;
      document.getElementById('btn-cam-cycle').textContent = `視角: ${CAM_MODES[0].label} (C)`;
    }

    this.raceTime = 0;
    this.countdownTimer = 0;
    this.countdownLit = 0;
    this._preCountDigit = 3;
    this._lightsPhaseStarted = false;
    this._pendingAudioProfile = specP1.audioProfile;
    this._initDeltaTracker(this.selectedCircuitId);
    const deltaElReset = document.getElementById('hud-delta');
    if (deltaElReset) { deltaElReset.className = 'hud-delta'; deltaElReset.textContent = ''; }
    this.audio.stopEngine();
    if (this.track && this.track.setPitGuidance) this.track.setPitGuidance(false);
    this.track.setStartLights(0, false);
    this._updateStartLightUI(0, false);
    document.getElementById('start-lights').classList.remove('show');
    const preEl = document.getElementById('pre-countdown');
    const preNumEl = document.getElementById('pre-countdown-num');
    if (preNumEl) preNumEl.textContent = '3';
    if (preEl) preEl.classList.add('show');
    const paReset = document.getElementById('pit-call-alert');
    if (paReset) paReset.classList.remove('show', 'imminent', 'critical');
    const poReset = document.getElementById('pit-overlay');
    if (poReset) poReset.classList.remove('show');
    const hdReset = document.getElementById('hud-dash');
    if (hdReset) hdReset.classList.remove('pit-urgent');

    const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
    const towerTitle = document.getElementById('tower-title');
    if (towerTitle) {
      towerTitle.textContent = (this.selectedMode === 'relay' && this.relay)
        ? `STAGE ${this.relay.stageIdx + 1}/${RELAY_ORDER.length} · ${ct.towerTitle}`
        : ct.towerTitle;
    }

    this.showScreen('countdown');
    // Note: Keep initial 3-2-1 completely quiet; engine starts softly only when F1 5 Red Lights appear!
    const welcomeText = (this.selectedMode === 'relay' && this.relay)
      ? `🏆 環台 ${RELAY_ORDER.length} 站接力 第 ${this.relay.stageIdx + 1}/${RELAY_ORDER.length} 站：${ct.name}（${ct.region}）！全力衝刺！`
      : ct.radioWelcome;
    this.showTeamRadio('RACE CONTROL', welcomeText);
  }

  advanceRelayStage() {
    if (!this.relay || this.relay.stageIdx >= RELAY_ORDER.length - 1) return;
    const carSel = document.getElementById('relay-next-car');
    if (carSel && carSel.value && carSel.value !== this.selectedVehicleId) {
      this.selectedVehicleId = carSel.value;
      this.selectedLiveryIdx = 0;
    }
    this.relay.stageIdx += 1;
    this._saveRelayProgress(this.relay.stageIdx);
    this.selectCircuit(RELAY_ORDER[this.relay.stageIdx]);
    this.startRace(true);
  }

  _loadRelaySave() {
    try {
      const s = JSON.parse(localStorage.getItem(RELAY_SAVE_KEY) || 'null');
      if (s && Array.isArray(s.stages) && s.nextStageIdx > 0 && s.nextStageIdx < RELAY_ORDER.length) return s;
    } catch (_) {}
    return null;
  }

  _saveRelayProgress(nextStageIdx) {
    if (!this.relay || nextStageIdx <= 0 || nextStageIdx >= RELAY_ORDER.length) return;
    try {
      localStorage.setItem(RELAY_SAVE_KEY, JSON.stringify({
        nextStageIdx,
        stages: this.relay.stages,
        selectedVehicleId: this.selectedVehicleId,
        selectedLiveryIdx: this.selectedLiveryIdx,
        selectedTireId: this.selectedTireId,
        selectedLaps: this.selectedLaps,
        selectedGrid: this.selectedGrid,
        selectedDiff: this.selectedDiff,
        savedAt: Date.now(),
      }));
    } catch (_) {}
  }

  _clearRelaySave() {
    try { localStorage.removeItem(RELAY_SAVE_KEY); } catch (_) {}
  }

  _refreshRelayResumeUI() {
    const row = document.getElementById('relay-resume-row');
    if (!row) return;
    const saved = this._loadRelaySave();
    if (!saved) {
      row.classList.remove('show');
      row.innerHTML = '';
      return;
    }
    const pts = saved.stages.reduce((acc, st) => acc + (st ? st.points : 0), 0);
    const nextCt = CIRCUITS.find((c) => c.id === RELAY_ORDER[saved.nextStageIdx]) || CIRCUITS[0];
    row.classList.add('show');
    row.innerHTML = `
      <button id="btn-resume-relay" class="relay-resume-btn">▶ 繼續第 ${saved.nextStageIdx + 1}/${RELAY_ORDER.length} 站 · ${nextCt.region}（${pts} 分）</button>
      <button id="btn-clear-relay" class="relay-clear-btn">重來</button>
    `;
    const rBtn = document.getElementById('btn-resume-relay');
    const cBtn = document.getElementById('btn-clear-relay');
    if (rBtn) rBtn.onclick = () => this.resumeSavedRelay();
    if (cBtn) cBtn.onclick = () => { this._clearRelaySave(); this._refreshRelayResumeUI(); };
  }

  resumeSavedRelay() {
    const saved = this._loadRelaySave();
    if (!saved) return;
    this.selectedMode = 'relay';
    this.selectedVehicleId = saved.selectedVehicleId || this.selectedVehicleId;
    this.selectedLiveryIdx = saved.selectedLiveryIdx || 0;
    this.selectedTireId = saved.selectedTireId || 'soft';
    this.selectedLaps = saved.selectedLaps || 1;
    this.selectedGrid = saved.selectedGrid || 6;
    this.selectedDiff = saved.selectedDiff || 'strong';
    this.relay = { stageIdx: saved.nextStageIdx, stages: saved.stages.slice() };
    this.selectCircuit(RELAY_ORDER[this.relay.stageIdx]);
    this.startRace(true);
  }

  _buildTaiwanProgressSVG(completedCount, isFinal) {
    // Iconic Minimalist Glowing Taiwan + Penghu Archipelago Silhouette with ALL 8 Real Geographic Relay Pins!
    const pins = [
      { id: 'taipei101',     label: '北', x: 66, y: 18 },
      { id: 'beiyi_coast',   label: '海', x: 82, y: 26 },
      { id: 'yilan_9bends',  label: '宜', x: 84, y: 40 },
      { id: 'taroko_cliff',  label: '花', x: 78, y: 66 },
      { id: 'taitung_coast', label: '東', x: 68, y: 102 },
      { id: 'kaohsiung_bay', label: '高', x: 38, y: 112 },
      { id: 'penghu_bridge', label: '澎', x: 16, y: 84 },
      { id: 'taichung',      label: '中', x: 42, y: 60 },
    ];
    // Route segments connecting clockwise around Taiwan + sea crossing to Penghu!
    const segs = [];
    for (let i = 0; i < pins.length; i++) {
      const a = pins[i], b = pins[(i + 1) % pins.length];
      if (!isFinal && i >= completedCount) continue;
      const done = isFinal || i < completedCount - 1;
      const col = isFinal ? '#ffd016' : (done ? '#00f5b8' : '#38bdf8');
      segs.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${done ? 2.4 : 1.7}" stroke-dasharray="${done ? '' : '3 2'}" opacity="0.92"/>`);
    }
    const dots = pins.map((p, idx) => {
      const done = idx < completedCount;
      const next = !isFinal && idx === completedCount;
      const fill = done ? (isFinal ? '#ffd016' : '#00f5b8') : (next ? '#ff3b30' : '#475569');
      const r = done || next ? 3.8 : 2.7;
      const rightSide = p.x > 55;
      return `
        <circle cx="${p.x}" cy="${p.y}" r="${r + 2.0}" fill="${fill}" opacity="${done || next ? 0.28 : 0}"/>
        <circle cx="${p.x}" cy="${p.y}" r="${r}" fill="${fill}" stroke="#060c18" stroke-width="1"/>
        <text x="${p.x + (rightSide ? 7.5 : -7.5)}" y="${p.y + 2.8}" font-size="7.2" font-weight="900" fill="${done || next ? '#fff' : '#8094b2'}" text-anchor="${rightSide ? 'start' : 'end'}">${p.label}</text>
      `;
    }).join('');

    return `
      <div class="relay-map-card">
        <svg viewBox="0 0 112 138" width="84" height="106" xmlns="http://www.w3.org/2000/svg">
          <path d="M64,10 C74,11 86,21 88,33 C89,44 84,57 81,72 C77,88 70,108 60,125 C54,133 47,131 42,122 C33,108 28,90 30,72 C32,52 42,34 52,19 C56,13 60,10 64,10 Z"
                fill="rgba(22, 46, 78, 0.85)" stroke="rgba(56, 232, 255, 0.55)" stroke-width="1.6"/>
          <ellipse cx="16" cy="84" rx="5.5" ry="7.5" fill="rgba(22, 46, 78, 0.85)" stroke="rgba(0, 245, 184, 0.65)" stroke-width="1.2"/>
          ${segs.join('')}
          ${dots}
        </svg>
        <div class="relay-map-cap">${completedCount} / ${RELAY_ORDER.length} STAGES</div>
      </div>
    `;
  }

  exitToGarage() {
    this.audio.stopEngine();
    this.vfx.impact.clear(); this.vfx.clearSkids();
    if (this.vfx.impact.coneMesh) this.vfx.impact.coneMesh.visible = false;
    if (this.track && this.track.setPitGuidance) this.track.setPitGuidance(false);
    for (const r of this.racers) this.scene.remove(r.mesh);
    if (this.ghostRig) { this.scene.remove(this.ghostRig.root); this.ghostRig = null; }
    this.racers = [];
    document.getElementById('modal-pause').classList.remove('show');
    document.getElementById('modal-results').classList.remove('show');
    document.getElementById('start-lights').classList.remove('show');
    document.getElementById('hud').classList.remove('spectate-active');
    const specBar = document.getElementById('spectate-bar');
    if (specBar) specBar.classList.remove('show');
    const preEl = document.getElementById('pre-countdown');
    if (preEl) preEl.classList.remove('show');
    const pa = document.getElementById('pit-call-alert');
    if (pa) pa.classList.remove('show', 'imminent', 'critical');
    const po = document.getElementById('pit-overlay');
    if (po) po.classList.remove('show');
    const hd = document.getElementById('hud-dash');
    if (hd) hd.classList.remove('pit-urgent');
    this.showScreen('garage');
  }

  togglePause() {
    if (this.screen === 'racing') {
      this.screen = 'paused';
      this.audio.setPaused(true);
      document.getElementById('modal-pause').classList.add('show');
    } else if (this.screen === 'paused') {
      this.screen = 'racing';
      this.audio.setPaused(false);
      document.getElementById('modal-pause').classList.remove('show');
      this.clock.getDelta();
    }
  }

  cycleCamera() {
    this.camModeIdx = (this.camModeIdx + 1) % CAM_MODES.length;
    document.getElementById('btn-cam-cycle').textContent = `視角: ${CAM_MODES[this.camModeIdx].label} (C)`;
  }

  showTeamRadio(sender, text) {
    if (!this.audio.flags.radio) return;
    const el = document.getElementById('team-radio');
    el.innerHTML = `<strong>${sender}</strong>${text}`;
    el.classList.add('show');
    clearTimeout(this._radioTimer);
    this._radioTimer = setTimeout(() => el.classList.remove('show'), 3600);
  }

  _updateStartLightUI(lit, green) {
    for (let i = 1; i <= 5; i++) {
      const pod = document.getElementById(`sl-${i}`);
      pod.classList.remove('red', 'green');
      if (green) pod.classList.add('green');
      else if (i <= lit) pod.classList.add('red');
    }
  }

  _readGamepad() {
    if (!navigator.getGamepads) return null;
    const pads = navigator.getGamepads();
    for (const gp of pads) {
      if (gp && gp.connected) {
        const ax0 = Math.abs(gp.axes[0] || 0) > 0.08 ? -(gp.axes[0] || 0) : 0; // left = +1, right = -1
        const rt = gp.buttons[7] ? gp.buttons[7].value : 0;
        const lt = gp.buttons[6] ? gp.buttons[6].value : 0;
        return {
          steer: ax0,
          throttle: rt,
          brake: lt,
          drs: !!(gp.buttons[0] && gp.buttons[0].pressed),
          ers: !!(gp.buttons[1] && gp.buttons[1].pressed),
        };
      }
    }
    return null;
  }

  _getPlayerInput(playerIdx) {
    const k = this.keys;
    if (this.selectedMode === 'split') {
      if (playerIdx === 1) {
        return {
          throttle: k.KeyW ? 1 : 0,
          brake: k.KeyS ? 1 : 0,
          steer: (k.KeyA ? 1 : 0) - (k.KeyD ? 1 : 0),
          drs: !!(k.ShiftLeft || k.Space),
          ers: !!k.KeyE,
        };
      }
      return {
        throttle: k.ArrowUp ? 1 : 0,
        brake: k.ArrowDown ? 1 : 0,
        steer: (k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0),
        drs: !!(k.ShiftRight || k.Slash),
        ers: !!(k.Period || k.ControlRight),
      };
    }
    // Single player seamlessly merges Keyboard + On-Screen Wheel/Pedals + Automatic Hardware Gamepad/Wheel!
    const sc = this.simCtrl;
    const gp = this._readGamepad();
    const kbThrottle = (k.KeyW || k.ArrowUp) ? 1 : 0;
    const kbBrake = (k.KeyS || k.ArrowDown) ? 1 : 0;
    const kbSteer = ((k.KeyA || k.ArrowLeft) ? 1 : 0) - ((k.KeyD || k.ArrowRight) ? 1 : 0);
    const uiSteer = sc.dragging ? sc.dragSteer : (sc.steerLeft - sc.steerRight);

    return {
      throttle: Math.max(kbThrottle, sc.throttle, gp ? gp.throttle : 0),
      brake: Math.max(kbBrake, sc.brake, gp ? gp.brake : 0),
      steer: Math.max(-1, Math.min(1, kbSteer + uiSteer + (gp ? gp.steer : 0))),
      drs: !!(k.Space || k.ShiftLeft || k.ShiftRight || sc.drs || (gp && gp.drs)),
      ers: !!(k.KeyE || k.KeyF || sc.ers || (gp && gp.ers)),
    };
  }

  _onRaceEvent(type, racer, data) {
    if (type === 'ai_pit_enter') {
      this.showTeamRadio('RACE CONTROL', `${racer.code}（${racer.spec.shortCode}）切入右側維修站換胎！`);
      return;
    }
    if (type === 'ai_pit_done') {
      this.showTeamRadio('RACE CONTROL', `${racer.code} 換胎完畢重返賽道！`);
      return;
    }
    if (racer !== this.p1) return;
    if (type === 'drs_open') {
      this.showTeamRadio('ENGINEER', 'DRS ENABLED！尾翼已開啟，全力衝刺超越前車！');
    } else if (type === 'tire_low') {
      if (racer.lap < this.selectedLaps) {
        this.showTeamRadio('BOX BOX!', '輪胎耗損（<32%）！過主直道時可向右切入 PIT IN 換胎！');
      }
    } else if (type === 'damage_low') {
      if (racer.lap < this.selectedLaps) {
        this.showTeamRadio('DAMAGE!', '車體耐久偏低（<35%）！可進右側維修站修復車況！');
      }
    } else if (type === 'impact') {
      const k = data.strength || 0;
      this._impactFlash = Math.min(0.5, Math.max(this._impactFlash, k * 0.5));
      this._hitFx = Math.min(1, Math.max(this._hitFx, 0.12 + k * 0.95)); this._hitDx = data.pan || 0;
      this._trauma = Math.min(1, this._trauma + 0.18 + k * 0.85);
      this._kickV.x += data.nx * Math.min(7, data.dv * 0.45); this._kickV.z += data.nz * Math.min(7, data.dv * 0.45); this._kickV.y += Math.min(2.6, data.dv * 0.13);
      if (k > 0.42 && this.selectedMode !== 'split') this._slowmo = Math.max(this._slowmo, 0.10 + k * 0.16); // 重撞瞬間的時間凝滯
      this._rumble(k);
    } else if (type === 'pit_enter') {
      this.showTeamRadio('PIT CREW', '進入維修格！2.2 秒閃電換胎＋修復車體中...');
    } else if (type === 'pit_done') {
      this.showTeamRadio('GO GO GO!', '全新輪胎與車體耐久 100% 修復完成！全油門衝回主賽道！');
    } else if (type === 'sector') {
      const name = this.track.sectorNames[data.idx];
      if (data.isBest) {
        this.showTeamRadio('TIMING', `PURPLE ${name}！分段最速 ${data.dur.toFixed(2)}s！`);
      }
    } else if (type === 'lap') {
      this._commitLapDelta(data.lapTime);
      this.audio.playLapChime(data.isBest);
      if (this.selectedMode === 'tt' && data.isBest) {
        this._savePB({ bestLap: data.lapTime, car: racer.spec.name, samples: this.curGhostRec.slice() });
        this.ghostSamples = this.curGhostRec.slice();
      }
      this.curGhostRec = [];
      this.showTeamRadio('ENGINEER', `完成第 ${racer.lap - 1} 圈！單圈 ${fmtTime(data.lapTime)}${data.isBest ? '（刷新個人最速！）' : ''}`);
    } else if (type === 'finish') {
      if (racer.lastLapTime) this._commitLapDelta(racer.lastLapTime);
      this.audio.playLapChime(true);
      if (this.selectedMode === 'tt' && racer.bestLapTime) {
        const prev = this._loadPB();
        if (!prev || racer.bestLapTime < prev.bestLap) {
          this._savePB({ bestLap: racer.bestLapTime, car: racer.spec.name, samples: this.curGhostRec.slice() });
        }
      }
      this._enterFinishSpectate();
    }
  }

  _enterFinishSpectate() {
    // Keep all racers alive & track scenery animating after crossing the finish line!
    this.screen = 'spectate';
    this.audio.fadeOutAndStopEngine(0.50);
    if (this.track && this.track.setPitGuidance) this.track.setPitGuidance(false);
    if (this.fxCtx) this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);

    // Record & persist official finish standings / relay stage immediately (without blocking the 3D view!)
    this._populateResultsModal(false);

    // Start spectator camera on an active racing rival if available (or P1 cooldown victory lap in Time Trial)
    const activeRivalIdx = this.racers.findIndex((r) => !r.isPlayer && !r.finished);
    this.spectateIdx = activeRivalIdx >= 0 ? activeRivalIdx : 0;

    document.getElementById('hud').classList.add('spectate-active');
    const specBar = document.getElementById('spectate-bar');
    if (specBar) specBar.classList.add('show');
    this._refreshSpectateUI();

    const sorted = this._getStandings();
    const p1Pos = sorted.indexOf(this.p1) + 1;
    const posEl = document.getElementById('spec-finish-pos');
    if (posEl) posEl.textContent = `🏁 P${p1Pos} / ${sorted.length} · ${fmtTime(this.p1.finishTime || this.raceTime)}`;

    this.showTeamRadio('CHECKERED FLAG', `衝線完賽（P${p1Pos}）！可自由切換觀戰場上其他車手，隨時點下方「查看成績單」結算！`);
  }

  _cycleSpectateDriver(dir = 1) {
    if (!this.racers.length) return;
    this.spectateIdx = (this.spectateIdx + dir + this.racers.length) % this.racers.length;
    this._refreshSpectateUI();
  }

  _refreshSpectateUI() {
    const lbl = document.getElementById('spec-cam-label');
    if (!lbl) return;
    const t = this.racers[this.spectateIdx] || this.p1;
    if (t) {
      const kmh = Math.max(0, Math.round(t.speed * 3.6));
      const st = t.finished ? '榮譽巡航' : `衝刺中 ${kmh} KM/H`;
      lbl.textContent = `正在觀戰：${t.name} (${t.spec.shortCode}) · ${st}`;
    }
  }

  _openResultsModal() {
    this._populateResultsModal(true);
    const specBar = document.getElementById('spectate-bar');
    if (specBar) specBar.classList.remove('show');
  }

  _returnToSpectate() {
    document.getElementById('modal-results').classList.remove('show');
    this.screen = 'spectate';
    document.getElementById('hud').classList.add('spectate-active');
    const specBar = document.getElementById('spectate-bar');
    if (specBar) specBar.classList.add('show');
    this._refreshSpectateUI();
  }

  _populateResultsModal(openModal = true) {
    const sorted = this._getStandings();
    const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
    const thead = document.getElementById('results-thead');
    const tbody = document.getElementById('results-tbody');
    const banner = document.getElementById('relay-summary-banner');
    const brkWrap = document.getElementById('relay-breakdown-wrap');
    const brkTbody = document.getElementById('relay-breakdown-tbody');
    const tblHdr = document.getElementById('results-table-hdr');
    const nextCarWrap = document.getElementById('relay-next-car-wrap');
    const nextCarSel = document.getElementById('relay-next-car');
    const nextStageBtn = document.getElementById('btn-res-next-stage');
    const restartBtn = document.getElementById('btn-res-restart');
    tbody.innerHTML = '';

    const leaderProg = sorted[0].totalProgress;
    const baseFinish = this.p1.finishTime || this.raceTime;

    if (this.selectedMode === 'relay' && this.relay) {
      const idx = this.relay.stageIdx;
      const stageDrivers = sorted.map((r, rankIdx) => {
        const pts = RELAY_POINTS[rankIdx] || 0;
        const estTime = r.finished
          ? r.finishTime
          : Math.max(0.5, baseFinish + (this.p1.totalProgress - r.totalProgress) / 55);
        return {
          id: r.id, code: r.code, name: r.name, isPlayer: r.isPlayer,
          badge: r.livery.badge, carName: r.spec.name,
          rank: rankIdx + 1, time: estTime, bestLap: r.bestLapTime || estTime, points: pts,
        };
      });
      const p1Stage = stageDrivers.find((d) => d.isPlayer) || stageDrivers[0];
      this.relay.stages[idx] = {
        stageNum: idx + 1,
        circuitId: ct.id,
        circuitName: ct.name,
        region: ct.region,
        carName: p1Stage.carName,
        rank: p1Stage.rank,
        time: p1Stage.time,
        bestLap: p1Stage.bestLap,
        points: p1Stage.points,
        drivers: stageDrivers,
      };

      // Recompute cumulative championship table idempotently from all completed stages
      const totalsMap = new Map();
      for (const st of this.relay.stages) {
        if (!st) continue;
        for (const d of st.drivers) {
          if (!totalsMap.has(d.id)) {
            totalsMap.set(d.id, {
              id: d.id, code: d.code, name: d.name, isPlayer: d.isPlayer,
              badge: d.badge, lastCar: d.carName, points: 0, totalTime: 0, rankSum: 0, count: 0,
            });
          }
          const acc = totalsMap.get(d.id);
          acc.points += d.points;
          acc.totalTime += d.time;
          acc.rankSum += d.rank;
          acc.count += 1;
          acc.lastCar = d.carName;
        }
      }
      const overall = [...totalsMap.values()].sort((a, b) => (b.points - a.points) || (a.totalTime - b.totalTime));
      const p1OverallRank = overall.findIndex((d) => d.isPlayer) + 1;
      const p1Overall = overall.find((d) => d.isPlayer) || overall[0];
      const isFinalStage = idx >= RELAY_ORDER.length - 1;

      const totalStages = RELAY_ORDER.length;
      banner.classList.add('show');
      const mapSvg = this._buildTaiwanProgressSVG(idx + 1, isFinalStage);
      banner.innerHTML = `
        <div class="relay-banner-flex">
          ${mapSvg}
          <div style="flex:1;min-width:0;">
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <strong style="font-size:13.5px;color:#fff;">${isFinalStage ? `🏆 台灣 ${totalStages} 站環島接力賽 · 全程完賽總結！` : `🏆 第 ${idx + 1} / ${totalStages} 站完成：${ct.name}（${ct.region}）`}</strong>
              <span style="font-size:11px;color:#ffd016;font-weight:800;">本輪獲得 +${p1Stage.points} 分</span>
            </div>
            <div class="relay-kpi-grid">
              <div class="relay-kpi"><div class="relay-kpi-lbl">環台總排名</div><div class="relay-kpi-val gold">P${p1OverallRank} / ${overall.length}</div></div>
              <div class="relay-kpi"><div class="relay-kpi-lbl">累積總積分</div><div class="relay-kpi-val cyan">${p1Overall.points} PTS</div></div>
              <div class="relay-kpi"><div class="relay-kpi-lbl">累積總時間 (${p1Overall.count} 站)</div><div class="relay-kpi-val">${fmtTime(p1Overall.totalTime)}</div></div>
            </div>
          </div>
        </div>
      `;

      if (isFinalStage) {
        this._clearRelaySave();
        // Save best 8-stage Taiwan Relay championship record!
        try {
          const prev = JSON.parse(localStorage.getItem(RELAY_PB_KEY) || 'null');
          if (!prev || p1Overall.points > prev.points || (p1Overall.points === prev.points && p1Overall.totalTime < prev.totalTime)) {
            localStorage.setItem(RELAY_PB_KEY, JSON.stringify({
              rank: p1OverallRank, points: p1Overall.points, totalTime: p1Overall.totalTime, date: Date.now(),
            }));
          }
        } catch (_) {}

        document.getElementById('results-headline').textContent =
          p1OverallRank === 1
            ? `🏆 台灣 ${totalStages} 站環島接力賽 · 總冠軍！`
            : `🏁 台灣 ${totalStages} 站環島接力賽完賽 · 總排名 P${p1OverallRank}`;

        // 1. Player 8-Stage Breakdown Table
        brkWrap.style.display = 'block';
        brkTbody.innerHTML = '';
        let sumBest = 0;
        this.relay.stages.forEach((st) => {
          if (!st) return;
          sumBest += st.bestLap;
          const tr = document.createElement('tr');
          if (st.rank === 1) tr.className = 'me';
          tr.innerHTML = `
            <td>S${st.stageNum}</td>
            <td>${st.circuitName} <span style="opacity:0.65;font-size:10px;">(${st.region})</span></td>
            <td>${st.carName}</td>
            <td>P${st.rank}</td>
            <td>${fmtTime(st.time)}</td>
            <td>${fmtTime(st.bestLap)}</td>
            <td style="color:#ffd016;font-weight:900;">+${st.points}</td>
          `;
          brkTbody.appendChild(tr);
        });
        const sumRow = document.createElement('tr');
        sumRow.className = 'me';
        sumRow.innerHTML = `
          <td colspan="3" style="font-weight:900;color:#ffd016;">🏆 ${totalStages} 站總計（平均名次 P${(p1Overall.rankSum / p1Overall.count).toFixed(1)}）</td>
          <td style="font-weight:900;">總 P${p1OverallRank}</td>
          <td style="font-weight:900;">${fmtTime(p1Overall.totalTime)}</td>
          <td>${fmtTime(sumBest / Math.max(1, p1Overall.count))} 均圈</td>
          <td style="color:#00e5ff;font-weight:900;">${p1Overall.points} 分</td>
        `;
        brkTbody.appendChild(sumRow);

        // 2. Full Field 8-Stage Championship Leaderboard
        tblHdr.style.display = 'block';
        tblHdr.textContent = `🏆 全場車手 ${totalStages} 站累積總成績排行榜`;
        thead.innerHTML = `<tr><th>總名次</th><th>車手</th><th>平均名次</th><th>${totalStages} 站累積時間</th><th>總積分</th></tr>`;
        const medals = ['🥇', '🥈', '🥉'];
        overall.forEach((d, rIdx) => {
          const tr = document.createElement('tr');
          if (d.isPlayer) tr.className = 'me';
          const gap = rIdx === 0 ? fmtTime(d.totalTime) : `${fmtTime(d.totalTime)} (+${(d.totalTime - overall[0].totalTime).toFixed(1)}s)`;
          tr.innerHTML = `
            <td>${medals[rIdx] || ''} P${rIdx + 1}</td>
            <td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${d.badge};margin-right:6px;"></span>${d.name}</td>
            <td>P${(d.rankSum / Math.max(1, d.count)).toFixed(1)}</td>
            <td>${gap}</td>
            <td style="color:#ffd016;font-weight:900;">${d.points} 分</td>
          `;
          tbody.appendChild(tr);
        });

        nextCarWrap.classList.remove('show');
        nextStageBtn.style.display = 'none';
        restartBtn.textContent = '再挑戰一次環台接力 🏁';
      } else {
        // Intermediate Stage (Stage 1..7) Handoff
        const nextCt = CIRCUITS.find((c) => c.id === RELAY_ORDER[idx + 1]) || CIRCUITS[0];
        document.getElementById('results-headline').textContent =
          `🏁 環台接力 第 ${idx + 1}/${totalStages} 站完賽 · ${ct.name}`;
        brkWrap.style.display = 'none';
        tblHdr.style.display = 'block';
        tblHdr.textContent = `📊 本站名次與積分（${ct.name}）`;
        thead.innerHTML = '<tr><th>名次</th><th>車手</th><th>車款</th><th>本站時間</th><th>本站積分</th></tr>';
        stageDrivers.forEach((d) => {
          const tr = document.createElement('tr');
          if (d.isPlayer) tr.className = 'me';
          tr.innerHTML = `
            <td>P${d.rank}</td>
            <td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${d.badge};margin-right:6px;"></span>${d.name}</td>
            <td>${d.carName}</td>
            <td>${fmtTime(d.time)}</td>
            <td style="color:#ffd016;font-weight:800;">+${d.points} 分</td>
          `;
          tbody.appendChild(tr);
        });

        if (nextCarSel) nextCarSel.value = this.selectedVehicleId;
        nextCarWrap.classList.add('show');
        nextStageBtn.style.display = 'block';
        nextStageBtn.textContent = `下一站：第 ${idx + 2}/${totalStages} 站 · ${nextCt.name} 🏁`;
        restartBtn.textContent = '重跑本站';
        this._saveRelayProgress(idx + 1);
      }

      if (openModal) document.getElementById('modal-results').classList.add('show');
      return;
    }

    // Standard Non-Relay Results (GP / Time Trial / Split-Screen)
    banner.classList.remove('show');
    brkWrap.style.display = 'none';
    tblHdr.style.display = 'none';
    nextCarWrap.classList.remove('show');
    nextStageBtn.style.display = 'none';
    restartBtn.textContent = '再跑一場 🏁';
    thead.innerHTML = '<tr><th>名次</th><th>車手</th><th>車款</th><th>最速單圈</th><th>成績 / 秒差</th></tr>';

    sorted.forEach((r, idx) => {
      const tr = document.createElement('tr');
      if (r.isPlayer) tr.className = 'me';
      const timeStr = r.finished
        ? fmtTime(r.finishTime)
        : `+${((leaderProg - r.totalProgress) / 55).toFixed(2)}s`;
      tr.innerHTML = `
        <td>P${idx + 1}</td>
        <td><span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${r.livery.badge};margin-right:6px;"></span>${r.name}</td>
        <td>${r.spec.name}</td>
        <td>${r.bestLapTime ? fmtTime(r.bestLapTime) : '--:--.---'}</td>
        <td>${timeStr}</td>
      `;
      tbody.appendChild(tr);
    });
    const p1Pos = sorted.indexOf(this.p1) + 1;
    document.getElementById('results-headline').textContent =
      p1Pos === 1 ? `🏆 CHAMPION！稱霸${ct.name}！` : `🏁 完賽名次：P${p1Pos} / ${sorted.length}`;
    if (openModal) document.getElementById('modal-results').classList.add('show');
  }

  _stepRacers(h, diff, leadProg) {
    const ev = (e, car, data) => this._onRaceEvent(e, car, data);
    for (const r of this.racers) {
      if (r.finished) { // Gentle cooldown cruise after checkered flag
        const aiIn = r.computeAIInput(h, this.track, { pace: 0.55, rubberBand: 0 }, leadProg, this.racers, this.selectedLaps);
        r.stepPhysics(h, aiIn, this.track, this.raceTime, this.selectedLaps, this.vfx, null, null, this.racers);
        continue;
      }
      const inp = r.isPlayer ? this._getPlayerInput(r.playerIndex) : r.computeAIInput(h, this.track, diff, leadProg, this.racers, this.selectedLaps);
      r.stepPhysics(h, inp, this.track, this.raceTime, this.selectedLaps, this.vfx, this.audio, ev, this.racers);
    }
    for (let i = 0; i < this.racers.length; i++) for (let j = i + 1; j < this.racers.length; j++) {
      const a = this.racers[i], b = this.racers[j];
      if (a.pitState === 'servicing' || b.pitState === 'servicing') continue;
      const c = collideCars(a, b);
      if (!c) continue;
      const base = { vt: c.vt, material: 'car', dt: h };
      a.registerHit({ ...base, dv: c.dva, nx: -c.nx, nz: -c.nz, ox: c.oa[0], oz: c.oa[1] }, this.vfx, this.audio, ev);
      b.registerHit({ ...base, dv: c.dvb, nx: c.nx, nz: c.nz, ox: c.ob[0], oz: c.ob[1] }, this.vfx, this.audio, ev);
      a.syncMesh(); b.syncMesh();
    }
  }

  // 手把與手機震動
  _rumble(k) {
    try {
      for (const gp of navigator.getGamepads ? navigator.getGamepads() : []) if (gp && gp.vibrationActuator) gp.vibrationActuator.playEffect('dual-rumble', { duration: 90 + k * 260, strongMagnitude: Math.min(1, 0.25 + k), weakMagnitude: Math.min(1, 0.4 + k * 0.6) });
      if (k > 0.2 && navigator.vibrate && 'ontouchstart' in window) navigator.vibrate(Math.round(20 + k * 90));
    } catch (_) {}
  }

  _updateHeadlights() {
    const w = WORLD_ATMOS[this.selectedAtmos] || WORLD_ATMOS.night, c = this.p1;
    for (const r of this.racers) if (r !== c && r.rig.headlightBeamMat) r.rig.headlightBeamMat.opacity = (r.rig.baseBeamOpacity || 0.34) * w.beam * 0.55;
    if (!c) return;
    if (c.rig.headlightBeamMat) c.rig.headlightBeamMat.opacity = 0;
    const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), y = c.pos.y || 0, sl = Math.sin(c.roadPitch || 0);
    this.headSpot.intensity = 150 * Math.max(w.beam, this._tunnelBlend * 0.8);
    this.headSpot.position.set(c.pos.x - fx * 1.5, y + 1.9, c.pos.z - fz * 1.5);
    this.headSpot.target.position.set(c.pos.x + fx * 30, y - 0.4 + sl * 28, c.pos.z + fz * 30);
    this.headSpot.target.updateMatrixWorld();
  }

  _renderView(cam) {
    const w = WORLD_ATMOS[this.selectedAtmos] || WORLD_ATMOS.night, p = this.p1, hit = this._hitFx || 0;
    const sp = p && this.screen === 'racing' && p.pitState !== 'servicing' ? Math.max(0, Math.min(1, (p.speed - 42) / 52)) : 0;
    this.post.render(this.scene, cam, { bloom: 0.16 + w.night * 0.22, speed: sp * (0.7 + (p && p.ersActive ? 0.3 : 0)), hit, hx: this._hitDx || 0, hy: 0.15, sat: w.sat, contrast: w.contrast, tint: w.tint });
  }

  _getStandings() {
    return [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  _updateCamera(cam, racer, dt, aspect, forceMode = null) {
    if (!racer) return;
    if (Math.abs(cam.aspect - aspect) > 0.005) {
      cam.aspect = aspect;
      cam.updateProjectionMatrix();
    }
    const mode = forceMode || CAM_MODES[this.camModeIdx].id;
    const fwd = new THREE.Vector3(-Math.sin(racer.yaw), 0, -Math.cos(racer.yaw));
    const right = new THREE.Vector3(Math.cos(racer.yaw), 0, -Math.sin(racer.yaw));
    const speedRatio = Math.min(1.15, Math.max(0, racer.speed) / 92);

    // Intense Cinema G-Force Camera Feel: Longitudinal Surge, Visceral Carbon-Brake Forward Lunge & Nose-Dive!
    const brakeLunge = racer.gLong < -0.2 ? racer.gLong * 0.72 : racer.gLong * 0.48;
    const wantGBack = Math.max(-2.15, Math.min(1.65, brakeLunge + (racer.drsOpen ? 0.45 : 0) + (racer.ersActive ? 0.55 : 0) + racer.slipstream * 0.45));
    const wantGLat  = Math.max(-1.05, Math.min(1.05, racer.gLat * 0.25));
    const wantRoll  = Math.max(-0.082, Math.min(0.082, -racer.gLat * 0.021)); // ~4.7 deg dramatic cornering bank!
    if (racer === this.p1) {
      this._camGBack += (wantGBack - this._camGBack) * Math.min(1, dt * (racer.brake > 0.2 ? 12.0 : 7.5));
      this._camGLat  += (wantGLat - this._camGLat) * Math.min(1, dt * 8.0);
      this._camRoll  += (wantRoll - this._camRoll) * Math.min(1, dt * 8.5);
      this._camShakePhase += dt * 48;
    }
    const gBack = racer === this.p1 ? this._camGBack : 0;
    const gLat  = racer === this.p1 ? this._camGLat : 0;
    const cRoll = racer === this.p1 ? this._camRoll : 0;

    // Dramatic Cinema FOV Warp with Speed + Crisp Tightening Compression on Heavy Carbon Braking!
    const brakeFovDrop = (racer.brake > 0.15 && racer.speed > 10)
      ? (-9.8 * racer.brake * Math.min(1, racer.speed / 45))
      : 0;
    const targetFov = (mode === 'cockpit' || mode === 'nose' ? 68 : 59)
      + speedRatio * 18.5
      + (racer.drsOpen ? 5.0 : 0)
      + (racer.ersActive ? 5.5 : 0)
      + racer.slipstream * 4.5
      + brakeFovDrop;
    cam.fov += (targetFov - cam.fov) * Math.min(1, dt * (racer.brake > 0.2 ? 11.5 : 7.5));
    cam.updateProjectionMatrix();

    // High-speed asphalt rumble + visceral threshold braking shudder + kerb + impact jolt!
    const spdShake = Math.max(0, speedRatio - 0.62) * 0.042;
    const brakeShudder = (racer.brake > 0.22 && racer.speed > 14) ? (0.048 * racer.brake * Math.min(1, racer.speed / 50)) : 0;
    const loadShake = (racer.onKerb ? 0.055 : 0) + racer.tireLoad * 0.032 + brakeShudder;
    const impactShake = racer === this.p1 ? 0 : (racer.impactShock || 0) * 0.3;
    const shakeAmp = racer.pitState === 'servicing' ? 0 : (spdShake + loadShake + impactShake);
    const shX = Math.sin(this._camShakePhase * 1.3) * shakeAmp + (racer.impactDir ? racer.impactDir.x * impactShake * 0.8 : 0);
    const shY = Math.cos(this._camShakePhase * 2.1) * shakeAmp * 0.75 + impactShake * 0.25;

    const targetPos = new THREE.Vector3();
    const lookTarget = new THREE.Vector3();
    const slopeSin = Math.sin(racer.roadPitch || 0);
    const brakeDip = Math.min(0, racer.gLong); // negative G on braking!

    if (mode === 'tcam') {
      const [ox, oy, oz] = racer.spec.tcamPos;
      targetPos.copy(racer.pos)
        .addScaledVector(fwd, -oz - 0.85 - gBack * 0.62)
        .addScaledVector(right, gLat * 0.28)
        .add(new THREE.Vector3(ox + shX * 0.45, oy + 0.25 + shY * 0.45 - slopeSin * 1.1 + brakeDip * 0.032, 0));
      lookTarget.copy(racer.pos)
        .addScaledVector(fwd, 28)
        .addScaledVector(right, gLat * 0.9)
        .add(new THREE.Vector3(0, 0.75 + slopeSin * 26 + brakeDip * 0.30, 0));
      cam.position.lerp(targetPos, Math.min(1, dt * 22));
    } else if (mode === 'chase') {
      targetPos.copy(racer.pos)
        .addScaledVector(fwd, -7.0 - speedRatio * 1.15 - gBack * 1.05)
        .addScaledVector(right, -gLat + racer.steerAngle * -0.55)
        .add(new THREE.Vector3(shX, 2.58 + shY - slopeSin * 3.8 + brakeDip * 0.06, 0));
      lookTarget.copy(racer.pos)
        .addScaledVector(fwd, 13)
        .addScaledVector(right, gLat * 0.6)
        .add(new THREE.Vector3(0, 0.84 + slopeSin * 13 + brakeDip * 0.16, 0));
      cam.position.lerp(targetPos, Math.min(1, dt * 13));
    } else if (mode === 'rear') {
      targetPos.copy(racer.pos).addScaledVector(fwd, -5.5 - gBack * 0.85).addScaledVector(right, -gLat * 0.65).add(new THREE.Vector3(shX, 1.52 + shY - slopeSin * 2.5 + brakeDip * 0.04, 0));
      lookTarget.copy(racer.pos).addScaledVector(fwd, 18).add(new THREE.Vector3(0, 0.72 + slopeSin * 18 + brakeDip * 0.18, 0));
      cam.position.lerp(targetPos, Math.min(1, dt * 15));
    } else if (mode === 'cockpit') {
      const [ox, oy, oz] = racer.spec.cockpitCam;
      targetPos.copy(racer.pos).addScaledVector(fwd, -oz - gBack * 0.28).add(new THREE.Vector3(ox + shX * 0.35, oy + shY * 0.35 + brakeDip * 0.022, 0));
      lookTarget.copy(racer.pos).addScaledVector(fwd, 35).add(new THREE.Vector3(0, oy - 0.08 + slopeSin * 34 + brakeDip * 0.34, 0));
      cam.position.copy(targetPos);
    } else {
      const [ox, oy, oz] = racer.spec.noseCam;
      targetPos.copy(racer.pos).addScaledVector(fwd, -oz).add(new THREE.Vector3(ox + shX * 0.25, oy + shY * 0.25, 0));
      lookTarget.copy(racer.pos).addScaledVector(fwd, 40).add(new THREE.Vector3(0, oy - 0.05 + slopeSin * 38 + brakeDip * 0.22, 0));
      cam.position.copy(targetPos);
    }

    // 追尾鏡頭留在護牆內側，貼牆行駛時不會穿到牆外
    if (mode === 'chase' || mode === 'rear') {
      const q = this.track.project(cam.position, racer.s), side = q.lateral > 0 ? 1 : -1;
      const over = side * (q.lateral - this.track.barrierFace(q.u, side, racer.lateral).lat) + 0.55;
      if (over > 0) cam.position.addScaledVector(q.frame.right, -side * over);
    }

    // 撞擊：鏡頭先被慣性甩出去再彈回（_kick），外加衰減的手持震動（_trauma）
    let tr = 0;
    if (racer === this.p1) {
      const k = mode === 'cockpit' ? 0.45 : (mode === 'nose' ? 0.3 : 1), t = this._camShakePhase;
      cam.position.addScaledVector(this._kick, -k); cam.position.y = Math.max((racer.pos.y || 0) + 0.32, cam.position.y);
      tr = this._trauma * this._trauma;
      lookTarget.x += (Math.sin(t * 0.83) + Math.sin(t * 1.91 + 1.3)) * tr * 0.55; lookTarget.y += (Math.sin(t * 1.07 + 2.1) + Math.sin(t * 2.3)) * tr * 0.42; lookTarget.z += Math.sin(t * 0.97 + 0.7) * tr * 0.55;
    }
    cam.up.set(0, 1, 0).addScaledVector(right, Math.sin(cRoll) + Math.sin(this._camShakePhase * 0.71) * tr * 0.10).normalize();
    cam.lookAt(lookTarget);
  }

  _drawSpeedFX() {
    if (!this.fxCtx || !this.fxCanvas) return;
    const ctx = this.fxCtx;
    const w = this.fxCanvas.width, h = this.fxCanvas.height;
    ctx.clearRect(0, 0, w, h);
    if ((this.screen !== 'racing' && this.screen !== 'countdown') || !this.p1 || this.p1.pitState === 'servicing') return;

    const kmh = Math.max(0, this.p1.speed * 3.6);
    const boost = (this.p1.drsOpen ? 0.32 : 0) + (this.p1.ersActive ? 0.38 : 0) + this.p1.slipstream * 0.35;
    const speedIntensity = Math.min(1.0, Math.max(0, (kmh - 210) / 145) + boost);

    // 1. Cinema Radial High-Speed Air Streaks at Screen Periphery!
    if (speedIntensity > 0.06) {
      const cx = w * 0.5, cy = h * 0.48;
      const maxR = Math.hypot(cx, cy);
      const count = Math.floor(18 + speedIntensity * 34);
      const t = performance.now() * 0.018;
      ctx.save();
      for (let i = 0; i < count; i++) {
        const ang = ((i * 2.39996 + Math.floor(t * 0.7) * 0.13) % (Math.PI * 2));
        const rInner = maxR * (0.58 - speedIntensity * 0.18 + ((i * 19 + t * 12) % 24) * 0.008);
        const rOuter = maxR * 1.04;
        const alpha = speedIntensity * (0.10 + ((i * 7) % 10) * 0.018);
        const isCyan = (this.p1.drsOpen || this.p1.ersActive || this.p1.slipstream > 0.25) && i % 2 === 0;
        ctx.strokeStyle = isCyan ? `rgba(56, 232, 255, ${alpha.toFixed(3)})` : `rgba(225, 240, 255, ${alpha.toFixed(3)})`;
        ctx.lineWidth = 1.2 + speedIntensity * 1.6;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * rInner, cy + Math.sin(ang) * rInner);
        ctx.lineTo(cx + Math.cos(ang) * rOuter, cy + Math.sin(ang) * rOuter);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 2. Heavy Carbon Braking (>1.2G) & Collision Impact Crimson Tension Vignette + Live Braking-G Indicator!
    const brakeG = Math.max(0, -this.p1.gLong - 1.15) / 3.8;
    const hitF = this._impactFlash || 0;
    if (brakeG > 0.04 || hitF > 0.03) {
      const gr = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.28, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.54);
      gr.addColorStop(0, 'rgba(255, 60, 12, 0)');
      const alpha = Math.min(0.30, brakeG * 0.20 + hitF * 0.30);
      gr.addColorStop(1, hitF > 0.12 ? `rgba(255, 92, 18, ${alpha.toFixed(3)})` : `rgba(230, 22, 14, ${alpha.toFixed(3)})`);
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, w, h);
    }
    // Crisp live F1 Braking-G readout pill above pedals when hard braking!
    if (this.screen === 'racing' && this.selectedMode !== 'split' && this.p1.brake > 0.2 && this.p1.gLong < -1.4 && this.p1.speed > 10) {
      const gVal = Math.abs(this.p1.gLong).toFixed(1);
      ctx.save();
      const bx = w * 0.5 + 36, by = h - 144;
      ctx.fillStyle = 'rgba(225, 16, 12, 0.88)';
      ctx.beginPath();
      if (ctx.roundRect) ctx.roundRect(bx - 46, by - 12, 92, 22, 11);
      else ctx.rect(bx - 46, by - 12, 92, 22);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 11px "Orbitron", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(`BRAKE −${gVal}G`, bx, by - 0.5);
      ctx.restore();
    }
    if (this._tunnelExitFlash > 0.02) {
      const fa = Math.min(0.36, this._tunnelExitFlash * 0.52);
      ctx.fillStyle = `rgba(245, 250, 255, ${fa.toFixed(3)})`;
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Minimalist F1 Rear & Side Proximity Radar Arc (ONLY visible when a rival is within 25m behind/alongside!)
    if (this.screen === 'racing' && this.selectedMode !== 'split' && this.racers.length > 1) {
      const fwdX = -Math.sin(this.p1.yaw), fwdZ = -Math.cos(this.p1.yaw);
      const rgtX =  Math.cos(this.p1.yaw), rgtZ = -Math.sin(this.p1.yaw);
      const threats = [];
      for (const r of this.racers) {
        if (r === this.p1 || r.pitState === 'servicing') continue;
        const dx = r.pos.x - this.p1.pos.x;
        const dz = r.pos.z - this.p1.pos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 25 || dist < 0.5) continue;
        const relFwd = dx * fwdX + dz * fwdZ;
        const relRight = dx * rgtX + dz * rgtZ;
        if (relFwd > 5.5 || relFwd < -24.5) continue;
        threats.push({ dist, ang: Math.atan2(-relFwd, relRight) });
      }
      if (threats.length > 0) {
        const cx = w * 0.5;
        const cy = h - 188;
        const rArc = 38;
        ctx.save();
        // Subtle base radar ring + tiny center F1 chevron
        ctx.strokeStyle = 'rgba(220, 236, 255, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, rArc, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(220, 240, 255, 0.65)';
        ctx.beginPath();
        ctx.moveTo(cx, cy - 6);
        ctx.lineTo(cx + 4.5, cy + 5);
        ctx.lineTo(cx, cy + 2.5);
        ctx.lineTo(cx - 4.5, cy + 5);
        ctx.closePath();
        ctx.fill();

        for (const th of threats) {
          const prox = Math.max(0, Math.min(1, 1 - (th.dist - 3.5) / 21.5));
          const isDanger = th.dist < 9.5;
          const halfSpan = 0.26 + prox * 0.34;
          const alpha = 0.38 + prox * 0.62;
          ctx.strokeStyle = isDanger
            ? `rgba(255, 42, 36, ${alpha.toFixed(2)})`
            : `rgba(255, 184, 0, ${alpha.toFixed(2)})`;
          ctx.lineWidth = isDanger ? 5.2 : 3.8;
          ctx.lineCap = 'round';
          ctx.shadowColor = isDanger ? 'rgba(255, 42, 36, 0.85)' : 'rgba(255, 184, 0, 0.72)';
          ctx.shadowBlur = isDanger ? 14 : 8;
          ctx.beginPath();
          ctx.arc(cx, cy, rArc, th.ang - halfSpan, th.ang + halfSpan);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  _initDeltaTracker(circuitId) {
    this._deltaCircuitId = circuitId;
    this._curLapSplits = new Float32Array(DELTA_BUCKETS).fill(-1);
    this._lastSplitBucket = -1;
    this._pbDeltaBest = null;
    this._pbLapSplits = null;
    try {
      const store = JSON.parse(localStorage.getItem(DELTA_KEY) || '{}');
      const rec = store[circuitId];
      if (rec && typeof rec.bestLap === 'number' && Array.isArray(rec.splits) && rec.splits.length === DELTA_BUCKETS) {
        this._pbDeltaBest = rec.bestLap;
        this._pbLapSplits = rec.splits;
      }
    } catch (_) {}
  }

  _sampleLapDelta() {
    if (!this.p1 || this.screen !== 'racing' || this.p1.finished || this.p1.totalProgress <= 8) return null;
    const lapElapsed = Math.max(0, this.raceTime - this.p1.lapStartTime);
    const u = Math.max(0, Math.min(0.9999, this.p1.prevU));
    const bIdx = Math.min(DELTA_BUCKETS - 1, Math.floor(u * DELTA_BUCKETS));

    if (bIdx > this._lastSplitBucket && bIdx - this._lastSplitBucket < 40) {
      const prevB = this._lastSplitBucket;
      const prevT = prevB >= 0 ? this._curLapSplits[prevB] : 0;
      const span = bIdx - Math.max(0, prevB);
      for (let k = Math.max(0, prevB + 1); k <= bIdx; k++) {
        const frac = span > 0 ? (k - Math.max(0, prevB)) / span : 1;
        this._curLapSplits[k] = prevT + (lapElapsed - prevT) * frac;
      }
      this._lastSplitBucket = bIdx;
    } else if (this._lastSplitBucket < 0 && bIdx < 20) {
      for (let k = 0; k <= bIdx; k++) this._curLapSplits[k] = lapElapsed * (k / Math.max(1, bIdx));
      this._lastSplitBucket = bIdx;
    }

    if (!this._pbLapSplits || this.p1.totalProgress < 25 || u < 0.015) return null;
    const posF = u * DELTA_BUCKETS;
    const i0 = Math.min(DELTA_BUCKETS - 1, Math.floor(posF));
    const i1 = Math.min(DELTA_BUCKETS - 1, i0 + 1);
    const t0 = this._pbLapSplits[i0];
    const t1 = this._pbLapSplits[i1];
    if (t0 < 0 || t1 < 0) return null;
    const refT = t0 + (t1 - t0) * (posF - i0);
    return lapElapsed - refT;
  }

  _commitLapDelta(lapTime) {
    if (!lapTime || !isFinite(lapTime) || lapTime < 5) return;
    const validCount = this._curLapSplits ? this._curLapSplits.reduce((acc, v) => acc + (v >= 0 ? 1 : 0), 0) : 0;
    if (validCount > DELTA_BUCKETS * 0.6 && (this._pbDeltaBest === null || lapTime < this._pbDeltaBest)) {
      // Fill any missing leading/trailing buckets cleanly by linear interpolation to lapTime
      const finalized = new Array(DELTA_BUCKETS);
      let lastVal = 0;
      for (let k = 0; k < DELTA_BUCKETS; k++) {
        if (this._curLapSplits[k] >= 0) lastVal = this._curLapSplits[k];
        else lastVal = Math.min(lapTime, lastVal + (lapTime / DELTA_BUCKETS));
        finalized[k] = Number(lastVal.toFixed(3));
      }
      this._pbDeltaBest = lapTime;
      this._pbLapSplits = finalized;
      try {
        const store = JSON.parse(localStorage.getItem(DELTA_KEY) || '{}');
        store[this._deltaCircuitId] = { bestLap: Number(lapTime.toFixed(3)), splits: finalized };
        localStorage.setItem(DELTA_KEY, JSON.stringify(store));
      } catch (_) {}
    }
    this._curLapSplits = new Float32Array(DELTA_BUCKETS).fill(-1);
    this._lastSplitBucket = -1;
  }

  _updateHUD() {
    if (!this.p1) return;
    const standings = this._getStandings();
    const p1Rank = standings.indexOf(this.p1) + 1;

    // Top-right clock, lap & Live Personal-Best Sector Delta!
    document.getElementById('hud-pos').textContent = `P${p1Rank} / ${standings.length}`;
    document.getElementById('hud-lap').textContent = `LAP ${Math.min(this.p1.lap, this.selectedLaps)} / ${this.selectedLaps}`;
    document.getElementById('hud-clock').textContent = fmtTime(this.raceTime);

    const deltaEl = document.getElementById('hud-delta');
    if (deltaEl) {
      const dSec = this._sampleLapDelta();
      if (dSec === null) {
        deltaEl.className = 'hud-delta';
      } else {
        const clamped = Math.max(-99.99, Math.min(99.99, dSec));
        const cls = clamped <= -0.02 ? 'faster' : (clamped >= 0.02 ? 'slower' : 'even');
        deltaEl.className = `hud-delta show ${cls}`;
        deltaEl.textContent = clamped < -0.005
          ? `−${Math.abs(clamped).toFixed(2)}s`
          : `+${Math.abs(clamped).toFixed(2)}s`;
      }
    }

    // Sectors
    for (let i = 0; i < 3; i++) {
      const pill = document.getElementById(`sec-${i + 1}`);
      const st = this.p1.sectorTimes[i];
      pill.classList.remove('purple', 'green', 'yellow');
      if (st) {
        pill.textContent = `S${i + 1} ${st.time.toFixed(1)}s`;
        pill.classList.add(st.isBest ? 'purple' : 'green');
      } else {
        pill.textContent = `S${i + 1} --.-`;
      }
    }

    // High-Visibility F1 BOX BOX Pit-Stop Alert (DISABLED on Final Lap!) OR Active Pit Limiter 80 KM/H Pill
    const cb = document.getElementById('corner-banner');
    const isFinalLap = this.p1.lap >= this.selectedLaps;
    const pitLimOn = !!this.p1.pitLimiterActive && this.p1.pitState !== 'servicing';
    const needPit = !isFinalLap && (this.p1.tireLife < 38 || this.p1.wingHealth < 38) && this.p1.pitState !== 'servicing' && !this.p1.finished;
    if (this.track && this.track.setPitGuidance) this.track.setPitGuidance(needPit);

    const pitAlert = document.getElementById('pit-call-alert');
    const hudDashEl = document.getElementById('hud-dash');
    if (hudDashEl) hudDashEl.classList.toggle('pit-urgent', needPit);
    if (pitAlert) {
      pitAlert.classList.toggle('show', needPit || pitLimOn);
      if (pitLimOn) {
        pitAlert.classList.remove('imminent', 'critical');
        const tagEl = document.getElementById('pit-call-tag');
        const mainEl = document.getElementById('pit-call-main');
        const distEl = document.getElementById('pit-call-dist');
        if (tagEl) tagEl.textContent = 'PIT ASSIST';
        if (mainEl) mainEl.textContent = '順暢進站輔助 140 KM/H';
        if (distEl) distEl.textContent = '滑入前方綠色 PIT BOX 換胎格';
      } else if (needPit) {
        const pl = this.track.pitLane;
        const uNow = this.p1.prevU;
        const inEntryWindow = uNow >= pl.entryStart - 0.012 && uNow <= pl.boxEnd;
        let du = pl.entryStart - uNow;
        if (du < 0) du += 1.0;
        const distM = inEntryWindow ? 0 : Math.max(0, Math.round(du * this.track.totalLength));
        const imminent = inEntryWindow || distM <= 380;
        const critical = this.p1.tireLife < 22 || this.p1.wingHealth < 25;

        pitAlert.classList.toggle('imminent', imminent);
        pitAlert.classList.toggle('critical', critical);

        const tagEl = document.getElementById('pit-call-tag');
        const mainEl = document.getElementById('pit-call-main');
        const distEl = document.getElementById('pit-call-dist');
        const tireLow = this.p1.tireLife <= this.p1.wingHealth;
        if (tagEl) tagEl.textContent = inEntryWindow ? 'PIT IN ↘↘' : (imminent ? 'BOX NOW ↘' : 'BOX BOX ↘');
        if (mainEl) {
          mainEl.textContent = tireLow
            ? `輪胎 ${Math.round(this.p1.tireLife)}%`
            : `耐久 ${Math.round(this.p1.wingHealth)}%`;
        }
        if (distEl) {
          if (inEntryWindow) {
            distEl.textContent = '立刻靠右進維修站 (2.2s) ↘';
          } else if (distM <= 380) {
            distEl.textContent = `前方 ${distM}m 靠右切入進站 ↘`;
          } else {
            distEl.textContent = `右側維修站 ${distM}m`;
          }
        }
      }
    }

    // Hide normal corner banner while Pit Call, Pit Limiter, or Pit Servicing is active so only ONE slim pill sits at the very top!
    const hideCorner = needPit || pitLimOn || this.p1.pitState === 'servicing';
    if (cb) cb.style.display = hideCorner ? 'none' : 'flex';
    if (!hideCorner && cb) {
      if (this.p1.pitState === 'servicing') {
        cb.style.opacity = '1';
        document.getElementById('corner-arrow').textContent = 'PIT';
        document.getElementById('corner-text').textContent = '維修站 · 閃電換胎＋車體修復中';
      } else if (this.p1.totalProgress < 15) {
        const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
        cb.style.opacity = '1';
        document.getElementById('corner-arrow').textContent = 'START';
        document.getElementById('corner-text').textContent = `${ct.name} · ${ct.subtitle}`;
      } else if (this.p1.slipstream > 0.25) {
        cb.style.opacity = '1';
        document.getElementById('corner-arrow').textContent = 'DRAFT';
        document.getElementById('corner-text').textContent = '吃進前車尾流 · 加速超車！';
      } else {
        const c = this.track.getUpcomingCorner(this.p1.prevU);
        if (c) {
          cb.style.opacity = '1';
          document.getElementById('corner-arrow').textContent = c.dir === 'L' ? '◀' : '▶';
          document.getElementById('corner-text').textContent = `${c.name} · ${c.action} (${c.distM}m)`;
        } else {
          const drsZ = this.track.isInDRS(this.p1.prevU);
          const elevVal = this.selectedCircuitId === 'penghu_bridge'
            ? Math.max(0, Math.round(this.p1.pos.y))
            : Math.max(0, Math.round(this.p1.pos.y * 10));
          const elevPrefix = this.selectedCircuitId === 'penghu_bridge' ? '海面高' : '海拔';
          const elevTag = this.track.hasElevation
            ? ` · ${elevPrefix} ${elevVal}m${this.p1.roadPitch > 0.015 ? ' ↗' : (this.p1.roadPitch < -0.015 ? ' ↘' : '')}`
            : '';
          document.getElementById('corner-arrow').textContent = drsZ ? 'DRS' : '▲';
          document.getElementById('corner-text').textContent = drsZ
            ? `${drsZ.name} · Space 開啟 DRS${elevTag}`
            : `${this.track.sectorNames[this.track.getSector(this.p1.prevU)]}${elevTag}`;
        }
      }
    }

    // Live Pit Stop Progress Banner
    const pitOv = document.getElementById('pit-overlay');
    if (pitOv) {
      const servicing = this.p1.pitState === 'servicing';
      pitOv.classList.toggle('show', servicing);
      if (servicing) {
        const pct = Math.min(100, (this.p1.pitTimer / this.p1.pitDuration) * 100);
        document.getElementById('pit-clock').textContent = `${this.p1.pitTimer.toFixed(1)}s / ${this.p1.pitDuration.toFixed(1)}s`;
        document.getElementById('pit-bar-fill').style.width = `${pct.toFixed(1)}%`;
      }
    }

    // Timing Tower (Single-player modes — crisp shortCode prevents truncation!)
    if (this.selectedMode !== 'split') {
      const rows = document.getElementById('tower-rows');
      const leadProg = standings[0].totalProgress;
      rows.innerHTML = standings.slice(0, 10).map((r, i) => {
        const gap = i === 0 ? 'LEADER' : `+${((leadProg - r.totalProgress) / 58).toFixed(1)}s`;
        const carTag = r.spec.shortCode || r.spec.id.toUpperCase();
        return `
          <div class="tower-row ${r.isPlayer ? 'player' : ''}">
            <span class="tower-pos">${i + 1}</span>
            <span class="tower-bar" style="background:${r.livery.badge}"></span>
            <span class="tower-code">${r.code}</span>
            <span class="tower-car">${carTag}</span>
            <span class="tower-gap">${gap}</span>
          </div>`;
      }).join('');
      this._drawMinimap();
    }

    // P1 Dashboard (Speed, Gear, 15 RPM LEDs, DRS, ERS, Tire)
    const kmh1 = Math.max(0, Math.round(this.p1.speed * 3.6));
    document.getElementById('dash-speed').textContent = kmh1;
    document.getElementById('dash-gear').textContent = this.p1.gear === 0 ? 'R' : this.p1.gear;
    const litLeds = Math.round(this.p1.rpmRatio * 15);
    for (let i = 0; i < 15; i++) {
      const led = document.getElementById(`led-${i}`);
      led.className = 'rpm-led';
      if (i < litLeds) {
        led.classList.add(i < 5 ? 'on-g' : (i < 10 ? 'on-r' : 'on-p'));
      }
    }
    const drsEl = document.getElementById('flag-drs');
    drsEl.className = 'flag-pill';
    if (this.p1.pitLimiterActive) { drsEl.classList.add('pit-lim'); drsEl.textContent = 'PIT LIM 140'; }
    else if (this.p1.drsOpen) { drsEl.classList.add('drs-open'); drsEl.textContent = 'DRS OPEN'; }
    else if (this.p1.drsAvailable) { drsEl.classList.add('drs-avail'); drsEl.textContent = 'DRS READY'; }
    else { drsEl.textContent = 'DRS (Space)'; }

    const ersEl = document.getElementById('flag-ers');
    ersEl.className = `flag-pill ${this.p1.ersActive ? 'ers-on' : ''}`;
    ersEl.textContent = this.p1.ersActive ? 'ERS BOOST' : 'ERS (E)';

    document.getElementById('ers-pct').textContent = `${Math.round(this.p1.ersEnergy)}%`;
    document.getElementById('ers-fill').style.width = `${this.p1.ersEnergy}%`;
    const tPctEl = document.getElementById('tire-pct');
    const tFillEl = document.getElementById('tire-fill');
    const tLife = Math.round(this.p1.tireLife);
    tPctEl.textContent = `${tLife}%`;
    tPctEl.classList.toggle('crit', tLife < 32);
    tFillEl.style.width = `${this.p1.tireLife}%`;
    tFillEl.classList.toggle('warn', tLife >= 32 && tLife < 60);
    tFillEl.classList.toggle('crit', tLife < 32);

    const hpPctEl = document.getElementById('hp-pct');
    const hpFillEl = document.getElementById('hp-fill');
    if (hpPctEl && hpFillEl) {
      const hp = Math.round(this.p1.wingHealth);
      hpPctEl.textContent = `${hp}%`;
      hpPctEl.classList.toggle('crit', hp < 35);
      hpFillEl.style.width = `${this.p1.wingHealth}%`;
      hpFillEl.classList.toggle('warn', hp >= 35 && hp < 65);
      hpFillEl.classList.toggle('crit', hp < 35);
    }

    // Sync Minimalist Steering Wheel (±72°) & Metallic Brake/Gas Pedals
    const wheelSvg = document.getElementById('sim-wheel-svg');
    if (wheelSvg) {
      const deg = -this.p1.steerAngle * 72;
      wheelSvg.style.transform = `rotate(${deg.toFixed(1)}deg)`;
      document.getElementById('meter-gas').style.height   = `${Math.round(this.p1.throttle * 100)}%`;
      document.getElementById('meter-brake').style.height = `${Math.round(this.p1.brake * 100)}%`;
      document.getElementById('ctrl-gas').classList.toggle('pressed', this.p1.throttle > 0.1);
      document.getElementById('ctrl-brake').classList.toggle('pressed', this.p1.brake > 0.1);
      document.getElementById('ctrl-left').classList.toggle('pressed', this.p1.steerAngle > 0.15);
      document.getElementById('ctrl-right').classList.toggle('pressed', this.p1.steerAngle < -0.15);
    }

    // P2 Split-Screen HUD
    if (this.p2 && this.selectedMode === 'split') {
      const p2Rank = standings.indexOf(this.p2) + 1;
      document.getElementById('p2-speed').textContent = Math.max(0, Math.round(this.p2.speed * 3.6));
      document.getElementById('p2-gear').textContent = this.p2.gear === 0 ? 'R' : this.p2.gear;
      document.getElementById('p2-meta').textContent = `P${p2Rank} · LAP ${Math.min(this.p2.lap, this.selectedLaps)}/${this.selectedLaps} · ${this.p2.drsOpen ? 'DRS OPEN' : 'ERS ' + Math.round(this.p2.ersEnergy) + '%'}`;
    }
  }

  _drawMinimap() {
    const cvs = document.getElementById('minimap-canvas');
    const ctx = cvs.getContext('2d');
    const w = cvs.width, h = cvs.height;
    ctx.clearRect(0, 0, w, h);

    // Dynamic auto-scaled compass bounds for ALL 5 Taiwan GP circuits!
    const b = this.track.minimapBounds || { minX: -495, maxX: 515, minZ: -365, maxZ: 285 };
    const spanX = Math.max(100, b.maxX - b.minX);
    const spanZ = Math.max(100, b.maxZ - b.minZ);
    const mapX = (x) => ((x - b.minX) / spanX) * (w - 18) + 9;
    const mapY = (z) => ((z - b.minZ) / spanZ) * (h - 24) + 12;

    // Regional compass labels
    const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
    ctx.fillStyle = 'rgba(147,162,189,0.78)';
    ctx.font = 'bold 9px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(ct.northLabel || 'N', w * 0.5, 9);
    ctx.fillText(ct.southLabel || 'S', w * 0.5, h - 3);

    // Draw real Taichung circuit loop
    ctx.strokeStyle = 'rgba(255,255,255,0.42)';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    this.track.samples.forEach((s, i) => {
      if (i % 4 !== 0) return;
      const px = mapX(s.pos.x), py = mapY(s.pos.z);
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();

    // Draw Real 3D Pit Lane Loop & Glowing Green PIT Box Marker on Minimap!
    const pl = this.track.pitLane;
    if (pl) {
      ctx.strokeStyle = '#00ff88';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      for (let k = 0; k <= 12; k++) {
        const u = pl.entryStart + (k / 12) * (pl.exitEnd - pl.entryStart);
        const f = this.track.getFrameAtS(u * this.track.totalLength);
        const lat = (k > 1 && k < 11) ? pl.laneCenterLat + 4 : 0;
        const pp = f.pos.clone().addScaledVector(f.right, lat);
        const px = mapX(pp.x), py = mapY(pp.z);
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.stroke();
      const fb = this.track.getFrameAtS(pl.boxCenter * this.track.totalLength);
      const bp = fb.pos.clone().addScaledVector(fb.right, pl.laneCenterLat + 8);
      const bpx = mapX(bp.x), bpy = mapY(bp.z);
      const needPitNow = this.p1 && this.p1.lap < this.selectedLaps && (this.p1.tireLife < 38 || this.p1.wingHealth < 38) && this.p1.pitState !== 'servicing' && !this.p1.finished;
      if (needPitNow) {
        const pulse = (performance.now() * 0.004) % 1;
        ctx.strokeStyle = `rgba(0, 255, 136, ${(1 - pulse).toFixed(2)})`;
        ctx.lineWidth = 2.6;
        ctx.beginPath();
        ctx.arc(bpx, bpy, 5 + pulse * 15, 0, Math.PI * 2);
        ctx.stroke();
        // High-contrast glowing PIT badge pill on minimap when pitting is needed
        ctx.fillStyle = '#00ff88';
        ctx.fillRect(bpx - 12, bpy + 1, 24, 11);
        ctx.fillStyle = '#04120a';
        ctx.font = '900 8px Orbitron, sans-serif';
        ctx.fillText('PIT', bpx, bpy + 9.5);
      } else {
        ctx.fillStyle = '#00ff88';
        ctx.font = 'bold 8px Orbitron, sans-serif';
        ctx.fillText('PIT', bpx, bpy + 7);
      }
    }

    // Draw real Taichung landmark pins (歌劇院 / 市政府 / 秋紅谷 / 新光遠百 / 夏綠地)
    for (const lm of this.track.landmarks) {
      ctx.fillStyle = lm.color;
      ctx.beginPath();
      ctx.arc(mapX(lm.x), mapY(lm.z), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    // Draw racers
    for (const r of this.racers) {
      ctx.fillStyle = r.isPlayer ? '#00e5ff' : r.livery.badge;
      ctx.beginPath();
      ctx.arc(mapX(r.pos.x), mapY(r.pos.z), r.isPlayer ? 4.8 : 3.0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  _loadPB() {
    try { return JSON.parse(localStorage.getItem(PB_KEY) || 'null'); } catch (_) { return null; }
  }

  _savePB(data) {
    try { localStorage.setItem(PB_KEY, JSON.stringify(data)); } catch (_) {}
  }

  _onResize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.renderer.setSize(w, h);
    if (this.fxCanvas) { this.fxCanvas.width = w; this.fxCanvas.height = h; }
    const aspect = w / Math.max(1, h);
    this.garageCam.aspect = aspect;
    this.garageCam.fov = aspect < 1.35 ? 46 : 40;
    this.garageCam.updateProjectionMatrix();
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const rawDt = this.clock.getDelta();
    let dt = Math.min(0.05, rawDt);
    const raceView = this.screen !== 'splash' && this.screen !== 'garage';
    if (raceView !== this._worldRace) this._setWorldLighting(raceView);
    if (this.screen === 'racing') this._watchPerf(rawDt);

    if (this.screen === 'splash' || this.screen === 'garage') {
      if (this.screen === 'splash') {
        // Live 3D Cinema Splash Camera Sweep: dramatic low-slung hero angle framing the metallic Blender F1 car!
        this._splashAngle += dt * 0.20;
        const rad = 5.45;
        this.garageCam.position.set(
          Math.cos(this._splashAngle) * rad,
          1.42 + Math.sin(this._splashAngle * 0.7) * 0.22,
          Math.sin(this._splashAngle) * rad
        );
        // Offset target slightly left-of-car so the gleaming F1 car frames dynamically on the right of the hero typography!
        this.garageCam.lookAt(-0.85, 0.52, 0.15);
      } else {
        this.controls.update();
      }
      // Animate Garage Interactive DRS & McLaren 720S Dihedral Butterfly Doors!
      if (this.garageRig) {
        const spec = VEHICLES.find((v) => v.id === this.selectedVehicleId) || VEHICLES[0];
        this.garageDRSAnim += ((this.garageDRSOpen ? 1 : 0) - this.garageDRSAnim) * Math.min(1, dt * 8);
        if (this.garageRig.drsNode) {
          this.garageRig.drsNode.rotation.x = this.garageDRSAnim * (spec.drsOpenAngle || -0.42);
        }
        this.garageDoorsAnim += ((this.garageDoorsOpen ? 1 : 0) - this.garageDoorsAnim) * Math.min(1, dt * 6);
        if (this.garageRig.doorL && this.garageRig.doorR) {
          // Authentic upward-and-outward McLaren 720S Dihedral Butterfly Door lift!
          const a = this.garageDoorsAnim;
          this.garageRig.doorL.rotation.set(-a * 0.78, -a * 0.28, -a * 0.58);
          this.garageRig.doorR.rotation.set(-a * 0.78,  a * 0.28,  a * 0.58);
        }
      }
      this.sunLight.position.set(-14, 24, 16);
      this.sunLight.target.position.set(0, 0.5, 0);
      this.sunLight.target.updateMatrixWorld();
      if (this.brakeGlowLight) this.brakeGlowLight.intensity = 0;
      if (this.fxCtx) this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, window.innerWidth, window.innerHeight);
      this.renderer.render(this.scene, this.garageCam);
      return;
    }

    // Stage 1: Silent 3-2-1 Pre-Countdown (0..2.4s, completely quiet!)
    // Stage 2: F1 5-Red-Lights Sequence (2.4..6.55s, gentle engine fade-in + soft start lights -> LIGHTS OUT!)
    if (this.screen === 'countdown') {
      this.countdownTimer += dt;
      const preDur = 2.4;
      const inP1 = this._getPlayerInput(1);

      if (this.countdownTimer < preDur) {
        // Silent 3 -> 2 -> 1 visual pre-countdown (ZERO engine noise, ZERO beeps!)
        const digit = Math.max(1, 3 - Math.floor(this.countdownTimer / 0.8));
        if (digit !== this._preCountDigit) {
          this._preCountDigit = digit;
          const numEl = document.getElementById('pre-countdown-num');
          if (numEl) {
            numEl.textContent = String(digit);
            numEl.style.animation = 'none';
            void numEl.offsetWidth;
            numEl.style.animation = '';
          }
        }
        if (this.p1) {
          this.p1.throttle = 0;
          this.p1.brake = inP1.brake;
          this.p1.steerAngle += (inP1.steer - this.p1.steerAngle) * Math.min(1, dt * 10);
          this.p1.rpmRatio = 0.14;
          this.p1.syncMesh();
        }
      } else {
        // Transition into F1 5-Red-Lights + gentle engine warm-up!
        if (!this._lightsPhaseStarted) {
          this._lightsPhaseStarted = true;
          const preEl = document.getElementById('pre-countdown');
          if (preEl) preEl.classList.remove('show');
          document.getElementById('start-lights').classList.add('show');
          this.audio.startEngine(this._pendingAudioProfile || 'v10_scream', true);
        }
        const lightT = this.countdownTimer - preDur;
        const shouldLit = Math.min(5, Math.floor(lightT / 0.70) + 1);
        if (shouldLit > this.countdownLit && lightT < 3.55) {
          this.countdownLit = shouldLit;
          this.track.setStartLights(shouldLit, false);
          this._updateStartLightUI(shouldLit, false);
          this.audio.playStartBeep(false);
        }
        // Lights out & away we go!
        if (lightT >= 4.15) {
          this.track.setStartLights(5, true);
          this._updateStartLightUI(5, true);
          this.audio.playStartBeep(true);
          this.screen = 'racing';
          const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
          this.showTeamRadio('LIGHTS OUT', ct.radioGo);
          setTimeout(() => document.getElementById('start-lights').classList.remove('show'), 950);
        }
        if (this.p1) {
          this.p1.throttle = inP1.throttle;
          this.p1.brake = inP1.brake;
          this.p1.steerAngle += (inP1.steer - this.p1.steerAngle) * Math.min(1, dt * 10);
          this.p1.rpmRatio = 0.20 + inP1.throttle * 0.65;
          this.p1.syncMesh();
        }
        // Gentle grid engine volume unless player actively presses gas to rev on grid!
        const gridScale = 0.36 + inP1.throttle * 0.64;
        this.audio.updateEngine(0.22 + inP1.throttle * 0.62, inP1.throttle, false, false, 0, 0, 0, 0, 0, gridScale);
      }
      this._updateHUD();
    }

    if (this.screen === 'racing') {
      if (this._slowmo > 0) { this._slowmo -= rawDt; dt *= 0.22 + 0.78 * Math.max(0, 1 - this._slowmo / 0.12); }
      this.raceTime += dt;
      const diff = DIFFICULTIES[this.selectedDiff] || DIFFICULTIES.strong;
      let leadProg = -9999;
      for (const r of this.racers) if (r.totalProgress > leadProg) leadProg = r.totalProgress;

      // 固定小步長：高速時不會穿牆，碰撞結果也不受幀率影響
      const n = Math.max(1, Math.ceil(dt / 0.0105)), h = dt / n;
      this.vfx.view = this.p1 && this.p1.pos;
      for (let k = 0; k < n; k++) { this._stepRacers(h, diff, leadProg, k, n); if (this.screen !== 'racing') break; }
      this._impactFlash = Math.max(0, this._impactFlash - dt * 3.8);

      // Time Trial Ghost Recording & Playback
      if (this.selectedMode === 'tt' && this.p1) {
        this.ghostRecTimer += dt;
        if (this.ghostRecTimer >= 0.1) {
          this.ghostRecTimer = 0;
          this.curGhostRec.push([this.raceTime - this.p1.lapStartTime, this.p1.pos.x, this.p1.pos.z, this.p1.yaw]);
        }
        if (this.ghostRig && this.ghostSamples.length > 2) {
          const tLap = this.raceTime - this.p1.lapStartTime;
          let idx = 0;
          while (idx < this.ghostSamples.length - 2 && this.ghostSamples[idx + 1][0] < tLap) idx++;
          const g0 = this.ghostSamples[idx], g1 = this.ghostSamples[idx + 1];
          const frac = Math.max(0, Math.min(1, (tLap - g0[0]) / Math.max(0.01, g1[0] - g0[0])));
          this.ghostRig.root.position.set(g0[1] + (g1[1] - g0[1]) * frac, 0.02, g0[2] + (g1[2] - g0[2]) * frac);
          this.ghostRig.root.rotation.y = g0[3];
        }
      }

      this.vfx.update(dt);
      const cone = this.vfx.impact.update(dt, this.racers);
      if (cone > 0) this.audio.playCone(cone);
      if (this.p1) this.audio.setScrape(this.p1.scrapeLevel || 0, this.p1.scrapePan || 0, this.p1.scrapeMat);
      this._hitFx = Math.max(0, this._hitFx - dt * 2.7); this._trauma = Math.max(0, this._trauma - dt * 1.7);
      const sub = Math.max(1, Math.ceil(dt / 0.008)), sh = dt / sub;
      for (let i = 0; i < sub; i++) { this._kickV.addScaledVector(this._kick, -210 * sh).multiplyScalar(Math.exp(-sh * 13)); this._kick.addScaledVector(this._kickV, sh); }
      this.track.update(dt);
      if (this.p1) {
        // Dynamic Braking Racing Line color feedback & Tunnel Acoustics / Optics / Eye Adaptation!
        this.track.updateRacingLine(this.p1.speed);
        const nowInTunnel = this.track.isInTunnel(this.p1.prevU, 0);
        if (this._wasInTunnel && !nowInTunnel && this.p1.speed > 20) {
          this._tunnelExitFlash = 0.68; // Crisp daylight eye-adaptation bloom bursting out of tunnel!
        }
        this._wasInTunnel = nowInTunnel;
        this._tunnelBlend += ((nowInTunnel ? 1 : 0) - this._tunnelBlend) * Math.min(1, dt * 6.5);
        this._tunnelExitFlash = Math.max(0, this._tunnelExitFlash - dt * 1.45);
        if (this.p1.rig && this.p1.rig.headlightBeamMat) {
          this.p1.rig.headlightBeamMat.opacity = 0; // P1 改用真實聚光燈
        }

        // Track shadow-casting key light smoothly with P1 so car & wings always cast crisp real-time shadows!
        this._aimSun(this.p1.pos, this.p1.yaw);
        if (this.brakeGlowLight) {
          const rx = Math.sin(this.p1.yaw), rz = Math.cos(this.p1.yaw);
          this.brakeGlowLight.position.set(this.p1.pos.x + rx * 2.55, (this.p1.pos.y || 0) + 0.65, this.p1.pos.z + rz * 2.55);
          this.brakeGlowLight.intensity = (this.p1.brake > 0.12 ? 14.0 * this.p1.brake : 2.2) * (0.12 + 0.88 * Math.max(this._tunnelBlend, (WORLD_ATMOS[this.selectedAtmos] || WORLD_ATMOS.night).night));
        }
        const kerbInt = (this.p1.onKerb && this.p1.speed > 12) ? Math.min(1, this.p1.speed / 62) : 0;
        this.audio.updateEngine(
          this.p1.rpmRatio, this.p1.throttle, this.p1.ersActive, this.p1.drsOpen,
          Math.min(1.15, Math.max(0, this.p1.speed) / 92), this.p1.tireLoad, this.p1.slipstream,
          this._tunnelBlend, kerbInt, 1.0, !!this.p1.pitLimiterActive, this.p1.brake
        );
      }
      this._updateHUD();
      this._drawSpeedFX();
    } else if (this.screen === 'spectate') {
      // Post-Race Live Spectator Mode: ALL cars continue racing/coasting & scenery stays alive!
      this.raceTime += dt;
      const diff = DIFFICULTIES[this.selectedDiff] || DIFFICULTIES.strong;
      let leadProg = -9999;
      for (const r of this.racers) if (r.totalProgress > leadProg) leadProg = r.totalProgress;
      for (const r of this.racers) {
        const aiCfg = r.finished ? { pace: 0.52, rubberBand: 0 } : diff;
        const aiIn = r.computeAIInput(dt, this.track, aiCfg, leadProg, this.racers, this.selectedLaps);
        r.stepPhysics(dt, aiIn, this.track, this.raceTime, this.selectedLaps, this.vfx, null, null, this.racers);
      }
      this.vfx.update(dt); this.vfx.impact.update(dt, this.racers); this.audio.setScrape(0); this._hitFx = 0; this._trauma = 0; this._kick.set(0, 0, 0);
      this.track.update(dt);
      this._refreshSpectateUI();

      // Keep timing tower & minimap live while watching other racers finish!
      if (this.selectedMode !== 'split') {
        const standings = this._getStandings();
        const rows = document.getElementById('tower-rows');
        const lProg = standings[0] ? standings[0].totalProgress : 0;
        if (rows) {
          rows.innerHTML = standings.slice(0, 10).map((r, i) => {
            const gap = r.finished ? 'FIN' : (i === 0 ? 'LEADER' : `+${((lProg - r.totalProgress) / 58).toFixed(1)}s`);
            const carTag = r.spec.shortCode || r.spec.id.toUpperCase();
            const isWatched = r === this.racers[this.spectateIdx];
            return `
              <div class="tower-row ${isWatched || r.isPlayer ? 'player' : ''}">
                <span class="tower-pos">${i + 1}</span>
                <span class="tower-bar" style="background:${r.livery.badge}"></span>
                <span class="tower-code">${r.code}</span>
                <span class="tower-car">${carTag}</span>
                <span class="tower-gap">${gap}</span>
              </div>`;
          }).join('');
        }
        this._drawMinimap();
      }
      const focusCar = this.racers[this.spectateIdx] || this.p1;
      if (focusCar) {
        this._aimSun(focusCar.pos, focusCar.yaw);
      }
    } else if (this.screen === 'countdown' && this.p1) {
      this._aimSun(this.p1.pos, this.p1.yaw);
    }
    this._updateHeadlights();

    // Render Single-Viewport, Post-Race Live Spectator, or 2P Split-Screen!
    const w = window.innerWidth, h = window.innerHeight;
    if (this.screen === 'spectate') {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      const targetCar = this.racers[this.spectateIdx] || this.p1;
      this._updateCamera(this.cameraP1, targetCar, dt, w / Math.max(1, h), 'chase');
      this._renderView(this.cameraP1);
    } else if (this.selectedMode === 'split' && this.p1 && this.p2) {
      const halfW = Math.floor(w / 2);
      this.renderer.setScissorTest(true);

      // Left Viewport: Player 1
      this._updateCamera(this.cameraP1, this.p1, dt, halfW / h);
      this.renderer.setViewport(0, 0, halfW, h);
      this.renderer.setScissor(0, 0, halfW, h);
      this.renderer.render(this.scene, this.cameraP1);

      // Right Viewport: Player 2
      this._updateCamera(this.cameraP2, this.p2, dt, (w - halfW) / h);
      this.renderer.setViewport(halfW, 0, w - halfW, h);
      this.renderer.setScissor(halfW, 0, w - halfW, h);
      this.renderer.render(this.scene, this.cameraP2);
    } else {
      this.renderer.setScissorTest(false);
      this._updateCamera(this.cameraP1, this.p1, dt, w / h);
      this.renderer.setViewport(0, 0, w, h);
      this._renderView(this.cameraP1);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__taichungGP = new TaichungGPGame();
});
