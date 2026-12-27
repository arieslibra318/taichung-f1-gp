// TAICHUNG GP — 5 Additional Real-Geography Taiwan Circuits (Making Full 6-Circuit Island-Wide Tour!)
// Northern: 台北信義 101 街道賽 (taipei101) & 北宜九彎 × 北海岸山海道 (beiyi_coast)
// Hualien-Taitung: 太魯閣峽谷 × 清水斷崖 (taroko_cliff) & 池上伯朗 × 三仙台跨海道 (taitung_coast)
// Southern: 高雄亞灣 × 過港隧道海港賽 (kaohsiung_bay)
import * as THREE from '../vendor/three.module.js';

function makeMarbleTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#5c6670'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 42; i++) {
    const y = (i / 42) * 256;
    g.strokeStyle = i % 3 === 0 ? 'rgba(218,224,232,0.45)' : 'rgba(34,40,48,0.48)';
    g.lineWidth = 2 + (i % 5);
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(85, y + Math.sin(i) * 18, 170, y - Math.cos(i) * 18, 256, y + 6);
    g.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 2);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeTunnelLiningTexture(theme = 'concrete') {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  if (theme === 'harbor') {
    g.fillStyle = '#cfd8e3'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#0e7490'; g.fillRect(0, 190, 256, 22);
    g.fillStyle = '#1e293b'; g.fillRect(0, 212, 256, 44);
    g.strokeStyle = 'rgba(15,23,42,0.16)'; g.lineWidth = 2;
    for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let y = 0; y < 256; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  } else if (theme === 'marble') {
    g.fillStyle = '#535e69'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 32; i++) {
      g.strokeStyle = i % 2 === 0 ? 'rgba(215,224,232,0.28)' : 'rgba(24,30,38,0.42)';
      g.lineWidth = 3 + (i % 4);
      g.beginPath();
      g.moveTo(0, i * 8);
      g.bezierCurveTo(85, i * 8 + 14, 170, i * 8 - 14, 256, i * 8 + 4);
      g.stroke();
    }
    g.fillStyle = '#2c343e'; g.fillRect(0, 206, 256, 50);
  } else {
    g.fillStyle = '#606a78'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#3c4552'; g.fillRect(0, 200, 256, 56);
    g.fillStyle = '#d9dee6'; g.fillRect(0, 186, 256, 14);
    g.strokeStyle = 'rgba(20,26,34,0.28)'; g.lineWidth = 3;
    for (let x = 0; x < 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(8, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makeOceanTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0.0, '#072a52');
  gr.addColorStop(0.45, '#0b4b7a');
  gr.addColorStop(0.82, '#13789c');
  gr.addColorStop(0.95, '#59c9d8');
  gr.addColorStop(1.0, '#d9f6ff');
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 65; i++) {
    g.fillStyle = `rgba(200,242,255,${0.08 + (i % 4) * 0.04})`;
    g.fillRect((i * 47) % 240, (i * 29) % 240, 18 + (i % 24), 2);
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(16, 1);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function makePaddyTexture() {
  const c = document.createElement('canvas'); c.width = 512; c.height = 512;
  const g = c.getContext('2d');
  g.fillStyle = '#334d22'; g.fillRect(0, 0, 512, 512);
  const cols = ['#c99b2a', '#d8ab38', '#9eb832', '#4c7c2c', '#6a9630', '#b88a24', '#3b6a27'];
  let idx = 0;
  for (let y = 0; y < 512; y += 64) {
    for (let x = 0; x < 512; x += 64) {
      g.fillStyle = cols[(idx++ * 3 + Math.floor(y / 64)) % cols.length];
      g.fillRect(x + 3, y + 3, 58, 58);
      g.fillStyle = 'rgba(0,0,0,0.09)';
      for (let r = 6; r < 58; r += 6) g.fillRect(x + 3, y + r, 58, 2);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(22, 22);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ============================================================================
// MATHEMATICALLY ROAD-CLEARED MOUNTAIN RANGE BUILDER
// Guarantees ZERO mountain cones EVER intersect the track road, walls, or pit lane!
// ============================================================================
function addClearedMountainRange(circuit, peaks, colorHex, emissiveHex) {
  const group = circuit.group;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex, emissive: emissiveHex, emissiveIntensity: 0.20, roughness: 0.90, metalness: 0.04,
  });

  const minRoadDist = (cx, cz) => {
    let best = Infinity;
    for (let i = 0; i < circuit.sampleCount; i += 4) {
      const p = circuit.samples[i].pos;
      const d = Math.hypot(cx - p.x, cz - p.z);
      if (d < best) best = d;
    }
    return best;
  };

  for (const [x, z, r, h, sx = 1.4, sz = 1.0, ry = 0] of peaks) {
    const dist = minRoadDist(x, z);
    // Strict minimum 36m clearance from track centerline (road halfWidth=9m + catch-fence + pit safety buffer)
    const maxSafeFootprint = dist - 36;
    if (maxSafeFootprint < 24) continue; // Skip any peak whose center is too close to the spline!
    const rawFootprint = r * Math.max(sx, sz);
    const shrink = rawFootprint > maxSafeFootprint ? (maxSafeFootprint / rawFootprint) : 1.0;
    const finalR = r * shrink;
    const finalH = h * Math.max(0.65, shrink);

    const m = new THREE.Mesh(new THREE.ConeGeometry(finalR, finalH, 8), mat);
    m.position.set(x, finalH * 0.48, z);
    m.scale.set(sx, 1, sz);
    m.rotation.y = ry;
    group.add(m);
  }
}

// ============================================================================
// CONTINUOUS SPLINE-EXTRUDED HOLLOW 3D TUNNEL BUILDER
// Supports:
//   - style: 'enclosed' (hollow arched mountain / underwater cross-harbor tunnel with outer mountain ridge cap!)
//   - style: 'gallery'  (Qingshui Cliff semi-open coastal gallery tunnel with ocean-view pillars!)
// ============================================================================
function buildSplineTunnel(circuit, {
  uStart,
  uEnd,
  style = 'enclosed',
  titleZh = '台灣山脈隧道',
  titleEn = 'TAIWAN TUNNEL',
  portalBg = '#0a6e3d',
  liningTheme = 'concrete',
  lightColor = 0xffdf99,
  accentColor = 0xffb800,
  capColor = 0x244232,
  capEmissive = 0x0b1c14,
  withMountainCap = true,
}) {
  const g = new THREE.Group();
  const halfSpan = circuit.halfWidth + 2.85; // 11.85m from centerline -> outside catch fence!
  const wallH = 5.4;
  const crownH = style === 'gallery' ? 8.2 : 9.8; // Generous headroom for Chase / T-Cam / Cockpit!
  const steps = Math.max(24, Math.round((uEnd - uStart) * 320));

  // Build smooth continuous 2D cross-section profile around the hollow bore
  // Each ring vertex: [lateralOffset, heightY]
  const profile = [];
  if (style === 'gallery') {
    // Semi-open Pacific coastal gallery: Right side (+X) closed marble cliff wall + overhead roof slab to left edge (-X)
    profile.push([halfSpan, 0.0]);
    profile.push([halfSpan, wallH + 1.8]);
    profile.push([halfSpan - 1.2, crownH]);
    profile.push([0, crownH + 0.35]);
    profile.push([-halfSpan, crownH]);
  } else {
    // Full enclosed horseshoe/barrel vault arch (left base -> left wall -> smooth 9-pt arch -> right wall -> right base)
    profile.push([-halfSpan, 0.0]);
    profile.push([-halfSpan, wallH]);
    const archSegs = 8;
    for (let a = 1; a < archSegs; a++) {
      const ang = Math.PI - (a / archSegs) * Math.PI;
      profile.push([Math.cos(ang) * halfSpan, wallH + Math.sin(ang) * (crownH - wallH)]);
    }
    profile.push([halfSpan, wallH]);
    profile.push([halfSpan, 0.0]);
  }

  const P = profile.length;
  const inPos = [], inUvs = [], inIdx = [];
  const capPos = [], capIdx = [];
  const capProfile = [];
  if (withMountainCap) {
    // Exterior sculpted mountain / concrete shell strictly OUTSIDE the hollow vault (NEVER enters bore!)
    if (style === 'gallery') {
      capProfile.push([halfSpan + 2.2, 0.0]);
      capProfile.push([halfSpan + 18.0, 0.0]);
      capProfile.push([halfSpan + 11.0, crownH + 16.0]);
      capProfile.push([halfSpan + 0.4, crownH + 7.0]);
      capProfile.push([-halfSpan - 1.0, crownH + 1.5]);
      capProfile.push([-halfSpan - 1.0, crownH - 0.1]);
    } else {
      capProfile.push([-halfSpan - 22.0, 0.0]);
      capProfile.push([-halfSpan - 10.5, crownH + 6.5]);
      capProfile.push([0.0, crownH + 17.5]);
      capProfile.push([halfSpan + 10.5, crownH + 6.5]);
      capProfile.push([halfSpan + 22.0, 0.0]);
    }
  }
  const C = capProfile.length;

  const rings = [];
  for (let i = 0; i <= steps; i++) {
    const frac = i / steps;
    const u = uStart + (uEnd - uStart) * frac;
    const f = circuit.getFrameAtS(u * circuit.totalLength);
    rings.push({ f, frac, u });

    for (let j = 0; j < P; j++) {
      const [lat, y] = profile[j];
      const wx = f.pos.x + f.right.x * lat;
      const wz = f.pos.z + f.right.z * lat;
      inPos.push(wx, f.pos.y + y, wz);
      inUvs.push(frac * 6, j / (P - 1));
    }
    if (withMountainCap) {
      // Taper mountain cap softly down toward entry/exit portals so portals frame cleanly!
      const ridgeEnv = Math.sin(Math.min(1, Math.max(0, frac)) * Math.PI);
      const lift = 0.25 + 0.75 * Math.pow(ridgeEnv, 0.45);
      for (let j = 0; j < C; j++) {
        const [lat, y] = capProfile[j];
        const yScaled = y > crownH + 1.5 ? (crownH + 1.5 + (y - (crownH + 1.5)) * lift) : y;
        const wx = f.pos.x + f.right.x * lat;
        const wz = f.pos.z + f.right.z * lat;
        capPos.push(wx, y <= 0.05 ? Math.min(0, f.pos.y - 1.5) : f.pos.y + yScaled, wz);
      }
    }
  }

  for (let i = 0; i < steps; i++) {
    for (let j = 0; j < P - 1; j++) {
      const a = i * P + j;
      const b = (i + 1) * P + j;
      const c = (i + 1) * P + (j + 1);
      const d = i * P + (j + 1);
      inIdx.push(a, c, b, a, d, c);
    }
    if (withMountainCap) {
      for (let j = 0; j < C - 1; j++) {
        const a = i * C + j;
        const b = (i + 1) * C + j;
        const c = (i + 1) * C + (j + 1);
        const d = i * C + (j + 1);
        capIdx.push(a, b, c, a, c, d);
      }
    }
  }

  // 1. Continuous Inner Hollow Tunnel Vault Mesh (DoubleSide with bright ambient emissive so interior is NEVER black!)
  const inGeo = new THREE.BufferGeometry();
  inGeo.setAttribute('position', new THREE.Float32BufferAttribute(inPos, 3));
  inGeo.setAttribute('uv', new THREE.Float32BufferAttribute(inUvs, 2));
  inGeo.setIndex(inIdx);
  inGeo.computeVertexNormals();
  const liningTex = makeTunnelLiningTexture(liningTheme);
  const inMat = new THREE.MeshStandardMaterial({
    map: liningTex,
    roughness: 0.62,
    metalness: 0.14,
    emissive: new THREE.Color(lightColor),
    emissiveIntensity: 0.16,
    side: THREE.DoubleSide,
  });
  g.add(new THREE.Mesh(inGeo, inMat));

  // 2. Exterior Mountain Ridge / Rock Cap Hugging Outside the Tunnel Roof
  if (withMountainCap && capPos.length) {
    const capGeo = new THREE.BufferGeometry();
    capGeo.setAttribute('position', new THREE.Float32BufferAttribute(capPos, 3));
    capGeo.setIndex(capIdx);
    capGeo.computeVertexNormals();
    const capMat = new THREE.MeshStandardMaterial({
      color: capColor,
      emissive: capEmissive,
      emissiveIntensity: 0.22,
      roughness: 0.88,
      metalness: 0.05,
      side: THREE.DoubleSide,
    });
    g.add(new THREE.Mesh(capGeo, capMat));
  }

  // 3. Rhythmic Ceiling LED Strip Lights, Sidewall Safety Accent Guides, Jet Fans & Gallery Ocean Pillars!
  const lampMat = new THREE.MeshBasicMaterial({ color: lightColor });
  const accentMat = new THREE.MeshBasicMaterial({ color: accentColor });
  const pillarMat = new THREE.MeshStandardMaterial({ color: 0x626e7e, roughness: 0.68, metalness: 0.12 });
  const fanMat = new THREE.MeshStandardMaterial({ color: 0x263140, roughness: 0.35, metalness: 0.72 });

  const lampGeo = new THREE.BoxGeometry(0.65, 0.18, 5.2);
  const sideBarGeo = new THREE.BoxGeometry(0.16, 0.22, 4.4);
  const pillarGeo = new THREE.BoxGeometry(0.95, crownH, 1.8);
  const fanGeo = new THREE.CylinderGeometry(0.55, 0.55, 2.2, 10);

  const lamps = [], sideBars = [], pillars = [], fans = [];
  const dummy = new THREE.Object3D();

  for (let i = 1; i < steps; i++) {
    const { f } = rings[i];
    const yaw = Math.atan2(-f.tan.x, -f.tan.z);

    // Overhead twin tunnel ceiling lights every 2 rings
    if (i % 2 === 0) {
      for (const lx of [-3.4, 3.4]) {
        dummy.position.set(f.pos.x + f.right.x * lx, f.pos.y + crownH - 0.52, f.pos.z + f.right.z * lx);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        lamps.push(dummy.matrix.clone());
      }
    }

    // Glowing sidewall reflective guide bars along inner edges (helps judge corner curvature inside tunnel!)
    if (i % 2 === 1) {
      const sides = style === 'gallery' ? [1] : [-1, 1];
      for (const sgn of sides) {
        const lat = sgn * (halfSpan - 0.25);
        dummy.position.set(f.pos.x + f.right.x * lat, f.pos.y + 1.55, f.pos.z + f.right.z * lat);
        dummy.rotation.set(0, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        sideBars.push(dummy.matrix.clone());
      }
    }

    // Ocean-view concrete gallery pillars on outer left (-X) for Qingshui Cliff semi-open tunnel (cleanly behind barrier!)
    if (style === 'gallery' && i % 2 === 0) {
      const lat = -(halfSpan - 0.25);
      dummy.position.set(f.pos.x + f.right.x * lat, f.pos.y + crownH * 0.5, f.pos.z + f.right.z * lat);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      pillars.push(dummy.matrix.clone());
    }

    // Twin cylindrical ceiling jet ventilation fans inside enclosed tunnels
    if (style === 'enclosed' && i % 6 === 3) {
      for (const fx of [-2.2, 2.2]) {
        dummy.position.set(f.pos.x + f.right.x * fx, f.pos.y + crownH - 1.15, f.pos.z + f.right.z * fx);
        dummy.rotation.set(Math.PI / 2, yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        fans.push(dummy.matrix.clone());
      }
    }
  }

  const addInst = (geo, mat, list) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach((m, idx) => im.setMatrixAt(idx, m));
    im.instanceMatrix.needsUpdate = true;
    g.add(im);
  };
  addInst(lampGeo, lampMat, lamps);
  addInst(sideBarGeo, accentMat, sideBars);
  addInst(pillarGeo, pillarMat, pillars);
  addInst(fanGeo, fanMat, fans);

  // 4. Monumental Entry & Exit Concrete Tunnel Portals with Official Taiwanese Highway Name Plaque!
  const portalMat = new THREE.MeshStandardMaterial({ color: 0x7b8798, roughness: 0.58, metalness: 0.12 });
  const signTex = circuit._makeSignTexture(titleZh, titleEn, portalBg, 'TUNNEL · 注意開燈減速', false);
  const signMat = new THREE.MeshBasicMaterial({ map: signTex, side: THREE.DoubleSide });

  for (const endIdx of [0, steps]) {
    const { f } = rings[endIdx];
    const portal = new THREE.Group();
    portal.position.set(f.pos.x, f.pos.y, f.pos.z);
    portal.rotation.y = Math.atan2(-f.tan.x, -f.tan.z);

    // Thick reinforced portal side piers + overhead lintel fascia
    for (const sgn of [-1, 1]) {
      const pier = new THREE.Mesh(new THREE.BoxGeometry(2.6, crownH + 2.8, 2.6), portalMat);
      pier.position.set(sgn * (halfSpan + 1.1), (crownH + 2.8) * 0.5, 0);
      portal.add(pier);
    }
    const lintel = new THREE.Mesh(new THREE.BoxGeometry((halfSpan + 2.4) * 2, 3.2, 2.8), portalMat);
    lintel.position.set(0, crownH + 1.4, 0);
    portal.add(lintel);

    // Glowing portal edge marker strip + highway name board
    const ledEdge = new THREE.Mesh(new THREE.BoxGeometry(halfSpan * 2, 0.28, 3.0), accentMat);
    ledEdge.position.set(0, crownH - 0.15, 0);
    portal.add(ledEdge);

    const board = new THREE.Mesh(new THREE.PlaneGeometry(13.0, 3.1), signMat);
    board.position.set(0, crownH + 1.45, endIdx === 0 ? 1.55 : -1.55);
    if (endIdx !== 0) board.rotation.y = Math.PI;
    portal.add(board);
    g.add(portal);
  }

  circuit.group.add(g);
}

export const EXTRA_CIRCUITS = {
  // =========================================================================
  // NORTHERN #1: 台北信義 101 街道夜賽 (TAIPEI 101 GP)
  // =========================================================================
  taipei101: {
    startAnchor: [-195, -255],
    controlPoints: [
      [-195, -255], [  10, -255], [ 210, -255], [ 360, -255],
      [ 415, -205], [ 415,   10], [ 410,  180], [ 355,  235],
      [ 170,  235], [ -65,  235], [-150,  195], [-155,   80],
      [-245,   35], [-315,  -40], [-335, -185], [-285, -250],
    ],
    tunnelZones: [],
    landmarks: [
      { id: 't101', name: '台北 101',     x:  125, z:  105, color: '#00f5b8' },
      { id: 'dome', name: '台北大巨蛋',   x: -245, z: -345, color: '#38bdf8' },
      { id: 'sys',  name: '國父紀念館',   x: -235, z: -130, color: '#ffb800' },
      { id: 'tz',   name: '陶朱隱園',     x:  280, z:  -55, color: '#4ade80' },
    ],
    corners: [
      { sFrac: 0.21, dir: 'R', name: '忠孝東路 × 松仁路口', action: '重煞右轉松仁路' },
      { sFrac: 0.37, dir: 'R', name: '松仁路 × 信義路五段', action: '右轉直面台北 101' },
      { sFrac: 0.56, dir: 'R', name: '台北 101 世貿廣場彎', action: '重煞右轉松智路' },
      { sFrac: 0.66, dir: 'L', name: '信義香堤大道 S 彎', action: '高速左切市府廣場' },
      { sFrac: 0.76, dir: 'R', name: '仁愛路 × 國父紀念館彎', action: '全油門出彎衝向大巨蛋' },
      { sFrac: 0.91, dir: 'R', name: '光復南路 × 忠孝東路', action: '右轉進入大巨蛋主直道' },
    ],
    drsZones: [
      { start: 0.015, end: 0.195, name: 'DRS 1 · 忠孝東路五段（大巨蛋 → 松仁路）' },
      { start: 0.40,  end: 0.54,  name: 'DRS 2 · 信義路五段（直面台北 101）' },
    ],
    sectorNames: [
      'S1 忠孝東路五段 · 台北大巨蛋',
      'S2 松仁路 · 信義路台北 101',
      'S3 香堤廣場 · 國父紀念館',
    ],
    roadGantries: [
      { u: 0.165, zh: '忠孝東路五段 · DRS 1', en: 'ZHONGXIAO E. RD SEC. 5 · XINYI', bg: '#0b4f8c' },
      { u: 0.28,  zh: '松仁路 · 信義計畫區', en: 'SONGREN RD · XINYI DISTRICT', bg: '#0a6e3d' },
      { u: 0.45,  zh: '信義路五段 · 台北 101', en: 'XINYI RD SEC. 5 · TAIPEI 101', bg: '#0a6e3d' },
      { u: 0.78,  zh: '仁愛路四段 · 國父紀念館', en: 'RENAI RD · SUN YAT-SEN HALL', bg: '#0b4f8c' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;
      const anim = [];

      // 1. ICONIC TAIPEI 101
      const t101 = new THREE.Group();
      t101.position.set(125, 0, 105);
      const glassMat = new THREE.MeshStandardMaterial({
        color: 0x165e63, emissive: 0x0e4f58, emissiveIntensity: 0.65,
        roughness: 0.14, metalness: 0.78,
      });
      const goldMat = new THREE.MeshBasicMaterial({ color: 0xffcf54 });
      const basePodium = new THREE.Mesh(
        new THREE.BoxGeometry(56, 36, 56),
        new THREE.MeshStandardMaterial({ color: 0x1e2c3e, emissive: 0x132236, emissiveIntensity: 0.45, roughness: 0.28, metalness: 0.6 })
      );
      basePodium.position.y = 18; t101.add(basePodium);

      for (let k = 0; k < 8; k++) {
        const y0 = 36 + k * 24;
        const wBot = 30 - k * 0.45;
        const wTop = 37 - k * 0.45;
        const seg = new THREE.Mesh(new THREE.CylinderGeometry(wTop * 0.72, wBot * 0.72, 23.2, 4), glassMat);
        seg.rotation.y = Math.PI / 4;
        seg.position.y = y0 + 11.6;
        t101.add(seg);
        const ring = new THREE.Mesh(new THREE.BoxGeometry(wTop * 1.03, 1.4, wTop * 1.03), goldMat);
        ring.position.y = y0 + 22.8;
        t101.add(ring);
        const coin = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.7, 8, 20), goldMat);
        coin.position.set(0, y0 + 12, wTop * 0.52);
        t101.add(coin);
        const coinB = coin.clone(); coinB.position.z = -wTop * 0.52; t101.add(coinB);
      }
      const crown = new THREE.Mesh(new THREE.CylinderGeometry(11, 20, 26, 4), glassMat);
      crown.rotation.y = Math.PI / 4; crown.position.y = 241; t101.add(crown);
      const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 3.2, 66, 8), new THREE.MeshStandardMaterial({ color: 0xdbeafe, metalness: 0.9, roughness: 0.15 }));
      spire.position.y = 286; t101.add(spire);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(2.6, 12, 12), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
      beacon.position.y = 320; t101.add(beacon);
      anim.push((dt, t) => { beacon.scale.setScalar(0.85 + Math.sin(t * 5.0) * 0.35); });

      const tSignTex = circuit._makeSignTexture('TAIPEI 101 台北 101', 'XINYI FINANCIAL DISTRICT', '#046c4e', '信義路五段 7 號');
      const tSign = new THREE.Mesh(new THREE.PlaneGeometry(34, 8.5), new THREE.MeshBasicMaterial({ map: tSignTex, side: THREE.DoubleSide }));
      tSign.position.set(0, 28, 29); t101.add(tSign);
      g.add(t101);

      // 2. TAIPEI DOME
      const dome = new THREE.Group();
      dome.position.set(-245, 0, -345);
      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(58, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.52),
        new THREE.MeshStandardMaterial({ color: 0xd8e2ee, emissive: 0x3b4d66, emissiveIntensity: 0.38, roughness: 0.18, metalness: 0.72 })
      );
      shell.scale.set(1.38, 0.56, 0.95);
      dome.add(shell);
      const dRing = new THREE.Mesh(new THREE.TorusGeometry(58, 1.4, 8, 48), new THREE.MeshBasicMaterial({ color: 0x38e8ff }));
      dRing.rotation.x = Math.PI / 2; dRing.scale.set(1.38, 0.95, 1); dRing.position.y = 3.2; dome.add(dRing);
      const dSignTex = circuit._makeSignTexture('臺北大巨蛋 TAIPEI DOME', '忠孝東路四段 · 國父紀念館站', '#0b4b9c', '北部主場地標');
      const dSign = new THREE.Mesh(new THREE.PlaneGeometry(42, 10.5), new THREE.MeshBasicMaterial({ map: dSignTex, side: THREE.DoubleSide }));
      dSign.position.set(0, 22, 56); dome.add(dSign);
      g.add(dome);

      // 3. SUN YAT-SEN MEMORIAL HALL
      const sys = new THREE.Group();
      sys.position.set(-235, 0, -130);
      const sBase = new THREE.Mesh(new THREE.BoxGeometry(58, 16, 46), new THREE.MeshStandardMaterial({ color: 0xe6dcc8, emissive: 0x4f4434, emissiveIntensity: 0.35, roughness: 0.45 }));
      sBase.position.y = 8; sys.add(sBase);
      const sRoof = new THREE.Mesh(new THREE.ConeGeometry(46, 18, 4), new THREE.MeshStandardMaterial({ color: 0xd99b26, emissive: 0x8a5a0c, emissiveIntensity: 0.45, roughness: 0.32, metalness: 0.3 }));
      sRoof.rotation.y = Math.PI / 4; sRoof.scale.set(1.15, 1, 0.95); sRoof.position.y = 24; sys.add(sRoof);
      g.add(sys);

      // 4. TAO ZHU YIN YUAN
      const tz = new THREE.Group();
      tz.position.set(280, 0, -55);
      const tzMat = new THREE.MeshStandardMaterial({ color: 0x264b42, emissive: 0x163830, emissiveIntensity: 0.55, roughness: 0.25, metalness: 0.55 });
      for (let fl = 0; fl < 16; fl++) {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(34, 4.2, 16), tzMat);
        slab.position.y = 4 + fl * 4.5;
        slab.rotation.y = fl * 0.11;
        tz.add(slab);
      }
      g.add(tz);

      circuit._buildTaichung7thSkylineAndTrees([
        { x: 125, z: 105, r: 80 }, { x: -245, z: -345, r: 96 },
        { x: -235, z: -130, r: 66 }, { x: 280, z: -55, r: 50 },
      ]);

      return (dt, t) => anim.forEach((fn) => fn(dt, t));
    },
  },

  // =========================================================================
  // NORTHERN #2: 北宜九彎 × 北海岸山海道 (BEIYI COAST GP)
  // =========================================================================
  beiyi_coast: {
    startAnchor: [-200, -255],
    controlPoints: [
      [-200, -255], [  10, -255], [ 210, -255], [ 365, -255],
      [ 425, -185], [ 415,  -15], [ 380,   75], [ 265,  105],
      [ 250,  218], [ 110,  235], [  55,  112], [ -88,  110],
      [-142,  232], [-305,  205], [-365,   45], [-365, -175], [-300, -252],
    ],
    tunnelZones: [
      { start: 0.775, end: 0.875 }, // 北宜坪林穿山隧道
    ],
    landmarks: [
      { id: 'keelung', name: '基隆嶼燈塔',     x:   80, z: -480, color: '#38bdf8' },
      { id: 'jiufen',  name: '九份山城夜景',   x:  315, z:  -65, color: '#ff6b4a' },
      { id: 'bends',   name: '北宜九彎十八拐', x:   55, z:  165, color: '#ffd016' },
      { id: 'pinglin', name: '坪林穿山隧道',   x: -365, z:  -65, color: '#4ade80' },
    ],
    corners: [
      { sFrac: 0.21, dir: 'R', name: '北海岸濱海口 → 九份山壁', action: '重煞右轉上山道' },
      { sFrac: 0.34, dir: 'R', name: '北宜第一髮夾彎', action: '重煞右切進九彎' },
      { sFrac: 0.44, dir: 'L', name: '九彎十八拐 · 連續 S 彎 1', action: '左切防推頭！' },
      { sFrac: 0.55, dir: 'R', name: '九彎十八拐 · 髮夾彎 2', action: '重煞右轉下切' },
      { sFrac: 0.67, dir: 'L', name: '九彎十八拐 · 連續 S 彎 3', action: '左切進入坪林隧道' },
      { sFrac: 0.80, dir: 'R', name: '坪林穿山隧道高速回切', action: '穿越山洞俯衝海岸線' },
      { sFrac: 0.92, dir: 'R', name: '台 2 線海濱出口彎', action: '全油門衝向基隆嶼直道' },
    ],
    drsZones: [
      { start: 0.015, end: 0.195, name: 'DRS 1 · 北海岸濱海高速道（遠眺基隆嶼）' },
      { start: 0.79,  end: 0.87,  name: 'DRS 2 · 坪林穿山隧道極速道' },
    ],
    sectorNames: [
      'S1 北海岸台 2 線 · 遠眺基隆嶼',
      'S2 九份紅燈籠山城 · 北宜九彎入口',
      'S3 九彎十八拐髮夾 · 坪林穿山隧道',
    ],
    roadGantries: [
      { u: 0.165, zh: '台 2 線北海岸 · 往九份', en: 'NORTH COAST HWY · KEELUNG ISLET', bg: '#0a6e3d' },
      { u: 0.30,  zh: '九份山城 · 連續髮夾彎', en: 'JIUFEN MOUNTAIN · HAIRPIN ZONE', bg: '#9c2d19' },
      { u: 0.50,  zh: '台 9 線北宜公路 · 九彎十八拐', en: 'BEIYI HWY · NINE BENDS', bg: '#0a6e3d' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;

      // 1. North Coast Pacific Ocean (z < -286)
      const oceanTex = makeOceanTexture();
      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 1000),
        new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.16, metalness: 0.62, emissive: 0x062544, emissiveIntensity: 0.32 })
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(0, -0.05, -786);
      g.add(ocean);

      // 2. KEELUNG ISLET + LIGHTHOUSE
      const islet = new THREE.Group();
      islet.position.set(80, 0, -480);
      const rockMat = new THREE.MeshStandardMaterial({ color: 0x264234, roughness: 0.88 });
      const peak = new THREE.Mesh(new THREE.ConeGeometry(72, 95, 7), rockMat);
      peak.scale.set(1.5, 1, 0.85); peak.position.y = 42; islet.add(peak);
      const lh = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 3.2, 16, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }));
      lh.position.set(0, 94, 0); islet.add(lh);
      const lhGlow = new THREE.Mesh(new THREE.SphereGeometry(3.2, 10, 10), new THREE.MeshBasicMaterial({ color: 0xfff099 }));
      lhGlow.position.set(0, 103, 0); islet.add(lhGlow);
      g.add(islet);

      // 3. JIUFEN TERRACED HILLSIDE TOWN WITH GLOWING RED LANTERNS
      const jf = new THREE.Group();
      jf.position.set(315, 0, -65);
      const houseMat = new THREE.MeshStandardMaterial({ color: 0x2d2420, emissive: 0x3b2416, emissiveIntensity: 0.45, roughness: 0.75 });
      const lanternMat = new THREE.MeshBasicMaterial({ color: 0xff3b24 });
      const warmWin = new THREE.MeshBasicMaterial({ color: 0xffca6b });
      for (let tier = 0; tier < 5; tier++) {
        for (let k = 0; k < 7; k++) {
          const hx = -36 + k * 12 + (tier % 2) * 4;
          const hy = 5 + tier * 9;
          const hz = -30 + tier * 11;
          const h = new THREE.Mesh(new THREE.BoxGeometry(9.5, 8.5, 8), houseMat);
          h.position.set(hx, hy, hz); jf.add(h);
          const win = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.5, 8.3), warmWin);
          win.position.set(hx, hy + 1, hz); jf.add(win);
          const lt = new THREE.Mesh(new THREE.SphereGeometry(0.95, 8, 8), lanternMat);
          lt.position.set(hx - 2.5, hy + 4.4, hz - 4.4); jf.add(lt);
        }
      }
      const jfTex = circuit._makeSignTexture('九份山城 · JIUFEN', '北宜山海九彎賽段', '#a61c1c', '山城夜景地標');
      const jfSign = new THREE.Mesh(new THREE.PlaneGeometry(30, 7.5), new THREE.MeshBasicMaterial({ map: jfTex, side: THREE.DoubleSide }));
      jfSign.position.set(0, 56, -24); jf.add(jfSign);
      g.add(jf);

      // 4. CONTINUOUS HOLLOW 3D PINGLIN MOUNTAIN TUNNEL (北宜坪林穿山隧道 u = 0.775..0.875)
      buildSplineTunnel(circuit, {
        uStart: 0.775,
        uEnd: 0.875,
        style: 'enclosed',
        titleZh: '北宜坪林山洞隧道',
        titleEn: 'PINGLIN MOUNTAIN TUNNEL · BEIYI',
        portalBg: '#0a6e3d',
        liningTheme: 'concrete',
        lightColor: 0xffe09c,
        accentColor: 0xffb800,
        capColor: 0x1e4028,
        capEmissive: 0x0a1c10,
      });

      // 5. ROAD-CLEARED Lush Northern Taiwan Mountain Ridges (strictly >= 36m outside track!)
      addClearedMountainRange(circuit, [
        [-640,  420, 175, 210, 1.4, 1.1, 0.4], [-220, 520, 185, 240, 1.5, 1.0, 0.2],
        [ 160,  530, 180, 225, 1.4, 1.1, 0.8], [ 610, 440, 190, 245, 1.4, 1.1, 0.1],
        [ 690,   50, 165, 210, 1.2, 1.4, 0.5], [-660, -30, 170, 200, 1.2, 1.4, 0.3],
        [ -25,  -80,  78,  92, 1.3, 0.85, 0.2], [ 145, -85,  64,  78, 1.2, 0.85, 0.7],
      ], 0x1e4028, 0x0a1c10);

      circuit._buildBoulevardTreesOnly();

      return (dt, t) => {
        lhGlow.scale.setScalar(0.8 + Math.sin(t * 3.5) * 0.3);
      };
    },
  },

  // =========================================================================
  // HUALIEN-TAITUNG #1: 太魯閣峽谷 × 清水斷崖 (TAROKO CLIFF GP)
  // =========================================================================
  taroko_cliff: {
    startAnchor: [-200, -255],
    controlPoints: [
      [-200, -255], [  10, -255], [ 210, -255], [ 365, -255],
      [ 430, -180], [ 420,   35], [ 385,  190], [ 280,  228],
      [ 115,  175], [ -25,  248], [-210,  220], [-325,  110],
      [-370,  -65], [-335, -210], [-285, -252],
    ],
    tunnelZones: [
      { start: 0.165, end: 0.285 }, // 清水斷崖海景明隧道
      { start: 0.515, end: 0.625 }, // 九曲洞大理石峽谷隧道
    ],
    landmarks: [
      { id: 'cliff',   name: '清水斷崖明隧道',   x:  380, z: -215, color: '#38bdf8' },
      { id: 'arch',    name: '東西橫貫公路牌樓', x:  420, z:   35, color: '#ff3b5c' },
      { id: 'shrine',  name: '長春祠飛瀑紅亭',   x:  105, z:   72, color: '#ffb800' },
      { id: 'bridge',  name: '太魯閣紅色鋼拱橋', x: -245, z:  185, color: '#ef4444' },
    ],
    corners: [
      { sFrac: 0.20, dir: 'R', name: '蘇花清水斷崖海濱明隧道', action: '貼崖右彎直視太平洋' },
      { sFrac: 0.36, dir: 'R', name: '太魯閣牌樓 → 峽谷入口', action: '穿過牌樓重煞入峽谷' },
      { sFrac: 0.49, dir: 'L', name: '長春祠瀑布曲道', action: '左彎掠過長春飛瀑' },
      { sFrac: 0.58, dir: 'R', name: '九曲洞大理石隧道彎', action: '大理石山洞內高速右切' },
      { sFrac: 0.72, dir: 'R', name: '慈母紅色鋼拱橋出谷彎', action: '衝過紅拱橋全油門' },
      { sFrac: 0.90, dir: 'R', name: '崇德海岸出口彎', action: '衝出峽谷進入太平洋 DRS' },
    ],
    drsZones: [
      { start: 0.015, end: 0.19, name: 'DRS 1 · 崇德海濱直道（太平洋雙色海景）' },
      { start: 0.75,  end: 0.87, name: 'DRS 2 · 錦文大橋出谷衝刺道' },
    ],
    sectorNames: [
      'S1 崇德海濱 · 清水斷崖明隧道',
      'S2 東西橫貫公路牌樓 · 長春祠飛瀑',
      'S3 九曲洞大理石隧道 · 太魯閣紅拱橋',
    ],
    roadGantries: [
      { u: 0.145, zh: '台 9 線清水斷崖 · 前方明隧道', en: 'QINGSHUI CLIFF · PACIFIC GALLERY', bg: '#0b5394' },
      { u: 0.48,  zh: '台 8 線中橫 · 前方九曲洞隧道', en: 'TAROKO GORGE · JIUQUDONG TUNNEL', bg: '#0a6e3d' },
      { u: 0.82,  zh: '太魯閣國家公園 · 往崇德海濱', en: 'TAROKO NATIONAL PARK · HUALIEN', bg: '#0a6e3d' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;
      const marbleTex = makeMarbleTexture();
      const marbleMat = new THREE.MeshStandardMaterial({ map: marbleTex, roughness: 0.76, metalness: 0.08 });
      const oceanTex = makeOceanTexture();

      // 1. Two-Tone Hualien Pacific Ocean (North side z < -286)
      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 1000),
        new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.14, metalness: 0.58, emissive: 0x063052, emissiveIntensity: 0.36 })
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(120, -0.05, -786);
      g.add(ocean);

      // 2. CONTINUOUS QINGSHUI CLIFF SEMI-OPEN PACIFIC GALLERY TUNNEL (u = 0.165..0.285)
      buildSplineTunnel(circuit, {
        uStart: 0.165,
        uEnd: 0.285,
        style: 'gallery',
        titleZh: '清水斷崖海景明隧道',
        titleEn: 'QINGSHUI CLIFF GALLERY · SUHUA HWY',
        portalBg: '#0b5394',
        liningTheme: 'marble',
        lightColor: 0xffe4a8,
        accentColor: 0x38bdf8,
        capColor: 0x586573,
        capEmissive: 0x182029,
      });

      // 3. CONTINUOUS JIUQUDONG ENCLOSED MARBLE GORGE TUNNEL (u = 0.515..0.625)
      buildSplineTunnel(circuit, {
        uStart: 0.515,
        uEnd: 0.625,
        style: 'enclosed',
        titleZh: '太魯閣九曲洞隧道',
        titleEn: 'JIUQUDONG MARBLE TUNNEL · TAROKO',
        portalBg: '#0a6e3d',
        liningTheme: 'marble',
        lightColor: 0xffe2a3,
        accentColor: 0xffb800,
        capColor: 0x56626e,
        capEmissive: 0x161e26,
      });

      // 4. ICONIC TAROKO "東西橫貫公路" ARCHWAY
      const fArch = circuit.getFrameAtS(0.325 * circuit.totalLength);
      const arch = new THREE.Group();
      arch.position.set(fArch.pos.x, 0, fArch.pos.z);
      arch.rotation.y = Math.atan2(-fArch.tan.x, -fArch.tan.z);
      const redPillar = new THREE.MeshStandardMaterial({ color: 0xb81414, roughness: 0.35, metalness: 0.15 });
      const roofGold  = new THREE.MeshStandardMaterial({ color: 0xd99b26, emissive: 0x6b4506, emissiveIntensity: 0.4, roughness: 0.3 });
      for (const px of [-12.8, -11.3, 11.3, 12.8]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.52, 10.2, 12), redPillar);
        col.position.set(px, 5.1, 0); arch.add(col);
      }
      const beam = new THREE.Mesh(new THREE.BoxGeometry(28.5, 1.8, 1.4), redPillar);
      beam.position.set(0, 9.6, 0); arch.add(beam);
      const roofMain = new THREE.Mesh(new THREE.BoxGeometry(31.0, 1.3, 3.6), roofGold);
      roofMain.position.set(0, 11.1, 0); arch.add(roofMain);
      const roofTop = new THREE.Mesh(new THREE.BoxGeometry(15.5, 1.4, 3.0), roofGold);
      roofTop.position.set(0, 12.8, 0); arch.add(roofTop);
      const archTex = circuit._makeSignTexture('東西橫貫公路', 'TAROKO GORGE · HUALIEN', '#0f4c3a', '太魯閣國家公園牌樓');
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(13.5, 3.0), new THREE.MeshBasicMaterial({ map: archTex, side: THREE.DoubleSide }));
      plaque.position.set(0, 9.5, 0.8); arch.add(plaque);
      const plaqueB = plaque.clone(); plaqueB.position.z = -0.8; plaqueB.rotation.y = Math.PI; arch.add(plaqueB);
      g.add(arch);

      // 5. ETERNAL SPRING SHRINE (長春祠)
      const shr = new THREE.Group();
      shr.position.set(105, 0, 72);
      const cliff = new THREE.Mesh(new THREE.BoxGeometry(74, 72, 56), marbleMat);
      cliff.position.y = 36; shr.add(cliff);
      const pav = new THREE.Mesh(new THREE.BoxGeometry(16, 8, 12), redPillar);
      pav.position.set(0, 26, 32); shr.add(pav);
      const pavRoof = new THREE.Mesh(new THREE.ConeGeometry(13, 6.5, 4), roofGold);
      pavRoof.rotation.y = Math.PI / 4; pavRoof.position.set(0, 33, 32); shr.add(pavRoof);
      const wfMat = new THREE.MeshBasicMaterial({ color: 0xcffafe, transparent: true, opacity: 0.84 });
      const waterfall = new THREE.Mesh(new THREE.PlaneGeometry(7.5, 25), wfMat);
      waterfall.position.set(0, 12.5, 33.5); shr.add(waterfall);
      g.add(shr);

      // 6. TAROKO CRIMSON STEEL ARCH BRIDGE (u = 0.685)
      const fBr = circuit.getFrameAtS(0.685 * circuit.totalLength);
      const br = new THREE.Group();
      br.position.set(fBr.pos.x, 0, fBr.pos.z);
      br.rotation.y = Math.atan2(-fBr.tan.x, -fBr.tan.z);
      const brSteel = new THREE.MeshStandardMaterial({ color: 0xd91818, emissive: 0x520808, emissiveIntensity: 0.35, roughness: 0.3, metalness: 0.6 });
      for (const sx of [-11.5, 11.5]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(22, 0.72, 10, 28, Math.PI), brSteel);
        rib.rotation.y = Math.PI / 2;
        rib.position.set(sx, 0, 0);
        br.add(rib);
      }
      for (const bz of [-12, -6, 0, 6, 12]) {
        const tie = new THREE.Mesh(new THREE.BoxGeometry(23.6, 0.55, 0.55), brSteel);
        const hArc = Math.sqrt(Math.max(16, 22 * 22 - bz * bz));
        tie.position.set(0, hArc, bz);
        br.add(tie);
      }
      g.add(br);

      // 7. ROAD-CLEARED Towering Veined Marble Canyon Walls (ZERO road clipping!)
      addClearedMountainRange(circuit, [
        [ 660,  120, 150, 225, 1.2, 1.5, 0.2], [ 460,  495, 165, 240, 1.4, 1.1, 0.4],
        [  15,  540, 180, 265, 1.5, 1.1, 0.1], [-360,  500, 170, 235, 1.4, 1.1, 0.7],
        [-640,  110, 155, 230, 1.2, 1.5, 0.3], [-610, -180, 145, 200, 1.2, 1.3, 0.5],
        [-115,   35,  72, 118, 1.2, 0.9, 0.6], [ 245,  -35,  70, 108, 1.1, 0.9, 0.2],
      ], 0x56626e, 0x161e26);

      circuit._buildBoulevardTreesOnly();

      return (dt, t) => {
        wfMat.opacity = 0.72 + Math.sin(t * 7.5) * 0.16;
      };
    },
  },

  // =========================================================================
  // HUALIEN-TAITUNG #2: 池上伯朗 × 三仙台跨海道 (TAITUNG COAST GP)
  // =========================================================================
  taitung_coast: {
    startAnchor: [-210, -255],
    controlPoints: [
      [-210, -255], [  10, -255], [ 225, -255], [ 380, -255],
      [ 448, -175], [ 442,   90], [ 370,  208], [ 160,  218],
      [ -55,  218], [-245,  212], [-348,  145], [-378,  -95],
      [-322, -245],
    ],
    tunnelZones: [
      { start: 0.745, end: 0.865 }, // 玉長海岸山脈長隧道（貫穿花東縱谷與東海岸！）
    ],
    landmarks: [
      { id: 'tree',     name: '池上金城武樹',   x:   42, z: -292, color: '#4ade80' },
      { id: 'balloons', name: '鹿野高台熱氣球', x:   60, z:  -30, color: '#ff6b4a' },
      { id: 'sanxian',  name: '三仙台八拱紅橋', x:   55, z:  335, color: '#ef4444' },
      { id: 'tunnel',   name: '玉長海岸山脈隧道', x: -378, z:  -35, color: '#ffd016' },
    ],
    corners: [
      { sFrac: 0.22, dir: 'R', name: '池上伯朗大道終點彎', action: '極速重煞右轉縱谷南段' },
      { sFrac: 0.38, dir: 'R', name: '海岸山脈切出太平洋彎', action: '右轉進入台 11 線東海岸' },
      { sFrac: 0.64, dir: 'R', name: '三仙台跨海大橋海角彎', action: '眺望八拱紅橋切入玉長隧道' },
      { sFrac: 0.89, dir: 'R', name: '玉長隧道出口 → 伯朗大道', action: '衝出山洞全油門殺入稻田' },
    ],
    drsZones: [
      { start: 0.015, end: 0.205, name: 'DRS 1 · 池上伯朗大道（金黃稻田無電桿極速道）' },
      { start: 0.42,  end: 0.60,  name: 'DRS 2 · 台 11 線三仙台太平洋海岸直道' },
    ],
    sectorNames: [
      'S1 池上伯朗大道 · 金城武樹稻田',
      'S2 鹿野高台熱氣球 · 台 11 東海岸',
      'S3 三仙台八拱紅橋 · 玉長海岸山脈隧道',
    ],
    roadGantries: [
      { u: 0.165, zh: '池上伯朗大道 · 金城武樹', en: 'MR. BROWN BLVD · CHISHANG', bg: '#0a6e3d' },
      { u: 0.46,  zh: '台 11 線東海岸 · 三仙台', en: 'EAST COAST HWY · SANXIANTAI', bg: '#0b5394' },
      { u: 0.72,  zh: '台 30 線 · 前方玉長海岸山脈隧道', en: 'YUCHANG MOUNTAIN TUNNEL AHEAD', bg: '#0a6e3d' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;

      // 1. Golden & Emerald Patchwork Chishang Rice Paddies Floor
      const paddyTex = makePaddyTexture();
      const paddy = new THREE.Mesh(
        new THREE.PlaneGeometry(1900, 760),
        new THREE.MeshStandardMaterial({ map: paddyTex, roughness: 0.86, metalness: 0.04, emissive: 0x3b2f10, emissiveIntensity: 0.18 })
      );
      paddy.rotation.x = -Math.PI / 2;
      paddy.position.set(20, -0.02, -135);
      g.add(paddy);

      // 2. East Coast Pacific Ocean (South of z = +250)
      const oceanTex = makeOceanTexture();
      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(2600, 1000),
        new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.14, metalness: 0.62, emissive: 0x083558, emissiveIntensity: 0.34 })
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.rotation.z = Math.PI;
      ocean.position.set(40, -0.04, 750);
      g.add(ocean);

      // 3. TAKESHI KANESHIRO TREE + WHITE PHOTO FRAME
      const tree = new THREE.Group();
      tree.position.set(42, 0, -284);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 1.35, 6.2, 8), new THREE.MeshStandardMaterial({ color: 0x423022, roughness: 0.9 }));
      trunk.position.y = 3.1; tree.add(trunk);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x266b32, emissive: 0x0e2a14, emissiveIntensity: 0.25, roughness: 0.82 });
      for (const [dx, dy, dz, r] of [[0, 8.2, 0, 6.5], [-4.8, 7.2, 1.8, 4.8], [4.6, 7.4, -1.6, 5.0], [0.5, 7.0, 4.4, 4.5], [-0.8, 7.0, -4.2, 4.4]]) {
        const cl = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 1), crownMat);
        cl.position.set(dx, dy, dz); cl.scale.set(1.15, 0.72, 1.15); tree.add(cl);
      }
      const frameMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const fr = new THREE.Group(); fr.position.set(-14, 0, 8);
      const addBar = (w, h, d, x, y, z) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), frameMat);
        m.position.set(x, y, z);
        fr.add(m);
      };
      addBar(0.4, 5.5, 0.4, -2.6, 2.75, 0);
      addBar(0.4, 5.5, 0.4,  2.6, 2.75, 0);
      addBar(5.6, 0.4, 0.4,  0.0, 5.30, 0);
      addBar(5.6, 0.4, 0.4,  0.0, 0.50, 0);
      tree.add(fr);
      g.add(tree);

      // 4. LUYE HIGHLAND 8 FLOATING 3D HOT AIR BALLOONS
      const balloons = [];
      const bSpecs = [
        { x: -120, y: 68, z: -75, col: 0xff3b30, str: 0xffd016, sc: 1.25 },
        { x:   15, y: 88, z: -40, col: 0x00c2ff, str: 0xffffff, sc: 1.45 },
        { x:  145, y: 74, z: -65, col: 0xff9500, str: 0xffe066, sc: 1.15 },
        { x:  260, y: 94, z:  25, col: 0xaf52de, str: 0x00f5b8, sc: 1.35 },
        { x:  -35, y: 62, z:  65, col: 0x34c759, str: 0xffd016, sc: 1.10 },
        { x: -215, y: 82, z:  35, col: 0xff2d55, str: 0xffffff, sc: 1.28 },
        { x:  110, y: 98, z:  85, col: 0xffcc00, str: 0xff3b30, sc: 1.20 },
        { x:  -95, y: 112, z: -15, col: 0x5ac8fa, str: 0xff9500, sc: 1.15 },
      ];
      for (let i = 0; i < bSpecs.length; i++) {
        const bs = bSpecs[i];
        const bg = new THREE.Group();
        bg.position.set(bs.x, bs.y, bs.z);
        const envMat = new THREE.MeshStandardMaterial({ color: bs.col, emissive: bs.col, emissiveIntensity: 0.42, roughness: 0.5 });
        const bandMat = new THREE.MeshStandardMaterial({ color: bs.str, emissive: bs.str, emissiveIntensity: 0.38, roughness: 0.5 });
        const env = new THREE.Mesh(new THREE.SphereGeometry(11 * bs.sc, 16, 14), envMat);
        env.scale.set(1, 1.22, 1); bg.add(env);
        const band = new THREE.Mesh(new THREE.TorusGeometry(11.1 * bs.sc, 1.5 * bs.sc, 8, 20), bandMat);
        band.rotation.x = Math.PI / 2; bg.add(band);
        const basket = new THREE.Mesh(new THREE.BoxGeometry(3.5 * bs.sc, 2.8 * bs.sc, 3.5 * bs.sc), new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 }));
        basket.position.y = -17 * bs.sc; bg.add(basket);
        g.add(bg);
        balloons.push({ group: bg, baseY: bs.y, phase: i * 1.1 });
      }

      // 5. SANXIANTAI 8-ARCH RED DRAGON SEA BRIDGE & VOLCANIC REEF ISLAND
      const sx = new THREE.Group();
      sx.position.set(55, 0, 265);
      const bridgeRed = new THREE.MeshStandardMaterial({ color: 0xd92626, emissive: 0x5c0c0c, emissiveIntensity: 0.38, roughness: 0.35, metalness: 0.35 });
      const pierMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.65 });
      for (let a = 0; a < 8; a++) {
        const az = 12 + a * 22;
        const arch = new THREE.Mesh(new THREE.TorusGeometry(11, 1.25, 8, 20, Math.PI), bridgeRed);
        arch.rotation.y = Math.PI / 2;
        arch.position.set(0, 3.5, az);
        sx.add(arch);
        const pier = new THREE.Mesh(new THREE.BoxGeometry(3.2, 6, 2.4), pierMat);
        pier.position.set(0, 2.5, az - 11);
        sx.add(pier);
      }
      const islMat = new THREE.MeshStandardMaterial({ color: 0x2d4a36, roughness: 0.86 });
      for (const [ix, iz, r, h] of [[0, 225, 42, 48], [-32, 238, 32, 36], [34, 232, 36, 40]]) {
        const pk = new THREE.Mesh(new THREE.ConeGeometry(r, h, 7), islMat);
        pk.position.set(ix, h * 0.45, iz); sx.add(pk);
      }
      const sSignTex = circuit._makeSignTexture('台東三仙台 SANXIANTAI', '八拱跨海步橋 · 東海岸地標', '#b80f24', '台 11 線濱海段');
      const sSign = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshBasicMaterial({ map: sSignTex, side: THREE.DoubleSide }));
      sSign.position.set(0, 18, 2); sx.add(sSign);
      g.add(sx);

      // 6. CONTINUOUS HOLLOW 3D YUCHANG COASTAL MOUNTAIN TUNNEL (玉長海岸山脈長隧道 u = 0.745..0.865!)
      buildSplineTunnel(circuit, {
        uStart: 0.745,
        uEnd: 0.865,
        style: 'enclosed',
        titleZh: '玉長海岸山脈隧道',
        titleEn: 'YUCHANG COASTAL RANGE TUNNEL · TAITUNG',
        portalBg: '#0a6e3d',
        liningTheme: 'concrete',
        lightColor: 0xffe49e,
        accentColor: 0xffc83d,
        capColor: 0x234438,
        capEmissive: 0x0c1c18,
      });

      // 7. ROAD-CLEARED Central & Coastal Mountain Range Horizon (pushed strictly outside track — ZERO clipping!)
      addClearedMountainRange(circuit, [
        [-740, -420, 210, 275, 1.4, 1.2, 0.2], [-250, -640, 230, 300, 1.6, 1.1, 0.5],
        [ 170, -650, 225, 285, 1.6, 1.1, 0.1], [ 690, -560, 200, 255, 1.4, 1.2, 0.8],
        [-730,   20, 185, 250, 1.2, 1.5, 0.4], [ 760,  -40, 180, 225, 1.2, 1.5, 0.3],
      ], 0x234438, 0x0c1c18);

      return (dt, t) => {
        for (const b of balloons) {
          b.group.position.y = b.baseY + Math.sin(t * 0.75 + b.phase) * 5.2;
          b.group.rotation.y += dt * 0.15;
        }
      };
    },
  },

  // =========================================================================
  // SOUTHERN #1 (NEW 6th CIRCUIT!): 高雄亞灣 × 過港隧道海港賽 (KAOHSIUNG BAY GP)
  // =========================================================================
  kaohsiung_bay: {
    startAnchor: [-200, -255],
    controlPoints: [
      [-200, -255], [  15, -255], [ 215, -255], [ 370, -255],
      [ 430, -185], [ 425,   25], [ 375,  195], [ 245,  228],
      [  45,  228], [-155,  228], [-315,  195], [-380,   70],
      [-375, -155], [-310, -250],
    ],
    tunnelZones: [
      { start: 0.445, end: 0.595 }, // 高雄過港海底隧道（貫穿高雄港海灣航道！）
    ],
    landmarks: [
      { id: 't85',     name: '高雄 85 大樓',     x:  175, z:  -75, color: '#38bdf8' },
      { id: 'kmc',     name: '高雄流行音樂中心', x: -120, z:  -55, color: '#00f5b8' },
      { id: 'bridge',  name: '大港橋旋轉白橋',   x: -225, z: -340, color: '#ffd016' },
      { id: 'tunnel',  name: '高雄過港海底隧道', x:   45, z:  228, color: '#00e5ff' },
    ],
    corners: [
      { sFrac: 0.21, dir: 'R', name: '亞洲新灣區 × 85 大樓海濱彎', action: '重煞右轉繞行 85 大樓' },
      { sFrac: 0.37, dir: 'R', name: '前鎮貨櫃碼頭 → 過港隧道口', action: '重煞右切潛入過港海底隧道' },
      { sFrac: 0.62, dir: 'R', name: '旗津出隧道海風回頭彎', action: '衝出海底隧道右切愛河灣' },
      { sFrac: 0.78, dir: 'R', name: '駁二特區 × 高流中心高速彎', action: '全油門掠過高流蜂巢光牆' },
      { sFrac: 0.91, dir: 'R', name: '大港橋港濱終點直道彎', action: '全速衝刺亞洲新灣區 DRS' },
    ],
    drsZones: [
      { start: 0.015, end: 0.195, name: 'DRS 1 · 亞洲新灣區海景直道（大港橋 → 85 大樓）' },
      { start: 0.46,  end: 0.58,  name: 'DRS 2 · 高雄過港海底隧道極速管段' },
    ],
    sectorNames: [
      'S1 亞洲新灣區 · 大港橋／高流中心',
      'S2 高雄 85 大樓 · 貨櫃碼頭起重機',
      'S3 高雄過港海底隧道 · 駁二愛河灣',
    ],
    roadGantries: [
      { u: 0.165, zh: '高雄亞洲新灣區 · 85 大樓', en: 'ASIA NEW BAY AREA · 85 SKY TOWER', bg: '#0b4f8c' },
      { u: 0.40,  zh: '高雄港務 · 前方過港海底隧道', en: 'KAOHSIUNG CROSS-HARBOR TUNNEL', bg: '#0e7490' },
      { u: 0.78,  zh: '愛河灣 · 高雄流行音樂中心', en: 'LOVE RIVER BAY · MUSIC CENTER', bg: '#0b4f8c' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;
      const anim = [];

      // 1. KAOHSIUNG HARBOR & LOVE RIVER BAY (North Harbor Basin z < -288 + South Shipping Channel z > +258)
      const oceanTex = makeOceanTexture();
      const harborMat = new THREE.MeshStandardMaterial({
        map: oceanTex, roughness: 0.14, metalness: 0.68, emissive: 0x052846, emissiveIntensity: 0.36,
      });
      const northHarbor = new THREE.Mesh(new THREE.PlaneGeometry(2600, 960), harborMat);
      northHarbor.rotation.x = -Math.PI / 2;
      northHarbor.position.set(0, -0.05, -768);
      g.add(northHarbor);

      const southHarbor = new THREE.Mesh(new THREE.PlaneGeometry(2600, 960), harborMat);
      southHarbor.rotation.x = -Math.PI / 2;
      southHarbor.rotation.z = Math.PI;
      southHarbor.position.set(0, -0.05, 738);
      g.add(southHarbor);

      // 2. ICONIC KAOHSIUNG 85 SKY TOWER (高雄 85 大樓 — Twin Leg Silhouette Joining Into Stepped Needle Peak!)
      const t85 = new THREE.Group();
      t85.position.set(175, 0, -75);
      const t85Glass = new THREE.MeshStandardMaterial({
        color: 0x1a385c, emissive: 0x103563, emissiveIntensity: 0.62, roughness: 0.15, metalness: 0.78,
      });
      const cyanTrim = new THREE.MeshBasicMaterial({ color: 0x38e8ff });
      const goldTrim = new THREE.MeshBasicMaterial({ color: 0xffcf54 });
      // Twin lower legs (classic "高" character twin-tower silhouette!)
      for (const lx of [-24, 24]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(24, 108, 32), t85Glass);
        leg.position.set(lx, 54, 0);
        t85.add(leg);
        const rib = new THREE.Mesh(new THREE.BoxGeometry(24.8, 1.8, 32.8), cyanTrim);
        rib.position.set(lx, 106, 0);
        t85.add(rib);
      }
      // Bridging mid-block & soaring central upper tower
      const bridgeMid = new THREE.Mesh(new THREE.BoxGeometry(72, 24, 34), t85Glass);
      bridgeMid.position.set(0, 118, 0);
      t85.add(bridgeMid);
      const upperMain = new THREE.Mesh(new THREE.BoxGeometry(44, 112, 30), t85Glass);
      upperMain.position.set(0, 184, 0);
      t85.add(upperMain);
      const upperPeak = new THREE.Mesh(new THREE.ConeGeometry(28, 34, 4), t85Glass);
      upperPeak.rotation.y = Math.PI / 4;
      upperPeak.position.set(0, 256, 0);
      t85.add(upperPeak);
      const spire85 = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 2.2, 52, 8), new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.9, roughness: 0.15 }));
      spire85.position.set(0, 292, 0);
      t85.add(spire85);
      const beacon85 = new THREE.Mesh(new THREE.SphereGeometry(2.5, 10, 10), new THREE.MeshBasicMaterial({ color: 0x00f5ff }));
      beacon85.position.set(0, 319, 0);
      t85.add(beacon85);
      for (const yRing of [130, 175, 220, 240]) {
        const r = new THREE.Mesh(new THREE.BoxGeometry(45.5, 1.4, 31.5), yRing > 210 ? goldTrim : cyanTrim);
        r.position.set(0, yRing, 0);
        t85.add(r);
      }
      const s85Tex = circuit._makeSignTexture('高雄 85 大樓 · 85 SKY TOWER', 'ASIA NEW BAY AREA · KAOHSIUNG', '#0b4b9c', '南台灣最高摩天地標');
      const s85 = new THREE.Mesh(new THREE.PlaneGeometry(40, 10), new THREE.MeshBasicMaterial({ map: s85Tex, side: THREE.DoubleSide }));
      s85.position.set(0, 118, 18.2);
      t85.add(s85);
      g.add(t85);
      anim.push((dt, t) => { beacon85.scale.setScalar(0.82 + Math.sin(t * 4.5) * 0.35); });

      // 3. KAOHSIUNG MUSIC CENTER (高雄流行音樂中心 — Glowing Hexagonal Coral Wave Honeycomb Towers!)
      const kmc = new THREE.Group();
      kmc.position.set(-120, 0, -55);
      const hexMat = new THREE.MeshStandardMaterial({
        color: 0xe6f0fa, emissive: 0x0ea5e9, emissiveIntensity: 0.42, roughness: 0.22, metalness: 0.45,
      });
      const hexEdge = new THREE.MeshBasicMaterial({ color: 0x00f5d4 });
      const hexSpecs = [
        [-42, 24,  18, 28, 32],
        [ -8, 34,   0, 34, 48],
        [ 32, 28,  14, 26, 38],
        [-22, 18, -26, 22, 24],
        [ 22, 16, -22, 22, 22],
      ];
      for (const [hx, hy, hz, hr, hh] of hexSpecs) {
        const cyl = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.72, hr, hh, 6), hexMat);
        cyl.position.set(hx, hh * 0.5, hz);
        kmc.add(cyl);
        const topGlow = new THREE.Mesh(new THREE.CylinderGeometry(hr * 0.75, hr * 0.75, 1.4, 6), hexEdge);
        topGlow.position.set(hx, hh + 0.5, hz);
        kmc.add(topGlow);
      }
      const kmcTex = circuit._makeSignTexture('高雄流行音樂中心', 'KAOHSIUNG MUSIC CENTER', '#046c4e', '愛河灣珊瑚光影建築');
      const kmcSign = new THREE.Mesh(new THREE.PlaneGeometry(36, 9), new THREE.MeshBasicMaterial({ map: kmcTex, side: THREE.DoubleSide }));
      kmcSign.position.set(0, 56, 0);
      kmc.add(kmcSign);
      g.add(kmc);

      // 4. GREAT HARBOR BRIDGE (大港橋 — White Swept Diagonal Cable-Stayed Bridge Over North Bay!)
      const ghb = new THREE.Group();
      ghb.position.set(-185, 0, -345);
      const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, emissive: 0x38bdf8, emissiveIntensity: 0.28, roughness: 0.22, metalness: 0.35 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(118, 2.2, 11), whiteMat);
      deck.position.set(0, 9.5, 0);
      ghb.add(deck);
      const pylon = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 2.6, 44, 10), whiteMat);
      pylon.position.set(-12, 26, 0);
      pylon.rotation.z = -0.34;
      ghb.add(pylon);
      for (let c = 0; c < 7; c++) {
        const len = 20 + c * 7.5;
        const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, len, 6), cyanTrim);
        cable.position.set(-4 + c * 7.5, 22 - c * 1.1, 0);
        cable.rotation.z = 0.62 + c * 0.06;
        ghb.add(cable);
      }
      g.add(ghb);

      // 5. PORT OF KAOHSIUNG CONTAINER CRANES (紅白巨型貨櫃橋式起重機沿南港碼頭!)
      const craneRed = new THREE.MeshStandardMaterial({ color: 0xe11d1d, emissive: 0x520808, emissiveIntensity: 0.30, roughness: 0.38, metalness: 0.45 });
      const craneWhite = new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.42 });
      for (const cx of [-285, -190, 210, 305]) {
        const cr = new THREE.Group();
        cr.position.set(cx, 0, 292);
        for (const lx of [-8, 8]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(2.2, 42, 2.2), craneRed);
          leg.position.set(lx, 21, 0); cr.add(leg);
        }
        const boom = new THREE.Mesh(new THREE.BoxGeometry(24, 3.2, 54), craneWhite);
        boom.position.set(0, 38, 12); cr.add(boom);
        const topBeam = new THREE.Mesh(new THREE.BoxGeometry(20, 2.4, 10), craneRed);
        topBeam.position.set(0, 44, -2); cr.add(topBeam);
        g.add(cr);
      }

      // 6. CONTINUOUS HOLLOW 3D KAOHSIUNG CROSS-HARBOR UNDERWATER TUNNEL (高雄過港海底隧道 u = 0.445..0.595!)
      buildSplineTunnel(circuit, {
        uStart: 0.445,
        uEnd: 0.595,
        style: 'enclosed',
        titleZh: '高雄過港海底隧道',
        titleEn: 'KAOHSIUNG CROSS-HARBOR TUNNEL',
        portalBg: '#0e7490',
        liningTheme: 'harbor',
        lightColor: 0xd8f8ff,
        accentColor: 0x00e5ff,
        capColor: 0x1a364d,
        capEmissive: 0x071d33,
      });

      // 7. Asia New Bay Urban Skyline (strictly inside land zone z in [-210, +185] and cleared from landmarks & track!)
      circuit._buildTaichung7thSkylineAndTrees([
        { x: 175, z: -75, r: 92 },
        { x: -120, z: -55, r: 85 },
        { x: -185, z: -345, r: 105 },
        { x: 0, z: -520, r: 280 }, // Keep north bay clear
        { x: 0, z:  520, r: 300 }, // Keep south shipping channel clear
      ]);

      return (dt, t) => anim.forEach((fn) => fn(dt, t));
    },
  },

  // =========================================================================
  // 7th CIRCUIT: 宜蘭九彎十八拐 · 魔鬼髮夾山道 (YILAN 9-BENDS TOUGE GP)
  // Real 3D Mountain Elevation Climb (0m -> +60m Shipai Summit -> 0m Downhill!)
  // 9 Numbered 180° Switchback Hairpins, Mountain Convex Mirrors, Sea of Clouds & Guishan Island!
  // =========================================================================
  yilan_9bends: {
    startAnchor: [-260, -345],
    controlPoints: [
      // 100% Flat Jiaoxi Start/Finish & Pit Straight (y = 0)
      [-260,  0, -345], [  20,  0, -345], [ 290,  0, -345], [ 435,  0, -345],
      // Hairpin 1 — East Mountain Climb Entry (y = 0 -> 14m)
      [ 515,  1, -305], [ 510,  9, -220],
      // Hairpin 2 — Terraced Left Switchback (y = 14 -> 26m)
      [ 345, 16, -210], [ 225, 21, -180], [ 220, 26, -105],
      // Hairpin 3 — East Cliff Overlook Right Hairpin (y = 28 -> 41m)
      [ 365, 31,  -85], [ 495, 36,  -55], [ 500, 41,   25],
      // Hairpin 4 — Sea-of-Clouds Left Switchback (y = 43 -> 54m)
      [ 350, 46,   45], [ 215, 50,   88], [ 220, 54,  165],
      // Hairpin 5 -> SHIPAI SUMMIT RIDGE (Elevation +60m!)
      [ 380, 58,  198], [ 435, 60,  290], [ 280, 60,  352], [  75, 60,  352],
      // Hairpin 6 — Devil's Downhill Plunge Starts! (y = 60 -> 40m)
      [-115, 56,  335], [-150, 50,  248], [ -10, 45,  212], [  78, 40,  150],
      // Hairpin 7 — Toucheng Mid-Cliff Switchback (y = 40 -> 22m)
      [  72, 35,   72], [-112, 31,   52], [-260, 27,   26], [-265, 22,  -54],
      // Hairpin 8 — Lower Mountain Hairpin -> Carved Tunnel Descent (y = 22 -> 9m)
      [-115, 18,  -78], [ -15, 14, -124], [ -20,  9, -198],
      // Hairpin 9 — Final Devil's Hairpin Plunging Back to Jiaoxi Plain (y = 9 -> 0m)
      [-180,  5, -210], [-355,  1, -216], [-425,  0, -282], [-365,  0, -345],
    ],
    tunnelZones: [
      { start: 0.878, end: 0.924 }, // 頭城九彎穿山隧道（下坡終段穿山出蘭陽！）
    ],
    landmarks: [
      { id: 'guishan', name: '太平洋龜山島',     x:  120, z: -610, color: '#38bdf8' },
      { id: 'shipai',  name: '石牌縣界高點 +60m', x:  185, z:  352, color: '#ffd016' },
      { id: 'east9',   name: '上山盤旋 4 連髮夾', x:  360, z:  -55, color: '#ff6b4a' },
      { id: 'west9',   name: '下山魔鬼 5 連髮夾', x: -135, z:   55, color: '#ef4444' },
    ],
    corners: [
      { sFrac: 0.168, dir: 'R', name: '第 1 拐 · 礁溪上山起點髮夾',   action: '重煞右切開始陡坡爬升！' },
      { sFrac: 0.251, dir: 'L', name: '第 2 拐 · 蘭陽山壁 180° 左髮夾', action: '大角度左髮夾防內側刮牆' },
      { sFrac: 0.329, dir: 'R', name: '第 3 拐 · 絕壁太平洋右髮夾',   action: '重煞右轉 · 海拔 +36m' },
      { sFrac: 0.410, dir: 'L', name: '第 4 拐 · 雲海之巔左髮夾',     action: '穿過雲海層陡升攻頂！' },
      { sFrac: 0.463, dir: 'R', name: '第 5 拐 · 石牌縣界山頂彎',     action: '衝上 +60m 最高點觀景稜線！' },
      { sFrac: 0.609, dir: 'R', name: '第 6 拐 · 魔鬼下坡首發髮夾',   action: '下坡重力加速 · 提早重煞右切！' },
      { sFrac: 0.684, dir: 'L', name: '第 7 拐 · 頭城斷崖左髮夾',     action: '俯衝左切 · 嚴防高速推頭！' },
      { sFrac: 0.775, dir: 'R', name: '第 8 拐 · 九彎雙疊右髮夾',     action: '180° 陡降右髮夾！' },
      { sFrac: 0.849, dir: 'L', name: '第 9 拐 · 坪林峽谷最終髮夾',   action: '最後左髮夾切入穿山隧道！' },
      { sFrac: 0.955, dir: 'R', name: '礁溪平原終點回頭彎',           action: '衝出山洞全油門殺向終點！' },
    ],
    drsZones: [
      { start: 0.015, end: 0.150, name: 'DRS 1 · 礁溪蘭陽主直道（起跑線 → 第 1 拐）' },
      { start: 0.505, end: 0.578, name: 'DRS 2 · 石牌縣界山頂稜線直道（海拔 +60m）' },
    ],
    sectorNames: [
      'S1 礁溪平原 · 上山第 1–3 拐盤旋爬坡',
      'S2 雲海第 4–5 拐 · 石牌縣界海拔 +60m',
      'S3 魔鬼下坡第 6–9 拐 · 頭城穿山隧道',
    ],
    roadGantries: [
      { u: 0.132, zh: '台 9 線北宜 · 前方九彎十八拐爬坡', en: 'PROVINCIAL HWY 9 · 9-BENDS CLIMB', bg: '#0a6e3d' },
      { u: 0.525, zh: '石牌縣界公園 · 海拔 600m 最高點', en: 'SHIPAI SUMMIT · LANYANG OVERLOOK', bg: '#9c2d19' },
      { u: 0.590, zh: '魔鬼連續下坡髮夾 · 注意提早重煞', en: 'STEEP DOWNHILL HAIRPINS · BRAKE EARLY', bg: '#b80f24' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;
      const anim = [];

      // 1. Pacific Ocean & Iconic GUISHAN ISLAND (龜山島 — Twin Volcanic Turtle Silhouette in NE Pacific!)
      const oceanTex = makeOceanTexture();
      const ocean = new THREE.Mesh(
        new THREE.PlaneGeometry(3000, 1200),
        new THREE.MeshStandardMaterial({ map: oceanTex, roughness: 0.15, metalness: 0.62, emissive: 0x072d50, emissiveIntensity: 0.34 })
      );
      ocean.rotation.x = -Math.PI / 2;
      ocean.position.set(120, -0.12, -990);
      g.add(ocean);

      const turtle = new THREE.Group();
      turtle.position.set(120, 0, -640);
      const islMat = new THREE.MeshStandardMaterial({ color: 0x1d3b34, emissive: 0x091a18, emissiveIntensity: 0.25, roughness: 0.86 });
      // Turtle shell peak (401 Highlands) + Turtle head cliff facing east!
      const shell = new THREE.Mesh(new THREE.ConeGeometry(118, 125, 9), islMat);
      shell.scale.set(1.55, 1.0, 0.85);
      shell.position.set(-20, 56, 0);
      turtle.add(shell);
      const head = new THREE.Mesh(new THREE.ConeGeometry(54, 72, 7), islMat);
      head.scale.set(1.15, 1.0, 0.78);
      head.position.set(138, 32, 12);
      turtle.add(head);
      const tail = new THREE.Mesh(new THREE.ConeGeometry(46, 28, 6), islMat);
      tail.scale.set(1.8, 0.6, 0.65);
      tail.position.set(-165, 10, -8);
      turtle.add(tail);
      g.add(turtle);

      // 2. SHIPAI SUMMIT PAVILION (石牌縣界景觀紅亭 standing beside the +60m ridge overlooking all 9 hairpins!)
      const fSum = circuit.getFrameAtS(0.535 * circuit.totalLength);
      const sumP = fSum.pos.clone().addScaledVector(fSum.right, -(circuit.halfWidth + 13));
      const pav = new THREE.Group();
      pav.position.set(sumP.x, fSum.pos.y, sumP.z);
      pav.rotation.y = Math.atan2(-fSum.tan.x, -fSum.tan.z);
      const deckMat = new THREE.MeshStandardMaterial({ color: 0x5c687a, roughness: 0.65 });
      const redColMat = new THREE.MeshStandardMaterial({ color: 0xb81414, roughness: 0.36 });
      const goldRoofMat = new THREE.MeshStandardMaterial({ color: 0xd99b26, emissive: 0x6b4506, emissiveIntensity: 0.42, roughness: 0.32 });
      const deck = new THREE.Mesh(new THREE.BoxGeometry(18, 2.2, 14), deckMat);
      deck.position.y = -0.8; pav.add(deck);
      // Tall support column anchoring summit overlook deck down to mountain floor
      const deckPier = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 7.5, fSum.pos.y + 2, 10), deckMat);
      deckPier.position.y = -(fSum.pos.y * 0.5 + 1.5); pav.add(deckPier);
      for (const [px, pz] of [[-6, -4], [6, -4], [-6, 4], [6, 4]]) {
        const col = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 6.2, 8), redColMat);
        col.position.set(px, 3.3, pz); pav.add(col);
      }
      const pRoof = new THREE.Mesh(new THREE.ConeGeometry(11.5, 4.6, 4), goldRoofMat);
      pRoof.rotation.y = Math.PI / 4; pRoof.position.y = 8.4; pav.add(pRoof);
      g.add(pav);

      // 3. ICONIC TAIWANESE MOUNTAIN BLIND-CORNER CONVEX TRAFFIC MIRRORS (橘框凸面反光鏡 at ALL 9 hairpins!)
      const poleMat = new THREE.MeshStandardMaterial({ color: 0xdbe5f2, metalness: 0.78, roughness: 0.25 });
      const orangeRimMat = new THREE.MeshBasicMaterial({ color: 0xff5a00 });
      const mirrorGlassMat = new THREE.MeshStandardMaterial({ color: 0xe6f4ff, metalness: 0.96, roughness: 0.04, envMapIntensity: 1.8 });
      const mirrorPoleGeo = new THREE.CylinderGeometry(0.11, 0.14, 4.4, 8);
      const mirrorRimGeo = new THREE.TorusGeometry(0.92, 0.14, 8, 20);
      const mirrorLensGeo = new THREE.SphereGeometry(0.86, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.35);

      for (const corner of circuit.corners) {
        const fa = circuit.getFrameAtS(corner.sFrac * circuit.totalLength);
        const outerSide = corner.dir === 'R' ? -1 : 1;
        const mp = fa.pos.clone().addScaledVector(fa.right, outerSide * (circuit.halfWidth + 2.95));
        const mg = new THREE.Group();
        mg.position.set(mp.x, fa.pos.y, mp.z);
        mg.rotation.y = Math.atan2(-fa.tan.x, -fa.tan.z) + (corner.dir === 'R' ? 0.55 : -0.55);
        const pole = new THREE.Mesh(mirrorPoleGeo, poleMat);
        pole.position.y = 2.2; mg.add(pole);
        const rim = new THREE.Mesh(mirrorRimGeo, orangeRimMat);
        rim.position.set(0, 4.1, 0.12); mg.add(rim);
        const lens = new THREE.Mesh(mirrorLensGeo, mirrorGlassMat);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, 4.1, -0.32); mg.add(lens);
        g.add(mg);
      }

      // 4. CONTINUOUS HOLLOW 3D TOUCHENG MOUNTAIN TUNNEL (頭城九彎穿山隧道 u = 0.878..0.924 on downhill!)
      buildSplineTunnel(circuit, {
        uStart: 0.878,
        uEnd: 0.924,
        style: 'enclosed',
        titleZh: '頭城九彎穿山隧道',
        titleEn: 'TOUCHENG 9-BENDS TUNNEL · YILAN',
        portalBg: '#0a6e3d',
        liningTheme: 'concrete',
        lightColor: 0xffe09c,
        accentColor: 0xffb800,
        capColor: 0x1e4028,
        capEmissive: 0x0a1c10,
      });

      // 5. DRIFTING MOUNTAIN SEA-OF-CLOUDS MIST LAYERS (floating gently across the valley between switchback tiers!)
      const mc = document.createElement('canvas'); mc.width = 256; mc.height = 256;
      const mctx = mc.getContext('2d');
      const mgr = mctx.createRadialGradient(128, 128, 12, 128, 128, 124);
      mgr.addColorStop(0, 'rgba(235, 245, 255, 0.34)');
      mgr.addColorStop(0.55, 'rgba(215, 232, 250, 0.15)');
      mgr.addColorStop(1, 'rgba(200, 220, 245, 0)');
      mctx.fillStyle = mgr; mctx.fillRect(0, 0, 256, 256);
      const mistTex = new THREE.CanvasTexture(mc);
      const mistMat = new THREE.MeshBasicMaterial({ map: mistTex, transparent: true, depthWrite: false, side: THREE.DoubleSide });
      const mistClouds = [];
      for (const [mx, my, mz, mw, mh, ph] of [
        [ 140, 19, -110, 320, 220, 0.0],
        [ 320, 34,   15, 290, 210, 1.4],
        [-110, 22,  140, 310, 220, 2.7],
        [  30, 36,  230, 340, 240, 4.1],
        [-180, 15, -135, 280, 200, 5.2],
      ]) {
        const cm = new THREE.Mesh(new THREE.PlaneGeometry(mw, mh), mistMat);
        cm.rotation.x = -Math.PI / 2;
        cm.position.set(mx, my, mz);
        g.add(cm);
        mistClouds.push({ mesh: cm, baseX: mx, baseY: my, ph });
      }
      anim.push((dt, t) => {
        for (const mcObj of mistClouds) {
          mcObj.mesh.position.x = mcObj.baseX + Math.sin(t * 0.14 + mcObj.ph) * 28;
          mcObj.mesh.position.y = mcObj.baseY + Math.cos(t * 0.22 + mcObj.ph) * 1.4;
        }
      });

      // 6. ROAD-CLEARED Towering Yilan & Xueshan Mountain Ridges Surrounding the Switchback Basin!
      addClearedMountainRange(circuit, [
        [ 760, -180, 195, 260, 1.3, 1.4, 0.2], [ 790,  210, 210, 290, 1.3, 1.3, 0.6],
        [ 520,  640, 220, 310, 1.5, 1.1, 0.3], [ 110,  690, 235, 325, 1.6, 1.1, 0.1],
        [-310,  650, 215, 295, 1.5, 1.1, 0.7], [-660,  320, 205, 275, 1.3, 1.4, 0.4],
        [-710,  -95, 195, 250, 1.2, 1.5, 0.5], [ 110,  -55,  54,  68, 1.1, 0.9, 0.2],
      ], 0x1d3e28, 0x091910);

      circuit._buildBoulevardTreesOnly();
      return (dt, t) => anim.forEach((fn) => fn(dt, t));
    },
  },

  // =========================================================================
  // 8th CIRCUIT: 澎湖跨海大橋 × 雙心石滬離島賽 (PENGHU GREAT BRIDGE GP)
  // Iconic White-and-Turquoise Arched Penghu Great Bridge Spanning Turquoise Coral Sea,
  // Daguoye Columnar Basalt Cliffs, Yuwengdao Lighthouse, Twin-Hearts Stone Weir,
  // 7-Color Xiying Rainbow Bridge, Spinning Zhongtun Wind Turbines & Penghu Fireworks!
  // =========================================================================
  penghu_bridge: {
    startAnchor: [-240, -305],
    controlPoints: [
      // 100% Flat Baisha Island Start/Finish & Pit Straight (通梁海堤大道, y = 0)
      [-240,  0, -305], [  20,  0, -305], [ 260,  0, -305], [ 405,  0, -305],
      // Baisha Approach Sweep -> Penghu Great Bridge North Arch!
      [ 475,  0, -255], [ 485,  2, -165],
      // PENGHU GREAT BRIDGE OVER-THE-SEA ARCH SPAN (y = 0 -> +14m -> 0 across turquoise sea!)
      [ 485,  9,  -45], [ 485, 14,   70], [ 485,  8,  185],
      // Xiyu Island Bridge Exit -> Daguoye Columnar Basalt Cliffs Coastal Sweep!
      [ 460,  1,  280], [ 355,  0,  330], [ 185,  3,  310],
      // Xiyu Basalt S-Curve & Erkan Traditional Coral-Stone Village
      [  55,  6,  235], [ -75,  5,  295], [-220,  2,  325],
      // Yuwengdao White Lighthouse Headland Sweep!
      [-375,  0,  295], [-445,  0,  200],
      // West Ocean Lagoon Causeway past Twin-Hearts Stone Weir & 7-Color Xiying Rainbow Bridge!
      [-435,  4,   65], [-425,  8,  -65], [-430,  3, -185],
      // Baisha Windmill Reef Final Turn -> Flat Start/Finish Grid!
      [-400,  0, -275], [-335,  0, -305],
    ],
    tunnelZones: [],
    landmarks: [
      { id: 'bridge',    name: '澎湖跨海大橋',   x:  485, z:   20, color: '#00e5ff' },
      { id: 'basalt',    name: '大菓葉柱狀玄武岩', x:   55, z:  280, color: '#94a3b8' },
      { id: 'lighthouse',name: '漁翁島白色燈塔', x: -468, z:  315, color: '#ffffff' },
      { id: 'hearts',    name: '七美雙心石滬',   x: -290, z:   25, color: '#00f5b8' },
      { id: 'rainbow',   name: '西瀛虹橋花火',   x: -428, z:  -65, color: '#ff6b4a' },
    ],
    corners: [
      { sFrac: 0.250, dir: 'R', name: '白沙通梁彎 → 澎湖跨海大橋',   action: '高速右切衝進跨海拱門！' },
      { sFrac: 0.432, dir: 'R', name: '西嶼橋頭出橋彎',               action: '下橋重煞右轉進入西嶼島' },
      { sFrac: 0.584, dir: 'L', name: '大菓葉柱狀玄武岩 S 彎',       action: '貼崖左切玄武岩海景彎！' },
      { sFrac: 0.758, dir: 'R', name: '漁翁島白色燈塔海角彎',         action: '繞過純白燈塔衝上西瀛虹橋' },
      { sFrac: 0.944, dir: 'R', name: '中屯風車海濱終點彎',           action: '全油門出彎殺回通梁 DRS 直道！' },
    ],
    drsZones: [
      { start: 0.015, end: 0.215, name: 'DRS 1 · 白沙通梁海堤大道（中屯風車 → 跨海大橋）' },
      { start: 0.285, end: 0.405, name: 'DRS 2 · 澎湖跨海大橋海上極速段（+14m 跨海主橋！）' },
    ],
    sectorNames: [
      'S1 白沙通梁海堤 · 澎湖跨海大橋海上主橋',
      'S2 西嶼大菓葉玄武岩 · 二崁古厝聚落',
      'S3 漁翁島燈塔 · 雙心石滬 × 西瀛虹橋',
    ],
    roadGantries: [
      { u: 0.195, zh: '縣道 203 · 前方澎湖跨海大橋', en: 'PENGHU GREAT BRIDGE AHEAD · BAISHA → XIYU', bg: '#057a70' },
      { u: 0.525, zh: '西嶼大菓葉 · 柱狀玄武岩海岸', en: 'DAGUOYE COLUMNAR BASALT CLIFFS', bg: '#0b4f8c' },
      { u: 0.790, zh: '西瀛虹橋 · 右眺雙心石滬海灣', en: 'XIYING RAINBOW BRIDGE · TWIN HEARTS WEIR', bg: '#0b4f8c' },
    ],
    buildScenery(circuit) {
      const g = circuit.group;
      const anim = [];

      // 1. CRYSTAL-CLEAR TURQUOISE PENGHU CORAL SEA (endless sparkling lagoon & outer Taiwan Strait!)
      const sc = document.createElement('canvas'); sc.width = 512; sc.height = 512;
      const sg = sc.getContext('2d');
      const sgr = sg.createLinearGradient(0, 0, 512, 512);
      sgr.addColorStop(0.0, '#075885');
      sgr.addColorStop(0.35, '#0b86ad');
      sgr.addColorStop(0.65, '#17b5bc');
      sgr.addColorStop(1.0, '#0a6c96');
      sg.fillStyle = sgr; sg.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 120; i++) {
        sg.fillStyle = `rgba(215, 252, 255, ${0.09 + (i % 4) * 0.04})`;
        sg.fillRect((i * 73) % 480, (i * 41) % 480, 22 + (i % 30), 2.5);
      }
      const seaTex = new THREE.CanvasTexture(sc);
      seaTex.wrapS = seaTex.wrapT = THREE.RepeatWrapping;
      seaTex.repeat.set(14, 14);
      seaTex.colorSpace = THREE.SRGBColorSpace;
      const seaMat = new THREE.MeshStandardMaterial({
        map: seaTex, roughness: 0.14, metalness: 0.58,
        emissive: 0x063d58, emissiveIntensity: 0.32,
      });
      const sea = new THREE.Mesh(new THREE.PlaneGeometry(3400, 3400), seaMat);
      sea.rotation.x = -Math.PI / 2;
      sea.position.y = -0.18;
      g.add(sea);
      anim.push((dt) => {
        seaTex.offset.x = (seaTex.offset.x + dt * 0.015) % 1;
        seaTex.offset.y = (seaTex.offset.y + dt * 0.008) % 1;
      });

      // 2. BAISHA ISLAND (North) & XIYU ISLAND (South) Golden Coral-Sand & Volcanic-Grass Landmasses!
      const sandMat = new THREE.MeshStandardMaterial({ color: 0xdcc391, roughness: 0.86, metalness: 0.04 });
      const turfMat = new THREE.MeshStandardMaterial({ color: 0x3b6334, emissive: 0x102210, emissiveIntensity: 0.18, roughness: 0.88 });
      const buildIsland = (cx, cz, rx, rz) => {
        const beach = new THREE.Mesh(new THREE.CylinderGeometry(1, 1.07, 0.42, 32), sandMat);
        beach.scale.set(rx, 1, rz);
        beach.position.set(cx, -0.22, cz);
        g.add(beach);
        const land = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.96, 0.52, 32), turfMat);
        land.scale.set(rx, 1, rz);
        land.position.set(cx, -0.20, cz);
        g.add(land);
      };
      // North Island: Baisha (白沙島 — cleanly supports Start/Finish straight, Pit Lane & Wind Turbines)
      buildIsland(40, -318, 535, 138);
      // South Island: Xiyu (西嶼島 — cleanly supports Basalt Cliffs, Erkan Village & Yuwengdao Lighthouse)
      buildIsland(20,  318, 530, 148);

      // 3. ICONIC WHITE-AND-TURQUOISE "澎湖跨海大橋" ARCHED ENTRANCE PORTALS AT BOTH BRIDGE HEADS!
      const whiteBridgeMat = new THREE.MeshStandardMaterial({ color: 0xf4f8fc, roughness: 0.30, metalness: 0.15 });
      const turqMat = new THREE.MeshStandardMaterial({ color: 0x00a896, emissive: 0x005c52, emissiveIntensity: 0.38, roughness: 0.28, metalness: 0.25 });
      const buildPenghuArchGate = (uPos, labelSub) => {
        const f = circuit.getFrameAtS(uPos * circuit.totalLength);
        const ag = new THREE.Group();
        ag.position.set(f.pos.x, f.pos.y, f.pos.z);
        ag.rotation.y = Math.atan2(-f.tan.x, -f.tan.z);
        const span = circuit.halfWidth + 2.4; // 11.4m half-span -> completely outside road barriers!
        // Flared iconic white concrete portal piers
        for (const sgn of [-1, 1]) {
          const pier = new THREE.Mesh(new THREE.BoxGeometry(1.9, 10.6, 2.2), whiteBridgeMat);
          pier.position.set(sgn * span, 5.3, 0);
          ag.add(pier);
          const trim = new THREE.Mesh(new THREE.BoxGeometry(2.05, 0.55, 2.35), turqMat);
          trim.position.set(sgn * span, 10.4, 0);
          ag.add(trim);
        }
        // Signature Semicircular Penghu Great Bridge White Arch Crown + Turquoise Inner Rib!
        const outerArch = new THREE.Mesh(new THREE.TorusGeometry(span, 0.92, 10, 32, Math.PI), whiteBridgeMat);
        outerArch.position.set(0, 9.6, 0);
        ag.add(outerArch);
        const innerArch = new THREE.Mesh(new THREE.TorusGeometry(span - 0.95, 0.32, 8, 32, Math.PI), turqMat);
        innerArch.position.set(0, 9.6, 0);
        ag.add(innerArch);
        // Solid white concrete cross-beam tying the arch piers together behind the official bridge plaque!
        const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(span * 2.0, 2.2, 1.5), whiteBridgeMat);
        crossBeam.position.set(0, 11.2, 0);
        ag.add(crossBeam);
        // Official "澎湖跨海大橋" Plaque Spanning the Portal Crown
        const pTex = circuit._makeSignTexture('澎湖跨海大橋', 'PENGHU GREAT BRIDGE · 2,494m', '#056e64', labelSub, false);
        const plaque = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 3.2), new THREE.MeshBasicMaterial({ map: pTex, side: THREE.DoubleSide }));
        plaque.position.set(0, 11.2, 0.95);
        ag.add(plaque);
        const plaqueB = plaque.clone();
        plaqueB.position.z = -0.95; plaqueB.rotation.y = Math.PI;
        ag.add(plaqueB);
        g.add(ag);
      };
      buildPenghuArchGate(0.278, '白沙通梁橋頭 · BAISHA ENTRY');
      buildPenghuArchGate(0.415, '西嶼漁翁橋頭 · XIYU EXIT');

      // Central Penghu Bridge High-Span Twin Steel Arches & Suspension Hangers (u = 0.315..0.378 over +14m crest!)
      const fMidBr = circuit.getFrameAtS(0.346 * circuit.totalLength);
      const midSpan = new THREE.Group();
      midSpan.position.set(fMidBr.pos.x, fMidBr.pos.y, fMidBr.pos.z);
      midSpan.rotation.y = Math.atan2(-fMidBr.tan.x, -fMidBr.tan.z);
      for (const sgn of [-1, 1]) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(48, 0.85, 10, 36, Math.PI), whiteBridgeMat);
        rib.rotation.y = Math.PI / 2;
        rib.scale.set(1.0, 0.42, 1.0);
        rib.position.set(sgn * (circuit.halfWidth + 2.1), -0.5, 0);
        midSpan.add(rib);
        const turqRib = new THREE.Mesh(new THREE.TorusGeometry(46.8, 0.32, 8, 36, Math.PI), turqMat);
        turqRib.rotation.y = Math.PI / 2;
        turqRib.scale.set(1.0, 0.42, 1.0);
        turqRib.position.set(sgn * (circuit.halfWidth + 2.1), -0.5, 0);
        midSpan.add(turqRib);
      }
      for (const bz of [-28, -14, 0, 14, 28]) {
        const hArc = Math.sqrt(Math.max(10, 48 * 48 - bz * bz)) * 0.42;
        const tie = new THREE.Mesh(new THREE.BoxGeometry((circuit.halfWidth + 2.1) * 2, 0.45, 0.45), whiteBridgeMat);
        tie.position.set(0, hArc - 0.5, bz);
        midSpan.add(tie);
      }
      g.add(midSpan);

      // 4. DAGUOYE HEXAGONAL COLUMNAR BASALT CLIFFS (大菓葉柱狀玄武岩 framing the Xiyu S-Curve!)
      const basaltMat = new THREE.MeshStandardMaterial({ color: 0x353c45, emissive: 0x12161c, emissiveIntensity: 0.20, roughness: 0.82, metalness: 0.15 });
      const hexColGeo = new THREE.CylinderGeometry(3.2, 3.4, 1, 6);
      const basaltCols = [];
      const bd = new THREE.Object3D();
      const cliffClusters = [
        { cx: 195, cz: 390, n: 18, spreadX: 95, spreadZ: 22, baseH: 34 },
        { cx:  45, cz: 175, n: 14, spreadX: 64, spreadZ: 24, baseH: 28 },
        { cx: -120, cz: 388, n: 16, spreadX: 85, spreadZ: 22, baseH: 32 },
      ];
      let bSeed = 91;
      const bRand = () => { bSeed = (bSeed * 16807) % 2147483647; return (bSeed - 1) / 2147483646; };
      for (const cl of cliffClusters) {
        for (let k = 0; k < cl.n; k++) {
          const h = cl.baseH * (0.55 + bRand() * 0.72);
          const x = cl.cx + (k / (cl.n - 1) - 0.5) * cl.spreadX + (bRand() - 0.5) * 6;
          const z = cl.cz + (bRand() - 0.5) * cl.spreadZ;
          bd.position.set(x, h * 0.5 - 0.5, z);
          bd.rotation.set(0, bRand() * Math.PI, 0);
          bd.scale.set(0.85 + bRand() * 0.65, h, 0.85 + bRand() * 0.65);
          bd.updateMatrix();
          basaltCols.push(bd.matrix.clone());
        }
      }
      const basaltIM = new THREE.InstancedMesh(hexColGeo, basaltMat, basaltCols.length);
      basaltCols.forEach((m, idx) => basaltIM.setMatrixAt(idx, m));
      basaltIM.instanceMatrix.needsUpdate = true;
      g.add(basaltIM);

      // 5. YUWENGDAO SNOW-WHITE LIGHTHOUSE + ROTATING BEAM (漁翁島燈塔 on SW Xiyu Headland!)
      const lh = new THREE.Group();
      lh.position.set(-468, 0, 322);
      const lhBase = new THREE.Mesh(new THREE.BoxGeometry(24, 6.5, 16), whiteBridgeMat);
      lhBase.position.y = 3.25; lh.add(lhBase);
      const lhTower = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 3.8, 34, 14), whiteBridgeMat);
      lhTower.position.y = 17; lh.add(lhTower);
      const lhCap = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 3.8, 12), new THREE.MeshStandardMaterial({ color: 0x1c2533, roughness: 0.4 }));
      lhCap.position.y = 35.5; lh.add(lhCap);
      const lhLamp = new THREE.Mesh(new THREE.SphereGeometry(2.2, 12, 12), new THREE.MeshBasicMaterial({ color: 0xfff3a8 }));
      lhLamp.position.y = 36.2; lh.add(lhLamp);
      // Sweeping translucent volumetric lighthouse beam
      const beamGroup = new THREE.Group();
      beamGroup.position.y = 36.2;
      const beamMat = new THREE.MeshBasicMaterial({ color: 0xfff3b8, transparent: true, opacity: 0.22, depthWrite: false, side: THREE.DoubleSide });
      const beamCone = new THREE.Mesh(new THREE.ConeGeometry(16, 150, 12, 1, true), beamMat);
      beamCone.rotation.z = Math.PI / 2;
      beamCone.position.x = 75;
      beamGroup.add(beamCone);
      lh.add(beamGroup);
      g.add(lh);
      anim.push((dt) => { beamGroup.rotation.y += dt * 0.65; });

      // 6. ERKAN CORAL-STONE TRADITIONAL RED-TILE VILLAGE (二崁古厝 on Xiyu Island!)
      const erkan = new THREE.Group();
      erkan.position.set(220, 0, 225);
      const coralWall = new THREE.MeshStandardMaterial({ color: 0xd9cbb0, roughness: 0.85 });
      const redTile = new THREE.MeshStandardMaterial({ color: 0xb83424, roughness: 0.65 });
      for (const [hx, hz, ry] of [[-26, 0, 0], [0, 8, 0.1], [26, -4, -0.08], [-12, 24, 0.05], [18, 22, -0.05]]) {
        const h = new THREE.Mesh(new THREE.BoxGeometry(16, 5.2, 11), coralWall);
        h.position.set(hx, 2.6, hz); h.rotation.y = ry; erkan.add(h);
        const r = new THREE.Mesh(new THREE.ConeGeometry(11.5, 4.2, 4), redTile);
        r.position.set(hx, 7.2, hz); r.rotation.y = ry + Math.PI / 4; r.scale.set(1.25, 1, 0.92); erkan.add(r);
      }
      g.add(erkan);

      // 7. ICONIC TWIN-HEARTS STONE WEIR (七美雙心石滬 shimmering in emerald-turquoise shallow reef!)
      const weir = new THREE.Group();
      weir.position.set(-285, 0.08, 28);
      weir.rotation.y = 0.45;
      const shallowReef = new THREE.Mesh(
        new THREE.CircleGeometry(78, 32),
        new THREE.MeshBasicMaterial({ color: 0x3ef0d8, transparent: true, opacity: 0.32, depthWrite: false })
      );
      shallowReef.rotation.x = -Math.PI / 2;
      shallowReef.position.y = -0.14;
      weir.add(shallowReef);

      const weirStoneMat = new THREE.MeshStandardMaterial({ color: 0x262e38, roughness: 0.90 });
      const foamMat = new THREE.MeshBasicMaterial({ color: 0xe6ffff, transparent: true, opacity: 0.58 });
      const addHeartRing = (scale, offsetZ, count) => {
        for (let k = 0; k < count; k++) {
          const t = (k / count) * Math.PI * 2;
          // Classic smooth parametric heart curve!
          const hx = 16 * Math.pow(Math.sin(t), 3) * scale;
          const hz = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) * scale + offsetZ;
          const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(2.1 * (0.7 + scale * 0.14), 0), weirStoneMat);
          rock.scale.set(1.2, 0.55, 1.2);
          rock.position.set(hx, 0.38, hz);
          weir.add(rock);
          if (k % 2 === 0) {
            const fm = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.7, 8), foamMat);
            fm.rotation.x = -Math.PI / 2;
            fm.position.set(hx, 0.02, hz);
            weir.add(fm);
          }
        }
      };
      addHeartRing(2.9, 0, 56);    // Outer large volcanic basalt heart!
      addHeartRing(1.55, 4, 34);   // Inner classic second heart!
      g.add(weir);

      // 8. GLOWING 7-COLOR XIYING RAINBOW ARCH BRIDGE (西瀛虹橋 arching dramatically over the West Lagoon Causeway!)
      const fRb = circuit.getFrameAtS(0.858 * circuit.totalLength);
      const rb = new THREE.Group();
      rb.position.set(fRb.pos.x, fRb.pos.y, fRb.pos.z);
      rb.rotation.y = Math.atan2(-fRb.tan.x, -fRb.tan.z);
      const rainbowHex = [0xff2424, 0xff8800, 0xffd016, 0x00f57a, 0x00c2ff, 0x3b6cff, 0xb042ff];
      for (let c = 0; c < rainbowHex.length; c++) {
        const rMat = new THREE.MeshBasicMaterial({ color: rainbowHex[c] });
        const rad = 22.0 - c * 0.62;
        for (const sgn of [-1, 1]) {
          const arc = new THREE.Mesh(new THREE.TorusGeometry(rad, 0.30, 8, 36, Math.PI), rMat);
          arc.rotation.y = Math.PI / 2;
          arc.position.set(sgn * (circuit.halfWidth + 2.1), -0.4, 0);
          rb.add(arc);
        }
      }
      // Overhead glowing rainbow crown arch spanning across the road!
      for (let c = 0; c < rainbowHex.length; c++) {
        const rMat = new THREE.MeshBasicMaterial({ color: rainbowHex[c] });
        const crossArc = new THREE.Mesh(new THREE.TorusGeometry(circuit.halfWidth + 2.8 + c * 0.42, 0.24, 8, 32, Math.PI), rMat);
        crossArc.position.set(0, 7.2, 0);
        rb.add(crossArc);
      }
      g.add(rb);

      // 9. ZHONGTUN SPINNING WHITE COASTAL WIND TURBINES (中屯風車群 along Baisha North Reef!)
      const bladesList = [];
      for (const [wx, wz] of [[-260, -395], [-140, -405], [-15, -400], [115, -405], [240, -395]]) {
        const wt = new THREE.Group();
        wt.position.set(wx, 0, wz);
        const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.85, 58, 10), whiteBridgeMat);
        mast.position.y = 29; wt.add(mast);
        const hub = new THREE.Group();
        hub.position.set(0, 58, 2.2);
        const nose = new THREE.Mesh(new THREE.SphereGeometry(2.1, 10, 10), whiteBridgeMat);
        hub.add(nose);
        for (let b = 0; b < 3; b++) {
          const bl = new THREE.Mesh(new THREE.BoxGeometry(1.4, 24, 0.38), whiteBridgeMat);
          const ang = (b * Math.PI * 2) / 3;
          bl.position.set(Math.sin(ang) * 12, Math.cos(ang) * 12, 0);
          bl.rotation.z = -ang;
          hub.add(bl);
        }
        wt.add(hub);
        g.add(wt);
        bladesList.push({ hub, spd: 0.95 + (wx % 3) * 0.12 });
      }
      anim.push((dt) => {
        for (const bl of bladesList) bl.hub.rotation.z -= dt * bl.spd;
      });

      // 10. ANIMATED PENGHU INTERNATIONAL FIREWORKS FESTIVAL BURSTS OVER THE LAGOON!
      const fwCols = [0xff4d6d, 0x00f5ff, 0xffd016, 0x38ff8c, 0xc77dff];
      const fireworks = [];
      for (let f = 0; f < 5; f++) {
        const fg = new THREE.Group();
        fg.position.set(-220 + f * 120, 95 + (f % 3) * 26, -10 + (f % 2) * 80);
        const mat = new THREE.MeshBasicMaterial({ color: fwCols[f], transparent: true, opacity: 0.85 });
        const rays = [];
        for (let r = 0; r < 14; r++) {
          const phi = Math.acos(1 - (2 * (r + 0.5)) / 14);
          const theta = Math.PI * (1 + Math.sqrt(5)) * r;
          const dir = new THREE.Vector3(Math.sin(phi) * Math.cos(theta), Math.cos(phi), Math.sin(phi) * Math.sin(theta));
          const dot = new THREE.Mesh(new THREE.SphereGeometry(1.45, 6, 6), mat);
          fg.add(dot);
          rays.push({ dot, dir });
        }
        g.add(fg);
        fireworks.push({ fg, mat, rays, phase: f * 1.35 });
      }
      anim.push((dt, t) => {
        for (const fw of fireworks) {
          const cyc = ((t * 0.42 + fw.phase) % 1.0);
          const rad = Math.pow(cyc, 0.55) * 34;
          const drop = cyc * cyc * 10;
          fw.mat.opacity = cyc < 0.15 ? (cyc / 0.15) * 0.92 : Math.max(0, (1 - cyc) * 0.95);
          for (const r of fw.rays) {
            r.dot.position.set(r.dir.x * rad, r.dir.y * rad - drop, r.dir.z * rad);
          }
        }
      });

      // 11. White Sailing Yachts Gliding Across the Turquoise Penghu Bay
      const sailMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4, side: THREE.DoubleSide });
      const hullMat = new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.35 });
      const boats = [];
      for (const [bx, bz, ry] of [[180, -60, 0.3], [290, 85, -0.5], [-120, -110, 0.8], [60, 40, -0.2]]) {
        const bt = new THREE.Group();
        bt.position.set(bx, 0.3, bz); bt.rotation.y = ry;
        const hull = new THREE.Mesh(new THREE.BoxGeometry(3.8, 1.4, 11.5), hullMat);
        bt.add(hull);
        const sail = new THREE.Mesh(new THREE.ConeGeometry(4.2, 13.5, 3), sailMat);
        sail.scale.set(0.25, 1, 1.15); sail.position.set(0, 7.6, -0.5); bt.add(sail);
        g.add(bt);
        boats.push({ bt, baseY: 0.3, ph: bx * 0.05 });
      }
      anim.push((dt, t) => {
        for (const b of boats) {
          b.bt.position.y = b.baseY + Math.sin(t * 2.1 + b.ph) * 0.32;
          b.bt.rotation.z = Math.sin(t * 1.6 + b.ph) * 0.06;
        }
      });

      circuit._buildBoulevardTreesOnly();
      return (dt, t) => anim.forEach((fn) => fn(dt, t));
    },
  },
};
