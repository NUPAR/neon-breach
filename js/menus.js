'use strict';
// ---------------------------------------------------------------------------
// Full-screen menus: title, settings, archive, pause, game over, ending stats
// ---------------------------------------------------------------------------
const VERSION = 'V5.1';

// keyboard + mouse list selection shared by the menus
function menuNav(m, n, rectOf) {
  if (Input.wasPressed('KeyW', 'ArrowUp')) { m.index = (m.index + n - 1) % n; Sound.sfx('hover'); }
  if (Input.wasPressed('KeyS', 'ArrowDown')) { m.index = (m.index + 1) % n; Sound.sfx('hover'); }
  let over = -1;
  for (let i = 0; i < n; i++) { const r = rectOf(i); if (r && mouseIn(r.x, r.y, r.w, r.h)) over = i; }
  if (over >= 0 && Input.mouse.moved && m.index !== over) { m.index = over; Sound.sfx('hover'); }
  return over;
}

// ---------------------------------------------------------------------------
// The logo: heavy condensed letters printed in paper white, torn open along one
// line. Behind the tear there is blue sky (after the ending the tear has won).
// ---------------------------------------------------------------------------
const GLYPH = {
  N: [[[0, 0], [12, 0], [23, 27], [23, 0], [34, 0], [34, 52], [23, 52], [11, 25], [11, 52], [0, 52]]],
  E: [[[0, 0], [31, 0], [31, 10], [11, 10], [11, 21], [27, 21], [27, 31], [11, 31], [11, 42], [31, 42], [31, 52], [0, 52]]],
  O: [[[6, 0], [28, 0], [34, 6], [34, 46], [28, 52], [6, 52], [0, 46], [0, 6]], [[11, 10], [23, 10], [23, 42], [11, 42]]],
  B: [[[0, 0], [27, 0], [33, 6], [33, 21], [29, 26], [34, 31], [34, 46], [28, 52], [0, 52]], [[11, 10], [22, 10], [22, 21], [11, 21]], [[11, 31], [23, 31], [23, 42], [11, 42]]],
  R: [[[0, 0], [28, 0], [34, 6], [34, 26], [28, 31], [35, 52], [24, 52], [17, 32], [11, 32], [11, 52], [0, 52]], [[11, 10], [23, 10], [23, 22], [11, 22]]],
  A: [[[11, 0], [24, 0], [35, 52], [24, 52], [22, 41], [13, 41], [11, 52], [0, 52]], [[17, 14], [18, 14], [21, 31], [14, 31]]],
  C: [[[6, 0], [28, 0], [34, 6], [34, 17], [23, 17], [23, 10], [11, 10], [11, 42], [23, 42], [23, 35], [34, 35], [34, 46], [28, 52], [6, 52], [0, 46], [0, 6]]],
  H: [[[0, 0], [11, 0], [11, 20], [23, 20], [23, 0], [34, 0], [34, 52], [23, 52], [23, 31], [11, 31], [11, 52], [0, 52]]],
  T: [[[0, 0], [34, 0], [34, 10], [22, 10], [22, 52], [11, 52], [11, 10], [0, 10]]],
  D: [[[0, 0], [27, 0], [34, 7], [34, 45], [27, 52], [0, 52]], [[11, 10], [23, 10], [23, 42], [11, 42]]],
};
function wordMask(lines) {
  const w = Math.max(...lines.map((l) => l.length)) * 39, h = lines.length * 59, p = new Px(w, h);
  lines.forEach((l, j) => [...l].forEach((ch, i) => { if (!GLYPH[ch]) return; GLYPH[ch].forEach((pts, k) => { p.g.globalCompositeOperation = k ? 'destination-out' : 'source-over'; p.poly(pts.map(([x, y]) => [x + i * 39, y + j * 59]), '#ffffff'); }); }));
  p.g.globalCompositeOperation = 'source-over'; return p.c;
}
// lines of text -> finished lettering. tear: the crack runs from lower left to upper right
function bigWord(lines, o = {}) {
  return once(`word${lines.join('/')}${o.sunny ? 1 : 0}${o.tear ? 1 : 0}`, () => {
    const m = wordMask(lines), w = m.width, h = m.height, rng = mulberry32(21), out = new Px(w + 14, h + 12), cut = [];
    // the crack: a jagged line, two to six pixels wide
    let y = h * 0.95, d = 0; for (let x = 0; x < w; x++) { if (x % 9 === 0) d = (rng() - 0.5) * 0.9; y += -h * 0.0041 + d; cut.push([y, 3 + 2.6 * Math.sin((x / w) * Math.PI)]); }
    const face = (fill, side) => {
      const c = makeCanvas(w, h), g = c.getContext('2d'); fill(g); g.globalCompositeOperation = 'destination-in'; g.drawImage(m, 0, 0); g.globalCompositeOperation = 'source-over';
      if (o.tear) for (let x = 0; x < w; x++) { const [a, b] = cut[x]; if (side <= 0) g.clearRect(x, Math.round(a - b / 2), 1, h); if (side >= 0) g.clearRect(x, 0, 1, Math.round(a + b / 2)); }
      return c;
    };
    const flat = (col) => (g) => { g.fillStyle = col; g.fillRect(0, 0, w, h); };
    const print = (g) => { flat(o.sunny ? '#ffffff' : '#efe7d2')(g); for (let i = 0; i < w * h / 26; i++) { g.fillStyle = rng() < 0.5 ? (o.sunny ? '#f1f7fc' : '#dcd2b8') : '#fffaf0'; g.fillRect(rng() * w | 0, rng() * h | 0, 1 + (rng() * 3 | 0), 1); } };
    if (o.tear) {
      for (const [side, dx, dy] of [[-1, 5, 0], [1, 1, 3]]) { out.g.globalAlpha = 0.75; out.g.drawImage(face(flat('#17150f'), side), dx + 2, dy + 2); out.g.globalAlpha = 1; }
      // blue sky, only inside the crack: pale at the lips, deep in the middle
      const sky = makeCanvas(w, h), g = sky.getContext('2d'); for (let x = 0; x < w; x++) { const [a, b] = cut[x], t = Math.round(a - b / 2 - 3), n = Math.round(b + 7); g.fillStyle = '#d6efff'; g.fillRect(x, t, 1, n); g.fillStyle = '#5fb4fa'; g.fillRect(x, t + 2, 1, n - 3); g.fillStyle = '#2f8ae8'; g.fillRect(x, t + 5, 1, Math.max(0, n - 8)); }
      const m2 = makeCanvas(w, h), g2 = m2.getContext('2d'); g2.drawImage(m, 0, 0); g2.drawImage(m, 3, 2); g.globalCompositeOperation = 'destination-in'; g.drawImage(m2, 0, 0); out.g.drawImage(sky, 2, 1);
      out.g.drawImage(face(print, -1), 5, 0); out.g.drawImage(face(print, 1), 1, 3);
    } else { out.g.globalAlpha = 0.75; out.g.drawImage(face(flat('#17150f'), 0), 3, 3); out.g.globalAlpha = 1; out.g.drawImage(face(print, 0), 1, 1); }
    return out.c;
  });
}

// Lumen from behind, on a rooftop, with the delivery box (about 170 pixels tall)
function paintCourier(day) {
  const p = new Px(150, 196), C = { coat: '#454a3c', coatD: '#2b2f27', coatL: '#666a54', leg: '#2a2923', legL: '#3f3d33', boot: '#17150f', box: '#ddd3b8', boxD: '#a89c7e', boxL: '#f4ecd6', skin: '#dba887', hair: '#24201c', hairL: '#4a4137' };
  // legs: weight on the right one, left knee loose
  p.poly([[50, 118], [70, 118], [67, 152], [62, 184], [47, 184], [50, 152]], C.leg); p.poly([[50, 118], [57, 118], [55, 152], [52, 184], [47, 184], [50, 152]], C.legL);
  p.poly([[68, 118], [90, 118], [87, 152], [86, 186], [70, 186], [70, 152]], C.leg); p.poly([[68, 118], [74, 118], [75, 152], [74, 186], [70, 186], [70, 152]], C.legL); p.line(76, 150, 85, 148, '#1b1a15', 1); p.line(52, 150, 61, 148, '#1b1a15', 1);
  p.poly([[45, 180], [63, 180], [64, 191], [38, 191], [39, 186]], C.boot); p.poly([[69, 182], [87, 182], [88, 193], [62, 193], [63, 188]], C.boot); p.r(38, 189, 26, 2, '#d8cdb0'); p.r(62, 191, 26, 2, '#d8cdb0');
  // coat: long, the hem lifts in the wind
  p.poly([[44, 62], [60, 52], [86, 52], [98, 64], [100, 100], [104, 130], [112, 146], [92, 140], [78, 146], [60, 138], [44, 144], [46, 104]], C.coat);
  p.poly([[78, 56], [98, 64], [100, 100], [104, 130], [112, 146], [92, 140], [80, 144], [78, 100]], C.coatD); p.poly([[44, 62], [54, 56], [54, 100], [50, 142], [44, 144], [46, 104]], C.coatL);
  p.line(62, 104, 58, 137, C.coatD, 1); p.line(88, 104, 92, 139, '#1f221b', 1); p.r(46, 128, 60, 3, '#e8dfc4'); p.r(78, 128, 28, 3, '#b5ab8e');
  // left arm, hand in the pocket
  p.poly([[46, 62], [36, 72], [32, 96], [42, 112], [50, 106], [46, 92], [50, 78]], C.coat); p.poly([[46, 62], [36, 72], [32, 96], [37, 103], [40, 90], [42, 74]], C.coatL); p.line(42, 112, 50, 106, C.coatD, 1);
  // neck and head, turned towards the tower
  p.r(60, 42, 14, 14, mix(C.skin, '#5a2a1a', 0.4)); p.ell(65, 29, 17, 18, C.hair); p.poly([[49, 24], [54, 24], [55, 40], [58, 46], [52, 46], [48, 38], [46, 33]], C.skin); p.ell(62, 34, 3, 5, C.skin); p.r(61, 33, 2, 3, mix(C.skin, '#5a2a1a', 0.45));
  p.poly([[48, 26], [52, 12], [62, 7], [76, 10], [84, 22], [83, 36], [78, 46], [70, 44], [66, 38], [66, 26], [58, 30], [56, 22]], C.hair); p.poly([[60, 8], [54, 3], [68, 7]], C.hair); p.poly([[76, 11], [86, 8], [82, 20]], C.hair); p.poly([[82, 34], [88, 42], [78, 46]], C.hair);
  p.poly([[53, 14], [62, 9], [70, 11], [58, 17], [51, 25]], C.hairL); p.line(70, 16, 76, 30, C.hairL, 1); p.line(74, 34, 72, 42, C.hairL, 1);
  // the visor, pushed up, is the only blue thing up here
  p.poly([[46, 19], [84, 20], [84, 25], [46, 25]], '#161814'); p.poly([[44, 17], [54, 17], [55, 27], [45, 26]], '#0f2a36'); p.poly([[44, 18], [51, 18], [52, 26], [45, 25]], '#3fd2f4'); p.r(45, 19, 3, 2, '#e4fbff');
  // the box
  p.poly([[74, 58], [126, 54], [132, 60], [132, 116], [126, 122], [76, 120]], C.boxD); p.poly([[70, 60], [120, 56], [120, 120], [72, 118]], C.box); p.poly([[70, 60], [120, 56], [126, 54], [78, 57]], C.boxL); p.poly([[120, 56], [132, 60], [132, 116], [120, 120]], C.boxD);
  p.r(71, 98, 49, 15, '#d8451c'); p.r(120, 98, 12, 15, '#94300f'); p.r(71, 98, 49, 1, '#f27a4e'); p.line(71, 72, 120, 69, C.boxD, 1); p.r(92, 68, 9, 5, '#35322a');
  // a moth, the mark of the crew
  const M = '#35302a'; for (const k of [-1, 1]) { const q = (pts) => pts.map(([a, b]) => [95 + a * k, b]); p.poly(q([[1, 84], [7, 78], [15, 76], [15, 81], [10, 87], [1, 89]]), M); p.poly(q([[1, 88], [9, 88], [10, 92], [6, 95], [1, 91]]), M); p.line(95 + k, 81, 95 + k * 5, 75, M, 1); } p.r(94, 81, 2, 13, M);
  const tag = bakeText('하늘배달', '#fff0dc', 12, true); p.g.drawImage(tag, Math.round(95.5 - tag.width / 2), 99);
  // strap over the shoulder
  p.poly([[56, 53], [62, 52], [73, 72], [70, 80]], '#1c1a15'); p.poly([[70, 104], [76, 104], [52, 112], [50, 107]], '#1c1a15');
  p.outline('#0e0d0a'); p.rim(day ? '#fff6dc' : '#ffdf9e', day ? '#cfe6fa' : null, 0.6, 2); p.shade(day ? '#3a4a5a' : '#0b0a08', 0.45, day ? 0.25 : 0.5);
  return p.c;
}
// foreground of the title: the roof itself, pots, tank, pole and cables
function paintRoof(day) {
  const p = new Px(W + 40, H), rng = mulberry32(44), R = (a, b) => a + rng() * (b - a), g = day ? ['#4aa874', '#3f9466', '#2f7650'] : ['#2f5744', '#264838', '#1b352a'], wall = day ? ['#d8ccb4', '#a89c86', '#efe6d2'] : ['#38372e', '#24231d', '#8d7d5e'], dk = day ? '#4a4438' : '#12110d';
  // utility pole with far too many cables
  const px = 632; p.r(px, 40, 7, 300, day ? '#8a8474' : '#1d1c17'); p.r(px, 40, 2, 300, day ? '#d8d0bc' : '#7a6c50'); for (const [y, a] of [[58, 26], [72, 20]]) { p.r(px - a, y, a * 2 + 7, 3, dk); for (const q of [-a, -a / 2, a / 2, a + 4]) p.r(px + q, y - 4, 3, 4, dk); } p.r(px - 15, 88, 13, 22, day ? '#a8a290' : '#2b2a23'); p.r(px - 15, 88, 3, 22, day ? '#e0dac6' : '#8a7a5a'); p.r(px + 8, 92, 12, 18, day ? '#8c8674' : '#201f19');
  for (const [y0, y1, sag, x1] of [[56, 12, 26, 260], [58, 34, 34, 300], [60, 20, 44, 330], [71, 60, 30, 250], [73, 96, 40, 420]]) for (let x = x1; x < px; x++) { const k = (x - x1) / (px - x1); p.r(x, y1 + (y0 - y1) * k + Math.sin(k * Math.PI) * sag, 1, 1, dk); }
  for (let i = 0; i < 26; i++) p.ell(px - 6 + R(-9, 9), 118 + R(-5, 5), 3, 2, dk);
  // floor of the roof, low wall behind it
  p.poly([[0, 318], [W + 40, 312], [W + 40, H], [0, H]], g[1]); for (let i = 0; i < 700; i++) { const y = R(316, H); p.r(R(0, W + 40), y, R(2, 14), 1, rng() < 0.5 ? g[0] : g[2]); }
  for (let i = 0; i < 7; i++) p.ell(R(260, 620), R(326, 354), R(12, 38), R(1.5, 4), day ? '#8fc8e8' : '#3d5648'); 
  p.r(0, 296, W + 40, 22, wall[0]); p.r(0, 296, W + 40, 4, wall[2]); p.r(0, 300, W + 40, 1, wall[1]); p.r(0, 314, W + 40, 5, wall[1]); for (let i = 0; i < 26; i++) { const x = R(0, W + 40); for (let y = 301; y < 301 + R(3, 13); y++) p.r(x, y, 1, 1, wall[1]); }
  // herbs in styrofoam boxes: bare stalks under the smoke, green after it
  for (const [x, w] of [[300, 40], [346, 30], [574, 34]]) { p.r(x, 306, w, 15, day ? '#f8f6ee' : '#8f8a78'); p.r(x, 306, w, 3, day ? '#ffffff' : '#c9bf9f'); p.r(x, 319, w, 2, day ? '#c8c4b4' : '#4a473b'); p.r(x + 2, 304, w - 4, 3, '#3a2c1e'); for (let i = 0; i < w / 3; i++) { const a = x + 4 + R(0, w - 8), b = R(5, day ? 20 : 11); p.line(a, 305, a + R(-3, 3), 305 - b, day ? '#3f9a4a' : '#4a4433', 1); if (day) { p.ell(a + R(-3, 3), 305 - b, 3, 2.4, rng() < 0.5 ? '#6cc860' : '#3f9a4a'); if (rng() < 0.4) p.r(a, 305 - b * 0.6, 2, 4, '#e8432a'); } } }
  // satellite dish and an air conditioner
  p.ell(402, 292, 11, 9, dk); p.ell(401, 291, 10, 8, day ? '#e8e4d8' : '#6b675a'); p.ell(403, 292, 8, 6, day ? '#c8c4b6' : '#4a483e'); p.line(402, 292, 412, 283, dk, 1); p.r(400, 299, 3, 8, dk);
  p.r(424, 303, 34, 22, day ? '#ece8dc' : '#5e5a4c'); p.r(424, 303, 34, 2, day ? '#ffffff' : '#a89a78'); p.ell(436, 314, 8, 8, day ? '#b8b4a6' : '#38362d'); p.ell(436, 314, 2, 2, day ? '#8a8678' : '#6b675a'); for (let y = 308; y < 322; y += 3) p.r(448, y, 8, 1, day ? '#a8a498' : '#38362d');
  return p.c;
}

const TitleMenu = {
  index: 0, warn: 0,
  items() { return (Save.data.run ? ['menu_continue'] : []).concat(['menu_new', 'menu_settings', 'menu_archive']); },
  top() { return 332 - this.items().length * 22 - 92; },
  rect(i) { return { x: 40, y: this.top() + 58 + i * 22, w: 228, h: 21 }; },
  open() { this.index = 0; this.warn = 0; },
  update(dt, game) {
    this.warn -= dt;
    const items = this.items();
    this.index = Math.min(this.index, items.length - 1);
    const over = menuNav(this, items.length, (i) => this.rect(i));
    if (Input.wasPressed('Enter', 'NumpadEnter', 'Space') || (Input.clicked() && over >= 0)) {
      const id = items[this.index];
      if (id === 'menu_new' && Save.data.run && this.warn <= 0) { this.warn = 4; Sound.sfx('deny'); return; }
      Sound.sfx('select');
      game.menuSelect(id);
    }
    if (Input.wasPressed('KeyL')) { setLanguage(LANG === 'en' ? 'ko' : 'en'); Sound.sfx('select'); }
  },
  courier(x, y, time, sunny) {
    // the scarf streams out behind, over the box
    ctx.drawImage(once(sunny ? 'courier-d' : 'courier-n', () => paintCourier(sunny)), x, y);
    const tail = (n, oy, a, ph, c, d, th) => { for (let i = 0; i < n; i++) { const k = i / n, q = Math.sin(time * 5 - i * 0.13 + ph) * a * k + Math.sin(time * 2.1 - i * 0.05) * 5 * k, h = Math.round(th * (1 - k * 0.35)), yy = Math.round(y + oy - k * 13 + q); pxRect(ctx, x + 70 + i, yy, 1, h, c); pxRect(ctx, x + 70 + i, yy + h - 3, 1, 3, d); if ((i + Math.floor(ph)) % 19 < 9) pxRect(ctx, x + 70 + i, yy, 1, 1, '#ffb08a'); } };
    tail(66, 46, 7, 1.6, '#c9401a', '#8a2a10', 9); tail(80, 41, 8, 0, HOT, '#c43c14', 11);
    const p = once('scarf', () => { const q = new Px(50, 24); q.poly([[6, 4], [20, 0], [38, 2], [42, 12], [30, 20], [12, 20], [3, 13]], HOT); q.poly([[4, 12], [16, 14], [40, 9], [42, 13], [30, 20], [12, 20]], '#c43c14'); q.line(8, 6, 34, 4, '#ffa27a', 1); return q.outline('#2a0f08').c; }); ctx.drawImage(p, x + 42, y + 40);
  },
  draw(game, time) {
    const m = Input.mouse, px = m.inside ? (m.x / W - 0.5) * 2 : Math.sin(time * 0.2), py = m.inside ? (m.y / H - 0.5) * 2 : 0, sunny = Save.data.endings.length > 0;
    this.px = lerp(this.px || 0, px, 0.06); this.py = lerp(this.py || 0, py, 0.06);
    if (sunny) drawDawnCity(time, this.px, this.py); else drawNightCity(time, this.px, this.py, 0.7, 0.8);
    if (!sunny) ctx.drawImage(once('titleshade', () => { const p = new Px(W, H), g = p.g.createLinearGradient(0, 0, 330, 90); g.addColorStop(0, 'rgba(13,12,9,0.62)'); g.addColorStop(1, 'rgba(13,12,9,0)'); p.g.fillStyle = g; p.g.fillRect(0, 0, W, H); return p.c; }), 0, 0);
    ctx.drawImage(once(sunny ? 'roof-d' : 'roof-n', () => paintRoof(sunny)), -20 - Math.round(this.px * 14), Math.round(-this.py * 3));
    const cx = 462 - Math.round(this.px * 14), cy = 141 - Math.round(this.py * 3); drawShadow(ctx, cx + 72, cy + 192, 46, 4, 0.45); this.courier(cx, cy, time, sunny);
    if (!sunny) { ctx.globalAlpha = 0.3; for (let i = 0; i < 44; i++) { const y = ((i * 67 + time * 560) % (H + 40)) - 20, x = (((i * 131 - time * 140) % W) + W) % W; pxRect(ctx, x, y, 1, 11, '#f4e8c8'); } ctx.globalAlpha = 1; }
    // logo; light leaks through the tear
    beginGlow(ctx); const pulse = 0.16 + Math.sin(time * 1.3) * 0.04; for (let i = 0; i < 5; i++) glow(ctx, 60 + i * 46, 126 - i * 21, '#4aa8ff', 54, pulse); endGlow(ctx);
    ctx.drawImage(bigWord(['NEON', 'BREACH'], { tear: true, sunny }), 34, 18);
    this.waybill(time);
    uiText(T('title_keys'), W / 2, 341, sunny ? '#0f3323' : '#d6ccb0', sunny ? { align: 'center' } : { shadow: INK, align: 'center' });
    uiText(T('made_by'), W - 14, 8, TXT, { bold: true, align: 'right', shadow: INK }); uiText(VERSION, W - 14, 22, sunny ? '#ffffff' : '#a89c80', { align: 'right', shadow: INK });
    drawPointer();
  },
  // the menu is a waybill: who sends it, what is in it, and what to do next
  waybill(time) {
    const x = 34, w = 240, y = this.top(), items = this.items(), h = 58 + items.length * 22 + 26;
    drawSlip(x, y, w, h, { bottom: 'tear', lift: 3 });
    pxRect(ctx, x + 6, y + 7, w - 12, 17, PRINT); uiText(T('wb_head'), x + 12, y + 10, PAPER, { bold: true }); uiText(Save.data.best > 0 ? `BEST ${Save.data.best}` : 'NO. 0447', x + w - 12, y + 10, PAPER, { align: 'right' });
    let fx = x + 10; for (const [k, v] of [['wb_item', 'wb_sky'], ['wb_to', 'wb_seoul']]) { uiText(T(k), fx, y + 28, PRINT2); fx += uiWidth(T(k)) + 6; uiText(T(v), fx, y + 28, PRINT, { bold: true }); fx += uiWidth(T(v), 12, true) + 16; }
    uiText(T('title_sub'), x + 10, y + 42, STAMP);
    items.forEach((id, i) => {
      const r = this.rect(i), sel = i === this.index;
      pxRect(ctx, r.x, r.y - 1, r.w, 1, RULE);
      if (sel) { pxRect(ctx, r.x - 6, r.y, r.w + 12, r.h - 1, HOT); pxRect(ctx, r.x - 6, r.y + r.h - 3, r.w + 12, 2, '#cf4318'); }
      pxRect(ctx, r.x + 5, r.y + 5, 10, 10, sel ? '#3a1206' : PRINT); pxRect(ctx, r.x + 6, r.y + 6, 8, 8, sel ? '#ffe9d8' : PAPER);
      if (sel) { pxLine(ctx, r.x + 7, r.y + 9, r.x + 9, r.y + 12, STAMP, 2); pxLine(ctx, r.x + 9, r.y + 12, r.x + 15, r.y + 4, STAMP, 2); }
      uiText(T(id), r.x + 23, r.y + 4, sel ? '#1d0d05' : PRINT, { bold: true });
      if (id === 'menu_continue') { const c = Save.data.run; uiText(T('continue_info', STAGES[c.stage].id, checkpointName(c)), r.x + r.w - 4, r.y + 4, sel ? '#1d0d05' : PRINT2, { align: 'right' }); }
    });
    const by = y + h - 21; pxRect(ctx, x + 6, by - 4, w - 12, 1, RULE);
    if (this.warn > 0) uiText(T('new_warn'), x + 10, by, Math.floor(time * 4) % 2 ? STAMP : PRINT, { bold: true }); else { barcode(x + 10, by, 110, 12, 447); drawText(ctx, 'NB-0447-2061', x + 128, by + 4, PRINT2, 1); drawText(ctx, 'SEOUL', x + w - 30, by + 4, PRINT2, 1); }
  },
};
const checkpointName = (c) => (c.at === 'hub' ? T('at_hub') : c.at === 'boss' ? T('at_boss') : T('at_wave', c.wave + 1));

// ---------------------------------------------------------------------------
const Settings = {
  index: 0, back: 'title', t: 0,
  rows() { return ['lang', 'diff', 'master', 'music', 'sfx', 'shake', 'flash', 'full', 'back']; },
  rect(i) { return { x: 130, y: 62 + i * 27, w: 380, h: 23 }; },
  open(game, back) { this.back = back; this.t = 0; this.index = 0; game.setState('settings'); Input.flush(); },
  value(k) {
    const s = Save.data.set;
    if (k === 'lang') return T('lang_name');
    if (k === 'diff') return T(DIFFS[s.diff].key);
    if (k === 'shake' || k === 'flash') return T(`lvl_${s[k]}`);
    if (k === 'full') return T(document.fullscreenElement ? 'on' : 'off');
    return '';
  },
  change(k, d, game) {
    const s = Save.data.set;
    if (k === 'back') return this.close(game);
    if (k === 'lang') setLanguage(LANG === 'en' ? 'ko' : 'en');
    else if (k === 'full') toggleFullscreen();
    else if (k === 'diff') { s.diff = (s.diff + d + 3) % 3; if (game.player) game.refreshStats(); } else if (k === 'shake' || k === 'flash') { s[k] = (s[k] + d + 3) % 3; if (k === 'shake') game.addShake(6); else game.flash('#ffffff', 0.25); } else { s[k] = clamp(s[k] + d, 0, 10); Sound.applyVolume(); }
    Save.write(); Sound.sfx('select');
  },
  close(game) { Sound.sfx('select'); Save.write(); game.setState(this.back); },
  update(dt, game) {
    this.t += dt;
    const rows = this.rows(), over = menuNav(this, rows.length, (i) => this.rect(i)), k = rows[this.index];
    if (this.t < 0.15) return;
    if (Input.wasPressed('Escape')) return this.close(game);
    if (Input.wasPressed('KeyA', 'ArrowLeft') && k !== 'back') return this.change(k, -1, game);
    if (Input.wasPressed('KeyD', 'ArrowRight') && k !== 'back') return this.change(k, 1, game);
    if (Input.wasPressed('Enter', 'NumpadEnter', 'Space')) return this.change(k, 1, game);
    if (over < 0) return;
    if (['master', 'music', 'sfx'].includes(k)) {
      // drag the slider directly
      if (Input.isDown('Mouse0')) { const r = this.rect(over), v = clamp(Math.round((Input.mouse.x - (r.x + 206)) / 13), 0, 10); if (v !== Save.data.set[k]) { Save.data.set[k] = v; Sound.applyVolume(); Save.write(); Sound.sfx('hover'); } }
    } else if (Input.clicked()) this.change(k, Input.mouse.x < this.rect(over).x + 230 && k !== 'back' && k !== 'lang' && k !== 'full' ? -1 : 1, game);
  },
  draw(game, time) {
    drawNightCity(time, 0, 0, 0.7, 1); dim(0.62);
    cyberPanel(112, 44, 416, 266); uiText(T('set_title'), 130, 10, TXT, { size: 24, bold: true, shadow: INK });
    this.rows().forEach((k, i) => {
      const r = this.rect(i), sel = i === this.index, ty = r.y + 6, c = sel ? '#1d0d05' : TXT;
      if (sel) { pxRect(ctx, 113, r.y - 1, 414, r.h + 3, HOT); pxRect(ctx, 113, r.y + r.h, 414, 2, '#cf4318'); } else if (i && i - 1 !== this.index) pxRect(ctx, r.x, r.y - 2, r.w, 1, '#2b2821');
      if (k === 'back') return uiText(T('set_back'), W / 2, ty, c, { align: 'center', bold: sel });
      uiText(T(`set_${k}`), r.x + 12, ty, c, { bold: sel });
      if (['master', 'music', 'sfx'].includes(k)) {
        // a slider: ticks, a track and a knob
        const v = Save.data.set[k], x0 = r.x + 206; for (let q = 0; q <= 10; q++) pxRect(ctx, x0 + q * 13, r.y + 7, 1, 9, sel ? '#a83410' : '#4a4539'); pxRect(ctx, x0, r.y + 10, 131, 3, sel ? '#7a240a' : '#080705'); pxRect(ctx, x0, r.y + 10, v * 13, 3, sel ? '#1d0d05' : '#d9d0b8');
        pxRect(ctx, x0 + v * 13 - 4, r.y + 3, 9, 17, '#080705'); pxRect(ctx, x0 + v * 13 - 3, r.y + 4, 7, 14, PAPER); pxRect(ctx, x0 + v * 13 - 3, r.y + 16, 7, 2, '#b3a98d'); pxRect(ctx, x0 + v * 13, r.y + 6, 1, 9, '#8d8468'); uiText(String(v), r.x + r.w - 8, ty, c, { align: 'right', bold: true });
      } else { uiText(this.value(k), r.x + 271, ty, c, { align: 'center', bold: true }); if (sel) { uiText('<', r.x + 200, ty, c, { bold: true }); uiText('>', r.x + 338, ty, c, { bold: true }); } }
    });
    if (this.rows()[this.index] === 'diff') uiText(T(`${DIFFS[Save.data.set.diff].key}_d`), W / 2, 318, '#f0dcae', { align: 'center', shadow: INK });
    uiText(T('set_hint'), W / 2, 338, '#cbbf9f', { align: 'center', shadow: INK, outline: true });
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Archive: records + readable data logs
// ---------------------------------------------------------------------------
const Archive = {
  index: 0, top: 0, rows: 17, reading: null,
  rowRect(i) { return i < this.top || i >= this.top + this.rows ? null : { x: 322, y: 66 + (i - this.top) * 15, w: 284, h: 15 }; },
  update(game) {
    if (this.reading) { if (game.stateT > 0.2 && (Input.confirm() || Input.wasPressed('Escape'))) { this.reading = null; game.stateT = 0; Sound.sfx('select'); } return; }
    const over = menuNav(this, LOGS.length, (i) => this.rowRect(i));
    if (Input.mouse.wheel) this.top = clamp(this.top + Math.sign(Input.mouse.wheel) * 2, 0, Math.max(0, LOGS.length - this.rows)); else if (!Input.mouse.moved) { if (this.index < this.top) this.top = this.index; if (this.index >= this.top + this.rows) this.top = this.index - this.rows + 1; }
    if (game.stateT < 0.2) return;
    if (Input.wasPressed('Escape')) { Sound.sfx('select'); game.setState('title'); return; }
    if (Input.wasPressed('Enter', 'NumpadEnter') || (Input.clicked() && over >= 0)) {
      const log = LOGS[this.index];
      if (Save.data.logs.includes(log.id)) { this.reading = log; game.stateT = 0; Sound.sfx('select'); } else Sound.sfx('deny');
    } else if (Input.clicked() && !mouseIn(20, 44, 600, 290)) { Sound.sfx('select'); game.setState('title'); }
  },
  draw(time) {
    drawNightCity(time, 0, 0, 0.7, 1); dim(0.62);
    const d = Save.data;
    uiText(T('archive_title'), 22, 8, TXT, { size: 24, bold: true, shadow: INK });
    drawSlip(20, 42, 286, 292, { top: 'perf', bottom: 'flat', lift: 3 });
    let y = 52;
    const NO = '#aea386', dots = (x, w2) => { for (let q = x; q < x + w2; q += 3) pxRect(ctx, q, y + 10, 1, 1, '#a59a7c'); };
    const row = (a, b) => { uiText(a, 34, y, PRINT); uiText(b, 292, y, PRINT, { align: 'right', bold: true }); const l = 34 + uiWidth(a) + 5; dots(l, 292 - uiWidth(b, 12, true) - 5 - l); y += 14; };
    const head = (t) => { y += 4; pxRect(ctx, 30, y, 266, 14, PRINT); uiText(t, 35, y + 2, PAPER, { bold: true }); y += 16; };
    row(T('best'), String(d.best)); row(T('furthest'), d.furthest ? `SECTOR 0${d.furthest}` : '-'); row(T('implants_found'), `${d.implants.length} / ${IMPLANTS.length}`); row(T('stat_mem'), `${d.memories.length} / ${ECHOES.length}`); row(T('stat_freed'), String(d.freed || 0));
    head(T('endings')); for (const e of ['human', 'machine']) { const k = d.endings.includes(e); uiText(k ? T(`ending_${e}`) : T('unknown'), 35, y, k ? STAMP : NO, { bold: k }); y += 13; }
    head(T('synergies')); SYNERGIES.forEach((s, i) => { const k = d.synergies.includes(s.id); uiText(k ? L(s.name) : T('unknown'), 35 + (i % 2) * 130, y + Math.floor(i / 2) * 13, k ? onPaper(TAGS[s.tag].color) : NO, { bold: k }); }); y += 39;
    head(T('deliveries')); for (const q of QUESTS) { const k = d.quests.includes(q.id); uiText(k ? L(q.name) : T('unknown'), 35, y, k ? PRINT : NO); if (k) uiText('✓', 292, y, STAMP, { align: 'right', bold: true }); y += 12; }
    cyberPanel(314, 42, 306, 292);
    uiText(T('logs'), 328, 49, TXT, { bold: true }); uiText(`${d.logs.length} / ${LOGS.length}`, 604, 49, MUTED, { align: 'right' });
    const bh = 255; pxRect(ctx, 610, 66, 3, bh, '#1e1c17'); pxRect(ctx, 610, 66 + Math.round(bh * this.top / LOGS.length), 3, Math.max(10, Math.round(bh * Math.min(1, this.rows / LOGS.length))), '#d9d0b8');
    LOGS.forEach((log, i) => {
      const r = this.rowRect(i); if (!r) return;
      const k = d.logs.includes(log.id), sel = i === this.index;
      if (sel) pxRect(ctx, r.x, r.y, r.w, r.h, HOT);
      drawText(ctx, String(i + 1).padStart(2, '0'), r.x + 6, r.y + 5, sel ? '#7a240a' : k ? '#d9d0b8' : '#4a4539');
      let t = k ? L(log.title) : T('log_locked'); while (uiWidth(t) > 250) t = t.slice(0, -2) + '…';
      uiText(t, r.x + 22, r.y + 1, sel ? '#1d0d05' : k ? TXT : '#5c574b', { bold: sel && k });
    });
    uiText(T('log_hint'), W / 2, 341, '#cbbf9f', { align: 'center', shadow: INK, outline: true });
    if (this.reading) {
      dim(0.7); drawSlip(90, 48, 460, 260, { bottom: 'tear', lift: 4 });
      pxRect(ctx, 104, 60, 432, 18, PRINT); uiText(L(this.reading.title), 112, 63, PAPER, { bold: true });
      uiParagraph(L(this.reading.body), 112, 92, 416, PRINT, { lineHeight: 18 });
      barcode(112, 284, 90, 10, this.reading.id.length * 31 + this.reading.id.charCodeAt(0)); uiText(T('log_back'), 528, 283, PRINT2, { align: 'right' });
    }
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Pause: installed cyberware, weapons and numbers
// ---------------------------------------------------------------------------
const Pause = {
  buttons() { return [{ id: 'resume', key: ['Escape', 'KeyP'] }, { id: 'settings_key', key: ['KeyO'] }, { id: 'retry_cp', key: ['KeyR'] }, { id: 'quit', key: ['KeyQ'] }].map((b, i) => ({ ...b, label: T(b.id), x: 20 + i * 152, y: 304, w: 144, h: 22 })); },
  update(game) {
    if (game.stateT < 0.12) return;
    const b = this.buttons().find((q) => Input.wasPressed(...q.key) || clickedIn(q));
    if (!b) return;
    Sound.sfx('select');
    if (b.id === 'resume') game.resume(); else if (b.id === 'settings_key') Settings.open(game, 'pause'); else if (b.id === 'retry_cp') game.retry(); else game.toTitle();
  },
  draw(game, time) {
    dim(0.8); dim(0.75, INK, 0, 326, W, 34);
    uiText(T('paused'), 22, 9, TXT, { size: 24, bold: true, shadow: INK });
    const run = game.run, st = game.stats; let tip = null;
    cyberPanel(20, 42, 316, 228); uiText(T('build'), 34, 50, MUTED);
    const ids = Object.keys(run.implants); if (!ids.length) uiText(T('no_implants'), 34, 72, MUTED);
    ids.forEach((id, i) => {
      const def = IMPLANT_BY_ID[id], x = 32 + (i % 2) * 150, y = 68 + Math.floor(i / 2) * 18; if (y > 250) return;
      const hot = mouseIn(x, y, 146, 17); if (hot) { tip = def; pxRect(ctx, x, y, 146, 17, '#26231c'); }
      drawSprite(ctx, still(SPR[SLOTS[def.slot].icon]), x + 9, y + 9);
      let n = L(def.name); while (uiWidth(n) > 104) n = n.slice(0, -2) + '…';
      uiText(n, x + 21, y + 2, RARITY[def.rarity].color); if (run.implants[id] > 1) uiText(`x${run.implants[id]}`, x + 142, y + 2, '#ffffff', { align: 'right' });
    });
    cyberPanel(346, 42, 274, 228);
    let y = 52; const X = 360, R = 606;
    const stat = (a, b, c = '#ffffff') => { uiText(a, X + ((stat.n % 2) ? 126 : 0), y, '#a59d8b'); uiText(b, X + ((stat.n % 2) ? 246 : 112), y, c, { align: 'right', bold: true }); if (stat.n++ % 2) y += 15; }; stat.n = 0;
    stat('DMG', `x${game.playerDamage().toFixed(2)}`, '#ffb070'); stat('RATE', (1 / st.fireInterval).toFixed(1)); stat('CRIT', `${Math.round(st.crit * 100)}%`, '#f2c84b'); stat('CRIT x', st.critMult.toFixed(1), '#f2c84b'); stat('SHOTS', String(st.shots)); stat('PIERCE', String(st.pierce)); stat('SPEED', String(Math.round(st.speed))); stat('DASH', `${st.dashCharges} / ${st.dashCd.toFixed(2)}s`, '#a8cc5a'); stat('ENERGY', String(st.maxEn)); stat('RAM', String(st.maxRam), '#c9b6dc'); stat('DRONES', String(st.drones)); stat('THREAT', `x${game.threat.toFixed(2)}`, '#ff8a1f');
    y += 5; uiText('LOAD', X, y, '#a59d8b'); meter(X + 38, y + 5, 160, 5, run.load / 100, loadColor(run.load)); uiText(`${Math.round(run.load)}%`, R, y, loadColor(run.load), { align: 'right', bold: true }); y += 18;
    WEAPON_KEYS.forEach((id, i) => { const lv = run.weapons[id], w = WEAPONS[id], x = X + (i % 2) * 126; ctx.globalAlpha = lv ? 1 : 0.3; drawSprite(ctx, still(SPR[w.icon]), x + 18, y + 8 + Math.floor(i / 2) * 18); uiText(lv ? T('lv', lv) : '-', x + 42, y + 2 + Math.floor(i / 2) * 18, lv ? w.color : FAINT); ctx.globalAlpha = 1; }); y += 40;
    uiText(T('synergies_active'), X, y, MUTED); y += 15; if (!st.synergies.length) uiText('-', X, y, FAINT);
    st.synergies.forEach((id, i) => uiText(L(SYNERGY_BY_ID[id].name), X + (i % 2) * 126, y + Math.floor(i / 2) * 14, TAGS[SYNERGY_BY_ID[id].tag].color));
    if (tip) uiText(`${L(tip.name)}: ${L(tip.desc)}`, W / 2, 281, '#ffffff', { align: 'center' }); else { const q = game.activeQuest(); if (q) uiText(`${T('dlv')}: ${L(q.goal)}`, W / 2, 281, '#d6e6a0', { align: 'center' }); }
    for (const b of this.buttons()) button(b);
    uiText(T('title_keys'), W / 2, 338, MUTED, { align: 'center' });
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
const GameOver = {
  buttons() { const c = Save.data.run; return [{ id: 'retry', key: ['Enter', 'NumpadEnter', 'KeyR'], label: T('retry_from', c ? checkpointName(c) : T('at_hub')), x: 286, y: 276, w: 316, h: 26 }, { id: 'title', key: ['Escape'], label: T('go_title'), x: 286, y: 310, w: 316, h: 22 }]; },
  update(game) {
    if (game.stateT < 0.6) return;
    const b = this.buttons().find((q) => Input.wasPressed(...q.key) || clickedIn(q));
    if (!b) return;
    Sound.sfx('select'); if (b.id === 'retry') game.retry(); else game.toTitle();
  },
  draw(game, time) {
    dim(0.74); const t = game.stateT, k = easeOut(t / 0.45), x = 286, w = 316, h = 224, y = Math.round(34 - (1 - k) * 60);
    ctx.globalAlpha = 0.8; ctx.drawImage(bust('lumen', 'sad', false, true).img, 22, 78, 256, 288); ctx.globalAlpha = 1;
    ctx.drawImage(once('overshade', () => { const p = new Px(290, H), g = p.g.createLinearGradient(0, 60, 0, H); g.addColorStop(0, 'rgba(11,10,8,0.15)'); g.addColorStop(1, 'rgba(11,10,8,0.92)'); p.g.fillStyle = g; p.g.fillRect(0, 0, 290, H); return p.c; }), 0, 0);
    ctx.globalAlpha = k; drawSlip(x, y, w, h, { bottom: 'tear', lift: 4 });
    pxRect(ctx, x + 8, y + 9, w - 16, 19, PRINT); uiText(T('go_slip'), x + 15, y + 13, PAPER, { bold: true }); uiText('NO. 0447', x + w - 15, y + 13, PAPER, { align: 'right' });
    field(T('go_from'), L(SPEAKERS.lumen.name), x + 14, y + 38, w - 28); field(T('go_at'), `${game.stage.id}. ${stageName(game.stage)}`, x + 14, y + 58, w - 28); field(T('go_score'), String(game.score), x + 14, y + 78, w - 28);
    const tk = STRINGS.en[`tip_${game.lastHit}`] ? `tip_${game.lastHit}` : 'tip_bullet'; uiText(T('go_why'), x + 14, y + 101, PRINT2);
    uiParagraph(T(tk), x + 14, y + 116, w - 28, PRINT, { bold: true, lineHeight: 15, maxLines: 2 });
    if (game.mercy() > 0) uiParagraph(T('mercy', Math.round(game.mercy() * 100)), x + 14, y + 152, 190, PRINT2, { lineHeight: 13, maxLines: 2 });
    barcode(x + 14, y + h - 30, 130, 14, 1447);
    ctx.globalAlpha = 1; if (t > 0.55) { const z = clamp((t - 0.55) / 0.1, 0, 1); ctx.globalAlpha = 0.4 + z * 0.52; stamp(T('go_stamp'), x + w - (LANG === 'en' ? 88 : 62), y + h - 38 - Math.round((1 - z) * 10)); ctx.globalAlpha = 1; }
    for (const b of this.buttons()) button(b);
    drawPointer();
  },
};

const EndingStats = {
  draw(game, time) {
    drawDawnCity(time, Math.sin(time * 0.15), 0);
    const human = game.endingType === 'human';
    ctx.drawImage(liveBust(human ? 'lumen' : 'bori', human ? 'smile' : 'soft', time, false).img, 372, 76, 256, 288);
    ctx.drawImage(bigWord(['THE END'], { sunny: true }), 34, 14);
    const x = 34, y = 78, w = 316, rows = [[T('final_load'), `${Math.round(game.run.load)}%`], ...endingRows(game), [T('stat_time'), clock(game.playTime)], [T('stat_diff'), T(diff().key)]];
    drawSlip(x, y, w, 246, { bottom: 'tear', lift: 4 });
    pxRect(ctx, x + 8, y + 9, w - 16, 19, PRINT); uiText(T('receipt'), x + 15, y + 13, PAPER, { bold: true }); uiText('2061', x + w - 15, y + 13, PAPER, { align: 'right' });
    uiText(T(`ending_${game.endingType}`), x + 14, y + 34, STAMP, { bold: true });
    uiText(T('final_score'), x + 14, y + 56, PRINT); uiText(String(game.score), x + w - 14, y + 50, PRINT, { size: 24, bold: true, align: 'right' }); if (game.newBest) uiText(T('new_best'), x + 90, y + 56, STAMP, { bold: true });
    for (let q = x + 14; q < x + w - 14; q += 5) pxRect(ctx, q, y + 77, 3, 1, PRINT2);
    if (game.stateT > 0.8) { ctx.globalAlpha = 0.62; stamp(T('delivered'), x + (LANG === 'en' ? 204 : 184), y + 150, STAMP, LANG === 'en' ? 12 : 24); ctx.globalAlpha = 1; }
    rows.forEach(([a, b], i) => { const yy = y + 82 + i * 14; uiText(a, x + 14, yy, PRINT); uiText(b, x + w - 14, yy, PRINT, { bold: true, align: 'right' }); const l = x + 19 + uiWidth(a); for (let q = l; q < x + w - 19 - uiWidth(b, 12, true); q += 3) pxRect(ctx, q, yy + 10, 1, 1, '#a59a7c'); });
    for (let q = x + 14; q < x + w - 14; q += 5) pxRect(ctx, q, y + 86 + rows.length * 14, 3, 1, PRINT2);
    barcode(x + 14, y + 222, 110, 13, 2061); uiText(T('made_by'), x + w - 14, y + 222, PRINT, { bold: true, align: 'right' });
    if (game.stateT > 1 && Math.floor(time * 2) % 2 === 0) uiText(T('to_title'), W / 2, 338, '#ffffff', { align: 'center', shadow: '#1c2636', outline: true });
    drawPointer();
  },
};
