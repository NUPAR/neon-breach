'use strict';
// ---------------------------------------------------------------------------
// In-game HUD: vertical side panels (left: Lumen's vitals, right: score &
// progress & cyberware) + top strip (sector / boss health).
// ---------------------------------------------------------------------------

const HUD = {
  draw(game, time) {
    this.left(game, time);
    this.right(game, time);
    this.top(game, time);
  },

  panelBg(x0, x1, edgeX) {
    pxRect(ctx, x0, 0, x1 - x0, H, '#07040f');
    pxRect(ctx, edgeX, 0, 1, H, '#2a1f4a');
    // circuit decoration
    for (let y = 20; y < H; y += 26) {
      pxRect(ctx, x0 + 2, y, 3, 1, '#140c22');
      pxRect(ctx, x1 - 5, y + 13, 3, 1, '#140c22');
    }
  },

  left(game, time) {
    const p = game.player, st = game.stats, run = game.run;
    this.panelBg(0, ARENA.x0 - 2, ARENA.x0 - 3);

    // Lumen status monitor
    const hurt = p.invuln > 0.7 && !p.dashing;
    drawPortrait('lumen', 6, 3, time, 2);
    if (hurt || game.overloadT > 0 || p.dead) {
      ctx.globalAlpha = p.dead ? 0.7 : 0.35 + (Math.floor(time * 20) % 2) * 0.2;
      pxRect(ctx, 7, 4, 30, 30, game.overloadT > 0 ? '#ff2a8a' : '#ff3344');
      ctx.globalAlpha = 1;
      if (Math.random() < 0.5) {
        const sy = 4 + randInt(0, 26);
        ctx.drawImage(canvas, 7 * S, sy * S, 30 * S, 3 * S, (7 + randInt(-3, 3)), sy, 30, 3);
      }
    }
    drawText(ctx, p.dead ? 'NO SIGNAL' : 'LUMEN', 22, 38, p.dead ? '#ff3344' : '#29f0ff', 1, 'center');

    // HP cells (stacked bottom-up)
    drawText(ctx, 'HP', 7, 47, '#9aa6c8');
    const cellsBottom = 112;
    for (let i = 0; i < st.maxHp; i++) {
      const y = cellsBottom - (i + 1) * 7;
      pxRect(ctx, 6, y, 13, 6, '#0b0b1a');
      let col = i < p.hp ? '#ff2a8a' : '#24142c';
      if (p.hp === 1 && i === 0 && Math.floor(time * 6) % 2) col = '#ffffff';
      pxRect(ctx, 7, y + 1, 11, 4, col);
      if (i < p.hp) pxRect(ctx, 7, y + 1, 11, 1, '#ff8fc8');
    }
    if (st.shield) {
      const y = cellsBottom - (st.maxHp + 1) * 7 - 1;
      pxRect(ctx, 6, y, 13, 6, '#0b0b1a');
      const k = p.shieldUp ? 1 : 1 - p.shieldT / 12;
      pxRect(ctx, 7, y + 1, Math.round(11 * k), 4, p.shieldUp ? '#29f0ff' : '#1d6bff');
    }

    // SYSTEM LOAD thermometer
    drawText(ctx, 'LD', 26, 47, '#9aa6c8');
    const gx = 26, gy = 56, gh = 56;
    pxRect(ctx, gx - 1, gy - 1, 12, gh + 2, '#0b0b1a');
    pxRect(ctx, gx, gy, 10, gh, '#1c1233');
    const frac = clamp(run.load / 100, 0, 1);
    const fh = Math.round(gh * frac);
    const blink = run.load >= 80 && Math.floor(time * 6) % 2;
    if (!blink) pxRect(ctx, gx, gy + gh - fh, 10, fh, loadColor(run.load));
    for (const m of [0.5, 0.8]) pxRect(ctx, gx, gy + gh - Math.round(gh * m), 10, 1, '#07040f');
    drawText(ctx, `${Math.round(run.load)}%`, 31, 115, loadColor(run.load), 1, 'center');

    // dash charges
    drawText(ctx, 'DASH', 6, 126, p.charges >= 1 ? '#29f0ff' : '#3a4060');
    for (let i = 0; i < st.dashCharges; i++) {
      const x = 6 + i * 11;
      pxRect(ctx, x, 133, 10, 3, '#1c1233');
      if (i < p.charges) pxRect(ctx, x, 133, 10, 3, '#29f0ff');
      else if (i === p.charges) pxRect(ctx, x, 133, Math.round(10 * p.chargeT / st.dashCd), 3, '#3a4060');
    }

    drawText(ctx, 'DMG', 6, 145, '#5a6488');
    drawText(ctx, `x${game.playerDamage().toFixed(2)}`, 6, 152, game.overloadT > 0 ? '#ff2a8a' : '#ff8a1f');
    drawText(ctx, 'THREAT', 6, 164, '#5a6488');
    drawText(ctx, `x${game.threat.toFixed(2)}`, 6, 171, '#ff3344');

    if (game.overloadT > 0 && Math.floor(time * 6) % 2) drawText(ctx, 'OVERLOAD', 22, 184, '#ff2a8a', 1, 'center');
    drawText(ctx, 'SECTOR', 22, 196, '#3a3a66', 1, 'center');
    drawText(ctx, `0${game.stage.id}`, 22, 203, '#9aa6c8', 1, 'center');
  },

  right(game, time) {
    const run = game.run, st = game.stats;
    const x0 = ARENA.x1 + 2;
    this.panelBg(x0, W, ARENA.x1 + 2);
    const cx = (x0 + W) / 2;
    drawText(ctx, 'SCORE', cx, 4, '#5a6488', 1, 'center');
    drawText(ctx, String(game.score).padStart(7, '0'), cx, 11, '#ffffff', 1, 'center');
    drawText(ctx, `* ${run.shards}`, cx, 23, '#29f0ff', 1, 'center');

    // kill chain
    if (game.combo > 1) {
      const mult = game.comboMult();
      drawText(ctx, 'CHAIN', cx, 35, '#ff2a8a', 1, 'center');
      drawText(ctx, `${game.combo}`, cx, 42, '#ffffff', 2, 'center');
      drawText(ctx, `x${mult.toFixed(1)}`, cx, 54, '#ffe14d', 1, 'center');
      pxRect(ctx, x0 + 4, 61, 36, 2, '#1c1233');
      pxRect(ctx, x0 + 4, 61, Math.round(36 * clamp(game.comboT / 2.5, 0, 1)), 2, '#ff2a8a');
    }

    // wave progress: 3 waves + boss
    drawText(ctx, 'RELAY', cx, 70, '#5a6488', 1, 'center');
    const bossPhase = ['bossWarn', 'bossIntro', 'boss', 'bossDeath', 'purify'].includes(game.phase);
    for (let i = 0; i < WAVES_PER_STAGE; i++) {
      const done = bossPhase || i < game.wave || (i === game.wave && game.phase === 'waveBreak');
      const cur = !bossPhase && i === game.wave && game.phase === 'wave';
      pxRect(ctx, x0 + 5 + i * 8, 78, 6, 6, '#0b0b1a');
      pxRect(ctx, x0 + 6 + i * 8, 79, 4, 4, done ? '#39ff88' : cur && Math.floor(time * 4) % 2 ? '#ffe14d' : '#24142c');
    }
    pxRect(ctx, x0 + 30, 77, 8, 8, '#0b0b1a');
    pxRect(ctx, x0 + 31, 78, 6, 6, game.phase === 'purify' ? '#39ff88' : bossPhase && Math.floor(time * 4) % 2 ? '#ff3344' : '#3a1020');

    // installed cyberware
    drawText(ctx, 'WARE', cx, 92, '#5a6488', 1, 'center');
    const ids = Object.keys(run.implants);
    ids.forEach((id, i) => {
      const def = IMPLANT_BY_ID[id];
      const col = i % 4, row = Math.floor(i / 4);
      const x = x0 + 4 + col * 9, y = 100 + row * 10;
      if (y > 152) return;
      pxRect(ctx, x - 1, y - 1, 9, 9, def.legendary ? '#3a2a08' : '#0b0b1a');
      drawSprite(ctx, SPR[SLOTS[def.slot].icon], x + 3.5, y + 3.5);
      for (let k = 1; k < run.implants[id]; k++) pxRect(ctx, x + k * 2 - 1, y + 8, 1, 1, '#ffffff');
    });
    // freed citizens + recovered memory echoes
    drawText(ctx, 'FREED', cx, 164, '#5a6488', 1, 'center');
    drawText(ctx, String(run.freed || 0), cx, 171, '#ffe9a8', 1, 'center');
    const mem = run.memories || [];
    ECHOES.forEach((e, i) => {
      const x = x0 + 4 + i * 5, y = 180;
      const got = mem.includes(e.id);
      pxRect(ctx, x, y, 3, 3, got ? '#ffe9a8' : '#1c1233');
      if (got && game.echo === null && Math.floor(time * 2 + i) % 8 === 0) pxRect(ctx, x + 1, y + 1, 1, 1, '#ffffff');
    });
    if (game.echo && Math.floor(time * 4) % 2) drawText(ctx, 'ECHO', cx, 186, '#ffe9a8', 1, 'center');
    st.synergies.forEach((id, i) => {
      pxRect(ctx, x0 + 4 + i * 8, 190, 6, 3, TAGS[SYNERGY_BY_ID[id].tag].color);
    });
    if (Sound.isMuted()) drawText(ctx, 'MUTE', cx, 203, '#ff3344', 1, 'center');
  },

  top(game, time) {
    pxRect(ctx, ARENA.x0 - 2, 0, ARENA.w + 4, ARENA.y0 - 1, '#07040f');
    const b = game.boss;
    if (b && game.phase === 'boss') {
      drawText(ctx, b.name, ARENA.x0 + 2, 4, '#ff3344');
      const x0 = ARENA.x0 + 2 + textWidth(b.name) + 6;
      const wBar = ARENA.x1 - 2 - x0;
      pxRect(ctx, x0, 4, wBar, 5, '#2a1020');
      pxRect(ctx, x0, 5, Math.round(wBar * b.ratio), 3, b.flash > 0 ? '#ffffff' : b.invuln ? '#5a6488' : '#ff3344');
      for (const m of [0.25, 0.5, 0.75]) pxRect(ctx, x0 + Math.round(wBar * m), 4, 1, 5, '#07040f');
      if (b.phase) drawText(ctx, `P${b.phase}`, ARENA.x1 - 2, 4, '#ff8fc8', 1, 'right');
    } else {
      drawText(ctx, `SECTOR 0${game.stage.id}`, ARENA.x0 + 2, 4, '#5a6488');
      uiText(stageName(game.stage), ARENA.x0 + 50, 2.5, '#8a86a8', { size: 6 });
      const prog = `WAVE ${Math.min(game.wave + 1, WAVES_PER_STAGE)}/${WAVES_PER_STAGE}`;
      drawText(ctx, prog, ARENA.x1 - 2, 4, '#5a6488', 1, 'right');
    }
  },
};
