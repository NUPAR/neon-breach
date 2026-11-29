'use strict';
// ---------------------------------------------------------------------------
// Story presentation: illustrated narration (prologue / endings), visual-novel
// scenes between sectors (Moths' hideout, Mindlink core) and the credits roll.
// ---------------------------------------------------------------------------

// shared typewriter logic -------------------------------------------------------
class Typewriter {
  open(lines, onDone) {
    this.lines = lines;
    this.i = 0;
    this.shown = 0;
    this.onDone = onDone;
    this.t = 0;
    this.finished = false;
  }
  get line() { return this.lines[Math.min(this.i, this.lines.length - 1)]; }
  finish() { if (!this.finished) { this.finished = true; this.onDone(); } }
  update(dt) {
    this.t += dt;
    const text = L(this.line);
    if (this.shown < text.length) {
      const before = Math.floor(this.shown);
      this.shown = Math.min(text.length, this.shown + dt * 24);
      if (Math.floor(this.shown) !== before && before % 2 === 0) Sound.sfx('type');
      this.fullT = 0;
    } else {
      this.fullT = (this.fullT || 0) + dt;
    }
    if (Input.wasPressed('Escape')) return this.finish();
    if (this.t > 0.3 && (Input.confirm() || Input.wasPressed('Space'))) {
      if (this.shown < text.length) { this.shown = text.length; this.fullT = 0; }
      else if (this.fullT > 0.35) {
        // a short pause after a line completes, so a double click never skips one unread
        this.i++;
        this.shown = 0;
        this.fullT = 0;
        if (this.i >= this.lines.length) this.finish();
      }
    }
  }
}

// silhouette of a person (used in illustrations)
function drawFigure(x, y, s, color, visor) {
  pxRect(ctx, x - 1 * s, y - 9 * s, 3 * s, 3 * s, color);           // head
  pxRect(ctx, x - 2 * s, y - 6 * s, 5 * s, 6 * s, color);           // body
  pxRect(ctx, x - 2 * s, y, 2 * s, 4 * s, color);                   // legs
  pxRect(ctx, x + 1 * s, y, 2 * s, 4 * s, color);
  if (visor) pxRect(ctx, x - 1 * s, y - 8 * s, 3 * s, 1 * s, visor);
}

// a small child's crayon drawing pinned to the wall
function drawCrayonPaper(x, y, kind, time) {
  pxRect(ctx, x, y, 22, 16, '#e8e4d0');
  pxRect(ctx, x + 10, y - 1, 2, 2, '#ff3344');
  if (kind === 'grey') {
    for (let i = 0; i < 5; i++) pxRect(ctx, x + 2, y + 2 + i, 18, 1, i % 2 ? '#8a8a8a' : '#a0a0a0');
    pxRect(ctx, x + 6, y + 9, 8, 5, '#6a4a3a'); pxRect(ctx, x + 9, y + 11, 2, 3, '#2a1a10');
  } else if (kind === 'stars') {
    pxRect(ctx, x + 2, y + 2, 18, 12, '#2a2a4a');
    for (const [sx, sy] of [[5, 4], [11, 6], [16, 3], [8, 10], [15, 11]]) pxRect(ctx, x + sx, y + sy, 1, 1, Math.floor(time * 2 + sx) % 3 ? '#ffe14d' : '#fff4c8');
  } else if (kind === 'sun') {
    pxRect(ctx, x + 2, y + 2, 18, 12, '#9a9aa8');
    pxCircle(ctx, x + 11, y + 13, 4, '#ffd98a');
    pxRect(ctx, x + 2, y + 13, 18, 1, '#5a3a2a');
  }
}

// --- illustrated panels (drawn live, local coordinates 0..pw, 0..ph) ---------
const PANEL = { x: 72, y: 14, w: 240, h: 118 };

function drawIllustration(kind, time) {
  const { x, y, w, h } = PANEL;
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.translate(x, y);
  const warm = ['dawn', 'garden', 'rain', 'lantern'].includes(kind);
  switch (kind) {
    case 'bloom': {
      for (let yy = 0; yy < h; yy++) pxRect(ctx, 0, yy, w, 1, yy < 40 ? '#2e2a30' : yy < 80 ? '#3a3236' : '#4a3a34');
      for (let i = 0; i < 14; i++) {
        const cx = (i * 47 + time * (4 + i % 3)) % (w + 60) - 30, cy = 20 + (i * 23) % 60;
        ctx.globalAlpha = 0.35;
        pxCircle(ctx, cx, cy, 12 + (i % 4) * 4, i % 2 ? '#5a5054' : '#46404a');
        ctx.globalAlpha = 1;
      }
      for (let i = 0; i < 12; i++) {
        const bx = i * 22 + 4, bh = 30 + (i * 17) % 40;
        pxRect(ctx, bx, h - bh, 16, bh, '#151214');
        if (i % 3 === 0) { pxRect(ctx, bx + 6, h - bh - 18, 4, 18, '#151214'); if (Math.floor(time * 2 + i) % 2) pxRect(ctx, bx + 7, h - bh - 20, 2, 2, '#ff3344'); }
      }
      for (let i = 0; i < 40; i++) pxRect(ctx, (i * 61 + time * 8) % w, (i * 37 + time * 14) % h, 1, 1, '#8a8088');
      break;
    }
    case 'halcyon': {
      if (!titleBackdrop) titleBackdrop = buildTitleBackdrop();
      ctx.drawImage(titleBackdrop, 70, 20, w, h, 0, 0, w, h);
      for (let i = 0; i < 140; i++) {
        const a = i * 2.399 + time * 0.3;
        const r = 10 + (i % 40) * 2.4 + Math.sin(time + i) * 3;
        const px_ = w / 2 + Math.cos(a) * r * 1.6, py = 46 + Math.sin(a) * r * 0.6;
        pxRect(ctx, px_, py, 1, 1, i % 5 ? '#29f0ff' : '#ffffff');
      }
      beginGlow(ctx); glow(ctx, w / 2, 46, '#29f0ff', 60, 0.25); endGlow(ctx);
      drawText(ctx, 'HALCYON', w / 2, 92, '#a8fbff', 2, 'center');
      drawText(ctx, 'A NEXUS DYNAMICS INITIATIVE', w / 2, 106, '#ff8fc8', 1, 'center');
      break;
    }
    case 'leash': {
      pxRect(ctx, 0, 0, w, h, '#07040f');
      for (let i = 0; i < 80; i++) pxRect(ctx, (i * 53) % w, (i * 29) % 60, 1, 1, '#2a1f3a');
      const ex = w / 2, ey = 24;
      beginGlow(ctx); glow(ctx, ex, ey, '#ff3344', 40, 0.35); endGlow(ctx);
      pxCircle(ctx, ex, ey, 12, '#3a0a14');
      pxCircle(ctx, ex, ey, 8, '#ff3344');
      pxCircle(ctx, ex + Math.sin(time) * 3, ey, 3, '#05030c');
      for (let i = 0; i < 13; i++) {
        const fx = 12 + i * 18, fy = h - 8;
        const pulse = (time * 1.5 + i * 0.3) % 1;
        ctx.globalAlpha = 0.5;
        pxLine(ctx, fx, fy - 10, ex, ey + 10, '#29f0ff');
        ctx.globalAlpha = 1;
        pxRect(ctx, lerp(fx, ex, pulse), lerp(fy - 10, ey + 10, pulse), 1, 1, '#ffffff');
        drawFigure(fx, fy, 1, '#1a1428', '#29f0ff');
      }
      break;
    }
    case 'towers': {
      for (let yy = 0; yy < h; yy++) pxRect(ctx, 0, yy, w, 1, yy < 30 ? '#2a3a5a' : yy < 50 ? '#3a3a50' : '#1a1420');
      // domes high above the smog line
      for (const [tx, th, dc] of [[40, 90, '#a8fbff'], [120, 104, '#ff8fc8'], [196, 86, '#ffe9a8']]) {
        pxRect(ctx, tx - 6, h - th, 12, th, '#0d0a16');
        ctx.globalAlpha = 0.55; pxCircle(ctx, tx, h - th, 14, dc); ctx.globalAlpha = 1;
        pxRing(ctx, tx, h - th, 14, '#ffffff');
        for (let k = 0; k < 4; k++) pxRect(ctx, tx - 4 + k * 3, h - th - 4, 1, 1, '#2f7a45');
      }
      beginGlow(ctx); glow(ctx, 120, 14, '#a8fbff', 40, 0.2); endGlow(ctx);
      ctx.globalAlpha = 0.75;
      for (let i = 0; i < 18; i++) pxCircle(ctx, (i * 31 + time * 6) % (w + 40) - 20, 60 + (i % 3) * 4, 14, i % 2 ? '#4a4050' : '#3a3242');
      ctx.globalAlpha = 1;
      for (let i = 0; i < 26; i++) { const bx = i * 10; pxRect(ctx, bx, h - 22 - (i * 7) % 14, 8, 40, '#07040c'); }
      for (let i = 0; i < 30; i++) if (Math.floor(time * 2 + i) % 3) pxRect(ctx, (i * 37) % w, h - 10 - (i * 13) % 20, 1, 1, '#ff2a8a');
      break;
    }
    case 'courier': {
      if (!titleBackdrop) titleBackdrop = buildTitleBackdrop();
      ctx.drawImage(titleBackdrop, 40, 60, w, h, 0, 0, w, h);
      pxRect(ctx, 0, h - 26, w, 26, '#08050f');
      for (let i = 0; i < 12; i++) pxRect(ctx, ((i * 30 - time * 60) % w + w) % w, h - 14, 14, 1, '#29f0ff');
      const bx = 110 + Math.sin(time * 1.5) * 4;
      pxRect(ctx, bx - 10, h - 24, 22, 4, '#2a2f4a'); pxRect(ctx, bx - 12, h - 21, 4, 2, '#ff2a8a'); pxRect(ctx, bx + 10, h - 21, 4, 2, '#29f0ff');
      drawFigure(bx, h - 28, 2, '#05030c', '#29f0ff');
      pxRect(ctx, bx + 4, h - 40, 7, 6, '#9a6a3a');
      drawText(ctx, 'L-0447', bx, h - 56, '#29f0ff', 1, 'center');
      drawText(ctx, '4.1 *', bx, h - 64, Math.floor(time * 2) % 2 ? '#ffe14d' : '#ff3344', 1, 'center');
      ctx.globalAlpha = 0.4;
      for (let i = 0; i < 60; i++) {
        const rx = (i * 41 - time * 30 + w * 4) % w, ry = (i * 23 + time * 140) % h;
        pxLine(ctx, rx, ry, rx + 1, ry - 4, '#6a7ab8');
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'lumen': {
      if (!titleBackdrop) titleBackdrop = buildTitleBackdrop();
      ctx.drawImage(titleBackdrop, 60, 40, w, h, 0, 0, w, h);
      pxRect(ctx, 0, h - 22, w, 22, '#05030c');
      for (let i = 0; i < 10; i++) pxRect(ctx, i * 26, h - 24, 14, 2, '#120a1c');
      beginGlow(ctx); glow(ctx, 150, h - 47, '#29f0ff', 24, 0.35); endGlow(ctx);
      drawFigure(150, h - 26, 3, '#05030c', '#29f0ff');
      ctx.globalAlpha = 0.4;
      for (let i = 0; i < 60; i++) {
        const rx = (i * 41 - time * 30 + w * 4) % w, ry = (i * 23 + time * 140) % h;
        pxLine(ctx, rx, ry, rx + 1, ry - 4, '#6a7ab8');
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'core': {
      ctx.translate(-x, -y);
      drawCyberScene(time);
      ctx.translate(x, y);
      beginGlow(ctx); glow(ctx, w / 2, 70, '#ffffff', 40, 0.4); endGlow(ctx);
      drawFigure(w / 2, 82, 2, '#2a2040', '#ffe9a8');
      for (let i = 0; i < 40; i++) {
        const k = (time * 0.4 + i / 40) % 1;
        pxRect(ctx, w / 2 + Math.sin(i * 7.1) * (6 + k * 30), 70 - k * 70, 1, 1, i % 3 ? '#ffe9a8' : '#ffffff');
      }
      break;
    }
    case 'memories': {
      for (let yy = 0; yy < h; yy++) pxRect(ctx, 0, yy, w, 1, yy < 50 ? '#1a1830' : '#0d0a18');
      for (let i = 0; i < 16; i++) {
        const bx = i * 16, bh = 40 + (i * 23) % 50;
        pxRect(ctx, bx, h - bh, 14, bh, '#07050c');
        for (let wy = h - bh + 4; wy < h - 4; wy += 6) for (let wx = bx + 2; wx < bx + 12; wx += 4) pxRect(ctx, wx, wy, 2, 2, (wx * 7 + wy) % 5 ? '#2a2040' : '#ffd98a');
      }
      for (let i = 0; i < 70; i++) {
        const k = (time * 0.12 + i / 70) % 1;
        pxRect(ctx, (i * 37) % w + Math.sin(time + i) * 3, h - 30 - k * (h - 20), 1, 1, i % 4 ? '#ffe9a8' : '#ffffff');
      }
      break;
    }
    case 'hideout': {
      ctx.translate(-x, -y);
      drawHideout(time, 6, true);
      ctx.translate(x, y);
      break;
    }
    case 'garden': {
      for (let yy = 0; yy < h; yy++) pxRect(ctx, 0, yy, w, 1, yy < 60 ? (yy < 30 ? '#5a8ae8' : '#8ab8f0') : '#3a3436');
      ctx.globalAlpha = 0.5; pxCircle(ctx, 60, 30, 22, '#9a9aa8'); pxCircle(ctx, 190, 24, 26, '#9a9aa8'); ctx.globalAlpha = 1;
      pxRect(ctx, 0, 60, w, 4, '#5a5050');
      for (let i = 0; i < 9; i++) {
        const px_ = 20 + i * 26;
        pxRect(ctx, px_ - 6, 86, 14, 10, '#6a4a2a');
        for (let k = 0; k < 8; k++) pxRect(ctx, px_ + Math.sin(k * 2 + i) * 4, 76 + k, 1, 2, k % 2 ? '#3fae5a' : '#2f7a45');
        if (i % 2) pxCircle(ctx, px_ + 2, 80, 1.5, '#ff3344');
      }
      drawFigure(92, 112, 2, '#4a3a5a', null);
      drawFigure(130, 112, 2, '#2a3a4a', '#29f0ff');
      pxRect(ctx, 96, 98, 3, 2, '#6a4a2a'); pxRect(ctx, 125, 98, 3, 2, '#6a4a2a');
      for (let i = 0; i < 12; i++) pxRect(ctx, (i * 37 + time * 6) % w, 40 + Math.sin(time + i) * 10, 1, 1, '#fff4c8');
      break;
    }
    case 'rain': {
      for (let yy = 0; yy < h; yy++) pxRect(ctx, 0, yy, w, 1, yy < 50 ? '#8a9ab8' : '#4a5468');
      for (let i = 0; i < 14; i++) { const bx = i * 18, bh = 30 + (i * 13) % 30; pxRect(ctx, bx, h - bh, 16, bh, '#2a2f3a'); }
      pxRect(ctx, 0, h - 14, w, 14, '#3a4050');
      for (let i = 0; i < 9; i++) drawFigure(20 + i * 26, h - 8, 1, '#1a1a24', null);
      ctx.globalAlpha = 0.6;
      for (let i = 0; i < 90; i++) {
        const rx = (i * 29 - time * 10 + w * 4) % w, ry = (i * 19 + time * 120) % h;
        pxLine(ctx, rx, ry, rx, ry - 4, '#e8f4ff');
      }
      ctx.globalAlpha = 1;
      break;
    }
    case 'lantern': {
      pxRect(ctx, 0, 0, w, h, '#0a0e1e');
      for (let i = 0; i < 60; i++) if (Math.floor(time * 1.5 + i) % 5) pxRect(ctx, (i * 53) % w, (i * 29) % 70, 1, 1, '#ffffff');
      pxRect(ctx, 80, 40, 80, 60, '#1a1430'); frameRect(80, 40, 80, 60, '#2a1f4a');
      pxRect(ctx, 119, 40, 2, 60, '#2a1f4a'); pxRect(ctx, 80, 69, 80, 2, '#2a1f4a');
      beginGlow(ctx); glow(ctx, 120, 82, '#39ff88', 40, 0.4 + Math.sin(time * 2) * 0.08); endGlow(ctx);
      pxRect(ctx, 119, 72, 1, 4, '#2a1f3a'); pxRect(ctx, 116, 76, 7, 7, '#39ff88'); pxRect(ctx, 118, 78, 3, 3, '#b0ffcf');
      const mx = 120 + Math.sin(time * 1.3) * 30, my = 54 + Math.cos(time * 1.9) * 8;
      pxRect(ctx, mx - 2, my, 2, 1, '#d1a8ff'); pxRect(ctx, mx + 1, my, 2, 1, '#d1a8ff'); pxRect(ctx, mx, my, 1, 2, '#ffffff');
      break;
    }
    case 'dawn': {
      if (!dawnBackdrop) dawnBackdrop = buildDawnBackdrop();
      ctx.drawImage(dawnBackdrop, 72, 50, w, h, 0, 0, w, h);
      drawFigure(170, h - 14, 2, '#2a2040', '#ffe9a8');
      for (let i = 0; i < 20; i++) pxRect(ctx, (i * 37 + time * 6) % w, h - ((i * 23 + time * 10) % h), 1, 1, i % 2 ? '#fff4c8' : '#a8ffd0');
      break;
    }
  }
  ctx.restore();
  frameRect(x - 1, y - 1, w + 2, h + 2, warm ? '#ffe9a8' : '#ff2a8a');
  pxRect(ctx, x - 1, y + h + 2, 40, 1, warm ? '#ffe9a8' : '#29f0ff');
}

const Narration = {
  tw: new Typewriter(),
  open(lines, onDone, mood) { this.tw.open(lines, onDone); this.mood = mood; },
  update(dt) { this.tw.update(dt); },
  draw(time) {
    const tw = this.tw;
    if (this.mood === 'dawn') { drawDawnScene(time); dim(0.45, '#1a1030'); }
    else pxRect(ctx, 0, 0, W, H, '#05030c');
    if (tw.line.panel) drawIllustration(tw.line.panel, time);
    const text = L(tw.line).slice(0, Math.floor(tw.shown));
    uiParagraph(text, W / 2, 142, 300, '#ffffff', { size: 6, lineHeight: 10, align: 'center', shadow: '#05030c', maxLines: 5 });
    for (let i = 0; i < tw.lines.length; i++) pxRect(ctx, W / 2 - tw.lines.length * 3 + i * 6, 194, 4, 1, i <= tw.i ? '#ff2a8a' : '#2a1f3a');
    if (Math.floor(time * 2) % 2 === 0) uiText(T('story_hint'), W / 2, 203, '#5a6488', { size: 6, align: 'center' });
    drawPointer();
  },
};

// --- visual-novel scenes ----------------------------------------------------
const hideoutCache = {};

function buildHideout(progress) {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const px = (x, y, w, h, col) => { g.fillStyle = col; g.fillRect(Math.round(x), Math.round(y), w, h); };
  px(0, 0, W, H, '#0d0818');
  for (let x = 0; x < W; x += 24) px(x, 0, 1, 150, '#140c22');
  for (let i = 0; i < 6; i++) px(0, 10 + i * 4, W, 1, '#120a1e');
  px(0, 150, W, 66, '#08050f');
  for (let x = 0; x < W; x += 16) px(x, 150, 1, 66, '#0d0818');
  // pipes
  px(0, 8, W, 3, '#1c1430'); px(0, 9, W, 1, '#2a1f4a');
  px(352, 0, 4, 150, '#1c1430');
  return c;
}

// progress 0..6 = sectors purified; the window sky clears as the story goes on
function drawHideout(time, progress, empty) {
  if (!hideoutCache[progress]) hideoutCache[progress] = buildHideout(progress);
  ctx.drawImage(hideoutCache[progress], 0, 0);
  const wx = 110, wy = 18, ww = 164, wh = 88;
  ctx.save();
  ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
  if (progress >= 5) {
    if (!dawnBackdrop) dawnBackdrop = buildDawnBackdrop();
    ctx.drawImage(dawnBackdrop, 110, 44, ww, wh, wx, wy, ww, wh);
    if (progress === 5) { ctx.globalAlpha = 0.18; pxRect(ctx, wx, wy, ww, wh, '#4a3a5a'); ctx.globalAlpha = 1; }
  } else {
    if (!titleBackdrop) titleBackdrop = buildTitleBackdrop();
    ctx.drawImage(titleBackdrop, 110, 36, ww, wh, wx, wy, ww, wh);
    const smog = [0.45, 0.34, 0.24, 0.15, 0.07][progress];
    ctx.globalAlpha = smog;
    pxRect(ctx, wx, wy, ww, wh, '#4a3a5a');
    ctx.globalAlpha = 1;
    if (progress >= 1) for (let i = 0; i < 14 * progress; i++) pxRect(ctx, wx + (i * 37) % ww, wy + (i * 13) % 30, 1, 1, '#ffffff');
    if (progress >= 4) { beginGlow(ctx); glow(ctx, wx + ww * 0.7, wy + wh - 6, '#ffd98a', 30, 0.3); endGlow(ctx); }
    if (progress === 0) {
      ctx.globalAlpha = 0.4;
      for (let i = 0; i < 40; i++) { const rx = wx + (i * 41 + time * 10) % ww, ry = wy + (i * 23 + time * 80) % wh; pxRect(ctx, rx, ry, 1, 3, '#8a9ad8'); }
      ctx.globalAlpha = 1;
    }
  }
  ctx.restore();
  frameRect(wx - 2, wy - 2, ww + 4, wh + 4, '#2a1f4a');
  pxRect(ctx, wx + ww / 2 - 1, wy, 2, wh, '#1c1430');
  pxRect(ctx, wx, wy + wh / 2, ww, 2, '#1c1430');
  // desk + monitors
  pxRect(ctx, 14, 120, 92, 4, '#2a1f3a');
  for (let m = 0; m < 3; m++) {
    const mx = 18 + m * 29, my = 92;
    pxRect(ctx, mx, my, 26, 20, '#05030c');
    frameRect(mx, my, 26, 20, '#2a2f4a');
    for (let l = 0; l < 5; l++) {
      const len = 4 + ((l * 7 + m * 3 + Math.floor(time * 4)) % 16);
      pxRect(ctx, mx + 3, my + 3 + l * 3, len, 1, m === 1 ? '#29f0ff' : '#39ff88');
    }
    pxRect(ctx, mx + 11, my + 20, 4, 8, '#1c1430');
  }
  // Moth's chair (empty in one of the endings)
  pxRect(ctx, 50, 128, 14, 3, '#2a1f4a'); pxRect(ctx, 50, 116, 3, 12, '#2a1f4a'); pxRect(ctx, 56, 131, 2, 8, '#1c1430');
  if (empty) uiText('Tell Bori...', 60, 104, '#d1a8ff', { size: 6, align: 'center' });
  beginGlow(ctx);
  glow(ctx, 60, 102, '#39ff88', 40, 0.12);
  for (let i = 0; i < 4; i++) glow(ctx, 30 + i * 100, 132 + (i % 2) * 6, '#39ff88', 14, 0.35 + Math.sin(time * 2 + i) * 0.1);
  endGlow(ctx);
  for (let i = 0; i < 4; i++) { pxRect(ctx, 30 + i * 100, 124, 1, 6 + (i % 2) * 6, '#2a1f3a'); pxRect(ctx, 28 + i * 100, 130 + (i % 2) * 6, 5, 5, '#39ff88'); }
  // neon sign
  const flick = Math.random() < 0.04;
  if (!flick) {
    beginGlow(ctx); glow(ctx, 318, 40, '#ff2a8a', 36, 0.3); endGlow(ctx);
    drawText(ctx, 'MOTHS', 318, 34, '#ff8fc8', 2, 'center');
  }
  drawText(ctx, 'NO CHROME CHECKS', 318, 50, '#29f0ff', 1, 'center');
  // Bori's crayon drawings: grey sky -> stars -> a sun
  drawCrayonPaper(290, 62, 'grey', time);
  if (progress >= 2) drawCrayonPaper(316, 70, 'stars', time);
  if (progress >= 4) drawCrayonPaper(296, 84, 'sun', time);
  if (progress >= 2) {
    for (let i = 0; i < 30; i++) pxRect(ctx, 18 + (i * 7) % 80, 117 + (i % 3), 1, 2, i % 2 ? '#3fae5a' : '#7ee08a');
  }
}

function drawCyberScene(time) {
  pxRect(ctx, 0, 0, W, H, '#05060f');
  const hz = 90;
  for (let i = 0; i < 16; i++) {
    const y = hz + Math.round(110 / (i + 1 - ((time * 0.3) % 1)));
    if (y > hz && y < H) pxRect(ctx, 0, y, W, 1, '#8a7a40');
  }
  for (let i = -14; i <= 14; i++) pxLine(ctx, W / 2 + i * 5, hz, W / 2 + i * 48, H, '#5a5030');
  beginGlow(ctx);
  glow(ctx, W / 2, 60, '#ffe9a8', 90, 0.3);
  glow(ctx, W / 2, 60, '#ffffff', 30, 0.5);
  endGlow(ctx);
  for (let i = 0; i < 60; i++) {
    const x = (i * 53 + time * 5) % W, y = (i * 31 - time * 12 + H * 5) % hz;
    pxRect(ctx, x, y, 1, 1, i % 3 ? '#ffe9a8' : '#ffffff');
  }
}

// does a scene line apply to the current run?
function lineApplies(l, game) {
  if (!l.cond) return true;
  if (l.cond === 'low') return game.run.load < 60;
  if (l.cond === 'high') return game.run.load >= 60;
  if (l.cond === 'mem') return (game.run.memories || []).length >= 6;
  return true;
}

const Scene = {
  tw: new Typewriter(),
  open(key, game, onDone) {
    const sc = SCENES[key];
    this.sc = sc;
    this.tw.open(sc.lines.filter((l) => lineApplies(l, game)), onDone);
    this.speakers = [];
  },
  update(dt) { this.tw.update(dt); },
  draw(time) {
    const tw = this.tw, sc = this.sc;
    if (sc.bg === 'cyber') drawCyberScene(time); else drawHideout(time, sc.progress);
    cyberPanel(8, 6, uiWidth(L(sc.place), 6, true) + 16, 13, '#ff2a8a', '#05030c');
    uiText(L(sc.place), 16, 9, '#ff8fc8', { size: 6, bold: true });

    const who = tw.line.who;
    // keep track of the last two speakers on stage
    if (this.speakers[this.speakers.length - 1] !== who) {
      this.speakers = this.speakers.filter((s) => s !== who);
      this.speakers.push(who);
      if (this.speakers.length > 2) this.speakers.shift();
    }
    for (const s of this.speakers) {
      const left = s === 'lumen';
      const x = left ? 22 : W - 22 - 64;
      const active = s === who;
      ctx.globalAlpha = active ? 1 : 0.35;
      drawPortrait(s, x, active ? 66 : 70, time, 4);
      ctx.globalAlpha = 1;
      if (active) {
        beginGlow(ctx); glow(ctx, x + 32, 98, SPEAKERS[s].color, 50, 0.12); endGlow(ctx);
      }
    }
    const sp = SPEAKERS[who];
    cyberPanel(16, 142, 352, 62, sp.color, '#05030c');
    cyberPanel(24, 136, uiWidth(L(sp.name), 6, true) + 14, 11, sp.color, '#140c22');
    uiText(L(sp.name), 31, 138, sp.color, { size: 6, bold: true });
    const text = L(tw.line).slice(0, Math.floor(tw.shown));
    uiParagraph(text, 26, 152, 332, '#ffffff', { size: 6, lineHeight: 9, maxLines: 5 });
    if (tw.shown >= L(tw.line).length && Math.floor(time * 3) % 2) drawText(ctx, '>', 358, 196, sp.color);
    uiText(T('story_hint'), W / 2, 207, '#5a6488', { size: 6, align: 'center' });
    drawPointer();
  },
};

// --- credits roll -------------------------------------------------------------
const Credits = {
  open(game, onDone) {
    this.game = game;
    this.onDone = onDone;
    this.t = 0;
    this.y = H + 6;
    this.done = false;
    this.height = CREDITS.reduce((s, c) => s + this.rowH(c), 0);
  },
  rowH(c) { return c.big ? 30 : c.maker ? 26 : c.role ? 22 : c.stats ? 34 : 14; },
  update(dt) {
    this.t += dt;
    const fast = Input.isDown('Space') || Input.isDown('Enter') || Input.isDown('Mouse0');
    this.y -= dt * (fast ? 60 : 15);
    const end = this.y + this.height < H / 2 - 20;
    if (end && !this.done && (Input.confirm() || this.y + this.height < -10)) this.finish();
    if (Input.wasPressed('Escape') && this.t > 0.5) this.finish();
  },
  finish() { if (!this.done) { this.done = true; this.onDone(); } },
  draw(time) {
    drawDawnScene(time);
    dim(0.55, '#100a20');
    let y = this.y;
    const g = this.game;
    for (const c of CREDITS) {
      const h = this.rowH(c);
      if (y > -40 && y < H + 10) {
        if (c.big) drawTextShadow(ctx, c.big, W / 2, y, '#ffffff', 3, 'center', '#ff2a8a');
        else if (c.maker) uiText(L(c), W / 2, y, '#ffe14d', { size: 12, bold: true, align: 'center', shadow: '#3a1030' });
        else if (c.role) {
          uiText(c.role, W / 2, y, '#29f0ff', { size: 6, bold: true, align: 'center', shadow: '#05030c' });
          uiText(L(c), W / 2, y + 9, '#d8d4f0', { size: 6, align: 'center', shadow: '#05030c' });
        } else if (c.stats) {
          uiText(`${T('stat_freed')}  ${g.run.freed || 0}`, W / 2, y, '#ffe9a8', { size: 6, align: 'center', shadow: '#05030c' });
          uiText(`${T('stat_mem')}  ${(g.run.memories || []).length} / ${ECHOES.length}`, W / 2, y + 11, '#ffe9a8', { size: 6, align: 'center', shadow: '#05030c' });
          const m = Math.floor(g.playTime / 60), s = Math.floor(g.playTime % 60);
          uiText(`${T('stat_time')}  ${m}:${String(s).padStart(2, '0')}`, W / 2, y + 22, '#9aa6c8', { size: 6, align: 'center', shadow: '#05030c' });
        } else if (!c.gap) uiText(L(c), W / 2, y, c.color || '#d8d4f0', { size: 6, align: 'center', shadow: '#05030c' });
      }
      y += h;
    }
    if (this.y + this.height < H / 2 && Math.floor(time * 2) % 2 === 0) uiText(T('credits_hint'), W / 2, 203, '#ffffff', { size: 6, align: 'center', shadow: '#05030c' });
  },
};
