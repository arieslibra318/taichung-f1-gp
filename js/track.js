// TAICHUNG GP — High-Fidelity Real Taichung 7th Redevelopment Zone Circuit
// Real Compass: North = -Z (臺灣大道三段), South = +Z (市政路), West = -X (朝富路/秋紅谷), East = +X (文心路/中捷綠線)
import * as THREE from '../vendor/three.module.js';
import { EXTRA_CIRCUITS } from './circuits_taiwan.js?v=ai2';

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
    while (this.group.children.length) {
      this.group.remove(this.group.children[0]);
    }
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
        { sFrac: 0.21, dir: 'R', name: '臺灣大道 × 文心路口 (中捷市政府站)', action: '重煞右轉文心路' },
        { sFrac: 0.37, dir: 'R', name: '文心路 × 市政路口 (臺中市議會)', action: '右轉進入 60 米市政路' },
        { sFrac: 0.55, dir: 'R', name: '市政路 × 惠來路二段 (夏綠地綠園道)', action: '右轉直攻國家歌劇院' },
        { sFrac: 0.68, dir: 'L', name: '臺中國家歌劇院曲牆廣場', action: '繞行歌劇院水舞彎' },
        { sFrac: 0.80, dir: 'R', name: '朝富路 × 秋紅谷生態公園', action: '湖畔高速右彎' },
        { sFrac: 0.92, dir: 'R', name: '朝富路 × 臺灣大道三段', action: '全油門衝線 DRS 1' },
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
    this._computeMinimapBounds();
    this._buildGroundAndBoulevards();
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
    this._loadBlenderLandmarks();
    this.setAtmosphere(this.currentAtmos);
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

  _makeSkyTexture(mode = 'night') {
    const c = document.createElement('canvas');
    c.width = 512; c.height = 512;
    const g = c.getContext('2d');
    const grad = g.createLinearGradient(0, 0, 0, 512);
    if (mode === 'day') {
      grad.addColorStop(0.00, '#1e62b8');
      grad.addColorStop(0.35, '#4b9ae6');
      grad.addColorStop(0.50, '#b5dcff');
      grad.addColorStop(0.58, '#d9ecff');
      grad.addColorStop(1.00, '#6a849e');
    } else if (mode === 'dusk') {
      grad.addColorStop(0.00, '#14193a');
      grad.addColorStop(0.28, '#383063');
      grad.addColorStop(0.44, '#a64d59');
      grad.addColorStop(0.51, '#f4954c');
      grad.addColorStop(0.57, '#ffd28e');
      grad.addColorStop(1.00, '#2a2234');
    } else {
      // Rich cinematic Taichung Blue-Hour twilight (luminous sapphire horizon + subtle city amber haze + starry zenith!)
      grad.addColorStop(0.00, '#040814');
      grad.addColorStop(0.24, '#0c1b3b');
      grad.addColorStop(0.39, '#19366b');
      grad.addColorStop(0.46, '#2e5996');
      grad.addColorStop(0.495, '#5979a8');
      grad.addColorStop(0.515, '#6b6787');
      grad.addColorStop(0.55, '#1e2c48');
      grad.addColorStop(1.00, '#09101e');
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, 512, 512);

    // Crisp backlit twilight / daylight cloud wisps across visible horizon sky band (v = 0.28..0.49)
    for (let i = 0; i < 48; i++) {
      const cx = Math.random() * 512;
      const cy = 148 + Math.random() * 100;
      const rx = 34 + Math.random() * 82;
      const ry = 5 + Math.random() * 13;
      const rg = g.createRadialGradient(cx, cy, 2, cx, cy, rx);
      const col = mode === 'day' ? '255,255,255' : (mode === 'dusk' ? '255,195,135' : '155,205,255');
      const alpha = mode === 'day' ? 0.30 : (mode === 'dusk' ? 0.28 : 0.24);
      rg.addColorStop(0, `rgba(${col},${alpha})`);
      rg.addColorStop(0.6, `rgba(${col},${(alpha * 0.45).toFixed(2)})`);
      rg.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = rg;
      g.save();
      g.translate(cx, cy);
      g.scale(1, ry / rx);
      g.beginPath();
      g.arc(0, 0, rx, 0, Math.PI * 2);
      g.fill();
      g.restore();
    }

    // Subtle crisp stars in upper midnight sky
    if (mode === 'night') {
      for (let i = 0; i < 200; i++) {
        const sx = Math.random() * 512;
        const sy = Math.random() * 195;
        const a = 0.35 + Math.random() * 0.65;
        g.fillStyle = `rgba(230,244,255,${a})`;
        const sz = Math.random() > 0.85 ? 2.0 : 1.3;
        g.fillRect(sx, sy, sz, sz);
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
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
    const halfLineW = 0.78;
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
      map: tex, vertexColors: true, transparent: true, opacity: 0.78, side: THREE.DoubleSide,
      depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4,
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
    const geo = new THREE.SphereGeometry(1680, 32, 24);
    this.skyMat = new THREE.MeshBasicMaterial({
      map: this._makeSkyTexture('night'),
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    const dome = new THREE.Mesh(geo, this.skyMat);
    dome.position.set(0, -25, 0);
    this.group.add(dome);
  }

  setAtmosphere(mode) {
    this.currentAtmos = mode;
    if (!this.skyMat) return;
    if (this.skyMat.map) this.skyMat.map.dispose();
    this.skyMat.map = this._makeSkyTexture(mode);
    this.skyMat.needsUpdate = true;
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

  getUpcomingCorner(u) {
    let best = null, bestDelta = 1;
    for (const c of this.corners) {
      let d = c.sFrac - u;
      if (d < 0) d += 1;
      if (d > 0.004 && d < 0.085 && d < bestDelta) {
        bestDelta = d;
        best = { ...c, distM: Math.round(d * this.totalLength) };
      }
    }
    return best;
  }

  _makeRoadTextures() {
    // High-Res 1024x1024 Wet Street-Circuit Obsidian Tarmac + Matching Wetness Roughness Map!
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 1024;
    const g = c.getContext('2d');
    g.fillStyle = '#1e2430';
    g.fillRect(0, 0, 1024, 1024);

    // Fine realistic asphalt mineral aggregate micro-grain
    for (let i = 0; i < 18000; i++) {
      const v = 22 + Math.floor(Math.random() * 24);
      g.fillStyle = `rgb(${v},${v + 3},${v + 8})`;
      g.fillRect(Math.random() * 1024, Math.random() * 1024, 2, 2);
    }
    // Darker rubberized slick tire grooves
    const grL = g.createLinearGradient(250, 0, 440, 0);
    grL.addColorStop(0, 'rgba(10,13,18,0)'); grL.addColorStop(0.5, 'rgba(10,13,18,0.42)'); grL.addColorStop(1, 'rgba(10,13,18,0)');
    g.fillStyle = grL; g.fillRect(250, 0, 190, 1024);
    const grR = g.createLinearGradient(584, 0, 774, 0);
    grR.addColorStop(0, 'rgba(10,13,18,0)'); grR.addColorStop(0.5, 'rgba(10,13,18,0.42)'); grR.addColorStop(1, 'rgba(10,13,18,0)');
    g.fillStyle = grR; g.fillRect(584, 0, 190, 1024);

    // Crisp Taiwanese red curb line + bright white F1 track limits
    g.fillStyle = '#d92626';
    g.fillRect(10, 0, 18, 1024); g.fillRect(996, 0, 18, 1024);
    g.fillStyle = '#eef4ff';
    g.fillRect(36, 0, 20, 1024); g.fillRect(968, 0, 20, 1024);

    // Crisp dashed lane markings + reflective road cat's-eyes
    g.fillStyle = 'rgba(235,244,255,0.72)';
    for (let y = 0; y < 1024; y += 160) {
      g.fillRect(344, y, 14, 72);
      g.fillRect(666, y, 14, 72);
    }
    // Classic Taiwanese double yellow center stripe
    g.fillStyle = 'rgba(245,190,34,0.68)';
    g.fillRect(500, 0, 8, 1024); g.fillRect(516, 0, 8, 1024);

    // Matching Roughness Map (dark = wet reflective sheen 0.14, bright = drier granular asphalt 0.56!)
    const rc = document.createElement('canvas');
    rc.width = 512; rc.height = 512;
    const rg = rc.getContext('2d');
    rg.fillStyle = '#787878'; // ~0.47 base roughness
    rg.fillRect(0, 0, 512, 512);
    // Wet glossy tire tracks & rainwater sheen pools
    rg.fillStyle = '#2c2c2c';
    rg.fillRect(128, 0, 86, 512);
    rg.fillRect(298, 0, 86, 512);
    for (let i = 0; i < 45; i++) {
      const px = 40 + Math.random() * 432, py = Math.random() * 512;
      const pr = 18 + Math.random() * 42;
      const pg = rg.createRadialGradient(px, py, 2, px, py, pr);
      pg.addColorStop(0, 'rgba(30,30,30,0.65)');
      pg.addColorStop(1, 'rgba(120,120,120,0)');
      rg.fillStyle = pg;
      rg.beginPath(); rg.arc(px, py, pr, 0, Math.PI * 2); rg.fill();
    }

    const map = new THREE.CanvasTexture(c);
    map.wrapS = map.wrapT = THREE.RepeatWrapping;
    map.anisotropy = 12;
    map.colorSpace = THREE.SRGBColorSpace;

    const rough = new THREE.CanvasTexture(rc);
    rough.wrapS = rough.wrapT = THREE.RepeatWrapping;
    rough.anisotropy = 8;
    return { map, rough };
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
    g.font = '800 36px "Orbitron", sans-serif';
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
    const gCol = isSeaBridge ? 0x0b5880 : (isUrban ? 0x161d2b : (this.circuitId === 'taitung_coast' ? 0x2a3b1e : 0x1b2e21));
    const gGeo = new THREE.PlaneGeometry(3200, 3200);
    const gMat = new THREE.MeshStandardMaterial({ color: gCol, roughness: isSeaBridge ? 0.22 : 0.88, metalness: isSeaBridge ? 0.55 : 0.06 });
    const ground = new THREE.Mesh(gGeo, gMat);
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, isSeaBridge ? -0.45 : (isUrban ? -0.08 : -0.25), -20);
    this.group.add(ground);

    if (isUrban) {
      const gridRoadMat = new THREE.MeshStandardMaterial({ color: 0x202736, roughness: 0.55, metalness: 0.12 });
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

    const { map: roadTex, rough: roadRough } = this._makeRoadTextures();
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      roughnessMap: roadRough,
      emissiveMap: roadTex,
      emissive: new THREE.Color(0x5a76a8),
      emissiveIntensity: 0.24,
      roughness: 0.72,
      metalness: 0.26,
      envMapIntensity: 0.75,
    });
    const roadMesh = new THREE.Mesh(geo, roadMat);
    roadMesh.receiveShadow = true;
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
          color: 0x26382b, emissive: 0x0b1710, emissiveIntensity: 0.22,
          roughness: 0.90, metalness: 0.05, side: THREE.DoubleSide,
        });
        this.group.add(new THREE.Mesh(skGeo, skMat));

        // Concrete Viaduct Bridge Support Columns on Steep Mountain Terraces (y > 4.5m)
        const pierMat = new THREE.MeshStandardMaterial({ color: 0x5c6878, roughness: 0.72, metalness: 0.14 });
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
    const walkMat = new THREE.MeshStandardMaterial({ color: isPenghu ? 0xcad6e4 : 0x3b4456, roughness: 0.60, metalness: 0.1 });
    const wallMat = new THREE.MeshStandardMaterial({ color: isPenghu ? 0xe8f1fa : 0x263040, roughness: 0.42, metalness: isPenghu ? 0.12 : 0.32 });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x7b8aa0, roughness: 0.35, metalness: 0.78 });
    const neonMat = new THREE.MeshBasicMaterial({ color: isPenghu ? 0x00c4b4 : 0xf59e0b }); // Turquoise bridge accent on Penghu / warm FIA amber elsewhere!
    const redStrip = new THREE.MeshBasicMaterial({ color: 0xb91c1c });

    // Subtle FIA Diamond Wire-Mesh Catch-Fence Texture
    const fc = document.createElement('canvas'); fc.width = 64; fc.height = 64;
    const fg = fc.getContext('2d');
    fg.clearRect(0, 0, 64, 64);
    fg.strokeStyle = 'rgba(175, 195, 222, 0.28)';
    fg.lineWidth = 1.4;
    for (let d = -64; d <= 128; d += 12) {
      fg.beginPath(); fg.moveTo(d, 0); fg.lineTo(d + 64, 64); fg.stroke();
      fg.beginPath(); fg.moveTo(d + 64, 0); fg.lineTo(d, 64); fg.stroke();
    }
    const fenceTex = new THREE.CanvasTexture(fc);
    fenceTex.wrapS = fenceTex.wrapT = THREE.RepeatWrapping;
    fenceTex.repeat.set(6, 1.5);
    const fenceMat = new THREE.MeshBasicMaterial({ map: fenceTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });

    // Low chamfered realistic F1 apex kerbs & sleek FIA barriers (dynamically sized to totalLength so ZERO gaps on long 4.6km circuits!)
    const seg1 = (this.totalLength / N) * 1.08;
    const seg2 = (this.totalLength / N) * 2.08;
    const seg4 = (this.totalLength / N) * 4.06;
    const kGeo = new THREE.BoxGeometry(1.1, 0.07, seg1);
    const sGeo = new THREE.BoxGeometry(3.8, 0.16, seg2);
    const wGeo = new THREE.BoxGeometry(0.42, 0.86, seg2);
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
          dummy.position.set(pw.x, sy + 0.43, pw.z);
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
          dummy.position.set(pw.x, sy + 0.89, pw.z);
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
      this.group.add(im);
    };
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
    const pitRoadMat = new THREE.MeshStandardMaterial({
      color: 0x1e2534, roughness: 0.60, metalness: 0.20,
      emissive: new THREE.Color(0x0d1524), emissiveIntensity: 0.24,
    });
    const pitRoad = new THREE.Mesh(pitGeo, pitRoadMat);
    pitRoad.receiveShadow = true;
    g.add(pitRoad);

    // 2. Continuous Spline-Aligned Pit Concrete Walls (Angled Entry Wall -> Outer Wall -> Angled Exit Wall + Red/White Pit Island!)
    const wallMat = new THREE.MeshStandardMaterial({ color: 0x263144, roughness: 0.46, metalness: 0.28 });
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
    bg.fillStyle = '#ffffff'; bg.font = '900 44px "Orbitron", sans-serif';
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
    const exitSignTex = this._makeSignTexture('PIT EXIT ↗', 'MERGE TO MAIN CIRCUIT', '#0b5394', '全油門匯入賽道');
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
      g.fillStyle = '#0f172a'; g.font = '900 94px "Orbitron", sans-serif';
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(String(num), 128, 98);
      const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
    };
    const distMats = {
      150: new THREE.MeshBasicMaterial({ map: makeDistTex(150), side: THREE.DoubleSide }),
      100: new THREE.MeshBasicMaterial({ map: makeDistTex(100), side: THREE.DoubleSide }),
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
    const chevR = new THREE.MeshBasicMaterial({ map: makeChevTex('R'), side: THREE.DoubleSide });
    const chevL = new THREE.MeshBasicMaterial({ map: makeChevTex('L'), side: THREE.DoubleSide });
    const postMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.65, roughness: 0.35 });
    const bGeo = new THREE.PlaneGeometry(1.9, 1.2);
    const bPostGeo = new THREE.CylinderGeometry(0.06, 0.08, 2.35, 6);
    const cGeo = new THREE.PlaneGeometry(4.6, 1.15);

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

    for (const corner of this.corners) {
      const apexS = corner.sFrac * this.totalLength;
      const outerSide = corner.dir === 'R' ? -1 : 1; // Outer wall approaching corner

      // 1. FIA 150m / 100m / 50m Braking Distance Boards — placed STRICTLY OUTSIDE the ±10.95m barrier & catch-fence!
      for (const dist of [150, 100, 50]) {
        const f = this.getFrameAtS(apexS - dist);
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
        boardGrp.add(board);
        this.group.add(boardGrp);
      }

      // 2. Modular Flush Wall-Parallel Curving Corner Chevron Panels (4 panels hugging the outer barrier — 0.00m road intrusion!)
      for (const offM of [-24, -10, 4, 18]) {
        const fa = this.getFrameAtS(apexS + offM);
        if (inPitOpening(fa.u, outerSide)) continue;
        const inTun = this.isInTunnel(fa.u, 0.006);
        // Inside tunnels/galleries: flush right along the outer concrete barrier face (±10.86m, clear of cars & gallery pillars!)
        // Open track: cleanly behind the ±10.95m concrete wall & catch-fence (±11.36m)!
        const latOffset = inTun ? (this.halfWidth + 1.86) : (this.halfWidth + 2.36);
        const pa = fa.pos.clone().addScaledVector(fa.right, outerSide * latOffset);
        if (!inTun && !isClearOfOtherTrack(pa, fa.u)) continue;

        const chev = new THREE.Mesh(cGeo, corner.dir === 'R' ? chevR : chevL);
        chev.position.set(pa.x, fa.pos.y + (inTun ? 1.72 : 1.78), pa.z);
        chev.rotation.order = 'YXZ';
        const yaw = Math.atan2(-fa.tan.x, -fa.tan.z);
        // Align panel TANGENT to outer wall so front face points inward toward the road & arrows flow forward into the turn!
        chev.rotation.y = yaw + (outerSide === -1 ? Math.PI / 2 : -Math.PI / 2);
        chev.rotation.z = outerSide === -1 ? (fa.pitch || 0) : -(fa.pitch || 0);
        this.group.add(chev);
      }
    }
  }

  _buildSummerGreenPark() {
    const g = new THREE.Group();
    const lawnMat = new THREE.MeshStandardMaterial({ color: 0x1e5c2c, emissive: 0x0a2410, emissiveIntensity: 0.22, roughness: 0.84 });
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
      new THREE.MeshStandardMaterial({ color: 0x1f5e2e, emissive: 0x0a2612, emissiveIntensity: 0.24, roughness: 0.82 })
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
    const skmBody = new THREE.Mesh(
      new THREE.BoxGeometry(74, 58, 46),
      new THREE.MeshStandardMaterial({ color: 0xdcd4c6, emissive: 0x332d26, emissiveIntensity: 0.3, roughness: 0.32, metalness: 0.15 })
    );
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
    const megaBody = new THREE.Mesh(
      new THREE.BoxGeometry(82, 62, 46),
      new THREE.MeshStandardMaterial({ color: 0x2a456e, emissive: 0x163159, emissiveIntensity: 0.55, metalness: 0.6, roughness: 0.16 })
    );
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
      new THREE.MeshStandardMaterial({ color: 0x3b8ac9, emissive: 0x2065a6, emissiveIntensity: 0.75, roughness: 0.12, metalness: 0.5 })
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

  _makeFacadeTexture(style) {
    // High-res Architectural Curtain-Wall Facade Textures (3 distinct Taichung 7th-District tower styles!)
    const c = document.createElement('canvas');
    c.width = 256; c.height = 512;
    const g = c.getContext('2d');
    if (style === 'luxury_warm') {
      g.fillStyle = '#1b2232';
      g.fillRect(0, 0, 256, 512);
      // Warm horizontal stone cornice bands + glowing luxury penthouse windows
      for (let y = 8; y < 504; y += 20) {
        g.fillStyle = '#2d374c'; g.fillRect(0, y - 3, 256, 4);
        for (let x = 10; x < 246; x += 22) {
          if (Math.random() > 0.25) {
            g.fillStyle = `rgba(255,212,135,${0.48 + Math.random() * 0.45})`;
            g.fillRect(x, y + 2, 15, 11);
          } else {
            g.fillStyle = 'rgba(32,45,68,0.65)';
            g.fillRect(x, y + 2, 15, 11);
          }
        }
      }
      // Bright warm retail lobby base
      g.fillStyle = 'rgba(255,222,155,0.85)';
      g.fillRect(10, 474, 236, 30);
    } else {
      // Sleek modern glass corporate curtain-wall skyscraper with vertical mullions
      g.fillStyle = '#141f33';
      g.fillRect(0, 0, 256, 512);
      for (let x = 0; x < 256; x += 16) {
        g.fillStyle = '#223350'; g.fillRect(x, 0, 2, 512);
      }
      for (let y = 10; y < 502; y += 14) {
        const floorLit = Math.random() > 0.30;
        for (let x = 4; x < 252; x += 16) {
          if (floorLit && Math.random() > 0.22) {
            const cool = Math.random() > 0.32;
            g.fillStyle = cool ? `rgba(148,218,255,${0.45 + Math.random() * 0.45})` : `rgba(255,232,175,${0.45 + Math.random() * 0.4})`;
            g.fillRect(x, y, 10, 8);
          }
        }
      }
      g.fillStyle = 'rgba(175,230,255,0.78)';
      g.fillRect(8, 478, 240, 26);
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildTaichung7thSkylineAndTrees(customKeepClear = null) {
    const texWarm = this._makeFacadeTexture('luxury_warm');
    const texCool = this._makeFacadeTexture('glass_cool');
    const bldgWarm = new THREE.MeshStandardMaterial({
      map: texWarm, emissiveMap: texWarm, emissive: new THREE.Color(0xffe8c2),
      emissiveIntensity: 0.65, roughness: 0.24, metalness: 0.48,
    });
    const bldgCool = new THREE.MeshStandardMaterial({
      map: texCool, emissiveMap: texCool, emissive: new THREE.Color(0xcceeff),
      emissiveIntensity: 0.62, roughness: 0.16, metalness: 0.68,
    });
    const penthouseMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.35, metalness: 0.6 });
    const goldCrown = new THREE.MeshBasicMaterial({ color: 0xffc845 });
    const cyanCrown = new THREE.MeshBasicMaterial({ color: 0x38e8ff });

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

    const isClear = (x, z, rad) => {
      if (this.circuitId === 'taichung' && x > 442 && x < 490) return false;
      if (this.circuitId === 'kaohsiung_bay' && (z < -215 || z > 185)) return false;
      for (const k of keepClear) if (Math.hypot(x - k.x, z - k.z) < k.r + rad) return false;
      for (let i = 0; i < this.sampleCount; i += 4) {
        const p = this.samples[i].pos;
        if (Math.hypot(x - p.x, z - p.z) < rad + 32) return false;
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

      dummy.position.set(x, h + 0.7, z);
      dummy.scale.set(w + 0.6, 1.3, d + 0.6);
      dummy.updateMatrix();
      if (att % 2 === 0) cGold.push(dummy.matrix.clone());
      else cCyan.push(dummy.matrix.clone());
    }

    const addInst = (geo, mat, list) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
    };
    addInst(boxGeo, bldgWarm, bWarm);
    addInst(boxGeo, bldgCool, bCool);
    addInst(boxGeo, penthouseMat, pent);
    addInst(boxGeo, goldCrown, cGold);
    addInst(boxGeo, cyanCrown, cCyan);
    this._buildBoulevardTreesOnly();
  }

  _buildBoulevardTreesOnly() {
    let seed = 4321;
    const rand = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
    const dummy = new THREE.Object3D();
    const addInst = (geo, mat, list) => {
      if (!list.length) return;
      const im = new THREE.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.instanceMatrix.needsUpdate = true;
      this.group.add(im);
    };

    // REFINED BOTANICAL LEAF-CLUSTER BOULEVARD TREES (crisp alpha-cutout foliage cards — zero clay balls!)
    const lc = document.createElement('canvas'); lc.width = 256; lc.height = 256;
    const lg = lc.getContext('2d');
    lg.clearRect(0, 0, 256, 256);
    // Paint dark interior twigs first
    lg.strokeStyle = '#2d2219';
    lg.lineWidth = 4;
    for (let b = 0; b < 7; b++) {
      const a = (b / 7) * Math.PI * 2 + 0.3;
      lg.beginPath();
      lg.moveTo(128, 168);
      lg.lineTo(128 + Math.cos(a) * 68, 128 + Math.sin(a) * 58);
      lg.stroke();
    }
    // Paint ~240 layered individual botanical leaves with organic silhouette & moonlight highlights!
    const leafCols = ['#12331c', '#184425', '#215931', '#2c6f3e', '#3a824a'];
    for (let k = 0; k < 240; k++) {
      const ang = rand() * Math.PI * 2;
      const rad = Math.sqrt(rand()) * 96;
      const lx = 128 + Math.cos(ang) * rad * 1.05;
      const ly = 126 + Math.sin(ang) * rad * 0.92;
      if (lx < 16 || lx > 240 || ly < 16 || ly > 240) continue;
      // Top leaves catch subtle night sky / streetlamp glow
      const shadeIdx = Math.min(4, Math.floor((1 - ly / 256) * 3.5 + rand() * 2.2));
      lg.fillStyle = leafCols[shadeIdx];
      lg.save();
      lg.translate(lx, ly);
      lg.rotate(rand() * Math.PI);
      lg.beginPath();
      lg.ellipse(0, 0, 7 + rand() * 7, 3.5 + rand() * 3.5, 0, 0, Math.PI * 2);
      lg.fill();
      lg.restore();
    }
    const leafTex = new THREE.CanvasTexture(lc);
    leafTex.colorSpace = THREE.SRGBColorSpace;

    const planterGeo = new THREE.BoxGeometry(2.1, 0.32, 2.1);
    const trunkGeo   = new THREE.CylinderGeometry(0.14, 0.26, 4.0, 7);
    const branchGeo  = new THREE.CylinderGeometry(0.06, 0.12, 2.1, 6);
    const cardGeo    = new THREE.PlaneGeometry(4.6, 4.1);

    const planterMat = new THREE.MeshStandardMaterial({ color: 0x363f52, roughness: 0.72 });
    const trunkMat   = new THREE.MeshStandardMaterial({ color: 0x35281e, roughness: 0.92 });
    const cardMat    = new THREE.MeshStandardMaterial({
      map: leafTex, alphaTest: 0.35, side: THREE.DoubleSide,
      roughness: 0.82, metalness: 0.04,
      emissive: new THREE.Color(0x0b2212), emissiveIntensity: 0.28,
    });

    const planters = [], trunks = [], branches = [], leafCards = [];
    for (let i = 10; i < this.sampleCount; i += 10) {
      const smp = this.samples[i];
      for (const side of [-1, 1]) {
        if (side === 1 && smp.u >= this.pitLane.entryStart - 0.006 && smp.u <= this.pitLane.exitEnd + 0.006) continue;
        // Keep coastal ocean/harbor views & ALL spline tunnels 100% unobstructed!
        if ((this.circuitId === 'beiyi_coast' || this.circuitId === 'taroko_cliff' || this.circuitId === 'kaohsiung_bay' || this.circuitId === 'yilan_9bends') && side === -1 && smp.u < 0.24) continue;
        if (this.circuitId === 'penghu_bridge' && ((smp.u > 0.23 && smp.u < 0.44) || (smp.u > 0.76 && smp.u < 0.94))) continue;
        if (this.isInTunnel(smp.u, 0.012)) continue;
        const p = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth + 5.9));
        if (this.circuitId === 'taichung' && Math.hypot(p.x - (-158), p.z - 28) < 62) continue;
        const sc = 0.86 + rand() * 0.34;
        const rotY = rand() * Math.PI * 2;
        const ty = smp.pos.y;

        // Concrete sidewalk tree planter box
        dummy.position.set(p.x, ty + 0.18, p.z);
        dummy.rotation.set(0, Math.atan2(smp.tan.x, smp.tan.z), 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        planters.push(dummy.matrix.clone());

        // Slim natural tapered trunk
        dummy.position.set(p.x, ty + 2.0 * sc, p.z);
        dummy.rotation.set(0, rotY, 0);
        dummy.scale.set(sc, sc, sc);
        dummy.updateMatrix();
        trunks.push(dummy.matrix.clone());

        // Twin V-fork upper branches
        for (const bs of [-1, 1]) {
          dummy.position.set(p.x + Math.cos(rotY) * bs * 0.42 * sc, ty + 3.65 * sc, p.z + Math.sin(rotY) * bs * 0.42 * sc);
          dummy.rotation.set(0.32 * bs, rotY, 0.36 * bs);
          dummy.scale.set(sc, sc, sc);
          dummy.updateMatrix();
          branches.push(dummy.matrix.clone());
        }

        // 5 crossed multi-angle botanical leaf canopy cards (delicate lacy silhouette from every angle!)
        const cardSpecs = [
          { dy: 4.9, ry: 0.0,           rx:  0.14, sx: 1.05, sy: 0.95 },
          { dy: 5.0, ry: Math.PI / 3,   rx: -0.16, sx: 1.00, sy: 0.95 },
          { dy: 4.8, ry: Math.PI * 2/3, rx:  0.12, sx: 1.08, sy: 0.92 },
          { dy: 5.5, ry: 0.5,           rx:  1.12, sx: 0.95, sy: 0.95 },
          { dy: 4.3, ry: 1.9,           rx: -1.18, sx: 0.90, sy: 0.90 },
        ];
        for (const cs of cardSpecs) {
          dummy.position.set(p.x, ty + cs.dy * sc, p.z);
          dummy.rotation.set(cs.rx, rotY + cs.ry, (rand() - 0.5) * 0.25);
          dummy.scale.set(cs.sx * sc, cs.sy * sc, 1);
          dummy.updateMatrix();
          leafCards.push(dummy.matrix.clone());
        }
      }
    }
    addInst(planterGeo, planterMat, planters);
    addInst(trunkGeo, trunkMat, trunks);
    addInst(branchGeo, trunkMat, branches);
    addInst(cardGeo, cardMat, leafCards);
  }

  _buildOverheadLightsAndTaiwanSigns(customGantries = null, noPolesOnStraight = false) {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b485c, metalness: 0.78, roughness: 0.28 });
    const lampMat = new THREE.MeshBasicMaterial({ color: 0xfff5dc });

    // Soft radial wet-asphalt streetlamp light-pool decal!
    const lc = document.createElement('canvas'); lc.width = 128; lc.height = 128;
    const lg = lc.getContext('2d');
    const rg = lg.createRadialGradient(64, 64, 4, 64, 64, 62);
    rg.addColorStop(0, 'rgba(255,232,185,0.34)');
    rg.addColorStop(0.5, 'rgba(180,215,255,0.12)');
    rg.addColorStop(1, 'rgba(0,0,0,0)');
    lg.fillStyle = rg; lg.fillRect(0, 0, 128, 128);
    const poolTex = new THREE.CanvasTexture(lc);
    const poolMat = new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const poolGeo = new THREE.PlaneGeometry(13.5, 13.5);

    const poleGeo = new THREE.CylinderGeometry(0.14, 0.22, 9.6, 8);
    const armGeo  = new THREE.BoxGeometry(4.4, 0.22, 0.22);
    const lampGeo = new THREE.BoxGeometry(2.2, 0.24, 0.65);
    const poles = [], arms = [], lamps = [], pools = [];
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

        // Glowing light pool on wet asphalt under each streetlamp!
        const pp = smp.pos.clone().addScaledVector(smp.right, side * (this.halfWidth - 2.6));
        dummy.position.set(pp.x, ly + 0.06, pp.z);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        pools.push(dummy.matrix.clone());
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
    addInst(poolGeo, poolMat, pools);

    // Authentic Taiwanese Steel-Truss Overhead Highway Gantry Signs with White Lane Arrows!
    const roadGantries = customGantries || [
      { u: 0.165, zh: '臺灣大道三段 · DRS 1', en: 'TAIWAN BLVD SEC. 3  ·  CITY HALL', bg: '#0a6e3d' },
      { u: 0.25, zh: '文心路二段 · 台中捷運綠線', en: 'WENXIN RD SEC. 2  ·  MRT GREEN LINE', bg: '#0a6e3d' },
      { u: 0.43, zh: '市政路 60米林蔭道 · DRS 2', en: 'SHIZHENG RD  ·  NATIONAL THEATER', bg: '#0a6e3d' },
      { u: 0.60, zh: '惠來路二段 · 臺中國家歌劇院', en: 'NATIONAL TAICHUNG THEATER', bg: '#0b5394' },
      { u: 0.84, zh: '朝富路 · 秋紅谷生態公園', en: 'CHAOFU RD  ·  MAPLE GARDEN', bg: '#0a6e3d' },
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
            this.startLightMats[idx] = obj.material;
          }
        }
      });
      this.setStartLights(0, false);
      this.group.add(model);
    });

    if (this.circuitId !== 'taichung') return;

    this.loader.load('./models/landmark_taichung_opera.glb', (gltf) => {
      if (gen !== this._buildGen) return;
      const opera = gltf.scene;
      opera.position.set(-132, 0, 28);
      opera.rotation.y = Math.PI / 2;
      opera.scale.setScalar(1.75);
      this.group.add(opera);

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
    });
  }

  update(dt) {
    this.animTime += dt;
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
