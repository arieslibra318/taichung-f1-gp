// TAICHUNG GP — Blender GLB Model Bank, Livery Rig, Arcade-Sim F1 Physics & AI
import * as THREE from '../vendor/three.module.js';
import { VEHICLES, TIRES } from './config.js?v=pit16';
import { ImpactFX, initBody, resetBody, stepBody, collideWall, recover, SURFACES } from './impact.js?v=pit16';
import { bakeTemplate, assemble, farGeometry, CarBody } from './carbake.js?v=pit16';
import { paintify, tyreMaterial, addWheelOverlays, makeBoost } from './carlook.js?v=pit16';

// ==================== PROCEDURAL AAA AUTOMOTIVE PBR MATERIAL LAB ====================
// Generates high-resolution metallic micro-flake clearcoat normals, 2x2 diagonal twill carbon weave,
// brushed billet metal grain, vulcanized tire rubber, cross-drilled brake rotors, grounding AO shadow & light flares!
let _autoLab = null;
const BLACK = new THREE.Color(0, 0, 0);
function getAutoMaterialLab() {
  if (_autoLab) return _autoLab;

  // 1. Seamless 256x256 Metallic Micro-Flake Normal Map (breaks flat plastic sheen into automotive pearlescent paint!)
  const makeFlakeNormal = () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    const d = img.data;
    let s = 4201;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let i = 0; i < 256 * 256; i++) {
      const nx = (rnd() - 0.5) * 48;
      const ny = (rnd() - 0.5) * 48;
      d[i * 4 + 0] = Math.round(128 + nx);
      d[i * 4 + 1] = Math.round(128 + ny);
      d[i * 4 + 2] = 248;
      d[i * 4 + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 14);
    return t;
  };

  // 2. Seamless 256x256 2x2 Diagonal Twill Carbon Fiber (Albedo + Embossed Normal + Roughness)
  const makeCarbonMaps = () => {
    const sz = 256;
    const ca = document.createElement('canvas'); ca.width = ca.height = sz;
    const ga = ca.getContext('2d');
    const cn = document.createElement('canvas'); cn.width = cn.height = sz;
    const gn = cn.getContext('2d');
    const cr = document.createElement('canvas'); cr.width = cr.height = sz;
    const gr = cr.getContext('2d');

    const imgA = ga.createImageData(sz, sz);
    const imgN = gn.createImageData(sz, sz);
    const imgR = gr.createImageData(sz, sz);
    const cell = 8; // 32 weaves across tile

    for (let y = 0; y < sz; y++) {
      for (let x = 0; x < sz; x++) {
        const cx = Math.floor(x / cell);
        const cy = Math.floor(y / cell);
        const lx = (x % cell) / cell;
        const ly = (y % cell) / cell;
        // 2x2 diagonal twill rule: 2 warp over, 2 weft over shifted diagonally
        const phase = (cx + cy) % 4;
        const isWarp = phase < 2;
        const arch = isWarp ? Math.sin(lx * Math.PI) : Math.sin(ly * Math.PI);
        const cross = isWarp ? Math.sin(ly * Math.PI) : Math.sin(lx * Math.PI);
        const shade = isWarp ? (26 + arch * 34 + cross * 8) : (16 + arch * 22 + cross * 6);
        const idx = (y * sz + x) * 4;

        imgA.data[idx + 0] = Math.round(shade * 0.96);
        imgA.data[idx + 1] = Math.round(shade * 1.00);
        imgA.data[idx + 2] = Math.round(shade * 1.12);
        imgA.data[idx + 3] = 255;

        const dnx = isWarp ? Math.cos(lx * Math.PI) * 52 : (Math.cos(lx * Math.PI) * 14);
        const dny = isWarp ? (Math.cos(ly * Math.PI) * 14) : Math.cos(ly * Math.PI) * 52;
        imgN.data[idx + 0] = Math.round(128 + dnx);
        imgN.data[idx + 1] = Math.round(128 + dny);
        imgN.data[idx + 2] = 236;
        imgN.data[idx + 3] = 255;

        const rVal = Math.round(isWarp ? (64 + (1 - arch) * 45) : (98 + (1 - arch) * 50));
        imgR.data[idx + 0] = imgR.data[idx + 1] = imgR.data[idx + 2] = rVal;
        imgR.data[idx + 3] = 255;
      }
    }
    ga.putImageData(imgA, 0, 0);
    gn.putImageData(imgN, 0, 0);
    gr.putImageData(imgR, 0, 0);

    const wrap = (cvs, srgb = false) => {
      const t = new THREE.CanvasTexture(cvs);
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(12, 12);
      if (srgb) t.colorSpace = THREE.SRGBColorSpace;
      return t;
    };
    return { map: wrap(ca, true), normalMap: wrap(cn), roughnessMap: wrap(cr) };
  };

  // 3. Brushed Machined Alloy / Titanium Normal Map
  const makeBrushedNormal = () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, 256, 256);
    for (let y = 0; y < 256; y++) {
      const v = 128 + Math.round((Math.sin(y * 1.9) * 14) + ((y * 37 % 19) - 9));
      g.fillStyle = `rgb(128,${v},245)`;
      g.fillRect(0, y, 256, 1);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(6, 6);
    return t;
  };

  // 4. Grained Matte Motorsport Tire Rubber Normal + Roughness
  const makeTireMaps = () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    const img = g.createImageData(256, 256);
    let s = 9187;
    const rnd = () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
    for (let y = 0; y < 256; y++) {
      const rib = (y % 16 < 2) ? -22 : 0;
      for (let x = 0; x < 256; x++) {
        const i = (y * 256 + x) * 4;
        img.data[i + 0] = Math.round(128 + (rnd() - 0.5) * 44);
        img.data[i + 1] = Math.round(128 + (rnd() - 0.5) * 44 + rib);
        img.data[i + 2] = 240;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(8, 8);
    return t;
  };

  // 5. Cross-Drilled Carbon-Ceramic Brake Rotor Albedo
  const makeBrakeDiscTex = () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = '#5c6472'; g.fillRect(0, 0, 256, 256);
    // Concentric brake pad wear scoring grooves
    for (let r = 18; r < 126; r += 3) {
      g.strokeStyle = r % 6 === 0 ? 'rgba(30,34,42,0.55)' : 'rgba(175,186,204,0.35)';
      g.lineWidth = 1.4;
      g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.stroke();
    }
    // Cross-drilled ventilation holes
    g.fillStyle = '#14171e';
    for (let a = 0; a < 18; a++) {
      const ang = (a / 18) * Math.PI * 2;
      for (let k = 0; k < 4; k++) {
        const rr = 58 + k * 14;
        const aa = ang + k * 0.08;
        g.beginPath();
        g.arc(128 + Math.cos(aa) * rr, 128 + Math.sin(aa) * rr, 2.6, 0, Math.PI * 2);
        g.fill();
      }
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  // 6. Feathered Under-Car Grounding AO Contact Shadow Map (plants car firmly onto wet tarmac!)
  const makeAOShadowTex = () => {
    const c = document.createElement('canvas'); c.width = 256; c.height = 512;
    const g = c.getContext('2d');
    g.clearRect(0, 0, 256, 512);
    // Soft broad chassis shadow
    const gr = g.createRadialGradient(128, 256, 26, 128, 256, 124);
    gr.addColorStop(0.00, 'rgba(0,0,0,0.88)');
    gr.addColorStop(0.55, 'rgba(0,0,0,0.62)');
    gr.addColorStop(0.82, 'rgba(0,0,0,0.22)');
    gr.addColorStop(1.00, 'rgba(0,0,0,0.00)');
    g.save();
    g.translate(128, 256);
    g.scale(0.88, 1.85);
    g.fillStyle = gr;
    g.beginPath(); g.arc(0, 0, 124, 0, Math.PI * 2); g.fill();
    g.restore();
    // Deep contact shadows directly under the 4 tire footprints
    for (const [tx, ty] of [[52, 120], [204, 120], [48, 392], [208, 392]]) {
      const wg = g.createRadialGradient(tx, ty, 6, tx, ty, 38);
      wg.addColorStop(0, 'rgba(0,0,0,0.92)');
      wg.addColorStop(1, 'rgba(0,0,0,0.0)');
      g.fillStyle = wg;
      g.beginPath(); g.arc(tx, ty, 38, 0, Math.PI * 2); g.fill();
    }
    const t = new THREE.CanvasTexture(c);
    return t;
  };

  // 7. Optical Red Brake-Light Flare Sprite, Warm Headlight Road Cone & Exhaust Blue-Orange Flame!
  const makeRadialFlare = (stops) => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 128;
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 2, 64, 64, 62);
    for (const [p, col] of stops) gr.addColorStop(p, col);
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const makeHeadlightBeam = () => {
    const c = document.createElement('canvas'); c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(64, 256, 64, 0);
    gr.addColorStop(0.00, 'rgba(235,246,255,0.44)');
    gr.addColorStop(0.35, 'rgba(215,236,255,0.20)');
    gr.addColorStop(0.78, 'rgba(180,215,255,0.05)');
    gr.addColorStop(1.00, 'rgba(180,215,255,0.00)');
    g.fillStyle = gr;
    g.beginPath();
    g.moveTo(46, 256); g.lineTo(82, 256);
    g.lineTo(124, 0); g.lineTo(4, 0);
    g.closePath(); g.fill();
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  _autoLab = {
    paintFlakeNormal: makeFlakeNormal(),
    carbon: makeCarbonMaps(),
    brushedNormal: makeBrushedNormal(),
    tireNormal: makeTireMaps(),
    brakeDiscMap: makeBrakeDiscTex(),
    aoShadowTex: makeAOShadowTex(),
    brakeFlareTex: makeRadialFlare([
      [0.0, 'rgba(255,140,120,0.95)'],
      [0.22, 'rgba(255,20,12,0.72)'],
      [0.58, 'rgba(180,0,8,0.20)'],
      [1.0, 'rgba(120,0,0,0.0)'],
    ]),
    exhaustFlameTex: makeRadialFlare([
      [0.0, 'rgba(190,235,255,1.0)'],
      [0.25, 'rgba(90,185,255,0.85)'],
      [0.58, 'rgba(255,130,30,0.52)'],
      [1.0, 'rgba(255,40,0,0.0)'],
    ]),
    headlightBeamTex: makeHeadlightBeam(),
  };
  return _autoLab;
}

function upgradeAutomotiveMaterial(orig, { liveryTargets, emissiveTargets, stripeTargets, liv, tire, lab, wear }) {
  const name = orig.name || '';
  const hasTex = !!orig.map;
  const isLivery = liveryTargets.includes(name);
  const isEmissiveLivery = !!(liv.glow && emissiveTargets.includes(name));
  const isTireStripe = stripeTargets.includes(name);

  // 0. PRIORITY #1: Player-Selected Team Livery Paint (checked FIRST so no metal/rim/tex rule can ever override it!)
  if (isLivery) {
    const col = new THREE.Color(liv.color);
    const isPearlOrSilver = /SilverPearl|Stealth/i.test(name);
    const isPapaya = /Papaya/i.test(name);
    return paintify(new THREE.MeshPhysicalMaterial({
      name,
      color: col,
      metalness: isPearlOrSilver ? 0.62 : 0.10, // 底漆偏非金屬，顏色才不會被藍天反射染偏
      roughness: isPearlOrSilver ? 0.30 : 0.36,
      normalMap: lab.paintFlakeNormal,
      normalScale: new THREE.Vector2(0.05, 0.05),
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: isPearlOrSilver ? 1.25 : 1.05,
    }), wear);
  }

  // 0b. PRIORITY #2: Livery Emissive Neon Glow (e.g. NEON-X 2035 Cyan/Purple/Red/Lime energy strips!)
  if (isEmissiveLivery) {
    const cm = orig.clone();
    cm.color.set(liv.glow);
    if (cm.emissive) cm.emissive.set(liv.glow);
    cm.roughness = 0.06;
    cm.envMapIntensity = 2.0;
    return cm;
  }

  // 0c. PRIORITY #3: Tire Compound Sidewall Stripe (Soft Red / Medium Yellow / Hard White!)
  if (isTireStripe) {
    const cm = orig.clone();
    cm.color.set(tire.color);
    cm.roughness = 0.42;
    return cm;
  }

  // 1. Preserve packed image decals (JPS, #15, ELF, OLYMPUS, RECARO, GOODYEAR, Shields, Dash Screens) under glossy clearcoat!
  if (/Dec|Shield|Dash|Screen|HUD/i.test(name)) {
    const cm = orig.clone();
    cm.envMapIntensity = 1.45;
    if (cm.roughness !== undefined) cm.roughness = Math.min(cm.roughness, 0.22);
    return cm;
  }

  // 2. Deep Ruby Crimson Taillights & Blinking FIA Rain Lights (NEVER wash out to yellow under ACESFilmic!)
  if (/Taillight|TailLED|TailBar|PulseTail|TailCrimson|RainLight|RainLgt|RainLED|EndplateLED|CenterBrake|CenterRain|_Rain$/i.test(name)) {
    const cm = new THREE.MeshPhysicalMaterial({
      name,
      color: new THREE.Color(0x6b0005),
      emissive: new THREE.Color(0xe60008),
      emissiveIntensity: 1.25,
      roughness: 0.06,
      metalness: 0.05,
      clearcoat: 1.0,
      clearcoatRoughness: 0.02,
      envMapIntensity: 1.8,
    });
    cm.userData.role = /Rain|EndplateLED|CenterBrake|CenterRain/i.test(name) ? 'rainlight' : 'taillight';
    return cm;
  }

  // 2b. Crystal Clear Polycarbonate Headlight Cover Lenses (curved glossy glass glazing over 3D chrome projector bowls!)
  if (/ClearLens/i.test(name)) {
    return new THREE.MeshPhysicalMaterial({
      name,
      color: new THREE.Color(0xe6f4ff),
      roughness: 0.015,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      ior: 1.56,
      reflectivity: 1.0,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 3.4,
    });
  }

  // 3. Headlights / Front LED DRLs / Accent Glows (crisp glowing xenon/LED optics inside chrome bowls!)
  if (/Headlight|LED_DRL|WhiteLED|CyanGlow|LED_Amber/i.test(name)) {
    const cm = orig.clone();
    cm.roughness = 0.03;
    cm.metalness = 0.05;
    if (cm.emissive && cm.emissiveIntensity !== undefined) {
      cm.emissiveIntensity = Math.max(cm.emissiveIntensity || 1.0, 2.4);
    }
    cm.envMapIntensity = 2.2;
    return cm;
  }

  // 4. Genuine 2x2 Twill Woven Carbon Fiber (Wings, Splitters, Diffusers, Halo, Sidepods — even if GLB had an old texture!)
  if (/Carbon|DarkCarbon/i.test(name)) {
    return new THREE.MeshPhysicalMaterial({
      name,
      color: new THREE.Color(0xb8c0cc),
      map: lab.carbon.map,
      normalMap: lab.carbon.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: lab.carbon.roughnessMap,
      roughness: 0.44,
      metalness: 0.26,
      clearcoat: 0.78,
      clearcoatRoughness: 0.13,
      envMapIntensity: 1.65,
    });
  }

  // Keep any other image-textured mesh intact
  if (hasTex) {
    const cm = orig.clone();
    cm.envMapIntensity = 1.45;
    return cm;
  }

  // 5. Cross-Drilled Carbon-Ceramic Brake Rotors (glows cherry-red on heavy braking!)
  if (/BrakeDisc|_Brake$/i.test(name)) {
    const cm = new THREE.MeshStandardMaterial({
      name,
      color: new THREE.Color(0x9aa4b4),
      map: lab.brakeDiscMap,
      normalMap: lab.brushedNormal,
      normalScale: new THREE.Vector2(0.18, 0.18),
      metalness: 0.88,
      roughness: 0.30,
      emissive: new THREE.Color(0xff2e00),
      emissiveIntensity: 0.0,
      envMapIntensity: 1.9,
    });
    cm.userData.role = 'brakedisc';
    return cm;
  }

  // 6. Grained Matte Vulcanized Motorsport Slick Tires (NEVER shiny plastic!)
  if ((/Tire|Skirt/i.test(name)) && !/TireWhite|TireRed/i.test(name)) {
    return tyreMaterial(name, lab.tireNormal);
  }

  // 7. Optical Translucent Automotive Glass, Windshields, Canopies & Mirror Visors
  if (/Glass|Canopy|Bubble|Visor|SmokedFin/i.test(name)) {
    const isVisor = /Visor/i.test(name);
    const isFin = /SmokedFin/i.test(name);
    return new THREE.MeshPhysicalMaterial({
      name,
      color: isVisor
        ? (orig.color ? orig.color.clone().multiplyScalar(0.6) : new THREE.Color(0x0c1420))
        : new THREE.Color(0x162638),
      roughness: 0.02,
      metalness: isVisor ? 0.72 : 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.01,
      ior: 1.52,
      reflectivity: 1.0,
      transparent: !isVisor,
      opacity: isVisor ? 1.0 : (isFin ? 0.56 : 0.42),
      depthWrite: isVisor,
      side: THREE.DoubleSide,
      envMapIntensity: 3.0,
    });
  }

  // 8. Machined Billet Alloy, Forged Rims, Titanium, Chrome, Exhausts & Exposed Engine Blocks (word-safe Rim check!)
  if (/Chrome|Alloy|(?:_|Forged|Gunmetal|Turbine)Rim|Titanium|TiTrim|BilletTi|HeatTi|Exhaust|Engine|Alu|Gold|Shock|Badge|_Ti$/i.test(name)) {
    const isChrome = /Chrome|Badge|Alloy/i.test(name);
    const isHeatTi = /HeatTi/i.test(name);
    const baseCol = orig.color ? orig.color.clone() : new THREE.Color(0xcbd5e1);
    return new THREE.MeshPhysicalMaterial({
      name,
      color: baseCol,
      metalness: isChrome ? 0.99 : 0.93,
      roughness: isChrome ? 0.07 : (isHeatTi ? 0.15 : 0.21),
      normalMap: isChrome ? null : lab.brushedNormal,
      normalScale: new THREE.Vector2(0.14, 0.14),
      clearcoat: isChrome ? 0.4 : 0.25,
      clearcoatRoughness: 0.08,
      envMapIntensity: isChrome ? 2.6 : 2.15,
    });
  }

  // 9. Secondary Painted Accents, Helmets, Calipers & Trim
  if (/Primary|Papaya|SilverPearl|Stealth|Secondary|Helmet|Caliper|TowRed|GlossBlack|Yellow|White/i.test(name)) {
    const isTireBand = /TireWhite|TireRed/i.test(name);
    if (isTireBand) {
      const cm = orig.clone();
      cm.roughness = 0.45;
      return cm;
    }
    const col = orig.color ? orig.color.clone() : new THREE.Color(0xc40810);
    return paintify(new THREE.MeshPhysicalMaterial({
      name,
      color: col,
      metalness: 0.10,
      roughness: 0.36,
      normalMap: lab.paintFlakeNormal,
      normalScale: new THREE.Vector2(0.05, 0.05),
      clearcoat: 1.0,
      clearcoatRoughness: 0.03,
      envMapIntensity: 1.05,
    }), wear);
  }

  // 10. Dark Recesses, Grilles, Leather & Fallback Structural Parts
  const cm = orig.clone();
  cm.envMapIntensity = 1.25;
  return cm;
}

export class ModelBank {
  constructor(gltfLoader) {
    this.loader = gltfLoader;
    this.cache = new Map();
  }

  async load(vehicleId) {
    if (this.cache.has(vehicleId)) return this.cache.get(vehicleId);
    const spec = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];
    const p = new Promise((resolve, reject) => {
      this.loader.load(spec.modelUrl, (gltf) => resolve(bakeTemplate(gltf.scene)), undefined, reject);
    });
    this.cache.set(vehicleId, p);
    return p;
  }

  async preloadAll() {
    await Promise.all(VEHICLES.map((v) => this.load(v.id)));
  }

  async instantiate(vehicleId, liveryIdx = 0, tireId = 'soft', isGhost = false, isShowroom = false) {
    const spec = VEHICLES.find((v) => v.id === vehicleId) || VEHICLES[0];
    const bake = await this.load(vehicleId);
    const lab = getAutoMaterialLab();

    // Clone & upgrade materials to Photorealistic Automotive Physical PBR!
    const liv = spec.liveries[liveryIdx % spec.liveries.length] || spec.liveries[0];
    const tire = TIRES.find((t) => t.id === tireId) || TIRES[0];
    const liveryTargets = spec.liveryTargets || [];
    const emissiveTargets = spec.emissiveTargets || [];
    const stripeTargets = spec.tireStripeTargets || [];
    const wear = { value: new THREE.Vector3(0, 0, Math.random()) }; // 髒污、刮痕、亂數
    const upgrade = (m) => upgradeAutomotiveMaterial(m, { liveryTargets, emissiveTargets, stripeTargets, liv, tire, lab, wear });

    const makeMat = (m) => {
      if (!isGhost) return upgrade(m);
      const cm = m.clone();
      cm.color.setHex(0x9fd8ff);
      if (cm.emissive) { cm.emissive.setHex(0x4aa3ff); cm.emissiveIntensity = 0.65; }
      cm.transparent = true; cm.opacity = 0.34; cm.depthWrite = false;
      return cm;
    };
    // 遠景單一網格的頂點色：取升級後材質的底色，發光件用發光色
    const far = isGhost ? null : farGeometry(bake, `${liveryIdx}|${tireId}`, (m) => {
      const u = upgrade(m), c = u.color.clone(); const e = u.emissive && u.emissiveIntensity > 0.5 ? u.emissive : null;
      const skip = u.transparent && u.opacity < 0.3; if (/Carbon/i.test(m.name)) c.setHex(0x1c1e22); if (/Tire/i.test(m.name) && !/White|Red/i.test(m.name)) c.setHex(0x1b1c20); if (e && !e.equals(BLACK)) c.lerp(e, 0.8);
      u.dispose(); return skip ? null : c;
    });
    const car = assemble(bake, makeMat, { shadow: true, far, receive: !isGhost });
    const clone = car.root, rig = {
      ...car, wear,
      steerNodes: car.nodes.filter((o) => o.name.includes('_Steer')),
      spinNodes: car.nodes.filter((o) => o.name.includes('_Spin')),
      drsNode: car.nodes.find((o) => o.name === 'EMPTY_DRS_Hinge') || null,
      doorL: car.nodes.find((o) => o.name === 'EMPTY_Door_L') || null,
      doorR: car.nodes.find((o) => o.name === 'EMPTY_Door_R') || null,
      tailLightMats: [], rainLightMats: [], brakeDiscMats: [],
      brakeFlares: [], exhaustFlames: [], headlightBeamMat: null, baseBeamOpacity: 0.32, wheelBlur: { value: 0 },
    };
    for (const m of car.mats.values()) {
      if (m.userData.role === 'taillight') rig.tailLightMats.push(m);
      if (m.userData.role === 'rainlight') rig.rainLightMats.push(m);
      if (m.userData.role === 'brakedisc') rig.brakeDiscMats.push(m);
    }
    if (!isGhost) addWheelOverlays(rig, bake, tire, /TireWhite|TireRed|CyanGlow/);

    if (!isGhost) {
      // 1. Feathered Under-Car Grounding AO Contact Shadow (eliminates floating-plastic-toy look on tarmac & turntable!)
      const aoMat = new THREE.MeshBasicMaterial({
        map: lab.aoShadowTex, transparent: true, opacity: isShowroom ? 0.86 : 0.90,
        depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1,
      });
      const aoPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.65, 5.45), aoMat);
      aoPlane.rotation.x = -Math.PI / 2;
      aoPlane.position.set(0, 0.038, 0.04);
      clone.add(aoPlane);

      // 2. Race-only Optical Brake-Light Halos, Projected Headlight Road Beams & Exhaust Upshift Flames!
      if (!isShowroom) {
        const fx = spec.fx, isGT = (fx && fx.gt) || spec.id === 'ferrari550' || spec.id === 'mclaren720s' || spec.id === 'ffzero1';
        const flarePositions = fx ? fx.flares : spec.id === 'ferrari550'
          ? [[-0.64, 0.66, 2.34], [-0.44, 0.66, 2.34], [0.44, 0.66, 2.34], [0.64, 0.66, 2.34]]
          : (spec.id === 'mclaren720s'
            ? [[-0.68, 0.66, 2.30], [0.68, 0.66, 2.30]]
            : [[0.0, 0.34, 2.34]]);

        for (const [fx, fy, fz] of flarePositions) {
          const fm = new THREE.SpriteMaterial({
            map: lab.brakeFlareTex, transparent: true, opacity: 0.22,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          const sp = new THREE.Sprite(fm);
          sp.position.set(fx, fy, fz);
          sp.scale.set(isGT ? 0.58 : 0.48, isGT ? 0.58 : 0.48, 1);
          clone.add(sp);
          rig.brakeFlares.push(sp);
        }

        // Twin Front Headlight Road Beams projecting gently onto wet night tarmac ahead!
        const baseBeamOp = isGT ? 0.52 : 0.34;
        const beamMat = new THREE.MeshBasicMaterial({
          map: lab.headlightBeamTex, transparent: true, opacity: baseBeamOp,
          blending: THREE.AdditiveBlending, depthWrite: false,
        });
        rig.headlightBeamMat = beamMat;
        rig.baseBeamOpacity = baseBeamOp;
        for (const bx of [-0.62, 0.62]) {
          const beam = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 14.5), beamMat);
          beam.rotation.x = -Math.PI / 2;
          beam.position.set(bx, 0.048, -9.2);
          car.detail.add(beam);
        }

        // Titanium Exhaust Blue-Orange Upshift Backfire Flame Sprites!
        const exhZ = fx ? fx.exhZ : 2.42, exhXs = fx ? fx.exh : (spec.id === 'ferrari550') ? [-0.46, 0.46]
          : (spec.id === 'mclaren720s' || spec.id === 'lotus79' || spec.id === 'tyrrell_p34') ? [-0.18, 0.18]
          : [0.0];
        const exhY = fx ? fx.exhY : spec.id === 'mclaren720s' ? 0.58 : (spec.id === 'ferrari550' ? 0.25 : 0.34);
        for (const ex of exhXs) {
          const em = new THREE.SpriteMaterial({
            map: lab.exhaustFlameTex, transparent: true, opacity: 0.0,
            blending: THREE.AdditiveBlending, depthWrite: false,
          });
          const fl = new THREE.Sprite(em);
          fl.position.set(ex, exhY, exhZ);
          fl.scale.set(0.42, 0.42, 1);
          clone.add(fl);
          rig.exhaustFlames.push(fl);
        }
        rig.boost = makeBoost(exhXs.map((ex) => [ex, exhY, exhZ - 0.06])); clone.add(rig.boost);
      }
    }

    return rig;
  }
}

// Reusable High-Intensity Titanium Spark Shower, Impact Flash & Soft Tire Smoke System
export class RaceVFX {
  constructor(scene) {
    this.scene = scene;
    this.maxSparks = 280;
    this.sparks = [];
    this.sparkIdx = 0;

    // Razor-thin incandescent gold-white titanium spark needles (realistic F1 night rooster-tail, zero chunky sticks!)
    const geo = new THREE.BoxGeometry(0.018, 0.018, 0.55);
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(3.4, 1.75, 0.55), transparent: true, opacity: 0.95, depthWrite: false, // 超過 1 的亮度交給泛光，白天路面上也看得清楚
    });
    this.sparkMesh = new THREE.InstancedMesh(geo, mat, this.maxSparks);
    this.sparkMesh.frustumCulled = false;
    this.scene.add(this.sparkMesh);

    // Secondary fine molten orange ember streaks!
    this.maxEmbers = 140;
    this.embers = [];
    this.emberIdx = 0;
    const eGeo = new THREE.BoxGeometry(0.015, 0.015, 0.36);
    const eMat = new THREE.MeshBasicMaterial({
      color: 0xff5e14, transparent: true, opacity: 0.92,
      blending: THREE.AdditiveBlending, depthWrite: false,
    });
    this.emberMesh = new THREE.InstancedMesh(eGeo, eMat, this.maxEmbers);
    this.emberMesh.frustumCulled = false;
    this.scene.add(this.emberMesh);

    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSparks; i++) {
      this.sparks.push({ life: 0, maxLife: 0.3, pos: new THREE.Vector3(), vel: new THREE.Vector3() });
      this.sparkMesh.setMatrixAt(i, zero);
    }
    for (let i = 0; i < this.maxEmbers; i++) {
      this.embers.push({ life: 0, maxLife: 0.4, pos: new THREE.Vector3(), vel: new THREE.Vector3() });
      this.emberMesh.setMatrixAt(i, zero);
    }
    this.sparkMesh.instanceMatrix.needsUpdate = true;
    this.emberMesh.instanceMatrix.needsUpdate = true;

    // Transient Impact Flash Burst Sprite + Dynamic Spark Light (illuminates wet tarmac on crashes!)
    const fc = document.createElement('canvas'); fc.width = 128; fc.height = 128;
    const fg = fc.getContext('2d');
    const fgr = fg.createRadialGradient(64, 64, 2, 64, 64, 60);
    fgr.addColorStop(0.0, 'rgba(255,252,225,1.0)');
    fgr.addColorStop(0.28, 'rgba(255,195,80,0.85)');
    fgr.addColorStop(0.65, 'rgba(255,95,20,0.28)');
    fgr.addColorStop(1.0, 'rgba(255,40,0,0.0)');
    fg.fillStyle = fgr; fg.fillRect(0, 0, 128, 128);
    const flashTex = new THREE.CanvasTexture(fc);
    flashTex.colorSpace = THREE.SRGBColorSpace;

    this.flashSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: flashTex, transparent: true, opacity: 0,
      blending: THREE.AdditiveBlending, depthWrite: false,
    }));
    this.flashSprite.visible = false;
    this.scene.add(this.flashSprite);

    this.flashLight = new THREE.PointLight(0xffb44c, 0, 24, 1.5);
    this.scene.add(this.flashLight);
    this.flashLife = 0;

    // Persistent Fading Rubber Tire Skid Marks (Instanced tarmac streaks during heavy braking & high-G understeer!)
    this.maxSkids = 380;
    this.skids = [];
    this.skidIdx = 0;
    const skidGeo = new THREE.PlaneGeometry(0.42, 1.45);
    skidGeo.rotateX(-Math.PI / 2);
    const skidMat = new THREE.MeshBasicMaterial({
      color: 0x0b0b0c, transparent: true, opacity: 0.34,
      depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2,
    });
    this.skidMesh = new THREE.InstancedMesh(skidGeo, skidMat, this.maxSkids);
    this.skidMesh.frustumCulled = false;
    this.scene.add(this.skidMesh);
    for (let i = 0; i < this.maxSkids; i++) {
      this.skids.push({ life: -2, maxLife: 18.0 });
      this.skidMesh.setMatrixAt(i, zero);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;

    this._dummy = new THREE.Object3D();
    this.impact = new ImpactFX(this.scene);
    this.view = null; // 由引擎設為玩家位置，遠處碰撞不做昂貴的變形
  }

  nearView(x, z) {
    return !this.view || (x - this.view.x) ** 2 + (z - this.view.z) ** 2 < 16000;
  }

  emitSkid(pos, yaw, trackW = 1.44, rearOffset = 1.25, travelYaw = yaw) {
    const fwdX = -Math.sin(yaw), fwdZ = -Math.cos(yaw);
    const rgtX = Math.cos(yaw), rgtZ = -Math.sin(yaw);
    for (const sgn of [-0.5, 0.5]) {
      const idx = this.skidIdx;
      this.skidIdx = (this.skidIdx + 1) % this.maxSkids;
      this.skids[idx].life = 18.0;
      this._dummy.position.set(
        pos.x - fwdX * rearOffset + rgtX * (sgn * trackW),
        (pos.y || 0) + 0.044,
        pos.z - fwdZ * rearOffset + rgtZ * (sgn * trackW)
      );
      this._dummy.rotation.set(0, travelYaw, 0);
      this._dummy.scale.set(0.8, 1, 1);
      this._dummy.updateMatrix();
      this.skidMesh.setMatrixAt(idx, this._dummy.matrix);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  clearSkids() {
    const zero = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.maxSkids; i++) {
      this.skids[i].life = -2;
      this.skidMesh.setMatrixAt(i, zero);
    }
    this.skidMesh.instanceMatrix.needsUpdate = true;
  }

  // 輪胎煙：dense 0..1 決定濃度與大小
  emitSmoke(pos, vel, count = 2, dense = 0.5) {
    for (let k = 0; k < count; k++) this.impact.smoke.emit(pos.x + (Math.random() - 0.5) * 0.5, pos.y + 0.12 + Math.random() * 0.12, pos.z + (Math.random() - 0.5) * 0.5, vel.x * 0.5 + (Math.random() - 0.5) * 2.2, vel.y * 0.4 + 0.4 + Math.random() * 0.9, vel.z * 0.5 + (Math.random() - 0.5) * 2.2,
      { T: 0.7 + Math.random() * 0.6 + dense * 1.1, r0: 0.28, r1: 1.1 + dense * 2.3 + Math.random() * 0.8, a: 0.22 + dense * 0.42 });
  }

  emitSpark(pos, vel, count = 4, intensity = 1.0) {
    const nMain = Math.min(48, Math.round(count * (0.9 + intensity * 0.6)));
    for (let k = 0; k < nMain; k++) {
      const sp = this.sparks[this.sparkIdx];
      this.sparkIdx = (this.sparkIdx + 1) % this.maxSparks;
      sp.maxLife = 0.22 + Math.random() * 0.26 * intensity;
      sp.life = sp.maxLife; sp.w = intensity > 1.05 ? 1.5 + Math.random() * 1.7 * Math.min(2, intensity) : 0.7;
      sp.pos.copy(pos);
      sp.pos.x += (Math.random() - 0.5) * 0.45;
      sp.pos.y += 0.14 + Math.random() * 0.35;
      sp.pos.z += (Math.random() - 0.5) * 0.45;
      const spread = 4.2 + intensity * 3.8;
      sp.vel.copy(vel).multiplyScalar(0.45 + Math.random() * 0.25);
      sp.vel.x += (Math.random() - 0.5) * spread;
      sp.vel.y = 0.7 + Math.random() * (2.4 + intensity * 1.6);
      sp.vel.z += (Math.random() - 0.5) * spread;
    }
    const nEmb = Math.min(28, Math.max(2, Math.round(count * 0.65 * intensity)));
    for (let k = 0; k < nEmb; k++) {
      const em = this.embers[this.emberIdx];
      this.emberIdx = (this.emberIdx + 1) % this.maxEmbers;
      em.maxLife = 0.24 + Math.random() * 0.30;
      em.life = em.maxLife;
      em.pos.copy(pos);
      em.pos.x += (Math.random() - 0.5) * 0.42;
      em.pos.y += 0.10 + Math.random() * 0.28;
      em.pos.z += (Math.random() - 0.5) * 0.42;
      em.vel.copy(vel).multiplyScalar(0.32 + Math.random() * 0.22);
      em.vel.x += (Math.random() - 0.5) * (5.2 + intensity * 3.5);
      em.vel.y = 0.5 + Math.random() * 3.2;
      em.vel.z += (Math.random() - 0.5) * (5.2 + intensity * 3.5);
    }
    if (intensity >= 1.15) {
      this.flashLife = Math.max(this.flashLife, Math.min(0.22, 0.10 + intensity * 0.05));
      this.flashSprite.position.set(pos.x, Math.max(0.35, pos.y + 0.32), pos.z);
      const fs = 1.4 + intensity * 1.1;
      this.flashSprite.scale.set(fs, fs, 1);
      this.flashSprite.visible = true;
      this.flashLight.position.set(pos.x, Math.max(0.6, pos.y + 0.6), pos.z);
      this.flashLight.intensity = 7 * intensity;
    }
  }

  update(dt) {
    let any = false;
    for (let i = 0; i < this.maxSparks; i++) {
      const sp = this.sparks[i];
      if (sp.life > 0) {
        any = true;
        sp.life -= dt;
        sp.vel.y -= 16.5 * dt;
        sp.pos.addScaledVector(sp.vel, dt);
        if (sp.pos.y < 0.05) { sp.pos.y = 0.05; sp.vel.y = Math.abs(sp.vel.y) * 0.48; sp.vel.x *= 0.85; sp.vel.z *= 0.85; }
        const ratio = Math.max(0.02, sp.life / sp.maxLife);
        const spdLen = Math.min(2.4, 0.55 + sp.vel.length() * 0.065);
        this._dummy.position.copy(sp.pos);
        this._dummy.lookAt(sp.pos.x + sp.vel.x, sp.pos.y + sp.vel.y, sp.pos.z + sp.vel.z);
        this._dummy.scale.set((0.35 + 0.65 * ratio) * (sp.w || 0.7), (0.35 + 0.65 * ratio) * (sp.w || 0.7), spdLen * (0.25 + 0.75 * ratio) * 0.8);
        this._dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
      } else if (sp.life > -1) {
        sp.life = -2;
        any = true;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.sparkMesh.setMatrixAt(i, this._dummy.matrix);
      }
    }
    if (any) this.sparkMesh.instanceMatrix.needsUpdate = true;

    let anyE = false;
    for (let i = 0; i < this.maxEmbers; i++) {
      const em = this.embers[i];
      if (em.life > 0) {
        anyE = true;
        em.life -= dt;
        em.vel.y -= 15.0 * dt;
        em.pos.addScaledVector(em.vel, dt);
        if (em.pos.y < 0.05) { em.pos.y = 0.05; em.vel.y = Math.abs(em.vel.y) * 0.52; }
        const ratio = Math.max(0.02, em.life / em.maxLife);
        const spdLen = Math.min(2.0, 0.45 + em.vel.length() * 0.055);
        this._dummy.position.copy(em.pos);
        this._dummy.lookAt(em.pos.x + em.vel.x, em.pos.y + em.vel.y, em.pos.z + em.vel.z);
        this._dummy.scale.set(ratio, ratio, spdLen * ratio);
        this._dummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, this._dummy.matrix);
      } else if (em.life > -1) {
        em.life = -2;
        anyE = true;
        this._dummy.scale.set(0, 0, 0);
        this._dummy.updateMatrix();
        this.emberMesh.setMatrixAt(i, this._dummy.matrix);
      }
    }
    if (anyE) this.emberMesh.instanceMatrix.needsUpdate = true;

    if (this.flashLife > 0) {
      this.flashLife -= dt;
      const frac = Math.max(0, this.flashLife / 0.18);
      this.flashSprite.material.opacity = frac;
      this.flashLight.intensity = frac * 8;
      if (this.flashLife <= 0) {
        this.flashSprite.visible = false;
        this.flashLight.intensity = 0;
      }
    }

    let anySkidExpire = false;
    for (let i = 0; i < this.maxSkids; i++) {
      const sk = this.skids[i];
      if (sk.life > 0) {
        sk.life -= dt;
        if (sk.life <= 0) {
          sk.life = -2;
          anySkidExpire = true;
          this._dummy.scale.set(0, 0, 0);
          this._dummy.updateMatrix();
          this.skidMesh.setMatrixAt(i, this._dummy.matrix);
        }
      }
    }
    if (anySkidExpire) this.skidMesh.instanceMatrix.needsUpdate = true;
  }
}

// Individual Racing Car Entity (Player 1, Player 2, or AI Competitor)
// 駕駛輔助：abs 防鎖死、tcs 循跡、esc 穩定控制。AI 一律視為全開
export const ASSISTS = { abs: true, tcs: true, esc: true };

export class Racer {
  constructor(opts) {
    this.id = opts.id;
    this.code = opts.code;
    this.name = opts.name;
    this.isPlayer = !!opts.isPlayer;
    this.playerIndex = opts.playerIndex || 0; // 1 = P1, 2 = P2, 0 = AI
    this.spec = opts.spec;
    this.liveryIdx = opts.liveryIdx || 0;
    this.livery = this.spec.liveries[this.liveryIdx % this.spec.liveries.length];
    this.tire = TIRES.find((t) => t.id === (opts.tireId || 'medium')) || TIRES[1];
    this.aiSkill = opts.aiSkill || 0.94;
    this.aiRank = opts.aiRank || 0; // 0 最強、1 最弱
    this.rig = opts.rig;
    this.mesh = opts.rig.root;
    this.body = new CarBody(opts.rig);
    initBody(this);

    // Physics state
    this.pos = new THREE.Vector3();
    this.yaw = 0; // 0 = -Z forward
    this.speed = 0; // m/s
    this.prevSpeed = 0;
    this.steerAngle = 0;
    this.throttle = 0;
    this.brake = 0;
    this.gear = 1;
    this.rpm = this.spec.idleRpm;
    this.rpmRatio = 0.2;
    this.pitchAnim = 0;
    this.rollAnim = 0;
    this.roadPitch = 0;
    this.smokeTimer = 0;
    this.brakeHeat = 0;
    this.exhaustPop = 0;
    this.prevGear = 1;
    this.rainBlinkPhase = Math.random() * 6.28;

    // Cinema G-Force, Centrifugal Understeer Resistance, Slipstream & Pit Stop State!
    this.gLong = 0;
    this.gLat = 0;
    this.lateralSlip = 0;
    this.tireLoad = 0;
    this.slipstream = 0;
    this.onKerb = false;
    this.pitState = 'none'; // 'none' | 'servicing'
    this.pitTimer = 0;
    this.pitDuration = 2.2;
    this.pitCooldown = 0;
    this.pitStops = 0;
    this.pitLimiterActive = false;
    this.aiWantPit = false;
    this.aiDiff = null;
    this.skidTimer = 0;
    this.kerbPhase = 0;
    this.tireWarned = false;
    this.dmgWarned = false;
    this.hitCooldown = 0;
    this.scrapeTimer = 0;
    this.impactShock = 0;
    this.impactDir = new THREE.Vector3();

    // F1 Systems
    this.drsAvailable = false;
    this.drsOpen = false;
    this.drsAnim = 0;
    this.ersEnergy = 100;
    this.ersActive = false;
    this.tireLife = 100;
    this.wingHealth = 100;
    this.wheelSpin = 0;
    this.wheelSpinR = 0;
    this.zones = { f: 0, b: 0, l: 0, r: 0 };
    this.lockF = 0; this.spin = 0; this.slide = 0; this.absOn = 0; this.tcsOn = 0; this.driftT = 0; this.flatSpot = 0; // 前輪鎖死、後輪空轉、甩尾程度、輔助介入燈
    this.wt = 0; // 重心轉移：正值往後、負值往前

    // Track & Timing State
    this.s = 0;
    this.prevU = 0;
    this.lateral = 0;
    this.lap = 1;
    this.totalProgress = 0;
    this.finished = false;
    this.finishTime = 0;
    this.lapStartTime = 0;
    this.lastLapTime = null;
    this.bestLapTime = null;
    this.lastSector = 0;
    this.sectorStartTime = 0;
    this.sectorTimes = [null, null, null];
    this.bestSectors = [Infinity, Infinity, Infinity];
    this.penaltySec = 0;

    // AI smooth lateral lane preference & active difficulty profile
    this.aiTargetLat = (Math.random() - 0.5) * 7.0;
    this.aiLaneTimer = 1.5 + Math.random() * 2.5;
    this.aiDiff = null;
    this.sparkTimer = 0;
  }

  placeOnGrid(track, gridSlot) {
    // Authentic F1 staggered 2-wide starting grid behind Start/Finish line!
    const row = Math.floor(gridSlot / 2);
    const col = gridSlot % 2 === 0 ? -1 : 1;
    const distBack = 10 + row * 9.5 + (col > 0 ? 3.5 : 0);
    const sStart = (track.totalLength - distBack) % track.totalLength;
    const f = track.getFrameAtS(sStart);
    const lat = col * 3.4;

    this.pos.copy(f.pos).addScaledVector(f.right, lat);
    this.pos.y = f.pos.y || 0;
    this.yaw = Math.atan2(-f.tan.x, -f.tan.z);
    this.roadPitch = f.pitch || 0;
    this.speed = 0;
    this.steerAngle = 0;
    this.s = sStart;
    this.prevU = f.u;
    this.lateral = lat;
    this.lap = 1;
    this.totalProgress = -distBack; // negative until crossing start line
    this.finished = false;
    this.finishTime = 0;
    this.ersEnergy = 100;
    this.tireLife = 100;
    this.wingHealth = 100;
    this.drsOpen = false;
    this.drsAnim = 0;
    this.lastSector = 0;
    this.sectorTimes = [null, null, null];
    this.gLong = 0;
    this.gLat = 0;
    this.lateralSlip = 0;
    this.tireLoad = 0;
    this.slipstream = 0;
    this.pitState = 'none';
    this.pitTimer = 0;
    this.pitCooldown = 0;
    this.pitStops = 0;
    this.pitLimiterActive = false;
    this.aiWantPit = false;
    this.aiDiff = null;
    this.skidTimer = 0;
    this.kerbPhase = 0;
    this.tireWarned = false;
    this.dmgWarned = false;
    this.hitCooldown = 0;
    this.scrapeTimer = 0;
    this.impactShock = 0;
    this.impactDir.set(0, 0, 0);
    resetBody(this);
    this.zones = { f: 0, b: 0, l: 0, r: 0 };
    this.lockF = this.spin = this.slide = this.absOn = this.tcsOn = this.wt = this.flatSpot = this.driftT = 0;
    this._latCmd = lat;
    this.aiTargetLat = lat;
    this.body.repair();
    this.syncMesh();
  }

  // 一次接觸的所有後果：耐久、凹陷、零件脫落、火花、碎片、聲音、鏡頭
  // h: { dv 速度變化(m/s), vt 切向滑動速度, nx/nz 推向車身的法線, ox/oz 接觸點相對車心, material, dt }
  registerHit(h, vfx, audio, onEvent) {
    const S = SURFACES[h.material] || SURFACES.concrete, c = Math.cos(this.yaw), s = Math.sin(this.yaw), y = this.pos.y || 0;
    const lx = h.ox * c - h.oz * s, lz = h.ox * s + h.oz * c;                      // 車身座標，前方是 -z
    const px = this.pos.x + h.ox, pz = this.pos.z + h.oz, near = this.isPlayer || (vfx && vfx.nearView(px, pz));
    const [vx, vz] = [-s * this.speed + c * this.lateralSlip, -c * this.speed - s * this.lateralSlip];
    const pan = Math.max(-0.85, Math.min(0.85, lx * 0.8)), p1 = this.isPlayer && this.playerIndex === 1;
    const hit = h.dv > 1.6 && (this.hitCooldown <= 0 || h.dv > this.lastDv * 1.25 + 1.5);
    const prevHp = this.wingHealth;

    if (hit) {
      this.hitCooldown = 0.22; this.lastDv = h.dv;
      const k = Math.min(1, h.dv / 22), front = lz < -1.2, side = Math.abs(lx) > 0.75;
      const dmg = Math.min(34, h.dv * 1.05) * (h.material === 'tyre_wall' ? 0.5 : 1) * (this.isPlayer ? (this.dmgMul ?? 1) : 0.6);
      this.wingHealth = Math.max(0, this.wingHealth - dmg);
      this.loose = Math.min(1, Math.max(this.loose, Math.max(0, h.dv - 2.5) / 15));
      const zk = lz < -1.0 ? 'f' : (lz > 1.0 ? 'b' : (lx < 0 ? 'l' : 'r')); this.zones[zk] = Math.min(1, this.zones[zk] + dmg / 26);
      if (front) this.frontDamage = Math.min(1, this.frontDamage + dmg * 0.022);
      if (h.dv > 5) this.steerPull = Math.max(-0.055, Math.min(0.055, this.steerPull - Math.sign(lx) * k * 0.028));
      this.impactShock = Math.min(1, this.impactShock + 0.15 + k * 0.85);
      this.impactDir.set(h.nx, 0, h.nz);
      if (near && vfx) {
        const p = new THREE.Vector3(px, y + 0.38, pz), lp = new THREE.Vector3(lx, 0.36, lz), ld = new THREE.Vector3(h.nx * c - h.nz * s, 0, h.nx * s + h.nz * c);
        const depth = Math.min(0.30, h.dv * 0.030 * S.crush);
        if (depth > 0.018) this.body.dent(lp, ld, depth, Math.min(1.15, 0.45 + h.dv * 0.035));
        const torn = h.dv > (side && !front ? 5 : 7.5) ? this.body.tear(lp, front ? 0.35 : 0.2, h.dv > 15 ? 5 : 2) : [];
        for (const t of torn) vfx.impact.part(t, vx + h.nx * 3, vz + h.nz * 3, y);
        if (S.spark) vfx.emitSpark(p, new THREE.Vector3(vx * 0.6 + h.nx * 7, 3.0, vz * 0.6 + h.nz * 7), Math.round(8 + k * 34), 0.8 + k * 1.3);
        if (h.dv > 3) vfx.impact.burst(p, vx * 0.75, vz * 0.75, h.nx, h.nz, Math.round(4 + k * 44), this.livery.color, y);
        vfx.impact.puff(p, vx, vz, Math.round(2 + k * 11), S.dust, 0.7 + k * 1.1, 0.35 + k * 0.35);
        if (h.material === 'concrete') vfx.impact.scar(px, y + 0.42, pz, h.nx, h.nz, 0.9 + k * 1.8, 0.34 + k * 0.3);
      }
      if (p1 && audio) audio.playCrash(h.dv, h.material, pan);
      if (this.isPlayer && onEvent) onEvent('impact', this, { strength: k, dv: h.dv, nx: h.nx, nz: h.nz, pan, material: h.material, isWall: h.material !== 'car', damage: dmg });
    } else if (h.vt > 7) {
      // 持續摩擦：火花流、刮痕、磨擦聲，耐久慢慢掉
      const k = Math.min(1, h.vt / 70);
      this.wingHealth = Math.max(0, this.wingHealth - k * 3.2 * h.dt * (this.isPlayer ? (this.dmgMul ?? 1) : 1));
      this.scrapeLevel = Math.max(this.scrapeLevel || 0, k); this.scrapePan = pan; this.scrapeMat = h.material;
      if (this.scrapeTimer <= 0 && near && vfx) {
        this.scrapeTimer = 0.035;
        const p = new THREE.Vector3(px, y + 0.22 + Math.random() * 0.3, pz);
        if (S.spark) vfx.emitSpark(p, new THREE.Vector3(vx * 0.62 + h.nx * 3, 1.6, vz * 0.62 + h.nz * 3), 3 + Math.round(k * 7), 0.65 + k * 0.5);
        else vfx.impact.puff(p, vx, vz, 1, S.dust, 0.8, 0.3);
        if (h.material === 'concrete') vfx.impact.scar(px, y + 0.24 + Math.random() * 0.4, pz, h.nx, h.nz, Math.max(0.6, h.vt * 0.045), 0.05 + Math.random() * 0.12);
      }
    }
    if (this.isPlayer && onEvent && !this.dmgWarned && prevHp >= 35 && this.wingHealth < 35) { this.dmgWarned = true; onEvent('damage_low', this); }
  }

  stepPhysics(dt, input, track, raceTime, totalLaps, vfx, audio, onEvent, allRacers = []) {
    const projBefore = track.project(this.pos, this.s);
    this.pitCooldown = Math.max(0, this.pitCooldown - dt);
    this.hitCooldown = Math.max(0, this.hitCooldown - dt);
    this.scrapeTimer = Math.max(0, this.scrapeTimer - dt);
    this.impactShock = Math.max(0, this.impactShock - dt * 2.6);
    this.lastDv = Math.max(0, (this.lastDv || 0) - dt * 40);
    this.scrapeLevel = Math.max(0, (this.scrapeLevel || 0) - dt * 7);

    // 0. Real 3D Pit Box Quick 2.2s Tire Service Handling!
    if (this.pitState === 'servicing') {
      this.pitLimiterActive = false;
      this.pitTimer += dt;
      this.speed += (0 - this.speed) * Math.min(1, dt * 10);
      this.gear = 1;
      this.throttle = 0; this.brake = 1; this.drsOpen = false; this.ersActive = false;
      this.gLong *= 0.85; this.gLat *= 0.85; this.lateralSlip *= 0.8; this.yawVel = 0; this.tireLoad = 0; this.slipstream = 0;
      // Gently align car centered inside the glowing Pit Box
      const fBox = track.getFrameAtS(track.pitLane.boxCenter * track.totalLength);
      const boxPos = fBox.pos.clone().addScaledVector(fBox.right, track.pitLane.laneCenterLat);
      this.pos.lerp(boxPos, Math.min(1, dt * 4.5));
      this.pos.y = fBox.pos.y || 0;
      const boxYaw = Math.atan2(-fBox.tan.x, -fBox.tan.z);
      let dy = boxYaw - this.yaw;
      while (dy > Math.PI) dy -= Math.PI * 2;
      while (dy < -Math.PI) dy += Math.PI * 2;
      this.yaw += dy * Math.min(1, dt * 7);
      this.rpmRatio = 0.24 + Math.sin(this.pitTimer * 18) * 0.03;
      this.syncMesh();

      if (this.pitTimer >= this.pitDuration) {
        this.pitState = 'none';
        this.pitTimer = 0;
        this.pitCooldown = 14.0;
        this.pitStops += 1;
        this.aiWantPit = false;
        this.tireLife = 100;
        this.wingHealth = 100; this.flatSpot = 0; this.zones = { f: 0, b: 0, l: 0, r: 0 }; this.lockF = this.spin = this.slide = 0;
        this.ersEnergy = Math.max(this.ersEnergy, 65);
        this.tireWarned = false;
        this.dmgWarned = false;
        resetBody(this);
        this.body.repair(); // 換鼻翼、鈑金復原
        this.speed = 20; // Crisp green-light pit launch!
        if (onEvent) onEvent(this.isPlayer ? 'pit_done' : 'ai_pit_done', this);
      }
      return;
    }

    // Trigger Real Physical Pit Stop for Player OR Pit-Seeking AI entering the illuminated Pit Box!
    const wantBox = this.isPlayer || this.aiWantPit;
    if (wantBox && this.pitCooldown <= 0 && this.totalProgress > 60 && track.isInPitBox(projBefore.u, this.lateral)) {
      this.pitState = 'servicing';
      this.pitTimer = 0;
      if (this.isPlayer && this.playerIndex === 1 && audio) audio.playPitStopSFX();
      if (onEvent) onEvent(this.isPlayer ? 'pit_enter' : 'ai_pit_enter', this);
      return;
    }

    // 1. Determine DRS availability & Gentle Pit Entry Assist (140 KM/H — ONLY before Pit Box, NEVER limits Pit Exit launch!)
    const pl = track.pitLane;
    const inPit = projBefore.u >= pl.entryStart && projBefore.u <= pl.exitEnd && this.lateral > track.halfWidth + 1.2;
    const inPitLimiter = this.isPlayer && this.pitCooldown <= 0 && projBefore.u >= pl.laneStart - 0.004 && projBefore.u <= pl.boxEnd && this.lateral > track.halfWidth + 1.35;
    this.pitLimiterActive = inPitLimiter;
    const drsZone = track.isInDRS(projBefore.u);
    this.drsAvailable = !!drsZone && !inPit && !inPitLimiter && this.speed > 28;
    const wantDrs = this.drsAvailable && input.drs && !input.brake;
    if (wantDrs !== this.drsOpen) {
      this.drsOpen = wantDrs;
      if (this.isPlayer && this.playerIndex === 1 && audio) audio.playDRS(wantDrs);
      if (wantDrs && onEvent) onEvent('drs_open', this);
    }

    // 1b. Aerodynamic Slipstream Draft Detection (tailgating 4m-36m behind another car cuts air wall!)
    let targetSlip = 0;
    if (this.speed > 42 && !inPit && allRacers && allRacers.length > 1) {
      for (const other of allRacers) {
        if (other === this) continue;
        let dsAhead = other.s - this.s;
        if (dsAhead < -track.totalLength * 0.5) dsAhead += track.totalLength;
        if (dsAhead > 4.5 && dsAhead < 36 && Math.abs(other.lateral - this.lateral) < 2.8) {
          targetSlip = Math.max(targetSlip, 1 - (dsAhead - 4.5) / 31.5);
        }
      }
    }
    this.slipstream += (targetSlip - this.slipstream) * Math.min(1, dt * 6);

    // 2. ERS Battery Logic (depletes on Overtake boost, regens on braking + gentle passive MGU-H recovery)
    if (!input.ers || this.ersEnergy > 12) this._ersDry = false; else if (this.ersEnergy <= 2) this._ersDry = true; // 用光後要放開或充到 12 才能再開，避免一直開開關關
    const wantErs = input.ers && !this._ersDry && this.ersEnergy > 2 && input.throttle > 0.2;
    if (wantErs && !this.ersActive && this.isPlayer && this.playerIndex === 1 && audio) {
      audio.playERS();
    }
    this.ersActive = wantErs;
    if (this.ersActive) {
      this.ersEnergy = Math.max(0, this.ersEnergy - 24 * dt);
    } else {
      const regen = (input.brake > 0.1 && this.speed > 18 ? 18 : 2.8);
      this.ersEnergy = Math.min(100, this.ersEnergy + regen * dt);
    }

    // 3. Longitudinal Speed with Realistic Tire Grip Curve, High-Speed Aero Drag Wall & Slipstream!
    let wearGrip = 1.0;
    if (this.tireLife >= 60) {
      wearGrip = 0.94 + 0.06 * ((this.tireLife - 60) / 40);
    } else if (this.tireLife >= 30) {
      wearGrip = 0.76 + 0.18 * ((this.tireLife - 30) / 30);
    } else {
      wearGrip = 0.52 + 0.24 * (this.tireLife / 30);
    }
    // Durability Impact on Performance (100->65% full power; 65->35% slight drag; <35% noticeable fade; 0% Limp Mode 155km/h!)
    let wingFactor = 1.0;
    if (this.wingHealth <= 0.5) {
      wingFactor = 0.46; // Limp mode until pit repair!
    } else if (this.wingHealth < 35) {
      wingFactor = 0.72 + 0.14 * (this.wingHealth / 35);
    } else if (this.wingHealth < 65) {
      wingFactor = 0.86 + 0.10 * ((this.wingHealth - 35) / 30);
    } else {
      wingFactor = 0.96 + 0.04 * ((this.wingHealth - 65) / 35);
    }
    // Active AI difficulty scaling (lets Extreme rivals brake later, corner harder & exit faster!)
    const aiD = (!this.isPlayer && !this.finished && this.aiDiff) ? this.aiDiff : null;
    const baseMaxKmh = aiD && aiD.minBaseSpeed ? Math.max(this.spec.maxSpeedKmh, aiD.minBaseSpeed) : this.spec.maxSpeedKmh;
    const baseAccel  = aiD && aiD.minBaseAccel ? Math.max(this.spec.accel, aiD.minBaseAccel) : this.spec.accel;
    const aiSpeedMul = aiD ? (aiD.speedMul || 1.0) : 1.0;
    const aiAccelMul = aiD ? (aiD.accelMul || 1.0) : 1.0;
    const aiGripMul  = aiD ? (aiD.gripMul  || 1.0) : 1.0;
    const aiBrakeMul = aiD && aiD.pace > 1.04 ? 1.24 : 1.0;

    let maxKmh = baseMaxKmh * aiSpeedMul * wingFactor * (0.91 + 0.09 * wearGrip);
    if (this.drsOpen) maxKmh += this.spec.drsBonusKmh;
    if (this.ersActive && !inPitLimiter) maxKmh += this.spec.ersBonusKmh;
    if (this.slipstream > 0.1 && !inPitLimiter) maxKmh += 18 * this.slipstream;
    if (inPitLimiter) maxKmh = Math.min(maxKmh, 140); // Gentle, natural 140 km/h Pit Box approach assist!
    const maxMs = maxKmh / 3.6;

    this.throttle = Math.max(0, Math.min(1, input.throttle || 0));
    this.brake = Math.max(0, Math.min(1, input.brake || 0));
    this.prevSpeed = this.speed;

    // 玩家車的輪胎極限：驅動輪空轉、前輪鎖死、重心轉移
    const human = this.isPlayer && !this.finished, A = ASSISTS, vNow = Math.max(0, this.speed), downforce = Math.min(1, vNow / 72);
    this.absOn = Math.max(0, this.absOn - dt * 5); this.tcsOn = Math.max(0, this.tcsOn - dt * 5);
    if (human) {
      this.wt += (Math.max(-1, Math.min(1, this.gLong / 3.2)) - this.wt) * Math.min(1, dt * 7);
      // 驅動力需求：低速扭力大；橫向已經用掉的抓地力會讓後輪更容易空轉
      const latUse = Math.min(1.1, Math.abs(this.gLat) / 3.9), rearGrip = (0.76 + 0.50 * downforce + 0.12 * Math.max(0, this.wt)) * this.tire.gripMul * (0.62 + 0.38 * wearGrip) * (1 - 0.40 * Math.min(1, this.slide));
      const drive = this.throttle * (1.50 - 1.22 * Math.min(1, vNow / 74)) * (this.ersActive ? 1.16 : 1) * (this.spec.accel / 35);
      const over = Math.hypot(drive, latUse * 0.96) / rearGrip - 1.02; let wantSpin = Math.max(0, Math.min(1, over * 1.9)) * (this.throttle > 0.15 ? 1 : 0);
      if (A.tcs && wantSpin > 0.02) { if (wantSpin > 0.12) this.tcsOn = 1; wantSpin = Math.min(wantSpin, 0.05); }
      // 甩尾輔助（故事第 3 站）：點一下手煞就算數，不必按住；之後只要按著方向和油門就會繼續滑
      const ez = this.driftEase || 0; if (ez) { if (input.hand) { this._hbT = 0.42; this._dzT = 1.5; } else { this._hbT = Math.max(0, (this._hbT || 0) - dt); this._dzT = Math.max(0, (this._dzT || 0) - dt); } }
      const handOn = input.hand || (ez && this._hbT > 0 && Math.abs(input.steer || 0) > 0.2);
      this.hand = handOn && vNow > 4 ? Math.min(1, (this.hand || 0) + dt * 9) : Math.max(0, (this.hand || 0) - dt * 7); // 手煞車
      this.spin += (wantSpin - this.spin) * Math.min(1, dt * (wantSpin > this.spin ? 7 : 9));
      // 煞車需求超過前輪抓地力就鎖死
      const lockAt = (0.60 + 0.42 * downforce) * (0.70 + 0.30 * wearGrip) * (1 - 0.20 * Math.min(1, Math.abs(this.steerAngle))); let wantLock = vNow > 6 && this.brake > lockAt ? Math.min(1, (this.brake - lockAt) * 3.2) : 0;
      if (A.abs && wantLock > 0) { this.absOn = 1; wantLock = 0; }
      this.lockF += (wantLock - this.lockF) * Math.min(1, dt * (wantLock > this.lockF ? 8 : 11));
      if (this.lockF > 0.4) { this.flatSpot = Math.min(1, this.flatSpot + this.lockF * dt * 0.22); this.tireLife = Math.max(5, this.tireLife - this.lockF * dt * 5.5 * (this.wearK ?? 1)); }
    } else { this.spin = this.lockF = this.hand = 0; this.wt = 0; }

    // Nonlinear high-speed aerodynamic drag wall (noticeable pushback past 260 km/h unless in DRS/Slipstream!)
    const speedFrac = Math.min(1, Math.max(0, this.speed) / maxMs);
    const accelBoost = (this.ersActive ? 1.26 : 1.0) * (this.drsOpen ? 1.14 : 1.0) * (1 + this.slipstream * 0.14) * aiAccelMul;
    const dragMul = (this.drsOpen ? 0.80 : 1.0) * (1 - this.slipstream * 0.36);
    const absV = Math.abs(this.speed);
    const drag = (0.0020 * absV * absV + 0.000016 * absV * absV * absV) * dragMul;

    if (this.throttle > 0) {
      const a = baseAccel * accelBoost * (1.16 - 0.72 * speedFrac) * this.tire.gripMul * wearGrip * (1 - 0.55 * this.loose) * (1 - 0.42 * this.spin) * (1 - 0.34 * Math.min(1, this.slide)) * (1 - 0.7 * (this.hand || 0));
      this.speed += (a * this.throttle - drag * 0.28) * dt;
    } else if (Math.abs(this.speed) > 0.001) {
      // Natural engine braking & aerodynamic drag ALWAYS decelerate cleanly toward 0 (never accelerate backwards!)
      const decel = (6.8 + drag * 0.52) * dt;
      if (Math.abs(this.speed) <= decel) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * decel;
    }
    if (this.brake > 0) {
      if (this.speed > 1.0) {
        // Punchy high-downforce carbon-ceramic F1 brakes (strong initial bite + aero downforce assist!)
        const aeroBrakeMul = 1.18 + Math.min(0.65, (this.speed / 76) * 0.65);
        this.speed -= this.spec.brake * aiBrakeMul * aeroBrakeMul * this.brake * (0.74 + 0.26 * wearGrip) * (1 - 0.26 * this.lockF) * dt;
      } else {
        this.speed = Math.max(-12, this.speed - 16 * this.brake * dt);
      }
    }
    // Real Mountain Elevation Gravity Physics (climbs resist engine; steep downhills accelerate into hairpins!)
    if (track.hasElevation && Math.abs(projBefore.frame.tan.y) > 0.002) {
      this.speed -= 9.81 * projBefore.frame.tan.y * 1.45 * dt;
    }
    if (this.speed > maxMs) {
      if (inPitLimiter) {
        // Ultra-soft cruise ease into Pit Box (never jerks or feels stuck!)
        this.speed += (maxMs - this.speed) * Math.min(1, dt * 1.9);
      } else {
        this.speed += (maxMs - this.speed) * Math.min(1, dt * 4.5);
      }
    }
    if (inPitLimiter) {
      this.lateralSlip *= Math.max(0, 1 - dt * 10);
      // Gentle steering assist centering inside Pit Lane approaching the Pit Box
      if (projBefore.u >= pl.laneStart - 0.006 && projBefore.u <= pl.boxEnd) {
        const latErr = pl.laneCenterLat - this.lateral;
        this.pos.addScaledVector(projBefore.frame.right, latErr * Math.min(1, dt * 3.2));
      }
    }
    if (Math.abs(this.speed) < 0.08 && this.throttle === 0 && this.brake === 0) this.speed = 0;

    // 4. High-Downforce F1 Steering WITH Real Centrifugal Understeer Resistance & Lateral Weight Shift!
    const targetSteer = Math.max(-1, Math.min(1, input.steer || 0)); // +1 left, -1 right
    this.steerAngle += (targetSteer - this.steerAngle) * Math.min(1, dt * 11.0);

    const absSpd = Math.abs(this.speed);
    let yawRate = 0;
    let understeerOverload = 0;
    if (absSpd > 0.2) {
      const grip = this.spec.grip * this.tire.gripMul * wearGrip * wingFactor * aiGripMul;
      const highSpeedDamp = 1.0 / (1.0 + absSpd * (aiD && aiD.pace > 1.04 ? 0.0152 : 0.0185));
      const lowSpeedRamp = Math.min(1.0, absSpd / 10.0);
      const turnDir = this.speed >= 0 ? 1 : -1;
      // 打滑、鼻翼受損、前輪鎖死都會讓轉向變鈍；煞車時前輪受壓轉向更利，補油時反之
      const bite = (1 - 0.70 * this.loose) * (1 - 0.16 * this.frontDamage) * (1 - 0.78 * this.lockF) * (1 - 0.06 * this.wt) * (1 - 0.35 * Math.min(1, this.slide));
      const desiredYaw = (this.steerAngle * bite + this.steerPull * Math.min(1, absSpd / 30)) * this.spec.turnRate * grip * highSpeedDamp * lowSpeedRamp * turnDir;

      // Physical lateral G ceiling: charging into a sharp corner too fast triggers REAL understeer push & tire scrub!
      const maxLatG = 3.55 * grip * (1.0 + Math.min(0.35, absSpd / 110)); // downforce raises G limit slightly with speed
      const reqLatG = (absSpd * Math.abs(desiredYaw)) / 9.81;
      if (reqLatG > maxLatG && absSpd > 22) {
        const ratio = maxLatG / reqLatG;
        understeerOverload = Math.min(1.0, (reqLatG - maxLatG) / 2.4);
        // Saturate actual turn rate & scrub cornering speed when fighting centrifugal force!
        yawRate = desiredYaw * (0.45 + 0.55 * ratio);
        this.speed -= understeerOverload * (aiD && aiD.pace > 1.04 ? 9.0 : 16.5) * dt;
        // Outward centrifugal drift push (left turn -> +right push!)
        const pushSign = Math.sign(desiredYaw);
        this.lateralSlip += (pushSign * understeerOverload * (aiD && aiD.pace > 1.04 ? 4.4 : 7.8) - this.lateralSlip) * Math.min(1, dt * 6.5 * (1 - 0.8 * this.loose));
      } else {
        yawRate = desiredYaw;
        this.lateralSlip += (0 - this.lateralSlip) * Math.min(1, dt * 9.0 * (1 - 0.86 * Math.max(this.loose, Math.min(0.97, this.slide * 0.8 + this.spin * 1.2 + (this.hand || 0)))));
      }
      this.yaw += yawRate * dt;
      if (human) this._rearSlide(dt, yawRate, absSpd, input);

      // Tire scrubbing speed bleed even under normal hard high-G cornering
      const cornerLoad = Math.abs(this.steerAngle) * (absSpd / 74);
      if (cornerLoad > 0.34 && this.speed > 24) {
        this.speed -= cornerLoad * (aiD && aiD.pace > 1.04 ? 4.8 : 9.8) * dt;
      }
    } else {
      this.lateralSlip = 0;
    }

    // Cinema G-Force Telemetry (Longitudinal & Lateral G) + Visceral Carbon-Brake Nose-Dive & Roll!
    const rawGLong = dt > 0.001 ? ((this.speed - this.prevSpeed) / dt) / 9.81 : 0;
    const rawGLat = (absSpd * yawRate) / 9.81;
    this.gLong += (Math.max(-6.8, Math.min(3.4, rawGLong)) - this.gLong) * Math.min(1, dt * 12.5);
    this.gLat  += (Math.max(-4.8, Math.min(4.8, rawGLat))  - this.gLat)  * Math.min(1, dt * 9.5);

    const targetPitch = Math.max(-0.105, Math.min(0.052, this.gLong * 0.022));
    const targetRoll  = Math.max(-0.088, Math.min(0.088, -this.gLat * 0.019));
    this.pitchAnim += (targetPitch - this.pitchAnim) * Math.min(1, dt * 14);
    this.rollAnim  += (targetRoll - this.rollAnim) * Math.min(1, dt * 10);

    // Tire Load (0..1) for audio tire howl & smoke
    const latLoad = Math.max(0, (Math.abs(this.gLat) - 1.35) / 2.2);
    const brakeLoad = this.brake > 0.25 && this.speed > 14 ? this.brake * Math.min(1, this.speed / 45) : 0;
    this.tireLoad = Math.min(1, Math.max(understeerOverload, latLoad, brakeLoad * 0.72));
    this.scrub = understeerOverload; // 給聲音用

    // Calibrated Meaningful Tire Wear (Soft ~36%/lap -> MUST pit on Lap 2! Medium ~22%/lap, Hard ~12%/lap!)
    if (absSpd > 8 && this.totalProgress > 0) {
      const baseFriction = 0.62 * (absSpd / 76);
      const cornerWear = Math.abs(this.gLat) * 0.44 + understeerOverload * 0.85;
      const brakeWear = (this.brake > 0.25 && absSpd > 18) ? this.brake * 0.68 : 0;
      const kerbWear = this.onKerb ? 0.35 : 0;
      const wearPerSec = (baseFriction + cornerWear + brakeWear + kerbWear) * this.tire.wearRate * (aiD ? (aiD.wearMul || 1.0) : 1.0);
      this.tireLife = Math.max(5, this.tireLife - wearPerSec * dt * (this.wearK ?? 1));

      if (this.isPlayer && !this.tireWarned && this.tireLife < 32) {
        this.tireWarned = true;
        if (onEvent) onEvent('tire_low', this);
      }
    }

    // Tire lock-up, extreme understeer, persistent tarmac skid marks & damaged-engine vapor smoke!
    const locked = this.lockF > 0.25, spinning = this.spin > 0.18, drifting = (this.slide > 0.45 || (this.hand || 0) > 0.5) && Math.abs(this.speed) > 8;
    const heavyBrake = (this.isPlayer ? locked : this.brake > 0.30) && this.speed > 16;
    const sliding = Math.abs(this.lateralSlip) > 4.5 && this.loose > 0.05;
    const hardScrub = sliding || spinning || drifting || understeerOverload > 0.34 || (this.tireLife < 30 && Math.abs(this.gLat) > 1.8);
    const dmgSmoking = this.wingHealth < 45 && this.speed > 6;
    this.smokeTimer -= dt;
    this.skidTimer = Math.max(0, (this.skidTimer || 0) - dt);
    if (vfx && this.skidTimer <= 0 && (heavyBrake || hardScrub) && this.speed > (spinning ? 2 : 14)) {
      this.skidTimer = 0.026;
      vfx.emitSkid(this.pos, this.yaw, 1.48, heavyBrake ? -0.95 : 1.25, this.yaw - Math.atan2(this.lateralSlip, Math.max(1, Math.abs(this.speed))));
    }
    if (vfx && this.smokeTimer <= 0 && (heavyBrake || hardScrub || dmgSmoking)) {
      this.smokeTimer = dmgSmoking && !heavyBrake && !hardScrub ? 0.12 : 0.034;
      const fwdX0 = -Math.sin(this.yaw), fwdZ0 = -Math.cos(this.yaw);
      const wx = Math.cos(this.yaw), wz = -Math.sin(this.yaw), back = heavyBrake ? 1.55 : -1.5, d = heavyBrake ? 0.25 + 0.5 * (this.lockF || 0.3) : (dmgSmoking && !hardScrub ? 0.2 : Math.min(1, 0.15 + Math.max(this.slide || 0, this.spin || 0, (this.hand || 0) * 0.6, understeerOverload * 0.5)));
      for (const side of [-0.78, 0.78]) vfx.emitSmoke(new THREE.Vector3(this.pos.x + fwdX0 * back + wx * side, this.pos.y, this.pos.z + fwdZ0 * back + wz * side), new THREE.Vector3(fwdX0 * this.speed * 0.35 + wx * this.lateralSlip * 0.3, 0.5, fwdZ0 * this.speed * 0.35 + wz * this.lateralSlip * 0.3), 1, d);
      if (dmgSmoking && this.speed > 16 && Math.random() < 0.38) {
        vfx.emitSpark(this.pos.clone().add(new THREE.Vector3(0, 0.22, 0)), new THREE.Vector3(-fwdX0 * this.speed * 0.45, 1.4, -fwdZ0 * this.speed * 0.45), 3, 0.72);
      }
    }

    // 5. Integrate Position (Forward Velocity + Centrifugal Lateral Slip) & Solid Barrier Impact + Spark Rooster-Tails!
    const fwdX = -Math.sin(this.yaw);
    const fwdZ = -Math.cos(this.yaw);
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    this.pos.x += (fwdX * this.speed + rightX * this.lateralSlip) * dt;
    this.pos.z += (fwdZ * this.speed + rightZ * this.lateralSlip) * dt;

    stepBody(this, dt);
    const proj = track.project(this.pos, this.s);
    const bounds = track.getLateralBounds(proj.u, this.lateral);
    const wall = collideWall(this, track, proj, dt);
    if (wall) this.registerHit({ ...wall, dt }, vfx, audio, onEvent);
    this.lateral = proj.lateral;
    this.pos.y = proj.frame.pos.y || 0;
    recover(this, proj.frame, this.throttle > 0.2 || !this.isPlayer, dt);
    this.roadPitch += ((proj.frame.pitch || 0) - (this.roadPitch || 0)) * Math.min(1, dt * 10);

    // Kerb titanium sparks, chassis chatter phase & high-speed floor plank sparks!
    const onKerb = !bounds.inPitLane && Math.abs(this.lateral) > track.halfWidth - 0.85;
    this.onKerb = onKerb;
    if (onKerb && this.speed > 10) {
      this.kerbPhase = (this.kerbPhase || 0) + dt * (28 + this.speed * 0.75);
    }
    this.sparkTimer -= dt;
    if (vfx && this.sparkTimer <= 0 && (this.speed > 62 || (onKerb && this.speed > 36))) {
      this.sparkTimer = onKerb ? 0.045 : 0.085;
      const rearPos = this.pos.clone().addScaledVector(new THREE.Vector3(fwdX, 0, fwdZ), -2.2);
      vfx.emitSpark(rearPos, new THREE.Vector3(-fwdX * this.speed * 0.5, 1.5, -fwdZ * this.speed * 0.5), onKerb ? 3 : 2);
    }

    // 6. Track Progress, Sector Splits & Lap Detection
    const prevS = this.s;
    const newS = proj.s;
    let ds = newS - prevS;
    if (ds < -track.totalLength * 0.5) {
      // Crossed Start/Finish line forward!
      ds += track.totalLength;
      if (this.totalProgress > track.totalLength * (this.lap - 0.55)) { // 在線上來回不會重複計圈
        const lapTime = raceTime - this.lapStartTime;
        this.lastLapTime = lapTime;
        // Finalize S3
        this._recordSector(2, raceTime - this.sectorStartTime, onEvent);
        this.sectorStartTime = raceTime;
        this.lastSector = 0;

        const isBest = this.bestLapTime === null || lapTime < this.bestLapTime;
        if (isBest) this.bestLapTime = lapTime;

        if (this.lap >= totalLaps) {
          this.finished = true;
          this.finishTime = raceTime + this.penaltySec;
          if (onEvent) onEvent('finish', this);
        } else {
          this.lap += 1;
          this.lapStartTime = raceTime;
          if (onEvent) onEvent('lap', this, { lapTime, isBest });
        }
      } else if (this.totalProgress < track.totalLength * 0.45) {
        // Initial crossing from grid at race start
        this.lapStartTime = raceTime;
        this.sectorStartTime = raceTime;
      }
    } else if (ds > track.totalLength * 0.5) {
      ds -= track.totalLength;
    }
    this.s = newS;
    this.prevU = proj.u;
    this.totalProgress += ds;

    // Detect S1->S2 and S2->S3 sector transitions
    const curSec = track.getSector(proj.u);
    if (curSec !== this.lastSector && this.totalProgress > 150) {
      if (curSec === 1 && this.lastSector === 0) {
        this._recordSector(0, raceTime - this.sectorStartTime, onEvent);
        this.sectorStartTime = raceTime;
      } else if (curSec === 2 && this.lastSector === 1) {
        this._recordSector(1, raceTime - this.sectorStartTime, onEvent);
        this.sectorStartTime = raceTime;
      }
      this.lastSector = curSec;
    }

    // 7. Authentic 7/8-Speed Sequential F1 Gearbox, Real Upshift Cut & Rapid Downshift Auto-Blips!
    const gearMax = [0, 92, 136, 178, 218, 256, 294, 334, 390];
    const kmh = Math.max(0, this.speed * 3.6);
    // 換檔節奏：這台車的加速太快，一檔一檔升會每 0.4 秒換一次，聽起來很急。
    // 所以每檔至少待一段時間，換檔時看半秒後的車速，需要就直接跳檔。
    const want = (v) => { let q = 1; while (q < 8 && v > gearMax[q]) q++; return q; };
    this._gT = (this._gT ?? 9) + dt; this._gA = (this._gA || 0) + (((kmh - (this._gV ?? kmh)) / Math.max(1e-3, dt)) - (this._gA || 0)) * Math.min(1, dt * 5); this._gV = kmh;
    let g = this.prevGear > 0 ? this.prevGear : 1;
    if (kmh < 8) g = 1;
    else if (kmh > gearMax[g] * 0.99 && this._gT > (this._gDn ? 0.75 : 0.85)) { g = Math.min(8, Math.max(g + 1, Math.min(g + 3, want(kmh + Math.max(0, Math.min(75, this._gA * 0.75)))))); this._gT = 0; this._gDn = false; }
    else if (g > 1 && kmh < gearMax[g - 1] - 16 && this._gT > (this._gDn ? 0.42 : 0.60)) { g = Math.max(1, g - 3, Math.min(g - 1, want(Math.max(20, kmh + Math.min(0, Math.max(-60, this._gA * 0.32)) + 8)))); this._gT = 0; this._gDn = true; }
    this.gear = this.speed < -0.5 ? 0 : g; // 0 = R
    if (this.gear !== this.prevGear && this.gear > 0 && this.prevGear > 0) {
      const shiftedUp = this.gear > this.prevGear;
      if (kmh > 45 && this.spec.audioProfile !== 'ev_hyper') {
        this.exhaustPop = shiftedUp ? 1.0 : 0.72; // Dramatic titanium upshift / downshift exhaust flame pop!
      }
      if (!shiftedUp) {
        this.shiftBlip = 0.03; // Sharp visual + audio rev-match downshift blip spike!
      }
      if (this.isPlayer && this.playerIndex === 1 && audio) {
        audio.playShift(shiftedUp, this.rpmRatio);
      }
    }
    this.prevGear = this.gear;
    this.exhaustPop = Math.max(0, this.exhaustPop - dt * 6.5);
    this.shiftBlip = Math.max(0, (this.shiftBlip || 0) - dt * 2.8);

    // Carbon-ceramic brake rotor thermal glow (0 -> 1) + FIA 4Hz rain light blink!
    if (this.brake > 0.25 && this.speed > 18) {
      this.brakeHeat = Math.min(1, this.brakeHeat + this.brake * dt * 2.4);
    } else {
      this.brakeHeat = Math.max(0, this.brakeHeat - dt * 0.65);
    }
    this.rainBlinkPhase += dt * 16.0;

    const gUse = Math.max(1, this.gear);
    // 真實齒比：同一檔內轉速和車速成正比，升檔只掉一到三成（高速檔最少），不會每次都掉回低轉
    const mx = this.spec.maxRpm, id = this.spec.idleRpm, baseRatio = Math.max(0.14, Math.min(1.0, (kmh / gearMax[gUse] * mx - id) / (mx - id)));
    this.rpmRatio = Math.min(1.04, baseRatio + (this.shiftBlip || 0));
    this.rpm = Math.round(this.spec.idleRpm + this.rpmRatio * (this.spec.maxRpm - this.spec.idleRpm));

    // 8. Animate 3D Blender Rig (Wheels spin, Front wheels steer, DRS flap pivots!)
    this.wheelSpin -= (this.speed * dt) / 0.35 * (1 - (this.lockF || 0));
    this.wheelSpinR -= (this.speed * dt) / 0.35 * (1 + 0.9 * (this.spin || 0)) * (1 - (this.hand || 0)) + (this.spin || 0) * -16 * dt;
    this.drsAnim += ((this.drsOpen ? 1 : 0) - this.drsAnim) * Math.min(1, dt * 12);
    this.syncMesh();
  }

  // 後輪側滑：油門甩尾與收油/循跡煞車甩尾。施加的是自轉，行進方向靠慣性維持，所以車頭會先轉進去
  _rearSlide(dt, yawRate, v, input) {
    const beta = Math.atan2(this.lateralSlip, Math.max(2, v)), dir = Math.sign(yawRate) || Math.sign(this.yawVel) || 0, A = ASSISTS; // beta > 0：車身往右滑（車頭偏左）
    const cornering = Math.min(1, Math.abs(this.gLat) / 2.6), lift = Math.max(0, -this.wt) * cornering * (v > 16 ? 1 : 0);
    let kick = 0;
    if (this.spin > 0.06 && v > 3) kick += this.spin * (0.10 + 0.90 * cornering) * 17;                       // 給油過多
    if (lift > 0.30) kick += (lift - 0.30) * (this.brake > 0.2 ? 11 : 8.5) * (A.esc ? 0.35 : 1);              // 重心前移，車尾變輕
    if (A.esc) kick *= 0.30;
    const ez = this.driftEase || 0, si = Math.abs(input.steer || 0), glide = ez && si > 0.3 && this.throttle > 0.3 && this._dzT > 0 && Math.abs(beta) < 0.30; // 輔助：按著方向和油門時，穩定控制先不急著把車拉直
    if (glide && Math.sign(input.steer) === dir) kick += si * cornering * 3.2 * ez;
    if (ez && Math.abs(beta) > 0.34) this.yawVel *= Math.exp(-dt * 6); // 不會轉過頭
    const hb = this.hand || 0; if (hb > 0.05) { kick += hb * Math.abs(this.steerAngle) * Math.min(1, v / 14) * (Math.abs(beta) < 0.75 ? 13 : 0); this.speed -= Math.sign(this.speed) * Math.min(v, hb * (ez ? 2.4 : 4.5) * dt); }
    this.yawVel += dir * kick * dt;
    const s = Math.min(1.4, Math.abs(beta) / 0.30);
    this.slide += ((v > 6 ? s : 0) - this.slide) * Math.min(1, dt * (s > this.slide ? 14 : 3.2));
    // 反打方向盤可以把車救回來；穩定控制會自動幫忙
    if (Math.abs(beta) > 0.05) {
      const counter = Math.sign(input.steer || 0) === -Math.sign(beta) ? Math.abs(input.steer) : 0;
      this.yawVel += -Math.sign(beta) * Math.min(0.6, Math.abs(beta)) * (counter * 7.5 + (A.esc && hb < 0.05 ? (glide ? 1.0 : 6.0) : 0)) * dt;
      this.yawVel *= Math.exp(-dt * (counter * 2.6 + (A.esc && hb < 0.05 && !glide ? 3.0 : 0.4)));
      if (A.esc && hb < 0.05 && !glide && Math.abs(beta) > 0.12) this.lateralSlip *= Math.exp(-dt * 3.2);
    }
    if (Math.abs(beta) > 0.16 && v > 14) { this.driftT += dt; this.driftDeg = Math.abs(beta) * 57.3; } else this.driftT = Math.max(0, this.driftT - dt * 3);
  }

  _recordSector(idx, dur, onEvent) {
    if (dur < 4) return;
    const isBest = dur < this.bestSectors[idx];
    if (isBest) this.bestSectors[idx] = dur;
    this.sectorTimes[idx] = { time: dur, isBest };
    if (onEvent) onEvent('sector', this, { idx, dur, isBest });
  }

  computeAIInput(dt, track, difficulty, leaderProgress, allRacers, totalLaps = 3) {
    this.aiDiff = difficulty;
    const pace = difficulty.pace || 0.95;
    const cornerBoost = difficulty.cornerBoost || 1.0;
    const apexFocus = difficulty.apexFocus ?? 0.45;
    const brakeCap = difficulty.brakeCap || 40;
    const ersMin = difficulty.ersMin ?? 38;
    const noLeadSlowdown = !!difficulty.noLeadSlowdown;

    // AI Pit Strategy: on multi-lap races, AI genuinely peels into the 3D Pit Lane when tires/chassis fade!
    if (!this.aiWantPit && this.pitCooldown <= 0 && this.lap < totalLaps && (this.tireLife < 30 || this.wingHealth < 28)) {
      this.aiWantPit = true;
    }

    const pl = track.pitLane;
    const inPitApproach = this.aiWantPit && pl && (this.prevU > 0.90 || this.prevU <= pl.exitEnd);

    // Multi-point spline look-ahead for true Out-In-Out F1 Apex Racing Line & Late Braking Envelope!
    const lookDist = inPitApproach
      ? 14
      : (track.hasElevation
          ? (13 + Math.min(24, this.speed * 0.24))
          : (16 + Math.min(28, this.speed * 0.28)));
    const fAhead = track.getFrameAtS(this.s + lookDist);
    const fMid   = track.getFrameAtS(this.s + 52);
    const fFar   = track.getFrameAtS(this.s + 92);

    this.aiLaneTimer -= dt;
    if (inPitApproach) {
      this.aiTargetLat = this.prevU >= pl.entryStart && this.prevU <= pl.laneEnd
        ? pl.laneCenterLat
        : (track.halfWidth - 2.2);
    } else {
      if (this.aiLaneTimer <= 0) {
        this.aiLaneTimer = 1.6 + Math.random() * 2.2;
        this._aiWander = (Math.random() - 0.5) * 6.5;
      }
      // True racing line: curvature > 0 = Right turn (+right inside apex); curvature < 0 = Left turn (-right inside apex)!
      let idealLat = 0;
      const absNear = Math.abs(fAhead.curvature);
      const absMid  = Math.abs(fMid.curvature);
      if (absNear > 0.0035) {
        // Clip the inside apex cleanly with safe inner-wall margin!
        idealLat = Math.sign(fAhead.curvature) * Math.min(4.9, absNear * 360);
      } else if (absMid > 0.0065) {
        // Classic Out-In-Out: open entry wide on the outside before diving into the apex!
        idealLat = -Math.sign(fMid.curvature) * Math.min(4.2, absMid * 240);
      }
      const wander = this._aiWander || 0;
      const blended = idealLat * apexFocus + wander * (1 - apexFocus);
      this.aiTargetLat += (blended - this.aiTargetLat) * Math.min(1, dt * 6.5);
    }

    // 交通判斷：前車太近就挑空的一側超車，沒空間就跟車；並排時守住自己的車道不擠過去
    let followKmh = Infinity;
    if (!inPitApproach) {
      let lead = null, leadDs = 1e9;
      const L = track.totalLength, lim = track.halfWidth - 2.0;
      const others = [];
      for (const o of allRacers) {
        if (o === this) continue;
        let ds = o.s - this.s; if (ds > L * 0.5) ds -= L; if (ds < -L * 0.5) ds += L;
        if (ds < -7 || ds > 60) continue;
        others.push([o, ds]);
        if (ds > 2 && ds < 14 + Math.max(0, this.speed - o.speed) * 1.5 && Math.abs(o.lateral - this.lateral) < 2.7 && ds < leadDs) { lead = o; leadDs = ds; }
      }
      if (lead) {
        const closing = this.speed - lead.speed;
        let best = null, bestCost = 1e9;
        for (const lat of [lead.lateral - 2.75, lead.lateral + 2.75]) {
          if (Math.abs(lat) > lim) continue;
          let cost = Math.abs(lat - this.lateral);
          for (const [o, ds] of others) if (o !== lead && ds > -6 && ds < leadDs + 6 && Math.abs(o.lateral - lat) < 2.4) cost += 9;
          if (cost < bestCost) { bestCost = cost; best = lat; }
        }
        if (best !== null && bestCost < 8) this.aiTargetLat = best;
        if (Math.abs(lead.lateral - this.lateral) < 2.3 && leadDs < 6.0 + Math.max(0, closing) * 0.62) followKmh = Math.max(20, (lead.speed + (leadDs - 6.4) * 1.6) * 3.6);
      }
      for (const [o, ds] of others) if (Math.abs(ds) < 5.8) {
        const d = o.lateral - this.lateral;
        if (d > 0 && this.aiTargetLat > o.lateral - 2.5) this.aiTargetLat = Math.max(-lim, o.lateral - 2.5);
        if (d <= 0 && this.aiTargetLat < o.lateral + 2.5) this.aiTargetLat = Math.min(lim, o.lateral + 2.5);
      }
    }
    this._latCmd = this._latCmd === undefined ? this.lateral : this._latCmd;
    this._latCmd += Math.max(-7.5 * dt, Math.min(7.5 * dt, this.aiTargetLat - this._latCmd));
    const cmdLat = inPitApproach ? this.aiTargetLat : this._latCmd;

    const targetPos = fAhead.pos.clone().addScaledVector(fAhead.right, cmdLat);
    const dx = targetPos.x - this.pos.x;
    const dz = targetPos.z - this.pos.z;
    const desiredYaw = Math.atan2(-dx, -dz);
    let err = desiredYaw - this.yaw;
    while (err > Math.PI) err -= Math.PI * 2;
    while (err < -Math.PI) err += Math.PI * 2;
    const steerGain = inPitApproach ? 3.4 : (pace > 1.04 ? 3.45 : (track.hasElevation ? 3.05 : 2.75));
    const effTurnCap = this.spec.turnRate * this.spec.grip * (difficulty.gripMul || 1.0);
    const normSteerGain = steerGain * Math.min(1.06, 3.55 / Math.max(2.2, effTurnCap));
    const steer = Math.max(-1, Math.min(1, err * normSteerGain));

    // Physics-Based Corner Speed & Late-Braking Envelope (stay FLAT OUT until the real braking point!)
    const baseSpecKmh = difficulty.minBaseSpeed ? Math.max(this.spec.maxSpeedKmh, difficulty.minBaseSpeed) : this.spec.maxSpeedKmh;
    const effectiveSkill = pace > 1.04 ? (0.985 + (this.aiSkill - 0.95) * 0.45) : this.aiSkill;
    let targetKmh = (baseSpecKmh * (difficulty.speedMul || pace) + 42) * effectiveSkill;

    const baseLatA = track.hasElevation ? 28.5 : 35.0;
    const minCorner = track.hasElevation ? (78 * cornerBoost) : (112 * cornerBoost);
    const cornerSpeedMs = (curv) => {
      const ac = Math.abs(curv);
      if (ac < 0.0022) return 140;
      const kmh = Math.max(minCorner, Math.sqrt(baseLatA / ac) * 3.6 * cornerBoost);
      return kmh / 3.6;
    };

    if (inPitApproach && this.prevU >= pl.entryStart - 0.02 && this.prevU <= pl.boxEnd + 0.01) {
      targetKmh = 72;
    } else {
      const vNear = cornerSpeedMs(fAhead.curvature);
      const vMidCorner = cornerSpeedMs(fMid.curvature);
      const vFarCorner = cornerSpeedMs(fFar.curvature);
      // Only start braking when distance d actually requires slowing down at brakeCap m/s²!
      const vAllowMid = Math.sqrt(vMidCorner * vMidCorner + 2 * brakeCap * 38);
      const vAllowFar = Math.sqrt(vFarCorner * vFarCorner + 2 * brakeCap * 78);
      const minAllowKmh = Math.min(vNear, vAllowMid, vAllowFar) * 3.6;
      targetKmh = Math.min(targetKmh, minAllowKmh);
    }

    // Competitive Catch-Up Logic (Extreme AI pushes hard when behind and NEVER slows down artificially when leading!)
    const gapToLead = leaderProgress - this.totalProgress;
    if (!inPitApproach) {
      if (gapToLead > (pace > 1.04 ? 28 : 85)) {
        targetKmh *= (1 + (difficulty.rubberBand || 0.06));
      }
      // 等一下玩家：領先玩家越多就收一點油，讓比賽保持在看得到車尾的距離；被追上就恢復正常
      if (difficulty.spread) targetKmh *= 1 - difficulty.spread * this.aiRank;
      const ease = difficulty.ease || 0, ahead = this.aheadOfHuman ?? -1;
      if (ease && !noLeadSlowdown && ahead > 25) targetKmh *= 1 - ease * Math.min(1, (ahead - 25) / (difficulty.easeSpan || 240));
    }

    targetKmh = Math.min(targetKmh, followKmh) * (1 - 0.45 * this.loose);
    const curKmh = this.speed * 3.6;
    const deltaKmh = curKmh - targetKmh;
    const throttle = deltaKmh <= 2 ? 1 : (deltaKmh < 10 ? Math.max(0.25, 1 - deltaKmh / 12) : 0);
    const brakeThresh = pace > 1.04 ? 8 : 14;
    const brakeRamp = pace > 1.04 ? 28 : 48;
    const brake = deltaKmh > brakeThresh ? Math.min(1, (deltaKmh - brakeThresh + 4) / brakeRamp) : 0;
    const drs = !inPitApproach && track.isInDRS(this.prevU) && Math.abs(err) < 0.20 && brake < 0.05;
    // Deploy ERS aggressively on corner exits & straights (especially on Extreme!)
    const maxNearCurv = Math.max(Math.abs(fAhead.curvature), Math.abs(fMid.curvature) * 0.6);
    const ers = !inPitApproach && this.ersEnergy > ersMin && brake < 0.05 && maxNearCurv < (pace > 1.04 ? 0.0085 : 0.0032) && curKmh > (pace > 1.04 ? 95 : 140);

    return { throttle, brake, steer, drs, ers };
  }

  syncMesh() {
    // Visual Chassis/Aero Damage Tilt (< 45% durability) + Tactile Kerb Vibration Chatter!
    const dmgFrac = this.wingHealth < 45 ? (45 - this.wingHealth) / 45 : 0;
    const kerbVibY = (this.onKerb && this.speed > 10) ? Math.abs(Math.sin(this.kerbPhase || 0)) * 0.026 : 0;
    const kerbRoll = (this.onKerb && this.speed > 10) ? Math.sin((this.kerbPhase || 0) * 1.4) * 0.018 : 0;

    const S = this.sus;
    this.mesh.position.set(this.pos.x, this.pos.y + kerbVibY + S.h, this.pos.z);
    this.mesh.rotation.order = 'YXZ';
    this.mesh.rotation.set(
      (this.roadPitch || 0) + (this.pitchAnim || 0) + S.p - dmgFrac * 0.024,
      this.yaw,
      (this.rollAnim || 0) + kerbRoll + S.r + dmgFrac * 0.030
    );

    for (const sNode of this.rig.steerNodes) {
      // Tyrrell P34 6-wheeler: ALL 4 tiny front wheels (FL1/FR1/FL2/FR2) steer smoothly in unison!
      const isSecondAxle = sNode.name.includes('FL2') || sNode.name.includes('FR2');
      sNode.rotation.y = this.steerAngle * (isSecondAxle ? 0.30 : 0.38);
    }
    for (const spNode of this.rig.spinNodes) {
      // Physically accurate higher angular speed for Tyrrell P34's tiny 10-inch front tires!
      const isTinyFront = spNode.name.includes('FL1') || spNode.name.includes('FR1') || spNode.name.includes('FL2') || spNode.name.includes('FR2');
      spNode.rotation.x = (/_F[LR]/.test(spNode.name) ? this.wheelSpin : this.wheelSpinR) * (isTinyFront ? 1.62 : 1.0);
    }
    if (this.rig.boost) { const q = this.boostK = (this.boostK || 0) + ((this.ersActive ? 1 : 0) - (this.boostK || 0)) * 0.14; this.rig.boost.visible = q > 0.02; this.rig.boost.material.uniforms.uP.value = q; }
    this.rig.wheelBlur.value = Math.max(0, Math.min(1, (Math.abs(this.speed) * (1 - 0.95 * (this.lockF || 0)) - 9) / 16));
    this.rig.wear.value.x = Math.min(0.85, Math.max(0, this.totalProgress) / 9000);
    this.rig.wear.value.y = Math.max(0, Math.min(1, (96 - this.wingHealth) / 70));
    if (this.rig.drsNode) {
      this.rig.drsNode.rotation.x = this.drsAnim * (this.spec.drsOpenAngle || -0.42);
    }

    // Live Automotive Lighting: Reactive Crimson Brake Lights, FIA Blinking Rain Light, Glowing Brake Discs & Exhaust Flames!
    const braking = this.brake > 0.12;
    if (this.rig.tailLightMats && this.rig.tailLightMats.length) {
      const tlInt = braking ? 3.2 : 1.15;
      for (const m of this.rig.tailLightMats) m.emissiveIntensity = tlInt;
    }
    if (this.rig.rainLightMats && this.rig.rainLightMats.length) {
      const blinkOn = (Math.sin(this.rainBlinkPhase) > 0) || braking;
      const rlInt = braking ? 3.4 : (blinkOn ? 2.1 : 0.25);
      for (const m of this.rig.rainLightMats) m.emissiveIntensity = rlInt;
    }
    if (this.rig.brakeFlares && this.rig.brakeFlares.length) {
      const op = braking ? (0.72 + this.brake * 0.28) : 0.20;
      const sc = braking ? 0.82 : 0.46;
      for (const sp of this.rig.brakeFlares) {
        sp.material.opacity = op;
        sp.scale.set(sc, sc, 1);
      }
    }
    if (this.rig.brakeDiscMats && this.rig.brakeDiscMats.length) {
      const heatGlow = Math.pow(this.brakeHeat, 1.4) * 3.8;
      for (const m of this.rig.brakeDiscMats) m.emissiveIntensity = heatGlow;
    }
    if (this.rig.exhaustFlames && this.rig.exhaustFlames.length) {
      const fOp = this.exhaustPop * 0.92;
      const fSc = 0.28 + this.exhaustPop * 0.42;
      for (const fl of this.rig.exhaustFlames) {
        fl.material.opacity = fOp;
        fl.scale.set(fSc, fSc * 1.15, 1);
      }
    }
  }
}
