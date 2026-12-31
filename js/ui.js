// TAICHUNG GP — 介面：車庫三步驟、比賽畫面、觸控、設定
import { VEHICLES, TIRES, CAM_MODES, DIFFICULTIES, CIRCUITS, RELAY_ORDER } from './config.js?v=pit15';
import { ASSISTS } from './car.js?v=pit15';

const $ = (id) => document.getElementById(id);
const memo = new Map();
export function setText(id, v) { v = String(v); if (memo.get(id) === v) return; memo.set(id, v); const e = $(id); if (e) e.textContent = v; } // 有變才寫，避免每幀重排
const setCls = (id, v) => { const k = 'c:' + id; if (memo.get(k) === v) return; memo.set(k, v); const e = $(id); if (e) e.className = v; };
const setCss = (id, prop, v) => { const k = id + prop; if (memo.get(k) === v) return; memo.set(k, v); const e = $(id); if (e) e.style[prop] = v; };
const load = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch (_) { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (_) {} };

const STEPS = ['car', 'track', 'race'];
const ASSIST_KEY = 'taichung_gp_assist_v1', TOUCH_KEY = 'taichung_gp_touch_v1';
const MODE_ZH = { gp: '大獎賽', relay: '環島接力', tt: '單人計時', split: '雙人對戰' };
const DIFF_ZH = { classic: '輕鬆', normal: '標準', strong: '強勁', extreme: '極限' }, ATM_ZH = { day: '白天', dusk: '黃昏', night: '夜晚' }, TIRE_ZH = { soft: '軟胎', medium: '中胎', hard: '硬胎' };
const heat = (v) => { // v 0（完好）→1（全毀）：灰綠、黃、紅
  const c = v < 0.5 ? [[120, 138, 132], [246, 197, 0], v * 2] : [[246, 197, 0], [212, 42, 47], v * 2 - 1]; return `rgb(${c[0].map((a, i) => Math.round(a + (c[1][i] - a) * Math.max(0, Math.min(1, c[2])))).join(',')})`;
};

export class GameUI {
  constructor(game) {
    this.G = game; this.step = 'car'; this.trend = []; this._t = { tower: 0, map: 0, trend: 0 };
    $('rev').innerHTML = '<i></i>'.repeat(16); this.revs = [...$('rev').children]; this._lit = -1;
    this.zones = Object.fromEntries([...document.querySelectorAll('#car-map [data-z]')].map((e) => [e.dataset.z, e])); this.wheels = [...document.querySelectorAll('#car-map [data-w]')];
    this._steps(); this._assists(); this._touch(); this._noZoom(); this._layout(); window.addEventListener('resize', () => this._layout());
  }

  // ---------- 車庫 ----------
  _steps() {
    document.querySelectorAll('.step').forEach((b) => { b.onclick = () => this.garageStep(b.dataset.step); });
    $('btn-step-next').onclick = () => this.garageStep(STEPS[Math.min(2, STEPS.indexOf(this.step) + 1)]);
    $('btn-step-back').onclick = () => this.garageStep(STEPS[Math.max(0, STEPS.indexOf(this.step) - 1)]);
    window.addEventListener('keydown', (e) => { // 車庫也能只用鍵盤
      if (this.G.screen === 'splash' && e.code === 'Enter' && !$('modal-promo').classList.contains('show')) { e.preventDefault(); $('btn-enter-garage').click(); return; }
      if (this.G.screen !== 'garage' || document.querySelector('.modal-backdrop.show') || /SELECT|INPUT/.test(document.activeElement.tagName)) return;
      const d = e.code === 'ArrowRight' || e.code === 'ArrowDown' ? 1 : (e.code === 'ArrowLeft' || e.code === 'ArrowUp' ? -1 : 0);
      if (d && this.step === 'car') { const i = VEHICLES.findIndex((v) => v.id === this.G.selectedVehicleId); this.G._showGarageVehicle(VEHICLES[(i + d + VEHICLES.length) % VEHICLES.length].id, 0, this.G.selectedTireId); e.preventDefault(); }
      if (d && this.step === 'track') { const i = CIRCUITS.findIndex((v) => v.id === this.G.selectedCircuitId); this.G.selectCircuit(CIRCUITS[(i + d + CIRCUITS.length) % CIRCUITS.length].id); e.preventDefault(); }
    });
    // 塗裝色與賽車卡、賽道牌
    const sel = [$('p2-car-select'), $('relay-next-car')];
    VEHICLES.forEach((v) => {
      const b = document.createElement('button'); b.className = 'car-card'; b.dataset.id = v.id; b.style.setProperty('--c', v.liveries[0].badge); b.setAttribute('role', 'option'); b.innerHTML = `<b>${v.name}</b><span>${v.subtitle}</span>`;
      b.onclick = () => this.G._showGarageVehicle(v.id, 0, this.G.selectedTireId); $('car-list').appendChild(b);
      for (const s of sel) { const o = document.createElement('option'); o.value = v.id; o.textContent = v.name; s.appendChild(o); }
    });
    sel[0].value = this.G.p2VehicleId; sel[0].onchange = () => { this.G.p2VehicleId = sel[0].value; };
    CIRCUITS.forEach((c) => {
      const b = document.createElement('button'); b.className = 'circuit-card'; b.dataset.circuit = c.id; b.setAttribute('role', 'option');
      b.innerHTML = `<svg viewBox="2 2 82 56" aria-hidden="true"><path d="${c.svgPath}"/></svg><div><b>${c.name}</b><span>${c.region}</span></div>`; b.onclick = () => this.G.selectCircuit(c.id); $('circuit-list').appendChild(b);
    });
  }

  garageStep(s) {
    this.step = s; $('garage').dataset.step = s; $('garage').classList.remove('clean-view'); $('btn-clean-view').classList.remove('active'); this._layout(); this.summary();
    const q = s === 'track' ? '.circuit-card.selected' : (s === 'car' ? '.car-card.selected' : null), el = q && document.querySelector(q); if (el) el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  car(spec, liveryIdx) {
    document.querySelectorAll('.car-card').forEach((e) => { const on = e.dataset.id === spec.id; e.classList.toggle('selected', on); e.setAttribute('aria-selected', on); if (on) { const p = e.parentElement; if (p.scrollWidth > p.clientWidth) p.scrollTo({ left: e.offsetLeft - p.clientWidth / 2 + e.clientWidth / 2, behavior: 'smooth' }); } });
    setText('car-name', spec.name); setText('car-sub', spec.subtitle); setText('car-desc', spec.desc);
    for (const [k, id] of [['speed', 'speed'], ['accel', 'accel'], ['handling', 'hand'], ['aero', 'aero']]) { $(`stat-${id}`).style.width = `${spec.stats[k]}%`; setText(`stat-${id}-v`, spec.stats[k]); }
    const w = $('livery-swatches'); w.innerHTML = '';
    spec.liveries.forEach((l, i) => { if (l.story && !(this.G.story && this.G.story.paintOpen(l.story))) return; const b = document.createElement('button'); b.className = `swatch ${i === liveryIdx ? 'active' : ''}`; b.title = l.name; b.setAttribute('aria-label', l.name); b.style.background = l.glow ? `linear-gradient(135deg, ${l.color} 55%, ${l.glow} 55%)` : l.color; b.onclick = () => this.G._showGarageVehicle(spec.id, i, this.G.selectedTireId); w.appendChild(b); });
    setText('livery-name', (spec.liveries[liveryIdx] || spec.liveries[0]).name);
    $('btn-toggle-doors').classList.toggle('hidden', !spec.hasDoors); $('btn-toggle-doors').classList.remove('active'); $('btn-toggle-drs').classList.remove('active'); this.summary();
  }

  circuit(ct, lengthM, best) {
    document.querySelectorAll('.circuit-card').forEach((e) => { const on = e.dataset.circuit === ct.id; e.classList.toggle('selected', on); e.setAttribute('aria-selected', on); });
    $('circuit-preview-img').src = `${ct.thumbUrl}?v=relay1`; setText('circuit-preview-name', ct.name); setText('circuit-preview-sub', ct.subtitle.replace(/ · /g, '、')); setText('circuit-region-tag', ct.region);
    setText('circuit-length', lengthM ? `${(lengthM / 1000).toFixed(2)} km` : ''); setText('pb-display', best || '還沒跑過'); this.summary();
  }

  summary() {
    const G = this.G, v = VEHICLES.find((x) => x.id === G.selectedVehicleId), c = CIRCUITS.find((x) => x.id === G.selectedCircuitId); if (!v || !c) return;
    const p = [v.name, G.selectedMode === 'relay' ? `環島接力 ${RELAY_ORDER.length} 站` : c.name, `${G.selectedLaps} 圈`, ATM_ZH[G.selectedAtmos], TIRE_ZH[G.selectedTireId]]; if (G.selectedMode === 'gp') p.push(`對手${DIFF_ZH[G.selectedDiff]}`); setText('g-summary', p.join('，'));
    $('btn-start-race').textContent = G.selectedMode === 'relay' ? '出發，第 1 站' : '出發';
  }

  // 把車留在沒有被面板蓋住的區域
  _layout() {
    const G = this.G, w = G.vw, h = G.vh, cam = G.garageCam; if (!cam) return;
    document.documentElement.style.setProperty('--vh', `${h / 100}px`);
    let ox = 0, oy = 0, z = 1; const narrow = w <= 820 && !(h <= 520 && w > h);
    if (G.screen === 'splash') { if (narrow) { oy = -h * 0.14; } else { oy = -h * 0.17; ox = -w * 0.10; } } else if (this.step === 'car') { if (narrow) oy = h * 0.15; else { ox = -Math.min(380, w * 0.3) / 2; oy = h * 0.05; } }
    const asp = w / Math.max(1, h); cam.aspect = asp; cam.fov = Math.min(74, (G.screen === 'splash' ? 36 : (asp < 1.35 ? 44 : 40)) * (asp < 1 ? 1 + (1 - asp) * (G.screen === 'splash' ? 1.35 : 0.95) : 1));
    cam.setViewOffset(w, h, ox, oy, w, h); cam.zoom = z; cam.updateProjectionMatrix();
  }

  // ---------- 駕駛輔助 ----------
  _assists() {
    Object.assign(ASSISTS, load(ASSIST_KEY, {})); const boxes = [...document.querySelectorAll('[data-assist]')];
    const sync = () => { boxes.forEach((b) => { b.checked = ASSISTS[b.dataset.assist]; }); for (const k of ['abs', 'tcs', 'esc']) $(`lamp-${k}`).classList.toggle('off', !ASSISTS[k]); };
    boxes.forEach((b) => { b.onchange = () => { ASSISTS[b.dataset.assist] = b.checked; save(ASSIST_KEY, ASSISTS); sync(); b.blur(); }; }); sync();
  }

  // ---------- 觸控 ----------
  _touch() {
    const sc = this.G.simCtrl, sel = $('opt-touch'); let mode = load(TOUCH_KEY, 'auto'), seen = matchMedia('(pointer: coarse)').matches; if (!['auto', 'on', 'off'].includes(mode)) mode = 'auto'; sel.value = mode;
    const apply = () => { document.documentElement.classList.toggle('touch-on', mode === 'on' || (mode === 'auto' && seen)); };
    sel.onchange = () => { mode = sel.value; save(TOUCH_KEY, mode); apply(); sel.blur(); }; window.addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch' && !seen) { seen = true; apply(); } }, { passive: true }); apply();
    const hold = (id, on, off) => {
      const el = $(id); if (!el) return; const up = (e) => { if (el._pid !== e.pointerId) return; el._pid = null; off(); el.classList.remove('pressed'); };
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); el._pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) {} on(); el.classList.add('pressed'); if (navigator.vibrate && e.pointerType === 'touch') navigator.vibrate(8); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, up); el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    hold('ctrl-gas', () => { sc.throttle = 1; }, () => { sc.throttle = 0; }); hold('ctrl-brake', () => { sc.brake = 1; }, () => { sc.brake = 0; });
    hold('flag-drs', () => { sc.drs = true; }, () => { sc.drs = false; }); hold('flag-ers', () => { sc.ers = true; }, () => { sc.ers = false; });
    // 手機上拇指踩著油門，所以點一下就啟動；煞車、用完或離開路段時自動關（見 hud）
    this.latch = { drs: false, ers: false }; for (const k of ['drs', 'ers']) hold(`t-${k}`, () => { const p = this.G.p1; if (k === 'drs' && p && !p.drsAvailable) return; this.latch[k] = !this.latch[k]; sc[k] = this.latch[k]; }, () => {});
    document.querySelectorAll('.touch-keys .ico').forEach((e) => { const v = document.querySelector(`#${e.dataset.ico} svg:not(.hex)`); if (v) e.append(v.cloneNode(true)); }); hold('t-hand', () => { sc.hand = true; }, () => { sc.hand = false; });
    // 轉向：手指落在哪裡就從哪裡開始算，中間細、兩端粗
    const pad = $('steer-pad'); let pid = null, x0 = 0, R = 90; const set = (d) => { const k = Math.max(-1, Math.min(1, d / R)); sc.dragSteer = -Math.sign(k) * Math.abs(k) ** 1.35; pad.style.setProperty('--l', Math.max(0, -k).toFixed(2)); pad.style.setProperty('--r', Math.max(0, k).toFixed(2)); pad.style.setProperty('--x', k.toFixed(2)); };
    pad.addEventListener('pointerdown', (e) => { e.preventDefault(); pid = e.pointerId; try { pad.setPointerCapture(pid); } catch (_) {} const b = pad.getBoundingClientRect(); R = b.width * 0.36; const d = e.clientX - (b.left + b.width / 2); x0 = Math.abs(d) > R * 0.30 ? b.left + b.width / 2 : e.clientX; sc.dragging = true; pad.classList.add('pressed'); set(e.clientX - x0); if (navigator.vibrate && e.pointerType === 'touch') navigator.vibrate(6); });
    pad.addEventListener('pointermove', (e) => { if (e.pointerId === pid) set(e.clientX - x0); });
    const end = (e) => { if (e.pointerId !== pid) return; pid = null; sc.dragging = false; pad.classList.remove('pressed'); set(0); }; for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) pad.addEventListener(t, end);
  }

  // iPhone 會忽略 user-scalable=no：連點兩下（例如擦撞後猛按）或兩指同時按，整個網頁會被放大、按鍵跑到畫面外
  _noZoom() {
    if (/iPhone|iPod/.test(navigator.userAgent) && !navigator.standalone) document.documentElement.classList.add('is-iphone');
    const G = this.G, live = () => document.documentElement.classList.contains('touch-on') && (G.screen === 'racing' || G.screen === 'countdown' || G.screen === 'spectate');
    const FORM = 'select, input, label, textarea', opt = { passive: false, capture: true };
    let last = 0; const at = new Map();
    document.addEventListener('touchstart', (e) => { for (const t of e.changedTouches) at.set(t.identifier, [t.clientX, t.clientY]); if (e.cancelable && live() && !e.target.closest(`${FORM}, .modal, .fs-tip`)) e.preventDefault(); }, opt);
    document.addEventListener('touchmove', (e) => { if (e.cancelable && (e.touches.length > 1 || (live() && !e.target.closest('.modal, .fs-tip')))) e.preventDefault(); }, opt);
    document.addEventListener('touchend', (e) => {
      const quick = e.timeStamp - last < 400; last = e.timeStamp; if (at.size > 12) at.clear(); if (!e.cancelable || e.target.closest(FORM)) return;
      // 比賽中 touchstart 已擋掉預設動作，圖示鍵改由這裡觸發，踩著油門時也按得到
      if (!live() && !quick) return; e.preventDefault(); const b = e.target.closest('button:not(.tc), a'); if (!b) return;
      const t = e.changedTouches[0], q = b.getBoundingClientRect(), a = at.get(t.identifier); if (a && Math.hypot(t.clientX - a[0], t.clientY - a[1]) < 14 && t.clientX > q.left - 12 && t.clientX < q.right + 12 && t.clientY > q.top - 12 && t.clientY < q.bottom + 12) b.click();
    }, opt);
    for (const n of ['gesturestart', 'gesturechange', 'dblclick']) document.addEventListener(n, (e) => e.preventDefault(), opt);
    // 保險：萬一還是被放大，先要求瀏覽器縮回；縮不回來就把整個畫面反向縮小，剛好貼齊看得到的範圍
    const vv = window.visualViewport, meta = document.querySelector('meta[name=viewport]'), base = meta.content, B = document.body.style; if (!vv) return; let busy = 0;
    const fit = () => {
      const z = vv.scale || 1; if (z < 1.02) { if (B.transform) { B.transform = B.transformOrigin = ''; } return; }
      B.transformOrigin = '0 0'; B.transform = `translate(${vv.pageLeft}px, ${vv.pageTop}px) scale(${1 / z})`;
      if (!busy) { busy = 1; meta.content = `${base}, minimum-scale=1`; setTimeout(() => { meta.content = base; setTimeout(() => { busy = 0; }, 600); }, 80); }
    };
    vv.addEventListener('resize', fit); vv.addEventListener('scroll', fit); fit();
  }

  // iPhone 的瀏覽器不讓網頁自己進全螢幕，只有「頁面往下捲」時才會把網址列收起來。
  // 所以橫向時頁面留一段可以捲的空白（畫面本身都是固定的，不會跟著動），開賽前請玩家往上滑一下
  barsUp() { const c = document.documentElement.classList; return c.contains('is-iphone') && c.contains('touch-on') && innerWidth > innerHeight && innerHeight < Math.min(screen.width, screen.height) * 0.90; }
  fsTip(on, dt = 0) {
    const el = $('fs-tip'); if (on !== !!this._fsOn) { this._fsOn = on; this._fsT = 0; el.classList.toggle('show', on); el.classList.remove('stuck'); }
    if (!on) return; if (window.scrollY > 40) this._fsT += Math.min(0.1, dt); if (this._fsT > 1.6) el.classList.add('stuck'); // 滑過了還是沒收起來
  }

  goFullscreen() { // 手機上開賽時進全螢幕並鎖橫向；不支援就照常玩
    if (!document.documentElement.classList.contains('touch-on') || !matchMedia('(pointer: coarse)').matches) return;
    const d = document.documentElement; if (!document.fullscreenElement && d.requestFullscreen) d.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape').catch(() => {})).catch(() => {});
  }

  // ---------- 比賽畫面 ----------
  resetRace() { if (this.latch) { this.latch.drs = this.latch.ers = this.G.simCtrl.drs = this.G.simCtrl.ers = false; } this.trend = []; this._t.tower = this._t.map = 0; const c = $('delta-canvas'); c.getContext('2d').clearRect(0, 0, c.width, c.height); }

  tower(standings, focus, finLabel) {
    const lead = standings[0].totalProgress, me = standings.indexOf(this.G.p1), small = this.G.vh <= 520 || this.G.vw <= 820, n = small ? 4 : 10; let a = 0; if (standings.length > n) a = Math.max(0, Math.min(standings.length - n, me - 1));
    $('tower-rows').innerHTML = standings.slice(a, a + n).map((r, i) => {
      const gap = finLabel && r.finished ? '完賽' : (a + i === 0 ? '領先' : `+${Math.max(0, (lead - r.totalProgress) / 58).toFixed(1)}`);
      return `<div class="tower-row ${r === focus || r.isPlayer ? 'player' : ''}"><span class="tower-pos">${a + i + 1}</span><span class="tower-bar" style="background:${r.livery.badge}"></span><span>${r.code}</span><span class="tower-gap">${gap}</span></div>`;
    }).join('');
  }

  _trend(d, dt) { // 近 20 秒和最快圈的差距走勢：線往下是變快
    if (d === null) return; this._t.trend -= dt; if (this._t.trend > 0) return; this._t.trend = 0.2; this.trend.push(d); if (this.trend.length > 100) this.trend.shift();
    const c = $('delta-canvas'), g = c.getContext('2d'), W = c.width, H = c.height; g.clearRect(0, 0, W, H); const m = Math.max(0.4, ...this.trend.map(Math.abs)), y = (v) => H / 2 + v / m * (H / 2 - 4);
    g.fillStyle = 'rgba(244,245,239,.35)'; g.fillRect(0, H / 2 - 1, W, 2); g.lineWidth = 5; g.lineJoin = 'round'; g.strokeStyle = d <= 0 ? '#3fe39a' : '#ff7a70'; g.beginPath(); this.trend.forEach((v, i) => { const x = W - (this.trend.length - 1 - i) * (W / 100) - 4; if (i) g.lineTo(x, y(v)); else g.moveTo(x, y(v)); }); g.stroke();
  }

  hud(dt, { standings, rank, delta, fmt, needPit, pitLim }) {
    const G = this.G, p = G.p1;
    setText('hud-pos', rank); setText('hud-pos-n', `/ ${standings.length}`); setText('hud-lap', `${Math.min(p.lap, G.selectedLaps)} / ${G.selectedLaps} 圈`); setText('hud-clock', fmt(G.raceTime).replace(/^0/, ''));
    if (delta === null) setCls('hud-delta', 'hud-delta'); else { const c = Math.max(-99.99, Math.min(99.99, delta)); setCls('hud-delta', `hud-delta ${c <= -0.005 ? 'faster' : (c >= 0.005 ? 'slower' : '')}`); setText('hud-delta', `${c < 0 ? '−' : '+'}${Math.abs(c).toFixed(2)}`); }
    this._trend(delta, dt);
    for (let i = 0; i < 3; i++) { const s = p.sectorTimes[i]; setCls(`sec-${i + 1}`, `sec ${s ? (s.isBest ? 'purple' : 'green') : ''}`); setText(`sec-${i + 1}`, s ? s.time.toFixed(1) : `S${i + 1}`); }
    // 儀表
    setText('dash-speed', Math.max(0, Math.round(p.speed * 3.6))); setText('dash-gear', p.gear === 0 ? 'R' : p.gear); setCls('dash-gear', p.rpmRatio > 0.965 ? 'gear shift' : 'gear');
    const lit = Math.round(Math.max(0, (p.rpmRatio - 0.5) / 0.5) * 16); if (lit !== this._lit) { this._lit = lit; this.revs.forEach((e, i) => { e.className = i < lit ? (i > 13 ? 'on max' : (i > 10 ? 'on hi' : 'on')) : ''; }); }
    for (const [k, v] of [['abs', p.absOn], ['tcs', p.tcsOn], ['esc', ASSISTS.esc && p.slide > 0.35 ? 1 : 0]]) $(`lamp-${k}`).classList.toggle('on', v > 0.2);
    setCss('in-steer', 'transform', `translateX(${Math.round(-p.steerAngle * 108)}px)`); setCss('in-gas', 'transform', `scaleX(${p.throttle.toFixed(2)})`); setCss('in-brk', 'transform', `scaleX(${p.brake.toFixed(2)})`);
    setCls('flag-drs', `flag ${pitLim ? 'pit' : (p.drsOpen ? 'open' : (p.drsAvailable ? 'avail' : ''))}`); setText('flag-drs', pitLim ? '限速 140' : (p.drsOpen ? 'DRS 開' : 'DRS')); { const L = this.latch, sc = G.simCtrl; if (L.drs && (!p.drsAvailable || p.brake > 0.1)) L.drs = sc.drs = false; if (L.ers && (p.ersEnergy < 2.6 || p.brake > 0.1)) L.ers = sc.ers = false; } $('t-drs').classList.toggle('avail', !!p.drsAvailable && !p.drsOpen); $('t-drs').classList.toggle('open', !!p.drsOpen); $('t-ers').classList.toggle('on', !!p.ersActive);
    setCls('flag-ers', `flag ${p.ersActive ? 'on' : ''}`); setCss('ers-fill', 'transform', `scaleX(${(p.ersEnergy / 100).toFixed(2)})`); setText('ers-pct', Math.round(p.ersEnergy)); setCss('m-ers', 'transform', `scaleX(${(p.ersEnergy / 100).toFixed(2)})`); const eq = (p.ersEnergy / 100).toFixed(2); if (eq !== this._eq) { this._eq = eq; $('t-ers').style.setProperty('--q', eq); }
    // 車況圖
    const z = p.zones || {}; for (const k of ['f', 'l', 'r', 'b']) { const c = heat(Math.min(1, z[k] || 0)); if (this.zones[k]._c !== c) { this.zones[k]._c = c; this.zones[k].style.fill = c; } }
    const tw = 1 - p.tireLife / 100; this.wheels.forEach((e, i) => { const c = i < 2 && p.lockF > 0.3 ? '#fff' : (i > 1 && p.spin > 0.3 ? '#fff' : heat(Math.min(1, tw * 1.25 + (i < 2 ? (p.flatSpot || 0) * 0.3 : 0)))); if (e._c !== c) { e._c = c; e.style.fill = c; } });
    const t = Math.round(p.tireLife), hp = Math.round(p.wingHealth); setText('tire-pct', t); setText('hp-pct', hp); setText('m-tire', t); setText('m-hp', hp); setCls('m-tire', t < 32 ? 'bad' : ''); setCls('m-hp', hp < 35 ? 'bad' : ''); setCls('tire-pct', t < 32 ? 'bad' : ''); setCls('hp-pct', hp < 35 ? 'bad' : ''); $('hud-dash').classList.toggle('pit-urgent', needPit);
    if (G.selectedMode !== 'split') { this._t.tower -= dt; if (this._t.tower <= 0) { this._t.tower = 0.2; this.tower(standings); } this._t.map -= dt; if (this._t.map <= 0) { this._t.map = 0.05; G._drawMinimap(); } }
  }
}
