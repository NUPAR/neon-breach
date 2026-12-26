'use strict';
// ---------------------------------------------------------------------------
// In-game HUD: side panels (left: Lumen's vitals and hacks, right: score, map,
// weapons, cyberware), top strip (sector / boss health) and edge arrows.
// ---------------------------------------------------------------------------

const HUD = {
  draw(game, time) { this.left(game, time); this.right(game, time); this.top(game, time); },

  bg(x, w, edge) {
    ctx.drawImage(once(`hud${x}`, () => { const p = new Px(w, H); vgrad(p, ['#120c22', '#0a0616', '#07040f'], 0, 0, w, H); for (let y = 14; y < H; y += 30) { p.r(4, y, 8, 1, '#1f1638'); p.r(12, y, 1, 8, '#1f1638'); p.r(w - 12, y + 15, 8, 1, '#1f1638'); p.r(w - 12, y + 9, 1, 6, '#1f1638'); } return p.c; }), x, 0);
    pxRect(ctx, edge, 0, 1, H, '#4a3870'); pxRect(ctx, edge + (edge < 100 ? -1 : 1), 0, 1, H, '#1c1430');
  },

  left(game, time) {
    const p = game.player, st = game.stats, run = game.run, w = VIEW.x;
    this.bg(0, w, w - 1);
    const hurt = p.invuln > 0.5 && !p.dashing && game.overloadT <= 0, ex = p.dead ? 'sad' : hurt ? 'shock' : game.overloadT > 0 ? 'angry' : p.hp <= 2 ? 'sad' : game.phase === 'purify' ? 'smile' : game.phase === 'boss' ? 'angry' : 'neutral';
    drawPortrait('lumen', 6, 6, 63, 56, time, ex);
    if (hurt || game.overloadT > 0 || p.dead) { dim(0.25 + (Math.floor(time * 20) % 2) * 0.2, game.overloadT > 0 ? '#ff2a8a' : '#ff3344', 7, 7, 61, 54); if (Math.random() < 0.5) ctx.drawImage(canvas, 7 * S, (8 + randInt(0, 44)) * S, 61 * S, 5 * S, 7 + randInt(-5, 5), 8 + randInt(0, 44), 61, 5); }
    let y = 68;
    uiText('HP', 6, y, '#ff8fc8', { bold: true }); uiText(`${Math.max(0, p.hp)}/${st.maxHp}`, 68, y, '#ffffff', { align: 'right', bold: true }); y += 15;
    const per = 6, cw = 10;
    for (let i = 0; i < st.maxHp; i++) { const x = 6 + (i % per) * (cw + 0.6), yy = y + Math.floor(i / per) * 10; pxRect(ctx, x, yy, cw, 8, '#05030c'); const on = i < p.hp; pxRect(ctx, x + 1, yy + 1, cw - 2, 6, on ? (p.hp === 1 && Math.floor(time * 6) % 2 ? '#ffffff' : '#ff2a8a') : '#2a1630'); if (on) pxRect(ctx, x + 1, yy + 1, cw - 2, 2, '#ff9ac8'); }
    y += Math.ceil(st.maxHp / per) * 10 + 2;
    if (st.shield) { meter(7, y + 1, 60, 3, p.shieldUp ? 1 : 1 - p.shieldT / 12, p.shieldUp ? '#29f0ff' : '#1d6bff'); y += 7; }
    // energy + dash
    const eBlink = p.lowEn > 0 && Math.floor(time * 14) % 2;
    uiText('EN', 6, y, eBlink ? '#ff3344' : '#ffe14d', { bold: true }); meter(26, y + 5, 42, 5, p.en / st.maxEn, eBlink ? '#ff3344' : '#ffe14d'); y += 16;
    uiText('DASH', 6, y, p.charges >= 1 ? '#29f0ff' : FAINT, { bold: true }); { const n = st.dashCharges, cwd = Math.floor(27 / n); for (let i = 0; i < n; i++) meter(43 + i * cwd, y + 5, cwd - 3, 5, i < p.charges ? 1 : i === p.charges ? p.chargeT / st.dashCd : 0, i < p.charges ? '#29f0ff' : '#1d6b8a'); } y += 18;
    // system load
    const lc = loadColor(run.load); uiText('LOAD', 6, y, lc, { bold: true }); uiText(`${Math.round(run.load)}%`, 68, y, lc, { align: 'right', bold: true }); y += 14;
    if (!(run.load >= 80 && Math.floor(time * 6) % 2)) meter(7, y, 60, 6, run.load / 100, lc); else meter(7, y, 60, 6, 0, lc); pxRect(ctx, 7 + 36, y - 2, 1, 10, '#ffffff'); y += 12;
    pxRect(ctx, 6, y, 62, 1, '#2a2048'); y += 5;
    // quickhacks and RAM
    const rBlink = p.lowRam > 0 && Math.floor(time * 14) % 2;
    uiText('RAM', 6, y, rBlink ? '#ff3344' : '#d1a8ff', { bold: true }); uiText(`${Math.floor(p.ram)}/${st.maxRam}`, 68, y, '#ffffff', { align: 'right' }); y += 15;
    const cells = st.maxRam, rw = Math.max(2, Math.floor(62 / cells) - 1); for (let i = 0; i < cells; i++) { const k = clamp(p.ram - i, 0, 1); pxRect(ctx, 6 + i * (rw + 1), y, rw, 6, '#1c1233'); if (k > 0) pxRect(ctx, 6 + i * (rw + 1), y + 6 - Math.round(6 * k), rw, Math.round(6 * k), k >= 1 ? (rBlink ? '#ff3344' : '#d1a8ff') : '#5a3a8a'); } y += 11;
    HACK_KEYS.forEach((id, i) => {
      const h = HACKS[id], yy = y + i * 22, on = p.ram >= h.ram || game.overloadT > 0;
      pxRect(ctx, 6, yy, 62, 20, '#05030c'); frameRect(6, yy, 62, 20, on ? h.color : '#2a2048'); if (on) { ctx.globalAlpha = 0.14; pxRect(ctx, 7, yy + 1, 60, 18, h.color); ctx.globalAlpha = 1; } else ctx.globalAlpha = 0.45;
      uiText(h.label, 11, yy + 3, on ? '#ffffff' : MUTED, { bold: true }); drawSprite(ctx, still(SPR[h.icon]), 34, yy + 10); uiText(String(h.ram), 63, yy + 3, on ? '#d1a8ff' : MUTED, { align: 'right' }); ctx.globalAlpha = 1;
    });
    y += 70;
    if (y < H - 28) { uiText('THREAT', 6, y, FAINT); uiText(`x${game.threat.toFixed(1)}`, 68, y + 13, '#ff8a1f', { align: 'right', bold: true }); }
    if (Sound.isMuted()) uiText('MUTE', 6, H - 14, '#ff3344', { bold: true });
  },

  right(game, time) {
    const run = game.run, st = game.stats, p = game.player, x0 = VIEW.x + VIEW.w, w = W - x0, cx = x0 + w / 2, R = W - 7, X = x0 + 8;
    this.bg(x0, w, x0);
    drawText(ctx, String(game.score).padStart(8, '0'), cx + 1, 8, '#ffffff', 2, 'center');
    shardLabel(run.shards, X, 22, '#a8fbff', true); uiText(`♥${run.freed || 0}`, R, 22, '#ffe9a8', { align: 'right', bold: true });
    // minimap
    this.map(game, time, X, 40, 60, 44);
    // chain
    let y = 88;
    if (game.combo > 1) { uiText('CHAIN', X, y, '#ff5aa8', { bold: true }); uiText(`${game.combo}`, R, y, '#ffffff', { align: 'right', bold: true }); meter(X, y + 16, 60, 3, game.comboT / 3, '#ff2a8a'); } else { for (let i = 0; i < 3; i++) this.pip(X + 1 + i * 15, y + 5, game.wave > i || game.bossPhase() || game.phase === 'relay' ? 2 : game.wave === i ? 1 : 0, time, '#39ff88'); this.pip(X + 48, y + 5, game.bossPhase() ? (game.phase === 'purify' ? 2 : 1) : 0, time, '#ff3344'); }
    y += 24; pxRect(ctx, X, y, 60, 1, '#2a2048'); y += 4;
    WEAPON_KEYS.forEach((id, i) => {
      const wp = WEAPONS[id], lv = run.weapons[id] || 0, on = p.weapon === id, yy = y + i * 21;
      pxRect(ctx, X - 1, yy, 62, 19, on ? '#1c1838' : '#05030c'); frameRect(X - 1, yy, 62, 19, on ? wp.color : '#2a2048');
      uiText(String(i + 1), X + 3, yy + 3, on ? '#ffffff' : FAINT, { bold: on });
      ctx.globalAlpha = lv ? 1 : 0.18; drawSprite(ctx, still(SPR[wp.icon]), X + 32, yy + 9); ctx.globalAlpha = 1;
      for (let q = 0; q < lv; q++) pxRect(ctx, X + 55, yy + 14 - q * 4, 3, 3, wp.color);
      if (lv && wp.en && p.en < wp.en) { ctx.globalAlpha = 0.5; pxRect(ctx, X, yy + 1, 60, 17, '#1a0610'); ctx.globalAlpha = 1; }
    });
    y += 88; pxRect(ctx, X, y, 60, 1, '#2a2048'); y += 4;
    // cyberware
    const ids = Object.keys(run.implants), rows = Math.max(1, Math.floor((H - 48 - y) / 19)), cap = rows * 3;
    ids.slice(-cap).forEach((id, i) => { const def = IMPLANT_BY_ID[id], x = X + (i % 3) * 20, yy = y + Math.floor(i / 3) * 19; pxRect(ctx, x, yy, 18, 17, def.legendary ? '#3a2a08' : '#0f0a1e'); drawSprite(ctx, still(SPR[SLOTS[def.slot].icon]), x + 9, yy + 8); for (let k = 0; k < Math.min(5, run.implants[id]); k++) pxRect(ctx, x + 1 + k * 3, yy + 16, 2, 1, RARITY[def.rarity].color); });
    if (!ids.length) { uiText('NO', cx, y + 6, '#3a3058', { align: 'center' }); uiText('CHROME', cx, y + 20, '#3a3058', { align: 'center' }); };
    st.synergies.forEach((id, i) => pxRect(ctx, X + i * 12, H - 40, 10, 3, TAGS[SYNERGY_BY_ID[id].tag].color));
    // memory echoes and deliveries
    ECHOES.forEach((e, i) => { const got = run.memories.includes(e.id); pxRect(ctx, X + i * 7.5, H - 31, 6, 6, '#05030c'); pxRect(ctx, X + 1 + i * 7.5, H - 30, 4, 4, got ? '#ffe9a8' : '#241c40'); });
    QUESTS.forEach((q, i) => { const s = run.quests[q.id]; pxRect(ctx, X + i * 10, H - 20, 8, 8, '#05030c'); pxRect(ctx, X + 1 + i * 10, H - 19, 6, 6, s === 'done' ? '#39ff88' : s === 'taken' ? (Math.floor(time * 3) % 2 ? '#ffe14d' : '#6a5a1a') : '#241c40'); if (s) pxRect(ctx, X + 3 + i * 10, H - 19, 2, 6, INK); });
  },
  pip(x, y, s, time, c) { pxRect(ctx, x, y, 11, 9, INK); pxRect(ctx, x + 1, y + 1, 9, 7, s === 2 ? c : s === 1 && Math.floor(time * 4) % 2 ? '#ffe14d' : '#241c40'); },

  map(game, time, x, y, w, h) {
    pxRect(ctx, x - 1, y - 1, w + 2, h + 2, '#3a2f5c'); pxRect(ctx, x, y, w, h, '#0a0718');
    const sc = Math.min(w / World.w, h / World.h), ox = x + (w - World.w * sc) / 2, oy = y + (h - World.h * sc) / 2;
    if (this.mapV !== World.gridV || this.mapT !== World.floor) { this.mapV = World.gridV; this.mapT = World.floor; const p = new Px(w, h); for (const s of World.solids) if (s.active) p.r((s.x * sc) + (w - World.w * sc) / 2, (s.y * sc) + (h - World.h * sc) / 2, Math.max(1, Math.round(s.w * sc)), Math.max(1, Math.round(s.h * sc)), s.kind === '#' ? '#3a3068' : '#5e5296'); this.mapImg = p.c; }
    ctx.drawImage(this.mapImg, x, y);
    const dot = (a, b, c, s = 2) => pxRect(ctx, clamp(ox + a * sc - s / 2, x, x + w - s), clamp(oy + b * sc - s / 2, y, y + h - s), s, s, c);
    frameRect(Math.round(ox + game.cam.x * sc), Math.round(oy + game.cam.y * sc), Math.round(VIEW.w * sc), Math.round(VIEW.h * sc), '#4a4078');
    for (const c of game.civilians) if (c.state === 'trance') dot(c.x, c.y, '#ff8fc8', 1);
    for (const e of game.enemies) if (!e.dead && !e.phased) dot(e.x, e.y, e.ally ? '#39ff88' : e.isBoss ? '#ff3344' : '#ff5a6a', e.isBoss ? 4 : e.elite ? 2 : 1);
    if (Math.floor(time * 4) % 3) for (const m of game.markers()) dot(m.x, m.y, m.c, 3);
    if (!game.player.dead) { dot(game.player.x, game.player.y, '#07050f', 4); dot(game.player.x, game.player.y, '#29f0ff', 2); }
  },

  top(game, time) {
    const x = VIEW.x, w = VIEW.w; pxRect(ctx, x, 0, w, VIEW.y, '#07040f'); pxRect(ctx, x, VIEW.y - 1, w, 1, '#3a2f5c');
    const b = game.boss;
    if (b && ['boss', 'bossDeath'].includes(game.phase)) {
      const nw = uiWidth(b.name, 12, true); uiText(b.name, x + 6, 1, '#ff5a6a', { bold: true });
      const bx = x + 14 + nw, bw = w - nw - 48; pxRect(ctx, bx - 1, 3, bw + 2, 9, '#05030c'); pxRect(ctx, bx, 4, bw, 7, '#2a1020');
      this.lag = game.phase === 'bossDeath' ? 0 : Math.max(b.ratio, lerp(this.lag > 1 || !this.lag ? 1 : this.lag, b.ratio, 0.04)); pxRect(ctx, bx, 4, Math.round(bw * this.lag), 7, '#ffd0d8'); pxRect(ctx, bx, 4, Math.round(bw * b.ratio), 7, b.invuln ? '#5a6488' : '#ff3344'); pxRect(ctx, bx, 4, Math.round(bw * b.ratio), 2, b.invuln ? '#8a94b8' : '#ff8a94');
      for (const m of [0.25, 0.5, 0.75]) pxRect(ctx, bx + Math.round(bw * m), 4, 1, 7, INK);
      uiText(`P${b.phase || 1}`, x + w - 6, 1, '#ff8fc8', { align: 'right', bold: true });
      return;
    }
    this.lag = 1;
    uiText(`SECTOR 0${game.stage.id}`, x + 6, 1, '#ff5aa8', { bold: true }); uiText(stageName(game.stage), x + 14 + uiWidth(`SECTOR 0${game.stage.id}`, 12, true), 1, '#d8d4f0');
    const r = game.phase === 'relay' ? T('relay_banner') : game.bossPhase() ? T('at_boss') : T('wave', Math.min(3, Math.max(0, game.wave) + 1), 3); uiText(r, x + w - 6, 1, '#ffffff', { align: 'right', bold: true });
    const q = game.activeQuest(); if (q && World.kind === 'field') { const t = `${T('dlv')} ${game.delivery && game.delivery.met ? '✓' : ''}`; pxRect(ctx, x + w / 2 - 40, 3, 9, 9, '#ffe14d'); pxRect(ctx, x + w / 2 - 37, 3, 3, 9, '#8a5a1a'); uiText(t, x + w / 2 - 26, 1, '#ffe14d'); }
  },

  // arrows on the edge of the view that point at things off screen
  arrows(game, time) {
    const v = VIEW, m = 15;
    for (const k of game.markers()) {
      const x = v.x + k.x - game.cam.x, y = v.y + k.y - game.cam.y;
      if (x > v.x + 6 && x < v.x + v.w - 6 && y > v.y + 6 && y < v.y + v.h - 6) continue;
      const a = angleTo(v.cx, v.cy, x, y), c = Math.cos(a), s = Math.sin(a), t = Math.min((v.w / 2 - m) / Math.max(1e-4, Math.abs(c)), (v.h / 2 - m) / Math.max(1e-4, Math.abs(s)));
      const ax = v.cx + c * t, ay = v.cy + s * t, pl = Math.round(Math.sin(time * 6) * 1.5);
      if (!k.small) { pxCircle(ctx, ax, ay, 9, INK); pxCircle(ctx, ax, ay, 8, '#1a1030'); pxRing(ctx, ax, ay, 8, k.c); }
      for (let i = 0; i < 6; i++) { const q = 7 - i, hw = 6 - i; pxLine(ctx, ax + c * (i * 0.9 - 2 + pl * 0.5) - s * hw * 0.7, ay + s * (i * 0.9 - 2 + pl * 0.5) + c * hw * 0.7, ax + c * (i * 0.9 - 2 + pl * 0.5) + s * hw * 0.7, ay + s * (i * 0.9 - 2 + pl * 0.5) - c * hw * 0.7, k.c); }
      if (k.label) { const lx = clamp(ax - c * 20, v.x + 26, v.x + v.w - 26), ly = ay - s * 20 - 6; uiText(k.label, lx, ly, k.c, { align: 'center', shadow: INK, outline: true }); }
    }
  },
};
