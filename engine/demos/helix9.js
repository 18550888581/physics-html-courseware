// 按钮（附加）：正视 | 侧视 | 复位 | 播放/暂停      滑条：v、α、B（只标符号，不显示数值）
// 三维演示：带电粒子在匀强磁场中的螺旋线运动（第9章 磁场 第9课时）
// 世界坐标（右手系）：X 向右，Y 垂直屏幕向里（斜向纸内），Z 向上 —— 与教材中的螺旋线示意图一致。投影为正交投影（无透视）。
// 匀强磁场 B 沿 +X；正电荷 +q 从原点出发，速度 v 在 XOY 平面内，与 +X 成 α：
//   v∥ = v cosα（沿 B，不受洛伦兹力，匀速），v⊥ = v sinα（沿 +Y，垂直 B）。
// 受力方向（左手定则核对一个点）：初始 v⊥ 沿 +Y、B 沿 +X，正电荷：磁感线（+X 方向）穿过掌心，四指指向 +Y，
//   拇指指向 −Z，即洛伦兹力沿 −Z。所以圆心在 (x, 0, −R)，螺旋线轴线为直线 y=0, z=−R，平行于 B。
// 位置：x = v cosα·t，y = R sin(ωt)，z = −R + R cos(ωt)；R = m v sinα/(qB)，ω = qB/m（取 m/q = 1，则 ω = B，R = v sinα/B）。
// 绕向：ω 的方向与 B 相反。顺着 B 看（观察者在 −X 一侧）为逆时针；迎着 B 看（观察者在 +X 一侧，“正视”）为顺时针。
// 螺距 Δx = v cosα·T = 2π v cosα / B。
// 正视（yaw=90°、pitch=0）时 B 指向观察者，用 · 表示；若从 −X 看则用 × 表示；侧视 B 用向右的箭头。
// 深度：轨迹上比轴线更远（背面）的半圈画浅色细线，近的半圈画实线。
(function () {
  const D2R = Math.PI / 180, { sin, cos, max, min, abs, PI, ceil, hypot } = Math;
  const BLUE = '#1f5fd1', GREEN = '#138a4a', ORANGE = '#e07b00', PURPLE = '#6b3fa0', INK = '#1a1a1a';
  const XLEN = 7.2, MAXTURNS = 16;
  const VIEW = { home: [55, 24], front: [90, 0], side: [0, 0] };

  Deck.register('helix9', root => {
    let S, K, ctx;
    const CX = 540, CY = 470, SC = 128, X0 = XLEN / 2 - 0.2, Z0 = 0.35;
    const P = (X, Y, Z) => {
      X -= X0; Z += Z0;
      const a = S.yaw * D2R, b = S.pitch * D2R;
      const x1 = X * cos(a) + Y * sin(a), y1 = -X * sin(a) + Y * cos(a);
      return [CX + SC * x1, CY - SC * (Z * cos(b) + y1 * sin(b)), y1 * cos(b) - Z * sin(b)];
    };
    const para = () => {
      const al = S.al * D2R, vp = S.v * cos(al), vt = S.v * sin(al), w = S.B, R = vt / w;
      return { vp, vt, w, R, pitch: 2 * PI * vp / w, tEnd: min(XLEN / vp, MAXTURNS * 2 * PI / w) };
    };
    const pos = (q, t) => [q.vp * t, q.R * sin(q.w * t), -q.R + q.R * cos(q.w * t)];
    const seg = (a, b, col, lw, dash) => K.line([P(...a), P(...b)], col, lw, dash);
    const arr = (a, b, col, lw, label, lo) => {
      const p = P(...a), q = P(...b);
      K.arrow(p[0], p[1], q[0], q[1], col, lw, label, Object.assign({ size: 38, head: 20 }, lo || {}));
    };
    const tag = (t, at, col, dx = 0, dy = 0, size = 36, o) => { const q = P(...at); K.text(t, q[0] + dx, q[1] + dy, Object.assign({ size, col }, o || {})); };
    // 按深度分段画线：背面浅细，正面实线
    const trace = (q, t1, N, front, back) => {
      let run = [], isBack = null;
      const flush = () => { if (run.length > 1) K.line(run, isBack ? back[0] : front[0], isBack ? back[1] : front[1]); };
      for (let i = 0; i <= N; i++) {
        const t = t1 * i / N, p = pos(q, t), s = P(...p), ax = P(p[0], 0, -q.R);
        const bk = s[2] > ax[2] + 1e-6;
        if (isBack !== null && bk !== isBack) { flush(); run = [run[run.length - 1]]; }
        isBack = bk; run.push([s[0], s[1]]);
      }
      flush();
    };
    const goView = (name, k) => {
      const v = VIEW[name], y0 = S.yaw, dy = ((v[0] - y0 + 540) % 360) - 180;
      k.tween('yaw', y0 + dy, 700); k.tween('pitch', v[1], 700);
    };

    const api = Kit(root, {
      cw: 1150, ch: 802, live: true,
      state: () => ({ yaw: VIEW.home[0], pitch: VIEW.home[1], v: 1, al: 65, B: 1, f: 0, play: true, hold: 0, drag: null }),
      sliders: [
        { key: 'v', label: 'v', min: 0.6, max: 1.4, step: 0.02, value: 1, fmt: () => '' },
        { key: 'al', label: 'α', min: 15, max: 80, step: 1, value: 65, fmt: () => '' },
        { key: 'B', label: 'B', min: 0.7, max: 1.6, step: 0.02, value: 1, fmt: () => '' },
      ],
      buttons: [
        { label: '正视', click: (s, k) => goView('front', k) },
        { label: '侧视', click: (s, k) => goView('side', k) },
        { label: '复位', click: (s, k) => { goView('home', k); s.f = 0; s.hold = 0; } },
        { label: '播放 / 暂停', click: s => { s.play = !s.play; }, on: s => s.play },
      ],
      drag: {
        hit: () => true,
        down: (x, y, s, k) => { k.cancelTween('yaw'); k.cancelTween('pitch'); s.drag = [x, y, s.yaw, s.pitch]; return true; },
        move: (x, y, s) => {
          if (!s.drag) return;
          const [sx, sy, yaw, pitch] = s.drag;
          s.yaw = yaw - (x - sx) * 0.3;               // 近侧（Y 为负）随鼠标同向移动
          s.pitch = max(-89, min(89, pitch + (y - sy) * 0.25));
        },
        up: s => { s.drag = null; },
      },
      draw(c2, s, k) {
        ctx = c2; S = s; K = k;
        const q = para();
        const dt = max(0, min(0.05, S.t - (S._lt || S.t))); S._lt = S.t;
        if (S.play) {
          if (S.f >= 1) { S.hold += dt; if (S.hold > 1.2) { S.f = 0; S.hold = 0; } }
          else S.f = min(1, S.f + dt / 9);
        }
        const tau = S.f * q.tEnd;
        const a = S.yaw * D2R, b = S.pitch * D2R;
        const bLen = hypot(cos(a), sin(a) * sin(b));          // B 在屏幕上的投影长度
        const endOn = bLen < 0.12, bToward = -sin(a) * cos(b) < 0;  // 深度<0 表示朝向观察者

        // 初始竖直平面 zOy（x=0）浅色阴影；螺旋线外的浅色圆柱（轴线 y=0,z=-R，半径 R）
        const fillPoly = (pts, col) => { ctx.save(); ctx.fillStyle = col; ctx.beginPath(); pts.forEach((u, i) => i ? ctx.lineTo(u[0], u[1]) : ctx.moveTo(u[0], u[1])); ctx.closePath(); ctx.fill(); ctx.restore(); };
        fillPoly([P(0, -2, -2.6), P(0, 2.6, -2.6), P(0, 2.6, 1.9), P(0, -2, 1.9)], 'rgba(31,95,209,.09)');
        {
          const L = min(XLEN, q.vp * q.tEnd), ring = x => Array.from({ length: 72 }, (_, i) => { const t = 2 * PI * i / 72; return P(x, q.R * sin(t), -q.R + q.R * cos(t)); });
          const pts = ring(0).concat(ring(L)).map(u => [u[0], u[1]]).sort((m, n) => m[0] - n[0] || m[1] - n[1]);
          const cr = (o, m, n) => (m[0] - o[0]) * (n[1] - o[1]) - (m[1] - o[1]) * (n[0] - o[0]);
          const lo = [], up = [];
          pts.forEach(u => { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], u) <= 0) lo.pop(); lo.push(u); });
          pts.slice().reverse().forEach(u => { while (up.length > 1 && cr(up[up.length - 2], up[up.length - 1], u) <= 0) up.pop(); up.push(u); });
          fillPoly(lo.slice(0, -1).concat(up.slice(0, -1)), 'rgba(224,123,0,.10)');
          K.line(ring(0).map(u => [u[0], u[1]]).concat([ring(0)[0].slice(0, 2)]), 'rgba(224,123,0,.35)', 2);
          K.line(ring(L).map(u => [u[0], u[1]]).concat([ring(L)[0].slice(0, 2)]), 'rgba(224,123,0,.35)', 2);
        }
        // 坐标轴
        if (!endOn) { seg([-0.7, 0, 0], [XLEN + 0.5, 0, 0], '#8895a8', 2.5); tag('x', [XLEN + 0.62, 0, 0], INK, 14, 4, 34); }
        seg([0, 0, 0], [0, 2.6, 0], '#8895a8', 2.5); seg([0, 0, 0], [0, 0, 1.9], '#8895a8', 2.5);
        tag('y', [0, 2.8, 0], INK, 14, 0, 34); tag('z', [0, 0, 2.05], INK, 12, 0, 34);
        tag('O', [0, 0, 0], INK, -22, 22, 34);
        // 初速度 v 与 +x 的夹角 α、与 +y 的夹角 β（标在初始位置 O，XOY 平面内）
        if (!endOn && abs(sin(b)) > 0.25) {
          const al = S.al * D2R, ar = (r, t0, t1) => K.line(Array.from({ length: 25 }, (_, i) => { const t = t0 + (t1 - t0) * i / 24, u = P(r * cos(t), r * sin(t), 0); return [u[0], u[1]]; }), INK, 2.5);
          arr([0, 0, 0], [1.9 * cos(al), 1.9 * sin(al), 0], 'rgba(224,123,0,.85)', 3.5, null);
          ar(1.15, 0, al); ar(1.5, al, PI / 2);
          const la = P(1.5 * cos(al / 2), 1.5 * sin(al / 2), 0), lb = P(1.95 * cos((al + PI / 2) / 2), 1.95 * sin((al + PI / 2) / 2), 0);
          K.text('α', la[0] + 4, la[1] + 4, { size: 38, col: INK }); K.text('β', lb[0] + 6, lb[1] - 6, { size: 38, col: INK });
        }
        // 轴线（平行于 B）
        if (!endOn) seg([-0.3, 0, -q.R], [XLEN + 0.2, 0, -q.R], '#6c7a8c', 2.2, [9, 8]);
        // B：侧视/斜视为一组平行箭头；正视为 ·（朝向观察者）或 ×（背离观察者）
        if (endOn) {
          for (let yy = -2.4; yy <= 2.41; yy += 1.2) for (let zz = -3.0; zz <= 1.51; zz += 1.1) {
            const p = P(1, yy, zz);
            if (bToward) K.circle(p[0], p[1], 5, null, 0, PURPLE); else K.into(p[0], p[1], 16, PURPLE, 2.5);
          }
          tag('B', [1, 2.7, 1.5], BLUE, 0, 0, 40);
        } else {
          [[-1.2, 1.3], [0, 1.3], [1.2, 1.3]].forEach(([y, z], i) =>
            arr([0.2, y, z], [XLEN * 0.4, y, z], 'rgba(107,63,160,.6)', 3.2, i === 0 ? 'B' : null, { size: 40, dx: 4, dy: -28, head: 17 }));
        }
        // 轨迹：全程（浅）与已走过（深）
        const N = max(60, ceil(q.tEnd * q.w / (2 * PI) * 36));
        trace(q, q.tEnd, N, ['rgba(224,123,0,.30)', 3], ['rgba(224,123,0,.10)', 2]);
        const Nd = max(2, ceil(N * S.f));
        if (S.f > 0) trace(q, tau, Nd, [ORANGE, 5.5], ['rgba(224,123,0,.40)', 3]);
        const cur = P(...pos(q, tau));

        // 螺距 Δx（端视无意义，隐藏）与直径 D
        if (!endOn) {
          const zb = -2 * q.R - 0.5;
          seg([0, 0, zb], [q.pitch, 0, zb], BLUE, 3);
          seg([0, 0, zb - 0.12], [0, 0, zb + 0.12], BLUE, 3); seg([q.pitch, 0, zb - 0.12], [q.pitch, 0, zb + 0.12], BLUE, 3);
          seg([0, 0, 0], [0, 0, zb], 'rgba(31,95,209,.35)', 1.8, [6, 6]); seg([q.pitch, 0, -0.02], [q.pitch, 0, zb], 'rgba(31,95,209,.35)', 1.8, [6, 6]);
          tag('Δx', [q.pitch / 2, 0, zb], BLUE, 0, 28, 38);
        }
        const xd = endOn ? 0 : min(q.pitch * 0.5, XLEN - 0.4);
        arr([xd, 0, -0.02], [xd, 0, -2 * q.R + 0.02], GREEN, 3.5, null); arr([xd, 0, -2 * q.R + 0.02], [xd, 0, -0.02], GREEN, 3.5, null);
        tag('D', [xd, 0, -q.R], GREEN, 26, 0, 40);

        // 粒子、v 及两分量；标签互相推开
        const p = pos(q, tau), sf = 0.62;
        const vv = [q.vp, q.vt * cos(q.w * tau), -q.vt * sin(q.w * tau)];
        const vecs = [
          { u: [q.vp, 0, 0], col: GREEN, lw: 4, t: 'v', sub: '∥' },
          { u: [0, vv[1], vv[2]], col: PURPLE, lw: 4, t: 'v', sub: '⊥' },
          { u: vv, col: ORANGE, lw: 5.5, t: 'v', sub: '' },
        ];
        const labs = [];
        vecs.forEach((o, i) => {
          if (endOn && i === 0) return;
          const tip = P(p[0] + o.u[0] * sf, p[1] + o.u[1] * sf, p[2] + o.u[2] * sf);
          if (hypot(tip[0] - cur[0], tip[1] - cur[1]) > 6) K.arrow(cur[0], cur[1], tip[0], tip[1], o.col, o.lw, null, { head: 20 });
          let dx = tip[0] - cur[0], dy = tip[1] - cur[1]; const l = hypot(dx, dy) || 1;
          labs.push({ o, x: tip[0] + dx / l * 34, y: tip[1] + dy / l * 26 - 6 });
        });
        for (let it = 0; it < 30; it++) for (let i = 0; i < labs.length; i++) for (let j = i + 1; j < labs.length; j++) {
          const dx = labs[j].x - labs[i].x, dy = labs[j].y - labs[i].y, d = hypot(dx, dy);
          if (d < 52) { const m = (52 - d) / 2, ux = d ? dx / d : 0, uy = d ? dy / d : 1; labs[i].x -= ux * m; labs[i].y -= uy * m; labs[j].x += ux * m; labs[j].y += uy * m; }
        }
        if (endOn) { const dX = P(xd, 0, 0)[0]; labs.forEach(l => { if (abs(l.x - dX) < 78) l.x = dX + (l.x >= dX ? 78 : -78); }); }
        labs.forEach(l => K.text(l.o.t, l.x, l.y, { size: 38, col: l.o.col, sub: l.o.sub || undefined }));
        K.circle(cur[0], cur[1], 15, ORANGE, 3, '#fff');
        K.line([[cur[0] - 8, cur[1]], [cur[0] + 8, cur[1]]], ORANGE, 3); K.line([[cur[0], cur[1] - 8], [cur[0], cur[1] + 8]], ORANGE, 3);
      },
    });
    root.querySelectorAll('.krow > span').forEach(sp => { sp.style.fontStyle = 'italic'; sp.style.fontFamily = '"Times New Roman", serif'; sp.style.fontSize = '40px'; });
    return api;
  });
})();
