// 共享播放器加载器：从就近的 播放器/ 目录依次加载 manifest → styles → board → 本课件用到的演示。
// 只在 manifest 层探测候选目录；选中一个版本相符的播放器后只加载一次。
// 动态载入的脚本与样式都标 data-player-transient，保存板书时不写回文件。
// 找不到播放器或版本不符时显示中文诊断，不白屏。
(() => {
  'use strict';
  const load = url => new Promise((resolve, reject) => {
    const el = document.createElement('script');
    el.dataset.playerTransient = '';
    el.src = url;
    el.onload = resolve;
    el.onerror = () => { el.remove(); reject(new Error(url.href)); };
    document.head.append(el);
  });
  const dataEl = document.getElementById('deck-data');
  let data = {};
  try { data = JSON.parse(dataEl ? dataEl.textContent : '{}'); } catch (e) { }
  const metaOk = data && Number.isInteger(data.abi) && data.abi > 0 && Array.isArray(data.demos);
  const required = metaOk ? data.abi : 0;
  const demoList = metaOk ? data.demos : [];
  const fail = report => {
    document.body.classList.add('player-failed');
    const d = document.createElement('div');
    d.id = 'player-error';
    d.textContent = '课件内容未能加载：缺少「播放器」文件夹或版本不符\n\n'
      + (report.length ? report.map(s => '· ' + s).join('\n') + '\n\n' : '')
      + '本 HTML 需要放在课件目录内（如 某班\\某章\\），其上级或同级应有「播放器」文件夹。\n'
      + '若刚重新生成课件，请先在 工具包 下运行：python -X utf8 html_builder.py --publish-player\n'
      + '若提示资源不完整，请重新运行同一命令修复播放器文件。';
    document.body.appendChild(d);
  };
  // 第一步：只探测 manifest，选出第一个版本相符的播放器目录
  const prefixes = ['../../播放器/', '../播放器/', './播放器/'];
  const report = [];
  const probe = base => {
    window.__hwPlayerABI = undefined;
    return load(new URL('manifest.js', base)).then(() => {
      if (window.__hwPlayerABI !== required) {
        report.push('找到 ' + base.href + ' 但播放器版本不符（ABI=' + window.__hwPlayerABI + '，本课件需要 ' + required + '）');
        return null;
      }
      return base;
    }, () => { report.push(base.href + ' 未找到'); return null; });
  };
  if (!metaOk) return fail(['deck-data 元数据缺失或损坏（需要整数 abi>0 与 demos 数组）']);
  prefixes.reduce((p, prefix) => p.then(ok => ok || probe(new URL(prefix, location.href))), Promise.resolve(null))
    .then(base => {
      if (!base) return fail(report);
      // 第二步：manifest/styles/board/演示 在同一个播放器内只加载一次；不完整则提示修复
      const broken = e => fail([base.href + ' 资源不完整或损坏：' + e.message]);
      load(new URL('styles.js', base)).then(() => {
        if (typeof window.__hwPlayerCSS !== 'string') throw new Error('styles.js 缺少样式内容');
        const st = document.createElement('style');
        st.dataset.playerTransient = '';
        st.textContent = window.__hwPlayerCSS;
        const extra = document.querySelector('[data-deck-css]');   // 公共样式须在单课样式之前，与独立版级联一致
        document.head.insertBefore(st, extra || null);
        return load(new URL('board.js', base));
      }).then(() => {
        let p = Promise.resolve();
        demoList.forEach(d => { p = p.then(() => load(new URL(d, base))); });
        return p;
      }).then(() => {
        if (!(window.Deck && window.Deck._export)) throw new Error('板书引擎未就绪');
        document.body.classList.add('player-ready');
      }).catch(broken);
    });
})();
