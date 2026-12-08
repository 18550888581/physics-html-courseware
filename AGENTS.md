# Agent instructions

This repository contains an HTML courseware engine (PPT-style steps + interactive demos + handwriting board) and a
reusable Agent Skill.

When the user asks for classroom courseware, an interactive physics/STEM demo, or a lesson deck with live handwriting,
read and follow:

1. `skills/html-board-courseware/SKILL.md` (workflow and commands)
2. `skills/html-board-courseware/references/rules.md` (hard layout/content rules)
3. `skills/html-board-courseware/references/manual.md` (API and pitfalls)

Start new lessons from `skills/html-board-courseware/templates/new_lesson.py`, new demos from
`engine/demos/_template.js`. Always run `engine/test_deck.js` and `engine/check_steps.js` and inspect screenshots before
reporting a deck as finished. Do not commit generated build artifacts or `node_modules`.
