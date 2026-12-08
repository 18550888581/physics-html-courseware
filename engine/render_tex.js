// 批量把 LaTeX 渲染成 KaTeX HTML：stdin 读 JSON 数组 [[latex, display], ...]，stdout 输出 HTML 数组
const katex = require('katex');
let buf = '';
process.stdin.setEncoding('utf8');
process.stdin.on('data', d => buf += d);
process.stdin.on('end', () => {
  const out = JSON.parse(buf).map(([tex, display]) => katex.renderToString(tex, { displayMode: !!display, throwOnError: true, output: 'html', strict: false }));
  process.stdout.write(JSON.stringify(out));
});
