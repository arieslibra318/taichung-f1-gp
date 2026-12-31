// TAICHUNG GP — Main 3D WebGL Engine, 360° Interactive Paddock Garage, Split-Screen & Broadcast HUD
import * as THREE from '../vendor/three.module.js';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { VEHICLES, TIRES, AI_ROSTER, CAM_MODES, ATMOSPHERES, DIFFICULTIES, CIRCUITS, RELAY_ORDER, RELAY_POINTS } from './config.js?v=pit18';
import { TaichungCircuit } from './track.js?v=pit18';
import { ModelBank, RaceVFX, Racer } from './car.js?v=pit18';
import { Cockpit } from './carlook.js?v=pit18';
import { GameUI, setText } from './ui.js?v=pit18';
import { StoryMode } from './story.js?v=pit18';
import { RaceAudio } from './audio.js?v=pit18';
import { WORLD_ATMOS, skyEnvironment, U } from './realism.js?v=pit18';
import { RoadMirror, MIRROR } from './mirror.js?v=pit18';
import { PostFX } from './postfx.js?v=pit18';
import { collideCars, loadMasses, resetBody } from './impact.js?v=pit18';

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
    // 一律用畫布在版面上的大小；iPhone 被放大時 innerWidth 會跟著變，不能拿來排版
    this._measure();
    if (this.fxCanvas) {
      this.fxCanvas.width = this.vw;
      this.fxCanvas.height = this.vh;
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
    this.renderer.setSize(this.vw, this.vh, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    this.post = new PostFX(this.renderer); this.mirror = new RoadMirror(this.renderer);
    this.quality = 'auto';
    this._resScale = 1;
    this._perf = { t: 0, n: 0, step: 0 };
    this.scene = new THREE.Scene();
    this.cameraP1 = new THREE.PerspectiveCamera(62, this.vw / Math.max(1, this.vh), 0.2, 3200);
    this.cameraP2 = new THREE.PerspectiveCamera(62, this.vw / Math.max(1, this.vh), 0.2, 2800);
    this.garageCam = new THREE.PerspectiveCamera(40, this.vw / Math.max(1, this.vh), 0.1, 150);
    const narrow = (this.vw / Math.max(1, this.vh)) < 1.38;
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
    this.selectedDiff = 'normal';
    this.selectedAtmos = 'night';
    this.selectedCircuitId = 'taichung';
    this.p2VehicleId = 'mclaren720s';
    this.relay = null; // Active 6-Stage Taiwan Relay Championship state

    this.garageDRSOpen = false;
    this.garageDoorsOpen = false;
    this.garageDoorsAnim = 0;
    this.garageDRSAnim = 0;
    this.garageRig = null;

    this.camModeIdx = 1; // 預設追尾，看得到車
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
    this.simCtrl = { throttle: 0, brake: 0, steerLeft: 0, steerRight: 0, dragSteer: 0, dragging: false, drs: false, ers: false, hand: false };

    loadMasses();
    this._setupLighting();
    this._setupShowroomIBL();
    this._setupGarageShowroom();
    this.track = new TaichungCircuit(this.scene, this.loader);
    this.track.group.visible = true; this.garageGroup.visible = false;
    this.applyAtmosphere('night');

    this._bindUI();
    this._bindRaceUI();
    this._bindKeys();
    this._refreshRelayResumeUI();
    this._initShowroomCar();

    window.addEventListener('resize', () => this._onResize());
    if (window.ResizeObserver) new ResizeObserver(() => { if (this.canvas.offsetWidth !== this.vw || this.canvas.offsetHeight !== this.vh) { this._onResize(); this.ui._layout(); } }).observe(this.canvas); // 網址列收合、轉向時有些手機不送 resize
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
    this.mirror.on = q !== 'low' && this._perf.step < 5; this.mirror.scale = q === 'high' ? 0.6 : (this._perf.step >= 3 ? 0.35 : 0.5);
    this._lodBias = q === 'low' || this._perf.step >= 3 ? 0.55 : 1; // 其他車更早換成單一網格
    if (this._worldRace !== undefined) this._setShadowRange(this._worldRace ? (q === 'low' ? 30 : 58) : 22);
  }

  // 自動畫質：連續 1.5 秒低於約 45 FPS 就降一級。先減少繪圖指令，再降解析度；
  // 降了解析度卻沒變快，表示瓶頸在處理器，就把清晰度還回去，不讓畫面白白變糊
  _watchPerf(rawDt) {
    if (this.quality !== 'auto' || this._perfHold || document.hidden || rawDt > 0.25) return;
    const p = this._perf; p.t += rawDt; p.n++;
    if (p.t < 1.5) return;
    const avg = p.t / p.n; p.t = 0; p.n = 0;
    if (p.skip > 0) { p.skip--; return; } // 剛切換設定，先讓它穩定
    if (p.trial) { const gain = p.trial.avg / avg, back = p.trial.scale; p.trial = null; if (gain < 1.07) { this._resScale = back; p.resUseless = true; this._applyQuality(); p.skip = 1; return; } }
    if (avg < 0.0222 || p.step >= 6 || (p.step >= 4 && avg < 0.030)) return; // 倒影與光暈留到真的很慢才關
    p.step++; const want = [1, 1, 0.86, 0.86, 0.74, 0.74, 0.64][p.step];
    if (want < this._resScale) { if (p.resUseless) { this._applyQuality(); p.skip = 1; return; } p.trial = { avg, scale: this._resScale }; this._resScale = want; }
    this._applyQuality(); p.skip = 1;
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

    // 展示間：柏油地面、起跑格白線、頭頂柔光箱
    const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#3a4043'; g.fillRect(0, 0, 1024, 1024);
    for (let i = 0; i < 26000; i++) { const v = 40 + Math.random() * 46; g.fillStyle = `rgba(${v},${v + 3},${v + 4},.55)`; g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2); }
    g.strokeStyle = '#e9ebe4'; g.lineWidth = 9; g.beginPath(); g.moveTo(400, 640); g.lineTo(400, 352); g.lineTo(624, 352); g.lineTo(624, 640); g.stroke(); g.fillStyle = '#f6c500'; g.fillRect(262, 0, 9, 1024); g.fillRect(280, 0, 9, 1024); g.fillStyle = '#e9ebe4'; for (let y = 0; y < 1024; y += 170) g.fillRect(744, y, 9, 92);
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(24, 24), new THREE.MeshStandardMaterial({ map: tx, roughness: 0.62, metalness: 0, envMapIntensity: 0.5 }));
    floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; this.garageGroup.add(floor);
    const wall = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 9, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x59646a, roughness: 0.95, side: THREE.BackSide })); wall.position.y = 4.4; this.garageGroup.add(wall);
    const band = new THREE.Mesh(new THREE.CylinderGeometry(11.94, 11.94, 0.9, 48, 1, true), new THREE.MeshStandardMaterial({ color: 0x00694a, roughness: 0.7, side: THREE.BackSide })); band.position.y = 1.5; this.garageGroup.add(band);
    for (const x of [-3.2, 0, 3.2]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.06, 9), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 2.15, 2.05) })); l.position.set(x, 6.2, 0); this.garageGroup.add(l); }
    const key = new THREE.SpotLight(0xfff4e4, 150, 30, Math.PI * 0.36, 0.7); key.position.set(4.5, 8.5, 5); this.garageGroup.add(key);
    const fill = new THREE.SpotLight(0xdfeaf2, 90, 30, Math.PI * 0.4, 0.9); fill.position.set(-6, 6.5, -4); this.garageGroup.add(fill);

    this.carStageHolder = new THREE.Group();
    this.carStageHolder.position.y = 0;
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

    if (this.garageRig && this.garageRig.root.parent) this.garageRig.root.parent.remove(this.garageRig.root);
    this.garageRig = rig;
    if (this.screen === 'splash') this.scene.add(rig.root); else if (this.screen === 'garage') this.carStageHolder.add(rig.root);
  }

  _renderGarageUI(spec) { this.ui.car(spec, this.selectedLiveryIdx); }

  _bindUI() {
    this.ui = new GameUI(this);
    this._refreshCircuitUI();

    // Splash buttons
    document.getElementById('btn-enter-garage').onclick = () => {
      this.audio.ensure();
      this.showScreen('garage');
    };
    this.story = new StoryMode(this);
    for (const id of ['btn-story', 'btn-garage-story']) document.getElementById(id).onclick = () => { this.audio.ensure(); this.story.open(); };
    document.getElementById('btn-open-promo').onclick = () => this.openPromoModal();
    document.getElementById('btn-garage-promo').onclick = () => this.openPromoModal();
    document.getElementById('btn-close-promo').onclick = () => this.closePromoModal();
    document.getElementById('modal-promo').addEventListener('click', (e) => { if (e.target.id === 'modal-promo') this.closePromoModal(); });
    window.addEventListener('keydown', (e) => { if (e.code === 'Escape' && document.getElementById('modal-promo').classList.contains('show')) { e.stopPropagation(); this.closePromoModal(); } }, true);

    // Garage Top Utility Bar
    document.getElementById('btn-clean-view').onclick = (e) => {
      e.currentTarget.classList.toggle('active', document.getElementById('garage').classList.toggle('clean-view'));
    };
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
          onPick(el.dataset.val); this.ui.summary();
        };
      });
    };
    bindPills('[data-group="mode"]', (v) => {
      this.selectedMode = v;
      document.getElementById('p2-select-box').classList.toggle('show', v === 'split');
      document.getElementById('relay-info-box').classList.toggle('show', v === 'relay');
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
    document.getElementById('btn-start-race').onclick = () => { this.ui.goFullscreen(); this.startRace(); };
  }

  _refreshCircuitUI() {
    const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0]; let best = null;
    try { const r = (JSON.parse(localStorage.getItem(DELTA_KEY) || '{}'))[ct.id]; if (r && r.bestLap) best = fmtTime(r.bestLap); } catch (_) {}
    this.ui.circuit(ct, this.track && this.track.totalLength, best);
  }

  selectCircuit(circuitId) {
    const ct = CIRCUITS.find((c) => c.id === circuitId) || CIRCUITS[0];
    this.selectedCircuitId = ct.id;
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
    this._refreshCircuitUI();
  }

  _bindRaceUI() {

    // In-Race HUD Quick Controls (always blur buttons so Space never misfires them!)
    document.getElementById('btn-cam-cycle').onclick = (e) => { this.cycleCamera(); e.currentTarget.blur(); };
    for (const id of ['btn-recover', 'recover-alert']) document.getElementById(id).onclick = (e) => { this.recoverCar(id === 'recover-alert' && this._recWho ? this._recWho : this.p1); e.currentTarget.blur(); };
    document.getElementById('btn-pause').onclick = (e) => { this.togglePause(); e.currentTarget.blur(); };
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

  _bindKeys() {
    window.addEventListener('keydown', (e) => {
      this.keys[e.code] = true;
      if (this.screen === 'racing' || this.screen === 'countdown') {
        // Prevent Space/Arrows from activating focused HUD buttons or scrolling!
        if (e.code === 'Space' || e.code.startsWith('Arrow') || e.code === 'Slash') e.preventDefault();
        if (e.code === 'KeyC') this.cycleCamera();
        if (e.code === 'KeyP' || e.code === 'Escape') this.togglePause();
        if (e.code === 'KeyR' && !e.repeat) { if (e.shiftKey) this.startRace(this.selectedMode === 'relay' && !!this.relay); else this.recoverCar(this.p1); }
        if (e.code === 'KeyM' && !e.repeat && this.selectedMode === 'split') this.recoverCar(this.racers.find((r) => r.isPlayer && r !== this.p1));
      } else if (this.screen === 'paused' && (e.code === 'Escape' || e.code === 'KeyP')) {
        this.togglePause();
      }
    });
    window.addEventListener('keyup', (e) => { this.keys[e.code] = false; });
    document.addEventListener('visibilitychange', () => { if (document.hidden && this.screen === 'racing') this.togglePause(); }); // 切到別的 App 時自動暫停
    document.getElementById('btn-portrait-ok').onclick = () => { this._allowPortrait = true; }; document.getElementById('btn-fs-skip').onclick = () => { this._fsSkip = true; };
  }

  // 封面：選中的車在目前賽道上跑，鏡頭在幾個機位間切換
  _coverShot(dt) {
    const T = this.track, rig = this.garageRig; if (!rig) return;
    const C = this._cover = this._cover || { s: T.totalLength * 0.47, t: 0, k: 0 }; C.t += dt; const v = 34; C.s = (C.s + v * dt) % T.totalLength;
    if (C.t > 8) { C.t = 0; C.k = (C.k + 1) % 3; }
    if (!C.on) { C.on = true; T.setRacingLineVisible(false); }
    const f = T.getFrameAtS(C.s), a = T.getFrameAtS((C.s + 10) % T.totalLength), yaw = Math.atan2(-(a.pos.x - f.pos.x), -(a.pos.z - f.pos.z));
    if (rig.root.parent !== this.scene) this.scene.add(rig.root); rig.root.position.copy(f.pos); rig.root.rotation.set(0, yaw, 0);
    this._coverSpin = (this._coverSpin || 0) - v * dt / 0.35; for (const n of rig.spinNodes) n.rotation.x = this._coverSpin; rig.wheelBlur.value = 0.9; for (const n of rig.steerNodes) n.rotation.y = 0;
    const u = C.t / 8, sh = [[-2.9 - u * 0.5, 0.62, -5.6 + u * 1.1], [3.4, 0.95 + u * 0.25, -5.0 - u * 0.8], [-3.6 + u * 0.8, 1.15, -5.4]][C.k], cs = Math.cos(yaw), sn = Math.sin(yaw), cam = this.garageCam;
    const L = (x, y, z) => new THREE.Vector3(f.pos.x + x * cs + z * sn, f.pos.y + y, f.pos.z - x * sn + z * cs);
    cam.position.copy(L(...sh)); const j = this.clock.elapsedTime; cam.position.y += Math.sin(j * 9) * 0.004; cam.up.set(0, 1, 0); cam.lookAt(L(0, 0.55, -0.2)); this._aimSun(f.pos, yaw); T.update(dt);
    this.carFloodLight.position.copy(L(sh[0] * 1.3, 3.4, -7.5)); this.carFloodLight.intensity = 34 * U.uNight.value;
  }

  showScreen(name) {
    this.screen = name;
    document.getElementById('splash').classList.toggle('hidden', name !== 'splash');
    document.getElementById('garage').classList.toggle('active', name === 'garage');
    document.getElementById('story').classList.toggle('active', name === 'story');
    const inStory = !!(this.story && this.story.active); document.documentElement.classList.toggle('story-on', inStory); document.getElementById('btn-to-garage').textContent = inStory ? '回路線圖' : '回車庫';
    const inRace = name === 'countdown' || name === 'racing' || name === 'paused' || name === 'finished';
    document.getElementById('hud').classList.toggle('active', inRace);
    const outside = inRace || name === 'splash';
    if (name !== 'splash' && this._cover && this._cover.on) { this._cover.on = false; this.carFloodLight.position.set(0, 10, 0); this.carFloodLight.intensity = inRace ? 0 : 18; const cb = document.getElementById('opt-racing-line'); this.track.setRacingLineVisible(!cb || cb.checked); }
    this.garageGroup.visible = !outside;
    this.track.group.visible = outside;
    if (this.garageRig) { // 封面時車在街上，回車庫就放回展示格
      const r = this.garageRig.root; if (name === 'garage') { r.position.set(0, 0, 0); r.rotation.set(0, 0, 0); this.garageRig.wheelBlur.value = 0; this.carStageHolder.add(r); } else if (inRace && r.parent) r.parent.remove(r);
    }
    this.ui._layout();
    this.controls.enabled = name === 'garage';
    if (name === 'garage') this._refreshCircuitUI();
    if (name === 'garage') {
      const narrow = (this.vw / Math.max(1, this.vh)) < 1.38;
      this.controls.target.set(0, 0.55, 0);
      this.garageCam.position.set(narrow ? 5.9 : 4.8, narrow ? 2.35 : 2.05, narrow ? 6.4 : 5.2);
      this.controls.update();
      this._refreshRelayResumeUI();
    }
  }

  // 手機載 720p，電腦載 1080p
  clipUrl(name) {
    const big = Math.max(screen.width, screen.height) * (window.devicePixelRatio || 1) >= 1900 && !matchMedia('(pointer: coarse)').matches;
    return `./video/taichung_gp_${name}${big ? '' : '_720'}.mp4?v=pit18`;
  }

  // 影片視窗：競速片和故事片頭兩支，播完直接給下一步
  openPromoModal(clip = 'race') {
    const $ = (id) => document.getElementById(id), vid = $('promo-video'), modal = $('modal-promo'), race = clip === 'race';
    modal.classList.add('show'); $('v-end').classList.remove('show');
    modal.querySelectorAll('[data-clip]').forEach((b) => { b.classList.toggle('active', b.dataset.clip === clip); b.onclick = () => { if (b.dataset.clip !== clip) this.openPromoModal(b.dataset.clip); }; });
    vid.poster = race ? './images/promo_poster.jpg?v=pit18' : './images/film_story.jpg?v=pit18'; $('v-end').style.backgroundImage = `url(${vid.poster})`;
    const url = this.clipUrl(race ? 'race' : 'story_opening'); if (vid.getAttribute('src') !== url) vid.src = url; else if (vid.currentTime > 0) vid.currentTime = 0;
    const play = () => { $('v-end').classList.remove('show'); vid.play().catch(() => {}); };
    vid.onplay = () => $('v-end').classList.remove('show');
    vid.onended = () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); if (vid.webkitDisplayingFullscreen) vid.webkitExitFullscreen(); if (!race) this.story.filmSeen(); $('v-end').classList.add('show'); };
    $('v-go').textContent = race ? '開始比賽' : '進入故事'; $('v-again').onclick = () => { vid.currentTime = 0; play(); };
    $('v-go').onclick = () => { this.closePromoModal(); if (!race) { this.audio.ensure(); this.story.open(); } else if (this.screen === 'splash') $('btn-enter-garage').click(); };
    play();
  }

  closePromoModal() {
    const vid = document.getElementById('promo-video');
    vid.onended = vid.onplay = null; vid.pause();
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
    this.vfx.impact.groundAt = this.track.hasElevation ? (q) => this.track.project(q, this.p1 ? this.p1.s : 0).frame.pos.y || 0 : null;
    this._hitFx = this._trauma = this._slowmo = 0; this._kick.set(0, 0, 0); this._kickV.set(0, 0, 0);
    for (const r of this.racers) r.body.dispose();
    if (this.cockpit) { this.cockpit.dispose(); this.cockpit = null; }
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
      id: 'p1', code: this.story && this.story.active ? '阿翔' : 'P1', name: this.story && this.story.active ? '阿翔（你）' : '你 (P1)', isPlayer: true, playerIndex: 1,
      spec: specP1, liveryIdx: this.selectedLiveryIdx, tireId: this.selectedTireId, rig: rigP1,
    });
    this.racers.push(this.p1);
    this.cockpit = new Cockpit(specP1, this.p1.livery); rigP1.root.add(this.cockpit.root);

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
      const roster = this.story && this.story.active ? this.story.ch.rivals : AI_ROSTER;
      for (let i = 0; i < targetAI && i < roster.length; i++) {
        const ai = roster[i];
        const spec = VEHICLES.find((v) => v.id === ai.vehicleId) || VEHICLES[0];
        const rig = await this.models.instantiate(spec.id, ai.liveryIdx, i % 2 === 0 ? 'soft' : 'medium', !!ai.phantom);
        this.scene.add(rig.root);
        this.racers.push(new Racer({
          id: `ai_${i}`, code: ai.code, name: ai.name, isPlayer: false,
          spec, liveryIdx: ai.liveryIdx, tireId: i % 2 === 0 ? 'soft' : 'medium',
          aiSkill: ai.skill, aiRank: targetAI > 1 ? i / (targetAI - 1) : 0, rig,
        }));
        Object.assign(this.racers[this.racers.length - 1], { team: ai.team, phantom: !!ai.phantom });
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
    if (isSplit && this.camModeIdx === 3) {
      // Avoid dark closed-canopy cockpit view by default in split-screen
      this.camModeIdx = 0;
      setText('cam-label', CAM_MODES[0].label);
    }

    this.raceTime = 0;
    this.countdownTimer = 0;
    this.countdownLit = 0;
    this._preCountDigit = 3;
    this._lightsPhaseStarted = false;
    this._pendingAudioProfile = specP1.audioProfile;
    this._initDeltaTracker(this.selectedCircuitId); this.ui.resetRace();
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
        ? `第 ${this.relay.stageIdx + 1} 站，共 ${RELAY_ORDER.length} 站`
        : ct.towerTitle;
    }

    this.showScreen('countdown');
    // Note: Keep initial 3-2-1 completely quiet; engine starts softly only when F1 5 Red Lights appear!
    const welcomeText = (this.selectedMode === 'relay' && this.relay)
      ? `環島接力第 ${this.relay.stageIdx + 1} 站，${ct.name}`
      : '';
    if (welcomeText) this.showTeamRadio('賽會', welcomeText);
    if (this.story && this.story.active) { if (towerTitle) towerTitle.textContent = `第 ${this.story.n} 站`; this.story._plan(); }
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
    row.classList.add('show');
    row.innerHTML = `
      <button id="btn-resume-relay" class="btn sm go">接著跑第 ${saved.nextStageIdx + 1} 站（目前 ${pts} 分）</button>
      <button id="btn-clear-relay" class="btn sm">清除進度</button>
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
    this.selectedDiff = saved.selectedDiff || 'normal';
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
      const col = isFinal ? '#f6c500' : (done ? '#f4f5ef' : '#f6c500');
      segs.push(`<line x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" stroke="${col}" stroke-width="${done ? 2.4 : 1.7}" stroke-dasharray="${done ? '' : '3 2'}" opacity="0.92"/>`);
    }
    const dots = pins.map((p, idx) => {
      const done = idx < completedCount;
      const next = !isFinal && idx === completedCount;
      const fill = done ? (isFinal ? '#f6c500' : '#f4f5ef') : (next ? '#f6c500' : '#6b7775');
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
                fill="#00694a" stroke="#f4f5ef" stroke-width="1.6"/>
          <ellipse cx="16" cy="84" rx="5.5" ry="7.5" fill="#00694a" stroke="#f4f5ef" stroke-width="1.2"/>
          ${segs.join('')}
          ${dots}
        </svg>
        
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
    if (this.story && this.story.active) { this.story.backToMap(); return; }
    this.showScreen('garage');
  }

  // 手機比賽固定橫向：直著拿時整場停住並提示，轉橫後自動繼續（iPhone 的瀏覽器不允許網頁鎖方向）
  _holdForLandscape(dt) {
    const w = this.vw, h = this.vh, race = this.screen === 'countdown' || this.screen === 'racing';
    const want = race && h > w && Math.min(w, h) < 600 && !this._allowPortrait && document.documentElement.classList.contains('touch-on') && this.selectedMode !== 'split';
    const bars = !want && this.screen === 'countdown' && !this._fsSkip && this.ui.barsUp(); this.ui.fsTip(bars, dt); // iPhone 開賽前先把網址列收起來
    if (want || bars) this._rotT = 0.7; else if (this._rotT > 0) this._rotT -= Math.min(0.1, dt);
    const on = want || (race && this._rotT > 0);
    if (on !== !!this._rotOn) { this._rotOn = on; document.getElementById('rotate-hint').classList.toggle('show', want); this.audio.setPaused(on); if (on) { const s = this.simCtrl; s.throttle = s.brake = 0; s.hand = false; } }
    if (!want) document.getElementById('rotate-hint').classList.remove('show');
    return on;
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
    setText('cam-label', CAM_MODES[this.camModeIdx].label);
  }

  showTeamRadio(sender, text) {
    if (this.story && this.story.onSystemRadio(sender)) return;
    if (!this.audio.flags.radio) return;
    const el = document.getElementById('team-radio');
    el.classList.remove('story'); el.innerHTML = `<strong>${sender}</strong>${text}`;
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
          ers: !!(gp.buttons[1] && gp.buttons[1].pressed), hand: !!(gp.buttons[2] && gp.buttons[2].pressed), reset: !!(gp.buttons[3] && gp.buttons[3].pressed),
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
          ers: !!k.KeyE, hand: !!k.KeyQ,
        };
      }
      return {
        throttle: k.ArrowUp ? 1 : 0,
        brake: k.ArrowDown ? 1 : 0,
        steer: (k.ArrowLeft ? 1 : 0) - (k.ArrowRight ? 1 : 0),
        drs: !!(k.ShiftRight || k.Slash),
        ers: !!(k.Period || k.ControlRight), hand: !!k.Comma,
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
      ers: !!(k.KeyE || k.KeyF || sc.ers || (gp && gp.ers)), hand: !!(k.KeyQ || sc.hand || (gp && gp.hand)),
    };
  }

  _onRaceEvent(type, racer, data) {
    if (type === 'ai_pit_enter') {
      this.showTeamRadio('賽會', `${racer.code}（${racer.spec.shortCode}）進站換胎`);
      return;
    }
    if (type === 'ai_pit_done') {
      this.showTeamRadio('賽會', `${racer.code} 換好胎回到賽道`);
      return;
    }
    if (racer !== this.p1) return;
    if (type === 'drs_open') {
      this.showTeamRadio('工程師', '尾翼打開了，直線多 20 幾公里');
    } else if (type === 'tire_low') {
      if (racer.lap < this.selectedLaps) {
        this.showTeamRadio('工程師', '輪胎剩不到三成，過主直道靠右進站');
      }
    } else if (type === 'damage_low') {
      if (racer.lap < this.selectedLaps) {
        this.showTeamRadio('工程師', '車體受損嚴重，進站可以修好');
      }
    } else if (type === 'impact') {
      const k = data.strength || 0;
      this._impactFlash = Math.min(0.5, Math.max(this._impactFlash, k * 0.5));
      this._hitFx = Math.min(1, Math.max(this._hitFx, 0.12 + k * 0.95)); this._hitDx = data.pan || 0;
      this._trauma = Math.min(1, this._trauma + 0.18 + k * 0.85);
      this._kickV.x += data.nx * Math.min(7, data.dv * 0.45); this._kickV.z += data.nz * Math.min(7, data.dv * 0.45); this._kickV.y += Math.min(2.6, data.dv * 0.13);
      if (k > 0.42 && this.selectedMode !== 'split') this._slowmo = Math.max(this._slowmo, 0.10 + k * 0.16); // 重撞瞬間的時間凝滯
      this._rumble(k); if (this.story) this.story.onImpact(k, data);
    } else if (type === 'pit_enter') {
      this.showTeamRadio('維修站', '停好，換胎修車');
    } else if (type === 'pit_done') {
      this.showTeamRadio('維修站', '換好了，出發');
    } else if (type === 'sector') {
      const name = this.track.sectorNames[data.idx];
      if (data.isBest) {
        this.showTeamRadio('計時', `${name} 自己最快，${data.dur.toFixed(2)} 秒`);
      }
    } else if (type === 'lap') {
      this._commitLapDelta(data.lapTime);
      this.audio.playLapChime(data.isBest);
      if (this.selectedMode === 'tt' && data.isBest) {
        this._savePB({ bestLap: data.lapTime, car: racer.spec.name, samples: this.curGhostRec.slice() });
        this.ghostSamples = this.curGhostRec.slice();
      }
      this.curGhostRec = [];
      this.showTeamRadio('工程師', `第 ${racer.lap - 1} 圈 ${fmtTime(data.lapTime)}${data.isBest ? '，這場最快' : ''}`);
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
    if (posEl) posEl.textContent = `第 ${p1Pos} 名完賽`;

    this.showTeamRadio('賽會', `第 ${p1Pos} 名完賽，可以看其他車手跑完，或直接看成績單`);
    if (this.story && this.story.active) this.story.onFinish();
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
      setText('spec-cam-label', `看 ${t.name}${t.finished ? '（已完賽）' : `，${kmh} km/h`}`);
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
      banner.innerHTML = `${mapSvg}<dl class="relay-kpis"><div><dt>目前總名次</dt><dd>第 ${p1OverallRank} 名</dd></div><div><dt>累積積分</dt><dd>${p1Overall.points}</dd></div><div><dt>累積時間</dt><dd>${fmtTime(p1Overall.totalTime)}</dd></div><div><dt>這一站</dt><dd>+${p1Stage.points} 分</dd></div></dl>`;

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
            ? `環島接力總冠軍` : `環島接力完賽，總排名第 ${p1OverallRank}`;
        document.getElementById('res-facts').innerHTML = '';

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
            <td>${st.stageNum}</td>
            <td>${st.circuitName}</td>
            <td>${st.carName}</td>
            <td>P${st.rank}</td>
            <td>${fmtTime(st.time)}</td>
            <td>${fmtTime(st.bestLap)}</td>
            <td>+${st.points}</td>
          `;
          brkTbody.appendChild(tr);
        });
        const sumRow = document.createElement('tr');
        sumRow.className = 'me';
        sumRow.innerHTML = `
          <td colspan="3">總計（平均第 ${(p1Overall.rankSum / p1Overall.count).toFixed(1)} 名）</td>
          <td>${p1OverallRank}</td>
          <td>${fmtTime(p1Overall.totalTime)}</td>
          <td>${fmtTime(sumBest / Math.max(1, p1Overall.count))}</td>
          <td>${p1Overall.points}</td>
        `;
        brkTbody.appendChild(sumRow);

        // 2. Full Field 8-Stage Championship Leaderboard
        tblHdr.style.display = 'block';
        tblHdr.textContent = `全部車手總成績`;
        thead.innerHTML = `<tr><th>名次</th><th>車手</th><th class="hide-s">平均名次</th><th>累積時間</th><th>積分</th></tr>`;
        overall.forEach((d, rIdx) => {
          const tr = document.createElement('tr');
          if (d.isPlayer) tr.className = 'me';
          const gap = rIdx === 0 ? fmtTime(d.totalTime) : `${fmtTime(d.totalTime)} (+${(d.totalTime - overall[0].totalTime).toFixed(1)}s)`;
          tr.innerHTML = `
            <td>${rIdx + 1}</td>
            <td><span class="dot" style="background:${d.badge}"></span>${d.name}</td>
            <td class="hide-s">${(d.rankSum / Math.max(1, d.count)).toFixed(1)}</td>
            <td>${gap}</td>
            <td>${d.points}</td>
          `;
          tbody.appendChild(tr);
        });

        nextCarWrap.classList.remove('show');
        nextStageBtn.style.display = 'none';
        restartBtn.textContent = '再跑一次環島接力';
      } else {
        // Intermediate Stage (Stage 1..7) Handoff
        const nextCt = CIRCUITS.find((c) => c.id === RELAY_ORDER[idx + 1]) || CIRCUITS[0];
        document.getElementById('results-headline').textContent =
          `第 ${idx + 1} 站完賽，第 ${p1Stage.rank} 名`;
        document.getElementById('res-facts').innerHTML = `<span>${ct.name}</span>`;
        brkWrap.style.display = 'none';
        tblHdr.style.display = 'block';
        tblHdr.textContent = `這一站的名次`;
        thead.innerHTML = '<tr><th>名次</th><th>車手</th><th class="hide-s">車</th><th>時間</th><th>積分</th></tr>';
        stageDrivers.forEach((d) => {
          const tr = document.createElement('tr');
          if (d.isPlayer) tr.className = 'me';
          tr.innerHTML = `
            <td>${d.rank}</td>
            <td><span class="dot" style="background:${d.badge}"></span>${d.name}</td>
            <td class="hide-s">${d.carName}</td>
            <td>${fmtTime(d.time)}</td>
            <td>+${d.points}</td>
          `;
          tbody.appendChild(tr);
        });

        if (nextCarSel) nextCarSel.value = this.selectedVehicleId;
        nextCarWrap.classList.add('show');
        nextStageBtn.style.display = 'block';
        nextStageBtn.textContent = `前往第 ${idx + 2} 站：${nextCt.name}`;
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
    restartBtn.textContent = '再跑一場';
    thead.innerHTML = '<tr><th>名次</th><th>車手</th><th class="hide-s">車</th><th>最快圈</th><th>成績</th></tr>';

    sorted.forEach((r, idx) => {
      const tr = document.createElement('tr');
      if (r.isPlayer) tr.className = 'me';
      const timeStr = r.finished
        ? fmtTime(r.finishTime)
        : `落後 ${((leaderProg - r.totalProgress) / 55).toFixed(1)} 秒`;
      tr.innerHTML = `
        <td>${idx + 1}</td>
        <td><span class="dot" style="background:${r.livery.badge}"></span>${r.name}</td>
        <td class="hide-s">${r.spec.name}</td>
        <td>${r.bestLapTime ? fmtTime(r.bestLapTime) : '--:--.---'}</td>
        <td>${timeStr}</td>
      `;
      tbody.appendChild(tr);
    });
    const p1Pos = sorted.indexOf(this.p1) + 1;
    document.getElementById('results-headline').textContent =
      this.selectedMode === 'tt' ? '計時結束' : (p1Pos === 1 ? '你贏了，第 1 名' : `第 ${p1Pos} 名完賽`);
    const bestAll = Math.min(...sorted.map((r) => r.bestLapTime || Infinity));
    document.getElementById('res-facts').innerHTML = `<span>${ct.name}</span><span>最快圈<b>${fmtTime(this.p1.bestLapTime)}</b></span>${this.p1.bestLapTime && this.p1.bestLapTime <= bestAll && sorted.length > 1 ? '<span>全場最快</span>' : ''}`;
    if (openModal) document.getElementById('modal-results').classList.add('show');
  }

  _stepRacers(h, diff, leadProg) {
    const ev = (e, car, data) => this._onRaceEvent(e, car, data);
    let hum = -Infinity; for (const r of this.racers) if (r.isPlayer && !r.finished) hum = Math.max(hum, r.totalProgress); // 對手依領先玩家的距離收油
    for (const r of this.racers) { if (r.isPlayer) r.dmgMul = diff.dmgMul ?? 1; else r.aheadOfHuman = hum > -Infinity ? r.totalProgress - hum : -1; }
    for (const r of this.racers) {
      if (r.finished) { // Gentle cooldown cruise after checkered flag
        const aiIn = r.computeAIInput(h, this.track, { pace: 0.55, rubberBand: 0 }, leadProg, this.racers, this.selectedLaps);
        r.stepPhysics(h, aiIn, this.track, this.raceTime, this.selectedLaps, this.vfx, null, null, this.racers);
        continue;
      }
      const inp = r.isPlayer ? this._getPlayerInput(r.playerIndex) : r.computeAIInput(h, this.track, diff, leadProg, r.phantom ? [r] : this.racers, this.selectedLaps);
      r.stepPhysics(h, inp, this.track, this.raceTime, this.selectedLaps, this.vfx, this.audio, ev, this.racers);
    }
    for (let i = 0; i < this.racers.length; i++) for (let j = i + 1; j < this.racers.length; j++) {
      const a = this.racers[i], b = this.racers[j];
      if (a.pitState === 'servicing' || b.pitState === 'servicing' || a.ghostT > 0 || b.ghostT > 0) continue;
      const c = collideCars(a, b);
      if (!c) continue;
      const base = { vt: c.vt, material: 'car', dt: h };
      a.registerHit({ ...base, dv: c.dva, nx: -c.nx, nz: -c.nz, ox: c.oa[0], oz: c.oa[1] }, this.vfx, this.audio, ev);
      b.registerHit({ ...base, dv: c.dvb, nx: c.nx, nz: c.nz, ox: c.ob[0], oz: c.ob[1] }, this.vfx, this.audio, ev);
      a.syncMesh(); b.syncMesh();
    }
  }

  vehicleSpec(id) { return VEHICLES.find((v) => v.id === id); }
  removeRacer(r) { const i = this.racers.indexOf(r); if (i < 0 || r === this.p1) return; this.racers.splice(i, 1); this.scene.remove(r.mesh); r.body.dispose(); }

  // 復位：放回最近的路面、車頭朝前、帶一點速度；避開其他車，短時間內不參與車對車碰撞
  recoverCar(r) {
    if (!r || this.screen !== 'racing' || r.finished || r.pitState !== 'none' || (r._recCd || 0) > 0) return false;
    const T = this.track, free = (p) => this.racers.every((o) => o === r || o.finished || Math.hypot(o.pos.x - p.x, o.pos.z - p.z) > 6.5), lat0 = Math.max(-5.5, Math.min(5.5, r.lateral || 0));
    let f = null, lat = 0, back = 0;
    search: for (const b of [0, 5, 10, 16, 24]) { if (b && r.s - b < 3) break; const g = T.getFrameAtS(r.s - b); for (const l of [lat0, 0, 3.4, -3.4]) if (free(g.pos.clone().addScaledVector(g.right, l))) { f = g; lat = l; back = b; break search; } }
    if (!f) { f = T.getFrameAtS(r.s); lat = lat0; }
    r.pos.copy(f.pos).addScaledVector(f.right, lat); r.yaw = Math.atan2(-f.tan.x, -f.tan.z); r.roadPitch = f.pitch || 0; r.s = r.s - back; r.prevU = f.u; r.lateral = lat; r.totalProgress -= back;
    resetBody(r); r.speed = 15; r.lateralSlip = 0; r.steerAngle = 0; r.gLong = r.gLat = 0; r.impactShock = 0; r.lockF = r.spin = r.slide = r.wt = r.driftT = 0; r._recCd = 1.2; r.ghostT = 2.2; r._badT = 0; r.syncMesh();
    if (r === this.p1) { this._trauma = 0; if (this._kick) this._kick.set(0, 0, 0); this._camDrift = 0; if (this._chase) this._chase.ok = false; this.showTeamRadio('賽會', '已復位，繼續跑'); } else if (r.isPlayer) this._p2Cut = true;
    return true;
  }

  // 車頭反向或卡住時提示復位
  _updateRecover(dt) {
    let msg = '';
    for (const r of this.racers) {
      if (r._recCd > 0) r._recCd -= dt;
      if (r.ghostT > 0) { r.ghostT -= dt; if (r.ghostT <= 0 && this.racers.some((o) => o !== r && Math.hypot(o.pos.x - r.pos.x, o.pos.z - r.pos.z) < 4.8) && (r._ghostX = (r._ghostX || 0) + 1) < 40) r.ghostT = 0.1; else if (r.ghostT <= 0) r._ghostX = 0; }
      if (!r.isPlayer) continue;
      const f = this.track.getFrameAtS(r.s), dot = -Math.sin(r.yaw) * f.tan.x - Math.cos(r.yaw) * f.tan.z, rev = dot < -0.25, stuck = Math.abs(r.speed) < 2.5 && (r.throttle > 0.3 || r.wallContact > 0);
      r._badT = this.screen === 'racing' && !r.finished && r.pitState === 'none' && (rev || stuck) ? (r._badT || 0) + dt : Math.max(0, (r._badT || 0) - dt * 4);
      if (r._badT > (rev ? 0.6 : 1.3)) { r._badT = Math.min(r._badT, 2); msg = msg || `${this.selectedMode === 'split' ? (r === this.p1 ? '1P ' : '2P ') : ''}${rev ? '車頭反了' : '車子卡住了'}|${r === this.p1 ? 'R' : 'M'}`; this._recWho = r; }
    }
    const gp = this._readGamepad ? this._readGamepad() : null; if (gp && gp.reset && !this._gpR) this.recoverCar(this.p1); this._gpR = !!(gp && gp.reset);
    if (msg !== this._recMsg) { this._recMsg = msg; const b = document.getElementById('recover-alert'); b.classList.toggle('show', !!msg); if (msg) { const [a, k] = msg.split('|'); setText('recover-text', a); setText('recover-key', k); } }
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

  // 鏡面取鏡頭前方的路面當鏡子；坡道上會跟著路面傾斜
  _renderMirror(cam) {
    const T = this.track, f0 = this.screen === 'splash' && this._cover ? T.getFrameAtS(this._cover.s) : null, p = this.p1;
    if (!f0 && !p) { MIRROR.uMirOn.value = 0; return; }
    // 隔幀更新（自動畫質吃緊時隔兩幀）；換鏡頭或急轉時立刻更新，倒影才不會歪
    this._mf = (this._mf || 0) + 1; const every = this.quality === 'high' ? 1 : (this._perf.step >= 1 ? 3 : 2);
    if (!f0 && this.mirror.rt && MIRROR.uMirOn.value && this._mf % every && this._mc === cam && cam.position.distanceTo(this._mp) < 2.6 * every && Math.abs(cam.quaternion.dot(this._mq)) > 0.9993) return;
    this._mc = cam; (this._mp = this._mp || new THREE.Vector3()).copy(cam.position); (this._mq = this._mq || new THREE.Quaternion()).copy(cam.quaternion);
    const f = f0 || T.getFrameAtS(p.s + (this.screen === 'splash' ? 0 : 6)), n = this._mn = this._mn || new THREE.Vector3(); n.crossVectors(f.right, f.tan).normalize(); if (n.y < 0) n.negate();
    if (!T._noMirror) { // 倒影是模糊的：貼地面片和小零件不必再畫一次
      T._noMirror = []; const bb = new THREE.Box3(), sz = new THREE.Vector3();
      T.group.traverse((o) => { if (o.userData.noMirror) { T._noMirror.push(o); return; } if (!o.isMesh || o.isInstancedMesh || o.frustumCulled === false) return; bb.setFromObject(o).getSize(sz); if (sz.y < 0.35 || sz.length() < 3) T._noMirror.push(o); });
    }
    const sw = this.racers.filter((r) => (r !== p || !f0) && r.rig.lod && r.rig.detail.visible); for (const r of sw) { r.rig.detail.visible = false; r.rig.lod.visible = true; }
    this.mirror.render(this.scene, cam, f.pos, n, [...T._noMirror, this.cockpit && this.cockpit.root, this.vfx.impact.smoke.mesh, this.vfx.skidMesh, this.vfx.impact.scars]);
    for (const r of sw) { r.rig.detail.visible = true; r.rig.lod.visible = false; }
  }

  _renderView(cam) {
    this._renderMirror(cam);
    const w = WORLD_ATMOS[this.selectedAtmos] || WORLD_ATMOS.night, p = this.p1, hit = this._hitFx || 0;
    const sp = p && this.screen === 'racing' && p.pitState !== 'servicing' ? Math.max(0, Math.min(1, (p.speed - 42) / 52)) : 0;
    this.post.render(this.scene, cam, { bloom: 0.16 + w.night * 0.22, speed: 0.55 * sp * (0.7 + (p && p.ersActive ? 0.3 : 0)), hit, hx: this._hitDx || 0, hy: 0.15, sat: w.sat, contrast: w.contrast, tint: w.tint });
  }

  _getStandings() {
    return [...this.racers].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.totalProgress - a.totalProgress;
    });
  }

  // 遠車改用單一網格；門檻有遲滯，避免來回閃動
  _updateLOD(cams) {
    for (const r of this.racers) {
      if (!r.rig.lod) continue;
      let d = Infinity; for (const c of cams) d = Math.min(d, c.position.distanceTo(r.mesh.position) * (c.fov / 60));
      const b = this._lodBias || 1, far = r.rig.lod.visible ? d > 34 * b : d > 40 * b, near = !far;
      if (r.rig.detail.visible !== near) { r.rig.detail.visible = near; r.rig.lod.visible = far; r.rig.caster.visible = near; }
    }
  }

  // 第一人稱：方向盤、手、儀表
  _updateCockpit(dt) {
    const k = this.cockpit, p = this.p1; if (!k || !p) return;
    const on = CAM_MODES[this.camModeIdx].id === 'cockpit' && this.selectedMode !== 'split' && this.screen !== 'spectate';
    k.root.visible = on; if (!on) return;
    k.update(dt, p.steerAngle, { kmh: Math.max(0, p.speed * 3.6), gear: p.gear, rpm: p.rpmRatio, maxRpm: p.spec.maxRpm, delta: this._lastDelta ?? null, ers: p.ersEnergy, tyre: p.tireLife, pos: this._p1Rank || 1, lap: Math.min(p.lap, this.selectedLaps), laps: this.selectedLaps });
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
    const targetFov = (mode === 'cockpit' || mode === 'nose' ? 68 : (mode === 'chase' ? 55 : 59))
      + speedRatio * (mode === 'chase' ? 11 : 18.5)
      + (racer.drsOpen ? 5.0 : 0)
      + (racer.ersActive ? 5.5 : 0)
      + racer.slipstream * 4.5
      + brakeFovDrop;
    const wantFov = aspect < 1 ? Math.min(96, targetFov * (1 + (1 - aspect) * 0.5)) : targetFov; // 直式視窗加大垂直視角
    cam.fov += (wantFov - cam.fov) * Math.min(1, dt * (racer.brake > 0.2 ? 11.5 : 7.5));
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
      // 貼近車尾；距離不隨速度被甩開，只保留加減速的小幅推拉。甩尾時鏡頭朝行進方向，看得到車身橫過來
      const drift = Math.atan2(racer.lateralSlip || 0, Math.max(8, Math.abs(racer.speed))) * 0.55; if (racer === this.p1) this._camDrift = (this._camDrift || 0) + (drift - (this._camDrift || 0)) * Math.min(1, dt * 5);
      const a = racer.yaw - (racer === this.p1 ? this._camDrift : drift), bx = Math.sin(a), bz = Math.cos(a), dist = 4.55 + speedRatio * 0.35 + gBack * 0.20;
      targetPos.set(racer.pos.x + bx * dist, racer.pos.y + 1.78 + shY * 0.6 - slopeSin * 4.6 + brakeDip * 0.03, racer.pos.z + bz * dist).addScaledVector(right, -gLat * 0.7 - racer.steerAngle * 0.35 + shX * 0.6);
      lookTarget.set(racer.pos.x - bx * 9, racer.pos.y + 0.78 + slopeSin * 9 + brakeDip * 0.10, racer.pos.z - bz * 9).addScaledVector(right, gLat * 0.7);
      if (racer === this.p1 && !forceMode && this.selectedMode !== 'split' && document.documentElement.classList.contains('touch-on')) { lookTarget.y -= aspect < 1 ? 1.9 : 1.5; targetPos.y += 0.18; } // 觸控時車子抬高，不被時速表和踏板擋住
      const c = racer === this.p1 && !forceMode ? (this._chase = this._chase || { o: new THREE.Vector3(), ok: false }) : null, off = targetPos.clone().sub(racer.pos);
      if (c) { if (!c.ok || c.o.distanceTo(off) > 9) { c.o.copy(off); c.ok = true; } else c.o.lerp(off, Math.min(1, dt * 9)); cam.position.copy(racer.pos).add(c.o); } else cam.position.lerp(targetPos, Math.min(1, dt * 16));
    } else if (mode === 'rear') {
      targetPos.copy(racer.pos).addScaledVector(fwd, -5.5 - gBack * 0.85).addScaledVector(right, -gLat * 0.65).add(new THREE.Vector3(shX, 1.52 + shY - slopeSin * 2.5 + brakeDip * 0.04, 0));
      lookTarget.copy(racer.pos).addScaledVector(fwd, 18).add(new THREE.Vector3(0, 0.72 + slopeSin * 18 + brakeDip * 0.18, 0));
      cam.position.lerp(targetPos, Math.min(1, dt * 15));
    } else if (mode === 'cockpit') {
      const [ox, oy, oz] = racer.spec.cockpitCam;
      targetPos.copy(racer.pos).addScaledVector(fwd, -oz - gBack * 0.022).add(new THREE.Vector3(ox + shX * 0.16, oy + shY * 0.16 + brakeDip * 0.004, 0)); // 頭部位移很小，才不會穿過方向盤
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
        ctx.strokeStyle = isCyan ? `rgba(246, 214, 90, ${alpha.toFixed(3)})` : `rgba(225, 240, 255, ${alpha.toFixed(3)})`;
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
        const cy = h - (document.documentElement.classList.contains('touch-on') ? Math.min(170, h * 0.42) : 62);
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

  _updateHUD(dt = 0.016) {
    if (!this.p1) return;
    const standings = this._getStandings();
    const p1Rank = standings.indexOf(this.p1) + 1;
    this._lastDelta = this._sampleLapDelta(); this._p1Rank = p1Rank;

    // High-Visibility F1 BOX BOX Pit-Stop Alert (DISABLED on Final Lap!) OR Active Pit Limiter 80 KM/H Pill
    const cb = document.getElementById('corner-banner');
    const isFinalLap = this.p1.lap >= this.selectedLaps;
    const pitLimOn = !!this.p1.pitLimiterActive && this.p1.pitState !== 'servicing';
    const needPit = !isFinalLap && (this.p1.tireLife < 38 || this.p1.wingHealth < 38) && this.p1.pitState !== 'servicing' && !this.p1.finished;
    if (this.track && this.track.setPitGuidance) this.track.setPitGuidance(needPit);

    const pitAlert = document.getElementById('pit-call-alert');
    if (pitAlert) {
      pitAlert.classList.toggle('show', needPit || pitLimOn);
      if (pitLimOn) {
        pitAlert.classList.remove('imminent', 'critical');
        const tagEl = document.getElementById('pit-call-tag');
        const mainEl = document.getElementById('pit-call-main');
        const distEl = document.getElementById('pit-call-dist');
        if (tagEl) tagEl.textContent = '進站';
        if (mainEl) mainEl.textContent = '限速 140';
        if (distEl) distEl.textContent = '開進前方綠色格子換胎';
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
        if (tagEl) tagEl.textContent = '進站';
        if (mainEl) {
          mainEl.textContent = tireLow
            ? `輪胎剩 ${Math.round(this.p1.tireLife)}%`
            : `車體剩 ${Math.round(this.p1.wingHealth)}%`;
        }
        if (distEl) {
          if (inEntryWindow) {
            distEl.textContent = '現在靠右進維修道';
          } else if (distM <= 380) {
            distEl.textContent = `${distM} m 後靠右`;
          } else {
            distEl.textContent = `維修站在 ${distM} m 後右側`;
          }
        }
      }
    }

    // Hide normal corner banner while Pit Call, Pit Limiter, or Pit Servicing is active so only ONE slim pill sits at the very top!
    const hideCorner = needPit || pitLimOn || this.p1.pitState === 'servicing';
    if (cb) cb.style.display = hideCorner ? 'none' : 'flex';
    if (!hideCorner && cb) {
      const arrow = (t) => { const e = document.getElementById('corner-arrow'); const c = `corner-arrow ${t === 'L' ? 'l' : (t === 'R' ? 'r' : '')}`; if (e.className !== c) e.className = c; const x = t === 'L' || t === 'R' ? '' : t; if (e.textContent !== x) e.textContent = x; };
      const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
      if (this.p1.totalProgress < 15) { arrow('起跑'); setText('corner-text', ct.name); }
      else if (this.p1.slipstream > 0.25) { arrow('尾流'); setText('corner-text', '跟在前車後面，風阻變小'); }
      else {
        const c = this.track.getUpcomingCorner(this.p1.prevU);
        if (c) { arrow(c.dir); const tc = document.documentElement.classList.contains('touch-on'), dm = c.distM ? `${c.distM} m` : ''; setText('corner-text', tc ? `${dm ? `${dm}　` : ''}${c.action}` : `${dm ? `${dm}　` : ''}${c.name}　${c.action}`); if (cb.dataset.d !== dm) cb.dataset.d = dm; }
        else {
          if (cb.dataset.d) cb.dataset.d = '';
          const drsZ = this.track.isInDRS(this.p1.prevU), el = this.selectedCircuitId === 'penghu_bridge' ? Math.max(0, Math.round(this.p1.pos.y)) : Math.max(0, Math.round(this.p1.pos.y * 10));
          const tail = this.track.hasElevation ? `　海拔 ${el} m` : '';
          if (drsZ) { arrow('DRS'); setText('corner-text', document.documentElement.classList.contains('touch-on') ? '按 DRS 開尾翼' : `按空白鍵開尾翼${tail}`); } else { arrow(`S${this.track.getSector(this.p1.prevU) + 1}`); setText('corner-text', `${this.track.sectorNames[this.track.getSector(this.p1.prevU)].replace(/^S\d\s*/, '')}${tail}`); }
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
        document.getElementById('pit-clock').textContent = `${this.p1.pitTimer.toFixed(1)} / ${this.p1.pitDuration.toFixed(1)} 秒`;
        document.getElementById('pit-bar-fill').style.width = `${pct.toFixed(1)}%`;
      }
    }

    this.ui.hud(dt, { standings, rank: p1Rank, delta: this._lastDelta, fmt: fmtTime, needPit, pitLim: pitLimOn });

    // P2 Split-Screen HUD
    if (this.p2 && this.selectedMode === 'split') {
      const p2Rank = standings.indexOf(this.p2) + 1;
      document.getElementById('p2-speed').textContent = Math.max(0, Math.round(this.p2.speed * 3.6));
      document.getElementById('p2-gear').textContent = this.p2.gear === 0 ? 'R' : this.p2.gear;
      document.getElementById('p2-meta').textContent = `第 ${p2Rank} 名　${Math.min(this.p2.lap, this.selectedLaps)} / ${this.selectedLaps} 圈　${this.p2.drsOpen ? 'DRS 開' : 'ERS ' + Math.round(this.p2.ersEnergy)}`;
    }
  }

  // 手機的圓形地圖：車頭朝上、跟著車走
  _drawMinimapLocal(ctx, w, h) {
    const p = this.p1, sc = w / 640, cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), cx = w / 2, cy = h * 0.60, S = this.track.samples;
    const P = (x, z) => { const dx = x - p.pos.x, dz = z - p.pos.z; return [cx + (dx * cs - dz * sn) * sc, cy + (dx * sn + dz * cs) * sc]; };
    const path = (n0, n1, step, f) => { ctx.beginPath(); for (let i = n0; i <= n1; i += step) { const q = f(i), [a, b] = P(q.x, q.z); if (i === n0) ctx.moveTo(a, b); else ctx.lineTo(a, b); } };
    ctx.lineJoin = ctx.lineCap = 'round'; const at = (i) => S[i % S.length].pos;
    path(0, S.length + 3, 3, at); ctx.strokeStyle = 'rgba(10,14,16,0.60)'; ctx.lineWidth = 7.4; ctx.stroke(); ctx.strokeStyle = 'rgba(255,255,255,0.90)'; ctx.lineWidth = 4; ctx.stroke();
    const pl = this.track.pitLane, L = this.track.totalLength;
    if (pl) { path(0, 12, 1, (k) => { const f = this.track.getFrameAtS((pl.entryStart + (k / 12) * (pl.exitEnd - pl.entryStart)) * L); return f.pos.clone().addScaledVector(f.right, k > 1 && k < 11 ? pl.laneCenterLat + 5 : 0); }); ctx.strokeStyle = '#19d98a'; ctx.lineWidth = 2.8; ctx.stroke(); }
    const sf = this.track.getFrameAtS(0), A = P(sf.pos.x - sf.right.x * 16, sf.pos.z - sf.right.z * 16), B = P(sf.pos.x + sf.right.x * 16, sf.pos.z + sf.right.z * 16); ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B); ctx.strokeStyle = '#f6c500'; ctx.lineWidth = 2.6; ctx.stroke();
    for (const r of this.racers) { if (r === p) continue; const [a, b] = P(r.pos.x, r.pos.z); ctx.beginPath(); ctx.arc(a, b, 4, 0, 6.2832); ctx.fillStyle = r.livery.badge; ctx.fill(); ctx.lineWidth = 1.2; ctx.strokeStyle = '#0c1012'; ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(cx, cy - 10); ctx.lineTo(cx + 7, cy + 7.5); ctx.lineTo(cx, cy + 3.5); ctx.lineTo(cx - 7, cy + 7.5); ctx.closePath(); ctx.fillStyle = '#f6c500'; ctx.fill(); ctx.lineWidth = 1.4; ctx.strokeStyle = '#14181a'; ctx.stroke();
  }

  _drawMinimap() {
    const cvs = document.getElementById('minimap-canvas');
    const ctx = cvs.getContext('2d');
    const w = 160, h = 160; // 畫布是 2 倍解析度
    ctx.setTransform(cvs.width / w, 0, 0, cvs.height / h, 0, 0);
    ctx.clearRect(0, 0, w, h);

    if (this.p1 && this.selectedMode !== 'split' && document.documentElement.classList.contains('touch-on')) { this._drawMinimapLocal(ctx, w, h); return; }
    // Dynamic auto-scaled compass bounds for ALL 5 Taiwan GP circuits!
    const b = this.track.minimapBounds || { minX: -495, maxX: 515, minZ: -365, maxZ: 285 };
    const spanX = Math.max(100, b.maxX - b.minX);
    const spanZ = Math.max(100, b.maxZ - b.minZ);
    const mapX = (x) => ((x - b.minX) / spanX) * (w - 18) + 9;
    const mapY = (z) => ((z - b.minZ) / spanZ) * (h - 24) + 12;

    // Regional compass labels
    const ct = CIRCUITS.find((c) => c.id === this.selectedCircuitId) || CIRCUITS[0];
    ctx.textAlign = 'center';
    if (!document.documentElement.classList.contains('touch-on')) {
      ctx.fillStyle = 'rgba(244,245,239,0.86)'; ctx.font = '700 11px "Noto Sans TC", sans-serif';
      ctx.fillText((ct.northLabel || '北').replace(/^N · /, ''), w * 0.5, 10);
      ctx.fillText((ct.southLabel || '南').replace(/^S · /, ''), w * 0.5, h - 3);
    }

    // Draw real Taichung circuit loop
    ctx.strokeStyle = 'rgba(244,245,239,0.80)';
    ctx.lineWidth = 3.4;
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
        ctx.font = '900 8px Overpass, sans-serif';
        ctx.fillText('PIT', bpx, bpy + 9.5);
      } else {
        ctx.fillStyle = '#00ff88';
        ctx.font = 'bold 8px Overpass, sans-serif';
        ctx.fillText('PIT', bpx, bpy + 7);
      }
    }

    // Draw racers
    for (const r of this.racers) {
      if (r.isPlayer) continue;
      ctx.fillStyle = r.livery.badge;
      ctx.beginPath();
      ctx.arc(mapX(r.pos.x), mapY(r.pos.z), 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    for (const r of this.racers) { // 玩家用箭頭，指向車頭方向
      if (!r.isPlayer) continue;
      ctx.save(); ctx.translate(mapX(r.pos.x), mapY(r.pos.z)); ctx.rotate(-r.yaw);
      ctx.beginPath(); ctx.moveTo(0, -8.5); ctx.lineTo(6, 6.5); ctx.lineTo(0, 3); ctx.lineTo(-6, 6.5); ctx.closePath();
      ctx.lineWidth = 2.4; ctx.strokeStyle = '#14181a'; ctx.stroke(); ctx.fillStyle = '#f6c500'; ctx.fill(); ctx.restore();
    }
  }

  _loadPB() {
    try { return JSON.parse(localStorage.getItem(PB_KEY) || 'null'); } catch (_) { return null; }
  }

  _savePB(data) {
    try { localStorage.setItem(PB_KEY, JSON.stringify(data)); } catch (_) {}
  }

  _measure() { this.vw = this.canvas.offsetWidth || window.innerWidth; this.vh = this.canvas.offsetHeight || window.innerHeight; }

  _onResize() {
    this._measure(); const w = this.vw, h = this.vh;
    this.renderer.setSize(w, h, false);
    if (this.fxCanvas) { this.fxCanvas.width = w; this.fxCanvas.height = h; }
    const aspect = w / Math.max(1, h);
    this.garageCam.aspect = aspect;
    this.garageCam.updateProjectionMatrix();
  }

  _loop() {
    requestAnimationFrame(() => this._loop());
    const rawDt = this.clock.getDelta();
    let dt = Math.min(0.05, rawDt);
    if (this.screen === 'story') return;
    if (this._holdForLandscape(rawDt)) return;
    if (this.story && this.story.active) this.story.tick(Math.min(0.1, rawDt));
    const raceView = this.screen !== 'garage';
    if (raceView !== this._worldRace) this._setWorldLighting(raceView);
    if (this.screen === 'racing') this._watchPerf(rawDt);

    if (this.screen === 'splash' || this.screen === 'garage') {
      if (this.screen === 'splash') {
        this._coverShot(dt);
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
      if (this.screen === 'garage') {
        this.sunLight.position.set(-14, 24, 16);
        this.sunLight.target.position.set(0, 0.5, 0);
        this.sunLight.target.updateMatrixWorld();
      }
      if (this.brakeGlowLight) this.brakeGlowLight.intensity = 0;
      if (this.fxCtx) this.fxCtx.clearRect(0, 0, this.fxCanvas.width, this.fxCanvas.height);
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, this.vw, this.vh);
      if (this.screen === 'splash') this._renderView(this.garageCam); else this.renderer.render(this.scene, this.garageCam);
      return;
    }

    // Stage 1: Silent 3-2-1 Pre-Countdown (0..2.4s, completely quiet!)
    // Stage 2: F1 5-Red-Lights Sequence (2.4..6.55s, gentle engine fade-in + soft start lights -> LIGHTS OUT!)
    if (this.screen === 'countdown' && !(this.story && this.story.hold)) { // 故事對話時先不倒數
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
          this.showTeamRadio('賽會', ct.radioGo);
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
      let diff = DIFFICULTIES[this.selectedDiff] || DIFFICULTIES.normal; if (this.story && this.story.active) diff = this.story.tune(diff);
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

      this._updateRecover(dt);
      this.vfx.impact.eye = this.cameraP1.position;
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
        const P = this.p1; this.audio.view = this.selectedMode === 'split' ? 'chase' : CAM_MODES[this.camModeIdx].id;
        this.audio.setTyres({ slide: Math.min(1, P.slide + (P.hand || 0) * 0.8 + (P.loose > 0.1 ? Math.min(1, Math.abs(P.lateralSlip) / 8) : 0)), lock: P.lockF, spin: P.spin, scrub: P.scrub || 0, v: Math.abs(P.speed) });
        // 對手聲：取最近三台，算徑向速度給都卜勒
        const rv = [], cy = Math.cos(P.yaw), sy = Math.sin(P.yaw), V = (r) => [-Math.sin(r.yaw) * r.speed, -Math.cos(r.yaw) * r.speed], pv = V(P);
        for (const r of this.racers) { if (r === P) continue; const dx = r.pos.x - P.pos.x, dz = r.pos.z - P.pos.z, d = Math.hypot(dx, dz); if (d > 75) continue; const v = V(r); rv.push({ dist: d, pan: Math.max(-0.9, Math.min(0.9, (dx * cy - dz * sy) / Math.max(4, d))), vr: ((v[0] - pv[0]) * dx + (v[1] - pv[1]) * dz) / Math.max(1, d), rpm: r.rpmRatio, throttle: r.throttle, profile: r.spec.audioProfile }); }
        this.audio.setRivals(rv.sort((a, b) => a.dist - b.dist).slice(0, 3));
      }
      this._updateHUD(rawDt);
      this._drawSpeedFX();
    } else if (this.screen === 'spectate') {
      // Post-Race Live Spectator Mode: ALL cars continue racing/coasting & scenery stays alive!
      this.raceTime += dt;
      let diff = DIFFICULTIES[this.selectedDiff] || DIFFICULTIES.normal; if (this.story && this.story.active) diff = this.story.tune(diff);
      let leadProg = -9999;
      for (const r of this.racers) if (r.totalProgress > leadProg) leadProg = r.totalProgress;
      for (const r of this.racers) {
        const aiCfg = r.finished ? { pace: 0.52, rubberBand: 0 } : diff;
        r.aheadOfHuman = -1; // 玩家已完賽，剩下的車照自己的速度跑
        const aiIn = r.computeAIInput(dt, this.track, aiCfg, leadProg, this.racers, this.selectedLaps);
        r.stepPhysics(dt, aiIn, this.track, this.raceTime, this.selectedLaps, this.vfx, null, null, this.racers);
      }
      this.vfx.update(dt); this.vfx.impact.update(dt, this.racers); this.audio.setScrape(0); this._hitFx = 0; this._trauma = 0; this._kick.set(0, 0, 0);
      this.track.update(dt);
      this._refreshSpectateUI();

      // Keep timing tower & minimap live while watching other racers finish!
      if (this.selectedMode !== 'split') {
        const standings = this._getStandings();
        this._specT = (this._specT || 0) - dt; if (this._specT <= 0) { this._specT = 0.2; this.ui.tower(standings, this.racers[this.spectateIdx], true); }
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
    const w = this.vw, h = this.vh;
    if (this.screen === 'spectate') {
      this.renderer.setScissorTest(false);
      this.renderer.setViewport(0, 0, w, h);
      const targetCar = this.racers[this.spectateIdx] || this.p1;
      this._updateCamera(this.cameraP1, targetCar, dt, w / Math.max(1, h), 'chase'); if (this.story && this.story.shot) this.story.camera(this.cameraP1, dt);
      this._updateCockpit(dt); this._updateLOD([this.cameraP1]);
      this._renderView(this.cameraP1);
    } else if (this.selectedMode === 'split' && this.p1 && this.p2) {
      const halfW = Math.floor(w / 2);
      this.renderer.setScissorTest(true); MIRROR.uMirOn.value = 0;

      // Left Viewport: Player 1
      this._updateCamera(this.cameraP1, this.p1, dt, halfW / h);
      this._updateCamera(this.cameraP2, this.p2, dt, (w - halfW) / h);
      this._updateCockpit(dt); this._updateLOD([this.cameraP1, this.cameraP2]);
      this.renderer.setViewport(0, 0, halfW, h);
      this.renderer.setScissor(0, 0, halfW, h);
      this.renderer.render(this.scene, this.cameraP1);

      // Right Viewport: Player 2
      this.renderer.setViewport(halfW, 0, w - halfW, h);
      this.renderer.setScissor(halfW, 0, w - halfW, h);
      this.renderer.render(this.scene, this.cameraP2);
    } else {
      this.renderer.setScissorTest(false);
      this._updateCamera(this.cameraP1, this.p1, dt, w / h); if (this.story && this.story.shot) this.story.camera(this.cameraP1, dt);
      this._updateCockpit(dt); this._updateLOD([this.cameraP1]);
      this.renderer.setViewport(0, 0, w, h);
      this._renderView(this.cameraP1);
    }
  }
}

window.addEventListener('DOMContentLoaded', () => {
  window.__taichungGP = new TaichungGPGame();
});
