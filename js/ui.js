'use strict';
// ---------------------------------------------------------------------------
// Shared widgets, radio (Comms), crosshair, Doc's field clinic, firewall hack.
// Everything here is drawn on the main canvas in 640x360 logical pixels.
// ---------------------------------------------------------------------------

const INK = '#05030c', TXT = '#e8e6ff', MUTED = '#9aa0c0', FAINT = '#5f668c';

function dim(alpha, color = INK, x = 0, y = 0, w = W, h = H) { ctx.globalAlpha = alpha; pxRect(ctx, x, y, w, h, color); ctx.globalAlpha = 1; }

function frameRect(x, y, w, h, border, fill) {
  if (fill) pxRect(ctx, x, y, w, h, fill);
  pxRect(ctx, x, y, w, 1, border); pxRect(ctx, x, y + h - 1, w, 1, border);
  pxRect(ctx, x, y, 1, h, border); pxRect(ctx, x + w - 1, y, 1, h, border);
}

// cut-corner cyber panel
function cyberPanel(x, y, w, h, border, fill = '#07040f', cut = 6) {
  x = Math.round(x); y = Math.round(y);
  for (let i = 0; i < cut; i++) { pxRect(ctx, x + cut - i, y + i, w - cut + i, 1, fill); pxRect(ctx, x, y + h - 1 - i, w - cut + i, 1, fill); }
  pxRect(ctx, x, y + cut, w, h - cut * 2, fill);
  pxRect(ctx, x + cut, y, w - cut, 1, border); pxRect(ctx, x, y + h - 1, w - cut, 1, border);
  pxRect(ctx, x, y + cut, 1, h - cut, border); pxRect(ctx, x + w - 1, y, 1, h - cut, border);
  for (let i = 0; i < cut; i++) { pxRect(ctx, x + i, y + cut - i, 1, 1, border); pxRect(ctx, x + w - 1 - i, y + h - cut + i - 1, 1, 1, border); }
}

function meter(x, y, w, h, k, color, back = '#1c1233') {
  pxRect(ctx, x - 1, y - 1, w + 2, h + 2, '#05030c'); pxRect(ctx, x, y, w, h, back);
  const n = Math.round(w * clamp(k, 0, 1)); if (n > 0) { pxRect(ctx, x, y, n, h, color); if (h > 2) { ctx.globalAlpha = 0.45; pxRect(ctx, x, y, n, 1, '#ffffff'); ctx.globalAlpha = 1; } }
}

// clickable text button; returns true when clicked
function button(b, on = true, hot = null) {
  const h = on && mouseIn(b.x, b.y, b.w, b.h), sel = hot === null ? h : hot;
  cyberPanel(b.x, b.y, b.w, b.h, !on ? '#2a2f4a' : sel ? '#ffffff' : b.color || '#29f0ff', sel && on ? '#1c2a4a' : '#0b0816', 4);
  uiText(b.label, b.x + b.w / 2, b.y + (b.h - 12) / 2 - 1, !on ? '#4a4e6a' : sel ? '#ffffff' : TXT, { align: 'center' });
}
const clickedIn = (b) => Input.clicked() && mouseIn(b.x, b.y, b.w, b.h);

function drawPortrait(key, x, y, w, h, time, ex, talking) {
  const c = SPEAKERS[key].color;
  pxRect(ctx, x, y, w, h, '#0b0816'); ctx.globalAlpha = 0.16; pxRect(ctx, x, y, w, h, c); ctx.globalAlpha = 1;
  drawFaceCrop(ctx, key, ex || 'neutral', x + 1, y + 1, w - 2, h - 2, time, talking);
  ctx.globalAlpha = 0.2; pxRect(ctx, x + 1, y + 1 + (Math.floor(time * 22) % (h - 2)), w - 2, 1, '#ffffff'); ctx.globalAlpha = 1;
  frameRect(x, y, w, h, c);
}

const POINTER = ['k.........', 'kk........', 'kwk.......', 'kwwk......', 'kwwwk.....', 'kwwwwk....', 'kwwwwwk...', 'kwwwwwwk..', 'kwwwwwwwk.', 'kwwwwwkkkk', 'kwwkwwk...', 'kwk.kwwk..', 'kk..kwwk..', '.....kk...'];
function drawPointer() {
  const m = Input.mouse;
  if (!m.inside) return;
  ctx.drawImage(once('pointer', () => { const c = makeCanvas(10, 14), g = c.getContext('2d'); POINTER.forEach((r, j) => { for (let i = 0; i < r.length; i++) if (r[i] !== '.') { g.fillStyle = r[i] === 'k' ? INK : '#ffffff'; g.fillRect(i, j, 1, 1); } }); return c; }), Math.round(m.x), Math.round(m.y));
}

const loadColor = (l) => (l >= 100 ? '#ff2a8a' : l >= 80 ? '#ff3344' : l >= 60 ? '#ff8a1f' : l >= 40 ? '#ffe14d' : '#39ff88');
const clock = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

function shardIcon(x, y) { for (let i = -3; i <= 3; i++) { const w = 3 - Math.abs(i); pxRect(ctx, x - w, y + i, w * 2 + 1, 1, i < 0 ? '#d8ffff' : '#29f0ff'); } }
function shardLabel(n, x, y, color = '#a8fbff', bold = false) { shardIcon(x + 3, y + 6); uiText(String(n), x + 11, y, color, { bold }); return 11 + uiWidth(String(n), 12, bold); }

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
    pxRect(ctx, x0, y0, w, h, '#07040f'); pxRect(ctx, x0, y0, w, 1, c ? SPEAKERS[c.line.who].color : '#3a2f5c');
    if (!c) return this.idleStrip(game, time, x0, y0, w, h);
    const sp = SPEAKERS[c.line.who], talking = c.shown < L(c.line).length;
    drawPortrait(c.line.who, x0 + 4, y0 + 3, 40, 35, time, c.line.ex, talking);
    const tx = x0 + 52, name = L(sp.name);
    uiText(name, tx, y0 + 2, sp.color, { bold: true });
    for (let i = 0; i < 5; i++) pxRect(ctx, x0 + w - 24 + i * 4, y0 + 11 - (talking ? 1 + Math.floor(Math.abs(Math.sin(time * 13 + i * 1.9)) * 6) : 1), 2, talking ? 1 + Math.floor(Math.abs(Math.sin(time * 13 + i * 1.9)) * 6) : 1, sp.color);
    const text = L(c.line), lines = wrapText(text, w - 60, 12);
    // up to two lines are visible; longer messages scroll with the voice
    let n = 0, row = 0; for (; row < lines.length; row++) { n += lines[row].length + 1; if (c.shown < n) break; }
    const top = clamp(row - 1, 0, Math.max(0, lines.length - 2)); let used = 0; for (let i = 0; i < top; i++) used += lines[i].length + 1;
    for (let i = top; i < Math.min(lines.length, top + 2); i++) { const left = Math.floor(c.shown) - used; if (left > 0) uiText(lines[i].slice(0, left), tx, y0 + 15 + (i - top) * 13, TXT); used += lines[i].length + 1; }
  },
  idleStrip(game, time, x0, y0, w, h) {
    const o = game.objectiveInfo ? game.objectiveInfo() : null;
    if (!o) return;
    const c = o.color || '#29f0ff';
    pxRect(ctx, x0 + 8, y0 + 8, 3, 24, c);
    uiText(T('obj'), x0 + 18, y0 + 5, c, { bold: true });
    uiText(o.title, x0 + 18, y0 + 20, '#ffffff');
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
  const t = game.enemyAt(m.wx, m.wy), s = (t ? 7 : 9) + Math.round(p.recoil * 4), c = t ? '#ff2a8a' : game.overloadT > 0 ? '#ff3344' : w.color;
  for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { const a = x + dx * s, b = y + dy * s; pxRect(ctx, a - (dx ? 3 : 1), b - (dy ? 3 : 1), dx ? 7 : 3, dy ? 7 : 3, INK); pxRect(ctx, a - (dx ? 2 : 0), b - (dy ? 2 : 0), dx ? 5 : 1, dy ? 5 : 1, c); }
  pxRect(ctx, x - 1, y - 1, 3, 3, INK); pxRect(ctx, x, y, 1, 1, '#ffffff');
  if (w.en) { const k = clamp(p.en / game.stats.maxEn, 0, 1); pxRect(ctx, x - 11, y + 15, 22, 3, INK); pxRect(ctx, x - 10, y + 16, Math.round(20 * k), 1, p.en < w.en ? '#ff3344' : w.color); }
  if (t) {
    const n = 28; pxRect(ctx, x - n / 2 - 1, y - 21, n + 2, 4, INK); pxRect(ctx, x - n / 2, y - 20, Math.max(1, Math.round(n * Math.max(0, t.hp) / t.maxHp)), 2, '#ff2a8a');
    if (t.affix) uiText(T(`affix_${t.affix}`), x + 12, y - 16, AFFIX_COLOR[t.affix], { bold: true, shadow: '#000' });
  }
}
// brackets around the enemy a quickhack would hit (drawn in the world)
function drawHackTarget(ctx, e, time) {
  const r = e.r + 7 + (Math.floor(time * 5) % 2), x = Math.round(e.x), y = Math.round(e.y - e.hover * 0.7 - (e.human ? 5 : 0));
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pxRect(ctx, x + a * r - (a > 0 ? 4 : 0), y + b * r, 5, 1, '#d1a8ff'); pxRect(ctx, x + a * r, y + b * r - (b > 0 ? 4 : 0), 1, 5, '#d1a8ff'); }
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
    const legend = this.mode === 'legend', accent = legend ? '#ffe14d' : '#ff2a8a';
    ctx.drawImage(once('clinicbg', () => { const p = new Px(W, H); vgrad(p, ['#0a1218', '#122028', '#0a0c16'], 0, 0, W, H); for (let x = 0; x < W; x += 24) p.r(x, 0, 1, 280, '#182c34'); for (let y = 0; y < 280; y += 24) p.r(0, y, W, 1, '#182c34'); p.r(0, 280, W, 80, '#0a0a14'); p.r(0, 280, W, 2, '#2a5a60'); for (let i = 0; i < 8; i++) { const x = 20 + i * 82; p.r(x, 0, 2, 20 + (i % 3) * 10, '#1c343c'); p.ell(x + 1, 24 + (i % 3) * 10, 5, 5, '#1c343c'); } return p.c; }), 0, 0);
    beginGlow(ctx); glow(ctx, 60, 40, legend ? '#ffe14d' : '#39ff88', 160, 0.2); glow(ctx, W - 40, 200, accent, 170, 0.16); endGlow(ctx);
    const who = legend ? 'moth' : 'doc';
    drawPortrait(who, 36, 12, 56, 56, time, legend ? 'smile' : 'neutral', this.t < 1.6);
    uiText(T(legend ? 'legend_title' : 'clinic_title'), 104, 8, accent, { size: 24, bold: true, shadow: '#3a0f2a' });
    const line = !this.cards.length ? T('no_cards') : legend ? T('legend_pick') : `${L(this.line)} ${T('clinic_pick')}`;
    uiParagraph(line, 104, 38, 496, '#d8d4f0', { lineHeight: 15, maxLines: 2 });
    this.cards.forEach((c, i) => this.drawCard(game, c, this.cardRect(i), i === this.hover, i, time));
    for (const b of this.buttons(game)) button(b, b.on);
    // vitals
    const p = game.player, run = game.run; let x = 36;
    uiText('HP', x, 328, MUTED); for (let i = 0; i < game.stats.maxHp; i++) { pxRect(ctx, x + 20 + i * 10, 330, 8, 9, '#05030c'); pxRect(ctx, x + 21 + i * 10, 331, 6, 7, i < p.hp ? '#ff2a8a' : '#2a1f3a'); }
    x = 230; uiText(T('final_load').split(' ').pop(), x, 328, MUTED); meter(x + 40, 332, 90, 5, run.load / 100, loadColor(run.load)); uiText(`${Math.round(run.load)}%`, x + 138, 328, loadColor(run.load), { bold: true });
    x = 424; shardLabel(run.shards, x, 328, '#a8fbff', true); uiText(`THREAT x${game.threat.toFixed(2)}`, 604, 328, '#ff8a1f', { align: 'right' });
    if (this.msgT > 0 && this.msg) { const w = uiWidth(this.msg, 12, true) + 24; cyberPanel(W / 2 - w / 2, 268, w, 20, '#ff3344', '#1a0610', 4); uiText(this.msg, W / 2, 272, '#ffb0b8', { bold: true, align: 'center' }); }
    drawPointer();
  },
  drawCard(game, card, r, hot, idx, time) {
    const def = card.def, rar = RARITY[def.rarity], fl = Math.floor(time * 12) % 2, border = card.unstable ? (fl ? '#ff2a8a' : '#29f0ff') : rar.color;
    const intro = easeOut((this.t - idx * 0.08) / 0.3), x = r.x + (card.unstable && Math.random() < 0.08 ? randInt(-2, 2) : 0), y = r.y - (hot ? 4 : 0) + Math.round((1 - intro) * 30);
    ctx.globalAlpha = intro;
    if (hot) { beginGlow(ctx); glow(ctx, x + r.w / 2, y + r.h / 2, border, 130, 0.3); endGlow(ctx); ctx.globalAlpha = intro; }
    cyberPanel(x, y, r.w, r.h, hot ? '#ffffff' : border, '#0c0918', 8);
    // icon plate
    pxRect(ctx, x + 10, y + 12, 42, 42, '#05030c'); frameRect(x + 10, y + 12, 42, 42, border); ctx.globalAlpha = intro * 0.25; pxRect(ctx, x + 11, y + 13, 40, 40, border); ctx.globalAlpha = intro;
    const ic = still(SPR[SLOTS[def.slot].icon]); ctx.drawImage(ic.img, x + 31 - ic.w, y + 33 - ic.h, ic.w * 2, ic.h * 2);
    uiText(L(SLOTS[def.slot].name), x + 60, y + 13, MUTED);
    const cur = game.run.implants[def.id] || 0;
    uiText(cur ? `LV ${cur} > ${cur + card.stacks}` : T('new_tag'), x + 60, y + 28, rar.color, { bold: true });
    if (card.unstable) uiText(T('unstable'), x + 60, y + 43, fl ? '#ff2a8a' : '#29f0ff', { bold: true });
    pxRect(ctx, x + 10, y + 62, r.w - 20, 1, '#2a2444');
    const nh = uiParagraph(L(def.name), x + 10, y + 69, r.w - 20, '#ffffff', { bold: true, lineHeight: 15, maxLines: 2 });
    uiParagraph(L(def.desc), x + 10, y + 71 + nh, r.w - 20, '#bcb8dc', { lineHeight: 15, maxLines: 4 });
    let ty = y + r.h - 38 - (def.tags.length - 1) * 14;
    for (const tag of def.tags) {
      const now = tagCount(game.run.implants, tag), after = now + card.stacks, on = now < SYNERGY_NEED && after >= SYNERGY_NEED;
      for (let i = 0; i < SYNERGY_NEED; i++) { pxRect(ctx, x + r.w - 38 + i * 10, ty + 3, 8, 6, '#05030c'); pxRect(ctx, x + r.w - 37 + i * 10, ty + 4, 6, 4, i < now ? TAGS[tag].color : i < after ? (fl ? '#ffffff' : TAGS[tag].color) : '#2a2444'); }
      uiText(L(TAGS[tag].name) + (on ? ' ★' : ''), x + 10, ty, on && fl ? '#ffffff' : TAGS[tag].color, { bold: on }); ty += 14;
    }
    uiText(T('load_cost', card.load), x + 10, y + r.h - 20, card.load >= 20 ? '#ff5a6a' : '#ffa04a', { bold: true });
    uiText(`[${idx + 1}]`, x + r.w - 12, y + r.h - 20, hot ? '#ffffff' : FAINT, { align: 'right' });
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
    this.rain = Array.from({ length: 54 }, (_, k) => ({ x: k * 12 + 2, y: rand(-H, 0), s: rand(45, 120) }));
    Input.flush();
  },
  update(dt, game) {
    this.t += dt;
    for (const d of this.rain) { d.y += d.s * dt; if (d.y > H + 90) d.y = rand(-90, 0); }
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
    pxRect(ctx, 0, 0, W, H, '#020806');
    for (const d of this.rain) for (let k = 0; k < 9; k++) drawText(ctx, '0123456789ABCDEF'[(Math.floor(time * 8) + k * 7 + d.x) % 16], d.x, d.y - k * 9, k === 0 ? '#5aff9a' : k < 4 ? '#14542f' : '#0b2c1a', 1);
    dim(0.4, '#020806');
    uiText(T('breach_title'), W / 2, 10, '#39ff88', { size: 24, bold: true, align: 'center', shadow: '#05240f' });
    uiText(T('breach_help'), W / 2, 42, '#c8ffe0', { align: 'center' });
    const { cx, cy } = this, ny = cy - 118;
    beginGlow(ctx); glow(ctx, cx, ny, '#ffe14d', 30, 0.6); glow(ctx, cx, cy, '#ffe14d', 60, 0.45); glow(ctx, cx, cy, '#39ff88', 170, 0.18); endGlow(ctx);
    frameRect(cx - 7, ny - 7, 15, 15, '#ffe14d'); if (Math.floor(time * 4) % 2) pxRect(ctx, cx - 4, ny - 4, 9, 9, '#ffe14d');
    for (let y = ny + 10; y < cy - 18; y += 5) pxRect(ctx, cx, y, 1, 2, '#ffe14d');
    for (const r of this.rings) {
      const c = r.state === 'ok' ? '#39ff88' : r.state === 'fail' ? '#ff3344' : r.state === 'spin' ? '#29f0ff' : '#1f5a66', d = mix(c, '#000000', 0.5), sx = r.shake ? rand(-3, 3) * r.shake : 0, n = Math.ceil(r.r * 6.5);
      for (let s = 0; s < n; s++) { const a = (s / n) * TAU; if (Math.abs(angleDiff(a, r.a)) < r.g) continue; const co = Math.cos(a), si = Math.sin(a); pxRect(ctx, cx + sx + co * (r.r + 4), cy + si * (r.r + 4), 1, 1, d); pxRect(ctx, cx + sx + co * r.r - 1, cy + si * r.r - 1, 3, 3, c); if (s % 26 < 2) pxRect(ctx, cx + sx + co * (r.r + 7) - 1, cy + si * (r.r + 7) - 1, 2, 2, d); }
      for (const e of [r.a - r.g, r.a + r.g]) pxRect(ctx, cx + sx + Math.cos(e) * r.r - 3, cy + Math.sin(e) * r.r - 3, 6, 6, '#ffffff');
    }
    pxCircle(ctx, cx, cy, 17 + (Math.sin(time * 5) > 0 ? 1 : 0), '#3a2a08'); pxCircle(ctx, cx, cy, 12, '#ffe14d'); pxCircle(ctx, cx, cy, 6, '#ffffff');
    if (!this.done) meter(cx - 100, 316, 200, 4, this.ringT / 4.5, this.ringT < 1.5 ? '#ff3344' : '#39ff88', '#0d3a22');
    else {
      const ok = this.score > 0; dim(0.7, '#020806', 0, 304, W, 56);
      uiText(T('breach_result', this.score), W / 2, 308, ok ? '#39ff88' : '#ff5a6a', { bold: true, align: 'center' });
      if (!ok) uiText(T('breach_fail'), W / 2, 323, '#ffb070', { align: 'center' });
      if (this.doneT > 0.9 && Math.floor(time * 2) % 2 === 0) uiText(T('breach_continue'), W / 2, 340, '#ffffff', { align: 'center' });
    }
    drawPointer();
  },
};
