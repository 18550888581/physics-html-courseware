# Hard rules for HTML board courseware (generic version)

## 1. Scope and content
- Page budget: at most 30 pages per lesson unless the teacher explicitly allows more (double periods). If the content does not fit, propose a plan first (must-teach / optional / homework; merge similar problems; put short solutions on the problem page; split long topics; drop duplicated examples; keep only truly dynamic demos).
- Knowledge range: high-school level only. Trigonometry: sin, cos, tan only. No calculus notation (derivative, integral, differential equations, limits), no vector cross products, no university terms (center-of-mass, vector potential, Lagrangian, complex numbers, determinants...). Directions of Lorentz/Ampere forces: left-hand rule; magnitudes `qvB`, `BIL`. Only use something extra when the teacher explicitly asks, and label it "extension".
- Self-check by grep after writing: `\cot`, cross-product notation, integral signs and words.
- Problems must match the source exactly: stems, data, options, answers, original figures (do not redraw, crop or annotate original figures). Draw your own vector figures only for analysis diagrams, next to the untouched original.

## 2. Page types (board-teaching layout)
- **Blank page**: stem/situation + figure + questions packed at the top (aim <= 40 % of page height), everything below is empty for the teacher to write. No hint text, no step-by-step reveal. Show only the sub-question being discussed (keep the common stem and the original figure).
- **Answer / notes page**: everything visible at once. Carry the problem information (original figure + givens). Multiple-choice: one option per line, red answer box at the end.
- Review-problem blank pages: one click shows the red "Answer: X" box, the next click flips to the explanation page.
- Animation only for 3D or dynamic processes. Interactive demo pages show only symbols, no numeric read-outs, and only step buttons (no instruction text).
- Cover: title, class, date. No "contents" page, no accumulated lesson counter.

## 3. Derivation style
- One physical relation per line, with a short label ("Horizontal:", "Vertical:", "By Newton's 2nd law:", "Geometry:"), the original form of the law (write `qE=ma`, `E=U/d`, not the simplified result), and a final line "Combining: ...".
- Do not join several formulas with commas on one line; do not chain equalities to the end.
- Mark calculation detail by importance: structural derivation first, only key intermediate quantities are evaluated numerically, then "Combining: ..." for the result.
- Impulse/momentum theorem: left side only force and time (`Ft`, `\sum F\Delta t`, `I`), right side only the momentum change (`mv-mv_0`). Never swap sides.
- Accumulated quantities with changing force/velocity (high-school form of calculus): divide the process into many very short intervals `\Delta t`, treat the force as constant in each, use averages with an overbar (`\overline{v}`), write `\sum F\Delta t`, then convert with `\overline{v}\Delta t=\Delta x`. One relation per line. Never write integral signs or `dv/dt`.

## 4. Typography and wrapping (check every page screenshot)
- Never break a formula in the middle; if a line does not fit, move the whole formula to the next line (or split into two lines, one complete relation each).
- One job per line: allow "description line" then "formula line"; do not interleave formula, description, wrapped description, formula.
- Sub-titles and method names are single lines (no orphan parentheses such as "(extension)").
- Keep parallel quantities (e.g. `v_x`, `v_y` decomposition) on one line.
- Letters and units are never split from each other.
- Figures never overlap text; keep >= 20 px between figure and text; shrink the figure instead of covering text.
- No content below 17.0 cm from the top (963 px) except the footer (the desk blocks the lower part in class).
- Answer pages: when space is plentiful loosen line/paragraph spacing (>= 0.5 line between lines, >= 1 line between sub-questions); avoid cramming into the upper half and leaving the lower half empty.
- Symbols in figures must be >= 28 px on the 1920-wide stage.
- Magnetic-field symbols: only `×` and `·`, no circles around them; the field exists everywhere, never cut holes for labels (use white halos).

## 5. Side navigation avoidance (hard)
The player has a vertical navigation column at the middle of the left and right edges. On a classroom board it covers about 110 px on each side of the 1920-px stage, vertically about 340-740 px. No text, formula, figure, demo canvas or button may enter these zones: content `left >= 115`, `right <= 1805`; full-page demos also leave side margins. `test_deck.js` and `check_steps.js` report "导航遮挡 (navigation overlap)" for violations.

## 6. Notes pages need a frame
A notes page is not a numbered list. Decide the frame first: 2-4 titled cards (title bar), content layered inside each card (core definition/formula in a highlighted box -> key points -> cautions/special cases). Parallel items left-right (e.g. two cases), progressive items top-bottom or linked by arrows. Conclusions and special cases form their own bar at top or bottom. Add small figures where possible.

## 7. Explanation pages for hard problems
- In-place walkthrough (optional): open with the full stem, first step collapses it to givens + unknowns; text and figure layers appear together; keep the original figure anchor, size and page number fixed; use `s.ink_phases = [1, ...]` so the teacher's ink from the question phase hides when the explanation layer starts.
- Particle-in-field geometry: show the construction order (perpendiculars -> center -> angles -> geometric equation) instead of a finished picture; for critical conditions show both sides and the equality case.
- Device lessons: knowledge cards use "red hint first, explanation second" (two steps per card).

## 8. Interactive demo rules
- Fixed palette: B blue `#1f5fd1`, force red `#d42020`, motion/current orange `#e07b00`, auxiliary/components green `#138a4a`.
- Fonts >= 30 px, line width >= 3 in logical canvas units; physical quantities in italic Times, Chinese text with `{cn:true}`.
- Every step adds one new thing. Default state must already be usable for teaching. Draggable handles + a button alternative; verify real pointer dragging, not only buttons.
- Write the physical direction derivation in code comments (right-handed axes, which rule gives which direction) and verify against the expected textbook answer by screenshots. If a direction disagrees with the answer, suspect the coordinate conversion first.
- 3D demos: orthographic projection is preferred for physics diagrams (end-on views must show a true circle; field direction toward the viewer is drawn as `·`, away as `×`). Back half of curves drawn thinner/lighter for depth.
- Compatibility red lines for old classroom browsers: no CSS `aspect-ratio`, `inset`, `:has()`; no `ctx.roundRect`, `ctx.reset`; no `?.`, `??`, `structuredClone`.

## 9. Process rules
- Keep `sid` of every slide stable across regenerations (ink is stored per sid and re-attached when regenerating).
- After regenerating a deck, never click "save" in an old already-open browser page (it would write the old version back).
- Verification is not optional: `test_deck.js` (final state), `check_steps.js` (every step; the opening step is usually the longest), then look at the screenshots yourself.
