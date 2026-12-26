'use strict';
// ---------------------------------------------------------------------------
// Story presentation: illustrated narration (prologue / endings), scenes with
// large portraits, short conversations over the game, and the credits roll.
// ---------------------------------------------------------------------------

// shared typewriter logic -------------------------------------------------------
class Typewriter {
  open(lines, onDone) { Object.assign(this, { lines, i: 0, shown: 0, onDone, t: 0, fullT: 0, escT: 0, finished: false }); Input.flush(); }
  get line() { return this.lines[Math.min(this.i, this.lines.length - 1)]; }
  get full() { return this.shown >= L(this.line).length; }
  finish() { if (!this.finished) { this.finished = true; this.onDone(); } }
  update(dt) {
    if (this.finished) return;
    this.t += dt;
    const text = L(this.line);
    if (this.shown < text.length) {
      const before = Math.floor(this.shown), ch = text[Math.min(text.length - 1, before)];
      // a small breath after punctuation makes it sound like speech
      this.shown = Math.min(text.length, this.shown + dt * ('.,?!…'.includes(ch) && this.shown > 1 ? 9 : 32));
      if (Math.floor(this.shown) !== before && before % 2 === 0) Sound.sfx('type');
      this.fullT = 0;
    } else this.fullT += dt;
    // hold ESC to skip everything, so a stray key press never loses a scene
    if (Input.isDown('Escape')) { this.escT += dt; if (this.escT > 0.7) return this.finish(); } else this.escT = Math.max(0, this.escT - dt * 3);
    if (this.t > 0.3 && (Input.confirm() || Input.wasPressed('Space', 'KeyE'))) {
      if (!this.full) { this.shown = text.length; this.fullT = 0; } else if (this.fullT > 0.18) {
        this.i++; this.shown = 0; this.fullT = 0; Sound.sfx('hover');
        if (this.i >= this.lines.length) this.finish();
      }
    }
  }
  // skip prompt + ring
  drawSkip(x, y) {
    uiText(T('skip_scene'), x, y, this.escT > 0 ? '#ffffff' : FAINT, { align: 'right', shadow: INK });
    if (this.escT > 0) meter(x - 100, y + 15, 100, 2, this.escT / 0.7, '#ff2a8a');
  }
}

const Narration = {
  tw: new Typewriter(),
  open(lines, onDone, mood) { this.tw.open(lines, onDone); this.mood = mood; this.fadeI = -1; this.fade = 1; },
  update(dt) {
    const p0 = this.tw.line.panel, i0 = this.tw.i;
    this.tw.update(dt);
    if (this.tw.i !== i0 && (this.tw.line.panel !== p0 || this.tw.line.who)) this.fade = 1;
    this.fade = Math.max(0, this.fade - dt * 1.6);
  },
  draw(time) {
    const tw = this.tw, l = tw.line;
    pxRect(ctx, 0, 0, W, H, INK);
    beginGlow(ctx); glow(ctx, W / 2, 120, WARM.has(l.panel) ? '#ffb070' : '#6a2a8a', 300, 0.22); endGlow(ctx);
    drawIllustration(l, time);
    if (this.fade > 0) dim(easeInOut(this.fade), INK, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    uiParagraph(L(l), W / 2, 250, 470, '#ffffff', { lineHeight: 19, align: 'center', shadow: INK, maxLines: 4, chars: tw.shown });
    const n = tw.lines.length; for (let i = 0; i < n; i++) pxRect(ctx, W / 2 - n * 5 + i * 10, 332, 7, 2, i <= tw.i ? (WARM.has(l.panel) ? '#ffe9a8' : '#ff2a8a') : '#2a1f3a');
    if (tw.full && Math.floor(time * 2) % 2 === 0) uiText(T('space_hint'), W / 2, 340, MUTED, { align: 'center' });
    tw.drawSkip(W - 14, 340);
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// The conversation stage: two large portraits and a dialogue box
// ---------------------------------------------------------------------------
const BOX = { x: 24, y: 262, w: 592, h: 84 };
class Stage2 {
  open(lines, onDone) { this.tw = this.tw || new Typewriter(); this.tw.open(lines, onDone); this.cast = []; this.slide = {}; }
  update(dt) {
    this.tw.update(dt);
    const who = this.tw.line.who, prev = this.cast.find((c) => c.who === who);
    // Lumen stands on the left, everyone else on the right
    if (!prev) { const left = who === 'lumen'; this.cast = this.cast.filter((c) => c.left !== left); this.cast.push({ who, left, k: 0, ex: 'neutral' }); }
    for (const c of this.cast) { c.k = Math.min(1, c.k + dt * 4); if (c.who === who) c.ex = this.tw.line.ex || 'neutral'; c.a = lerp(c.a ?? 1, c.who === who ? 1 : 0, Math.min(1, dt * 9)); }
  }
  draw(time) {
    const tw = this.tw, l = tw.line, sp = SPEAKERS[l.who], order = this.cast.slice().sort((a, b) => (a.who === l.who) - (b.who === l.who));
    for (const c of order) {
      const on = c.who === l.who, k = easeOut(c.k), x = Math.round((c.left ? 20 - (1 - k) * 80 : W - 276 + (1 - k) * 80)), y = 10 + Math.round((1 - c.a) * 8) + (on && !tw.full ? Math.round(Math.sin(time * 9) * 0.6) : 0);
      const s = on ? liveBust(c.who, c.ex, time, !tw.full) : bust(c.who, c.ex);
      if (on) { beginGlow(ctx); glow(ctx, x + 128, y + 130, sp.color, 170, 0.16 * k); endGlow(ctx); }
      ctx.globalAlpha = k; ctx.drawImage((c.left ? s : s.flipped).img, x, y, 256, 288);
      if (c.a < 0.98) { ctx.globalAlpha = (1 - c.a) * 0.55 * k; const t = (c.left ? s : s.flipped).tint('#0a0618'); ctx.drawImage(t, x, y, 256, 288); }
      ctx.globalAlpha = 1;
    }
    ctx.globalAlpha = 0.94; cyberPanel(BOX.x, BOX.y, BOX.w, BOX.h, sp.color, '#080512', 10); ctx.globalAlpha = 1;
    pxRect(ctx, BOX.x + 14, BOX.y + BOX.h - 4, 120, 1, sp.color);
    const name = L(sp.name), nw = uiWidth(name, 12, true) + 28, left = l.who === 'lumen', nx = left ? BOX.x + 14 : BOX.x + BOX.w - 14 - nw;
    cyberPanel(nx, BOX.y - 11, nw, 21, sp.color, '#1a1030', 5);
    uiText(name, nx + nw / 2, BOX.y - 7, sp.color, { bold: true, align: 'center' });
    uiParagraph(L(l), BOX.x + 22, BOX.y + 18, BOX.w - 44, '#ffffff', { lineHeight: 18, maxLines: 3, chars: tw.shown });
    if (tw.full) { const y = BOX.y + BOX.h - 15 + (Math.floor(time * 3) % 2) * 2; for (let i = 0; i < 4; i++) pxRect(ctx, BOX.x + BOX.w - 26 + i, y + i, 8 - i * 2, 1, sp.color); }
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

// full-screen scenes between sectors
const Scene = {
  st: new Stage2(),
  open(key, game, onDone) { this.sc = SCENES[key]; this.st.open(this.sc.lines.filter((l) => lineApplies(l, game)), onDone); this.t = 0; },
  update(dt) { this.t += dt; this.st.update(dt); },
  draw(time) {
    const sc = this.sc;
    if (sc.bg === 'cyber') drawCyberScene(time); else drawHideout(time, sc.progress);
    dim(0.38);
    const pl = L(sc.place), k = easeOut(this.t / 0.5), pw = uiWidth(pl, 12, true) + 30;
    this.st.draw(time);
    cyberPanel(-8 - (1 - k) * pw, 12, pw, 21, '#ff2a8a', INK, 5); uiText(pl, 10 - (1 - k) * pw, 16, '#ff8fc8', { bold: true });
    this.st.tw.drawSkip(BOX.x + BOX.w - 38, BOX.y + BOX.h - 19);
    drawPointer();
  },
};

// a conversation on top of the frozen world (hideout, deliveries)
const Talk = {
  st: new Stage2(), t: 0,
  open(lines, onDone) { this.t = 0; this.st.open(lines, onDone); },
  update(dt) { this.t += dt; this.st.update(dt); },
  draw(time) { dim(0.5 * Math.min(1, this.t * 4)); this.st.draw(time); this.st.tw.drawSkip(BOX.x + BOX.w - 38, BOX.y + BOX.h - 19); drawPointer(); },
};

// --- credits roll -------------------------------------------------------------
const Credits = {
  open(game, onDone) {
    Object.assign(this, { game, onDone, t: 0, y: H + 10, done: false });
    this.height = CREDITS.reduce((s, c) => s + this.rowH(c), 0);
  },
  rowH(c) { return c.big ? 56 : c.maker ? 44 : c.role ? 38 : c.stats ? 96 : 24; },
  update(dt) {
    this.t += dt;
    const fast = Input.isDown('Space') || Input.isDown('Enter') || Input.isDown('Mouse0');
    this.y -= dt * (fast ? 110 : 27);
    const end = this.y + this.height < H / 2 - 30;
    if (end && !this.done && (Input.confirm() || this.y + this.height < -20)) this.finish();
    if (Input.wasPressed('Escape') && this.t > 0.5) this.finish();
  },
  finish() { if (!this.done) { this.done = true; this.onDone(); } },
  draw(time) {
    drawDawnCity(time, Math.sin(time * 0.1), 0);
    dim(0.5, '#141030');
    let y = Math.round(this.y);
    const g = this.game, sh = { align: 'center', shadow: '#0c0820' };
    for (const c of CREDITS) {
      const h = this.rowH(c);
      if (y > -100 && y < H + 10) {
        if (c.big) { drawText(ctx, c.big, W / 2 + 2, y + 2, '#ff2a8a', 6, 'center'); drawText(ctx, c.big, W / 2, y, '#ffffff', 6, 'center'); } else if (c.maker) uiText(L(c), W / 2, y, '#ffe14d', { size: 24, bold: true, ...sh });
        else if (c.role) { uiText(c.role, W / 2, y, '#7af4ff', { bold: true, ...sh }); uiText(L(c), W / 2, y + 15, '#ffffff', sh); } else if (c.stats) endingRows(g).forEach(([a, b, col], i) => { uiText(a, W / 2 - 8, y + i * 16, '#e8e6ff', { align: 'right', shadow: '#0c0820' }); uiText(b, W / 2 + 8, y + i * 16, col, { bold: true, shadow: '#0c0820' }); });
        else if (!c.gap) uiText(L(c), W / 2, y, c.color || '#e8e6ff', sh);
      }
      y += h;
    }
    if (this.y + this.height < H / 2 && Math.floor(time * 2) % 2 === 0) uiText(T('credits_hint'), W / 2, 334, '#ffffff', sh);
  },
};

function endingRows(g) {
  const run = g.run, done = QUESTS.filter((q) => run.quests[q.id] === 'done').length;
  return [
    [T('stat_freed'), String(run.freed || 0), '#ffe9a8'],
    [T('stat_dlv'), `${done} / ${QUESTS.length}`, '#ffe9a8'],
    [T('stat_mem'), `${(run.memories || []).length} / ${ECHOES.length}`, '#ffe9a8'],
    [T('stat_bonus'), String(run.bonus || 0), '#a8ffd0'],
    [T('stat_kills'), String(g.kills || 0), '#ff8fc8'],
  ];
}
