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
    if (this.escT > 0) meter(x - 100, y + 15, 100, 2, this.escT / 0.7, '#ff5a26');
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
    beginGlow(ctx); glow(ctx, W / 2, 120, WARM.has(l.panel) ? '#ffb070' : '#7a6440', 300, 0.2); endGlow(ctx);
    drawIllustration(l, time);
    if (this.fade > 0) dim(easeInOut(this.fade), INK, PANEL.x, PANEL.y, PANEL.w, PANEL.h);
    uiParagraph(L(l), W / 2, 250, 470, '#ffffff', { lineHeight: 19, align: 'center', shadow: INK, maxLines: 4, chars: tw.shown });
    const n = tw.lines.length; for (let i = 0; i < n; i++) pxRect(ctx, W / 2 - n * 5 + i * 10, 332, 7, 2, i <= tw.i ? HOT : '#35322a');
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
      if (c.a < 0.98) { ctx.globalAlpha = (1 - c.a) * 0.55 * k; const t = (c.left ? s : s.flipped).tint('#12110e'); ctx.drawImage(t, x, y, 256, 288); }
      ctx.globalAlpha = 1;
    }
    ctx.drawImage(once('talkband', () => { const p = new Px(W, 140), g = p.g; for (let y = 0; y < 140; y++) { const k = clamp(y / 46, 0, 1), a = k * k * (3 - 2 * k) * 0.97; for (let x = 0; x < 4; x++) { const q = Math.min(1, Math.max(0, Math.floor(a * 9 + BAYER[(y % 4) * 4 + x] / 16) / 9)); g.fillStyle = `rgba(18,17,14,${q})`; for (let X = x; X < W; X += 4) g.fillRect(X, y, 1, 1); } } return p.c; }), 0, H - 140);
    const name = L(sp.name), left = l.who === 'lumen';
    tape(name, left ? BOX.x + 20 : BOX.x + BOX.w - 20, BOX.y - 6, sp.color, left ? {} : { align: 'right' });
    uiParagraph(L(l), BOX.x + 22, BOX.y + 20, BOX.w - 44, TXT, { lineHeight: 18, maxLines: 3, chars: tw.shown });
    if (tw.full) { const y = BOX.y + BOX.h - 15 + (Math.floor(time * 3) % 2) * 2; for (let i = 0; i < 4; i++) pxRect(ctx, BOX.x + BOX.w - 26 + i, y + i, 8 - i * 2, 1, HOT); }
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
    dim(0.3);
    const pl = L(sc.place), k = easeOut(this.t / 0.5), pw = uiWidth(pl, 12, true) + 30;
    this.st.draw(time);
    tape(pl, 14 - Math.round((1 - k) * (pw + 20)), 12, PAPER);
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
    dim(0.42, '#141c28');
    let y = Math.round(this.y);
    const g = this.game, sh = { align: 'center', shadow: '#141a24' };
    for (const c of CREDITS) {
      const h = this.rowH(c);
      if (y > -100 && y < H + 10) {
        if (c.big) { drawText(ctx, c.big, W / 2 + 3, y + 3, '#1c2636', 6, 'center'); drawText(ctx, c.big, W / 2, y, '#ffffff', 6, 'center'); } else if (c.maker) uiText(L(c), W / 2, y, '#f2c84b', { size: 24, bold: true, ...sh });
        else if (c.role) { uiText(c.role, W / 2, y, '#ffd9b0', { bold: true, ...sh }); uiText(L(c), W / 2, y + 15, '#ffffff', sh); } else if (c.stats) endingRows(g).forEach(([a, b, col], i) => { uiText(a, W / 2 - 8, y + i * 16, '#ece6d6', { align: 'right', shadow: '#141a24' }); uiText(b, W / 2 + 8, y + i * 16, col, { bold: true, shadow: '#141a24' }); });
        else if (!c.gap) uiText(L(c), W / 2, y, c.color || '#ece6d6', sh);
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
    [T('stat_bonus'), String(run.bonus || 0), '#d6e6a0'],
    [T('stat_kills'), String(g.kills || 0), '#ffa27a'],
  ];
}
