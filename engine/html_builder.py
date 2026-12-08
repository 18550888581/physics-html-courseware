# 高三一轮复习 HTML 课件生成库：内容脚本 → 课件 HTML（KaTeX 预渲染、图片内联，离线可用）
# 两种形态：共享版（默认）内联最小启动样式 + player_loader.js，运行时从就近 播放器/ 目录加载引擎；
# 独立版（standalone=True / --standalone）把样式与引擎全部内联为单文件。板书 JSON 与页面 id 两版通用。
# 坐标沿用 PPT 版式（单位 cm，舞台 33.867×19.05cm = 1920×1080px），字号沿用磅值（24pt → 48px）。
import base64, html, json, os, re, shutil, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
PLAYER_ABI = 2            # 共享播放器接口版本：播放器/manifest.js 与课件里的 deck-data 必须一致
CM = 1920 / 33.867
W, H = 33.867, 19.05
SAFE_BOTTOM = 17.0
LEFT_ZONE = 20.0
BODY_PT, TITLE_PT = 24, 32
NAVY, RED, GRAY, LIGHT, ORANGE = '#1d3a63', '#c01f1f', '#808080', '#eef3f9', '#c4561d'
PAD_X, PAD_Y = 0.25, 0.13          # 与 PPT 文本框内边距一致
LH = 1.05                          # PPT 单倍行距下宋体的行高约 1.05 倍字号

px = lambda cm: f'{cm * CM:.1f}px'
_CJK = r'[\u3000-\u9fff\uff00-\uffef]'


class _El:
    def __init__(self, html_):
        self.html, self.step = html_, None


class Slide:
    def __init__(self, sid, title, tag):
        self.id, self.title, self.tag, self.els, self.nstep, self.answer_el = sid, title, tag, [], 0, None
        self.ink_phases = None      # 如 [1]：显示到第 1 步起换一层板书（原位讲解页题目/解析分层）

    def add(self, html_):
        e = _El(html_); self.els.append(e); return e


class HDeck:
    def __init__(self, deck_id, page_title, series, footer_left, motto='知其然，更知其所以然', fig_dir=None):
        self.deck_id, self.page_title, self.series, self.footer_left, self.motto = deck_id, page_title, series, footer_left, motto
        self.fig_dir = fig_dir
        self.slides, self.math, self.demo_js, self.extra_css, self._img = [], [], [], [], {}

    # ---------- 文本 ----------
    def tex(self, latex, display=False):
        self.math.append((latex, display))
        return f'\x00M{len(self.math) - 1}\x00'

    def rich(self, text):
        text = re.sub(rf'(?<={_CJK}) (\$[^$]+\$)', r'\1', text)
        text = re.sub(rf'(\$[^$]+\$) (?={_CJK})', r'\1', text)
        out = []
        for seg in re.split(r'(\*\*.+?\*\*)', text):
            if not seg: continue
            if seg.startswith('**'): out.append(f'<b class="k">{self.rich(seg[2:-2])}</b>'); continue
            for part in re.split(r'(\$[^$]+\$)', seg):
                if part: out.append(self.tex(part[1:-1]) if part.startswith('$') else html.escape(part))
        # 公式后紧跟的标点不单独换到行首
        return re.sub(r'(\x00M\d+\x00)([，。、；：）！？]+)', r'<span class="nw">\1\2</span>', ''.join(out))

    def paras(self, paras, after=4):
        if isinstance(paras, str): paras = [paras]
        mb = f'margin-bottom:{after * 2}px' if after else ''
        return ''.join(f'<p style="{mb}">{self.rich(p) if p else "&nbsp;"}</p>' for p in paras)

    def img(self, name):
        if name not in self._img:
            path = name if os.path.isabs(name) else os.path.join(self.fig_dir, name + '.png')
            self._img[name] = 'data:image/png;base64,' + base64.b64encode(open(path, 'rb').read()).decode()
        return self._img[name]

    # ---------- 页面元件（与 ppt_builder 同参数） ----------
    def new(self, title=None, tag=None, sid=None):
        s = Slide(sid or f's{len(self.slides) + 1}', title, tag)
        self.slides.append(s)
        return s

    def box(self, s, x, y, w, h, paras, size=BODY_PT, spacing=1.15, after=4, color=None, bold=False, align=None, fill=None,
            line=None, anchor=None, center=False):
        cls = ['bx', 'pad']
        st = [f'left:{px(x)}', f'top:{px(y)}', f'width:{px(w)}', f'font-size:{size * 2}px', f'line-height:{LH * spacing:.3f}',
              f'padding:{px(PAD_Y)} {px(PAD_X)}']
        if fill or line or anchor == 'middle': st.append(f'min-height:{px(h)}')
        if fill: st.append(f'background:{fill}')
        if line: st.append(f'border:2px solid {line}')
        if anchor == 'middle': cls.append('mid')
        if color: st.append(f'color:{color}')
        if bold: st.append('font-weight:bold')
        if align == 'center' or center: cls.append('center')
        return s.add(f'<div class="{" ".join(cls)}" style="{";".join(st)}">{self.paras(paras, after)}</div>')

    def pic(self, s, name, x, y, w=None, h=None):
        st = f'left:{px(x)};top:{px(y)};' + (f'width:{px(w)};' if w else '') + (f'height:{px(h)};' if h else '')
        return s.add(f'<img class="fig" draggable="false" src="{self.img(name)}" style="{st}">')

    def rect(self, s, x, y, w, h, color):
        return s.add(f'<div class="bar" style="left:{px(x)};top:{px(y)};width:{px(w)};height:{px(h)};background:{color}"></div>')

    def raw(self, s, html_):
        return s.add(html_)

    def click(self, s, *els):
        """一次单击同时淡入 els。"""
        s.nstep += 1
        for e in els: e.step = s.nstep

    def answer(self, s, text, click=True):
        """标题行后的红色答案，默认单击出现；click=False 直接显示（如已对过答案的讲评页）。"""
        e = _El(f'答案：{self.rich(text)}'); s.answer_el = e
        if click: self.click(s, e)
        return e

    def demo(self, s, name, js_path, x, y, w, h, inner='', steps=None, intro=''):
        """交互演示。steps=[(按钮文字, 说明), ...]，说明支持 **红色加粗** 与 $公式$，由 demos/_kit.js 读取。"""
        for p in ('demos/_kit.js', js_path):
            if p not in self.demo_js: self.demo_js.append(p)
        if steps:
            inner += f'<template class="dintro">{self.rich(intro)}</template>' + ''.join(
                f'<template class="dstep" data-label="{html.escape(lb)}">{"<br>".join(self.rich(x) for x in nt.split(chr(10)))}</template>' for lb, nt in steps)
        return s.add(f'<div class="demo" data-demo="{name}" style="left:{px(x)};top:{px(y)};width:{px(w)};height:{px(h)}">{inner}</div>')

    def side_demo(self, s, name, js_path=None, steps=None, label='演示', y=2.75, h=14.15):
        """题目页右侧的交互演示，默认隐藏，点“演示”按钮显示/收起（不占用翻页的逐步出现）。steps 为按钮文字列表。"""
        steps = [st if isinstance(st, tuple) else (st, '') for st in (steps or [])]
        x, w = LEFT_ZONE + 0.4, W - LEFT_ZONE - 1.6
        e = self.demo(s, name, js_path or f'demos/{name}.js', x, y + 1.05, w, h - 1.05, steps=steps)
        e.html = e.html.replace('class="demo"', 'class="demo side"', 1)
        s.add(f'<button class="demo-show" data-noadv style="right:{px(W - x - w)};top:{px(y)}">{html.escape(label)}</button>')
        return e

    # ---------- 例题页：题目在左侧约 60%，右侧留给板书 ----------
    def opt_html(self, t):
        if t.startswith('@'):     # 图片选项：'@素材名' 或 '@素材名|宽cm'
            nm, _, w = t[1:].partition('|')
            return f'<img draggable="false" src="{self.img(nm)}" style="width:{px(float(w or 4))};vertical-align:top">'
        return self.rich(t)

    def example(self, no, name, stem, opts, cols, ans, fig=None, fig_w=6.0, fig_mode='right', src=None, title=None, tag='课堂练习', width=None, ans_click=True):
        s = self.new(title or f'例{no}　{name}', tag)
        if src: stem = f'（{src}）' + stem
        L = []
        fig_html = f'<img draggable="false" src="{self.img(fig)}" style="width:{px(fig_w)};flex:none;display:block">' if fig else ''
        stem_html = ''.join(f'<p>{self.rich(p)}</p>' for p in stem.split('\n'))
        if fig and fig_mode == 'stem':
            L.append(f'<div style="display:flex;gap:{px(0.3)};align-items:flex-start"><div style="flex:1">{stem_html}</div>'
                     f'<div style="padding-top:{px(0.15)}">{fig_html}</div></div>')
        else:
            L.append(stem_html)
        if fig and fig_mode == 'below':
            L.append(f'<div style="padding:{px(0.1)} 0 {px(0.15)} {px(0.3)}">{fig_html}</div>')
        if opts:
            items = ''.join(f'<p>{"ABCD"[i]}. {self.opt_html(t)}</p>' for i, t in enumerate(opts))
            grid = f'<div class="opts" style="grid-template-columns:repeat({cols},1fr);flex:1">{items}</div>'
            if fig and fig_mode == 'right':
                L.append(f'<div style="display:flex;gap:{px(0.3)};align-items:flex-start">{grid}<div style="padding-top:{px(0.1)}">{fig_html}</div></div>')
            else:
                L.append(grid)
        s.add(f'<div class="bx ex" style="left:{px(1.0)};top:{px(2.55)};width:{px(width or LEFT_ZONE - 1.0)};padding:{px(PAD_Y)} {px(PAD_X)};line-height:{LH}">{"".join(L)}</div>')
        if ans: self.answer(s, ans, ans_click)
        return s

    # ---------- 输出 ----------
    def _slide_html(self, k, s, n):
        out = []
        if s.title:
            ans = ''
            if s.answer_el:
                st = f'class="f" data-step="{s.answer_el.step}" ' if s.answer_el.step else ''
                ans = f'<span {st}style="margin-left:{px(1.0)};color:{RED};font-size:48px">{s.answer_el.html}</span>'
            out.append(f'<div class="t-mark"></div><div class="t-text">{html.escape(s.title)}{ans}</div><div class="t-line"></div>'
                       f'<div class="t-tag">{html.escape(s.tag or self.series)}</div>')
        for e in s.els:
            h_ = e.html
            if e.step is not None:
                h_ = re.sub(r'^<(\w+) class="', lambda m: f'<{m.group(1)} data-step="{e.step}" class="f ', h_, count=1) if re.match(r'^<\w+ class="', h_) \
                    else f'<div class="f" data-step="{e.step}">{h_}</div>'
            out.append(h_)
        if k > 1:
            out.append(f'<div class="foot"><span>{html.escape(self.footer_left)}</span><span>{html.escape(self.motto)}</span><span>{k} / {n}</span></div>')
        ph = f' data-ink-phases="{",".join(map(str, s.ink_phases))}"' if s.ink_phases else ''
        return f'<section class="slide" data-id="{s.id}"{ph}>' + ''.join(out) + '</section>'

    def _render_math(self, doc):
        if not self.math: return doc
        r = subprocess.run(['node', os.path.join(HERE, 'render_tex.js')], input=json.dumps(self.math), capture_output=True, text=True,
                           encoding='utf-8', cwd=HERE)
        if r.returncode: raise RuntimeError('KaTeX 渲染失败：' + r.stderr)
        out = json.loads(r.stdout)
        return re.sub(r'\x00M(\d+)\x00', lambda m: out[int(m.group(1))], doc)

    @staticmethod
    def _katex_css():
        d = os.path.join(HERE, 'node_modules', 'katex', 'dist')
        css = open(os.path.join(d, 'katex.min.css'), encoding='utf-8').read()

        def font(m):
            fn = m.group(1)
            data = base64.b64encode(open(os.path.join(d, 'fonts', fn), 'rb').read()).decode()
            return f'src:url(data:font/woff2;base64,{data}) format("woff2")'
        return re.sub(r'src:url\(fonts/([\w-]+\.woff2)\) format\("woff2"\)(?:,url\([^)]*\) format\("[^"]*"\))*', font, css)

    def _doc(self, body, ink, data, standalone, rd):
        head = (f'<!DOCTYPE html>\n<html lang="zh-CN"><head><meta charset="utf-8">'
                f'<meta name="viewport" content="width=device-width,initial-scale=1">'
                f'<meta name="deck-id" content="{html.escape(self.deck_id)}"><title>{html.escape(self.page_title)}</title>')
        extra = f'<style data-deck-css>{"".join(self.extra_css)}</style>' if self.extra_css else ''
        core = (f'</head><body><div id="stage">{body}</div>'
                f'<script id="ink-data" type="application/json">{ink}</script>'
                f'<script id="deck-data" type="application/json">{data}</script>')
        if standalone:
            demos = ''.join(f'<script>{rd(p)}</script>' for p in self.demo_js)
            return (head + f'<style>{self._katex_css()}\n{rd("board.css")}</style>' + extra + core
                    + f'<script>{rd("board.js")}</script>{demos}</body></html>')
        return (head + f'<!--HW-BOOT--><style>{BOOT_CSS}</style><!--HW-BOOT-END-->' + extra + core
                + f'<!--HW-PLAYER--><script>{rd("player_loader.js")}</script><!--HW-PLAYER-END--></body></html>')

    def finish(self, path, *, standalone=False, ink_from=None):
        n = len(self.slides)
        ids = [s.id for s in self.slides]
        dup = {i for i in ids if ids.count(i) > 1}
        if dup: raise ValueError(f'页面 id 重复：{dup}')
        body = ''.join(self._slide_html(k, s, n) for k, s in enumerate(self.slides, 1))
        body = self._render_math(body)
        ink = '{}'
        keep = ink_from or path       # 重新生成课件时保留已保存的板书（ink_from 可指定从哪个旧文件继承）
        if os.path.exists(keep):
            m = re.search(r'<script id="ink-data" type="application/json">([\s\S]*?)</script>', open(keep, encoding='utf-8').read())
            if m and m.group(1).strip(): ink = m.group(1)
        rd = lambda f: open(os.path.join(HERE, f), encoding='utf-8').read()
        data = json.dumps({'abi': PLAYER_ABI, 'demos': self.demo_js}, ensure_ascii=False)
        doc = self._doc(body, ink, data, standalone, rd)
        d = os.path.dirname(os.path.abspath(path))
        os.makedirs(d, exist_ok=True)
        tmp = os.path.join(d, os.path.basename(path) + '.tmp')   # 编译成功后原子替换，避免半成品
        open(tmp, 'w', encoding='utf-8').write(doc)
        os.replace(tmp, path)
        return path


# ---------- 共享播放器（播放器/ 目录：manifest/styles/board/demos，多课件共用） ----------
# 共享课件内联最小启动样式：加载完成前隐藏舞台，失败时显示中文诊断而不是白屏
BOOT_CSS = ('#stage{opacity:0}body.player-ready #stage{opacity:1}'
            'body.player-failed #stage{opacity:0}#player-error{position:fixed;left:0;top:0;right:0;bottom:0;'
            'display:none;z-index:99999;background:#1f2329;color:#fff;padding:48px;'
            'font:24px/1.7 "SimSun","宋体",serif;white-space:pre-wrap}body.player-failed #player-error{display:block}')
PLAYER_PREFIXES = ['../../播放器/', '../播放器/', './播放器/']    # 与 player_loader.js 探测顺序一致


def publish_player(root=None):
    """在 root（默认一轮教学课件根目录）生成/更新 播放器/：manifest.js、styles.js、board.js、demos/、version.txt。"""
    root = os.path.abspath(root or os.path.join(HERE, '..'))
    dst = os.path.join(root, '播放器')
    os.makedirs(dst, exist_ok=True)
    rd = lambda f: open(os.path.join(HERE, f), encoding='utf-8').read()
    open(os.path.join(dst, 'manifest.js'), 'w', encoding='utf-8').write(f'window.__hwPlayerABI = {PLAYER_ABI};\n')
    css = HDeck._katex_css() + '\n' + rd('board.css')     # 字体已内联为 data:woff2，导出 PNG 的 foreignObject 可离线渲染
    open(os.path.join(dst, 'styles.js'), 'w', encoding='utf-8').write('window.__hwPlayerCSS = ' + json.dumps(css, ensure_ascii=False) + ';\n')
    shutil.copyfile(os.path.join(HERE, 'board.js'), os.path.join(dst, 'board.js'))
    dd = os.path.join(dst, 'demos')
    os.makedirs(dd, exist_ok=True)
    for f in os.listdir(os.path.join(HERE, 'demos')):
        if f.endswith('.js'): shutil.copyfile(os.path.join(HERE, 'demos', f), os.path.join(dd, f))
    open(os.path.join(dst, 'version.txt'), 'w', encoding='utf-8').write(
        f'PLAYER_ABI={PLAYER_ABI}\n发布时间 {time.strftime("%Y-%m-%d %H:%M:%S")}\n')
    return dst


def _find_player(deck_dir):
    """按与加载器相同的顺序在 deck_dir 的 ../../、../、./ 下找版本相符的 播放器/。"""
    for p in PLAYER_PREFIXES:
        d = os.path.normpath(os.path.join(deck_dir, p))
        m = os.path.join(d, 'manifest.js')
        if not os.path.exists(m): continue
        v = re.search(r'__hwPlayerABI\s*=\s*(\d+)', open(m, encoding='utf-8').read())
        if v and int(v.group(1)) == PLAYER_ABI: return d
    return None


def bundle_standalone(shared_html, player_dir):
    """把共享版 HTML 替换 HW-BOOT / HW-PLAYER 标记段为内联样式与脚本，得到独立单文件。"""
    pj = lambda f: open(os.path.join(player_dir, f), encoding='utf-8').read()
    m = re.search(r'window\.__hwPlayerCSS\s*=\s*("(?:[^"\\]|\\.)*")', pj('styles.js'))
    if not m: raise RuntimeError('播放器 styles.js 缺少 __hwPlayerCSS')
    css = json.loads(m.group(1))
    m = re.search(r'<script id="deck-data" type="application/json">([\s\S]*?)</script>', shared_html)
    data = json.loads(m.group(1)) if m else {}
    if data.get('abi') != PLAYER_ABI:
        raise RuntimeError(f'课件声明 ABI={data.get("abi")}，与生成库 PLAYER_ABI={PLAYER_ABI} 不符')
    demos = data.get('demos', [])
    v = re.search(r'__hwPlayerABI\s*=\s*(\d+)', pj('manifest.js'))
    if not v or int(v.group(1)) != data['abi']:
        raise RuntimeError(f'播放器 manifest 版本与课件 ABI={data["abi"]} 不符')
    def swap(mark, rep):
        nonlocal shared_html
        r = re.search(rf'<!--{mark}-->[\s\S]*?<!--{mark}-END-->', shared_html)
        if not r: raise RuntimeError(f'课件缺少 {mark} 标记，不是共享版 HTML')
        shared_html = shared_html.replace(r.group(0), rep, 1)
    swap('HW-BOOT', f'<style>{css}</style>')
    swap('HW-PLAYER', f'<script>{pj("board.js")}</script>' + ''.join(f'<script>{pj(d)}</script>' for d in demos))
    return shared_html


def make_standalone(in_path, out_path):
    """把已保存的共享版课件打包成独立单文件（不重渲染、不改板书数据）。"""
    if os.path.normcase(os.path.abspath(in_path)) == os.path.normcase(os.path.abspath(out_path)):
        raise RuntimeError('输出路径不能覆盖输入文件（共享原件须保留）')
    doc = open(in_path, encoding='utf-8').read()
    player = _find_player(os.path.dirname(os.path.abspath(in_path)))
    if not player: raise RuntimeError('未在 ../../、../、./ 下找到版本相符的 播放器/，请先运行 --publish-player')
    doc = bundle_standalone(doc, player)
    d = os.path.dirname(os.path.abspath(out_path))
    os.makedirs(d, exist_ok=True)
    tmp = os.path.join(d, os.path.basename(out_path) + '.tmp')
    open(tmp, 'w', encoding='utf-8').write(doc)
    os.replace(tmp, out_path)
    return out_path


if __name__ == '__main__':
    a = sys.argv[1:]
    try:
        if '--publish-player' in a:
            i = a.index('--publish-player')
            root = a[i + 1] if i + 1 < len(a) and not a[i + 1].startswith('--') else None
            print('播放器已发布 →', publish_player(root))
        if '--standalone' in a:
            i = a.index('--standalone')
            print('独立版已生成 →', make_standalone(a[i + 1], a[i + 2]))
    except Exception as e:
        sys.exit('出错：' + str(e))
