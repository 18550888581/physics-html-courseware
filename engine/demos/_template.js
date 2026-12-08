// 按钮：① 第一步 | ② 第二步
// [template] interactive demo. Copy to <name>.js; the name in Deck.register must match d.demo/side_demo in the lesson script.
// 坐标：逻辑画布 cw×ch（题目页右侧用 700×615，整页演示用 1150×802），canvas 的 y 向下。
// 物理方向请在注释里写推导依据（右手系：x 右、y 上、z 垂直纸面向外）。
Deck.register('_template', root => Kit(root, {
  cw: 700, ch: 615,
  live: true,                                     // 需要持续动画时开启，S.t 为秒
  state: () => ({ a: 0, b: 0 }),
  reset: S => Object.assign(S, { a: 0, b: 0 }),   // 每次点步骤按钮先复位
  steps: [
    (S, K) => K.tween('a', 1, 700),               // ① 淡入磁感应强度 B
    (S, K) => { S.a = 1; K.tween('b', 1, 700); }, // ② 再淡入安培力 F
  ],
  draw(ctx, S, K) {
    const x = 350, y = 300;
    K.into(x, y, 26);                             // 导线，电流垂直纸面向里
    K.text('I', x + 48, y - 6, { size: 40 });
    K.flow([[60, 560], [640, 560]], 60);          // 示例：沿折线流动的电流点
    if (S.a > 0) { ctx.globalAlpha = S.a; K.arrow(x + 40, y, x + 200, y, '#1f5fd1', 5, 'B'); ctx.globalAlpha = 1; }
    // 电流 −ẑ、B = +x̂：F = (−ẑ)×x̂ = −ŷ，竖直向下（canvas y 增大）
    if (S.b > 0) { ctx.globalAlpha = S.b; K.arrow(x, y + 36, x, y + 190, '#d42020', 6, 'F', { dx: 34, dy: 0 }); ctx.globalAlpha = 1; }
  },
}));
