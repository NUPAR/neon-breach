'use strict';
// ---------------------------------------------------------------------------
// World: the current map. Builds floors / props / lighting for each sector,
// owns collision, path-finding, destructible props and environmental hazards.
// ---------------------------------------------------------------------------
const GO = 8;            // feet offset: things stand on the ground at y + GO
const FC = 16;           // flow-field cell

const lightBuf = makeCanvas(VIEW.w, VIEW.h);
const lctx = lightBuf.getContext('2d');

// ---------------------------------------------------------------------------
// Floor painters: (g helper, width, height, purified?, rng, map)
// ---------------------------------------------------------------------------
function floorTools(p, w, h, rng) {
  const R = (a, b) => a + rng() * (b - a), RI = (a, b) => Math.floor(R(a, b + 1));
  return {
    R, RI,
    speckle(n, cols, sz = 1) { for (let i = 0; i < n; i++) p.r(R(0, w), R(0, h), RI(1, sz), 1, cols[RI(0, cols.length - 1)]); },
    crack(x, y, n, c) { for (let k = 0; k < n; k++) { p.r(x, y, 1, 1, c); x += RI(-1, 2); y += RI(-1, 1); } },
    puddle(x, y, rx, ry, c, hi) { p.ell(x, y, rx, ry, c); p.ell(x - rx * 0.2, y - ry * 0.2, rx * 0.7, ry * 0.6, mix(c, '#ffffff', 0.04)); p.r(x - rx * 0.4, y - ry * 0.35, rx * 0.5, 1, hi); p.r(x + rx * 0.1, y + ry * 0.3, rx * 0.3, 1, hi); },
    plant(x, y, n = 1) { const G = ['#2f7a45', '#3fae5a', '#7ee08a', '#1f5a34']; for (let i = 0; i < 18 * n; i++) p.r(x + R(-7, 7) * n, y + R(-6, 4) * n, RI(1, 2), RI(1, 3), G[RI(0, 3)]); if (rng() < 0.75) for (let i = 0; i < 2 + n; i++) p.r(x + R(-6, 6) * n, y + R(-6, 2) * n, 2, 2, ['#ff9ec8', '#ffe14d', '#ffffff', '#a8d8ff'][RI(0, 3)]); },
  };
}

function paintFloor(theme, w, h, pure, seed, map) {
  const p = new Px(w, h), rng = mulberry32(seed), T_ = THEME[theme], t = floorTools(p, w, h, rng), { R, RI } = t;
  // the purified palette: the same place, in daylight
  const c = pure ? { alley: ['#5a6a84', '#66789a', '#7a8cb0'], data: ['#4a7884', '#568a96', '#74aab4'], heights: ['#8aa88a', '#9abc98', '#c8d8b0'], archive: ['#5c7090', '#6a80a4', '#90a8c8'], tower: ['#9a9484', '#aaa494', '#c8c2ac'], core: ['#2a3458', '#34406a', '#d8b868'] }[theme] : [T_.floor, T_.floor2, T_.line];
  p.r(0, 0, w, h, c[0]);
  if (theme === 'alley') {
    for (let y = 0; y < h; y += 16) for (let x = (y / 16) % 2 ? -12 : 0; x < w; x += 24) { if (rng() < 0.5) p.r(x + 1, y + 1, 22, 14, mix(c[0], c[1], R(0.2, 0.9))); p.r(x, y, 24, 1, mix(c[0], '#000000', 0.25)); p.r(x, y, 1, 16, mix(c[0], '#000000', 0.25)); }
    t.speckle(w * h / 500, [c[2], mix(c[0], '#000000', 0.4)], 3);
    if (map) for (const row of map.lanes) { const y = row * CELL - 20; p.r(0, y, w, 72, mix(c[0], '#000000', 0.45)); t.speckle(0, [c[2]]); for (let i = 0; i < 260; i++) p.r(R(0, w), y + R(0, 72), RI(1, 4), 1, mix(c[0], '#000000', R(0.2, 0.6))); for (const q of [y, y + 70]) { p.r(0, q, w, 2, pure ? '#ffffff' : '#c8963a'); if (!pure) for (let i = 0; i < w / 7; i++) p.r(R(0, w), q + RI(0, 1), RI(1, 5), 1, mix(c[0], '#000000', 0.45)); } for (let x = 8; x < w; x += 44) p.poly([[x, y + 31], [x + 18, y + 31], [x + 24, y + 36], [x + 18, y + 41], [x, y + 41], [x + 6, y + 36]], pure ? '#ffe9a8' : '#77602c'); }
    for (let i = 0; i < w * h / 15000; i++) { const x = R(30, w - 30), y = R(40, h - 20); t.puddle(x, y, R(12, 34), R(4, 10), pure ? '#7aa8d8' : '#22231f', pure ? '#ffffff' : rng() < 0.5 ? '#b5542a' : '#9a8a60'); }
    for (let i = 0; i < w / 160; i++) { const x = R(60, w - 60), y = R(60, h - 40); p.ell(x, y, 13, 9, mix(c[0], '#000000', 0.5)); p.ell(x, y, 11, 7.4, c[2]); for (let k = -8; k <= 8; k += 4) p.r(x + k, y - 5, 2, 10, mix(c[0], '#000000', 0.5)); }
    for (let i = 0; i < 26; i++) t.crack(R(0, w), R(0, h), RI(12, 30), mix(c[0], '#000000', 0.55));
    if (!pure) for (let i = 0; i < 40; i++) p.r(R(20, w - 20), R(40, h - 20), RI(2, 5), RI(1, 3), ['#6a6252', '#7a4632', '#586052', '#8a7a52'][RI(0, 3)]);
  } else if (theme === 'data') {
    for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { p.r(x + 1, y + 1, 30, 30, rng() < 0.5 ? c[1] : c[0]); p.r(x + 1, y + 1, 30, 1, mix(c[1], '#ffffff', 0.08)); if (rng() < 0.22) for (let k = 5; k < 28; k += 4) p.r(x + 5, y + k, 22, 2, mix(c[0], '#000000', 0.45)); for (const [q, z] of [[3, 3], [28, 3], [3, 28], [28, 28]]) p.r(x + q, y + z, 1, 1, c[2]); }
    for (let i = 0; i < w * h / 9000; i++) { let x = Math.round(R(0, w) / 16) * 16, y = Math.round(R(0, h) / 16) * 16; const col = pure ? '#c8fff0' : rng() < 0.6 ? '#2f6a48' : '#4f6a4a'; p.r(x - 2, y - 2, 5, 5, col); for (let s = 0; s < 3; s++) { const hz = rng() < 0.5, len = RI(2, 7) * 16 * (rng() < 0.5 ? -1 : 1), nx = clamp(hz ? x + len : x, 0, w), ny = clamp(hz ? y : y + len, 0, h); p.r(Math.min(x, nx), Math.min(y, ny), Math.abs(nx - x) + 2, Math.abs(ny - y) + 2, col); x = nx; y = ny; } p.r(x - 2, y - 2, 6, 6, col); p.r(x, y, 2, 2, pure ? '#ffffff' : '#39ff88'); }
  } else if (theme === 'heights') {
    for (let y = 0; y < h; y += 48) for (let x = 0; x < w; x += 48) { const a = (x / 48 + y / 48) % 2; p.r(x, y, 48, 48, a ? c[0] : c[1]); p.r(x, y, 48, 1, c[2]); p.r(x, y, 1, 48, c[2]); let vx = x + R(4, 40), vy = y + R(4, 40); for (let k = 0; k < 22; k++) { p.r(vx, vy, 2, 1, mix(a ? c[0] : c[1], '#ffffff', 0.12)); vx = clamp(vx + R(-1, 3), x, x + 46); vy = clamp(vy + R(-1.4, 1.6), y, y + 47); } p.poly([[x, y - 5], [x + 5, y], [x, y + 5], [x - 5, y]], pure ? '#e8c860' : '#a8863a'); p.poly([[x, y - 3], [x + 3, y], [x, y + 3], [x - 3, y]], pure ? '#fff0b0' : '#e8c860'); }
    for (let i = 0; i < w * h / 50000; i++) { const x = R(80, w - 80), y = R(80, h - 60); t.puddle(x, y, 40, 15, pure ? '#5aa0e0' : '#4a5a58', '#c8f0ff'); for (let a = 0; a < 40; a++) { const q = (a / 40) * TAU; p.r(x + Math.cos(q) * 41 - 1, y + Math.sin(q) * 16 - 1, 3, 3, pure ? '#f0ead0' : '#c8b888'); } }
  } else if (theme === 'archive') {
    for (let y = 0; y < h; y += 24) { p.r(0, y, w, 1, mix(c[0], '#000000', 0.4)); for (let x = (y / 24) % 2 ? 0 : 32; x < w; x += 64) p.r(x, y, 1, 24, mix(c[0], '#000000', 0.4)); }
    for (let i = 0; i < w * h / 3000; i++) p.r(R(0, w), R(0, h), RI(2, 16), 1, rng() < 0.5 ? c[1] : c[2]);
    for (let i = 0; i < w / 60; i++) { let x = R(0, w), y = 0; const col = pure ? '#a8c0e0' : '#1f1e23'; while (y < h) { p.r(x, y, 3, 14, col); p.r(x, y, 1, 14, mix(col, '#ffffff', 0.12)); y += 14; x += RI(-1, 1) * 3; } }
    for (let i = 0; i < w * h / 9000; i++) { const x = R(20, w - 30), y = R(40, h - 20); p.r(x, y, 7, 9, pure ? '#fff8e0' : '#6a6558'); p.r(x + 1, y + 2, 5, 1, '#1a1a2a'); p.r(x + 1, y + 4, 4, 1, '#1a1a2a'); }
  } else if (theme === 'tower') {
    for (let y = 0; y < h; y += 40) for (let x = 0; x < w; x += 40) { p.r(x + 1, y + 1, 38, 38, rng() < 0.5 ? c[0] : c[1]); p.r(x, y, 40, 1, mix(c[0], '#000000', 0.35)); p.r(x, y, 1, 40, mix(c[0], '#000000', 0.35)); }
    t.speckle(w * h / 260, [c[2], mix(c[0], '#000000', 0.35)], 4);
    const hx = w / 2, hy = h / 2 + (map ? 10 : 24), r = map ? 84 : 78, pc = pure ? '#ffffff' : '#8a5a34';
    for (let a = 0; a < 720; a++) { const q = (a / 720) * TAU; if (Math.floor(a / 30) % 2) p.r(hx + Math.cos(q) * r - 1, hy + Math.sin(q) * r * 0.8 - 1, 3, 3, pc); }
    p.r(hx - 24, hy - 30, 9, 60, pc); p.r(hx + 15, hy - 30, 9, 60, pc); p.r(hx - 15, hy - 4, 30, 9, pc);
    for (let i = 0; i < w / 130; i++) { const x = R(40, w - 80), y = R(60, h - 60); p.r(x, y, 46, 26, '#15110d'); for (let k = 0; k < 5; k++) p.r(x + 2, y + 3 + k * 5, 42, 2, pure ? '#c8c2ac' : '#4c3834'); }
    for (let x = 0; x < w; x += 24) { p.poly([[x, h - 12], [x + 12, h - 12], [x + 4, h], [x - 8, h]], pure ? '#e8b84a' : '#6a4a14'); }
  } else {
    for (let x = 0; x < w; x += 16) p.r(x, 0, 1, h, x % 64 ? mix(c[0], c[2], 0.35) : c[2]);
    for (let y = 0; y < h; y += 16) p.r(0, y, w, 1, y % 64 ? mix(c[0], c[2], 0.35) : c[2]);
    for (let i = 0; i < w * h / 5000; i++) { const x = Math.round(R(0, w) / 16) * 16 + 1, y = Math.round(R(0, h) / 16) * 16 + 1, k = RI(1, 4); p.r(x, y, k * 16 - 1, 15, mix(c[0], pure ? '#ffe9a8' : '#ff5a3a', R(0.03, 0.13))); }
    for (let i = 0; i < w * h / 8000; i++) p.text('01ABCDEF9'.split('').sort(() => rng() - 0.5).join('').slice(0, RI(3, 8)), R(6, w - 40), R(10, h - 10), pure ? '#c8a858' : '#74301f');
    for (let i = 0; i < w * h / 26000; i++) { const x = R(20, w - 50), y = R(40, h - 40), z = RI(18, 34); p.r(x, y, z, z * 0.7, pure ? '#ffe9a8' : '#4a1c14'); p.r(x + 2, y + 2, z - 4, z * 0.7 - 7, pure ? '#8ab8e8' : '#251010'); p.ell(x + z * 0.5, y + z * 0.36, z * 0.14, z * 0.14, pure ? '#ffffff' : '#a8432c'); p.poly([[x + z * 0.3, y + z * 0.7 - 5], [x + z * 0.7, y + z * 0.7 - 5], [x + z * 0.5, y + z * 0.4]], pure ? '#ffffff' : '#a8432c'); }
  }
  if (pure) {
    const n = theme === 'core' ? 0 : w * h / (theme === 'heights' || theme === 'tower' ? 2600 : 4200);
    for (let i = 0; i < n; i++) t.plant(R(16, w - 16), rng() < 0.5 ? R(34, 60) : R(34, h - 10), R(0.7, 1.7));
    for (let i = 0; i < 30; i++) { const x = R(0, w), y = R(0, h); p.g.globalAlpha = 0.1; p.poly([[x, y], [x + 40, y], [x - 30, y + 150], [x - 90, y + 150]], '#fff4c8'); p.g.globalAlpha = 1; }
  }
  return p.c;
}

// ---------------------------------------------------------------------------
// Props: painted as a box with a top face and a front face (height z)
// ---------------------------------------------------------------------------
function paintBlock(w, h, z, top, front, o = {}) {
  const p = new Px(w, h + z + (o.up || 0)), u = o.up || 0;
  p.r(0, u, w, h, top); p.r(0, u, w, 1, mix(top, '#ffffff', 0.35)); p.r(0, u, 1, h, mix(top, '#ffffff', 0.18)); p.r(w - 1, u, 1, h, mix(top, '#000000', 0.3));
  p.r(0, u + h, w, z, front); p.r(0, u + h, w, 1, mix(top, '#ffffff', 0.5)); p.r(0, u + h + z - 2, w, 2, mix(front, '#000000', 0.45));
  return p;
}

const LIGHTBOX = { red: ['#dc4318', '#fff0d8', '#ff6a36'], bone: ['#ece2c6', '#2a211a', '#ffe6b0'], green: ['#2f6a48', '#eaf2d8', '#a8dc8a'], ink: ['#1a1712', '#ffc46a', '#ffb860'], pink: ['#f7dfe0', '#c2476e', '#ffb0c4'], iron: ['#161412', '#ff6a4a', '#ff4a2a'], lilac: ['#201d28', '#d0bcf0', '#a88ad8'], mint: ['#101a15', '#8fe09a', '#7ee08a'] };
const SIGNS = {
  alley: [['국수', 'bone'], ['전당포', 'red'], ['여관', 'ink'], ['24시', 'green'], ['대출', 'red'], ['노래방', 'ink'], ['공기 팝니다', 'bone'], ['철물점', 'green']],
  data: [['NODE 07', 'mint'], ['출입 통제', 'iron'], ['냉각 통로', 'mint']],
  heights: [['미라', 'pink'], ['오늘도 미소', 'bone'], ['맑은 공기', 'bone'], ['행복 1+1', 'pink']],
  archive: [['레테', 'lilac'], ['기억 삽니다', 'bone'], ['금고', 'lilac']],
  tower: [['넥서스', 'ink'], ['출입 금지', 'iron'], ['88층', 'ink']],
  core: [['동의함', 'iron'], ['영원히', 'bone'], ['아르젠트', 'iron']],
};

function paintProp(theme, kind, w, h, z, rng, solid) {
  const T_ = THEME[theme], R = (a, b) => a + rng() * (b - a), RI = (a, b) => Math.floor(R(a, b + 1));
  const lights = solid.lights;
  if (kind === '#') {
    const p = paintBlock(w, h, z, T_.wallT, T_.wall);
    if (z < 12) return p.c;
    for (let i = 0; i < w * h / 70; i++) p.r(R(1, w - 2), R(1, h - 2), RI(1, 5), 1, mix(T_.wallT, '#000000', R(0, 0.3)));
    if (theme === 'alley' || theme === 'tower') { for (let x = 6; x < w - 8; x += 12) if (rng() < 0.75) { const on = rng() < 0.45; p.r(x, h + 5, 7, 9, on ? pickR(rng, ['#ffb86a', '#ffd898', '#f0dcb0', '#e8d8a0']) : mix(T_.wall, '#000000', 0.55)); if (on) { p.r(x, h + 9, 7, 1, '#4a3420'); p.r(x + 3, h + 5, 1, 9, '#4a3420'); } } for (let x = 4; x < w; x += 40) if (rng() < 0.5) p.r(x, h + 1, 3, z - 2, mix(T_.wall, '#ffffff', 0.12)); if (w >= 64) for (let i = 0; i < w / 90; i++) { const x = R(4, w - 30); p.r(x, 5, 20, 12, mix(T_.wallT, '#000000', 0.35)); p.r(x + 2, 7, 16, 2, mix(T_.wallT, '#ffffff', 0.15)); p.r(x + 2, 11, 16, 2, mix(T_.wallT, '#ffffff', 0.1)); } } else if (theme === 'data') { for (let x = 3; x < w - 4; x += 10) { p.r(x, h + 4, 8, z - 9, '#07140f'); for (let y = h + 6; y < h + z - 7; y += 3) if (rng() < 0.7) p.r(x + RI(1, 5), y, 2, 1, rng() < 0.75 ? '#39ff88' : '#29f0ff'); } } else if (theme === 'heights') { p.r(0, h + 3, w, 2, '#e8c860'); p.r(0, h + z - 6, w, 1, '#e8c860'); for (let x = 5; x < w - 8; x += 16) { p.r(x, h + 7, 10, z - 15, '#e8d8b0'); p.r(x, h + 7, 4, z - 15, '#fff4d8'); } } else if (theme === 'archive') { for (let x = 2; x < w - 4; x += 8) for (let y = h + 3; y < h + z - 5; y += 7) { p.r(x, y, 7, 6, mix(T_.wall, '#ffffff', 0.08)); p.r(x + 2, y + 2, 3, 1, rng() < 0.12 ? '#ffe9a8' : '#4c4a56'); } } else { for (let y = h + 2; y < h + z; y += 4) for (let x = 0; x < w; x += 6) if (rng() < 0.5) p.r(x, y, RI(2, 6), 2, pickR(rng, ['#74301f', '#ff4a30', '#3a1510', '#c8b090'])); }
    if (theme === 'alley' && h > 20) { p.r(0, 0, w, 3, mix(T_.wallT, '#e8d8a8', 0.3)); for (let x = 22; x < w - 4; x += 34) p.r(x, 3, 1, h - 3, mix(T_.wallT, '#000000', 0.22)); if (w >= 90) { const x = w - 26; p.ell(x, h * 0.45 + 2, 10, 8, mix(T_.wallT, '#000000', 0.45)); p.ell(x, h * 0.45, 9, 7, '#8d8a7a'); p.ell(x - 1, h * 0.45 - 1, 6, 4.6, '#b9b39c'); p.r(x - 1, h * 0.45 - 2, 3, 2, '#6b685a'); } }
    if (w >= 96 && solid.sign !== false) { const n = Math.floor(w / 150) + 1; for (let i = 0; i < n; i++) { const [txt, box] = pickR(rng, SIGNS[theme]), [bg, fg, col] = LIGHTBOX[box], t = bakeText(txt, fg, 12, true), tw = t.width + 12, x = Math.round((w / n) * (i + 0.5) - tw / 2); if (x < 3 || x + tw > w - 3) continue; p.r(x + 2, h + 5, tw, 17, mix(T_.wall, '#000000', 0.5)); p.r(x, h + 3, tw, 17, bg); p.r(x, h + 3, tw, 1, mix(bg, '#ffffff', 0.35)); p.r(x, h + 18, tw, 2, mix(bg, '#000000', 0.35)); p.g.drawImage(t, x + 6, h + 5); lights.push({ dx: x + tw / 2, dy: h + 26, r: 88, c: col, a: 0.85, sign: tw }); } }
    return p.c;
  }
  if (kind === 'o') {
    const L = { alley: ['#9a968a', '#5c5a50'], data: ['#6e8a7c', '#33463d'], heights: ['#f0e8d8', '#b8a890'], archive: ['#5a5964', '#34333c'], tower: ['#a88a5a', '#5a4430'], core: ['#b8482e', '#571c12'] }[theme];
    const p = paintBlock(w, h, z, L[0], L[1]);
    if (theme === 'heights') { for (let x = 3; x < w - 4; x += 6) p.r(x, 3, 4, h - 6, '#d8c8a8'); } else for (let x = 0; x < w; x += 12) p.poly([[x, h + z - 2], [x + 6, h + z - 2], [x + 10, h + 2], [x + 4, h + 2]], theme === 'core' ? '#ffc2a0' : '#ffb82e');
    return p.outline(OUT).c;
  }
  if (kind === 'C') { const core = theme === 'core', a = core ? '#6a2a1e' : '#8a6238', b = core ? '#3f1711' : '#5c3e24'; const p = paintBlock(w, h, z, a, b); p.r(2, 2, w - 4, h - 4, mix(a, '#000000', 0.2)); p.line(3, 3, w - 4, h - 4, a, 2); p.line(w - 4, 3, 3, h - 4, a, 2); p.r(0, h + 1, w, 2, mix(b, '#ffffff', 0.15)); p.r(4, h + 5, w - 8, 5, '#1a1420'); p.text('NX', 7, h + 5, '#f0e2c4'); return p.outline(OUT).c; }
  if (kind === 'B') { const p = new Px(w, h + z); const m = w / 2; p.ell(m, h + z - 5, m - 1, 5, '#5a1420'); p.r(1, 6, w - 2, h + z - 11, '#c8283a'); p.r(1, 6, 4, h + z - 11, '#ff6a6a'); p.r(w - 5, 6, 4, h + z - 11, '#7a1424'); p.ell(m, 6, m - 1, 5, '#e84a5a'); p.ell(m, 6, m - 5, 3, '#7a1424'); p.r(1, 13, w - 2, 5, '#ffe14d'); for (let x = 2; x < w - 3; x += 6) p.r(x, 13, 3, 5, '#14121e'); lights.push({ dx: m, dy: 12, r: 30, c: '#ff5a3a', a: 0.4 }); return p.outline(OUT).c; }
  if (kind === 'R') { const p = new Px(w, h + z), m = w / 2, A = T_.neonA, Bc = T_.neonB; p.ell(m, h + z - 7, m - 1, 6, '#1a1830'); p.ell(m, h + z - 9, m - 4, 5, '#3a3f60'); p.poly([[m - 7, h + z - 10], [m - 4, 12], [m + 4, 12], [m + 7, h + z - 10]], '#2a2f4a'); p.poly([[m - 7, h + z - 10], [m - 4, 12], [m - 2, 12], [m - 3, h + z - 10]], '#7a86a8'); for (let y = 18; y < h + z - 14; y += 7) { p.r(m - 5, y, 10, 2, y % 2 ? A : Bc); } p.ell(m, 9, 8, 7, '#14121e'); p.ell(m, 9, 6, 5.4, A); p.ell(m, 9, 3, 2.6, '#ffffff'); p.r(m - 12, 5, 4, 8, '#5a6488'); p.r(m + 8, 5, 4, 8, '#5a6488'); p.r(m - 11, 7, 2, 4, Bc); p.r(m + 9, 7, 2, 4, Bc); lights.push({ dx: m, dy: 9, r: 90, c: A, a: 0.9 }, { dx: m, dy: h + z, r: 60, c: Bc, a: 0.6 }); return p.outline(OUT).c; }
  if (kind === 'J') { const p = paintBlock(w, h, z, '#a08c90', '#5e4a50'); p.ell(w / 2, h / 2, 9, 7, '#1a1028'); p.ell(w / 2, h / 2, 6, 5, '#ff2a8a'); p.ell(w / 2, h / 2, 3, 2, '#ffffff'); p.r(5, h + 4, w - 10, 3, '#ff8fc8'); lights.push({ dx: w / 2, dy: h / 2, r: 60, c: '#ff5aa8', a: 0.8 }); return p.outline(OUT).c; }
  if (kind === 'g' || kind === 'h') { const col = kind === 'g' ? '#29f0ff' : '#ff3344'; const p = paintBlock(w, h, z, mix('#120816', col, 0.35), mix('#120816', col, 0.2)); for (let y = 2; y < h + z; y += 5) for (let x = 2; x < w - 3; x += 7) if (rng() < 0.5) p.r(x, y, RI(2, 6), 1, mix(col, '#ffffff', R(0, 0.5))); p.r(0, h, w, 1, '#ffffff'); lights.push({ dx: w / 2, dy: h, r: 50, c: col, a: 0.45 }); return p.outline(col).c; }
  // --- theme props ---
  if (theme === 'alley') {
    if (kind === 'T') { const p = paintBlock(w, h, z, '#6a675a', '#2a2822'); for (let i = 0; i < Math.round(w / 32); i++) { const x = i * 32 + 3, col = i % 2 ? '#e8482a' : '#f0e4c4'; p.r(x, h + 2, 26, z - 5, mix(col, '#0a0906', 0.35)); p.r(x + 2, h + 4, 15, z - 10, mix(col, '#ffffff', 0.6)); for (let y = 0; y < 3; y++) for (let k = 0; k < 4; k++) p.r(x + 3 + k * 4, h + 6 + y * 6, 2, 4, pickR(rng, ['#ff3344', '#ffe14d', '#1d6bff', '#2fae5a'])); p.r(x + 20, h + 6, 4, 8, '#0a0614'); p.r(x + 21, h + 7, 2, 1, '#39ff88'); lights.push({ dx: x + 13, dy: h + z, r: 60, c: col, a: 0.75 }); p.r(x + 2, 4, 22, h - 8, '#55534a'); } return p.outline(OUT).c; }
    const p = new Px(w, h + z); const col = pickR(rng, ['#d8702a', '#d8d2c0', '#8a887c', '#3f5a48']); p.poly([[2, h - 4], [10, 4], [w - 12, 4], [w - 2, h - 4], [w - 2, h + z - 8], [2, h + z - 8]], col); p.poly([[2, h - 4], [w - 2, h - 4], [w - 2, h + z - 8], [2, h + z - 8]], mix(col, '#05030c', 0.4)); p.poly([[14, 8], [w - 16, 8], [w - 9, h - 6], [8, h - 6]], '#1f2624'); p.poly([[14, 8], [w * 0.45, 8], [w * 0.35, h - 6], [8, h - 6]], '#7c8a80'); p.r(w / 2 - 1, 8, 2, h - 14, col); p.r(4, h + 1, 9, 4, '#fff4c8'); p.r(w - 13, h + 1, 9, 4, '#fff4c8'); p.r(16, h + 3, w - 32, 3, '#0a0614'); p.r(6, h + z - 8, 14, 6, '#0a0a14'); p.r(w - 20, h + z - 8, 14, 6, '#0a0a14'); p.r(8, h + z - 4, 10, 2, '#6f6a5a'); p.r(w - 18, h + z - 4, 10, 2, '#6f6a5a'); lights.push({ dx: 10, dy: h + z, r: 34, c: '#fff4c8', a: 0.5 }, { dx: w - 10, dy: h + z, r: 34, c: '#fff4c8', a: 0.5 }); return p.outline(OUT).c;
  }
  if (theme === 'data') {
    if (kind === 'T') { const p = paintBlock(w, h, z, '#2a5048', '#0e201c'); for (let i = 0; i < Math.round(w / 32); i++) { const x = i * 32 + 2; p.r(x, h + 2, 28, z - 4, '#081410'); for (let y = 0; y < (z - 6) / 4; y++) { p.r(x + 2, h + 4 + y * 4, 24, 2, '#16302a'); for (let k = 0; k < 5; k++) if (rng() < 0.6) p.r(x + 3 + k * 4, h + 4 + y * 4, 2, 1, pickR(rng, ['#39ff88', '#39ff88', '#29f0ff', '#ffe14d'])); } p.r(x + 3, 5, 22, h - 10, '#1a3a34'); for (let y = 8; y < h - 7; y += 4) p.r(x + 5, y, 18, 1, '#3a6a60'); lights.push({ dx: x + 14, dy: h + z - 4, r: 46, c: '#39ff88', a: 0.5 }); } return p.outline(OUT).c; }
    const p = paintBlock(w, h, z, '#6a8a88', '#2c4644'); for (let i = 0; i < Math.round(w / 32); i++) { const cx = i * 32 + 16; p.ell(cx, h / 2, 12, 10, '#0c1f1c'); for (let k = 0; k < 6; k++) { const a = (k / 6) * TAU; p.line(cx, h / 2, cx + Math.cos(a) * 10, h / 2 + Math.sin(a) * 8, '#4a6a66', 2); } p.ell(cx, h / 2, 3, 3, '#29f0ff'); } p.r(4, h + 5, w - 8, 2, '#29f0ff'); lights.push({ dx: w / 2, dy: h + 8, r: 54, c: '#29f0ff', a: 0.55 }); return p.outline(OUT).c;
  }
  if (theme === 'heights') {
    if (kind === 'T') { const up = 26, p = paintBlock(w, h, z, '#dccfb8', '#a49478', { up }); p.r(3, up + 3, w - 6, h - 6, '#4a3a2c'); solid.up = up; for (let i = 0; i < Math.round(w / 32); i++) { const cx = i * 32 + 16; p.r(cx - 2, up - 2, 4, 16, '#8a5a6a'); for (const [dx, dy, r] of [[0, -8, 14], [-9, 0, 9], [9, 0, 9]]) { p.ell(cx + dx, up + dy - 2, r, r * 0.8, i % 2 ? '#e87a9a' : '#f0a0b4'); p.ell(cx + dx - 3, up + dy - 5, r * 0.55, r * 0.4, i % 2 ? '#ffc4d4' : '#ffdfe4'); } } p.r(0, up + h + 3, w, 2, '#e8c860'); lights.push({ dx: w / 2, dy: 0, r: 70, c: '#ff8fc8', a: 0.5 }); return p.outline(OUT).c; }
    const p = paintBlock(w, h, z, '#ece2cc', '#a8987c'); p.r(5, 5, w - 10, h - 10, '#5a807c'); p.r(7, 7, w - 14, h - 14, '#8fb4a8'); for (let i = 0; i < w / 10; i++) p.r(R(8, w - 14), R(8, h - 10), RI(4, 9), 1, '#ffffff'); p.r(0, h + 4, w, 2, '#e8c860'); lights.push({ dx: w / 2, dy: h / 2, r: 60, c: '#ffe6b8', a: 0.5 }); return p.outline(OUT).c;
  }
  if (theme === 'archive') {
    if (kind === 'T') { const p = paintBlock(w, h, z, '#4a4954', '#212026'); for (let i = 0; i < Math.round(w / 32); i++) { const x = i * 32 + 3; p.r(x, 3, 26, h - 3, '#14110c'); p.r(x + 1, 4, 24, h - 5, '#7a5a30'); p.r(x + 1, 4, 24, 3, '#f0cc84'); p.ell(x + 13, 12, 4, 4, '#d8a888'); p.r(x + 7, 16, 12, h - 18, '#4a4a6a'); p.r(x + 10, 11, 6, 2, '#a88ad8'); p.r(x + 20, 6, 3, 1, '#ffffff'); p.r(x + 2, h + 4, 22, 4, '#0a0e1e'); p.r(x + 4, h + 5, RI(6, 18), 2, '#9a4dff'); lights.push({ dx: x + 13, dy: h / 2 + 2, r: 44, c: '#ffc878', a: 0.6 }); } return p.outline(OUT).c; }
    const p = paintBlock(w, h, z, '#4c4852', '#28262c'); for (let x = 3; x < w - 6; x += 9) for (let y = h + 3; y < h + z - 5; y += 8) { p.r(x, y, 7, 6, '#3e3a42'); p.r(x + 2, y + 2, 3, 1, rng() < 0.3 ? '#ffe9a8' : '#8f8894'); } for (let i = 0; i < w / 12; i++) { const x = R(3, w - 12); p.r(x, R(4, h - 10), 9, 6, pickR(rng, ['#e8dcc0', '#b8a888', '#9a948a'])); } lights.push({ dx: w / 2, dy: h, r: 48, c: '#ffd98a', a: 0.6 }); return p.outline(OUT).c;
  }
  if (theme === 'tower') {
    if (kind === 'T') { const p = paintBlock(w, h, z, '#8a7a74', '#4a3a38'); for (let i = 0; i < Math.round(w / 32); i++) { const cx = i * 32 + 16; p.ell(cx, h / 2, 12, 10, '#1a1418'); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; p.line(cx, h / 2, cx + Math.cos(a) * 11, h / 2 + Math.sin(a) * 9, '#6a5a54', 1); } p.ell(cx, h / 2, 3, 3, '#ff8a1f'); } for (let y = h + 4; y < h + z - 4; y += 4) p.r(3, y, w - 6, 2, '#2a2024'); return p.outline(OUT).c; }
    const p = paintBlock(w, h, z, '#6a5a4c', '#30261f'); p.r(4, h + 4, w - 8, z - 10, '#14101e'); for (let i = 0; i < w / 9; i++) p.r(6 + i * 8, h + 6, 5, 3, pickR(rng, ['#ff8a1f', '#ffd24d', '#e8482a', '#43352a'])); p.ell(w / 2, h / 2, 11, 9, '#cfc6b4'); p.ell(w / 2 - 2, h / 2 - 2, 7, 5, '#f4eee0'); p.r(w / 2 - 1, h / 2 - 12, 2, 12, '#8f8676'); p.r(w / 2 - 2, h / 2 - 14, 4, 3, '#ff3344'); lights.push({ dx: w / 2, dy: h / 2 - 12, r: 40, c: '#ff3344', a: 0.5 }, { dx: w / 2, dy: h + z, r: 50, c: '#ff8a1f', a: 0.5 }); return p.outline(OUT).c;
  }
  const p = paintBlock(w, h, z, '#8a3020', '#3a1510'); for (let y = 3; y < h + z - 3; y += 4) for (let x = 3; x < w - 4; x += 5) if (rng() < 0.6) p.r(x, y, 3, 2, pickR(rng, ['#ff4a30', '#ffc2a0', '#f4e6cc', '#571c12', '#571c12'])); p.r(0, h, w, 1, '#ffc2a0'); lights.push({ dx: w / 2, dy: h, r: 60, c: '#ff4a2a', a: 0.6 }); return p.outline('#c8341c').c;
}
function pickR(rng, arr) { return arr[Math.floor(rng() * arr.length)]; }

const PROP_Z = { R: 40, '#': 30, T: 24, S: 18, o: 10, C: 14, B: 12, J: 12, g: 20, h: 20 };

// ---------------------------------------------------------------------------
class Solid {
  constructor(theme, kind, x, y, w, h, rng, low) {
    Object.assign(this, { theme, kind, x, y, w, h, z: low ? 6 : PROP_Z[kind], sign: !low, dead: false, off: false, flash: 0, lights: [], up: 0 });
    this.hp = kind === 'C' ? 10 : kind === 'B' ? 4 : kind === 'J' ? 22 : Infinity;
    this.img = paintProp(theme, kind, w, h, this.z, rng, this);
    this.sortY = y + h;
  }
  get active() { return !this.dead && !this.off; }
  hits(x, y, r) { const cx = clamp(x, this.x, this.x + this.w), cy = clamp(y, this.y, this.y + this.h); return dist2(x, y, cx, cy) < r * r; }
  draw(ctx, time, game) {
    if (this.dead) return;
    const X = Math.round(this.x), Y = Math.round(this.y - this.z - this.up);
    if (this.off) { ctx.globalAlpha = World.toggleWarn > 0 ? 0.25 + (Math.floor(time * 16) % 2) * 0.35 : 0.1; ctx.drawImage(this.img, X, Y); ctx.globalAlpha = 1; return; }
    const p = game && game.player;
    const hide = p && !p.dead && p.x > this.x - 6 && p.x < this.x + this.w + 6 && p.y + GO < this.y + this.h && p.y + 18 > Y && this.z > 12;
    if (hide) ctx.globalAlpha = 0.5;
    if ((this.kind === 'g' || this.kind === 'h') && World.toggleWarn > 0) ctx.globalAlpha = 0.5 + (Math.floor(time * 16) % 2) * 0.5;
    ctx.drawImage(this.img, X + (this.flash > 0 ? randInt(-1, 1) : 0), Y);
    ctx.globalAlpha = 1;
  }
}

// ---------------------------------------------------------------------------
const World = {
  w: VIEW.w, h: VIEW.h, theme: 'alley', kind: 'boss', solids: [], lights: [], hazards: [], spots: {}, weather: [], wind: 0, windT: 0, gustT: 12, toggleT: 8, toggleWarn: 0, pure: false,

  load(theme, kind, seed) {
    this.theme = theme; this.kind = kind; this.pure = false; this.purifyK = 0;
    this.solids = []; this.lights = []; this.hazards = []; this.spots = { N: [] };
    this.wind = 0; this.windT = 0; this.gustT = 12; this.toggleT = 8; this.toggleWarn = 0;
    const rng = mulberry32(seed * 7919 + (kind === 'boss' ? 5 : 1));
    if (kind === 'boss') this.buildBossRoom(theme, seed, rng); else this.buildField(theme, seed, rng);
    this.decals = makeCanvas(this.w, this.h); this.dctx = this.decals.getContext('2d');
    this.bakeLights();
    this.weather = makeWeather(theme, false);
    this.rebuildGrid();
  },

  buildField(theme, seed, rng) {
    const m = MAPS[theme], rows = m.rows;
    this.w = rows[0].length * CELL; this.h = rows.length * CELL;
    setArena(CELL + 2, CELL + 2, this.w - CELL - 2, this.h - CELL - 6);
    this.floor = paintFloor(theme, this.w, this.h, false, seed * 97, m);
    this.floorPure = null;
    const used = rows.map((r) => r.split('').map(() => false));
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if ('PREAQ'.includes(ch)) this.spots[ch] = { x: x * CELL + 16, y: y * CELL + 16 };
        if (ch === 'N') this.spots.N.push({ x: x * CELL + 16, y: y * CELL + 16 });
        if (!PROP_Z[ch] || used[y][x]) continue;
        if ('CBJR'.includes(ch)) { const s = ch === 'B' ? 18 : ch === 'R' ? 28 : 24, o = (CELL - s) / 2; this.solids.push(new Solid(theme, ch, x * CELL + o, y * CELL + o, s, s, rng)); continue; }
        let n = 1;
        while (x + n < row.length && row[x + n] === ch && n < 30) n++;
        const lowO = ch === 'o', edge = ch === '#';
        // merge identical runs on the rows below into one block
        const run = (r) => { if (!rows[r]) return false; for (let k = 0; k < n; k++) if (rows[r][x + k] !== ch || used[r][x + k]) return false; return rows[r][x + n] !== ch && (x === 0 || rows[r][x - 1] !== ch); };
        let rowsN = 1;
        if (!lowO) while (run(y + rowsN)) rowsN++;
        for (let j = 0; j < rowsN; j++) for (let k = 0; k < n; k++) used[y + j][x + k] = true;
        const bottom = edge && y + rowsN === rows.length && n > 4;
        this.solids.push(new Solid(theme, ch, x * CELL + (edge ? 0 : 1), y * CELL + (lowO ? 9 : 0), n * CELL - (edge ? 0 : 2), lowO ? 14 : CELL * rowsN, rng, bottom));
        x += n - 1;
      }
    });
    if (theme === 'core') for (const s of this.solids) if (s.kind === 'h') s.off = true;
    if (theme === 'alley') {
      const g = this.floor.getContext('2d'), q = mulberry32(seed * 7);
      for (const s of this.solids) for (const l of s.lights) if (l.sign) for (let j = 0; j < 58; j++) {
        const k = 1 - j / 58, x = s.x + l.dx, y = s.y + s.h + 3 + j; g.fillStyle = l.c;
        for (let n = 0; n < 4; n++) { const w = 3 + q() * l.sign * 0.4; g.globalAlpha = 0.3 * k * (q() < 0.55 ? 1 : 0.25); g.fillRect(Math.round(x - l.sign / 2 + q() * (l.sign - w) + (q() - 0.5) * 10 * (1 - k)), Math.round(y), Math.round(w), 1); }
      }
      g.globalAlpha = 1;
    }
    for (const row of m.lanes) this.hazards.push(new Traffic(row * CELL + 16));
    for (const [a, b, c, d, ph] of m.lasers) this.hazards.push(new LaserGate(a * CELL + 16, b * CELL + 16, c * CELL + 16, d * CELL + 16, ph));
    for (const s of this.solids) if (s.kind === 'J') this.hazards.push(new AdField(s));
    // street lamps & floor lights
    const cols = [THEME[theme].neonA, THEME[theme].neonB, '#fff0c8'];
    for (let i = 0; i < 26; i++) { const x = 60 + rng() * (this.w - 120), y = 60 + rng() * (this.h - 120); this.lights.push({ x, y, r: 60 + rng() * 60, c: cols[i % 3], a: theme === 'archive' ? 0.25 : 0.42 }); }
  },

  // one screen, no cover: the relay chamber
  buildBossRoom(theme, seed, rng) {
    this.w = VIEW.w; this.h = VIEW.h;
    setArena(12, 34, this.w - 12, this.h - 8);
    const deco = (cv, pure) => {
      const p = new Px(this.w, this.h); p.g.drawImage(cv, 0, 0);
      const T_ = THEME[theme], a = pure ? '#ffe9a8' : T_.neonA, b = pure ? '#a8ffd0' : T_.neonB;
      const wall = { lights: this.lights.length ? [] : [], sign: false };
      const side = pure ? '#4a5a6a' : T_.wall;
      p.r(0, 0, this.w, 34, side); p.g.drawImage(paintProp(theme, '#', this.w, 6, 28, mulberry32(seed * 31), wall), 0, 0);
      if (pure) { p.g.globalAlpha = 0.35; p.r(0, 0, this.w, 34, '#fff0d0'); p.g.globalAlpha = 1; }
      p.r(0, 34, this.w, 2, a); p.r(0, 34, 10, this.h, side); p.r(this.w - 10, 34, 10, this.h, side); p.r(10, 34, 2, this.h, b); p.r(this.w - 12, 34, 2, this.h, b); p.r(0, this.h - 7, this.w, 7, side); p.r(10, this.h - 8, this.w - 20, 2, a);
      // the relay itself, set into the back wall
      const cx = this.w / 2; p.poly([[cx - 40, 34], [cx + 40, 34], [cx + 30, 2], [cx - 30, 2]], '#12110d'); p.poly([[cx - 34, 32], [cx + 34, 32], [cx + 26, 5], [cx - 26, 5]], '#34322a'); p.ell(cx, 18, 13, 11, '#0b0a08'); p.ell(cx, 18, 10, 8.5, a); p.ell(cx, 18, 6, 5, '#ffffff'); p.r(cx - 26, 10, 8, 2, b); p.r(cx + 18, 10, 8, 2, b); p.r(cx - 28, 24, 8, 2, b); p.r(cx + 20, 24, 8, 2, b);
      for (let r = 46; r < 150; r += 34) for (let q = 0; q < 200; q++) { const t = (q / 200) * Math.PI; if (q % 8 < 5) p.r(cx + Math.cos(t) * r * 1.5, 36 + Math.sin(t) * r, 2, 1, mix(pure ? '#ffffff' : a, pure ? '#ffe9a8' : T_.floor, 0.55)); }
      return p.c;
    };
    this.floor = deco(paintFloor(theme, this.w, this.h, false, seed * 131, null), false);
    this.floorPure = deco(paintFloor(theme, this.w, this.h, true, seed * 131, null), true);
    const A = THEME[theme];
    this.lights.push({ x: this.w / 2, y: 30, r: 150, c: A.neonA, a: 0.7 }, { x: 20, y: 90, r: 90, c: A.neonB, a: 0.5 }, { x: this.w - 20, y: 90, r: 90, c: A.neonB, a: 0.5 }, { x: 60, y: this.h - 30, r: 100, c: A.neonA, a: 0.4 }, { x: this.w - 60, y: this.h - 30, r: 100, c: A.neonA, a: 0.4 }, { x: this.w / 2, y: this.h / 2 + 20, r: 170, c: '#ded2b8', a: 0.35 });
    this.spots.P = { x: this.w / 2, y: this.h - 50 };
  },

  bakeLights() {
    const c = makeCanvas(this.w, this.h), g = c.getContext('2d');
    g.fillStyle = this.kind === 'boss' ? THEME[this.theme].bossAmb : THEME[this.theme].amb;
    g.fillRect(0, 0, this.w, this.h);
    g.globalCompositeOperation = 'lighter';
    const put = (x, y, r, col, a) => { g.globalAlpha = a; const s = glowSprite(col, r); g.drawImage(s, x - s.r, y - s.r); };
    for (const l of this.lights) put(l.x, l.y, l.r, l.c, l.a);
    for (const s of this.solids) if (s.active) for (const l of s.lights) put(s.x + l.dx, s.y - s.z - s.up + l.dy, l.r, l.c, l.a);
    this.lightMap = c;
  },

  // --- collision ---------------------------------------------------------------
  at(x, y, r = 1) { for (const s of this.solids) if (s.active && s.hits(x, y, r)) return s; return null; },
  push(e, r) {
    for (const s of this.solids) {
      if (!s.active) continue;
      const gx = e.x, gy = e.y + GO;
      const cx = clamp(gx, s.x, s.x + s.w), cy = clamp(gy, s.y, s.y + s.h);
      const dx = gx - cx, dy = gy - cy, d2 = dx * dx + dy * dy;
      if (d2 >= r * r) continue;
      if (d2 > 0.0001) { const d = Math.sqrt(d2), k = (r - d) / d; e.x += dx * k; e.y += dy * k; e.bumped = true; } else {
        const l = gx - s.x, rr = s.x + s.w - gx, t = gy - s.y, b = s.y + s.h - gy, m = Math.min(l, rr, t, b);
        if (m === l) e.x = s.x - r; else if (m === rr) e.x = s.x + s.w + r; else if (m === t) e.y = s.y - r - GO; else e.y = s.y + s.h + r - GO;
        e.bumped = true;
      }
    }
  },
  blocked(x0, y0, x1, y1) {
    y0 += GO; y1 += GO;
    for (const s of this.solids) {
      if (!s.active) continue;
      let t0 = 0, t1 = 1; const dx = x1 - x0, dy = y1 - y0; let hit = true;
      for (const [d, o, a, b] of [[dx, x0, s.x, s.x + s.w], [dy, y0, s.y, s.y + s.h]]) {
        if (Math.abs(d) < 1e-6) { if (o < a || o > b) { hit = false; break; } } else { let u = (a - o) / d, v = (b - o) / d; if (u > v) [u, v] = [v, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, v); if (t0 > t1) { hit = false; break; } }
      }
      if (hit) return s;
    }
    return null;
  },
  hitSolid(s, dmg, game) {
    if (s.hp === Infinity) return;
    s.hp -= dmg; s.flash = 0.08;
    if (s.hp > 0 || s.dead) return;
    s.dead = true;
    const cx = s.x + s.w / 2, cy = s.y + s.h / 2;
    this.rebuildGrid(); this.bakeLights();
    if (s.kind === 'B') game.barrelBlast(cx, cy);
    else { game.explode(cx, cy - 6, s.kind === 'J' ? ['#ff8fc8', '#ffffff', '#8a7aa8'] : ['#8a6238', '#c89a5a', '#5c3e24'], 16, 1.1); Sound.sfx('crate'); if (s.kind === 'C' && Math.random() < 0.55) game.spawnShards(cx, cy, randInt(2, 5)); else if (s.kind === 'C' && Math.random() < 0.12) game.spawnHeal(cx, cy); }
  },

  // --- path-finding: BFS distance fields over 16px cells --------------------------
  rebuildGrid() {
    this.gw = Math.ceil(this.w / FC); this.gh = Math.ceil(this.h / FC);
    this.grid = new Uint8Array(this.gw * this.gh);
    for (let y = 0; y < this.gh; y++) for (let x = 0; x < this.gw; x++) if (this.at(x * FC + 8, y * FC + 8, 8)) this.grid[y * this.gw + x] = 1;
    this.flow = null; this.flowT = 0; this.gridV = (this.gridV || 0) + 1;
  },
  cell(x, y) { return clamp(Math.floor((y + GO) / FC), 0, this.gh - 1) * this.gw + clamp(Math.floor(x / FC), 0, this.gw - 1); },
  field(x, y) {
    const f = new Int16Array(this.gw * this.gh).fill(-1), q = [this.cell(x, y)], gw = this.gw;
    f[q[0]] = 0;
    for (let i = 0; i < q.length; i++) {
      const c = q[i], cx = c % gw, cy = (c / gw) | 0, d = f[c] + 1;
      if (cx > 0 && f[c - 1] < 0 && !this.grid[c - 1]) { f[c - 1] = d; q.push(c - 1); }
      if (cx < gw - 1 && f[c + 1] < 0 && !this.grid[c + 1]) { f[c + 1] = d; q.push(c + 1); }
      if (cy > 0 && f[c - gw] < 0 && !this.grid[c - gw]) { f[c - gw] = d; q.push(c - gw); }
      if (cy < this.gh - 1 && f[c + gw] < 0 && !this.grid[c + gw]) { f[c + gw] = d; q.push(c + gw); }
    }
    return f;
  },
  // point to walk to next when following a field
  step(f, x, y) {
    const c = this.cell(x, y), gw = this.gw, cx = c % gw, cy = (c / gw) | 0;
    let best = null, bd = f[c] < 0 ? 9999 : f[c];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = cx + dx, ny = cy + dy;
      if (nx < 0 || ny < 0 || nx >= gw || ny >= this.gh) continue;
      const n = ny * gw + nx;
      if (f[n] < 0 || this.grid[n]) continue;
      if (dx && dy && (this.grid[cy * gw + nx] || this.grid[ny * gw + cx])) continue;
      const v = f[n] + (dx && dy ? 0.4 : 0);
      if (v < bd) { bd = v; best = { x: nx * FC + 8, y: ny * FC + 8 - GO }; }
    }
    return best;
  },
  freeSpot(px, py, minD, maxD = 9999, margin = 14) {
    for (let i = 0; i < 60; i++) {
      const x = rand(ARENA.x0 + margin, ARENA.x1 - margin), y = rand(ARENA.y0 + margin, ARENA.y1 - margin), d = dist(x, y, px, py);
      if (d < minD || d > maxD || this.at(x, y + GO, margin)) continue;
      if (this.flow && this.flow[this.cell(x, y)] < 0) continue;
      return { x, y };
    }
    return { x: clamp(px + (px > ARENA.cx ? -minD : minD), ARENA.x0 + 20, ARENA.x1 - 20), y: clamp(py, ARENA.y0 + 20, ARENA.y1 - 20) };
  },

  update(dt, game) {
    const p = game.player;
    if ((this.flowT -= dt) <= 0) { this.flowT = 0.2; this.flow = this.field(p.x, p.y); }
    for (const s of this.solids) if (s.flash > 0) s.flash -= dt;
    for (const hz of this.hazards) hz.update(dt, game);
    for (const w of this.weather) w.update(dt);
    if (this.theme === 'tower' && this.kind === 'field') {
      this.gustT -= dt;
      if (this.gustT <= 0) { this.gustT = rand(13, 18); this.windT = 3.4; this.windDir = Math.random() < 0.5 ? -1 : 1; Sound.sfx('gust'); }
      if (this.windT > 0) { this.windT -= dt; this.wind = this.windDir * 62 * Math.min(1, this.windT, 3.4 - this.windT + 0.15); } else this.wind = 0;
    }
    if (this.theme === 'core' && this.kind === 'field') {
      this.toggleT -= dt;
      this.toggleWarn = this.toggleT < 1.3 ? this.toggleT : 0;
      if (this.toggleT <= 0) {
        this.toggleT = 9; this.toggleWarn = 0;
        for (const s of this.solids) if (s.kind === 'g' || s.kind === 'h') s.off = !s.off;
        this.rebuildGrid(); this.bakeLights(); Sound.sfx('glitch'); game.glitchT = Math.max(game.glitchT, 0.12);
      }
    }
  },

  // --- drawing -------------------------------------------------------------------
  drawFloor(ctx, cam, time) {
    const v = VIEW;
    ctx.drawImage(this.pure ? this.floorPure : this.floor, cam.x, cam.y, v.w, v.h, cam.x, cam.y, v.w, v.h);
    if (this.purifyK > 0 && !this.pure && this.floorPure) { const w = Math.round(this.w * this.purifyK); if (w > 0) ctx.drawImage(this.floorPure, 0, 0, w, this.h, 0, 0, w, this.h); }
    if (!this.pure) ctx.drawImage(this.decals, cam.x, cam.y, v.w, v.h, cam.x, cam.y, v.w, v.h);
    for (const hz of this.hazards) if (hz.drawUnder) hz.drawUnder(ctx, time);
  },
  // multiply the baked light map + moving lights over the world buffer
  drawLighting(ctx, cam, lights) {
    const g = lctx, v = VIEW;
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    if (this.pure) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, v.w, v.h); } else g.drawImage(this.lightMap, cam.x, cam.y, v.w, v.h, 0, 0, v.w, v.h);
    if (this.purifyK > 0 && !this.pure) { g.fillStyle = '#ffffff'; g.fillRect(0, 0, Math.round(this.w * this.purifyK - cam.x), v.h); }
    g.globalCompositeOperation = 'lighter';
    for (const l of lights) {
      const x = l.x - cam.x, y = l.y - cam.y;
      if (x < -l.r || y < -l.r || x > v.w + l.r || y > v.h + l.r) continue;
      g.globalAlpha = Math.min(1, l.a); const s = glowSprite(l.c, l.r); g.drawImage(s, Math.round(x - s.r), Math.round(y - s.r));
    }
    ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(lightBuf, 0, 0);
    ctx.restore();
  },
  drawOver(ctx, cam, time) {
    for (const hz of this.hazards) if (hz.drawOver) hz.drawOver(ctx, time);
    for (const w of this.weather) w.draw(ctx, cam, time);
    if (this.wind) { ctx.globalAlpha = Math.min(0.5, Math.abs(this.wind) / 90); for (let i = 0; i < 40; i++) { const s = Math.sign(this.wind), x = cam.x + (((i * 97 + s * time * (500 + (i % 5) * 60)) % (VIEW.w + 80)) + VIEW.w + 80) % (VIEW.w + 80) - 40; pxRect(ctx, x, cam.y + (i * 53) % VIEW.h, 22 + (i % 4) * 8, 1, '#ffe0c0'); } ctx.globalAlpha = 1; }
  },
  scorch(x, y, r, c = '#05030c') { const g = this.dctx; if (!g) return; for (let i = 0; i < r * 3; i++) { const a = rand(0, TAU), d = Math.sqrt(Math.random()) * r; g.globalAlpha = 0.28 * (1 - d / r) + 0.05; g.fillStyle = c; g.fillRect(Math.round(x + Math.cos(a) * d), Math.round(y + Math.sin(a) * d * 0.6), randInt(1, 4), randInt(1, 2)); } g.globalAlpha = 1; },
  debris(x, y, cols, n = 6) { const g = this.dctx; if (!g) return; g.globalAlpha = 0.8; for (let i = 0; i < n; i++) { g.fillStyle = pick(cols); g.fillRect(Math.round(x + rand(-12, 12)), Math.round(y + rand(-5, 8)), randInt(1, 3), randInt(1, 2)); } g.globalAlpha = 1; },
  setPure() { this.pure = true; this.purifyK = 1; this.weather = makeWeather(this.theme, true); },
};

// ---------------------------------------------------------------------------
// Hazards
// ---------------------------------------------------------------------------
class Traffic {
  constructor(y) { this.y = y; this.cd = rand(6, 9); this.warn = 0; this.car = null; this.sprite = Traffic.paint(); }
  static paint() { if (Traffic.s) return Traffic.s; const p = new Px(112, 44); p.poly([[4, 22], [18, 8], [78, 6], [104, 18], [109, 28], [104, 36], [8, 36]], '#c8371a'); p.poly([[18, 8], [78, 6], [104, 18], [10, 20]], '#f2764a'); p.poly([[34, 10], [72, 9], [86, 18], [30, 19]], '#1f2624'); p.poly([[34, 10], [50, 10], [44, 19], [30, 19]], '#8a988c'); p.r(12, 26, 88, 3, '#f0e4c8'); p.r(102, 21, 6, 5, '#fff8d0'); p.r(4, 22, 4, 8, '#ff3344'); p.r(20, 36, 18, 4, '#ffd08a'); p.r(76, 36, 18, 4, '#ffd08a'); p.text('NEXUS XPRESS', 32, 30, '#ffffff'); return (Traffic.s = p.outline(OUT).spr()); }
  update(dt, game) {
    if (this.car) {
      const c = this.car, p = game.player; c.x += c.v * dt;
      if (Math.random() < 0.8) game.particles.push({ x: c.x - Math.sign(c.v) * 56, y: this.y + rand(-6, 14), vx: -c.v * 0.1, vy: 0, life: 0.35, max: 0.35, color: pick(['#ff5a26', '#ffd08a']), size: 2 });
      const hit = (e, r) => Math.abs(e.x - c.x) < 52 + r && Math.abs(e.y + 4 - this.y) < 16 + r * 0.6;
      if (hit(p, p.r)) game.hurtPlayer('car');
      for (const e of game.enemies) if (!e.dead && !e.phased && !e.isBoss && !c.done.has(e) && hit(e, e.r)) { c.done.add(e); e.hurt(26 * game.threat, game); e.vx += c.v * 0.6; }
      if (c.x < -120 || c.x > World.w + 120) { this.car = null; this.cd = rand(9, 14); }
    } else if (this.warn > 0) { this.warn -= dt; if (this.warn <= 0) { const d = this.dir; this.car = { x: d > 0 ? -80 : World.w + 80, v: d * 620, done: new Set() }; Sound.sfx('car'); } } else if ((this.cd -= dt) <= 0) { this.warn = 1.3; this.dir = Math.random() < 0.5 ? 1 : -1; if (Math.abs(game.player.y - this.y) < 150) Sound.sfx('horn'); }
  }
  drawUnder(ctx, time) { if (this.warn <= 0 || Math.floor(time * 10) % 2) return; ctx.globalAlpha = 0.35; pxRect(ctx, 0, this.y - 20, World.w, 42, '#ff3344'); ctx.globalAlpha = 1; for (let x = 20; x < World.w; x += 60) for (let i = 0; i < 9; i++) pxRect(ctx, x + this.dir * i, this.y - 8 + i, 3, 17 - i * 2, '#ffe14d'); }
  get sortY() { return this.y + 14; }
  draw(ctx) { if (!this.car) return; drawShadow(ctx, this.car.x, this.y + 18, 54, 8, 0.5); drawSprite(ctx, this.sprite, this.car.x, this.y - 6, false, this.car.v < 0); }
  lights(out) { if (this.car) { out.push({ x: this.car.x + Math.sign(this.car.v) * 90, y: this.y, r: 90, c: '#fff4c8', a: 0.9 }, { x: this.car.x, y: this.y, r: 70, c: '#ff7a4a', a: 0.7 }); } }
}

class LaserGate {
  constructor(x0, y0, x1, y1, ph) { Object.assign(this, { x0, y0, x1, y1, t: ph, tick: 0 }); }
  get on() { return this.t % 4.4 > 2.7; }
  get warn() { const k = this.t % 4.4; return k > 2.1 && k <= 2.7; }
  update(dt, game) {
    this.t += dt; if (!this.on) return;
    const p = game.player;
    if (segDist(p.x, p.y + 4, this.x0, this.y0, this.x1, this.y1) < 5 + p.r) game.hurtPlayer('laser');
    if ((this.tick -= dt) <= 0) { this.tick = 0.25; for (const e of game.enemies.slice()) if (!e.dead && !e.phased && !e.isBoss && segDist(e.x, e.y + 4, this.x0, this.y0, this.x1, this.y1) < 5 + e.r) e.hurt(2.5 * game.threat, game); }
  }
  drawOver(ctx, time) {
    for (const [x, y] of [[this.x0, this.y0], [this.x1, this.y1]]) { pxRect(ctx, x - 5, y - 9, 10, 14, '#0a0a14'); pxRect(ctx, x - 4, y - 8, 8, 12, '#5a6488'); pxRect(ctx, x - 2, y - 5, 4, 4, this.on ? '#ffffff' : this.warn && Math.floor(time * 16) % 2 ? '#ff3344' : '#7a1420'); }
    if (this.warn) { for (let i = 0; i < 1; i += 0.04) if (Math.floor(time * 20 + i * 25) % 2) pxRect(ctx, lerp(this.x0, this.x1, i), lerp(this.y0, this.y1, i) - 3, 1, 1, '#ff3344'); }
    if (this.on) { pxLine(ctx, this.x0, this.y0 - 3, this.x1, this.y1 - 3, '#ff3344', 5); pxLine(ctx, this.x0, this.y0 - 3, this.x1, this.y1 - 3, Math.floor(time * 30) % 2 ? '#ffffff' : '#ffb0b8', 2); }
  }
  lights(out) { if (this.on) for (let i = 0; i <= 1; i += 0.25) out.push({ x: lerp(this.x0, this.x1, i), y: lerp(this.y0, this.y1, i), r: 46, c: '#ff3344', a: 0.7 }); }
}

// Mira's ad projector: inside the hologram you slow down and her fans speed up
class AdField {
  constructor(s) { this.s = s; this.x = s.x + s.w / 2; this.y = s.y + s.h / 2; this.r = 84; this.adI = randInt(0, 3); }
  update(dt, game) {
    if (this.s.dead) return;
    const p = game.player;
    if (dist2(p.x, p.y, this.x, this.y) < this.r * this.r) p.slowT = 0.1;
    for (const e of game.enemies) if (!e.isBoss && !e.dead && dist2(e.x, e.y, this.x, this.y) < this.r * this.r) e.hype = 0.3;
  }
  drawUnder(ctx, time) {
    if (this.s.dead) return;
    ctx.globalAlpha = 0.13 + Math.sin(time * 3) * 0.03; pxCircle(ctx, this.x, this.y, this.r, '#ff5aa8'); ctx.globalAlpha = 0.55; pxRing(ctx, this.x, this.y, this.r, '#ff8fc8'); pxRing(ctx, this.x, this.y, (time * 40) % this.r, '#ff8fc8'); ctx.globalAlpha = 1;
  }
  drawOver(ctx, time) {
    if (this.s.dead) return;
    const t = ['SMILE!', 'BUY NOW', 'YOU ARE HAPPY', 'LOVE MIRA'][Math.floor(time / 2 + this.adI) % 4];
    ctx.globalAlpha = Math.floor(time * 12) % 9 ? 0.85 : 0.3; drawText(ctx, t, this.x, this.y - 50 + Math.sin(time * 2) * 3, '#ffd0ec', 2, 'center'); drawHeart(ctx, this.x, this.y - 32 + Math.sin(time * 2) * 3, '#ff2a8a', 2); ctx.globalAlpha = 1;
  }
  lights(out) { if (!this.s.dead) out.push({ x: this.x, y: this.y, r: this.r, c: '#ff5aa8', a: 0.5 }); }
}

function drawHeart(ctx, x, y, color, s = 1) {
  x = Math.round(x); y = Math.round(y);
  const R = (a, b, w, h) => pxRect(ctx, x + a * s, y + b * s, w * s, h * s, color);
  R(-3, -2, 2, 1); R(1, -2, 2, 1); R(-4, -1, 8, 2); R(-3, 1, 6, 1); R(-2, 2, 4, 1); R(-1, 3, 2, 1);
}

// ---------------------------------------------------------------------------
// Weather: screen-space particles, wrapped around the camera
// ---------------------------------------------------------------------------
class Weather {
  constructor(n, o) { Object.assign(this, o); this.p = Array.from({ length: n }, () => ({ x: rand(0, VIEW.w), y: rand(0, VIEW.h), s: rand(0.7, 1.3), o: rand(0, TAU) })); }
  update(dt) { for (const d of this.p) { d.x += this.vx * d.s * dt; d.y += this.vy * d.s * dt; d.o += dt; if (d.y > VIEW.h) d.y -= VIEW.h; if (d.y < 0) d.y += VIEW.h; if (d.x < 0) d.x += VIEW.w; if (d.x > VIEW.w) d.x -= VIEW.w; } }
  draw(ctx, cam, time) {
    for (const d of this.p) {
      // parallax with the camera so it feels like depth, not a screen overlay
      const x = cam.x + (((d.x - cam.x * d.s) % VIEW.w) + VIEW.w) % VIEW.w, y = cam.y + (((d.y - cam.y * d.s) % VIEW.h) + VIEW.h) % VIEW.h;
      this.paint(ctx, x, y, d, time);
    }
    ctx.globalAlpha = 1;
  }
}
function makeWeather(theme, pure) {
  const motes = (n, cols, vy = -10) => new Weather(n, { vx: 4, vy, paint: (c, x, y, d) => { const a = Math.sin(d.o * 2); if (a < -0.2) return; c.globalAlpha = 0.4 + a * 0.4; pxRect(c, x + Math.sin(d.o) * 6, y, d.s > 1.1 ? 2 : 1, d.s > 1.1 ? 2 : 1, cols[d.o * 10 % cols.length | 0]); } });
  const rain = (n, vy, col, a) => new Weather(n, { vx: -vy * 0.22, vy, paint: (c, x, y, d) => { c.globalAlpha = a; pxRect(c, x, y, 1, 7, col); pxRect(c, x + 1, y - 5, 1, 5, col); if (d.s > 1.24) { c.globalAlpha = a * 0.8; pxRect(c, x - 2, y + 9, 5, 1, col); } } });
  if (pure) return [motes(70, ['#ffe9a8', '#a8ffd0', '#ffffff'])].concat(theme === 'alley' ? [rain(60, 260, '#d8f0ff', 0.4)] : []);
  switch (theme) {
    case 'alley': return [rain(130, 430, '#d8ccaa', 0.3)];
    case 'data': return [motes(40, ['#7ee08a', '#e8f0c8'], -22)];
    case 'heights': return [new Weather(26, { vx: 8, vy: 16, paint: (c, x, y, d) => { c.globalAlpha = 0.45; if (d.s > 1) drawHeart(c, x + Math.sin(d.o) * 8, y, '#ff8fc8'); else pxRect(c, x + Math.sin(d.o) * 8, y, 2, 1, '#ffd0ec'); } })];
    case 'archive': return [motes(70, ['#ffe9a8', '#c0a8e0', '#a8a294'], 9)];
    case 'tower': return [new Weather(60, { vx: -60, vy: 30, paint: (c, x, y, d) => { c.globalAlpha = 0.5; pxRect(c, x, y, 1, 1, d.s > 1.1 ? '#ffb43a' : '#a89080'); } })];
    default: return [new Weather(46, { vx: 0, vy: 90, paint: (c, x, y, d, t) => { c.globalAlpha = 0.5; drawText(c, '01AF7E'[(t * 6 + d.o * 9) % 6 | 0], x, y, d.s > 1.1 ? '#ffc2a0' : '#a8341c'); } })];
  }
}
