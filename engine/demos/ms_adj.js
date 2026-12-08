// 质谱仪：m、q、q/m 三个滑条（调 m 或 q，q/m 跟着变；调 q/m 时保持 m、改 q）。
// 离子：粒子源 → 加速电场 U（qU=½mv²）→ 偏转磁场（垂直纸面向外）半圆 → 打在底片 P，x=2r，r=(1/B)√(2mU/q)∝√(m/q)。
Deck.register('ms_adj', root => {
  const FY = 250, SX = 620, R0 = 118, { sqrt, PI, min, max, cos, sin } = Math;
  const clamp = (v, a, b) => max(a, min(b, v));
  const RED = '#d42020', NAVY = '#1d3a63';
  return Kit(root, {
    cw: 760, ch: 520, live: true,
    state: () => ({ m: 1, q: 1, k: 1, lm: 1, lq: 1, lk: 1, t0: 0, sig: '' , hist: [] }),
    sliders: [
      { key: 'm', label: '质量 m', min: 1, max: 4, step: 0.1, value: 1, fmt: v => v.toFixed(1) + ' m₀' },
      { key: 'q', label: '电量 q', min: 1, max: 4, step: 0.1, value: 1, fmt: v => v.toFixed(1) + ' q₀' },
      { key: 'k', label: '比荷 q/m', min: 0.4, max: 4, step: 0.05, value: 1, fmt: v => v.toFixed(2) + ' k₀' },
    ],
    buttons: [{ label: '清除落点', click: S => { S.hist = []; } }],
    draw(ctx, S, K) {
      if (S.k !== S.lk) { S.q = clamp(S.k * S.m, 1, 4); S.m = clamp(S.q / S.k, 1, 4); S.q = S.k * S.m; }
      else if (S.m !== S.lm || S.q !== S.lq) S.k = S.q / S.m;
      S.k = clamp(S.k, 0.25, 4); S.lm = S.m; S.lq = S.q; S.lk = S.k; K.sync();
      const r = R0 / sqrt(S.k), x = 2 * r;
      const sig = S.m.toFixed(1) + ',' + S.q.toFixed(1);
      const T1 = 0.9, T2 = 1.5, HOLD = 0.9;
      if (S.sig !== sig || S.t - S.t0 > T1 + T2 + HOLD) { S.t0 = S.t; S.sig = sig; }
      const t = S.t - S.t0;
      // 偏转磁场区（浅紫底 + ·）
      ctx.fillStyle = 'rgba(107,63,160,.06)'; ctx.fillRect(20, FY, 720, 255);
      for (let px = 50; px <= 730; px += 50) for (let py = FY + 34; py <= 500; py += 46) K.out(px, py, 16, '#a39ab8');
      K.text('B（垂直纸面向外）', 650, 495, { cn: true, size: 24, col: '#6b3fa0' });
      // 底片（带刻度）
      ctx.fillStyle = '#3b4656'; ctx.fillRect(20, FY - 8, SX - 32, 8); ctx.fillRect(SX + 12, FY - 8, 128, 8);
      for (let i = 0; i <= 12; i++) { const xx = SX - i * 40; if (xx > 20) K.line([[xx, FY - 8], [xx, FY - 20]], '#8895a8', 2); }
      K.text('照相底片', 120, FY - 34, { cn: true, size: 26, col: '#3b4656' });
      // 加速电场：两块极板 + U
      const plate = (y, lab) => { ctx.fillStyle = '#5a6678'; ctx.fillRect(SX - 70, y - 5, 58, 10); ctx.fillRect(SX + 12, y - 5, 58, 10); K.text(lab, SX + 96, y, { cn: true, size: 26, it: false }); };
      plate(150, 'S₂'); plate(60, 'S₁'); K.text('S₃', SX + 96, FY - 22, { cn: true, size: 26, it: false });
      K.arrow(SX - 100, 150, SX - 100, 64, '#667', 3); K.arrow(SX - 100, 64, SX - 100, 150, '#667', 3); K.text('U', SX - 128, 106, { size: 38 });
      ctx.strokeStyle = '#222'; ctx.lineWidth = 3; ctx.fillStyle = '#eef3f9'; ctx.fillRect(SX - 45, 6, 90, 40); ctx.strokeRect(SX - 45, 6, 90, 40);
      K.text('粒子源', SX, 26, { cn: true, size: 22 });
      // 参考：m₀、q₀ 的轨迹
      K.arc(SX - R0, FY, R0, 0, PI, '#9aa6b6', 3, false, [9, 8]);
      // 历史落点
      if (!S.hist.some(h => Math.abs(h.x - x) < 2)) { S.hist.push({ x, lab: S.m.toFixed(1) + 'm₀, ' + S.q.toFixed(1) + 'q₀' }); if (S.hist.length > 5) S.hist.shift(); }
      S.hist.forEach(h => { K.circle(SX - h.x, FY - 4, 6, null, 0, 'rgba(212,32,32,.35)'); });
      // 当前轨迹与离子
      let p;
      if (t < T1) { const f = (t / T1) ** 2; p = [SX, 46 + (FY - 46) * f]; K.line([[SX, 46], p], RED, 4); }
      else {
        const th = min(1, (t - T1) / T2) * PI, pts = [];
        for (let a = 0; a <= th + 1e-6; a += 0.04) pts.push([SX - r + r * cos(a), FY + r * sin(a)]);
        K.line([[SX, 46], [SX, FY]], 'rgba(212,32,32,.5)', 3); K.line(pts, RED, 5); p = pts[pts.length - 1];
      }
      const rad = 9 + 3.2 * S.m;
      K.circle(p[0], p[1], rad, '#fff', 3, RED); K.text('+', p[0], p[1] + 1, { size: 26, it: false, col: '#fff', bold: true, halo: false });
      // 落点与 x
      K.circle(SX - x, FY - 4, 8, null, 0, RED); K.text('P', SX - x, FY - 34, { size: 34, col: RED });
      K.arrow(SX - x / 2, FY + 26, SX - x, FY + 26, RED, 3, null, { head: 14 }); K.arrow(SX - x / 2, FY + 26, SX, FY + 26, RED, 3, null, { head: 14 });
      K.text('x = 2r', SX - x / 2, FY + 52, { size: 30, it: false, col: RED });
      // 读数
      ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.strokeStyle = '#c2cbd8'; ctx.lineWidth = 2; ctx.fillRect(14, 12, 380, 150); ctx.strokeRect(14, 12, 380, 150);
      K.text('r = (1/B)·√(2mU/q) ∝ √(m/q)', 26, 40, { size: 28, it: false, align: 'left', col: NAVY, halo: false });
      K.text('m = ' + S.m.toFixed(1) + ' m₀    q = ' + S.q.toFixed(1) + ' q₀', 26, 80, { size: 28, it: false, align: 'left', halo: false });
      K.text('q/m = ' + S.k.toFixed(2) + ' k₀', 26, 116, { size: 28, it: false, align: 'left', halo: false });
      K.text('r = ' + (r / R0).toFixed(2) + ' r₀', 220, 116, { size: 30, it: false, align: 'left', col: RED, bold: true, halo: false });
      K.text('灰虚线：m₀、q₀ 的轨迹', 26, 148, { cn: true, size: 20, align: 'left', col: '#8a929c', halo: false });
    },
  });
});
