'use strict';
// ---------------------------------------------------------------------------
// Large bust portraits (128x144) with expressions, blinking and lip flap.
// One face painter + per-character hair, clothes and props.
// expressions: neutral smile sad angry shock soft (eyes closed)
// ---------------------------------------------------------------------------
const BW = 128, BH = 144;

const HAIR = {
  // each: back(p, h) is painted behind the face, front(p, h) over it. h = colours {b,d,l,s}
  messy: {
    back: (p, h) => p.poly([[34, 40], [40, 20], [56, 11], [74, 11], [90, 22], [95, 42], [92, 66], [84, 70], [44, 70], [36, 64]], h.d),
    front: (p, h) => {
      p.poly([[37, 50], [36, 34], [44, 19], [58, 12], [74, 13], [88, 23], [92, 40], [90, 54], [85, 40], [80, 50], [76, 36], [66, 48], [62, 34], [52, 47], [48, 36], [41, 54]], h.b);
      p.poly([[44, 24], [58, 15], [70, 15], [58, 22], [48, 32]], h.l); p.poly([[72, 16], [82, 22], [88, 36], [80, 30]], h.l);
      p.poly([[36, 40], [32, 52], [38, 62], [42, 48]], h.b); p.poly([[90, 40], [96, 50], [90, 64], [86, 50]], h.d);
      p.poly([[56, 13], [50, 5], [62, 11]], h.b); p.poly([[76, 13], [86, 8], [84, 19]], h.b);
      if (h.s) { p.poly([[70, 14], [76, 15], [79, 34], [75, 46], [73, 32]], h.s); p.poly([[72, 16], [74, 16], [76, 30]], '#ffffff'); }
    },
  },
  swept: {
    back: (p, h) => p.poly([[34, 40], [42, 18], [60, 10], [80, 14], [92, 30], [93, 62], [36, 62]], h.d),
    front: (p, h) => { p.poly([[37, 48], [36, 32], [46, 16], [64, 9], [82, 15], [92, 30], [91, 52], [86, 38], [74, 28], [58, 28], [46, 34], [41, 50]], h.b); p.poly([[46, 20], [62, 12], [78, 16], [64, 18], [50, 28]], h.l); p.poly([[56, 28], [74, 28], [84, 36], [70, 32]], h.d); },
  },
  bob: {
    back: (p, h) => p.poly([[31, 44], [38, 20], [54, 12], [76, 12], [90, 20], [97, 44], [98, 82], [90, 90], [38, 90], [30, 82]], h.d),
    front: (p, h) => { p.poly([[36, 56], [35, 36], [44, 20], [64, 13], [84, 20], [93, 36], [92, 56], [86, 46], [70, 48], [64, 44], [54, 49], [42, 47]], h.b); p.poly([[44, 24], [62, 16], [76, 18], [62, 22], [48, 34]], h.l); p.poly([[36, 48], [30, 68], [34, 88], [43, 84], [40, 64]], h.b); p.poly([[92, 48], [98, 68], [94, 88], [85, 84], [88, 64]], h.d); },
  },
  long: {
    back: (p, h) => p.poly([[31, 44], [38, 20], [54, 12], [76, 12], [90, 20], [97, 44], [101, 96], [104, 134], [84, 130], [44, 130], [24, 134], [27, 96]], h.d),
    front: (p, h) => { p.poly([[37, 52], [35, 36], [44, 20], [62, 12], [82, 18], [93, 36], [91, 54], [84, 40], [66, 26], [50, 38], [42, 52]], h.b); p.poly([[44, 26], [60, 15], [72, 16], [56, 24], [46, 36]], h.l); p.poly([[36, 46], [28, 80], [28, 116], [38, 110], [40, 76]], h.b); p.poly([[92, 46], [100, 80], [100, 116], [90, 110], [88, 76]], h.b); p.poly([[34, 60], [31, 90], [33, 104], [36, 80]], h.l); },
  },
  bun: {
    back: (p, h) => { p.ell(64, 9, 14, 10, h.d); p.ell(62, 7, 9, 6, h.b); p.poly([[36, 40], [44, 20], [60, 13], [76, 14], [88, 24], [92, 44], [88, 62], [40, 62]], h.d); },
    front: (p, h) => { p.poly([[38, 50], [38, 34], [48, 19], [64, 14], [80, 19], [90, 34], [90, 50], [84, 36], [66, 25], [48, 34], [43, 48]], h.b); p.poly([[48, 24], [62, 17], [74, 19], [60, 22], [50, 32]], h.l); },
  },
  mohawk: { back: () => {}, front: (p, h) => { p.poly([[52, 30], [46, 6], [56, 12], [58, -2], [66, 10], [74, -1], [74, 12], [84, 7], [76, 30]], h.b); p.poly([[56, 26], [54, 12], [62, 18], [64, 4], [68, 20]], h.l); p.poly([[40, 40], [42, 28], [50, 22], [50, 34]], h.d); p.poly([[88, 40], [86, 28], [78, 22], [78, 34]], h.d); } },
  bald: { back: () => {}, front: (p, h, s) => { p.poly([[46, 24], [58, 18], [70, 20], [58, 24], [50, 32]], mix(s.skin, '#ffffff', 0.4)); p.poly([[38, 50], [38, 40], [42, 40], [42, 56]], h.b); p.poly([[90, 50], [90, 40], [86, 40], [86, 56]], h.d); } },
  cap: { back: (p, h) => p.poly([[36, 40], [92, 40], [92, 66], [36, 66]], h.d), front: (p, h, s) => { const c = s.cap; p.poly([[36, 36], [42, 18], [64, 11], [86, 18], [92, 36]], c); p.poly([[42, 20], [64, 13], [72, 16], [48, 30]], mix(c, '#ffffff', 0.25)); p.poly([[30, 35], [98, 35], [94, 44], [34, 44]], mix(c, '#000000', 0.45)); p.poly([[37, 44], [41, 44], [41, 60], [37, 56]], h.b); p.poly([[91, 44], [87, 44], [87, 60], [91, 56]], h.d); } },
  twin: {
    back: (p, h) => { p.poly([[36, 30], [22, 26], [8, 52], [6, 100], [16, 130], [26, 118], [28, 72], [40, 46]], h.b); p.poly([[92, 30], [106, 26], [120, 52], [122, 100], [112, 130], [102, 118], [100, 72], [88, 46]], h.d); p.poly([[24, 34], [14, 56], [12, 94], [18, 72]], h.l); p.poly([[34, 40], [42, 20], [58, 12], [72, 12], [88, 22], [94, 42], [90, 62], [38, 62]], h.d); },
    front: (p, h) => { p.poly([[37, 56], [36, 34], [46, 19], [64, 12], [82, 19], [92, 34], [91, 56], [84, 46], [76, 50], [68, 42], [60, 50], [52, 43], [44, 50]], h.b); p.poly([[46, 24], [62, 15], [76, 17], [62, 22], [50, 34]], h.l); p.r(30, 24, 9, 9, '#29f0ff'); p.r(89, 24, 9, 9, '#29f0ff'); p.r(32, 26, 3, 3, '#ffffff'); },
  },
};

const WEAR = {
  coat: (p, c) => { p.poly([[4, 144], [12, 112], [40, 98], [88, 98], [116, 112], [124, 144]], c.b); p.poly([[4, 144], [12, 112], [40, 98], [48, 144]], c.l); p.poly([[44, 96], [64, 122], [54, 144], [38, 144], [32, 108]], c.d); p.poly([[84, 96], [64, 122], [74, 144], [90, 144], [96, 108]], c.d); p.poly([[54, 112], [64, 124], [74, 112], [74, 144], [54, 144]], c.i || '#14101e'); if (c.a) { p.line(33, 110, 40, 143, c.a, 1); p.line(95, 110, 88, 143, c.a, 1); p.r(100, 122, 10, 3, c.a); } },
  hoodie: (p, c) => { p.poly([[10, 144], [18, 114], [42, 100], [86, 100], [110, 114], [118, 144]], c.b); p.poly([[10, 144], [18, 114], [42, 100], [44, 144]], c.l); p.poly([[36, 94], [50, 106], [78, 106], [92, 94], [96, 108], [78, 122], [50, 122], [32, 108]], c.d); p.line(54, 118, 52, 136, '#ffffff', 2); p.line(74, 118, 76, 134, '#ffffff', 2); },
  lab: (p, c) => { p.poly([[6, 144], [14, 112], [42, 98], [86, 98], [114, 112], [122, 144]], c.b); p.poly([[14, 112], [42, 98], [46, 144], [6, 144]], c.l); p.poly([[48, 100], [64, 126], [80, 100]], c.i || '#2a4a5a'); p.poly([[46, 96], [62, 126], [50, 134], [36, 104]], c.d); p.poly([[82, 96], [66, 126], [78, 134], [92, 104]], c.d); p.line(64, 126, 64, 144, c.d, 1); p.r(94, 124, 12, 9, '#07050f'); p.r(95, 125, 10, 2, c.a || '#39ff88'); },
  knit: (p, c) => { p.poly([[10, 144], [20, 112], [44, 100], [84, 100], [108, 112], [118, 144]], c.b); p.poly([[10, 144], [20, 112], [44, 100], [46, 144]], c.l); p.poly([[48, 94], [80, 94], [82, 106], [46, 106]], c.d); for (let y = 110; y < 144; y += 6) for (let x = 24; x < 106; x += 8) p.r(x + (y % 12 ? 4 : 0), y, 3, 2, c.d); },
  idol: (p, c) => { p.poly([[22, 144], [28, 116], [46, 102], [82, 102], [100, 116], [106, 144]], '#ffffff'); p.poly([[64, 104], [80, 100], [106, 118], [108, 144], [82, 144]], '#d8d0f0'); p.poly([[52, 104], [76, 104], [64, 122]], c.b); p.poly([[44, 110], [64, 118], [44, 128]], c.b); p.poly([[84, 110], [64, 118], [84, 128]], c.d); p.r(60, 114, 8, 8, '#ffe14d'); p.poly([[50, 128], [78, 128], [76, 144], [52, 144]], c.b); },
};

function paintBust(key, ex, open, blink) {
  const s = BUSTS[key];
  const p = new Px(BW, BH);
  if (s.paint) { s.paint(p, ex, open, blink); return p.spr(); }
  const h = { b: s.hair, d: mix(s.hair, '#05030c', 0.45), l: mix(s.hair, '#ffffff', 0.3), s: s.streak };
  const wc = { b: s.wear, d: mix(s.wear, '#05030c', 0.45), l: mix(s.wear, '#ffffff', 0.18), a: s.accent, i: s.inner };
  const skin = s.skin, sd = mix(skin, '#6a2a50', 0.34), sl = mix(skin, '#ffffff', 0.35);
  const kid = s.kid, dy = kid ? 8 : 0;
  // children sit lower in the frame with a rounder, bigger face
  p.g.save();
  if (dy) p.g.translate(0, dy);
  HAIR[s.style].back(p, h, s);
  p.r(53, 80, 22, 26, sd); p.r(53, 80, 8, 26, mix(skin, sd, 0.5));
  p.g.restore();
  p.g.save(); if (kid) p.g.translate(0, 3);
  WEAR[s.wearK || 'coat'](p, wc);
  p.g.restore();
  p.g.save(); if (dy) p.g.translate(0, dy);
  if (s.scarf) { const sc = s.scarf; p.poly([[40, 90], [88, 90], [94, 108], [64, 120], [34, 108]], sc); p.poly([[40, 90], [62, 96], [58, 118], [34, 108]], mix(sc, '#ffffff', 0.22)); p.poly([[44, 104], [64, 110], [86, 104], [64, 116]], mix(sc, '#000000', 0.35)); }
  if (s.style === 'bald' || s.style === 'mohawk') { p.ell(64, 37, 25, 21, skin); p.ell(75, 38, 14, 18, sd); p.ell(66, 37, 19, 19, skin); }
  // ears + face
  p.ell(38, 62, 5, 8, skin); p.ell(90, 62, 5, 8, sd); p.r(37, 60, 2, 5, sd);
  const chin = kid ? 87 : 92, jaw = kid ? 80 : 82, jx = kid ? 47 : s.wide ? 46 : 50;
  p.poly([[39, 40], [48, 26], [80, 26], [89, 40], [88, 66], [128 - jx, jaw], [70, chin], [58, chin], [jx, jaw], [40, 66]], skin);
  p.poly([[89, 40], [88, 66], [128 - jx, jaw], [70, chin], [66, chin], [78, 74], [82, 52], [80, 34]], sd);
  p.poly([[42, 58], [50, 72], [46, 76], [41, 66]], sl);
  if (s.blush || ex === 'smile') { p.ell(48, 72, 6, 3, mix(skin, '#ff6a7a', 0.4)); p.ell(80, 72, 5, 3, mix(sd, '#ff6a7a', 0.4)); }
  if (s.age) { const w = mix(skin, sd, 0.7); p.line(45, 68, 52, 71, w); p.line(83, 68, 76, 71, sd); p.line(52, 78, 50, 84, w); p.line(76, 78, 78, 84, mix(sd, '#000000', 0.2)); if (s.age > 1) { p.line(54, 36, 74, 36, w); p.line(56, 40, 72, 40, w); } }
  // --- eyes & brows ---
  const ey = 60, brow = s.brow || h.d, big = kid || s.big;
  const eh = (ex === 'shock' ? 10 : ex === 'sad' ? 7 : 8) + (big ? 2 : 0), ew = big ? 13 : 12;
  for (const m of [0, 1]) {
    const cx = m ? 77 : 51, out = m ? 1 : -1;
    const shut = blink || ex === 'soft';
    if (s.cyberEye === m) { p.ell(cx, ey, 9, 9, '#2a2f4a'); p.ell(cx, ey, 7, 7, '#07050f'); p.ell(cx, ey, 4, 4, s.eye2 || '#39ff88'); p.r(cx - 2, ey - 2, 2, 2, '#ffffff'); p.r(cx + 9 * out - (m ? 0 : 3), ey - 1, 4, 2, '#8a96b8'); continue; }
    if (shut) { const up = ex === 'soft' || ex === 'smile'; for (let i = -6; i <= 6; i++) p.r(cx + i, ey + 2 + (up ? -1 : 1) * Math.round((1 - (i * i) / 36) * 3) + (up ? 1 : -1), 1, 2, '#1a0f1e'); } else {
      const x0 = Math.round(cx - ew / 2), y0 = Math.round(ey - eh / 2 + (ex === 'sad' ? 1 : 0));
      p.r(x0, y0, ew, eh, m ? '#d8d4e8' : '#f8f6ff'); p.r(x0, y0 + eh - 1, 2, 1, m ? sd : skin); p.r(x0 + ew - 2, y0 + eh - 1, 2, 1, m ? sd : skin);
      const iw = big ? 8 : 7, ix = Math.round(cx - iw / 2);
      p.r(ix, y0, iw, eh - (ex === 'shock' ? 2 : 0), s.eye); p.r(ix, y0, iw, Math.ceil(eh * 0.45), mix(s.eye, '#05030c', 0.5)); p.r(ix + 2, y0 + 2, iw - 4, eh - 4, '#0a0614'); p.r(ix + 1, y0 + 1, 3, 3, '#ffffff'); p.r(ix + iw - 2, y0 + eh - 3, 1, 1, mix(s.eye, '#ffffff', 0.6));
      p.r(x0 - 1, y0 - 2, ew + 2, 2, '#1a0f1e'); p.r(out < 0 ? x0 - 2 : x0 + ew, y0 - 1, 2, s.lash ? 4 : 2, '#1a0f1e');
      if (ex === 'smile') p.r(x0 - 1, y0 + eh - 2, ew + 2, 2, m ? sd : skin);
      if (ex === 'sad' && s.tears !== false) { p.r(cx - 3 + out * 2, y0 + eh, 2, 5, '#a8f0ff'); p.r(cx - 3 + out * 2, y0 + eh + 4, 3, 2, '#ffffff'); }
      if (s.age) p.line(cx - 5, ey + 7, cx + 5, ey + 7, m ? mix(sd, '#000000', 0.15) : sd);
    }
    // brows: inner / outer heights by mood
    const by = 49 - (ex === 'shock' ? 4 : 0) + (kid ? 1 : 0);
    const inner = { angry: 4, sad: -4, shock: 0, smile: -1, soft: -1, neutral: 1 }[ex] ?? 1;
    p.line(cx - out * 6, by + inner, cx + out * 7, by - inner * 0.4 + 1, brow, s.thick ? 3 : 2);
  }
  // --- nose & mouth ---
  p.line(65, 62, 67, 72, sd, 1); p.r(62, 73, 6, 1, sd); p.r(61, 72, 1, 1, sl);
  const my = 80, lip = mix(skin, '#b02a4a', 0.55);
  if (open) { const r = ex === 'shock' ? 5 : 3.4; p.ell(64, my, ex === 'smile' ? 8 : 6, r, '#4a1020'); p.r(60, my - 3, 8, 2, '#ffffff'); p.ell(64, my + 2, 3, 1.6, '#d84a5a'); } else if (ex === 'smile' || ex === 'soft') { for (let i = -8; i <= 8; i++) p.r(64 + i, my + 2 - Math.round((i * i) / 18), 1, 2, i % 9 ? '#7a2438' : lip); } else if (ex === 'sad') { for (let i = -6; i <= 6; i++) p.r(64 + i, my - 1 + Math.round((i * i) / 12), 1, 2, '#7a2438'); } else if (ex === 'angry') { p.r(56, my, 16, 2, '#5a1828'); p.r(58, my - 1, 5, 1, '#ffffff'); p.r(65, my - 1, 5, 1, '#ffffff'); } else if (ex === 'shock') { p.ell(64, my, 3.4, 3, '#4a1020'); } else { p.r(57, my, 14, 1, '#7a2438'); p.r(60, my + 3, 8, 1, sd); }
  if (s.beard) { const b = s.beard; p.poly([[42, 68], [50, 78], [56, 75], [72, 75], [78, 78], [86, 68], [84, 86], [70, 100], [58, 100], [44, 86]], b); p.poly([[64, 75], [72, 75], [78, 78], [86, 68], [84, 86], [70, 100], [64, 100]], mix(b, '#05030c', 0.3)); p.r(56, my, 16, open ? 5 : 2, '#4a1020'); if (open) p.r(59, my, 10, 1, '#ffffff'); }
  HAIR[s.style].front(p, h, s);
  if (s.extra) s.extra(p, ex, { sd, sl, h });
  p.g.restore();
  p.outline('#07050f'); p.shade('#05030c', 0.62, 0.55);
  p.rim(s.rimL || '#ff2a8a', s.rimR || '#29f0ff', 0.6, 3);
  return p.spr();
}

const BUSTS = {
  lumen: { skin: '#f0c4a4', hair: '#231c3a', streak: '#29f0ff', style: 'messy', eye: '#29b8d8', wear: '#24305e', accent: '#29f0ff', scarf: '#ff2a8a',
    extra: (p) => { p.poly([[38, 30], [90, 30], [92, 41], [70, 43], [58, 43], [36, 41]], '#14203a'); p.poly([[41, 32], [61, 32], [59, 41], [42, 39]], '#29f0ff'); p.poly([[67, 32], [87, 32], [86, 39], [69, 41]], '#1a9ab8'); p.r(44, 34, 9, 2, '#ffffff'); p.r(70, 34, 5, 1, '#c8fdff'); p.poly([[52, 28], [60, 24], [56, 34]], '#231c3a'); } },
  moth: { skin: '#d8a084', hair: '#b8a0d8', style: 'swept', eye: '#8a5ad0', wear: '#3a2a60', accent: '#d1a8ff', age: 1, inner: '#1c1430',
    extra: (p, ex) => { for (const cx of [51, 77]) { p.g.globalAlpha = 0.28; p.ell(cx, 60, 12, 11, '#ffd84a'); p.g.globalAlpha = 1; for (let a = 0; a < 60; a++) { const t = (a / 60) * TAU; p.r(cx + Math.cos(t) * 12 - 1, 60 + Math.sin(t) * 11 - 1, 2, 2, '#e8b830'); } p.r(cx - 8, 53, 4, 2, '#ffffff'); } p.r(62, 58, 4, 2, '#e8b830'); for (let i = 0; i < 9; i++) { p.poly([[12 + i * 4, 116 - i * 2], [18 + i * 4, 98 - i], [22 + i * 4, 114 - i * 2]], i % 2 ? '#d8c8f0' : '#9a7ac8'); p.poly([[116 - i * 4, 116 - i * 2], [110 - i * 4, 98 - i], [106 - i * 4, 114 - i * 2]], i % 2 ? '#a890c8' : '#6a4a98'); } } },
  doc: { skin: '#d8a888', hair: '#a8aebc', style: 'bald', eye: '#5a7a4a', wear: '#d0d6e4', wearK: 'lab', beard: '#c8ccd8', age: 1, cyberEye: 1, thick: true, brow: '#8a90a0', wide: true,
    extra: (p) => { p.line(84, 52, 90, 36, '#5a6488', 2); p.r(88, 34, 4, 4, '#39ff88'); p.line(44, 34, 50, 44, '#b87a68', 1); } },
  bori: { kid: true, skin: '#f8d0b0', hair: '#6a3e24', style: 'bob', eye: '#8a5a24', wear: '#f0b830', wearK: 'hoodie', blush: true, lash: true, rimL: '#ffb84a', extra: (p) => { p.r(78, 24, 10, 4, '#ff5a5a'); p.r(81, 22, 4, 8, '#ff8a7a'); } },
  rivet: { skin: '#8a5a44', hair: '#f04a34', style: 'mohawk', eye: '#e88a2a', wear: '#a84e24', wearK: 'knit', thick: true, brow: '#c83a24', extra: (p) => { p.poly([[38, 32], [90, 32], [91, 44], [37, 44]], '#3a2a20'); p.ell(51, 38, 10, 8, '#c8a03a'); p.ell(51, 38, 7, 5.5, '#ff8a1f'); p.ell(77, 38, 10, 8, '#a8802a'); p.ell(77, 38, 7, 5.5, '#c8601a'); p.r(46, 35, 4, 2, '#ffffff'); p.line(44, 70, 52, 74, '#2a1a18', 2); p.r(88, 70, 3, 3, '#ffe14d'); } },
  yoon: { skin: '#e8c0a0', hair: '#d8d4e0', style: 'bun', eye: '#7a5a3a', wear: '#e8e4da', wearK: 'lab', age: 2, rimL: '#ffe9a8', rimR: '#ffd98a', accent: '#ffe9a8', tears: false, extra: (p) => { for (const x of [42, 68]) { p.r(x, 52, 18, 1, '#c89a4a'); p.r(x, 68, 18, 1, '#c89a4a'); p.r(x, 52, 1, 17, '#c89a4a'); p.r(x + 17, 52, 1, 17, '#c89a4a'); } p.r(60, 58, 8, 1, '#c89a4a'); p.ell(92, 26, 5, 5, '#ff5a4a'); p.r(90, 19, 4, 3, '#3fae5a'); } },
  mira: { skin: '#fce4d8', hair: '#ff6aa8', style: 'twin', eye: '#29d8f0', wear: '#ff2a8a', wearK: 'idol', big: true, lash: true, blush: true, rimL: '#ffffff', tears: false, extra: (p) => { for (let y = 2; y < 144; y += 5) { p.g.globalAlpha = 0.1; p.g.globalCompositeOperation = 'source-atop'; p.r(0, y, 128, 1, '#29f0ff'); p.g.globalCompositeOperation = 'source-over'; p.g.globalAlpha = 1; } } },
  hound: { skin: '#b8a8b0', hair: '#4a4454', streak: '#ff3344', style: 'messy', eye: '#ff3344', wear: '#2a1a26', accent: '#ff3344', scarf: '#5a1420', rimL: '#ff3344', rimR: '#ff6a4a', tears: false, extra: (p) => { p.poly([[37, 50], [91, 50], [92, 66], [70, 70], [58, 70], [36, 66]], '#1a0a12'); p.poly([[40, 53], [62, 53], [58, 66], [40, 63]], '#ff3344'); p.poly([[66, 53], [88, 53], [88, 63], [70, 66]], '#a81a2a'); p.r(43, 55, 12, 2, '#ffd0d0'); p.line(74, 52, 80, 66, '#1a0a12', 2); p.poly([[44, 74], [58, 78], [70, 78], [84, 74], [80, 86], [68, 95], [60, 95], [48, 86]], '#7a86a8'); p.poly([[44, 74], [58, 78], [58, 94], [48, 86]], '#c8d0e8'); for (let i = 0; i < 4; i++) p.r(58 + i * 4, 80, 2, 8, '#1a1c2c'); } },
  seoyeon: { skin: '#d8bcb4', hair: '#4a4454', style: 'messy', eye: '#a86a4a', wear: '#2a1a26', accent: '#ff8a6a', scarf: '#5a1420', rimL: '#ffb08a', rimR: '#a8d8ff', extra: (p) => { p.poly([[37, 62], [44, 66], [46, 78], [40, 70]], '#8a96b8'); p.line(82, 50, 88, 66, '#5a2a3a', 1); } },
  argent: { paint: (p, ex, open) => { p.g.drawImage(SPR.argent[open ? 1 : 0].img, 12, 32); if (open) p.r(56, 87, 16, 4, '#14101e'); if (ex === 'angry' || ex === 'shock') { p.r(46, 64, 14, 2, '#ff3344'); p.r(68, 64, 14, 2, '#ff3344'); } p.shade('#05030c', 0.75, 0.5); } },
  nexus: { paint: (p, ex, open) => { p.poly([[8, 144], [8, 20], [20, 8], [120, 8], [120, 132], [108, 144]], '#12060e'); for (let y = 10; y < 142; y += 3) p.r(10, y, 108, 1, '#1e0a16'); for (const [r, c] of [[46, '#5a0f1c'], [42, '#12060e'], [36, '#ff3344'], [32, '#12060e'], [24, '#a81a2a'], [19, '#12060e'], [open ? 12 : 9, '#ff3344'], [open ? 6 : 4, '#ffe14d']]) p.ell(64, 72, r, r, c); p.r(62, 20, 4, 20, '#ff3344'); p.r(62, 104, 4, 20, '#ff3344'); p.r(12, 70, 20, 4, '#ff3344'); p.r(96, 70, 20, 4, '#ff3344'); p.text('NEXUS', 45, 128, '#ff8fc8', 2); p.outline('#07050f'); } },
  // --- residents & recipients of the side deliveries ---
  granny: { skin: '#e0b090', hair: '#ece8f0', style: 'bun', eye: '#5a4030', wear: '#8a4a5a', wearK: 'knit', age: 2, brow: '#c8c4cc', rimL: '#ff9a5a' },
  min: { skin: '#e8b898', hair: '#2a2430', style: 'cap', cap: '#ff8a1f', eye: '#4a6a8a', wear: '#3a4a7a', wearK: 'hoodie', brow: '#2a2430' },
  teacher: { skin: '#e0b090', hair: '#9a9aa4', style: 'swept', eye: '#4a4a3a', wear: '#6a6a44', age: 1, scarf: '#8a3a3a', brow: '#6a6a70' },
  ara: { skin: '#e8c0a8', hair: '#1a1a2c', style: 'bob', eye: '#39a878', wear: '#1f3a34', accent: '#39ff88', age: 1, rimL: '#39ff88' },
  jun: { kid: true, skin: '#f0c4a4', hair: '#241a28', style: 'messy', eye: '#3a7a5a', wear: '#3a8a6a', wearK: 'hoodie', blush: true },
  yeonju: { skin: '#e8b898', hair: '#3a2430', style: 'bun', eye: '#6a4a3a', wear: '#d8d4e8', wearK: 'lab', inner: '#1a1a26', accent: '#ffe14d', lash: true, age: 1 },
  dalho: { skin: '#d0a080', hair: '#5a5460', style: 'cap', cap: '#6a4a3a', eye: '#5a5040', wear: '#4a5a6a', wearK: 'knit', beard: '#7a7480', age: 2 },
  misun: { skin: '#e8c4b0', hair: '#5a4a5a', style: 'long', eye: '#6a5a8a', wear: '#5a6a8a', wearK: 'knit', age: 1, lash: true, rimL: '#d1a8ff', rimR: '#ffe9a8' },
  sora: { skin: '#f0c4a4', hair: '#7a2a3e', style: 'long', eye: '#8a3a4a', wear: '#6a7ac8', wearK: 'hoodie', lash: true },
  taesik: { skin: '#d8b098', hair: '#3a3a44', style: 'swept', eye: '#4a4a5a', wear: '#3a3e50', accent: '#ff8a1f', inner: '#e8e4ee', age: 2 },
  haneul: { kid: true, skin: '#fce0c8', hair: '#8a7ab8', style: 'long', eye: '#4a9ae8', wear: '#a8d8ff', wearK: 'hoodie', blush: true, lash: true, rimL: '#ffe9a8', rimR: '#ffffff' },
};

const BUST_CACHE = {};
function bust(key, ex = 'neutral', open = false, blink = false) {
  const k = `${key}|${ex}|${open ? 1 : 0}|${blink ? 1 : 0}`;
  return BUST_CACHE[k] || (BUST_CACHE[k] = paintBust(key, ex, open, blink));
}
// current animation frame of a speaking / idle portrait
function liveBust(key, ex, time, talking) {
  const seed = key.length * 1.7;
  const blink = (time * 0.9 + seed) % 3.6 < 0.13;
  const open = talking && Math.floor(time * 11 + seed) % 2 === 0;
  return bust(key, ex, open, blink);
}
// a letter-box crop of the face, used by the HUD and the radio strip
function drawFaceCrop(ctx, key, ex, x, y, w, h, time, talking) {
  const s = liveBust(key, ex, time, talking);
  const cy = ['nexus'].includes(key) ? 72 : BUSTS[key].kid ? 70 : key === 'argent' ? 72 : 62;
  ctx.drawImage(s.img, Math.round(64 - w / 2), Math.round(cy - h / 2), w, h, Math.round(x), Math.round(y), w, h);
}
