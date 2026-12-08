# -*- coding: utf-8 -*-
"""New lesson template. Copy to <your-lesson>.py, edit the content, run:  python -X utf8 <your-lesson>.py
Output: ./output/<name>.html (shared-player build is NOT used here; run `html_builder.py --standalone` to get a single file).
All strings containing backslashes MUST be raw strings r'...'  (LaTeX!)."""
import sys
from pathlib import Path

ENGINE = Path(__file__).resolve().parents[3] / 'engine'          # <repo>/engine
sys.path.insert(0, str(ENGINE))
from html_builder import HDeck, W, H, NAVY, ORANGE, LIGHT, GRAY, px  # noqa: E402

OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path.cwd() / 'output' / 'my-lesson.html'

# deck id, <title>, series tag (top right), footer text, figure directory (PNG files used by d.pic / d.example)
d = HDeck('demo-lesson-1', 'Lesson title', 'Series tag', 'Footer text', fig_dir=str(Path.cwd() / 'figs'))

# 1. cover: no "contents" page, no accumulated lesson counter ------------------------------------------
s = d.new(sid='cover')
d.box(s, 2, 3.2, W - 4, 2.0, '高三物理一轮复习', 48, 1.0, 0, NAVY, True, 'center')
d.box(s, 2, 5.4, W - 4, 2.2, '第N章　章名　第K课时', 48, 1.0, 0, NAVY, True, 'center')
d.rect(s, W / 2 - 3, 8.1, 6, 0.08, ORANGE)

# 2. knowledge page: key words in red bold (**..**), click to reveal step by step -----------------------
s = d.new('一、知识点标题', sid='k-1')                       # keep sid stable: handwritten ink is stored per sid
b1 = d.box(s, 3, 2.7, W - 6, 2.3, ['1. 正文……**关键词**……公式 $B=\\dfrac{F}{IL}$。'])
b2 = d.box(s, 5, 5.3, W - 10, 1.7, r'$F=BIL\sin\theta$', 28, 1.0, 0, NAVY, True, 'center', fill=LIGHT, anchor='middle')
b3 = d.box(s, 3, 7.4, W - 6, 4.0, ['● 要点一……', '● 要点二……'], spacing=1.15, after=6)
d.click(s, b2)
d.click(s, b3)

# 3. interactive demo page (copy engine/demos/_template.js to engine/demos/my_demo.js and rename the registered name)
s = d.new('演示页', tag='演示', sid='demo-1')
d.demo(s, '_template', 'demos/_template.js', 3.0, 2.75, W - 6.0, 14.0, steps=[('① 第一步', ''), ('② 第二步', '')])
# Keep demo canvas, text and buttons out of the side-navigation zones (see references/rules.md).

# 4. summary ------------------------------------------------------------------------------------------
s = d.new('课堂小结', sid='summary')
y = 2.8
for nm, tx in [('要点一', '……'), ('要点二', r'$F=BIL\sin\theta$')]:
    a = d.box(s, 3, y, 6.6, 2.2, f'**{nm}**', 24, 1.0, 0, None, True, 'center', fill=LIGHT, anchor='middle')
    b = d.box(s, 9.9, y, 20, 2.2, tx, 24, 1.05, 0, anchor='middle')
    d.click(s, a, b)
    y += 2.55

OUT.parent.mkdir(parents=True, exist_ok=True)
print('saved', d.finish(str(OUT)), len(d.slides), 'slides')
