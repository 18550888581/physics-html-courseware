// 三维演示：磁流体发电机 mhd3d / 电磁流量计 flow3d / 霍尔元件 hall3d
// 世界坐标：X 向右（流动/电流所在轴），Y 垂直屏幕向里，Z 向上。可拖动旋转。
// 载流子按真实受力运动：F = c(v×B + E)，E 由两侧积累的电荷产生；积累到 E 与 v×B 平衡时不再偏转。
(function () {
  const D2R = Math.PI / 180, { sin, cos, max, min, abs, sqrt, PI, round } = Math;
  const RED = '#d42020', BLUE = '#1f5fd1', GREEN = '#138a4a', INK = '#1a1a1a', ORANGE = '#e07b00';
  const crs = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const rnd = (a, b) => a + Math.random() * (b - a);

  function make(kind) {
    return root => {
      const L = 1.75, H = kind === 'hall' ? 0.48 : 0.62, W = kind === 'hall' ? 0.8 : 0.85, R = 0.66;
      const half = kind === 'flow' ? R : H;
      let S, K, ctx;
      // e：偏转（电极）方向；B：磁场方向；vx：载流子沿 x 的方向
      const cfg = () => {
        if (kind === 'mhd') return { e: [0, 0, 1], B: [0, 1, 0], vx: 1, carriers: [1, -1] };
        if (kind === 'hall') return { e: [0, 0, 1], B: [0, 1, 0], vx: S.pos ? 1 : -1, carriers: [S.pos ? 1 : -1] };
        return S.bz ? { e: [0, 1, 0], B: [0, 0, 1], vx: -1, carriers: [1, -1] } : { e: [0, 0, 1], B: [0, 1, 0], vx: -1, carriers: [1, -1] };
      };
      // ---------- 投影 ----------
      const CX = 380, CY = 290, SC = 132;
      const P = (X, Y, Z) => {
        const a = S.yaw * D2R, b = S.pitch * D2R;
        const x1 = X * cos(a) + Y * sin(a), y1 = -X * sin(a) + Y * cos(a);
        const up = Z * cos(b) + y1 * sin(b), dep = y1 * cos(b) - Z * sin(b), f = 12 / (12 + dep);
        return [CX + SC * x1 * f, CY - SC * up * f, dep];
      };
      const poly = (pts, fill, stroke, lw = 2) => {
        ctx.beginPath(); pts.forEach((p, i) => { const q = P(...p); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }); ctx.closePath();
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.lineJoin = 'round'; ctx.stroke(); }
      };
      const box = (x0, x1, y0, y1, z0, z1, fill, stroke, lw) => {
        const F = [[[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]],
          [[x0, y0, z0], [x1, y0, z0], [x1, y1, z0], [x0, y1, z0]], [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]],
          [[x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1]], [[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]]];
        F.map(f => [f, f.reduce((s, p) => s + P(...p)[2], 0)]).sort((a, b) => b[1] - a[1]).forEach(([f]) => poly(f, fill, stroke, lw));
      };
      const arr = (a, b, col, lw, label, lo) => { const p = P(...a), q = P(...b); K.arrow(p[0], p[1], q[0], q[1], col, lw, label, Object.assign({ size: 32, head: 18 }, lo || {})); };
      const tag = (t, at, col, dx = 0, dy = 0, size = 30) => { const q = P(...at); K.text(t, q[0] + dx, q[1] + dy, { cn: true, size, col, bold: true, it: false }); };
      const ring = (x, col, lw, fill) => {
        ctx.beginPath();
        for (let i = 0; i <= 48; i++) { const t = i / 48 * 2 * PI, q = P(x, R * cos(t), R * sin(t)); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
        if (fill) { ctx.fillStyle = fill; ctx.fill(); }
        ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke();
      };

      // ---------- 载流子 ----------
      const N = 40;
      const spawn = (c, any) => {
        const C = cfg();
        const x = any ? rnd(-L, L) : -C.vx * (L + 0.05);
        let u = rnd(-0.85, 0.85) * half, w = rnd(-0.8, 0.8) * (kind === 'flow' ? R : W);
        if (kind === 'flow') { const r = sqrt(Math.random()) * 0.85 * R, t = rnd(0, 2 * PI); u = r * cos(t); w = r * sin(t); }
        const e = C.e, o = e[2] ? [0, 1, 0] : [0, 0, 1];
        return { p: [x, e[1] * u + o[1] * w, e[2] * u + o[2] * w], vt: [0, 0, 0], c, trail: [] };
      };
      const reset = () => { S.ps = []; S.Q = 0; const C = cfg(); for (let i = 0; i < N; i++) S.ps.push(spawn(C.carriers[i % C.carriers.length], true)); };

      const btn = [
        { label: '正视', click: (s, k) => { k.tween('yaw', 0, 600); k.tween('pitch', 0, 600); } },
        { label: '斜视', click: (s, k) => { k.tween('yaw', 28, 600); k.tween('pitch', 18, 600); } },
        { label: '侧视', click: (s, k) => { k.tween('yaw', 80, 600); k.tween('pitch', 8, 600); } },
      ];
      if (kind === 'mhd') btn.push({ label: '接通外电阻 R', click: s => { s.circuit = !s.circuit; }, on: s => s.circuit });
      if (kind === 'flow') {
        btn.push({ label: '磁场竖直（例3）', click: s => { s.bz = !s.bz; reset(); }, on: s => s.bz });
        btn.push({ label: '1 s 流过的液柱', click: s => { s.slab = !s.slab; }, on: s => s.slab });
      }
      if (kind === 'hall') {
        btn.push({ label: '载流子：电子', click: s => { s.pos = 0; reset(); }, on: s => !s.pos });
        btn.push({ label: '载流子：正电荷', click: s => { s.pos = 1; reset(); }, on: s => s.pos });
      }

      return Kit(root, {
        cw: 760, ch: 520, live: true,
        state: () => ({ yaw: 28, pitch: 18, v: 1.2, B: 1.0, Q: 0, circuit: false, bz: false, slab: true, pos: 0, ps: null, drag: null }),
        sliders: [
          { key: 'v', label: kind === 'hall' ? '电流 I' : '流速 v', min: 0.5, max: 2, step: 0.05, value: 1.2, fmt: v => v.toFixed(2) },
          { key: 'B', label: '磁感应强度 B', min: 0.5, max: 2, step: 0.05, value: 1, fmt: v => v.toFixed(2) },
        ],
        buttons: btn,
        drag: {
          hit: () => true,
          down: (x, y, s, k) => {
            k.cancelTween('yaw');
            k.cancelTween('pitch');
            s.drag = [x, y, s.yaw, s.pitch];
            return true;
          },
          move: (x, y, s) => {
            if (!s.drag) return;
            const [startX, startY, yaw, pitch] = s.drag;
            // 近侧的 Y 为负。减小偏航角时，近侧沿屏幕正 x 方向移动。
            s.yaw = yaw - (x - startX) * 0.3;
            s.pitch = max(-8, min(80, pitch + (y - startY) * 0.25));
          },
          up: s => { s.drag = null; },
        },
        draw(c2, s, k) {
          ctx = c2; S = s; K = k;
          if (!S.ps) reset();
          const C = cfg();
          const dt = max(0, min(0.04, S.t - (S._lt || S.t))); S._lt = S.t;
          const speed = S.v, kQ = 0.05, g = 2.6;
          const Qmax = speed * S.B / kQ;                        // 平衡时 E = vB
          const E = S.Q * kQ;                                    // E>0：+e 一侧电势高，电场沿 −e
          S.ps.forEach((q, i) => {
            const v = [C.vx * speed, q.vt[1], q.vt[2]];
            const fl = crs(v, C.B).map(x => x * S.B * q.c);
            const fe = C.e.map(x => -x * E * q.c);
            for (let j = 1; j < 3; j++) { q.vt[j] += g * (fl[j] + fe[j]) * dt; q.vt[j] *= 0.9; }
            q.p[0] += v[0] * dt * 0.9; q.p[1] += q.vt[1] * dt; q.p[2] += q.vt[2] * dt;
            q.trail.push(q.p.slice()); if (q.trail.length > 14) q.trail.shift();
            const u = dot(q.p, C.e), rr = q.p[1] * q.p[1] + q.p[2] * q.p[2];
            const hit = kind === 'flow' ? rr >= R * R : abs(u) >= half;
            if (hit) { S.Q += q.c * Math.sign(u); S.ps[i] = spawn(q.c, false); }
            else if (abs(q.p[0]) > L + 0.1) S.ps[i] = spawn(q.c, false);
          });
          S.Q = max(-Qmax * 1.02, min(Qmax * 1.02, S.Q));
          if (kind === 'mhd' && S.circuit) S.Q -= S.Q * 1.4 * dt;
          const frac = min(1, abs(S.Q) / Qmax), hiSide = S.Q >= 0 ? 1 : -1;

          // ---------- 场景 ----------
          if (kind === 'mhd') {
            box(-L - 0.15, L + 0.15, -W - 0.32, -W - 0.12, -H - 0.2, H + 0.2, 'rgba(214,72,72,.16)', 'rgba(150,40,40,.55)', 1.5);
            box(-L - 0.15, L + 0.15, W + 0.12, W + 0.32, -H - 0.2, H + 0.2, 'rgba(60,96,210,.16)', 'rgba(40,60,150,.55)', 1.5);
            tag('N', [-L - 0.05, -W - 0.22, H + 0.36], '#a03030'); tag('S', [-L - 0.05, W + 0.22, H + 0.36], '#30409a');
          }
          if (kind === 'hall') box(-L, L, -W, W, -H, H, 'rgba(176,190,210,.16)', 'rgba(70,82,100,.8)', 1.8);
          if (kind === 'flow') {
            ring(L, 'rgba(70,82,100,.8)', 2, 'rgba(200,215,232,.18)');
            const ts = []; for (let i = 0; i < 72; i++) ts.push(i / 72 * 2 * PI);
            const scr = ts.map(t => [t, P(0, R * cos(t), R * sin(t))[1]]);
            const tTop = scr.reduce((a, b) => b[1] < a[1] ? b : a)[0], tBot = scr.reduce((a, b) => b[1] > a[1] ? b : a)[0];
            for (const t of [tTop, tBot]) K.line([P(-L, R * cos(t), R * sin(t)), P(L, R * cos(t), R * sin(t))], 'rgba(70,82,100,.85)', 2.2);
            if (S.slab) {
              const x0 = 0, x1 = -C.vx * speed * 0.8;
              for (let i = 1; i < 10; i++) ring(x0 + (x1 - x0) * i / 10, 'rgba(31,95,209,.18)', 1.2);
              ring(x0, BLUE, 3.2, 'rgba(31,95,209,.12)'); ring(x1, 'rgba(31,95,209,.7)', 2);
              const m = P((x0 + x1) / 2, 0, -R - 0.22); K.text('1 s 内流过：长 v、截面 S 的液柱', m[0], m[1] + 8, { cn: true, size: 22, col: BLUE });
            }
            ring(-L, 'rgba(70,82,100,.8)', 2);
            for (const sd of [1, -1]) { const q = P(...C.e.map(x => x * R * sd)); K.circle(q[0], q[1], 10, '#222', 2.5, sd === hiSide && frac > 0.05 ? '#ffd0d0' : '#fff'); }
          }
          // B（紫色箭头穿过区域）
          const bl = kind === 'flow' ? R + 0.35 : (C.B[1] ? W + 0.1 : H + 0.3);
          for (const x of [-L * 0.7, 0.05, L * 0.7]) {
            const b0 = C.B.map((v, i) => (i === 0 ? x : 0) - v * bl), b1 = C.B.map((v, i) => (i === 0 ? x : 0) + v * bl);
            arr(b0, b1, 'rgba(107,63,160,.6)', 3, x < -1 ? 'B' : null, { size: 30, head: 16 });
          }
          // 载流子与轨迹
          S.ps.map(q => [P(...q.p), q]).sort((a, b) => b[0][2] - a[0][2]).forEach(([pp, q]) => {
            const col = q.c > 0 ? RED : BLUE;
            if (q.trail.length > 2) { ctx.globalAlpha = 0.35; K.line(q.trail.map(t => P(...t)), col, 2); ctx.globalAlpha = 1; }
            K.circle(pp[0], pp[1], 7, col, 1.6, '#fff');
            K.line([[pp[0] - 3.5, pp[1]], [pp[0] + 3.5, pp[1]]], col, 2); if (q.c > 0) K.line([[pp[0], pp[1] - 3.5], [pp[0], pp[1] + 3.5]], col, 2);
          });
          if (kind === 'mhd') {
            box(-L, L, -W, W, H, H + 0.08, 'rgba(120,130,145,.55)', '#333', 1.6);
            box(-L, L, -W, W, -H - 0.08, -H, 'rgba(120,130,145,.55)', '#333', 1.6);
          }
          // 两侧积累的电荷
          const n = round(frac * 9);
          for (const sd of [1, -1]) {
            const plus = sd === hiSide;
            for (let i = 0; i < n; i++) {
              const at = C.e.map(v => v * (kind === 'flow' ? R : half + 0.03) * sd);
              at[0] = -L * 0.85 + i * (1.7 * L / 8);
              if (kind !== 'flow') at[C.e[2] ? 1 : 2] = (i % 2 ? 0.45 : -0.45) * W;
              const q = P(...at);
              K.text(plus ? '+' : '−', q[0], q[1], { size: 30, it: false, bold: true, col: plus ? RED : BLUE });
            }
          }
          // 电场 E：高电势 → 低电势
          if (frac > 0.06) {
            ctx.globalAlpha = min(1, 0.3 + frac);
            for (const x of [-L * 0.35, L * 0.35]) {
              const a = C.e.map(v => v * half * 0.75 * hiSide), b = C.e.map(v => -v * half * 0.75 * hiSide); a[0] = b[0] = x;
              arr(a, b, GREEN, 3.5, x < 0 ? 'E' : null, { dx: 18, dy: 0 });
            }
            ctx.globalAlpha = 1;
          }
          // 流动 / 电流方向
          if (kind === 'hall') {
            arr([-L - 0.8, 0, 0], [-L - 0.05, 0, 0], INK, 5, 'I', { dx: 0, dy: -28 }); arr([L + 0.05, 0, 0], [L + 0.8, 0, 0], INK, 5);
            arr([-C.vx * 0.6, 0, H + 0.32], [C.vx * 0.6, 0, H + 0.32], S.pos ? RED : BLUE, 4, '载流子 v', { size: 26, cn: true, it: false, dx: 0, dy: -24 });
          } else {
            const fx = C.vx > 0 ? -L - 0.75 : L + 0.75, tx = C.vx > 0 ? -L - 0.1 : L + 0.1;
            arr([fx, 0, half + 0.3], [tx, 0, half + 0.3], BLUE, 5, 'v', { dx: 0, dy: -26 });
          }
          // 外电路（磁流体）
          if (kind === 'mhd') {
            const X = L + 0.45, ws = [[L - 0.2, 0, H + 0.08], [L - 0.2, 0, H + 0.45], [X, 0, H + 0.45], [X, 0, 0.22]], we = [[X, 0, -0.22], [X, 0, -H - 0.45], [L - 0.2, 0, -H - 0.45], [L - 0.2, 0, -H - 0.08]];
            K.line(ws.map(p => P(...p)), '#333', 3, S.circuit ? null : [8, 7]); K.line(we.map(p => P(...p)), '#333', 3, S.circuit ? null : [8, 7]);
            const r0 = P(X, 0, 0.22), r1 = P(X, 0, -0.22);
            ctx.fillStyle = '#fff'; ctx.strokeStyle = '#333'; ctx.lineWidth = 3;
            ctx.fillRect(r0[0] - 11, r0[1], 22, r1[1] - r0[1]); ctx.strokeRect(r0[0] - 11, r0[1], 22, r1[1] - r0[1]);
            K.text('R', r0[0] + 30, (r0[1] + r1[1]) / 2, { size: 30 });
            if (S.circuit && frac > 0.04) { const path = (hiSide > 0 ? ws.concat(we) : we.slice().reverse().concat(ws.slice().reverse())).map(p => P(...p)); K.flow(path, 70 * frac, ORANGE, 34, 5); }
          }
          // 名称
          if (kind === 'mhd') { tag('上板', [L + 0.05, 0, H + 0.22], INK, 40, 0, 26); tag('下板', [L + 0.05, 0, -H - 0.22], INK, 40, 0, 26); }
          if (kind === 'hall') { tag('A', [-L * 0.2, -W, H + 0.14], INK, 0, -8, 30); tag('A′', [-L * 0.2, -W, -H - 0.14], INK, 0, 12, 30); }
          if (kind === 'flow') { tag('a', C.e.map(v => v * (R + 0.2)), INK, 16, 0, 30); tag('b', C.e.map(v => -v * (R + 0.2)), INK, 16, 0, 30); }
          // ---------- 信息栏 ----------
          ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.strokeStyle = '#c2cbd8'; ctx.lineWidth = 2;
          ctx.fillRect(10, 10, 330, 112); ctx.strokeRect(10, 10, 330, 112);
          const gx = 70, gy = 100, gr = 48;
          K.arc(gx, gy, gr, PI, 2 * PI, '#8895a8', 4);
          const an = PI + PI * frac;
          K.line([[gx, gy], [gx + 0.9 * gr * cos(an), gy + 0.9 * gr * sin(an)]], frac > 0.97 ? GREEN : ORANGE, 4);
          K.circle(gx, gy, 5, null, 0, '#333'); K.text('U', gx, gy - 18, { size: 24, halo: false });
          const nm = kind === 'mhd' ? ['U = Blv', '电动势'] : kind === 'flow' ? ['U = Bdv', '电势差'] : ['U = Bhv', '霍尔电压'];
          K.text(nm[1] + (frac > 0.97 ? '：已稳定' : '：增大中'), 132, 34, { cn: true, size: 24, align: 'left', col: frac > 0.97 ? GREEN : ORANGE, halo: false });
          K.text(nm[0], 132, 70, { size: 30, align: 'left', it: false, halo: false });
          if (kind === 'flow') K.text('Q = Sv', 262, 70, { size: 30, align: 'left', it: false, col: BLUE, halo: false });
          const hiName = kind === 'mhd' ? (hiSide > 0 ? '上板电势高（正极）' : '下板电势高（正极）') : kind === 'hall' ? (hiSide > 0 ? 'A 面电势高' : 'A′ 面电势高') : (hiSide > 0 ? 'a 端电势高' : 'b 端电势高');
          if (frac > 0.1) K.text(hiName, 132, 104, { cn: true, size: 25, align: 'left', col: RED, bold: true, halo: false });
          if (kind === 'hall') {
            const t = S.pos ? '正电荷顺着电流方向运动，偏向 A 面 → A 面带正电，电势高'
                            : '电子逆着电流方向运动，同样偏向 A 面 → A 面带负电，电势低';
            ctx.fillStyle = S.pos ? '#fde8e8' : '#e6eefc'; ctx.fillRect(20, 470, 720, 42);
            K.text(t, 380, 491, { cn: true, size: 25, col: S.pos ? RED : BLUE, bold: true, halo: false });
          }
        },
      });
    };
  }
  ['mhd', 'flow', 'hall'].forEach(k => Deck.register(k + '3d', make(k)));
})();
