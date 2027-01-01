'use strict';
// ---------------------------------------------------------------------------
// The Moths' hideout: a room to walk around in between sectors.
//   Moth   -> leave for the next sector (and the giver of the last delivery)
//   Doc    -> treatment and detox      Rivet -> build and upgrade weapons
//   Bori   -> talk                     a resident -> one delivery per sector
// ---------------------------------------------------------------------------

const HUB_SPOTS = {
  doc: { x: 132, y: 168, dir: 0 }, moth: { x: 396, y: 152, dir: 0 }, rivet: { x: 508, y: 158, dir: 0 },
  bori: { x: 156, y: 288, dir: 0 }, giver: { x: 286, y: 226, dir: 0, face: 1 },
};
// furniture you cannot walk through: x, y, w, h
const HUB_BLOCKS = [[26, 146, 86, 44], [340, 104, 100, 36], [458, 100, 96, 42], [290, 222, 82, 26], [558, 222, 66, 66], [22, 226, 28, 48]];

const Hub = {
  open(game) {
    const n = game.stageIndex, q = QUESTS[n];
    this.n = n; this.stage = STAGES[n]; this.quest = q;
    this.p = { x: 330, y: 288, vx: 0, vy: 0, walkT: 0, dir: 2, flip: false, moving: false };
    this.said = {}; this.near = null; this.menu = null; this.t = 0; this.hintT = 0; this.dust = [];
    this.npcs = ['doc', 'moth', 'rivet', 'bori'].map((k) => ({ key: k, ...HUB_SPOTS[k], look: Math.PI / 2, seed: k.length }));
    if (q && q.giver !== 'moth') this.npcs.push({ key: q.giver, ...HUB_SPOTS.giver, look: Math.PI / 2, seed: 9, giver: true });
    // whoever sent the last delivery drops by to say thanks
    const last = QUESTS[n - 1];
    this.thanks = last && game.run.quests[last.id] === 'done' && last.thanks.length ? last : null;
    if (this.thanks && last.giver !== 'moth') this.npcs.push({ key: last.giver, x: 226, y: 196, dir: 0, look: Math.PI / 2, seed: 4, thanks: true });
  },
  // what is there to do with this person right now?
  mark(npc, game) {
    if (npc.giver) return !game.run.quests[this.quest.id] ? 'quest' : null;
    if (npc.thanks) return this.said[npc.key + '_t'] ? null : 'talk';
    if (npc.key === 'moth') return this.quest.giver === 'moth' && !game.run.quests[this.quest.id] ? 'quest' : 'go';
    return this.said[npc.key] ? null : 'talk';
  },
  label(npc, game) {
    const m = this.mark(npc, game);
    return m === 'quest' ? T('order') : npc.key === 'moth' ? T('depart') : npc.key === 'rivet' && this.said.rivet ? T('shop') : npc.key === 'doc' && this.said.doc ? T('heal') : T('talk');
  },
  update(dt, game) {
    this.t += dt; this.hintT -= dt;
    if (this.menu) return this.menu.update(dt, game);
    const p = this.p, mv = Input.move(), ar = Input.arrows(), mx = clamp(mv.x + ar.x, -1, 1), my = clamp(mv.y + ar.y, -1, 1);
    p.moving = !!(mx || my);
    p.x += mx * 142 * dt; p.y += my * 142 * dt;
    if (p.moving) { const w0 = Math.floor(p.walkT); p.walkT += dt * 9; if (Math.floor(p.walkT) !== w0 && w0 % 2 === 0) Sound.sfx('step'); if (Math.abs(mx) > 0.5) { p.dir = 1; p.flip = mx < 0; } else { p.dir = my > 0 ? 0 : 2; p.flip = false; } } else p.walkT = 0;
    for (const [x, y, w, h] of HUB_BLOCKS) {
      const cx = clamp(p.x, x, x + w), cy = clamp(p.y, y, y + h), dx = p.x - cx, dy = p.y - cy, d2 = dx * dx + dy * dy;
      if (d2 >= 64) continue;
      if (d2 > 0.01) { const d = Math.sqrt(d2); p.x += dx * (8 - d) / d; p.y += dy * (8 - d) / d; } else { const l = p.x - x, r = x + w - p.x, t = p.y - y, b = y + h - p.y, m = Math.min(l, r, t, b); if (m === l) p.x = x - 8; else if (m === r) p.x = x + w + 8; else if (m === t) p.y = y - 8; else p.y = y + h + 8; }
    }
    for (const n of this.npcs) { const d = dist(p.x, p.y, n.x, n.y); if (d < 15 && d > 0) { p.x = n.x + (p.x - n.x) / d * 15; p.y = n.y + (p.y - n.y) / d * 15; } }
    p.x = clamp(p.x, 14, W - 14); p.y = clamp(p.y, 146, H - 22);
    this.near = null; let bd = 40 * 40, hover = null;
    for (const n of this.npcs) { const d = dist2(p.x, p.y, n.x, n.y); n.look = d < 90 * 90 ? angleTo(n.x, n.y, p.x, p.y) : Math.PI / 2; if (d < bd) { bd = d; this.near = n; } if (mouseIn(n.x - 14, n.y - 38, 28, 42)) hover = n; }
    this.hover = hover;
    if (Input.wasPressed('Escape', 'KeyP')) { Settings.open(game, 'hub'); return; }
    if (this.near && (Input.wasPressed('KeyE', 'Enter', 'Space') || (Input.clicked() && (hover === this.near || !hover)))) return this.interact(this.near, game);
    // clicking someone further away walks there
    if (Input.clicked() && hover) this.goal = hover; if (p.moving) this.goal = null;
    if (this.goal) { const g = this.goal, d = dist(p.x, p.y, g.x, g.y + 20); if (d < 30) { this.goal = null; this.interact(g, game); } else { const a = this.steer(p, angleTo(p.x, p.y, g.x, g.y + 20)); p.x += Math.cos(a) * 142 * dt; p.y += Math.sin(a) * 142 * dt; p.walkT += dt * 9; p.dir = Math.abs(Math.cos(a)) > 0.6 ? 1 : Math.sin(a) > 0 ? 0 : 2; p.flip = p.dir === 1 && Math.cos(a) < 0; } }
  },
  // walks around the furniture: takes the free direction closest to the goal
  steer(p, a) {
    const free = (b) => { const x = p.x + Math.cos(b) * 7, y = p.y + Math.sin(b) * 7; return x > 14 && x < W - 14 && y > 146 && y < H - 22 && !HUB_BLOCKS.some(([bx, by, w, h]) => dist2(x, y, clamp(x, bx, bx + w), clamp(y, by, by + h)) < 60) && !this.npcs.some((n) => n !== this.goal && dist2(x, y, n.x, n.y) < 230); };
    if (free(a)) { this.side = 0; return a; }
    for (let i = 1; i < 9; i++) for (const s of this.side ? [this.side] : [1, -1]) if (free(a + s * i * 0.3)) { this.side = s; return a + s * i * 0.3; }
    this.side = 0;
    return a;
  },
  interact(n, game) {
    Sound.sfx('select');
    const key = n.key, q = this.quest;
    if (n.thanks) { this.said[key + '_t'] = true; return game.talk(this.thanks.thanks); }
    if (this.mark(n, game) === 'quest') {
      const ask = () => this.confirm(L(q.name), L(q.goal), T('accept'), T('decline'), () => { game.takeQuest(q); }, key);
      return this.said.ask ? ask() : (this.said.ask = true, game.talk(q.ask, ask));
    }
    if (n.giver) return game.talk([{ who: key, ex: 'soft', ...q.goal }]);
    const first = !this.said[key], lines = first ? (HUB_TALK[key][this.n] || HUB_TALK[key][0]) : [{ who: key, ...pick(HUB_IDLE[key]) }];
    this.said[key] = true;
    if (key === 'moth') { const go = () => this.confirm(T('depart_ask', stageName(this.stage)), T('hub_next', this.stage.id, ''), T('yes_go'), T('not_yet'), () => game.depart(), key); return first ? game.talk(lines, go) : go(); }
    if (key === 'doc') return first ? game.talk(lines, () => this.openDoc(game)) : this.openDoc(game);
    if (key === 'rivet') return first ? game.talk(lines, () => { this.menu = Shop; Shop.open(game); }) : (this.menu = Shop, Shop.open(game));
    game.talk(lines);
  },
  confirm(title, sub, yes, no, fn, who) { this.menu = Choice; Choice.open(who, title, sub, [{ label: yes, go: fn, main: true }, { label: no }]); },
  openDoc(game, msg) {
    const det = game.run.load > 0 && !this.said.detox;
    this.menu = Choice;
    Choice.open('doc', msg || L(HUB_IDLE.doc[0]), '', [
      { label: T('doc_boost'), off: !!game.run.boost, go: () => { game.run.boost = 1; game.run.load += 8; game.refreshStats(); game.saveRun('hub'); Sound.sfx('install'); this.openDoc(game, T('doc_boosted')); } },
      { label: T('doc_detox'), off: !det, go: () => { game.run.load = Math.max(0, game.run.load - 20); this.said.detox = true; game.refreshStats(); game.saveRun('hub'); Sound.sfx('heal'); this.openDoc(game, T('doc_detoxed')); } },
      { label: T('leave') },
    ], true);
  },
  draw(game, time) {
    drawHideout(time, this.n);
    const list = this.npcs.map((n) => ({ y: n.y, fn: () => this.drawNpc(n, game, time) })), p = this.p;
    list.push({ y: p.y, fn: () => { drawShadow(ctx, p.x, p.y, 9, 3, 0.45); const f = p.moving || this.goal ? Math.floor(p.walkT) % 4 : 0; person('lumen', p.dir, f, p.x, p.y + 1, 1, { flip: p.flip }); } });
    list.sort((a, b) => a.y - b.y).forEach((o) => o.fn());
    for (const n of this.npcs) this.drawTag(n, game, time);
    // soft vignette
    ctx.drawImage(once('hubvig', () => { const v = new Px(W, H), g = v.g.createRadialGradient(W / 2, 190, 120, W / 2, 190, 400); g.addColorStop(0, 'rgba(10,9,6,0)'); g.addColorStop(1, 'rgba(10,9,6,0.58)'); v.g.fillStyle = g; v.g.fillRect(0, 0, W, H); return v.c; }), 0, 0);
    if (!this.menu && game.state === 'hub') {
      tape(T('hub_next', this.stage.id, stageName(this.stage)), 10, H - 27, HOT);
      shardLabel(game.run.shards, W - 60, H - 26, TXT, true); uiText(`LOAD ${Math.round(game.run.load)}%`, W - 76, H - 26, loadColor(game.run.load), { align: 'right', bold: true, shadow: INK });
      const q = game.activeQuest(); if (this.t < 9 && !this.near) uiText(T('hub_todo'), W / 2, H - 50, '#ffffff', { align: 'center', shadow: INK, outline: true }); else if (q) uiText(`${T('dlv')}: ${L(q.goal)}`, W / 2, H - 50, '#d6e6a0', { align: 'center', shadow: INK, outline: true });
    }
    if (this.menu) this.menu.draw(game, time);
    drawPointer();
  },
  drawNpc(n, game, time) {
    const f = facing(n.look), bob = Math.sin(time * 2 + n.seed) > 0.6 ? 1 : 0;
    drawShadow(ctx, n.x, n.y, 9, 3, 0.45);
    if (n === this.near && !this.menu) { ctx.globalAlpha = 0.6; for (let a = 0; a < TAU; a += 0.3) pxRect(ctx, n.x + Math.cos(a + time) * 15, n.y + Math.sin(a + time) * 6, 2, 1, SPEAKERS[n.key].color); ctx.globalAlpha = 1; }
    person(n.key, f.dir === 2 ? 0 : f.dir, 0, n.x, n.y + 1 - bob, 1, { flip: f.flip });
  },
  drawTag(n, game, time) {
    const top = n.y - (humansKid(n.key) ? 36 : 45), m = this.mark(n, game), near = n === this.near || n === this.hover, y = top - 14 + Math.round(Math.sin(time * 3 + n.seed) * 2);
    if (near && !this.menu && game.state === 'hub') {
      const t = this.label(n, game), nm = L(SPEAKERS[n.key].name), w = Math.max(uiWidth(nm, 12, true), uiWidth(t) + 22) + 16;
      const x = clamp(n.x - w / 2, 4, W - w - 4), yy = Math.max(4, top - 36); cyberPanel(x, yy + 6, w, 28); tape(nm, x + w / 2, yy - 5, SPEAKERS[n.key].color, { align: 'center' });
      const ex = Math.round(x + w / 2 - uiWidth(t) / 2 - 11); pxRect(ctx, ex, yy + 17, 13, 13, PAPER); pxRect(ctx, ex, yy + 28, 13, 2, '#b3a98d'); uiText('E', ex + 4, yy + 17, PRINT, { bold: true }); uiText(t, x + w / 2 + 9, yy + 17, TXT, { align: 'center' });
    } else if (m) {
      const c = m === 'quest' ? '#f2c84b' : m === 'go' ? '#a8cc5a' : '#cfc7b2';
      pxRect(ctx, n.x - 7, y, 14, 12, INK); pxRect(ctx, n.x - 6, y + 1, 12, 10, c); pxRect(ctx, n.x - 1, y + 12, 3, 2, c);
      if (m === 'quest') { pxRect(ctx, n.x - 1, y + 3, 2, 4, INK); pxRect(ctx, n.x - 1, y + 8, 2, 2, INK); } else if (m === 'go') for (let i = 0; i < 4; i++) pxRect(ctx, n.x - 2 + i, y + 3 + i, 1, 7 - i * 2, INK); else for (let i = 0; i < 3; i++) pxRect(ctx, n.x - 4 + i * 3, y + 5, 2, 2, INK);
    }
  },
};
const humansKid = (k) => !!(HUMANS[k] && HUMANS[k].kid);

// --- a portrait with two or three answers ----------------------------------------
const Choice = {
  open(who, title, sub, opts, live) { Object.assign(this, { who, title, sub, opts, index: 0, t: 0 }); while (this.opts[this.index] && this.opts[this.index].off) this.index++; Input.flush(); },
  rect(i) { return { x: 236, y: 232 + i * 28, w: 300, h: 24 }; },
  update(dt, game) {
    this.t += dt; if (this.t < 0.15) return;
    const over = menuNav(this, this.opts.length, (i) => this.rect(i));
    if (Input.wasPressed('Escape')) { Hub.menu = null; return; }
    if (Input.wasPressed('Enter', 'NumpadEnter', 'Space', 'KeyE') || (Input.clicked() && over >= 0)) { const o = this.opts[this.index]; if (o.off) return Sound.sfx('deny'); Sound.sfx('select'); Hub.menu = null; if (o.go) o.go(); }
  },
  draw(game, time) {
    dim(0.5); const c = SPEAKERS[this.who].color, k = easeOut(this.t / 0.25), n = this.opts.length;
    cyberPanel(90, 158, 460, 92 + n * 28);
    ctx.save(); ctx.beginPath(); ctx.rect(91, 20, 138, 229 + n * 28); ctx.clip(); ctx.drawImage(liveBust(this.who, 'neutral', time, this.t < 0.8).img, 96 - Math.round((1 - k) * 30), 106 + n * 28); ctx.restore();
    tape(L(SPEAKERS[this.who].name), 236, 150, c);
    uiParagraph(this.title, 236, 176, 300, TXT, { lineHeight: 16, maxLines: 2 }); if (this.sub) uiParagraph(this.sub, 236, wrapText(this.title, 300).length > 1 ? 208 : 196, 300, MUTED, { lineHeight: 14, maxLines: 2 });
    this.opts.forEach((o, i) => button({ ...this.rect(i), label: o.label }, !o.off, i === this.index));
  },
};

// --- Rivet's workbench --------------------------------------------------------------
const Shop = {
  index: 1,
  open() { this.t = 0; this.msg = null; this.msgT = 0; Input.flush(); },
  rect(i) { return { x: 24 + i * 150, y: 62, w: 142, h: 178 }; },
  cost(id, run) { const lv = run.weapons[id] || 0, w = WEAPONS[id]; return lv === 0 ? w.price : lv < 3 ? w.up[lv - 1] : null; },
  update(dt, game) {
    this.t += dt; this.msgT -= dt;
    if (this.t < 0.2) return;
    if (Input.wasPressed('KeyA', 'ArrowLeft')) { this.index = (this.index + 3) % 4; Sound.sfx('hover'); }
    if (Input.wasPressed('KeyD', 'ArrowRight')) { this.index = (this.index + 1) % 4; Sound.sfx('hover'); }
    const over = WEAPON_KEYS.findIndex((_, i) => { const r = this.rect(i); return mouseIn(r.x, r.y, r.w, r.h); });
    if (over >= 0 && Input.mouse.moved && over !== this.index) { this.index = over; Sound.sfx('hover'); }
    const num = WEAPON_KEYS.findIndex((_, i) => Input.wasPressed(`Digit${i + 1}`)); if (num >= 0) this.index = num;
    if (Input.wasPressed('Escape') || clickedIn(this.leave())) { Sound.sfx('select'); Hub.menu = null; return; }
    if (Input.wasPressed('Enter', 'Space', 'KeyE') || num >= 0 || (Input.clicked() && over >= 0)) this.buy(WEAPON_KEYS[this.index], game);
  },
  leave() { return { x: 256, y: 322, w: 128, h: 22, label: T('leave') }; },
  buy(id, game) {
    const run = game.run, c = this.cost(id, run);
    if (c === null) return Sound.sfx('deny');
    if (run.shards < c) { this.msg = T('no_shards'); this.msgT = 1.5; return Sound.sfx('deny'); }
    run.shards -= c; run.weapons[id] = (run.weapons[id] || 0) + 1; if (run.weapons[id] === 1) run.weapon = id;
    Sound.sfx('install'); game.saveRun('hub');
  },
  draw(game, time) {
    dim(0.72); const run = game.run;
    drawPortrait('rivet', 24, 7, 48, 47, time, 'smile');
    uiText(T('shop_title'), 84, 15, TXT, { size: 24, bold: true, shadow: INK });
    shardLabel(run.shards, W - 70, 22, TXT, true);
    WEAPON_KEYS.forEach((id, i) => {
      const w = WEAPONS[id], r = this.rect(i), lv = run.weapons[id] || 0, sel = i === this.index, c = this.cost(id, run), y = r.y - (sel ? 5 : 0), s = still(SPR[w.icon]), wc = onPaper(w.color);
      drawSlip(r.x, y, r.w, r.h, { top: 'flat', bottom: 'perf', lift: sel ? 6 : 2 });
      // the weapon on its cutting mat
      pxRect(ctx, r.x + 7, y + 7, r.w - 14, 42, '#26352c'); for (let q = 0; q < r.w - 14; q += 8) pxRect(ctx, r.x + 7 + q, y + 7, 1, 42, '#304238'); for (let q = 0; q < 42; q += 8) pxRect(ctx, r.x + 7, y + 7 + q, r.w - 14, 1, '#304238');
      ctx.globalAlpha = lv ? 1 : 0.4; ctx.drawImage(s.img, Math.round(r.x + r.w / 2 - s.w * 1.5), Math.round(y + 29 - s.h * 1.5), s.w * 3, s.h * 3); ctx.globalAlpha = 1;
      drawText(ctx, String(i + 1), r.x + 11, y + 11, '#d9d0b8', 2);
      uiText(L(w.name), r.x + 9, y + 53, PRINT, { bold: true });
      for (let q = 0; q < 3; q++) { pxRect(ctx, r.x + 9 + q * 14, y + 69, 12, 5, PRINT); pxRect(ctx, r.x + 10 + q * 14, y + 70, 10, 3, q < lv ? wc : PAPER); }
      const next = lv === 0 ? w.desc : w.lv[lv - 1];
      uiParagraph(lv >= 3 ? L(w.desc) : L(next), r.x + 9, y + 79, r.w - 16, PRINT, { lineHeight: 14, maxLines: 4 });
      uiText(w.en ? T('shop_energy', w.en) : T('shop_free'), r.x + 9, y + 137, PRINT2);
      const ok = c !== null && run.shards >= c; pxRect(ctx, r.x + 7, y + r.h - 25, r.w - 14, 18, c === null ? '#c9bf9f' : ok ? (sel ? HOT : PRINT) : '#c9bf9f');
      uiText(c === null ? T('shop_max') : T(lv ? 'shop_up' : 'shop_buy', `◆${c}`), r.x + r.w / 2, y + r.h - 21, c === null ? '#4f6a2a' : ok ? (sel ? '#1d0d05' : PAPER) : '#978b6e', { bold: true, align: 'center' });
    });
    // quickhack reference
    uiText(T('shop_hacks'), 24, 251, MUTED);
    HACK_KEYS.forEach((k, i) => { const h = HACKS[k], x = 24 + i * 202; drawSprite(ctx, still(SPR[h.icon]), x + 9, 278); uiText(`[${h.label}] ${L(h.name)}  ${h.ram}`, x + 24, 266, h.color, { bold: true }); uiParagraph(L(h.desc), x + 24, 280, 178, '#cdc6b4', { lineHeight: 13, maxLines: 3 }); });
    if (this.msgT > 0) tape(this.msg, W / 2, 243, HOT, { align: 'center' });
    button(this.leave());
  },
};
