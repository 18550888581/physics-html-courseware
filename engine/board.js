// 高三物理一轮复习 HTML 课件：翻页 + 板书引擎。
// 由共享播放器加载（播放器/board.js）或独立单文件内联；底部工具栏、画笔/图形/橡皮、白板、总览、保存、导出。
(() => {
  'use strict';
  // 未改动前的页面源码，保存板书时写回；剔除加载器动态载入的脚本/样式（data-player-transient）
  const original = document.documentElement.cloneNode(true);
  original.querySelectorAll('[data-player-transient]').forEach(el => el.remove());
  const SRC = '<!DOCTYPE html>\n' + original.outerHTML;
  const $ = (s, r = document) => r.querySelector(s);
  const SW = 1920, SH = 1080;
  const deckId = $('meta[name=deck-id]').content;
  const stage = $('#stage');
  const slides = [...stage.querySelectorAll('.slide')];
  const fileName = () => decodeURIComponent(location.pathname.split('/').pop() || 'slides.html');
  const KEY = deckId + '|' + decodeURIComponent(location.pathname);
  const COLORS = ['#1a1a1a', '#d42020', '#1f5fd1', '#138a4a', '#e07b00', '#7a3fc4'];
  const WIDTHS = [3, 5, 9];
  const ERASER_R = 26;
  const SHAPES = [
    ['line', '直线'], ['dash', '虚线'], ['arrow', '箭头'],
    ['circle', '圆'], ['ellipse', '椭圆'], ['rect', '矩形'], ['triangle', '三角形'],
  ];
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // ---------------- 存储 ----------------
  let ink = { v: 2, pages: {}, boards: [[]], t: 0 };
  try { const e = JSON.parse($('#ink-data').textContent || '{}'); if (e && e.pages) ink = e; } catch (e) { }
  if (!ink.boards || !ink.boards.length) ink.boards = [[]];
  const idb = (() => {
    let p;
    const open = () => p || (p = new Promise((res, rej) => {
      const r = indexedDB.open('hw-slides', 1);
      r.onupgradeneeded = () => r.result.createObjectStore('kv');
      r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
    }));
    const tx = (mode, fn) => open().then(db => new Promise((res, rej) => {
      const t = db.transaction('kv', mode), q = fn(t.objectStore('kv'));
      t.oncomplete = () => res(q.result); t.onerror = () => rej(t.error);
    }));
    return { get: k => tx('readonly', s => s.get(k)), set: (k, v) => tx('readwrite', s => s.put(v, k)) };
  })();

  // ---------------- 界面骨架（底部居中工具栏） ----------------
  const I = {
    up: '<path d="m6 15 6-6 6 6"/>', down: '<path d="m6 9 6 6 6-6"/>', left: '<path d="m15 6-6 6 6 6"/>', right: '<path d="m9 6 6 6-6 6"/>',
    ptr: '<path d="M5 3l14 7.5-6.2 1.7L10 18.5z"/><path d="m13.2 12.6 4.6 6.2"/>',
    pen: '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
    board: '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="m8 21 4-4 4 4"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    save: '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><path d="M17 21v-8H7v8"/><path d="M7 3v5h8"/>',
    img: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/>',
    full: '<path d="M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3"/>',
    shape: '<path d="m5 19 7-14 7 14z"/><circle cx="18.5" cy="5.5" r="2.5"/>',
    collapse: '<path d="m6 9 6 6 6-6"/>',
    expand: '<path d="m6 15 6-6 6 6"/>',
    eraser: '<path d="m7 21-4.3-4.3c-1-1-1-2.5 0-3.4l9.6-9.6c1-1 1-2.5 0-3.4l5.6 5.6c1 1 1 2.5 0 3.4L13 21"/><path d="M22 21H7"/><path d="m5 11 9 9"/>',
    undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
    redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
    clear: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    dash: '<path d="M3 12h4m4 0h4m4 0h2"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>',
  };
  const btn = (id, ic, title) => `<button class="rb" id="${id}" title="${title}" aria-label="${title}"><svg viewBox="0 0 24 24">${I[ic]}</svg></button>`;
  const CNAMES = ['黑色', '红色', '蓝色', '绿色', '橙色', '紫色'];
  const WNAMES = ['细笔', '中笔', '粗笔'];
  const sw = i => `<button class="sw col" data-i="${i}" aria-label="${CNAMES[i]}画笔"><i style="background:${COLORS[i]}"></i></button>`;
  const ui = document.createElement('div');
  ui.innerHTML = `<canvas id="ink"></canvas><canvas id="inkT"></canvas>`;
  stage.appendChild(ui.firstChild); stage.appendChild(ui.firstChild);
  document.body.insertAdjacentHTML('beforeend', `
    <div id="board"><canvas></canvas><canvas id="boardT"></canvas><div class="sb"><i></i></div></div>
    <div id="sidenav-l" class="sidenav">${btn('b-prev', 'up', '上一步')}<button class="rb pgb" id="pgno" title="页码（点开总览）" aria-label="页面总览"></button>${btn('b-board', 'board', '空白画布')}${btn('b-next', 'down', '下一步')}</div>
    <div id="sidenav-r" class="sidenav">${btn('b-prev2', 'up', '上一步')}<button class="rb pgb" id="pgno2" title="页码（点开总览）" aria-label="页面总览"></button>${btn('b-board2', 'board', '空白画布')}${btn('b-next2', 'down', '下一步')}</div>
    <div id="rail">
      ${btn('b-ptr', 'ptr', '操作（鼠标）')}${btn('b-pen', 'pen', '画笔：再点一下收起/展开笔盒')}
      <div class="sep"></div>${sw(1)}${sw(2)}${sw(0)}
      <div class="sep"></div>${btn('b-eraser', 'eraser', '橡皮擦')}${btn('b-undo', 'undo', '撤销')}${btn('b-shape', 'shape', '图形')}
      <div class="sep"></div>${btn('b-save', 'save', '保存板书到本文件 (Ctrl+S)')}${btn('b-export', 'img', '板书导出为图片')}${btn('b-full', 'full', '全屏')}
      <div class="sep"></div>${btn('b-dock', 'collapse', '收起工具栏')}
    </div>
    <div id="mini">${sw(1)}${sw(3)}${sw(2)}${sw(0)}${sw(5)}<span class="vsep"></span>${btn('b-eraser2', 'eraser', '橡皮擦（连点两次清屏）')}${btn('b-undo2', 'undo', '撤销')}${btn('b-expand', 'expand', '展开工具栏')}</div>
    <div id="penbar">
      <div class="row">${sw(3)}${sw(4)}${sw(5)}<span class="vsep"></span>${WNAMES.map((name, i) => `<button class="sw wd" data-i="${i}" title="${name}" aria-label="${name}"><i style="width:${6 + i * 7}px;height:${6 + i * 7}px"></i></button>`).join('')}</div>
    </div>
    <div id="shapebar"><div class="row">${SHAPES.map(([k, t], i) => `<button class="shp" data-k="${k}" aria-label="${t}">${t}</button>`).join('')}</div></div>
    <div id="shapeopts">
      ${COLORS.map((c, i) => `<button class="sw col" data-i="${i}" aria-label="改为${CNAMES[i]}"><i style="background:${c}"></i></button>`).join('')}
      <button class="rb" id="b-shdash" title="虚线" aria-label="虚线"><svg viewBox="0 0 24 24">${I.dash}</svg></button>
      <button class="rb" id="b-shcopy" title="复制" aria-label="复制"><svg viewBox="0 0 24 24">${I.copy}</svg></button>
      <button class="rb" id="b-shdel" title="删除图形" aria-label="删除图形"><svg viewBox="0 0 24 24">${I.trash}</svg></button>
    </div>
    <div id="overview"><button class="rb" id="ov-close" title="返回" aria-label="返回"><svg viewBox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"/></svg></button></div>
    <div id="eraser-ring"></div><div id="toast"></div><div id="blank"></div>`);
  const inkCv = $('#ink'), inkCtx = inkCv.getContext('2d');
  const inkTCv = $('#inkT'), inkTCtx = inkTCv.getContext('2d');
  const board = $('#board'), bCv = $('#board canvas'), bCtx = bCv.getContext('2d');
  const bTCv = $('#boardT'), bTCtx = bTCv.getContext('2d');
  const mini = $('#mini'), ring = $('#eraser-ring'), penbar = $('#penbar'), shapebar = $('#shapebar'), shapeopts = $('#shapeopts'), rail = $('#rail');

  let toastT;
  const toast = (msg, ms = 2200) => { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), ms); };

  // ---------------- 布局 ----------------
  let scale = 1, ox = 0, oy = 0, dpr = 1, bs = 1;
  function layout() {
    dpr = window.devicePixelRatio || 1;
    scale = Math.min(innerWidth / SW, innerHeight / SH);
    ox = (innerWidth - SW * scale) / 2; oy = (innerHeight - SH * scale) / 2;
    stage.style.transform = `translate(${ox}px,${oy}px) scale(${scale})`;
    const k = scale * dpr;
    inkCv.width = inkTCv.width = Math.round(SW * k); inkCv.height = inkTCv.height = Math.round(SH * k);
    inkCtx.setTransform(k, 0, 0, k, 0, 0); inkTCtx.setTransform(k, 0, 0, k, 0, 0);
    bs = innerWidth / SW;
    bCv.width = bTCv.width = Math.round(innerWidth * dpr); bCv.height = bTCv.height = Math.round(innerHeight * dpr);
    redraw(); placePanels();
    demos.forEach(d => d.api.resize && d.api.resize(k));
  }
  // 面板定位到工具栏上方，水平方向夹在屏幕内
  function placePanels() {
    const collapsed = document.body.classList.contains('rail-off');
    const rr = (collapsed ? mini : rail).getBoundingClientRect();
    const swatch = collapsed && mini.querySelector('.col.on');
    [penbar, shapebar].forEach(p => {
      p.style.bottom = Math.max(8, innerHeight - rr.top + 8) + 'px';
      const w = p.offsetWidth;
      const anchor = p === penbar && swatch ? swatch.getBoundingClientRect() : rr;
      const want = anchor.left + (anchor.width - w) / 2;
      p.style.left = clamp(want, 8, Math.max(8, innerWidth - w - 8)) + 'px';
    });
    placeShapeopts();
  }

  // ---------------- 翻页与逐步出现 ----------------
  let cur = -1;
  function updPg() {                                  // 页码显示在两侧：课件页 n/总数；白板模式 白板序号/总数
    const b = document.getElementById('b-board') && board.classList.contains('on');
    const h = b ? `${bi + 1}<small>/ ${ink.boards.length}</small>` : `${cur + 1}<small>/ ${slides.length}</small>`;
    ['pgno', 'pgno2'].forEach(id => { const e = document.getElementById(id); if (e) e.innerHTML = h; });
  }
  const stepShown = [];
  const steps = i => slides[i]._steps || (slides[i]._steps = [...new Set([...slides[i].querySelectorAll('.f')].map(e => +e.dataset.step))].sort((a, b) => a - b));
  // 原位讲解页按阶段分层板书：data-ink-phases="1,5" 表示显示到第 1、5 步起各换一层笔迹（前一层隐藏、不删除，回退即恢复）
  const phaseMarks = i => slides[i]._pm || (slides[i]._pm = (slides[i].dataset.inkPhases || '').split(',').filter(Boolean).map(Number).sort((a, b) => a - b));
  function inkPhase(i, n) {
    const pm = phaseMarks(i); if (!pm.length) return 0;
    const ss = steps(i), k = n === undefined ? (stepShown[i] || 0) : n, top = k ? ss[k - 1] : 0;
    return pm.filter(v => top >= v).length;
  }
  const pid = (i, ph) => { const id = slides[i].dataset.id, p = ph === undefined ? inkPhase(i) : ph; return p ? id + '#' + p : id; };
  const phaseSteps = (i, ph) => { const pm = phaseMarks(i), ss = steps(i); return ph < pm.length ? ss.filter(v => v < pm[ph]).length : ss.length; };
  function setStep(i, n) {
    const ss = steps(i), ph0 = inkPhase(i);
    slides[i].querySelectorAll('.f').forEach(e => e.classList.toggle('show', ss.indexOf(+e.dataset.step) < n));
    stepShown[i] = n;
    if (i === cur && inkPhase(i) !== ph0) { stopGestures(); sel = null; ed = null; redraw(); }
  }
  function go(i, atEnd) {
    i = Math.max(0, Math.min(slides.length - 1, i));
    if (i === cur) return;
    const prevCur = cur;
    if (cur >= 0) { slides[cur].classList.remove('on'); demoCall(cur, 'leave'); }
    stopGestures();
    cur = i;
    sel = null; ed = null;
    hidePanels();
    setStep(i, atEnd ? steps(i).length : 0);
    slides[i].classList.add('on');
    if (prevCur >= 0) { const c = i > prevCur ? 'enter-r' : 'enter-l'; slides[i].classList.add(c); setTimeout(() => slides[i].classList.remove(c), 340); }
    demoCall(i, 'enter');
    history.replaceState(null, '', '#' + (i + 1));
    updPg();
    redraw();
  }
  function next() {
    if (board.classList.contains('on')) return scrollBoard(innerHeight * 0.7 / bs);
    if (stepShown[cur] < steps(cur).length) setStep(cur, stepShown[cur] + 1); else go(cur + 1);
  }
  function prev() {
    if (board.classList.contains('on')) return scrollBoard(-innerHeight * 0.7 / bs);
    if (stepShown[cur] > 0) setStep(cur, stepShown[cur] - 1); else go(cur - 1, true);
  }

  // ---------------- 交互演示接口 ----------------
  const demos = [];
  function demoCall(i, fn) { demos.forEach(d => { if (d.slide === i && d.api[fn]) d.api[fn](); }); }
  window.Deck = {
    register(name, factory) {
      document.querySelectorAll(`.demo[data-demo="${name}"]`).forEach(el => {
        const slide = slides.indexOf(el.closest('.slide'));
        const api = factory(el, { pixelRatio: () => scale * dpr }) || {};
        demos.push({ slide, api });
        api.resize && api.resize(scale * dpr);
        if (slide === cur && api.enter) api.enter();
      });
    },
  };

  // ---------------- 图形几何（逻辑坐标，角度弧度） ----------------
  const rotate = (x, y, a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];
  const local = (s, x, y) => rotate(x - s.x, y - s.y, -s.a);
  const world = (s, x, y) => { const p = rotate(x, y, s.a); return [s.x + p[0], s.y + p[1]]; };
  // 返回局部坐标折线组 lines、是否封闭 closed、内部测试 inside(lx,ly)
  function shapeLocal(s) {
    const dx = s.dx, dy = s.dy;
    if (s.kind === 'line' || (s.kind === 'dash')) return { lines: [[[-dx, 0], [dx, 0]]], closed: false };
    if (s.kind === 'arrow') {
      const h = Math.min(28, dx * 0.6 + 6), sa = Math.sin(0.46) * h, ca = Math.cos(0.46) * h;
      return { lines: [[[-dx, 0], [dx, 0]], [[dx, 0], [dx - ca, -sa]], [[dx, 0], [dx - ca, sa]]], closed: false };
    }
    if (s.kind === 'ellipse' || s.kind === 'circle') {
      const p = [];
      for (let i = 0; i < 56; i++) { const t = i / 56 * Math.PI * 2; p.push([dx * Math.cos(t), dy * Math.sin(t)]); }
      return { lines: [p], closed: true, inside: (x, y) => (x * x) / (dx * dx) + (y * y) / (dy * dy) <= 1 };
    }
    if (s.kind === 'rect') return { lines: [[[-dx, -dy], [dx, -dy], [dx, dy], [-dx, dy]]], closed: true, inside: (x, y) => Math.abs(x) <= dx && Math.abs(y) <= dy };
    // triangle：底边在下、顶点在上；新版存 s.pts（相对中心的局部三顶点），旧数据用默认
    const pts = s.pts || [[-dx, dy], [dx, dy], [0, -dy]];
    const cr = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    return { lines: [pts], closed: true, inside: (x, y) => { const d1 = cr(pts[0], pts[1], [x, y]), d2 = cr(pts[1], pts[2], [x, y]), d3 = cr(pts[2], pts[0], [x, y]); return (d1 >= 0 && d2 >= 0 && d3 >= 0) || (d1 <= 0 && d2 <= 0 && d3 <= 0); } };
  }
  const segDist = (x, y, x0, y0, x1, y1) => {
    const dx = x1 - x0, dy = y1 - y0, L = dx * dx + dy * dy;
    const t = L ? clamp(((x - x0) * dx + (y - y0) * dy) / L, 0, 1) : 0;
    return Math.hypot(x - x0 - t * dx, y - y0 - t * dy);
  };
  // 区间端点用“线段序号 + 段内比例”，随图形移动、旋转、缩放和存盘。
  const outlineLines = g => g.closed ? [g.lines[0].concat([g.lines[0][0]])] : g.lines;
  const circleDot = s => s.kind === 'circle' && !s.noCenter ? Math.max(4, s.w * 1.1) : 0;
  function pointOnLine(ln, t) {
    const i = Math.min(Math.floor(t), ln.length - 2);
    const [x, y] = ln[i], [ex, ey] = ln[i + 1], f = t - i;
    return [x + (ex - x) * f, y + (ey - y) * f];
  }
  function visibleLineParts(s, g) {
    const parts = [];
    outlineLines(g).forEach((ln, i) => {
      for (const [start, end] of s.visible[i]) {
        const points = [pointOnLine(ln, start)];
        for (let j = Math.floor(start) + 1; j < end; j++) points.push(ln[j]);
        points.push(pointOnLine(ln, end));
        parts.push({ ln, start, points });
      }
    });
    return parts;
  }
  // 完整封闭图形可点内部，擦过后的图形按剩余轮廓或圆心点选。
  function shapeDist(s, x, y) {
    const [lx, ly] = local(s, x, y), g = shapeLocal(s);
    if (!s.visible && g.closed && g.inside(lx, ly)) return 0;
    const dot = circleDot(s);
    let m = dot ? Math.max(0, Math.hypot(lx, ly) - dot) : Infinity;
    const lines = s.visible ? visibleLineParts(s, g).map(p => p.points) : outlineLines(g);
    for (const ln of lines) for (let i = 0; i < ln.length - 1; i++) {
      m = Math.min(m, segDist(lx, ly, ln[i][0], ln[i][1], ln[i + 1][0], ln[i + 1][1]));
    }
    return m;
  }
  function shapeBBox(s, remainingOnly = false) {
    let b = [1e9, 1e9, -1e9, -1e9];
    const g = shapeLocal(s);
    const lines = remainingOnly && s.visible ? visibleLineParts(s, g).map(p => p.points) : g.lines;
    for (const ln of lines) for (const [lx, ly] of ln) {
      const [x, y] = world(s, lx, ly);
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    }
    const r = s.w / 2; b[0] -= r; b[1] -= r; b[2] += r; b[3] += r;
    const dot = circleDot(s);
    if (dot) b = [Math.min(b[0], s.x - dot), Math.min(b[1], s.y - dot), Math.max(b[2], s.x + dot), Math.max(b[3], s.y + dot)];
    return b;
  }
  // 由拖动起止点构造图形记录（直线/箭头/虚线给方向与长度，其余给包围盒）
  function shapeFromDrag(kind, x0, y0, x1, y1, c, w) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    if (kind === 'line' || kind === 'dash' || kind === 'arrow')
      return { kind: kind === 'dash' ? 'line' : kind, dash: kind === 'dash' || undefined, x: cx, y: cy, a: Math.atan2(y1 - y0, x1 - x0), dx: Math.hypot(x1 - x0, y1 - y0) / 2, dy: 0, w, c };
    if (kind === 'circle') { const r = Math.hypot(x1 - x0, y1 - y0); return { kind, x: x0, y: y0, a: 0, dx: r, dy: r, w, c }; }   // 圆：按下点为圆心，拖动距离为半径
    const sh = { kind, x: cx, y: cy, a: 0, dx: Math.abs(x1 - x0) / 2, dy: Math.abs(y1 - y0) / 2, w, c };
    if (kind === 'triangle') sh.pts = [[-sh.dx, sh.dy], [sh.dx, sh.dy], [0, -sh.dy]];
    return sh;
  }
  // ---- 捕捉：正交/正圆/正方 ----
  const D2R = Math.PI / 180;
  const snapAx5 = a => { const r = Math.round(a / (Math.PI / 2)) * (Math.PI / 2); return Math.abs(a - r) <= 5 * D2R ? r : a; };   // ±5° 吸水平/竖直
  // 线类端点吸附：返回修正后的拖动终点（锚点固定）
  function snapEnd(kind, x0, y0, x1, y1) {
    if (kind !== 'line' && kind !== 'dash' && kind !== 'arrow') return [x1, y1];
    const a = Math.atan2(y1 - y0, x1 - x0), s = snapAx5(a);
    if (s === a) return [x1, y1];
    const d = Math.hypot(x1 - x0, y1 - y0);
    return [x0 + d * Math.cos(s), y0 + d * Math.sin(s)];
  }
  // 正圆/正方：dx/dy 相差 ≤15% 时吸附到等边（锚定角不动）
  function snapSquare(sh, ax, ay, x, y) {
    if (sh.kind !== 'ellipse' && sh.kind !== 'rect') return false;
    const hx = Math.abs(x - ax), hy = Math.abs(y - ay);
    if (!Math.max(hx, hy) || Math.abs(hx - hy) > 0.15 * Math.max(hx, hy)) return false;
    const m = Math.max(hx, hy) / 2;
    sh.dx = sh.dy = m;
    sh.x = ax + Math.sign(x - ax || 1) * m; sh.y = ay + Math.sign(y - ay || 1) * m;
    return true;
  }
  // 吸附高亮底衬（比图形宽 ~4 CSS px 的浅蓝描边）
  function drawSnapHL(surf, sh) {
    drawShape(surf.tctx, { ...sh, c: 'rgba(64,130,235,.4)', w: sh.w + 4 / surf.k(), dash: undefined });
  }
  // ---- 三角形三个内角（顶点世界坐标，返回角度制） ----
  function triAngles(P, B, C) {
    const ang = (u, v, w) => {
      const d1x = u[0] - v[0], d1y = u[1] - v[1], d2x = w[0] - v[0], d2y = w[1] - v[1];
      const c = (d1x * d2x + d1y * d2y) / (Math.hypot(d1x, d1y) * Math.hypot(d2x, d2y));
      return Math.acos(clamp(c, -1, 1)) / D2R;
    };
    return [ang(B, P, C), ang(P, B, C), ang(P, C, B)];
  }
  const rayInt = (p1, a1, p2, a2) => {
    const d1 = [Math.cos(a1), Math.sin(a1)], d2 = [Math.cos(a2), Math.sin(a2)];
    const det = d1[0] * -d2[1] - -d2[0] * d1[1];
    if (Math.abs(det) < 1e-9) return null;
    const dx = p2[0] - p1[0], dy = p2[1] - p1[1], t = (dx * -d2[1] - -d2[0] * dy) / det;
    return [p1[0] + d1[0] * t, p1[1] + d1[1] * t];
  };
  // 三角形顶点角度吸附：P 为拖动点，B/C 为固定点；S 为目标角 [{k:'P'|'B'|'C', t}]（1 或 2 个），返回使这些角恰好成立且最接近 P 的位置 Q（无解/退化为 null）
  const TRI_T = [30, 37, 45, 53, 60, 90], SNAP_IN = 8, SNAP_OUT = 22;   // 屏幕 px：内圈内完全吸住，内外圈之间平滑过渡
  function triQ(P, B, C, S) {
    const cross = (ax, ay, bx, by, px, py) => (bx - ax) * (py - ay) - (by - ay) * (px - ax);
    const side = Math.sign(cross(B[0], B[1], C[0], C[1], P[0], P[1])) || 1;   // P 在直线 BC 的哪一侧
    let Q = null;
    if (S.length >= 2) {
      const tg = {}; S.forEach(n => tg[n.k] = n.t);
      let tB, tC;
      if (tg.B !== undefined && tg.C !== undefined) { tB = tg.B; tC = tg.C; }
      else if (tg.P !== undefined && tg.B !== undefined) { tB = tg.B; tC = 180 - tg.P - tB; }
      else { tC = tg.C; tB = 180 - tg.P - tC; }
      if (tB > 0 && tC > 0 && tB + tC < 180) {
        const rB = Math.atan2(C[1] - B[1], C[0] - B[0]) + side * tB * D2R;
        const rC = Math.atan2(B[1] - C[1], B[0] - C[0]) - side * tC * D2R;
        Q = rayInt(B, rB, C, rC);
      }
    } else {
      const n = S[0];
      if (n.k === 'P') {                                     // 定弦定角：过 B/C 且圆周角 = tP 的圆
        const d = Math.hypot(C[0] - B[0], C[1] - B[1]);
        if (d < 1e-6) return null;
        const R = d / (2 * Math.sin(n.t * D2R));
        const ux = (C[0] - B[0]) / d, uy = (C[1] - B[1]) / d;
        const vx = -uy * side, vy = ux * side;               // 指向 P 侧的 BC 垂向
        const h = R * Math.cos(n.t * D2R);                   // 圆心到弦距离（锐角时圆心在 P 异侧）
        const O = [(B[0] + C[0]) / 2 - vx * h, (B[1] + C[1]) / 2 - vy * h];
        const px = P[0] - O[0], py = P[1] - O[1], m = Math.hypot(px, py);
        if (m < 1e-6) return null;
        Q = [O[0] + px / m * R, O[1] + py / m * R];
      } else {                                               // 绕固定端旋转，使该处角恰为目标
        const V = n.k === 'B' ? B : C, W = n.k === 'B' ? C : B;
        const len = Math.hypot(P[0] - V[0], P[1] - V[1]);
        if (len < 1e-6) return null;
        const s2 = Math.sign(cross(V[0], V[1], W[0], W[1], P[0], P[1])) || 1;
        const base = Math.atan2(W[1] - V[1], W[0] - V[0]);
        Q = [V[0] + len * Math.cos(base + s2 * n.t * D2R), V[1] + len * Math.sin(base + s2 * n.t * D2R)];
      }
    }
    if (!Q) return null;
    const area = Math.abs(cross(Q[0], Q[1], B[0], B[1], C[0], C[1])) / 2;
    const sides = [Math.hypot(Q[0] - B[0], Q[1] - B[1]), Math.hypot(Q[0] - C[0], Q[1] - C[1]), Math.hypot(C[0] - B[0], C[1] - B[1])];
    return (area >= 36 && Math.min(...sides) >= 12) ? Q : null;
  }
  // 连续软吸附：吸附力随距离平滑衰减、多个目标按权重平均；输出随指针连续变化，没有“吸住/弹开”的跳变，拖动不抖。
  // 双角同时成立（交点）优先，其次单角；kk 为逻辑→屏幕缩放。
  function snapTri(P, B, C, kk) {
    const rIn = SNAP_IN / kk, rOut = SNAP_OUT / kk;
    const wOf = d => d >= rOut ? 0 : d <= rIn ? 1 : 1 - rOut * (d - rIn) / ((rOut - rIn) * d);   // 离目标的剩余距离随 d 线性增长（斜率最小），外圈处与指针位置无缝衔接
    const blend = (P0, list) => {            // list: [[Q, d]]；越近越优先，权重对称连续：某目标在内圈时其余权重归零（精确吸附），多目标并存时按权重折中
      const w = list.map(l => wOf(l[1])), W = Math.max(0, ...w);
      if (!W) return P0;
      const wp = w.map((wi, i) => wi * (0.01 + w.reduce((a, wj, j) => j === i ? a : a * (1 - wj), 1))), S = wp.reduce((a, b) => a + b, 0);
      let qx = 0, qy = 0; list.forEach((l, i) => { qx += l[0][0] * wp[i] / S; qy += l[0][1] * wp[i] / S; });   // 两目标同在内圈（相距极近）时取其中点，仍连续
      return [P0[0] + (qx - P0[0]) * W, P0[1] + (qy - P0[1]) * W];
    };
    const one = [], two = [];
    for (const k of ['P', 'B', 'C']) for (const t of TRI_T) { const Q = triQ(P, B, C, [{ k, t }]); if (Q) one.push([Q, Math.hypot(Q[0] - P[0], Q[1] - P[1])]); }
    const P1 = blend(P, one);                                       // 先单角吸附
    for (const [k1, k2] of [['B', 'C'], ['P', 'B'], ['P', 'C']]) for (const t1 of TRI_T) for (const t2 of TRI_T) {
      const Q = triQ(P, B, C, [{ k: k1, t: t1 }, { k: k2, t: t2 }]); if (Q) two.push([Q, Math.hypot(Q[0] - P1[0], Q[1] - P1[1])]);
    }
    return blend(P1, two);                                          // 再对双角交点吸附（串联，各级都连续）
  }

  // ---------------- 板书数据（数组不可变替换，保证快照/选中稳定） ----------------
  let pen = false, tool = 'pen', color = 1, width = 1, bi = 0, shapeKind = 'line';
  const boardY = [];
  const U = {}, R = {};
  const curKey = () => board.classList.contains('on') ? 'b' + bi : 'p:' + pid(cur);
  const getS = k => k[0] === 'b' ? (ink.boards[+k.slice(1)] || (ink.boards[+k.slice(1)] = [])) : (ink.pages[k.slice(2)] || (ink.pages[k.slice(2)] = []));
  const setS = (k, a) => { if (k[0] === 'b') ink.boards[+k.slice(1)] = a; else ink.pages[k.slice(2)] = a; };
  const repS = (k, old, nw) => setS(k, getS(k).map(s => s === old ? nw : s));
  function snap(k, before) { (U[k] || (U[k] = [])).push((before || getS(k)).slice()); if (U[k].length > 200) U[k].shift(); R[k] = []; }
  function undo() { stopGestures(); const k = curKey(), u = U[k]; if (!u || !u.length) return; (R[k] || (R[k] = [])).push(getS(k).slice()); setS(k, u.pop()); fixSel(); redraw(); changed(); }
  function redo() { stopGestures(); const k = curKey(), r = R[k]; if (!r || !r.length) return; U[k].push(getS(k).slice()); setS(k, r.pop()); fixSel(); redraw(); changed(); }
  function clearPage() { stopGestures(); const k = curKey(); if (!getS(k).length) return; snap(k); setS(k, []); sel = null; board.classList.contains('on') ? redrawBoard() : redraw(); changed(); }

  let dirty = false, idbT;
  function changed() {
    ink.t = Date.now(); setDirty(true);
    clearTimeout(idbT); idbT = setTimeout(() => idb.set('ink:' + KEY, ink).catch(() => { }), 600);
  }
  function setDirty(v) { dirty = v; $('#b-save').classList.toggle('dirty', v); }

  // ---------------- 绘制 ----------------
  const r1 = v => Math.round(v * 10) / 10;
  function seg(ctx, x0, y0, x1, y1, w) {
    ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke();
  }
  function strokePath(ctx, s) {
    const p = s.p, n = p.length;
    ctx.strokeStyle = ctx.fillStyle = s.c; ctx.lineCap = ctx.lineJoin = 'round';
    if (s.pw) {                       // 新笔迹：pw[i] 为该点整宽，逐段绘制
      if (n === 2) { ctx.beginPath(); ctx.arc(p[0], p[1], (s.pw[0] || s.w) / 2, 0, 7); ctx.fill(); return; }
      for (let i = 0; i < n - 2; i += 2) seg(ctx, p[i], p[i + 1], p[i + 2], p[i + 3], (s.pw[i / 2] + s.pw[i / 2 + 1]) / 2);
      return;
    }
    ctx.lineWidth = s.w;              // 旧笔迹：中点二次曲线
    ctx.beginPath();
    if (n === 2) { ctx.arc(p[0], p[1], s.w / 2, 0, 7); ctx.fill(); return; }
    ctx.moveTo(p[0], p[1]); ctx.lineTo((p[0] + p[2]) / 2, (p[1] + p[3]) / 2);
    for (let i = 2; i < n - 2; i += 2) ctx.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[i + 2]) / 2, (p[i + 1] + p[i + 3]) / 2);
    ctx.lineTo(p[n - 2], p[n - 1]); ctx.stroke();
  }
  function drawShape(ctx, s) {
    const g = shapeLocal(s);
    ctx.save(); ctx.strokeStyle = s.c; ctx.lineWidth = s.w; ctx.lineCap = ctx.lineJoin = 'round';
    if (s.dash) ctx.setLineDash([s.w * 3.2, s.w * 2]);
    const parts = s.visible ? visibleLineParts(s, g) : g.lines.map(points => ({ points }));
    for (const { ln, start, points } of parts) {
      // 保留原虚线的节奏，使擦除缺口两侧的短划位置不变。
      if (s.dash && ln) {
        let offset = 0;
        for (let i = 0; i < Math.ceil(start); i++) {
          offset += Math.hypot(ln[i + 1][0] - ln[i][0], ln[i + 1][1] - ln[i][1]) * Math.min(1, start - i);
        }
        ctx.lineDashOffset = offset;
      }
      ctx.beginPath();
      points.forEach(([lx, ly], i) => { const [x, y] = world(s, lx, ly); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
      if (g.closed && !s.visible) ctx.closePath();
      ctx.stroke();
    }
    const dot = circleDot(s);
    if (dot) { ctx.fillStyle = s.c; ctx.beginPath(); ctx.arc(s.x, s.y, dot, 0, 7); ctx.fill(); }
    ctx.restore();
  }
  const drawAll = (ctx, arr) => arr.forEach(s => s.kind ? drawShape(ctx, s) : strokePath(ctx, s));
  const surfT = { slide: inkTCtx, board: bTCtx };
  function redraw() {
    if (cur < 0) return;
    inkCtx.save(); inkCtx.setTransform(1, 0, 0, 1, 0, 0); inkCtx.clearRect(0, 0, inkCv.width, inkCv.height); inkCtx.restore();
    drawAll(inkCtx, ink.pages[pid(cur)] || []);
    if (board.classList.contains('on')) redrawBoard(); else refreshSel();
  }
  const by = () => boardY[bi] || 0;
  function setBoardCtx() { const k = bs * dpr; bCtx.setTransform(k, 0, 0, k, 0, -by() * k); bTCtx.setTransform(k, 0, 0, k, 0, -by() * k); }
  function redrawBoard() {
    bCtx.setTransform(1, 0, 0, 1, 0, 0); bCtx.clearRect(0, 0, bCv.width, bCv.height);
    setBoardCtx(); drawAll(bCtx, ink.boards[bi] || []);
    const bottom = boardBottom(bi), vh = innerHeight / bs, total = Math.max(bottom, by() + vh) + vh * 0.5;
    const th = $('#board .sb i'), track = th.parentNode.clientHeight;
    th.style.top = (by() / total * track) + 'px'; th.style.height = (vh / total * track) + 'px';
    updPg();
    refreshSel();
  }
  function entryBottom(s) {
    if (s.kind) return box(s)[3];
    let m = 0; for (let j = 1; j < s.p.length; j += 2) if (s.p[j] > m) m = s.p[j]; return m;
  }
  function boardBottom(i) { let m = 0; for (const s of ink.boards[i] || []) { const b = entryBottom(s); if (b > m) m = b; } return m; }
  function scrollBoard(d) { boardY[bi] = Math.max(0, by() + d); redrawBoard(); }

  // ---------------- 书写 / 擦除 / 图形（指针手势引擎） ----------------
  const SURF = {
    slide: { el: inkCv, tel: inkTCv, ctx: inkCtx, tctx: inkTCtx, key: () => 'p:' + pid(cur), pt: e => [(e.clientX - ox) / scale, (e.clientY - oy) / scale], k: () => scale },
    board: { el: bCv, tel: bTCv, ctx: bCtx, tctx: bTCtx, key: () => 'b' + bi, pt: e => [e.clientX / bs, e.clientY / bs + by()], k: () => bs },
  };
  const act = new Map();      // pointerId → 手势
  let sel = null;             // 当前选中图形（对象引用；编辑走不可变替换）
  const selSurf = () => board.classList.contains('on') ? SURF.board : SURF.slide;
  const fixSel = () => { if (sel && !getS(curKey()).includes(sel.shape)) sel = null; };
  const palm = e => e.pointerType === 'touch' && Math.max(e.width, e.height) > 16;
  const palmRadius = (e, surf) => Math.max(44, Math.min(220, Math.max(e.width, e.height) * 1.5 / surf.k()));   // 半径≈1.5×接触宽度（CSS px），手掌越大擦得越宽

  function clearT(surf) { const c = surf.tctx; c.save(); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, surf.tel.width, surf.tel.height); c.restore(); }

  // ---- 画笔手势：One Euro 滤波 + 变速宽度（无笔尖预测）；全程只画瞬态画布，endDraw 才入数据 ----
  // One Euro：fc = minCutoff + beta*|v'|，alpha = 1/(1+tau/Te)，tau = 1/(2π·fc)；坐标按 CSS px 滤波
  const OE_MIN = 3.0, OE_BETA = 0.03, OE_D = 1.0, TAU2 = Math.PI * 2;
  const oeA = (fc, te) => 1 / (1 + 1 / (TAU2 * fc) / te);
  function startPen(a, surf, x, y, e) {
    const base = WIDTHS[width], k = surf.k();
    a.s = { c: COLORS[color], w: base, p: [r1(x), r1(y)], pw: [base] };
    a.lw = base;
    a.px = x * k; a.py = y * k;                          // 原始样本（CSS px）
    a.fx = a.px; a.fy = a.py; a.dx = 0; a.dy = 0;        // 滤波位置 / 滤波导数
    a.lt = e.timeStamp;
    surf.tctx.strokeStyle = surf.tctx.fillStyle = a.s.c; surf.tctx.lineCap = surf.tctx.lineJoin = 'round';
    surf.tctx.beginPath(); surf.tctx.arc(x, y, base / 2, 0, 7); surf.tctx.fill();
  }
  function drawProvisional(a) {
    const surf = a.surf;
    clearT(surf);
    surf.tctx.strokeStyle = surf.tctx.fillStyle = a.s.c; surf.tctx.lineCap = surf.tctx.lineJoin = 'round';
    strokePath(surf.tctx, a.s);
  }
  function penMove(a, x, y, t, ev) {
    const surf = a.surf, k = surf.k();
    const cx = x * k, cy = y * k;                        // 样本转 CSS px
    const te = Math.max(1e-3, (t - a.lt) / 1000);        // s
    const ad = oeA(OE_D, te);                            // 导数低通
    a.dx += ((cx - a.px) / te - a.dx) * ad;
    a.dy += ((cy - a.py) / te - a.dy) * ad;
    a.px = cx; a.py = cy; a.lt = t;
    const sp = Math.hypot(a.dx, a.dy);                   // 滤波速度 CSS px/s
    const al = oeA(OE_MIN + OE_BETA * sp, te);           // 位置低通（快则更跟手）
    a.fx += (cx - a.fx) * al; a.fy += (cy - a.fy) * al;
    const sx = a.fx / k, sy = a.fy / k;                  // 回到逻辑坐标
    const aim = a.s.w * clamp(1.5 - 0.70 * (sp / 1000), 0.42, 1.50);   // 变速宽度目标（速度仍按 CSS px/ms）
    a.lw += (aim - a.lw) * 0.45;
    const p = a.s.p, lx = p[p.length - 2], ly = p[p.length - 1];
    const d = Math.hypot(sx - lx, sy - ly);
    if (d >= 1.2) {
      const n = Math.max(1, Math.ceil(d / 7));           // ≤7 逻辑 px 插值，橡皮不会跳过长段
      for (let i = 1; i <= n; i++) { p.push(r1(lx + (sx - lx) * i / n), r1(ly + (sy - ly) * i / n)); a.s.pw.push(r1(a.lw)); }
    }
    drawProvisional(a);
  }
  function taper(s) {
    const p = s.p, pw = s.pw, n = p.length;
    if (!pw || n < 4) return;
    const run = (from, step) => {
      let d = 0;
      for (let i = from; i >= 0 && i < n / 2; i += step) {
        const j = i - step;
        if (j >= 0 && j < n / 2) d += Math.hypot(p[i * 2] - p[j * 2], p[i * 2 + 1] - p[j * 2 + 1]);
        pw[i] = r1(pw[i] * (0.55 + 0.45 * Math.min(1, d / 12)));
        if (d > 12) break;
      }
    };
    run(0, +1); run(n / 2 - 1, -1);
  }

  // ---- 橡皮 / 手掌 ----
  // 手势开始记 a.orig（数组引用，不可变语义下即手势前状态）；过程中不记历史；
  // 结束命中才 snap(orig)+changed()；取消整体恢复。笔迹保留 pw，图形保留未被橡皮扫过的轮廓区间。
  function eraseShape(s, x, y, r) {
    const [lx, ly] = local(s, x, y);
    const dot = circleDot(s);
    const noCenter = s.noCenter || (dot > 0 && Math.hypot(lx, ly) <= r + dot);
    let hit = !!noCenter !== !!s.noCenter;
    const r2 = (r + s.w / 2) ** 2;
    const visible = outlineLines(shapeLocal(s)).map((ln, k) => {
      let keep = s.visible ? s.visible[k] : [[0, ln.length - 1]];
      for (let i = 0; i < ln.length - 1 && keep.length; i++) {
        const [px, py] = ln[i], dx = ln[i + 1][0] - px, dy = ln[i + 1][1] - py;
        const l2 = dx * dx + dy * dy;
        if (!l2) continue;
        const ox = lx - px, oy = ly - py;
        const reach = r2 - (dx * oy - dy * ox) ** 2 / l2;
        if (reach <= 0) continue;
        const mid = (ox * dx + oy * dy) / l2, half = Math.sqrt(reach / l2);
        const from = Math.max(0, mid - half), to = Math.min(1, mid + half);
        if (to - from <= 1e-9) continue;
        const a = i + from, b = i + to;
        const remain = [];
        for (const [start, end] of keep) {
          if (end <= a || start >= b) { remain.push([start, end]); continue; }
          hit = true;
          if (start < a) remain.push([start, a]);
          if (end > b) remain.push([b, end]);
        }
        keep = remain;
      }
      return keep;
    });
    if (!hit) return s;
    if ((dot && !noCenter) || visible.some(ln => ln.length)) return { ...s, visible, noCenter: noCenter || undefined };
    return null;
  }
  function eraseAt(a, x, y) {
    const rr = a.r || ERASER_R, arr = getS(a.key), out = []; let hit = false;
    for (const s of arr) {
      const b = box(s);
      if (x < b[0] - rr - s.w || x > b[2] + rr + s.w || y < b[1] - rr - s.w || y > b[3] + rr + s.w) { out.push(s); continue; }
      if (s.kind) {
        const rest = eraseShape(s, x, y, rr);
        if (rest !== s) hit = true;
        if (rest) out.push(rest);
        continue;
      }
      const pieces = []; let cur = [], curW = [], cut = false;
      for (let i = 0; i < s.p.length; i += 2) {
        const dx = s.p[i] - x, dy = s.p[i + 1] - y;
        const ri = rr + (s.pw ? s.pw[i / 2] / 2 : s.w / 2);          // 逐点半径
        if (dx * dx + dy * dy <= ri * ri) { cut = true; if (cur.length >= 4) pieces.push([cur, curW]); cur = []; curW = []; }
        else { cur.push(s.p[i], s.p[i + 1]); if (s.pw) curW.push(s.pw[i / 2]); }
      }
      if (!cut) { out.push(s); continue; }
      if (cur.length >= 4) pieces.push([cur, curW]);
      hit = true;
      pieces.forEach(([p, pw]) => { const o = { c: s.c, w: s.w, p }; if (s.pw) o.pw = pw; out.push(o); });
    }
    if (hit) { a.hit = true; setS(a.key, out); a.surf === SURF.slide ? redraw() : redrawBoard(); }
  }
  function eraseMove(a, x, y) {
    const r = a.r || ERASER_R, d = Math.hypot(x - a.x, y - a.y), n = Math.max(1, Math.ceil(d / (r / 3)));
    for (let k = 1; k <= n; k++) eraseAt(a, a.x + (x - a.x) * k / n, a.y + (y - a.y) * k / n);
    a.x = x; a.y = y;
  }
  function showRing(e, surf, r) {
    const d = (r || ERASER_R) * 2 * surf.k();
    Object.assign(ring.style, { display: 'block', left: e.clientX + 'px', top: e.clientY + 'px', width: d + 'px', height: d + 'px' });
  }

  // ---- 图形插入手势 ----
  function shapeMove(a, x, y) {
    const surf = a.surf;
    clearT(surf);
    const [ex, ey] = snapEnd(shapeKind, a.x, a.y, x, y);
    a.shape = shapeFromDrag(shapeKind, a.x, a.y, ex, ey, COLORS[color], WIDTHS[width]);
    a.snap = snapSquare(a.shape, a.x, a.y, x, y);
    if (a.snap) drawSnapHL(surf, a.shape);
    drawShape(surf.tctx, a.shape);
  }
  function shapeCommit(a, x, y) {
    const surf = a.surf;
    clearT(surf);
    const [ex, ey] = snapEnd(shapeKind, a.x, a.y, x, y);
    const s = shapeFromDrag(shapeKind, a.x, a.y, ex, ey, COLORS[color], WIDTHS[width]);
    snapSquare(s, a.x, a.y, x, y);
    const ok = shapeLocal(s).closed ? Math.min(s.dx, s.dy) >= 4 : s.dx >= 4;   // 退化封闭图形不插入
    if (ok) { snap(a.key); getS(a.key).push(s); a.surf === SURF.slide ? redraw() : redrawBoard(); changed(); }
    setTool('pen');
    if (ok) { setPen(false); sel = { surf, shape: s }; refreshSel(); noAdv = true; }   // 抬笔后紧接的 click 不翻页（下一次按下会清掉该标记）   // 画完自动进入指针操作并选中：直接拖动/缩放/旋转
    else setPen(true);
  }

  // ---- 手势路由 ----
  function cancelAction(id) {          // 一律回滚：不新增历史、不破坏 redo
    const a = act.get(id); if (!a) return;
    act.delete(id);
    if (a.mode === 'shape' || a.mode === 'pen') clearT(a.surf);   // 未提交的瞬态内容直接丢弃
    if (a.mode === 'erase' && a.orig && a.hit) {                  // 擦除取消：恢复手势前的列表
      setS(a.key, a.orig);
      a.surf === SURF.slide ? redraw() : redrawBoard();
    }
    ring.style.display = 'none';
  }
  function stopGestures() {            // 翻页/切换面/工具栏变更前统一清理，不留残影
    [...act.keys()].forEach(cancelAction);
    if (ed) { if (ed.moved) { snap(ed.key, ed.orig); changed(); } ed = null; }   // 已动的编辑照常提交，未动的不留痕
    pan = null; bPts.clear();
    clearT(SURF.slide); clearT(SURF.board);
    ring.style.display = 'none'; noAdv = false;
  }
  function startDraw(surf, e) {
    const key = surf.key(), [x, y] = surf.pt(e);
    const wasPanel = panel || shapePanel;
    if (wasPanel) hidePanels();                 // 面板开着时先收起
    if (palm(e)) {                              // 大接触面直接当手掌擦除（半径随大触点样本更新）
      const a = { mode: 'erase', palm: true, surf, key, x, y, hit: false, orig: getS(key), r: palmRadius(e, surf) };
      act.set(e.pointerId, a); eraseAt(a, x, y); showRing(e, surf, a.r); return;
    }
    if (surf === SURF.slide) {                         // 点中页内控件：轻点 = 点击，拖动 = 正常笔迹/图形
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      const el = els.find(q => q !== inkCv && q !== inkTCv && q.closest && q.closest('.slide.on'));
      const ctl = el && el.closest('button, a[href], select, label, [role=button], .demo-show, .dbtn, input[type=checkbox], input[type=radio], input[type=button]');
      if (ctl && ctl.closest('.slide.on') && !ctl.disabled) {
        act.set(e.pointerId, { mode: 'ctl', surf, key, x, y, ctl });
        return;
      }
    }
    if (tool === 'shape') {
      act.set(e.pointerId, { mode: 'shape', surf, key, x, y });
      return;
    }
    if (tool === 'eraser') {
      const a = { mode: 'erase', surf, key, x, y, hit: false, orig: getS(key) };
      act.set(e.pointerId, a); eraseAt(a, x, y); showRing(e, surf); return;
    }
    const a = { mode: 'pen', surf, key, s: null, defer: wasPanel };
    act.set(e.pointerId, a);
    if (wasPanel) { a.dx = x; a.dy = y; return; }          // 面板开着时的轻点：位移 ≥4 CSS px 才落笔
    startPen(a, surf, x, y, e);
  }
  function moveDraw(e) {
    const a = act.get(e.pointerId); if (!a) return;
    const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [];
    for (const ev of (evs.length ? evs : [e])) {
      const [x, y] = a.surf.pt(ev);
      if (a.mode === 'erase') {
        if (a.palm && palm(ev)) a.r = palmRadius(ev, a.surf);      // 半径随大触点更新，变小后保持直到抬笔
        eraseMove(a, x, y); continue;
      }
      if (palm(ev)) {                                    // 小触点变成手掌：未提交内容作废（可清预览），从变大触点的位置开始擦
        const k = a.key;
        Object.assign(a, { mode: 'erase', palm: true, s: null, x, y, hit: false, orig: getS(k), r: palmRadius(ev, a.surf) });
        clearT(a.surf);
        eraseMove(a, x, y); showRing(e, a.surf, a.r); continue;
      }
      if (a.mode === 'ctl') {                          // 控件上位移 ≥8 CSS px：转为正常手势（起点仍是按下点）
        if (Math.hypot((x - a.x) * a.surf.k(), (y - a.y) * a.surf.k()) < 8) continue;
        if (tool === 'shape') a.mode = 'shape';
        else if (tool === 'eraser') { Object.assign(a, { mode: 'erase', hit: false, orig: getS(a.key) }); eraseAt(a, a.x, a.y); showRing(e, a.surf); }
        else { a.mode = 'pen'; startPen(a, a.surf, a.x, a.y, ev); }
        if (a.mode === 'shape') { shapeMove(a, x, y); continue; }
        if (a.mode === 'erase') { eraseMove(a, x, y); continue; }
      }
      if (a.mode === 'shape') { shapeMove(a, x, y); continue; }
      if (a.defer) {                                     // 面板轻点未达阈值：不落笔
        if (Math.hypot((x - a.dx) * a.surf.k(), (y - a.dy) * a.surf.k()) < 4) continue;
        a.defer = false; startPen(a, a.surf, a.dx, a.dy, ev);
      }
      penMove(a, x, y, ev.timeStamp, ev);
    }
    if (a.mode === 'erase') showRing(e, a.surf, a.r);
  }
  function endDraw(e, cancel) {
    const a = act.get(e.pointerId); if (!a) return;
    if (cancel) return cancelAction(e.pointerId);
    act.delete(e.pointerId);
    if (a.mode === 'erase') {
      ring.style.display = 'none';
      if (a.hit) { snap(a.key, a.orig); changed(); }      // 整次擦除记一条历史；未命中不留痕、不动 redo
      return;
    }
    if (a.mode === 'ctl') {                            // 控件轻点：无笔迹无历史，触发控件
      if (!cancel) a.ctl.click();
      return;
    }
    if (a.mode === 'shape') { const [x, y] = a.surf.pt(e); shapeCommit(a, x, y); return; }
    clearT(a.surf);
    if (!a.s) return;                                     // 面板轻点未达阈值：无笔迹无历史
    const [x, y] = a.surf.pt(e), p = a.s.p;
    if (Math.hypot(x - p[p.length - 2], y - p[p.length - 1]) > 1.2) {  // 收尾点入数据
      p.push(r1(x), r1(y)); a.s.pw.push(r1(a.lw));
    }
    taper(a.s);
    snap(a.key); getS(a.key).push(a.s);                   // 事务提交
    a.surf === SURF.slide ? redraw() : redrawBoard();
    changed();
  }
  const bbox = new WeakMap();
  function box(s) {
    let b = bbox.get(s); if (b) return b;
    b = s.kind ? shapeBBox(s, true) : [1e9, 1e9, -1e9, -1e9];
    if (!s.kind) for (let i = 0; i < s.p.length; i += 2) { b[0] = Math.min(b[0], s.p[i]); b[1] = Math.min(b[1], s.p[i + 1]); b[2] = Math.max(b[2], s.p[i]); b[3] = Math.max(b[3], s.p[i + 1]); }
    bbox.set(s, b); return b;
  }

  // ---------------- 图形选中与编辑（操作模式） ----------------
  let ed = null;            // 选中图形编辑手势
  let noAdv = false;        // 本次点击被选中/取消选中消费，不翻页
  const HANDLE_R = 12;      // 控制点屏幕 px 命中半径
  function ctrls(s, surf) {
    const h = HANDLE_R * 2.2 / surf.k();                   // 逻辑单位偏移
    const g = shapeLocal(s), out = [];
    if (s.kind === 'line' || s.kind === 'arrow') {
      out.push({ id: 'e0', p: world(s, -s.dx, 0) }, { id: 'e1', p: world(s, s.dx, 0) });
      out.push({ id: 'rot', p: world(s, s.dx + h * 3, 0), rot: true });
    } else if (s.kind === 'triangle') {
      const pts = s.pts || [[-s.dx, s.dy], [s.dx, s.dy], [0, -s.dy]];
      pts.forEach((p, i) => out.push({ id: 'v' + i, p: world(s, p[0], p[1]) }));
      const top = pts.reduce((m, p) => p[1] < m[1] ? p : m);
      out.push({ id: 'rot', p: world(s, top[0], top[1] - h * 3), rot: true });
    } else {
      [[-s.dx, -s.dy], [s.dx, -s.dy], [s.dx, s.dy], [-s.dx, s.dy]].forEach((q, i) => out.push({ id: 'c' + i, p: world(s, q[0], q[1]) }));
      if (s.kind !== 'circle') out.push({ id: 'rot', p: world(s, 0, -s.dy - h * 3), rot: true });
    }
    return out;
  }
  function selKeyOk() { return sel && getS(curKey()).includes(sel.shape); }
  function hitHandle(x, y, surf) {
    if (!selKeyOk()) return null;
    const r = HANDLE_R / surf.k();
    for (const c of ctrls(sel.shape, surf)) if (Math.hypot(x - c.p[0], y - c.p[1]) <= r) return c.id;
    return null;
  }
  function shapeAt(surf, x, y) {
    const arr = getS(surf.key());
    for (let i = arr.length - 1; i >= 0; i--) {
      const s = arr[i];
      if (s.kind && shapeDist(s, x, y) <= Math.max(10, s.w / 2 + 6)) return s;
    }
    return null;
  }
  function refreshSel() {
    const surf = selSurf();
    if (!sel || !selKeyOk() || sel.surf !== surf) { sel = null; }
    if (!sel) { shapeopts.classList.remove('on'); clearT(surf); return; }
    const ctx = surf.tctx;
    clearT(surf);
    const b = shapeBBox(sel.shape);
    ctx.save(); ctx.strokeStyle = '#1f5fd1'; ctx.lineWidth = 1.5 / surf.k(); ctx.setLineDash([6 / surf.k(), 5 / surf.k()]);
    ctx.strokeRect(b[0], b[1], b[2] - b[0], b[3] - b[1]); ctx.setLineDash([]);
    for (const c of ctrls(sel.shape, surf)) {
      ctx.beginPath();
      if (c.rot) { ctx.fillStyle = '#fff'; ctx.arc(c.p[0], c.p[1], 7 / surf.k(), 0, 7); ctx.fill(); ctx.stroke(); }
      else { ctx.fillStyle = '#1f5fd1'; const r = 6 / surf.k(); ctx.fillRect(c.p[0] - r, c.p[1] - r, r * 2, r * 2); }
    }
    if (sel.shape.kind === 'triangle') {               // 内角标注：仅选中时画在浮层上，不入数据不导出
      const s2 = sel.shape, wp = (s2.pts || [[-s2.dx, s2.dy], [s2.dx, s2.dy], [0, -s2.dy]]).map(p => world(s2, p[0], p[1]));
      const angs = triAngles(wp[0], wp[1], wp[2]), kk = surf.k();
      ctx.font = `${18 / kk}px sans-serif`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      wp.forEach((v, i) => {
        const u1 = wp[(i + 1) % 3], u2 = wp[(i + 2) % 3];
        const n1 = Math.hypot(u1[0] - v[0], u1[1] - v[1]) || 1, n2 = Math.hypot(u2[0] - v[0], u2[1] - v[1]) || 1;
        const bx = (u1[0] - v[0]) / n1 + (u2[0] - v[0]) / n2, byy = (u1[1] - v[1]) / n1 + (u2[1] - v[1]) / n2;
        const bm = Math.hypot(bx, byy) || 1, tx = v[0] + bx / bm * 34 / kk, ty = v[1] + byy / bm * 34 / kk;
        ctx.lineWidth = 4 / kk; ctx.strokeStyle = 'rgba(255,255,255,.9)';
        ctx.strokeText(Math.round(angs[i]) + '°', tx, ty);
        ctx.fillStyle = '#1d3a63'; ctx.fillText(Math.round(angs[i]) + '°', tx, ty);
      });
    }
    ctx.restore();
    shapeopts.classList.add('on');
    $('#b-shdash').classList.toggle('on', !!sel.shape.dash);
    if (!(ed && ed.moved && ed.mode === 'vtx')) placeShapeopts();   // 拖顶点时操作板不跟着包围盒乱动
  }
  function placeShapeopts() {
    if (!sel || !selKeyOk()) { shapeopts.classList.remove('on'); return; }
    const surf = sel.surf, b = shapeBBox(sel.shape);
    const toScreen = surf === SURF.slide
      ? p => [ox + p[0] * scale, oy + p[1] * scale]
      : p => [p[0] * bs, (p[1] - by()) * bs];
    const tl = toScreen([b[0], b[1]]), br = toScreen([b[2], b[3]]);
    const w = shapeopts.offsetWidth || 320;
    shapeopts.style.left = clamp((tl[0] + br[0]) / 2 - w / 2, 8, Math.max(8, innerWidth - w - 8)) + 'px';
    let top = tl[1] - (shapeopts.offsetHeight || 52) - 10;
    if (top < 8) top = br[1] + 10;
    shapeopts.style.top = clamp(top, 8, innerHeight - 60) + 'px';
  }
  // 命中控制点/图形开始编辑手势；返回是否消费了这次按下
  function shapeDown(surf, e, x, y) {
    const hid = sel && sel.surf === surf ? hitHandle(x, y, surf) : null;
    if (hid && selKeyOk()) {
      const s = sel.shape, key = surf.key();
      const base = { id: e.pointerId, surf, key, s, x0: x, y0: y, orig: getS(key), handle: hid };
      if (hid === 'rot') ed = { ...base, mode: 'rot', off: Math.atan2(y - s.y, x - s.x) - s.a };
      else if (hid[0] === 'e') ed = { ...base, mode: 'end', anchor: world(s, hid === 'e0' ? s.dx : -s.dx, 0) };
      else if (hid[0] === 'v') ed = { ...base, mode: 'vtx', vi: +hid[1] };
      else if (s.kind === 'circle') ed = { ...base, mode: 'radius' };
      else {
        const i = +hid[1], opp = [[s.dx, s.dy], [-s.dx, s.dy], [-s.dx, -s.dy], [s.dx, -s.dy]][i];
        ed = { ...base, mode: 'corner', anchor: world(s, opp[0], opp[1]) };
      }
      return true;
    }
    const hit = shapeAt(surf, x, y);
    if (hit) {                                       // 新选或已选都先进入 maybe：有位移才算移动
      if (!sel || sel.shape !== hit) sel = { surf, shape: hit };
      ed = { id: e.pointerId, surf, key: surf.key(), s: hit, mode: 'maybe', x0: x, y0: y, cx: hit.x, cy: hit.y, orig: getS(surf.key()) };
      refreshSel();
      return true;
    }
    if (sel && sel.surf === surf) { sel = null; refreshSel(); return true; }   // 点空白：取消选中并消费
    return false;
  }
  function edMove(e) {
    if (!ed || e.pointerId !== ed.id) return;
    const surf = ed.surf, [x, y] = surf.pt(e), s = ed.s;
    if (!ed.moved) {                                 // 真有位移才算编辑（裸接触不清 redo、不入历史）
      if (Math.hypot(x - ed.x0, y - ed.y0) < 1.5) return;
      ed.moved = true;
    }
    let nw = s;
    if (ed.mode === 'maybe' || ed.mode === 'move') { ed.mode = 'move'; nw = { ...s, x: ed.cx + x - ed.x0, y: ed.cy + y - ed.y0 }; }
    else if (ed.mode === 'rot') {
      let na = Math.atan2(y - s.y, x - s.x) - ed.off;
      const r = Math.round(na / (Math.PI / 2)) * (Math.PI / 2);
      if (Math.abs(na - r) <= 4 * D2R) na = r;          // ±4° 吸 90° 倍数
      nw = { ...s, a: na };
    }
    else if (ed.mode === 'radius') {                       // 圆：圆心不动，只改半径
      const r = Math.max(8, Math.abs(x - s.x), Math.abs(y - s.y));
      nw = { ...s, dx: r, dy: r };
    }
    else if (ed.mode === 'end') {
      const [ax, ay] = ed.anchor;
      const sa = snapAx5(Math.atan2(y - ay, x - ax)), dd = Math.hypot(x - ax, y - ay);
      const ex = ax + dd * Math.cos(sa), ey = ay + dd * Math.sin(sa);   // ±5° 吸正交，锚端不动
      nw = { ...s, x: (ax + ex) / 2, y: (ay + ey) / 2, dx: Math.max(4, dd / 2),
             a: Math.atan2(ey - ay, ex - ax) + (ed.handle === 'e0' ? Math.PI : 0) };   // 拖起点端，箭头保持指向另一端
    } else if (ed.mode === 'corner') {
      const [ax, ay] = ed.anchor;
      const [lx, ly] = rotate(x - ax, y - ay, -s.a);          // 锚角到指针的局部向量
      let sx = Math.abs(lx) < 16 ? 16 * Math.sign(lx || 1) : lx, sy = Math.abs(ly) < 16 ? 16 * Math.sign(ly || 1) : ly;
      if ((s.kind === 'ellipse' || s.kind === 'rect') && Math.abs(Math.abs(sx) - Math.abs(sy)) <= 0.15 * Math.max(Math.abs(sx), Math.abs(sy))) {
        const m = Math.max(Math.abs(sx), Math.abs(sy));       // 正圆/正方吸附
        sx = m * Math.sign(sx); sy = m * Math.sign(sy); ed.hl = true;
      } else ed.hl = false;
      const [ox, oy] = rotate(sx / 2, sy / 2, s.a);           // 新中心 = 锚点 + 旋转后的一半向量
      nw = { ...s, x: ax + ox, y: ay + oy, dx: Math.abs(sx) / 2, dy: Math.abs(sy) / 2 };
    } else if (ed.mode === 'vtx') {
      if (!ed.fx) {                                            // 按下时冻结三顶点世界坐标：另两点全程不动、不累积取整误差；记下抓取偏移避免首帧跳动
        ed.fx = (s.pts || [[-s.dx, s.dy], [s.dx, s.dy], [0, -s.dy]]).map(p => world(s, p[0], p[1]));
        ed.go = [ed.fx[ed.vi][0] - ed.x0, ed.fx[ed.vi][1] - ed.y0];
      }
      const vi = ed.vi, pts = ed.fx.slice();
      pts[vi] = snapTri([x + ed.go[0], y + ed.go[1]], pts[(vi + 1) % 3], pts[(vi + 2) % 3], surf.k());
      // 以重心为新中心，顶点存为绕重心的未旋转局部坐标
      const cx = (pts[0][0] + pts[1][0] + pts[2][0]) / 3, cy = (pts[0][1] + pts[1][1] + pts[2][1]) / 3;
      const np = pts.map(p => rotate(p[0] - cx, p[1] - cy, -s.a));
      const area = Math.abs((np[1][0] - np[0][0]) * (np[2][1] - np[0][1]) - (np[2][0] - np[0][0]) * (np[1][1] - np[0][1])) / 2;
      const sides = [0, 1, 2].map(i => Math.hypot(np[i][0] - np[(i + 1) % 3][0], np[i][1] - np[(i + 1) % 3][1]));
      if (area < 36 || Math.min(...sides) < 12) return;       // 退化保护：保持原状
      let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
      np.forEach(p => { bx0 = Math.min(bx0, p[0]); bx1 = Math.max(bx1, p[0]); by0 = Math.min(by0, p[1]); by1 = Math.max(by1, p[1]); });
      nw = { ...s, x: cx, y: cy, pts: np.map(p => p.map(v => Math.round(v * 100) / 100)), dx: (bx1 - bx0) / 2, dy: (by1 - by0) / 2 };
    }
    repS(ed.key, s, nw); ed.s = nw; sel.shape = nw;
    surf === SURF.slide ? redraw() : redrawBoard();
    if (ed.hl && ed.mode === 'corner') drawSnapHL(surf, nw);
  }
  function edCancel() {                              // 取消：恢复到编辑前，不留历史
    if (!ed) return;
    if (ed.moved) { setS(ed.key, ed.orig); ed.surf === SURF.slide ? redraw() : redrawBoard(); }
    ed = null; refreshSel();
  }
  function edEnd(e) {
    if (!ed || e.pointerId !== ed.id) return;
    if (ed.moved) { snap(ed.key, ed.orig); changed(); }   // maybe：仅选中；其余提交一次历史
    ed = null; refreshSel();
  }

  // ---------------- 书写面：幻灯片（inkCv 书写层；同一面同一时刻只一个绘制手势） ----------------
  inkCv.addEventListener('pointerdown', e => {
    if (!pen || e.button > 0) return;
    if ([...act.values()].some(a => a.surf === SURF.slide)) return;
    e.preventDefault(); inkCv.setPointerCapture(e.pointerId); startDraw(SURF.slide, e);
  });
  // 白板：画笔模式下单指书写、双指拖动；操作模式下单指拖动/选中图形；手掌擦除中忽略其他小触点
  const bPts = new Map(); let pan = null;
  const avgY = () => { let s = 0; bPts.forEach(v => s += v); return s / bPts.size; };
  bCv.addEventListener('pointerdown', e => {
    if (e.button > 0) return;
    e.preventDefault(); bCv.setPointerCapture(e.pointerId);
    const [x, y] = SURF.board.pt(e);
    if (!pen) {                                          // 操作模式：图形优先，否则拖动平移
      bPts.set(e.pointerId, e.clientY);
      if (shapeDown(SURF.board, e, x, y)) return;
      pan = { y: avgY(), by: by() }; return;
    }
    const busy = [...act.values()].filter(a => a.surf === SURF.board);
    if (busy.some(a => a.palm)) return;                  // 手掌擦除优先：不把掌擦转成平移
    if (palm(e)) {                                       // 笔迹画到一半落下大触点：作废未提交笔迹，改从该触点掌擦
      [...act.entries()].forEach(([id, a]) => { if (a.surf === SURF.board) cancelAction(id); });
      if (ed) edCancel();
      pan = null; bPts.clear(); bPts.set(e.pointerId, e.clientY);
      startDraw(SURF.board, e); return;
    }
    if (busy.length || bPts.size || pan) {               // 第二个正常触点：作废未提交手势，进入平移
      [...act.entries()].forEach(([id, a]) => { if (a.surf === SURF.board) cancelAction(id); });
      if (ed) edCancel();
      bPts.set(e.pointerId, e.clientY); pan = { y: avgY(), by: by() }; return;
    }
    bPts.set(e.pointerId, e.clientY);
    startDraw(SURF.board, e);
  });
  bCv.addEventListener('pointermove', e => {
    if (bPts.has(e.pointerId)) bPts.set(e.pointerId, e.clientY);
    if (ed) { edMove(e); return; }
    if (pan) { boardY[bi] = Math.max(0, pan.by - (avgY() - pan.y) / bs); redrawBoard(); }
  });
  const bUp = e => {
    bPts.delete(e.pointerId);
    if (ed && e.pointerId === ed.id) edEnd(e);
    if (pan) pan = bPts.size ? { y: avgY(), by: by() } : null;
  };
  bCv.addEventListener('pointerup', bUp);
  bCv.addEventListener('pointercancel', e => {           // 取消不是提交：编辑回滚，平移触点清掉
    bPts.delete(e.pointerId);
    if (ed && e.pointerId === ed.id) edCancel();
    if (pan) pan = bPts.size ? { y: avgY(), by: by() } : null;
  });
  board.addEventListener('wheel', e => { e.preventDefault(); scrollBoard(e.deltaY / bs); }, { passive: false });
  [inkCv, bCv].forEach(el => {
    const surf = el === inkCv ? SURF.slide : SURF.board;
    el.addEventListener('pointermove', moveDraw);
    el.addEventListener('pointerup', e => endDraw(e));
    el.addEventListener('pointercancel', e => cancelAction(e.pointerId));
    el.addEventListener('lostpointercapture', e => {
      bPts.delete(e.pointerId);                    // 丢失捕获也要清平移触点
      if (ed && ed.id === e.pointerId) edCancel();
      cancelAction(e.pointerId);
    });
    el.addEventListener('pointerover', e => { if (pen && tool === 'eraser' && e.pointerType === 'mouse') showRing(e, surf); });
    el.addEventListener('pointerleave', () => { if (!act.size) ring.style.display = 'none'; });
  });
  window.addEventListener('pointermove', e => { if (pen && tool === 'eraser' && e.pointerType === 'mouse' && !act.size && (e.target === inkCv || e.target === bCv)) showRing(e, e.target === inkCv ? SURF.slide : SURF.board); });
  // 操作模式下滑动画面上的图形选中/编辑（捕获阶段；演示与控件不拦截）
  stage.addEventListener('pointerdown', e => {
    if (pen || board.classList.contains('on') || e.button > 0) return;
    if (e.target.closest('.demo, button, input, select, a, [data-noadv]')) return;
    noAdv = false;                                   // 新的有效按下先清掉上次残留
    const [x, y] = SURF.slide.pt(e);
    if (shapeDown(SURF.slide, e, x, y)) {
      e.stopPropagation(); e.preventDefault(); noAdv = true;
      try { stage.setPointerCapture(e.pointerId); } catch (err) { }
    }
  }, true);
  stage.addEventListener('pointermove', e => { if (ed && ed.surf === SURF.slide) edMove(e); });
  stage.addEventListener('pointerup', e => { if (ed && ed.surf === SURF.slide) edEnd(e); });
  stage.addEventListener('pointercancel', e => { if (ed && ed.surf === SURF.slide) edCancel(); });
  // 白板滚动条
  (() => {
    const th = $('#board .sb i'); let d = null;
    th.addEventListener('pointerdown', e => { e.stopPropagation(); th.setPointerCapture(e.pointerId); d = { y: e.clientY, by: by() }; });
    th.addEventListener('pointermove', e => {
      if (!d) return;
      const vh = innerHeight / bs, total = Math.max(boardBottom(bi), by() + vh) + vh * 0.5;
      boardY[bi] = Math.max(0, d.by + (e.clientY - d.y) / th.parentNode.clientHeight * total); redrawBoard();
    });
    th.addEventListener('pointerup', () => d = null);
  })();

  // ---------------- 工具栏 ----------------
  let panel = false, shapePanel = false;
  function setPen(v) {
    pen = v; document.body.classList.toggle('pen', v); $('#b-pen').classList.toggle('on', v); $('#b-ptr').classList.toggle('on', !v);
    if (!v) { ring.style.display = 'none'; hidePanels(); }
    sel = null; refreshSel();          // 进入书写也清掉残留的选中覆盖层
    placePanels();
  }
  function setPanel(v) { panel = v; shapePanel = v ? false : shapePanel; syncPanels(); }
  function setShapePanel(v) { shapePanel = v; panel = v ? false : panel; syncPanels(); }
  function hidePanels() { panel = shapePanel = false; syncPanels(); }
  function syncPanels() {
    document.body.classList.toggle('panel', panel);
    document.body.classList.toggle('spanel', shapePanel);
    mini.querySelectorAll('.col').forEach(b => b.setAttribute('aria-expanded', String(panel && b.classList.contains('on'))));
    placePanels();
  }
  function setTool(t) {
    tool = t;
    if (t !== 'eraser') ring.style.display = 'none';
    $('#b-eraser').classList.toggle('on', t === 'eraser');
    $('#b-shape').classList.toggle('on', t === 'shape'); $('#b-eraser2').classList.toggle('on', t === 'eraser');
    [...rail.querySelectorAll('.sw.col'), ...mini.querySelectorAll('.sw.col'), ...penbar.querySelectorAll('.sw.col')].forEach(b => b.classList.toggle('on', +b.dataset.i === color && t === 'pen'));
    penbar.style.setProperty('--pen-color', COLORS[color]);
    penbar.querySelectorAll('.wd').forEach(b => {
      const active = +b.dataset.i === width && t === 'pen';
      b.classList.toggle('on', active);
      b.setAttribute('aria-pressed', String(active));
    });
  }
  function setBoard(v) {
    stopGestures();
    board.classList.toggle('on', v);
    $('#b-board').classList.toggle('on', v); $('#b-board2').classList.toggle('on', v);
    updPg();
    sel = null; ed = null; hidePanels(); redraw();
  }
  const on = (id, fn) => $(id).addEventListener('click', e => { e.stopPropagation(); fn(e); });
  const navUp = () => board.classList.contains('on') ? (bi > 0 && (bi--, redrawBoard())) : prev();
  const navDown = () => {                               // 白板模式：到最后一张非空白板再按 ▼ 才新建
    if (!board.classList.contains('on')) return next();
    if (bi < ink.boards.length - 1) bi++;
    else if ((ink.boards[bi] || []).length) { ink.boards.push([]); bi++; }
    redrawBoard();
  };
  const navBoard = () => setBoard(!board.classList.contains('on'));
  on('#b-prev', navUp); on('#b-next', navDown); on('#b-board', navBoard);
  on('#b-prev2', navUp); on('#b-next2', navDown); on('#b-board2', navBoard);
  on('#b-pen', () => {
    const open = !pen || tool !== 'pen' || !panel;
    setTool('pen'); setPen(true); setPanel(open);
  });
  on('#b-ptr', () => { setTool('pen'); setPen(false); });   // 指针：退出书写并清掉橡皮高亮
  let eraserT = 0;
  const eraserClick = () => {                     // 直接橡皮：切换橡皮/画笔，进入书写并收起面板
    const now = Date.now();
    if (now - eraserT < 450) {                // 连点两次橡皮 = 清屏（可撤销），回到画笔
      eraserT = 0; clearPage(); setTool('pen'); setPen(true); hidePanels(); toast('已清屏，可撤销'); return;
    }
    eraserT = now;
    if (tool === 'eraser') setTool('pen'); else setTool('eraser');
    setPen(true); hidePanels();
  };
  on('#b-eraser', eraserClick); on('#b-eraser2', eraserClick);
  on('#b-undo', undo);
  on('#b-undo2', () => { hidePanels(); undo(); });
  on('#b-shape', () => { setShapePanel(!shapePanel); });
  shapebar.querySelectorAll('.shp').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation();
    shapeKind = b.dataset.k;
    shapebar.querySelectorAll('.shp').forEach(x => x.classList.toggle('on', x === b));
    setTool('shape'); setPen(true); hidePanels();
  }));
  rail.querySelectorAll('.sw.col').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); color = +b.dataset.i; setTool('pen'); setPen(true); hidePanels();
  }));
  mini.querySelectorAll('.sw.col').forEach(b => {
    b.setAttribute('aria-controls', 'penbar');
    b.setAttribute('aria-expanded', 'false');
    b.addEventListener('click', e => {
      e.stopPropagation();
      const open = !panel || color !== +b.dataset.i;
      color = +b.dataset.i; setTool('pen'); setPen(true); setPanel(open);
    });
  });
  penbar.querySelectorAll('.col').forEach(b => b.addEventListener('click', e => {         // 笔盒内绿/橙：只改选择不收起
    e.stopPropagation(); color = +b.dataset.i; setTool('pen');
  }));
  penbar.querySelectorAll('.wd').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); width = +b.dataset.i; setTool('pen');
    if (document.body.classList.contains('rail-off')) hidePanels();
  }));
  on('#b-save', saveFile); on('#b-export', exportImages);
  on('#b-full', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { }));
  on('#b-dock', () => { hidePanels(); sel = null; refreshSel(); document.body.classList.add('rail-off'); placePanels(); });
  on('#b-expand', () => { document.body.classList.remove('rail-off'); hidePanels(); });
  document.body.classList.add('rail-off');          // 默认收起：底部只留迷你色卡条
  const togglePg = e => { if ($('#overview').classList.contains('on')) closeOverview(); else if (!board.classList.contains('on')) openOverview(e && e.currentTarget); };
  on('#pgno', togglePg); on('#pgno2', togglePg);
  document.addEventListener('fullscreenchange', () => $('#b-full').classList.toggle('on', !!document.fullscreenElement));
  // 选中图形调色板：改色/虚线/删除各记一次撤销
  shapeopts.querySelectorAll('.col').forEach(b => b.addEventListener('click', e => {
    e.stopPropagation(); if (!selKeyOk()) return;
    const k = curKey(); snap(k);
    const nw = { ...sel.shape, c: COLORS[+b.dataset.i] }; repS(k, sel.shape, nw); sel.shape = nw;
    sel.surf === SURF.slide ? redraw() : redrawBoard(); changed();
  }));
  on('#b-shdash', () => {
    if (!selKeyOk()) return;
    const k = curKey(); snap(k);
    const nw = { ...sel.shape, dash: !sel.shape.dash || undefined }; repS(k, sel.shape, nw); sel.shape = nw;
    sel.surf === SURF.slide ? redraw() : redrawBoard(); changed(); refreshSel();
  });
  on('#b-shcopy', () => {                              // 复制：深拷贝偏移 +24 逻辑 px，一次撤销
    if (!selKeyOk()) return;
    const k = curKey(), s = sel.shape;
    const cp = { ...s, x: s.x + 24, y: s.y + 24 };
    if (s.pts) cp.pts = s.pts.map(p => p.slice());
    snap(k); getS(k).push(cp); sel.shape = cp;
    sel.surf === SURF.slide ? redraw() : redrawBoard(); changed();
  });
  on('#b-shdel', () => {
    if (!selKeyOk()) return;
    const k = curKey(), surf = sel.surf;
    snap(k);
    setS(k, getS(k).filter(s => s !== sel.shape)); sel = null;
    surf === SURF.slide ? redraw() : redrawBoard(); changed(); refreshSel();
  });

  // 题目页右侧演示的显示/收起按钮
  stage.addEventListener('click', e => {
    const b = e.target.closest('.demo-show'); if (!b) return;
    const d = b.parentNode.querySelector('.demo.side'); if (!d) return;
    const v = !d.classList.contains('on'); d.classList.toggle('on', v); b.classList.toggle('on', v); b.parentNode.classList.toggle('demo-open', v); b.textContent = v ? '收起' : b.dataset.label;
  });
  slides.forEach(s => s.querySelectorAll('.demo-show').forEach(b => { b.dataset.label = b.textContent; }));
  // 操作模式下点击幻灯片空白处 = 下一步（选中图形/取消选中会消费这次点击）
  stage.addEventListener('click', e => {
    if (noAdv) { noAdv = false; return; }
    if (pen || e.target.closest('.demo, button, input, select, a, [data-noadv]')) return;
    next();
  });
  document.addEventListener('keydown', e => {
    if (e.target.closest && e.target.closest('input, textarea, select')) return;
    const k = e.key;
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 's') { e.preventDefault(); saveFile(); return; }
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if ((e.ctrlKey || e.metaKey) && k.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (k === 'Escape') {
      if (sel) { sel = null; refreshSel(); return; }
      if ($('#overview').classList.contains('on')) { closeOverview(); return; }
      hidePanels(); return;
    }
    if ($('#overview').classList.contains('on')) return;
    if ($('#blank').classList.contains('on')) { $('#blank').classList.remove('on'); e.preventDefault(); return; }
    if (['ArrowRight', 'ArrowDown', 'PageDown', ' ', 'Enter', 'n', 'N'].includes(k)) { e.preventDefault(); next(); }
    else if (['ArrowLeft', 'ArrowUp', 'PageUp', 'Backspace', 'p', 'P'].includes(k)) { e.preventDefault(); prev(); }
    else if (k === 'Home') go(0); else if (k === 'End') go(slides.length - 1);
    else if (k === 'b' || k === 'B' || k === '.') $('#blank').classList.add('on');
  });
  $('#blank').addEventListener('click', () => $('#blank').classList.remove('on'));
  // 浏览器默认手势全部屏蔽（书写面保持 touch-action:none）
  document.addEventListener('contextmenu', e => e.preventDefault(), true);
  document.addEventListener('dragstart', e => e.preventDefault(), true);

  // ---------------- 页面总览 ----------------
  let ovTimer = 0;
  function openOverview(from) {
    hidePanels(); sel = null; refreshSel();
    const ov = $('#overview');
    clearTimeout(ovTimer); ov.classList.remove('vis', 'fade');
    ov.querySelectorAll('.thumb').forEach(t => t.remove());
    // 缩略图尺寸用 JS 直接算（旧版浏览器内核不支持 aspect-ratio 等新写法）
    const avail = innerWidth - 160, cols = Math.max(3, Math.min(7, Math.floor((avail + 24) / 300))), tw = Math.floor((avail - 24 * (cols - 1)) / cols), th = Math.round(tw * 9 / 16);
    ov.style.gridTemplateColumns = `repeat(${cols}, ${tw}px)`;
    slides.forEach((s, i) => {
      const t = document.createElement('div'); t.className = 'thumb' + (i === cur ? ' cur' : '');
      t.style.width = tw + 'px'; t.style.height = th + 'px';
      const tin = document.createElement('div'); tin.className = 'tin'; tin.style.transform = `scale(${tw / SW})`;
      const c = s.cloneNode(true); c.classList.add('on'); c.querySelectorAll('canvas').forEach(x => x.remove()); tin.appendChild(c);
      const cv = document.createElement('canvas'); cv.width = 480; cv.height = 270;
      const cx = cv.getContext('2d'); cx.scale(0.25, 0.25); drawAll(cx, ink.pages[pid(i)] || []);
      t.append(tin, cv); t.insertAdjacentHTML('beforeend', `<em>${i + 1}</em>`);
      t.addEventListener('click', () => zoomOpen(i, t));
      ov.appendChild(t);
    });
    const fb = (from || $('#pgno')).getBoundingClientRect();           // 从页码按钮处“长”出来
    ov.style.transformOrigin = `${fb.left + fb.width / 2}px ${fb.top + fb.height / 2}px`;
    ov.classList.add('on'); document.body.classList.add('ov');
    void ov.offsetWidth; ov.classList.add('vis');
    ov.querySelector('.cur').scrollIntoView({ block: 'center' });
  }
  function closeOverview(instant) {
    const ov = $('#overview');
    document.body.classList.remove('ov');
    const fin = () => { ov.classList.remove('on', 'vis', 'fade'); ov.querySelectorAll('.thumb').forEach(t => t.remove()); };
    clearTimeout(ovTimer);
    if (instant || !ov.classList.contains('vis')) { fin(); return; }
    ov.classList.remove('vis');                                       // 缩回页码按钮
    ovTimer = setTimeout(fin, 340);
  }
  function zoomOpen(i, t) {                                           // 点缩略图：该页从原位放大到全屏
    const r = t.getBoundingClientRect(), sr = stage.getBoundingClientRect(), ov = $('#overview');
    const z = t.cloneNode(true); z.querySelector('em') && z.querySelector('em').remove();
    z.className = 'thumb zoom';
    z.style.cssText = `position:fixed;left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;z-index:48;margin:0;transform-origin:0 0;`;
    document.body.appendChild(z);
    document.body.classList.remove('ov'); ov.classList.add('fade');
    go(i);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      z.style.transform = `translate(${sr.left - r.left}px,${sr.top - r.top}px) scale(${sr.width / r.width},${sr.height / r.height})`;
      z.style.borderRadius = '0'; z.classList.add('go');
    }));
    setTimeout(() => { closeOverview(true); z.remove(); }, 460);
  }
  $('#overview').addEventListener('click', e => { if (e.target.id === 'overview') closeOverview(); });
  $('#ov-close').addEventListener('click', e => { e.stopPropagation(); closeOverview(); });

  // ---------------- 保存到本 HTML 文件 ----------------
  function cleanInk() {
    const pages = {};
    for (const k in ink.pages) if (ink.pages[k].length) pages[k] = ink.pages[k];
    const boards = ink.boards.filter(b => b.length);
    return { v: 2, pages, boards: boards.length ? boards : [[]], t: ink.t };
  }
  function buildHTML() {
    const json = JSON.stringify(cleanInk()).replace(/</g, '\\u003c');
    return SRC.replace(/(<script id="ink-data" type="application\/json">)[\s\S]*?(<\/script>)/, (m, a, b) => a + json + b);
  }
  function download(data, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data], { type: 'text/html' }));
    a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }
  async function saveFile() {
    const html = buildHTML();
    if (!window.showSaveFilePicker) { download(html, fileName()); return; }
    try {
      let h = await idb.get('fh:' + KEY).catch(() => null);
      if (h && (await h.queryPermission({ mode: 'readwrite' })) !== 'granted' && (await h.requestPermission({ mode: 'readwrite' })) !== 'granted') h = null;
      if (!h) {
        toast('请选择当前这个课件文件，覆盖保存', 4000);
        h = await showSaveFilePicker({ suggestedName: fileName(), types: [{ description: 'HTML 课件', accept: { 'text/html': ['.html'] } }] });
        await idb.set('fh:' + KEY, h).catch(() => { });
      }
      const w = await h.createWritable(); await w.write(html); await w.close();
      setDirty(false); toast('已保存到 ' + h.name);
    } catch (err) {
      if (err.name === 'AbortError') return;             // 用户自己取消：不兜底
      download(html, fileName());                        // 写文件失败回退为下载副本
      toast('无法写回原文件，已下载副本：' + err.message, 4000);
    }
  }

  // ---------------- 导出图片 ----------------
  const EXPORT_K = 1.5;
  let cssText = null;
  async function slideImage(i) {
    cssText = cssText || [...document.querySelectorAll('style')].map(s => s.textContent).join('\n');
    const src = slides[i], c = src.cloneNode(true);
    c.classList.add('on'); c.style.transition = 'none';
    const stagedDrawing = c.querySelector('svg[data-lesson-geometry]');
    if (stagedDrawing) {
      c.classList.add('geometry-snapshot');
      stagedDrawing.setAttribute('data-static-geometry', '1');
    }
    const sc = src.querySelectorAll('canvas'), dc = c.querySelectorAll('canvas');
    dc.forEach((cv, k) => { const im = document.createElement('img'); im.src = sc[k].toDataURL(); im.className = cv.className; im.style.cssText = cv.style.cssText + ';display:block;border-radius:12px;background:#fbfcfe;border:2px solid #e3e8ef'; cv.replaceWith(im); });
    // 课件手写的内联 <svg>（data-lesson-vector）直接序列化进 foreignObject 会导致整图解码失败，先转成独立 data 地址 <img>
    c.querySelectorAll('svg[data-lesson-vector]').forEach(sv => { const im = document.createElement('img'); im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(sv)); im.style.cssText = (sv.getAttribute('style') || '') + ';width:100%;display:block'; sv.replaceWith(im); });
    const wrap = document.createElement('div');
    wrap.className = 'exporting'; wrap.style.cssText = 'position:relative;width:1920px;height:1080px;background:#fff;overflow:hidden';
    const st = document.createElement('style'); st.textContent = cssText;
    wrap.append(st, c);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${SW}" height="${SH}"><foreignObject x="0" y="0" width="${SW}" height="${SH}">${new XMLSerializer().serializeToString(wrap)}</foreignObject></svg>`;
    const img = new Image();
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);   // file:// 下 blob 地址会污染画布，只能用 data 地址
    await img.decode();
    await new Promise(r => setTimeout(r, 60));
    return img;
  }
  async function renderSlide(i, ph) {
    const keep = stepShown[i] || 0;
    if (ph !== undefined) setStep(i, phaseSteps(i, ph));
    let img;
    try { img = await slideImage(i); } finally { if (ph !== undefined) setStep(i, keep); }
    const cv = document.createElement('canvas'); cv.width = SW * EXPORT_K; cv.height = SH * EXPORT_K;
    const cx = cv.getContext('2d'); cx.scale(EXPORT_K, EXPORT_K);
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, SW, SH); cx.drawImage(img, 0, 0, SW, SH);
    drawAll(cx, ink.pages[ph === undefined ? pid(i) : pid(i, ph)] || []);
    return new Promise(r => cv.toBlob(r, 'image/png'));
  }
  function renderBoard(i) {
    const h = Math.max(SH, boardBottom(i) + 80);
    const cv = document.createElement('canvas'); cv.width = SW * EXPORT_K; cv.height = Math.min(h * EXPORT_K, 30000);
    const cx = cv.getContext('2d'); cx.scale(EXPORT_K, EXPORT_K); cx.fillStyle = '#fff'; cx.fillRect(0, 0, SW, h);
    drawAll(cx, ink.boards[i]);
    return new Promise(r => cv.toBlob(r, 'image/png'));
  }
  async function exportImages() {
    const jobs = [], pad = n => String(n).padStart(2, '0');
    slides.forEach((s, i) => {
      const np = phaseMarks(i).length;
      for (let ph = 0; ph <= np; ph++) if ((ink.pages[pid(i, ph)] || []).length)
        jobs.push({ name: np ? `第${pad(i + 1)}页_${ph ? '解析' + (np > 1 ? ph : '') : '题目'}.png` : `第${pad(i + 1)}页.png`, make: () => renderSlide(i, ph) });
    });
    ink.boards.forEach((b, i) => { if (b.length) jobs.push({ name: `白板${i + 1}.png`, make: () => renderBoard(i) }); });
    if (!jobs.length) { toast('还没有板书'); return; }
    let folder = null;
    if (window.showDirectoryPicker) {
      try {
        const dir = await showDirectoryPicker({ id: 'hw-export', mode: 'readwrite' });
        const d = new Date(), stamp = `${d.getMonth() + 1}月${d.getDate()}日${pad(d.getHours())}${pad(d.getMinutes())}`;
        folder = await dir.getDirectoryHandle(`${fileName().replace(/\.html?$/i, '')}_板书_${stamp}`, { create: true });
      } catch (e) { if (e.name === 'AbortError') return; }
    }
    toast('正在导出…', 60000);
    try {
      for (const j of jobs) {
        const blob = await j.make();
        if (folder) { const w = await (await folder.getFileHandle(j.name, { create: true })).createWritable(); await w.write(blob); await w.close(); }
        else download(blob, j.name);
      }
      toast(`已导出 ${jobs.length} 张图片` + (folder ? ` → ${folder.name}` : ''), 4000);
    } catch (e) { toast('导出失败：' + e.message, 4000); }
  }
  window.Deck._export = { renderSlide, renderBoard, buildHTML, ink: () => ink };

  // ---------------- 启动 ----------------
  window.addEventListener('resize', layout);
  window.addEventListener('hashchange', () => { const h = parseInt(location.hash.slice(1), 10); if (h > 0) go(h - 1); });
  setTool('pen'); setPen(false); setPanel(false);
  const h = parseInt(location.hash.slice(1), 10);
  go(h > 0 ? h - 1 : 0);
  layout();
  idb.get('ink:' + KEY).then(d => {
    if (d && d.pages && d.t > (ink.t || 0)) { ink = d; if (!ink.boards || !ink.boards.length) ink.boards = [[]]; setDirty(true); redraw(); }
  }).catch(() => { });
})();
