// 回旋加速器（俯视）：狭缝中的电场每 T/2 反向（橙色箭头不停翻转）；粒子每半圈用时都是 T/2，半径 r_k ∝ √k 越转越大。
Deck.register('cy_alt', root => {
  const CX = 330, CY = 262, RB = 205, G = 11, R1 = 29, HALF = 0.9, NSEG = 12, { sin, cos, PI, sqrt, floor, min, max } = Math;
  const pt = (x, y) => [CX + x, CY - y];
  const segs = [];
  { let y = 0, side = 1; for (let k = 1; k <= NSEG; k++) { const r = R1 * sqrt(k); segs.push({ side, y0: y, r, k }); y = side > 0 ? y + 2 * r : y - 2 * r; side = -side; } }
  const posOf = (s, f) => s.side > 0
    ? [G + s.r * cos(-PI / 2 + f * PI), s.y0 + s.r + s.r * sin(-PI / 2 + f * PI)]
    : [-G + s.r * cos(PI / 2 + f * PI), s.y0 - s.r + s.r * sin(PI / 2 + f * PI)];
  return Kit(root, {
    cw: 760, ch: 520, live: true,
    state: () => ({ t0: 0, pause: 0 }),
    buttons: [{ label: '重新开始', click: S => { S.t0 = S.t; } }],
    draw(ctx, S, K) {
      const tt = (S.t - S.t0) / HALF;
      if (tt > NSEG + 1.5) S.t0 = S.t;
      const n = min(NSEG - 1, floor(tt)), ph = tt >= NSEG ? 1 : tt - floor(tt), sg = segs[n];
      // D 形盒（金属色）
      const h = sqrt(RB * RB - G * G);
      for (const sd of [1, -1]) {
        ctx.beginPath();
        const a0 = Math.asin(G / RB);
        for (let i = 0; i <= 60; i++) { const a = -(PI / 2 - a0) + i / 60 * (PI - 2 * a0), q = pt(sd * RB * cos(a), RB * sin(a)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        ctx.closePath();
        const gr = ctx.createLinearGradient(CX, CY - RB, CX, CY + RB); gr.addColorStop(0, '#eef2f7'); gr.addColorStop(1, '#d5dde8');
        ctx.fillStyle = gr; ctx.fill(); ctx.strokeStyle = '#2b3a50'; ctx.lineWidth = 5; ctx.stroke();
      }
      K.text('D₁', CX - 140, CY - 140, { size: 42, col: '#2b3a50' }); K.text('D₂', CX + 140, CY - 140, { size: 42, col: '#2b3a50' });
      for (let x = -170; x <= 170; x += 50) for (let y = -170; y <= 170; y += 50) if (Math.abs(x) > 34 && x * x + y * y < (RB - 26) ** 2) K.into(CX + x, CY - y, 13, '#b9c3d1', 2.5);
      // 交变电源与导线
      const sx = CX, sy = CY + RB + 34;
      K.line([pt(-G - 30, -h + 20), [CX - G - 30, sy], [sx - 26, sy]], '#2b3a50', 3); K.line([pt(G + 30, -h + 20), [CX + G + 30, sy], [sx + 26, sy]], '#2b3a50', 3);
      K.circle(sx, sy, 24, '#2b3a50', 3, '#fff'); K.text('~', sx, sy - 2, { size: 40, it: false, halo: false });
      // 狭缝电场：方向每 T/2 反向
      const dir = sg.side > 0 ? -1 : 1;                          // 在 D₂ 转完要向左过缝 → 缝中电场向左
      const ahead = ph > 0.7;                                     // 粒子快到缝时加亮
      ctx.fillStyle = ahead ? 'rgba(224,123,0,.22)' : 'rgba(224,123,0,.08)'; ctx.fillRect(CX - G, CY - h, 2 * G, 2 * h);
      for (let y = -180; y <= 180; y += 30) { const a = pt(-dir * 9, y), b = pt(dir * 9, y); K.arrow(a[0], a[1], b[0], b[1], '#e07b00', 3, null, { head: 10 }); }
      ctx.fillStyle = '#fff3e0'; ctx.fillRect(CX + RB + 22, 30, 150, 96); ctx.strokeStyle = '#e07b00'; ctx.lineWidth = 2; ctx.strokeRect(CX + RB + 22, 30, 150, 96);
      K.text('缝中电场', CX + RB + 97, 52, { cn: true, size: 24, col: '#e07b00', halo: false });
      K.arrow(CX + RB + 97 - dir * 42, 92, CX + RB + 97 + dir * 42, 92, '#e07b00', 6, null, { head: 22 });
      K.text('每 T/2 反向一次', CX + RB + 97, 146, { cn: true, size: 22, col: '#e07b00', halo: false });
      // 轨迹
      for (let i = 0; i <= n; i++) {
        const s = segs[i], f1 = i < n ? 1 : ph, pts = [];
        for (let f = 0; f <= f1 + 1e-6; f += 0.025) pts.push(pt(...posOf(s, f)));
        if (i > 0) K.line([pt(...posOf(segs[i - 1], 1)), pt(...posOf(s, 0))], '#e07b00', 5);
        ctx.globalAlpha = 0.45 + 0.55 * (i + 1) / (n + 1); K.line(pts, '#d42020', 4); ctx.globalAlpha = 1;
      }
      K.line([pt(0, 0), pt(G, 0)], '#e07b00', 5);
      const p = pt(...posOf(sg, ph));
      K.circle(p[0], p[1], 13, '#fff', 3, '#d42020'); K.text('+', p[0], p[1] + 1, { size: 24, it: false, col: '#fff', bold: true, halo: false });
      K.circle(CX, CY, 5, null, 0, '#222');
      // 读数
      const vx = CX + RB + 22;
      K.text('第 ' + (n + 1) + ' 次加速后', vx, 200, { cn: true, size: 26, align: 'left', col: '#1d3a63', halo: false });
      K.text('Ek = ' + (n + 1) + ' qU', vx, 240, { size: 30, align: 'left', it: false, halo: false });
      K.text('r = √' + (n + 1) + ' r₁', vx, 280, { size: 30, align: 'left', it: false, col: '#d42020', halo: false });
      K.text('每半圈用时', vx, 330, { cn: true, size: 24, align: 'left', col: '#555', halo: false });
      K.text('T/2 = πm/(qB)', vx, 366, { size: 28, align: 'left', it: false, col: '#555', halo: false });
      K.text('与 v、r 无关', vx, 402, { cn: true, size: 24, align: 'left', col: '#555', halo: false });
    },
  });
});
