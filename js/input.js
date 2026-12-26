'use strict';
// ---------------------------------------------------------------------------
// Keyboard + mouse input. `pressed` holds presses since the last game tick so
// quick taps/clicks are never lost. mouse.x/y are logical screen pixels,
// mouse.wx/wy the point in the world (kept up to date by the game camera).
// ---------------------------------------------------------------------------

const Input = (() => {
  const down = new Set();
  const pressed = new Set();
  const mouse = { x: W / 2, y: H / 2, wx: 0, wy: 0, inside: false, moved: false, wheel: 0 };
  let lastAimSource = 'mouse';
  const BLOCK = new Set([
    'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
    'ShiftLeft', 'ShiftRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Tab', 'Quote', 'Slash',
  ]);

  addEventListener('keydown', (e) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.add(e.code);
    down.add(e.code);
    if (e.code.startsWith('Arrow')) lastAimSource = 'keys';
    Sound.init();
  });
  addEventListener('keyup', (e) => down.delete(e.code));
  addEventListener('blur', () => down.clear());

  function toLogical(e) {
    const r = canvas.getBoundingClientRect();
    if (!r.width) return;
    mouse.x = ((e.clientX - r.left) / r.width) * W;
    mouse.y = ((e.clientY - r.top) / r.height) * H;
    mouse.inside = mouse.x >= 0 && mouse.x < W && mouse.y >= 0 && mouse.y < H;
  }

  addEventListener('mousemove', (e) => { toLogical(e); mouse.moved = true; lastAimSource = 'mouse'; });
  canvas.addEventListener('mousedown', (e) => {
    e.preventDefault();
    toLogical(e);
    const code = `Mouse${e.button}`;
    pressed.add(code);
    down.add(code);
    lastAimSource = 'mouse';
    Sound.init();
  });
  addEventListener('mouseup', (e) => down.delete(`Mouse${e.button}`));
  addEventListener('wheel', (e) => { mouse.wheel += Math.sign(e.deltaY); }, { passive: true });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  canvas.addEventListener('mouseleave', () => { mouse.inside = false; });

  const isDown = (c) => down.has(c);
  const axis = (neg, pos) => (isDown(pos) ? 1 : 0) - (isDown(neg) ? 1 : 0);

  function vec(x, y) {
    if (x && y) { const n = Math.SQRT1_2; return { x: x * n, y: y * n }; }
    return { x, y };
  }

  return {
    mouse,
    isDown,
    wasPressed: (...codes) => codes.some((c) => pressed.has(c)),
    move: () => vec(axis('KeyA', 'KeyD'), axis('KeyW', 'KeyS')),
    arrows: () => vec(axis('ArrowLeft', 'ArrowRight'), axis('ArrowUp', 'ArrowDown')),
    usingMouse: () => lastAimSource === 'mouse',
    firing: () => isDown('Mouse0') || isDown('ArrowLeft') || isDown('ArrowRight') || isDown('ArrowUp') || isDown('ArrowDown'),
    dashPressed: () => pressed.has('Space') || pressed.has('Mouse2') || pressed.has('ShiftLeft') || pressed.has('ShiftRight'),
    clicked: () => pressed.has('Mouse0'),
    confirm: () => pressed.has('Enter') || pressed.has('NumpadEnter') || pressed.has('Mouse0'),
    // drop buffered input when a menu opens, so a held trigger never clicks it
    flush: () => pressed.clear(),
    endTick: () => { pressed.clear(); mouse.wheel = 0; },
  };
})();

// is the mouse inside a logical-pixel rectangle?
function mouseIn(x, y, w, h) {
  const m = Input.mouse;
  return m.inside && m.x >= x && m.x < x + w && m.y >= y && m.y < y + h;
}
