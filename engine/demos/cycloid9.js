// 按钮：① 合运动 | ② 配速 | ③ 分运动      滑条：v₀、θ、g；附加按钮：播放/暂停、重置
// 二维演示：正电荷在垂直纸面向里的匀强磁场 B（× 布满整个区域）和重力 g 中运动 —— 配速法 / 摆线（第9章 磁场 第9课时）
// 坐标：数学坐标 x 向右、y 向上（画布 y 向下，换算 Y = Y0 − S·y）；取 q/m = 1、B 固定，则 ω = qB/m = 1（逆时针），v₁ = g/ω = g。
// 方向依据（左手定则）：正电荷向右运动，B 向里，磁感线穿过掌心、四指向右，拇指向上 → 洛伦兹力向上，
//   所以要平衡竖直向下的重力，配力速度 v₁ 向右：qv₁B = mg，v₁ = mg/(qB)。
// 配速：初速度 v₀（矢量） = v₁ + v₂，v₂ = v₀ − v₁（矢量）；v₂ 的洛伦兹力提供向心力，做匀速圆周运动，半径 R = m|v₂|/(qB)，周期 T = 2πm/(qB)。
//   圆心在“速度左侧”：正电荷在 B 向里时绕行方向为逆时针（ω 与 B 同向反号的右手关系：F 恒指向速度左侧）。
//   v₀ = 0 时 v₂ = −v₁（向左），初始受力向下（重力）：圆心在释放点正下方，R = g。
// 力的方向可调：重力（竖直向下）或电场力（方向角 φ 可调，φ 从 +x 逆时针量起；取 q/m = 1、B = 1）。
//   配力速度（洛伦兹力与外力 F 平衡）：F_L = qB(−v_y, v_x)（B 向里、正电荷）= −F，故 v₁ = (−F_y, F_x)/B。重力 F=(0,−g) 时 v₁=(g,0)，与上面一致。
// 合位置 = 起点 + v₁t（向右匀速）+ 圆周分运动位移；g = 0 时 v₁ = 0，退化为以 v₀ 做匀速圆周运动。
// 最低点：v₁、v₂ 同向，速度最大 v₁ + |v₂|（v₀ = 0 时为 2v₁）；圆周上端点 ↔ 摆线尖点（速度为 0）。
(function () {
  const { sin, cos, max, min, abs, PI, hypot, atan2 } = Math;
  const RED = '#d42020', BLUE = '#1f5fd1', GREEN = '#138a4a', ORANGE = '#e07b00', INK = '#1a1a1a', GRAY = '#8895a8';
  const ASC = 110, CW = 1150, CH = 802, TCAP = 3 * 2 * PI;

  Deck.register('cycloid9', root => {
    let S, K, ctx, SC = 130, X0 = 210, Y0 = 150;
    const X = x => X0 + SC * x, Y = y => Y0 - SC * y;
    const para = () => {
      const th = S.th * PI / 180, v0x = S.v0 * cos(th), v0y = S.v0 * sin(th);
      const ph = (S.mode ? S.fd : -90) * PI / 180, fx = S.g * cos(ph), fy = S.g * sin(ph);
      const v1x = -fy, v1y = fx, v1 = S.g;
      const v2x = v0x - v1x, v2y = v0y - v1y, R = hypot(v2x, v2y);
      return { v0x, v0y, v1, v1x, v1y, fx, fy, ph, v2x, v2y, R, cx: -v2y, cy: v2x, T: v1 > 0.02 ? 4 * PI : 2 * PI };
    };
    // 自适应布局：按轨迹包围盒缩放并居中，轨迹始终在画布内
    const layout = q => {
      let x0 = 0, x1 = 0, y0 = 0, y1 = 0;
      for (let t = 0; t <= q.T; t += 0.05) { const p = posAt(q, t); x0 = min(x0, p[0]); x1 = max(x1, p[0]); y0 = min(y0, p[1]); y1 = max(y1, p[1]); }
      [[q.v0x, q.v0y], [q.v1x, q.v1y], [q.v2x, q.v2y]].forEach(([a, c]) => { x0 = min(x0, 1.2 * a); x1 = max(x1, 1.2 * a); y0 = min(y0, 1.2 * c); y1 = max(y1, 1.2 * c); });
      x0 -= 0.3; x1 += 0.3; y0 -= 0.3; y1 += 0.3;
      const w = max(x1 - x0, 1e-6), h = max(y1 - y0, 1e-6);
      SC = max(30, min(130, 0.84 * CW / w, 0.8 * CH / h));
      X0 = CW / 2 - SC * (x0 + x1) / 2;
      Y0 = CH / 2 + SC * (y0 + y1) / 2;
    };
    const circ = (q, t) => [q.v2x * sin(t) + q.v2y * (cos(t) - 1), q.v2x * (1 - cos(t)) + q.v2y * sin(t)];
    const posAt = (q, t) => { const c = circ(q, t); return [q.v1x * t + c[0], q.v1y * t + c[1]]; };
    const tEndOf = q => q.T;
    const arrow = (x, y, dx, dy, col, lw, label, lo) =>
      K.arrow(X(x), Y(y), X(x) + ASC * dx, Y(y) - ASC * dy, col, lw, label, Object.assign({ size: 40, head: 22 }, lo || {}));
    const ball = (x, y) => {
      K.circle(X(x), Y(y), 17, INK, 3, '#fff');
      K.line([[X(x) - 9, Y(y)], [X(x) + 9, Y(y)]], INK, 3); K.line([[X(x), Y(y) - 9], [X(x), Y(y) + 9]], INK, 3);
    };

    const api = Kit(root, {
      cw: CW, ch: CH, live: true,
      state: () => ({ v0: 0, th: 0, g: 1, fd: -90, mode: 0, tt: 0, play: true, hold: 0 }),
      sliders: [
        { key: 'v0', label: 'v₀', min: 0, max: 1, step: 0.02, value: 0, fmt: () => '' },
        { key: 'th', label: 'θ', min: -180, max: 180, step: 1, value: 0, fmt: () => '' },
        { key: 'g', label: 'g', min: 0, max: 1.2, step: 0.02, value: 1, fmt: () => '' },
        { key: 'fd', label: 'φ', min: -180, max: 180, step: 1, value: -90, fmt: () => '' },
      ],
      reset: S => { S.tt = 0; S.hold = 0; },
      steps: [(S, K) => { S.play = true; }, (S, K) => { S.play = true; }, (S, K) => { S.play = true; }],
      buttons: [
        { label: '播放 / 暂停', click: s => { s.play = !s.play; }, on: s => s.play },
        { label: '重置', click: s => { s.tt = 0; s.hold = 0; } },
        { label: '重力 / 电场力', click: s => { s.mode = 1 - s.mode; s.tt = 0; s.hold = 0; }, on: s => s.mode === 1 },
      ],
      draw(c2, s, k) {
        ctx = c2; S = s; K = k;
        const q = para(); layout(q); const tEnd = tEndOf(q), dt = max(0, min(0.05, S.t - (S._lt || S.t))); S._lt = S.t;
        if (S.step !== 0 && S.play) {
          if (S.tt >= tEnd) { S.hold += dt; if (S.hold > 1.4) { S.tt = 0; S.hold = 0; } }
          else S.tt = min(tEnd, S.tt + dt * 1.15);
        }
        S.tt = min(S.tt, tEnd);

        // 磁场：× 布满整个区域
        for (let x = 40; x < CW; x += 70) for (let y = 40; y < CH; y += 70) K.into(x, y, 17, '#aebccb', 2.4);
        K.text('B', CW - 50, 46, { size: 46, col: BLUE });
        if (S.g > 0.04) {
          const ux = cos(q.ph), uy = sin(q.ph), cx = 100, cy = 150, L = 48;
          K.arrow(cx - ux * L, cy + uy * L, cx + ux * L, cy - uy * L, S.mode ? RED : INK, 5, S.mode ? 'qE' : 'g', { size: 42, dx: 26 * ux + 4, dy: -26 * uy + 8, head: 22 });
        }
        const gl = root.querySelectorAll('.krow > span')[2]; if (gl && gl.dataset.m !== String(S.mode)) { gl.dataset.m = String(S.mode); gl.textContent = S.mode ? 'E' : 'g'; }

        const step = S.step || 0;
        if (S.v0 > 0.02) {
          K.line([[X(0), Y(0)], [X(0) + ASC * 1.2, Y(0)]], 'rgba(26,26,26,.45)', 2, [8, 7]);
          const th = S.th * PI / 180, n = 24, r = ASC * 0.55, ar = [];
          for (let i = 0; i <= n; i++) { const u = th * i / n; ar.push([X(0) + r * cos(u), Y(0) - r * sin(u)]); }
          if (abs(S.th) > 3) { K.line(ar, INK, 2.5); K.text('θ', X(0) + (r + 26) * cos(th / 2), Y(0) - (r + 26) * sin(th / 2) + 12, { size: 36, col: INK }); }
          arrow(0, 0, q.v0x, q.v0y, BLUE, 5, 'v', { sub: '0', dx: 18, dy: -22 });
        }
        const lo = (x, y) => { const l = hypot(x, y) || 1; return { dx: 22 * x / l, dy: -26 * y / l + 12 }; };
        if (step === 0) {
          ball(0, 0);
          return;
        }
        if (step === 2) {
          const path = []; for (let t = 0; t <= tEnd; t += 0.05) { const p = posAt(q, t); path.push([X(p[0]), Y(p[1])]); }
          K.line(path, 'rgba(212,32,32,.22)', 4);
          const O = [X(0), Y(0)], A = [O[0] + ASC * q.v1x, O[1] - ASC * q.v1y], Bp = [O[0] + ASC * q.v2x, O[1] - ASC * q.v2y], C = [A[0] + Bp[0] - O[0], A[1] + Bp[1] - O[1]];
          if (S.v0 > 0.02) { K.line([A, C], 'rgba(26,26,26,.5)', 2.5, [9, 8]); K.line([Bp, C], 'rgba(26,26,26,.5)', 2.5, [9, 8]); }
          if (q.v1 > 0.02) arrow(0, 0, q.v1x, q.v1y, ORANGE, 5.5, 'v', Object.assign({ sub: '1' }, lo(q.v1x, q.v1y)));
          if (q.R > 0.02) arrow(0, 0, q.v2x, q.v2y, GREEN, 5.5, 'v', Object.assign({ sub: '2' }, lo(q.v2x, q.v2y)));
        }
        const t = S.tt, p = posAt(q, t);
        if (step === 3) {
          const cx0 = q.cx, cy0 = q.cy, cxt = cx0 + q.v1x * t, cyt = cy0 + q.v1y * t;
          if (q.v1 > 0.02) {
            K.line([[X(cx0), Y(cy0)], [X(cx0 + q.v1x * q.T), Y(cy0 + q.v1y * q.T)]], 'rgba(31,95,209,.55)', 3, [10, 9]);
            K.circle(X(cx0), Y(cy0), SC * q.R, 'rgba(31,95,209,.25)', 3, null, [8, 8]);
          }
          K.circle(X(cxt), Y(cyt), SC * q.R, BLUE, 4, 'rgba(31,95,209,.06)');
          K.circle(X(cxt), Y(cyt), 6, null, 0, BLUE);
          K.line([[X(cxt), Y(cyt)], [X(p[0]), Y(p[1])]], 'rgba(31,95,209,.55)', 2.4);
          if (q.v1 > 0.02) K.arrow(X(cxt), Y(cyt), X(cxt) + ASC * q.v1x * 0.6, Y(cyt) - ASC * q.v1y * 0.6, ORANGE, 4.5, 'v', Object.assign({ sub: '1', size: 36 }, lo(q.v1x, q.v1y)));
        }
        const trail = []; for (let u = 0; u <= t; u += 0.04) { const pp = posAt(q, u); trail.push([X(pp[0]), Y(pp[1])]); }
        trail.push([X(p[0]), Y(p[1])]);
        if (trail.length > 1) K.line(trail, RED, 5);
        ball(p[0], p[1]);
      },
    });
    root.querySelectorAll('.krow > span').forEach(sp => { sp.style.fontStyle = 'italic'; sp.style.fontFamily = '"Times New Roman", serif'; sp.style.fontSize = '40px'; });
    return api;
  });
})();
