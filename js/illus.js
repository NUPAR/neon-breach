'use strict';
// ---------------------------------------------------------------------------
// Big pictures: the skylines behind the title, the Moths' hideout and the
// illustrated panels of the prologue and the endings (400x200, drawn live).
// Static parts are painted once with `Px`, moving parts every frame.
// ---------------------------------------------------------------------------

const ART = {};                       // painted once, on first use
const once = (key, fn) => ART[key] || (ART[key] = fn());

// vertical gradient with ordered dithering between the colour stops
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
function vgrad(p, cols, x, y, w, h) {
  const strip = makeCanvas(4, h), g = strip.getContext('2d');
  for (let j = 0; j < h; j++) {
    const t = (j / h) * (cols.length - 1), i = Math.floor(t), f = t - i;
    g.fillStyle = cols[i]; g.fillRect(0, j, 4, 1);
    g.fillStyle = cols[Math.min(cols.length - 1, i + 1)];
    for (let k = 0; k < 4; k++) if (f > (BAYER[(j % 4) * 4 + k] + 0.5) / 16) g.fillRect(k, j, 1, 1);
  }
  for (let i = 0; i < w; i += 4) p.g.drawImage(strip, 0, 0, Math.min(4, w - i), h, x + i, y, Math.min(4, w - i), h);
}

// one row of buildings
function cityRow(p, seed, base, o) {
  const rng = mulberry32(seed), R = (a, b) => a + rng() * (b - a), RI = (a, b) => Math.floor(R(a, b + 1));
  for (let x = -6; x < p.w;) {
    const w = RI(o.w0, o.w1), h = RI(o.h0, o.h1) * (o.dip && Math.abs(x + w / 2 - o.dip) < 90 ? 0.55 : 1), y = Math.round(base - h);
    p.r(x, y, w, p.h - y, o.body);
    p.r(x, y, 1, p.h - y, o.edge); p.r(x, y, w, 1, o.edge);
    if (o.shade) p.r(x + w - Math.max(2, w >> 3), y, Math.max(2, w >> 3), p.h - y, o.shade);
    for (let wy = y + 5; wy < base - 2; wy += o.gy || 6) for (let wx = x + 4; wx < x + w - 5; wx += o.gx || 5) if (rng() < o.lit) p.r(wx, wy, o.ww || 2, o.wh || 2, o.win[RI(0, o.win.length - 1)]);
    const k = rng();
    if (k < 0.3) { p.r(x + (w >> 1), y - RI(8, 20), 1, 20, o.body); if (o.beacon) p.r(x + (w >> 1), y - 14, 1, 2, o.beacon); } else if (k < 0.5) { p.r(x + 4, y - 7, 10, 7, o.body); p.r(x + 4, y - 7, 10, 1, o.edge); } else if (k < 0.62) { p.r(x + w - 14, y - 4, 10, 4, o.body); }
    if (o.signs && rng() < o.signs && w > 20) { const c = pick2(rng, ['#ff2a8a', '#29f0ff', '#ffe14d', '#39ff88']), sh = RI(18, 34), sx = x + RI(3, w - 10), sy = y + RI(6, 24); p.r(sx, sy, 7, sh, '#07050f'); p.r(sx, sy, 1, sh, c); p.r(sx + 6, sy, 1, sh, c); for (let q = sy + 3; q < sy + sh - 3; q += 5) p.r(sx + 2, q, 3, 3, c); }
    if (o.green) for (let q = 0; q < w; q++) { if (rng() < 0.8) p.r(x + q, y - RI(0, 3), 1, 4, pick2(rng, ['#3fae5a', '#2f7a45', '#7ee08a'])); if (rng() < 0.08) p.r(x + q, y + 2, 1, RI(4, 14), '#3fae5a'); }
    x += w + RI(o.gap0 || 0, o.gap1 || 3);
  }
  return p;
}
const pick2 = (rng, a) => a[Math.floor(rng() * a.length)];

function cloudBank(p, seed, y, n, rx, ry, cols) {
  const rng = mulberry32(seed);
  for (let i = 0; i < n; i++) { const x = rng() * p.w, r = rx * (0.5 + rng()), q = y + (rng() - 0.5) * ry * 2; p.ell(x, q, r, ry * (0.4 + rng() * 0.6), cols[i % cols.length]); }
}

// --- Seoul: hillside villas with green waterproofed roofs, rows of identical
// apartment slabs, vertical shop signs. Night and dawn paint the same streets.
// ---------------------------------------------------------------------------
const NIGHT_W = 700;
const SHOP_SIGNS = ['국수', '여관', '전당포', '대출', '약국', '노래방', '당구장', '이발소', '만화방', '의원', '치킨', '세탁소', '24시', '철물점', '분식'];

// a block of slabs: same height, same gap, a number near the top
function slabs(p, x, base, n, w, h, gap, c, rng, no) {
  for (let i = 0; i < n; i++) {
    const X = x + i * (w + gap), y = base - h - (i % 2) * 3, s = Math.round(w * 0.72);
    p.r(X, y, w, p.h - y, c.body); p.r(X + s, y, w - s, p.h - y, c.shade); p.r(X, y, w, 1, c.edge); p.r(X + 3, y - 4, 7, 4, c.shade);
    for (let wy = y + 5; wy < base; wy += 5) { p.r(X + 1, wy + 3, s - 2, 1, c.shade); for (let wx = X + 2; wx < X + s - 2; wx += 4) { const q = rng(); if (q < c.lit) p.r(wx, wy, 2, 2, c.win[Math.floor((q / c.lit) * c.win.length)]); } }
    if (no) p.text(String(no + i), X + s + 1 - (w - s < 12 ? 0 : 0), y + 4, c.edge, 1);
  }
}

// one street of mixed houses along `base`
function seoulRow(p, seed, base, o) {
  const rng = mulberry32(seed), R = (a, b) => a + rng() * (b - a), RI = (a, b) => Math.floor(R(a, b + 1)), g2 = mulberry32(seed + 1);
  for (let x = -8; x < p.w;) {
    const w = RI(o.w0, o.w1), dip = o.dip && Math.abs(x + w / 2 - o.dip) < 100 ? 0.6 : 1, h = Math.round(RI(o.h0, o.h1) * dip), y = base - h, s = Math.round(w * R(0.62, 0.8)), tone = R(-1, 1), k = rng(), sg = rng(), st = rng();
    const body = mix(o.body, tone > 0 ? o.tintA : o.tintB, Math.abs(tone) * 0.5), shade = mix(body, o.dark, 0.5), edge = mix(body, o.light, 0.5);
    p.r(x, y, w, p.h - y, body); p.r(x + s, y, w - s, p.h - y, shade);
    // floors: a slab edge, then windows in pairs
    const fh = o.fh, wn = o.ww;
    for (let wy = y + 5, f = 0; wy < base + 30; wy += fh, f++) {
      p.r(x, wy + fh - 3, s, 1, mix(body, o.dark, 0.35));
      for (let wx = x + 4; wx < x + s - wn - 1; wx += wn + 4) { const q = rng(), on = q < o.lit; p.r(wx, wy, wn, fh - 5, on ? o.win[Math.floor((q / o.lit) * o.win.length)] : mix(body, o.dark, 0.6)); if (on && wn > 3) p.r(wx + (wn >> 1), wy, 1, fh - 5, mix(body, o.dark, 0.5)); }
      if (o.detail && rng() < 0.3) { p.r(x + s - 6, wy + 1, 5, 4, edge); p.r(x + s - 5, wy + 2, 2, 2, shade); }
    }
    // the roof: green paint, a parapet, a stair head, a water tank
    const rh = o.detail ? 5 : 3; p.poly([[x + 3, y - rh], [x + w - 1, y - rh], [x + w, y], [x, y]], o.roof); p.r(x, y, w, 1, mix(o.roof, o.light, 0.5)); p.r(x + 3, y - rh, w - 4, 1, mix(o.roof, o.dark, 0.35));
    if (k < 0.42 && w > 22) { const a = x + 5, b = o.detail ? 13 : 8; p.r(a, y - rh - b + 3, b + 2, b, body); p.r(a + b - 2, y - rh - b + 3, 4, b, shade); p.r(a, y - rh - b + 3, b + 2, 1, edge); p.r(a + 3, y - rh - b + 7, 4, b - 4, o.dark); }
    if (k > 0.3 && k < 0.78 && w > 24) { const a = x + w - (o.detail ? 17 : 12), b = o.detail ? 11 : 7; p.r(a + 1, y - rh, 1, 3, o.dark); p.r(a + b - 1, y - rh, 1, 3, o.dark); p.r(a, y - rh - b + 2, b, b - 1, o.tank); p.r(a, y - rh - b + 2, 2, b - 1, mix(o.tank, o.light, 0.6)); p.r(a + b - 2, y - rh - b + 2, 2, b - 1, mix(o.tank, o.dark, 0.5)); p.r(a + 1, y - rh - b + 1, b - 2, 1, o.tank); }
    if (k > 0.84) { const a = x + (w >> 1), b = RI(14, 26); p.r(a, y - rh - b, 1, b, o.dark); p.r(a - 3, y - rh - b + 4, 7, 1, o.dark); p.r(a - 2, y - rh - b + 8, 5, 1, o.dark); }
    // shop sign down the front
    if (o.signs && sg < o.signs && w > 26 && h > 44) {
      const t = SHOP_SIGNS[Math.floor((sg / o.signs) * SHOP_SIGNS.length)], red = st < 0.42, sx = x + Math.round(st * 6) + 2, sy = y + 8, hh = t.length * 13 + 4, bg = red ? o.sign[0] : o.sign[1], fg = red ? o.sign[1] : o.sign[2];
      p.r(sx + 2, sy + 2, 16, hh, mix(body, o.dark, 0.7)); p.r(sx, sy, 16, hh, bg); p.r(sx, sy, 16, 1, mix(bg, '#ffffff', 0.4)); p.r(sx, sy + hh - 1, 16, 1, mix(bg, '#000000', 0.4));
      [...t].forEach((ch, i) => { const c = bakeText(ch, fg, 12, true); p.g.drawImage(c, Math.round(sx + 8 - c.width / 2), sy + 2 + i * 13); });
      if (o.lightsOut) o.lightsOut.push({ x: sx + 8, y: sy + hh / 2, c: bg });
    }
    if (o.green) for (let q = 0; q < w; q++) { if (g2() < 0.55) p.r(x + q, y - rh - Math.floor(g2() * 4), 1, 4, pick2(g2, ['#3f9a5a', '#2f7a45', '#7ecb74'])); if (g2() < 0.07) p.r(x + q, y + 1, 1, 4 + g2() * 16, '#3f8a50'); }
    x += w + RI(0, o.gap || 2);
  }
  return p;
}

const NIGHT = { roof: '#35604a', tank: '#8b8878', dark: '#0e0f0d', light: '#d8c79c', sign: ['#e2481c', '#efe4c8', '#26201a'], win: ['#ffcf86', '#f4b868', '#ffe3ae', '#dfe0c4'] };
function nightLayers() {
  return once('night', () => {
    const sky = new Px(NIGHT_W, 360), rng = mulberry32(9), signs = [];
    // no stars, no blue: smoke, lit from below by the streets
    vgrad(sky, ['#191b1a', '#262825', '#393a34', '#545145', '#786d56', '#a18b66', '#c4a677'], 0, 0, NIGHT_W, 268); sky.r(0, 268, NIGHT_W, 92, '#8f7d5e');
    for (const [y, n, rx, c, a] of [[34, 14, 120, '#141615', 0.4], [74, 16, 110, '#2e2f2a', 0.5], [118, 18, 120, '#4a483e', 0.5], [160, 18, 120, '#6e6551', 0.45], [206, 16, 130, '#a08a68', 0.4]]) { sky.g.globalAlpha = a; for (let i = 0; i < n; i++) sky.ell(rng() * NIGHT_W, y + (rng() - 0.5) * 26, rx * (0.4 + rng() * 0.7), 3 + rng() * 5, c); } sky.g.globalAlpha = 1;
    const far = new Px(NIGHT_W, 360), hz = (k) => mix('#3a3a33', '#a8916c', k);
    const F = (k) => ({ body: hz(k), shade: hz(k - 0.12), edge: hz(k + 0.12), lit: 0.16, win: ['#f0c888', '#ffe0a8'] });
    slabs(far, 20, 270, 7, 15, 74, 7, F(0.66), rng); slabs(far, 196, 270, 5, 17, 96, 8, F(0.6), rng); slabs(far, 536, 270, 8, 15, 84, 6, F(0.66), rng); slabs(far, 338, 270, 5, 14, 58, 6, F(0.7), rng);
    // Nexus tower: the tallest thing in the city, with an eye that never closes
    const nx = 466; far.poly([[nx - 26, 272], [nx - 15, 74], [nx - 11, 46], [nx + 11, 46], [nx + 15, 74], [nx + 26, 272]], '#45443c'); far.poly([[nx + 5, 272], [nx + 4, 46], [nx + 11, 46], [nx + 15, 74], [nx + 26, 272]], '#34342e'); far.poly([[nx - 26, 272], [nx - 15, 74], [nx - 11, 46], [nx - 9, 46], [nx - 12, 74], [nx - 22, 272]], '#8a7a5c');
    for (let y = 98; y < 262; y += 6) { const q = 12 + (y - 98) * 0.055; far.r(nx - q, y, q * 2 - 2, 1, '#2b2b26'); for (let x = nx - q + 2; x < nx + q - 3; x += 4) if (rng() < 0.13) far.r(x, y + 2, 2, 2, '#e8c890'); }
    far.r(nx - 1, 14, 2, 32, '#34342e'); far.r(nx - 5, 30, 11, 1, '#34342e'); far.r(nx - 3, 22, 7, 1, '#34342e'); far.ell(nx, 70, 13, 13, '#23231f'); far.ell(nx, 70, 10, 10, '#0d0c0b');
    slabs(far, 80, 276, 5, 20, 112, 10, F(0.44), rng, 101); slabs(far, 610, 276, 4, 21, 118, 10, F(0.44), rng, 201);
    const mid = seoulRow(new Px(NIGHT_W, 360), 35, 300, { ...NIGHT, w0: 26, w1: 50, h0: 34, h1: 104, body: '#4a473c', tintA: '#5a4c38', tintB: '#3f453c', fh: 11, ww: 4, lit: 0.17, roof: '#456a54', signs: 0.5, dip: 300, lightsOut: signs });
    const near = seoulRow(new Px(NIGHT_W, 360), 61, 352, { ...NIGHT, w0: 46, w1: 82, h0: 22, h1: 92, body: '#272821', tintA: '#33291f', tintB: '#1f2823', fh: 15, ww: 6, lit: 0.1, signs: 0.3, dip: 310, detail: true });
    return { sky: sky.c, far: far.c, mid: mid.c, near: near.c, signs };
  });
}
const FLYERS = Array.from({ length: 7 }, (_, i) => ({ y: 88 + (i * 41) % 110, s: 14 + (i * 17) % 26, d: i % 2 ? 1 : -1, o: i * 113, big: i % 3 === 0 }));

// px, py: parallax offset (-1..1); haze 0..1; drawn at the origin, 640x360
function drawNightCity(time, px = 0, py = 0, haze = 0.3, rain = 1) {
  const L_ = nightLayers(), m = (NIGHT_W - W) / 2;
  const at = (img, k) => ctx.drawImage(img, Math.round(-m - px * k), Math.round(-py * k * 0.4));
  at(L_.sky, 3); at(L_.far, 7);
  // the eye on the tower: the only real red in the picture
  const ex = 466 - m - px * 7, ey = 70 - py * 2.8, look = Math.sin(time * 0.5) * 4;
  beginGlow(ctx); glow(ctx, ex, ey, '#ff3a1a', 74, 0.42 + Math.sin(time * 2) * 0.08); endGlow(ctx);
  pxCircle(ctx, ex, ey, 7, '#e02a12'); pxCircle(ctx, ex + look * 0.5, ey, 4, '#ff6a3a'); pxCircle(ctx, ex + look, ey, 2, '#fff0d8');
  if (Math.floor(time * 1.2) % 2) pxRect(ctx, ex - 1, ey - 57, 2, 2, '#ff5a3a');
  if (haze > 0) { ctx.globalAlpha = haze * 0.4; for (let i = 0; i < 9; i++) { const x = ((i * 113 + time * (4 + i % 3 * 2)) % (W + 240)) - 120; pxEll(x, 222 + (i % 3) * 12, 110, 9, i % 2 ? '#a08c68' : '#857860'); } ctx.globalAlpha = 1; }
  for (const c of FLYERS) {
    const span = W + 80; let x = (c.o + time * c.s) % span; if (c.d < 0) x = span - x; x -= 40;
    const y = c.y - py * 5 + Math.sin(time * 0.7 + c.o) * 2;
    pxRect(ctx, x - 4, y, c.big ? 11 : 7, 2, '#23231f'); pxRect(ctx, x - 2, y - 1, c.big ? 6 : 3, 1, '#23231f'); pxRect(ctx, x + (c.d > 0 ? (c.big ? 7 : 3) : -5), y, 2, 1, '#fff2cc'); if (Math.floor(time * 2 + c.o) % 2) pxRect(ctx, x + (c.d > 0 ? -4 : 5), y + 2, 1, 1, '#ff5a3a');
  }
  at(L_.mid, 13);
  beginGlow(ctx); for (const s of L_.signs) glow(ctx, s.x - m - px * 13, s.y - py * 5, s.c, 30, 0.2); endGlow(ctx);
  billboard(time, 294 - px * 13, 176 - py * 5);
  if (haze > 0) { ctx.globalAlpha = haze * 0.3; for (let i = 0; i < 7; i++) { const x = ((i * 157 + time * (7 + i % 3 * 3)) % (W + 260)) - 130; pxEll(x, 286 + (i % 3) * 9, 130, 8, '#6d634e'); } ctx.globalAlpha = 1; }
  at(L_.near, 22);
  if (rain) { ctx.globalAlpha = 0.2 * rain; for (let i = 0; i < 110; i++) { const s = 260 + (i * 37) % 160, y = ((i * 53 + time * s) % (H + 20)) - 10, x = (((i * 97 - time * s * 0.22) % W) + W) % W; pxRect(ctx, x, y, 1, 7, '#efe3c4'); pxRect(ctx, x + 1, y - 5, 1, 5, '#efe3c4'); } ctx.globalAlpha = 1; }
}
function pxEll(cx, cy, rx, ry, c) { ctx.fillStyle = c; cx = Math.round(cx); cy = Math.round(cy); for (let dy = -Math.floor(ry); dy <= ry; dy++) { const hw = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / (ry * ry)))); ctx.fillRect(cx - hw, cy + dy, hw * 2, 1); } }
// the public screen on top of the shops
const BOARD = [{ en: ['NEXUS', 'CARES'], ko: ['넥서스가', '돌봅니다'] }, { en: ['BREATHE', 'EASY'], ko: ['편히', '숨쉬세요'] }, { en: ['AIR+', '9.99/MO'], ko: ['공기 플러스', '월 9,900원'] }, { en: ['STAY', 'LINKED'], ko: ['항상', '연결 상태로'] }, { en: ['MIRA', 'LIVE'], ko: ['미라', '생방송 중'] }];
function billboard(time, x, y) {
  const i = Math.floor(time / 4) % BOARD.length, [a, b] = L(BOARD[i]), off = time % 4 < 0.12;
  x = Math.round(x); y = Math.round(y);
  for (const q of [10, 62]) { pxRect(ctx, x + q, y + 40, 3, 16, '#23231f'); pxRect(ctx, x + q - 4, y + 48, 11, 1, '#23231f'); }
  pxRect(ctx, x - 2, y - 2, 80, 43, '#191916'); pxRect(ctx, x - 2, y - 2, 80, 1, '#6d6450'); pxRect(ctx, x, y, 76, 38, off ? '#efe4c8' : i % 2 ? '#d8421a' : '#e9dfc4');
  if (off) return;
  const c = i % 2 ? '#fff0d8' : '#2a211a', k = i % 2 ? '#ffd8b8' : '#c93a14';
  ctx.drawImage(bakeText(a, c, 12, true), Math.round(x + 38 - bakeText(a, c, 12, true).width / 2), y + 5); ctx.drawImage(bakeText(b, k, 12, true), Math.round(x + 38 - bakeText(b, k, 12, true).width / 2), y + 20);
  ctx.globalAlpha = 0.12; for (let q = 0; q < 38; q += 2) pxRect(ctx, x, y + q, 76, 1, '#000000'); ctx.globalAlpha = 1;
  beginGlow(ctx); glow(ctx, x + 38, y + 20, i % 2 ? '#ff5a26' : '#e9d5a4', 70, 0.22); endGlow(ctx);
}

// --- the same streets after DAWN: the smoke is gone, the sky is blue -----------
const DAY = { roof: '#46a06c', tank: '#dfe4e0', dark: '#3e4a5a', light: '#fff6e0', sign: ['#e8552a', '#fff8e8', '#3a3430'], win: ['#d8eefc', '#fff4d0', '#a8d4f0'] };
function dawnLayers() {
  return once('dawn', () => {
    const sky = new Px(NIGHT_W, 360), rng = mulberry32(9);
    vgrad(sky, ['#1f6fd0', '#3f8fe4', '#74b4f2', '#b4d8f8', '#e8f2f4', '#ffe9c4'], 0, 0, NIGHT_W, 272); sky.r(0, 272, NIGHT_W, 88, '#ffe2b4');
    sky.ell(350, 244, 40, 40, '#fff3cc'); sky.ell(350, 244, 32, 32, '#fffdf0');
    cloudBank(sky, 14, 70, 11, 46, 6, ['#ffffff', '#e8f3ff']); cloudBank(sky, 15, 77, 8, 54, 4, ['#cfe4fa']); cloudBank(sky, 16, 170, 11, 80, 4, ['#fff2de', '#ffffff']);
    const far = new Px(NIGHT_W, 360), hz = (k) => mix('#6f8296', '#e6e8e0', k), F = (k) => ({ body: hz(k), shade: hz(k - 0.16), edge: hz(k + 0.14), lit: 0.4, win: ['#c4e2f6', '#ffffff', '#9cc4e4'] });
    slabs(far, 20, 270, 7, 15, 74, 7, F(0.7), rng); slabs(far, 196, 270, 5, 17, 96, 8, F(0.64), rng); slabs(far, 536, 270, 8, 15, 84, 6, F(0.7), rng); slabs(far, 338, 270, 5, 14, 58, 6, F(0.74), rng);
    const nx = 466; far.poly([[nx - 26, 272], [nx - 15, 74], [nx - 11, 46], [nx + 11, 46], [nx + 15, 74], [nx + 26, 272]], '#a4b4c0'); far.poly([[nx + 5, 272], [nx + 4, 46], [nx + 11, 46], [nx + 15, 74], [nx + 26, 272]], '#8496a6'); far.poly([[nx - 26, 272], [nx - 15, 74], [nx - 11, 46], [nx - 9, 46], [nx - 12, 74], [nx - 22, 272]], '#fff4dc');
    for (let i = 0; i < 300; i++) { const y = 50 + rng() * 210, w = 12 + (y - 46) / 15; far.r(nx - w + rng() * w * 2, y, 2, 1 + rng() * 5, ['#3f9a5a', '#7ecb74', '#2f7a45'][Math.floor(rng() * 3)]); }
    slabs(far, 80, 276, 5, 20, 112, 10, F(0.5), rng, 101); slabs(far, 610, 276, 4, 21, 118, 10, F(0.5), rng, 201);
    const mid = seoulRow(new Px(NIGHT_W, 360), 35, 300, { ...DAY, w0: 26, w1: 50, h0: 34, h1: 104, body: '#c4bca8', tintA: '#d8a888', tintB: '#a8b4b4', fh: 11, ww: 4, lit: 0.5, signs: 0.5, dip: 300, green: true });
    const near = seoulRow(new Px(NIGHT_W, 360), 61, 352, { ...DAY, w0: 46, w1: 82, h0: 22, h1: 92, body: '#8f8a80', tintA: '#a87860', tintB: '#6f8088', fh: 15, ww: 6, lit: 0.42, signs: 0.3, dip: 310, detail: true, green: true });
    return { sky: sky.c, far: far.c, mid: mid.c, near: near.c };
  });
}
function drawDawnCity(time, px = 0, py = 0) {
  const L_ = dawnLayers(), m = (NIGHT_W - W) / 2, at = (img, k) => ctx.drawImage(img, Math.round(-m - px * k), Math.round(-py * k * 0.4));
  at(L_.sky, 3);
  beginGlow(ctx); glow(ctx, 320 - px * 3, 246, '#ffe9a8', 150, 0.45); endGlow(ctx);
  at(L_.far, 7); at(L_.mid, 13);
  for (let i = 0; i < 9; i++) { const x = ((i * 91 + time * (12 + i)) % (W + 40)) - 20, y = 60 + (i * 29) % 70 + Math.sin(time * 1.4 + i) * 5, f = Math.floor(time * 6 + i) % 2; pxRect(ctx, x - 3, y - f, 3, 1, '#2a3a6a'); pxRect(ctx, x + 1, y - f, 3, 1, '#2a3a6a'); pxRect(ctx, x, y, 1, 1, '#2a3a6a'); }
  at(L_.near, 22);
  for (let i = 0; i < 40; i++) pxRect(ctx, (i * 67 + time * 9) % W, H - ((i * 41 + time * 14) % H), 1 + i % 2, 1 + i % 2, i % 3 ? '#fff4c8' : '#a8ffd0');
}
const drawDawnScene = (time) => drawDawnCity(time);

// a person standing with the feet at (x, y)
function person(key, dir, fr, x, y, s = 1, o = {}) {
  const base = humanSet(key)[dir][fr], spr = o.flip ? base.flipped : base, img = o.tint ? spr.tint(o.tint) : spr.img;
  if (o.a !== undefined) ctx.globalAlpha = o.a;
  ctx.drawImage(img, Math.round(x - (spr.w * s) / 2), Math.round(y - spr.h * s + s), spr.w * s, spr.h * s);
  if (o.a !== undefined) ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// The hideout. progress 0..6 = purified relays: the window clears up, plants
// and drawings appear. The hub walks around in the same picture.
// ---------------------------------------------------------------------------
const HIDE = { win: { x: 236, y: 16, w: 168, h: 84 }, floor: 132 };

function paintHideout(progress) {
  const p = new Px(W, H), rng = mulberry32(77), R = (a, b) => a + rng() * (b - a);
  // brick wall
  p.r(0, 0, W, 140, '#241b15');
  for (let y = 0; y < 132; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < W; x += 16) { p.r(x, y, 15, 7, mix('#3b2a20', '#4e3829', rng())); if (rng() < 0.05) p.r(x + 2, y + 2, 9, 2, '#66493a'); }
  p.shade('#0d0b08', 0.02, 0.5);
  p.r(0, 126, W, 8, '#17130e'); p.r(0, 126, W, 1, '#6b5a44');
  // floor boards / concrete
  vgrad(p, ['#3d3b33', '#31302a', '#252420'], 0, 134, W, 226);
  for (let y = 134; y < H; y += 26) { p.r(0, y, W, 1, '#22211c'); for (let x = (y % 52) ? 40 : 0; x < W; x += 80) p.r(x, y, 1, 26, '#22211c'); }
  for (let i = 0; i < 500; i++) p.r(R(0, W), R(136, H), R(1, 4), 1, rng() < 0.5 ? '#48453a' : '#1e1d19');
  p.r(0, H - 8, W, 8, '#100f0c'); p.r(0, H - 9, W, 1, '#6b5a44');
  // pipes along the ceiling
  p.r(0, 4, W, 5, '#4a463b'); p.r(0, 4, W, 1, '#857c66'); p.r(0, 11, W, 3, '#33302a'); for (let x = 30; x < W; x += 90) p.r(x, 2, 4, 14, '#625b4a');
  p.r(448, 0, 6, 132, '#3f3b31'); p.r(448, 0, 2, 132, '#7a6f58');

  // --- Doc's corner (left) ---
  p.r(16, 28, 150, 98, '#28372e'); p.r(16, 28, 150, 2, '#a9b894'); for (let x = 16; x < 166; x += 12) p.r(x, 30, 1, 96, '#33443a');
  p.r(26, 40, 34, 26, '#07110f'); p.r(27, 41, 32, 24, '#0a2018'); p.r(74, 38, 82, 3, '#7a8474'); p.r(74, 58, 82, 3, '#7a8474');
  for (let i = 0; i < 11; i++) { const c = ['#d86a4a', '#8fc0a0', '#e8c45a', '#d8d4c4', '#b08a5a'][i % 5]; p.r(76 + i * 7, 30 + (i % 3), 5, 8 - (i % 3), c); p.r(77 + i * 7, 50 + (i % 2) * 2, 5, 8 - (i % 2) * 2, i % 2 ? '#e8f0f8' : c); }
  p.r(126, 70, 20, 20, '#e8f0f0'); p.r(134, 73, 4, 14, '#ff3344'); p.r(129, 78, 14, 4, '#ff3344');
  p.poly([[34, 150], [98, 150], [106, 176], [30, 176]], '#5f6b58'); p.r(32, 118, 16, 40, '#76826a'); p.r(32, 118, 16, 3, '#b4bda2'); p.r(30, 176, 78, 6, '#28372e'); p.r(36, 182, 5, 12, '#141812'); p.r(96, 182, 5, 12, '#141812'); p.r(36, 150, 60, 3, '#a3ad92');
  // --- the window ---
  const w = HIDE.win; p.r(w.x - 7, w.y - 6, w.w + 14, w.h + 14, '#17130e'); p.r(w.x - 5, w.y - 4, w.w + 10, w.h + 10, '#625b4a'); p.r(w.x - 5, w.y - 4, w.w + 10, 1, '#b0a382'); p.r(w.x, w.y, w.w, w.h, '#000000'); p.r(w.x - 10, w.y + w.h + 6, w.w + 20, 5, '#7a6f58');
  // --- Moth's desk: right of the window ---
  p.r(344, 108, 96, 5, '#6a5232'); p.r(344, 108, 96, 1, '#a88a58'); p.r(348, 113, 4, 28, '#3a2c1c'); p.r(432, 113, 4, 28, '#3a2c1c'); p.r(356, 113, 30, 16, '#4a3a24');
  // --- Rivet's workbench ---
  p.r(462, 20, 84, 62, '#3a2c20'); p.r(462, 20, 84, 2, '#7a5a3a'); p.r(462, 102, 88, 6, '#7a5a3a'); p.r(462, 102, 88, 2, '#c08a4a'); p.r(464, 108, 5, 34, '#4a3420'); p.r(542, 108, 5, 34, '#4a3420'); p.r(474, 112, 30, 24, '#5a2a1a'); p.r(474, 118, 30, 1, '#8a4a2a'); p.r(474, 126, 30, 1, '#8a4a2a'); p.r(486, 114, 6, 2, '#ffb43a');
  for (const [x, y, k] of [[468, 28, 0], [480, 26, 1], [492, 28, 2]]) { p.r(x, y, 2, 18, '#b0ae9c'); if (k === 0) p.r(x - 3, y, 8, 5, '#6b6b60'); else if (k === 1) { p.r(x - 2, y, 6, 3, '#d8d4c4'); } else p.r(x - 1, y + 12, 4, 8, '#ff8a1f'); }
  for (let i = 0; i < 5; i++) p.r(504 + i * 8, 26, 5, 2 + (i * 3) % 7 + 4, ['#ff5a3a', '#f2c84b', '#e8dcc0', '#7ea85a', '#8a887c'][i]);
  p.g.drawImage(still(SPR.wScatter).img, 468, 56); p.g.drawImage(still(SPR.wRail).img, 502, 56);
  p.r(526, 94, 14, 8, '#6b6b60'); p.r(529, 90, 8, 4, '#9a998a'); p.r(470, 96, 18, 6, '#34342d');
  // --- the elevator (far right) ---
  p.r(566, 30, 66, 104, '#100f0c'); p.r(570, 34, 58, 100, '#5f6058'); p.r(570, 34, 58, 2, '#b0ae9c'); p.r(598, 36, 2, 98, '#23241f'); p.r(574, 42, 20, 40, '#4b4c44'); p.r(604, 42, 20, 40, '#4b4c44'); for (let i = 0; i < 6; i++) p.poly([[570 + i * 10, 134], [576 + i * 10, 134], [572 + i * 10, 126], [566 + i * 10, 126]], '#c89a1a'); p.r(556, 70, 7, 14, '#34342d'); p.r(558, 73, 3, 3, '#39ff88');
  // --- Bori's corner: rug, cushions, crayons ---
  p.ell(168, 300, 74, 30, '#33170f'); p.ell(168, 300, 70, 27, '#843a24'); p.ell(168, 300, 56, 21, '#a8522e'); p.ell(168, 300, 42, 15, '#843a24');
  p.ell(112, 286, 15, 9, '#2c5a78'); p.ell(112, 284, 13, 7, '#4a88a8'); p.ell(214, 316, 13, 8, '#8a6a2a'); p.ell(214, 314, 11, 6, '#c89a3a');
  for (const [x, y, c] of [[180, 306, '#7a7a88'], [188, 302, '#ffe14d'], [172, 312, '#39a858'], [196, 309, '#2a2a34'], [184, 316, '#b0b0b8']]) p.r(x, y, 6, 2, c);
  p.r(150, 304, 18, 13, '#f0ead8'); p.r(153, 307, 9, 4, '#8a8a96');
  // --- middle: table with noodles, crates, sofa ---
  p.ell(330, 240, 44, 17, '#141210'); p.ell(330, 234, 42, 16, '#5a4028'); p.ell(330, 232, 42, 15, '#8a6238'); p.ell(330, 231, 38, 12, '#a87a48');
  for (const [x, y] of [[308, 228], [334, 224], [352, 233]]) { p.ell(x, y, 6, 4, '#0d0c0a'); p.ell(x, y - 1, 5, 3, '#d84a5a'); p.ell(x, y - 2, 4, 2, '#f0d8a0'); }
  p.r(560, 250, 60, 40, '#4a3420'); p.r(560, 250, 60, 3, '#8a6238'); p.r(588, 250, 2, 40, '#2a1c10'); p.r(572, 222, 40, 28, '#5a4028'); p.r(572, 222, 40, 3, '#9a7248'); drawTextOn(p.g, 'FRAGILE', 578, 236, '#e8dcc0');
  p.r(24, 226, 22, 50, '#2a3a30'); p.r(24, 226, 22, 3, '#5a8a6a'); p.r(27, 234, 16, 6, '#0c140f'); p.r(27, 246, 16, 6, '#0c140f'); p.r(27, 258, 16, 6, '#0c140f');
  // things that arrive as the city heals
  const leaf = (x, y, n) => { for (let i = 0; i < 26 * n; i++) p.r(x + R(-10, 10) * n, y - R(0, 18) * n, R(1, 3), R(1, 3), pick2(rng, ['#2f7a45', '#3fae5a', '#7ee08a'])); p.r(x - 6, y - 2, 12, 9, '#8a4a2a'); p.r(x - 6, y - 2, 12, 2, '#c87a4a'); };
  if (progress >= 1) leaf(250, 126, 0.7);
  if (progress >= 2) leaf(560, 214, 1);
  if (progress >= 3) { leaf(394, 124, 0.7); leaf(54, 222, 1); }
  if (progress >= 4) { for (let x = 210; x < 440; x += 1) if (rng() < 0.5) p.r(x, 8 + rng() * 10, 1, 2 + rng() * 5, pick2(rng, ['#3fae5a', '#7ee08a', '#2f7a45'])); leaf(440, 330, 1.2); }
  if (progress >= 5) for (let i = 0; i < 60; i++) p.r(R(60, 600), R(140, 340), 1, 1, '#ffe9a8');
  return p.c;
}

// a small child's crayon drawing pinned to the wall
function drawCrayon(x, y, kind, time) {
  pxRect(ctx, x, y, 34, 25, '#e8e4d0'); pxRect(ctx, x + 16, y - 2, 3, 3, '#ff3344');
  const I = (a, b, w, h, c) => pxRect(ctx, x + a, y + b, w, h, c);
  if (kind === 'grey') { for (let i = 0; i < 8; i++) I(3, 3 + i, 28, 1, i % 2 ? '#8a8a8a' : '#a4a4a4'); I(10, 14, 12, 8, '#6a4a3a'); I(15, 17, 3, 5, '#2a1a10'); } else if (kind === 'stars') { I(3, 3, 28, 19, '#2a2a4a'); for (const [a, b] of [[7, 6], [16, 9], [25, 5], [11, 15], [22, 17], [28, 12]]) I(a, b, 2, 2, Math.floor(time * 2 + a) % 3 ? '#ffe14d' : '#fff4c8'); } else if (kind === 'lumen') { I(3, 3, 28, 19, '#f8f4e4'); I(13, 5, 8, 7, '#241b15'); I(13, 8, 8, 2, '#29f0ff'); I(11, 12, 12, 8, '#3a4a9a'); I(23, 13, 6, 2, '#2a2a34'); I(5, 14, 6, 5, '#ff8a1f'); } else { I(3, 3, 28, 19, '#7ab0ee'); pxCircle(ctx, x + 17, y + 14, 6, '#ffd23a'); for (let i = 0; i < 6; i++) I(6 + i * 4, 4 + (i % 2), 2, 2, '#ffffff'); I(3, 19, 28, 3, '#3fae5a'); }
}

function drawHideout(time, progress, o = {}) {
  ctx.drawImage(once(`hide${progress}`, () => paintHideout(progress)), 0, 0);
  const w = HIDE.win;
  ctx.save(); ctx.beginPath(); ctx.rect(w.x, w.y, w.w, w.h); ctx.clip(); ctx.translate(w.x - 236, w.y - 128);
  if (progress >= 6) drawDawnCity(time); else {
    drawNightCity(time, 0, 0, [0.9, 0.7, 0.5, 0.3, 0.16, 0.05][progress], progress === 0 ? 1 : 0);
    ctx.globalAlpha = [0.46, 0.34, 0.24, 0.15, 0.07, 0][progress]; pxRect(ctx, 200, 100, 300, 160, '#7a7563'); ctx.globalAlpha = 1;
    if (progress) for (let i = 0; i < 16 * progress; i++) if ((Math.floor(time * 2) + i) % 9) pxRect(ctx, 236 + (i * 37) % 168, 130 + (i * 23) % 44, 1, 1, '#ffffff');
    if (progress >= 5) { beginGlow(ctx); glow(ctx, 340, 212, '#ffd98a', 90, 0.35); endGlow(ctx); }
  }
  ctx.restore();
  pxRect(ctx, w.x + w.w / 2 - 1, w.y, 3, w.h, '#625b4a'); pxRect(ctx, w.x, w.y + w.h / 2, w.w, 2, '#625b4a');
  // Doc's heart monitor
  for (let i = 0; i < 30; i++) { const k = (i + time * 18) % 30; pxRect(ctx, 28 + i, 53 - (k > 12 && k < 15 ? 8 : k >= 15 && k < 17 ? -5 : 0), 1, 2, '#39ff88'); }
  // Moth's monitors
  for (let m = 0; m < 3; m++) {
    const x = 350 + m * 30, y = 84 - (m === 1 ? 4 : 0);
    pxRect(ctx, x, y, 28, 21, '#0d0c0a'); pxRect(ctx, x + 1, y + 1, 26, 19, m === 1 ? '#1f1608' : '#0a160c'); pxRect(ctx, x + 11, y + 21, 6, 4, '#34342d');
    for (let l = 0; l < 5; l++) pxRect(ctx, x + 3, y + 3 + l * 3, 4 + ((l * 7 + m * 3 + Math.floor(time * 3)) % 18), 1, m === 1 ? '#ffc46a' : '#7ee08a');
  }
  if (o.empty) { pxRect(ctx, 351, 80, 86, 23, '#1f1608'); uiText(o.empty, 394, 86, '#ffc46a', { align: 'center' }); }
  // neon sign, lanterns
  if (Math.random() > 0.03) { const nm = bakeText('나방단', '#ffb48e', 24, true); ctx.drawImage(bakeText('나방단', '#c43c14', 24, true), 201 - Math.round(nm.width / 2), 33); ctx.drawImage(nm, 200 - Math.round(nm.width / 2), 32); beginGlow(ctx); glow(ctx, 200, 46, '#ff5a26', 58, 0.36); endGlow(ctx); }
  drawText(ctx, 'NO CHROME CHECKS', 200, 62, '#e8dcc0', 1, 'center');
  drawCrayon(178, 76, 'grey', time);
  if (progress >= 2) drawCrayon(424, 30, 'stars', time);
  if (progress >= 4) drawCrayon(196, 104 - 4, 'lumen', time);
  if (progress >= 5) drawCrayon(424, 62, 'sun', time);
  for (let i = 0; i < 6; i++) { const x = 60 + i * 104, y = 16 + (i % 2) * 8, s = Math.sin(time * 1.3 + i) * 1.5; pxRect(ctx, x, 6, 1, y - 4, '#100f0c'); pxRect(ctx, x - 4 + s, y + 2, 9, 9, '#0d0c0a'); pxRect(ctx, x - 3 + s, y + 3, 7, 7, '#39ff88'); pxRect(ctx, x - 1 + s, y + 5, 3, 3, '#d8ffe8'); }
  // elevator lamp
  pxRect(ctx, 590, 22, 18, 5, '#0d0c0a'); pxRect(ctx, 591, 23, 16, 3, Math.floor(time * 2) % 2 ? '#39ff88' : '#146a3a');
  beginGlow(ctx);
  for (let i = 0; i < 6; i++) glow(ctx, 60 + i * 104, 24 + (i % 2) * 8, '#39ff88', 34, 0.3 + Math.sin(time * 2 + i) * 0.06);
  glow(ctx, 394, 100, '#ffc46a', 60, 0.2); glow(ctx, 320, 150, progress >= 6 ? '#fff0c0' : '#d8a868', 130, progress >= 5 ? 0.3 : 0.16); glow(ctx, 500, 96, '#ff8a1f', 60, 0.2); glow(ctx, 60, 60, '#39ff88', 50, 0.14); glow(ctx, 330, 220, '#ffb070', 80, 0.16);
  endGlow(ctx);
  // steam over the noodles
  for (let i = 0; i < 9; i++) { const k = (time * 0.4 + i / 9) % 1; ctx.globalAlpha = (1 - k) * 0.35; pxRect(ctx, 308 + (i % 3) * 22 + Math.sin(time * 2 + i) * 3, 220 - k * 26, 2, 2, '#ffffff'); } ctx.globalAlpha = 1;
}

// inside the Mindlink (final scene, interludes that happen in the core):
// a still, dark water under one light; every mind in the city hangs there as a small lamp on a thread
const THREADS = Array.from({ length: 74 }, (_, i) => { const r = mulberry32(i * 53 + 7), side = i % 2 ? 1 : -1, d = r(); return { x: W / 2 + side * (46 + Math.pow(r(), 0.8) * 290), y: 20 + r() * 132 * (0.4 + d * 0.6), d, o: r() * 9 }; }).sort((a, b) => a.d - b.d);
function drawCyberScene(time) {
  const hz = 188, lx = W / 2, ly = 130;
  ctx.drawImage(once('cyber', () => {
    const p = new Px(W, H), rng = mulberry32(31); vgrad(p, ['#0f0d0b', '#1a1510', '#33281c', '#6b5334', '#b08a54'], 0, 0, W, hz); vgrad(p, ['#5c4830', '#2a2118', '#14110d', '#0c0b09'], 0, hz, W, H - hz);
    p.g.globalAlpha = 0.35; for (let i = 0; i < 26; i++) p.ell(rng() * W, 120 + rng() * 64, 60 + rng() * 120, 2 + rng() * 4, rng() < 0.5 ? '#c49c62' : '#4a3a26'); p.g.globalAlpha = 1; p.r(0, hz, W, 1, '#d8b67c'); return p.c;
  }), 0, 0);
  beginGlow(ctx); glow(ctx, lx, ly, '#ffe2a8', 190, 0.42); glow(ctx, lx, ly, '#ffffff', 60, 0.55); endGlow(ctx);
  // the path of light on the water
  for (let y = hz + 2; y < H; y += 2) { const k = (y - hz) / (H - hz), w = 14 + k * 74; for (let n = 0; n < 4; n++) { const q = Math.sin(y * 1.7 + n * 2.1 + time * (1.3 + n * 0.4)); if (q < -0.1) continue; ctx.globalAlpha = (1 - k * 0.8) * 0.5 * q; pxRect(ctx, lx + Math.sin(y * 0.9 + n * 1.9 + time * 0.8) * w * 0.7 - w * q * 0.25, y, w * q * 0.5, 1, n ? '#ffe2a8' : '#fffbe8'); } } ctx.globalAlpha = 1;
  for (const t of THREADS) {
    const near = 0.35 + t.d * 0.65, s = t.d > 0.7 ? 3 : 2, sw = Math.sin(time * 0.7 + t.o) * 2 * t.d, on = Math.sin(time * 0.9 + t.o * 3) > -0.86, y = t.y;
    ctx.globalAlpha = 0.5 * near; pxRect(ctx, t.x, 0, 1, y, '#8a6f48'); ctx.globalAlpha = near; pxRect(ctx, t.x + sw - 1, y, s + 1, s + 2, on ? '#ffcf7a' : '#5a4630'); if (on) pxRect(ctx, t.x + sw, y + 1, 1, 1, '#fffbe8');
    // its reflection
    if (on) { ctx.globalAlpha = 0.3 * near; const ry = hz + (hz - y) * 0.42 + 6; for (let q = 0; q < 4; q++) pxRect(ctx, t.x + sw + Math.sin(time * 2 + q + t.o) * 2 - 1, ry + q * 3, 4 - (q >> 1), 1, '#ffcf7a'); }
  }
  ctx.globalAlpha = 1; pxCircle(ctx, lx, ly, 16, '#fffbe8');
  for (let i = 0; i < 50; i++) { const x = (i * 53 + time * 5) % W, y = (((i * 31 - time * 12) % 200) + 200) % 200; pxRect(ctx, x, y, 1, 1, i % 3 ? '#ffe2a8' : '#ffffff'); }
}

// ---------------------------------------------------------------------------
// Story panels
// ---------------------------------------------------------------------------
const PANEL = { x: 120, y: 26, w: 400, h: 200 };
const WARM = new Set(['dawn', 'garden', 'rain', 'lantern', 'people', 'table']);

const PANELS = {
  bloom(w, h, t) {
    ctx.drawImage(once('p_bloom', () => { const p = new Px(w, h); vgrad(p, ['#1a1420', '#3a2028', '#7a3428', '#d8682c', '#ffb050'], 0, 0, w, 150); cityRow(p, 3, 160, { w0: 14, w1: 30, h0: 20, h1: 74, body: '#2a1a22', edge: '#6a3a30', lit: 0.1, win: ['#ffb050', '#1a1016'], beacon: '#ff3344' }); cityRow(p, 8, 186, { w0: 26, w1: 48, h0: 16, h1: 52, body: '#120c12', edge: '#3a2024', lit: 0.12, win: ['#ffb050', '#241820'], gx: 7, gy: 8, ww: 3, wh: 3 }); return p.c; }), 0, 0);
    beginGlow(ctx); glow(ctx, 286, 128, '#ff8a1f', 90 + Math.sin(t * 7) * 5, 0.6); glow(ctx, 286, 134, '#ffe14d', 36, 0.7); endGlow(ctx);
    // the plume rolls over the whole sky
    for (let i = 0; i < 46; i++) { const k = ((i * 0.137 + t * 0.03) % 1), x = 286 - k * 330 + Math.sin(i * 3.1) * 26, y = 122 - Math.sqrt(k) * 112 + Math.sin(i * 1.7 + t * 0.4) * 9, r = 9 + k * 34; ctx.globalAlpha = 0.5; pxCircle(ctx, x, y, r, i % 3 ? '#4a3a42' : '#6a4a48'); ctx.globalAlpha = 0.35; pxCircle(ctx, x - r * 0.25, y + r * 0.3, r * 0.6, k < 0.25 ? '#ff8a3a' : '#2e2430'); } ctx.globalAlpha = 1;
    pxRect(ctx, 0, 184, w, 16, '#0d0c0a');
    ['civB', 'civA', 'bori', 'civE', 'civC'].forEach((k, i) => person(k, 2, 0, 40 + i * 34 + (i > 2 ? 40 : 0), 197, 1, { tint: '#07050a' }));
    for (let i = 0; i < 60; i++) pxRect(ctx, (i * 61 + t * 11) % w, (i * 37 + t * 26) % h, 1 + i % 2, 1, i % 4 ? '#9a8a88' : '#ff8a3a');
  },
  halcyon(w, h, t) {
    ctx.save(); ctx.translate(-120, -90); drawNightCity(t, 0, 0, 0.6, 0); ctx.restore(); ctx.globalAlpha = 0.45; pxRect(ctx, 0, 0, w, h, '#0d0e0b'); ctx.globalAlpha = 1;
    beginGlow(ctx); glow(ctx, w / 2, 78, '#cfe8c8', 130, 0.35); glow(ctx, w / 2, 78, '#ffffff', 40, 0.4); endGlow(ctx);
    for (let i = 0; i < 260; i++) { const a = i * 2.399 + t * 0.35, r = 14 + (i % 60) * 2.7 + Math.sin(t + i) * 4; pxRect(ctx, w / 2 + Math.cos(a) * r * 1.35, 78 + Math.sin(a) * r * 0.55, 1 + (i % 7 === 0), 1 + (i % 7 === 0), i % 5 ? '#d8e8c8' : '#ffffff'); }
    // one nanite, magnified
    const x = w / 2, y = 78 + Math.sin(t * 1.4) * 3; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU + Math.sin(t * 2) * 0.12; pxLine(ctx, x, y, x + Math.cos(a) * 25, y + Math.sin(a) * 18, '#5a6a58', 3); pxRect(ctx, x + Math.cos(a) * 25 - 2, y + Math.sin(a) * 18 - 2, 5, 5, '#e8f0dc'); }
    pxCircle(ctx, x, y, 13, '#0d0c0a'); pxCircle(ctx, x, y, 11, '#6a8a6a'); pxCircle(ctx, x - 2, y - 2, 7, '#b8d8a8'); pxCircle(ctx, x - 3, y - 4, 3, '#ffffff');
    drawTextShadow(ctx, 'HALCYON', w / 2, 142, '#f4f0dc', 5, 'center', '#23231f'); drawText(ctx, 'A NEXUS DYNAMICS INITIATIVE', w / 2, 178, '#ff8a5a', 1, 'center');
  },
  leash(w, h, t) {
    ctx.drawImage(once('p_leash', () => { const p = new Px(w, h); vgrad(p, ['#1e0c08', '#14100c', '#0b0a08'], 0, 0, w, h); cityRow(p, 12, 168, { w0: 20, w1: 40, h0: 20, h1: 80, body: '#15130f', edge: '#33241c', lit: 0.14, win: ['#6a2a18', '#3a3226'] }); p.r(0, 178, w, 22, '#0d0c0a'); return p.c; }), 0, 0);
    const ex = w / 2, ey = 42;
    beginGlow(ctx); glow(ctx, ex, ey, '#ff3344', 100, 0.5); endGlow(ctx);
    pxEll(ex, ey, 46, 21, '#0d0c0a'); pxEll(ex, ey, 43, 18, '#3a0a14'); pxCircle(ctx, ex, ey, 16, '#ff3344'); pxCircle(ctx, ex, ey, 12, '#c81a34'); const lx = Math.sin(t * 0.8) * 5; pxCircle(ctx, ex + lx, ey, 6, '#0b0a08'); pxRect(ctx, ex + lx - 3, ey - 4, 3, 3, '#ffffff');
    for (let i = 0; i < 12; i++) {
      const fx = 24 + i * 32, fy = 192, hy = fy - 30, pulse = (t * 0.6 + i * 0.31) % 1, mx = (fx + ex) / 2 + Math.sin(t + i) * 5;
      ctx.globalAlpha = 0.6; for (let k = 0; k <= 1; k += 0.02) { const x = (1 - k) * (1 - k) * fx + 2 * k * (1 - k) * mx + k * k * ex, y = (1 - k) * (1 - k) * hy + 2 * k * (1 - k) * (ey + 60) + k * k * (ey + 14); pxRect(ctx, x, y, 1, 1, '#ff7a5a'); if (Math.abs(k - pulse) < 0.012) { ctx.globalAlpha = 1; pxRect(ctx, x - 1, y - 1, 3, 3, '#ffffff'); ctx.globalAlpha = 0.6; } } ctx.globalAlpha = 1;
      person(CIV_KEYS[i % 5], 0, 0, fx, fy + 4, 1); pxRect(ctx, fx - 4, hy - 2, 8, 2, '#ff5a3a');
    }
  },
  towers(w, h, t) {
    ctx.drawImage(once('p_towers', () => {
      const p = new Px(w, h); vgrad(p, ['#4a8ad8', '#8ab8f0', '#ffe0c8', '#c88aa0', '#6b6452'], 0, 0, w, 130); p.r(0, 130, w, 70, '#26231d');
      for (const [x, top, r] of [[70, 62, 25], [196, 40, 34], [322, 66, 27]]) { p.poly([[x - 9, top], [x + 9, top], [x + 16, 200], [x - 16, 200]], '#e8ecf8'); p.poly([[x + 2, top], [x + 9, top], [x + 16, 200], [x + 4, 200]], '#a8b4d8'); for (let y = top + 24; y < 130; y += 8) p.r(x - 7, y, 14, 2, '#7a9ad8'); p.ell(x, top, r, r, '#d8f4ff'); p.ell(x - 3, top - 3, r - 5, r - 5, '#b0e4f8'); p.ell(x, top + r * 0.45, r - 3, r * 0.5, '#5ab86a'); const q = mulberry32(x); for (let i = 0; i < 40; i++) p.r(x - r + 6 + q() * (r * 2 - 12), top + 2 + q() * r * 0.5, 2, 3, ['#3fae5a', '#7ee08a', '#ff8fc8'][Math.floor(q() * 3)]); p.r(x - r * 0.6, top - r * 0.6, 7, 2, '#ffffff'); p.r(x - r * 0.7, top - r * 0.45, 3, 6, '#ffffff'); }
      return p.c;
    }), 0, 0);
    for (let i = 0; i < 34; i++) { ctx.globalAlpha = 0.72; pxEll((i * 47 + t * (6 + i % 4)) % (w + 120) - 60, 132 + (i % 4) * 7, 46, 11, i % 2 ? '#7d7668' : '#67614f'); } ctx.globalAlpha = 1;
    ctx.drawImage(once('p_towers2', () => { const p = new Px(w, 70); cityRow(p, 31, 62, { w0: 14, w1: 30, h0: 10, h1: 34, body: '#15130f', edge: '#3a3226', lit: 0.24, win: ['#ff7a4a', '#241b15', '#ffb43a'], gx: 5, gy: 6, ww: 2, wh: 3 }); return p.c; }), 0, 134);
    for (let i = 0; i < 9; i++) person(CIV_KEYS[(i * 3) % 5], 0, 0, 24 + i * 44, 199, 1, { tint: i % 3 ? '#0d0c0a' : '#1c1a15' });
    pxRect(ctx, 116, 152, 168, 21, '#170c08'); drawText(ctx, 'AIR FEE DUE: 3 DAYS', 200, 158, Math.floor(t * 2) % 2 ? '#ff5a6a' : '#c82a3a', 2, 'center');
  },
  courier(w, h, t) {
    ctx.save(); ctx.translate(-120, -130); drawNightCity(t, Math.sin(t * 0.2), 0, 0.5, 0); ctx.restore();
    ctx.globalAlpha = 0.35; pxRect(ctx, 0, 0, w, h, '#12110e'); ctx.globalAlpha = 1;
    pxRect(ctx, 0, 156, w, 44, '#15130f'); pxRect(ctx, 0, 156, w, 2, '#7a6c50'); for (let i = 0; i < 12; i++) pxRect(ctx, ((i * 46 - t * 170) % (w + 46) + w + 46) % (w + 46) - 40, 178, 26, 3, '#ffe14d');
    const y = 192 + Math.sin(t * 16) * 1.5; person('lumen', 1, Math.floor(t * 10) % 4, 190, y, 3);
    for (let i = 0; i < 14; i++) { ctx.globalAlpha = 0.5; pxRect(ctx, ((i * 71 - t * 420) % (w + 100) + w + 100) % (w + 100) - 60, 70 + (i * 29) % 110, 40, 1, i % 2 ? '#ffd08a' : '#ff5a26'); } ctx.globalAlpha = 1;
    ctx.globalAlpha = 0.9; pxRect(ctx, 236, 62, 92, 44, '#0d0c0a'); ctx.globalAlpha = 1; drawText(ctx, 'L-0447', 282, 69, '#f0e4c8', 2, 'center'); for (let i = 0; i < 5; i++) drawText(ctx, '*', 250 + i * 14, 84, i < 4 ? '#ffe14d' : '#45413a', 2); drawText(ctx, Math.floor(t * 1.4) % 2 ? '4.1' : '4.0', 282, 97, '#ff3344', 1, 'center'); pxLine(ctx, 236, 106, 212, 116, '#f0e4c8');
    ctx.globalAlpha = 0.45; for (let i = 0; i < 90; i++) { const x = (((i * 41 - t * 90) % w) + w) % w, yy = (i * 23 + t * 330) % h; pxRect(ctx, x, yy, 1, 6, '#efe3c4'); } ctx.globalAlpha = 1;
  },
  lumen(w, h, t) {
    ctx.drawImage(once('p_lumen', () => { const p = new Px(w, h); vgrad(p, ['#23251f', '#33352b', '#1d1e19'], 0, 0, w, h); for (let x = 0; x < w; x += 20) p.r(x, 0, 1, h, '#3d3f33'); for (let y = 0; y < h; y += 20) p.r(0, y, w, 1, '#3d3f33'); for (const x of [16, 284]) { p.r(x, 26, 100, 70, '#0d0c0a'); p.r(x + 3, 29, 94, 64, '#04140e'); p.r(x, 26, 100, 2, '#8b8976'); } p.r(0, 176, w, 24, '#ded8c8'); p.r(0, 176, w, 3, '#ffffff'); return p.c; }), 0, 0);
    for (let i = 0; i < 90; i++) { const k = (i + t * 34) % 45; pxRect(ctx, 21 + i, 62 - (k > 18 && k < 22 ? 20 : k >= 22 && k < 25 ? -12 : 0), 1, 3, '#39ff88'); }
    for (let r = 0; r < 7; r++) { const s = r === 3 ? 'DAWN.EXE' : (((r + Math.floor(t * 3)) * 7919) % 1048576).toString(16).toUpperCase().padStart(5, '0') + ' ' + ((r * 331 + Math.floor(t * 3)) % 4096).toString(16).toUpperCase(); drawText(ctx, s, 290, 33 + r * 9, r === 3 ? '#ffe9a8' : '#1f7a52', r === 3 ? 1 : 1); }
    beginGlow(ctx); glow(ctx, 200, 96, '#ffe6b0', 100, 0.3); glow(ctx, 200, 20, '#ffffff', 60, 0.3); endGlow(ctx);
    ctx.drawImage(bust('lumen', 'sad', false, (t % 4) < 2.2 || (t % 4) > 3.9).img, 136, 44 + Math.round(Math.sin(t * 1.2)));
    pxRect(ctx, 0, 184, w, 16, '#cbc4b2'); pxRect(ctx, 0, 184, w, 1, '#ffffff');
  },
  core(w, h, t) {
    ctx.save(); ctx.translate(-120, -44); drawCyberScene(t); ctx.restore();
    for (let i = 0; i < 80; i++) { const k = (t * 0.35 + i / 80) % 1; pxRect(ctx, w / 2 + Math.sin(i * 7.1) * (10 + k * 60), 170 - k * 170, 1 + i % 2, 2, i % 3 ? '#ffe9a8' : '#ffffff'); }
    person('lumen', 2, Math.floor(t * 3) % 4, w / 2, 186, 2, { tint: '#2c2822' });
    for (let r = 0; r < 3; r++) { const q = ((t * 0.3 + r / 3) % 1) * 90; ctx.globalAlpha = 1 - q / 90; pxRing(ctx, w / 2, 86, 18 + q, '#ffe9a8'); } ctx.globalAlpha = 1;
  },
  memories(w, h, t) {
    ctx.drawImage(once('p_mem', () => { const p = new Px(w, h); vgrad(p, ['#2a241c', '#3a3024', '#5a4432'], 0, 0, w, h); for (let i = 0; i < 6; i++) { const x = i * 68 - 4, y = 24 + (i * 37) % 40; p.r(x, y, 62, h, '#191510'); p.r(x, y, 62, 2, '#4a4030'); p.r(x + 58, y, 4, h, '#0f0d0a'); } return p.c; }), 0, 0);
    for (let i = 0; i < 6; i++) for (let f = 0; f < 5; f++) for (let c = 0; c < 2; c++) {
      const x = i * 68 + 4, y = 34 + (i * 37) % 40 + f * 34, X = x + c * 27, id = i * 10 + f * 2 + c, on = t * 1.6 > id * 0.23 % 9;
      pxRect(ctx, X - 1, y - 1, 22, 24, '#0d0c0a'); pxRect(ctx, X, y, 20, 22, on ? '#ffcf7a' : '#26231c');
      if (!on) continue;
      pxRect(ctx, X, y, 20, 3, '#ffe9b0');
      if (id % 3 === 0) { ctx.save(); ctx.beginPath(); ctx.rect(X, y, 20, 22); ctx.clip(); person(CIV_KEYS[id % 5], 0, 0, X + 10, y + 34, 1, { tint: '#5a3428' }); if (id % 2) person(CIV_KEYS[(id + 2) % 5], 0, 0, X + 18, y + 36, 1, { tint: '#7a4a34' }); ctx.restore(); } else pxRect(ctx, X + 9, y, 1, 22, '#c8924a');
    }
    beginGlow(ctx); for (let i = 0; i < 5; i++) glow(ctx, 40 + i * 80, 120, '#ffcf7a', 70, 0.12); endGlow(ctx);
    for (let i = 0; i < 130; i++) { const k = (t * 0.1 + i / 130) % 1; pxRect(ctx, (i * 37) % w + Math.sin(t + i) * 6, h - k * h, 1 + (i % 4 === 0), 1 + (i % 4 === 0), i % 4 ? '#ffe9a8' : '#ffffff'); }
  },
  hideout(w, h, t) {
    ctx.save(); ctx.translate(-200, -4); drawHideout(t, 6, { empty: '...' }); ctx.restore();
    pxRect(ctx, 176, 118, 26, 5, '#4a463b'); pxRect(ctx, 176, 92, 5, 30, '#625b4a'); pxRect(ctx, 188, 123, 4, 16, '#33302a'); pxRect(ctx, 180, 138, 20, 3, '#33302a');
  },
  garden(w, h, t) {
    ctx.drawImage(once('p_garden', () => {
      const p = new Px(w, h); vgrad(p, ['#3a7ad8', '#7ab4f0', '#d0e8f8'], 0, 0, w, 110); cloudBank(p, 3, 34, 9, 44, 8, ['#ffffff', '#e8f2ff']); cityRow(p, 17, 122, { w0: 14, w1: 30, h0: 10, h1: 44, body: '#8a98c0', edge: '#c0cce8', lit: 0.2, win: ['#d8e4fa', '#6a78a0'] });
      p.r(0, 112, w, 10, '#c8a888'); p.r(0, 112, w, 2, '#f0d8b8'); vgrad(p, ['#b89878', '#8a6a50'], 0, 122, w, 78); for (let x = 0; x < w; x += 34) p.r(x, 122, 1, 78, '#7a5a42');
      const q = mulberry32(4); for (let i = 0; i < 8; i++) { const x = 28 + i * 50, y = i % 2 ? 150 : 134; p.r(x - 19, y, 38, 15, '#6a4a2a'); p.r(x - 19, y, 38, 3, '#a87a48'); p.r(x - 17, y - 2, 34, 3, '#3a2818'); for (let k = 0; k < 70; k++) p.r(x - 17 + q() * 34, y - 2 - q() * 24, 2, 3, ['#2f7a45', '#3fae5a', '#7ee08a'][Math.floor(q() * 3)]); for (let k = 0; k < 6; k++) { const a = x - 14 + q() * 28, b = y - 4 - q() * 17; p.ell(a, b, 3, 3, '#ff3344'); p.r(a - 1, b - 2, 1, 1, '#ffd0d0'); } }
      return p.c;
    }), 0, 0);
    person('yoon', 1, 0, 148, 196, 2); person('lumen', 1, 0, 224, 196, 2, { flip: true });
    for (let i = 0; i < 3; i++) { const k = (t * 0.35 + i / 3) % 1; ctx.globalAlpha = 1 - k; drawText(ctx, i % 2 ? '#' : "'", 168 + k * 30, 122 - k * 34 + Math.sin(t * 3 + i) * 3, '#ffffff', 2); } ctx.globalAlpha = 1;
    beginGlow(ctx); glow(ctx, 60, 10, '#fff4c8', 130, 0.4); endGlow(ctx);
    for (let i = 0; i < 26; i++) pxRect(ctx, (i * 67 + t * 9) % w, 70 + Math.sin(t + i) * 30 + (i % 5) * 12, 2, 1, '#fff4c8');
  },
  rain(w, h, t) {
    ctx.drawImage(once('p_rain', () => { const p = new Px(w, h); vgrad(p, ['#7a9ac8', '#a8c0dc', '#d8e4ea'], 0, 0, w, 130); cloudBank(p, 9, 12, 16, 50, 12, ['#c8d4e4', '#e0e8f0', '#a8b8d0']); cityRow(p, 40, 150, { w0: 24, w1: 46, h0: 30, h1: 100, body: '#54648a', edge: '#8a9ac0', shade: '#46547a', lit: 0.26, win: ['#ffe9b0', '#3c4a6c', '#a8d0ea'], gx: 7, gy: 8, ww: 3, wh: 4 }); vgrad(p, ['#6a7a9a', '#4a5878'], 0, 150, w, 50); for (let i = 0; i < 12; i++) p.ell((i * 73) % w, 164 + (i * 17) % 32, 26, 4, '#9ab8dc'); return p.c; }), 0, 0);
    const ks = ['civA', 'granny', 'civB', 'bori', 'civC', 'teacher', 'jun', 'civD', 'civE', 'dalho']; ks.forEach((k, i) => person(k, i % 3 === 1 ? 2 : 0, 0, 24 + i * 39, 182 + (i % 3) * 7, 1));
    ks.forEach((k, i) => { if (i % 3 === 1) return; const x = 24 + i * 39, y = 168 + (i % 3) * 7; pxRect(ctx, x - 14, y - 4 - Math.round(Math.sin(t * 2 + i)), 3, 5, '#e8bc9c'); pxRect(ctx, x + 11, y - 4 + Math.round(Math.sin(t * 2 + i)), 3, 5, '#e8bc9c'); });
    ctx.globalAlpha = 0.7; for (let i = 0; i < 170; i++) { const x = (i * 29) % w, y = (i * 19 + t * 260) % h; pxRect(ctx, x, y, 1, 7, '#f0f8ff'); if (i % 5 === 0) { const s = (t * 3 + i) % 1; pxRect(ctx, x - 2 - s * 2, 160 + (i * 7) % 38, 2, 1, '#ffffff'); pxRect(ctx, x + 2 + s * 2, 160 + (i * 7) % 38, 2, 1, '#ffffff'); } } ctx.globalAlpha = 1;
  },
  lantern(w, h, t) {
    ctx.drawImage(once('p_lantern', () => { const p = new Px(w, h); vgrad(p, ['#060a1e', '#0e1638', '#1c2450'], 0, 0, w, h); const q = mulberry32(2); for (let i = 0; i < 160; i++) p.r(q() * w, q() * 130, 1, 1, q() < 0.4 ? '#ffffff' : '#7a8ac8'); p.r(0, 50, w, 150, '#241b15'); for (let y = 50; y < h; y += 8) for (let x = (y / 8) % 2 ? -8 : 0; x < w; x += 16) p.r(x, y, 15, 7, mix('#3b2a20', '#4e3829', q())); p.r(0, 48, w, 4, '#4a463b'); p.r(118, 62, 164, 112, '#0d0c0a'); p.r(122, 66, 156, 104, '#625b4a'); p.r(128, 72, 144, 92, '#24361c'); p.r(116, 172, 168, 7, '#7a6f58'); return p.c; }), 0, 0);
    beginGlow(ctx); glow(ctx, 200, 126, '#39ff88', 130, 0.4 + Math.sin(t * 2) * 0.05); glow(ctx, 200, 126, '#d8ffe8', 40, 0.6); endGlow(ctx);
    pxRect(ctx, 128, 72, 144, 1, '#b0a382'); pxRect(ctx, 198, 72, 4, 92, '#625b4a'); pxRect(ctx, 128, 116, 144, 3, '#625b4a');
    const s = Math.sin(t * 1.1) * 2; pxRect(ctx, 186 + s, 72, 1, 30, '#0d0c0a'); pxRect(ctx, 174 + s, 102, 25, 30, '#0d0c0a'); pxRect(ctx, 176 + s, 104, 21, 26, '#1f9a50'); pxRect(ctx, 178 + s, 106, 17, 22, '#39ff88'); pxRect(ctx, 182 + s, 110, 9, 14, '#d8ffe8'); pxRect(ctx, 174 + s, 116, 25, 2, '#0c3a22');
    const mx = 196 + Math.sin(t * 1.3) * 46, my = 96 + Math.cos(t * 1.9) * 16, f = Math.floor(t * 12) % 2; pxRect(ctx, mx - 5, my - (f ? 4 : 1), 5, 5, '#d1a8ff'); pxRect(ctx, mx + 2, my - (f ? 4 : 1), 5, 5, '#d1a8ff'); pxRect(ctx, mx, my - 3, 2, 7, '#ffffff');
  },
  dawn(w, h, t) {
    ctx.save(); ctx.translate(-120, -134); drawDawnCity(t); ctx.restore();
    pxRect(ctx, 0, 180, w, 20, '#3a4470'); pxRect(ctx, 0, 180, w, 2, '#ffe9a8'); for (let i = 0; i < w; i += 3) pxRect(ctx, i, 178 - (i * 7) % 4, 2, 4, i % 2 ? '#3fae5a' : '#7ee08a');
    person('bori', 2, 0, 218, 192, 2); person('lumen', 2, 0, 172, 192, 2);
  },
  people(w, h, t, line) {
    ctx.save(); ctx.translate(-120, -120); drawDawnCity(t); ctx.restore(); ctx.globalAlpha = 0.25; pxRect(ctx, 0, 0, w, h, '#ffe0b8'); ctx.globalAlpha = 1;
    beginGlow(ctx); glow(ctx, 200, 110, '#fff0c8', 130, 0.5); endGlow(ctx);
    const who = line.who || 'granny'; ctx.drawImage(bust(who, line.ex || 'smile', false, (t % 3.4) < 0.14).img, 136, 58);
  },
  table(w, h, t) {
    ctx.drawImage(once('p_table', () => {
      const p = new Px(w, h); vgrad(p, ['#1c3a78', '#4a6aa8', '#d89a80', '#ffb070'], 0, 0, w, 130); cityRow(p, 61, 128, { w0: 26, w1: 50, h0: 30, h1: 84, body: '#2e3844', edge: '#64727c', shade: '#242c36', lit: 0.34, win: ['#ffd98a', '#ffb070', '#26231c'], gx: 7, gy: 8, ww: 3, wh: 4, green: true }); vgrad(p, ['#5e5148', '#3a322c'], 0, 126, w, 74);
      p.poly([[36, 150], [364, 150], [384, 172], [16, 172]], '#c89058'); p.poly([[36, 150], [364, 150], [366, 153], [34, 153]], '#f0c088'); p.r(16, 172, 368, 5, '#7a5230'); for (const x of [30, 200, 366]) p.r(x, 177, 5, 14, '#5a3c22');
      for (let i = 0; i < 10; i++) { const x = 52 + i * 33, y = 158 + (i % 2) * 6; p.ell(x, y, 8, 4, '#0d0c0a'); p.ell(x, y - 1, 7, 3.4, i % 3 ? '#d84a5a' : '#4a88c8'); p.ell(x, y - 2, 5, 2, '#fff0c0'); }
      p.r(120, 160, 26, 7, '#e8e4ec'); for (let i = 0; i < 5; i++) p.r(122 + i * 5, 159, 4, 6, i % 2 ? '#c88a2a' : '#6a3a1a');
      return p.c;
    }), 0, 0);
    ['granny', 'min', 'teacher', 'ara', 'jun', null, 'yeonju', 'dalho', 'misun', 'taesik', 'sora'].forEach((k, i) => { const x = 32 + i * 33.5; if (!k) { pxRect(ctx, x - 9, 128, 18, 3, '#8a6238'); pxRect(ctx, x - 9, 118, 3, 24, '#8a6238'); pxRect(ctx, x + 6, 118, 3, 24, '#8a6238'); return; } person(k, 0, 0, x, 152 + Math.round(Math.sin(t * 2 + i * 1.7)), 1); });
    ctx.save(); ctx.beginPath(); ctx.rect(0, 146, w, 54); ctx.clip(); ctx.drawImage(ART.p_table, 0, 0); ctx.restore();
    person('bori', 2, 0, 96, 197, 1); person('rivet', 2, 0, 252, 199, 1); person('doc', 2, 0, 292, 199, 1);
    for (let i = 0; i < 11; i++) { const x = 8 + i * 39, y = 40 + Math.sin((i / 10) * Math.PI) * 16; if (i < 10) for (let k = 0; k < 39; k += 3) pxRect(ctx, x + k, 36 + Math.sin(((i + k / 39) / 10) * Math.PI) * 16, 2, 1, '#17130e'); pxRect(ctx, x - 3, y - 2, 7, 8, i % 2 ? '#39ff88' : '#ffb43a'); pxRect(ctx, x - 1, y, 3, 4, '#ffffff'); }
    beginGlow(ctx); for (let i = 0; i < 11; i++) glow(ctx, 8 + i * 39, 42 + Math.sin((i / 10) * Math.PI) * 16, i % 2 ? '#39ff88' : '#ffb43a', 26, 0.4); glow(ctx, 200, 150, '#ffb070', 170, 0.22); endGlow(ctx);
    for (let i = 0; i < 24; i++) { const k = (t * 0.35 + i / 24) % 1; ctx.globalAlpha = (1 - k) * 0.5; pxRect(ctx, 52 + (i % 10) * 33 + Math.sin(t * 2 + i) * 3, 154 - k * 28, 2, 2, '#ffffff'); } ctx.globalAlpha = 1;
  },
};

function drawIllustration(line, time) {
  const { x, y, w, h } = PANEL, warm = WARM.has(line.panel);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.translate(x, y);
  (PANELS[line.panel] || PANELS.lumen)(w, h, time, line);
  ctx.restore();
  // mounted like a photograph: thin white border, a strip of tape on top
  frameRect(x - 1, y - 1, w + 2, h + 2, '#14120e'); for (let i = 2; i < 6; i++) frameRect(x - i, y - i, w + i * 2, h + i * 2, warm ? '#f4ecd6' : '#d6ccb2'); pxRect(ctx, x + w / 2 - 26, y - 13, 52, 13, warm ? '#e8b85a' : '#a8946a'); pxRect(ctx, x + w / 2 - 26, y - 13, 52, 1, '#fff0c8');
}
