'use strict';
// ---------------------------------------------------------------------------
// Pixel-art toolkit. Everything in the game is painted by code: `Px` is a tiny
// canvas with hard-edged primitives plus the finishing passes that give all
// sprites the same look (dark outline, neon rim light, dithered shading).
// ---------------------------------------------------------------------------

class Px {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.c = makeCanvas(w, h);
    this.g = this.c.getContext('2d', { willReadFrequently: true });
  }
  r(x, y, w, h, c) { this.g.fillStyle = c; this.g.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); return this; }
  clear(x, y, w, h) { this.g.clearRect(Math.round(x), Math.round(y), w, h); return this; }
  ell(cx, cy, rx, ry, c) {
    this.g.fillStyle = c;
    for (let y = Math.floor(cy - ry); y < cy + ry; y++) {
      const dy = (y + 0.5 - cy) / ry;
      if (Math.abs(dy) >= 1) continue;
      const half = rx * Math.sqrt(1 - dy * dy);
      const x0 = Math.round(cx - half), x1 = Math.round(cx + half);
      if (x1 > x0) this.g.fillRect(x0, y, x1 - x0, 1);
    }
    return this;
  }
  poly(pts, c) {
    this.g.fillStyle = c;
    let lo = Infinity, hi = -Infinity;
    for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let y = Math.floor(lo); y < hi; y++) {
      const sy = y + 0.5, xs = [];
      for (let i = 0; i < pts.length; i++) {
        const [ax, ay] = pts[i], [bx, by] = pts[(i + 1) % pts.length];
        if ((ay <= sy && by > sy) || (by <= sy && ay > sy)) xs.push(ax + ((sy - ay) / (by - ay)) * (bx - ax));
      }
      xs.sort((a, b) => a - b);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        const x0 = Math.round(xs[i]), x1 = Math.round(xs[i + 1]);
        if (x1 > x0) this.g.fillRect(x0, y, x1 - x0, 1);
      }
    }
    return this;
  }
  line(x0, y0, x1, y1, c, t = 1) {
    this.g.fillStyle = c;
    const n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)));
    const o = Math.floor(t / 2);
    for (let i = 0; i <= n; i++) {
      const k = n ? i / n : 0;
      this.g.fillRect(Math.round(x0 + (x1 - x0) * k) - o, Math.round(y0 + (y1 - y0) * k) - o, t, t);
    }
    return this;
  }
  // copy the left half onto the right half
  mirror() {
    const half = Math.floor(this.w / 2);
    const tmp = makeCanvas(half, this.h);
    tmp.getContext('2d').drawImage(this.c, 0, 0, half, this.h, 0, 0, half, this.h);
    this.g.clearRect(this.w - half, 0, half, this.h);
    this.g.save();
    this.g.translate(this.w, 0); this.g.scale(-1, 1);
    this.g.drawImage(tmp, 0, 0);
    this.g.restore();
    return this;
  }
  _edit(fn) {
    const im = this.g.getImageData(0, 0, this.w, this.h);
    const src = new Uint8ClampedArray(im.data);
    const { w, h } = this;
    const a = (x, y) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : src[(y * w + x) * 4 + 3]);
    fn(im.data, a, w, h, src);
    this.g.putImageData(im, 0, 0);
    return this;
  }
  outline(c = '#07050f') {
    const [r, g, b] = hexRgb(c);
    return this._edit((d, a, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (a(x, y)) continue;
        if (a(x - 1, y) || a(x + 1, y) || a(x, y - 1) || a(x, y + 1)) { const i = (y * w + x) * 4; d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = 255; }
      }
    });
  }
  // neon rim light: pixels near a transparent left / right neighbour take a tint
  rim(left, right, k = 0.5, depth = 1) {
    const L_ = left && hexRgb(left), R_ = right && hexRgb(right);
    return this._edit((d, a, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!a(x, y)) continue;
        let t = null, m = k;
        for (let s = 1; s <= depth && !t; s++) {
          if (L_ && !a(x - s, y)) { t = L_; m = k * (1 - (s - 1) / depth); } else if (R_ && !a(x + s, y)) { t = R_; m = k * (1 - (s - 1) / depth); }
        }
        if (!t) continue;
        const i = (y * w + x) * 4;
        for (let q = 0; q < 3; q++) d[i + q] += (t[q] - d[i + q]) * m;
      }
    });
  }
  // darken towards the bottom (or any side) with an ordered dither
  shade(c = '#05030c', from = 0.5, k = 0.5) {
    const [r, g, b] = hexRgb(c);
    const B = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
    return this._edit((d, a, w, h) => {
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (!a(x, y)) continue;
        const t = clamp((y / h - from) / (1 - from), 0, 1);
        const q = Math.floor(t * 4 + B[(y % 4) * 4 + (x % 4)] / 16) / 4 * k;
        if (q <= 0) continue;
        const i = (y * w + x) * 4;
        d[i] += (r - d[i]) * q; d[i + 1] += (g - d[i + 1]) * q; d[i + 2] += (b - d[i + 2]) * q;
      }
    });
  }
  text(str, x, y, c, s = 1) { drawTextOn(this.g, str, x, y, c, s); return this; }
  spr() { return new Spr(this.c); }
}

const rgbCache = {};
function hexRgb(hex) {
  let v = rgbCache[hex];
  if (!v) { const n = parseInt(hex.slice(1), 16); v = rgbCache[hex] = [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  return v;
}
function hexToRgba(hex, a) { const [r, g, b] = hexRgb(hex); return `rgba(${r},${g},${b},${a})`; }
function mix(a, b, t) {
  const p = hexRgb(a), q = hexRgb(b);
  return '#' + p.map((v, i) => Math.round(v + (q[i] - v) * t).toString(16).padStart(2, '0')).join('');
}

function drawTextOn(g, str, x, y, color, s = 1) {
  str = String(str).toUpperCase();
  g.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const gl = FONT[str[i]] || FONT['?'];
    for (let row = 0; row < 5; row++) {
      const bits = gl.charCodeAt(row) - 48;
      for (let c = 0; c < 3; c++) if (bits & (4 >> c)) g.fillRect(Math.round(x) + (i * 4 + c) * s, Math.round(y) + row * s, s, s);
    }
  }
}

// ---------------------------------------------------------------------------
// Spr: a finished sprite. Tinted / flipped / rotated variants are made lazily.
// ---------------------------------------------------------------------------
class Spr {
  constructor(img) { this.img = img; this.w = img.width; this.h = img.height; this._ = {}; }
  tint(col) {
    if (this._[col]) return this._[col];
    const c = makeCanvas(this.w, this.h), g = c.getContext('2d');
    g.drawImage(this.img, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = col; g.fillRect(0, 0, this.w, this.h);
    return (this._[col] = c);
  }
  get flash() { return this.tint('#ffffff'); }
  get tintM() { return this.tint('#ff2a8a'); }
  get tintC() { return this.tint('#29f0ff'); }
  get flipped() {
    if (this._.flip) return this._.flip;
    const c = makeCanvas(this.w, this.h), g = c.getContext('2d');
    g.translate(this.w, 0); g.scale(-1, 1); g.drawImage(this.img, 0, 0);
    return (this._.flip = new Spr(c));
  }
  // coloured pixels (relative to centre) for the "derez" death effect
  get pixels() {
    if (this._.px) return this._.px;
    const d = this.img.getContext('2d').getImageData(0, 0, this.w, this.h).data, out = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const i = (y * this.w + x) * 4;
      if (d[i + 3] < 128 || d[i] + d[i + 1] + d[i + 2] < 60) continue;
      out.push({ x: x - this.w / 2 + 0.5, y: y - this.h / 2 + 0.5, c: `rgb(${d[i]},${d[i + 1]},${d[i + 2]})` });
    }
    return (this._.px = out);
  }
  // nearest-neighbour rotation around the centre, 32 cached steps
  rot(ang) {
    const n = 32, i = ((Math.round((ang / TAU) * n) % n) + n) % n;
    this._.rot = this._.rot || [];
    if (this._.rot[i]) return this._.rot[i];
    const a = (i / n) * TAU, size = Math.ceil(Math.hypot(this.w, this.h)) + 1;
    const src = this.img.getContext('2d').getImageData(0, 0, this.w, this.h).data;
    const c = makeCanvas(size, size), g = c.getContext('2d'), im = g.createImageData(size, size);
    const cs = Math.cos(a), sn = Math.sin(a);
    // keep pictures upright when they point left
    const up = cs < -0.01 ? -1 : 1;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const dx = x + 0.5 - size / 2, dy = y + 0.5 - size / 2;
      const sx = Math.floor(dx * cs + dy * sn + this.w / 2), sy = Math.floor((-dx * sn + dy * cs) * up + this.h / 2);
      if (sx < 0 || sy < 0 || sx >= this.w || sy >= this.h) continue;
      const s = (sy * this.w + sx) * 4, t = (y * size + x) * 4;
      im.data[t] = src[s]; im.data[t + 1] = src[s + 1]; im.data[t + 2] = src[s + 2]; im.data[t + 3] = src[s + 3];
    }
    g.putImageData(im, 0, 0);
    return (this._.rot[i] = new Spr(c));
  }
}

function drawSprite(ctx, spr, x, y, flash = false, flip = false) {
  const s = flip ? spr.flipped : spr;
  ctx.drawImage(flash ? s.flash : s.img, Math.round(x - s.w / 2), Math.round(y - s.h / 2));
}

// soft contact shadow on the ground
function drawShadow(ctx, x, y, rx, ry = rx * 0.4, alpha = 0.4) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#000';
  x = Math.round(x); y = Math.round(y);
  for (let dy = -Math.floor(ry); dy <= ry; dy++) {
    const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5)))));
    ctx.fillRect(x - half, y + dy, half * 2, 1);
  }
  ctx.globalAlpha = 1;
}

// ---------------------------------------------------------------------------
// Neon bloom: cached radial glow sprites drawn with additive blending
// ---------------------------------------------------------------------------
const GLOW_CACHE = {};
function glowSprite(color, r) {
  r = Math.max(2, Math.round(r / 2) * 2);
  const key = `${color}|${r}`;
  let c = GLOW_CACHE[key];
  if (c) return c;
  c = makeCanvas(r * 2, r * 2);
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, hexToRgba(color, 0.9));
  grad.addColorStop(0.35, hexToRgba(color, 0.35));
  grad.addColorStop(1, hexToRgba(color, 0));
  g.fillStyle = grad;
  g.fillRect(0, 0, r * 2, r * 2);
  c.r = r;
  GLOW_CACHE[key] = c;
  return c;
}
function beginGlow(ctx) { ctx.globalCompositeOperation = 'lighter'; }
function glow(ctx, x, y, color, r, alpha) {
  if (alpha <= 0) return;
  ctx.globalAlpha = Math.min(1, alpha);
  const s = glowSprite(color, r);
  ctx.drawImage(s, Math.round(x - s.r), Math.round(y - s.r));
}
function endGlow(ctx) { ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }

// ---------------------------------------------------------------------------
// Humanoids: one painter, many people. Returns [down, side, up][4 walk frames].
// ---------------------------------------------------------------------------
const HUMAN_W = 28, HUMAN_H = 38;

function paintHuman(s, dir, f) {
  const p = new Px(HUMAN_W, HUMAN_H);
  const kid = !!s.kid;
  const bob = f % 2 ? 1 : 0;                    // body dips on the passing frames
  const sw = [0, 1, 0, -1][f];
  const c = 14;
  const foot = 36;
  const legH = kid ? 6 : 9;
  const torsoH = kid ? 8 : 11;
  const hip = foot - legH, sh = hip - torsoH + bob;
  const headH = kid ? 11 : 11, headY = sh - headH + 1;
  const bulk = s.bulk || 0;
  const coat = s.coat, dk = s.coatD || mix(coat, '#05030c', 0.45), lt = s.coatL || mix(coat, '#ffffff', 0.18);
  const pants = s.pants || '#161226', boot = s.boots || '#0c0a16';
  const skin = s.skin || '#e8b594', skinD = mix(skin, '#5a2a4a', 0.35);
  const hair = s.hair || '#241a30', hairL = mix(hair, '#ffffff', 0.22);
  const acc = s.accent;
  const hem = s.long ? foot - 4 : hip + 2;

  const leg = (x, lift, w = 4) => {
    p.r(x, hip - 1, w, legH - lift, pants);
    p.r(x, foot - 3 - lift, w + (dir === 1 ? 1 : 0), 3, boot);
    if (s.bootGlow) p.r(x, foot - 1 - lift, w, 1, s.bootGlow);
  };

  if (dir === 1) {
    // --- side view, facing right ---
    const stride = [0, 3, 0, -3][f];
    p.r(c - 2 - stride, hip - 1, 4, legH - (f === 1 ? 1 : 0), mix(pants, '#000000', 0.35));
    p.r(c - 2 - stride, foot - 3 - (f === 1 ? 1 : 0), 5, 3, boot);
    leg(c - 2 + stride, f === 3 ? 1 : 0);
    if (s.pack) {
      p.r(c - 11, sh + 1, 7, 12, s.pack);
      p.r(c - 11, sh + 1, 7, 2, mix(s.pack, '#ffffff', 0.35));
      p.r(c - 10, sh + 6, 4, 2, s.packL || '#29f0ff');
      p.r(c - 11, sh + 12, 7, 1, mix(s.pack, '#000000', 0.4));
    }
    if (s.long) p.poly([[c - 5, sh + 3], [c + 4, sh + 3], [c + 4 + (stride > 0 ? 1 : 0), hem], [c - 8 - Math.abs(sw) * 2, hem + (sw ? -1 : 0)]], dk);
    p.r(c - 5 - bulk, sh, 10 + bulk * 2, torsoH, coat);
    p.r(c + 2 + bulk, sh + 1, 2, torsoH - 1, lt);
    p.r(c - 5 - bulk, sh + 1, 2, torsoH - 2, dk);
    if (acc) p.r(c - 5 - bulk, hip - 1, 10 + bulk * 2, 1, acc);
    // arm
    p.r(c - 2 + sw, sh + 2, 4, 7, dk); p.r(c - 1 + sw, sh + 2, 2, 7, mix(coat, dk, 0.4));
    p.r(c - 1 + sw * 2, sh + 9, 3, 2, s.glove || skin);
    if (s.scarf) { p.r(c - 5, sh - 1, 10, 3, s.scarf); p.r(c - 9 - Math.abs(sw), sh + bob, 5, 2, mix(s.scarf, '#000000', 0.25)); }
    // head
    p.r(c - 4, headY + 1, 9, headH - 2, skin); p.r(c - 3, headY, 7, headH, skin);
    p.r(c + 4, headY + 6, 2, 2, skin);
    p.r(c - 4, headY + headH - 3, 4, 2, skinD);
    p.r(c + 3, headY + 5, 1, 3, s.eye || '#1a1020');
  } else {
    // --- front / back view ---
    const back = dir === 2;
    leg(c - 5, f === 1 ? 2 : 0); leg(c + 1, f === 3 ? 2 : 0);
    if (s.long) {
      p.poly([[c - 6, sh + 4], [c + 6, sh + 4], [c + 8 + sw, hem], [c - 8 + sw, hem]], dk);
      if (!back) p.poly([[c - 1, sh + 6], [c + 1, sh + 6], [c + 3 + sw, hem + 1], [c - 3 + sw, hem + 1]], mix(pants, '#000000', 0.3));
      p.r(c - 7 + sw, hem - 1, 3, 1, lt); p.r(c + 4 + sw, hem - 1, 3, 1, lt);
    }
    p.r(c - 6 - bulk, sh + 1, 12 + bulk * 2, torsoH - 1, coat); p.r(c - 5 - bulk, sh, 10 + bulk * 2, 1, coat);
    p.r(c - 6 - bulk, sh + 1, 2, torsoH - 1, lt);
    p.r(c + 4 + bulk, sh + 1, 2, torsoH - 1, dk);
    if (acc) {
      if (back) { p.r(c - 1, sh + 2, 2, torsoH - 3, acc); }
      else { p.r(c - 1, sh + 2, 1, torsoH - 2, mix(coat, '#000000', 0.5)); p.r(c - 5, hip - 1, 10, 1, acc); p.r(c + 2, sh + 3, 2, 2, acc); }
    }
    // arms
    p.r(c - 9 - bulk, sh + 2 + (sw > 0 ? 1 : 0), 3, 8, coat); p.r(c + 6 + bulk, sh + 2 + (sw < 0 ? 1 : 0), 3, 8, dk);
    p.r(c - 9 - bulk, sh + 10 + (sw > 0 ? 1 : 0), 3, 2, s.glove || skin); p.r(c + 6 + bulk, sh + 10 + (sw < 0 ? 1 : 0), 3, 2, s.glove || skin);
    if (s.pads) { p.r(c - 10 - bulk, sh, 5, 4, s.pads); p.r(c + 5 + bulk, sh, 5, 4, mix(s.pads, '#000000', 0.25)); }
    if (s.scarf) { p.r(c - 5, sh - 1, 10, 3, s.scarf); if (back) p.r(c - 1 + sw, sh + 2, 3, 6, mix(s.scarf, '#000000', 0.2)); }
    if (back && s.pack) {
      p.r(c - 6, sh + 1, 12, 13, s.pack); p.r(c - 6, sh + 1, 12, 2, mix(s.pack, '#ffffff', 0.35));
      p.r(c + 4, sh + 3, 2, 11, mix(s.pack, '#000000', 0.3));
      p.r(c - 4, sh + 6, 6, 3, s.packL || '#29f0ff'); p.r(c - 3, sh + 7, 4, 1, '#ffffff');
    } else if (s.pack) { p.r(c - 4, sh + 1, 1, 7, s.pack); p.r(c + 3, sh + 1, 1, 7, s.pack); }
    // head
    p.r(c - 5, headY + 1, 10, headH - 2, skin); p.r(c - 4, headY, 8, headH, skin);
    p.r(c + 3, headY + 3, 2, headH - 5, skinD);
    if (back) p.r(c - 5, headY + 1, 10, headH - 3, hair);
    else {
      p.r(c - 3, headY + 6, 2, 2, s.eye || '#1a1020'); p.r(c + 2, headY + 6, 2, 2, s.eye || '#1a1020');
      p.r(c - 1, headY + 9, 2, 1, skinD);
      if (s.blush) { p.r(c - 4, headY + 8, 2, 1, '#ff8a9a'); p.r(c + 3, headY + 8, 2, 1, '#ff8a9a'); }
    }
  }

  // --- hair / headgear -----------------------------------------------------
  const hx = dir === 1 ? c - 5 : c - 6, hw = dir === 1 ? 11 : 12;
  const st = s.style || 'short';
  if (st === 'helmet') {
    p.r(hx, headY - 1, hw, headH - 1, s.helmet); p.r(hx + 1, headY - 2, hw - 2, 1, s.helmet);
    p.r(hx + 1, headY - 1, hw - 5, 1, mix(s.helmet, '#ffffff', 0.4)); p.r(hx + hw - 2, headY + 1, 2, headH - 4, mix(s.helmet, '#000000', 0.35));
    if (dir !== 2) p.r(dir === 1 ? c : hx + 2, headY + 4, dir === 1 ? 6 : 8, 3, s.visor);
    if (dir !== 2) p.r(dir === 1 ? c + 4 : hx + 3, headY + 4, 2, 1, '#ffffff');
  } else if (st === 'hood') {
    p.r(hx, headY - 1, hw, 5, coat); p.r(hx + 1, headY - 2, hw - 2, 1, lt);
    p.r(hx, headY + 3, 2, headH - 3, coat); if (dir !== 1) p.r(hx + hw - 2, headY + 3, 2, headH - 3, dk);
    if (dir === 1) p.r(hx, headY + 3, 5, headH - 3, coat);
    if (dir === 2) p.r(hx, headY, hw, headH, coat);
  } else if (st !== 'bald') {
    p.r(hx, headY - 1, hw, 4, hair); p.r(hx + 1, headY - 2, hw - 2, 1, hair); p.r(hx + 2, headY - 1, 4, 1, hairL);
    if (dir !== 1) { p.r(hx, headY + 2, 2, st === 'bob' || st === 'long' ? 9 : 4, hair); p.r(hx + hw - 2, headY + 2, 2, st === 'bob' || st === 'long' ? 9 : 4, hair); }
    else p.r(hx, headY + 2, 4, st === 'bob' || st === 'long' ? 9 : 5, hair);
    if (st === 'long') { if (dir === 1) p.r(hx - 1, headY + 6, 4, 11, hair); else if (dir === 2) p.r(hx + 1, headY + 6, hw - 2, 12, hair); }
    if (st === 'bun') p.r(dir === 1 ? hx - 1 : c - 2, headY - 5, 5, 4, hair);
    if (st === 'spiky') { p.r(hx + 1, headY - 4, 2, 3, hair); p.r(hx + 5, headY - 5, 2, 4, hair); p.r(hx + 9, headY - 4, 2, 3, hair); }
    if (s.streak) { p.r(dir === 1 ? c + 1 : c + 2, headY - 2, 2, 4, s.streak); if (dir === 2) p.r(c + 2, headY + 2, 2, 5, s.streak); }
    if (st === 'cap') { p.r(hx, headY - 2, hw, 4, s.cap || coat); if (dir !== 2) p.r(dir === 1 ? c + 2 : hx - 1, headY + 2, dir === 1 ? 7 : hw + 2, 1, mix(s.cap || coat, '#000000', 0.4)); }
  }
  if (s.visor && st !== 'helmet' && dir !== 2) {
    const vx = dir === 1 ? c - 1 : c - 5, vw = dir === 1 ? 7 : 10;
    p.r(vx, headY + 5, vw, 3, s.visor); p.r(vx, headY + 7, vw, 1, mix(s.visor, '#000000', 0.35)); p.r(vx + vw - 4, headY + 5, 2, 1, '#ffffff');
  }
  if (s.mask && dir !== 2) p.r(dir === 1 ? c : c - 4, headY + 8, dir === 1 ? 6 : 8, 3, s.mask);
  if (s.beard && dir !== 2) p.r(dir === 1 ? c : c - 4, headY + 9, dir === 1 ? 6 : 8, 3, s.beard);
  if (s.apron && dir === 0) { p.r(c - 4, sh + 3, 8, hip - sh + 1, s.apron); }
  if (s.antenna) { p.r(hx + hw - 2, headY - 5, 1, 5, '#5a6488'); p.r(hx + hw - 2, headY - 6, 1, 1, s.antenna); }
  p.outline('#07050f');
  if (s.rim) p.rim(s.rim[0], s.rim[1], 0.35);
  return p.spr();
}

function human(spec) { return [0, 1, 2].map((d) => [0, 1, 2, 3].map((f) => paintHuman(spec, d, f))); }
const HUMAN_CACHE = {};
function humanSet(key) { return HUMAN_CACHE[key] || (HUMAN_CACHE[key] = human(HUMANS[key])); }

// aim angle -> { dir, flip }
function facing(a) {
  const c = Math.cos(a), s = Math.sin(a);
  if (Math.abs(c) > 0.62) return { dir: 1, flip: c < 0 };
  return { dir: s > 0 ? 0 : 2, flip: false };
}

const HUMANS = {
  lumen: { coat: '#24305e', coatD: '#141a38', coatL: '#4a62a8', long: true, pants: '#1a1428', boots: '#0e1424', bootGlow: '#29f0ff', skin: '#f0c4a4', hair: '#191428', streak: '#29f0ff', style: 'short', visor: '#29f0ff', scarf: '#ff2a8a', glove: '#3a4a7a', accent: '#29f0ff', pack: '#e89a3a', packL: '#29f0ff' },
  hound: { coat: '#2a1a26', coatD: '#140a14', coatL: '#6a3a44', long: true, pants: '#120c16', boots: '#0c080e', bootGlow: '#ff3344', skin: '#b8a4a8', hair: '#3a3440', streak: '#ff3344', style: 'short', visor: '#ff3344', scarf: '#5a1420', glove: '#8a90a8', accent: '#ff3344', pads: '#8a90a8', antenna: '#ff3344' },
  moth: { coat: '#4a3470', coatL: '#8a68c0', long: true, pants: '#1c1630', skin: '#d8a084', hair: '#b8a0d8', style: 'short', visor: '#ffd84a', accent: '#d1a8ff', scarf: '#2a1f4a' },
  doc: { coat: '#d8dce8', coatD: '#8a90a8', coatL: '#ffffff', long: true, pants: '#2a3a4a', skin: '#d8a888', hair: '#9aa0b0', style: 'bald', beard: '#c8ccd8', visor: '#39ff88', accent: '#39ff88', glove: '#39a878' },
  bori: { kid: true, coat: '#f0b830', coatL: '#ffe070', pants: '#4a5a8a', boots: '#d84a4a', skin: '#f8d0b0', hair: '#5a3420', style: 'bob', blush: true },
  rivet: { coat: '#b85a2a', coatL: '#e88a4a', pants: '#3a3040', skin: '#8a5a44', hair: '#e84a3a', style: 'spiky', visor: '#ff8a1f', apron: '#4a3a30', glove: '#e8c84a', bulk: 1 },
  granny: { coat: '#8a4a5a', coatL: '#c87a8a', pants: '#4a3a4a', skin: '#e0b090', hair: '#e8e4ec', style: 'bun', apron: '#e8dcc0' },
  teacher: { coat: '#5a5a3a', coatL: '#8a8a5a', pants: '#3a3428', skin: '#e0b090', hair: '#8a8a90', style: 'short', scarf: '#8a3a3a' },
  jun: { kid: true, coat: '#3a8a6a', coatL: '#6ac89a', pants: '#3a3a5a', skin: '#f0c4a4', hair: '#1a1420', style: 'short', blush: true },
  dalho: { coat: '#4a5a6a', coatL: '#7a8a9a', pants: '#2a2a3a', skin: '#d0a080', hair: '#4a4450', style: 'cap', cap: '#6a4a3a', beard: '#6a6470' },
  sora: { coat: '#6a7ac8', coatL: '#9aaaf0', pants: '#2a2a4a', skin: '#f0c4a4', hair: '#6a2a3a', style: 'long', accent: '#ffe14d' },
  min: { coat: '#3a4a7a', coatL: '#6a7ab8', pants: '#2a2a44', skin: '#e8b898', hair: '#2a2430', style: 'cap', cap: '#ff8a1f', pack: '#8a5a2a', packL: '#ffe14d' },
  ara: { coat: '#1f3a34', coatL: '#3a6a5e', long: true, pants: '#16202a', skin: '#e8c0a8', hair: '#1a1a2c', style: 'bob', accent: '#39ff88' },
  yeonju: { coat: '#d8d4e8', coatD: '#9a94b4', coatL: '#ffffff', pants: '#4a4660', skin: '#e8b898', hair: '#3a2430', style: 'bun', accent: '#ffe14d' },
  misun: { coat: '#5a6a8a', coatL: '#8a9aba', long: true, pants: '#34344c', skin: '#e8c4b0', hair: '#5a4a5a', style: 'long' },
  taesik: { coat: '#3a3e50', coatL: '#5e6480', pants: '#20222e', skin: '#d8b098', hair: '#3a3a44', style: 'short', accent: '#ff8a1f' },
  haneul: { kid: true, coat: '#a8d8ff', coatL: '#e0f4ff', pants: '#6a8ac0', boots: '#ffffff', skin: '#fce0c8', hair: '#8a7ab8', style: 'long', blush: true },
  yoon: { coat: '#e8e4da', coatD: '#a8a290', coatL: '#ffffff', long: true, pants: '#4a4a5a', skin: '#e8c0a0', hair: '#d8d4e0', style: 'bun', accent: '#ffe9a8' },
  trooper: { coat: '#3a4058', coatD: '#1e2234', coatL: '#6a7494', pants: '#1c1f30', boots: '#0c0d16', style: 'helmet', helmet: '#4a5270', visor: '#ff3344', glove: '#1c1f30', pads: '#5a6488', accent: '#ff3344' },
  shield: { coat: '#2c3450', coatD: '#161a2c', coatL: '#58648c', pants: '#161a2c', boots: '#0c0d16', style: 'helmet', helmet: '#7a86a8', visor: '#29f0ff', glove: '#161a2c', pads: '#7a86a8', bulk: 2, accent: '#1d6bff' },
  sniper: { coat: '#3a2458', coatD: '#1c1030', coatL: '#7a4ab8', long: true, pants: '#1c1030', style: 'hood', skin: '#1a1024', visor: '#d1a8ff', eye: '#d1a8ff', accent: '#9a4dff' },
  civA: { coat: '#4a4a6a', pants: '#2a2838', skin: '#e0b090', hair: '#2a2030', style: 'short' },
  civB: { coat: '#6a4a5a', long: true, pants: '#2a2030', skin: '#f0c4a4', hair: '#4a2a2a', style: 'long' },
  civC: { coat: '#3a5a5a', pants: '#24303a', skin: '#b88464', hair: '#1a1420', style: 'bob' },
  civD: { coat: '#c8c4d8', coatD: '#8a86a0', long: true, pants: '#4a4a5a', skin: '#e8bc9c', hair: '#8a7a50', style: 'bun', accent: '#ffe14d' },
  civE: { coat: '#2a3450', pants: '#1c2034', skin: '#d8a888', hair: '#3a3a44', style: 'short', scarf: '#c83a4a' },
};
const CIV_KEYS = ['civA', 'civB', 'civC', 'civD', 'civE'];
