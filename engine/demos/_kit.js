// 交互演示通用骨架：画布 + 步骤按钮 + 可拖动滑条 + 附加按钮 + 说明
// 用法：Deck.register('名称', root => Kit(root, { cw, ch, view, state, reset, steps: [fn...], buttons, sliders, draw, live, drag }))
//   sliders: [{ key, label, min, max, step, value, fmt(v) -> 显示文字 }]
//   拖动滑条 / 按钮都会更新 S[key] 并重画；演示里直接改 S[key] 后调 K.sync() 让滑条跟上。
window.Kit = function (root, opt) {
  // 逻辑画布 cw×ch（绘图坐标）；view=[x,y,w,h] 为实际显示的区域（可裁掉空白）
  const CW = opt.cw || 1150, CH = opt.ch || 802, V = opt.view || [0, 0, CW, CH];
  const RW = root.clientWidth || 1786, RH = root.clientHeight || 802, compact = RW < 1300;
  const SL = opt.sliders || [];
  const SLROWS = compact ? Math.ceil(SL.length / 2) : 0;
  const intro = (root.querySelector('template.dintro') || {}).innerHTML || '';
  const tpl = [...root.querySelectorAll('template.dstep')].map(t => ({ label: t.dataset.label, note: t.innerHTML }));
  // 宽版：画布在左、按钮与说明在右；紧凑版（题目页右侧）：画布在上、滑条与按钮在下
  const BH = compact ? (132 + (SL.length ? SLROWS * 54 + 8 : 0)) : 0, AW = compact ? RW : RW - 600, AH = RH - BH;
  const sc = Math.min(AW / V[2], AH / V[3]), DW = Math.round(V[2] * sc), DH = Math.round(V[3] * sc), DX = compact ? Math.round((RW - DW) / 2) : 0;
  root.innerHTML = `<canvas style="position:absolute;left:${DX}px;top:0;width:${DW}px;height:${DH}px"></canvas>` + (compact
    ? `<div class="dctl compact" style="left:0;right:0;top:${DH + 12}px"><div class="grp kg"></div><div class="grp ks"></div><div class="grp kb"></div></div>`
    : `<div class="dctl" style="left:${DW + 36}px;top:0;right:0;bottom:0">
      <div class="grp ks" style="flex-direction:column;gap:10px"></div><div class="grp kb"></div><div class="grp kg"></div><div class="dnote"></div></div>`);
  const cv = root.querySelector('canvas'), ctx = cv.getContext('2d'), note = root.querySelector('.dnote');
  const S = Object.assign({ step: 0, t: 0 }, opt.state ? opt.state() : {});
  let k = 1, anims = [], active = false, raf = 0, last = 0, dragging = false;

  const K = {
    CW, CH, S, ctx,
    tween(prop, to, ms = 800, delay = 0, obj = S) {
      anims = anims.filter(a => !(a.obj === obj && a.prop === prop));
      anims.push({ obj, prop, to, ms, t0: performance.now() + delay, from: null }); kick();
    },
    cancelTween(prop, obj = S) { anims = anims.filter(a => a.prop !== prop || a.obj !== obj); },
    redraw: () => kick(),
    sync() { syncSliders(); },
    // ---- 绘图工具（坐标为画布 CSS 像素） ----
    line(pts, col = '#222', lw = 3, dash) {
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = ctx.lineJoin = 'round'; if (dash) ctx.setLineDash(dash);
      ctx.beginPath(); pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.stroke(); ctx.restore();
    },
    circle(x, y, r, col = '#222', lw = 3, fill, dash) {
      if (r <= 0) return;
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (col) { ctx.strokeStyle = col; ctx.lineWidth = lw; if (dash) ctx.setLineDash(dash); ctx.stroke(); }
      ctx.restore();
    },
    // 圆弧（屏幕坐标、弧度）：a0→a1，anticlock=true 表示角度递减方向
    arc(x, y, r, a0, a1, col = '#c0272d', lw = 4, anticlock = false, dash) {
      if (r <= 0) return;
      ctx.save(); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      if (dash) ctx.setLineDash(dash);
      ctx.beginPath(); ctx.arc(x, y, r, a0, a1, anticlock); ctx.stroke(); ctx.restore();
    },
    arrow(x0, y0, x1, y1, col = '#d42020', lw = 5, label, lab = {}) {
      const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy); if (l < 4) return;
      const ux = dx / l, uy = dy / l, h = Math.min(lab.head || 24, l * 0.5);
      ctx.save(); ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = lw; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1 - ux * h * 0.7, y1 - uy * h * 0.7); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x1 - ux * h - uy * h * 0.42, y1 - uy * h + ux * h * 0.42);
      ctx.lineTo(x1 - ux * h + uy * h * 0.42, y1 - uy * h - ux * h * 0.42); ctx.closePath(); ctx.fill(); ctx.restore();
      if (label) K.text(label, x1 + (lab.dx != null ? lab.dx : ux * 30), y1 + (lab.dy != null ? lab.dy : uy * 30), { col, size: lab.size || 40, it: lab.it !== false, sub: lab.sub, cn: lab.cn });
    },
    text(t, x, y, o = {}) {
      ctx.save(); ctx.fillStyle = o.col || '#1a1a1a'; ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
      const sz = o.size || 36;
      ctx.font = o.cn ? `${o.bold ? 'bold ' : ''}${sz}px SimSun, "宋体", serif` : `${o.it === false ? '' : 'italic '}${o.bold ? 'bold ' : ''}${sz}px "Times New Roman", serif`;
      if (o.halo !== false) { ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(5, sz * 0.3); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.strokeText(t, x, y); }
      ctx.fillText(t, x, y);
      if (o.sub) { const w = ctx.measureText(t).width; ctx.font = `${Math.round(sz * 0.62)}px "Times New Roman", serif`; ctx.textAlign = 'left';
        ctx.fillText(o.sub, x + (o.align === 'left' ? w : w / 2) + 1, y + sz * 0.28); }
      ctx.restore();
    },
    out(x, y, r = 20, col = '#1a1a1a', lw = 3) { K.circle(x, y, Math.max(3, r * 0.34), null, 0, col); },
    into(x, y, r = 20, col = '#1a1a1a', lw = 3) { const d = r * 0.62; K.line([[x - d, y - d], [x + d, y + d]], col, lw); K.line([[x - d, y + d], [x + d, y - d]], col, lw); },
    // 沿折线按弧长取点（用于电流流动的小点）
    along(pts, s) {
      let tot = 0; const seg = [];
      for (let i = 1; i < pts.length; i++) { const l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); seg.push(l); tot += l; }
      s = ((s % tot) + tot) % tot;
      for (let i = 0; i < seg.length; i++) { if (s <= seg[i]) { const f = s / seg[i]; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * f, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * f]; } s -= seg[i]; }
      return pts[pts.length - 1];
    },
    length(pts) { let t = 0; for (let i = 1; i < pts.length; i++) t += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return t; },
    flow(pts, speed, col = '#e07b00', gap = 46, r = 6) {
      if (!speed) return;
      const L = K.length(pts), off = (S.t * speed) % gap;
      for (let s = off; s < L; s += gap) { const p = K.along(pts, s); K.circle(p[0], p[1], r, null, 0, col); }
    },
    // 拖动手柄：白心圆点 + 外圈
    handle(x, y, r = 13, col = '#1f5fd1') { K.circle(x, y, r, '#fff', 5, col); K.circle(x, y, r + 7, col, 3, null, [4, 6]); },
  };

  // ---------------- 滑条 ----------------
  const kg = root.querySelector('.kg');
  const sliders = SL.map(o => {
    if (S[o.key] === undefined) S[o.key] = o.value;
    const row = document.createElement('label'); row.className = 'krow';
    const nm = document.createElement('span'); nm.textContent = o.label;
    const inp = document.createElement('input'); inp.type = 'range';
    inp.min = o.min; inp.max = o.max; inp.step = o.step || 1; inp.value = S[o.key];
    const val = document.createElement('b'); val.textContent = o.fmt ? o.fmt(S[o.key]) : S[o.key];
    inp.addEventListener('input', () => { S[o.key] = parseFloat(inp.value); val.textContent = o.fmt ? o.fmt(S[o.key]) : S[o.key]; kick(); });
    row.appendChild(nm); row.appendChild(inp); row.appendChild(val); kg.appendChild(row);
    return { o, inp, val };
  });
  function syncSliders() {
    sliders.forEach(s => {
      if (S[s.o.key] !== undefined && parseFloat(s.inp.value) !== S[s.o.key]) s.inp.value = S[s.o.key];
      s.val.textContent = s.o.fmt ? s.o.fmt(S[s.o.key]) : S[s.o.key];
    });
  }

  const ease = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 0; last = now;
    if (opt.live) S.t += dt;
    anims = anims.filter(a => {
      const t = (now - a.t0) / a.ms;
      if (t < 0) return true;
      if (a.from === null) a.from = a.obj[a.prop];
      a.obj[a.prop] = a.from + (a.to - a.from) * ease(Math.min(1, t));
      return t < 1;
    });
    if (anims.length) syncSliders();
    const z = k * sc; ctx.setTransform(z, 0, 0, z, -V[0] * z, -V[1] * z); ctx.clearRect(V[0], V[1], V[2], V[3]);
    opt.draw(ctx, S, K);
    if (active && (anims.length || opt.live || dragging)) raf = requestAnimationFrame(frame); else last = 0;
  }
  function kick() { if (!raf) raf = requestAnimationFrame(frame); }

  const sb = root.querySelector('.ks'), bb = root.querySelector('.kb');
  tpl.forEach((t, i) => {
    const b = document.createElement('button'); b.className = compact ? 'dbtn sm' : 'dbtn'; b.textContent = t.label;
    b.addEventListener('click', () => setStep(S.step === i + 1 ? 0 : i + 1));
    sb.appendChild(b);
  });
  function setStep(n) {
    S.step = n; anims = [];
    if (opt.reset) opt.reset(S, K);
    if (n && opt.steps && opt.steps[n - 1]) opt.steps[n - 1](S, K);
    sb.querySelectorAll('.dbtn').forEach((b, i) => b.classList.toggle('on', i + 1 === n));
    if (note) note.innerHTML = n ? tpl[n - 1].note : intro;
    syncSliders(); refreshButtons(); kick();
  }
  const extra = (opt.buttons || []).map(o => {
    const b = document.createElement('button'); b.className = 'dbtn sm'; b.textContent = o.label;
    b.addEventListener('click', () => { o.click(S, K); syncSliders(); refreshButtons(); kick(); });
    bb.appendChild(b); return [b, o];
  });
  function refreshButtons() { extra.forEach(([b, o]) => o.on && b.classList.toggle('on', !!o.on(S))); }

  let clearDrag = () => {};
  if (opt.drag) {
    const pt = e => { const r = cv.getBoundingClientRect(); return [V[0] + (e.clientX - r.left) / r.width * V[2], V[1] + (e.clientY - r.top) / r.height * V[3]]; };
    const hit = opt.drag.hit;
    let dragId = null;
    clearDrag = () => { dragId = null; dragging = false; if (hit) cv.style.cursor = ''; };
    cv.addEventListener('pointerdown', e => {
      if (dragId !== null || (e.pointerType === 'mouse' && e.button !== 0)) return;
      const p = pt(e);
      if (opt.drag.down(p[0], p[1], S, K)) {
        dragId = e.pointerId; dragging = true;
        e.preventDefault(); cv.setPointerCapture(e.pointerId);
        if (hit) cv.style.cursor = 'grabbing';
        kick();
      }
    });
    cv.addEventListener('pointermove', e => {
      if (dragId !== null) {
        if (e.pointerId !== dragId) return;
        const p = pt(e); opt.drag.move(p[0], p[1], S, K); syncSliders(); kick();
      } else if (hit) {
        const p = pt(e); cv.style.cursor = hit(p[0], p[1], S, K) ? 'grab' : '';
      }
    });
    const end = e => {
      if (dragId !== null && (e.pointerId === undefined || e.pointerId === dragId)) {
        clearDrag(); opt.drag.up && opt.drag.up(S, K); kick();
      }
    };
    cv.addEventListener('pointerup', end);
    cv.addEventListener('pointercancel', end);
    cv.addEventListener('lostpointercapture', end);
  }
  if (note) note.innerHTML = intro;
  if (opt.reset) opt.reset(S, K);
  syncSliders(); refreshButtons();
  return {
    resize(kk) { k = kk; cv.width = Math.round(DW * k); cv.height = Math.round(DH * k); kick(); },
    enter() { active = true; kick(); },
    leave() { active = false; clearDrag(); },
  };
};
