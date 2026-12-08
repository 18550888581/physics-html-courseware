# physics-html-courseware

**一份 HTML 课件，同时拥有 PPT 式翻页逐步、三维交互动画和希沃式课堂板书。**
演示与板书在同一份课件中完成，无需在 PPT 与 HTML 之间切换。

[在线体验](https://18550888581.github.io/physics-html-courseware/) ·
[示例一：复合场中的六个装置](https://18550888581.github.io/physics-html-courseware/examples/magnetism-devices.html) ·
[示例二：螺旋线与配速法](https://18550888581.github.io/physics-html-courseware/examples/helix-and-velocity-split.html)

![promo](docs/media/promo.gif)

> English: an open-source engine for single-file, offline HTML classroom courseware (physics / STEM): slide-style step
> reveal, drag-to-rotate 3D and 2D interactive demos, and a smart-board style handwriting layer (pen, eraser, shapes,
> whiteboard, save ink back into the HTML, export PNG). Includes two demo decks and a reusable Agent Skill so that AI
> coding agents (Claude Code, Codex, Devin, ...) can build new decks that follow the same rules.

## 为什么

| | |
|---|---|
| **动态交互** | 三维可拖动旋转的物理动画、滑条调参、步骤按钮；演示直接嵌在题目旁或整页播放 |
| **课堂板书** | 画笔（变速笔迹）、橡皮、图形、空白白板；板书按页保存，可存回课件 HTML 或导出图片 |
| **一个文件** | 公式在生成时用 KaTeX 预渲染并内联，断网可用，教室一体机双击即开；也支持共享播放器模式 |

![helix](docs/media/shot-helix.png)
![devices](docs/media/shot-devices.png)

## 快速开始

只想看效果：直接用浏览器打开 `examples/*.html`（或访问上面的在线地址）。

- 翻页：键盘 ← → / 空格 / 翻页笔；左右边缘有上一步、下一步、白板、页码按钮
- 书写：点击底部工具栏展开，选择画笔；三维演示可用鼠标拖动旋转

## 自己制作课件

```bash
cd engine
npm install                         # katex 0.19.1、playwright-core 1.65.1
python -X utf8 ../skills/html-board-courseware/templates/new_lesson.py ./out.html
node test_deck.js out.html ./shots  # 逐页截图 + 版式检查 + 板书/保存回读
node check_steps.js out.html        # 逐步检查
python -X utf8 html_builder.py --standalone out.html single.html   # 打成单文件
```

- 生成库 API、演示骨架、常见坑：[`skills/html-board-courseware/references/manual.md`](skills/html-board-courseware/references/manual.md)
- 版式与内容硬性规范（板书留白、推导一行一个关系、排版换行、两侧导航避让……）：[`references/rules.md`](skills/html-board-courseware/references/rules.md)
- 新演示从 `engine/demos/_template.js` 复制；`engine/demos/` 里有三维螺旋线、摆线、复合场装置等可参考的演示。

## 用 AI Agent 制作课件

仓库根的 `AGENTS.md` 指向 `skills/html-board-courseware/`，这是一个通用 Agent Skill（`SKILL.md` + `references/` + `templates/`），
Claude Code、Codex、Devin 等支持 `AGENTS.md` / Skill 的工具可以直接读取。把它复制到你的 agent 的 skills 目录即可：
告诉 agent“用 html-board-courseware 做一份××课件”，它会先问你哪些内容板书、哪些做动画，再生成、验证并检查截图。

## 目录结构

```
engine/                 引擎与生成库（board.js/css、html_builder.py、render_tex.js、测试脚本、演示）
  demos/                演示骨架 _kit.js、模板 _template.js 与示例演示
examples/               两份演示精简版课件（单文件）
docs/                   GitHub Pages 站点（index.html、examples/、media/）
skills/html-board-courseware/   通用 Agent Skill（SKILL.md、references/、templates/）
AGENTS.md  LICENSE  LICENSE-CONTENT
```

## 许可证

- 代码（`engine/`、`skills/` 等）：[MIT](LICENSE)
- 课件内容（`examples/`、`docs/` 中的课件、截图、视频）：[CC BY-NC 4.0](LICENSE-CONTENT)，署名、非商业使用
- 示例课件只含自编的知识讲解与动画页；不包含任何教辅或考试题目。
