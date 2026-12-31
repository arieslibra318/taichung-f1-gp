// 故事模式「爺爺的疾風」：路線圖、漫畫、對話、比賽無線電、任務判定、星星與證物。
// 文字內容都在 story_data.js；這裡只管流程：漫畫 → 賽前對話 → 比賽（任務＋無線電）→ 賽後對話 → 結算。
import { CIRCUITS } from './config.js?v=pit19';
import { CAST, STATIONS, WHY, CHAPTERS, EVIDENCE, ASK0, ASK_END, ENDING, END_STARS, NOT_YET, OPEN, CLOSING } from './story_data.js?v=pit19';

const IMG = './images/story/', IV = 's2', SAVE = 'taichung_gp_story_v1', $ = (id) => document.getElementById(id);
const FREE = ['selectedMode', 'selectedVehicleId', 'selectedLiveryIdx', 'selectedCircuitId', 'selectedLaps', 'selectedGrid', 'selectedDiff', 'selectedTireId', 'selectedAtmos'];
const POINTS = [10, 7, 5, 3, 2, 1], SKY = { day: '白天', dusk: '黃昏', night: '夜晚' };

const COAST = [[121.54, 25.30], [121.80, 25.15], [122.0, 25.01], [121.83, 24.86], [121.87, 24.59], [121.77, 24.30], [121.64, 24.14], [121.61, 23.95], [121.53, 23.60], [121.45, 23.32], [121.38, 23.10], [121.17, 22.74], [121.0, 22.60], [120.90, 22.34], [120.88, 22.02], [120.84, 21.90], [120.72, 21.95], [120.68, 22.18], [120.58, 22.37], [120.44, 22.46], [120.27, 22.60], [120.17, 22.90], [120.05, 23.10], [120.12, 23.40], [120.14, 23.60], [120.18, 23.81], [120.32, 23.97], [120.42, 24.10], [120.52, 24.29], [120.67, 24.50], [120.80, 24.68], [120.93, 24.85], [121.08, 25.05], [121.24, 25.12], [121.41, 25.18]];
const XY = ([lo, la]) => [(lo - 119.25) * 150, (25.42 - la) * 164];
const star = (on) => `<svg class="st${on ? ' on' : ''}" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2l3 6.6 7 .8-5.2 4.8 1.4 7L12 17.7 5.8 21.2l1.4-7L2 9.4l7-.8z"/></svg>`;

export class StoryMode {
  constructor(G) {
    this.G = G; this.active = false; this.hold = false; this.shot = null; this.ch = null; this.tab = 'map'; this.data = this._load(); this._build();
  }

  _load() { try { const d = JSON.parse(localStorage.getItem(SAVE) || 'null'); if (d && d.ch) return d; } catch (_) {} return { ch: {}, ev: [] }; }
  _save() { try { localStorage.setItem(SAVE, JSON.stringify(this.data)); } catch (_) {} }
  stars(n) { return (this.data.ch[n] || {}).stars || 0; }
  total() { return STATIONS.reduce((a, s) => a + this.stars(s.n), 0); }
  done(n) { const c = this.data.ch[n]; return !!c && (c.done || c.stars > 0); }
  current() { for (const s of STATIONS) if (!this.done(s.n)) return s.n; return 9; } // 9＝全部跑完

  _build() {
    const el = $('story'); el.innerHTML = `
      <header class="st-top"><button class="st-back" id="st-back">回首頁</button><h2>爺爺的疾風</h2><button class="st-back st-reset" id="st-reset">從頭開始</button>
        <nav class="st-tabs"><button data-tab="map">路線圖</button><button data-tab="ev">證物板</button></nav><div class="st-total" id="st-total"></div></header>
      <div class="st-map"><div class="st-chart" id="st-chart"></div><aside class="st-card" id="st-card"></aside></div>
      <div class="st-ev" id="st-ev"></div>
      <div class="cm" id="cm"><div class="cm-page" id="cm-page"></div><button class="cm-next" id="cm-next" aria-label="下一格"></button><button class="cm-skip" id="cm-skip">跳過漫畫</button><div class="cm-hint" id="cm-hint"></div></div>
      <div class="st-film" id="st-film"><video id="st-film-v" playsinline preload="none"></video><button class="st-film-play" id="st-film-play" hidden>播放片頭</button><button class="cm-skip" id="st-film-skip">跳過片頭</button></div>`;
    $('st-back').onclick = () => this.exit(); $('st-reset').onclick = () => this._askReset();
    el.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { this.tab = b.dataset.tab; this.render(); }; });
    $('cm-next').onclick = () => this._comicNext(); $('cm-skip').onclick = () => this._comicEnd();
    $('st-film-skip').onclick = () => this._filmEnd(false);
    $('talk-next').onclick = () => this._talkNext(); $('talk-skip').onclick = () => this._talkEnd();
    window.addEventListener('keydown', (e) => {
      if ($('st-film').classList.contains('show')) { if (e.code === 'Tab') return; e.stopPropagation(); if (['Escape', 'Space', 'Enter'].includes(e.code) && document.activeElement !== $('st-film-play')) { e.preventDefault(); if (e.code === 'Escape') this._filmEnd(false); } return; }
      const talk = $('talk').classList.contains('show'), comic = $('cm').classList.contains('show'), panel = $('st-res').classList.contains('show'); if (!talk && !comic && !panel) return;
      if (e.code === 'Tab') return; e.stopPropagation(); if (e.repeat) { e.preventDefault(); return; } if (panel && !talk && e.code === 'Escape' && $('st-res').dataset.kind === 'reset') { $('st-res').querySelector('.st-go').click(); return; }
      if (panel && !talk) { if ((e.code === 'Space' || e.code === 'Enter') && !$('st-res').contains(document.activeElement)) { e.preventDefault(); if (performance.now() - this._panelAt > 900) $('st-res').querySelector('.st-go').click(); } return; } e.preventDefault();
      if (e.code === 'Escape') { if (talk) this._talkEnd(); else this._comicEnd(); } else if (['Space', 'Enter', 'ArrowRight', 'KeyD', 'NumpadEnter'].includes(e.code)) { if (talk) this._talkNext(); else this._comicNext(); }
    }, true);
    this.refreshCover();
  }

  // 首頁卡片上的進度
  refreshCover() {
    const c = this.current(), s = STATIONS[Math.min(c, 8) - 1], e = $('s-story-next'), g = $('s-story-go'); if (!e) return;
    e.textContent = c > 8 ? (this.data.end ? `完結，★ ${this.total()}／24` : `還差一個信封，★ ${this.total()}／24`) : `第 ${s.n} 站　${s.name}`; g.textContent = c > 1 ? '繼續' : '開始';
  }

  // 清掉故事進度重來；最快圈速和自由玩的設定不動
  played() { return !!this.data.seen || !!this.data.ev.length || Object.keys(this.data.ch).length > 0; }
  _askReset() {
    const c = this.current(), t = this.total(), at = c > 8 ? '八站都跑完' : `跑到第 ${c} 站`;
    this._panel(`<h3>要從第 1 站重新開始嗎？</h3><p class="rs-a">你目前${at}，有 ${t} 顆星。星星、證物和解鎖的塗裝會全部清掉，清掉就找不回來。</p><p class="rs-b">最快圈速和自由玩的設定都會留著。只想重玩某一站的話，在路線圖點那一站就好。</p><div class="res-b"><button class="st-alt" id="rs-yes">清掉，從頭開始</button><button class="st-go" id="rs-no">先不要</button></div>`, 'reset');
    $('rs-no').onclick = () => $('st-res').classList.remove('show'); $('rs-yes').onclick = () => this.reset();
  }
  reset() {
    this.data = { ch: {}, ev: [] }; this._save(); this._tk = null; this.n = 0; this.res = null; this.ch = CHAPTERS[1]; this.tab = 'map'; this.sel = 1;
    for (const o of [this.free, this.G]) if (o && ((this.G.vehicleSpec(o.selectedVehicleId).liveries[o.selectedLiveryIdx] || {}).story)) o.selectedLiveryIdx = 0; // 塗裝又鎖回去了
    $('st-res').classList.remove('show'); this.refreshCover(); this.render(); this._film();
  }

  // ---------- 進出 ----------
  open() {
    if (!this.free) { this.free = {}; for (const k of FREE) this.free[k] = this.G[k]; }
    this.active = true; this.ch = this.ch || CHAPTERS[1]; this.sel = Math.min(this.current(), 8); this.G.showScreen('story'); this.render();
    if (!this.data.film) this._film();
  }
  // 片頭：第一次進故事模式先播；完整看完，第 1 站就不再重播同樣內容的漫畫
  _film() {
    const v = $('st-film-v'), url = this.G.clipUrl('story_opening'); $('st-film').classList.add('show'); $('st-film-play').hidden = true;
    if (v.getAttribute('src') !== url) v.src = url; v.muted = !this.G.audio.flags.engine && !this.G.audio.flags.sfx; if (v.currentTime > 0) v.currentTime = 0;
    v.onended = () => this._filmEnd(true); v.onerror = () => this._filmEnd(false);
    const go = () => v.play().then(() => { $('st-film-play').hidden = true; }).catch(() => { if ($('st-film').classList.contains('show')) $('st-film-play').hidden = false; }); $('st-film-play').onclick = go; go();
  }
  _filmEnd(full) {
    const v = $('st-film-v'); if (!$('st-film').classList.contains('show')) return; v.onended = v.onerror = null; v.pause(); $('st-film').classList.remove('show');
    if (full) this.filmSeen(); else { this.data.film = this.data.film || 1; this._save(); } if (this.G.screen === 'story') this.render();
  }
  filmSeen() { this.data.film = 2; this.data.seen = 1; this._save(); }
  _restore() {
    const f = this.free, G = this.G; if (!f) return; this.free = null; const c = f.selectedCircuitId; for (const k of FREE) if (k !== 'selectedCircuitId') G[k] = f[k];
    if (G.selectedCircuitId !== c) G.selectCircuit(c); G.applyAtmosphere(f.selectedAtmos); if (this._line !== undefined) { G.track.setRacingLineVisible(this._line); this._line = undefined; }
  }
  exit(to = 'splash') { this._clear(); $('st-film-v').pause(); $('st-film').classList.remove('show'); this.active = false; this._restore(); this.refreshCover(); this.G.showScreen(to); }
  _clear() { this.hold = false; this.shot = null; this.queue = null; clearTimeout(this._t); for (const id of ['talk', 'cm', 'st-res', 'st-load']) $(id).classList.remove('show'); document.documentElement.classList.remove('story-talk'); $('st-live').className = 'st-live'; }
  backToMap() { this._clear(); $('story').classList.remove('over'); this.sel = Math.min(this.current(), 8); this.G.showScreen('story'); this.render(); }

  // ---------- 路線圖與證物板 ----------
  render() {
    const el = $('story'); el.dataset.tab = this.tab; el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab));
    $('st-reset').hidden = !this.played(); $('st-total').innerHTML = `${star(1)}<b>${this.total()}</b><span>／24</span>`; if (this.tab === 'map') { this._map(); this._card(); } else this._evidence();
  }
  _map() {
    const pts = STATIONS.map((s) => XY(s.at)), cur = Math.min(this.current(), 8), d = COAST.map((c, i) => `${i ? 'L' : 'M'}${XY(c).map((v) => v.toFixed(1)).join(' ')}`).join('') + 'Z';
    const road = (a, b) => pts.slice(a, b + 1).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    $('st-chart').innerHTML = `<svg viewBox="-96 -6 580 604" role="img" aria-label="環島八站路線圖">
      <path class="land-sh" d="${d}"/><path class="land" d="${d}"/><path class="land" d="M36 292l12-10 12 4 6 12-8 12-16 2-10-8z"/><path class="land" d="M58 318l10-3 5 8-9 7-8-4z"/>
      <path class="road" d="${road(0, 7)}"/>${cur > 1 ? `<path class="road done" d="${road(0, Math.min(cur - 1, 7))}"/>` : ''}
      ${pts.slice(1).map((b, i) => { const a = pts[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = L < 80 ? 0.5 : 0.56, x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t; return `<path class="way" d="M-8 -9L9 0L-8 9L-4 0Z" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${(Math.atan2(b[1] - a[1], b[0] - a[0]) * 57.3).toFixed(1)})${L < 80 ? ' scale(.8)' : ''}"/>`; }).join('')}
      ${STATIONS.map((s, i) => { const [x, y] = pts[i], k = this.done(s.n) ? 'done' : s.n === cur ? 'cur' : 'lock', [lx, ly] = s.lab, an = lx > 0 ? 'start' : lx < 0 ? 'end' : 'middle';
    return `<g class="stop ${k}${s.n === this.sel ? ' sel' : ''}" data-n="${s.n}" tabindex="0" role="button" aria-label="第 ${s.n} 站 ${s.name}"><circle class="hit" cx="${x}" cy="${y}" r="26"/><circle class="dot" cx="${x}" cy="${y}" r="15"/><text class="num" x="${x}" y="${y + 6}">${s.n}</text><text class="lab" x="${x + lx * 24}" y="${y + 6 + ly * 30}" text-anchor="${an}">${s.name}</text></g>`; }).join('')}</svg>`;
    $('st-chart').querySelectorAll('.stop').forEach((g) => { const go = () => { this.sel = +g.dataset.n; this.render(); }; g.onclick = go; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
  }
  _card() {
    const n = this.sel, s = STATIONS[n - 1], c = CHAPTERS[n], cur = this.current(), done = this.done(n), open = n <= cur, d = this.data.ch[n] || {}, ct = CIRCUITS.find((x) => x.id === s.track), end = n === 8 && done;
    const got = d.got || [0, 1, 2].map((i) => (d.stars || 0) > i), letter = end && !this.data.end, can = this.total() >= END_STARS;
    $('st-card').innerHTML = `<p class="st-no">第 ${n} 站</p><h3>${s.name}</h3><p class="st-sub">${ct.name}</p><p class="st-why">${letter ? (can ? '信封還沒拆。林曉在等你。' : `信封還沒拆。湊滿 ${END_STARS} 顆星，還差 ${END_STARS - this.total()} 顆。`) : open ? WHY[n] : '先完成前一站，才知道為什麼要去那裡。'}</p>
      ${open ? `<ul class="st-goals">${c.stars.map((g, i) => `<li class="${got[i] ? 'on' : ''}">${star(got[i])}<span>${g.t}</span></li>`).join('')}</ul><p class="st-car">開 KAZE 1600 疾風，${c.laps} 圈，${SKY[c.atmos]}</p>` : ''}
      ${letter && can ? '<button class="st-go" id="st-end">拆開信封</button><button class="st-alt" id="st-go">再跑一次</button>' : open ? `<button class="st-go" id="st-go">${done ? '再跑一次' : n === 1 ? '開始故事' : '前往這一站'}</button>${end && this.data.end ? '<button class="st-alt" id="st-end">重看結局</button>' : n === 1 && this.data.film ? '<button class="st-alt" id="st-film-go">重看片頭</button>' : done ? '<button class="st-alt" id="st-comic">重看漫畫</button>' : ''}` : ''}`;
    if (!open) return; $('st-go').onclick = () => { this.G.audio.ensure(); this.begin(n, !done && !(n === 1 && this.data.film === 2)); };
    if ($('st-film-go')) $('st-film-go').onclick = () => this._film();
    if ($('st-comic')) $('st-comic').onclick = () => { this.n = n; this._comic({ ...c, pre: `ch${n}` }, () => {}, '回路線圖'); };
    if ($('st-end')) $('st-end').onclick = () => { this.n = 8; const back = () => { this.data.end = 1; this._gain(['page8']); this._save(); this.render(); this._talk(CLOSING, () => document.documentElement.classList.remove('story-talk')); }; this._comic(ENDING, back, ENDING.go); };
  }
  _evidence() {
    const seen = this.data.seen, has = (k) => (EVIDENCE[k].from === 0 ? seen : this.data.ev.includes(k)), done = this.current() - 1, ask = done >= 8 ? (this.data.end ? ASK_END : '信封裡是什麼？') : done ? CHAPTERS[done].ask : ASK0;
    $('st-ev').innerHTML = `<div class="ev-ask"><small>現在要查的事</small><p>${seen ? ask : '先看完第 1 站的漫畫，證物就會貼上來。'}</p></div><div class="ev-wall">${Object.entries(EVIDENCE).filter(([k]) => has(k)).reverse().map(([, e]) => `<figure class="ev${/svg$/.test(e.img) ? ' face' : ''}"><div class="ev-i"><img src="${IMG}${e.img}?v=${IV}" alt=""></div><figcaption><b>${e.t}</b><span>${e.d}</span></figcaption></figure>`).join('')}
      ${STATIONS.slice(done).map((s) => `<div class="ev empty"><b>第 ${s.n} 站</b><span>${s.name}</span></div>`).join('')}</div>`;
  }
  _gain(keys) { const f = keys.filter((k) => !this.data.ev.includes(k)); this.data.ev.push(...f); return f; }
  // 每完成一站，疾風多一款塗裝（自由玩也能用）
  paintOpen(n) { return this.done(n); }

  // ---------- 一站的流程 ----------
  begin(n, withComic = true) { this.ch = CHAPTERS[n]; this.n = n; const go = () => this._toGrid(true); if (withComic) this._comic({ ...this.ch, pre: `ch${n}` }, go, this.ch.go); else go(); }

  // pages：每頁兩列、每列一到兩格；p 是格號，cap 旁白、say 對話框、let 信紙上的字
  _comic(c, done, last) {
    this._cm = { i: -1, c, done, last }; const cap = (b, i) => `<figcaption class="${b.say ? 'say' : b.let ? `let${b.hot ? ' hot' : ''}` : 'cap'} ${b.at || ''}" data-b="${i}"${b.st || b.tail ? ` style="${b.st || ''}${b.tail ? `--tail:${b.tail}` : ''}"` : ''}>${b.say || b.cap || b.let}</figcaption>`;
    $('cm-page').innerHTML = c.pages.map((pg) => `<div class="cm-sheet">${pg.map((row) => `<div class="cm-row${row.length === 1 ? ' solo' : ''}">${row.map((p) => `<figure class="cm-p" data-p="${p}" style="--w:${(c.wide || {})[p] || 1}"><img src="${IMG}${c.pre}_p${p}.webp?v=${IV}" alt="">${c.comic.map((b, i) => (b.p === p ? cap(b, i) : '')).join('')}</figure>`).join('')}</div>`).join('')}</div>`).join('');
    $('cm').classList.remove('end'); $('cm').classList.add('show'); this._comicNext();
  }
  _comicNext() {
    const s = this._cm; if (!s) return; if (s.i >= s.c.comic.length - 1) { this._comicEnd(); return; } s.i++; const b = s.c.comic[s.i], pg = $('cm-page');
    pg.querySelectorAll('.cm-p').forEach((p) => { p.classList.toggle('on', +p.dataset.p <= b.p); p.classList.toggle('now', +p.dataset.p === b.p); }); pg.querySelectorAll('.cm-sheet').forEach((e) => e.classList.toggle('now', !!e.querySelector('.now')));
    const me = pg.querySelector(`[data-b="${s.i}"]`); if (b.at) me.parentNode.querySelectorAll(`.${b.at}.on`).forEach((e) => e.classList.remove('on')); me.classList.add('on');
    const end = s.i === s.c.comic.length - 1; $('cm-hint').textContent = end ? s.last : '點一下看下一格'; $('cm').classList.toggle('end', end); if (!this.data.seen) { this.data.seen = 1; this._save(); }
  }
  _comicEnd() { const s = this._cm; if (!s) return; this._cm = null; if (!this.data.seen) { this.data.seen = 1; this._save(); } s.done(); setTimeout(() => { if (!this._cm) $('cm').classList.remove('show', 'end'); }, 60); }

  async _toGrid(talk) {
    const G = this.G, c = this.ch, s = STATIONS[this.n - 1]; $('st-load').classList.add('show'); $('st-res').classList.remove('show'); await new Promise((r) => setTimeout(r, 60));
    Object.assign(G, { selectedMode: 'gp', selectedVehicleId: c.vehicle, selectedLiveryIdx: c.livery, selectedLaps: c.laps, selectedGrid: c.grid, selectedDiff: c.diff, selectedTireId: c.tire });
    if (G.selectedCircuitId !== s.track || !G.track || G.track.circuitId !== s.track) G.selectCircuit(s.track); G.applyAtmosphere(c.atmos);
    if (this._line === undefined) this._line = !!G.track.racingLineVisible; G.track.setRacingLineVisible(true);
    this.hold = true; await G.startRace(); $('st-load').classList.remove('show');
    if (talk) { this.shot = { t: 0, k: 0 }; this._talk(c.before, () => this._mission()); } else this._go();
  }
  // 對話後給任務卡，按「上場」才開始倒數
  _mission() {
    const c = this.ch, s = STATIONS[this.n - 1]; this._panel(`<p class="st-no">第 ${s.n} 站　${s.name}</p><h3>這一站的任務</h3><ul class="st-goals">${c.stars.map((g) => `<li>${star(0)}<span>${g.t}</span></li>`).join('')}</ul><div class="res-b"><button class="st-go" id="res-go">上場</button></div>`, 'mission'); $('res-go').onclick = () => this._go();
  }
  _go() { $('st-res').classList.remove('show'); this.hold = false; this.shot = null; document.documentElement.classList.remove('story-talk'); this.G.clock.getDelta(); }
  restart() { this._clear(); this._toGrid(false); }
  // 對手強弱：每站可微調；連續失敗後可選「對手慢一點」
  tune(d) {
    const c = this.ch, easy = (this.data.ch[this.n] || {}).easy; if (!c.tune && !easy) return d; const k = `${this.n}${easy ? 'e' : ''}`; if (this._tk === k) return this._td; const t = { ...d, ...(c.tune || {}) };
    if (easy) { t.speedMul *= 0.89; t.pace *= 0.90; t.cornerBoost *= 0.90; t.ease = (t.ease || 0) + 0.14; t.dmgMul *= 0.5; } this._tk = k; return (this._td = t);
  }

  // ---------- 對話 ----------
  _talk(lines, done) { this.queue = { lines, i: -1, done }; for (const s of ['l', 'r']) { $(`talk-${s}`).removeAttribute('src'); $(`talk-${s}`).className = `talk-p ${s}`; } document.documentElement.classList.add('story-talk'); $('talk').classList.add('show'); this._talkNext(); }
  _talkNext() {
    const q = this.queue; if (!q) return; if (++q.i >= q.lines.length) { this._talkEnd(); return; } const [who, ex, text] = q.lines[q.i], a = CAST[who], me = $(`talk-${a.side}`), ot = $(`talk-${a.side === 'l' ? 'r' : 'l'}`), src = `${IMG}${who}_${ex}.svg?v=${IV}`;
    if (me.getAttribute('src') !== src) me.src = src; me.className = `talk-p ${a.side} on`; if (ot.getAttribute('src')) ot.className = `talk-p ${a.side === 'l' ? 'r' : 'l'} off`;
    $('talk-box').dataset.side = a.side; $('talk-name').textContent = a.name; const p = $('talk-text'); p.textContent = text; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  }
  _talkEnd() { const q = this.queue; if (!q) return; this.queue = null; $('talk').classList.remove('show'); q.done(); }

  // ---------- 比賽中：任務判定 ----------
  _plan() { // 每次上格線都重來
    const G = this.G, T = G.track, L = T.totalLength, c = this.ch; let c1 = L * 0.2; for (let s = 60; s < L; s += 4) if (Math.abs(T.getFrameAtS(s).curvature) > 0.006) { c1 = s; break; }
    this.said = new Set(); this.gap = 0; this.hitSaid = false; this.hitAt = -99; this.c1 = c1; this.time = 0; this._live = 0;
    const who = c.rival === '爺爺' ? '爺爺 1988' : c.rival || c.mate || '林曉'; this.foe = G.racers.find((r) => r.name === who) || null;
    this.m = { caught: false, caughtLap: 0, ahead: 0, walls: 0, wallAt: -9, drift: 0, dn: 0, dOn: 0, minHp: 100, gap: 0, me: [], him: [], elim: 0, out: false, outPos: 0, lead: false };
    const wear = Math.min(1, 3700 / (c.laps * L)); /* 按總里程換算，最後一圈還有抓地力 */ for (const r of G.racers) { r.wearK = wear; if (r.phantom) r.ghostT = Infinity; if (r === this.foe && c.head) this._ahead(r, c.head); } if (G.p1) G.p1.driftEase = c.drift ? 1 : 0;
    const el = $('st-live'); el.className = 'st-live'; el.textContent = ''; this._drawLive();
  }
  _ahead(r, m) { const f = this.G.track.getFrameAtS(m); r.pos.copy(f.pos); r.yaw = Math.atan2(-f.tan.x, -f.tan.z); r.s = m; r.prevU = f.u; r.lateral = 0; r.totalProgress = m; r.syncMesh(); } // 讓對方先走一段
  get touch() { return document.documentElement.classList.contains('touch-on'); }
  _dist() { const f = this.foe, p = this.G.p1; return f ? f.totalProgress - p.totalProgress : 0; } // 正數＝對方在前面
  _teams(order) { const t = {}; order.forEach((r, i) => { const a = r === this.G.p1 ? 0 : r.team; if (a !== undefined) t[a] = (t[a] || 0) + (POINTS[i] || 0); }); return t; }

  _mission_tick(dt) {
    const G = this.G, p = G.p1, m = this.m, goal = this.ch.goal; if (p.finished) return; m.minHp = Math.min(m.minHp, Math.round(p.wingHealth));
    if (goal === 'chase' && !m.caught) { m.ahead = this._dist() < -1.5 ? m.ahead + dt : 0; if (m.ahead > 0.8) { m.caught = true; m.caughtLap = p.lap; this.event(this.ch.caught, 'xia', 'h'); } }
    if (goal === 'duel') { const on = p.speed > 9 && Math.abs(Math.atan2(p.lateralSlip || 0, p.speed)) > 0.10; m.dOn = on ? 0.4 : Math.max(0, m.dOn - dt); if (on) m.drift += dt; if (m.dn < 2 && m.drift >= this.ch.drift[m.dn]) this.event(this.ch.driftSay[m.dn++], 'xia', 'h'); }
    if (goal === 'ghost' && this.foe) { // 用「經過同一個地方的時間」比，誰在前面都算得準
      const f = this.foe, t = G.raceTime, put = (h, r) => { const k = Math.floor(r.totalProgress / 10); if (k >= 0) for (let i = h.length; i <= k; i++) h[i] = t; }; put(m.me, p); put(m.him, f); const k = Math.min(m.me.length, m.him.length) - 1; if (k > 0) m.gap = m.me[k] - m.him[k];
    }
    if (goal === 'team') { const t = this._teams(G._getStandings()); m.pts = t; m.lead = (t[0] || 0) > Math.max(...Object.entries(t).filter(([k]) => k !== '0').map(([, v]) => v), 0); }
    if (goal === 'elim') this._eliminate();
  }
  // 淘汰賽：倒數第二名通過終點線時，還沒通過的那台出局
  _eliminate() {
    const G = this.G, m = this.m, k = m.elim + 1; if (k >= this.ch.laps) return; const on = G.racers.filter((r) => r.lap > k || r.finished).length; if (on < G.racers.length - 1 || on === G.racers.length) return;
    const out = G._getStandings().slice(-1)[0]; m.elim = k;
    if (out === G.p1) { m.out = true; m.outPos = G.racers.length; G.p1.finished = true; G.p1.finishTime = G.raceTime; G._enterFinishSpectate(); return; }
    G.removeRacer(out); this.event(`${out.name}出局，剩 ${G.racers.length} 台。`);
  }
  _liveText() {
    const m = this.m, p = this.G.p1, d = Math.round(this._dist()), far = (n) => (d > 0 ? `${n}在前 ${d} 公尺` : `領先${n} ${-d} 公尺`);
    switch (this.ch.goal) {
      case 'chase': return [m.caught ? '追上林曉了' : far('林曉'), `撞牆 ${m.walls}／2`, m.caught, m.walls > 2];
      case 'duel': return [far('阿風'), `${m.dOn > 0 ? '甩尾中' : '甩尾'} ${m.drift.toFixed(1)}${m.dn < 2 ? ` / ${this.ch.drift[m.dn]}` : ''} 秒`, d <= 0 || m.dOn > 0, false];
      case 'body': return [`車體 ${Math.round(p.wingHealth)}%`, m.minHp < 50 ? '低於 50%，沒保住' : `下一條線 ${m.minHp >= 85 ? 85 : m.minHp >= 70 ? 70 : 50}%`, m.minHp >= 85, m.minHp < 50];
      case 'ghost': return [m.gap <= 0 ? `領先爺爺 ${(-m.gap).toFixed(1)} 秒` : `落後爺爺 ${m.gap.toFixed(1)} 秒`, '', m.gap <= 0, m.gap > 3];
      case 'team': { const t = m.pts || {}; return [`你們 ${t[0] || 0} 分`, `另外兩隊 ${t[1] || 0}、${t[2] || 0}`, m.lead, false]; }
      case 'elim': { const o = this.G._getStandings().slice(-1)[0]; return m.elim + 1 >= this.ch.laps ? ['最後一圈，分勝負', '', true, false] : [o === p ? '你在最後一名' : `最後：${o.name}`, `這圈淘汰，剩 ${this.G.racers.length} 台`, false, o === p]; }
      case 'final': return [far('林曉'), '', d <= 0, false];
      default: return null;
    }
  }
  _drawLive() { const el = $('st-live'), t = this.active && this.ch ? this._liveText() : null; if (!t) { el.className = 'st-live'; return; } const h = `<b>${t[0]}</b>${t[1] ? `<span>${t[1]}</span>` : ''}`; if (el._h !== h) { el.innerHTML = h; el._h = h; } el.className = `st-live show${t[2] ? ' good' : ''}${t[3] ? ' bad' : ''}`; }

  // ---------- 比賽中的無線電 ----------
  tick(dt) { // 每格呼叫：直線上才說話，不在彎道裡分散注意力
    if (!this.active || !this.ch || !this.m || this.G.screen !== 'racing') return; const G = this.G, p = G.p1, T = G.track, L = T.totalLength; if (!p) return; this.gap -= dt; this.time += dt;
    this._mission_tick(dt); if (this.G.screen !== 'racing') return; this._live -= dt; if (this._live <= 0) { this._live = 0.12; this._drawLive(); }
    const u = (((p.s % L) + L) % L) / L; for (const [i, r] of this.ch.radio.entries()) if (r.urgent && !this.said.has(i) && p.lap === r.lap && u >= r.u) { this._radio(i, r, 5); return; }
    if (this.gap > 0) return; let calm = true; for (const d of [0, 20, 45, 70]) if (Math.abs(T.getFrameAtS((p.s + d) % L).curvature) > 0.0045) calm = false;
    this.ch.radio.forEach((r, i) => {
      if (this.gap > 0 || this.said.has(i) || r.urgent) return; if (r.corner) { if (p.lap === 1 && u * L > this.c1 - 210 && u * L < this.c1 - 40) this._radio(i, r, 5); return; }
      if (p.lap > r.lap || (p.lap === r.lap && u > r.u + 0.13 && u < 0.96)) { this.said.add(i); return; } if (p.lap === r.lap && u >= r.u && u < 0.96 && calm) this._radio(i, r, r.gap || 7);
    });
  }
  _radio(i, r, gap) {
    this.said.add(i); this.gap = gap; const G = this.G, p = G.p1, pos = G._getStandings().indexOf(p) + 1;
    this.say(typeof r.say === 'function' ? r.say({ pos, n: G.racers.length, touch: this.touch, hurt: this.time - this.hitAt < 9, m: this.m, gap: Math.round(this._dist()), hp: Math.round(p.wingHealth) }) : r.say, r.who || 'xia', r.ex || 'n');
  }
  event(text, who = 'xia', ex = 'n') { this.gap = 5; this.say(text, who, ex); }
  say(text, who = 'xia', ex = 'n') {
    const G = this.G, el = $('team-radio'); if (!G.audio.flags.radio) return; el.innerHTML = `<img src="${IMG}${who}_${ex}.svg?v=${IV}" alt=""><strong>${CAST[who].name}</strong><span>${text}</span>`; el.classList.add('show', 'story'); clearTimeout(G._radioTimer); G._radioTimer = setTimeout(() => el.classList.remove('show'), 2400 + text.length * 130);
  }
  // 引擎原本的系統廣播：故事中只留下有用的，改由霞姨說
  onSystemRadio(sender) { if (!this.active) return false; return sender !== '維修站'; }
  onImpact(k, data) {
    if (!this.active || !this.m) return; if (k > 0.2) this.hitAt = this.time; const m = this.m;
    if (data && data.isWall && k > 0.16 && this.time - m.wallAt > 1.5) { m.walls++; m.wallAt = this.time; }
    if (!this.hitSaid && k > 0.35 && this.gap < 4) { this.hitSaid = true; this.event(this.ch.hit, 'xia', 's'); }
  }

  // ---------- 完賽 ----------
  onFinish() {
    const G = this.G, m = this.m, p = G.p1, s = G._getStandings(), f = this.foe, r = { fin: !m.out, out: m.out, pos: m.out ? m.outPos : s.indexOf(p) + 1, time: p.finishTime || G.raceTime, best: p.bestLapTime, ...m };
    r.pos = m.out ? m.outPos : r.pos; r.beat = !!f && s.indexOf(f) > s.indexOf(p); r.ahead = r.beat; r.matePos = f ? s.indexOf(f) + 1 : 0; const t = this._teams(s); r.pts = t; r.teamWin = (t[0] || 0) > Math.max(t[1] || 0, t[2] || 0);
    if (this.ch.goal === 'ghost' && f) { const k = m.me.length - 1; r.delta = f.finished ? r.time - f.finishTime : (m.him.length > 1 ? m.me[Math.min(k, m.him.length - 1)] - m.him[Math.min(k, m.him.length - 1)] : 0); }
    this.res = r; const c = this.ch, old = this.data.ch[this.n] || {}, first = !!c.stars[0].ok(r); r.oks = c.stars.map((g) => first && !!g.ok(r)); r.got = r.oks.filter(Boolean).length; r.win = first; r.was = this.done(this.n); const og = old.got || [0, 1, 2].map((i) => (old.stars || 0) > i), ng = og.map((g, i) => g || r.oks[i]);
    const d = (this.data.ch[this.n] = { ...old, got: ng, stars: ng.filter(Boolean).length, pos: Math.min(r.pos, old.pos || 99), best: Math.min(r.best || 1e9, old.best || 1e9), fail: first ? 0 : (old.fail || 0) + 1 }); if (first) { d.done = 1; d.easy = 0; this._tk = null; } r.fresh = first ? this._gain(c.gain) : []; this._save();
    this._t = setTimeout(() => { this.shot = { t: 0, k: 1 }; $('st-live').className = 'st-live'; if (first && !r.was) this._talk(c.after(r), () => this._afterTalk()); else if (!first && c.lose) this._talk(c.lose, () => this._result()); else this._afterTalk(); }, m.out ? 1200 : 1900);
  }
  // 第 8 站：星星夠就拆信封，不夠就先留著
  _afterTalk() {
    if (this.n !== 8 || !this.res.win || this.data.end) { this._result(); return; }
    if (this.total() < END_STARS) { this._talk(NOT_YET(this.total()), () => this._result()); return; }
    this._talk(OPEN, () => { $('story').classList.add('over'); this._comic(ENDING, () => { $('story').classList.remove('over'); this.data.end = 1; this.res.fresh = this._gain(['page8']); this._save(); this._talk(CLOSING, () => this._result()); }, ENDING.go); });
  }
  // 卡關三次：可以先看後續
  _skip() { const c = this.ch, d = this.data.ch[this.n]; d.done = 1; d.fail = 0; this.res.skip = true; this.res.win = true; this.res.fresh = this._gain(c.gain); this._save(); $('st-res').classList.remove('show'); this._talk([['xia', 'n', '輸贏先放一邊，把事情弄清楚比較要緊。'], ...c.after({ ...this.res, delta: 1 }).slice(c.skipFrom || 0)], () => this._afterTalk()); }
  _fmt(t) { if (!t || t > 1e8) return '--'; const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`; }
  _head(r) { // 結算標題跟著任務走
    const g = this.ch.goal; if (r.skip) return '先往下走'; if (g === 'chase') return r.caught ? '追上了' : '沒追上'; if (g === 'duel') return r.beat ? '贏了' : '輸了'; if (g === 'body') return r.minHp >= 50 ? `車體 ${r.minHp}%` : '車尾沒保住';
    if (g === 'ghost') return r.delta < 0 ? `快 ${(-r.delta).toFixed(2)} 秒` : `慢 ${r.delta.toFixed(2)} 秒`; if (g === 'team') return `${r.pts[0] || 0} 分，${r.teamWin ? '最高' : '不夠'}`; if (g === 'elim' && r.out) return `剩 ${r.pos} 台時出局`; return `第 ${r.pos} 名`;
  }
  _note(r) { const g = this.ch.goal; return g === 'chase' ? `第 ${r.pos} 名，撞牆 ${r.walls} 次` : g === 'duel' ? `甩尾 ${r.drift.toFixed(1)} 秒` : g === 'body' ? `第 ${r.pos} 名` : g === 'team' ? `你第 ${r.pos} 名，林曉第 ${r.matePos} 名` : `總時間 ${this._fmt(r.time)}`; }
  _result() {
    const r = this.res, c = this.ch, n = this.n, d = this.data.ch[n] || {}, ev = r.fresh.map((k) => EVIDENCE[k]), paint = r.win && !r.was ? this._paint(n) : null, last = n === 8; document.documentElement.classList.add('story-talk');
    const right = !r.win ? `<small>再試一次</small><p class="res-ask">${c.stars[0].t}，就能繼續。</p>${d.fail >= 3 && !d.easy ? '<p class="res-next">已經試了三次。可以讓對手慢一點，或先看後續，之後再回來拿星星。</p>' : d.easy ? '<p class="res-next">對手已經放慢了。</p>' : ''}`
      : `${ev.length ? `<small>新證物</small><div class="res-ev">${ev.map((e) => `<figure><img src="${IMG}${e.img}?v=${IV}" alt=""><figcaption>${e.t}</figcaption></figure>`).join('')}${paint ? `<figure class="paint"><i style="background:${paint.color}"></i><figcaption>塗裝：${paint.name}</figcaption></figure>` : ''}</div>` : paint ? `<small>新塗裝</small><div class="res-ev"><figure class="paint"><i style="background:${paint.color}"></i><figcaption>${paint.name}</figcaption></figure></div>` : ''}
        ${last ? (this.data.end ? '<p class="res-ask">爺爺的疾風，完。</p><p class="res-next">塗裝都放在自由玩的車庫裡了。</p>' : `<small>還沒解開</small><p class="res-ask">信封裡是什麼？</p><p class="res-next">湊滿 ${END_STARS} 顆星，還差 ${Math.max(0, END_STARS - this.total())} 顆</p>`) : `<small>還沒解開</small><p class="res-ask">${c.ask}</p><small>下一站</small><p class="res-next">${c.next}</p>`}`;
    const btns = !r.win ? `<button class="st-alt" id="res-map">回路線圖</button>${d.fail >= 3 && !d.easy ? '<button class="st-alt" id="res-skip">先看後續</button><button class="st-alt" id="res-easy">對手慢一點</button>' : d.fail >= 3 ? '<button class="st-alt" id="res-skip">先看後續</button>' : ''}<button class="st-go" id="res-again">再跑一次</button>`
      : `<button class="st-alt" id="res-again">再跑一次</button><button class="st-alt" id="res-ev">看證物板</button>${last || this.current() > 8 ? '<button class="st-go" id="res-map">回路線圖</button>' : '<button class="st-alt" id="res-map">回路線圖</button><button class="st-go" id="res-next">下一站</button>'}`;
    this._panel(`<div class="res-l"><p class="st-no">第 ${n} 站　${STATIONS[n - 1].name}</p><h3>${this._head(r)}</h3><div class="res-stars">${r.oks.map((o) => star(o)).join('')}</div>
      <ul class="st-goals">${c.stars.map((g, i) => `<li class="${r.oks[i] ? 'on' : 'no'}">${star(r.oks[i])}<span>${g.t}</span></li>`).join('')}</ul><p class="st-car">${this._note(r)}　最快圈 ${this._fmt(r.best)}</p></div>
      <div class="res-r">${right}</div><div class="res-b">${btns}</div>`, 'result');
    const on = (id, f) => { if ($(id)) $(id).onclick = f; }; on('res-again', () => this.restart()); on('res-ev', () => { this.tab = 'ev'; this.backToMap(); }); on('res-map', () => { this.tab = 'map'; this.backToMap(); });
    on('res-easy', () => { d.easy = 1; this._tk = null; this._save(); this.restart(); }); on('res-skip', () => this._skip()); on('res-next', () => { const k = this.current(); this.tab = 'map'; this.backToMap(); this.sel = k; this.begin(k, true); });
  }
  _paint(n) { const v = this.G.vehicleSpec('kaze1600'); return v.liveries.find((l) => l.story === n); }
  _panel(html, kind) { const e = $('st-res'); e.dataset.kind = kind; this._panelAt = performance.now(); $('st-res-in').innerHTML = html; e.classList.add('show'); }

  // 對話時的鏡頭：繞著疾風慢慢移動
  camera(cam, dt) {
    const s = this.shot, p = this.G.p1; if (!s || !p) return false; s.t += dt; const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), a = s.k ? 2.6 + s.t * 0.05 : -0.62 + s.t * 0.035, R = s.k ? 6.2 : 5.4, x = Math.sin(a) * R, z = -Math.cos(a) * R, y = (p.pos.y || 0);
    cam.position.set(p.pos.x + x * cs + z * sn, y + (s.k ? 1.5 : 1.05), p.pos.z - x * sn + z * cs); cam.up.set(0, 1, 0); if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } const dx = p.pos.x - cam.position.x, dz = p.pos.z - cam.position.z, d = Math.hypot(dx, dz) || 1, o = innerWidth > innerHeight ? 0.42 : 0; cam.lookAt(p.pos.x + dz / d * o, y + (innerHeight < 430 ? 0.05 : 0.72), p.pos.z - dx / d * o); return true;
  }
}
