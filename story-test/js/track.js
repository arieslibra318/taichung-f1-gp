// TAICHUNG GP — High-Fidelity Real Taichung 7th Redevelopment Zone Circuit
// Real Compass: North = -Z (臺灣大道三段), South = +Z (市政路), West = -X (朝富路/秋紅谷), East = +X (文心路/中捷綠線)
import * as THREE from '../../vendor/three.module.js';
import { EXTRA_CIRCUITS } from './circuits_taiwan.js?v=pit14';
import {
  createSky, setSkyAtmos, WORLD_ATMOS, U, rng, roadMaterial, groundMaterial, barrierMaterial, tyreStackGeometry, facadeMaterial,
  plant, plantGrass, facadeBox, addShophouses, addFlags, addFarRanges, instanced, concreteTex,
} from './realism.js?v=pit14';

export class TaichungCircuit {
  constructor(scene, gltfLoader, circuitId = 'taichung') {
    this.scene = scene;
    this.loader = gltfLoader;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.roadWidth = 18.0;
    this.halfWidth = this.roadWidth * 0.5;
    this.sampleCount = 960;
    this.currentAtmos = 'night';
    this._buildGen = 0;

    // Real Physical 3D F1 Pit Lane along Right Side of Start/Finish Straight (works on ALL 5 circuits!)
    this.pitLane = {
      entryStart: 0.032,
      laneStart:  0.056,
      boxStart:   0.076,
      boxCenter:  0.088,
      boxEnd:     0.100,
      laneEnd:    0.118,
      exitEnd:    0.144,
      laneCenterLat: this.halfWidth + 5.6,
      outerWallLat:  this.halfWidth + 9.6,
      islandLat:     this.halfWidth + 1.45,
    };

    this.setCircuit(circuitId);
  }

  setCircuit(circuitId = 'taichung') {
    this.circuitId = circuitId;
    this._buildGen += 1;
    this._disposeScenery();
    this.tyreZones = [];
    this.propSpots = [];
    this.nightMats = [];
    this.samples = [];
    this.totalLength = 0;
    this.startLightMats = [];
    this.mrtTrain = null;
    this.mrtPhase = 0;
    this.skyMat = null;
    this.pitBoxMat = null;
    this.pitPulse = 0;
    this.pitGuideGroup = null;
    this.pitGuideChevrons = [];
    this.pitBeaconMat = null;
    this.pitGuideActive = false;
    this.animTime = 0;
    this.customUpdater = null;
    this.tunnelZones = [];
    this.hasElevation = false;
    this.racingLineMesh = null;
    this.racingLineSpeeds = [];
    this.racingLineColors = null;
    this.racingLineVisible = (this.racingLineVisible !== undefined) ? this.racingLineVisible : true;
    this._rlStep = 0;

    const extra = EXTRA_CIRCUITS[circuitId] || null;
    if (!extra) {
      this.landmarks = [
        { id: 'opera',    name: '臺中國家歌劇院', x: -158, z:   28, color: '#ffb800' },
        { id: 'cityhall', name: '臺中市政府',     x:  225, z: -155, color: '#38bdf8' },
        { id: 'maple',    name: '秋紅谷生態公園', x: -348, z: -152, color: '#00f5b8' },
        { id: 'shinkong', name: '新光三越／大遠百', x:  -55, z: -322, color: '#ff3b5c' },
        { id: 'park',     name: '夏綠地十字綠園道', x:   68, z:   28, color: '#4ade80' },
        { id: 'council',  name: '臺中市議會',     x:  295, z:  122, color: '#c084fc' },
      ];
      this.corners = [
        { dir: 'R', name: '臺灣大道 × 文心路口 (中捷市政府站)', action: '重煞右轉文心路' },
        { dir: 'R', name: '文心路 × 市政路口 (臺中市議會)', action: '右轉進入 60 米市政路' },
        { dir: 'R', name: '市政路 × 惠來路二段 (夏綠地綠園道)', action: '右轉直攻國家歌劇院' },
        { dir: 'L', name: '臺中國家歌劇院曲牆廣場', action: '繞行歌劇院水舞彎' },
        { dir: 'R', name: '朝富路 × 秋紅谷生態公園', action: '湖畔高速右彎' },
        { dir: 'R', name: '朝富路 × 臺灣大道三段', action: '全油門衝線 DRS 1' },
      ];
      this.drsZones = [
        { start: 0.015, end: 0.195, name: 'DRS 1 · 臺灣大道三段（新光遠百 → 市政府）' },
        { start: 0.405, end: 0.535, name: 'DRS 2 · 市政路 60 米林蔭大道' },
      ];
      this.sectorNames = [
        'S1 臺灣大道三段 · 新光遠百／市政府',
        'S2 文心路中捷綠線 · 市政路林蔭道',
        'S3 惠來路國家歌劇院 · 秋紅谷公園',
      ];
    } else {
      this.landmarks = extra.landmarks;
      this.corners = extra.corners;
      this.drsZones = extra.drsZones;
      this.sectorNames = extra.sectorNames;
      this.tunnelZones = extra.tunnelZones || [];
    }

    this._buildSkyDome();
    this._buildRealTaichungSpline(extra);
    this.corners = this._locateCorners(this.corners);
    this._computeMinimapBounds();
    this._buildGroundAndBoulevards();
    U.uLampV.value = (14 / this.sampleCount) * (this.totalLength / 18);
    this._buildDynamicRacingLine();
    this._buildKerbsSidewalksAndBarriers();
    this._buildPitLaneStation();
    this._buildBrakingBoardsAndChevrons();

    if (!extra) {
      this._buildSummerGreenPark();
      this._buildAutumnRedValley();
      this._buildTaichungMallsAndCouncil();
      this._buildTaichungMRTGreenLine();
      this._buildTaichung7thSkylineAndTrees();
      this._buildOverheadLightsAndTaiwanSigns();
    } else {
      this.customUpdater = extra.buildScenery(this);
      this._buildOverheadLightsAndTaiwanSigns(extra.roadGantries, circuitId === 'taitung_coast');
    }
    const RIDGES = {
      taichung: [[-60, 75], [150, 215]], taipei101: [[0, 360]], beiyi_coast: [[12, 168]], taroko_cliff: [[8, 172]], taitung_coast: [[-172, -8]],
      kaohsiung_bay: [[-22, 24], [160, 200]], yilan_9bends: [[10, 170]], penghu_bridge: [],
    }[circuitId] || [];
    addFarRanges(this.group, RIDGES, { h: circuitId === 'taichung' || circuitId === 'kaohsiung_bay' ? 120 : (circuitId === 'taipei101' ? 170 : 290), seed: circuitId.length * 3.7 });
    this._loadBlenderLandmarks();
    addFlags(this);
    this.setAtmosphere(this.currentAtmos);
  }

  // 換賽道時釋放 GPU 記憶體（共用貼圖與材質保留）
  _disposeScenery() {
    const keep = new Set(['skyDome']);
    for (const ch of [...this.group.children]) {
      this.group.remove(ch);
      if (keep.has(ch.name)) continue;
      ch.traverse((o) => {
        if (o.isInstancedMesh) o.dispose();
        if (o.geometry && !o.userData.sharedGeo) o.geometry.dispose();
        for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
          if (m.userData.shared) continue;
          for (const k of ['map', 'emissiveMap', 'normalMap', 'roughnessMap']) if (m[k] && !m[k].userData.shared) m[k].dispose();
          m.dispose();
        }
      });
    }
  }

  _computeMinimapBounds() {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const s of this.samples) {
      if (s.pos.x < minX) minX = s.pos.x;
      if (s.pos.x > maxX) maxX = s.pos.x;
      if (s.pos.z < minZ) minZ = s.pos.z;
      if (s.pos.z > maxZ) maxZ = s.pos.z;
    }
    for (const lm of this.landmarks) {
      minX = Math.min(minX, lm.x); maxX = Math.max(maxX, lm.x);
      minZ = Math.min(minZ, lm.z); maxZ = Math.max(maxZ, lm.z);
    }
    this.minimapBounds = { minX: minX - 55, maxX: maxX + 55, minZ: minZ - 65, maxZ: maxZ + 65 };
  }

  isInTunnel(u, pad = 0.008) {
    if (!this.tunnelZones || !this.tunnelZones.length) return false;
    for (const tz of this.tunnelZones) {
      if (u >= tz.start - pad && u <= tz.end + pad) return true;
    }
    return false;
  }

  _buildDynamicRacingLine() {
    // Toggleable F1 Dynamic Braking Racing Line (Green = Full Throttle, Yellow = Lift, Red = Hard Brake!)
    const segStep = 2; // 480 sleek segments around the full circuit
    const count = Math.floor(this.sampleCount / segStep);
    const halfLineW = 0.40;
    const rawLimit = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      const s = this.samples[i * segStep];
      const absC = Math.abs(s.curvature);
      // Ideal cornering speed from spline curvature (~340 km/h on straights down to ~110 km/h in hairpins)
      const kmh = absC > 0.0022 ? Math.max(106, 338 - absC * 17200) : 345;
      rawLimit[i] = kmh / 3.6;
    }
    // Backward braking propagation pass (so braking zone turns red 95-140m BEFORE sharp corner apexes!)
    const segLen = (segStep / this.sampleCount) * this.totalLength;
    const maxDecel = 31.0; // realistic comfortable braking threshold (m/s^2)
    const ideal = Float32Array.from(rawLimit);
    for (let pass = 0; pass < 2; pass++) {
      for (let i = count - 1; i >= 0; i--) {
        const nextIdx = (i + 1) % count;
        const vNext = ideal[nextIdx];
        const vMaxApproach = Math.sqrt(vNext * vNext + 2 * maxDecel * segLen);
        if (vMaxApproach < ideal[i]) ideal[i] = vMaxApproach;
      }
    }
    this.racingLineSpeeds = ideal;

    const pos = [];
    const col = [];
    const uvs = [];
    const idx = [];
    for (let i = 0; i <= count; i++) {
      const k = i % count;
      const smp = this.samples[k * segStep];
      // Subtle out-in-out apex shift (never hits walls)
      const apexLat = Math.max(-3.6, Math.min(3.6, smp.curvature * -220));
      const cx = smp.pos.x + smp.right.x * apexLat;
      const cz = smp.pos.z + smp.right.z * apexLat;
      const lx = cx - smp.right.x * halfLineW, lz = cz - smp.right.z * halfLineW;
      const rx = cx + smp.right.x * halfLineW, rz = cz + smp.right.z * halfLineW;
      pos.push(lx, smp.pos.y + 0.072, lz, rx, smp.pos.y + 0.072, rz);
      col.push(0.1, 0.92, 0.55, 0.1, 0.92, 0.55);
      uvs.push(0, i * 0.45, 1, i * 0.45);
      if (i < count) {
        const b = i * 2;
        idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
      }
    }

    // Sleek chevron-dashed translucent road ribbon texture
    const c = document.createElement('canvas'); c.width = 64; c.height = 128;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 64, 128);
    const gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0.0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.25, 'rgba(255,255,255,0.92)');
    gr.addColorStop(0.5, 'rgba(255,255,255,1.0)');
    gr.addColorStop(0.75, 'rgba(255,255,255,0.92)');
    gr.addColorStop(1.0, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(4, 14, 56, 86);
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    const colorAttr = new THREE.Float32BufferAttribute(col, 3);
    geo.setAttribute('color', colorAttr);
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(idx);
    this.racingLineColors = colorAttr;

    const mat = new THREE.MeshBasicMaterial({
      map: tex, vertexColors: true, transparent: true, opacity: 0.30, side: THREE.DoubleSide,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4,
    });
    this.racingLineMesh = new THREE.Mesh(geo, mat);
    this.racingLineMesh.visible = !!this.racingLineVisible;
    this.group.add(this.racingLineMesh);
  }

  setRacingLineVisible(vis) {
    this.racingLineVisible = !!vis;
    if (this.racingLineMesh) this.racingLineMesh.visible = this.racingLineVisible;
  }

  updateRacingLine(carSpeedMs) {
    if (!this.racingLineMesh || !this.racingLineMesh.visible || !this.racingLineColors) return;
    this._rlStep = (this._rlStep + 1) % 3;
    if (this._rlStep !== 0) return; // Update every 3 frames (~20Hz) for zero CPU overhead!
    const arr = this.racingLineColors.array;
    const count = this.racingLineSpeeds.length;
    const spd = Math.max(20, carSpeedMs);
    for (let i = 0; i <= count; i++) {
      const ideal = this.racingLineSpeeds[i % count];
      let r, g, b;
      if (spd > ideal * 1.07) {
        r = 1.0; g = 0.14; b = 0.10; // Hard Brake Red!
      } else if (spd > ideal * 0.90) {
        r = 1.0; g = 0.80; b = 0.08; // Caution / Trail Brake Amber!
      } else {
        r = 0.06; g = 0.94; b = 0.56; // Full Throttle Emerald!
      }
      const o = i * 6;
      arr[o] = r; arr[o + 1] = g; arr[o + 2] = b;
      arr[o + 3] = r; arr[o + 4] = g; arr[o + 5] = b;
    }
    this.racingLineColors.needsUpdate = true;
  }

  _buildSkyDome() {
    this.sky = this.sky || createSky();
    this.sky.name = 'skyDome';
    this.group.add(this.sky);
  }

  setAtmosphere(mode) {
    this.currentAtmos = mode;
    if (!this.sky) return;
    setSkyAtmos(this.sky, mode);
    const a = WORLD_ATMOS[mode] || WORLD_ATMOS.night;
    // 地標自發光、路燈、光池跟著時段變亮變暗，白天不再整片發光
    this.group.traverse((o) => {
      for (const m of o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : []) {
        if (m.userData.shared || m.userData.signal || !m.emissive || m.emissiveIntensity === undefined) continue;
        if (m.userData.emi0 === undefined) m.userData.emi0 = Math.min(m.emissiveIntensity, /Glass|VIP|_White$|WhiteWall/i.test(m.name) ? 0.30 : 1.1); // 過亮的自發光壓下來，避免整面死白
        m.emissiveIntensity = m.userData.emi0 * a.glow;
      }
    });
    for (const n of this.nightMats || []) n(a.night, a);
  }

  _buildRealTaichungSpline(extra = null) {
    const ctrl = extra
      ? extra.controlPoints.map((pt) => pt.length === 3 ? new THREE.Vector3(pt[0], pt[1], pt[2]) : new THREE.Vector3(pt[0], 0, pt[1]))
      : [
          new THREE.Vector3(-180, 0, -255),
          new THREE.Vector3( -20, 0, -255),
          new THREE.Vector3( 195, 0, -255),
          new THREE.Vector3( 385, 0, -255),
          new THREE.Vector3( 435, 0, -205),
          new THREE.Vector3( 435, 0,  -10),
          new THREE.Vector3( 435, 0,  180),
          new THREE.Vector3( 390, 0,  225),
          new THREE.Vector3( 210, 0,  225),
          new THREE.Vector3(  20, 0,  225),
          new THREE.Vector3( -42, 0,  182),
          new THREE.Vector3( -42, 0,   35),
          new THREE.Vector3( -52, 0,  -68),
          new THREE.Vector3(-165, 0,  -82),
          new THREE.Vector3(-262, 0,  -25),
          new THREE.Vector3(-290, 0,   62),
          new THREE.Vector3(-395, 0,   65),
          new THREE.Vector3(-445, 0,  -15),
          new THREE.Vector3(-445, 0, -155),
          new THREE.Vector3(-415, 0, -242),
          new THREE.Vector3(-310, 0, -255),
        ];

    this.curve = new THREE.CatmullRomCurve3(ctrl, true, 'catmullrom', 0.35);
    this.totalLength = this.curve.getLength();
    this.hasElevation = ctrl.some((v) => Math.abs(v.y) > 0.5);

    const N = this.sampleCount;
    for (let i = 0; i < N; i++) {
      const u = i / N;
      const pos = this.curve.getPointAt(u);
      const tan = this.curve.getTangentAt(u).normalize();
      const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
      const pitch = Math.asin(Math.max(-0.45, Math.min(0.45, tan.y)));
      this.samples.push({ u, s: u * this.totalLength, pos, tan, right, pitch, curvature: 0 });
    }

    for (let i = 0; i < N; i++) {
      const prev = this.samples[(i - 4 + N) % N];
      const next = this.samples[(i + 4) % N];
      const crossY = prev.tan.x * next.tan.z - prev.tan.z * next.tan.x;
      const dot = Math.max(-1, Math.min(1, prev.tan.dot(next.tan)));
      const dTheta = Math.acos(dot) * (crossY >= 0 ? 1 : -1);
      const ds = (8 / N) * this.totalLength;
      this.samples[i].curvature = dTheta / ds;
    }

    const [ax, az] = extra ? extra.startAnchor : [-180, -255];
    let bestIdx = 0, bestD = Infinity;
    for (let i = 0; i < N; i++) {
      const dx = this.samples[i].pos.x - ax;
      const dz = this.samples[i].pos.z - az;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; bestIdx = i; }
    }
    this.samples = this.samples.slice(bestIdx).concat(this.samples.slice(0, bestIdx));
    for (let i = 0; i < N; i++) {
      this.samples[i].s = (i / N) * this.totalLength;
      this.samples[i].u = i / N;
    }
  }

  getFrameAtS(s) {
    const L = this.totalLength;
    const safeS = Number.isFinite(s) ? s : 0;
    const wrapped = ((safeS % L) + L) % L;
    const fIdx = (wrapped / L) * this.sampleCount;
    const i0 = Math.max(0, Math.min(this.sampleCount - 1, Math.floor(fIdx) % this.sampleCount));
    const i1 = (i0 + 1) % this.sampleCount;
    const t = fIdx - Math.floor(fIdx);
    const a = this.samples[i0];
    const b = this.samples[i1];
    const pos = a.pos.clone().lerp(b.pos, t);
    const tan = a.tan.clone().lerp(b.tan, t).normalize();
    const right = new THREE.Vector3(-tan.z, 0, tan.x).normalize();
    const pitch = a.pitch + (b.pitch - a.pitch) * t;
    const curvature = a.curvature + (b.curvature - a.curvature) * t;
    return { s: wrapped, u: wrapped / L, pos, tan, right, pitch, curvature };
  }

  project(worldPos, hintS = null) {
    const N = this.sampleCount;
    const wx = Number.isFinite(worldPos.x) ? worldPos.x : this.samples[0].pos.x;
    const wy = Number.isFinite(worldPos.y) ? worldPos.y : this.samples[0].pos.y;
    const wz = Number.isFinite(worldPos.z) ? worldPos.z : this.samples[0].pos.z;
    let bestIdx = 0, bestDistSq = Infinity;
    if (hintS !== null && Number.isFinite(hintS)) {
      const center = Math.floor((((hintS % this.totalLength) + this.totalLength) % this.totalLength) / this.totalLength * N);
      for (let off = -36; off <= 36; off++) {
        const idx = (center + off + N) % N;
        const p = this.samples[idx].pos;
        const d2 = (wx - p.x) ** 2 + (wy - p.y) ** 2 + (wz - p.z) ** 2;
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = idx; }
      }
    }
    if (bestDistSq > 1600 || hintS === null || !Number.isFinite(hintS)) {
      for (let i = 0; i < N; i++) {
        const p = this.samples[i].pos;
        const d2 = (wx - p.x) ** 2 + (wy - p.y) ** 2 + (wz - p.z) ** 2;
        if (d2 < bestDistSq) { bestDistSq = d2; bestIdx = i; }
      }
    }
    const smp = this.samples[bestIdx];
    const dx = wx - smp.pos.x;
    const dy = wy - smp.pos.y;
    const dz = wz - smp.pos.z;
    const along = dx * smp.tan.x + dy * smp.tan.y + dz * smp.tan.z;
    const lateral = dx * smp.right.x + dz * smp.right.z;
    const s = ((smp.s + along) % this.totalLength + this.totalLength) % this.totalLength;
    return { s, u: s / this.totalLength, lateral, frame: this.getFrameAtS(s) };
  }

  isInDRS(u) {
    for (const z of this.drsZones) if (u >= z.start && u <= z.end) return z;
    return null;
  }

  getLateralBounds(u, currentLat = 0) {
    const baseMax = this.halfWidth + 0.55;
    const p = this.pitLane;
    if (u < p.entryStart || u > p.exitEnd) {
      return { minLat: -baseMax, maxLat: baseMax, inPitLane: false };
    }
    if (u < p.laneStart) {
      // Smooth wide-open Pit Entry Funnel on right side
      const t = (u - p.entryStart) / (p.laneStart - p.entryStart);
      const maxLat = baseMax + (p.outerWallLat - 0.7 - baseMax) * t;
      return { minLat: -baseMax, maxLat, inPitLane: currentLat > this.halfWidth + 1.2 };
    }
    if (u <= p.laneEnd) {
      // Separated Main Straight vs Pit Lane (clean divider protection so cars never snag)
      if (currentLat > p.islandLat) {
        return { minLat: p.islandLat + 0.85, maxLat: p.outerWallLat - 0.7, inPitLane: true };
      }
      return { minLat: -baseMax, maxLat: p.islandLat - 0.55, inPitLane: false };
    }
    // Smooth Pit Exit Merge Funnel back onto Taiwan Blvd straight
    const t = (u - p.laneEnd) / (p.exitEnd - p.laneEnd);
    const maxLat = (p.outerWallLat - 0.7) + (baseMax - (p.outerWallLat - 0.7)) * t;
    return { minLat: -baseMax, maxLat, inPitLane: currentLat > this.halfWidth + 1.2 };
  }

  isInPitBox(u, lateral) {
    const p = this.pitLane;
    return u >= p.boxStart && u <= p.boxEnd && lateral > p.islandLat + 0.8;
  }

  getSector(u) {
    if (u < 0.333) return 0;
    if (u < 0.666) return 1;
    return 2;
  }

  // 彎道的位置與左右一律由賽道實際曲率算出；circuits 裡的清單只提供「依序」的名稱。
  // 路標、距離牌、畫面上方的轉彎提示都用這一份，所以不會再和路形對不上。
  _locateCorners(named) {
    const N = this.sampleCount, L = this.totalLength, ds = L / N, w = Math.max(1, Math.round(8 / ds)), K = [];
    for (let i = 0; i < N; i++) { let a = 0; for (let j = -w; j <= w; j++) a += this.samples[(i + j + N) % N].curvature; K.push(a / (2 * w + 1)); }
    let segs = [], cur = null;
    for (let i = 0; i < N; i++) {
      const d = Math.abs(K[i]) > 0.0022 ? Math.sign(K[i]) : 0; if (!d) { cur = null; continue; }
      if (!cur || cur.d !== d) { cur = { d, a: i, b: i, turn: 0, k: 0, p: i }; segs.push(cur); }
      cur.b = i; cur.turn += Math.abs(K[i]) * ds; if (Math.abs(K[i]) > cur.k) { cur.k = Math.abs(K[i]); cur.p = i; }
    }
    segs = segs.reduce((o, c) => { const q = o[o.length - 1]; if (q && q.d === c.d && (c.a - q.b) * ds < 40) { q.b = c.b; q.turn += c.turn; if (c.k > q.k) { q.k = c.k; q.p = c.p; } } else o.push(c); return o; }, []).filter((c) => c.turn > 0.31);
    const dirs = segs.map((c) => (c.d > 0 ? 'R' : 'L')), match = named.length === segs.length && named.every((c, i) => c.dir === dirs[i]);
    if (!match) console.warn(`[track] ${this.circuitId} 的彎道名稱與實際路形不符`, dirs.join(''), named.map((c) => c.dir).join(''));
    return segs.map((c, i) => ({ dir: dirs[i], name: match ? named[i].name : `第 ${i + 1} 彎`, action: match ? named[i].action : (dirs[i] === 'R' ? '右彎' : '左彎'), entry: c.a / N, apex: c.p / N, exit: c.b / N, sFrac: c.p / N, deg: Math.round(c.turn * 57.3) }));
  }

  getUpcomingCorner(u) {
    const L = this.totalLength, range = Math.max(280, L * 0.085); let best = null, bestM = range, here = null;
    for (const c of this.corners) {
      if (u >= c.entry && u <= c.apex) return { ...c, distM: 0 };
      if (u > c.apex && u <= c.exit) here = c;
      const d = (((c.entry - u) % 1) + 1) % 1 * L; if (d < bestM) { bestM = d; best = c; }
    }
    if (here && (!best || bestM > 90)) return { ...here, distM: 0 }; // 還在彎裡，下一個彎也還遠，就維持目前這個方向
    return best ? { ...best, distM: Math.round(bestM) } : null;
  }

  _makeSignTexture(titleZh, titleEn, bgColor = '#0a6e3d', subTag = '臺中七期 · TAICHUNG GP', withArrows = false) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 280;
    const g = c.getContext('2d');
    g.fillStyle = bgColor;
    g.fillRect(0, 0, 1024, 280);
    g.strokeStyle = '#ffffff';
    g.lineWidth = 14;
    g.strokeRect(14, 14, 996, 252);

    g.fillStyle = '#ffffff';
    g.font = '900 74px "Noto Sans TC", sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(titleZh, 512, withArrows ? 96 : 112);

    g.fillStyle = '#d8f5e5';
    g.font = '800 36px "Overpass", sans-serif';
    g.fillText(titleEn, 512, withArrows ? 168 : 196);

    if (withArrows) {
      g.fillStyle = '#ffffff';
      g.font = '900 44px sans-serif';
      g.fillText('⬇          ⬇          ⬇', 512, 228);
    }

    g.fillStyle = '#ffd016';
    g.font = '800 22px "Noto Sans TC", sans-serif';
    g.textAlign = 'left';
    g.fillText(subTag, 38, 42);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildGroundAndBoulevards() {
    const isUrban = this.circuitId === 'taichung' || this.circuitId === 'taipei101';
    const isSeaBridge = this.circuitId === 'penghu_bridge';
    const gGeo = new THREE.PlaneGeometry(4400, 4400);
    const kind = isUrban ? 'urban' : (this.circuitId === 'taitung_coast' || this.circuitId === 'kaohsiung_bay' ? 'coast' : 'grass');
    const ground = new THREE.Mesh(gGeo, groundMaterial(kind)); ground.userData.noMirror = true;
    ground.receiveShadow = true;
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, isSeaBridge ? -0.45 : (isUrban ? -0.08 : -0.25), -20);
    this.group.add(ground);

    if (isUrban) {
      const gridRoadMat = new THREE.MeshStandardMaterial({ color: 0x3c3d3f, roughness: 0.9, metalness: 0 });
      const auxStreets = [
        { x: 110, z: -20, w: 14, l: 500 },
        { x: -195, z: -155, w: 12, l: 220 },
        { x: 0, z: -150, w: 880, l: 12 },
        { x: 40, z: 110, w: 720, l: 12 },
      ];
      for (const st of auxStreets) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(st.w, st.l), gridRoadMat);
        m.rotation.x = -Math.PI / 2;
        m.position.set(st.x, -0.02, st.z);
        this.group.add(m);
      }
    }

    const N = this.sampleCount;
    const positions = [], normals = [], uvs = [], indices = [];
    const hw = this.halfWidth + 1.4;
    for (let i = 0; i <= N; i++) {
      const smp = this.samples[i % N];
      const vCoord = (i / N) * (this.totalLength / 18);
      const pL = smp.pos.clone().addScaledVector(smp.right, -hw);
      const pR = smp.pos.clone().addScaledVector(smp.right,  hw);
      const up = new THREE.Vector3().crossVectors(smp.right, smp.tan).normalize();
      positions.push(pL.x, smp.pos.y + 0.03, pL.z, pR.x, smp.pos.y + 0.03, pR.z);
      normals.push(up.x, up.y, up.z, up.x, up.y, up.z);
      uvs.push(0, vCoord, 1, vCoord);
    }
    for (let i = 0; i < N; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      indices.push(a, b, c, b, d, c);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);

    const roadMat = roadMaterial();
    const roadMesh = new THREE.Mesh(geo, roadMat);
    roadMesh.receiveShadow = true; roadMesh.userData.noMirror = true; this._noMirror = null;
    this.group.add(roadMesh);

    // Solid Mountain Embankment Skirt (Touge) OR Sleek White Concrete Sea-Bridge Deck & Ocean Piers (Penghu)!
    if (this.hasElevation) {
      if (isSeaBridge) {
        // Crisp white concrete sea-bridge girder fascia along elevated bridge decks (open sea view underneath!)
        const dkPos = [], dkIdx = [];
        const dkHw = hw + 1.25;
        const deckThick = 1.45;
        for (const sgn of [-1, 1]) {
          const baseOff = dkPos.length / 3;
          for (let i = 0; i <= N; i++) {
            const smp = this.samples[i % N];
            const topP = smp.pos.clone().addScaledVector(smp.right, sgn * dkHw);
            dkPos.push(topP.x, smp.pos.y + 0.02, topP.z);
            dkPos.push(topP.x, Math.max(-0.5, smp.pos.y - deckThick), topP.z);
          }
          for (let i = 0; i < N; i++) {
            const a = baseOff + i * 2, b = a + 1, c = a + 2, d = a + 3;
            if (sgn === 1) dkIdx.push(a, b, c, b, d, c);
            else dkIdx.push(a, c, b, b, c, d);
          }
        }
        const dkGeo = new THREE.BufferGeometry();
        dkGeo.setAttribute('position', new THREE.Float32BufferAttribute(dkPos, 3));
        dkGeo.setIndex(dkIdx);
        dkGeo.computeVertexNormals();
        this.group.add(new THREE.Mesh(dkGeo, new THREE.MeshStandardMaterial({ color: 0xe6eff8, roughness: 0.42, metalness: 0.10, side: THREE.DoubleSide })));

        // White concrete cylindrical ocean bridge piers plunging directly into the turquoise Penghu sea!
        const pierMat = new THREE.MeshStandardMaterial({ color: 0xdbe6f2, roughness: 0.48, metalness: 0.12 });
        const pierGeo = new THREE.CylinderGeometry(1.15, 1.45, 1, 12);
        const pierMats = [];
        const pd = new THREE.Object3D();
        for (let i = 0; i < N; i += 8) {
          const smp = this.samples[i];
          const onSpan = (smp.u > 0.25 && smp.u < 0.43) || (smp.u > 0.78 && smp.u < 0.93);
          if (!onSpan && smp.pos.y < 1.2) continue;
          const h = Math.max(2.0, smp.pos.y + 1.2);
          for (const sgn of [-1, 1]) {
            const pp = smp.pos.clone().addScaledVector(smp.right, sgn * (this.halfWidth - 1.2));
            pd.position.set(pp.x, smp.pos.y - h * 0.5 - 0.5, pp.z);
            pd.rotation.set(0, 0, 0);
            pd.scale.set(1, h, 1);
            pd.updateMatrix();
            pierMats.push(pd.matrix.clone());
          }
        }
        if (pierMats.length) {
          const im = new THREE.InstancedMesh(pierGeo, pierMat, pierMats.length);
          pierMats.forEach((m, idx) => im.setMatrixAt(idx, m));
          im.instanceMatrix.needsUpdate = true;
          this.group.add(im);
        }
      } else {
        const skPos = [], skIdx = [];
        const bankHw = hw + 2.8;
        const baseExpand = 7.5;
        for (const sgn of [-1, 1]) {
          const baseOff = skPos.length / 3;
          for (let i = 0; i <= N; i++) {
            const smp = this.samples[i % N];
            const topP = smp.pos.clone().addScaledVector(smp.right, sgn * bankHw);
            const botP = smp.pos.clone().addScaledVector(smp.right, sgn * (bankHw + baseExpand + smp.pos.y * 0.22));
            skPos.push(topP.x, smp.pos.y - 0.08, topP.z);
            skPos.push(botP.x, -1.5, botP.z);
          }
          for (let i = 0; i < N; i++) {
            const a = baseOff + i * 2, b = a + 1, c = a + 2, d = a + 3;
            if (sgn === 1) skIdx.push(a, b, c, b, d, c);
            else skIdx.push(a, c, b, b, c, d);
          }
        }
        const skGeo = new THREE.BufferGeometry();
        skGeo.setAttribute('position', new THREE.Float32BufferAttribute(skPos, 3));
        skGeo.setIndex(skIdx);
        skGeo.computeVertexNormals();
        const skMat = new THREE.MeshStandardMaterial({
          color: 0x26382b, roughness: 0.95, side: THREE.DoubleSide,
        });
        skMat.dispose();
        const bank = groundMaterial('bank');
        bank.side = THREE.DoubleSide;
        skGeo.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(skPos.length / 3 * 2), 2));
        const skMesh = new THREE.Mesh(skGeo, bank);
        skMesh.receiveShadow = true;
        this.group.add(skMesh);

        // Concrete Viaduct Bridge Support Columns on Steep Mountain Terraces (y > 4.5m)
        const pierMat = new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0xb8b4aa, roughness: 0.9 });
        const pierGeo = new THREE.CylinderGeometry(1.35, 1.65, 1, 10);
        const pierMats = [];
        const pd = new THREE.Object3D();
        for (let i = 0; i < N; i += 10) {
          const smp = this.samples[i];
          if (smp.pos.y < 4.5) continue;
          const h = smp.pos.y + 1.0;
          for (const sgn of [-1, 1]) {
            const pp = smp.pos.clone().addScaledVector(smp.right, sgn * (this.halfWidth - 1.5));
            pd.position.set(pp.x, h * 0.5 - 1.0, pp.z);
            pd.rotation.set(0, 0, 0);
            pd.scale.set(1, h, 1);
            pd.updateMatrix();
            pierMats.push(pd.matrix.clone());
          }
        }
        if (pierMats.length) {
          const im = new THREE.InstancedMesh(pierGeo, pierMat, pierMats.length);
          pierMats.forEach((m, idx) => im.setMatrixAt(idx, m));
          im.instanceMatrix.needsUpdate = true;
          this.group.add(im);
        }
      }
    }

    // Checkered Start/Finish Strip + Grid Boxes
    const cc = document.createElement('canvas');
    cc.width = 256; cc.height = 64;
    const cg = cc.getContext('2d');
    for (let x = 0; x < 16; x++) {
      for (let y = 0; y < 4; y++) {
        cg.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#121722';
        cg.fillRect(x * 16, y * 16, 16, 16);
      }
    }
    const sfTex = new THREE.CanvasTexture(cc);
    sfTex.colorSpace = THREE.SRGBColorSpace;
    const sf = this.getFrameAtS(0);
    const sfMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.roadWidth, 3.4), new THREE.MeshBasicMaterial({ map: sfTex }));
    sfMesh.rotation.x = -Math.PI / 2;
    sfMesh.rotation.z = Math.atan2(-sf.tan.x, -sf.tan.z);
    sfMesh.position.set(sf.pos.x, sf.pos.y + 0.06, sf.pos.z);
    this.group.add(sfMesh);

    // DRS Entry Glowing Line Bars
    const drsMat = new THREE.MeshBasicMaterial({ color: 0x00ff88 });
    for (const z of this.drsZones) {
      const f = this.getFrameAtS(z.start * this.totalLength);
      const bar = new THREE.Mesh(new THREE.PlaneGeometry(this.roadWidth - 1.2, 1.2), drsMat);
      bar.rotation.order = 'YXZ';
      bar.rotation.set(-Math.PI / 2 + f.pitch, Math.atan2(-f.tan.x, -f.tan.z), 0);
      bar.position.set(f.pos.x, f.pos.y + 0.065, f.pos.z);
      this.group.add(bar);
    }
  }

  _buildKerbsSidewalksAndBarriers() {
    const N = this.sampleCount;
    const kerbRed = new THREE.MeshStandardMaterial({ color: 0xc81c22, roughness: 0.42, metalness: 0.08 });
    const kerbWht = new THREE.MeshStandardMaterial({ color: 0xecf1f7, roughness: 0.42, metalness: 0.08 });
    const isPenghu = this.circuitId === 'penghu_bridge';
    const walkMat = new THREE.MeshStandardMaterial({ map: concreteTex(), color: isPenghu ? 0xdedbd2 : 0x9a968e, roughness: 0.92, metalness: 0 });
    const wallMat = barrierMaterial();
    const postMat = new THREE.MeshStandardMaterial({ color: 0x7b8aa0, roughness: 0.35, metalness: 0.78 });
    const neonMat = new THREE.MeshBasicMaterial({ color: isPenghu ? 0x00c4b4 : 0xf59e0b }); // Turquoise bridge accent on Penghu / warm FIA amber elsewhere!
    const redStrip = new THREE.MeshBasicMaterial({ color: 0xb91c1c });

    // Subtle FIA Diamond Wire-Mesh Catch-Fence Texture
    const fc = document.createElement('canvas'); fc.width = 64; fc.height = 64;
    const fg = fc.getContext('2d');
    fg.clearRect(0, 0, 64, 64);
    fg.strokeStyle = 'rgba(175, 195, 222, 0.28)';
    fg.lineWidth = 1.0;
    for (let d = -64; d <= 128; d += 12) {
      fg.beginPath(); fg.moveTo(d, 0); fg.lineTo(d + 64, 64); fg.stroke();
      fg.beginPath(); fg.moveTo(d + 64, 0); fg.lineTo(d, 64); fg.stroke();
    }
    const fenceTex = new THREE.CanvasTexture(fc);
    fenceTex.wrapS = fenceTex.wrapT = THREE.RepeatWrapping;
    fenceTex.repeat.set(6, 1.5);
    const fenceMat = new THREE.MeshBasicMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    this.nightMats.push((n) => { fenceMat.color.setHex(0xaab0b6).multiplyScalar(0.62 - n * 0.42); });

    // Low chamfered realistic F1 apex kerbs & sleek FIA barriers (dynamically sized to totalLength so ZERO gaps on long 4.6km circuits!)
    const seg1 = (this.totalLength / N) * 1.08;
    const seg2 = (this.totalLength / N) * 2.08;
    const seg4 = (this.totalLength / N) * 4.06;
    const kGeo = new THREE.BoxGeometry(1.1, 0.07, seg1);
    const sGeo = new THREE.BoxGeometry(3.8, 0.16, seg2);
    const wGeo = new THREE.BoxGeometry(0.42, 0.98, seg2);
    const postGeo = new THREE.BoxGeometry(0.08, 2.35, 0.08);
    const railGeo = new THREE.BoxGeometry(0.06, 0.06, seg4);
    const meshGeo = new THREE.PlaneGeometry(seg4, 1.65);
    meshGeo.rotateY(Math.PI / 2);
    const nGeo = new THREE.BoxGeometry(0.45, 0.055, seg2);

    const reds = [], whts = [], walks = [], walls = [], posts = [], rails = [], meshes = [], neons = [], redStrips = [];
    const dummy = new THREE.Object3D();
    dummy.rotation.order = 'YXZ';

    for (let i = 0; i < N; i++) {
      const smp = this.samples[i];
      const yaw = Math.atan2(smp.tan.x, smp.tan.z);
      const sp = -(smp.pitch || 0);
      const sy = smp.pos.y;
      const isSharp = Math.abs(smp.curvature) > 0.0038;

      if (isSharp) {
        for (const side of [-1, 1]) {
          const p = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 0.52));
          dummy.position.set(p.x, sy + 0.04, p.z);
          dummy.rotation.set(sp, yaw, 0);
          dummy.updateMatrix();
          if (i % 2 === 0) reds.push(dummy.matrix.clone());
          else whts.push(dummy.matrix.clone());
        }
      }

      if (i % 2 === 0) {
        for (const side of [-1, 1]) {
          // Leave Right-Side Main Barrier & Sidewalk OPEN for the Real 3D F1 Pit Lane!
          if (side === 1 && smp.u >= this.pitLane.entryStart - 0.003 && smp.u <= this.pitLane.exitEnd + 0.003) continue;

          const onPenghuSeaSpan = isPenghu && ((smp.u > 0.25 && smp.u < 0.43) || (smp.u > 0.78 && smp.u < 0.93));
          if (!onPenghuSeaSpan) {
            const ps = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 3.6));
            dummy.position.set(ps.x, sy + 0.06, ps.z);
            dummy.rotation.set(sp, yaw, 0);
            dummy.updateMatrix();
            walks.push(dummy.matrix.clone());
          }

          // Sleek FIA Concrete Wall (or crisp white coastal sea-bridge parapet!)
          const pw = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 1.95));
          dummy.position.set(pw.x, sy + 0.47, pw.z);
          dummy.rotation.set(sp, yaw, 0);
          dummy.updateMatrix();
          walls.push(dummy.matrix.clone());

          // FIA Steel Catch-Fence (omitted on Penghu open-ocean bridge spans so turquoise sea horizon stays 100% unobstructed!)
          if (i % 4 === 0 && !onPenghuSeaSpan) {
            dummy.position.set(pw.x, sy + 1.55, pw.z);
            dummy.rotation.set(0, yaw, 0);
            dummy.updateMatrix();
            posts.push(dummy.matrix.clone());
            dummy.rotation.set(sp, yaw, 0);
            dummy.position.set(pw.x, sy + 2.55, pw.z);
            dummy.updateMatrix();
            rails.push(dummy.matrix.clone());
            dummy.position.set(pw.x, sy + 1.72, pw.z);
            dummy.updateMatrix();
            meshes.push(dummy.matrix.clone());
          }

          // Refined slim illuminated safety trim (warm amber on braking corners, subtle racing red dashes on straights)
          dummy.position.set(pw.x, sy + 0.985, pw.z);
          dummy.updateMatrix();
          if (isSharp) neons.push(dummy.matrix.clone());
          else if (i % 10 === 0) redStrips.push(dummy.matrix.clone());
        }
      }
    }

    const addInst = (geo, mat, list) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, idx) => im.setMatrixAt(idx, m));
      im.instanceMatrix.needsUpdate = true;
      im.receiveShadow = true;
      if (geo === wGeo || geo === postGeo) im.castShadow = true;
      this.group.add(im);
    };
    const rows = new Float32Array(walls.length);
    for (let i = 0; i < rows.length; i++) rows[i] = Math.floor(i / 6) % 4;
    wGeo.setAttribute('aRow', new THREE.InstancedBufferAttribute(rows, 1));
    this.nightMats.push((n) => { neonMat.color.setHex(isPenghu ? 0x00c4b4 : 0xf59e0b).multiplyScalar(0.55 + n * 1.3); });
    this._buildTyreWalls();
    addInst(kGeo, kerbRed, reds);
    addInst(kGeo, kerbWht, whts);
    addInst(sGeo, walkMat, walks);
    addInst(wGeo, wallMat, walls);
    addInst(postGeo, postMat, posts);
    addInst(railGeo, postMat, rails);
    addInst(meshGeo, fenceMat, meshes);
    addInst(nGeo, neonMat, neons);
    addInst(nGeo, redStrip, redStrips);
  }

  // 急彎外側輪胎牆（只放在真正會衝出去的地方）；碰撞模組會用較軟的材質處理
  _buildTyreWalls() {
    const N = this.sampleCount, seg = this.totalLength / N, on = { '-1': new Uint8Array(N), 1: new Uint8Array(N) };
    for (let i = 0; i < N; i++) {
      const c = this.samples[i].curvature;
      if (Math.abs(c) < 0.0105) continue;
      const side = c > 0 ? -1 : 1; // 右彎的外側是左邊
      for (let k = -2; k <= 6; k++) on[side][(i + k + N) % N] = 1;
    }
    const D = new THREE.Object3D(), A = [], cols = [], p = this.pitLane;
    for (const side of [-1, 1]) for (let i = 0; i < N; i++) {
      const smp = this.samples[i];
      if (!on[side][i] || this.isInTunnel(smp.u, 0.01) || (side === 1 && smp.u > p.entryStart - 0.01 && smp.u < p.exitEnd + 0.01)) { on[side][i] = 0; continue; }
      const nx = this.samples[(i + 1) % N], lat = side * (this.halfWidth + 1.36);
      const a = smp.pos.clone().addScaledVector(smp.right, lat), b = nx.pos.clone().addScaledVector(nx.right, lat), n = Math.max(1, Math.round(a.distanceTo(b) / 0.69));
      for (let k = 0; k < n; k++) {
        D.position.lerpVectors(a, b, k / n); D.position.y += 0.02; D.rotation.set(0, k * 1.7, 0); D.scale.setScalar(1); D.updateMatrix();
        A.push(D.matrix.clone()); cols.push(Math.floor((i * seg + k * 0.69) / 2.8) % 2);
      }
    }
    this.tyreOn = on;
    if (!A.length) return;
    const im = instanced(this.group, tyreStackGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, side: THREE.DoubleSide }), A, { receive: true });
    im.userData.sharedGeo = true;
    const red = new THREE.Color(0x9c1d18), wht = new THREE.Color(0xc9c7c0), blk = new THREE.Color(0x1a1a1b);
    cols.forEach((c, i) => im.setColorAt(i, i % 7 === 3 ? blk : (c ? red : wht)));
  }

  // 護牆內側面的位置與材質：碰撞計算用
  barrierFace(u, side, currentLat = 0) {
    const b = this.getLateralBounds(u, currentLat), i = Math.floor((((u % 1) + 1) % 1) * this.sampleCount) % this.sampleCount;
    const tyre = !b.inPitLane && this.tyreOn && this.tyreOn[side][i];
    return { lat: (side > 0 ? b.maxLat : b.minLat) + side * (tyre ? 0.50 : 1.17), material: tyre ? 'tyre_wall' : 'concrete' };
  }

  _buildPitLaneStation() {
    // REAL 3D F1 PIT LANE & ILLUMINATED TIRE-CHANGE STATION ON TAIWAN BLVD RIGHT SIDE!
    const p = this.pitLane;
    const g = new THREE.Group();

    // 1. Pit Lane Asphalt Apron Strip (seamless entry funnel -> parallel pit lane -> exit merge!)
    const uStartApron = p.entryStart - 0.003;
    const uEndApron   = p.exitEnd + 0.003;
    const wallBaseLat = this.halfWidth + 1.95;
    const getOuterLat = (u) => {
      if (u < p.laneStart) {
        const t = Math.max(0, Math.min(1, (u - uStartApron) / (p.laneStart - uStartApron)));
        return wallBaseLat + (p.outerWallLat - wallBaseLat) * t;
      }
      if (u > p.laneEnd) {
        const t = Math.max(0, Math.min(1, (u - p.laneEnd) / (uEndApron - p.laneEnd)));
        return p.outerWallLat + (wallBaseLat - p.outerWallLat) * t;
      }
      return p.outerWallLat;
    };

    const steps = 48;
    const posArr = [], normArr = [], uvArr = [], idxArr = [];
    for (let i = 0; i <= steps; i++) {
      const u = uStartApron + (i / steps) * (uEndApron - uStartApron);
      const f = this.getFrameAtS(u * this.totalLength);
      const outer = getOuterLat(u) + 0.35;
      // Tuck inner edge cleanly under main road outer edge (y=0.028 < main road y=0.030) for zero stepped seam!
      const pIn  = f.pos.clone().addScaledVector(f.right, this.halfWidth + 1.25);
      const pOut = f.pos.clone().addScaledVector(f.right, outer);
      posArr.push(pIn.x, 0.028, pIn.z, pOut.x, 0.028, pOut.z);
      normArr.push(0, 1, 0, 0, 1, 0);
      uvArr.push(0, i / 4, 1, i / 4);
    }
    for (let i = 0; i < steps; i++) {
      const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
      idxArr.push(a, b, c, b, d, c);
    }
    const pitGeo = new THREE.BufferGeometry();
    pitGeo.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    pitGeo.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    pitGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    pitGeo.setIndex(idxArr);
    const pitRoadMat = new THREE.MeshStandardMaterial({ color: 0x4b4c4e, roughness: 0.92, metalness: 0 });
    const pitRoad = new THREE.Mesh(pitGeo, pitRoadMat);
    pitRoad.receiveShadow = true;
    g.add(pitRoad);

    // 2. Continuous Spline-Aligned Pit Concrete Walls (Angled Entry Wall -> Outer Wall -> Angled Exit Wall + Red/White Pit Island!)
    const wallMat = new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0xaeaaa2, roughness: 0.88 });
    const fiaRedMat = new THREE.MeshStandardMaterial({ color: 0xd91c1c, roughness: 0.40, metalness: 0.10 });
    const fiaWhtMat = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.40, metalness: 0.10 });
    const amberLed = new THREE.MeshBasicMaterial({ color: 0xffb800 });

    // Continuous Outer Pit Concrete Wall seamlessly connecting main right barrier across Entry Ramp, Pit Lane & Exit Ramp!
    const outerSegs = 40;
    for (let i = 0; i < outerSegs; i++) {
      const u0 = uStartApron + (i / outerSegs) * (uEndApron - uStartApron);
      const u1 = uStartApron + ((i + 1) / outerSegs) * (uEndApron - uStartApron);
      const f0 = this.getFrameAtS(u0 * this.totalLength);
      const f1 = this.getFrameAtS(u1 * this.totalLength);
      const op0 = f0.pos.clone().addScaledVector(f0.right, getOuterLat(u0));
      const op1 = f1.pos.clone().addScaledVector(f1.right, getOuterLat(u1));
      const oLen = op0.distanceTo(op1) + 0.22;
      const oMid = op0.clone().add(op1).multiplyScalar(0.5);
      const oYaw = Math.atan2(-(op1.x - op0.x), -(op1.z - op0.z));
      const oWall = new THREE.Mesh(new THREE.BoxGeometry(0.52, 1.15, oLen), wallMat);
      oWall.position.set(oMid.x, 0.575, oMid.z);
      oWall.rotation.y = oYaw;
      g.add(oWall);
    }

    // Segmented Spline-Aligned Pit Island Divider (Red/White FIA concrete barrier — follows EVERY circuit cleanly!)
    const islandSegs = 26;
    for (let i = 0; i < islandSegs; i++) {
      const u0 = p.laneStart + (i / islandSegs) * (p.laneEnd - p.laneStart);
      const u1 = p.laneStart + ((i + 1) / islandSegs) * (p.laneEnd - p.laneStart);
      const f0 = this.getFrameAtS(u0 * this.totalLength);
      const f1 = this.getFrameAtS(u1 * this.totalLength);
      const p0 = f0.pos.clone().addScaledVector(f0.right, p.islandLat);
      const p1 = f1.pos.clone().addScaledVector(f1.right, p.islandLat);
      const segLen = p0.distanceTo(p1) + 0.15;
      const mid = p0.clone().add(p1).multiplyScalar(0.5);
      const segYaw = Math.atan2(-(p1.x - p0.x), -(p1.z - p0.z));

      const block = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.76, segLen), wallMat);
      block.position.set(mid.x, 0.38, mid.z);
      block.rotation.y = segYaw;
      g.add(block);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.14, segLen), (i % 2 === 0) ? fiaRedMat : fiaWhtMat);
      cap.position.set(mid.x, 0.80, mid.z);
      cap.rotation.y = segYaw;
      g.add(cap);
    }

    // High-Visibility FIA Amber Nose Attenuator Bollard at the Tip of the Pit Island Divider
    const fTip = this.getFrameAtS(p.laneStart * this.totalLength);
    const tipPos = fTip.pos.clone().addScaledVector(fTip.right, p.islandLat);
    const tipBollard = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 1.05, 12), amberLed);
    tipBollard.position.set(tipPos.x, 0.52, tipPos.z);
    g.add(tipBollard);

    // 3. Single High-Clearance Pit Entry Gantry planted SQUARELY on Pit Island & Outer Pit Wall at u = laneStart + 0.003!
    // Keeps the entire Pit Entry Funnel 100% open (ZERO pillar in the entry road, ZERO pillar in the grass!)
    const fEntry = this.getFrameAtS((p.laneStart + 0.003) * this.totalLength);
    const entryGroup = new THREE.Group();
    const gantryCenterLat = (p.islandLat + p.outerWallLat) * 0.5;
    const gantryHalfSpan  = (p.outerWallLat - p.islandLat) * 0.5;
    const ep = fEntry.pos.clone().addScaledVector(fEntry.right, gantryCenterLat);
    entryGroup.position.set(ep.x, 0, ep.z);
    entryGroup.rotation.y = Math.atan2(-fEntry.tan.x, -fEntry.tan.z);
    const colMat = new THREE.MeshStandardMaterial({ color: 0x3b485e, metalness: 0.82, roughness: 0.25 });
    for (const sx of [-gantryHalfSpan, gantryHalfSpan]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.34, 8.4, 0.34), colMat);
      leg.position.set(sx, 4.2, 0);
      entryGroup.add(leg);
    }
    const entryTex = this._makeSignTexture('PIT IN ↘ 維修換胎站', 'EXPRESS 2.2s TIRE & REPAIR', '#046c4e', '靠右切入維修道');
    const entrySign = new THREE.Mesh(new THREE.PlaneGeometry(gantryHalfSpan * 2.0, 1.9), new THREE.MeshBasicMaterial({ map: entryTex, side: THREE.DoubleSide }));
    entrySign.position.set(0, 7.6, 0);
    entryGroup.add(entrySign);
    this.pitBeaconMat = new THREE.MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.25 });
    const entryGlow = new THREE.Mesh(new THREE.BoxGeometry(gantryHalfSpan * 2.04, 0.24, 0.30), this.pitBeaconMat);
    entryGlow.position.set(0, 8.75, 0);
    entryGroup.add(entryGlow);
    g.add(entryGroup);

    // 4. Illuminated 3D F1 Pit Garage Canopy, Spare Tire Racks & Pulsing Neon Pit Box Target Pad!
    const fBox = this.getFrameAtS(p.boxCenter * this.totalLength);
    const boxCenterPos = fBox.pos.clone().addScaledVector(fBox.right, p.laneCenterLat);
    const boxGroup = new THREE.Group();
    boxGroup.position.set(boxCenterPos.x, 0, boxCenterPos.z);
    boxGroup.rotation.y = Math.atan2(-fBox.tan.x, -fBox.tan.z);

    // Overhead Pit Canopy Roof & Illuminated Light Strip
    const roof = new THREE.Mesh(
      new THREE.BoxGeometry(8.4, 0.45, 36),
      new THREE.MeshStandardMaterial({ color: 0x182234, metalness: 0.72, roughness: 0.25 })
    );
    roof.position.set(0.4, 5.8, 0);
    boxGroup.add(roof);
    const roofLed = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.12, 34), new THREE.MeshBasicMaterial({ color: 0xe6f8ff }));
    roofLed.position.set(0.2, 5.52, 0);
    boxGroup.add(roofLed);
    const roofTrim = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.24, 36.2), new THREE.MeshBasicMaterial({ color: 0xd91c1c }));
    roofTrim.position.set(-3.8, 5.8, 0);
    boxGroup.add(roofTrim);

    // Outer Steel Support Columns + Pit Garage Backdrop Wall + Team Signboard
    for (const cz of [-16, -6, 6, 16]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.38, 5.8, 0.38), colMat);
      col.position.set(3.8, 2.9, cz);
      boxGroup.add(col);
    }
    const pitBackTex = this._makeSignTexture('F1 PIT BOX · 維修換胎區', 'RAPID 2.2s TIRE & REPAIR', '#b80f24', '進格自動閃電換胎修復');
    const pitSign = new THREE.Mesh(new THREE.PlaneGeometry(14, 3.2), new THREE.MeshBasicMaterial({ map: pitBackTex, side: THREE.DoubleSide }));
    pitSign.position.set(3.45, 3.6, 0);
    pitSign.rotation.y = -Math.PI / 2;
    boxGroup.add(pitSign);

    // Stacked Spare F1 Slick Tires along Pit Garage Wall (Red Soft / Yellow Medium / White Hard!)
    const rackTireGeo = new THREE.CylinderGeometry(0.36, 0.36, 0.32, 16);
    const rackTireMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.88 });
    const ringCols = [0xff2424, 0xffd016, 0xf1f5f9];
    for (let s = 0; s < 3; s++) {
      const rMat = new THREE.MeshBasicMaterial({ color: ringCols[s] });
      for (let h = 0; h < 3; h++) {
        const ty = 0.22 + h * 0.34;
        const tz = -11 + s * 2.2;
        const tm = new THREE.Mesh(rackTireGeo, rackTireMat);
        tm.position.set(2.9, ty, tz);
        boxGroup.add(tm);
        const rm = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.03, 6, 16), rMat);
        rm.rotation.x = Math.PI / 2;
        rm.position.set(2.9, ty + 0.165, tz);
        boxGroup.add(rm);
      }
    }

    // Glowing Pulsing Pit Box Target Pad Painted on Asphalt!
    const bc = document.createElement('canvas'); bc.width = 256; bc.height = 512;
    const bg = bc.getContext('2d');
    bg.fillStyle = 'rgba(0, 245, 140, 0.16)'; bg.fillRect(0, 0, 256, 512);
    bg.strokeStyle = '#00ff88'; bg.lineWidth = 14; bg.strokeRect(10, 10, 236, 492);
    bg.strokeStyle = '#00e5ff'; bg.lineWidth = 6; bg.strokeRect(28, 28, 200, 456);
    bg.fillStyle = '#ffffff'; bg.font = '900 44px "Overpass", sans-serif';
    bg.textAlign = 'center'; bg.textBaseline = 'middle';
    bg.fillText('PIT BOX', 128, 210);
    bg.fillStyle = '#00ff88'; bg.font = '900 32px "Noto Sans TC", sans-serif';
    bg.fillText('換胎區', 128, 285);
    const boxTex = new THREE.CanvasTexture(bc); boxTex.colorSpace = THREE.SRGBColorSpace;
    this.pitBoxMat = new THREE.MeshBasicMaterial({ map: boxTex, transparent: true, opacity: 0.92, depthWrite: false });
    const pad = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 16.0), this.pitBoxMat);
    pad.rotation.x = -Math.PI / 2;
    pad.position.set(-0.2, 0.06, 0);
    boxGroup.add(pad);

    // Overhead Pit Box Warm-White Spotlight Illuminating the Car During Service!
    const pitLamp = new THREE.PointLight(0xccf8ff, 42, 32, 1.4);
    pitLamp.position.set(0, 4.8, 0);
    boxGroup.add(pitLamp);
    g.add(boxGroup);

    // 5. Pit Exit Portal Gantry planted squarely on Pit Island & Outer Pit Wall at u = laneEnd - 0.003!
    const fExit = this.getFrameAtS((p.laneEnd - 0.003) * this.totalLength);
    const exitGroup = new THREE.Group();
    const exP = fExit.pos.clone().addScaledVector(fExit.right, gantryCenterLat);
    exitGroup.position.set(exP.x, 0, exP.z);
    exitGroup.rotation.y = Math.atan2(-fExit.tan.x, -fExit.tan.z);
    for (const sx of [-gantryHalfSpan, gantryHalfSpan]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.32, 7.4, 0.32), colMat);
      leg.position.set(sx, 3.7, 0);
      exitGroup.add(leg);
    }
    const exitSignTex = this._makeSignTexture('↖ PIT EXIT', 'MERGE TO MAIN CIRCUIT', '#0b5394', '向左匯入賽道');
    const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(gantryHalfSpan * 2.0, 1.8), new THREE.MeshBasicMaterial({ map: exitSignTex, side: THREE.DoubleSide }));
    exitSign.position.set(0, 6.8, 0);
    exitGroup.add(exitSign);
    const exitGlow = new THREE.Mesh(new THREE.BoxGeometry(gantryHalfSpan * 2.04, 0.14, 0.25), amberLed);
    exitGlow.position.set(0, 5.8, 0);
    exitGroup.add(exitGlow);
    g.add(exitGroup);

    // 6. HIGH-VISIBILITY ANIMATED 3D PIT ENTRY GUIDANCE (lights up dynamically when tire/durability < 38%!)
    const guideGroup = new THREE.Group();
    guideGroup.visible = false;
    this.pitGuideGroup = guideGroup;
    this.pitGuideChevrons = [];

    // Crisp high-contrast glowing neon-emerald double-chevron arrow painted on tarmac funnel!
    const cc = document.createElement('canvas'); cc.width = 256; cc.height = 256;
    const cg = cc.getContext('2d');
    cg.clearRect(0, 0, 256, 256);
    for (const cy of [162, 74]) {
      cg.beginPath();
      cg.moveTo(128, cy - 54);
      cg.lineTo(228, cy + 36);
      cg.lineTo(190, cy + 60);
      cg.lineTo(128, cy + 2);
      cg.lineTo(66, cy + 60);
      cg.lineTo(28, cy + 36);
      cg.closePath();
      cg.lineWidth = 14;
      cg.strokeStyle = 'rgba(3, 24, 14, 0.92)';
      cg.stroke();
      cg.fillStyle = '#00ff88';
      cg.shadowColor = '#00ff88'; cg.shadowBlur = 16;
      cg.fill();
      cg.shadowBlur = 0;
    }
    const chevTex = new THREE.CanvasTexture(cc);
    chevTex.colorSpace = THREE.SRGBColorSpace;
    const chevGeo = new THREE.PlaneGeometry(4.2, 5.0);
    chevGeo.rotateX(-Math.PI / 2);

    // 14 animated chasing arrows starting ~220m before PIT IN, centered in right lane then curving cleanly into Pit Box!
    const arrowCount = 14;
    const uSpanStart = -0.055; // wraps smoothly across u=1.0 -> u=0.0
    const uSpanEnd = p.boxStart - 0.004;
    for (let k = 0; k < arrowCount; k++) {
      const frac = k / (arrowCount - 1);
      const uRaw = uSpanStart + frac * (uSpanEnd - uSpanStart);
      const u = uRaw < 0 ? uRaw + 1.0 : uRaw;
      const f = this.getFrameAtS(u * this.totalLength);
      // Stay cleanly inside right lane until the pit wall opens at entryStart, then peel right into Pit Lane!
      const rightLaneLat = this.halfWidth - 3.8;
      let lat = rightLaneLat;
      let diagBias = 0;
      if (uRaw > p.entryStart - 0.004) {
        const mergeT = Math.min(1, (uRaw - (p.entryStart - 0.004)) / (p.laneStart - p.entryStart + 0.008));
        lat = rightLaneLat + (p.laneCenterLat - rightLaneLat) * mergeT;
        if (mergeT > 0.05 && mergeT < 0.92) diagBias = -0.26;
      }
      const ap = f.pos.clone().addScaledVector(f.right, lat);
      const mat = new THREE.MeshBasicMaterial({
        map: chevTex, color: 0xffffff, transparent: true, opacity: 0.96,
        depthWrite: false, side: THREE.DoubleSide,
      });
      const m = new THREE.Mesh(chevGeo, mat);
      m.position.set(ap.x, 0.09, ap.z);
      m.rotation.y = Math.atan2(-f.tan.x, -f.tan.z) + diagBias;
      guideGroup.add(m);
      this.pitGuideChevrons.push({ mat, idx: k });
    }

    g.add(guideGroup);

    this.group.add(g);
  }

  setPitGuidance(active) {
    this.pitGuideActive = !!active;
    if (this.pitGuideGroup) this.pitGuideGroup.visible = this.pitGuideActive;
    if (this.pitBeaconMat && !this.pitGuideActive) this.pitBeaconMat.opacity = 0.22;
  }

  _buildBrakingBoardsAndChevrons() {
    // Authentic FIA 150m / 100m / 50m Braking Distance Boards + Flush Wall-Parallel Curving Corner Chevrons!
    // ZERO road intrusion across ALL 8 circuits (open roads, tunnels, galleries, pit lanes & 9-bends switchbacks!)
    const makeDistTex = (num) => {
      const c = document.createElement('canvas'); c.width = 256; c.height = 160;
      const g = c.getContext('2d');
      g.fillStyle = '#f8fafc'; g.fillRect(0, 0, 256, 160);
      g.fillStyle = '#e10600'; g.fillRect(0, 0, 256, 28);
      g.strokeStyle = '#0f172a'; g.lineWidth = 6; g.strokeRect(3, 3, 250, 154);
      g.fillStyle = '#0f172a'; g.font = '900 94px "Overpass", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(num), 128, 98);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const distMats = {
      150: new THREE.MeshBasicMaterial({ map: makeDistTex(150) }),
      100: new THREE.MeshBasicMaterial({ map: makeDistTex(100) }),
      50:  new THREE.MeshBasicMaterial({ map: makeDistTex(50),  side: THREE.DoubleSide }),
    };

    const makeChevTex = (dir) => {
      const c = document.createElement('canvas'); c.width = 512; c.height = 128;
      const g = c.getContext('2d');
      g.fillStyle = '#101622'; g.fillRect(0, 0, 512, 128);
      // Crisp top/bottom high-vis yellow safety border
      g.fillStyle = '#ffbe0b';
      g.fillRect(0, 0, 512, 8);
      g.fillRect(0, 120, 512, 8);
      for (let x = 22; x < 486; x += 82) {
        g.beginPath();
        if (dir === 'R') {
          g.moveTo(x, 18); g.lineTo(x + 36, 18); g.lineTo(x + 62, 64);
          g.lineTo(x + 36, 110); g.lineTo(x, 110); g.lineTo(x + 26, 64);
        } else {
          g.moveTo(x + 62, 18); g.lineTo(x + 26, 18); g.lineTo(x, 64);
          g.lineTo(x + 26, 110); g.lineTo(x + 62, 110); g.lineTo(x + 36, 64);
        }
        g.closePath(); g.fill();
      }
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const chevR = new THREE.MeshBasicMaterial({ map: makeChevTex('R') });
    const chevL = new THREE.MeshBasicMaterial({ map: makeChevTex('L') });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const bGeo = new THREE.PlaneGeometry(1.9, 1.2);
    const bPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.35, 6);
    const cGeo = new THREE.PlaneGeometry(6.4, 1.6);

    // Helper: ensure a candidate world point never intrudes near ANY non-adjacent track segment (e.g. tight 9-bends switchbacks!)
    const isClearOfOtherTrack = (pt, selfU) => {
      const N = this.sampleCount;
      const selfIdx = Math.floor((((selfU % 1) + 1) % 1) * N);
      for (let i = 0; i < N; i += 4) {
        let di = Math.abs(i - selfIdx);
        di = Math.min(di, N - di);
        if (di < 26) continue;
        const sp = this.samples[i].pos;
        const dx = pt.x - sp.x, dy = pt.y - sp.y, dz = pt.z - sp.z;
        if (dx * dx + dz * dz < 13.5 * 13.5 && Math.abs(dy) < 6.0) return false;
      }
      return true;
    };

    const inPitOpening = (u, side) =>
      side === 1 && u >= this.pitLane.entryStart - 0.012 && u <= this.pitLane.exitEnd + 0.012;

    const inCorner = (u) => this.corners.some((c) => u > c.entry - 0.001 && u < c.exit + 6 / this.totalLength);
    const chevBack = new THREE.MeshStandardMaterial({ color: 0x3d444b, metalness: 0.4, roughness: 0.6 });
    const inst = { R: [], L: [], B: [] };
    for (const corner of this.corners) {
      const entryS = corner.entry * this.totalLength, exitS = corner.exit * this.totalLength;
      const outerSide = corner.dir === 'R' ? -1 : 1; // Outer wall approaching corner

      // 1. FIA 150m / 100m / 50m Braking Distance Boards — placed STRICTLY OUTSIDE the ±10.95m barrier & catch-fence!
      for (const dist of [150, 100, 50]) {
        const f = this.getFrameAtS(entryS - dist);
        if (inCorner(f.u)) continue; // 還在上一個彎裡就不放，免得以為是在講這個彎
        // Never jut perpendicular boards into tunnels/galleries or across the right-side Pit Lane opening!
        if (this.isInTunnel(f.u, 0.009) || inPitOpening(f.u, outerSide)) continue;
        // Center at ±12.45m with 1.9m width -> inner edge at ±11.50m (> 0.55m outside the ±10.95m barrier wall!)
        const p = f.pos.clone().addScaledVector(f.right, outerSide * (this.halfWidth + 3.45));
        if (!isClearOfOtherTrack(p, f.u)) continue;

        const boardGrp = new THREE.Group();
        boardGrp.position.set(p.x, f.pos.y, p.z);
        boardGrp.rotation.y = Math.atan2(-f.tan.x, -f.tan.z);
        const post = new THREE.Mesh(bPostGeo, postMat);
        post.position.y = 1.15;
        boardGrp.add(post);
        const board = new THREE.Mesh(bGeo, distMats[dist]);
        board.position.y = 2.05;
        const back = new THREE.Mesh(bGeo, postMat); back.position.set(0, 2.05, -0.02); back.rotation.y = Math.PI; // 背面素面，逆向時不會看到反字
        boardGrp.add(board, back);
        this.group.add(boardGrp);
      }

      // 2. 箭頭牌：沿整個彎的外側護欄，從入彎排到出彎前
      const span = Math.max(24, exitS - entryS - 6), panels = Math.max(3, Math.min(10, Math.round(span / 11)));
      for (let k = 0; k < panels; k++) {
        const fa = this.getFrameAtS(entryS + 2 + (span * k) / panels);
        if (inPitOpening(fa.u, outerSide)) continue;
        const inTun = this.isInTunnel(fa.u, 0.006);
        // Inside tunnels/galleries: flush right along the outer concrete barrier face (±10.86m, clear of cars & gallery pillars!)
        // Open track: cleanly behind the ±10.95m concrete wall & catch-fence (±11.36m)!
        const latOffset = inTun ? (this.halfWidth + 1.86) : (this.halfWidth + 2.36);
        const pa = fa.pos.clone().addScaledVector(fa.right, outerSide * latOffset);
        if (!inTun && !isClearOfOtherTrack(pa, fa.u)) continue;

        const chev = new THREE.Mesh(cGeo, corner.dir === 'R' ? chevR : chevL);
        chev.position.set(pa.x, fa.pos.y + (inTun ? 1.95 : 2.05), pa.z);
        chev.rotation.order = 'YXZ';
        const yaw = Math.atan2(-fa.tan.x, -fa.tan.z);
        // Align panel TANGENT to outer wall so front face points inward toward the road & arrows flow forward into the turn!
        chev.rotation.y = yaw + (outerSide === -1 ? Math.PI / 2 : -Math.PI / 2);
        chev.rotation.z = outerSide === -1 ? (fa.pitch || 0) : -(fa.pitch || 0);
        const chevB = new THREE.Mesh(cGeo, chevBack); chevB.position.copy(chev.position).addScaledVector(fa.right, outerSide * 0.03); chevB.rotation.copy(chev.rotation); chevB.rotation.y += Math.PI; chevB.rotation.z = -chev.rotation.z; // 背面素面：從隔壁路段看過來不會看到反向箭頭
        chev.updateMatrix(); chevB.updateMatrix(); (corner.dir === 'R' ? inst.R : inst.L).push(chev.matrix.clone()); inst.B.push(chevB.matrix.clone());
      }
    }
    for (const [k, mat] of [['R', chevR], ['L', chevL], ['B', chevBack]]) if (inst[k].length) { // 全部箭頭牌只用三次繪製
      const im = new THREE.InstancedMesh(cGeo, mat, inst[k].length); inst[k].forEach((m, i) => im.setMatrixAt(i, m)); im.computeBoundingSphere(); this.group.add(im);
    }
  }

  _buildSummerGreenPark() {
    const g = new THREE.Group();
    const lawnMat = groundMaterial('lawn');
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.55 });
    const fntMat  = new THREE.MeshStandardMaterial({ color: 0x18b8d8, emissive: 0x0ea5e9, emissiveIntensity: 0.85, roughness: 0.1 });

    const ewLawn = new THREE.Mesh(new THREE.BoxGeometry(265, 0.25, 62), lawnMat);
    ewLawn.position.set(112, 0.08, 28); g.add(ewLawn);
    const nsLawn = new THREE.Mesh(new THREE.BoxGeometry(52, 0.25, 220), lawnMat);
    nsLawn.position.set(195, 0.08, -22); g.add(nsLawn);
    const ewPath = new THREE.Mesh(new THREE.BoxGeometry(250, 0.30, 12), pathMat);
    ewPath.position.set(112, 0.12, 28); g.add(ewPath);
    const pool = new THREE.Mesh(new THREE.CylinderGeometry(12, 12, 0.35, 28), fntMat);
    pool.position.set(95, 0.16, 28); g.add(pool);
    this.group.add(g);
  }

  _buildAutumnRedValley() {
    const g = new THREE.Group();
    g.position.set(-348, 0, -152);

    const lawn = new THREE.Mesh(
      new THREE.BoxGeometry(132, 0.35, 118),
      groundMaterial('lawn')
    );
    lawn.position.y = 0.08; g.add(lawn);

    const lake = new THREE.Mesh(
      new THREE.CylinderGeometry(42, 38, 0.35, 32),
      new THREE.MeshStandardMaterial({ color: 0x0c6e91, emissive: 0x0d7499, emissiveIntensity: 0.72, roughness: 0.08, metalness: 0.65 })
    );
    lake.scale.set(1.22, 1, 0.92); lake.position.y = 0.20; g.add(lake);

    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb54420, emissive: 0x7c2d12, emissiveIntensity: 0.45, roughness: 0.5 });
    const bridge1 = new THREE.Mesh(new THREE.BoxGeometry(82, 0.65, 5.5), woodMat);
    bridge1.position.set(0, 0.72, 6); bridge1.rotation.y = 0.28; g.add(bridge1);
    const bridge2 = new THREE.Mesh(new THREE.BoxGeometry(64, 0.65, 5.0), woodMat);
    bridge2.position.set(-8, 0.72, -14); bridge2.rotation.y = -0.35; g.add(bridge2);

    const ring = new THREE.Mesh(new THREE.TorusGeometry(45, 0.55, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffa030 }));
    ring.rotation.x = Math.PI / 2; ring.scale.set(1.22, 0.92, 1); ring.position.y = 0.55; g.add(ring);

    const pav = new THREE.Mesh(
      new THREE.BoxGeometry(20, 6.5, 12),
      new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffa63b, emissiveIntensity: 1.0, roughness: 0.25 })
    );
    pav.position.set(22, 3.6, -24); g.add(pav);

    const signTex = this._makeSignTexture('秋紅谷生態公園', 'MAPLE GARDEN · TAICHUNG', '#9c2d19', '臺中七期地標');
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(24, 6), new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide }));
    sign.position.set(-48, 5.2, 0); sign.rotation.y = -Math.PI / 2; g.add(sign);
    this.group.add(g);
  }

  _buildTaichungMallsAndCouncil() {
    // 1. 新光三越台中中港店
    const skm = new THREE.Group();
    skm.position.set(-115, 0, -322);
    const skmBody = facadeBox(74, 58, 46, 0.62);
    skmBody.position.y = 29; skm.add(skmBody);
    const skmWin = new THREE.Mesh(
      new THREE.BoxGeometry(74.8, 12, 46.8),
      new THREE.MeshStandardMaterial({ color: 0xffe4b5, emissive: 0xffca7a, emissiveIntensity: 1.1 })
    );
    skmWin.position.y = 7; skm.add(skmWin);
    const skmTex = this._makeSignTexture('新光三越 台中中港店', 'SHIN KONG MITSUKOSHI', '#b80f24', '臺灣大道三段 301 號');
    const skmSign = new THREE.Mesh(new THREE.PlaneGeometry(54, 13.5), new THREE.MeshBasicMaterial({ map: skmTex }));
    skmSign.position.set(0, 44, 23.4); skm.add(skmSign);
    this.group.add(skm);

    // 2. Top City 台中大遠百
    const mega = new THREE.Group();
    mega.position.set(12, 0, -322);
    const megaBody = facadeBox(82, 62, 46, 1.9);
    megaBody.position.y = 31; mega.add(megaBody);
    const megaGlow = new THREE.Mesh(new THREE.BoxGeometry(83, 2.0, 47), new THREE.MeshBasicMaterial({ color: 0x38e8ff }));
    megaGlow.position.y = 61; mega.add(megaGlow);
    const megaTex = this._makeSignTexture('Top City 台中大遠百', 'MEGA CITY FAR EASTERN', '#0b4b9c', '臺灣大道三段 251 號');
    const megaSign = new THREE.Mesh(new THREE.PlaneGeometry(56, 14), new THREE.MeshBasicMaterial({ map: megaTex }));
    megaSign.position.set(0, 46, 23.4); mega.add(megaSign);
    this.group.add(mega);

    // 3. 臺中市議會
    const council = new THREE.Group();
    council.position.set(295, 0, 122);
    const cBase = new THREE.Mesh(
      new THREE.CylinderGeometry(36, 40, 22, 24, 1, false, 0, Math.PI * 1.35),
      new THREE.MeshStandardMaterial({ color: 0xcbd5e1, emissive: 0x334155, emissiveIntensity: 0.28, roughness: 0.30 })
    );
    cBase.position.y = 11; cBase.rotation.y = -0.5; council.add(cBase);
    const cGlass = new THREE.Mesh(
      new THREE.CylinderGeometry(33, 33, 18, 24),
      new THREE.MeshStandardMaterial({ color: 0x3b8ac9, emissive: 0x2065a6, emissiveIntensity: 0.30, roughness: 0.12, metalness: 0.5 })
    );
    cGlass.position.y = 11; council.add(cGlass);
    const cTex = this._makeSignTexture('臺中市議會', 'TAICHUNG CITY COUNCIL', '#1e3a5f', '市政北二路 · 惠中路');
    const cSign = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshBasicMaterial({ map: cTex, side: THREE.DoubleSide }));
    cSign.position.set(0, 26, 36); council.add(cSign);
    this.group.add(council);
  }

  _buildTaichungMRTGreenLine() {
    const g = new THREE.Group();
    const concrete = new THREE.MeshStandardMaterial({ color: 0x7d8798, roughness: 0.52, metalness: 0.12 });
    const greenBar = new THREE.MeshBasicMaterial({ color: 0x00e064 });

    const deck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 2.4, 760), concrete);
    deck.position.set(464, 12.2, -10); g.add(deck);
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(11.0, 0.65, 760), greenBar);
    stripe.position.set(464, 13.6, -10); g.add(stripe);

    for (let z = -340; z <= 320; z += 42) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(3.2, 12.0, 3.2), concrete);
      p.position.set(464, 6.0, z); g.add(p);
    }

    const stRoof = new THREE.Mesh(
      new THREE.BoxGeometry(22, 6.5, 68),
      new THREE.MeshStandardMaterial({ color: 0xdbeafe, emissive: 0x1d4ed8, emissiveIntensity: 0.4, roughness: 0.22, metalness: 0.35 })
    );
    stRoof.position.set(464, 17.5, -210); g.add(stRoof);
    const stTex = this._makeSignTexture('台中捷運 市政府站', 'TAICHUNG MRT · CITY HALL', '#008f4c', '綠線 GREEN LINE');
    const stSign = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.5), new THREE.MeshBasicMaterial({ map: stTex, side: THREE.DoubleSide }));
    stSign.position.set(452, 18.5, -210); stSign.rotation.y = -Math.PI / 2; g.add(stSign);

    const train = new THREE.Group();
    const tBody = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.6, 44),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x94a3b8, emissiveIntensity: 0.35, roughness: 0.18 })
    );
    const tGreen = new THREE.Mesh(new THREE.BoxGeometry(3.35, 1.0, 44.2), greenBar);
    tGreen.position.y = -0.8;
    const tWin = new THREE.Mesh(new THREE.BoxGeometry(3.3, 1.3, 40), new THREE.MeshBasicMaterial({ color: 0xfff3c4 }));
    tWin.position.y = 0.55;
    train.add(tBody, tGreen, tWin);
    train.position.set(464, 15.2, 0);
    g.add(train);
    this.mrtTrain = train;
    this.group.add(g);
  }

  _buildTaichung7thSkylineAndTrees(customKeepClear = null) {
    const bldgMat = facadeMaterial();
    const penthouseMat = new THREE.MeshStandardMaterial({ color: 0x77746d, roughness: 0.85 });
    const goldCrown = new THREE.MeshBasicMaterial({ color: 0xffc27a });
    const cyanCrown = new THREE.MeshBasicMaterial({ color: 0x9fd6ff });
    this.nightMats.push((n) => { for (const [m, h] of [[goldCrown, 0xffc27a], [cyanCrown, 0x9fd6ff]]) m.color.setHex(h).multiplyScalar(0.25 + n * 1.0); });

    const boxGeo = new THREE.BoxGeometry(1, 1, 1);
    const bWarm = [], bCool = [], pent = [], cGold = [], cCyan = [];
    const dummy = new THREE.Object3D();

    let seed = this.circuitId === 'taipei101' ? 9901 : 7707;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };

    const keepClear = customKeepClear || [
      { x: -158, z:   28, r: 90 },
      { x:  225, z: -155, r: 95 },
      { x: -348, z: -152, r: 92 },
      { x: -115, z: -322, r: 65 },
      { x:   12, z: -322, r: 68 },
      { x:   95, z:   28, r: 105 },
      { x:  295, z:  122, r: 68 },
    ];

    const isClear = (x, z, rad, road = 32) => {
      if (this.circuitId === 'taichung' && x > 442 && x < 490) return false;
      if (this.circuitId === 'kaohsiung_bay' && (z < -215 || z > 185)) return false;
      for (const k of keepClear) if (Math.hypot(x - k.x, z - k.z) < k.r + rad) return false;
      for (let i = 0; i < this.sampleCount; i += 4) {
        const p = this.samples[i].pos;
        if (Math.hypot(x - p.x, z - p.z) < (road < 32 ? road + rad * 0.72 : rad + road)) return false;
      }
      return true;
    };

    for (let att = 0; att < 380 && (bWarm.length + bCool.length) < 120; att++) {
      const x = -650 + rand() * 1280;
      const z = -530 + rand() * 1000;
      const w = 18 + rand() * 26;
      const d = 18 + rand() * 26;
      if (!isClear(x, z, Math.max(w, d) * 0.65)) continue;
      const h = 42 + Math.pow(rand(), 1.15) * 128;

      dummy.position.set(x, h * 0.5, z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(w, h, d);
      dummy.updateMatrix();
      if (att % 2 === 0) bWarm.push(dummy.matrix.clone());
      else bCool.push(dummy.matrix.clone());

      // Stepped architectural mechanical penthouse & rooftop crown (eliminates flat toy boxes!)
      const ph = 5 + rand() * 8;
      dummy.position.set(x, h + ph * 0.5, z);
      dummy.scale.set(w * 0.68, ph, d * 0.68);
      dummy.updateMatrix();
      pent.push(dummy.matrix.clone());

      // 樓頂燈帶只留給少數高樓，線條收細
      if (h > 95 && att % 3 === 0) {
        dummy.position.set(x, h + 0.25, z);
        dummy.scale.set(w + 0.25, 0.45, d + 0.25);
        dummy.updateMatrix();
        (att % 2 === 0 ? cGold : cCyan).push(dummy.matrix.clone());
      }
    }

    const addInst = (geo, mat, list) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
    };
    addInst(boxGeo, bldgMat, bWarm);
    addInst(boxGeo, bldgMat, bCool);
    addShophouses(this, isClear);
    addInst(boxGeo, penthouseMat, pent);
    addInst(boxGeo, goldCrown, cGold);
    addInst(boxGeo, cyanCrown, cCyan);
    this._buildBoulevardTreesOnly();
  }

  // 行道樹、坡地森林與草叢
  _buildBoulevardTreesOnly() {
    const r = rng(4321), id = this.circuitId, urban = id === 'taichung' || id === 'taipei101' || id === 'kaohsiung_bay';
    const palmy = id === 'kaohsiung_bay' || id === 'taitung_coast' || id === 'penghu_bridge';
    const mountain = id === 'beiyi_coast' || id === 'yilan_9bends' || id === 'taroko_cliff';
    const N = this.sampleCount, spots = [], planters = [], D = new THREE.Object3D();
    const seaSide = (u) => ((mountain || id === 'kaohsiung_bay') && u < 0.24);           // 保留海景
    const span = (u) => id === 'penghu_bridge' && ((u > 0.23 && u < 0.44) || (u > 0.76 && u < 0.94));
    const pit = (u, side) => side === 1 && u >= this.pitLane.entryStart - 0.006 && u <= this.pitLane.exitEnd + 0.006;
    const skipU = (u, side) => pit(u, side) || (side === -1 && seaSide(u)) || span(u) || this.isInTunnel(u, 0.012) || (id === 'taitung_coast' && u < 0.24);
    const pick = () => (palmy ? (r() < 0.72 ? 'palm' : 'broad') : (mountain && r() < 0.5 ? 'cedar' : 'broad'));

    for (let i = 10; i < N; i += 10) for (const side of [-1, 1]) {
      const smp = this.samples[i];
      if (skipU(smp.u, side)) continue;
      const p = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 5.9));
      if (id === 'taichung' && Math.hypot(p.x + 158, p.z - 28) < 62) continue;
      const kind = urban || palmy ? (palmy ? pick() : 'broad') : pick();
      spots.push({ x: p.x, y: smp.pos.y, z: p.z, s: (kind === 'cedar' ? 0.95 : 1.12) + r() * 0.42, ry: r() * 6.28, kind, v: Math.floor(r() * 3) });
      if (urban) { D.position.set(p.x, smp.pos.y + 0.12, p.z); D.rotation.set(0, Math.atan2(smp.tan.x, smp.tan.z), 0); D.updateMatrix(); planters.push(D.matrix.clone()); }
    }
    instanced(this.group, new THREE.BoxGeometry(1.9, 0.26, 1.9), new THREE.MeshStandardMaterial({ map: concreteTex(), color: 0x8f8b84, roughness: 0.9 }), planters, { receive: true });

    // 離賽道任一段都要保持距離，並避開地標
    const far = (x, z, m) => {
      for (let i = 0; i < N; i += 5) { const q = this.samples[i].pos; if (Math.abs(x - q.x) < m && Math.abs(z - q.z) < m && Math.hypot(x - q.x, z - q.z) < m) return false; }
      return true;
    };
    const lmR = { keelung: 0, bends: 30, pinglin: 0, tree: 22, bridge: 40 };
    const landmarkFree = (x, z) => this.landmarks.every((l) => Math.hypot(x - l.x, z - l.z) > (lmR[l.id] ?? 58));
    const hw = this.halfWidth, slopeY = (smp, d) => { // 山道路堤的坡面高度
      if (!this.hasElevation || id === 'penghu_bridge') return -0.2;
      const w = 7.5 + smp.pos.y * 0.22, t = (d - hw - 4.2) / w;
      return t <= 0 ? smp.pos.y - 0.1 : (t < 1 ? smp.pos.y + (-1.5 - smp.pos.y) * t : -0.25);
    };
    if (!urban) {
      const want = mountain ? 620 : 170, grass = [];
      for (let k = 0; k < want * 5 && spots.length < want + 150; k++) {
        const smp = this.samples[Math.floor(r() * N)], side = r() < 0.5 ? -1 : 1;
        if (skipU(smp.u, side) || (side === -1 && smp.u < 0.25 && mountain)) continue;
        const d = hw + 9 + Math.pow(r(), 1.5) * (mountain ? 62 : 90), x = smp.pos.x + smp.right.x * d * side, z = smp.pos.z + smp.right.z * d * side;
        if ((mountain && z < -276) || (id === 'taitung_coast' && (z > 242 || (z > -515 && z < 245 && r() < 0.86)))) continue;
        if (id === 'penghu_bridge' && Math.min(((x - 40) / 470) ** 2 + ((z + 318) / 112) ** 2, ((x - 20) / 465) ** 2 + ((z - 318) / 122) ** 2) > 1) continue;
        if (!far(x, z, Math.min(d - 1.5, hw + 8.5)) || !landmarkFree(x, z)) continue;
        const kind = pick();
        spots.push({ x, y: slopeY(smp, d) - 0.1, z, s: 0.95 + r() * 0.75, sy: 0.9 + r() * 0.25, ry: r() * 6.28, kind, v: Math.floor(r() * 3) });
      }
      for (let k = 0; k < 9000 && grass.length < 3400; k++) {
        const smp = this.samples[Math.floor(r() * N)], side = r() < 0.5 ? -1 : 1;
        if (pit(smp.u, side) || span(smp.u) || this.isInTunnel(smp.u, 0.006)) continue;
        const d = hw + 5.7 + Math.pow(r(), 1.8) * 13, x = smp.pos.x + smp.right.x * d * side, z = smp.pos.z + smp.right.z * d * side;
        if (mountain && z < -280) continue;
        if (!far(x, z, Math.min(d - 0.8, hw + 5.2))) continue;
        grass.push({ x, y: slopeY(smp, d) - 0.05, z, s: 0.7 + r() * 0.8, h: 0.6 + r() * 0.8, ry: r() * 6.28 });
      }
      plantGrass(this.group, grass);
    }
    plant(this.group, spots);
  }

  _buildOverheadLightsAndTaiwanSigns(customGantries = null, noPolesOnStraight = false) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x6d7176, metalness: 0.55, roughness: 0.48 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });

    this.nightMats.push((n) => { lampMat.color.setHex(0xffe2b8).multiplyScalar(0.55 + n * 3.4); });

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 9.6, 8);
    const armGeo  = new THREE.BoxGeometry(4.4, 0.22, 0.22);
    const lampGeo = new THREE.BoxGeometry(2.2, 0.24, 0.65);
    const poles = [], arms = [], lamps = [];
    const dummy = new THREE.Object3D();

    for (let i = 14; i < this.sampleCount; i += 14) {
      const smp = this.samples[i];
      const yaw = Math.atan2(smp.tan.x, smp.tan.z);
      for (const side of [-1, 1]) {
        if (side === 1 && smp.u >= this.pitLane.entryStart - 0.006 && smp.u <= this.pitLane.exitEnd + 0.006) continue;
        // Keep Chishang Brown Blvd authentically free of power/light poles + keep ALL spline tunnels clean!
        if (noPolesOnStraight && smp.u < 0.22) continue;
        if (this.isInTunnel(smp.u, 0.012)) continue;
        const p = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 3.8));
        const ly = smp.pos.y;
        dummy.position.set(p.x, ly + 4.8, p.z);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.push(dummy.matrix.clone());

        const pa = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 1.8));
        dummy.position.set(pa.x, ly + 9.4, pa.z);
        dummy.updateMatrix();
        arms.push(dummy.matrix.clone());

        dummy.position.set(pa.x, ly + 9.18, pa.z);
        dummy.updateMatrix();
        lamps.push(dummy.matrix.clone());

      }
    }
    const addInst = (geo, mat, list) => {
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
    };
    addInst(poleGeo, poleMat, poles);
    addInst(armGeo, poleMat, arms);
    addInst(lampGeo, lampMat, lamps);
    // 光池改由路面材質直接計算照度，平面貼片在坡道上會切出硬邊

    // Authentic Taiwanese Steel-Truss Overhead Highway Gantry Signs with White Lane Arrows!
    const roadGantries = customGantries || [
      { u: 0.165, zh: '臺灣大道三段 · DRS 1', en: 'TAIWAN BLVD SEC. 3  ·  CITY HALL', bg: '#0a6e3d' },
      { u: 0.25, zh: '文心路二段 · 台中捷運綠線', en: 'WENXIN RD SEC. 2  ·  MRT GREEN LINE', bg: '#0a6e3d' },
      { u: 0.43, zh: '市政路 60米林蔭道 · DRS 2', en: 'SHIZHENG RD  ·  NATIONAL THEATER', bg: '#0a6e3d' },
      { u: 0.60, zh: '惠來路二段 · 臺中國家歌劇院', en: 'NATIONAL TAICHUNG THEATER', bg: '#0b5394' },
      { u: 0.85, zh: '朝富路 · 秋紅谷生態公園', en: 'CHAOFU RD  ·  MAPLE GARDEN', bg: '#0a6e3d' },
    ];
    for (const rg of roadGantries) {
      const f = this.getFrameAtS(rg.u * this.totalLength);
      const yaw = Math.atan2(-f.tan.x, -f.tan.z);
      const arch = new THREE.Group();
      arch.position.set(f.pos.x, f.pos.y, f.pos.z);
      arch.rotation.y = yaw;

      for (const sgn of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 10.6, 8), poleMat);
        leg.position.set(sgn * (this.halfWidth + 2.8), 5.3, 0);
        arch.add(leg);
      }
      // Twin steel truss overhead beams (high clearance so signs never obstruct driver sightline!)
      for (const by of [9.4, 10.2]) {
        const beam = new THREE.Mesh(new THREE.BoxGeometry(this.roadWidth + 6.0, 0.24, 0.24), poleMat);
        beam.position.y = by; arch.add(beam);
      }
      const sTex = this._makeSignTexture(rg.zh, rg.en, rg.bg, 'TAIWAN GRAND PRIX', true);
      const board = new THREE.Mesh(new THREE.PlaneGeometry(13.0, 3.0), new THREE.MeshBasicMaterial({ map: sTex, side: THREE.DoubleSide }));
      board.position.set(0, 9.4, 0.22);
      arch.add(board);
      this.group.add(arch);
    }
  }

  _loadBlenderLandmarks() {
    const gen = this._buildGen;
    this.loader.load('./models/landmark_start_gantry.glb', (gltf) => {
      if (gen !== this._buildGen) return;
      const model = gltf.scene.clone(true);
      const f = this.getFrameAtS(0);
      model.position.set(f.pos.x, 0, f.pos.z);
      model.rotation.y = Math.atan2(-f.tan.x, -f.tan.z);
      model.scale.setScalar(1.12);

      this.startLightMats = [null, null, null, null, null];
      model.traverse((obj) => {
        if (obj.isMesh && obj.name) {
          const m = obj.name.match(/SM_StartLight_(\d)/);
          if (m) {
            const idx = parseInt(m[1], 10) - 1;
            obj.material = obj.material.clone();
            obj.material.userData.signal = true;
            this.startLightMats[idx] = obj.material;
          }
        }
      });
      this.setStartLights(0, false);
      this._dressGantry(model);
      this.group.add(model);
      this.setAtmosphere(this.currentAtmos);
    });

    if (this.circuitId !== 'taichung') return;

    this.loader.load('./models/landmark_taichung_opera.glb', (gltf) => {
      if (gen !== this._buildGen) return;
      const opera = gltf.scene;
      opera.position.set(-132, 0, 28);
      opera.rotation.y = Math.PI / 2;
      opera.scale.setScalar(1.75);
      this.group.add(opera);
      this.setAtmosphere(this.currentAtmos);

      const opLight = new THREE.PointLight(0xffebd2, 95, 190, 1.1);
      opLight.position.set(-68, 34, 28);
      this.group.add(opLight);
    });

    this.loader.load('./models/landmark_taichung_cityhall.glb', (gltf) => {
      if (gen !== this._buildGen) return;
      const hall = gltf.scene;
      hall.position.set(225, 0, -162);
      hall.rotation.y = Math.PI;
      hall.scale.setScalar(1.35);
      this.group.add(hall);
      this.setAtmosphere(this.currentAtmos);
    });

    this.loader.load('./models/landmark_taichung_brt.glb', (gltf) => {
      if (gen !== this._buildGen) return;
      const brt1 = gltf.scene;
      brt1.position.set(-55, 0, -276);
      brt1.scale.setScalar(1.15);
      this.group.add(brt1);

      const brt2 = brt1.clone(true);
      brt2.position.set(215, 0, -276);
      this.group.add(brt2);
      this.setAtmosphere(this.currentAtmos);
    });
  }

  // 起跑門架：原本的紅底青邊改成公路路牌，維修站玻璃改成室內暖光
  _dressGantry(model) {
    let banner = null;
    model.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.userData.signal) return; const m = o.material, n = m.name;
      if (/Banner/.test(n)) { banner = o; m.color.set(0x00694a); m.emissive.set(0x00694a); m.emissiveIntensity = 0.25; }
      else if (/CyanTrim/.test(n)) { m.color.set(0xf4f5ef); m.emissive.set(0xf4f5ef); m.emissiveIntensity = 0.22; }
      else if (/Glass/i.test(n)) { m.color.set(0x2b3438); if (m.emissive) { m.emissive.set(0xffd9a0); m.emissiveIntensity = 0.2; } m.userData.emi0 = 0.2; }
    });
    if (!banner) return;
    model.updateWorldMatrix(true, true); const b = new THREE.Box3().setFromObject(banner).applyMatrix4(model.matrixWorld.clone().invert()), c = b.getCenter(new THREE.Vector3()), w = b.max.x - b.min.x, h = b.max.y - b.min.y;
    const cv = document.createElement('canvas'); cv.width = 2048; cv.height = Math.max(96, Math.round(2048 * h / w)); const g = cv.getContext('2d'), H = cv.height; g.fillStyle = '#00694a'; g.fillRect(0, 0, 2048, H); g.strokeStyle = '#f4f5ef'; g.lineWidth = H * 0.05; g.strokeRect(H * 0.09, H * 0.09, 2048 - H * 0.18, H * 0.82);
    g.fillStyle = '#f4f5ef'; g.textBaseline = 'middle'; g.textAlign = 'center'; g.font = `900 ${H * 0.52}px "Noto Sans TC", "Microsoft JhengHei", sans-serif`; g.fillText('起點', 1024, H * 0.53); g.font = `800 ${H * 0.44}px Overpass, Arial, sans-serif`; g.fillText('TAICHUNG GP', 470, H * 0.55); g.fillText('START / FINISH', 1580, H * 0.55);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; const m = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: 0.42, roughness: 0.6 });
    for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); p.position.set(c.x, c.y, s > 0 ? b.max.z + 0.03 : b.min.z - 0.03); if (s < 0) p.rotation.y = Math.PI; model.add(p); }
  }

  update(dt) {
    this.animTime += dt;
    U.uTime.value = this.animTime;
    if (this.mrtTrain) {
      this.mrtPhase += dt * 0.22;
      this.mrtTrain.position.z = Math.sin(this.mrtPhase) * 285 - 10;
    }
    if (this.pitBoxMat) {
      this.pitPulse += dt * 3.8;
      this.pitBoxMat.opacity = 0.65 + Math.sin(this.pitPulse) * 0.30;
    }
    if (this.pitGuideActive && this.pitGuideChevrons.length) {
      // Dramatic chasing neon-green wave sweeping smoothly forward into the Pit Box!
      const waveHead = (this.animTime * 9.5) % this.pitGuideChevrons.length;
      for (const ch of this.pitGuideChevrons) {
        let d = Math.abs(ch.idx - waveHead);
        d = Math.min(d, this.pitGuideChevrons.length - d);
        const boost = Math.max(0, 1 - d / 2.8);
        ch.mat.opacity = 0.44 + boost * 0.56;
      }
      if (this.pitBeaconMat) {
        this.pitBeaconMat.opacity = 0.58 + Math.sin(this.animTime * 11.0) * 0.42;
      }
    }
    if (this.customUpdater) {
      this.customUpdater(dt, this.animTime);
    }
  }

  setStartLights(litCount, green = false) {
    for (let i = 0; i < 5; i++) {
      const mat = this.startLightMats[i];
      if (!mat) continue;
      if (green) {
        mat.color.setHex(0x00ff66);
        if (mat.emissive) { mat.emissive.setHex(0x00ff66); mat.emissiveIntensity = 5.0; }
      } else if (i < litCount) {
        mat.color.setHex(0xff1010);
        if (mat.emissive) { mat.emissive.setHex(0xff1010); mat.emissiveIntensity = 6.5; }
      } else {
        mat.color.setHex(0x200808);
        if (mat.emissive) { mat.emissive.setHex(0x110000); mat.emissiveIntensity = 0.1; }
      }
    }
  }
}
