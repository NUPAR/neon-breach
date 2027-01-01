'use strict';
// ---------------------------------------------------------------------------
// Shared constants & helpers
//
// The screen is 640x360 logical pixels. UI is drawn straight onto the main
// canvas through an integer transform (crisp text); the world is drawn at 1x
// into an off-screen buffer the size of VIEW and then blitted (cheap + lets the
// camera zoom, and lets lighting run on a small buffer).
// ---------------------------------------------------------------------------

const W = 640;
const H = 360;
const K = 1.55;               // tuning factor: speeds are written in "design units"
const canvas = document.getElementById('game');
const mctx = canvas.getContext('2d');
let ctx = mctx;               // current drawing target (main canvas or world buffer)

// the world window between the two side panels, above the radio strip
const VIEW = { x: 76, y: 16, w: 488, h: 304 };
VIEW.cx = VIEW.x + VIEW.w / 2;
VIEW.cy = VIEW.y + VIEW.h / 2;

// walkable bounds of the current map, in world pixels (changes per map)
const ARENA = { x0: 0, y0: 0, x1: VIEW.w, y1: VIEW.h, w: VIEW.w, h: VIEW.h, cx: 0, cy: 0 };
function setArena(x0, y0, x1, y1) {
  Object.assign(ARENA, { x0, y0, x1, y1, w: x1 - x0, h: y1 - y0, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 });
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}

const worldBuf = makeCanvas(VIEW.w, VIEW.h);
const wctx = worldBuf.getContext('2d');

const TAU = Math.PI * 2;
const easeOut = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const randInt = (a, b) => Math.floor(rand(a, b + 1));
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const dist2 = (ax, ay, bx, by) => { const dx = ax - bx, dy = ay - by; return dx * dx + dy * dy; };
const dist = (ax, ay, bx, by) => Math.sqrt(dist2(ax, ay, bx, by));
const angleTo = (ax, ay, bx, by) => Math.atan2(by - ay, bx - ax);
const circleHit = (a, b) => dist2(a.x, a.y, b.x, b.y) < (a.r + b.r) * (a.r + b.r);

function angleDiff(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d < -Math.PI) d += TAU;
  return d;
}

function rotateTowards(cur, target, maxStep) {
  const d = angleDiff(cur, target);
  return Math.abs(d) <= maxStep ? target : cur + Math.sign(d) * maxStep;
}

// distance from point P to segment AB
function segDist(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  let t = len2 ? ((px - ax) * dx + (py - ay) * dy) / len2 : 0;
  t = clamp(t, 0, 1);
  return dist(px, py, ax + dx * t, ay + dy * t);
}

function shuffle(arr) {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// deterministic RNG (used for background generation)
function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---------------------------------------------------------------------------
// Pixel-crisp drawing primitives (no anti-aliasing)
// ---------------------------------------------------------------------------

function pxRect(ctx, x, y, w, h, color) {
  ctx.fillStyle = color;
  ctx.fillRect(Math.round(x), Math.round(y), w, h);
}

function pxCircle(ctx, cx, cy, r, color) {
  cx = Math.round(cx); cy = Math.round(cy); r = Math.max(0, Math.round(r));
  ctx.fillStyle = color;
  for (let dy = -r; dy <= r; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy) + 0.5);
    ctx.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
}

function pxRing(ctx, cx, cy, r, color) {
  cx = Math.round(cx); cy = Math.round(cy);
  ctx.fillStyle = color;
  const steps = Math.max(8, Math.ceil(r * 7));
  for (let i = 0; i < steps; i++) {
    const a = (i / steps) * TAU;
    ctx.fillRect(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r), 1, 1);
  }
}

function pxLine(ctx, x0, y0, x1, y1, color, thick = 1) {
  ctx.fillStyle = color;
  const dx = x1 - x0, dy = y1 - y0;
  const n = Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)));
  const o = Math.floor(thick / 2);
  for (let i = 0; i <= n; i++) {
    const t = n ? i / n : 0;
    ctx.fillRect(Math.round(x0 + dx * t) - o, Math.round(y0 + dy * t) - o, thick, thick);
  }
}

// ---------------------------------------------------------------------------
// 3x5 bitmap font. Each glyph = 5 rows, each row an octal digit (3 bits).
// ---------------------------------------------------------------------------

const FONT = {
  A: '25755', B: '65656', C: '34443', D: '65556', E: '74647', F: '74644',
  G: '34553', H: '55755', I: '72227', J: '11152', K: '55655', L: '44447',
  M: '57755', N: '65555', O: '25552', P: '65644', Q: '25563', R: '65655',
  S: '34216', T: '72222', U: '55557', V: '55552', W: '55775', X: '55255',
  Y: '55222', Z: '71247',
  0: '75557', 1: '26227', 2: '61247', 3: '61216', 4: '55711',
  5: '74616', 6: '34757', 7: '71222', 8: '75757', 9: '75716',
  ' ': '00000', '.': '00002', ',': '00024', '!': '22202', '?': '61202',
  '-': '00700', ':': '02020', '/': '11244', '>': '42124', '<': '12421',
  '+': '02720', '%': '51245', '(': '24442', ')': '21112', '[': '64446',
  ']': '31113', "'": '22000', '=': '07070', '_': '00007', '*': '05250',
  '#': '57575',
};

function textWidth(str, s = 1) {
  str = String(str);
  return str.length ? (str.length * 4 - 1) * s : 0;
}

function drawText(ctx, str, x, y, color, s = 1, align = 'left') {
  str = String(str).toUpperCase();
  const w = textWidth(str, s);
  if (align === 'center') x -= Math.floor(w / 2);
  else if (align === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  ctx.fillStyle = color;
  for (let i = 0; i < str.length; i++) {
    const g = FONT[str[i]] || FONT['?'];
    for (let row = 0; row < 5; row++) {
      const bits = g.charCodeAt(row) - 48;
      if (!bits) continue;
      for (let col = 0; col < 3; col++) {
        if (bits & (4 >> col)) ctx.fillRect(x + (i * 4 + col) * s, y + row * s, s, s);
      }
    }
  }
}

function drawTextShadow(ctx, str, x, y, color, s = 1, align = 'left', shadow = '#000') {
  drawText(ctx, str, x + s, y + s, shadow, s, align);
  drawText(ctx, str, x, y, color, s, align);
}

// ---------------------------------------------------------------------------
// Localised UI text (Galmuri pixel font, supports Hangul). The font is drawn on
// a 12px grid, so use size 12 for body text and 24 for headlines.
// ---------------------------------------------------------------------------

const UI_FONT = "'Galmuri11', 'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";
const UI_FONT_BOLD = "'Galmuri11 Bold', 'Galmuri11', 'Malgun Gothic', sans-serif";

function setFont(size, bold) {
  ctx.font = `${size}px ${bold ? UI_FONT_BOLD : UI_FONT}`;
}

function uiText(str, x, y, color, o = {}) {
  const size = o.size || 12;
  setFont(size, o.bold);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  // snap to whole pixels: centred text on a half pixel would blur the font
  if (o.align === 'center') x -= ctx.measureText(str).width / 2;
  else if (o.align === 'right') x -= ctx.measureText(str).width;
  x = Math.round(x); y = Math.round(y);
  const u = size / 12;
  if (o.shadow) {
    ctx.fillStyle = o.shadow;
    ctx.fillText(str, x + u, y + u);
    if (o.outline) { ctx.fillText(str, x - u, y); ctx.fillText(str, x, y - u); ctx.fillText(str, x + u, y); ctx.fillText(str, x, y + u); }
  }
  ctx.fillStyle = color;
  ctx.fillText(str, x, y);
}

const measureCache = new Map();
function uiWidth(str, size = 12, bold = false) {
  const key = `${size}${bold ? 'b' : ''}|${str}`;
  let w = measureCache.get(key);
  if (w === undefined) {
    setFont(size, bold);
    w = ctx.measureText(str).width;
    if (measureCache.size > 6000) measureCache.clear();
    measureCache.set(key, w);
  }
  return w;
}

// word-wrap (falls back to per-character breaks for long words / Hangul runs)
const wrapCache = new Map();
function wrapText(str, maxW, size = 12, bold = false) {
  const key = `${size}${bold ? 'b' : ''}|${maxW}|${str}`;
  const hit = wrapCache.get(key);
  if (hit) return hit;
  const fits = (s) => uiWidth(s, size, bold) <= maxW;
  const lines = [];
  for (const para of String(str).split('\n')) {
    let line = '';
    for (const word of para.split(' ')) {
      const test = line ? `${line} ${word}` : word;
      if (fits(test)) { line = test; continue; }
      if (line) lines.push(line);
      if (fits(word)) { line = word; continue; }
      let cur = '';
      for (const ch of word) {
        if (!fits(cur + ch)) { lines.push(cur); cur = ch; } else cur += ch;
      }
      line = cur;
    }
    lines.push(line);
  }
  if (wrapCache.size > 800) wrapCache.clear();
  wrapCache.set(key, lines);
  return lines;
}
// also forgets pictures with baked lettering (they are painted again on demand)
function clearTextCaches() { measureCache.clear(); wrapCache.clear(); BAKED.clear(); for (const k in ART) delete ART[k]; }

// `chars` reveals the text typewriter-style without re-wrapping it on every
// letter (words never jump to the next line half-way through).
function uiParagraph(str, x, y, maxW, color, o = {}) {
  const size = o.size || 12;
  const lh = o.lineHeight || size + 4;
  let lines = wrapText(str, maxW, size, o.bold);
  if (o.maxLines && lines.length > o.maxLines) lines = lines.slice(0, o.maxLines);
  let left = o.chars === undefined ? Infinity : Math.floor(o.chars);
  lines.forEach((ln, i) => {
    if (left <= 0) return;
    const lx = o.align === 'center' ? x - uiWidth(ln, size, o.bold) / 2 : x;
    uiText(left >= ln.length ? ln : ln.slice(0, left), lx, y + i * lh, color, { ...o, align: 'left' });
    left -= ln.length + 1;
  });
  return lines.length * lh;
}
