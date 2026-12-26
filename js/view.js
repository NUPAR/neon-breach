'use strict';
// ---------------------------------------------------------------------------
// Rendering of the game world. Mixed into Game, so `this` is the game.
// The world is painted at 1x into `worldBuf` (camera, y-sorting, lighting,
// bright effects) and then copied into the VIEW window of the main canvas.
// ---------------------------------------------------------------------------
let S = 3;                            // canvas pixels per logical pixel
const glitchBuf = makeCanvas(1, 1);
const gctx = glitchBuf.getContext('2d');

const View = {
  // --- camera ------------------------------------------------------------------
  updateCam(dt, snap) {
    const p = this.player, m = Input.mouse, c = this.cam;
    if (World.kind === 'boss') { c.fx = c.fy = 0; } else {
      let tx = p.x - VIEW.w / 2, ty = p.y - VIEW.h / 2;
      if (Input.usingMouse() && m.inside && !p.dead) { tx += clamp(m.x - VIEW.cx, -VIEW.w / 2, VIEW.w / 2) * 0.2; ty += clamp(m.y - VIEW.cy, -VIEW.h / 2, VIEW.h / 2) * 0.2; }
      tx = clamp(tx, 0, World.w - VIEW.w); ty = clamp(ty, 0, World.h - VIEW.h);
      const k = snap ? 1 : 1 - Math.pow(0.0008, dt);
      c.fx = lerp(c.fx, tx, k); c.fy = lerp(c.fy, ty, k);
    }
    c.x = Math.round(c.fx); c.y = Math.round(c.fy);
    m.wx = c.x + m.x - VIEW.x; m.wy = c.y + m.y - VIEW.y;
  },
  seen(x, y, r = 40) { const c = this.cam; return x > c.x - r && x < c.x + VIEW.w + r && y > c.y - r && y < c.y + VIEW.h + r; },

  // --- the world -------------------------------------------------------------------
  drawWorld() {
    const t = this.playTime, cam = this.cam, p = this.player;
    ctx = wctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    ctx.save(); ctx.translate(-cam.x, -cam.y);

    // floor level
    World.drawFloor(ctx, cam, t);
    if (this.obj && this.obj.draw) this.obj.draw(ctx, t, this);
    for (const z of this.zones) this.drawZone(z, t);
    for (const w of this.waves) this.drawWave(w, t);
    for (const b of this.eBullets) if (b.lob) this.drawLobTarget(b, t);
    if (this.phase === 'relay') this.drawRelayRing(t);
    for (const tg of this.telegraphs) drawTelegraph(ctx, tg, t);
    this.drawArcs();

    // standing things, back to front
    const list = [];
    for (const s of World.solids) if (this.seen(s.x + s.w / 2, s.y, Math.max(s.w, s.h) + 50)) list.push(s);
    for (const h of World.hazards) if (h.draw && h.sortY !== undefined) list.push(h);
    for (const c of this.civilians) if (this.seen(c.x, c.y)) list.push(c);
    for (const e of this.enemies) if (!e.dead && (e.isBoss || this.seen(e.x, e.y, 70))) list.push(e);
    if (!p.dead) list.push(p);
    if (this.obj && this.obj.things) this.obj.things(list);
    if (this.delivery) list.push({ sortY: this.delivery.y + 1, draw: (c, q) => this.drawRecipient(q) });
    if (this.weaponDrop) list.push({ sortY: this.weaponDrop.y + 6, draw: (c, q) => this.drawWeaponDrop(q) });
    for (const pk of this.pickups) list.push({ sortY: pk.y + 6, draw: (c, q) => drawHealPickup(c, pk, q) });
    list.sort((a, b) => a.sortY - b.sortY);
    for (const o of list) o.draw(ctx, t, this);

    World.drawLighting(ctx, cam, this.collectLights(t));

    // bright things on top of the lighting
    for (const sh of this.shardList) if (this.seen(sh.x, sh.y)) drawShard(ctx, sh, t);
    for (const pt of this.particles) if (this.seen(pt.x, pt.y)) drawParticle(ctx, pt);
    this.drawEcho(t);
    for (const b of this.pBullets) drawPlayerBullet(ctx, b, t);
    for (const b of this.eBullets) drawEnemyBullet(ctx, b, t);
    for (const r of this.rails) { const k = r.life / r.max; pxLine(ctx, r.x0, r.y0, r.x1, r.y1, '#9a4dff', Math.max(1, Math.round(9 * k))); pxLine(ctx, r.x0, r.y0, r.x1, r.y1, '#ffffff', Math.max(1, Math.round(5 * k))); }
    for (const r of this.rings) drawRing(ctx, r);
    for (const b of this.bolts) drawBolt(ctx, b);
    for (const l of this.links) drawLink(ctx, l);
    if (!p.dead) p.drawGlow(ctx, t, this);
    beginGlow(ctx);
    if (!p.dead) glow(ctx, p.x, p.y, this.overloadT > 0 ? '#ff2a8a' : '#29f0ff', 34, 0.16);
    for (const b of this.pBullets) glowPlayerBullet(ctx, b);
    for (const b of this.eBullets) glowEnemyBullet(ctx, b);
    for (const r of this.rings) if (r.r1 < 150) glow(ctx, r.x, r.y, r.color, Math.max(12, Math.round(r.r1 * 1.1)), 0.28 * (r.life / r.max));
    for (const e of this.enemies) if (e.elite && !e.phased && !e.dead) glow(ctx, e.x, e.y, AFFIX_COLOR[e.affix] || '#ff2a8a', 24, 0.28);
    for (const b of this.bolts) glow(ctx, b.pts[b.pts.length - 1].x, b.pts[b.pts.length - 1].y, '#ffe14d', 18, 0.5);
    for (const r of this.rails) for (let i = 0; i <= 1; i += 0.08) glow(ctx, lerp(r.x0, r.x1, i), lerp(r.y0, r.y1, i), '#9a4dff', 22, 0.35 * (r.life / r.max));
    if (this.boss && !this.boss.dead) this.boss.glowBeams(ctx);
    endGlow(ctx);
    for (const e of this.enemies) if (!e.dead && !e.phased) e.drawStatus(ctx, t);
    for (const c of this.civilians) c.drawOver(ctx, t);
    if (this.obj && this.obj.drawOver) this.obj.drawOver(ctx, t, this);
    if (Hacking.cur && !Hacking.cur.dead && this.state === 'play' && this.phase !== 'bossIntro') drawHackTarget(ctx, Hacking.cur, t);
    if (this.delivery) this.drawRecipientOver(t);
    World.drawOver(ctx, cam, t);
    if (this.phase === 'purify' && !World.pure) this.drawPurifyFront(t);
    ctx.restore();
    ctx = mctx;
    this.blit(t);
  },

  collectLights(t) {
    const out = [], p = this.player;
    if (!p.dead) out.push({ x: p.x, y: p.y, r: 130, c: '#cfe4ff', a: 0.62 });
    for (const h of World.hazards) if (h.lights) h.lights(out);
    if (this.obj && this.obj.lights) this.obj.lights(out);
    for (const e of this.enemies) { if (e.dead || e.phased) continue; if (e.lights) e.lights(out); else if (this.seen(e.x, e.y)) out.push({ x: e.x, y: e.y - e.hover, r: 40, c: e.ally ? '#39ff88' : e.colors[0], a: 0.32 }); }
    for (const f of this.flashes) out.push({ x: f.x, y: f.y, r: f.r, c: f.c, a: Math.min(1, 1.1 * f.life / f.max) });
    if (this.delivery) out.push({ x: this.delivery.x, y: this.delivery.y, r: 90, c: '#ffe9a8', a: 0.7 });
    if (this.echo) out.push({ x: this.echo.x, y: this.echo.y, r: 100, c: '#ffe9a8', a: 0.7 });
    if (this.weaponDrop) out.push({ x: this.weaponDrop.x, y: this.weaponDrop.y, r: 80, c: '#ff8a1f', a: 0.8 });
    if (this.phase === 'relay') { const r = World.spots.R; out.push({ x: r.x, y: r.y, r: 160, c: '#ffe9a8', a: 0.9 }); }
    if (this.zones.length) for (const z of this.zones) if (z.r) out.push({ x: z.x, y: z.y, r: z.r + 20, c: z.color, a: 0.5 });
    return out;
  },

  // copy the finished world into the window on the main canvas
  blit(t) {
    const v = VIEW, s = this.shake, sx = s > 0.3 ? Math.round(rand(-s, s)) : 0, sy = s > 0.3 ? Math.round(rand(-s, s)) : 0, z = this.cam.z, p = this.player;
    this.shakeX = sx; this.shakeY = sy;
    ctx.save(); ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
    if (sx || sy) ctx.drawImage(worldBuf, v.x, v.y);
    if (z > 1.001) { const sw = v.w / z, sh = v.h / z, x = clamp(this.cam.zx - sw / 2, 0, v.w - sw), y = clamp(this.cam.zy - sh / 2, 0, v.h - sh); ctx.drawImage(worldBuf, x, y, sw, sh, v.x + sx, v.y + sy, v.w, v.h); } else ctx.drawImage(worldBuf, v.x + sx, v.y + sy);
    // floating text is drawn at full resolution
    if (z < 1.001) for (const tx of this.texts) {
      if (tx.life < 0.2 && Math.floor(tx.life * 30) % 2) continue;
      const x = v.x + tx.x - this.cam.x + sx, y = v.y + tx.y - this.cam.y + sy;
      if (x < v.x - 60 || x > v.x + v.w + 60 || y < v.y - 20 || y > v.y + v.h + 20) continue;
      if (tx.ui) { const w = uiWidth(tx.text, 12, true) / 2 + 4; uiText(tx.text, clamp(x, v.x + w, v.x + v.w - w), y, tx.color, { bold: true, align: 'center', shadow: '#07050f', outline: true }); } else { const q = tx.big ? 2 : 1; drawText(ctx, tx.text, x + 1, y + 1, '#07050f', q, 'center'); if (tx.big) drawText(ctx, tx.text, x - 1, y - 1, '#07050f', q, 'center'); drawText(ctx, tx.text, x, y, tx.color, q, 'center'); }
    }
    for (const z2 of this.zones) if (z2.label && z2.t > 0) uiText(typeof z2.label === 'string' ? z2.label : L(z2.label), v.x + z2.x + z2.w / 2, v.y + z2.y + z2.h / 2 - 6, '#ffffff', { bold: true, align: 'center', shadow: '#07050f', outline: true });
    if (!World.pure) ctx.drawImage(once('vignette', () => { const q = new Px(v.w, v.h), g = q.g.createRadialGradient(v.w / 2, v.h / 2, 130, v.w / 2, v.h / 2, 300); g.addColorStop(0, 'rgba(6,3,16,0)'); g.addColorStop(1, 'rgba(6,3,16,0.6)'); q.g.fillStyle = g; q.g.fillRect(0, 0, v.w, v.h); return q.c; }), v.x, v.y);
    if (p.hp === 1 && !p.dead && this.state === 'play') { ctx.globalAlpha = 0.3 + Math.sin(this.time * 6) * 0.18; for (let i = 0; i < 6; i++) frameRect(v.x + i, v.y + i, v.w - i * 2, v.h - i * 2, '#ff3344'); ctx.globalAlpha = 1; }
    if (this.overloadT > 0) { ctx.globalAlpha = 0.08 + (Math.floor(this.time * 8) % 2) * 0.05; pxRect(ctx, v.x, v.y, v.w, v.h, '#ff2a8a'); ctx.globalAlpha = 1; }
    if (this.slowT > 0) { ctx.globalAlpha = 0.12; pxRect(ctx, v.x, v.y, v.w, v.h, '#29f0ff'); ctx.globalAlpha = 1; }
    const fl = [0, 0.22, 0.5][Save.data.set.flash];
    if (this.flashT > 0 && fl) { ctx.globalAlpha = (this.flashT / this.flashMax) * fl; pxRect(ctx, v.x, v.y, v.w, v.h, this.flashColor); ctx.globalAlpha = 1; }
    ctx.restore();
  },

  // --- floor markers ------------------------------------------------------------------
  drawZone(z, t) {
    if (z.t <= 0) { ctx.globalAlpha = 0.75; if (z.r) pxCircle(ctx, z.x, z.y, z.r, '#ffffff'); else pxRect(ctx, z.x, z.y, z.w, z.h, z.color); ctx.globalAlpha = 1; return; }
    const k = 1 - z.t / z.max, on = Math.floor(t * (6 + k * 18)) % 2;
    ctx.globalAlpha = 0.14 + k * 0.2 + on * 0.08;
    if (z.r) { pxCircle(ctx, z.x, z.y, z.r, z.color); ctx.globalAlpha = 0.9; pxRing(ctx, z.x, z.y, z.r, on ? '#ffffff' : z.color); pxRing(ctx, z.x, z.y, z.r * k, z.color); } else {
      pxRect(ctx, z.x, z.y, z.w, z.h, z.color); ctx.globalAlpha = 0.5;
      for (let d = -z.h; d < z.w; d += 22) for (let i = 0; i < z.h; i += 4) { const x = z.x + d + i + (t * 24) % 22; if (x > z.x && x < z.x + z.w - 4) pxRect(ctx, x, z.y + i, 4, 2, z.color); }
      ctx.globalAlpha = 0.95; frameRect(Math.round(z.x), Math.round(z.y), Math.round(z.w), Math.round(z.h), on ? '#ffffff' : z.color);
    }
    ctx.globalAlpha = 1;
  },
  drawWave(w) { const n = Math.ceil(w.r * 5); for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a) / 1.35; pxRect(ctx, w.x + c * w.r - 2, w.y + s * w.r - 1, 4, 3, w.color); if (i % 2) pxRect(ctx, w.x + c * (w.r - 3), w.y + s * (w.r - 3), 2, 2, '#ffffff'); if (i % 5 === 0) { ctx.globalAlpha = 0.4; pxRect(ctx, w.x + c * (w.r - 10), w.y + s * (w.r - 10), 2, 2, w.color); ctx.globalAlpha = 1; } } },
  drawLobTarget(b, t) { const l = b.lob, k = clamp(l.t / l.dur, 0, 1), on = Math.floor(t * 10) % 2; ctx.globalAlpha = 0.22; pxCircle(ctx, l.x1, l.y1 + 4, l.r, '#ff8a1f'); ctx.globalAlpha = 0.9; pxRing(ctx, l.x1, l.y1 + 4, l.r, on ? '#ffe14d' : '#ff5a1f'); pxRing(ctx, l.x1, l.y1 + 4, l.r * (1 - k), '#ffffff'); ctx.globalAlpha = 1; drawShadow(ctx, b.x, b.y + 6, 5, 2, 0.4); },
  drawRelayRing(t) {
    const r = World.spots.R, k = clamp(this.relayHold, 0, 1);
    ctx.globalAlpha = 0.16 + Math.sin(t * 3) * 0.05; pxEll(r.x, r.y + 6, 52, 36, '#ffe9a8'); ctx.globalAlpha = 0.9;
    for (let a = 0; a < TAU; a += 0.06) if (Math.floor(a * 8 + t * 6) % 3) pxRect(ctx, r.x + Math.cos(a) * 52, r.y + 6 + Math.sin(a) * 36, 2, 1, '#ffe9a8');
    if (k > 0) for (let a = 0; a < TAU * k; a += 0.03) pxRect(ctx, r.x + Math.cos(a - 1.57) * 47 - 1, r.y + 6 + Math.sin(a - 1.57) * 32 - 1, 3, 3, '#ffffff');
    ctx.globalAlpha = 0.5; for (let i = 0; i < 14; i++) { const q = (t * 0.5 + i / 14) % 1; pxRect(ctx, r.x + Math.cos(i * 2.4) * 44, r.y + 6 + Math.sin(i * 2.4) * 30 - q * 60, 2, 5, '#fff4c8'); } ctx.globalAlpha = 1;
  },
  drawArcs() { const n = this.arcNodes; for (let i = 0; i < n.length - 1; i++) { const a = n[i], b = n[i + 1]; if (dist2(a.x, a.y, b.x, b.y) > 24 * 24) continue; pxLine(ctx, a.x + rand(-3, 3), a.y + rand(-3, 3), b.x + rand(-3, 3), b.y + rand(-3, 3), a.life > 0.3 ? '#ffffff' : Math.random() < 0.5 ? '#ffe14d' : '#29f0ff', 2); } },

  drawEcho(t) {
    const e = this.echo; if (!e) return;
    const x = Math.round(e.x), y = Math.round(e.y - 6 + Math.sin(t * 3) * 3);
    beginGlow(ctx); glow(ctx, x, y, '#ffe9a8', 44, 0.55); endGlow(ctx);
    const r = 6 + (Math.floor(t * 6) % 2); for (let i = -r; i <= r; i++) { const w = r - Math.abs(i); pxRect(ctx, x - w, y + i, w * 2 + 1, 1, Math.abs(i) < 3 ? '#ffffff' : '#ffe9a8'); }
    pxRing(ctx, x, y, 12 + (t * 14) % 14, '#ffe9a8');
    for (let i = 0; i < 6; i++) { const a = t * 1.6 + i * 1.05; pxRect(ctx, x + Math.cos(a) * 17, y + Math.sin(a) * 9, 2, 2, '#fff4c8'); }
  },
  drawWeaponDrop(t) {
    const w = this.weaponDrop, s = still(SPR[WEAPONS[w.id].icon]), y = w.y - 14 + Math.round(Math.sin(t * 3) * 2);
    drawShadow(ctx, w.x, w.y + 9, 13, 4, 0.5); pxRect(ctx, w.x - 13, w.y - 6, 26, 15, INK); pxRect(ctx, w.x - 12, w.y - 5, 24, 13, '#6a4a2a'); pxRect(ctx, w.x - 12, w.y - 5, 24, 3, '#a87a48'); pxRect(ctx, w.x - 4, w.y - 1, 8, 5, '#ff8a1f');
    ctx.drawImage(s.img, Math.round(w.x - s.w / 2), Math.round(y - s.h / 2)); if (Math.floor(t * 5) % 3 === 0) pxRing(ctx, w.x, y, 18, WEAPONS[w.id].color);
  },
  drawRecipient(t) {
    const d = this.delivery, k = d.q.to, p = this.player, f = facing(dist(p.x, p.y, d.x, d.y) < 160 ? angleTo(d.x, d.y, p.x, p.y) : Math.PI / 2), ghost = k === 'haneul';
    if (!ghost) drawShadow(ctx, d.x, d.y + 3, 9, 3, 0.45); else ctx.globalAlpha = 0.72 + Math.sin(t * 3) * 0.12;
    const s = humanSet(k)[f.dir === 2 ? 0 : f.dir][0], v = f.flip ? s.flipped : s; ctx.drawImage(v.img, Math.round(d.x - v.w / 2), Math.round(d.y + 4 - v.h + (ghost ? Math.sin(t * 2) * 2 : 0))); ctx.globalAlpha = 1;
  },
  drawRecipientOver(t) {
    const d = this.delivery, y = d.y - (humansKid(d.q.to) ? 42 : 50) + Math.round(Math.sin(t * 3) * 2);
    if (d.met) { drawHeart(ctx, d.x, y + 6, '#07050f', 2); drawHeart(ctx, d.x, y + 6, '#ff8fc8', 1); return; }
    pxRect(ctx, d.x - 8, y - 4, 16, 13, INK); pxRect(ctx, d.x - 7, y - 3, 14, 11, '#c88a3a'); pxRect(ctx, d.x - 7, y - 3, 14, 3, '#e8b060'); pxRect(ctx, d.x - 1, y - 3, 3, 11, '#7a4a1a'); pxRect(ctx, d.x - 1, y + 10, 3, 3, '#ffe14d');
    if (d.hold > 0) for (let a = 0; a < TAU * d.hold; a += 0.06) pxRect(ctx, d.x + Math.cos(a - 1.57) * 24, d.y - 14 + Math.sin(a - 1.57) * 24, 2, 2, '#ffe14d');
  },
  drawPurifyFront(t) {
    const x = Math.round(World.w * World.purifyK);
    beginGlow(ctx); for (let y = 0; y < World.h; y += 26) glow(ctx, x, y, '#ffe9a8', 40, 0.4); endGlow(ctx);
    pxRect(ctx, x - 3, 0, 4, World.h, '#ffffff');
    for (let i = 0; i < 5; i++) this.particles.push({ x, y: rand(0, World.h), vx: rand(20, 110), vy: rand(-60, 20), life: 0.7, max: 0.7, color: Math.random() < 0.5 ? '#ffe9a8' : '#a8ffd0', size: 3 });
  },

  // --- cinematics and overlays (main canvas) ----------------------------------------------
  drawCinematic(time) {
    if (this.phase !== 'bossIntro') return;
    const t = this.introT, v = VIEW, k = Math.min(easeOut(t / 0.5), easeOut((INTRO_DUR - t) / 0.4)), bar = Math.round(38 * k), info = BOSS_INTRO[this.boss.key];
    pxRect(ctx, v.x, v.y, v.w, bar, '#000'); pxRect(ctx, v.x, v.y + v.h - bar, v.w, bar, '#000');
    if (bar > 2) { pxRect(ctx, v.x, v.y + bar, v.w, 1, '#ff3344'); pxRect(ctx, v.x, v.y + v.h - bar - 1, v.w, 1, '#ff3344'); }
    if (t > 1.1) {
      const ck = easeOut((t - 1.1) / 0.45) * k, n = this.boss.name, sc = n.length > 9 ? 4 : 5, w = Math.max(textWidth(n, sc), uiWidth(L(info.sub), 12, true)) + 44, x = lerp(v.x - w - 20, v.x + 16, ck), y = v.y + v.h - 38 - 66;
      ctx.save(); ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip();
      cyberPanel(x, y, w, 56, '#ff3344', INK, 10); pxRect(ctx, x + 10, y + 9, 3, 38, '#ff3344');
      if (Math.random() < 0.15) drawText(ctx, n, x + 22 + randInt(-4, 4), y + 9, '#ff2a8a', sc); drawText(ctx, n, x + 24, y + 11, '#5a0812', sc); drawText(ctx, n, x + 22, y + 9, '#ffffff', sc);
      uiText(L(info.sub), x + 22, y + 37, '#ff8fc8', { bold: true });
      ctx.restore();
    }
    if (t > 1.6 && bar > 20) uiParagraph(`"${L(info.quote)}"`, v.cx, v.y + v.h - 25, v.w - 40, TXT, { align: 'center', lineHeight: 13, maxLines: 2, chars: (t - 1.6) * 44 });
    if (bar > 20) { drawText(ctx, 'HOSTILE ENGAGEMENT', v.x + 12, v.y + 14, '#ff3344', 2); uiText(T('skip_hint'), v.x + v.w - 12, v.y + 12, MUTED, { align: 'right' }); }
  },
  drawBanner(bn) {
    const v = VIEW, rev = Math.min(1, (bn.max - bn.t) / 0.35), title = bn.title.slice(0, Math.ceil(bn.title.length * rev));
    if (bn.t < 0.3 && Math.floor(bn.t * 20) % 2) return;
    if (bn.small) { uiText(title, v.cx, v.y + 26, '#ffe14d', { size: 24, bold: true, align: 'center', shadow: '#3a1030', outline: true }); if (bn.sub) uiText(bn.sub, v.cx, v.y + 54, '#ffffff', { align: 'center', shadow: INK, outline: true }); return; }
    const y = v.cy - 60, h = bn.sub ? 62 : 44, k = easeOut((bn.max - bn.t) / 0.25);
    dim(0.8 * k, INK, v.x, y, v.w, h); pxRect(ctx, v.x, y, Math.round(v.w * k), 2, '#ff2a8a'); pxRect(ctx, v.x + v.w - Math.round(v.w * k), y + h - 2, Math.round(v.w * k), 2, '#29f0ff');
    uiText(title, v.cx, y + 9, '#ffffff', { size: 24, bold: true, align: 'center', shadow: '#ff2a8a' });
    if (bn.sub && rev >= 1) uiText(bn.sub, v.cx, y + 40, '#7af4ff', { align: 'center' });
  },
  drawWarning() {
    const t = this.time, v = VIEW, y = v.cy - 46, h = 92;
    dim(0.86, '#1a0208', v.x, y, v.w, h);
    ctx.save(); ctx.beginPath(); ctx.rect(v.x, y, v.w, h); ctx.clip();
    const off = Math.floor(t * 70) % 24; for (let x = v.x - 24 + off; x < v.x + v.w + 10; x += 24) for (let i = 0; i < 10; i++) { pxRect(ctx, x + i, y + i, 12, 1, '#ff3344'); pxRect(ctx, x + 10 - i, y + h - 10 + i, 12, 1, '#ff3344'); }
    ctx.restore();
    if (Math.floor(t * 4) % 2) drawTextShadow(ctx, 'WARNING', v.cx, y + 20, '#ff3344', 7, 'center', '#000');
    uiText(T('hostile', BOSS_INTRO[this.stage.boss].name), v.cx, y + 64, '#ffe14d', { bold: true, align: 'center' });
  },
  drawToast() {
    const o = this.toast, w = uiWidth(o.text, 12, true) + 30, k = easeOut(Math.min((o.max - o.t) / 0.2, o.t / 0.2)), y = VIEW.y + 6 - Math.round((1 - k) * 24);
    ctx.save(); ctx.beginPath(); ctx.rect(0, VIEW.y - (this.inWorld() ? 0 : 16), W, 60); ctx.clip();
    cyberPanel(W / 2 - w / 2, y, w, 21, o.color || '#ffe14d', INK, 5); uiText(o.text, W / 2, y + 4, o.color || '#ffe14d', { bold: true, align: 'center' });
    ctx.restore();
  },
  drawTransition() {
    const tr = this.trans, k = 1 - Math.abs((tr.t / tr.dur) * 2 - 1), n = 20, bh = H / n;
    for (let i = 0; i < n; i++) { const q = clamp(k * 1.5 - (i % 3) * 0.18, 0, 1), w = Math.round(W * q), x = i % 2 ? W - w : 0; pxRect(ctx, x, i * bh, w, bh, INK); if (w > 0 && w < W) pxRect(ctx, i % 2 ? x : x + w - 4, i * bh, 4, bh, i % 3 ? '#ff2a8a' : '#29f0ff'); }
  },

  // --- one frame ------------------------------------------------------------------------------
  inWorld() { return ['play', 'pause', 'gameover'].includes(this.state) || (this.state === 'talk' && this.talkBack === 'play'); },
  render() {
    ctx = mctx;
    ctx.setTransform(S, 0, 0, S, 0, 0); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    const t = this.time;
    switch (this.state) {
      case 'title': TitleMenu.draw(this, t); break;
      case 'settings': Settings.draw(this, t); break;
      case 'archive': Archive.draw(t); break;
      case 'narration': Narration.draw(t); break;
      case 'scene': Scene.draw(t); break;
      case 'credits': Credits.draw(t); break;
      case 'endingStats': EndingStats.draw(this, t); break;
      case 'clinic': Clinic.draw(this, t); break;
      case 'breach': Breach.draw(this, t); break;
      case 'hub': Hub.draw(this, t); break;
      default:
        if (this.state === 'talk' && this.talkBack === 'hub') Hub.draw(this, t); else this.drawPlay(t);
        if (this.state === 'talk') Talk.draw(t);
        if (this.state === 'pause') Pause.draw(this, t);
        if (this.state === 'gameover') GameOver.draw(this, t);
    }
    if (this.toast) this.drawToast();
    if (this.rewriteT > 0 && Math.random() < 0.06 && Save.data.set.flash) { ctx.globalCompositeOperation = 'difference'; pxRect(ctx, VIEW.x, VIEW.y, VIEW.w, VIEW.h, '#ffffff'); ctx.globalCompositeOperation = 'source-over'; }
    if (this.glitchT > 0 && Save.data.set.flash) drawGlitch(clamp(0.3 + this.run.load / 150, 0.3, 1) * (Save.data.set.flash === 1 ? 0.5 : 1));
    if (this.trans) this.drawTransition();
  },
  drawPlay(t) {
    pxRect(ctx, 0, 0, W, H, '#000');
    this.drawWorld();
    HUD.draw(this, t);
    if (this.state === 'play' && this.phase !== 'bossIntro' && !this.player.dead) HUD.arrows(this, t);
    Comms.draw(this, t);
    this.drawCinematic(t);
    if (this.banner && this.phase !== 'bossIntro') this.drawBanner(this.banner);
    if (this.phase === 'bossWarn') this.drawWarning();
    if (this.hintT > 0 && this.hintText) uiText(this.hintText, VIEW.cx, VIEW.y + VIEW.h - 22, '#ff8a9a', { bold: true, align: 'center', shadow: INK, outline: true });
    if (this.state === 'play' && this.phase !== 'bossIntro') { const m = Input.mouse; if (m.x > VIEW.x && m.x < VIEW.x + VIEW.w && m.y > VIEW.y && m.y < VIEW.y + VIEW.h) drawCrosshair(this, t); else drawPointer(); }
  },
};

// --- spawn warning marker ------------------------------------------------------
function drawTelegraph(ctx, tg, time) {
  const k = tg.t / tg.max, s = Math.round(9 + k * 16), c = tg.elite ? '#ffe14d' : '#ff2a8a', x = Math.round(tg.x), y = Math.round(tg.y + 6);
  ctx.globalAlpha = 0.2 + (1 - k) * 0.25; pxEll(x, y, 16 - k * 6, 9 - k * 3, c); ctx.globalAlpha = 1;
  if (Math.floor(time * 16) % 2) return;
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { pxRect(ctx, x + a * s - (a > 0 ? 5 : 0), y + b * s * 0.6, 6, 2, c); pxRect(ctx, x + a * s - (a > 0 ? 0 : 0), y + b * s * 0.6 - (b > 0 ? 4 : 0), 2, 6, c); }
  pxRect(ctx, x - 1, y - 1, 3, 3, '#ffffff');
  for (let i = 0; i < 3; i++) pxRect(ctx, x - 6 + i * 5, y - ((time * 60 + i * 13) % 30), 1, 5, c);
}

// --- glitch post-effect (horizontal tears + chromatic ghost) --------------------
function drawGlitch(amount) {
  const cw = canvas.width, ch = canvas.height;
  if (glitchBuf.width !== cw || glitchBuf.height !== ch) { glitchBuf.width = cw; glitchBuf.height = ch; }
  gctx.globalCompositeOperation = 'copy'; gctx.drawImage(canvas, 0, 0);
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
  const n = 3 + Math.floor(amount * 6);
  for (let i = 0; i < n; i++) { const y = Math.floor(rand(0, H)) * S, h = Math.floor(rand(2, 15)) * S, off = Math.round(rand(-14, 14) * amount) * S; ctx.drawImage(glitchBuf, 0, y, cw, h, off, y, cw, h); }
  ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.16 * amount; ctx.drawImage(glitchBuf, 3 * S, 0);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 0.35 * amount; ctx.fillStyle = Math.random() < 0.5 ? '#ff2a8a' : '#29f0ff'; ctx.fillRect(0, Math.floor(rand(0, H)) * S, cw, S * randInt(1, 3));
  ctx.restore();
}
