---
name: html-board-courseware
description: Build offline-capable single-file HTML physics (or any STEM) courseware that behaves like PPT (page flip, step-by-step reveal) plus 3D/2D interactive demos plus a smart-board style handwriting layer (pen, eraser, shapes, whiteboard, save ink back into the HTML, export PNG). Use when the user asks for an HTML/interactive lesson deck, classroom courseware with demos and live blackboard writing, or wants to add an interactive physics demo (canvas/3D) to such a deck.
---

# HTML courseware with board (PPT-style steps + interactive demos + handwriting)

One HTML file = slides (1920x1080 logical stage) + KaTeX formulas pre-rendered + optional canvas demos + a handwriting
engine. No server, no CDN; works offline on classroom smart boards.

## When to use
- The user wants a lesson/review deck that mixes explanation pages, worked-problem pages and interactive animations.
- The user wants teachers to write on the slides in class and keep the ink.
- The user wants a new interactive demo (3D drag-to-rotate, sliders, step buttons) embedded in a deck.

Do NOT use for decks that must be edited in PowerPoint.

## Repository layout (relative to the repo root)
- `engine/` : `board.js/board.css` (handwriting + navigation), `html_builder.py` (generator), `render_tex.js` (KaTeX), `demos/_kit.js` (demo skeleton), `demos/*.js` (examples), `test_deck.js`, `check_steps.js`.
- `skills/html-board-courseware/templates/new_lesson.py` : lesson script template.
- `skills/html-board-courseware/references/` : `manual.md` (API, workflow, pitfalls), `rules.md` (hard layout/content rules).
- `examples/` : two finished demo decks.

## Workflow
1. **Ask the teacher first** which parts are written on the board (use "blank pages") and which need animation. Only 3D or dynamic processes get animation.
2. Plan page count (<= 30 unless the teacher allows more) and give the plan before building when it is large.
3. Copy `templates/new_lesson.py`, edit content. Strings with backslashes must be raw strings `r'...'`.
4. Interactive demos: copy `engine/demos/_template.js`; write physics directions in comments (state the rule used, e.g. left-hand rule) and verify by screenshots.
5. Generate: `python -X utf8 your_lesson.py` (needs `npm install` in `engine/` once: katex, playwright-core).
6. Verify (mandatory): `node engine/test_deck.js <deck.html> <shot_dir>` and `node engine/check_steps.js <deck.html>`; fix every reported overflow / overlap / navigation-zone hit; then open the screenshots and LOOK at every page (line wraps, formulas, figure overlap, demo directions).
7. Ship: `python -X utf8 engine/html_builder.py --standalone in.html out.html` produces one self-contained file.

## Hard rules (summary — full text in `references/rules.md`)
- Blank-page layout for board teaching; answer/notes pages show everything directly.
- Derivations: one physical relation per line, short label first, "联立得/Combining:" last line.
- Never break a formula across lines; keep side-navigation zones (x < 115 and x > 1805, y 340-740 in slide px) empty.
- Notes pages need a frame: 2-4 titled cards, not a flat list.
- Use only high-school mathematics unless the teacher explicitly asks for more.
- Problems/figures must be reproduced exactly from the source material; never alter data or figures.

## Commands cheat sheet
```
cd engine && npm install
python -X utf8 ../skills/html-board-courseware/templates/new_lesson.py ./out.html
node test_deck.js out.html ./shots && node check_steps.js out.html
python -X utf8 html_builder.py --publish-player          # shared player folder (optional)
python -X utf8 html_builder.py --standalone out.html single.html
```
