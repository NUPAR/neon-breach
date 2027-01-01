'use strict';
// ---------------------------------------------------------------------------
// Shared widgets, radio (Comms), crosshair, Doc's field clinic, firewall hack.
// Everything here is drawn on the main canvas in 640x360 logical pixels.
//
// The interface is made of the things a courier handles all day:
//   slip   printed paper (waybills, part tags, receipts)     -> drawSlip
//   device the matte casing of Lumen's handset               -> cyberPanel
//   tape   embossed label tape, for names and short notices  -> tape
// One loud colour (HOT). Blue is kept for Lumen's visor and for the clean sky.
// ---------------------------------------------------------------------------

const INK = '#0b0a08', TXT = '#ece6d6', MUTED = '#a59d8b', FAINT = '#6f6859';
const HOT = '#ff5a26', PAPER = '#e6dec8', PRINT = '#231e18', PRINT2 = '#7d7360', RULE = '#bfb598', STAMP = '#c93a14';

function dim(alpha, color = INK, x = 0, y = 0, w = W, h = H) { ctx.globalAlpha = alpha; pxRect(ctx, x, y, w, h, color); ctx.globalAlpha = 1; }

function frameRect(x, y, w, h, border, fill) {
  if (fill) pxRect(ctx, x, y, w, h, fill);
  pxRect(ctx, x, y, w, 1, border); pxRect(ctx, x, y + h - 1, w, 1, border);
  pxRect(ctx, x, y, 1, h, border); pxRect(ctx, x + w - 1, y, 1, h, border);
}

// the handset casing: soft corners, light from above, no outline
function cyberPanel(x, y, w, h, accent, fill = '#171612') {
  x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  ctx.globalAlpha *= 0.5; pxRect(ctx, x + 2, y + 3, w - 1, h - 1, '#000000'); ctx.globalAlpha *= 2;
  pxRect(ctx, x + 1, y, w - 2, h, '#080705'); pxRect(ctx, x, y + 1, w, h - 2, '#080705');
  pxRect(ctx, x + 1, y + 1, w - 2, h - 2, fill);
  pxRect(ctx, x + 2, y + 1, w - 4, 1, mix(fill, '#ffffff', 0.17)); pxRect(ctx, x + 1, y + 2, 1, h - 5, mix(fill, '#ffffff', 0.07)); pxRect(ctx, x + 2, y + h - 2, w - 4, 1, mix(fill, '#000000', 0.45));
}

const lum = (c) => { const [r, g, b] = hexRgb(c); return (r * 0.3 + g * 0.59 + b * 0.11) / 255; };
// a colour that can be read when it is printed on paper
const onPaper = (c) => (lum(c) > 0.42 ? mix(c, '#2a1408', 0.52) : c);

// text baked into hard pixels, for signs, stamps and anything painted once
const BAKED = new Map();
function bakeText(str, color, size = 12, bold = true) {
  const key = `${str}|${color}|${size}|${bold}`; let c = BAKED.get(key); if (c) return c;
  const m = makeCanvas(1, 1).getContext('2d'), font = `${size}px ${bold ? UI_FONT_BOLD : UI_FONT}`; m.font = font;
  c = makeCanvas(Math.max(1, Math.ceil(m.measureText(str).width)), size + Math.round(size / 6));
  const g = c.getContext('2d', { willReadFrequently: true }); g.font = font; g.textBaseline = 'top'; g.fillStyle = '#ffffff'; g.fillText(str, 0, 0);
  const im = g.getImageData(0, 0, c.width, c.height), [r, q, b] = hexRgb(color);
  for (let i = 0; i < im.data.length; i += 4) { const on = im.data[i + 3] > 180; im.data[i] = r; im.data[i + 1] = q; im.data[i + 2] = b; im.data[i + 3] = on ? 255 : 0; }
  g.putImageData(im, 0, 0); BAKED.set(key, c); return c;
}

// embossed label tape
function tape(text, x, y, color, o = {}) {
  const w = Math.round(uiWidth(text, 12, true)) + 14, h = 17, dark = lum(color) > 0.4;
  if (o.align === 'center') x -= w / 2; else if (o.align === 'right') x -= w;
  x = Math.round(x); y = Math.round(y);
  ctx.globalAlpha *= 0.45; pxRect(ctx, x + 1, y + 2, w, h, '#000000'); ctx.globalAlpha /= 0.45;
  pxRect(ctx, x, y, w, h, color); pxRect(ctx, x, y, w, 1, mix(color, '#ffffff', 0.4)); pxRect(ctx, x, y + h - 2, w, 2, mix(color, '#000000', 0.24));
  // cut with scissors: a notch at each end
  pxRect(ctx, x + 2, y + 7, 2, 2, mix(color, '#000000', 0.35)); pxRect(ctx, x + w - 4, y + 7, 2, 2, mix(color, '#000000', 0.35));
  uiText(text, x + 7, y + 3, dark ? '#1d130c' : '#fff4e4', { bold: true, shadow: dark ? mix(color, '#ffffff', 0.35) : mix(color, '#000000', 0.4) });
  return w;
}

// printed paper. top: 'perf' | 'flat', bottom: 'tear' | 'perf' | 'flat', hole: a punched, reinforced hole
function slipArt(w, h, o) {
  return once(`slip${w}x${h}${o.col || ''}${o.top || ''}${o.bottom || ''}${o.hole ? 1 : 0}`, () => {
    const p = new Px(w, h), rng = mulberry32(w * 31 + h), R = (a, b) => a + rng() * (b - a), c = o.col || PAPER, lo = mix(c, '#6a5432', 0.3), hi = mix(c, '#ffffff', 0.5);
    p.r(0, 0, w, h, c);
    for (let i = 0; i < w * h / 70; i++) p.r(R(0, w), R(0, h), R(1, 4), 1, rng() < 0.5 ? mix(c, hi, 0.45) : mix(c, lo, 0.3));
    // a soft shade towards the lower right, one fold across the sheet
    for (let y = 0; y < h; y++) for (let x = (y % 2); x < w; x += 2) if ((x / w) * 0.4 + (y / h) * 0.6 > 0.72 + BAYER[(y % 4) * 4 + (x % 4)] / 52) p.r(x, y, 1, 1, mix(c, lo, 0.42));
    if (h > 90) { const f = Math.round(h * 0.58); p.r(0, f, w, 1, mix(c, lo, 0.5)); p.r(0, f + 1, w, 1, mix(c, hi, 0.6)); }
    p.r(0, 0, 1, h, hi); p.r(w - 1, 0, 1, h, lo); p.r(0, h - 1, w, 1, lo); p.r(0, 0, w, 1, hi);
    if (o.top !== 'flat') for (let x = 2; x < w - 2; x += 7) p.clear(x, 0, 3, 2);
    if (o.bottom === 'tear') for (let x = 0; x < w; x += 3) p.clear(x, h - Math.floor(R(0, 4)), 3, 4); else if (o.bottom !== 'flat') for (let x = 2; x < w - 2; x += 7) p.clear(x, h - 2, 3, 2);
    if (o.hole) { p.ell(w / 2, 12, 8, 8, mix(c, '#b8562a', 0.55)); p.ell(w / 2, 12, 6.4, 6.4, mix(c, '#b8562a', 0.32)); p.g.globalCompositeOperation = 'destination-out'; p.ell(w / 2, 12, 3.6, 3.6, '#000000'); p.g.globalCompositeOperation = 'source-over'; }
    return p.spr();
  });
}
function drawSlip(x, y, w, h, o = {}) {
  const s = slipArt(Math.round(w), Math.round(h), o), a = ctx.globalAlpha;
  x = Math.round(x); y = Math.round(y);
  ctx.globalAlpha = a * 0.42; ctx.drawImage(s.tint('#000000'), x + (o.lift || 2), y + (o.lift || 2) + 1); ctx.globalAlpha = a; ctx.drawImage(s.img, x, y);
}
function barcode(x, y, w, h, seed, c = PRINT) { const rng = mulberry32(seed); for (let i = 0; i < w;) { const b = 1 + Math.floor(rng() * 3); pxRect(ctx, x + i, y, Math.min(b, w - i), h, c); i += b + 1 + Math.floor(rng() * 2.4); } }
// a printed field: small caption, value on a ruled line
function field(cap, val, x, y, w, o = {}) {
  uiText(cap, x, y, PRINT2); uiText(val, x + w, y, o.color || PRINT, { bold: true, align: 'right' }); pxRect(ctx, x, y + 14, w, 1, RULE);
}
// a rubber stamp, slightly crooked and unevenly inked
function stamp(text, cx, cy, color = STAMP, size = 24) {
  const img = once(`stamp${text}${color}${size}`, () => {
    const t = bakeText(text, color, size, true), w = t.width + 22, h = size + 16, p = new Px(w, h + 14), rng = mulberry32(text.length * 77 + size), q = new Px(w, h);
    q.r(0, 0, w, h, color); q.clear(3, 3, w - 6, h - 6); q.r(5, 5, w - 10, h - 10, color); q.clear(6, 6, w - 12, h - 12); q.g.drawImage(t, 11, 8);
    for (let i = 0; i < w * h / 16; i++) q.clear(rng() * w, rng() * h, rng() < 0.2 ? 2 : 1, 1);
    for (let x = 0; x < w; x++) p.g.drawImage(q.c, x, 0, 1, h, x, 12 - Math.floor((x / w) * 12), 1, h);
    return p.c;
  });
  ctx.drawImage(img, Math.round(cx - img.width / 2), Math.round(cy - img.height / 2));
}

function meter(x, y, w, h, k, color, back = '#2b2821') {
  pxRect(ctx, x - 1, y - 1, w + 2, h + 2, '#080705'); pxRect(ctx, x, y, w, h, back);
  const n = Math.round(w * clamp(k, 0, 1)); if (n > 0) { pxRect(ctx, x, y, n, h, color); if (h > 2) pxRect(ctx, x, y + h - 1, n, 1, mix(color, '#000000', 0.28)); }
}

// a rubber key; returns nothing, clicks are read with clickedIn
function button(b, on = true, hot = null) {
  const h = on && mouseIn(b.x, b.y, b.w, b.h), sel = on && (hot === null ? h : hot), c = !on ? '#1d1b17' : sel ? HOT : '#3a372e', x = Math.round(b.x), y = Math.round(b.y) + (sel ? 1 : 0), H_ = b.h - (sel ? 1 : 0);
  pxRect(ctx, x + 1, y, b.w - 2, H_, '#080705'); pxRect(ctx, x, y + 1, b.w, H_ - 2, '#080705');
  pxRect(ctx, x + 1, y + 1, b.w - 2, H_ - 2, mix(c, '#000000', 0.42)); pxRect(ctx, x + 1, y + 1, b.w - 2, H_ - (sel ? 3 : 4), c); pxRect(ctx, x + 2, y + 1, b.w - 4, 1, mix(c, '#ffffff', on ? 0.24 : 0.06));
  uiText(b.label, b.x + b.w / 2, y + Math.floor((b.h - 4) / 2 - 4.5), !on ? '#5c574b' : sel ? '#1d0d05' : TXT, { align: 'center', bold: sel });
}
const clickedIn = (b) => Input.clicked() && mouseIn(b.x, b.y, b.w, b.h);

// an ID photo: plain backdrop, thin white border
function drawPortrait(key, x, y, w, h, time, ex, talking) {
  const c = SPEAKERS[key].color;
  pxRect(ctx, x, y, w, h, '#080705'); pxRect(ctx, x + 1, y + 1, w - 2, h - 2, mix(c, '#2a2823', 0.72)); pxRect(ctx, x + 1, y + Math.round(h * 0.55), w - 2, Math.round(h * 0.45) - 1, mix(c, '#1c1a16', 0.78));
  drawFaceCrop(ctx, key, ex || 'neutral', x + 1, y + 1, w - 2, h - 2, time, talking);
  pxRect(ctx, x + 1, y + 1, w - 2, 1, mix(c, '#ffffff', 0.25)); pxRect(ctx, x + 1, y + h - 3, w - 2, 2, c);
}

const POINTER = ['k.........', 'kk........', 'kwk.......', 'kwwk......', 'kwwwk.....', 'kwwwwk....', 'kwwwwwk...', 'kwwwwwwk..', 'kwwwwwwwk.', 'kwwwwwkkkk', 'kwwkwwk...', 'kwk.kwwk..', 'kk..kwwk..', '.....kk...'];
function drawPointer() {
  const m = Input.mouse;
  if (!m.inside) return;
  ctx.drawImage(once('pointer', () => { const c = makeCanvas(10, 14), g = c.getContext('2d'); POINTER.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { g.fillStyle = r[i] === 'k' ? INK : '#ffffff'; g.fillRect(i, j, 1, 1); } }); return c; }), Math.round(m.x), Math.round(m.y));
}

const loadColor = (l) => (l >= 100 ? '#ff5a26' : l >= 80 ? '#ff3344' : l >= 60 ? '#ff8a1f' : l >= 40 ? '#f2c84b' : '#a8cc5a');
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function shardIcon(x, y) { for (let i = -3; i <= 3; i++) { const w = 3 - Math.abs(i); pxRect(ctx, x - w, y + i, w * 2 + 1, 1, i < 0 ? '#d8ffff' : '#29f0ff'); } }
function shardLabel(n, x, y, color = TXT, bold = false) { shardIcon(x + 3, y + 6); uiText(String(n), x + 11, y, color, { bold }); return 11 + uiWidth(String(n), 12, bold); }

// ---------------------------------------------------------------------------
// Comms: the radio strip under the play field. It never covers the action.
// ---------------------------------------------------------------------------
const Comms = {
  queue: [], cur: null, gap: 0,
  clear() { this.queue = []; this.cur = null; this.gap = 0; },
  say(key) { const lines = DIALOG[key]; if (lines) this.queue.push(...lines); },
  get idle() { return !this.cur && !this.queue.length; },
  update(dt) {
    if (this.gap > 0) { this.gap -= dt; return; }
    if (!this.cur && this.queue.length) this.cur = { line: this.queue.shift(), shown: 0, hold: 0 };
    const c = this.cur;
    if (!c) return;
    const len = L(c.line).length;
    if (c.shown < len) {
      const before = Math.floor(c.shown);
      c.shown = Math.min(len, c.shown + dt * 34);
      if (Math.floor(c.shown) !== before && before % 3 === 0) Sound.sfx('type');
    } else if ((c.hold += dt) > (this.queue.length ? 2.2 : 3.2) + len * 0.05) { this.cur = null; this.gap = 0.4; }
  },
  // the strip: x 0..640, y 320..360
  draw(game, time) {
    const x0 = VIEW.x, y0 = VIEW.y + VIEW.h, w = VIEW.w, h = H - y0, c = this.cur;
    pxRect(ctx, x0, y0, w, h, '#171612'); pxRect(ctx, x0, y0, w, 1, '#080705'); pxRect(ctx, x0, y0 + 1, w, 1, '#35322a');
    if (!c) return this.idleStrip(game, time, x0, y0, w, h);
    const sp = SPEAKERS[c.line.who], talking = c.shown < L(c.line).length;
    drawPortrait(c.line.who, x0 + 4, y0 + 3, 40, 35, time, c.line.ex, talking);
    const tx = x0 + 52, name = L(sp.name);
    uiText(name, tx, y0 + 3, sp.color, { bold: true });
    for (let i = 0; i < 5; i++) pxRect(ctx, x0 + w - 24 + i * 4, y0 + 11 - (talking ? 1 + Math.floor(Math.abs(Math.sin(time * 13 + i * 1.9)) * 6) : 1), 2, talking ? 1 + Math.floor(Math.abs(Math.sin(time * 13 + i * 1.9)) * 6) : 1, sp.color);
    const text = L(c.line), lines = wrapText(text, w - 60, 12);
    // up to two lines are visible; longer messages scroll with the voice
    let n = 0, row = 0; for (; row < lines.length; row++) { n += lines[row].length + 1; if (c.shown < n) break; }
    const top = clamp(row - 1, 0, Math.max(0, lines.length - 2)); let used = 0; for (let i = 0; i < top; i++) used += lines[i].length + 1;
    for (let i = top; i < Math.min(lines.length, top + 2); i++) { const left = Math.floor(c.shown) - used; if (left > 0) uiText(lines[i].slice(0, left), tx, y0 + 16 + (i - top) * 12, TXT); used += lines[i].length + 1; }
  },
  idleStrip(game, time, x0, y0, w, h) {
    const o = game.objectiveInfo ? game.objectiveInfo() : null;
    if (!o) return;
    const c = o.color || HOT;
    for (let i = 0; i < 4; i++) pxRect(ctx, x0 + 9 + i, y0 + 7 + i, 1, 7 - i * 2, c);
    uiText(T('obj'), x0 + 18, y0 + 4, MUTED);
    uiText(o.title, x0 + 18, y0 + 20, TXT, { bold: true });
    if (o.status) uiText(o.status, x0 + w - 12, y0 + 5, o.warn && Math.floor(time * 5) % 2 ? '#ff8a8a' : TXT, { align: 'right' });
    if (o.progress !== null && o.progress !== undefined) meter(x0 + w - 152, y0 + 24, 140, 5, o.progress, c);
  },
};

// ---------------------------------------------------------------------------
// Crosshair: shows the hack target, cooldown and jitters with a high load
// ---------------------------------------------------------------------------
function drawCrosshair(game, time) {
  const m = Input.mouse;
  if (!m.inside || !Input.usingMouse()) return;
  const load = game.run.load, j = load > 60 ? (load - 60) / 16 : 0, p = game.player, w = WEAPONS[p.weapon];
  const x = Math.round(m.x + (j ? rand(-j, j) : 0)), y = Math.round(m.y + (j ? rand(-j, j) : 0));
  const t = game.enemyAt(m.wx, m.wy), s = (t ? 7 : 9) + Math.round(p.recoil * 4), c = t ? '#ff5a26' : game.overloadT > 0 ? '#ff3344' : w.color;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const a = x + dx * s, b = y + dy * s; pxRect(ctx, a - (dx ? 3 : 1), b - (dy ? 3 : 1), dx ? 7 : 3, dy ? 7 : 3, INK); pxRect(ctx, a - (dx ? 2 : 0), b - (dy ? 2 : 0), dx ? 5 : 1, dy ? 5 : 1, c); }
  pxRect(ctx, x - 1, y - 1, 3, 3, INK); pxRect(ctx, x, y, 1, 1, '#ffffff');
  if (w.en) { const k = clamp(p.en / game.stats.maxEn, 0, 1); pxRect(ctx, x - 11, y + 15, 22, 3, INK); pxRect(ctx, x - 10, y + 16, Math.round(20 * k), 1, p.en < w.en ? '#ff3344' : w.color); }
  if (t) {
    const n = 28; pxRect(ctx, x - n / 2 - 1, y - 21, n + 2, 4, INK); pxRect(ctx, x - n / 2, y - 20, Math.max(1, Math.round(n * Math.max(0, t.hp) / t.maxHp)), 2, '#ff5a26');
    if (t.affix) uiText(T(`affix_${t.affix}`), x + 12, y - 16, AFFIX_COLOR[t.affix], { bold: true, shadow: '#000' });
  }
}
// brackets around the enemy a quickhack would hit (drawn in the world)
function drawHackTarget(ctx, e, time) {
  const r = e.r + 7 + (Math.floor(time * 5) % 2), x = Math.round(e.x), y = Math.round(e.y - e.hover * 0.7 - (e.human ? 5 : 0));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pxRect(ctx, x + a * r - (a > 0 ? 4 : 0), y + b * r, 5, 1, '#c9b6dc'); pxRect(ctx, x + a * r, y + b * r - (b > 0 ? 4 : 0), 1, 5, '#c9b6dc'); }
}

// ---------------------------------------------------------------------------
// BLACK MARKET CLINIC: choose implants / prototypes
// ---------------------------------------------------------------------------
const Clinic = {
  open(game, mode, next) {
    Object.assign(this, { mode, next, rerolls: 0, msg: null, msgT: 0, hover: -1, t: 0, line: pick(DOC_LINES) });
    this.cards = mode === 'legend' ? rollLegendCards(game.run.implants, game.breachScore) : rollImplantCards(game.run.implants, 3);
    Input.flush();
  },
  rerollCost() { return 12 + this.rerolls * 12; },
  repairCost(game) { return 30 + (game.run.repairs || 0) * 15; },
  cardRect(i) { const n = this.cards.length, w = 176, gap = 14; return { x: Math.round((W - (n * w + (n - 1) * gap)) / 2) + i * (w + gap), y: 78, w, h: 194 }; },
  buttons(game) {
    const legend = this.mode === 'legend', rc = this.repairCost(game), sh = game.run.shards;
    return [
      { id: 'reroll', x: 36, y: 292, w: 180, h: 22, label: T('reroll', `◆${this.rerollCost()}`), on: !legend && sh >= this.rerollCost() },
      { id: 'repair', x: 230, y: 292, w: 180, h: 22, label: T('repair', `◆${rc}`), on: sh >= rc && game.player.hp < game.stats.maxHp },
      { id: 'detox', x: 424, y: 292, w: 180, h: 22, label: T(legend ? 'detox_legend' : 'detox'), on: true },
    ];
  },
  flash(msg) { this.msg = msg; this.msgT = 1.6; Sound.sfx('deny'); },
  update(dt, game) {
    this.t += dt; this.msgT -= dt;
    let hov = -1;
    this.cards.forEach((_, i) => { const r = this.cardRect(i); if (mouseIn(r.x, r.y, r.w, r.h)) hov = i; });
    if (hov !== this.hover && hov >= 0) Sound.sfx('hover');
    this.hover = hov;
    if (this.t < 0.5) return;
    const k = ['Digit1', 'Digit2', 'Digit3'].findIndex((c) => Input.wasPressed(c));
    if (k >= 0 && k < this.cards.length) return this.choose(k, game);
    if (Input.clicked() && hov >= 0) return this.choose(hov, game);
    const b = this.buttons(game).find(clickedIn), act = b ? b.id : Input.wasPressed('KeyR') ? 'reroll' : Input.wasPressed('KeyH') ? 'repair' : Input.wasPressed('KeyD') ? 'detox' : null;
    if (act) this.action(act, game);
  },
  action(id, game) {
    const run = game.run;
    if (id === 'reroll') {
      if (this.mode === 'legend') return;
      const cost = this.rerollCost();
      if (run.shards < cost) return this.flash(T('no_shards'));
      run.shards -= cost; this.rerolls++; this.t = 0.2;
      this.cards = rollImplantCards(run.implants, 3);
      Sound.sfx('glitch'); game.glitchT = 0.15;
    } else if (id === 'repair') {
      const cost = this.repairCost(game);
      if (game.player.hp >= game.stats.maxHp) return this.flash(T('hp_full'));
      if (run.shards < cost) return this.flash(T('no_shards'));
      run.shards -= cost; run.repairs = (run.repairs || 0) + 1; game.player.hp++;
      Sound.sfx('heal');
    } else {
      game.relieve(this.mode === 'legend' ? 10 : 25);
      Sound.sfx('heal'); game.closeClinic();
    }
  },
  choose(i, game) { game.installCard(this.cards[i]); game.closeClinic(); },
  draw(game, time) {
    const legend = this.mode === 'legend';
    ctx.drawImage(once('clinicbg', () => {
      const p = new Px(W, H), rng = mulberry32(12);
      vgrad(p, ['#23251f', '#2c2e26', '#1d1e19'], 0, 0, W, 282);
      // white-tiled back room, gone yellow; a steel tray along the bottom
      for (let y = 0; y < 280; y += 20) for (let x = (y / 20) % 2 ? -20 : 0; x < W; x += 40) { p.r(x + 1, y + 1, 38, 18, mix('#2b2d25', '#3a3b30', rng() * 0.8)); p.r(x + 1, y + 1, 38, 1, '#45463a'); if (rng() < 0.05) p.r(x + 1, y + 1, 38, 18, '#1f201b'); }
      for (let i = 0; i < 9; i++) { let x = rng() * W; for (let y = 0; y < 60 + rng() * 160; y += 2) { p.r(x, y, 2, 2, '#26271f'); x += (rng() - 0.5) * 1.4; } }
      p.r(0, 66, W, 3, '#14140f'); p.r(0, 66, W, 1, '#57564a'); for (let x = 14; x < W; x += 60) { p.r(x, 63, 3, 8, '#6b6a5c'); }
      vgrad(p, ['#4a493f', '#35342c', '#232219'], 0, 282, W, 78); p.r(0, 282, W, 1, '#8b8976'); p.r(0, 283, W, 2, '#1a1913'); for (let i = 0; i < 260; i++) p.r(rng() * W, 286 + rng() * 74, 3 + rng() * 22, 1, rng() < 0.5 ? '#403f36' : '#2b2a22');
      return p.c;
    }), 0, 0);
    beginGlow(ctx); glow(ctx, W / 2, -20, '#ffe6b0', 300, 0.34); endGlow(ctx);
    const who = legend ? 'moth' : 'doc';
    drawPortrait(who, 36, 8, 52, 50, time, legend ? 'smile' : 'neutral', this.t < 1.6);
    uiText(T(legend ? 'legend_title' : 'clinic_title'), 104, 6, TXT, { size: 24, bold: true, shadow: INK });
    const line = !this.cards.length ? T('no_cards') : legend ? T('legend_pick') : `${L(this.line)} ${T('clinic_pick')}`;
    uiParagraph(line, 104, 34, 500, '#d9d2bf', { lineHeight: 14, maxLines: 2, shadow: INK });
    this.cards.forEach((c, i) => this.drawCard(game, c, this.cardRect(i), i === this.hover, i, time));
    for (const b of this.buttons(game)) button(b, b.on);
    // vitals
    const p = game.player, run = game.run; let x = 36;
    uiText('HP', x, 328, MUTED); for (let i = 0; i < game.stats.maxHp; i++) { pxRect(ctx, x + 20 + i * 10, 330, 8, 9, '#0b0a08'); pxRect(ctx, x + 21 + i * 10, 331, 6, 7, i < p.hp ? '#ff5a26' : '#2f2c25'); }
    x = 230; uiText(T('final_load').split(' ').pop(), x, 328, MUTED); meter(x + 40, 332, 90, 5, run.load / 100, loadColor(run.load)); uiText(`${Math.round(run.load)}%`, x + 138, 328, loadColor(run.load), { bold: true });
    x = 424; shardLabel(run.shards, x, 328, TXT, true); uiText(`THREAT x${game.threat.toFixed(2)}`, 604, 328, '#ff8a1f', { align: 'right' });
    if (this.msgT > 0 && this.msg) tape(this.msg, W / 2, 268, HOT, { align: 'center' });
    drawPointer();
  },
  // a part hangs on the rail as a printed tag; the paper colour tells how rare it is
  drawCard(game, card, r, hot, idx, time) {
    const def = card.def, fl = Math.floor(time * 6) % 2, col = { common: PAPER, rare: '#d3cddb', legend: '#f0d27a' }[def.rarity];
    const intro = easeOut((this.t - idx * 0.08) / 0.3), x = r.x + (card.unstable && Math.random() < 0.06 ? randInt(-2, 2) : 0), y = r.y - (hot ? 6 : 0) - Math.round((1 - intro) * 40), cx = x + r.w / 2;
    ctx.globalAlpha = intro;
    // string from the rail
    pxLine(ctx, cx, 68, cx - 3, y + 11, '#15140f', 1); pxLine(ctx, cx, 68, cx + 2, y + 11, '#8f7c58', 1);
    drawSlip(x, y, r.w, r.h, { col, top: 'flat', bottom: 'flat', hole: true, lift: hot ? 6 : 2 });
    // number and slot, printed in reverse
    pxRect(ctx, x + 10, y + 25, r.w - 20, 16, PRINT); uiText(L(SLOTS[def.slot].name), x + 15, y + 28, col, { bold: true }); uiText(String(idx + 1), x + r.w - 15, y + 28, col, { align: 'right', bold: true });
    pxRect(ctx, x + 10, y + 46, 36, 36, '#2b2823'); const ic = still(SPR[SLOTS[def.slot].icon]); ctx.drawImage(ic.img, x + 28 - ic.w, y + 64 - ic.h, ic.w * 2, ic.h * 2);
    const cur = game.run.implants[def.id] || 0;
    uiParagraph(L(def.name), x + 52, y + 45, r.w - 60, PRINT, { bold: true, lineHeight: 14, maxLines: 2 });
    uiText(card.unstable ? T('unstable') : cur ? `LV ${cur} > ${cur + card.stacks}` : T('new_tag'), x + 52, y + 73, card.unstable ? (fl ? STAMP : PRINT) : PRINT2, { bold: !!card.unstable });
    pxRect(ctx, x + 10, y + 89, r.w - 20, 1, RULE);
    uiParagraph(L(def.desc), x + 10, y + 93, r.w - 20, PRINT, { lineHeight: 14, maxLines: 4 });
    let ty = y + r.h - 38 - (def.tags.length - 1) * 13;
    for (const tag of def.tags) {
      const now = tagCount(game.run.implants, tag), after = now + card.stacks, on = now < SYNERGY_NEED && after >= SYNERGY_NEED, tc = onPaper(TAGS[tag].color);
      for (let i = 0; i < SYNERGY_NEED; i++) { const q = x + r.w - 38 + i * 10; pxRect(ctx, q, ty + 3, 8, 7, PRINT); pxRect(ctx, q + 1, ty + 4, 6, 5, i < now ? tc : i < after ? (fl ? '#ffffff' : tc) : col); }
      uiText(L(TAGS[tag].name) + (on ? ' ★' : ''), x + 10, ty, tc, { bold: true }); ty += 13;
    }
    pxRect(ctx, x + 10, y + r.h - 24, r.w - 20, 1, RULE);
    uiText(T('load_cost', card.load), x + 10, y + r.h - 21, card.load >= 20 ? STAMP : PRINT, { bold: true });
    barcode(x + r.w - 62, y + r.h - 19, 52, 11, idx * 7 + def.id.length * 13 + def.id.charCodeAt(0));
    if (card.unstable) for (let i = 0; i < r.w; i += 12) for (let k = 0; k < 4; k++) pxRect(ctx, x + clamp(i + k, 0, r.w - 1), y + r.h - 4 + k, Math.min(6, r.w - i - k), 1, STAMP);
    if (hot) { pxRect(ctx, x, y + r.h, r.w, 3, HOT); }
    ctx.globalAlpha = 1;
  },
};

// ---------------------------------------------------------------------------
// FIREWALL HACK: rotating rings, stop each gap at the top node
// ---------------------------------------------------------------------------
const Breach = {
  cx: W / 2, cy: 190,
  open() {
    this.rings = [{ r: 100, w: 1.8, g: 0.4 }, { r: 76, w: -2.6, g: 0.31 }, { r: 52, w: 3.4, g: 0.24 }].map((r, i) => ({ ...r, a: rand(0, TAU), state: i ? 'wait' : 'spin', shake: 0 }));
    Object.assign(this, { i: 0, ringT: 4.5, done: false, score: 0, t: 0, doneT: 0 });
    Input.flush();
  },
  update(dt, game) {
    this.t += dt;
    for (const r of this.rings) { if (r.state === 'spin' || r.state === 'wait') r.a += r.w * dt; r.shake = Math.max(0, r.shake - dt * 4); }
    if (!this.done) {
      this.ringT -= dt;
      const press = this.t > 0.5 && (Input.clicked() || Input.wasPressed('Space', 'Enter'));
      if (press || this.ringT <= 0) this.lock(!press);
    } else if ((this.doneT += dt) > 0.9 && Input.confirm()) game.finishBreach(this.score);
  },
  lock(forced) {
    const r = this.rings[this.i], ok = !forced && Math.abs(angleDiff(r.a, -Math.PI / 2)) < r.g;
    if (ok) { r.state = 'ok'; r.a = -Math.PI / 2; this.score++; Sound.sfx('breachOk'); } else { r.state = 'fail'; r.shake = 1; Sound.sfx('breachFail'); }
    this.i++; this.ringT = 4.5;
    if (this.i >= this.rings.length) { this.done = true; Sound.music(null); } else this.rings[this.i].state = 'spin';
  },
  draw(game, time) {
    const { cx, cy } = this, ny = cy - 118, open = this.score / 3;
    ctx.drawImage(once('dial', () => {
      const p = new Px(W, H), rng = mulberry32(3); vgrad(p, ['#1b1a16', '#24221c', '#141310'], 0, 0, W, H);
      for (let i = 0; i < 1500; i++) p.r(rng() * W, rng() * H, 2 + rng() * 26, 1, rng() < 0.5 ? '#25231d' : '#191814');
      // the steel door: engraved scale, bolts
      p.ell(cx, cy, 134, 134, '#0c0b09'); p.ell(cx, cy, 132, 132, '#37342b'); p.ell(cx, cy + 1, 130, 130, '#232119'); p.ell(cx, cy, 113, 113, '#0c0b09'); p.ell(cx, cy, 111, 111, '#1a1914');
      for (let i = 0; i < 100; i++) { const a = (i / 100) * TAU - Math.PI / 2, big = i % 10 === 0, a0 = big ? 116 : 121; for (let r = a0; r < 127; r++) p.r(cx + Math.cos(a) * r, cy + Math.sin(a) * r, big ? 2 : 1, big ? 2 : 1, big ? '#b9ae92' : '#6f6859'); }
      for (const [x, y] of [[-170, -110], [170, -110], [-170, 110], [170, 110]]) { p.ell(cx + x, cy + y, 9, 9, '#0c0b09'); p.ell(cx + x, cy + y - 1, 8, 8, '#4a463a'); p.ell(cx + x - 1, cy + y - 2, 6, 6, '#615b4b'); p.r(cx + x - 5, cy + y - 2, 10, 2, '#211f19'); }
      return p.c;
    }), 0, 0);
    uiText(T('breach_title'), W / 2, 6, TXT, { size: 24, bold: true, align: 'center', shadow: INK });
    uiText(T('breach_help'), W / 2, 36, MUTED, { align: 'center' });
    // the pointer above the scale
    for (let i = 0; i < 9; i++) pxRect(ctx, cx - 8 + i, ny - 22 + i, 17 - i * 2, 1, Math.floor(time * 4) % 2 ? '#ffb08a' : HOT);
    for (let y = ny + 10; y < cy - 24; y += 5) pxRect(ctx, cx, y, 1, 2, HOT);
    for (const r of this.rings) {
      const c = r.state === 'ok' ? '#8fd0ff' : r.state === 'fail' ? '#8a2a18' : r.state === 'spin' ? '#efe6d0' : '#57523f', d = mix(c, '#000000', 0.5), sx = r.shake ? rand(-3, 3) * r.shake : 0, n = Math.ceil(r.r * 6.5);
      for (let s = 0; s < n; s++) { const a = (s / n) * TAU; if (Math.abs(angleDiff(a, r.a)) < r.g) continue; const co = Math.cos(a), si = Math.sin(a); pxRect(ctx, cx + sx + co * (r.r + 4), cy + si * (r.r + 4), 1, 1, d); pxRect(ctx, cx + sx + co * r.r - 1, cy + si * r.r - 1, 3, 3, c); if (s % 26 < 2) pxRect(ctx, cx + sx + co * (r.r + 7) - 1, cy + si * (r.r + 7) - 1, 2, 2, d); }
      for (const e of [r.a - r.g, r.a + r.g]) pxRect(ctx, cx + sx + Math.cos(e) * r.r - 3, cy + Math.sin(e) * r.r - 3, 6, 6, '#ffffff');
    }
    // every ring that opens lets a little more of the sky through
    pxCircle(ctx, cx, cy, 27, '#0c0b09'); pxCircle(ctx, cx, cy, 25, '#3a372e'); pxCircle(ctx, cx, cy, 23, '#0c0b09');
    if (open > 0) { const q = Math.round(21 * open); beginGlow(ctx); glow(ctx, cx, cy, '#7ec4ff', 40 + q * 3, 0.3 + open * 0.4); endGlow(ctx); pxCircle(ctx, cx, cy, q, '#4a9ae8'); pxCircle(ctx, cx, cy + Math.round(q * 0.3), Math.round(q * 0.72), '#8ac4f4'); pxEll(cx - q * 0.2, cy + q * 0.35, q * 0.5, q * 0.18, '#ffffff'); } else pxRect(ctx, cx - 1, cy - 8, 3, 16, '#35322a');
    if (!this.done) meter(cx - 100, 316, 200, 4, this.ringT / 4.5, this.ringT < 1.5 ? HOT : '#d9d0b8');
    else {
      const ok = this.score > 0; dim(0.8, INK, 0, 302, W, 58);
      uiText(T('breach_result', this.score), W / 2, 308, ok ? '#a8d8ff' : HOT, { bold: true, align: 'center' });
      if (!ok) uiText(T('breach_fail'), W / 2, 323, '#ffb070', { align: 'center' });
      if (this.doneT > 0.9 && Math.floor(time * 2) % 2 === 0) uiText(T('breach_continue'), W / 2, 340, '#ffffff', { align: 'center' });
    }
    drawPointer();
  },
};
