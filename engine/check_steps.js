// 逐页逐步检查：node check_steps.js "<课件.html>"。每一步都检查可见元素底部是否越过安全线（17cm=963px）或右侧溢出舞台
const { chromium } = require('playwright-core'); const { pathToFileURL } = require('url'); const path = require('path');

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
(async () => {
  const b = await chromium.launch({ channel: 'msedge' }); const p = await b.newPage({ viewport: { width: 1920, height: 1080 } });
  const url = pathToFileURL(path.resolve(process.argv[2])).href;
  await p.goto(url + '#1'); await p.waitForFunction('window.Deck && Deck._export'); await p.waitForTimeout(500);
  const n = await p.evaluate(() => document.querySelectorAll('.slide').length);
  const out = [];
  for (let i = 1; i <= n; i++) {
    await p.goto(url + '#' + i); await p.waitForTimeout(250);
    const id0 = await p.evaluate(() => document.querySelector('.slide.on').dataset.id);
    for (let k = 0; k < 20; k++) {
      const bad = await p.evaluate((navSrc) => {
        const NAV = eval(navSrc);
        const s = document.querySelector('.slide.on'), r0 = s.getBoundingClientRect(), z = r0.width / 1920, res = [];
        s.querySelectorAll('p, .opts8, .item8, .given8, .kn-card, .key, svg, canvas, img, .katex-display').forEach(e => {
          if (!e.offsetParent || e.closest('.foot') || e.closest('.thumb')) return;
          const st = getComputedStyle(e); if (st.visibility === 'hidden' || +st.opacity === 0) return;
          const r = e.getBoundingClientRect(); if (!r.height) return;
          const bot = (r.bottom - r0.top) / z, right = (r.right - r0.left) / z;
          if (bot > 965 || right > 1900) res.push(`${Math.round(bot)}/${Math.round(right)} ${(e.textContent || e.tagName).slice(0, 24)}`);
        });
        res.push(...NAV(s, r0, z));
        return res;
      }, NAV_FN);
      if (bad.length) out.push(`第${i}页 第${k}步: ${bad.slice(0, 3).join(' | ')}`);
      await p.keyboard.press('ArrowRight'); await p.waitForTimeout(80);
      const id = await p.evaluate(() => document.querySelector('.slide.on').dataset.id); if (id !== id0) break;
    }
  }
  console.log(out.join('\n') || '全部步骤通过');
  await b.close();
})();
