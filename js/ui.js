'use strict';
// ---------------------------------------------------------------------------
// UI modules: comms, crosshair, Black Market Clinic, ICE Breach, title menu,
// archive (records + data logs), pause build view, backdrops.
// ---------------------------------------------------------------------------

function dim(alpha, color = '#05030c') {
  ctx.globalAlpha = alpha;
  pxRect(ctx, 0, 0, W, H, color);
  ctx.globalAlpha = 1;
}

function frameRect(x, y, w, h, border, fill) {
  if (fill) pxRect(ctx, x, y, w, h, fill);
  pxRect(ctx, x, y, w, 1, border);
  pxRect(ctx, x, y + h - 1, w, 1, border);
  pxRect(ctx, x, y, 1, h, border);
  pxRect(ctx, x + w - 1, y, 1, h, border);
}

// cut-corner cyber panel
function cyberPanel(x, y, w, h, border, fill = '#07040f') {
  pxRect(ctx, x + 3, y, w - 3, h, fill);
  pxRect(ctx, x, y + 3, 3, h - 3, fill);
  pxRect(ctx, x + 3, y, w - 3, 1, border);
  pxRect(ctx, x, y + h - 1, w, 1, border);
  pxRect(ctx, x, y + 3, 1, h - 3, border);
  pxRect(ctx, x + w - 1, y, 1, h, border);
  pxLine(ctx, x, y + 3, x + 3, y, border);
}

function drawPortrait(key, x, y, time, scale = 1) {
  const sp = SPEAKERS[key];
  const s = 16 * scale;
  frameRect(x, y, s, s, sp.color, '#0b0816');
  const spr = SPR[sp.portrait];
  ctx.drawImage(spr.img, x + 2 * scale, y + 2 * scale, spr.w * scale, spr.h * scale);
  const sy = y + 1 + (Math.floor(time * 20) % (s - 2));
  ctx.globalAlpha = 0.35;
  pxRect(ctx, x + 1, sy, s - 2, 1, sp.color);
  ctx.globalAlpha = 1;
}

const POINTER = ['k.....', 'kk....', 'kwk...', 'kwwk..', 'kwwwk.', 'kwwwwk', 'kwwkkk', 'kkk...'];
function drawPointer() {
  const m = Input.mouse;
  if (!m.inside) return;
  const x = Math.round(m.x), y = Math.round(m.y);
  POINTER.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) {
      if (row[i] !== '.') pxRect(ctx, x + i, y + j, 1, 1, row[i] === 'k' ? '#05030c' : '#ffffff');
    }
  });
}

// ---------------------------------------------------------------------------
// Comms: radio messages with portrait + typewriter text (inside the arena)
// ---------------------------------------------------------------------------
const Comms = {
  queue: [],
  cur: null,
  clear() { this.queue = []; this.cur = null; this.gap = 0; },
  say(key) { const lines = DIALOG[key]; if (lines) this.queue.push(...lines); },
  gap: 0,
  update(dt) {
    if (this.gap > 0) { this.gap -= dt; return; }
    if (!this.cur && this.queue.length) this.cur = { line: this.queue.shift(), shown: 0, hold: 0 };
    const c = this.cur;
    if (!c) return;
    const len = L(c.line).length;
    if (c.shown < len) {
      const before = Math.floor(c.shown);
      c.shown = Math.min(len, c.shown + dt * 28);
      if (Math.floor(c.shown) !== before && before % 3 === 0) Sound.sfx('type');
    } else {
      // stays on screen long enough to read while dodging bullets
      c.hold += dt;
      if (c.hold > 3.2 + len * 0.065) { this.cur = null; this.gap = 0.6; }
    }
  },
  draw(time) {
    const c = this.cur;
    if (!c) return;
    const sp = SPEAKERS[c.line.who];
    const x = ARENA.x0 + 4, y = ARENA.y1 - 40, w = 236, h = 36;
    ctx.globalAlpha = 0.84;
    pxRect(ctx, x, y, w, h, '#05030c');
    ctx.globalAlpha = 1;
    pxRect(ctx, x, y, w, 1, sp.color);
    pxRect(ctx, x, y, 1, h, sp.color);
    pxRect(ctx, x + w - 30, y + h - 1, 30, 1, sp.color);
    drawPortrait(c.line.who, x + 3, y + 4, time);
    uiText(L(sp.name), x + 23, y + 3, sp.color, { size: 6, bold: true });
    drawText(ctx, Math.floor(time * 2) % 2 ? 'RX' : '', x + w - 10, y + 3, sp.color);
    const text = L(c.line).slice(0, Math.floor(c.shown));
    uiParagraph(text, x + 23, y + 11, w - 28, '#e8e6ff', { size: 6, lineHeight: 7.5, maxLines: 3 });
  },
};

// ---------------------------------------------------------------------------
// Hacking crosshair (locks on over enemies, jitters with high system load)
// ---------------------------------------------------------------------------
function drawCrosshair(game, time) {
  const m = Input.mouse;
  if (!m.inside || !Input.usingMouse()) return;
  const load = game.run.load;
  const j = load > 60 ? (load - 60) / 20 : 0;
  const x = Math.round(m.x + (j ? rand(-j, j) : 0));
  const y = Math.round(m.y + (j ? rand(-j, j) : 0));
  const target = game.enemyAt(m.x, m.y);
  const s = target ? 3 + (Math.floor(time * 10) % 2) : 5;
  const col = target ? '#ff2a8a' : game.overloadT > 0 ? '#ff3344' : '#29f0ff';
  for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x + dx * s, cy = y + dy * s;
    pxRect(ctx, dx < 0 ? cx : cx - 1, cy, 2, 1, col);
    pxRect(ctx, cx, dy < 0 ? cy : cy - 1, 1, 2, col);
  }
  pxRect(ctx, x, y, 1, 1, '#ffffff');
  if (target) {
    const w = 16;
    pxRect(ctx, x - w / 2, y + 7, w, 2, '#05030c');
    pxRect(ctx, x - w / 2, y + 7, Math.max(1, Math.round(w * Math.max(0, target.hp) / target.maxHp)), 2, '#ff2a8a');
    const label = target.affix ? T(`affix_${target.affix}`) : target.elite ? 'ELITE' : 'LOCK';
    if (target.affix) uiText(label, x + 8, y - 10, AFFIX_COLOR[target.affix], { size: 6, bold: true, shadow: '#000' });
    else drawText(ctx, label, x + 8, y - 8, '#ff2a8a');
  }
}

// ---------------------------------------------------------------------------
// BLACK MARKET CLINIC — choose implants / prototypes
// ---------------------------------------------------------------------------
const Clinic = {
  open(game, mode, next) {
    this.mode = mode;
    this.next = next;
    this.rerolls = 0;
    this.msg = null;
    this.msgT = 0;
    this.hover = -1;
    this.t = 0;
    this.line = pick(DOC_LINES);
    this.cards = mode === 'legend'
      ? rollLegendCards(game.run.implants, game.breachScore)
      : rollImplantCards(game.run.implants, 3);
  },
  rerollCost() { return 12 + this.rerolls * 12; },
  repairCost(game) { return 30 + (game.run.repairs || 0) * 15; },
  cardRect(i) {
    const n = this.cards.length, w = 108, gap = 10;
    const x0 = Math.round((W - (n * w + (n - 1) * gap)) / 2);
    return { x: x0 + i * (w + gap), y: 46, w, h: 112 };
  },
  buttons(game) {
    const legend = this.mode === 'legend';
    const rc = this.repairCost(game);
    return [
      { id: 'reroll', x: 20, y: 172, w: 110, h: 14, label: T('reroll', `◆${this.rerollCost()}`), on: !legend && game.run.shards >= this.rerollCost() },
      { id: 'repair', x: 137, y: 172, w: 110, h: 14, label: T('repair', `◆${rc}`), on: game.run.shards >= rc && game.player.hp < game.player.maxHp() },
      { id: 'detox', x: 254, y: 172, w: 110, h: 14, label: T(legend ? 'detox_legend' : 'detox'), on: true },
    ];
  },
  flash(msg) { this.msg = msg; this.msgT = 1.6; Sound.sfx('deny'); },
  update(dt, game) {
    this.t += dt;
    this.msgT -= dt;
    let hov = -1;
    this.cards.forEach((_, i) => { const r = this.cardRect(i); if (mouseIn(r.x, r.y, r.w, r.h)) hov = i; });
    if (hov !== this.hover && hov >= 0) Sound.sfx('hover');
    this.hover = hov;
    if (this.t < 0.45) return;
    const keyPick = ['Digit1', 'Digit2', 'Digit3'].findIndex((k) => Input.wasPressed(k));
    if (keyPick >= 0 && keyPick < this.cards.length) return this.choose(keyPick, game);
    if (Input.clicked() && hov >= 0) return this.choose(hov, game);
    const btns = this.buttons(game);
    const clickedBtn = Input.clicked() ? btns.find((b) => mouseIn(b.x, b.y, b.w, b.h)) : null;
    const act = clickedBtn ? clickedBtn.id
      : Input.wasPressed('KeyR') ? 'reroll' : Input.wasPressed('KeyH') ? 'repair' : Input.wasPressed('KeyD') ? 'detox' : null;
    if (act) this.action(act, game);
  },
  action(id, game) {
    const run = game.run;
    if (id === 'reroll') {
      if (this.mode === 'legend') return;
      const cost = this.rerollCost();
      if (run.shards < cost) return this.flash(T('no_shards'));
      run.shards -= cost;
      this.rerolls++;
      this.cards = rollImplantCards(run.implants, 3);
      Sound.sfx('glitch');
      game.glitchT = 0.15;
    } else if (id === 'repair') {
      const cost = this.repairCost(game);
      if (game.player.hp >= game.player.maxHp()) return this.flash(T('hp_full'));
      if (run.shards < cost) return this.flash(T('no_shards'));
      run.shards -= cost;
      run.repairs = (run.repairs || 0) + 1;
      game.player.hp++;
      Sound.sfx('heal');
    } else if (id === 'detox') {
      run.load = Math.max(0, run.load - (this.mode === 'legend' ? 10 : 25));
      Sound.sfx('heal');
      game.closeClinic();
    }
  },
  choose(i, game) {
    game.installCard(this.cards[i]);
    game.closeClinic();
  },
  draw(game, time) {
    game.drawWorld();
    dim(0.88);
    const legend = this.mode === 'legend';
    const accent = legend ? '#ffe14d' : '#ff2a8a';
    for (const x of [6, W - 8]) {
      pxRect(ctx, x, 24, 2, 140, Math.random() < 0.04 ? '#2a1f3a' : accent);
      ctx.globalAlpha = 0.15;
      pxRect(ctx, x - 2, 24, 6, 140, accent);
      ctx.globalAlpha = 1;
    }
    if (Math.random() > 0.03) uiText(T(legend ? 'legend_title' : 'clinic_title'), W / 2, 4, accent, { size: 12, bold: true, align: 'center', shadow: '#3a0f2a' });
    const who = legend ? 'moth' : 'doc';
    drawPortrait(who, 20, 22, time);
    uiText(L(SPEAKERS[who].name), 40, 21, SPEAKERS[who].color, { size: 6, bold: true });
    const line = !this.cards.length ? T('no_cards') : legend ? T('legend_pick') : `${L(this.line)}  ${T('clinic_pick')}`;
    uiParagraph(line, 40, 29, 324, '#d8d4f0', { size: 6, lineHeight: 7, maxLines: 2 });

    this.cards.forEach((card, i) => this.drawCard(game, card, this.cardRect(i), i === this.hover, i, time));

    for (const b of this.buttons(game)) {
      const hov = mouseIn(b.x, b.y, b.w, b.h);
      cyberPanel(b.x, b.y, b.w, b.h, b.on ? (hov ? '#ffffff' : '#29f0ff') : '#2a2f4a', hov ? '#14203a' : '#0b0816');
      uiText(b.label, b.x + b.w / 2, b.y + 4, b.on ? '#e8e6ff' : '#4a4e6a', { size: 6, align: 'center' });
    }

    const p = game.player, run = game.run;
    drawText(ctx, 'HP', 20, 198, '#9aa6c8');
    for (let i = 0; i < p.maxHp(); i++) pxRect(ctx, 30 + i * 5, 198, 4, 5, i < p.hp ? '#ff2a8a' : '#2a1f3a');
    drawLoadBar(86, 198, run.load, time, 70);
    drawText(ctx, `THREAT x${game.threat.toFixed(2)}`, 230, 198, '#ff8a1f');
    drawText(ctx, `* ${run.shards}`, 364, 198, '#29f0ff', 1, 'right');
    if (this.msgT > 0 && this.msg) uiText(this.msg, W / 2, 188, '#ff3344', { size: 6, align: 'center', shadow: '#000' });
    drawPointer();
  },
  drawCard(game, card, r, hovered, idx, time) {
    const def = card.def;
    const rar = RARITY[def.rarity];
    const y = r.y - (hovered ? 2 : 0);
    const flick = Math.floor(time * 12) % 2;
    const border = card.unstable ? (flick ? '#ff2a8a' : '#29f0ff') : rar.color;
    const ox = card.unstable && Math.random() < 0.08 ? randInt(-1, 1) : 0;
    if (hovered) {
      beginGlow(ctx);
      glow(ctx, r.x + r.w / 2, y + r.h / 2, border, 60, 0.12);
      endGlow(ctx);
    }
    cyberPanel(r.x + ox, y, r.w, r.h, hovered ? '#ffffff' : border, '#0b0816');
    pxRect(ctx, r.x + 1 + ox, y + 1, r.w - 2, 12, '#16102a');
    pxRect(ctx, r.x + 1 + ox, y + 13, r.w - 2, 1, border);
    drawSprite(ctx, SPR[SLOTS[def.slot].icon], r.x + 9 + ox, y + 7);
    uiText(L(SLOTS[def.slot].name), r.x + 15 + ox, y + 3.5, '#8a86a8', { size: 6 });
    const cur = game.run.implants[def.id] || 0;
    drawText(ctx, cur ? `LV${cur}>${cur + card.stacks}` : T('new_tag'), r.x + r.w - 4 + ox, y + 5, rar.color, 1, 'right');
    uiParagraph(L(def.name), r.x + 6 + ox, y + 17, r.w - 12, '#ffffff', { size: 6, bold: true, lineHeight: 8, maxLines: 2 });
    uiParagraph(L(def.desc), r.x + 6 + ox, y + 35, r.w - 12, '#b9b4d6', { size: 6, lineHeight: 8, maxLines: 5 });
    let ty = y + 80;
    for (const tag of def.tags) {
      const now = tagCount(game.run.implants, tag);
      const after = now + card.stacks;
      const unlock = now < SYNERGY_NEED && after >= SYNERGY_NEED;
      const label = `${L(TAGS[tag].name)} ${Math.min(after, SYNERGY_NEED)}/${SYNERGY_NEED}${unlock ? ' ★' : ''}`;
      uiText(label, r.x + 6 + ox, ty, unlock && flick ? '#ffffff' : TAGS[tag].color, { size: 6, bold: unlock });
      ty += 8;
    }
    uiText(T('load_cost', card.load), r.x + 6 + ox, y + 100, card.load >= 20 ? '#ff3344' : '#ff8a1f', { size: 6 });
    if (card.unstable) uiText(T('unstable'), r.x + r.w - 6 + ox, y + 100, flick ? '#ff2a8a' : '#29f0ff', { size: 6, bold: true, align: 'right' });
    drawText(ctx, `[${idx + 1}]`, r.x + r.w / 2, r.y + r.h + 3, hovered ? '#ffffff' : '#5a6488', 1, 'center');
  },
};

function drawLoadBar(x, y, load, time, w = 40) {
  const col = loadColor(load);
  drawText(ctx, 'LOAD', x, y, '#9aa6c8');
  pxRect(ctx, x + 18, y + 1, w, 3, '#1c1233');
  const blink = load >= 80 && Math.floor(time * 6) % 2;
  if (!blink) pxRect(ctx, x + 18, y + 1, Math.round(w * clamp(load / 100, 0, 1)), 3, col);
  drawText(ctx, `${Math.round(load)}%`, x + 21 + w, y, col);
}

function loadColor(load) {
  return load >= 100 ? '#ff2a8a' : load >= 80 ? '#ff3344' : load >= 50 ? '#ffe14d' : '#39ff88';
}

// ---------------------------------------------------------------------------
// ICE BREACH — rotating firewall rings, lock each gap onto the uplink node
// ---------------------------------------------------------------------------
const Breach = {
  cx: W / 2, cy: 114,
  open() {
    this.rings = [
      { r: 64, a: rand(0, TAU), w: 1.8, g: 0.4, state: 'spin', shake: 0 },
      { r: 48, a: rand(0, TAU), w: -2.6, g: 0.31, state: 'wait', shake: 0 },
      { r: 32, a: rand(0, TAU), w: 3.4, g: 0.24, state: 'wait', shake: 0 },
    ];
    this.i = 0;
    this.ringT = 4.5;
    this.done = false;
    this.score = 0;
    this.t = 0;
    this.doneT = 0;
    this.rain = Array.from({ length: 48 }, (_, k) => ({ x: k * 8 + 2, y: rand(-200, 0), s: rand(25, 70) }));
  },
  update(dt, game) {
    this.t += dt;
    for (const d of this.rain) { d.y += d.s * dt; if (d.y > H + 40) d.y = rand(-60, 0); }
    for (const r of this.rings) {
      if (r.state === 'spin' || r.state === 'wait') r.a += r.w * dt;
      r.shake = Math.max(0, r.shake - dt * 4);
    }
    if (!this.done) {
      this.ringT -= dt;
      const press = this.t > 0.5 && (Input.clicked() || Input.wasPressed('Space', 'Enter'));
      if (press || this.ringT <= 0) this.lock(!press);
    } else {
      this.doneT += dt;
      if (this.doneT > 0.9 && Input.confirm()) game.finishBreach(this.score);
    }
  },
  lock(forced) {
    const ring = this.rings[this.i];
    const ok = !forced && Math.abs(angleDiff(ring.a, -Math.PI / 2)) < ring.g;
    if (ok) { ring.state = 'ok'; ring.a = -Math.PI / 2; this.score++; Sound.sfx('breachOk'); }
    else { ring.state = 'fail'; ring.shake = 1; Sound.sfx('breachFail'); }
    this.i++;
    this.ringT = 4.5;
    if (this.i >= this.rings.length) { this.done = true; Sound.music(null); }
    else this.rings[this.i].state = 'spin';
  },
  draw(game, time) {
    pxRect(ctx, 0, 0, W, H, '#020806');
    for (const d of this.rain) {
      for (let k = 0; k < 6; k++) {
        const ch = '0123456789ABCDEF'[(Math.floor(time * 8) + k * 7 + d.x) % 16];
        drawText(ctx, ch, d.x, d.y - k * 6, k === 0 ? '#5aff9a' : '#0d3a22');
      }
    }
    dim(0.35, '#020806');
    uiText(T('breach_title'), W / 2, 4, '#39ff88', { size: 12, bold: true, align: 'center', shadow: '#05240f' });
    uiText(T('breach_help'), W / 2, 20, '#9affc8', { size: 6, align: 'center' });
    const { cx, cy } = this;
    const nodeY = cy - 76;
    beginGlow(ctx);
    glow(ctx, cx, nodeY, '#ffe14d', 14, 0.5);
    glow(ctx, cx, cy, '#ffe14d', 26, 0.35);
    endGlow(ctx);
    if (Math.floor(time * 4) % 2) pxRect(ctx, cx - 2, nodeY - 2, 5, 5, '#ffe14d');
    frameRect(cx - 4, nodeY - 4, 9, 9, '#ffe14d');
    for (let y = nodeY + 6; y < cy - 10; y += 3) pxRect(ctx, cx, y, 1, 1, '#ffe14d');
    for (const ring of this.rings) {
      const col = ring.state === 'ok' ? '#39ff88' : ring.state === 'fail' ? '#ff3344' : ring.state === 'spin' ? '#29f0ff' : '#1f5a66';
      const sx = ring.shake ? rand(-2, 2) * ring.shake : 0;
      const steps = Math.ceil(ring.r * 6);
      for (let s = 0; s < steps; s++) {
        const ang = (s / steps) * TAU;
        if (Math.abs(angleDiff(ang, ring.a)) < ring.g) continue;
        const c = Math.cos(ang), sn = Math.sin(ang);
        for (let t = -1; t <= 1; t++) pxRect(ctx, cx + sx + c * (ring.r + t), cy + sn * (ring.r + t), 1, 1, col);
      }
      for (const e of [ring.a - ring.g, ring.a + ring.g]) pxRect(ctx, cx + sx + Math.cos(e) * ring.r - 1, cy + Math.sin(e) * ring.r - 1, 3, 3, '#ffffff');
    }
    pxCircle(ctx, cx, cy, 10 + (Math.sin(time * 5) > 0 ? 1 : 0), '#3a2a08');
    pxCircle(ctx, cx, cy, 7, '#ffe14d');
    pxCircle(ctx, cx, cy, 3, '#ffffff');
    if (!this.done) {
      const w = 120;
      pxRect(ctx, cx - w / 2, 192, w, 2, '#0d3a22');
      pxRect(ctx, cx - w / 2, 192, Math.round(w * clamp(this.ringT / 4.5, 0, 1)), 2, this.ringT < 1.5 ? '#ff3344' : '#39ff88');
    } else {
      const ok = this.score > 0;
      uiText(T('breach_result', this.score), W / 2, 188, ok ? '#39ff88' : '#ff3344', { size: 6, bold: true, align: 'center' });
      if (!ok) uiText(T('breach_fail'), W / 2, 198, '#ff8a1f', { size: 6, align: 'center' });
      if (this.doneT > 0.9 && Math.floor(time * 2) % 2 === 0) uiText(T('breach_continue'), W / 2, 206, '#ffffff', { size: 6, align: 'center' });
    }
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Backdrops (title city skyline / dawn utopia)
// ---------------------------------------------------------------------------
let titleBackdrop = null;
let dawnBackdrop = null;
const HORIZON = 124;

function buildCity(g, rng, horizon, pure, tall = 60) {
  let x = 0;
  while (x < W) {
    const bw = 8 + Math.floor(rng() * 20);
    const bh = 12 + Math.floor(rng() * (Math.abs(x + bw / 2 - W / 2) < 60 ? 22 : tall));
    g.fillStyle = pure ? '#3a3050' : '#07040f';
    g.fillRect(x, horizon - bh, bw, bh);
    for (let wy = horizon - bh + 3; wy < horizon - 2; wy += 4) {
      for (let wx = x + 2; wx < x + bw - 2; wx += 3) {
        if (rng() < 0.22) {
          g.fillStyle = pure ? '#ffe9a8' : rng() < 0.5 ? '#ff2a8a' : '#29f0ff';
          g.fillRect(wx, wy, 1, 1);
        }
      }
    }
    if (pure) {
      for (let k = 0; k < bw; k++) if (rng() < 0.6) { g.fillStyle = rng() < 0.5 ? '#3fae5a' : '#7ee08a'; g.fillRect(x + k, horizon - bh - 1 - Math.floor(rng() * 2), 1, 2); }
    } else if (rng() < 0.3) {
      g.fillStyle = '#ff3344';
      g.fillRect(x + Math.floor(bw / 2), horizon - bh - 2, 1, 2);
    }
    x += bw + Math.floor(rng() * 3);
  }
}

function buildTitleBackdrop() {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rng = mulberry32(1337);
  const sky = ['#05030c', '#0a0418', '#120624', '#1c0830', '#2a0a3a', '#3a0f40'];
  for (let y = 0; y < HORIZON; y++) {
    g.fillStyle = sky[Math.min(sky.length - 1, Math.floor((y / HORIZON) * sky.length))];
    g.fillRect(0, y, W, 1);
  }
  for (let i = 0; i < 90; i++) {
    g.fillStyle = rng() < 0.3 ? '#9aa6c8' : '#3a3a66';
    g.fillRect(Math.floor(rng() * W), Math.floor(rng() * 80), 1, 1);
  }
  const sunCols = ['#ffe14d', '#ffb43a', '#ff8a1f', '#ff5a5a', '#ff2a8a', '#c21a7a'];
  const cx = W / 2, cy = 98, r = 40;
  for (let dy = -r; dy <= 0; dy++) {
    const y = cy + dy;
    const rel = (dy + r) / r;
    if (rel > 0.45 && (y % 5) < Math.floor((rel - 0.45) * 7)) continue;
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillStyle = sunCols[Math.min(sunCols.length - 1, Math.floor(rel * sunCols.length))];
    g.fillRect(cx - half, y, half * 2 + 1, 1);
  }
  // smog bands across the sun
  g.globalAlpha = 0.35;
  for (let i = 0; i < 5; i++) { g.fillStyle = '#4a3a5a'; g.fillRect(0, 70 + i * 9 + Math.floor(rng() * 3), W, 2); }
  g.globalAlpha = 1;
  buildCity(g, rng, HORIZON, false);
  // Nexus tower in the middle-right
  g.fillStyle = '#05030c';
  g.fillRect(290, 30, 20, HORIZON - 30);
  g.fillRect(296, 18, 8, 12);
  g.fillStyle = '#ff3344';
  g.fillRect(299, 14, 2, 4);
  g.fillStyle = '#ff2a8a';
  g.fillRect(0, HORIZON, W, 1);
  return c;
}

function buildDawnBackdrop() {
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const rng = mulberry32(2089);
  const horizon = 132;
  const sky = ['#2a4a8a', '#4a6aa8', '#7a8ac0', '#c8a0b8', '#f0b890', '#ffd8a0'];
  for (let y = 0; y < horizon; y++) {
    g.fillStyle = sky[Math.min(sky.length - 1, Math.floor((y / horizon) * sky.length))];
    g.fillRect(0, y, W, 1);
  }
  const cx = W / 2, cy = horizon, r = 36;
  for (let dy = -r; dy <= 0; dy++) {
    const half = Math.floor(Math.sqrt(r * r - dy * dy));
    g.fillStyle = dy > -10 ? '#fff4c8' : '#ffe9a8';
    g.fillRect(cx - half, cy + dy, half * 2 + 1, 1);
  }
  for (let i = 0; i < 8; i++) {
    const bx = 40 + rng() * 300, by = 20 + rng() * 50;
    g.fillStyle = '#3a3050';
    g.fillRect(bx - 1, by, 1, 1); g.fillRect(bx + 1, by, 1, 1); g.fillRect(bx, by + 1, 1, 1);
  }
  buildCity(g, rng, horizon, true);
  g.fillStyle = '#3a3050';
  g.fillRect(290, 40, 20, horizon - 40);
  for (let k = 0; k < 20; k++) { g.fillStyle = rng() < 0.5 ? '#3fae5a' : '#7ee08a'; g.fillRect(290 + Math.floor(rng() * 20), 38 + Math.floor(rng() * 3), 1, 2); }
  for (let y = horizon; y < H; y++) {
    const t = (y - horizon) / (H - horizon);
    g.fillStyle = t < 0.3 ? '#c89a8a' : t < 0.6 ? '#8a7aa0' : '#4a5a8a';
    g.fillRect(0, y, W, 1);
  }
  for (let i = 0; i < 50; i++) {
    g.fillStyle = '#fff4c8';
    g.fillRect(cx - 24 + rng() * 48, horizon + 2 + rng() * 70, 2 + rng() * 6, 1);
  }
  return c;
}

function drawSynthGrid(time) {
  pxRect(ctx, 0, HORIZON + 1, W, H - HORIZON, '#0a0214');
  const speed = (time * 0.6) % 1;
  for (let i = 0; i < 14; i++) {
    const y = HORIZON + Math.round(84 / (i + 1 - speed)) - 4;
    if (y > HORIZON && y < H) pxRect(ctx, 0, y, W, 1, i < 3 ? '#3a0f4a' : '#ff2a8a');
  }
  for (let i = -12; i <= 12; i++) pxLine(ctx, W / 2 + i * 6, HORIZON + 1, W / 2 + i * 52, H, '#7a1a6a');
}

const TITLE_CARS = Array.from({ length: 9 }, (_, i) => ({ y: 30 + (i * 37) % 80, s: 18 + (i * 13) % 40, dir: i % 2 ? 1 : -1, off: i * 71, col: i % 3 ? '#ff2a8a' : '#29f0ff' }));
const TITLE_RAIN = Array.from({ length: 70 }, (_, i) => ({ x: (i * 53) % W, y: (i * 31) % H, s: 120 + (i * 17) % 80 }));

function drawTitleBackdrop(time, opts = {}) {
  if (!titleBackdrop) titleBackdrop = buildTitleBackdrop();
  ctx.drawImage(titleBackdrop, 0, 0);
  // Nexus billboard hologram
  const on = Math.floor(time * 3) % 7 !== 0;
  if (on) {
    ctx.globalAlpha = 0.85;
    pxRect(ctx, 250, 52, 36, 18, '#1a0620');
    frameRect(250, 52, 36, 18, '#ff2a8a');
    drawText(ctx, Math.floor(time / 3) % 2 ? 'NEXUS' : 'BREATHE', 268, 55, '#ff8fc8', 1, 'center');
    drawText(ctx, Math.floor(time / 3) % 2 ? 'CARES' : 'EASY', 268, 62, '#29f0ff', 1, 'center');
    ctx.globalAlpha = 1;
  }
  // hover traffic
  for (const c of TITLE_CARS) {
    const span = W + 40;
    let x = ((c.off + time * c.s) % span);
    if (c.dir < 0) x = span - x;
    x -= 20;
    pxRect(ctx, x - 2, c.y, 5, 2, '#0b0b1a');
    pxRect(ctx, x + (c.dir > 0 ? 2 : -2), c.y, 1, 1, '#ffffff');
    ctx.globalAlpha = 0.4;
    pxRect(ctx, x - (c.dir > 0 ? 10 : -4), c.y + 1, 8, 1, c.col);
    ctx.globalAlpha = 1;
  }
  if (opts.grid !== false) drawSynthGrid(time);
  // rain
  ctx.globalAlpha = 0.3;
  for (const r of TITLE_RAIN) {
    const y = (r.y + time * r.s) % H;
    const x = (r.x - time * r.s * 0.25 + W * 4) % W;
    pxLine(ctx, x, y, x + 1, y - 4, '#6a7ab8');
  }
  ctx.globalAlpha = 1;
}

function drawDawnScene(time) {
  if (!dawnBackdrop) dawnBackdrop = buildDawnBackdrop();
  ctx.drawImage(dawnBackdrop, 0, 0);
  for (let i = 0; i < 26; i++) {
    const x = (i * 37 + time * 6) % W, y = 140 - ((i * 23 + time * 10) % 130);
    pxRect(ctx, x, y, 1, 1, i % 2 ? '#fff4c8' : '#a8ffd0');
  }
}

// ---------------------------------------------------------------------------
// Title menu
// ---------------------------------------------------------------------------
const TitleMenu = {
  index: 0,
  items() { return ['menu_start', 'menu_lang', 'menu_full', 'menu_archive']; },
  rect(i) { return { x: W / 2 - 70, y: 124 + i * 14, w: 140, h: 12 }; },
  update(game) {
    const items = this.items();
    if (Input.wasPressed('KeyW', 'ArrowUp')) { this.index = (this.index + items.length - 1) % items.length; Sound.sfx('hover'); }
    if (Input.wasPressed('KeyS', 'ArrowDown')) { this.index = (this.index + 1) % items.length; Sound.sfx('hover'); }
    if (Input.mouse.moved) {
      items.forEach((_, i) => { const r = this.rect(i); if (mouseIn(r.x, r.y, r.w, r.h) && this.index !== i) { this.index = i; Sound.sfx('hover'); } });
    }
    const clickHit = Input.clicked() && items.some((_, i) => { const r = this.rect(i); return mouseIn(r.x, r.y, r.w, r.h); });
    if (Input.wasPressed('Enter', 'NumpadEnter', 'Space') || clickHit) game.menuSelect(items[this.index]);
    if (Input.wasPressed('KeyL')) game.menuSelect('menu_lang');
  },
  draw(game, time) {
    drawTitleBackdrop(time);
    // logo with chromatic layers
    const glitch = Math.random() < 0.05 ? randInt(-3, 3) : 0;
    beginGlow(ctx);
    glow(ctx, W / 2, 30, '#ff2a8a', 90, 0.12);
    endGlow(ctx);
    drawText(ctx, 'NEON BREACH', W / 2 + 2 + glitch, 22, '#ff2a8a', 4, 'center');
    drawText(ctx, 'NEON BREACH', W / 2 - 1, 21, '#1d6bff', 4, 'center');
    drawText(ctx, 'NEON BREACH', W / 2, 20, '#a8fbff', 4, 'center');
    if (Math.random() < 0.1) {
      const sy = 20 + randInt(0, 18);
      ctx.globalAlpha = 0.6;
      pxRect(ctx, W / 2 - 90, sy, 180, 1, '#05030c');
      ctx.globalAlpha = 1;
    }
    drawText(ctx, '- DAWN PROTOCOL -', W / 2, 46, '#ffe14d', 1, 'center');
    uiText(T('title_sub'), W / 2, 55, '#e8e6ff', { size: 6, align: 'center', shadow: '#05030c' });

    this.items().forEach((key, i) => {
      const r = this.rect(i);
      const sel = i === this.index;
      ctx.globalAlpha = sel ? 0.92 : 0.72;
      pxRect(ctx, r.x, r.y, r.w, r.h, sel ? '#2a0a3a' : '#05030c');
      ctx.globalAlpha = 1;
      if (sel) {
        frameRect(r.x, r.y, r.w, r.h, Math.floor(time * 4) % 2 ? '#ff2a8a' : '#29f0ff');
        drawText(ctx, '>', r.x + 6, r.y + 4, '#ff2a8a');
        drawText(ctx, '<', r.x + r.w - 9, r.y + 4, '#ff2a8a');
      }
      uiText(T(key), W / 2, r.y + 3, sel ? '#ffffff' : '#9aa6c8', { size: 6, bold: sel, align: 'center' });
    });
    ctx.globalAlpha = 0.85;
    pxRect(ctx, 0, 186, W, 30, '#05030c');
    ctx.globalAlpha = 1;
    pxRect(ctx, 0, 186, W, 1, '#2a1f4a');
    uiParagraph(T('controls'), W / 2, 191, 360, '#8a86a8', { size: 6, align: 'center', lineHeight: 9, maxLines: 2 });
    if (Save.data.best > 0) drawText(ctx, `BEST ${Save.data.best}`, W - 6, 6, '#ffe14d', 1, 'right');
    drawText(ctx, 'V3.0', 6, 6, '#3a3a66');
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Archive: records + readable data logs
// ---------------------------------------------------------------------------
const Archive = {
  sel: 0,
  top: 0,
  rows: 10,
  reading: null,
  rowRect(i) { return { x: 200, y: 36 + (i - this.top) * 15, w: 162, h: 13 }; },
  visible(i) { return i >= this.top && i < this.top + this.rows; },
  update(game) {
    if (this.reading) {
      if (game.stateT > 0.2 && (Input.confirm() || Input.wasPressed('Escape'))) { this.reading = null; Sound.sfx('select'); }
      return;
    }
    if (Input.wasPressed('KeyW', 'ArrowUp')) { this.sel = (this.sel + LOGS.length - 1) % LOGS.length; Sound.sfx('hover'); }
    if (Input.wasPressed('KeyS', 'ArrowDown')) { this.sel = (this.sel + 1) % LOGS.length; Sound.sfx('hover'); }
    if (this.sel < this.top) this.top = this.sel;
    if (this.sel >= this.top + this.rows) this.top = this.sel - this.rows + 1;
    let clickedRow = -1;
    LOGS.forEach((_, i) => {
      if (!this.visible(i)) return;
      const r = this.rowRect(i);
      if (mouseIn(r.x, r.y, r.w, r.h)) { if (Input.mouse.moved && this.sel !== i) { this.sel = i; Sound.sfx('hover'); } if (Input.clicked()) clickedRow = i; }
    });
    if (game.stateT > 0.2 && Input.wasPressed('Escape')) { Sound.sfx('select'); game.setState('title'); return; }
    if (Input.wasPressed('Enter', 'NumpadEnter') || clickedRow >= 0) {
      const log = LOGS[this.sel];
      if (Save.data.logs.includes(log.id)) { this.reading = log; game.stateT = 0; Sound.sfx('select'); }
      else Sound.sfx('deny');
    } else if (Input.clicked() && clickedRow < 0) { Sound.sfx('select'); game.setState('title'); }
  },
  draw(time) {
    drawTitleBackdrop(time);
    dim(0.86);
    const d = Save.data;
    uiText(T('archive_title'), W / 2, 4, '#29f0ff', { size: 12, bold: true, align: 'center', shadow: '#0b2a3a' });
    cyberPanel(12, 24, 180, 168, '#2a1f4a', '#07040f');
    let y = 30;
    const row = (label, value, color = '#ffffff') => {
      uiText(label, 20, y, '#9aa6c8', { size: 6 });
      uiText(value, 184, y, color, { size: 6, align: 'right', bold: true });
      y += 11;
    };
    row(T('best'), String(d.best), '#ffe14d');
    row(T('furthest'), d.furthest ? `SECTOR 0${d.furthest}` : '-');
    row(T('implants_found'), `${d.implants.length} / ${IMPLANTS.length}`, '#39ff88');
    row(T('stat_mem'), `${(d.memories || []).length} / ${ECHOES.length}`, '#ffe9a8');
    row(T('stat_freed'), String(d.freed || 0), '#ffe9a8');
    y += 3;
    uiText(T('endings'), 20, y, '#ff2a8a', { size: 6, bold: true }); y += 10;
    for (const e of ['human', 'machine']) {
      const known = d.endings.includes(e);
      uiText(known ? T(`ending_${e}`) : T('unknown'), 26, y, known ? '#ffe9a8' : '#4a4e6a', { size: 6 });
      y += 9;
    }
    y += 3;
    uiText(T('synergies'), 20, y, '#ff2a8a', { size: 6, bold: true }); y += 10;
    for (const s of SYNERGIES) {
      const known = d.synergies.includes(s.id);
      uiText(known ? L(s.name) : T('unknown'), 26, y, known ? TAGS[s.tag].color : '#4a4e6a', { size: 6 });
      y += 9;
    }

    cyberPanel(196, 24, 176, 168, '#2a1f4a', '#07040f');
    uiText(`${T('logs')}  ${d.logs.length}/${LOGS.length}`, 204, 27, '#ff2a8a', { size: 6, bold: true });
    // scroll bar
    const barH = Math.round(150 * this.rows / LOGS.length);
    pxRect(ctx, 366, 36, 2, 150, '#140c22');
    pxRect(ctx, 366, 36 + Math.round(150 * this.top / LOGS.length), 2, barH, '#29f0ff');
    LOGS.forEach((log, i) => {
      if (!this.visible(i)) return;
      const r = this.rowRect(i);
      const known = d.logs.includes(log.id);
      const sel = i === this.sel;
      if (sel) frameRect(r.x, r.y, r.w, r.h, '#29f0ff', '#101a2a');
      drawText(ctx, String(i + 1).padStart(2, '0'), r.x + 4, r.y + 4, known ? '#29f0ff' : '#3a3a66');
      uiText(known ? L(log.title) : T('log_locked'), r.x + 16, r.y + 3, known ? (sel ? '#ffffff' : '#b9b4d6') : '#4a4e6a', { size: 6 });
    });
    uiText(T('log_hint'), W / 2, 200, '#5a6488', { size: 6, align: 'center' });

    if (this.reading) {
      dim(0.8);
      cyberPanel(40, 34, 304, 148, '#29f0ff', '#05080f');
      uiText(L(this.reading.title), 52, 42, '#29f0ff', { size: 6, bold: true });
      pxRect(ctx, 52, 52, 280, 1, '#1d6bff');
      uiParagraph(L(this.reading.body), 52, 60, 280, '#e8e6ff', { size: 6, lineHeight: 10 });
      uiText(T('log_back'), W / 2, 170, '#5a6488', { size: 6, align: 'center' });
    }
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Pause: installed cyberware + diagnostics
// ---------------------------------------------------------------------------
function drawPauseBuild(game, time) {
  dim(0.86);
  uiText(T('paused'), W / 2, 4, '#29f0ff', { size: 12, bold: true, align: 'center', shadow: '#ff2a8a' });
  const run = game.run, st = game.stats;
  cyberPanel(12, 22, 224, 150, '#2a1f4a');
  uiText(T('build'), 20, 26, '#ff2a8a', { size: 6, bold: true });
  const ids = Object.keys(run.implants);
  if (!ids.length) uiText(T('no_implants'), 20, 38, '#8a86a8', { size: 6 });
  ids.forEach((id, i) => {
    const def = IMPLANT_BY_ID[id];
    const col = Math.floor(i / 14), rowI = i % 14;
    const x = 20 + col * 108, y = 38 + rowI * 9.5;
    drawSprite(ctx, SPR[SLOTS[def.slot].icon], x + 3.5, y + 3.5);
    const name = L(def.name);
    uiText(name.length > 13 ? name.slice(0, 12) + '…' : name, x + 9, y, RARITY[def.rarity].color, { size: 6 });
    if (run.implants[id] > 1) drawText(ctx, `x${run.implants[id]}`, x + 104, y + 1, '#ffffff', 1, 'right');
  });

  cyberPanel(244, 22, 128, 150, '#2a1f4a');
  const x = 252;
  let y = 28;
  const stat = (label, value, color = '#ffffff') => {
    drawText(ctx, label, x, y, '#8a86a8');
    drawText(ctx, value, 364, y, color, 1, 'right');
    y += 8;
  };
  stat('DMG', `x${game.playerDamage().toFixed(2)}`, '#ff8a1f');
  stat('FIRE/S', (1 / st.fireInterval).toFixed(1));
  stat('SHOTS', String(st.shots));
  stat('CRIT', `${Math.round(st.crit * 100)}% x${st.critMult.toFixed(1)}`, '#ffe14d');
  stat('PIERCE', String(st.pierce));
  stat('BOUNCE', String(st.bounce));
  stat('SPEED', String(Math.round(st.speed)));
  stat('DASH', `${st.dashCharges} / ${st.dashCd.toFixed(2)}S`, '#39ff88');
  stat('DRONES', String(st.drones), '#d1a8ff');
  stat('THREAT', `x${game.threat.toFixed(2)}`, '#ff8a1f');
  y += 2;
  drawLoadBar(x, y, run.load, time, 60);
  y += 11;
  uiText(T('synergies_active'), x, y, '#ff2a8a', { size: 6, bold: true });
  y += 9;
  if (!st.synergies.length) uiText('-', x, y, '#4a4e6a', { size: 6 });
  for (const id of st.synergies) {
    uiText(L(SYNERGY_BY_ID[id].name), x, y, TAGS[SYNERGY_BY_ID[id].tag].color, { size: 6 });
    y += 8;
  }
  uiText(T('resume'), 72, 180, '#ffffff', { size: 6, align: 'center' });
  uiText(T('retry'), W / 2, 180, '#9aa6c8', { size: 6, align: 'center' });
  uiText(T('quit'), W - 72, 180, '#9aa6c8', { size: 6, align: 'center' });
  uiParagraph(T('controls'), W / 2, 194, 360, '#5a6488', { size: 6, align: 'center', lineHeight: 9, maxLines: 2 });
  drawPointer();
}
