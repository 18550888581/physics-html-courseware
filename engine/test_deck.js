// 用 Edge 检查 HTML 课件：逐页截图、越过底部安全线/元素重叠检查、书写/擦除/翻页/白板/导出/保存回读
// 运行：node test_deck.js "<课件.html>" [截图目录]
const { chromium } = require('playwright-core');
const fs = require('fs'), path = require('path');
const { pathToFileURL } = require('url');
const file = path.resolve(process.argv[2]);
const outDir = path.resolve(process.argv[3] || path.join(__dirname, '_check'));
fs.mkdirSync(outDir, { recursive: true });
const url = pathToFileURL(file).href;
const SAFE = 17.0 * 1920 / 33.867;
// 共享版 loader 校验 Deck._export 后才置 player-ready；单机版解析即就绪 → 统一等 Deck

const NAV_FN = `(s, r0, z) => {
  const out = [], hit = r => { const l = (r.left - r0.left) / z, t = (r.top - r0.top) / z, rr = (r.right - r0.left) / z, b = (r.bottom - r0.top) / z;
    return t < 740 && b > 340 && ((l < 110 && rr > 0) || (rr > 1810 && l < 1920)) && (rr - l) > 1; };
  const skip = e => e.closest('.foot, .t-mark, .t-text, .t-line, .t-tag, .thumb');
  const vis = e => { if (!e.offsetParent && getComputedStyle(e).position !== 'fixed') return false; const f = e.closest('.f'); if (f && !f.classList.contains('show') && getComputedStyle(f).display === 'none') return false;
    for (let x = e; x && x !== s; x = x.parentElement) { const st = getComputedStyle(x); if (st.visibility === 'hidden' || st.display === 'none' || +st.opacity === 0) return false; } return true; };
  const w = document.createTreeWalker(s, NodeFilter.SHOW_TEXT);
  for (let n; (n = w.nextNode());) {
    if (!n.nodeValue.trim()) continue; const e = n.parentElement; if (!e || skip(e) || !vis(e)) continue;
    const rg = document.createRange(); rg.selectNodeContents(n);
    for (const r of rg.getClientRects()) if (hit(r)) { out.push('导航遮挡 文字 ' + n.nodeValue.trim().slice(0, 16)); break; }
  }
  s.querySelectorAll('img, svg, canvas, button').forEach(e => { if (skip(e) || !vis(e)) return; if (e.closest('svg') && e.tagName !== 'svg') return; const r = e.getBoundingClientRect(); if (r.height && hit(r)) out.push('导航遮挡 ' + e.tagName + ' ' + (e.className && e.className.baseVal === undefined ? e.className : '')); });
  return out;
}`;
const ready = `window.Deck && Deck._export || document.body.classList.contains('player-failed')`;

(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(ready, { timeout: 15000 }).catch(() => errors.push('ready 等待超时'));
  const playerFailed = await page.evaluate(() => document.body.classList.contains('player-failed'));
  if (playerFailed) errors.push('player-failed: ' + await page.evaluate(() => (document.getElementById('player-error') || {}).textContent || ''));
  const shared = await page.evaluate(() => !!document.querySelector('script[data-player-transient]'));
  await page.waitForTimeout(300);
  const n = await page.evaluate(() => document.querySelectorAll('.slide').length);
  const problems = [];
  for (let i = 0; i < n; i++) {
    await page.evaluate(i => { location.hash = '#' + (i + 1); }, i);
    await page.goto(url + '#' + (i + 1)); await page.waitForTimeout(250);
    // 显示全部逐步内容
    await page.evaluate(() => document.querySelectorAll('.slide.on .f').forEach(e => e.classList.add('show')));
    await page.waitForTimeout(450);
    const rep = await page.evaluate(([SAFE, navSrc]) => {
      const NAV = eval(navSrc);
      const s = document.querySelector('.slide.on'), sr = s.getBoundingClientRect(), k = sr.width / 1920, out = [];
      const els = [...s.children].filter(e => !e.classList.contains('foot') && !e.classList.contains('t-line'));
      const R = e => { const r = e.getBoundingClientRect(); return { l: (r.left - sr.left) / k, t: (r.top - sr.top) / k, r: (r.right - sr.left) / k, b: (r.bottom - sr.top) / k }; };
      els.forEach(e => {
        const r = R(e);
        if (r.b > SAFE + 1) out.push(`越过安全线 ${r.b.toFixed(0)}px: ${e.textContent.slice(0, 30)}`);
        if (r.r > 1920 - 30) out.push(`超出右边 ${r.r.toFixed(0)}: ${e.textContent.slice(0, 30)}`);
        if (e.scrollHeight > e.clientHeight + 2 && getComputedStyle(e).overflow !== 'visible') out.push('内容溢出: ' + e.textContent.slice(0, 30));
      });
      const boxes = els.filter(e => e.classList.contains('bx'));
      for (let a = 0; a < boxes.length; a++) for (let b = a + 1; b < boxes.length; b++) {
        const A = R(boxes[a]), B = R(boxes[b]);
        const ix = Math.min(A.r, B.r) - Math.max(A.l, B.l), iy = Math.min(A.b, B.b) - Math.max(A.t, B.t);
        if (ix > 4 && iy > 4) {
          const inner = (X, Y) => X.l >= Y.l - 1 && X.r <= Y.r + 1 && X.t >= Y.t - 1 && X.b <= Y.b + 1;
          if (!inner(A, B) && !inner(B, A)) out.push(`重叠 ${iy.toFixed(0)}px: 「${boxes[a].textContent.slice(0, 16)}」与「${boxes[b].textContent.slice(0, 16)}」`);
        }
      }
      // 导航遮挡：左右各 110px、竖直 340–740 的区域（幻灯片坐标）
      out.push(...NAV(s, sr, k));
      return out;
    }, [SAFE, NAV_FN]);
    rep.forEach(r => problems.push(`第${i + 1}页 ${r}`));
    await page.screenshot({ path: path.join(outDir, `p${String(i + 1).padStart(2, '0')}.png`) });
  }

  // ---------- 交互：书写、翻页、擦除、白板 ----------
  await page.goto(url + '#5'); await page.waitForTimeout(300);
  await page.click('#b-expand'); await page.waitForTimeout(400);
  await page.click('#b-pen');
  const drawLine = async (x0, y0, x1, y1) => { await page.mouse.move(x0, y0); await page.mouse.down(); for (let t = 1; t <= 20; t++) await page.mouse.move(x0 + (x1 - x0) * t / 20, y0 + (y1 - y0) * t / 20); await page.mouse.up(); };
  await drawLine(1300, 300, 1700, 400);
  await drawLine(1300, 500, 1700, 500);
  const pid = await page.evaluate(() => document.querySelector('.slide.on').dataset.id);
  let st = await page.evaluate(() => Deck._export.ink().pages);
  const c5 = (st[pid] || []).length;
  await page.goto(url + '#6'); await page.waitForTimeout(300);   // hash 翻页：不触发逐步出现
  const other = await page.evaluate(() => { const c = document.getElementById('ink'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) k++; return k; });
  await page.goto(url + '#5'); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelectorAll('.slide.on .f').forEach(e => e.classList.add('show')));
  await page.screenshot({ path: path.join(outDir, 'ink_page5.png') });
  // 擦除第二条线的中段
  await page.click('#b-eraser'); await page.waitForTimeout(520);
  await drawLine(1500, 470, 1500, 530);
  st = await page.evaluate(pid => Deck._export.ink().pages[pid].length, pid);
  await page.click('#b-undo'); const afterUndo = await page.evaluate(pid => Deck._export.ink().pages[pid].length, pid);
  await page.waitForTimeout(520); await page.click('#b-eraser');
  // 白板
  await page.click('#b-board'); await page.waitForTimeout(100);
  await drawLine(200, 200, 900, 300);
  await page.mouse.move(800, 600); await page.mouse.wheel(0, 900); await page.waitForTimeout(100);
  await drawLine(200, 200, 900, 300);
  const boards = await page.evaluate(() => Deck._export.ink().boards.map(b => b.map(s => [s.p[1], s.p[s.p.length - 1]])));
  await page.screenshot({ path: path.join(outDir, 'board.png') });
  await page.click('#b-board');
  // 演示页操作
  const demoIdxs = await page.evaluate(() => [...document.querySelectorAll('.slide')].map((s, i) => s.querySelector('.demo') ? i : -1).filter(i => i >= 0));
  const demoIdx = demoIdxs.length ? demoIdxs[0] : -1;
  await page.click('#b-ptr');
  for (const di of demoIdxs) {
    await page.goto(url + '#' + (di + 1)); await page.waitForTimeout(300);
    if (await page.$('.slide.on .demo-show')) { await page.click('.slide.on .demo-show'); await page.waitForTimeout(400); }
    const nb = await page.evaluate(() => document.querySelectorAll('.slide.on .dctl .ks .dbtn').length);
    for (let k = 1; k <= nb; k++) {
      await page.click(`.slide.on .dctl .ks .dbtn:nth-child(${k})`); await page.waitForTimeout(+(process.env.STEPWAIT || 3200));
      await page.screenshot({ path: path.join(outDir, `demo${String(di + 1).padStart(2, '0')}_step${k}.png`) });
    }
  }
  // 导出
  await page.goto(url + '#5'); await page.waitForTimeout(300);
  const png = await page.evaluate(async () => { const b = await Deck._export.renderSlide(4); return Array.from(new Uint8Array(await b.arrayBuffer())); });
  fs.writeFileSync(path.join(outDir, 'export_p5.png'), Buffer.from(png));
  const pngB = await page.evaluate(async () => { const b = await Deck._export.renderBoard(0); return Array.from(new Uint8Array(await b.arrayBuffer())); });
  fs.writeFileSync(path.join(outDir, 'export_board1.png'), Buffer.from(pngB));
  if (demoIdx >= 0) {
    const pd = await page.evaluate(async i => { const b = await Deck._export.renderSlide(i); return Array.from(new Uint8Array(await b.arrayBuffer())); }, demoIdx);
    fs.writeFileSync(path.join(outDir, 'export_demo.png'), Buffer.from(pd));
  }
  // 保存回 HTML 后重新打开（新浏览器上下文，无 IndexedDB）
  // 共享版：按运行时实际加载的 board.js 定位播放器目录，复制到 scratch/播放器，
  // saved_copy.html 放到 scratch/1班/9磁场/ 使 ../../播放器/ 探测成立；独立版无需复制。
  const html = await page.evaluate(() => Deck._export.buildHTML());
  let saved;
  if (shared) {
    const boardUrl = await page.evaluate(() => (document.querySelector('script[data-player-transient][src$="board.js"]') || {}).src);
    if (!boardUrl) { errors.push('未找到运行时 board.js，无法定位播放器'); }
    else {
      const playerDir = decodeURIComponent(boardUrl.replace(/^file:\/\//, '').replace(/^\/(?=[A-Za-z]:)/, '')).replace(/\/board\.js$/, '');
      const root = path.join(outDir, '_reopen'), pdst = path.join(root, '播放器');
      fs.mkdirSync(path.join(root, '1班', '9磁场'), { recursive: true });
      fs.cpSync(playerDir, pdst, { recursive: true });
      saved = path.join(root, '1班', '9磁场', 'saved_copy.html');
    }
  }
  if (!saved) saved = path.join(outDir, 'saved_copy.html');
  fs.writeFileSync(saved, html);
  const ctx2 = await browser.newContext({ viewport: { width: 1280, height: 720 } });
  const p2 = await ctx2.newPage(); p2.on('pageerror', e => errors.push('reopen: ' + e.message));
  await p2.goto(pathToFileURL(saved).href + '#5');
  await p2.waitForFunction(ready, { timeout: 15000 }).catch(() => errors.push('reopen ready 等待超时'));
  await p2.waitForTimeout(300);
  const reload = await p2.evaluate(() => ({ pages: Object.keys(Deck._export.ink().pages), b: Deck._export.ink().boards.length, n5: Object.values(Deck._export.ink().pages)[0].length }));
  await p2.screenshot({ path: path.join(outDir, 'reopen_1280.png') });

  console.log(JSON.stringify({ slides: n, strokesOnP5: c5, otherPageInkPixels: other, afterErase: st, afterUndo, boards, reload, errors }, null, 1));
  console.log(problems.length ? problems.join('\n') : '版式检查通过');
  await browser.close();
})();
