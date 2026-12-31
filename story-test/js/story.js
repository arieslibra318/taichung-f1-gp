// 故事模式「爺爺的疾風」：八站路線圖、漫畫、對話、比賽無線電、星星與證物。
// 每一站的內容都寫在 CHAPTERS；流程是 漫畫 → 賽前對話 → 比賽（無線電）→ 賽後對話 → 結算。
import { CIRCUITS } from './config.js?v=pit11';

const IMG = './images/story/', SAVE = 'taichung_gp_story_v1', PLAYABLE = 1, $ = (id) => document.getElementById(id);
export const CAST = {
  xiang: { name: '阿翔', side: 'r' }, xia: { name: '霞姨', side: 'l' }, xiao: { name: '林曉', side: 'l' },
};
const FREE = ['selectedMode', 'selectedVehicleId', 'selectedLiveryIdx', 'selectedCircuitId', 'selectedLaps', 'selectedGrid', 'selectedDiff', 'selectedTireId', 'selectedAtmos'];

// 站名、經緯度（路線圖用）與任務
const STATIONS = [
  { n: 1, track: 'taipei101', name: '台北 101', at: [121.56, 25.03], lab: [-1, 0] },
  { n: 2, track: 'beiyi_coast', name: '北宜 × 北海岸', at: [121.86, 25.09], lab: [1, -0.2] },
  { n: 3, track: 'yilan_9bends', name: '九彎十八拐', at: [121.74, 24.83], lab: [1, 0.1] },
  { n: 4, track: 'taroko_cliff', name: '太魯閣', at: [121.60, 24.17], lab: [1, 0] },
  { n: 5, track: 'taitung_coast', name: '台東海岸', at: [121.36, 23.10], lab: [1, 0] },
  { n: 6, track: 'kaohsiung_bay', name: '高雄亞灣', at: [120.30, 22.62], lab: [1, 0.25] },
  { n: 7, track: 'penghu_bridge', name: '澎湖跨海大橋', at: [119.58, 23.60], lab: [-1, 0] },
  { n: 8, track: 'taichung', name: '台中七期', at: [120.65, 24.16], lab: [1, 0] },
];
const WHY = {
  1: '跑完這一站，才有資格參加後面七站。看台上很多人認得這台車。',
  2: '林曉說，追得上她，她才肯講她爺爺是怎麼說的。', 3: '阿風只幫贏過他的人看車。', 4: '車尾的舊傷撐不住了，再撞就得退賽。',
  5: '照著爺爺筆記裡的煞車點跑，才看得懂他的記號。', 6: '抽籤和林曉同一隊。老攝影師有一卷沒人看過的底片。', 7: '淘汰賽，最後三名才能進台中決賽。', 8: '爺爺停車的那條直線。這次要開過終點。',
};
const CHAPTERS = {
  1: {
    laps: 2, grid: 6, diff: 'classic', tire: 'hard', atmos: 'night', vehicle: 'kaze1600', livery: 4,
    stars: [{ t: '跑完 2 圈', ok: (r) => r.fin }, { t: '前 4 名', ok: (r) => r.pos <= 4 }, { t: '前 2 名', ok: (r) => r.pos <= 2 }],
    rivals: [
      { code: 'LIN', name: '林曉', vehicleId: 'akatsuki', liveryIdx: 0, skill: 0.99 }, { code: 'HSU', name: '許家豪', vehicleId: 'lotus79', liveryIdx: 0, skill: 0.98 },
      { code: 'CHO', name: '周子維', vehicleId: 'ferrari550', liveryIdx: 0, skill: 0.97 }, { code: 'PAN', name: '潘美玲', vehicleId: 'tyrrell_p34', liveryIdx: 0, skill: 0.97 }, { code: 'LIA', name: '廖大山', vehicleId: 'mclaren720s', liveryIdx: 0, skill: 0.96 },
    ],
    comic: [
      { p: 1, cap: '爺爺過世三個月後，我才掀開那塊帆布。', at: 'tl' }, { p: 1, cap: '疾風。他從來不准我碰的車。', at: 'bl' },
      { p: 2, cap: '車尾這道凹痕，他從來沒修。', at: 'b' },
      { p: 3, cap: '1988 年，終點前兩百公尺，他惡意煞車，終身禁賽。', at: 'b' }, { p: 3, cap: '筆記本寫到第七站。第八站那一頁，被撕掉了。', at: 'b' },
      { p: 4, say: '他連黃燈都不闖。', at: 'tl' }, { p: 4, say: '當年的人今年都會回來。\n想知道，就去跑。', at: 'tr' },
    ],
    before: [
      ['xia', 'h', '引擎聲很好。放了 38 年，它比我還有精神。'], ['xiang', 'n', '看台上的人一直往這邊看。'],
      ['xia', 'n', '他們認得這台車。別理他們。'], ['xia', 'n', '今天只有一件事：跑完兩圈，拿到後面七站的資格。'],
      ['xiang', 's', '無線電妳會在吧？'], ['xia', 'h', '會。該煞車的時候我會喊，你照做就好。'],
    ],
    radio: [
      { lap: 1, u: 0.004, gap: 4.6, say: '油門踩住，跟著前面的車就好，不用急著超。' },
      { corner: 1, say: '前面要轉彎。看路上那條線，變紅就煞車。' },
      { lap: 1, u: 0.34, say: (g) => (g.hurt ? '沒關係，慢慢來。車頭擺正了再補油，車尾才不會滑。' : '漂亮。車頭擺正了再補油，車尾才不會滑。') },
      { lap: 1, u: 0.60, say: (g) => `直線到了，${g.touch ? '按閃電鍵' : '按住 E'}，電能會多推你一把。` },
      { lap: 2, u: 0.015, say: (g) => (g.pos <= 2 ? `第 ${g.pos} 名？你開車的樣子跟他好像。` : '剩一圈。名次先不管，把車好好帶回來。') },
      { lap: 2, u: 0.34, say: '你爺爺當年在這一站拿第一。看台上那些人，那天是幫他鼓掌的。' },
      { lap: 2, u: 0.74, say: '最後一段了，穩穩開回來。' },
    ],
    hit: '車尾小心，那裡有舊傷。',
    after: (r) => [
      ['xia', r.pos <= 2 ? 'h' : 'n', r.pos <= 2 ? `第 ${r.pos} 名。看台上突然很安靜，你有聽到嗎？` : r.pos <= 4 ? `第 ${r.pos} 名，資格到手了。` : '跑完了，資格到手。名次以後再說。'],
      ['xiang', 'n', '霞姨，爺爺有沒有跟妳說過那天的事？'], ['xia', 's', '我只問過一次。他回我一句：「是我的錯。」'], ['xiang', 's', '他認的是哪件錯？'], ['xia', 's', '他沒說。我也不信。'],
      ['xiao', 's', '那台車不該出現在這裡。'], ['xiang', 'n', '妳是？'], ['xiao', 'n', '林正雄的孫女。你爺爺毀掉的，是我爺爺的冠軍。'], ['xiao', 's', r.ahead ? '今天算你快。想知道我們家怎麼說？北宜見。那條山路我從小跑到大，追得上我才講。' : '想知道我們家怎麼說？北宜見。追得上我，我才講。'],
    ],
    gain: ['wrong', 'lin'], ask: '爺爺說「是我的錯」，他認的是哪件錯？', next: '第 2 站　北宜 × 北海岸：追上林曉',
  },
};
const EVIDENCE = {
  news: { from: 0, t: '1988 年的剪報', d: '終點前兩百公尺，疾風突然煞車，擋下林正雄。終身禁賽。', img: 'ev_news.webp' },
  dent: { from: 0, t: '車尾的凹痕', d: '爺爺修了一輩子的車，卻交代這裡不准修。', img: 'ev_dent.webp' },
  note: { from: 0, t: '爺爺的筆記本', d: '前七站寫得很細。第八站那一頁被撕掉了。', img: 'ev_note.webp' },
  wrong: { from: 1, t: '霞姨的話', d: '她只問過一次。爺爺回她：「是我的錯。」', img: 'xia_s.svg', face: 1 },
  lin: { from: 1, t: '林曉', d: '林正雄的孫女。她說，爺爺毀掉了她爺爺的冠軍。', img: 'xiao_s.svg', face: 1 },
};
const ASK0 = '爺爺為什麼要在終點前煞車？';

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
  current() { for (const s of STATIONS) if (!this.stars(s.n)) return s.n; return 8; }

  _build() {
    const el = $('story'); el.innerHTML = `
      <header class="st-top"><button class="st-back" id="st-back">回首頁</button><h2>爺爺的疾風</h2>
        <nav class="st-tabs"><button data-tab="map">路線圖</button><button data-tab="ev">證物板</button></nav><div class="st-total" id="st-total"></div></header>
      <div class="st-map"><div class="st-chart" id="st-chart"></div><aside class="st-card" id="st-card"></aside></div>
      <div class="st-ev" id="st-ev"></div>
      <div class="cm" id="cm"><div class="cm-page" id="cm-page"></div><button class="cm-next" id="cm-next" aria-label="下一格"></button><button class="cm-skip" id="cm-skip">跳過漫畫</button><div class="cm-hint" id="cm-hint"></div></div>`;
    $('st-back').onclick = () => this.exit();
    el.querySelectorAll('[data-tab]').forEach((b) => { b.onclick = () => { this.tab = b.dataset.tab; this.render(); }; });
    $('cm-next').onclick = () => this._comicNext(); $('cm-skip').onclick = () => this._comicEnd();
    $('talk-next').onclick = () => this._talkNext(); $('talk-skip').onclick = () => this._talkEnd();
    window.addEventListener('keydown', (e) => {
      const talk = $('talk').classList.contains('show'), comic = $('cm').classList.contains('show'), panel = $('st-res').classList.contains('show'); if (!talk && !comic && !panel) return;
      if (e.code === 'Tab') return; e.stopPropagation(); if (e.repeat) { e.preventDefault(); return; }
      if (panel && !talk) { if ((e.code === 'Space' || e.code === 'Enter') && !$('st-res').contains(document.activeElement)) { e.preventDefault(); if (performance.now() - this._panelAt > 900) $('st-res').querySelector('.st-go').click(); } return; } e.preventDefault();
      if (e.code === 'Escape') { if (talk) this._talkEnd(); else this._comicEnd(); } else if (['Space', 'Enter', 'ArrowRight', 'KeyD', 'NumpadEnter'].includes(e.code)) { if (talk) this._talkNext(); else this._comicNext(); }
    }, true);
    this.refreshCover();
  }

  // 首頁卡片上的進度
  refreshCover() {
    const c = this.current(), s = STATIONS[c - 1], e = $('s-story-next'), g = $('s-story-go'); if (!e) return;
    e.textContent = c > PLAYABLE ? `已完成第 ${PLAYABLE} 站，★ ${this.total()}` : `第 ${s.n} 站　${s.name}`; g.textContent = this.total() ? '繼續' : '開始';
  }

  // ---------- 進出 ----------
  open() {
    if (!this.free) { this.free = {}; for (const k of FREE) this.free[k] = this.G[k]; }
    this.active = true; this.sel = Math.min(this.current(), 8); this.G.showScreen('story'); this.render();
  }
  _restore() {
    const f = this.free, G = this.G; if (!f) return; this.free = null; const c = f.selectedCircuitId; for (const k of FREE) if (k !== 'selectedCircuitId') G[k] = f[k];
    if (G.selectedCircuitId !== c) G.selectCircuit(c); G.applyAtmosphere(f.selectedAtmos); if (this._line !== undefined) { G.track.setRacingLineVisible(this._line); this._line = undefined; }
  }
  exit(to = 'splash') { this._clear(); this.active = false; this._restore(); this.refreshCover(); this.G.showScreen(to); }
  _clear() { this.hold = false; this.shot = null; this.queue = null; clearTimeout(this._t); for (const id of ['talk', 'cm', 'st-res', 'st-load']) $(id).classList.remove('show'); document.documentElement.classList.remove('story-talk'); }
  backToMap() { this._clear(); this.sel = Math.min(this.current(), 8); this.G.showScreen('story'); this.render(); }

  // ---------- 路線圖與證物板 ----------
  render() {
    const el = $('story'); el.dataset.tab = this.tab; el.querySelectorAll('[data-tab]').forEach((b) => b.classList.toggle('active', b.dataset.tab === this.tab));
    $('st-total').innerHTML = `${star(1)}<b>${this.total()}</b><span>／24</span>`; if (this.tab === 'map') { this._map(); this._card(); } else this._evidence();
  }
  _map() {
    const pts = STATIONS.map((s) => XY(s.at)), cur = this.current(), d = COAST.map((c, i) => `${i ? 'L' : 'M'}${XY(c).map((v) => v.toFixed(1)).join(' ')}`).join('') + 'Z';
    const road = (a, b) => pts.slice(a, b + 1).map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join('');
    $('st-chart').innerHTML = `<svg viewBox="-96 -6 580 604" role="img" aria-label="環島八站路線圖">
      <path class="land-sh" d="${d}"/><path class="land" d="${d}"/><path class="land" d="M36 292l12-10 12 4 6 12-8 12-16 2-10-8z"/><path class="land" d="M58 318l10-3 5 8-9 7-8-4z"/>
      <path class="road" d="${road(0, 7)}"/>${cur > 1 ? `<path class="road done" d="${road(0, Math.min(cur - 1, 7))}"/>` : ''}
      ${STATIONS.map((s, i) => { const [x, y] = pts[i], st = this.stars(s.n), k = st ? 'done' : s.n === cur ? 'cur' : 'lock', [lx, ly] = s.lab, an = lx > 0 ? 'start' : lx < 0 ? 'end' : 'middle';
    return `<g class="stop ${k}${s.n === this.sel ? ' sel' : ''}" data-n="${s.n}" tabindex="0" role="button" aria-label="第 ${s.n} 站 ${s.name}"><circle class="hit" cx="${x}" cy="${y}" r="26"/><circle class="dot" cx="${x}" cy="${y}" r="15"/><text class="num" x="${x}" y="${y + 6}">${s.n}</text><text class="lab" x="${x + lx * 24}" y="${y + 6 + ly * 30}" text-anchor="${an}">${s.name}</text></g>`; }).join('')}</svg>`;
    $('st-chart').querySelectorAll('.stop').forEach((g) => { const go = () => { this.sel = +g.dataset.n; this.render(); }; g.onclick = go; g.onkeydown = (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } }; });
  }
  _card() {
    const s = STATIONS[this.sel - 1], c = CHAPTERS[this.sel], st = this.stars(this.sel), open = this.sel <= PLAYABLE, ct = CIRCUITS.find((x) => x.id === s.track);
    $('st-card').innerHTML = `<p class="st-no">第 ${s.n} 站</p><h3>${s.name}</h3><p class="st-sub">${ct.name}</p><p class="st-why">${this.sel <= Math.max(this.current(), 1) ? WHY[s.n] : '先完成前一站，才知道為什麼要去那裡。'}</p>
      ${c ? `<ul class="st-goals">${c.stars.map((g, i) => `<li class="${st > i ? 'on' : ''}">${star(st > i)}<span>${g.t}</span></li>`).join('')}</ul><p class="st-car">開 KAZE 1600 疾風，${c.laps} 圈，夜晚</p>` : ''}
      ${open ? `<button class="st-go" id="st-go">${st ? '再跑一次' : this.sel === 1 ? '開始故事' : '前往這一站'}</button>${st ? '<button class="st-alt" id="st-comic">重看漫畫</button>' : ''}` : '<p class="st-wip">試玩版只做到第 1 站，這一站還在製作。</p>'}`;
    if (!open) return; $('st-go').onclick = () => { this.G.audio.ensure(); this.begin(this.sel, !st); }; if (st) $('st-comic').onclick = () => this._comic(CHAPTERS[this.sel], () => $('cm').classList.remove('show'), '回路線圖');
  }
  _evidence() {
    const seen = this.data.seen, has = (k) => (EVIDENCE[k].from === 0 ? seen : this.data.ev.includes(k)), cur = this.current(), done = Math.max(0, cur - 1), ask = done ? CHAPTERS[Math.min(done, PLAYABLE)].ask : ASK0;
    $('st-ev').innerHTML = `<div class="ev-ask"><small>現在要查的事</small><p>${seen ? ask : '先看完第 1 站的漫畫，證物就會貼上來。'}</p></div><div class="ev-wall">${Object.entries(EVIDENCE).filter(([k]) => has(k)).map(([, e]) => `<figure class="ev${e.face ? ' face' : ''}"><div class="ev-i"><img src="${IMG}${e.img}?v=s1" alt=""></div><figcaption><b>${e.t}</b><span>${e.d}</span></figcaption></figure>`).join('')}
      ${STATIONS.slice(done).map((s) => `<div class="ev empty"><b>第 ${s.n} 站</b><span>${s.name}</span></div>`).join('')}</div>`;
  }

  // ---------- 一站的流程 ----------
  begin(n, withComic = true) { this.ch = CHAPTERS[n]; this.n = n; const go = () => this._toGrid(true); if (withComic) this._comic(this.ch, go, '出發去台北'); else go(); }

  _comic(c, done, last) {
    this._cm = { i: -1, c, done, last }; const pg = $('cm-page');
    pg.innerHTML = [[1, 2], [3, 4]].map((r) => `<div class="cm-row">${r.map((p) => `<figure class="cm-p p${p}" data-p="${p}"><img src="${IMG}ch${this.n || 1}_p${p}.webp?v=s1" alt="">${c.comic.map((b, i) => (b.p === p ? `<figcaption class="${b.say ? 'say' : 'cap'} ${b.at}" data-b="${i}">${b.say || b.cap}</figcaption>` : '')).join('')}</figure>`).join('')}</div>`).join('');
    $('cm').classList.add('show'); this._comicNext();
  }
  _comicNext() {
    const s = this._cm; if (!s) return; if (s.i >= s.c.comic.length - 1) { this._comicEnd(); return; } s.i++; const b = s.c.comic[s.i];
    $('cm-page').querySelectorAll('.cm-p').forEach((p) => { p.classList.toggle('on', +p.dataset.p <= b.p); p.classList.toggle('now', +p.dataset.p === b.p); }); const me = $('cm-page').querySelector(`[data-b="${s.i}"]`); me.parentNode.querySelectorAll(`.${b.at}.on`).forEach((e) => e.classList.remove('on')); me.classList.add('on');
    const end = s.i === s.c.comic.length - 1; $('cm-hint').textContent = end ? s.last : '點一下看下一格'; $('cm').classList.toggle('end', end); if (!this.data.seen) { this.data.seen = 1; this._save(); }
  }
  _comicEnd() { const s = this._cm; if (!s) return; this._cm = null; if (!this.data.seen) { this.data.seen = 1; this._save(); } s.done(); setTimeout(() => $('cm').classList.remove('show', 'end'), 60); }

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

  // ---------- 對話 ----------
  _talk(lines, done) { this.queue = { lines, i: -1, done }; for (const s of ['l', 'r']) { $(`talk-${s}`).removeAttribute('src'); $(`talk-${s}`).className = `talk-p ${s}`; } document.documentElement.classList.add('story-talk'); $('talk').classList.add('show'); this._talkNext(); }
  _talkNext() {
    const q = this.queue; if (!q) return; if (++q.i >= q.lines.length) { this._talkEnd(); return; } const [who, ex, text] = q.lines[q.i], a = CAST[who], me = $(`talk-${a.side}`), ot = $(`talk-${a.side === 'l' ? 'r' : 'l'}`), src = `${IMG}${who}_${ex}.svg?v=s1`;
    if (me.getAttribute('src') !== src) me.src = src; me.className = `talk-p ${a.side} on`; if (ot.getAttribute('src')) ot.className = `talk-p ${a.side === 'l' ? 'r' : 'l'} off`;
    $('talk-box').dataset.side = a.side; $('talk-name').textContent = a.name; const p = $('talk-text'); p.textContent = text; p.style.animation = 'none'; void p.offsetWidth; p.style.animation = '';
  }
  _talkEnd() { const q = this.queue; if (!q) return; this.queue = null; $('talk').classList.remove('show'); q.done(); }

  // ---------- 比賽中的無線電 ----------
  _plan() {
    const T = this.G.track, L = T.totalLength; let c1 = L * 0.2; for (let s = 60; s < L; s += 4) if (Math.abs(T.getFrameAtS(s).curvature) > 0.006) { c1 = s; break; }
    this.said = new Set(); this.gap = 0; this.hitSaid = false; this.hitAt = -99; this.c1 = c1; this.time = 0;
  }
  get touch() { return document.documentElement.classList.contains('touch-on'); }
  tick(dt) { // 每格呼叫：直線上才說話，不在彎道裡分散注意力
    if (!this.active || !this.ch || this.G.screen !== 'racing') return; const G = this.G, p = G.p1, T = G.track, L = T.totalLength; this.gap -= dt; this.time += dt; if (!p || this.gap > 0) return;
    let calm = true; for (const d of [0, 20, 45, 70]) if (Math.abs(T.getFrameAtS((p.s + d) % L).curvature) > 0.0045) calm = false;
    const u = (((p.s % L) + L) % L) / L; this.ch.radio.forEach((r, i) => {
      if (this.gap > 0 || this.said.has(i)) return; if (r.corner) { if (p.lap === 1 && u * L > this.c1 - 210 && u * L < this.c1 - 40) this._radio(i, r.say, 5); return; }
      if (p.lap > r.lap || (p.lap === r.lap && u > r.u + 0.16 && u < 0.96)) { this.said.add(i); return; } if (p.lap === r.lap && u >= r.u && u < 0.96 && calm) this._radio(i, r.say, r.gap || 7);
    });
  }
  _radio(i, say, gap) { this.said.add(i); this.gap = gap; const pos = this.G._getStandings().indexOf(this.G.p1) + 1; this.say(typeof say === 'function' ? say({ pos, touch: this.touch, hurt: this.time - this.hitAt < 9 }) : say); }
  say(text, who = 'xia', ex = 'n') {
    const G = this.G, el = $('team-radio'); if (!G.audio.flags.radio) return; el.innerHTML = `<img src="${IMG}${who}_${ex}.svg?v=s1" alt=""><strong>${CAST[who].name}</strong><span>${text}</span>`; el.classList.add('show', 'story'); clearTimeout(G._radioTimer); G._radioTimer = setTimeout(() => el.classList.remove('show'), 2400 + text.length * 130);
  }
  // 引擎原本的系統廣播：故事中只留下有用的，改由霞姨說
  onSystemRadio(sender) { if (!this.active) return false; return sender !== '維修站'; }
  onImpact(k) { if (this.active && k > 0.2) this.hitAt = this.time; if (this.active && !this.hitSaid && k > 0.35 && this.gap < 4) { this.hitSaid = true; this.gap = 5; this.say(this.ch.hit, 'xia', 's'); } }

  // ---------- 完賽 ----------
  onFinish() {
    const G = this.G, s = G._getStandings(), r = { fin: true, pos: s.indexOf(G.p1) + 1, time: G.p1.finishTime || G.raceTime, best: G.p1.bestLapTime }; r.ahead = s.findIndex((x) => x.name === '林曉') > r.pos - 1; this.res = r;
    const got = this.ch.stars.filter((g) => g.ok(r)).length, old = this.data.ch[this.n] || {}; r.got = got; r.fresh = this.ch.gain.filter((k) => !this.data.ev.includes(k));
    this.data.ch[this.n] = { stars: Math.max(got, old.stars || 0), pos: Math.min(r.pos, old.pos || 99), best: Math.min(r.best || 1e9, old.best || 1e9) }; for (const k of r.fresh) this.data.ev.push(k); this._save();
    this._t = setTimeout(() => { this.shot = { t: 0, k: 1 }; const first = !old.stars; const end = () => this._result(); if (first) this._talk(this.ch.after(r), end); else end(); }, 1900);
  }
  _fmt(t) { if (!t || t > 1e8) return '--'; const m = Math.floor(t / 60); return `${m}:${(t - m * 60).toFixed(2).padStart(5, '0')}`; }
  _result() {
    const r = this.res, c = this.ch, ev = r.fresh.map((k) => EVIDENCE[k]); document.documentElement.classList.add('story-talk');
    this._panel(`<div class="res-l"><p class="st-no">第 ${this.n} 站　${STATIONS[this.n - 1].name}</p><h3>第 ${r.pos} 名</h3><div class="res-stars">${[0, 1, 2].map((i) => star(r.got > i)).join('')}</div>
      <ul class="st-goals">${c.stars.map((g) => `<li class="${g.ok(r) ? 'on' : 'no'}">${star(g.ok(r))}<span>${g.t}</span></li>`).join('')}</ul><p class="st-car">總時間 ${this._fmt(r.time)}　最快圈 ${this._fmt(r.best)}</p></div>
      <div class="res-r">${ev.length ? `<small>新證物</small><div class="res-ev">${ev.map((e) => `<figure><img src="${IMG}${e.img}?v=s1" alt=""><figcaption>${e.t}</figcaption></figure>`).join('')}</div>` : ''}<small>還沒解開</small><p class="res-ask">${c.ask}</p><small>下一站</small><p class="res-next">${c.next}<em>試玩版到這裡為止</em></p></div>
      <div class="res-b"><button class="st-alt" id="res-again">再跑一次</button><button class="st-alt" id="res-ev">看證物板</button><button class="st-go" id="res-map">回路線圖</button></div>`, 'result');
    $('res-again').onclick = () => this.restart(); $('res-ev').onclick = () => { this.tab = 'ev'; this.backToMap(); }; $('res-map').onclick = () => { this.tab = 'map'; this.backToMap(); };
  }
  _panel(html, kind) { const e = $('st-res'); e.dataset.kind = kind; this._panelAt = performance.now(); $('st-res-in').innerHTML = html; e.classList.add('show'); }

  // 對話時的鏡頭：繞著疾風慢慢移動
  camera(cam, dt) {
    const s = this.shot, p = this.G.p1; if (!s || !p) return false; s.t += dt; const cs = Math.cos(p.yaw), sn = Math.sin(p.yaw), a = s.k ? 2.6 + s.t * 0.05 : -0.62 + s.t * 0.035, R = s.k ? 6.2 : 5.4, x = Math.sin(a) * R, z = -Math.cos(a) * R, y = (p.pos.y || 0);
    cam.position.set(p.pos.x + x * cs + z * sn, y + (s.k ? 1.5 : 1.05), p.pos.z - x * sn + z * cs); cam.up.set(0, 1, 0); if (cam.fov !== 42) { cam.fov = 42; cam.updateProjectionMatrix(); } const dx = p.pos.x - cam.position.x, dz = p.pos.z - cam.position.z, d = Math.hypot(dx, dz) || 1, o = innerWidth > innerHeight ? 0.42 : 0; cam.lookAt(p.pos.x + dz / d * o, y + (innerHeight < 430 ? 0.05 : 0.72), p.pos.z - dx / d * o); return true;
  }
}
