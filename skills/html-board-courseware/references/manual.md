# Manual: building HTML board courseware

## 1. Concepts
- **Stage**: fixed 1920x1080 px, scaled to the window. Coordinates in the Python API are in cm (33.867 x 19.05 cm; 1 cm = 56.69 px), font sizes in pt (24 pt body = 48 px).
- **Formulas** are pre-rendered by KaTeX at build time (`render_tex.js`); the deck contains no math library.
- **Ink** (handwriting) is vector strokes stored per slide `sid`: `{v:2, pages:{sid:[strokes]}, boards:[[strokes]]}`. Auto-saved to browser IndexedDB; "Save" writes the page source + ink back into the HTML file (File System Access API) — regenerating the deck keeps old ink by `sid`.
- **Demos**: one JS file per demo, registered with `Deck.register(name, root => Kit(root, {...}))`. `demos/_kit.js` provides layout, step buttons, sliders, tweening and drawing helpers.
- **Two build forms**: *shared* (page + a small loader that finds a sibling `播放器/` player folder) and *standalone* (everything inlined into one file; use this for distribution, GitHub Pages, USB sticks).

## 2. Install and generate
```
cd engine && npm install            # katex, playwright-core
python -X utf8 your_lesson.py       # writes the shared build
python -X utf8 html_builder.py --publish-player [root]     # writes <root>/播放器/ (default: repo root)
python -X utf8 html_builder.py --standalone in.html out.html
```
After changing `board.js/board.css` or any `demos/*.js`, re-run `--publish-player` and regenerate/copy the player folder with the decks.

## 3. Python API (`html_builder.py`)
```python
from html_builder import HDeck, W, H, NAVY, ORANGE, LIGHT, GRAY
d = HDeck(deck_id, page_title, series_tag, footer_left, fig_dir=figure_dir)
s = d.new('Title', tag='top-right tag', sid='stable-id')      # no title = cover
e = d.box(s, x, y, w, h, paras, size=24, spacing=1.15, after=4, color=None, bold=False, align=None, fill=None, line=None, anchor=None)
d.pic(s, 'name-or-abs-path', x, y, w=None, h=None)
d.rect(s, x, y, w, h, color)
d.click(s, e1, e2)                  # one click reveals e1, e2 together
d.raw(s, html)                      # custom HTML; class="f" data-step="n" for stepwise reveal
d.example(no, name, stem, opts, cols, ans, fig=None, fig_w=6.0, fig_mode='right', ...)
d.demo(s, 'demo-name', 'demos/x.js', x, y, w, h, steps=[('① step', '')])
d.side_demo(s, 'demo-name', steps=[...])    # hidden by default, shown with a "demo" button
d.finish(out_path, standalone=False, ink_from=None)
```
Text markup: `**red bold**`, `$LaTeX$`. Strings containing backslashes must be raw strings. `paras` may be a list (one paragraph each); `''` is an empty line. Keep `sid` stable.

## 4. Demo skeleton
```js
Deck.register('name', root => Kit(root, {
  cw: 1150, ch: 802,                   // logical canvas; compact side layout uses ~700x615
  view: [x, y, w, h],                  // optional crop
  live: true,                          // continuous animation, S.t seconds
  state: () => ({ a: 0 }),
  reset: S => Object.assign(S, { a: 0 }),
  steps: [ (S, K) => K.tween('a', 1, 700) ],
  buttons: [{ label: '...', click: (S, K) => {...}, on: S => bool }],
  sliders: [{ key: 'v', label: 'v', min: 0, max: 2, step: 0.05, value: 1, fmt: v => '' }],
  drag: { hit, down: (x, y, S, K) => bool, move: (x, y, S, K) => {}, up },
  draw(ctx, S, K) { ... },
}));
```
Helpers: `K.line/circle/arc/arrow/text/out/into/flow/handle/tween/sync`. `K.into` draws `×`, `K.out` draws `·`. Canvas y points down: convert from math coordinates explicitly.

3D pattern used in the examples: orthographic projection `P(X,Y,Z)` with `yaw/pitch`, X right, Y into screen, Z up (right-handed); drag changes yaw/pitch (near side follows the pointer); buttons for front/side/top/reset views.

## 5. Testing
- `node test_deck.js deck.html shot_dir` : screenshots of every page, safety line, overlap, overflow, navigation zones, writing/erasing/whiteboard/export/save round-trip, clicks every demo step. Env `STEPWAIT=1200` shortens waits.
- `node check_steps.js deck.html` : steps through each page; every step is checked for bottom/right overflow and navigation zones.
- Always inspect the screenshots; automated checks cannot see wrapped formulas, wrong physics directions or ugly spacing.

## 6. Pitfalls (all hit before)
1. LaTeX in non-raw Python strings: `\t`, `\f`, `\b` become control characters. Use `r'...'`; when generating code through a shell heredoc, write files with a file tool instead.
2. Justified Chinese text with large formulas stretches words: the engine sets `text-justify: inter-word`; use left alignment for options and derivation lines.
3. Absolutely positioned boxes overlap when formulas make them taller: use a flowing container.
4. `file://` PNG export needs SVG as data URL (blob URLs taint the canvas).
5. Inline `<svg>` in slides breaks PNG export: add `data-lesson-vector` to your SVGs.
6. Old classroom browsers: see the compatibility red lines in `rules.md`.
7. Do not click "Save" in a page opened before regeneration.
8. When shipping, use the standalone build, or copy the player folder with the decks.
9. Blank-page teaching: figure placement must not overlap the stem; keep the answer box (if any) in a corner outside the navigation zones.
