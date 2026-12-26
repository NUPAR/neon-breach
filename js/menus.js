'use strict';
// ---------------------------------------------------------------------------
// Full-screen menus: title, settings, archive, pause, game over, ending stats
// ---------------------------------------------------------------------------
const VERSION = 'V5.0';

// keyboard + mouse list selection shared by the menus
function menuNav(m, n, rectOf) {
  if (Input.wasPressed('KeyW', 'ArrowUp')) { m.index = (m.index + n - 1) % n; Sound.sfx('hover'); }
  if (Input.wasPressed('KeyS', 'ArrowDown')) { m.index = (m.index + 1) % n; Sound.sfx('hover'); }
  let over = -1;
  for (let i = 0; i < n; i++) { const r = rectOf(i); if (r && mouseIn(r.x, r.y, r.w, r.h)) over = i; }
  if (over >= 0 && Input.mouse.moved && m.index !== over) { m.index = over; Sound.sfx('hover'); }
  return over;
}

// the two words of the logo: chunky letters with cut corners, a bevel and a drop shadow
const LOGO = {
  N: ['##...##', '###..##', '####.##', '#######', '##.####', '##..###', '##...##', '##...##', '##...##'],
  E: ['#######', '#######', '##.....', '##.....', '######.', '##.....', '##.....', '#######', '#######'],
  O: ['.#####.', '#######', '##...##', '##...##', '##...##', '##...##', '##...##', '#######', '.#####.'],
  B: ['######.', '#######', '##...##', '##...##', '######.', '##...##', '##...##', '#######', '######.'],
  R: ['######.', '#######', '##...##', '##...##', '######.', '##.##..', '##..##.', '##...##', '##...##'],
  A: ['..###..', '.#####.', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
  C: ['.######', '#######', '##.....', '##.....', '##.....', '##.....', '##.....', '#######', '.######'],
  H: ['##...##', '##...##', '##...##', '##...##', '#######', '#######', '##...##', '##...##', '##...##'],
};
function logoWord(word, cols, shade, cracked) {
  const s = 5, lw = 7 * s, gap = 6, w = word.length * (lw + gap) + 12, h = 9 * s + 12, m = makeCanvas(w, h), g = m.getContext('2d');
  g.fillStyle = '#fff';
  [...word].forEach((ch, i) => LOGO[ch].forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    const X = 2 + i * (lw + gap) + x * s, Y = 2 + y * s; g.fillRect(X, Y, s, s);
    // round off outer corners so the letters look cut from sheet metal
    const e = (a, b) => (LOGO[ch][y + b] || '')[x + a] !== '#';
    for (const [a, b, px, py] of [[-1, -1, 0, 0], [1, -1, s - 2, 0], [-1, 1, 0, s - 2], [1, 1, s - 2, s - 2]]) if (e(a, 0) && e(0, b)) g.clearRect(X + px, Y + py, 2, 2);
  })));
  if (cracked) { g.globalCompositeOperation = 'destination-out'; const p = [[118, 0], [126, 14], [120, 24], [134, 36], [129, 60]]; for (let i = 1; i < p.length; i++) pxLine(g, p[i - 1][0], p[i - 1][1], p[i][0], p[i][1], '#000', 3); g.globalCompositeOperation = 'source-over'; }
  const tint = (fill) => { const c = makeCanvas(w, h), q = c.getContext('2d'); fill(q); q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 0, 0); return c; };
  const out = makeCanvas(w, h), o = out.getContext('2d'), dark = tint((q) => { q.fillStyle = shade; q.fillRect(0, 0, w, h); });
  for (let i = 5; i > 0; i--) o.drawImage(dark, i, i);
  o.drawImage(tint((q) => { q.fillStyle = cols[0]; q.fillRect(0, 0, w, h); }), 0, 0);
  const face = tint((q) => { q.fillStyle = cols[1]; q.fillRect(0, 0, w, h); q.fillStyle = cols[2]; for (let y = 0; y < h; y++) { const k = (y - 16) / (h - 22); for (let x = 0; x < w; x++) if (k > [0.1, 0.6, 0.85, 0.35][(x % 2) + (y % 2) * 2]) q.fillRect(x, y, 1, 1); } q.fillStyle = 'rgba(7,5,15,0.55)'; for (let i = 0; i < 4; i++) q.fillRect(0, 31 + i * 5, w, 1); });
  // the light edge shows on the upper left of every stroke
  const inner = makeCanvas(w, h), q = inner.getContext('2d'); q.drawImage(face, 0, 0); q.globalCompositeOperation = 'destination-in'; q.drawImage(m, 1, 1);
  o.drawImage(inner, 0, 0);
  return out;
}

const TitleMenu = {
  index: 0, warn: 0,
  items() { return (Save.data.run ? ['menu_continue'] : []).concat(['menu_new', 'menu_settings', 'menu_archive']); },
  rect(i) { return { x: 34, y: 196 + i * 27, w: 226, h: 23 }; },
  open() { this.index = 0; this.warn = 0; },
  update(dt, game) {
    this.warn -= dt;
    const items = this.items();
    this.index = Math.min(this.index, items.length - 1);
    const over = menuNav(this, items.length, (i) => this.rect(i));
    if (Input.wasPressed('Enter', 'NumpadEnter', 'Space') || (Input.clicked() && over >= 0)) {
      const id = items[this.index];
      if (id === 'menu_new' && Save.data.run && this.warn <= 0) { this.warn = 4; Sound.sfx('deny'); return; }
      Sound.sfx('select');
      game.menuSelect(id);
    }
    if (Input.wasPressed('KeyL')) { setLanguage(LANG === 'en' ? 'ko' : 'en'); Sound.sfx('select'); }
  },
  logo(x, y, time) {
    const s = 11, g = Math.random() < 0.04 ? randInt(-5, 5) : 0;
    const sunny = Save.data.endings.length > 0, a = sunny ? '#fff8e0' : '#c8fbff';
    beginGlow(ctx); glow(ctx, x + 90, y + 28, '#29f0ff', 130, 0.32); glow(ctx, x + 150, y + 92, '#ff2a8a', 160, 0.36); endGlow(ctx);
    const n = once(sunny ? 'logo-n2' : 'logo-n', () => logoWord('NEON', sunny ? ['#ffffff', '#fff0b8', '#ffc85a'] : ['#ffffff', '#a8f6ff', '#29b8f0'], '#0a2a8a')), b = once('logo-b', () => logoWord('BREACH', ['#ffd0e6', '#ff4a9e', '#d8106e'], '#4a0838', true));
    // the tubes flicker now and then
    ctx.globalAlpha = Math.sin(time * 1.7) > 0.985 && Math.floor(time * 24) % 2 ? 0.35 : 1; ctx.drawImage(n, x + g, y); ctx.globalAlpha = 1;
    ctx.drawImage(b, x - g, y + 60);
    if (g) { ctx.globalAlpha = 0.5; ctx.drawImage(b, 0, 20, b.width, 9, x - g + 9, y + 80, b.width, 9); ctx.globalAlpha = 1; }
  },
  draw(game, time) {
    const m = Input.mouse, px = m.inside ? (m.x / W - 0.5) * 2 : Math.sin(time * 0.2), py = m.inside ? (m.y / H - 0.5) * 2 : 0, sunny = Save.data.endings.length > 0;
    this.px = lerp(this.px || 0, px, 0.06); this.py = lerp(this.py || 0, py, 0.06);
    if (sunny) drawDawnCity(time, this.px, this.py); else drawNightCity(time, this.px, this.py, 0.7, 1);
    ctx.drawImage(once('titleshade', () => { const p = new Px(W, H), g = p.g.createLinearGradient(0, 0, 380, 0); g.addColorStop(0, 'rgba(5,3,14,0.82)'); g.addColorStop(1, 'rgba(5,3,14,0)'); p.g.fillStyle = g; p.g.fillRect(0, 0, W, H); return p.c; }), 0, 0);
    // Lumen
    const bx = 372 - Math.round(this.px * 9), by = 82 - Math.round(this.py * 4) + Math.round(Math.sin(time * 1.2) * 1.5);
    beginGlow(ctx); glow(ctx, bx + 128, by + 120, sunny ? '#ffe9a8' : '#ff2a8a', 210, 0.36); endGlow(ctx);
    ctx.drawImage(liveBust('lumen', sunny ? 'smile' : 'neutral', time, false).img, bx, by, 256, 288);
    if (!sunny) { ctx.globalAlpha = 0.35; for (let i = 0; i < 60; i++) { const y = ((i * 67 + time * 620) % (H + 40)) - 20, x = (((i * 131 - time * 150) % W) + W) % W; pxRect(ctx, x, y, 1, 12, '#c8d4ff'); } ctx.globalAlpha = 1; }
    this.logo(36, 30, time);
    uiText(T('title_sub'), 38, 160, '#ffe9a8', { shadow: INK });
    const items = this.items();
    items.forEach((id, i) => {
      const r = this.rect(i), sel = i === this.index;
      ctx.globalAlpha = sel ? 0.92 : 0.6; cyberPanel(r.x + (sel ? 6 : 0), r.y, r.w, r.h, sel ? '#ff2a8a' : '#3a2f5c', sel ? '#2a0a34' : INK, 5); ctx.globalAlpha = 1;
      if (sel) pxRect(ctx, r.x - 4, r.y + 7, 5, 9, Math.floor(time * 4) % 2 ? '#ff2a8a' : '#29f0ff');
      uiText(T(id), r.x + 16 + (sel ? 6 : 0), r.y + 5, sel ? '#ffffff' : '#c8c4e8', { bold: sel });
      if (id === 'menu_continue') { const c = Save.data.run; uiText(T('continue_info', STAGES[c.stage].id, checkpointName(c)), r.x + r.w - 8 + (sel ? 6 : 0), r.y + 5, '#7af4ff', { align: 'right' }); }
    });
    if (this.warn > 0) { const t = T('new_warn'), w = uiWidth(t) + 20; cyberPanel(34, 306, w, 19, '#ff3344', '#1a0610', 4); uiText(t, 44, 309, '#ffb0b8'); }
    dim(0.72, INK, 0, 332, W, 28); pxRect(ctx, 0, 332, W, 1, '#ff2a8a');
    uiText(T('title_keys'), 20, 340, '#c8c4e8'); uiText(T('made_by'), W - 14, 340, '#ffe14d', { bold: true, align: 'right' });
    uiText('V5.0', W - 14, 10, '#8a86a8', { align: 'right', shadow: INK }); if (Save.data.best > 0) uiText(`BEST ${Save.data.best}`, W - 60, 10, '#ffe14d', { align: 'right', shadow: INK });
    drawPointer();
  },
};
const checkpointName = (c) => (c.at === 'hub' ? T('at_hub') : c.at === 'boss' ? T('at_boss') : T('at_wave', c.wave + 1));

// ---------------------------------------------------------------------------
const Settings = {
  index: 0, back: 'title', t: 0,
  rows() { return ['lang', 'diff', 'master', 'music', 'sfx', 'shake', 'flash', 'full', 'back']; },
  rect(i) { return { x: 130, y: 62 + i * 27, w: 380, h: 23 }; },
  open(game, back) { this.back = back; this.t = 0; this.index = 0; game.setState('settings'); Input.flush(); },
  value(k) {
    const s = Save.data.set;
    if (k === 'lang') return T('lang_name');
    if (k === 'diff') return T(DIFFS[s.diff].key);
    if (k === 'shake' || k === 'flash') return T(`lvl_${s[k]}`);
    if (k === 'full') return T(document.fullscreenElement ? 'on' : 'off');
    return '';
  },
  change(k, d, game) {
    const s = Save.data.set;
    if (k === 'back') return this.close(game);
    if (k === 'lang') setLanguage(LANG === 'en' ? 'ko' : 'en');
    else if (k === 'full') toggleFullscreen();
    else if (k === 'diff') { s.diff = (s.diff + d + 3) % 3; if (game.player) game.refreshStats(); } else if (k === 'shake' || k === 'flash') { s[k] = (s[k] + d + 3) % 3; if (k === 'shake') game.addShake(6); else game.flash('#ffffff', 0.25); } else { s[k] = clamp(s[k] + d, 0, 10); Sound.applyVolume(); }
    Save.write(); Sound.sfx('select');
  },
  close(game) { Sound.sfx('select'); Save.write(); game.setState(this.back); },
  update(dt, game) {
    this.t += dt;
    const rows = this.rows(), over = menuNav(this, rows.length, (i) => this.rect(i)), k = rows[this.index];
    if (this.t < 0.15) return;
    if (Input.wasPressed('Escape')) return this.close(game);
    if (Input.wasPressed('KeyA', 'ArrowLeft') && k !== 'back') return this.change(k, -1, game);
    if (Input.wasPressed('KeyD', 'ArrowRight') && k !== 'back') return this.change(k, 1, game);
    if (Input.wasPressed('Enter', 'NumpadEnter', 'Space')) return this.change(k, 1, game);
    if (over < 0) return;
    if (['master', 'music', 'sfx'].includes(k)) {
      // drag the slider directly
      if (Input.isDown('Mouse0')) { const r = this.rect(over), v = clamp(Math.round((Input.mouse.x - (r.x + 200)) / 14), 0, 10); if (v !== Save.data.set[k]) { Save.data.set[k] = v; Sound.applyVolume(); Save.write(); Sound.sfx('hover'); } }
    } else if (Input.clicked()) this.change(k, Input.mouse.x < this.rect(over).x + 230 && k !== 'back' && k !== 'lang' && k !== 'full' ? -1 : 1, game);
  },
  draw(game, time) {
    drawNightCity(time, 0, 0, 0.7, 1); dim(0.8);
    uiText(T('set_title'), W / 2, 16, '#29f0ff', { size: 24, bold: true, align: 'center', shadow: '#0b2a3a' });
    this.rows().forEach((k, i) => {
      const r = this.rect(i), sel = i === this.index;
      cyberPanel(r.x, r.y, r.w, r.h, sel ? '#ff2a8a' : '#2a2444', sel ? '#1e0c2c' : '#0a0716', 5);
      if (k === 'back') return uiText(T('set_back'), W / 2, r.y + 5, sel ? '#ffffff' : '#c8c4e8', { align: 'center', bold: sel });
      uiText(T(`set_${k}`), r.x + 16, r.y + 5, sel ? '#ffffff' : '#c8c4e8', { bold: sel });
      if (['master', 'music', 'sfx'].includes(k)) { const v = Save.data.set[k]; for (let q = 0; q < 10; q++) pxRect(ctx, r.x + 202 + q * 14, r.y + 6, 11, 11, q < v ? (sel ? '#ff2a8a' : '#29f0ff') : '#1c1838'); uiText(String(v), r.x + r.w - 12, r.y + 5, '#ffffff', { align: 'right' }); } else { uiText(this.value(k), r.x + 278, r.y + 5, '#ffffff', { align: 'center', bold: true }); if (sel) { uiText('<', r.x + 204, r.y + 5, '#ff8fc8'); uiText('>', r.x + 346, r.y + 5, '#ff8fc8'); } }
    });
    if (this.rows()[this.index] === 'diff') uiText(T(`${DIFFS[Save.data.set.diff].key}_d`), W / 2, 312, '#ffe9a8', { align: 'center' });
    uiText(T('set_hint'), W / 2, 336, MUTED, { align: 'center' });
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Archive: records + readable data logs
// ---------------------------------------------------------------------------
const Archive = {
  index: 0, top: 0, rows: 17, reading: null,
  rowRect(i) { return i < this.top || i >= this.top + this.rows ? null : { x: 322, y: 66 + (i - this.top) * 15, w: 284, h: 15 }; },
  update(game) {
    if (this.reading) { if (game.stateT > 0.2 && (Input.confirm() || Input.wasPressed('Escape'))) { this.reading = null; game.stateT = 0; Sound.sfx('select'); } return; }
    const over = menuNav(this, LOGS.length, (i) => this.rowRect(i));
    if (Input.mouse.wheel) this.top = clamp(this.top + Math.sign(Input.mouse.wheel) * 2, 0, Math.max(0, LOGS.length - this.rows)); else if (!Input.mouse.moved) { if (this.index < this.top) this.top = this.index; if (this.index >= this.top + this.rows) this.top = this.index - this.rows + 1; }
    if (game.stateT < 0.2) return;
    if (Input.wasPressed('Escape')) { Sound.sfx('select'); game.setState('title'); return; }
    if (Input.wasPressed('Enter', 'NumpadEnter') || (Input.clicked() && over >= 0)) {
      const log = LOGS[this.index];
      if (Save.data.logs.includes(log.id)) { this.reading = log; game.stateT = 0; Sound.sfx('select'); } else Sound.sfx('deny');
    } else if (Input.clicked() && !mouseIn(20, 44, 600, 290)) { Sound.sfx('select'); game.setState('title'); }
  },
  draw(time) {
    drawNightCity(time, 0, 0, 0.7, 1); dim(0.84);
    const d = Save.data;
    uiText(T('archive_title'), W / 2, 8, '#29f0ff', { size: 24, bold: true, align: 'center', shadow: '#0b2a3a' });
    cyberPanel(20, 44, 286, 288, '#3a2f5c', '#07040f', 8);
    let y = 52;
    const row = (a, b, c = '#ffffff') => { uiText(a, 34, y, '#b8b4d8'); uiText(b, 292, y, c, { align: 'right', bold: true }); y += 14; };
    const head = (t) => { y += 4; uiText(t, 34, y, '#ff5aa8', { bold: true }); y += 14; };
    row(T('best'), String(d.best), '#ffe14d'); row(T('furthest'), d.furthest ? `SECTOR 0${d.furthest}` : '-'); row(T('implants_found'), `${d.implants.length} / ${IMPLANTS.length}`, '#39ff88'); row(T('stat_mem'), `${d.memories.length} / ${ECHOES.length}`, '#ffe9a8'); row(T('stat_freed'), String(d.freed || 0), '#ffe9a8');
    head(T('endings')); for (const e of ['human', 'machine']) { const k = d.endings.includes(e); uiText(k ? T(`ending_${e}`) : T('unknown'), 44, y, k ? '#ffe9a8' : '#4a4e6a'); y += 14; }
    head(T('synergies')); SYNERGIES.forEach((s, i) => { const k = d.synergies.includes(s.id); uiText(k ? L(s.name) : T('unknown'), 44 + (i % 2) * 124, y + Math.floor(i / 2) * 14, k ? TAGS[s.tag].color : '#4a4e6a'); }); y += 42;
    head(T('deliveries')); for (const q of QUESTS) { const k = d.quests.includes(q.id); uiText(k ? L(q.name) : T('unknown'), 44, y, k ? '#a8ffd0' : '#4a4e6a'); y += 13; }
    cyberPanel(314, 44, 306, 288, '#3a2f5c', '#07040f', 8);
    uiText(`${T('logs')}  ${d.logs.length} / ${LOGS.length}`, 328, 50, '#ff5aa8', { bold: true });
    const bh = 255; pxRect(ctx, 610, 66, 3, bh, '#1c1430'); pxRect(ctx, 610, 66 + Math.round(bh * this.top / LOGS.length), 3, Math.max(10, Math.round(bh * Math.min(1, this.rows / LOGS.length))), '#29f0ff');
    LOGS.forEach((log, i) => {
      const r = this.rowRect(i); if (!r) return;
      const k = d.logs.includes(log.id), sel = i === this.index;
      if (sel) frameRect(r.x, r.y, r.w, r.h, '#29f0ff', '#12203a');
      drawText(ctx, String(i + 1).padStart(2, '0'), r.x + 6, r.y + 5, k ? '#29f0ff' : '#3a3a66');
      let t = k ? L(log.title) : T('log_locked'); while (uiWidth(t) > 250) t = t.slice(0, -2) + '…';
      uiText(t, r.x + 22, r.y + 1, k ? (sel ? '#ffffff' : '#c8c4e8') : '#4a4e6a');
    });
    uiText(T('log_hint'), W / 2, 340, MUTED, { align: 'center' });
    if (this.reading) {
      dim(0.8); cyberPanel(90, 56, 460, 248, '#29f0ff', '#05080f', 10);
      uiText(L(this.reading.title), 112, 72, '#29f0ff', { bold: true }); pxRect(ctx, 112, 90, 416, 1, '#1d6bff');
      uiParagraph(L(this.reading.body), 112, 102, 416, TXT, { lineHeight: 18 });
      uiText(T('log_back'), W / 2, 282, MUTED, { align: 'center' });
    }
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
// Pause: installed cyberware, weapons and numbers
// ---------------------------------------------------------------------------
const Pause = {
  buttons() { return [{ id: 'resume', key: ['Escape', 'KeyP'] }, { id: 'settings_key', key: ['KeyO'] }, { id: 'retry_cp', key: ['KeyR'] }, { id: 'quit', key: ['KeyQ'] }].map((b, i) => ({ ...b, label: T(b.id), x: 20 + i * 152, y: 304, w: 144, h: 22 })); },
  update(game) {
    if (game.stateT < 0.12) return;
    const b = this.buttons().find((q) => Input.wasPressed(...q.key) || clickedIn(q));
    if (!b) return;
    Sound.sfx('select');
    if (b.id === 'resume') game.resume(); else if (b.id === 'settings_key') Settings.open(game, 'pause'); else if (b.id === 'retry_cp') game.retry(); else game.toTitle();
  },
  draw(game, time) {
    dim(0.86);
    uiText(T('paused'), W / 2, 8, '#29f0ff', { size: 24, bold: true, align: 'center', shadow: '#5a0f3a' });
    const run = game.run, st = game.stats; let tip = null;
    cyberPanel(20, 44, 316, 226, '#3a2f5c', '#07040f', 8); uiText(T('build'), 34, 50, '#ff5aa8', { bold: true });
    const ids = Object.keys(run.implants); if (!ids.length) uiText(T('no_implants'), 34, 72, MUTED);
    ids.forEach((id, i) => {
      const def = IMPLANT_BY_ID[id], x = 32 + (i % 2) * 150, y = 68 + Math.floor(i / 2) * 18; if (y > 250) return;
      const hot = mouseIn(x, y, 146, 17); if (hot) { tip = def; pxRect(ctx, x, y, 146, 17, '#1c1838'); }
      drawSprite(ctx, still(SPR[SLOTS[def.slot].icon]), x + 9, y + 9);
      let n = L(def.name); while (uiWidth(n) > 104) n = n.slice(0, -2) + '…';
      uiText(n, x + 21, y + 2, RARITY[def.rarity].color); if (run.implants[id] > 1) uiText(`x${run.implants[id]}`, x + 142, y + 2, '#ffffff', { align: 'right' });
    });
    cyberPanel(346, 44, 274, 226, '#3a2f5c', '#07040f', 8);
    let y = 52; const X = 360, R = 606;
    const stat = (a, b, c = '#ffffff') => { uiText(a, X + ((stat.n % 2) ? 126 : 0), y, '#a8a4c8'); uiText(b, X + ((stat.n % 2) ? 246 : 112), y, c, { align: 'right', bold: true }); if (stat.n++ % 2) y += 15; }; stat.n = 0;
    stat('DMG', `x${game.playerDamage().toFixed(2)}`, '#ffb070'); stat('RATE', (1 / st.fireInterval).toFixed(1)); stat('CRIT', `${Math.round(st.crit * 100)}%`, '#ffe14d'); stat('CRIT x', st.critMult.toFixed(1), '#ffe14d'); stat('SHOTS', String(st.shots)); stat('PIERCE', String(st.pierce)); stat('SPEED', String(Math.round(st.speed))); stat('DASH', `${st.dashCharges} / ${st.dashCd.toFixed(2)}s`, '#39ff88'); stat('ENERGY', String(st.maxEn)); stat('RAM', String(st.maxRam), '#d1a8ff'); stat('DRONES', String(st.drones)); stat('THREAT', `x${game.threat.toFixed(2)}`, '#ff8a1f');
    y += 5; uiText('LOAD', X, y, '#a8a4c8'); meter(X + 38, y + 5, 160, 5, run.load / 100, loadColor(run.load)); uiText(`${Math.round(run.load)}%`, R, y, loadColor(run.load), { align: 'right', bold: true }); y += 18;
    WEAPON_KEYS.forEach((id, i) => { const lv = run.weapons[id], w = WEAPONS[id], x = X + (i % 2) * 126; ctx.globalAlpha = lv ? 1 : 0.3; drawSprite(ctx, still(SPR[w.icon]), x + 18, y + 8 + Math.floor(i / 2) * 18); uiText(lv ? T('lv', lv) : '-', x + 42, y + 2 + Math.floor(i / 2) * 18, lv ? w.color : FAINT); ctx.globalAlpha = 1; }); y += 40;
    uiText(T('synergies_active'), X, y, '#ff5aa8', { bold: true }); y += 15; if (!st.synergies.length) uiText('-', X, y, FAINT);
    st.synergies.forEach((id, i) => uiText(L(SYNERGY_BY_ID[id].name), X + (i % 2) * 126, y + Math.floor(i / 2) * 14, TAGS[SYNERGY_BY_ID[id].tag].color));
    if (tip) uiText(`${L(tip.name)}: ${L(tip.desc)}`, W / 2, 281, '#ffffff', { align: 'center' }); else { const q = game.activeQuest(); if (q) uiText(`${T('dlv')}: ${L(q.goal)}`, W / 2, 281, '#a8ffd0', { align: 'center' }); }
    for (const b of this.buttons()) button(b);
    uiText(T('title_keys'), W / 2, 338, MUTED, { align: 'center' });
    drawPointer();
  },
};

// ---------------------------------------------------------------------------
const GameOver = {
  buttons() { const c = Save.data.run; return [{ id: 'retry', key: ['Enter', 'NumpadEnter', 'KeyR'], label: T('retry_from', c ? checkpointName(c) : T('at_hub')), x: 196, y: 256, w: 248, h: 24, color: '#ff2a8a' }, { id: 'title', key: ['Escape'], label: T('go_title'), x: 246, y: 288, w: 148, h: 22 }]; },
  update(game) {
    if (game.stateT < 0.6) return;
    const b = this.buttons().find((q) => Input.wasPressed(...q.key) || clickedIn(q));
    if (!b) return;
    Sound.sfx('select'); if (b.id === 'retry') game.retry(); else game.toTitle();
  },
  draw(game, time) {
    dim(0.8, '#0a0206');
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, 214); ctx.clip(); ctx.globalAlpha = 0.5; const s = bust('lumen', 'sad', false, true); ctx.drawImage(s.img, 192, 20, 256, 288); ctx.globalAlpha = 0.5; ctx.drawImage(s.tint('#2a0410'), 192, 20, 256, 288); ctx.restore(); ctx.globalAlpha = 1;
    for (let i = 0; i < 12; i++) if (Math.random() < 0.5) dim(0.5, Math.random() < 0.5 ? '#ff3344' : INK, 180, randInt(20, 210), 280, randInt(1, 3));
    const g = Math.random() < 0.1 ? randInt(-4, 4) : 0; drawText(ctx, 'SYSTEM FAILURE', W / 2 + 2 + g, 100, '#4a0812', 6, 'center'); drawText(ctx, 'SYSTEM FAILURE', W / 2, 98, '#ff3344', 6, 'center');
    uiText(T('gameover_sub'), W / 2, 140, TXT, { align: 'center', shadow: INK });
    uiText(`SECTOR 0${game.stage.id}  ${stageName(game.stage)}   ·   SCORE ${game.score}`, W / 2, 160, '#c8a8b8', { align: 'center', shadow: INK });
    const tk = STRINGS.en[`tip_${game.lastHit}`] ? `tip_${game.lastHit}` : 'tip_bullet', tip = T(tk), w = uiWidth(tip) + 80;
    cyberPanel(W / 2 - w / 2, 206, w, 26, '#ffe14d', '#141008', 5); uiText(T('go_tip'), W / 2 - w / 2 + 14, 212, '#ffe14d', { bold: true }); uiText(tip, W / 2 + 24, 212, '#ffffff', { align: 'center' });
    if (game.mercy() > 0) uiText(T('mercy', Math.round(game.mercy() * 100)), W / 2, 238, '#a8ffd0', { align: 'center', shadow: INK });
    for (const b of this.buttons()) button(b);
    drawPointer();
  },
};

const EndingStats = {
  draw(game, time) {
    drawDawnCity(time, Math.sin(time * 0.15), 0); dim(0.32, '#1a1440');
    const human = game.endingType === 'human', c = human ? '#ffe9a8' : '#a8fbff';
    ctx.drawImage(liveBust(human ? 'lumen' : 'bori', human ? 'smile' : 'soft', time, false).img, 380, 76, 256, 288);
    drawText(ctx, 'THE END', 46, 34, '#1a1440', 8); drawText(ctx, 'THE END', 43, 31, '#ffffff', 8);
    uiText(T(`ending_${game.endingType}`), 44, 84, c, { bold: true, shadow: '#1a1440' });
    cyberPanel(40, 106, 330, 168, c, '#120e2a', 8);
    uiText(T('final_score'), 58, 114, TXT); uiText(String(game.score), 352, 111, '#ffe14d', { size: 24, bold: true, align: 'right' }); if (game.newBest) uiText(T('new_best'), 58, 128, '#ff5aa8', { bold: true });
    const rows = [[T('final_load'), `${Math.round(game.run.load)}%`, human ? '#39ff88' : '#ff5aa8'], ...endingRows(game), [T('stat_time'), clock(game.playTime), '#c8d0ff'], [T('stat_diff'), T(diff().key), '#c8d0ff']];
    rows.forEach(([a, b, col], i) => { uiText(a, 58, 145 + i * 15, TXT); uiText(b, 352, 145 + i * 15, col, { bold: true, align: 'right' }); });
    uiText(T('made_by'), 44, 286, '#ffe14d', { bold: true, shadow: '#1a1440' });
    if (game.stateT > 1 && Math.floor(time * 2) % 2 === 0) uiText(T('to_title'), W / 2, 336, '#ffffff', { align: 'center', shadow: '#1a1440' });
    drawPointer();
  },
};
